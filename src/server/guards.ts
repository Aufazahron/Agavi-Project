import "server-only";
import { db } from "@/lib/db";
import { canFillAssessment, isItemFilled, loadAssessmentFor, loadProjectFor } from "./access";
import { badRequest, forbidden, notFound, type CurrentUser } from "./session";

/** Client boleh mengubah draft bukti tugas selama proyek berjalan dan tugas belum masuk review/ACC. */
export async function assertCanEditTaskDraft(user: CurrentUser, taskId: string) {
  const task = await db.task.findUnique({ where: { id: taskId } });
  if (!task) throw notFound("Tugas tidak ditemukan.");
  const { project } = await loadProjectFor(user, task.projectId);
  if (user.role !== "CLIENT") throw forbidden("Bukti pekerjaan dikirim oleh client.");
  if (project.status !== "BERJALAN") throw badRequest("Proyek tidak sedang berjalan.");
  if (!["BELUM_DIKIRIM", "DRAFT", "PERLU_REVISI"].includes(task.status)) {
    throw badRequest("Bukti sedang direview atau sudah ACC, jadi belum bisa diubah.");
  }
  return { task, project };
}

/**
 * Pengisi Gap Analysis: client untuk Remote, konsultan pengisi untuk Site Visit.
 * Item bisa diubah saat tahap Pengisian, atau saat konsultan meminta klarifikasi untuk item itu.
 */
export async function assertCanEditItem(user: CurrentUser, itemId: string) {
  const item = await db.assessmentItem.findUnique({ where: { id: itemId } });
  if (!item) throw notFound("Item tidak ditemukan.");
  const assessment = await loadAssessmentFor(user, item.assessmentId);
  if (!canFillAssessment(user, assessment)) throw forbidden("Anda tidak dapat mengisi item ini.");
  if (user.role === "CLIENT" && !assessment.company.profileCompletedAt) {
    throw badRequest("Lengkapi profil perusahaan terlebih dahulu sebelum mengisi Gap Analysis.");
  }
  const open =
    assessment.status === "PENGISIAN" || (assessment.status === "PERLU_KLARIFIKASI" && item.status === "PERLU_KLARIFIKASI");
  if (!open) throw badRequest("Item ini sedang terkunci untuk review.");
  return { item, assessment };
}

/** Selaraskan status Terisi/Belum Diisi dengan isian dan bukti draft saat tahap Pengisian. */
export async function refreshItemFilled(itemId: string) {
  const item = await db.assessmentItem.findUnique({
    where: { id: itemId },
    include: { assessment: { select: { method: true } }, _count: { select: { draftEvidences: true } } },
  });
  if (!item || item.status === "PERLU_KLARIFIKASI" || item.status === "DITINJAU") return false;
  const filled = isItemFilled(item.assessment.method, item, item._count.draftEvidences);
  const status = filled ? "TERISI" : "BELUM_DIISI";
  if (item.status !== status) await db.assessmentItem.update({ where: { id: itemId }, data: { status } });
  return filled;
}
