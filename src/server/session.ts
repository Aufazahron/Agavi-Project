import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  companyId: string | null;
  companyName: string | null;
  title: string | null;
}

export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const forbidden = (msg = "Anda tidak memiliki akses ke data ini.") => new AppError(403, msg);
export const notFound = (msg = "Data tidak ditemukan.") => new AppError(404, msg);
export const badRequest = (msg: string) => new AppError(400, msg);

/** Pengguna yang sedang login, atau null. Di-cache per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    include: { company: { select: { name: true } } },
  });
  if (!user || user.status !== "ACTIVE") return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    companyId: user.companyId,
    companyName: user.company?.name ?? null,
    title: user.title,
  };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AppError(401, "Sesi berakhir. Silakan masuk kembali.");
  return user;
}

export function assertRole(user: CurrentUser, ...roles: Role[]) {
  if (!roles.includes(user.role)) throw forbidden();
}
