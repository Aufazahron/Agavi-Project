"use client";

import Link from "next/link";
import { ArrowRight, Building2, CheckSquare, ClipboardList, FileText, FolderKanban, FolderPlus, UserPlus } from "lucide-react";
import { ActivityTimeline } from "@/components/activity";
import { useMe } from "@/components/app-shell";
import { AssessmentStatusBadge, DeadlineBadge, PriorityBadge, TaskStatusBadge } from "@/components/status";
import { Card, Empty, ErrorBox, LinkButton, Loading, Note, PageHeader, ProgressBar, StatCard } from "@/components/ui";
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
  if (d.role === "CLIENT") return <ClientDashboard d={d} name={me.name} company={me.companyName} />;
  if (d.role === "KONSULTAN") return <KonsultanDashboard d={d} />;
  return <AdminDashboard d={d} />;
}

function ClientDashboard({ d, name, company }: { d: Extract<Dash, { role: "CLIENT" }>; name: string; company: string | null }) {
  const p = d.mainProject;
  return (
    <>
      <PageHeader title="Dashboard Client" subtitle={`Selamat datang, ${name}. Berikut layanan dan pekerjaan ${company ?? "perusahaan Anda"}.`} />
      {!d.profileComplete && (
        <div className="mb-5">
          <Note tone="amber" title="Lengkapi profil perusahaan">
            Profil (NIB, skala usaha, ruang lingkup) perlu dilengkapi sebelum mengisi Gap Analysis.{" "}
            <Link href="/profil" className="font-semibold text-brand underline">
              Lengkapi sekarang
            </Link>
          </Note>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Gap Analysis" value={`${d.gaPublished} laporan`} hint={d.assessments.length ? `${d.assessments.length} perlu diisi` : "Hasil yang telah terbit"} href="/gap-analysis" />
        <StatCard label="Proyek Berjalan" value={String(d.projectsActive).padStart(2, "0")} hint={p ? `${p.name}` : "Belum ada proyek"} accent="info" href="/proyek" />
        <StatCard label="Tugas Perlu Revisi" value={String(d.revisi).padStart(2, "0")} hint="Perbaiki bukti dari konsultan" accent="warn" />
        <StatCard label="Progress Proyek" value={p ? `${p.progress.percent}%` : "-"} hint={p ? `${p.progress.done} dari ${p.progress.total} pekerjaan sudah ACC` : ""} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card title="Yang Perlu Kamu Kerjakan">
          {!d.todo.length && !d.assessments.length && !d.reportPending.length ? (
            <Empty title="Tidak ada pekerjaan tertunda">Semua bukti sudah dikirim. Konsultan akan memberi kabar lewat notifikasi.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {d.reportPending.map((r) => (
                <TodoRow key={r.id} href={`/proyek/${r.project.id}/laporan`} title={`${r.project.code} — Laporan Akhir`} sub="Tinjau laporan, lalu setujui atau beri tanggapan" badge={<AssessmentStatusBadge status="MENUNGGU_REVIEW" />} />
              ))}
              {d.assessments.map((a) => (
                <TodoRow key={a.id} href={`/gap-analysis/${a.id}`} title={`${a.code} — Gap Analysis ${a.service.name}`} sub={a.status === "PERLU_KLARIFIKASI" ? "Konsultan meminta klarifikasi bukti" : "Isi checklist dan unggah bukti"} badge={<AssessmentStatusBadge status={a.status} />} />
              ))}
              {d.todo.map((t) => (
                <TodoRow
                  key={t.id}
                  href={`/tugas/${t.id}`}
                  title={`${t.code} — ${t.title}`}
                  sub={
                    t.status === "PERLU_REVISI"
                      ? `Konsultan meminta revisi${t.dueDate ? ` · batas ${fmtDate(t.dueDate)}` : ""}`
                      : t.status === "MENUNGGU_REVIEW"
                        ? "Bukti sudah terkirim dan menunggu review"
                        : `${t.project.code}${t.dueDate ? ` · tenggat ${fmtDate(t.dueDate)}` : ""}`
                  }
                  badge={<TaskStatusBadge status={t.status} />}
                />
              ))}
            </ul>
          )}
        </Card>
        <Card title="Proyek Aktif">
          {p ? (
            <div>
              <p className="text-lg font-semibold text-ink">{p.code}</p>
              <p className="text-sm text-muted">{p.name}</p>
              <ProgressBar value={p.progress.percent} className="mt-5" />
              <p className="mt-2 text-sm">{p.progress.percent}% pekerjaan telah ACC</p>
              <div className="mt-5 space-y-3 border-t border-line pt-4 text-sm">
                <div>
                  <p className="text-xs text-muted">Lead konsultan</p>
                  <p className="font-medium text-ink">{p.lead ?? "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted">Target selesai</p>
                  <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                    {fmtDateLong(p.targetDate)} <DeadlineBadge tone={deadlineTone(p.targetDate, false)} />
                  </p>
                </div>
              </div>
              <LinkButton href={`/proyek/${p.id}`} className="mt-5 w-full">
                Buka Detail Proyek
              </LinkButton>
            </div>
          ) : (
            <Empty title="Belum ada proyek pendampingan">Proyek dibuat AGAVI setelah kesepakatan layanan pendampingan.</Empty>
          )}
        </Card>
      </div>
    </>
  );
}

function TodoRow({ href, title, sub, badge }: { href: string; title: string; sub: string; badge: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3.5 hover:bg-canvas">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{title}</p>
          <p className="truncate text-sm text-muted">{sub}</p>
        </div>
        {badge}
      </Link>
    </li>
  );
}

function KonsultanDashboard({ d }: { d: Extract<Dash, { role: "KONSULTAN" }> }) {
  const queue = useQ("reviewQueue", {});
  const gas = useQ("assessmentList", {});
  const gaReview = (gas.data ?? []).filter((g) => g.status === "MENUNGGU_REVIEW" || g.status === "PENGISIAN" || g.status === "PERLU_KLARIFIKASI");
  return (
    <>
      <PageHeader title="Dashboard Konsultan" subtitle="Pantau Gap Analysis, pekerjaan pendampingan, dan prioritas review Anda." />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[
          { href: "/proyek", icon: FolderKanban, t: "Proyek Saya", s: "Pantau pendampingan" },
          { href: "/review", icon: CheckSquare, t: "Review Pekerjaan", s: "ACC atau revisi pekerjaan" },
          { href: "/finalisasi", icon: FileText, t: "Laporan Akhir", s: "Siapkan laporan proyek" },
        ].map((a) => (
          <Link key={a.href} href={a.href} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 hover:border-brand/40">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <a.icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink">{a.t}</span>
              <span className="block text-xs text-muted">{a.s}</span>
            </span>
            <ArrowRight className="h-4 w-4 text-muted" />
          </Link>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Gap Analysis Aktif" value={String(d.gaActive).padStart(2, "0")} hint={`${d.gaReview} assessment perlu ditinjau`} href="/gap-analysis" />
        <StatCard label="Proyek Ditugaskan" value={String(d.projects).padStart(2, "0")} hint={`${d.leadCount} proyek sebagai lead`} accent="info" href="/proyek" />
        <StatCard label="Menunggu Review" value={String(d.review).padStart(2, "0")} hint="Bukti client baru masuk" accent="warn" href="/review" />
        <StatCard label="Perlu Revisi" value={String(d.revisi).padStart(2, "0")} hint="Menunggu perbaikan client" accent="danger" href="/review?status=PERLU_REVISI" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
        <Card title="Prioritas Review Pekerjaan" action={<Link href="/review" className="text-sm font-semibold text-brand">Lihat semua</Link>}>
          {queue.isLoading ? (
            <Loading />
          ) : !queue.data?.tasks.filter((t) => t.status === "MENUNGGU_REVIEW").length ? (
            <Empty title="Tidak ada bukti menunggu review" />
          ) : (
            <ul className="divide-y divide-line">
              {queue.data.tasks
                .filter((t) => t.status === "MENUNGGU_REVIEW")
                .slice(0, 6)
                .map((t) => (
                  <TodoRow key={t.id} href={`/tugas/${t.id}`} title={`${t.project.code} · ${t.title}`} sub={`${t.project.company.name} · dikirim ${fmtDate(t.submittedAt)}`} badge={<PriorityBadge priority={t.priority} />} />
                ))}
            </ul>
          )}
        </Card>
        <Card title="Gap Analysis Saya" action={<Link href="/gap-analysis" className="text-sm font-semibold text-brand">Lihat semua</Link>}>
          {gas.isLoading ? (
            <Loading />
          ) : !gaReview.length ? (
            <Empty title="Tidak ada Gap Analysis aktif" />
          ) : (
            <ul className="divide-y divide-line">
              {gaReview.slice(0, 6).map((g) => (
                <TodoRow key={g.id} href={`/gap-analysis/${g.id}`} title={`${g.code} · ${g.company.name}`} sub={`${g.service.name} · ${g.filled}/${g.total} terisi`} badge={<AssessmentStatusBadge status={g.status} />} />
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function AdminDashboard({ d }: { d: Extract<Dash, { role: "ADMIN" }> }) {
  return (
    <>
      <PageHeader title="Dashboard Admin" subtitle="Pantau perusahaan, assessment, dan proyek pendampingan dalam satu tempat." actions={<LinkButton href="/proyek/baru" icon={FolderPlus}>Buat Proyek</LinkButton>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Total Perusahaan" value={String(d.companies).padStart(2, "0")} hint="Terdaftar di sistem" href="/admin/perusahaan" />
        <StatCard label="Gap Analysis Aktif" value={String(d.gaActive).padStart(2, "0")} hint={`${d.gaReview} menunggu peninjauan`} accent="info" href="/gap-analysis" />
        <StatCard label="Proyek Berjalan" value={String(d.projects).padStart(2, "0")} hint="Termasuk finalisasi" href="/proyek" />
        <StatCard label="Menunggu ACC" value={String(d.approvals).padStart(2, "0")} hint="Perlu tindak lanjut" accent="warn" href="/admin/persetujuan" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <Card title="Aksi Cepat">
          <div className="grid gap-2">
            {[
              { href: "/admin/perusahaan?baru=1", icon: Building2, t: "Tambah Perusahaan", s: "Daftarkan perusahaan baru" },
              { href: "/admin/pengguna?baru=1", icon: UserPlus, t: "Buat Akun Client", s: "Kelola akses PIC perusahaan" },
              { href: "/gap-analysis?tugaskan=1", icon: ClipboardList, t: "Tugaskan Gap Analysis", s: "Buat assessment baru" },
              { href: "/proyek/baru", icon: FolderPlus, t: "Buat Proyek", s: "Mulai pendampingan" },
            ].map((a) => (
              <Link key={a.href} href={a.href} className="flex items-center gap-3 rounded-xl border border-line p-3 hover:border-brand/40 hover:bg-canvas">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand">
                  <a.icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{a.t}</span>
                  <span className="block text-xs text-muted">{a.s}</span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted" />
              </Link>
            ))}
          </div>
        </Card>
        <Card title="Aktivitas Terbaru">
          <ActivityTimeline filter={{}} limit={8} compact />
        </Card>
      </div>
    </>
  );
}
