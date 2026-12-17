"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { useMe } from "@/components/app-shell";
import { DeadlineBadge, ProjectStatusBadge } from "@/components/status";
import { DataList, ErrorBox, FilterChips, LinkButton, Loading, Note, PageHeader, ProgressBar, SearchInput } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { useQ } from "@/lib/rpc-client";

type Status = "" | "PERSIAPAN" | "BERJALAN" | "DITUNDA" | "FINALISASI" | "SELESAI";

export default function ProjectsPage() {
  const me = useMe();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Status>("");
  const list = useQ("projectList", { q: q || undefined, status: status || undefined });
  const isClient = me.role === "CLIENT";

  return (
    <>
      <PageHeader
        title={isClient ? "Proyek Pendampingan Saya" : me.role === "KONSULTAN" ? "Proyek Pendampingan Saya" : "Proyek Pendampingan"}
        subtitle={
          isClient
            ? `Hanya proyek ${me.companyName ?? "perusahaan Anda"} yang dapat dilihat.`
            : me.role === "KONSULTAN"
              ? "Proyek tempat Anda menjadi lead atau anggota tim."
              : "Pantau progres, tim konsultan, dan target pekerjaan."
        }
        actions={!isClient && <LinkButton href="/proyek/baru" icon={Plus}>Buat Proyek</LinkButton>}
      />
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {!isClient && <SearchInput value={q} onChange={setQ} placeholder="Cari ID, nama proyek, atau perusahaan..." />}
        <FilterChips
          value={status}
          onChange={setStatus}
          options={[
            { value: "", label: "Semua" },
            { value: "PERSIAPAN", label: "Persiapan" },
            { value: "BERJALAN", label: "Berjalan" },
            { value: "DITUNDA", label: "Ditunda" },
            { value: "FINALISASI", label: "Finalisasi" },
            { value: "SELESAI", label: "Selesai" },
          ]}
        />
      </div>
      {list.isLoading ? (
        <Loading />
      ) : list.error ? (
        <ErrorBox error={list.error} />
      ) : (
        <DataList
          rows={list.data ?? []}
          rowKey={(p) => p.id}
          rowHref={(p) => `/proyek/${p.id}`}
          columns={[
            { header: "Kode", cell: (p) => <span className="text-muted">{p.code}</span>, mobile: "hide" },
            {
              header: "Proyek",
              mobile: "title",
              cell: (p) => (
                <span>
                  <span className="font-semibold text-ink">{p.name}</span>
                  <span className="block text-xs font-normal text-muted">
                    {p.code} · {p.company.name} · {p.service.name}
                  </span>
                </span>
              ),
            },
            { header: me.role === "KONSULTAN" ? "Peran" : "Lead", cell: (p) => (me.role === "KONSULTAN" ? (p.myRole ?? "-") : (p.lead?.name ?? "-")) },
            {
              header: "Progress",
              cell: (p) => (
                <span className="flex min-w-24 items-center gap-2">
                  <ProgressBar value={p.progress.percent} className="w-20" />
                  <span className="text-xs font-semibold">{p.progress.percent}%</span>
                </span>
              ),
            },
            ...(isClient ? [] : [{ header: "Review", cell: (p: NonNullable<typeof list.data>[number]) => (p.pendingReview ? <span className="font-semibold text-info">{p.pendingReview} menunggu</span> : "-") }]),
            {
              header: "Target",
              cell: (p) => (
                <span className="flex flex-col items-start gap-1">
                  {fmtDate(p.targetDate)}
                  <DeadlineBadge tone={p.deadline} due={p.targetDate} finished={p.status === "SELESAI"} detail />
                </span>
              ),
            },
            { header: "Status", cell: (p) => <ProjectStatusBadge status={p.status} /> },
          ]}
        />
      )}
      <div className="mt-5">
        <Note title="Persentase proyek">Dihitung dari jumlah tugas ACC dibagi total tugas yang berlaku, tanpa pembobotan. Bukti yang baru dikirim belum dihitung sampai konsultan memberi ACC.</Note>
      </div>
    </>
  );
}
