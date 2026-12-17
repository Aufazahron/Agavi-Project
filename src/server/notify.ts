import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

let transporter: Transporter | null | undefined;
function getTransport() {
  if (transporter !== undefined) return transporter;
  transporter = process.env.SMTP_HOST
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 587),
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      })
    : null;
  return transporter;
}

/** Kirim email. Tanpa SMTP_HOST, email hanya dicatat ke log server (mode development). */
export async function sendMail(to: string, subject: string, text: string) {
  const t = getTransport();
  if (!t) {
    console.log(`\n[email] Kepada: ${to}\n[email] Subjek: ${subject}\n${text}\n`);
    return;
  }
  try {
    await t.sendMail({ from: process.env.MAIL_FROM, to, subject, text });
  } catch (err) {
    console.error("[email] gagal mengirim", err);
  }
}

export interface NotifyInput {
  title: string;
  message: string;
  link?: string;
  type?: "TINDAKAN" | "UPDATE" | "INFO";
  email?: boolean;
}

/** Notifikasi in-app (+ email) ke sejumlah pengguna. Pelaku tidak menerima notifikasinya sendiri. */
export async function notifyUsers(userIds: string[], input: NotifyInput, exceptUserId?: string) {
  const ids = [...new Set(userIds)].filter((id) => id && id !== exceptUserId);
  if (!ids.length) return;
  await db.notification.createMany({
    data: ids.map((userId) => ({
      userId,
      title: input.title,
      message: input.message,
      link: input.link,
      type: input.type ?? "UPDATE",
    })),
  });
  if (input.email !== false) {
    const users = await db.user.findMany({ where: { id: { in: ids }, status: "ACTIVE" }, select: { email: true } });
    const link = input.link ? `\n\nBuka: ${APP_URL}${input.link}` : "";
    await Promise.all(users.map((u) => sendMail(u.email, `[AGAVI] ${input.title}`, `${input.message}${link}`)));
  }
}

export async function companyClientIds(companyId: string): Promise<string[]> {
  const users = await db.user.findMany({ where: { companyId, role: "CLIENT", status: "ACTIVE" }, select: { id: true } });
  return users.map((u) => u.id);
}

export async function adminIds(): Promise<string[]> {
  const users = await db.user.findMany({ where: { role: "ADMIN", status: "ACTIVE" }, select: { id: true } });
  return users.map((u) => u.id);
}

export async function projectMemberIds(projectId: string, leadOnly = false): Promise<string[]> {
  const members = await db.projectMember.findMany({
    where: { projectId, ...(leadOnly ? { isLead: true } : {}) },
    select: { userId: true },
  });
  return members.map((m) => m.userId);
}

export interface LogInput {
  actorId?: string | null;
  companyId?: string | null;
  projectId?: string | null;
  assessmentId?: string | null;
  ref?: string | null;
  action: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
}

export async function logActivity(input: LogInput) {
  await db.activityLog.create({ data: input });
}
