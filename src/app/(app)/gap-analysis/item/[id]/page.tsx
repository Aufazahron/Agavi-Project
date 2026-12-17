"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronLeft, ChevronRight, HelpCircle, Send } from "lucide-react";
import { EvidenceList, EvidenceUploader, useRemoveDraft } from "@/components/evidence";
import { ItemStatusBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Dialog, ErrorBox, Field, LinkButton, Loading, Note, PageHeader, Textarea, cx } from "@/components/ui";
import { answerCategory, answerLabel, EVIDENCE_TYPE_LABEL, METHOD_LABEL, type AnswerOption } from "@/lib/domain";
import { fmtDateTime } from "@/lib/format";
import { useM, useQ, type RpcOutput } from "@/lib/rpc-client";
import { useSyncedState } from "@/lib/use-synced-state";

type Item = RpcOutput<"assessmentItemDetail">;

export default function AssessmentItemPage() {
  const { id } = useParams<{ id: string }>();
  const q = useQ("assessmentItemDetail", { id });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const it = q.data!;
  const a = it.assessment;
  const last = it.submissions[0];

  return (
    <>
      <PageHeader
        back={{ href: `/gap-analysis/${a.id}`, label: `${a.code} · ${a.company}` }}
        title={`${it.code} — ${it.title}`}
        subtitle={`${it.aspect} · ${a.service} · ${METHOD_LABEL[a.method]}`}
        actions={
          <>
            <Badge tone="gray">
              Item {it.position.index} / {it.position.total}
            </Badge>
            <ItemStatusBadge status={it.status} />
          </>
        }
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          {it.status === "PERLU_KLARIFIKASI" && it.clarificationNote && (
            <Note tone="red" title="Catatan klarifikasi dari konsultan">
              <p className="whitespace-pre-line">{it.clarificationNote}</p>
            </Note>
          )}
          {it.can.fill ? <FillCard item={it} /> : it.can.review ? <ReviewCard item={it} /> : <ReadOnlyCard item={it} />}
          {it.finalAnswer && (
            <Card title="Hasil Penilaian Konsultan">
              <ResultBadge options={a.answerOptions} value={it.finalAnswer} />
              {it.reviewNote && <p className="mt-3 text-sm whitespace-pre-line">{it.reviewNote}</p>}
              <p className="mt-2 text-xs text-muted">
                {it.reviewedByName} · {fmtDateTime(it.reviewedAt)}
              </p>
            </Card>
          )}
          {it.submissions.length > 0 && (
            <Card title="Riwayat Bukti">
              <ol className="space-y-4">
                {it.submissions.map((s) => (
                  <li key={s.id} className="rounded-xl border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">
                        Versi {s.version} · {s.submittedByName} · {fmtDateTime(s.submittedAt)}
                      </p>
                      {s.decision === "PERLU_KLARIFIKASI" ? <Badge tone="red">Diminta klarifikasi</Badge> : s.decision ? <Badge tone="green">Ditinjau</Badge> : <Badge tone="blue">Menunggu review</Badge>}
                    </div>
                    <p className="mt-2 text-sm">
                      <span className="font-medium">Jawaban:</span> {answerLabel(a.answerOptions, s.answer)}
                    </p>
                    {s.note && <p className="mt-1 text-sm whitespace-pre-line text-body">{s.note}</p>}
                    <div className="mt-3">
                      <EvidenceList items={s.evidences} />
                    </div>
                    {s.decision === "PERLU_KLARIFIKASI" && s.reviewNote && <p className="mt-3 rounded-lg bg-danger-soft p-2.5 text-sm text-danger">Klarifikasi: {s.reviewNote}</p>}
                  </li>
                ))}
              </ol>
            </Card>
          )}
          <ItemNav item={it} />
        </div>
        <Card title="Kriteria">
          <p className="text-sm text-body">{it.title}</p>
          {it.guidance && <p className="mt-3 text-sm text-muted">{it.guidance}</p>}
          <p className="mt-4 text-xs font-semibold text-muted uppercase">Bukti yang diminta</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {it.evidenceTypes.map((e) => (
              <Badge key={e} tone="blue">
                {EVIDENCE_TYPE_LABEL[e] ?? e}
              </Badge>
            ))}
          </div>
          {it.filledByName && <p className="mt-4 text-xs text-muted">Diisi oleh {it.filledByName}{it.filledAt ? ` · ${fmtDateTime(it.filledAt)}` : ""}</p>}
          {last && !it.can.review && <p className="mt-1 text-xs text-muted">Terakhir dikirim {fmtDateTime(last.submittedAt)}</p>}
        </Card>
      </div>
    </>
  );
}

