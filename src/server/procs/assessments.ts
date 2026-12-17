import "server-only";
import { z } from "zod";
import { db, nextCode } from "@/lib/db";
import { answerCategory, computeReadiness, METHOD_LABEL, parseAnswerOptions } from "@/lib/domain";
import { assessmentScope, canFillAssessment as canFill, isItemFilled, loadAssessmentFor } from "../access";
import { assertCanEditItem } from "../guards";
import { adminIds, companyClientIds, logActivity, notifyUsers } from "../notify";
import { mutation, query } from "../rpc";
import { assertRole, badRequest, forbidden, notFound, type CurrentUser } from "../session";

const dateStr = z.string().refine((s) => !Number.isNaN(Date.parse(s)), "Tanggal tidak valid.");

function canReview(user: CurrentUser, a: { consultantId: string }) {
  return user.role === "ADMIN" || (user.role === "KONSULTAN" && a.consultantId === user.id);
}

// ---------- Profil perusahaan (client) ----------

export const companyMine = query(z.object({}), async ({ user }) => {
  if (!user.companyId) throw notFound("Akun Anda belum terhubung ke perusahaan.");
  return db.company.findUniqueOrThrow({
    where: { id: user.companyId },
    include: { users: { where: { role: "CLIENT", status: "ACTIVE" }, select: { id: true, name: true, email: true, phone: true } } },
  });
});

export const companyProfileSave = mutation(
  z.object({
    nib: z.string().trim().min(5, "NIB wajib diisi."),
    scale: z.string().trim().min(2, "Pilih skala usaha."),
    address: z.string().trim().min(5, "Alamat wajib diisi."),
    businessType: z.string().trim().max(200).optional().nullable(),
    picPhone: z.string().trim().max(50).optional().nullable(),
    scopes: z.array(z.string()).min(1, "Pilih minimal satu ruang lingkup kegiatan."),
    facilityNote: z.string().trim().max(1000).optional().nullable(),
  }),
  async ({ user }, input) => {
    assertRole(user, "CLIENT");
    if (!user.companyId) throw forbidden();
    const before = await db.company.findUniqueOrThrow({ where: { id: user.companyId } });
    const c = await db.company.update({ where: { id: user.companyId }, data: { ...input, profileCompletedAt: before.profileCompletedAt ?? new Date() } });
    await logActivity({ actorId: user.id, companyId: c.id, ref: c.name, action: before.profileCompletedAt ? "Profil perusahaan diperbarui" : "Profil perusahaan dilengkapi" });
    return c;
  },
);

// ---------- Daftar & detail ----------

