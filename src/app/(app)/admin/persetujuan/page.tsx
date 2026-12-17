"use client";

import { useState } from "react";
import { ApprovalStatusBadge } from "@/components/status";
import { DataList, Empty, ErrorBox, FilterChips, Loading, Note, PageHeader } from "@/components/ui";
import { APPROVAL_TYPE_LABEL } from "@/lib/domain";
import { fmtDate } from "@/lib/format";
import { useQ } from "@/lib/rpc-client";

export default function ApprovalsPage() {
  const [status, setStatus] = useState<"" | "MENUNGGU" | "DISETUJUI" | "DITOLAK">("MENUNGGU");
  const q = useQ("approvalList", { status: status || undefined });
  return (
    <>
      <PageHeader title="Persetujuan Proyek" subtitle="Tinjau usulan perubahan status dan permintaan penutupan proyek." />
      <div className="mb-4">
        <FilterChips
          value={status}
          onChange={setStatus}
          options={[
            { value: "MENUNGGU", label: "Menunggu ACC" },
            { value: "DISETUJUI", label: "Disetujui" },
            { value: "DITOLAK", label: "Ditolak" },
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
          rows={q.data ?? []}
          rowKey={(a) => a.id}
          rowHref={(a) => `/admin/persetujuan/${a.id}`}
          empty={<Empty title="Tidak ada permintaan" />}
          columns={[
            { header: "ID", cell: (a) => <span className="font-semibold text-ink">{a.code}</span>, mobile: "title" },
            { header: "Proyek", cell: (a) => `${a.project.code} · ${a.project.name}` },
            { header: "Perusahaan", cell: (a) => a.project.company.name },
            { header: "Jenis", cell: (a) => APPROVAL_TYPE_LABEL[a.type] },
            { header: "Diajukan", cell: (a) => `${a.requestedByName} · ${fmtDate(a.createdAt)}` },
            { header: "Status", cell: (a) => <ApprovalStatusBadge status={a.status} /> },
          ]}
        />
      )}
      <div className="mt-5">
        <Note>Penutupan proyek dan perubahan status oleh konsultan memerlukan persetujuan Admin. Target selesai diubah langsung oleh Admin dari halaman proyek.</Note>
      </div>
    </>
  );
}
