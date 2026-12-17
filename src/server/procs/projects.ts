import "server-only";
import { z } from "zod";
import { db, nextCode } from "@/lib/db";
import { computeProgress, deadlineTone, EVIDENCE_TYPES, PRIORITY_ORDER, PROJECT_STATUS_LABEL, STATUS_TRANSITIONS } from "@/lib/domain";
import type { Prisma } from "@/generated/prisma/client";
import { loadProjectAsLead, loadProjectAsStaff, loadProjectFor, projectScope } from "../access";
import { assertCanEditItem, assertCanEditTaskDraft, refreshItemFilled } from "../guards";
import { adminIds, companyClientIds, logActivity, notifyUsers, projectMemberIds } from "../notify";
import { mutation, query } from "../rpc";
import { assertRole, badRequest, notFound } from "../session";

const dateStr = z.string().refine((s) => !Number.isNaN(Date.parse(s)), "Tanggal tidak valid.");
const userName = { select: { id: true, name: true } } as const;

// ---------- Daftar & detail proyek ----------

export const projectList = query(
  z.object({ q: z.string().optional(), status: z.enum(["PERSIAPAN", "BERJALAN", "DITUNDA", "FINALISASI", "SELESAI"]).optional() }),
  async ({ user }, { q, status }) => {
    const projects = await db.project.findMany({
      where: {
        ...projectScope(user),
        ...(status ? { status } : {}),
        ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }, { company: { name: { contains: q, mode: "insensitive" } } }] } : {}),
      },
      include: {
        company: { select: { id: true, name: true } },
        service: { select: { code: true, name: true } },
        members: { include: { user: userName } },
        tasks: { select: { status: true, applicable: true } },
        reports: { orderBy: { version: "desc" }, take: 1, select: { status: true, version: true } },
        approvals: { where: { status: "MENUNGGU", type: "PENUTUPAN" }, select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return projects.map(({ tasks, reports, approvals, ...p }) => {
      const progress = computeProgress(tasks);
      return {
        ...p,
        progress,
        lead: p.members.find((m) => m.isLead)?.user ?? null,
        myRole: p.members.find((m) => m.userId === user.id)?.isLead ? "Lead" : p.members.some((m) => m.userId === user.id) ? "Anggota" : null,
        pendingReview: progress.counts.MENUNGGU_REVIEW,
        deadline: deadlineTone(p.targetDate, p.status === "SELESAI"),
        reportStatus: reports[0]?.status ?? null,
        closingPending: approvals.length > 0,
      };
    });
  },
);

export const projectDetail = query(z.object({ id: z.string() }), async ({ user }, { id }) => {
  const { isLead, isMember } = await loadProjectFor(user, id);
  const project = await db.project.findUniqueOrThrow({
    where: { id },
    include: {
      company: true,
      service: true,
      assessment: { select: { id: true, code: true, status: true } },
      members: { include: { user: { select: { id: true, name: true, title: true } } }, orderBy: { isLead: "desc" } },
      tasks: {
        orderBy: [{ order: "asc" }],
        include: { submissions: { orderBy: { version: "desc" }, take: 1, select: { submittedAt: true, decision: true, reviewNote: true } } },
      },
      reports: { orderBy: { version: "desc" }, take: 1 },
      approvals: { where: { status: "MENUNGGU" }, orderBy: { createdAt: "desc" } },
    },
  });
  const picIds = [...new Set(project.tasks.map((t) => t.picUserId).filter(Boolean))] as string[];
  const pics = await db.user.findMany({ where: { id: { in: picIds } }, select: { id: true, name: true } });
  const tasks = project.tasks
    .map(({ submissions, ...t }) => ({
      ...t,
      pic: pics.find((p) => p.id === t.picUserId) ?? null,
      lastSubmittedAt: submissions[0]?.submittedAt ?? null,
      lastReviewNote: submissions[0]?.reviewNote ?? null,
      deadline: deadlineTone(t.dueDate, t.status === "ACC"),
    }))
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity));
  const clients = await db.user.findMany({ where: { companyId: project.companyId, role: "CLIENT", status: "ACTIVE" }, select: { id: true, name: true } });
  return {
    ...project,
    tasks,
    clients,
    progress: computeProgress(project.tasks),
    deadline: deadlineTone(project.targetDate, project.status === "SELESAI"),
    latestReport: project.reports[0] ?? null,
    reports: undefined,
    can: {
      manage: user.role === "ADMIN" || isMember,
      lead: user.role === "ADMIN" || isLead,
      admin: user.role === "ADMIN",
      client: user.role === "CLIENT",
    },
  };
});