function ResultBadge({ options, value }: { options: AnswerOption[]; value: string }) {
  const cat = answerCategory(options, value);
  return <Badge tone={cat === "SESUAI" ? "green" : cat === "TIDAK_SESUAI" ? "red" : "gray"}>{answerLabel(options, value)}</Badge>;
}

function OptionPicker({ options, value, onChange }: { options: AnswerOption[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "flex min-h-12 items-center gap-3 rounded-xl border-2 px-4 text-left text-sm font-medium",
            value === o.value ? "border-brand bg-brand-soft text-brand-text" : "border-line bg-white text-body hover:border-brand/40",
          )}
        >
          <span className={cx("h-4 w-4 shrink-0 rounded-full border-2", value === o.value ? "border-brand bg-brand shadow-[inset_0_0_0_3px_white]" : "border-muted/40")} />
          {o.label}
        </button>
      ))}
    </div>
  );
}

function FillCard({ item }: { item: Item }) {
  const router = useRouter();
  const toast = useToast();
  const opts = item.assessment.answerOptions;
  const [answer, setAnswer] = useSyncedState(() => item.answer ?? "", `${item.id}|${item.answer}`);
  const [note, setNote] = useSyncedState(() => item.note ?? "", `${item.id}|${item.note}`);
  const { remove, removingId } = useRemoveDraft();
  const save = useM("itemSaveAnswer");
  const clarify = useM("itemSubmitClarification", {
    onSuccess: (r) => toast(r.remaining ? `Klarifikasi dikirim. ${r.remaining} item lagi.` : "Semua klarifikasi terkirim. Konsultan akan meninjau kembali."),
  });
  const dirty = answer !== (item.answer ?? "") || note !== (item.note ?? "");

  function saveThen(next?: () => void) {
    save.mutate(
      { id: item.id, answer: answer || null, note },
      {
        onSuccess: () => {
          toast("Jawaban tersimpan.");
          next?.();
        },
        onError: (e) => toast(e.message, "error"),
      },
    );
  }

  const prevEvidence = item.submissions[0]?.evidences ?? [];
  return (
    <Card title={item.can.clarify ? "Klarifikasi Bukti" : "Jawaban dan Bukti"}>
      <div className="space-y-5">
        <Field label="Jawaban (mengikuti template layanan)" required>
          <OptionPicker options={opts} value={answer} onChange={setAnswer} />
        </Field>
        <Field label={item.can.clarify ? "Penjelasan klarifikasi" : "Keterangan kondisi aktual"} required hint="Wajib diisi sebagai penjelasan jawaban.">
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="SOP tersedia dan digunakan pada kegiatan pembersihan fasilitas produksi." />
        </Field>
        {item.can.clarify && prevEvidence.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold text-muted uppercase">Bukti sebelumnya</p>
            <EvidenceList items={prevEvidence} />
          </div>
        )}
        <div>
          <p className="mb-2 text-sm font-semibold text-body">Lampirkan Bukti Pendukung</p>
          <EvidenceUploader target={{ kind: "item", id: item.id }} evidenceTypes={item.evidenceTypes} />
          {item.draftEvidences.length > 0 && (
            <div className="mt-3">
              <EvidenceList items={item.draftEvidences} onRemove={remove} removingId={removingId} />
            </div>
          )}
        </div>
        <ErrorBox error={clarify.error} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" loading={save.isPending && !clarify.isPending} disabled={!dirty} onClick={() => saveThen()}>
            Simpan
          </Button>
          {item.can.clarify ? (
            <Button icon={Send} loading={clarify.isPending} onClick={() => save.mutate({ id: item.id, answer: answer || null, note }, { onSuccess: () => clarify.mutate({ id: item.id }) })}>
              Kirim Klarifikasi
            </Button>
          ) : (
            <Button icon={ChevronRight} onClick={() => saveThen(() => router.push(item.position.nextId ? `/gap-analysis/item/${item.position.nextId}` : `/gap-analysis/${item.assessment.id}`))}>
              {item.position.nextId ? "Simpan & Lanjut" : "Simpan & Selesai"}
            </Button>
          )}
        </div>
        {!item.can.clarify && <p className="text-xs text-muted">Bukti bisa dihapus dan diunggah ulang selama belum dikirim. Kirim seluruh checklist dari halaman detail setelah semua item lengkap.</p>}
      </div>
    </Card>
  );
}

