import "server-only";
import { z } from "zod";
import { db, nextCode } from "@/lib/db";
import { computeProgress, PROJECT_STATUS_LABEL } from "@/lib/domain";
import type { ProjectStatus } from "@/generated/prisma/enums";
import { assessmentScope, loadProjectAsLead, loadProjectFor, projectScope } from "../access";
import { adminIds, companyClientIds, logActivity, notifyUsers, projectMemberIds } from "../notify";
import { mutation, query } from "../rpc";
import { assertRole, badRequest, forbidden, notFound } from "../session";

const dateStr = z.string().refine((s) => !Number.isNaN(Date.parse(s)), "Tanggal tidak valid.");
const TESTIMONI_URL = process.env.TESTIMONI_URL || null;

// ---------- Laporan akhir ----------

export const reportList = query(z.object({ kind: z.enum(["GAP", "PENDAMPINGAN"]).optional() }), async ({ user }, { kind }) => {
  const [reports, gas] = await Promise.all([
    kind === "GAP"
      ? []
      : db.finalReport.findMany({
          where: { project: projectScope(user), status: { not: "DIGANTI" } },
          include: { project: { select: { id: true, code: true, name: true, company: { select: { name: true } } } } },
          orderBy: { createdAt: "desc" },
        }),
    kind === "PENDAMPINGAN"
      ? []
      : db.assessment.findMany({
          where: {
            ...(user.role === "KONSULTAN" ? assessmentScope(user) : user.role === "CLIENT" ? { companyId: user.companyId ?? "_" } : {}),
            status: { in: user.role === "CLIENT" ? ["TERBIT"] : ["SELESAI_DITINJAU", "TERBIT"] },
          },
          include: { company: { select: { name: true } }, service: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        }),
  ]);
  return {
    rows: [
      ...gas.map((a) => ({
        id: a.id,
        kind: "GAP" as const,
        ref: a.code,
        title: `Hasil Gap Analysis ${a.service.name}`,
        company: a.company.name,
        status: a.status === "TERBIT" ? "Final" : "Draft",
        date: a.publishedAt ?? a.createdAt,
      })),
      ...reports.map((r) => ({
        id: r.project.id,
        kind: "PENDAMPINGAN" as const,
        ref: r.project.code,
        title: `Laporan Akhir ${r.project.name}`,
        company: r.project.company.name,
        status: r.status === "DISETUJUI_KLIEN" ? "Final" : "Ditinjau",
        date: r.createdAt,
      })),
    ].sort((a, b) => b.date.getTime() - a.date.getTime()),
  };
});

export const closingDetail = query(z.object({ projectId: z.string() }), async ({ user }, { projectId }) => {
  const { project, isLead } = await loadProjectFor(user, projectId);
  const [reports, tasks, approvals] = await Promise.all([
    db.finalReport.findMany({ where: { projectId }, orderBy: { version: "desc" }, include: { responses: { orderBy: { createdAt: "asc" } } } }),
    db.task.findMany({ where: { projectId }, select: { status: true, applicable: true } }),
    db.approvalRequest.findMany({ where: { projectId, type: "PENUTUPAN" }, orderBy: { createdAt: "desc" } }),
  ]);
  const people = await db.user.findMany({
    where: { id: { in: [...reports.flatMap((r) => [r.uploadedById, r.clientDecidedById ?? "", ...r.responses.map((x) => x.authorId)]), ...approvals.map((a) => a.decidedById ?? "")] } },
    select: { id: true, name: true },
  });
  const name = (id?: string | null) => people.find((p) => p.id === id)?.name ?? null;
  const progress = computeProgress(tasks);
  const latest = reports[0] ?? null;
  const pendingClosing = approvals.find((a) => a.status === "MENUNGGU") ?? null;
  const checks = {
    allAcc: progress.total > 0 && progress.done === progress.total,
    hasReport: !!latest,
    clientApproved: latest?.status === "DISETUJUI_KLIEN",
  };
  return {
    project: { id: project.id, code: project.code, name: project.name, status: project.status, company: project.company.name, service: project.service.name, completedAt: project.completedAt },
    progress,
    reports: reports.map((r) => ({ ...r, uploadedByName: name(r.uploadedById), clientDecidedByName: name(r.clientDecidedById), responses: r.responses.map((x) => ({ ...x, authorName: name(x.authorId) })) })),
    approvals: approvals.map((a) => ({ ...a, decidedByName: name(a.decidedById) })),
    checks,
    pendingClosing,
    testimoniUrl: project.status === "SELESAI" ? TESTIMONI_URL : null,
    can: {
      upload: (user.role === "ADMIN" || isLead) && ["BERJALAN", "FINALISASI"].includes(project.status),
      respond: user.role === "CLIENT" && latest?.status === "MENUNGGU_KLIEN",
      requestClose: (user.role === "ADMIN" || isLead) && project.status === "FINALISASI" && !pendingClosing && checks.allAcc && checks.hasReport && checks.clientApproved,
    },
  };
});

/** Lead mengajukan laporan akhir (file PDF sudah diunggah lewat /api/upload?target=report:<id>). */
export const reportSubmit = mutation(
  z.object({ projectId: z.string(), uploadId: z.string(), completionDate: dateStr, coverNote: z.string().trim().max(4000).optional().nullable() }),
  async ({ user }, input) => {
    const { project } = await loadProjectAsLead(user, input.projectId);
    if (!["BERJALAN", "FINALISASI"].includes(project.status)) throw badRequest("Laporan akhir hanya untuk proyek yang berjalan.");
    const upload = await db.evidence.findUnique({ where: { id: input.uploadId } });
    if (!upload?.storageKey || upload.uploadedById !== user.id || upload.submissionId || upload.draftTaskId || upload.draftItemId || upload.mime !== "application/pdf") {
      throw badRequest("File laporan tidak valid. Unggah ulang PDF.");
    }
    const version = (await db.finalReport.count({ where: { projectId: input.projectId } })) + 1;
    await db.$transaction([
      db.finalReport.updateMany({ where: { projectId: input.projectId, status: { in: ["MENUNGGU_KLIEN", "DITANGGAPI"] } }, data: { status: "DIGANTI" } }),
      db.finalReport.create({
        data: {
          projectId: input.projectId,
          version,
          fileName: upload.name,
          storageKey: upload.storageKey,
          size: upload.size ?? 0,
          completionDate: new Date(input.completionDate),
          coverNote: input.coverNote,
          uploadedById: user.id,
        },
      }),
      db.evidence.delete({ where: { id: upload.id } }),
      db.project.update({ where: { id: input.projectId }, data: { status: "FINALISASI" } }),
    ]);
    await logActivity({ actorId: user.id, projectId: project.id, companyId: project.companyId, ref: project.code, action: `Laporan akhir versi ${version} diajukan ke client`, before: { status: project.status }, after: { status: "FINALISASI" } });
    await notifyUsers(await companyClientIds(project.companyId), {
      title: `Laporan akhir ${project.code} siap ditinjau`,
      message: "Silakan pratinjau laporan, lalu setujui hasil atau ajukan tanggapan.",
      link: `/proyek/${project.id}/laporan`,
      type: "TINDAKAN",
    });
    return { ok: true };
  },
);

export const reportClientDecision = mutation(
  z.discriminatedUnion("decision", [
    z.object({ projectId: z.string(), decision: z.literal("SETUJU"), confirm: z.literal(true, { error: "Centang konfirmasi terlebih dahulu." }) }),
    z.object({ projectId: z.string(), decision: z.literal("TANGGAPAN"), category: z.string().min(2), body: z.string().trim().min(10, "Tuliskan tanggapan Anda.") }),
  ]),
  async ({ user }, input) => {
    assertRole(user, "CLIENT");
    const { project } = await loadProjectFor(user, input.projectId);
    const report = await db.finalReport.findFirst({ where: { projectId: input.projectId }, orderBy: { version: "desc" } });
    if (!report || report.status !== "MENUNGGU_KLIEN") throw badRequest("Tidak ada laporan yang menunggu tanggapan.");
    const lead = await projectMemberIds(project.id, true);
    if (input.decision === "SETUJU") {
      await db.finalReport.update({ where: { id: report.id }, data: { status: "DISETUJUI_KLIEN", clientDecidedById: user.id, clientDecidedAt: new Date() } });
      await logActivity({ actorId: user.id, projectId: project.id, companyId: project.companyId, ref: `${project.code} / laporan v${report.version}`, action: "Client menyetujui laporan akhir" });
      await notifyUsers(lead, { title: `Client menyetujui laporan ${project.code}`, message: "Ajukan penutupan proyek ke Admin.", link: `/proyek/${project.id}/laporan`, type: "TINDAKAN" });
    } else {
      await db.$transaction([
        db.clientResponse.create({ data: { reportId: report.id, category: input.category, body: input.body, authorId: user.id } }),
        db.finalReport.update({ where: { id: report.id }, data: { status: "DITANGGAPI", clientDecidedById: user.id, clientDecidedAt: new Date() } }),
      ]);
      await logActivity({ actorId: user.id, projectId: project.id, companyId: project.companyId, ref: `${project.code} / laporan v${report.version}`, action: `Client mengirim tanggapan laporan: ${input.category}` });
      await notifyUsers([...lead, ...(await adminIds())], { title: `Tanggapan client untuk laporan ${project.code}`, message: `${input.category}: ${input.body}`, link: `/proyek/${project.id}/laporan`, type: "TINDAKAN" });
    }
    return { ok: true };
  },
);

/** Lead mengajukan penutupan setelah semua syarat terpenuhi. */
export const closingRequest = mutation(z.object({ projectId: z.string(), note: z.string().trim().max(2000).optional() }), async ({ user }, { projectId, note }) => {
  const { project } = await loadProjectAsLead(user, projectId);
  const detail = await closingDetail.run({ user }, { projectId });
  if (!detail.can.requestClose) throw badRequest("Syarat penutupan belum terpenuhi.");
  const apr = await db.approvalRequest.create({ data: { code: await nextCode("APR"), projectId, type: "PENUTUPAN", note, requestedById: user.id } });
  await logActivity({ actorId: user.id, projectId, companyId: project.companyId, ref: apr.code, action: "Penutupan proyek diajukan ke Admin" });
  await notifyUsers(await adminIds(), { title: `Permintaan penutupan ${project.code}`, message: `${project.company.name} - ${project.name}`, link: `/admin/persetujuan/${apr.id}`, type: "TINDAKAN" }, user.id);
  return apr;
});

// ---------- Persetujuan (Admin) ----------

export const approvalList = query(z.object({ status: z.enum(["MENUNGGU", "DISETUJUI", "DITOLAK"]).optional() }), async ({ user }, { status }) => {
  assertRole(user, "ADMIN");
  const rows = await db.approvalRequest.findMany({
    where: status ? { status } : {},
    include: { project: { select: { id: true, code: true, name: true, company: { select: { name: true } } } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });
  const people = await db.user.findMany({ where: { id: { in: rows.map((r) => r.requestedById) } }, select: { id: true, name: true } });
  return rows.map((r) => ({ ...r, requestedByName: people.find((p) => p.id === r.requestedById)?.name ?? "-" }));
});

export const approvalDetail = query(z.object({ id: z.string() }), async ({ user }, { id }) => {
  assertRole(user, "ADMIN");
  const apr = await db.approvalRequest.findUnique({ where: { id }, include: { project: { include: { company: true } } } });
  if (!apr) throw notFound();
  const closing = await closingDetail.run({ user }, { projectId: apr.projectId });
  const requester = await db.user.findUnique({ where: { id: apr.requestedById }, select: { name: true } });
  return { ...apr, requestedByName: requester?.name ?? "-", closing };
});

export const approvalDecide = mutation(
  z.object({ id: z.string(), approve: z.boolean(), note: z.string().trim().min(3, "Tuliskan catatan keputusan.") }),
  async ({ user }, { id, approve, note }) => {
    assertRole(user, "ADMIN");
    const apr = await db.approvalRequest.findUnique({ where: { id }, include: { project: true } });
    if (!apr) throw notFound();
    if (apr.status !== "MENUNGGU") throw badRequest("Permintaan ini sudah diputuskan.");
    const p = apr.project;
    let after: ProjectStatus | null = null;
    if (approve) {
      if (apr.type === "PENUTUPAN") after = "SELESAI";
      else {
        const payload = apr.payload as { from?: string; to?: ProjectStatus } | null;
        if (!payload?.to) throw badRequest("Data permintaan tidak lengkap.");
        if (payload.from !== p.status) throw badRequest("Status proyek sudah berubah sejak permintaan diajukan. Tolak permintaan ini.");
        after = payload.to;
      }
    }
    await db.$transaction([
      db.approvalRequest.update({ where: { id }, data: { status: approve ? "DISETUJUI" : "DITOLAK", decidedById: user.id, decisionNote: note, decidedAt: new Date() } }),
      ...(after ? [db.project.update({ where: { id: p.id }, data: { status: after, ...(after === "SELESAI" ? { completedAt: new Date() } : {}) } })] : []),
    ]);
    await logActivity({
      actorId: user.id,
      projectId: p.id,
      companyId: p.companyId,
      ref: apr.code,
      action: `${approve ? "ACC" : "Tolak"} ${apr.type === "PENUTUPAN" ? "penutupan proyek" : "perubahan status"}: ${note}`,
      ...(after ? { before: { status: p.status }, after: { status: after } } : {}),
    });
    const members = await projectMemberIds(p.id);
    await notifyUsers(members, {
      title: `${apr.code} ${approve ? "disetujui" : "ditolak"} Admin`,
      message: `${p.code}: ${note}`,
      link: `/proyek/${p.id}`,
      type: approve ? "UPDATE" : "TINDAKAN",
    });
    if (after) {
      await notifyUsers(await companyClientIds(p.companyId), {
        title: after === "SELESAI" ? `Proyek ${p.code} selesai` : `Status ${p.code}: ${PROJECT_STATUS_LABEL[after]}`,
        message: after === "SELESAI" ? "Terima kasih. Mohon isi form testimoni AGAVI." : note,
        link: after === "SELESAI" ? `/proyek/${p.id}/laporan` : `/proyek/${p.id}`,
      });
    }
    return { ok: true };
  },
);

// ---------- Notifikasi ----------

export const notificationList = query(z.object({ unreadOnly: z.boolean().optional() }), async ({ user }, { unreadOnly }) => {
  const [rows, unread] = await Promise.all([
    db.notification.findMany({ where: { userId: user.id, ...(unreadOnly ? { readAt: null } : {}) }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  return { rows, unread };
});

export const notificationRead = mutation(z.object({ id: z.string().optional() }), async ({ user }, { id }) => {
  await db.notification.updateMany({ where: { userId: user.id, readAt: null, ...(id ? { id } : {}) }, data: { readAt: new Date() } });
  return { ok: true };
});

// ---------- Riwayat aktivitas ----------

export const activityList = query(
  z.object({ projectId: z.string().optional(), assessmentId: z.string().optional(), companyId: z.string().optional(), limit: z.number().int().max(300).optional() }),
  async ({ user }, input) => {
    let where: object;
    if (input.projectId) {
      await loadProjectFor(user, input.projectId);
      where = { projectId: input.projectId };
    } else if (input.assessmentId) {
      const { loadAssessmentFor } = await import("../access");
      await loadAssessmentFor(user, input.assessmentId);
      where = { assessmentId: input.assessmentId };
    } else if (user.role === "CLIENT") {
      where = { companyId: user.companyId ?? "_" };
    } else if (user.role === "KONSULTAN") {
      const [projects, assessments] = await Promise.all([
        db.project.findMany({ where: projectScope(user), select: { id: true } }),
        db.assessment.findMany({ where: assessmentScope(user), select: { id: true } }),
      ]);
      where = { OR: [{ projectId: { in: projects.map((p) => p.id) } }, { assessmentId: { in: assessments.map((a) => a.id) } }] };
    } else {
      where = input.companyId ? { companyId: input.companyId } : {};
    }
    const rows = await db.activityLog.findMany({ where, orderBy: { createdAt: "desc" }, take: input.limit ?? 100 });
    const actors = await db.user.findMany({ where: { id: { in: rows.map((r) => r.actorId ?? "") } }, select: { id: true, name: true, role: true } });
    return rows.map((r) => {
      const a = actors.find((x) => x.id === r.actorId);
      return { ...r, actorName: a?.name ?? "Sistem", actorRole: a?.role ?? null };
    });
  },
);

// ---------- Dashboard ----------

export const dashboard = query(z.object({}), async ({ user }) => {
  if (user.role === "ADMIN") {
    const [companies, gaActive, gaReview, projects, approvals] = await Promise.all([
      db.company.count({ where: { active: true } }),
      db.assessment.count({ where: { status: { not: "TERBIT" } } }),
      db.assessment.count({ where: { status: "MENUNGGU_REVIEW" } }),
      db.project.count({ where: { status: { in: ["BERJALAN", "FINALISASI"] } } }),
      db.approvalRequest.count({ where: { status: "MENUNGGU" } }),
    ]);
    return { role: "ADMIN" as const, companies, gaActive, gaReview, projects, approvals };
  }
  if (user.role === "KONSULTAN") {
    const [gaActive, gaReview, projects, leadCount, review, revisi] = await Promise.all([
      db.assessment.count({ where: { ...assessmentScope(user), status: { not: "TERBIT" } } }),
      db.assessment.count({ where: { consultantId: user.id, status: "MENUNGGU_REVIEW" } }),
      db.project.count({ where: { ...projectScope(user), status: { not: "SELESAI" } } }),
      db.projectMember.count({ where: { userId: user.id, isLead: true, project: { status: { not: "SELESAI" } } } }),
      db.task.count({ where: { project: projectScope(user), status: "MENUNGGU_REVIEW" } }),
      db.task.count({ where: { project: projectScope(user), status: "PERLU_REVISI" } }),
    ]);
    return { role: "KONSULTAN" as const, gaActive, gaReview, projects, leadCount, review, revisi };
  }
  if (!user.companyId) throw forbidden();
  const [company, gaPublished, projects] = await Promise.all([
    db.company.findUnique({ where: { id: user.companyId }, select: { profileCompletedAt: true } }),
    db.assessment.findMany({ where: { companyId: user.companyId, status: { not: "DRAFT" } }, select: { id: true, code: true, status: true, service: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    db.project.findMany({
      where: { companyId: user.companyId },
      include: { service: true, members: { where: { isLead: true }, include: { user: { select: { name: true } } } }, tasks: { select: { status: true, applicable: true, priority: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const active = projects.filter((p) => p.status !== "SELESAI");
  const tasks = await db.task.findMany({
    where: { project: { companyId: user.companyId, status: "BERJALAN" }, applicable: true, status: { in: ["PERLU_REVISI", "BELUM_DIKIRIM", "DRAFT", "MENUNGGU_REVIEW"] } },
    include: { project: { select: { code: true } } },
  });
  const rank: Record<string, number> = { PERLU_REVISI: 0, BELUM_DIKIRIM: 1, DRAFT: 1, MENUNGGU_REVIEW: 3 };
  const prio: Record<string, number> = { TINGGI: 0, SEDANG: 1, RENDAH: 2 };
  const todo = tasks
    .sort((a, b) => rank[a.status] - rank[b.status] || prio[a.priority] - prio[b.priority] || (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity))
    .slice(0, 8);
  const actionableGa = gaPublished.filter((g) => g.status === "PENGISIAN" || g.status === "PERLU_KLARIFIKASI");
  const reportPending = await db.finalReport.findMany({ where: { project: { companyId: user.companyId }, status: "MENUNGGU_KLIEN" }, include: { project: { select: { id: true, code: true } } } });
  const urgent = (p: (typeof active)[number]) => p.tasks.filter((t) => t.applicable && t.priority === "TINGGI" && t.status !== "ACC").length;
  const main = [...active].sort((a, b) => urgent(b) - urgent(a) || a.targetDate.getTime() - b.targetDate.getTime())[0];
  return {
    role: "CLIENT" as const,
    profileComplete: !!company?.profileCompletedAt,
    gaPublished: gaPublished.filter((g) => g.status === "TERBIT").length,
    assessments: actionableGa,
    projectsActive: active.length,
    revisi: tasks.filter((t) => t.status === "PERLU_REVISI").length,
    mainProject: main
      ? { id: main.id, code: main.code, name: main.name, service: main.service.name, status: main.status, targetDate: main.targetDate, lead: main.members[0]?.user.name ?? null, progress: computeProgress(main.tasks) }
      : null,
    todo,
    reportPending,
  };
});
