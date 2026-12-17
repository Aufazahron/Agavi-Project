import { requirePageRole } from "@/server/guard-page";

export default async function TemplateLayout({ children }: { children: React.ReactNode }) {
  await requirePageRole("ADMIN", "KONSULTAN");
  return children;
}
