import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const input = z.object({
  token: z.string().min(10),
  password: z.string().min(8, "Password minimal 8 karakter.").max(128),
});

/** Aktivasi akun dari tautan undangan: pengguna membuat password sendiri. */
export async function POST(req: NextRequest) {
  const parsed = input.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Input tidak valid." }, { status: 400 });
  const { token, password } = parsed.data;

  const invite = await db.inviteToken.findUnique({ where: { token }, include: { user: true } });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    return NextResponse.json({ error: "Tautan aktivasi tidak berlaku. Minta Admin mengirim ulang undangan." }, { status: 400 });
  }
  if (invite.user.status === "INACTIVE") {
    return NextResponse.json({ error: "Akun ini dinonaktifkan. Hubungi Admin AGAVI." }, { status: 403 });
  }

  const hash = await hashPassword(password);
  const existing = await db.account.findFirst({ where: { userId: invite.userId, providerId: "credential" } });
  await db.$transaction([
    existing
      ? db.account.update({ where: { id: existing.id }, data: { password: hash } })
      : db.account.create({ data: { id: randomUUID(), accountId: invite.userId, providerId: "credential", userId: invite.userId, password: hash } }),
    db.user.update({ where: { id: invite.userId }, data: { status: "ACTIVE", emailVerified: true } }),
    db.inviteToken.update({ where: { token }, data: { usedAt: new Date() } }),
    db.session.deleteMany({ where: { userId: invite.userId } }),
  ]);
  return NextResponse.json({ data: { email: invite.user.email } });
}