export const assessmentList = query(
  z.object({ q: z.string().optional(), status: z.enum(["DRAFT", "PENGISIAN", "MENUNGGU_REVIEW", "PERLU_KLARIFIKASI", "SELESAI_DITINJAU", "TERBIT"]).optional() }),
  async ({ user }, { q, status }) => {
    const rows = await db.assessment.findMany({
      where: {
        ...assessmentScope(user),
        ...(status ? { status } : {}),
        ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { company: { name: { contains: q, mode: "insensitive" } } }] } : {}),
      },
      include: {
        company: { select: { id: true, name: true } },
        service: { select: { code: true, name: true } },
        consultant: { select: { id: true, name: true } },
        siteConsultants: { select: { id: true, name: true } },
        items: { select: { status: true, answer: true, note: true, finalAnswer: true, aspect: true, _count: { select: { draftEvidences: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(({ items, ...a }) => {
      const options = parseAnswerOptions(a.answerOptions);
      return {
        ...a,
        total: items.length,
        filled: items.filter((i) => isItemFilled(a.method, i, i._count.draftEvidences)).length,
        reviewed: items.filter((i) => i.status === "DITINJAU").length,
        clarification: items.filter((i) => i.status === "PERLU_KLARIFIKASI").length,
        readiness: a.status === "TERBIT" ? computeReadiness(items, options).total.percent : null,
      };
    });
  },
);

export const assessmentDetail = query(z.object({ id: z.string() }), async ({ user }, { id }) => {
  const a = await loadAssessmentFor(user, id);
  if (user.role === "CLIENT" && a.status === "DRAFT") throw notFound();
  const items = await db.assessmentItem.findMany({
    where: { assessmentId: id },
    orderBy: { order: "asc" },
    include: {
      _count: { select: { draftEvidences: true } },
      submissions: { orderBy: { version: "desc" }, take: 1, include: { _count: { select: { evidences: true } } } },
    },
  });
  const options = parseAnswerOptions(a.answerOptions);
  const published = a.status === "TERBIT";
  const showResult = user.role !== "CLIENT" || published;
  const projects = await db.project.findMany({ where: { assessmentId: id }, select: { id: true, code: true, name: true, status: true } });
  const fillOpen = a.status === "PENGISIAN" || a.status === "PERLU_KLARIFIKASI";
  return {
    ...a,
    answerOptions: options,
    items: items.map(({ submissions, _count, ...it }) => ({
      ...it,
      finalAnswer: showResult ? it.finalAnswer : null,
      reviewNote: showResult ? it.reviewNote : null,
      evidenceCount: _count.draftEvidences + (submissions[0]?._count.evidences ?? 0),
      filled: isItemFilled(a.method, it, _count.draftEvidences),
      lastSubmittedAt: submissions[0]?.submittedAt ?? null,
    })),
    readiness: showResult ? computeReadiness(items, options) : null,
    projects,
    can: {
      fill: canFill(user, a) && fillOpen && (user.role !== "CLIENT" || !!a.company.profileCompletedAt),
      needProfile: user.role === "CLIENT" && a.method === "REMOTE" && !a.company.profileCompletedAt,
      submit: canFill(user, a) && a.status === "PENGISIAN",
      review: canReview(user, a) && (a.status === "MENUNGGU_REVIEW" || a.status === "PERLU_KLARIFIKASI" || a.status === "SELESAI_DITINJAU"),
      publish: canReview(user, a) && a.status === "SELESAI_DITINJAU",
      reviewer: canReview(user, a) && a.status !== "TERBIT",
      followUp: user.role === "CLIENT" && published && a.followUp === "BELUM",
      createProject: user.role === "ADMIN" && published,
    },
  };
});

export const assessmentItemDetail = query(z.object({ id: z.string() }), async ({ user }, { id }) => {
  const item = await db.assessmentItem.findUnique({
    where: { id },
    include: {
      draftEvidences: { orderBy: { createdAt: "asc" } },
      submissions: { orderBy: { version: "desc" }, include: { evidences: { orderBy: { createdAt: "asc" } } } },
    },
  });
  if (!item) throw notFound("Item tidak ditemukan.");
  const a = await loadAssessmentFor(user, item.assessmentId);
  const siblings = await db.assessmentItem.findMany({ where: { assessmentId: a.id }, orderBy: { order: "asc" }, select: { id: true } });
  const idx = siblings.findIndex((s) => s.id === id);
  const people = await db.user.findMany({
    where: { id: { in: [item.filledById ?? "", item.reviewedById ?? "", ...item.submissions.map((s) => s.submittedById)] } },
    select: { id: true, name: true, role: true },
  });
  const name = (uid?: string | null) => people.find((p) => p.id === uid)?.name ?? null;
  const showResult = user.role !== "CLIENT" || a.status === "TERBIT";
  const open = a.status === "PENGISIAN" || (a.status === "PERLU_KLARIFIKASI" && item.status === "PERLU_KLARIFIKASI");
  const fillAllowed = canFill(user, a) && open && (user.role !== "CLIENT" || !!a.company.profileCompletedAt);
  return {
    ...item,
    finalAnswer: showResult ? item.finalAnswer : null,
    reviewNote: showResult ? item.reviewNote : null,
    filledByName: name(item.filledById),
    reviewedByName: name(item.reviewedById),
    submissions: item.submissions.map((s) => ({ ...s, submittedByName: name(s.submittedById) })),
    assessment: {
      id: a.id,
      code: a.code,
      status: a.status,
      method: a.method,
      company: a.company.name,
      service: a.service.name,
      consultant: a.consultant.name,
      answerOptions: parseAnswerOptions(a.answerOptions),
    },
    position: { index: idx + 1, total: siblings.length, prevId: siblings[idx - 1]?.id ?? null, nextId: siblings[idx + 1]?.id ?? null },
    can: {
      fill: fillAllowed,
      clarify: fillAllowed && a.status === "PERLU_KLARIFIKASI",
      review: canReview(user, a) && ["MENUNGGU_REVIEW", "PERLU_KLARIFIKASI", "SELESAI_DITINJAU"].includes(a.status) && item.status !== "PERLU_KLARIFIKASI",
    },
  };
});

// ---------- Penugasan (Admin) ----------

export const assessmentAssign = mutation(
  z.object({
    companyId: z.string().min(1, "Pilih perusahaan."),
    templateId: z.string().min(1, "Pilih template checklist."),
    consultantId: z.string().min(1, "Pilih konsultan reviewer."),
    siteConsultantIds: z.array(z.string()).default([]),
    method: z.enum(["REMOTE", "SITE_VISIT"]),
    targetDate: dateStr.optional().nullable(),
  }),
  async ({ user }, input) => {
    assertRole(user, "ADMIN");
    const siteIds = input.method === "SITE_VISIT" ? [...new Set(input.siteConsultantIds)].filter((id) => id !== input.consultantId) : [];
    if (input.method === "SITE_VISIT" && !siteIds.length) {
      throw badRequest("Site Visit membutuhkan minimal 2 konsultan: pilih konsultan pengisi yang berbeda dari reviewer.");
    }
    const validSite = await db.user.count({ where: { id: { in: siteIds }, role: "KONSULTAN", status: "ACTIVE" } });
    if (validSite !== siteIds.length) throw badRequest("Konsultan pengisi tidak valid.");
    const t = await db.template.findUnique({
      where: { id: input.templateId },
      include: { aspects: { orderBy: { order: "asc" }, include: { items: { orderBy: { order: "asc" } } } } },
    });
    if (!t || t.kind !== "GAP") throw badRequest("Template Gap Analysis tidak ditemukan.");
    const items = t.aspects.flatMap((asp) => asp.items.map((it) => ({ asp, it })));
    if (!items.length) throw badRequest("Template belum memiliki item.");
    const code = await nextCode("GA");
    const a = await db.assessment.create({
      data: {
        code,
        companyId: input.companyId,
        templateId: t.id,
        serviceId: t.serviceId,
        consultantId: input.consultantId,
        siteConsultants: { connect: siteIds.map((id) => ({ id })) },
        method: input.method,
        status: "PENGISIAN",
        targetDate: input.targetDate ? new Date(input.targetDate) : null,
        answerOptions: parseAnswerOptions(t.answerOptions) as object[],
        createdById: user.id,
        items: {
          create: items.map(({ asp, it }, order) => ({
            aspect: asp.name,
            code: it.code,
            title: it.title,
            guidance: it.guidance,
            evidenceTypes: it.evidenceTypes,
            order,
          })),
        },
      },
    });
    await logActivity({ actorId: user.id, companyId: input.companyId, assessmentId: a.id, ref: code, action: `Gap Analysis ${t.name} ditugaskan (${METHOD_LABEL[input.method]})` });
    if (input.method === "REMOTE") {
      await notifyUsers(await companyClientIds(input.companyId), {
        title: `Gap Analysis ${code} siap diisi`,
        message: `${t.name}. Isi keterangan dan unggah bukti untuk setiap item.`,
        link: `/gap-analysis/${a.id}`,
        type: "TINDAKAN",
      });
    } else {
      await notifyUsers(await companyClientIds(input.companyId), { title: `Gap Analysis ${code} dijadwalkan`, message: `${t.name} - Site Visit oleh konsultan AGAVI.`, link: `/gap-analysis/${a.id}`, type: "INFO" });
      await notifyUsers(siteIds, { title: `Anda ditugaskan mengisi ${code}`, message: `${t.name} - Site Visit`, link: `/gap-analysis/${a.id}`, type: "TINDAKAN" });
    }
    await notifyUsers([input.consultantId], { title: `Anda ditugaskan mereview ${code}`, message: `${t.name} - ${METHOD_LABEL[input.method]}`, link: `/gap-analysis/${a.id}`, type: "INFO" });
    return a;
  },
);

// ---------- Pengisian ----------

export const itemSaveAnswer = mutation(
  z.object({ id: z.string(), answer: z.string().optional().nullable(), note: z.string().max(4000).optional().nullable() }),
  async ({ user }, { id, answer, note }) => {
    const { item, assessment } = await assertCanEditItem(user, id);
    const options = parseAnswerOptions(assessment.answerOptions);
    const value = assessment.method === "SITE_VISIT" ? (answer ?? null) : null;
    if (value && !options.some((o) => o.value === value)) throw badRequest("Pilihan kesesuaian tidak valid.");
    const evidenceCount = await db.evidence.count({ where: { draftItemId: id } });
    const filled = isItemFilled(assessment.method, { answer: value, note: note ?? null }, evidenceCount);
    await db.assessmentItem.update({
      where: { id },
      data: {
        answer: value,
        note: note?.trim() || null,
        filledById: user.id,
        filledAt: new Date(),
        status: item.status === "PERLU_KLARIFIKASI" ? "PERLU_KLARIFIKASI" : filled ? "TERISI" : "BELUM_DIISI",
      },
    });
    return { ok: true, filled };
  },
);

/** Kirim seluruh checklist untuk review. Remote: keterangan dan bukti wajib. Site Visit: kesesuaian dan keterangan wajib. */
export const assessmentSubmit = mutation(z.object({ id: z.string() }), async ({ user }, { id }) => {
  const a = await loadAssessmentFor(user, id);
  if (!canFill(user, a)) throw forbidden();
  if (a.status !== "PENGISIAN") throw badRequest("Checklist sudah dikirim.");
  if (user.role === "CLIENT" && !a.company.profileCompletedAt) throw badRequest("Lengkapi profil perusahaan terlebih dahulu.");
  const items = await db.assessmentItem.findMany({ where: { assessmentId: id }, orderBy: { order: "asc" }, include: { _count: { select: { draftEvidences: true } } } });
  const missing = items.filter((i) => !isItemFilled(a.method, i, i._count.draftEvidences));
  if (missing.length) {
    const rule = a.method === "SITE_VISIT" ? "kesesuaian dan keterangan wajib" : "keterangan dan bukti wajib";
    throw badRequest(`${missing.length} item belum lengkap (${rule}). Mulai dari ${missing[0].code}.`);
  }
  await db.$transaction(async (tx) => {
    for (const it of items) {
      const version = (await tx.submission.count({ where: { assessmentItemId: it.id } })) + 1;
      const sub = await tx.submission.create({ data: { assessmentItemId: it.id, version, answer: it.answer, note: it.note, submittedById: it.filledById ?? user.id } });
      await tx.evidence.updateMany({ where: { draftItemId: it.id }, data: { draftItemId: null, submissionId: sub.id } });
    }
    await tx.assessmentItem.updateMany({ where: { assessmentId: id }, data: { status: "TERISI" } });
    await tx.assessment.update({ where: { id }, data: { status: "MENUNGGU_REVIEW", submittedAt: new Date() } });
  });
  await logActivity({ actorId: user.id, companyId: a.companyId, assessmentId: id, ref: a.code, action: `Checklist Gap Analysis dikirim untuk review (${items.length} item)`, before: { status: "PENGISIAN" }, after: { status: "MENUNGGU_REVIEW" } });
  await notifyUsers([a.consultantId], { title: `${a.code} siap direview`, message: `${a.company.name} mengirim ${items.length} jawaban.`, link: `/gap-analysis/${id}`, type: "TINDAKAN" }, user.id);
  if (user.role === "KONSULTAN") {
    await notifyUsers(await companyClientIds(a.companyId), { title: `${a.code} sedang direview`, message: "Pengisian site visit telah dikirim oleh konsultan.", link: `/gap-analysis/${id}` });
  }
  return { ok: true };
});

/** Kirim jawaban klarifikasi untuk satu item. */
export const itemSubmitClarification = mutation(z.object({ id: z.string() }), async ({ user }, { id }) => {
  const { item, assessment } = await assertCanEditItem(user, id);
  if (assessment.status !== "PERLU_KLARIFIKASI" || item.status !== "PERLU_KLARIFIKASI") throw badRequest("Item ini tidak sedang diminta klarifikasi.");
  const drafts = await db.evidence.count({ where: { draftItemId: id } });
  if (!isItemFilled(assessment.method, item, drafts)) {
    throw badRequest(assessment.method === "SITE_VISIT" ? "Kesesuaian dan penjelasan klarifikasi wajib diisi." : "Penjelasan klarifikasi dan bukti wajib diisi.");
  }
  const version = (await db.submission.count({ where: { assessmentItemId: id } })) + 1;
  const remaining = await db.$transaction(async (tx) => {
    const sub = await tx.submission.create({ data: { assessmentItemId: id, version, answer: item.answer, note: item.note, submittedById: user.id } });
    await tx.evidence.updateMany({ where: { draftItemId: id }, data: { draftItemId: null, submissionId: sub.id } });
    await tx.assessmentItem.update({ where: { id }, data: { status: "TERISI" } });
    const left = await tx.assessmentItem.count({ where: { assessmentId: assessment.id, status: "PERLU_KLARIFIKASI" } });
    if (left === 0) await tx.assessment.update({ where: { id: assessment.id }, data: { status: "MENUNGGU_REVIEW" } });
    return left;
  });
  await logActivity({ actorId: user.id, companyId: assessment.companyId, assessmentId: assessment.id, ref: `${assessment.code} / ${item.code}`, action: `Klarifikasi ${item.code} dikirim (versi ${version})` });
  await notifyUsers([assessment.consultantId], {
    title: `Klarifikasi masuk: ${item.code}`,
    message: `${assessment.company.name}${remaining ? `, ${remaining} item lagi menunggu klarifikasi` : ", semua klarifikasi sudah dikirim"}.`,
    link: `/gap-analysis/item/${id}`,
    type: "TINDAKAN",
  });
  return { ok: true, remaining };
});

// ---------- Review konsultan ----------

async function refreshReviewStatus(assessmentId: string) {
  const [clar, notReviewed] = await Promise.all([
    db.assessmentItem.count({ where: { assessmentId, status: "PERLU_KLARIFIKASI" } }),
    db.assessmentItem.count({ where: { assessmentId, status: { not: "DITINJAU" } } }),
  ]);
  const status = clar > 0 ? "PERLU_KLARIFIKASI" : notReviewed > 0 ? "MENUNGGU_REVIEW" : "SELESAI_DITINJAU";
  await db.assessment.update({ where: { id: assessmentId }, data: { status } });
  return status;
}

export const itemReview = mutation(
  z.object({ id: z.string(), finalAnswer: z.string().min(1, "Pilih hasil penilaian."), reviewNote: z.string().trim().min(3, "Catatan & rekomendasi wajib diisi.") }),
  async ({ user }, { id, finalAnswer, reviewNote }) => {
    const item = await db.assessmentItem.findUnique({ where: { id }, include: { submissions: { orderBy: { version: "desc" }, take: 1 } } });
    if (!item) throw notFound();
    const a = await loadAssessmentFor(user, item.assessmentId);
    if (!canReview(user, a)) throw forbidden();
    if (!["MENUNGGU_REVIEW", "PERLU_KLARIFIKASI", "SELESAI_DITINJAU"].includes(a.status) || item.status === "PERLU_KLARIFIKASI") {
      throw badRequest("Item ini belum bisa dinilai.");
    }
    const options = parseAnswerOptions(a.answerOptions);
    if (!answerCategory(options, finalAnswer)) throw badRequest("Hasil penilaian tidak valid.");
    await db.assessmentItem.update({ where: { id }, data: { finalAnswer, reviewNote, status: "DITINJAU", reviewedById: user.id, reviewedAt: new Date() } });
    if (item.submissions[0]) {
      await db.submission.update({ where: { id: item.submissions[0].id }, data: { decision: "DITINJAU", reviewNote, reviewedById: user.id, reviewedAt: new Date() } });
    }
    const status = await refreshReviewStatus(a.id);
    return { ok: true, status };
  },
);

export const itemRequestClarification = mutation(
  z.object({ id: z.string(), note: z.string().trim().min(5, "Jelaskan bukti apa yang perlu diperjelas.") }),
  async ({ user }, { id, note }) => {
    const item = await db.assessmentItem.findUnique({ where: { id }, include: { submissions: { orderBy: { version: "desc" }, take: 1 } } });
    if (!item) throw notFound();
    const a = await loadAssessmentFor(user, item.assessmentId);
    if (!canReview(user, a)) throw forbidden();
    if (!["MENUNGGU_REVIEW", "PERLU_KLARIFIKASI", "SELESAI_DITINJAU"].includes(a.status)) throw badRequest("Klarifikasi hanya bisa diminta saat review.");
    await db.assessmentItem.update({ where: { id }, data: { status: "PERLU_KLARIFIKASI", clarificationNote: note, finalAnswer: null } });
    if (item.submissions[0]) {
      await db.submission.update({ where: { id: item.submissions[0].id }, data: { decision: "PERLU_KLARIFIKASI", reviewNote: note, reviewedById: user.id, reviewedAt: new Date() } });
    }
    await refreshReviewStatus(a.id);
    await logActivity({ actorId: user.id, companyId: a.companyId, assessmentId: a.id, ref: `${a.code} / ${item.code}`, action: `Bukti ${item.code} diminta klarifikasi` });
    await notifyUsers(await companyClientIds(a.companyId), {
      title: `Perlu klarifikasi: ${item.code}`,
      message: note,
      link: `/gap-analysis/item/${id}`,
      type: "TINDAKAN",
    });
    return { ok: true };
  },
);

export const assessmentPublish = mutation(z.object({ id: z.string(), summary: z.string().trim().min(10, "Tuliskan ringkasan temuan utama.") }), async ({ user }, { id, summary }) => {
  const a = await loadAssessmentFor(user, id);
  if (!canReview(user, a)) throw forbidden();
  if (a.status !== "SELESAI_DITINJAU") throw badRequest("Semua item harus sudah ditinjau sebelum hasil diterbitkan.");
  await db.assessment.update({ where: { id }, data: { status: "TERBIT", publishedAt: new Date(), summary } });
  await logActivity({ actorId: user.id, companyId: a.companyId, assessmentId: id, ref: a.code, action: "Hasil Gap Analysis diterbitkan", before: { status: a.status }, after: { status: "TERBIT" } });
  await notifyUsers(await companyClientIds(a.companyId), { title: `Hasil ${a.code} telah terbit`, message: `Laporan dan rekomendasi ${a.service.name} dapat dilihat.`, link: `/gap-analysis/${id}/hasil`, type: "INFO" });
  return { ok: true };
});

/** Pilihan client setelah konsultasi hasil. Tidak otomatis membuat proyek. */
export const assessmentFollowUp = mutation(z.object({ id: z.string(), choice: z.enum(["LANJUT", "TUNDA"]) }), async ({ user }, { id, choice }) => {
  const a = await loadAssessmentFor(user, id);
  if (a.status !== "TERBIT") throw badRequest("Hasil belum terbit.");
  if (user.role !== "CLIENT" && user.role !== "ADMIN") throw forbidden();
  await db.assessment.update({ where: { id }, data: { followUp: choice } });
  await logActivity({ actorId: user.id, companyId: a.companyId, assessmentId: id, ref: a.code, action: choice === "LANJUT" ? "Client berminat melanjutkan pendampingan" : "Client memilih menunda pendampingan" });
  await notifyUsers([a.consultantId, ...(await adminIds())], {
    title: choice === "LANJUT" ? `${a.company.name} ingin lanjut pendampingan` : `${a.company.name} menunda pendampingan`,
    message: `${a.code}. ${choice === "LANJUT" ? "Konfirmasi ruang lingkup & kesepakatan, lalu buat proyek." : "Hasil GA disimpan sebagai arsip."}`,
    link: `/gap-analysis/${id}`,
    type: choice === "LANJUT" ? "TINDAKAN" : "INFO",
  }, user.id);
  return { ok: true };
});