// ---------- Membuat proyek ----------

export const projectFormOptions = query(z.object({ companyId: z.string().optional() }), async ({ user }, { companyId }) => {
  assertRole(user, "ADMIN");
  const [companies, services, consultants, templates] = await Promise.all([
    db.company.findMany({ where: { active: true }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    db.service.findMany({ where: { active: true }, orderBy: { code: "asc" } }),
    db.user.findMany({ where: { role: "KONSULTAN", status: "ACTIVE" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.template.findMany({
      where: { kind: "PENDAMPINGAN", status: { in: ["AKTIF", "DRAFT"] } },
      select: { id: true, code: true, name: true, serviceId: true, status: true },
    }),
  ]);
  const assessments = companyId
    ? await db.assessment.findMany({
        where: { companyId, status: "TERBIT" },
        select: {
          id: true,
          code: true,
          serviceId: true,
          answerOptions: true,
          items: { orderBy: { order: "asc" }, select: { id: true, code: true, aspect: true, title: true, finalAnswer: true, reviewNote: true } },
        },
        orderBy: { createdAt: "desc" },
      })
    : [];
  return { companies, services, consultants, templates, assessments };
});

export const projectCreate = mutation(
  z.object({
    companyId: z.string().min(1, "Pilih perusahaan."),
    name: z.string().trim().min(3, "Nama proyek wajib diisi."),
    serviceId: z.string().min(1, "Pilih layanan."),
    assessmentId: z.string().optional().nullable(),
    leadId: z.string().min(1, "Pilih lead konsultan."),
    memberIds: z.array(z.string()).default([]),
    startDate: dateStr,
    targetDate: dateStr,
    templateId: z.string().optional().nullable(),
    findingItemIds: z.array(z.string()).default([]),
  }),
  async ({ user }, input) => {
    assertRole(user, "ADMIN");
    const start = new Date(input.startDate);
    const target = new Date(input.targetDate);
    if (target < start) throw badRequest("Target selesai harus setelah tanggal mulai.");
    const members = [...new Set([input.leadId, ...input.memberIds])];

    const tasks: Omit<Prisma.TaskCreateManyProjectInput, "code" | "order">[] = [];
    if (input.templateId) {
      const t = await db.template.findUnique({
        where: { id: input.templateId },
        include: { aspects: { orderBy: { order: "asc" }, include: { items: { orderBy: { order: "asc" } } } } },
      });
      if (!t || t.kind !== "PENDAMPINGAN") throw badRequest("Template pendampingan tidak ditemukan.");
      for (const a of t.aspects)
        for (const it of a.items)
          tasks.push({
            title: it.title,
            instructions: it.guidance,
            aspect: a.name,
            priority: it.defaultPriority,
            evidenceTypes: it.evidenceTypes,
            dueDate: it.dueOffsetDays != null ? new Date(start.getTime() + it.dueOffsetDays * 86400000) : null,
            applicable: true,
          });
    }
    if (input.findingItemIds.length) {
      if (!input.assessmentId) throw badRequest("Pilih Gap Analysis terkait untuk memakai temuannya.");
      const items = await db.assessmentItem.findMany({ where: { id: { in: input.findingItemIds }, assessmentId: input.assessmentId }, orderBy: { order: "asc" } });
      for (const it of items)
        tasks.push({
          title: it.title,
          instructions: it.reviewNote ? `Rekomendasi GA: ${it.reviewNote}` : null,
          aspect: it.aspect,
          priority: "TINGGI",
          evidenceTypes: it.evidenceTypes,
          sourceItemId: it.id,
          applicable: true,
        });
    }

    const code = await nextCode("PRJ");
    const clients = await companyClientIds(input.companyId);
    const project = await db.project.create({
      data: {
        code,
        name: input.name,
        companyId: input.companyId,
        serviceId: input.serviceId,
        assessmentId: input.assessmentId || null,
        startDate: start,
        targetDate: target,
        createdById: user.id,
        members: { create: members.map((userId) => ({ userId, isLead: userId === input.leadId })) },
        tasks: {
          create: tasks.map((t, i) => ({ ...t, code: `TASK-${String(i + 1).padStart(3, "0")}`, order: i, picUserId: clients[0] ?? null })),
        },
      },
    });
    if (input.assessmentId) await db.assessment.update({ where: { id: input.assessmentId }, data: { followUp: "LANJUT" } });
    await logActivity({ actorId: user.id, companyId: input.companyId, projectId: project.id, ref: code, action: `Proyek dibuat (${tasks.length} tugas awal)` });
    await notifyUsers(members, { title: `Anda ditugaskan di ${code}`, message: `${input.name}`, link: `/proyek/${project.id}`, type: "INFO" }, user.id);
    return project;
  },
);

/** Persiapan -> Berjalan (kick-off). Tidak perlu ACC Admin. */
export const projectActivate = mutation(z.object({ id: z.string() }), async ({ user }, { id }) => {
  const { project } = await loadProjectAsLead(user, id);
  if (project.status !== "PERSIAPAN") throw badRequest("Proyek sudah aktif.");
  const count = await db.task.count({ where: { projectId: id, applicable: true } });
  if (!count) throw badRequest("Tambahkan minimal satu tugas sebelum memulai proyek.");
  await db.project.update({ where: { id }, data: { status: "BERJALAN" } });
  await logActivity({ actorId: user.id, companyId: project.companyId, projectId: id, ref: project.code, action: "Kick-off: proyek mulai berjalan", before: { status: "PERSIAPAN" }, after: { status: "BERJALAN" } });
  await notifyUsers(await companyClientIds(project.companyId), {
    title: `Proyek ${project.code} dimulai`,
    message: `${project.name} sudah berjalan. Cek checklist pekerjaan Anda.`,
    link: `/proyek/${id}`,
    type: "TINDAKAN",
  });
  return { ok: true };
});

export const projectUpdateTeam = mutation(z.object({ id: z.string(), leadId: z.string(), memberIds: z.array(z.string()) }), async ({ user }, input) => {
  const { project } = await loadProjectAsLead(user, input.id);
  const members = [...new Set([input.leadId, ...input.memberIds])];
  await db.$transaction([
    db.projectMember.deleteMany({ where: { projectId: input.id } }),
    db.projectMember.createMany({ data: members.map((userId) => ({ projectId: input.id, userId, isLead: userId === input.leadId })) }),
  ]);
  await logActivity({ actorId: user.id, projectId: input.id, companyId: project.companyId, ref: project.code, action: "Tim konsultan diperbarui" });
  return { ok: true };
});

/** Target selesai hanya diubah Admin, berdasarkan kesepakatan client & konsultan. Tercatat di riwayat. */
export const projectChangeTarget = mutation(
  z.object({ id: z.string(), targetDate: dateStr, reason: z.string().trim().min(5, "Tuliskan alasan/kesepakatan perubahan.") }),
  async ({ user }, { id, targetDate, reason }) => {
    assertRole(user, "ADMIN");
    const p = await db.project.findUnique({ where: { id } });
    if (!p) throw notFound();
    const next = new Date(targetDate);
    await db.project.update({ where: { id }, data: { targetDate: next } });
    await logActivity({
      actorId: user.id,
      companyId: p.companyId,
      projectId: id,
      ref: p.code,
      action: `Target selesai diubah: ${reason}`,
      before: { targetDate: p.targetDate.toISOString() },
      after: { targetDate: next.toISOString() },
    });
    await notifyUsers([...(await companyClientIds(p.companyId)), ...(await projectMemberIds(id))], {
      title: `Target ${p.code} diperbarui`,
      message: `Target selesai menjadi ${next.toLocaleDateString("id-ID", { dateStyle: "long" })}. ${reason}`,
      link: `/proyek/${id}`,
    });
    return { ok: true };
  },
);

/** Perubahan status oleh konsultan diajukan ke Admin; Admin bisa langsung mengubah. */
export const projectRequestStatus = mutation(
  z.object({ id: z.string(), to: z.enum(["BERJALAN", "DITUNDA"]), note: z.string().trim().min(5, "Tuliskan alasan perubahan status.") }),
  async ({ user }, { id, to, note }) => {
    const { project } = await loadProjectAsLead(user, id);
    if (!STATUS_TRANSITIONS[project.status]?.includes(to)) throw badRequest("Perubahan status ini tidak diizinkan.");
    if (user.role === "ADMIN") {
      await db.project.update({ where: { id }, data: { status: to } });
      await logActivity({ actorId: user.id, projectId: id, companyId: project.companyId, ref: project.code, action: `Status proyek diubah Admin: ${note}`, before: { status: project.status }, after: { status: to } });
      return { applied: true };
    }
    const pending = await db.approvalRequest.findFirst({ where: { projectId: id, status: "MENUNGGU", type: "PERUBAHAN_STATUS" } });
    if (pending) throw badRequest("Masih ada permintaan perubahan status yang menunggu ACC Admin.");
    const apr = await db.approvalRequest.create({
      data: { code: await nextCode("APR"), projectId: id, type: "PERUBAHAN_STATUS", payload: { from: project.status, to }, note, requestedById: user.id },
    });
    await logActivity({ actorId: user.id, projectId: id, companyId: project.companyId, ref: apr.code, action: `Mengajukan perubahan status ke ${PROJECT_STATUS_LABEL[to]}` });
    await notifyUsers(await adminIds(), { title: `Permintaan ACC ${apr.code}`, message: `${project.code}: ubah status ke ${PROJECT_STATUS_LABEL[to]}. ${note}`, link: `/admin/persetujuan/${apr.id}`, type: "TINDAKAN" });
    return { applied: false };
  },
);

// ---------- Tugas ----------

export const taskSave = mutation(
  z.object({
    id: z.string().optional(),
    projectId: z.string(),
    title: z.string().trim().min(3, "Nama pekerjaan wajib diisi."),
    instructions: z.string().trim().max(4000).optional().nullable(),
    aspect: z.string().trim().max(200).optional().nullable(),
    priority: z.enum(["TINGGI", "SEDANG", "RENDAH"]),
    dueDate: dateStr.optional().nullable(),
    picUserId: z.string().optional().nullable(),
    evidenceTypes: z.array(z.enum(EVIDENCE_TYPES)).default([]),
    applicable: z.boolean().default(true),
  }),
  async ({ user }, { id, projectId, dueDate, ...data }) => {
    const { project } = await loadProjectAsStaff(user, projectId);
    if (project.status === "SELESAI") throw badRequest("Proyek sudah selesai.");
    const payload = { ...data, dueDate: dueDate ? new Date(dueDate) : null };
    if (id) {
      const before = await db.task.findUnique({ where: { id } });
      if (!before || before.projectId !== projectId) throw notFound();
      const t = await db.task.update({ where: { id }, data: payload });
      if (before.dueDate?.getTime() !== t.dueDate?.getTime() || before.priority !== t.priority) {
        await logActivity({
          actorId: user.id,
          projectId,
          companyId: project.companyId,
          ref: t.code,
          action: `Tugas diperbarui: ${t.title}`,
          before: { dueDate: before.dueDate?.toISOString() ?? null, priority: before.priority },
          after: { dueDate: t.dueDate?.toISOString() ?? null, priority: t.priority },
        });
      }
      return t;
    }
    const last = await db.task.findFirst({ where: { projectId }, orderBy: { order: "desc" } });
    const n = (await db.task.count({ where: { projectId } })) + 1;
    let code = `TASK-${String(n).padStart(3, "0")}`;
    while (await db.task.findUnique({ where: { projectId_code: { projectId, code } } })) code = `TASK-${String(Number(code.slice(5)) + 1).padStart(3, "0")}`;
    const t = await db.task.create({ data: { ...payload, projectId, code, order: (last?.order ?? -1) + 1 } });
    await logActivity({ actorId: user.id, projectId, companyId: project.companyId, ref: t.code, action: `Tugas ditambahkan: ${t.title}` });
    if (project.status === "BERJALAN") {
      await notifyUsers(await companyClientIds(project.companyId), { title: `Tugas baru: ${t.title}`, message: `${project.code} - prioritas ${t.priority.toLowerCase()}`, link: `/tugas/${t.id}`, type: "TINDAKAN" });
    }
    return t;
  },
);

export const taskDelete = mutation(z.object({ id: z.string() }), async ({ user }, { id }) => {
  const task = await db.task.findUnique({ where: { id } });
  if (!task) throw notFound();
  const { project } = await loadProjectAsStaff(user, task.projectId);
  if (task.status === "ACC") throw badRequest("Tugas yang sudah ACC tidak dapat dihapus. Tandai 'tidak berlaku' bila perlu.");
  await db.task.delete({ where: { id } });
  await logActivity({ actorId: user.id, projectId: task.projectId, companyId: project.companyId, ref: task.code, action: `Tugas dihapus: ${task.title}` });
  return { ok: true };
});

export const taskDetail = query(z.object({ id: z.string() }), async ({ user }, { id }) => {
  const task = await db.task.findUnique({
    where: { id },
    include: {
      draftEvidences: { orderBy: { createdAt: "asc" } },
      submissions: { orderBy: { version: "desc" }, include: { evidences: { orderBy: { createdAt: "asc" } } } },
      sourceItem: { select: { code: true, title: true, reviewNote: true, assessment: { select: { id: true, code: true } } } },
    },
  });
  if (!task) throw notFound("Tugas tidak ditemukan.");
  const { project, isMember } = await loadProjectFor(user, task.projectId);
  const people = await db.user.findMany({
    where: { id: { in: [...task.submissions.flatMap((s) => [s.submittedById, s.reviewedById ?? ""]), task.picUserId ?? ""] } },
    select: { id: true, name: true },
  });
  const name = (uid?: string | null) => people.find((p) => p.id === uid)?.name ?? "-";
  const lead = await db.projectMember.findFirst({ where: { projectId: project.id, isLead: true }, include: { user: userName } });
  return {
    ...task,
    pic: task.picUserId ? { id: task.picUserId, name: name(task.picUserId) } : null,
    submissions: task.submissions.map((s) => ({ ...s, submittedByName: name(s.submittedById), reviewedByName: s.reviewedById ? name(s.reviewedById) : null })),
    project: { id: project.id, code: project.code, name: project.name, status: project.status, company: project.company.name },
    reviewer: lead?.user ?? null,
    deadline: deadlineTone(task.dueDate, task.status === "ACC"),
    can: {
      edit: user.role === "CLIENT" && project.status === "BERJALAN" && ["BELUM_DIKIRIM", "DRAFT", "PERLU_REVISI"].includes(task.status),
      review: (user.role === "ADMIN" || isMember) && task.status === "MENUNGGU_REVIEW",
      manage: user.role === "ADMIN" || isMember,
    },
  };
});

export const taskSaveDraft = mutation(z.object({ id: z.string(), note: z.string().max(4000) }), async ({ user }, { id, note }) => {
  const { task } = await assertCanEditTaskDraft(user, id);
  await db.task.update({ where: { id }, data: { draftNote: note, status: task.status === "BELUM_DIKIRIM" ? "DRAFT" : task.status } });
  return { ok: true };
});

export const taskSubmit = mutation(z.object({ id: z.string(), note: z.string().trim().max(4000) }), async ({ user }, { id, note }) => {
  const { task, project } = await assertCanEditTaskDraft(user, id);
  const drafts = await db.evidence.findMany({ where: { draftTaskId: id } });
  if (!drafts.length) throw badRequest("Lampirkan minimal satu bukti (file atau link) sebelum mengirim.");
  if (!note) throw badRequest("Tuliskan keterangan pekerjaan/perubahan yang dilakukan.");
  const version = (await db.submission.count({ where: { taskId: id } })) + 1;
  const isRevision = task.status === "PERLU_REVISI";
  await db.$transaction(async (tx) => {
    const sub = await tx.submission.create({ data: { taskId: id, version, note, submittedById: user.id } });
    await tx.evidence.updateMany({ where: { draftTaskId: id }, data: { draftTaskId: null, submissionId: sub.id } });
    await tx.task.update({ where: { id }, data: { status: "MENUNGGU_REVIEW", draftNote: null } });
  });
  await logActivity({
    actorId: user.id,
    projectId: project.id,
    companyId: project.companyId,
    ref: task.code,
    action: `${isRevision ? "Perbaikan" : "Bukti"} ${task.title} dikirim (versi ${version})`,
    before: { status: task.status },
    after: { status: "MENUNGGU_REVIEW" },
  });
  await notifyUsers(await projectMemberIds(project.id), {
    title: `${isRevision ? "Revisi" : "Bukti"} masuk: ${task.title}`,
    message: `${project.company.name} - ${project.code} mengirim versi ${version}.`,
    link: `/tugas/${id}`,
    type: "TINDAKAN",
  });
  return { ok: true };
});

export const taskReview = mutation(
  z.object({
    id: z.string(),
    decision: z.enum(["ACC", "PERLU_REVISI"]),
    note: z.string().trim().min(3, "Catatan review wajib diisi."),
    revisionDueDate: dateStr.optional().nullable(),
  }),
  async ({ user }, { id, decision, note, revisionDueDate }) => {
    const task = await db.task.findUnique({ where: { id }, include: { submissions: { orderBy: { version: "desc" }, take: 1 } } });
    if (!task) throw notFound();
    const { project } = await loadProjectAsStaff(user, task.projectId);
    const sub = task.submissions[0];
    if (task.status !== "MENUNGGU_REVIEW" || !sub || sub.decision) throw badRequest("Tidak ada kiriman yang menunggu review.");
    if (decision === "PERLU_REVISI" && !revisionDueDate) throw badRequest("Tentukan tenggat revisi.");
    const due = revisionDueDate ? new Date(revisionDueDate) : null;
    await db.$transaction([
      db.submission.update({ where: { id: sub.id }, data: { decision, reviewNote: note, revisionDueDate: due, reviewedById: user.id, reviewedAt: new Date() } }),
      db.task.update({ where: { id }, data: { status: decision, ...(due ? { dueDate: due } : {}) } }),
    ]);
    await logActivity({
      actorId: user.id,
      projectId: project.id,
      companyId: project.companyId,
      ref: task.code,
      action: decision === "ACC" ? `${task.title} di-ACC` : `${task.title} diminta revisi`,
      before: { status: "MENUNGGU_REVIEW" },
      after: { status: decision },
    });
    await notifyUsers(await companyClientIds(project.companyId), {
      title: decision === "ACC" ? `ACC: ${task.title}` : `Perlu revisi: ${task.title}`,
      message: decision === "ACC" ? `Pekerjaan diterima. ${note}` : `${note}${due ? ` Batas revisi ${due.toLocaleDateString("id-ID", { dateStyle: "long" })}.` : ""}`,
      link: `/tugas/${id}`,
      type: decision === "ACC" ? "UPDATE" : "TINDAKAN",
    });
    return { ok: true };
  },
);

// ---------- Bukti (link & hapus draft) ----------

export const evidenceAddLink = mutation(
  z.object({
    target: z.enum(["task", "item"]),
    id: z.string(),
    url: z.string().trim().url("Link tidak valid.").refine((u) => /^https?:\/\//i.test(u), "Link harus diawali http:// atau https://"),
    name: z.string().trim().max(200).optional(),
  }),
  async ({ user }, { target, id, url, name }) => {
    if (target === "task") await assertCanEditTaskDraft(user, id);
    else await assertCanEditItem(user, id);
    const ev = await db.evidence.create({
      data: {
        kind: "LINK",
        url,
        name: name || (/docs\.google\.com/.test(url) ? "Google Docs" : url.replace(/^https?:\/\//, "").slice(0, 60)),
        uploadedById: user.id,
        ...(target === "task" ? { draftTaskId: id } : { draftItemId: id }),
      },
    });
    if (target === "task") await db.task.updateMany({ where: { id, status: "BELUM_DIKIRIM" }, data: { status: "DRAFT" } });
    else await refreshItemFilled(id);
    return ev;
  },
);

export const evidenceRemoveDraft = mutation(z.object({ id: z.string() }), async ({ user }, { id }) => {
  const ev = await db.evidence.findUnique({ where: { id } });
  if (!ev || (!ev.draftTaskId && !ev.draftItemId)) throw badRequest("Bukti yang sudah dikirim tidak dapat dihapus.");
  if (ev.draftTaskId) await assertCanEditTaskDraft(user, ev.draftTaskId);
  if (ev.draftItemId) await assertCanEditItem(user, ev.draftItemId);
  await db.evidence.delete({ where: { id } });
  if (ev.draftItemId) await refreshItemFilled(ev.draftItemId);
  if (ev.storageKey) {
    const { removeFile } = await import("../storage");
    await removeFile(ev.storageKey);
  }
  return { ok: true };
});

// ---------- Antrean review konsultan ----------

export const reviewQueue = query(z.object({ status: z.enum(["MENUNGGU_REVIEW", "PERLU_REVISI", "ACC"]).optional() }), async ({ user }, { status }) => {
  assertRole(user, "ADMIN", "KONSULTAN");
  const scope = { project: projectScope(user) };
  const [counts, tasks] = await Promise.all([
    db.task.groupBy({ by: ["status"], where: { ...scope, applicable: true }, _count: true }),
    db.task.findMany({
      where: { ...scope, applicable: true, status: status ?? { in: ["MENUNGGU_REVIEW", "PERLU_REVISI"] } },
      include: {
        project: { select: { id: true, code: true, company: { select: { name: true } } } },
        submissions: { orderBy: { version: "desc" }, take: 1, select: { submittedAt: true, version: true } },
      },
      orderBy: [{ createdAt: "asc" }],
      take: 200,
    }),
  ]);
  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  return {
    counts: { MENUNGGU_REVIEW: count("MENUNGGU_REVIEW"), PERLU_REVISI: count("PERLU_REVISI"), ACC: count("ACC") },
    tasks: tasks
      .map(({ submissions, ...t }) => ({ ...t, submittedAt: submissions[0]?.submittedAt ?? null, version: submissions[0]?.version ?? 0, deadline: deadlineTone(t.dueDate, t.status === "ACC") }))
      .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || (a.submittedAt?.getTime() ?? 0) - (b.submittedAt?.getTime() ?? 0)),
  };
});

// ---------- Catatan internal ----------

export const noteList = query(z.object({ projectId: z.string().optional() }), async ({ user }, { projectId }) => {
  assertRole(user, "ADMIN", "KONSULTAN");
  if (projectId) await loadProjectAsStaff(user, projectId);
  const notes = await db.internalNote.findMany({
    where: projectId ? { projectId } : { project: projectScope(user) },
    include: { project: { select: { id: true, code: true, name: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const authors = await db.user.findMany({ where: { id: { in: notes.map((n) => n.authorId) } }, select: { id: true, name: true } });
  return notes.map((n) => ({ ...n, authorName: authors.find((a) => a.id === n.authorId)?.name ?? "-" }));
});

export const noteCreate = mutation(
  z.object({ projectId: z.string().min(1, "Pilih proyek."), title: z.string().trim().min(3, "Judul wajib diisi."), body: z.string().trim().min(3, "Isi catatan wajib diisi.") }),
  async ({ user }, input) => {
    await loadProjectAsStaff(user, input.projectId);
    return db.internalNote.create({ data: { ...input, authorId: user.id } });
  },
);
