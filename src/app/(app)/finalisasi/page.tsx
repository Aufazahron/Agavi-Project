"use client";

import { useState } from "react";
import { ProjectStatusBadge } from "@/components/status";
import { Badge, DataList, Empty, ErrorBox, FilterChips, Loading, Note, PageHeader, ProgressBar, type Tone } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { useQ, type RpcOutput } from "@/lib/rpc-client";

type P = RpcOutput<"projectList">[number];

/** Langkah berikutnya menuju penutupan proyek, dihitung dari progress, laporan, dan persetujuan. */
function nextStep(p: P): { label: string; tone: Tone } {
  if (p.status === "SELESAI") return { label: "Proyek selesai", tone: "green" };
  if (p.closingPending) return { label: "Menunggu ACC Admin", tone: "amber" };
  if (p.reportStatus === "DISETUJUI_KLIEN") return { label: "Siap ajukan penutupan", tone: "green" };
  if (p.reportStatus === "DITANGGAPI") return { label: "Tindak lanjuti tanggapan client", tone: "red" };
  if (p.reportStatus === "MENUNGGU_KLIEN") return { label: "Menunggu persetujuan client", tone: "blue" };
  if (p.progress.total > 0 && p.progress.done === p.progress.total) return { label: "Unggah laporan akhir", tone: "green" };
  return { label: `Selesaikan ${p.progress.total - p.progress.done} tugas`, tone: "gray" };
}

export default function FinalisasiPage() {
  const [view, setView] = useState<"" | "aktif" | "selesai">("aktif");
  const q = useQ("projectList", {});
  const rows = (q.data ?? []).filter((p) => {
    const ready = p.status === "FINALISASI" || (p.status === "BERJALAN" && p.progress.total > 0 && p.progress.done === p.progress.total);
    if (view === "aktif") return ready;
    if (view === "selesai") return p.status === "SELESAI";
    return ready || p.status === "SELESAI";
  });

  return (
    <>
      <PageHeader title="Finalisasi Proyek" subtitle="Ajukan penutupan ketika pekerjaan sudah ditinjau dan laporan akhir siap." />
      <div className="mb-4">
        <FilterChips
          value={view}
          onChange={setView}
          options={[
            { value: "aktif", label: "Siap / Sedang Finalisasi" },
            { value: "selesai", label: "Selesai" },
            { value: "", label: "Semua" },
          ]}
        />
      </div>
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : (
        <DataList
          rows={rows}
          rowKey={(p) => p.id}
          rowHref={(p) => `/proyek/${p.id}/laporan`}
          empty={<Empty title="Belum ada proyek yang siap difinalisasi">Proyek muncul di sini setelah semua tugas yang berlaku sudah ACC.</Empty>}
          columns={[
            {
              header: "Proyek",
              mobile: "title",
              cell: (p) => (
                <span>
                  <span className="font-semibold text-ink">{p.name}</span>
                  <span className="block text-xs font-normal text-muted">
                    {p.code} · {p.company.name}
                  </span>
                </span>
              ),
            },
            { header: "Peran", cell: (p) => p.myRole ?? "-" },
            {
              header: "Progress",
              cell: (p) => (
                <span className="flex min-w-24 items-center gap-2">
                  <ProgressBar value={p.progress.percent} className="w-20" />
                  <span className="text-xs font-semibold">{p.progress.percent}%</span>
                </span>
              ),
            },
            { header: "Target", cell: (p) => fmtDate(p.targetDate) },
            { header: "Status", cell: (p) => <ProjectStatusBadge status={p.status} /> },
            {
              header: "Langkah Berikutnya",
              cell: (p) => {
                const s = nextStep(p);
                return <Badge tone={s.tone}>{s.label}</Badge>;
              },
            },
          ]}
        />
      )}
      <div className="mt-5">
        <Note title="Urutan penutupan">
          Semua tugas ACC → lead mengunggah laporan akhir → client menyetujui laporan → lead mengajukan penutupan → Admin memberi ACC. Persetujuan client dan verifikasi Admin adalah tahapan yang berbeda.
        </Note>
      </div>
    </>
  );
}
