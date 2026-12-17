"use client";

import { useState } from "react";
import { useMe } from "@/components/app-shell";
import { Badge, DataList, Empty, ErrorBox, FilterChips, Loading, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { useQ } from "@/lib/rpc-client";

export default function ReportsPage() {
  const me = useMe();
  const [kind, setKind] = useState<"" | "GAP" | "PENDAMPINGAN">(me.role === "CLIENT" ? "" : "");
  const q = useQ("reportList", { kind: kind || undefined });
  return (
    <>
      <PageHeader
        title={me.role === "CLIENT" ? "Laporan Akhir" : "Laporan"}
        subtitle={me.role === "CLIENT" ? "Hasil Gap Analysis dan laporan akhir pendampingan perusahaan Anda." : "Hasil Gap Analysis dan laporan pendampingan sesuai proyek yang ditugaskan."}
      />
      <div className="mb-4">
        <FilterChips
          value={kind}
          onChange={setKind}
          options={[
            { value: "", label: "Semua" },
            { value: "GAP", label: "Gap Analysis" },
            { value: "PENDAMPINGAN", label: "Pendampingan" },
          ]}
        />
      </div>
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : (
        <DataList
          rows={q.data?.rows ?? []}
          rowKey={(r) => `${r.kind}-${r.id}`}
          rowHref={(r) => (r.kind === "GAP" ? `/gap-analysis/${r.id}/hasil` : `/proyek/${r.id}/laporan`)}
          empty={<Empty title="Belum ada laporan" />}
          columns={[
            { header: "Kode", cell: (r) => <span className="text-muted">{r.ref}</span>, mobile: "hide" },
            {
              header: "Judul Laporan",
              mobile: "title",
              cell: (r) => (
                <span>
                  <span className="font-semibold text-ink">{r.title}</span>
                  <span className="block text-xs font-normal text-muted">{r.ref}</span>
                </span>
              ),
            },
            { header: "Perusahaan", cell: (r) => r.company },
            { header: "Jenis", cell: (r) => (r.kind === "GAP" ? "Gap Analysis" : "Pendampingan") },
            { header: "Tanggal", cell: (r) => fmtDate(r.date) },
            { header: "Status", cell: (r) => <Badge tone={r.status === "Final" ? "green" : r.status === "Draft" ? "gray" : "amber"}>{r.status}</Badge> },
          ]}
        />
      )}
    </>
  );
}
