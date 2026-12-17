"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { BarChart3, Send, Stamp } from "lucide-react";
import { ActivityTimeline } from "@/components/activity";
import { useMe } from "@/components/app-shell";
import { AssessmentStatusBadge, ItemStatusBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Dialog, ErrorBox, Field, FilterChips, LinkButton, Loading, Note, PageHeader, ProgressBar, Select, Textarea } from "@/components/ui";
import { answerCategory, answerLabel, METHOD_LABEL } from "@/lib/domain";
import { fmtDate } from "@/lib/format";
import { useM, useQ } from "@/lib/rpc-client";

type ItemFilter = "" | "BELUM_DIISI" | "TERISI" | "PERLU_KLARIFIKASI" | "DITINJAU";

export default function AssessmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const toast = useToast();
  const q = useQ("assessmentDetail", { id });
  const [aspect, setAspect] = useState("");
  const [status, setStatus] = useState<ItemFilter>("");
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [publish, setPublish] = useState(false);
  const [summary, setSummary] = useState("");
  const submit = useM("assessmentSubmit", {
    onSuccess: () => {
      setConfirmSubmit(false);
      toast("Checklist dikirim untuk review. Pengeditan dikunci sampai ada permintaan klarifikasi.");
    },
  });
  const pub = useM("assessmentPublish", {
    onSuccess: () => {
      setPublish(false);
      toast("Hasil Gap Analysis diterbitkan ke client.");
    },
  });

  const aspects = useMemo(() => [...new Set((q.data?.items ?? []).map((i) => i.aspect))], [q.data]);
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const a = q.data!;
  const items = a.items.filter((i) => (!aspect || i.aspect === aspect) && (!status || i.status === status));
  const filled = a.items.filter((i) => i.answer && i.note).length;
  const reviewed = a.items.filter((i) => i.status === "DITINJAU").length;
  const clar = a.items.filter((i) => i.status === "PERLU_KLARIFIKASI").length;
  const isClient = me.role === "CLIENT";
  const fillPhase = a.status === "PENGISIAN";
  const firstToFill = a.items.find((i) => (fillPhase ? !(i.answer && i.note) : i.status === "PERLU_KLARIFIKASI"));
  const firstToReview = a.items.find((i) => i.status === "TERISI");

  return (
    <>
      <PageHeader
        back={{ href: "/gap-analysis", label: "Gap Analysis" }}
        title={`Detail Gap Analysis — ${a.code}`}
        subtitle={`${a.company.name} · ${a.service.name} · ${METHOD_LABEL[a.method]}`}
        actions={
          <>
            {a.can.fill && firstToFill && (
              <LinkButton variant={a.can.submit && !firstToFill ? "secondary" : "primary"} href={`/gap-analysis/item/${firstToFill.id}`}>
                {fillPhase ? "Lanjutkan Pengisian" : "Isi Klarifikasi"}
              </LinkButton>
            )}
            {a.can.submit && (
              <Button icon={Send} variant={firstToFill ? "secondary" : "primary"} onClick={() => setConfirmSubmit(true)}>
                Kirim untuk Review
              </Button>
            )}
            {a.can.review && firstToReview && <LinkButton href={`/gap-analysis/item/${firstToReview.id}`}>Review Item</LinkButton>}
            {a.can.publish && (
              <Button icon={Stamp} onClick={() => setPublish(true)}>
                Terbitkan Hasil
              </Button>
            )}
            {(a.status === "TERBIT" || (!isClient && a.status === "SELESAI_DITINJAU")) && (
              <LinkButton variant={a.status === "TERBIT" ? "primary" : "secondary"} icon={BarChart3} href={`/gap-analysis/${id}/hasil`}>
                {a.status === "TERBIT" ? "Lihat Hasil" : "Pratinjau Hasil"}
              </LinkButton>
            )}
          </>
        }
      />

      {a.can.needProfile && (
        <div className="mb-5">
          <Note tone="amber" title="Lengkapi profil perusahaan dulu">
            Sebelum mengisi Gap Analysis, lengkapi NIB, skala usaha, dan ruang lingkup kegiatan.{" "}
            <Link href="/profil" className="font-semibold text-brand underline">
              Buka Profil
            </Link>
          </Note>
        </div>
      )}
      {a.status === "PERLU_KLARIFIKASI" && (
        <div className="mb-5">
          <Note tone="red" title={`${clar} item perlu klarifikasi`}>
            {isClient ? "Perbaiki kelengkapan atau keterbacaan bukti sesuai catatan konsultan. Ini bukan permintaan menuntaskan temuan operasional selama tahap GA." : "Menunggu client mengirim klarifikasi. Item lain tetap bisa dinilai."}
          </Note>
        </div>
      )}
      {a.status === "MENUNGGU_REVIEW" && isClient && (
        <div className="mb-5">
          <Note tone="blue" title="Checklist sudah dikirim">
            {a.items.length} jawaban dikirim {fmtDate(a.submittedAt)} · Reviewer {a.consultant.name}. Konsultan meninjau dan memverifikasi hasil.
          </Note>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Info label="Layanan" value={a.service.name} />
        <Info label="Jumlah Kriteria" value={`${a.items.length} item`} sub={`${aspects.length} aspek`} />
        <Info label="Konsultan" value={a.consultant.name} sub={a.method === "SITE_VISIT" ? "Konsultan juga dapat mengisi" : "Client mengisi, konsultan mereview"} />
        <Info label="Status" value={<AssessmentStatusBadge status={a.status} />} sub={a.targetDate ? `Target ${fmtDate(a.targetDate)}` : undefined} />
      </div>

      <Card className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-ink">{fillPhase ? `Pengisian checklist: ${filled}/${a.items.length}` : `Review: ${reviewed}/${a.items.length} item ditinjau`}</p>
          {fillPhase && filled === a.items.length && a.can.submit && <Badge tone="green">Siap dikirim</Badge>}
        </div>
        <ProgressBar value={((fillPhase ? filled : reviewed) / Math.max(a.items.length, 1)) * 100} className="mt-3" />
        {fillPhase && a.can.fill && (
          <p className="mt-3 text-xs text-muted">Isi kriteria sesuai kondisi aktual perusahaan, jelaskan jawaban, dan lampirkan bukti. Jawaban tersimpan otomatis per item; kirim semuanya sekaligus setelah lengkap.</p>
        )}
      </Card>

      <Card className="mt-5" title="Checklist Gap Analysis">
        <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <Select value={aspect} onChange={(e) => setAspect(e.target.value)} className="lg:max-w-md" aria-label="Filter aspek">
            <option value="">Semua aspek ({a.items.length})</option>
            {aspects.map((x) => (
              <option key={x} value={x}>
                {x} ({a.items.filter((i) => i.aspect === x).length})
              </option>
            ))}
          </Select>
          <FilterChips
            value={status}
            onChange={setStatus}
            options={[
              { value: "", label: "Semua" },
              { value: "BELUM_DIISI", label: "Belum Diisi" },
              { value: "TERISI", label: "Terisi" },
              { value: "PERLU_KLARIFIKASI", label: "Klarifikasi" },
              { value: "DITINJAU", label: "Ditinjau" },
            ]}
          />
        </div>
        <ul className="divide-y divide-line">
          {items.map((i, idx) => {
            const showAspect = idx === 0 || items[idx - 1].aspect !== i.aspect;
            const cat = answerCategory(a.answerOptions, i.finalAnswer);
            return (
              <li key={i.id}>
                {showAspect && <p className="pt-4 pb-2 text-xs font-semibold tracking-wide text-muted uppercase">{i.aspect}</p>}
                <Link href={`/gap-analysis/item/${i.id}`} className="-mx-2 flex flex-col gap-2 rounded-xl px-2 py-3 hover:bg-canvas sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink">
                      <span className="mr-2 font-semibold text-muted">{i.code}</span>
                      {i.title}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {i.answer ? `Jawaban: ${answerLabel(a.answerOptions, i.answer)}` : "Belum dijawab"}
                      {` · ${i.evidenceCount} bukti`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {i.finalAnswer && <Badge tone={cat === "SESUAI" ? "green" : cat === "TIDAK_SESUAI" ? "red" : "gray"}>{answerLabel(a.answerOptions, i.finalAnswer)}</Badge>}
                    <ItemStatusBadge status={i.status} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="mt-5" title="Status Pengiriman & Riwayat">
        <ActivityTimeline filter={{ assessmentId: id }} limit={50} />
      </Card>

      <Dialog
        open={confirmSubmit}
        onClose={() => setConfirmSubmit(false)}
        title="Kirim checklist untuk review?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmSubmit(false)}>
              Batal
            </Button>
            <Button loading={submit.isPending} onClick={() => submit.mutate({ id })}>
              Kirim {a.items.length} Jawaban
            </Button>
          </>
        }
      >
        <p className="text-sm">
          {filled}/{a.items.length} item sudah lengkap. Setelah dikirim, jawaban dan bukti terkunci sampai konsultan meminta klarifikasi.
        </p>
        <ErrorBox error={submit.error} />
      </Dialog>
      <Dialog
        open={publish}
        onClose={() => setPublish(false)}
        title="Terbitkan hasil Gap Analysis"
        footer={
          <Button loading={pub.isPending} onClick={() => pub.mutate({ id, summary })}>
            Terbitkan ke Client
          </Button>
        }
      >
        {a.readiness && (
          <Note>
            Kesiapan keseluruhan {a.readiness.total.percent}% ({a.readiness.total.sesuai} dari {a.readiness.total.dinilai} item dinilai sesuai, tanpa bobot).
          </Note>
        )}
        <Field label="Ringkasan temuan utama" required hint="Ditampilkan di bagian atas laporan hasil.">
          <Textarea rows={5} value={summary} onChange={(e) => setSummary(e.target.value)} />
        </Field>
        <ErrorBox error={pub.error} />
      </Dialog>
    </>
  );
}

function Info({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-xs text-muted">{label}</p>
      <div className="mt-1 font-semibold text-ink">{value}</div>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
}
