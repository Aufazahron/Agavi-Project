"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Flag,
  FolderKanban,
  History,
  House,
  LayoutTemplate,
  LogOut,
  Menu,
  NotebookPen,
  Stamp,
  UserCircle,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { createContext, useContext, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { initials } from "@/lib/format";
import { useQ } from "@/lib/rpc-client";
import { cx } from "./ui";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "KONSULTAN" | "CLIENT";
  companyName: string | null;
  title: string | null;
}

const UserCtx = createContext<ShellUser | null>(null);
export function useMe() {
  const u = useContext(UserCtx);
  if (!u) throw new Error("useMe di luar AppShell");
  return u;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  mobile?: boolean;
}

const NAV: Record<ShellUser["role"], { section: string; workspace: string; items: NavItem[] }> = {
  CLIENT: {
    section: "Menu Client",
    workspace: "Client Workspace",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: House, mobile: true },
      { href: "/profil", label: "Profil Perusahaan", icon: Building2 },
      { href: "/gap-analysis", label: "Gap Analysis Saya", icon: ClipboardList, mobile: true },
      { href: "/proyek", label: "Proyek Pendampingan", icon: FolderKanban, mobile: true },
      { href: "/laporan", label: "Laporan Akhir", icon: FileText },
      { href: "/notifikasi", label: "Notifikasi", icon: Bell },
      { href: "/aktivitas", label: "Riwayat Aktivitas", icon: History },
    ],
  },
  KONSULTAN: {
    section: "Menu Utama",
    workspace: "Consultant Portal",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: House, mobile: true },
      { href: "/gap-analysis", label: "Gap Analysis Saya", icon: ClipboardList, mobile: true },
      { href: "/proyek", label: "Proyek Pendampingan", icon: FolderKanban, mobile: true },
      { href: "/review", label: "Review Pekerjaan", icon: CheckSquare, mobile: true },
      { href: "/laporan", label: "Laporan", icon: FileText },
      { href: "/catatan", label: "Catatan Internal", icon: NotebookPen },
      { href: "/finalisasi", label: "Finalisasi", icon: Flag },
    ],
  },
  ADMIN: {
    section: "Workspace",
    workspace: "Food Safety Platform",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: House, mobile: true },
      { href: "/admin/perusahaan", label: "Data Perusahaan", icon: Building2 },
      { href: "/admin/pengguna", label: "Pengguna", icon: Users },
      { href: "/gap-analysis", label: "Gap Analysis", icon: ClipboardCheck, mobile: true },
      { href: "/template", label: "Template Checklist", icon: LayoutTemplate },
      { href: "/proyek", label: "Proyek Pendampingan", icon: FolderKanban, mobile: true },
      { href: "/admin/persetujuan", label: "Persetujuan", icon: Stamp, mobile: true },
      { href: "/laporan", label: "Laporan", icon: FileText },
    ],
  },
};

const ROLE_SUB = { ADMIN: "Administrator", KONSULTAN: "Konsultan", CLIENT: "Client" };

/** Label breadcrumb untuk halaman yang tidak ada di menu (mis. dibuka dari lonceng atau tautan). */
function PAGE_LABEL(pathname: string) {
  if (pathname.startsWith("/notifikasi")) return "Notifikasi";
  if (pathname.startsWith("/aktivitas")) return "Riwayat Aktivitas";
  if (pathname.startsWith("/template")) return "Template Checklist";
  if (pathname.startsWith("/tugas")) return "Detail Pekerjaan";
  return "Detail";
}

function isActive(pathname: string, href: string) {
  return href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

function Logo({ sub }: { sub: string }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-lg font-bold text-white">A</span>
      <span className="leading-tight">
        <span className="block text-lg font-bold tracking-tight text-white">AGAVI</span>
        <span className="block text-[11px] tracking-wide text-sidebar-text uppercase">{sub}</span>
      </span>
    </Link>
  );
}

function useUnread() {
  const q = useQ("notificationList", { unreadOnly: true });
  return q.data?.unread ?? 0;
}

