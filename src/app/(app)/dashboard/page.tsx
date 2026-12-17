"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Building2,
  CircleCheckBig,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FolderKanban,
  FolderPlus,
  Hourglass,
  ListChecks,
  RotateCcw,
  Stamp,
  TrendingUp,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { ActivityTimeline } from "@/components/activity";
import { useMe } from "@/components/app-shell";
import { AssessmentStatusBadge, DeadlineBadge, PriorityBadge, TaskStatusBadge } from "@/components/status";
import { Card, cx, Empty, ErrorBox, Loading, Note, PageHeader, ProgressRing, StatCard, StatGroup } from "@/components/ui";
import { deadlineTone } from "@/lib/domain";
import { fmtDate, fmtDateLong } from "@/lib/format";
import { useQ, type RpcOutput } from "@/lib/rpc-client";

type Dash = RpcOutput<"dashboard">;

export default function DashboardPage() {
  const me = useMe();
  const q = useQ("dashboard", {});
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const d = q.data!;
  if (d.role === "CLIENT") return <ClientDashboard d={d} name={me.name} />;
  if (d.role === "KONSULTAN") return <KonsultanDashboard d={d} name={me.name} />;
  return <AdminDashboard d={d} name={me.name} />;
}

function Welcome({ name }: { name: string }) {
  return (
    <>
      Selamat datang, <span className="font-bold text-ink">{name}</span>
    </>
  );
}

function ClientDashboard({ d, name }: { d: Extract<Dash, { role: "CLIENT" }>; name: string }) {
  const p = d.mainProject;
  return (
    <>
      <PageHeader title="Dashboard" subtitle={<Welcome name={name} />} />
      {!d.profileComplete && (
        <div className="mb-6">
          <Note tone="amber" title="Profil perusahaan belum lengkap">
            <Link href="/profil" className="font-semibold text-brand underline">
              Lengkapi profil
            </Link>
          </Note>
        </div>
      )}
      <StatGroup>
        <StatCard label="Gap Analysis" value={`${d.gaPublished} Laporan`} href="/gap-analysis" icon={ClipboardList} />
        <StatCard label="Proyek Berjalan" value={d.projectsActive} hint={p?.name} href={p ? `/proyek/${p.id}` : "/proyek"} icon={FolderKanban} />
        <StatCard label="Tugas Perlu Revisi" value={`${d.revisi} Tugas`} icon={RotateCcw} tone={d.revisi > 0 ? "red" : "gray"} />
        <StatCard label="Progress Proyek" value={p ? `${p.progress.percent}%` : "-"} icon={TrendingUp} />
      </StatGroup>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Card title="Pekerjaan" icon={ListChecks} className="flex flex-col" bodyClassName="flex flex-1 flex-col">
          {!d.todo.length && !d.assessments.length && !d.reportPending.length ? (
            <Empty title="Tidak ada pekerjaan tertunda" icon={CircleCheckBig} className="flex-1" />
          ) : (
            <ul className="-my-1 divide-y divide-line">
              {d.reportPending.map((r) => (
                <TodoRow key={r.id} icon={FileText} href={`/proyek/${r.project.id}/laporan`} title={`${r.project.code} — Laporan Akhir`} sub="Menunggu persetujuan" badge={<AssessmentStatusBadge status="MENUNGGU_REVIEW" />} />
              ))}
              {d.assessments.map((a) => (
                <TodoRow key={a.id} icon={ClipboardList} href={`/gap-analysis/${a.id}`} title={`${a.code} — Gap Analysis ${a.service.name}`} sub={a.service.name} badge={<AssessmentStatusBadge status={a.status} />} />
              ))}
              {d.todo.map((t) => (
                <TodoRow
                  key={t.id}
                  icon={t.status === "PERLU_REVISI" ? RotateCcw : ListChecks}
                  alert={t.status === "PERLU_REVISI"}
                  href={`/tugas/${t.id}`}
                  title={`${t.code} — ${t.title}`}
                  sub={`${t.project.code}${t.dueDate ? ` · Tenggat ${fmtDate(t.dueDate)}` : ""}`}
                  badge={<TaskStatusBadge status={t.status} />}
                />
              ))}
            </ul>
          )}
        </Card>
        {p ? <PriorityProject p={p} /> : (
          <Card title="Proyek Prioritas" icon={FolderKanban}>
            <Empty title="Belum ada proyek pendampingan" icon={FolderKanban} />
          </Card>
        )}
      </div>
    </>
  );
}

