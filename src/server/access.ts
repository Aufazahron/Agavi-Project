import "server-only";
import { db } from "@/lib/db";
import { forbidden, notFound, type CurrentUser } from "./session";

/**
 * Hak akses proyek:
 * - Admin: semua proyek
 * - Konsultan: hanya proyek tempat ia lead/anggota
 * - Client: hanya proyek perusahaannya
 */
export async function loadProjectFor(user: CurrentUser, projectId: string) {
  const project = await db.project.findUnique({
    where: { id: projectId },
    include: { members: true, company: true, service: true },
  });
  if (!project) throw notFound("Proyek tidak ditemukan.");
  const member = project.members.find((m) => m.userId === user.id);
  if (user.role === "KONSULTAN" && !member) throw forbidden("Proyek ini tidak ditugaskan kepada Anda.");
  if (user.role === "CLIENT" && project.companyId !== user.companyId) throw forbidden();
  return { project, isLead: !!member?.isLead, isMember: !!member };
}

/** Konsultan anggota proyek (lead atau anggota) atau Admin. */
export async function loadProjectAsStaff(user: CurrentUser, projectId: string) {
  if (user.role === "CLIENT") throw forbidden();
  return loadProjectFor(user, projectId);
}

/** Hanya lead konsultan proyek atau Admin. */
export async function loadProjectAsLead(user: CurrentUser, projectId: string) {
  const res = await loadProjectAsStaff(user, projectId);
  if (user.role === "KONSULTAN" && !res.isLead) throw forbidden("Hanya lead konsultan yang dapat melakukan ini.");
  return res;
}

export async function loadAssessmentFor(user: CurrentUser, assessmentId: string) {
  const assessment = await db.assessment.findUnique({
    where: { id: assessmentId },
    include: { company: true, service: true, consultant: { select: { id: true, name: true } }, siteConsultants: { select: { id: true, name: true } } },
  });
  if (!assessment) throw notFound("Gap Analysis tidak ditemukan.");
  if (user.role === "KONSULTAN" && assessment.consultantId !== user.id && !assessment.siteConsultants.some((c) => c.id === user.id)) {
    throw forbidden("Gap Analysis ini tidak ditugaskan kepada Anda.");
  }
  if (user.role === "CLIENT" && assessment.companyId !== user.companyId) throw forbidden();
  return assessment;
}

/** Filter Prisma untuk daftar proyek yang boleh dilihat pengguna. */
export function projectScope(user: CurrentUser) {
  if (user.role === "ADMIN") return {};
  if (user.role === "KONSULTAN") return { members: { some: { userId: user.id } } };
  return { companyId: user.companyId ?? "__none__" };
}

export function assessmentScope(user: CurrentUser) {
  if (user.role === "ADMIN") return {};
  if (user.role === "KONSULTAN") return { OR: [{ consultantId: user.id }, { siteConsultants: { some: { id: user.id } } }] };
  return { companyId: user.companyId ?? "__none__", status: { not: "DRAFT" as const } };
}

/**
 * Pengisi Gap Analysis: client untuk metode Remote, konsultan pengisi untuk Site Visit.
 * Reviewer tidak pernah mengisi checklist yang ia nilai sendiri.
 */
export function canFillAssessment(user: CurrentUser, a: { method: string; siteConsultants: { id: string }[] }) {
  if (a.method === "SITE_VISIT") return user.role === "KONSULTAN" && a.siteConsultants.some((c) => c.id === user.id);
  return user.role === "CLIENT";
}

/** Remote: keterangan dan bukti wajib. Site Visit: kesesuaian dan keterangan wajib. */
export function isItemFilled(method: string, item: { answer: string | null; note: string | null }, evidenceCount: number) {
  if (!item.note?.trim()) return false;
  return method === "SITE_VISIT" ? !!item.answer : evidenceCount > 0;
}

/** Cek akses ke file bukti (evidence) berdasarkan tugas/item tempatnya berada. */
export async function canReadEvidence(user: CurrentUser, evidenceId: string) {
  const ev = await db.evidence.findUnique({
    where: { id: evidenceId },
    include: {
      submission: { select: { taskId: true, task: { select: { projectId: true } }, assessmentItem: { select: { assessmentId: true } } } },
      draftTask: { select: { projectId: true } },
      draftItem: { select: { assessmentId: true } },
    },
  });
  if (!ev) throw notFound("File tidak ditemukan.");
  if (user.role === "ADMIN" || ev.uploadedById === user.id) return ev;
  const projectId = ev.submission?.task?.projectId ?? ev.draftTask?.projectId;
  const assessmentId = ev.submission?.assessmentItem?.assessmentId ?? ev.draftItem?.assessmentId;
  if (projectId) await loadProjectFor(user, projectId);
  else if (assessmentId) await loadAssessmentFor(user, assessmentId);
  else throw forbidden();
  return ev;
}
