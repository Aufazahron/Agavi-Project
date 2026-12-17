"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Flag,
  FolderKanban,
  House,
  LayoutTemplate,
  LogOut,
  Menu,
  Stamp,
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

const NAV: Record<ShellUser["role"], { section: string; items: NavItem[] }> = {
  CLIENT: {
    section: "Menu Client",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: House, mobile: true },
      { href: "/profil", label: "Profil Perusahaan", icon: Building2 },
      { href: "/gap-analysis", label: "Gap Analysis", icon: ClipboardList, mobile: true },
      { href: "/proyek", label: "Proyek Pendampingan", icon: FolderKanban, mobile: true },
      { href: "/laporan", label: "Laporan Akhir", icon: FileText, mobile: true },
    ],
  },
  KONSULTAN: {
    section: "Menu Konsultan",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: House, mobile: true },
      { href: "/gap-analysis", label: "Gap Analysis", icon: ClipboardList, mobile: true },
      { href: "/proyek", label: "Proyek Pendampingan", icon: FolderKanban, mobile: true },
      { href: "/laporan", label: "Laporan", icon: FileText },
      { href: "/finalisasi", label: "Finalisasi", icon: Flag, mobile: true },
    ],
  },
  ADMIN: {
    section: "Menu Admin",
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
const COMPANY = "PT Agritama Sinergi Inovasi";
const TODAY = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

function isActive(pathname: string, href: string) {
  return href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

function Logo() {
  return (
    <Link href="/dashboard" className="flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white p-1.5 shadow-[0_2px_8px_rgb(0_0_0/0.25)]">
        <Image src="/agavi-mark.png" alt="" width={30} height={30} priority />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[17px] font-extrabold tracking-[0.22em] text-white">AGAVI</span>
        <span className="block text-[11px] font-medium text-sidebar-text">{COMPANY}</span>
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
    <nav className="space-y-0.5">
      {nav.items.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClick}
            className={cx(
              "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition duration-150",
              active ? "bg-sidebar-active font-semibold text-white" : "text-sidebar-text hover:bg-white/[0.05] hover:text-white",
            )}
          >
            <span className={cx("absolute top-2.5 bottom-2.5 -left-3 w-[3px] rounded-r-full bg-leaf transition-opacity", active ? "opacity-100" : "opacity-0")} aria-hidden />
            <item.icon className={cx("h-[18px] w-[18px] shrink-0 transition-colors", active ? "text-leaf" : "text-sidebar-text/80 group-hover:text-white")} />
            <span className="flex-1 truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const profile = (
    <div className="flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-leaf/20 text-[13px] font-bold text-leaf ring-1 ring-leaf/30">{initials(user.name)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{user.name}</p>
        <p className="truncate text-xs text-sidebar-text">{user.companyName ?? user.title ?? ROLE_SUB[user.role]}</p>
      </div>
      <button type="button" onClick={logout} title="Keluar" aria-label="Keluar" className="rounded-md p-2 text-sidebar-text transition hover:bg-white/10 hover:text-white">
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );

  const mobileItems = nav.items.filter((i) => i.mobile).slice(0, 4);

  return (
    <UserCtx.Provider value={user}>
      <div className="min-h-dvh lg:flex">
        {/* Sidebar laptop/tablet */}
        <aside className="no-print sticky top-0 hidden h-dvh w-[252px] shrink-0 flex-col overflow-hidden border-r border-black/10 bg-sidebar px-3 py-5 lg:flex">
          <Image src="/agavi-mark.png" alt="" width={240} height={240} className="pointer-events-none absolute -right-20 bottom-20 opacity-[0.05] brightness-0 invert" aria-hidden />
          <div className="relative px-2 pt-1">
            <Logo />
          </div>
          <div className="relative mx-2 mt-6 mb-4 h-px bg-white/10" aria-hidden />
          <p className="relative mb-2 px-3 text-[11px] font-semibold tracking-[0.12em] text-sidebar-text/60 uppercase">{nav.section}</p>
          <div className="relative flex-1 overflow-y-auto px-0.5">{navList()}</div>
          <div className="relative mt-4 rounded-lg border border-white/10 bg-white/[0.04] p-2.5">{profile}</div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Bar atas */}
          <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-canvas/80 px-4 backdrop-blur-lg lg:h-16 lg:px-10">
            <button type="button" onClick={() => setOpen(true)} className="-ml-1 rounded-lg p-2 text-ink lg:hidden" aria-label="Buka menu">
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/dashboard" className="flex items-center gap-2 lg:hidden">
              <Image src="/agavi-mark.png" alt="" width={26} height={26} />
              <span className="font-bold tracking-[0.15em] text-ink">AGAVI</span>
            </Link>
            <div className="hidden min-w-0 items-center gap-2.5 text-sm lg:flex">
              {user.role === "CLIENT" && user.companyName && (
                <span className="flex h-8 items-center gap-2 rounded-md border border-line bg-white px-2.5 text-[13px] font-semibold text-ink shadow-card">
                  <Building2 className="h-4 w-4 text-brand" aria-hidden />
                  {user.companyName}
                </span>
              )}
              <span className="flex items-center gap-2 text-muted" suppressHydrationWarning>
                <CalendarDays className="h-4 w-4" aria-hidden />
                {TODAY.format(new Date())}
              </span>
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <Link
                href="/notifikasi"
                className={cx(
                  "relative flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-body shadow-card transition hover:border-brand/30 hover:text-brand",
                  pathname.startsWith("/notifikasi") && "border-brand/30 bg-brand-soft text-brand",
                )}
                aria-label={`Notifikasi, ${unread} belum dibaca`}
                title="Notifikasi"
              >
                <Bell className="h-[18px] w-[18px]" />
                {unread > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-danger px-1 text-center text-[11px] leading-5 font-bold text-white ring-2 ring-canvas">{unread > 99 ? "99+" : unread}</span>
                )}
              </Link>
              <span className="hidden h-6 w-px bg-line sm:block" aria-hidden />
              <span className="hidden items-center gap-2.5 sm:flex">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sidebar text-xs font-bold text-leaf">{initials(user.name)}</span>
                <span className="hidden leading-tight xl:block">
                  <span className="block text-sm font-semibold text-ink">{user.name}</span>
                  <span className="block text-xs text-muted">{ROLE_SUB[user.role]}</span>
                </span>
              </span>
            </div>
          </header>

          <main className="print-full mx-auto w-full max-w-[1480px] flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-9 lg:pb-14">
            <div key={pathname} className="motion-safe:animate-page-in">
              {children}
            </div>
          </main>
        </div>

        {/* Navigasi bawah HP */}
        <nav
          className="no-print fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
          style={{ gridTemplateColumns: `repeat(${mobileItems.length + 1}, minmax(0, 1fr))` }}
        >
          {mobileItems.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link key={item.href} href={item.href} className={cx("relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition-colors", active ? "text-brand" : "text-muted")}>
                <span className={cx("absolute top-0 h-0.5 w-8 rounded-b-full bg-brand transition-opacity", active ? "opacity-100" : "opacity-0")} aria-hidden />
                <item.icon className="h-5 w-5" />
                <span className="max-w-full truncate px-1">{item.label.replace("Proyek Pendampingan", "Proyek").replace("Laporan Akhir", "Laporan")}</span>
              </Link>
            );
          })}
          <button type="button" onClick={() => setOpen(true)} className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold text-muted">
            <Menu className="h-5 w-5" />
            Lainnya
          </button>
        </nav>

        {/* Menu lengkap HP */}
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 animate-fade-in bg-[#0d1f18]/50" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs animate-fade-in flex-col bg-sidebar px-3 py-5 shadow-pop">
              <div className="mb-6 flex items-center justify-between px-2">
                <Logo />
                <button type="button" onClick={() => setOpen(false)} aria-label="Tutup menu" className="rounded-lg p-2 text-sidebar-text">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">{navList(() => setOpen(false))}</div>
              <div className="mt-4 rounded-lg border border-white/10 bg-white/[0.04] p-2.5">{profile}</div>
            </div>
          </div>
        )}
      </div>
    </UserCtx.Provider>
  );
}