export function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const nav = NAV[user.role];
  const [open, setOpen] = useState(false);
  const unread = useUnread();

  async function logout() {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  }

  const navList = (onClick?: () => void) => (
    <nav className="space-y-1">
      {nav.items.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClick}
            className={cx(
              "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
              active ? "bg-sidebar-active font-semibold text-white" : "text-sidebar-text hover:bg-white/5 hover:text-white",
            )}
          >
            {active && <span className="absolute top-2 bottom-2 left-0 w-1 rounded-full bg-[#7fd6ac]" />}
            <item.icon className="h-[18px] w-[18px] shrink-0" />
            <span className="flex-1">{item.label}</span>
            {item.href === "/notifikasi" && unread > 0 && <span className="rounded-full bg-[#7fd6ac] px-2 py-0.5 text-[11px] font-bold text-sidebar">{unread}</span>}
          </Link>
        );
      })}
    </nav>
  );

  const profile = (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#5f8a78] text-sm font-semibold text-white">{initials(user.name)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{user.name}</p>
        <p className="truncate text-xs text-sidebar-text">{user.companyName ?? user.title ?? ROLE_SUB[user.role]}</p>
      </div>
      <button type="button" onClick={logout} title="Keluar" aria-label="Keluar" className="rounded-lg p-2 text-sidebar-text hover:bg-white/10 hover:text-white">
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );

  const mobileItems = nav.items.filter((i) => i.mobile).slice(0, 4);

  return (
    <UserCtx.Provider value={user}>
      <div className="min-h-dvh lg:flex">
        {/* Sidebar laptop/tablet */}
        <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-sidebar px-3 py-6 lg:flex lg:w-[250px]">
          <div className="px-2">
            <Logo sub={nav.workspace} />
          </div>
          <p className="mt-9 mb-3 px-3 text-[11px] font-semibold tracking-wider text-sidebar-text/80 uppercase">{nav.section}</p>
          <div className="flex-1 overflow-y-auto">{navList()}</div>
          <div className="mt-4 border-t border-white/15 px-2 pt-4">{profile}</div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Bar atas */}
          <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur lg:h-16 lg:px-8">
            <button type="button" onClick={() => setOpen(true)} className="-ml-1 rounded-lg p-2 text-ink lg:hidden" aria-label="Buka menu">
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-bold text-ink lg:hidden">AGAVI</span>
            <p className="hidden truncate text-sm text-muted lg:block">
              {user.role === "ADMIN" ? "Admin" : `AGAVI / ${ROLE_SUB[user.role]}`} / {nav.items.find((i) => isActive(pathname, i.href))?.label ?? PAGE_LABEL(pathname)}
            </p>
            <div className="ml-auto flex items-center gap-2">
              <Link href="/notifikasi" className="relative rounded-xl p-2 text-ink hover:bg-canvas" aria-label={`Notifikasi, ${unread} belum dibaca`}>
                <Bell className="h-5 w-5" />
                {unread > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-danger px-1 text-center text-[11px] leading-5 font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
              </Link>
              <Link href={user.role === "CLIENT" ? "/profil" : "/notifikasi"} className="hidden items-center gap-2 rounded-xl px-2 py-1 hover:bg-canvas sm:flex lg:hidden">
                <UserCircle className="h-5 w-5 text-muted" />
              </Link>
            </div>
          </header>

          <main className="print-full mx-auto w-full max-w-[1200px] flex-1 px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">{children}</main>
        </div>

        {/* Navigasi bawah HP */}
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" style={{ gridTemplateColumns: `repeat(${mobileItems.length + 1}, minmax(0, 1fr))` }}>
          {mobileItems.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link key={item.href} href={item.href} className={cx("flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium", active ? "text-brand" : "text-muted")}>
                <item.icon className="h-5 w-5" />
                <span className="max-w-full truncate px-1">{item.label.replace(" Saya", "").replace("Proyek Pendampingan", "Proyek").replace("Review Pekerjaan", "Review")}</span>
              </Link>
            );
          })}
          <button type="button" onClick={() => setOpen(true)} className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted">
            <Menu className="h-5 w-5" />
            Lainnya
          </button>
        </nav>

        {/* Menu lengkap HP */}
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-sidebar px-3 py-5">
              <div className="mb-6 flex items-center justify-between px-2">
                <Logo sub={nav.workspace} />
                <button type="button" onClick={() => setOpen(false)} aria-label="Tutup menu" className="rounded-lg p-2 text-sidebar-text">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{navList(() => setOpen(false))}</div>
              <div className="mt-4 border-t border-white/15 px-2 pt-4">{profile}</div>
            </div>
          </div>
        )}
      </div>
    </UserCtx.Provider>
  );
}
