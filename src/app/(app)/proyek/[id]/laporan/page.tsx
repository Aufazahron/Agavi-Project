"use client";

import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { CheckCircle2, Circle, Download, ExternalLink, FileText, MessageSquareWarning, Send, Upload } from "lucide-react";
import { uploadFile } from "@/components/evidence";
import { ApprovalStatusBadge, ProjectStatusBadge, ReportStatusBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { Button, Card, Checkbox, Dialog, Empty, ErrorBox, Field, Input, LinkButton, Loading, Note, PageHeader, Select, Textarea } from "@/components/ui";
import { RESPONSE_CATEGORIES } from "@/lib/domain";
import { fmtDateLong, fmtDateTime, fmtSize, toDateInput } from "@/lib/format";
import { useM, useQ, type RpcOutput } from "@/lib/rpc-client";

type D = RpcOutput<"closingDetail">;

export default function ClosingPage() {
  const { id } = useParams<{ id: string }>();
  const q = useQ("closingDetail", { projectId: id });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const d = q.data!;
  const latest = d.reports[0];

  return (
    <>
      <PageHeader
        back={{ href: `/proyek/${id}`, label: `${d.project.code} — ${d.project.name}` }}
        title="Laporan Akhir & Penyelesaian"
        subtitle={`${d.project.company} · ${d.project.service}`}
        actions={<ProjectStatusBadge status={d.project.status} />}
      />

      {d.project.status === "SELESAI" && (
        <div className="mb-5">
          <Note title="Proyek selesai">
            Proyek ditutup {fmtDateLong(d.project.completedAt)} setelah persetujuan client dan ACC Admin.
            {d.testimoniUrl && (
              <>
                {" "}
                Mohon luangkan waktu mengisi{" "}
                <a href={d.testimoniUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand underline">
                  form testimoni AGAVI <ExternalLink className="h-3.5 w-3.5" />
                </a>
                .
              </>
            )}
          </Note>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {latest ? <ReportCard d={d} /> : <Empty title="Laporan akhir belum diajukan" icon={FileText}>{d.can.upload ? "Unggah laporan akhir (PDF) ketika pekerjaan dan laporan sudah siap." : "Konsultan akan mengunggah laporan akhir saat pekerjaan selesai."}</Empty>}
          {d.can.upload && <UploadCard projectId={d.project.id} replace={!!latest} />}
          {d.reports.length > 1 && (
            <Card title="Versi sebelumnya">
              <ul className="divide-y divide-line">
                {d.reports.slice(1).map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <a href={`/api/files/${r.id}?type=report`} target="_blank" rel="noopener noreferrer" className="truncate text-brand hover:underline">
                      v{r.version} · {r.fileName}
                    </a>
                    <ReportStatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <ChecklistCard d={d} />
      </div>
    </>
  );
}

function ReportCard({ d }: { d: D }) {
  const toast = useToast();
  const r = d.reports[0];
  const [confirm, setConfirm] = useState(false);
  const [checked, setChecked] = useState(false);
  const [respond, setRespond] = useState(false);
  const [category, setCategory] = useState(RESPONSE_CATEGORIES[0]);
  const [body, setBody] = useState("");
  const decide = useM("reportClientDecision", {
    onSuccess: () => {
      setConfirm(false);
      setRespond(false);
      toast("Tanggapan Anda tercatat.");
    },
  });
  const url = `/api/files/${r.id}?type=report`;
  return (
    <Card title={`Laporan Akhir Pendampingan ${d.project.service}`} action={<ReportStatusBadge status={r.status} />}>
      <div className="grid gap-4 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs text-muted">Kode proyek</p>
          <p className="font-medium text-ink">{d.project.code}</p>
        </div>
        <div>
          <p className="text-xs text-muted">Versi laporan</p>
          <p className="font-medium text-ink">v{r.version}</p>
        </div>
        <div>
          <p className="text-xs text-muted">Tanggal penyelesaian</p>
          <p className="font-medium text-ink">{fmtDateLong(r.completionDate)}</p>
        </div>
      </div>
      {r.coverNote && <p className="mt-4 rounded-xl bg-canvas p-3 text-sm whitespace-pre-line">{r.coverNote}</p>}
      <div className="mt-4 flex items-center gap-3 rounded-xl border border-line p-3">
        <FileText className="h-8 w-8 shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">{r.fileName}</p>
          <p className="text-xs text-muted">
            PDF · {fmtSize(r.size)} · {r.uploadedByName} · {fmtDateTime(r.createdAt)}
          </p>
        </div>
      </div>
      <iframe src={url} title="Pratinjau laporan" className="mt-4 hidden h-[560px] w-full rounded-xl border border-line md:block" />
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <LinkButton variant="secondary" icon={ExternalLink} href={url}>
          Lihat Laporan
        </LinkButton>
        <LinkButton variant="secondary" icon={Download} href={`${url}&download=1`}>
          Unduh PDF
        </LinkButton>
        {d.can.respond && (
          <>
            <Button variant="secondary" icon={MessageSquareWarning} onClick={() => setRespond(true)} className="sm:ml-auto">
              Ajukan Tanggapan
            </Button>
            <Button icon={CheckCircle2} onClick={() => setConfirm(true)}>
              Setujui Hasil
            </Button>
          </>
        )}
      </div>
      {r.clientDecidedAt && (
        <p className="mt-3 text-xs text-muted">
          {r.status === "DISETUJUI_KLIEN" ? "Disetujui" : "Ditanggapi"} oleh {r.clientDecidedByName} · {fmtDateTime(r.clientDecidedAt)}
        </p>
      )}
      {r.responses.length > 0 && (
        <div className="mt-4 space-y-2">
          {r.responses.map((x) => (
            <Note key={x.id} tone="amber" title={`Tanggapan client: ${x.category}`}>
              <p className="whitespace-pre-line">{x.body}</p>
              <p className="mt-1 text-xs text-muted">
                {x.authorName} · {fmtDateTime(x.createdAt)}
              </p>
            </Note>
          ))}
          {r.status === "DITANGGAPI" && d.can.upload && <p className="text-sm text-muted">Tindak lanjuti tanggapan client, lalu unggah laporan versi baru.</p>}
        </div>
      )}

      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Setujui laporan akhir?"
        footer={
          <Button disabled={!checked} loading={decide.isPending} onClick={() => decide.mutate({ projectId: d.project.id, decision: "SETUJU", confirm: true })}>
            Konfirmasi Persetujuan
          </Button>
        }
      >
        <p className="text-sm">Dengan melanjutkan, Anda menyatakan telah meninjau laporan akhir {d.project.code} versi {r.version}. Persetujuan dicatat bersama identitas, versi laporan, dan waktu.</p>
        <Checkbox label="Saya telah membaca laporan akhir." checked={checked} onChange={setChecked} />
        <ErrorBox error={decide.error} />
      </Dialog>
      <Dialog
        open={respond}
        onClose={() => setRespond(false)}
        title={`Tanggapan Client — ${d.project.code}`}
        footer={
          <Button icon={Send} loading={decide.isPending} onClick={() => decide.mutate({ projectId: d.project.id, decision: "TANGGAPAN", category, body })}>
            Kirim Tanggapan
          </Button>
        }
      >
        <Field label="Kategori tanggapan">
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            {RESPONSE_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Isi tanggapan" required>
          <Textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Jelaskan bagian laporan atau hasil pekerjaan yang masih memerlukan klarifikasi..." />
        </Field>
        <Note tone="blue">Tanggapan ditinjau pihak AGAVI sebelum keputusan final.</Note>
        <ErrorBox error={decide.error} />
      </Dialog>
    </Card>
  );
}

function UploadCard({ projectId, replace }: { projectId: string; replace: boolean }) {
  const toast = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [date, setDate] = useState(toDateInput(new Date()));
  const [note, setNote] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const submit = useM("reportSubmit", {
    onSuccess: () => {
      toast("Laporan akhir diajukan ke client.");
      setFile(null);
      setNote("");
      setProgress(null);
    },
  });

  async function go() {
    if (!file) return setError("Pilih file PDF laporan akhir.");
    setError(null);
    try {
      setProgress(0);
      const up = await uploadFile(`report:${projectId}`, file, setProgress);
      submit.mutate({ projectId, uploadId: up.id, completionDate: date, coverNote: note || null }, { onError: (e) => setError(e.message), onSettled: () => setProgress(null) });
    } catch (e) {
      setProgress(null);
      setError((e as Error).message);
    }
  }

  return (
    <Card title={replace ? "Unggah Laporan Versi Baru" : "Siapkan Laporan Akhir Pendampingan"}>
      <p className="mb-4 text-sm text-muted">Laporan akhir disiapkan dan diajukan untuk ditinjau serta disetujui client. Proyek berpindah ke tahap Finalisasi.</p>
      <div className="space-y-4">
        <Field label="File laporan (PDF)" required>
          <div className="flex items-center gap-3">
            <Button variant="secondary" icon={Upload} onClick={() => ref.current?.click()}>
              {file ? "Ganti File" : "Pilih PDF"}
            </Button>
            <span className="min-w-0 truncate text-sm text-muted">{file ? `${file.name} · ${fmtSize(file.size)}` : "Belum ada file"}</span>
          </div>
          <input ref={ref} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </Field>
        <Field label="Tanggal penyelesaian pekerjaan" required>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Catatan pengantar">
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ringkasan pekerjaan dan rekomendasi selanjutnya." />
        </Field>
        {progress !== null && (
          <div className="h-2 overflow-hidden rounded-full bg-brand-soft">
            <div className="h-full bg-brand transition-all" style={{ width: `${progress}%` }} />
          </div>
        )}
        {error && <ErrorBox error={{ message: error }} />}
        <div className="flex justify-end">
          <Button icon={Send} loading={progress !== null || submit.isPending} onClick={go}>
            Ajukan Laporan
          </Button>
        </div>
      </div>
    </Card>
  );
}

function ChecklistCard({ d }: { d: D }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const req = useM("closingRequest", {
    onSuccess: () => {
      setOpen(false);
      toast("Penutupan diajukan ke Admin.");
    },
  });
  const rows = [
    { ok: d.checks.allAcc, label: "Seluruh tugas berlaku sudah ACC", sub: `${d.progress.done}/${d.progress.total} tugas` },
    { ok: d.checks.hasReport, label: "Laporan akhir sudah diunggah", sub: d.reports[0] ? `v${d.reports[0].version}` : "Belum ada" },
    { ok: d.checks.clientApproved, label: "Client menyetujui laporan", sub: d.reports[0]?.status === "DITANGGAPI" ? "Ada tanggapan client" : undefined },
    { ok: d.project.status === "SELESAI", label: "ACC Admin", sub: d.pendingClosing ? "Menunggu ACC" : undefined },
  ];
  return (
    <Card title="Pemeriksaan Penutupan">
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.label} className="flex gap-3">
            {r.ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" /> : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-muted/50" />}
            <span className="text-sm">
              <span className={r.ok ? "text-ink" : "text-body"}>{r.label}</span>
              {r.sub && <span className="block text-xs text-muted">{r.sub}</span>}
            </span>
          </li>
        ))}
      </ul>
      {d.approvals.length > 0 && (
        <div className="mt-5 space-y-2 border-t border-line pt-4">
          {d.approvals.map((a) => (
            <div key={a.id} className="text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{a.code}</span>
                <ApprovalStatusBadge status={a.status} />
              </div>
              {a.decisionNote && (
                <p className="mt-1 text-xs text-muted">
                  {a.decidedByName}: {a.decisionNote}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
      {d.can.requestClose && (
        <Button className="mt-5 w-full" onClick={() => setOpen(true)}>
          Ajukan Penutupan
        </Button>
      )}
      <p className="mt-4 text-xs text-muted">Persetujuan client dan verifikasi Admin adalah tahapan berbeda. Aturan batas 7 hari kerja belum diterapkan dan masih menunggu konfirmasi AGAVI.</p>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Ajukan penutupan proyek"
        footer={
          <Button loading={req.isPending} onClick={() => req.mutate({ projectId: d.project.id, note })}>
            Ajukan ke Admin
          </Button>
        }
      >
        <Field label="Catatan untuk Admin">
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <ErrorBox error={req.error} />
      </Dialog>
    </Card>
  );
}
