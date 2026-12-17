import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { db, nextCode } from "@/lib/db";
import { EVIDENCE_TYPES } from "@/lib/domain";
import { logActivity, sendMail } from "../notify";
import { mutation, query } from "../rpc";
import { assertRole, badRequest, notFound } from "../session";

const APP_URL = process.env.APP_URL ?? "http://localhost:3000";
const opt = z.string().trim().max(500).optional().nullable();

// ---------- Perusahaan ----------

export const companyList = query(z.object({ q: z.string().optional() }), async ({ user }, { q }) => {
  assertRole(user, "ADMIN", "KONSULTAN");
  const companies = await db.company.findMany({
    where: q
      ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { picName: { contains: q, mode: "insensitive" } }, { picEmail: { contains: q, mode: "insensitive" } }] }
      : {},
    orderBy: { code: "asc" },
    include: {
      users: { where: { role: "CLIENT" }, select: { id: true, name: true, email: true, status: true } },
      assessments: { select: { service: { select: { code: true } } } },
      projects: { select: { service: { select: { code: true } } } },
    },
  });
  return companies.map((c) => ({
    ...c,
    services: [...new Set([...c.assessments, ...c.projects].map((x) => x.service.code))],
    assessments: undefined,
    projects: undefined,
  }));
});

export const companyDetail = query(z.object({ id: z.string() }), async ({ user }, { id }) => {
  assertRole(user, "ADMIN", "KONSULTAN");
  const company = await db.company.findUnique({
    where: { id },
    include: {
      users: { where: { role: "CLIENT" }, select: { id: true, name: true, email: true, status: true, phone: true, title: true } },
      assessments: { include: { service: true }, orderBy: { createdAt: "desc" } },
      projects: { include: { service: true }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!company) throw notFound();
  return company;
});

const companyInput = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Nama perusahaan wajib diisi."),
  businessType: opt,
  address: opt,
  picName: opt,
  picPhone: opt,
  picEmail: z.string().trim().email("Email PIC tidak valid.").optional().or(z.literal("")).nullable(),
  nib: opt,
  scale: opt,
  scopes: z.array(z.string()).optional(),
  intake: z.record(z.string(), z.string()).optional().nullable(),
  active: z.boolean().optional(),
});

export const companySave = mutation(companyInput, async ({ user }, input) => {
  assertRole(user, "ADMIN");
  const { id, intake, ...data } = input;
  const payload = { ...data, picEmail: data.picEmail === undefined ? undefined : data.picEmail || null, intake: intake ?? undefined };
  if (id) {
    const c = await db.company.update({ where: { id }, data: payload });
    await logActivity({ actorId: user.id, companyId: c.id, ref: c.code, action: "Data perusahaan diperbarui" });
    return c;
  }
  const c = await db.company.create({ data: { ...payload, code: await nextCode("COMP") } });
  await logActivity({ actorId: user.id, companyId: c.id, ref: c.code, action: "Perusahaan didaftarkan" });
  return c;
});

// ---------- Layanan ----------

export const serviceList = query(z.object({}), async () => {
  return db.service.findMany({ where: { active: true }, orderBy: { code: "asc" } });
});

// ---------- Pengguna ----------

export const userList = query(z.object({ q: z.string().optional(), role: z.enum(["ADMIN", "KONSULTAN", "CLIENT"]).optional() }), async ({ user }, { q, role }) => {
  assertRole(user, "ADMIN");
  return db.user.findMany({
    where: {
      ...(role ? { role } : {}),
      ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {}),
    },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, role: true, status: true, phone: true, title: true, company: { select: { id: true, name: true } }, createdAt: true },
  });
});

/** Daftar konsultan aktif untuk pilihan penugasan. */
export const consultantOptions = query(z.object({}), async ({ user }) => {
  assertRole(user, "ADMIN", "KONSULTAN");
  return db.user.findMany({ where: { role: "KONSULTAN", status: "ACTIVE" }, select: { id: true, name: true, title: true }, orderBy: { name: "asc" } });
});

async function createInvite(userId: string, name: string, email: string) {
  const token = randomBytes(24).toString("base64url");
  await db.inviteToken.create({ data: { token, userId, expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000) } });
  const link = `${APP_URL}/aktivasi/${token}`;
  await sendMail(
    email,
    "[AGAVI] Aktivasi akun Anda",
    `Halo ${name},\n\nAkun AGAVI Anda sudah dibuat. Buat password Anda melalui tautan berikut (berlaku 7 hari):\n${link}\n\nTerima kasih.`,
  );
  return link;
}

