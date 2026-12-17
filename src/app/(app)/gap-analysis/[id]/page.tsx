"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { BarChart3, ChevronRight, ListChecks, Send, Square, SquareCheck, Stamp } from "lucide-react";
import { useMe } from "@/components/app-shell";
import { AssessmentStatusBadge, ItemStatusBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Dialog, ErrorBox, Field, FilterChips, LinkButton, Loading, Note, PageHeader, ProgressBar, SectionHeading, Select, Textarea } from "@/components/ui";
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
  const filled = a.items.filter((i) => i.filled).length;
  const reviewed = a.items.filter((i) => i.status === "DITINJAU").length;
  const clar = a.items.filter((i) => i.status === "PERLU_KLARIFIKASI").length;
  const isClient = me.role === "CLIENT";
  const site = a.method === "SITE_VISIT";
  const fillPhase = a.status === "PENGISIAN";
  const firstToFill = a.items.find((i) => (fillPhase ? !i.filled : i.status === "PERLU_KLARIFIKASI"));
  const firstToReview = a.items.find((i) => i.status === "TERISI");

  return (
    <>
      <PageHeader
        back={{ href: "/gap-analysis", label: "Gap Analysis" }}
        title={`Gap Analysis ${a.code}`}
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
            {a.can.reviewer && (
              <Button
                icon={Stamp}
                variant={a.can.publish ? "primary" : "secondary"}
                disabled={!a.can.publish}
                title={a.can.publish ? undefined : `${reviewed}/${a.items.length} item ditinjau`}
                onClick={() => setPublish(true)}
              >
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
          <Note tone="amber" title="Profil perusahaan belum lengkap">
            <Link href="/profil" className="font-semibold text-brand underline">
              Lengkapi profil
            </Link>
          </Note>
        </div>
      )}
      {a.status === "PERLU_KLARIFIKASI" && (
        <div className="mb-5">
          <Note tone="red" title={`${clar} item perlu klarifikasi`} />
        </div>
      )}
      {a.status === "MENUNGGU_REVIEW" && isClient && (
        <div className="mb-5">
          <Note tone="blue" title={`Checklist dikirim ${fmtDate(a.submittedAt)}`} />
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
        <div className="grid grid-cols-2 gap-px bg-line lg:grid-cols-4">
          <Info label="Layanan" value={a.service.name} />
          <Info label="Jumlah Kriteria" value={`${a.items.length} item`} sub={`${aspects.length} aspek`} />
          <Info label="Konsultan Reviewer" value={a.consultant.name} sub={site && a.siteConsultants.length ? `Pengisi: ${a.siteConsultants.map((c) => c.name).join(", ")}` : undefined} />
          <Info label="Status" value={<AssessmentStatusBadge status={a.status} />} sub={a.targetDate ? `Target ${fmtDate(a.targetDate)}` : undefined} />
        </div>
        <div className="border-t border-line bg-canvas/50 px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-body">
              <span className="font-semibold text-ink">{fillPhase ? "Pengisian" : "Ditinjau"}</span>
              <span className="ml-2 font-bold text-ink tabular-nums">{fillPhase ? filled : reviewed}</span>
              <span className="text-muted">/{a.items.length} item</span>
            </p>
            <div className="flex items-center gap-3">
              {fillPhase && filled === a.items.length && a.can.submit && <Badge tone="green">Siap dikirim</Badge>}
              <span className="text-lg font-extrabold text-brand tabular-nums">{Math.round(((fillPhase ? filled : reviewed) / Math.max(a.items.length, 1)) * 100)}%</span>
            </div>
          </div>
          <ProgressBar value={((fillPhase ? filled : reviewed) / Math.max(a.items.length, 1)) * 100} className="mt-2.5" />
        </div>
      </section>

      <Card className="mt-6" title="Checklist Gap Analysis" icon={ListChecks}>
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
        <ul>
          {items.map((i, idx) => {
            const showAspect = idx === 0 || items[idx - 1].aspect !== i.aspect;
            const cat = answerCategory(a.answerOptions, i.finalAnswer);
            const done = i.status === "DITINJAU" && cat !== "TIDAK_SESUAI";
            return (
              <li key={i.id}>
                {showAspect && <SectionHeading>{i.aspect}</SectionHeading>}
                <Link
                  href={`/gap-analysis/item/${i.id}`}
                  className="group flex flex-col gap-2 border-b border-line/60 px-3 py-3.5 transition-colors duration-150 hover:bg-brand-soft/40 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 gap-3">
                    {done ? <SquareCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-label="Selesai" /> : <Square className="mt-0.5 h-5 w-5 shrink-0 text-muted/40" aria-hidden />}
                    <div className="min-w-0">
                      <p className="text-sm text-ink">
                        <span className="mr-2 font-semibold text-muted">{i.code}</span>
                        {i.title}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {site ? (i.answer ? answerLabel(a.answerOptions, i.answer) : "Belum diisi") : i.note ? "Keterangan terisi" : "Belum diisi"}
                        {` · ${i.evidenceCount} bukti`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pl-8 sm:pl-0">
                    {i.finalAnswer && <Badge tone={cat === "SESUAI" ? "green" : cat === "TIDAK_SESUAI" ? "red" : "gray"}>{answerLabel(a.answerOptions, i.finalAnswer)}</Badge>}
                    <ItemStatusBadge status={i.status} />
                    <ChevronRight className="hidden h-4 w-4 text-muted/40 transition group-hover:translate-x-0.5 group-hover:text-brand sm:block" aria-hidden />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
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
          {filled}/{a.items.length} item lengkap.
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
          <Note title={`Kesiapan ${a.readiness.total.percent}% (${a.readiness.total.sesuai}/${a.readiness.total.dinilai} item sesuai)`} />
        )}
        <Field label="Ringkasan temuan utama" required>
          <Textarea rows={5} value={summary} onChange={(e) => setSummary(e.target.value)} />
        </Field>
        <ErrorBox error={pub.error} />
      </Dialog>
    </>
  );
}

function Info({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="min-w-0 bg-white p-4 sm:px-6 sm:py-5">
      <p className="text-xs font-semibold text-muted">{label}</p>
      <div className="mt-1.5 truncate text-[15px] font-bold text-ink sm:text-base">{value}</div>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
}
