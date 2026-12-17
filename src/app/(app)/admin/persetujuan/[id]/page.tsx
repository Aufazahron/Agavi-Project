"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Check, X } from "lucide-react";
import { ApprovalStatusBadge, ReportStatusBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { Button, Card, ErrorBox, Field, KeyValue, Loading, Note, PageHeader, Textarea } from "@/components/ui";
import { APPROVAL_TYPE_LABEL, PROJECT_STATUS_LABEL } from "@/lib/domain";
import { fmtDateLong, fmtDateTime } from "@/lib/format";
import { useM, useQ } from "@/lib/rpc-client";

export default function ApprovalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const q = useQ("approvalDetail", { id });
  const [note, setNote] = useState("");
  const decide = useM("approvalDecide", { onSuccess: () => toast("Keputusan disimpan dan tim diberi tahu.") });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const a = q.data!;
  const c = a.closing;
  const payload = a.payload as { from?: keyof typeof PROJECT_STATUS_LABEL; to?: keyof typeof PROJECT_STATUS_LABEL } | null;
  const report = c.reports[0];
  const pending = a.status === "MENUNGGU";

  return (
    <>
      <PageHeader
        back={{ href: "/admin/persetujuan", label: "Persetujuan" }}
        title={a.type === "PENUTUPAN" ? "Review Penutupan Proyek" : "Review Perubahan Status"}
        subtitle={`${a.code} · ${a.project.code} — ${a.project.company.name}`}
        actions={<ApprovalStatusBadge status={a.status} />}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card title={APPROVAL_TYPE_LABEL[a.type]}>
          <KeyValue
            items={[
              { label: "Proyek", value: <Link href={`/proyek/${a.projectId}`} className="text-brand hover:underline">{`${a.project.code} · ${a.project.name}`}</Link> },
              { label: "Diajukan oleh", value: `${a.requestedByName} · ${fmtDateTime(a.createdAt)}` },
              ...(a.type === "PERUBAHAN_STATUS" && payload
                ? [{ label: "Perubahan", value: `${PROJECT_STATUS_LABEL[payload.from!] ?? payload.from} → ${PROJECT_STATUS_LABEL[payload.to!] ?? payload.to}` }]
                : [
                    { label: "Progress proyek", value: `${c.progress.percent}% · ${c.progress.done}/${c.progress.total} tugas ACC` },
                    {
                      label: "Laporan akhir",
                      value: report ? (
                        <a href={`/api/files/${report.id}?type=report`} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">
                          {report.fileName} (v{report.version})
                        </a>
                      ) : (
                        "Belum ada"
                      ),
                    },
                    { label: "Tanggapan client", value: report ? <ReportStatusBadge status={report.status} /> : "-" },
                    { label: "Tanggal penyelesaian", value: report ? fmtDateLong(report.completionDate) : "-" },
                  ]),
              { label: "Catatan pengaju", value: a.note },
            ]}
          />
          {a.type === "PENUTUPAN" && pending && !(c.checks.allAcc && c.checks.clientApproved) && (
            <div className="mt-4">
              <Note tone="amber">Belum semua syarat terpenuhi (tugas ACC dan persetujuan client). Periksa sebelum menyetujui.</Note>
            </div>
          )}
        </Card>
        <Card title="Keputusan Admin">
          {pending ? (
            <div className="space-y-4">
              <Field label="Catatan Admin" required>
                <Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tuliskan hasil pemeriksaan dan keputusan..." />
              </Field>
              <ErrorBox error={decide.error} />
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="danger" icon={X} loading={decide.isPending && decide.variables?.approve === false} onClick={() => decide.mutate({ id, approve: false, note })}>
                  Tolak
                </Button>
                <Button icon={Check} loading={decide.isPending && decide.variables?.approve === true} onClick={() => decide.mutate({ id, approve: true, note })}>
                  {a.type === "PENUTUPAN" ? "Setujui Penutupan" : "Setujui Perubahan"}
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm">
              {a.status === "DISETUJUI" ? "Disetujui" : "Ditolak"} · {fmtDateTime(a.decidedAt)}
              <span className="mt-2 block rounded-xl bg-canvas p-3">{a.decisionNote}</span>
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
