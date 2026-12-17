"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, RotateCcw, Send } from "lucide-react";
import { EvidenceList, EvidenceUploader, useRemoveDraft } from "@/components/evidence";
import { DeadlineBadge, PriorityBadge, TaskStatusBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, ErrorBox, Field, Input, KeyValue, Loading, Note, PageHeader, Textarea, cx } from "@/components/ui";
import { EVIDENCE_TYPE_LABEL } from "@/lib/domain";
import { fmtDate, fmtDateLong, fmtDateTime } from "@/lib/format";
import { useM, useQ, type RpcOutput } from "@/lib/rpc-client";
import { useSyncedState } from "@/lib/use-synced-state";

type Task = RpcOutput<"taskDetail">;

export default function TaskPage() {
  const { id } = useParams<{ id: string }>();
  const q = useQ("taskDetail", { id });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const t = q.data!;
  const last = t.submissions[0];
  const revision = t.status === "PERLU_REVISI" ? last : null;

  return (
    <>
      <PageHeader
        back={{ href: `/proyek/${t.project.id}`, label: `${t.project.code} — ${t.project.name}` }}
        title={t.title}
        subtitle={`${t.code} · ${t.project.company}${t.reviewer ? ` · Reviewer ${t.reviewer.name}` : ""}`}
        actions={<TaskStatusBadge status={t.status} />}
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {revision && (
            <Note tone="red" title={`Keterangan revisi dari ${revision.reviewedByName ?? "konsultan"}`}>
              <p className="whitespace-pre-line">{revision.reviewNote}</p>
              {revision.revisionDueDate && <p className="mt-2 font-semibold">Tenggat revisi: {fmtDateLong(revision.revisionDueDate)}</p>}
            </Note>
          )}
          {t.status === "MENUNGGU_REVIEW" && !t.can.review && (
            <Note tone="blue" title="Bukti berhasil dikirim untuk review">
              Bukti akan diperiksa {t.reviewer?.name ?? "konsultan"}. Status ini belum berarti pekerjaan selesai atau ACC.
            </Note>
          )}
          {t.status === "ACC" && (
            <Note title="Pekerjaan sudah ACC">
              {last?.reviewNote} {last?.reviewedByName && <span className="text-muted">— {last.reviewedByName}, {fmtDate(last.reviewedAt)}</span>}
            </Note>
          )}

          <Card title="Instruksi dan Bukti Pekerjaan">
            <p className="text-sm whitespace-pre-line text-body">{t.instructions || "Tidak ada instruksi khusus."}</p>
            {t.sourceItem && (
              <p className="mt-3 text-xs text-muted">
                Berasal dari temuan{" "}
                <Link href={`/gap-analysis/${t.sourceItem.assessment.id}/hasil`} className="text-brand hover:underline">
                  {t.sourceItem.assessment.code} / {t.sourceItem.code}
                </Link>
                {" "}— tinjau ulang apakah masih relevan dengan kondisi terkini.
              </p>
            )}
            {t.evidenceTypes.length > 0 && (
              <p className="mt-3 flex flex-wrap gap-1.5">
                {t.evidenceTypes.map((e) => (
                  <Badge key={e} tone="blue">
                    {EVIDENCE_TYPE_LABEL[e] ?? e}
                  </Badge>
                ))}
              </p>
            )}
          </Card>

          {t.can.edit && <SubmitCard task={t} />}
          {t.can.review && last && <ReviewCard task={t} />}
          <HistoryCard task={t} />
        </div>

        <Card title="Detail">
          <KeyValue
            items={[
              { label: "Prioritas", value: <PriorityBadge priority={t.priority} /> },
              {
                label: "Batas waktu",
                value: t.dueDate ? (
                  <span className="flex flex-wrap items-center gap-2">
                    {fmtDateLong(t.dueDate)} {t.status !== "ACC" && <DeadlineBadge tone={t.deadline} due={t.dueDate} detail />}
                  </span>
                ) : (
                  "-"
                ),
              },
              { label: "Penanggung jawab", value: t.pic?.name },
              { label: "Konsultan reviewer", value: t.reviewer?.name },
              { label: "Aspek", value: t.aspect },
              { label: "Jumlah kiriman", value: `${t.submissions.length} versi` },
            ]}
          />
        </Card>
      </div>
    </>
  );
}