function PriorityProject({ p }: { p: NonNullable<Extract<Dash, { role: "CLIENT" }>["mainProject"]> }) {
  const c = p.progress.counts;
  return (
    <section className="relative flex min-w-0 flex-col overflow-hidden rounded-xl bg-sidebar p-6 text-white shadow-raise">
      <Image src="/agavi-mark.png" alt="" width={220} height={220} className="pointer-events-none absolute -right-14 -bottom-14 opacity-[0.07] brightness-0 invert" aria-hidden />
      <div className="relative flex items-center justify-between gap-3">
        <p className="text-[13px] font-semibold text-sidebar-text">Proyek Prioritas</p>
        <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-semibold text-leaf">{p.code}</span>
      </div>
      <Link href={`/proyek/${p.id}`} className="relative mt-2 text-xl leading-snug font-bold tracking-tight hover:text-leaf">
        {p.name}
      </Link>
      <div className="relative mt-6 flex items-center gap-6">
        <ProgressRing value={p.progress.percent} size={112} stroke={9} dark>
          <span className="text-[26px] font-extrabold">{p.progress.percent}%</span>
          <span className="text-[11px] text-sidebar-text">
            {p.progress.done}/{p.progress.total} ACC
          </span>
        </ProgressRing>
        <dl className="grid flex-1 gap-2.5 text-[13px]">
          <MiniCount label="ACC" value={c.ACC} dot="bg-leaf" />
          <MiniCount label="Menunggu Review" value={c.MENUNGGU_REVIEW} dot="bg-[#8fc1e6]" />
          <MiniCount label="Perlu Revisi" value={c.PERLU_REVISI} dot="bg-[#f19a90]" />
          <MiniCount label="Belum Dikirim" value={c.BELUM_DIKIRIM + c.DRAFT} dot="bg-[#f0c27a]" />
        </dl>
      </div>
      <div className="relative mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5 text-sm">
        <div className="min-w-0">
          <p className="text-xs text-sidebar-text">Lead Konsultan</p>
          <p className="mt-0.5 truncate font-semibold">{p.lead ?? "-"}</p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-sidebar-text">Target Selesai</p>
          <p className="mt-0.5 truncate font-semibold">{fmtDateLong(p.targetDate)}</p>
        </div>
      </div>
      <div className="relative mt-auto flex items-center justify-between gap-3 pt-6">
        <DeadlineBadge tone={deadlineTone(p.targetDate, false)} />
        <Link href={`/proyek/${p.id}`} className="group inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-ink transition hover:bg-leaf">
          Buka Proyek <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </Link>
      </div>
    </section>
  );
}

function MiniCount({ label, value, dot }: { label: string; value: number; dot: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="flex min-w-0 items-center gap-2 text-sidebar-text">
        <span className={cx("h-2 w-2 shrink-0 rounded-full", dot)} aria-hidden />
        <span className="truncate">{label}</span>
      </dt>
      <dd className="font-bold tabular-nums">{value}</dd>
    </div>
  );
}

function TodoRow({ href, title, sub, badge, icon: Icon, alert }: { href: string; title: string; sub: string; badge: React.ReactNode; icon: LucideIcon; alert?: boolean }) {
  return (
    <li>
      <Link href={href} className="group -mx-2 my-1 flex items-center gap-3.5 rounded-lg px-2 py-2.5 transition-colors duration-150 hover:bg-canvas">
        <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border", alert ? "border-danger/15 bg-danger-soft text-danger" : "border-line bg-canvas text-brand")}>
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{title}</p>
          <p className="truncate text-[13px] text-muted">{sub}</p>
        </div>
        <span className="hidden sm:block">{badge}</span>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted/40 transition group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden />
      </Link>
    </li>
  );
}

function SeeAll({ href }: { href: string }) {
  return (
    <Link href={href} className="group flex items-center gap-1 text-[13px] font-semibold text-brand">
      Lihat semua <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
    </Link>
  );
}

