"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { DeadlineBadge, PriorityBadge, TaskStatusBadge } from "@/components/status";
import { DataList, Empty, ErrorBox, Loading, PageHeader, StatCard } from "@/components/ui";
import { fmtDate, relTime } from "@/lib/format";
import { useQ } from "@/lib/rpc-client";

type S = "MENUNGGU_REVIEW" | "PERLU_REVISI" | "ACC";

export default function ReviewQueuePage() {
  const params = useSearchParams();
  const [status, setStatus] = useState<S>((params.get("status") as S) || "MENUNGGU_REVIEW");
  const q = useQ("reviewQueue", { status });
  return (
    <>
      <PageHeader title="Review Pekerjaan Client" subtitle="Review bukti tugas pendampingan; ACC dan Perlu Revisi berbeda dari hasil Gap Analysis." />
      <div className="mb-5 grid grid-cols-3 gap-3">
        {(
          [
            ["MENUNGGU_REVIEW", "Menunggu Review", "Bukti terbaru", "info"],
            ["PERLU_REVISI", "Perlu Revisi", "Client memperbaiki", "warn"],
            ["ACC", "Sudah ACC", "Tugas selesai", "brand"],
          ] as const
        ).map(([s, label, hint, accent]) => (
          <button key={s} type="button" onClick={() => setStatus(s)} className={`rounded-2xl text-left ${status === s ? "ring-2 ring-brand" : ""}`}>
            <StatCard label={label} value={String(q.data?.counts[s] ?? 0).padStart(2, "0")} hint={hint} accent={accent} />
          </button>
        ))}
      </div>
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : (
        <DataList
          rows={q.data?.tasks ?? []}
          rowKey={(t) => t.id}
          rowHref={(t) => `/tugas/${t.id}`}
          empty={<Empty title="Tidak ada pekerjaan di daftar ini" />}
          columns={[
            {
              header: "Pekerjaan",
              mobile: "title",
              cell: (t) => (
                <span>
                  <span className="font-semibold text-ink">{t.title}</span>
                  <span className="block text-xs font-normal text-muted">
                    {t.code} · v{t.version}
                  </span>
                </span>
              ),
            },
            { header: "Perusahaan", cell: (t) => t.project.company.name },
            { header: "Proyek", cell: (t) => t.project.code },
            { header: "Prioritas", cell: (t) => <PriorityBadge priority={t.priority} /> },
            { header: "Dikirim", cell: (t) => (t.submittedAt ? <span title={fmtDate(t.submittedAt)}>{relTime(t.submittedAt)}</span> : "-") },
            { header: "Tenggat", cell: (t) => (t.dueDate ? <DeadlineBadge tone={t.deadline} due={t.dueDate} finished={t.status === "ACC"} detail /> : "-") },
            { header: "Status", cell: (t) => <TaskStatusBadge status={t.status} /> },
          ]}
        />
      )}
    </>
  );
}
