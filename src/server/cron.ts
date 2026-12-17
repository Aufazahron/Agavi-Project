import cron from "node-cron";
import { db } from "@/lib/db";
import { daysUntil, NEAR_DAYS } from "@/lib/domain";
import { companyClientIds, notifyUsers, projectMemberIds } from "./notify";

/**
 * Pengingat tenggat harian (07.00 WIB):
 * - client: tugas yang mendekati tenggat (<= 3 hari) atau sudah lewat
 * - lead konsultan: ringkasan tugas yang lewat tenggat di proyeknya
 */
export async function runDeadlineReminders(now = new Date()) {
  const tasks = await db.task.findMany({
    where: {
      applicable: true,
      status: { in: ["BELUM_DIKIRIM", "DRAFT", "PERLU_REVISI"] },
      dueDate: { not: null, lte: new Date(now.getTime() + 3 * 86400000) },
      project: { status: "BERJALAN" },
    },
    include: { project: { select: { id: true, code: true, companyId: true } } },
  });
  const byProject = new Map<string, typeof tasks>();
  for (const t of tasks) byProject.set(t.projectId, [...(byProject.get(t.projectId) ?? []), t]);

  for (const [projectId, list] of byProject) {
    const p = list[0].project;
    const overdue = list.filter((t) => daysUntil(t.dueDate!, now) < 0);
    const near = list.filter((t) => daysUntil(t.dueDate!, now) >= 0);
    const lines = [
      ...overdue.map((t) => `• ${t.code} ${t.title} — lewat ${-daysUntil(t.dueDate!, now)} hari`),
      ...near.map((t) => `• ${t.code} ${t.title} — ${daysUntil(t.dueDate!, now) === 0 ? "hari ini" : `${daysUntil(t.dueDate!, now)} hari lagi`}`),
    ];
    await notifyUsers(await companyClientIds(p.companyId), {
      title: `Pengingat tenggat ${p.code}: ${list.length} tugas`,
      message: lines.join("\n"),
      link: `/proyek/${projectId}`,
      type: "TINDAKAN",
    });
    if (overdue.length) {
      await notifyUsers(await projectMemberIds(projectId, true), {
        title: `${p.code}: ${overdue.length} tugas lewat tenggat`,
        message: overdue.map((t) => `• ${t.code} ${t.title}`).join("\n"),
        link: `/proyek/${projectId}`,
        type: "INFO",
        email: false,
      });
    }
  }
  return { projects: byProject.size, tasks: tasks.length, nearDays: NEAR_DAYS };
}

const g = globalThis as unknown as { __agaviCron?: boolean };

export function startCron() {
  if (g.__agaviCron || process.env.DISABLE_CRON === "true") return;
  g.__agaviCron = true;
  cron.schedule(
    "0 7 * * *",
    () => {
      runDeadlineReminders()
        .then((r) => console.log(`[cron] pengingat tenggat: ${r.tasks} tugas di ${r.projects} proyek`))
        .catch((e) => console.error("[cron] gagal", e));
    },
    { timezone: "Asia/Jakarta" },
  );
  console.log("[cron] pengingat tenggat harian aktif (07.00 WIB)");
}
