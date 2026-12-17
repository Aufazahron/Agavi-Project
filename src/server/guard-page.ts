import "server-only";
import { notFound, redirect } from "next/navigation";
import type { Role } from "@/generated/prisma/enums";
import { getCurrentUser } from "./session";

/** Dipakai di page server: pastikan role pengguna sesuai, selain itu tampilkan 404. */
export async function requirePageRole(...roles: Role[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!roles.includes(user.role)) notFound();
  return user;
}
