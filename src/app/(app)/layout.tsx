import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getCurrentUser } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <AppShell user={{ id: user.id, name: user.name, email: user.email, role: user.role, companyName: user.companyName, title: user.title }}>
      {children}
    </AppShell>
  );
}