function SubmitCard({ task }: { task: Task }) {
  const toast = useToast();
  const [note, setNote] = useSyncedState(() => task.draftNote ?? "", `${task.id}|${task.draftNote}`);
  const { remove, removingId } = useRemoveDraft();
  const draft = useM("taskSaveDraft", { onSuccess: () => toast("Draft disimpan.") });
  const submit = useM("taskSubmit", { onSuccess: () => toast("Bukti dikirim. Konsultan akan meninjau.") });
  const isRevision = task.status === "PERLU_REVISI";
  const prev = task.submissions[0];

  return (
    <Card title={isRevision ? "Unggah Perbaikan" : "Pengumpulan Bukti"}>
      {isRevision && prev && (
        <div className="mb-4">
          <p className="mb-2 text-xs font-semibold text-muted uppercase">Dokumen versi sebelumnya (v{prev.version})</p>
          <EvidenceList items={prev.evidences} />
        </div>
      )}
      <EvidenceUploader target={{ kind: "task", id: task.id }} evidenceTypes={task.evidenceTypes} />
      {task.draftEvidences.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold text-muted uppercase">Akan dikirim</p>
          <EvidenceList items={task.draftEvidences} onRemove={remove} removingId={removingId} />
        </div>
      )}
      <div className="mt-4">
        <Field label={isRevision ? "Catatan perubahan" : "Keterangan pekerjaan"} required hint="Jelaskan perubahan fasilitas atau tindakan yang telah dilakukan.">
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={isRevision ? "Versi 2 telah dilengkapi jadwal pembersihan dan penanggung jawab." : "Jelaskan bukti yang dilampirkan..."} />
        </Field>
      </div>
      <ErrorBox error={submit.error} />
      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" loading={draft.isPending} onClick={() => draft.mutate({ id: task.id, note })}>
          Simpan Draft
        </Button>
        <Button icon={Send} loading={submit.isPending} onClick={() => submit.mutate({ id: task.id, note })}>
          {isRevision ? "Kirim Ulang untuk Review" : "Kirim untuk Review"}
        </Button>
      </div>
      <p className="mt-3 text-xs text-muted">Setelah dikirim, status menjadi Menunggu Review. Tugas belum dihitung selesai sampai konsultan memberi ACC.</p>
    </Card>
  );
}

function ReviewCard({ task }: { task: Task }) {
  const toast = useToast();
  const last = task.submissions[0];
  const [decision, setDecision] = useState<"ACC" | "PERLU_REVISI" | null>(null);
  const [note, setNote] = useState("");
  const [due, setDue] = useState("");
  const m = useM("taskReview", {
    onSuccess: () => {
      toast(decision === "ACC" ? "Pekerjaan di-ACC." : "Permintaan revisi dikirim ke client.");
      setDecision(null);
      setNote("");
      setDue("");
    },
  });
  return (
    <>
      <Card title={`Bukti yang Dikirim Client (v${last.version})`}>
        <p className="mb-3 text-sm text-muted">
          {last.submittedByName} · {fmtDateTime(last.submittedAt)}
        </p>
        {last.note && <p className="mb-4 rounded-xl bg-canvas p-3 text-sm whitespace-pre-line">{last.note}</p>}
        <EvidenceList items={last.evidences} />
      </Card>
      <Card title="Keputusan Konsultan">
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["ACC", "ACC", CheckCircle2, "border-brand bg-brand-soft text-brand-text"],
              ["PERLU_REVISI", "Perlu Revisi", RotateCcw, "border-warn bg-warn-soft text-warn"],
            ] as const
          ).map(([v, label, Icon, active]) => (
            <button
              key={v}
              type="button"
              onClick={() => setDecision(v)}
              className={cx("flex h-12 items-center justify-center gap-2 rounded-xl border-2 text-sm font-semibold", decision === v ? active : "border-line bg-white text-body")}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
        <div className="mt-4 space-y-4">
          <Field label="Catatan review" required hint={decision === "PERLU_REVISI" ? "Jelaskan dengan jelas apa yang harus diperbaiki." : "Tetap beri catatan/rekomendasi walau sudah sesuai."}>
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          {decision === "PERLU_REVISI" && (
            <Field label="Tenggat revisi" required hint="Diisi manual sesuai urgensi data yang dibutuhkan.">
              <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </Field>
          )}
          <ErrorBox error={m.error} />
          <div className="flex justify-end">
            <Button disabled={!decision} loading={m.isPending} onClick={() => decision && m.mutate({ id: task.id, decision, note, revisionDueDate: due || null })}>
              Simpan Review
            </Button>
          </div>
        </div>
      </Card>
    </>
  );
}

function HistoryCard({ task }: { task: Task }) {
  if (!task.submissions.length) return null;
  return (
    <Card title="Riwayat Revisi">
      <ol className="space-y-4">
        {task.submissions.map((s) => (
          <li key={s.id} className="rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">
                Versi {s.version} · {s.submittedByName} · {fmtDateTime(s.submittedAt)}
              </p>
              {s.decision ? <TaskStatusBadge status={s.decision} /> : <Badge tone="blue">Menunggu Review</Badge>}
            </div>
            {s.note && <p className="mt-2 text-sm whitespace-pre-line text-body">{s.note}</p>}
            <div className="mt-3">
              <EvidenceList items={s.evidences} />
            </div>
            {s.reviewNote && (
              <p className="mt-3 rounded-lg bg-canvas p-2.5 text-sm">
                <span className="font-semibold">Catatan {s.reviewedByName ?? "konsultan"}:</span> {s.reviewNote}
                {s.revisionDueDate && <span className="text-muted"> (tenggat {fmtDate(s.revisionDueDate)})</span>}
              </p>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