function KonsultanDashboard({ d, name }: { d: Extract<Dash, { role: "KONSULTAN" }>; name: string }) {
  const queue = useQ("reviewQueue", {});
  const gas = useQ("assessmentList", {});
  const gaReview = (gas.data ?? []).filter((g) => g.status === "MENUNGGU_REVIEW" || g.status === "PENGISIAN" || g.status === "PERLU_KLARIFIKASI");
  const waiting = queue.data?.tasks.filter((t) => t.status === "MENUNGGU_REVIEW") ?? [];
  return (
    <>
      <PageHeader title="Dashboard" subtitle={<Welcome name={name} />} />
      <StatGroup>
        <StatCard label="Gap Analysis Aktif" value={d.gaActive} href="/gap-analysis" icon={ClipboardList} />
        <StatCard label="Proyek Ditugaskan" value={d.projects} href="/proyek" icon={FolderKanban} />
        <StatCard label="Menunggu Review" value={`${d.review} Tugas`} icon={Hourglass} tone="amber" />
        <StatCard label="Perlu Revisi" value={`${d.revisi} Tugas`} icon={RotateCcw} tone={d.revisi > 0 ? "red" : "gray"} />
      </StatGroup>
      <div className="mt-6 grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Card title="Tugas Menunggu Review" icon={Hourglass} action={<SeeAll href="/proyek" />}>
          {queue.isLoading ? (
            <Loading />
          ) : !waiting.length ? (
            <Empty title="Tidak ada tugas menunggu review" icon={CircleCheckBig} />
          ) : (
            <ul className="-my-1 divide-y divide-line">
              {waiting.slice(0, 6).map((t) => (
                <TodoRow key={t.id} icon={ListChecks} href={`/tugas/${t.id}`} title={`${t.project.code} · ${t.title}`} sub={`${t.project.company.name} · ${fmtDate(t.submittedAt)}`} badge={<PriorityBadge priority={t.priority} />} />
              ))}
            </ul>
          )}
        </Card>
        <Card title="Gap Analysis" icon={ClipboardCheck} action={<SeeAll href="/gap-analysis" />}>
          {gas.isLoading ? (
            <Loading />
          ) : !gaReview.length ? (
            <Empty title="Tidak ada Gap Analysis aktif" icon={ClipboardCheck} />
          ) : (
            <ul className="-my-1 divide-y divide-line">
              {gaReview.slice(0, 6).map((g) => (
                <TodoRow key={g.id} icon={ClipboardList} href={`/gap-analysis/${g.id}`} title={`${g.code} · ${g.company.name}`} sub={`${g.service.name} · ${g.filled}/${g.total} terisi`} badge={<AssessmentStatusBadge status={g.status} />} />
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Card title="Aktivitas Terbaru" icon={Activity} className="mt-6">
        <ActivityTimeline filter={{}} limit={6} compact />
      </Card>
    </>
  );
}

const ACTIONS: { href: string; icon: LucideIcon; label: string }[] = [
  { href: "/admin/perusahaan?baru=1", icon: Building2, label: "Tambah Perusahaan" },
  { href: "/admin/pengguna?baru=1", icon: UserPlus, label: "Buat Akun Client" },
  { href: "/gap-analysis?tugaskan=1", icon: ClipboardList, label: "Tugaskan Gap Analysis" },
  { href: "/proyek/baru", icon: FolderPlus, label: "Buat Proyek" },
];

function AdminDashboard({ d, name }: { d: Extract<Dash, { role: "ADMIN" }>; name: string }) {
  return (
    <>
      <PageHeader title="Dashboard" subtitle={<Welcome name={name} />} />
      <StatGroup>
        <StatCard label="Total Perusahaan" value={d.companies} href="/admin/perusahaan" icon={Building2} />
        <StatCard label="Gap Analysis Aktif" value={d.gaActive} href="/gap-analysis" icon={ClipboardList} />
        <StatCard label="Proyek Berjalan" value={d.projects} href="/proyek" icon={FolderKanban} />
        <StatCard label="Menunggu ACC" value={d.approvals} href="/admin/persetujuan" icon={Stamp} tone={d.approvals > 0 ? "red" : "gray"} />
      </StatGroup>
      <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {ACTIONS.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className="group flex items-center gap-3 rounded-xl border border-line bg-white p-3.5 shadow-card transition duration-150 hover:border-brand/35 hover:shadow-raise sm:p-4"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand transition group-hover:bg-brand group-hover:text-white">
              <a.icon className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <span className="min-w-0 flex-1 text-sm leading-snug font-semibold text-ink">{a.label}</span>
            <ArrowRight className="hidden h-4 w-4 shrink-0 text-muted/40 transition group-hover:translate-x-0.5 group-hover:text-brand sm:block" aria-hidden />
          </Link>
        ))}
      </div>
      <Card title="Aktivitas Terbaru" icon={Activity} className="mt-6">
        <ActivityTimeline filter={{}} limit={8} compact />
      </Card>
    </>
  );
}