function ReviewCard({ item }: { item: Item }) {
  const router = useRouter();
  const toast = useToast();
  const opts = item.assessment.answerOptions;
  const last = item.submissions[0];
  const [result, setResult] = useSyncedState(() => item.finalAnswer ?? item.answer ?? "", `${item.id}|${item.finalAnswer}|${item.answer}`);
  const [note, setNote] = useSyncedState(() => item.reviewNote ?? "", `${item.id}|${item.reviewNote}`);
  const [clarOpen, setClarOpen] = useState(false);
  const [clarNote, setClarNote] = useState("");
  const review = useM("itemReview", {
    onSuccess: (r) => {
      toast(r.status === "SELESAI_DITINJAU" ? "Semua item sudah ditinjau. Hasil siap diterbitkan." : "Review disimpan.");
      router.push(item.position.nextId ? `/gap-analysis/item/${item.position.nextId}` : `/gap-analysis/${item.assessment.id}`);
    },
  });
  const clar = useM("itemRequestClarification", {
    onSuccess: () => {
      setClarOpen(false);
      toast("Permintaan klarifikasi dikirim ke client.");
    },
  });

  return (
    <>
      <Card title="Bukti yang dikirim">
        {last ? (
          <>
            <p className="text-sm">
              <span className="font-semibold">Jawaban pengisi:</span> {answerLabel(opts, last.answer)}
            </p>
            {last.note && <p className="mt-2 rounded-xl bg-canvas p-3 text-sm whitespace-pre-line">{last.note}</p>}
            <p className="mt-2 text-xs text-muted">
              {last.submittedByName} · {fmtDateTime(last.submittedAt)}
            </p>
            <div className="mt-4">
              <EvidenceList items={last.evidences} />
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">Belum ada kiriman.</p>
        )}
      </Card>
      <Card title="Hasil penilaian item">
        <div className="space-y-4">
          <OptionPicker options={opts} value={result} onChange={setResult} />
          <Note tone="blue" title="Bedakan temuan dan klarifikasi">
            Ketidaksesuaian nyata dicatat sebagai temuan; bukti yang belum jelas/terbaca diminta ulang lewat klarifikasi.
          </Note>
          <Field label="Catatan & Rekomendasi" required hint="Tetap wajib walau sesuai: tuliskan rekomendasi atau gap yang berhasil dianalisis.">
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="SOP tersedia, perlu jadwal verifikasi rutin." />
          </Field>
          <ErrorBox error={review.error} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" icon={HelpCircle} onClick={() => setClarOpen(true)}>
              Minta Klarifikasi
            </Button>
            <Button loading={review.isPending} onClick={() => review.mutate({ id: item.id, finalAnswer: result, reviewNote: note })}>
              Simpan Review{item.position.nextId ? " & Lanjut" : ""}
            </Button>
          </div>
        </div>
      </Card>
      <Dialog
        open={clarOpen}
        onClose={() => setClarOpen(false)}
        title={`Minta klarifikasi ${item.code}`}
        footer={
          <Button loading={clar.isPending} onClick={() => clar.mutate({ id: item.id, note: clarNote })}>
            Kirim ke Client
          </Button>
        }
      >
        <Field label="Apa yang perlu diperjelas?" required>
          <Textarea rows={4} value={clarNote} onChange={(e) => setClarNote(e.target.value)} placeholder="Halaman terakhir SOP belum terbaca. Mohon unggah kembali dokumen lengkap." />
        </Field>
        <ErrorBox error={clar.error} />
      </Dialog>
    </>
  );
}

function ReadOnlyCard({ item }: { item: Item }) {
  const opts = item.assessment.answerOptions;
  return (
    <Card title="Jawaban">
      <p className="text-sm">
        <span className="font-semibold">Jawaban:</span> {answerLabel(opts, item.answer)}
      </p>
      {item.note && <p className="mt-2 text-sm whitespace-pre-line">{item.note}</p>}
      {item.draftEvidences.length > 0 && (
        <div className="mt-4">
          <EvidenceList items={item.draftEvidences} />
        </div>
      )}
      {item.assessment.status === "MENUNGGU_REVIEW" && <p className="mt-3 text-xs text-muted">Jawaban terkunci selama review konsultan.</p>}
    </Card>
  );
}

function ItemNav({ item }: { item: Item }) {
  return (
    <div className="flex justify-between gap-2">
      {item.position.prevId ? (
        <LinkButton variant="ghost" icon={ChevronLeft} href={`/gap-analysis/item/${item.position.prevId}`}>
          Sebelumnya
        </LinkButton>
      ) : (
        <span />
      )}
      {item.position.nextId && (
        <LinkButton variant="ghost" href={`/gap-analysis/item/${item.position.nextId}`}>
          Berikutnya <ChevronRight className="h-4 w-4" />
        </LinkButton>
      )}
    </div>
  );
}
