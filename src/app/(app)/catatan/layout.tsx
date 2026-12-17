import { requirePageRole } from "@/server/guard-page";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  await requirePageRole("ADMIN", "KONSULTAN");
  return children;
}