const userInput = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Nama wajib diisi."),
  email: z.string().trim().toLowerCase().email("Email tidak valid."),
  role: z.enum(["ADMIN", "KONSULTAN", "CLIENT"]),
  companyId: z.string().optional().nullable(),
  phone: opt,
  title: opt,
});

export const userSave = mutation(userInput, async ({ user }, input) => {
  assertRole(user, "ADMIN");
  if (input.role === "CLIENT" && !input.companyId) throw badRequest("Akun client harus terhubung ke perusahaan.");
  const companyId = input.role === "CLIENT" ? input.companyId : null;
  const dupe = await db.user.findUnique({ where: { email: input.email } });
  if (dupe && dupe.id !== input.id) throw badRequest("Email sudah dipakai akun lain.");
  if (input.id) {
    const u = await db.user.update({
      where: { id: input.id },
      data: { name: input.name, email: input.email, role: input.role, companyId, phone: input.phone, title: input.title },
    });
    return { user: u, inviteLink: null };
  }
  const u = await db.user.create({
    data: { id: randomUUID(), name: input.name, email: input.email, role: input.role, companyId, phone: input.phone, title: input.title, status: "INVITED" },
  });
  const inviteLink = await createInvite(u.id, u.name, u.email);
  await logActivity({ actorId: user.id, companyId, ref: u.email, action: `Akun ${input.role.toLowerCase()} dibuat dan undangan dikirim` });
  return { user: u, inviteLink };
});

/** Kirim ulang undangan / reset password: membuat tautan aktivasi baru. */
export const userResendInvite = mutation(z.object({ id: z.string() }), async ({ user }, { id }) => {
  assertRole(user, "ADMIN");
  const u = await db.user.findUnique({ where: { id } });
  if (!u) throw notFound();
  await db.inviteToken.updateMany({ where: { userId: id, usedAt: null }, data: { usedAt: new Date() } });
  return { inviteLink: await createInvite(u.id, u.name, u.email) };
});

export const userSetActive = mutation(z.object({ id: z.string(), active: z.boolean() }), async ({ user }, { id, active }) => {
  assertRole(user, "ADMIN");
  if (id === user.id) throw badRequest("Anda tidak dapat menonaktifkan akun sendiri.");
  const u = await db.user.findUnique({ where: { id }, include: { accounts: true } });
  if (!u) throw notFound();
  if (active && !u.accounts.some((a) => a.password)) throw badRequest("Akun belum diaktivasi. Kirim ulang undangan.");
  await db.user.update({ where: { id }, data: { status: active ? "ACTIVE" : "INACTIVE" } });
  if (!active) await db.session.deleteMany({ where: { userId: id } });
  return { ok: true };
});

// ---------- Template checklist ----------

const answerOptionsInput = z
  .array(z.object({ value: z.string().trim().min(1), label: z.string().trim().min(1), category: z.enum(["SESUAI", "TIDAK_SESUAI", "TIDAK_RELEVAN"]) }))
  .min(2, "Minimal dua opsi jawaban.");

export const templateList = query(z.object({ kind: z.enum(["GAP", "PENDAMPINGAN"]).optional(), activeOnly: z.boolean().optional() }), async ({ user }, input) => {
  assertRole(user, "ADMIN", "KONSULTAN");
  const templates = await db.template.findMany({
    where: { ...(input.kind ? { kind: input.kind } : {}), ...(input.activeOnly ? { status: "AKTIF" } : {}) },
    include: { service: true, aspects: { select: { _count: { select: { items: true } } } } },
    orderBy: { code: "asc" },
  });
  return templates.map((t) => ({
    ...t,
    aspectCount: t.aspects.length,
    itemCount: t.aspects.reduce((n, a) => n + a._count.items, 0),
    aspects: undefined,
  }));
});

export const templateDetail = query(z.object({ id: z.string() }), async ({ user }, { id }) => {
  assertRole(user, "ADMIN", "KONSULTAN");
  const t = await db.template.findUnique({
    where: { id },
    include: { service: true, aspects: { orderBy: { order: "asc" }, include: { items: { orderBy: { order: "asc" } } } } },
  });
  if (!t) throw notFound();
  return t;
});

