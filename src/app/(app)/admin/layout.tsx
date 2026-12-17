import { requirePageRole } from "@/server/guard-page";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requirePageRole("ADMIN");
  return children;
}
