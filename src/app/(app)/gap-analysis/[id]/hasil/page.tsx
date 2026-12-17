"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { FolderPlus, PauseCircle, PlayCircle, Printer } from "lucide-react";
import { useMe } from "@/components/app-shell";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Dialog, ErrorBox, LinkButton, Loading, Note, PageHeader, ProgressBar, cx } from "@/components/ui";
import { answerCategory } from "@/lib/domain";
import { fmtDateLong } from "@/lib/format";
import { useM, useQ } from "@/lib/rpc-client";

export default function AssessmentResultPage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const toast = useToast();
  const q = useQ("assessmentDetail", { id });
  const [choice, setChoice] = useState<"LANJUT" | "TUNDA" | null>(null);
  const follow = useM("assessmentFollowUp", {
    onSuccess: () => {
      toast(choice === "LANJUT" ? "Terima kasih. AGAVI akan menghubungi Anda untuk kesepakatan pendampingan." : "Pilihan menunda dicatat. Hasil GA tetap tersimpan sebagai arsip.");
      setChoice(null);
    },
  });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const a = q.data!;
  if (!a.readiness) return <Note tone="amber">Hasil belum diterbitkan.</Note>;
  const r = a.readiness;
  const findings = a.items.filter((i) => answerCategory(a.answerOptions, i.finalAnswer) === "TIDAK_SESUAI");
  const tone = r.total.percent >= 80 ? "green" : r.total.percent >= 50 ? "amber" : "red";

  return (
    <div className="print-full">
      <PageHeader
        back={{ href: `/gap-analysis/${id}`, label: `${a.code}` }}
        title={`Hasil Gap Analysis — ${a.service.name}`}
        subtitle={`${a.code} · ${a.company.name} · ${a.status === "TERBIT" ? `Terbit ${fmtDateLong(a.publishedAt)}` : "Pratinjau (belum diterbitkan)"} · Konsultan ${a.consultant.name}`}
        actions={
          <>
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
              Cetak / Simpan PDF
            </Button>
            {a.can.createProject && (
              <LinkButton icon={FolderPlus} href={`/proyek/baru?company=${a.companyId}&ga=${a.id}`}>
                Buat Proyek dari Temuan
              </LinkButton>
            )}
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <Card>
          <p className="text-sm font-medium text-muted">Kesiapan keseluruhan</p>
          <p className={cx("mt-1 text-5xl font-bold", tone === "green" ? "text-brand" : tone === "amber" ? "text-warn" : "text-danger")}>{r.total.percent}%</p>
          <p className="mt-2 text-sm text-muted">
            {r.total.sesuai} dari {r.total.dinilai} item sesuai, tanpa bobot
            {r.total.tidakRelevan ? ` · ${r.total.tidakRelevan} item tidak relevan tidak dihitung` : ""}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-brand-soft p-3">
              <p className="text-2xl font-bold text-brand-text">{r.total.sesuai}</p>
              <p className="text-xs text-brand-text">Item Sesuai</p>
            </div>
            <div className="rounded-xl bg-danger-soft p-3">
              <p className="text-2xl font-bold text-danger">{r.total.tidakSesuai}</p>
              <p className="text-xs text-danger">Temuan ditindaklanjuti</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-muted">Persentase kesiapan adalah ringkasan evaluasi saat ini, bukan peluang lulus sertifikasi.</p>
        </Card>
        <Card title="Kesiapan per Aspek">
          <ul className="space-y-4">
            {r.aspects.map((x) => (
              <li key={x.aspect}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-ink">{x.aspect}</span>
                  <span className="shrink-0 font-semibold">
                    {x.percent}% <span className="font-normal text-muted">({x.sesuai}/{x.dinilai})</span>
                  </span>
                </div>
                <ProgressBar value={x.percent} className="mt-1.5" />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {a.summary && (
        <Card className="mt-5" title="Ringkasan Temuan Utama">
          <p className="text-sm whitespace-pre-line">{a.summary}</p>
        </Card>
      )}

      <Card className="mt-5" title={`Ketidaksesuaian & Rekomendasi (${findings.length})`}>
        {findings.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-line text-xs text-muted uppercase">
                <tr>
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Aspek</th>
                  <th className="py-2 pr-3">Kriteria</th>
                  <th className="py-2">Tindak Lanjut Direkomendasikan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line align-top">
                {findings.map((i) => (
                  <tr key={i.id}>
                    <td className="py-3 pr-3 font-semibold whitespace-nowrap">{i.code}</td>
                    <td className="py-3 pr-3 text-muted">{i.aspect}</td>
                    <td className="py-3 pr-3">{i.title}</td>
                    <td className="py-3">{i.reviewNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted">Tidak ada ketidaksesuaian.</p>
        )}
      </Card>

      {me.role === "CLIENT" && a.status === "TERBIT" && (
        <Card className="no-print mt-5" title="Tindak Lanjut Hasil Gap Analysis">
          {a.followUp === "BELUM" ? (
            <>
              <p className="mb-4 text-sm text-muted">Setelah konsultasi hasil, perusahaan dapat mempertimbangkan layanan pendampingan.</p>
              <div className="grid gap-3 md:grid-cols-2">
                <button type="button" onClick={() => setChoice("LANJUT")} className="rounded-2xl border-2 border-line p-4 text-left hover:border-brand">
                  <PlayCircle className="h-6 w-6 text-brand" />
                  <p className="mt-2 font-semibold text-ink">Lanjut Pendampingan</p>
                  <p className="mt-1 text-sm text-muted">Bersama konsultan AGAVI menindaklanjuti temuan GA melalui proyek dengan checklist, bukti, review, dan timeline.</p>
                </button>
                <button type="button" onClick={() => setChoice("TUNDA")} className="rounded-2xl border-2 border-line p-4 text-left hover:border-brand">
                  <PauseCircle className="h-6 w-6 text-warn" />
                  <p className="mt-2 font-semibold text-ink">Tunda Pendampingan</p>
                  <p className="mt-1 text-sm text-muted">Perbaiki temuan secara mandiri dan hubungi AGAVI kembali bila ingin melanjutkan pendampingan.</p>
                </button>
              </div>
            </>
          ) : (
            <Note tone={a.followUp === "LANJUT" ? "green" : "amber"} title={a.followUp === "LANJUT" ? "Anda memilih lanjut pendampingan" : "Pendampingan ditunda"}>
              {a.followUp === "LANJUT"
                ? a.projects.length
                  ? `Proyek ${a.projects.map((p) => p.code).join(", ")} sudah dibuat.`
                  : "AGAVI akan mengonfirmasi ruang lingkup dan kesepakatan layanan sebelum proyek dibuat."
                : "Jika ada jeda waktu, checklist pendampingan berikutnya akan diverifikasi ulang terhadap kondisi terbaru. Hasil GA ini tetap tersimpan sebagai arsip."}
            </Note>
          )}
        </Card>
      )}
      {me.role !== "CLIENT" && a.projects.length > 0 && (
        <div className="no-print mt-5 flex flex-wrap gap-2">
          {a.projects.map((p) => (
            <LinkButton key={p.id} variant="secondary" href={`/proyek/${p.id}`}>
              {p.code} · {p.name} <Badge>{p.status}</Badge>
            </LinkButton>
          ))}
        </div>
      )}

      <Dialog
        open={!!choice}
        onClose={() => setChoice(null)}
        title={choice === "LANJUT" ? "Lanjut pendampingan?" : "Tunda pendampingan?"}
        footer={
          <Button loading={follow.isPending} onClick={() => choice && follow.mutate({ id, choice })}>
            Konfirmasi
          </Button>
        }
      >
        <Note tone="blue" title="Keputusan tidak otomatis membuat proyek">
          AGAVI perlu mengonfirmasi kesepakatan layanan pendampingan, ruang lingkup, dan ketentuan komersial sebelum proyek dibuat.
        </Note>
        <ErrorBox error={follow.error} />
      </Dialog>
    </div>
  );
}