export const templateSave = mutation(
  z.object({
    id: z.string().optional(),
    name: z.string().trim().min(3, "Nama template wajib diisi."),
    kind: z.enum(["GAP", "PENDAMPINGAN"]),
    serviceId: z.string().min(1, "Pilih layanan."),
    description: opt,
    status: z.enum(["DRAFT", "AKTIF", "ARSIP"]),
    answerOptions: answerOptionsInput.optional().nullable(),
  }),
  async ({ user }, input) => {
    assertRole(user, "ADMIN", "KONSULTAN");
    const { id, answerOptions, ...data } = input;
    const payload = { ...data, answerOptions: input.kind === "GAP" ? (answerOptions ?? undefined) : undefined };
    if (id) return db.template.update({ where: { id }, data: payload });
    return db.template.create({ data: { ...payload, code: await nextCode("TMP") } });
  },
);

export const templateDuplicate = mutation(z.object({ id: z.string() }), async ({ user }, { id }) => {
  assertRole(user, "ADMIN", "KONSULTAN");
  const t = await db.template.findUnique({ where: { id }, include: { aspects: { include: { items: true } } } });
  if (!t) throw notFound();
  return db.template.create({
    data: {
      code: await nextCode("TMP"),
      name: `${t.name} (salinan)`,
      kind: t.kind,
      serviceId: t.serviceId,
      description: t.description,
      status: "DRAFT",
      answerOptions: t.answerOptions ?? undefined,
      aspects: {
        create: t.aspects.map((a) => ({
          name: a.name,
          order: a.order,
          items: {
            create: a.items.map((item) => ({ code: item.code, title: item.title, guidance: item.guidance, evidenceTypes: item.evidenceTypes, mandatory: item.mandatory, defaultPriority: item.defaultPriority, dueOffsetDays: item.dueOffsetDays, order: item.order })),
          },
        })),
      },
    },
  });
});

export const aspectSave = mutation(
  z.object({ id: z.string().optional(), templateId: z.string(), name: z.string().trim().min(2, "Nama aspek wajib diisi.") }),
  async ({ user }, { id, templateId, name }) => {
    assertRole(user, "ADMIN", "KONSULTAN");
    if (id) return db.templateAspect.update({ where: { id }, data: { name } });
    const order = await db.templateAspect.count({ where: { templateId } });
    return db.templateAspect.create({ data: { templateId, name, order } });
  },
);

export const aspectDelete = mutation(z.object({ id: z.string() }), async ({ user }, { id }) => {
  assertRole(user, "ADMIN", "KONSULTAN");
  await db.templateAspect.delete({ where: { id } });
  return { ok: true };
});

export const itemSave = mutation(
  z.object({
    id: z.string().optional(),
    aspectId: z.string(),
    code: z.string().trim().min(1, "Kode wajib diisi."),
    title: z.string().trim().min(3, "Pertanyaan/kriteria wajib diisi."),
    guidance: opt,
    evidenceTypes: z.array(z.enum(EVIDENCE_TYPES)),
    mandatory: z.boolean(),
    defaultPriority: z.enum(["TINGGI", "SEDANG", "RENDAH"]),
    dueOffsetDays: z.number().int().min(0).max(1000).optional().nullable(),
  }),
  async ({ user }, { id, ...data }) => {
    assertRole(user, "ADMIN", "KONSULTAN");
    if (id) return db.templateItem.update({ where: { id }, data });
    const order = await db.templateItem.count({ where: { aspectId: data.aspectId } });
    return db.templateItem.create({ data: { ...data, order } });
  },
);

export const itemDelete = mutation(z.object({ id: z.string() }), async ({ user }, { id }) => {
  assertRole(user, "ADMIN", "KONSULTAN");
  await db.templateItem.delete({ where: { id } });
  return { ok: true };
});

export const itemMove = mutation(z.object({ id: z.string(), direction: z.enum(["up", "down"]) }), async ({ user }, { id, direction }) => {
  assertRole(user, "ADMIN", "KONSULTAN");
  const item = await db.templateItem.findUnique({ where: { id } });
  if (!item) throw notFound();
  const siblings = await db.templateItem.findMany({ where: { aspectId: item.aspectId }, orderBy: { order: "asc" } });
  const i = siblings.findIndex((s) => s.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= siblings.length) return { ok: true };
  [siblings[i], siblings[j]] = [siblings[j], siblings[i]];
  await db.$transaction(siblings.map((s, order) => db.templateItem.update({ where: { id: s.id }, data: { order } })));
  return { ok: true };
});
