"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useMe } from "@/components/app-shell";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Checkbox, ErrorBox, Field, Input, Loading, Note, PageHeader, Select } from "@/components/ui";
import { answerCategory, parseAnswerOptions } from "@/lib/domain";
import { addMonths, toDateInput } from "@/lib/format";
import { useM, useQ } from "@/lib/rpc-client";

export default function CreateProjectPage() {
  const me = useMe();
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const [f, setF] = useState({
    companyId: params.get("company") ?? "",
    assessmentId: params.get("ga") ?? "",
    serviceId: "",
    name: "",
    leadId: me.role === "KONSULTAN" ? me.id : "",
    memberIds: [] as string[],
    startDate: toDateInput(new Date()),
    targetDate: "",
    templateId: "",
  });
  const [findings, setFindings] = useState<string[]>([]);
  const opts = useQ("projectFormOptions", { companyId: f.companyId || undefined });
  const create = useM("projectCreate", {
    onSuccess: (p) => {
      toast(`Proyek ${p.code} dibuat sebagai Persiapan.`);
      router.push(`/proyek/${p.id}`);
    },
  });

  const ga = opts.data?.assessments.find((a) => a.id === f.assessmentId);
  const gaFindings = useMemo(() => {
    if (!ga) return [];
    const o = parseAnswerOptions(ga.answerOptions);
    return ga.items.filter((i) => answerCategory(o, i.finalAnswer) === "TIDAK_SESUAI");
  }, [ga]);

  /** Target saran dari estimasi tercepat layanan (Excel AGAVI), hanya bila target belum diisi. */
  function suggestTarget(serviceId: string, startDate: string, current: string) {
    const months = opts.data?.services.find((s) => s.id === serviceId)?.estimateMonths;
    return current || !months || !startDate ? current : toDateInput(addMonths(new Date(startDate), months));
  }

  // GA terpilih (termasuk dari tautan ?ga= setelah data dimuat) -> layanan, target, dan temuan terisi.
  const [syncedGa, setSyncedGa] = useState<string | null>(null);
  if (ga && syncedGa !== ga.id) {
    setSyncedGa(ga.id);
    setF((x) => ({ ...x, serviceId: ga.serviceId, targetDate: suggestTarget(ga.serviceId, x.startDate, x.targetDate) }));
    setFindings(gaFindings.map((i) => i.id));
  }
  const service = opts.data?.services.find((s) => s.id === f.serviceId);

  if (opts.isLoading && !opts.data) return <Loading />;
  if (opts.error) return <ErrorBox error={opts.error} />;
  const o = opts.data!;
  const templates = o.templates.filter((t) => !f.serviceId || t.serviceId === f.serviceId);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  return (
    <>
      <PageHeader back={{ href: "/proyek", label: "Proyek Pendampingan" }} title="Buat Proyek Pendampingan" subtitle="Buat proyek hanya setelah layanan dan ruang lingkup disepakati dengan client." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card title="Identitas & Penugasan">
          <div className="space-y-4">
            <Field label="Perusahaan" required>
              <Select value={f.companyId} onChange={(e) => setF((x) => ({ ...x, companyId: e.target.value, assessmentId: "" }))}>
                <option value="">Pilih perusahaan</option>
                {o.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Gap Analysis terkait" hint="Opsional. Temuan GA bisa dipakai sebagai checklist awal.">
              <Select value={f.assessmentId} onChange={set("assessmentId")} disabled={!f.companyId}>
                <option value="">Tanpa Gap Analysis</option>
                {o.assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Layanan" required hint={service?.estimateNote ? `Periode tercepat: ${service.estimateNote}` : undefined}>
              <Select value={f.serviceId} onChange={(e) => { const v = e.target.value; setF((x) => ({ ...x, serviceId: v, templateId: "", targetDate: suggestTarget(v, x.startDate, "") })); }}>
                <option value="">Pilih layanan</option>
                {o.services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Nama Proyek" required>
              <Input value={f.name} onChange={set("name")} placeholder="Pendampingan Implementasi HACCP" />
            </Field>
            <Field label="Lead Konsultan" required>
              <Select value={f.leadId} onChange={set("leadId")}>
                <option value="">Pilih lead</option>
                {o.consultants.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Anggota Konsultan">
              <div className="grid gap-2 sm:grid-cols-2">
                {o.consultants
                  .filter((c) => c.id !== f.leadId)
                  .map((c) => (
                    <Checkbox key={c.id} label={c.name} checked={f.memberIds.includes(c.id)} onChange={(v) => setF((x) => ({ ...x, memberIds: v ? [...x.memberIds, c.id] : x.memberIds.filter((y) => y !== c.id) }))} />
                  ))}
              </div>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tanggal Mulai" required>
                <Input type="date" value={f.startDate} onChange={(e) => { const v = e.target.value; setF((x) => ({ ...x, startDate: v, targetDate: suggestTarget(x.serviceId, v, x.targetDate) })); }} />
              </Field>
              <Field label="Target Selesai" required hint="Tanggal yang disepakati.">
                <Input type="date" value={f.targetDate} onChange={set("targetDate")} />
              </Field>
            </div>
          </div>
        </Card>
        <Card title="Checklist Awal">
          <div className="space-y-4">
            <Field label="Template pendampingan" hint="Opsional. Tugas dari template disalin ke proyek dan bisa diubah per client.">
              <Select value={f.templateId} onChange={set("templateId")}>
                <option value="">Tanpa template</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                    {t.status === "DRAFT" && !/draf/i.test(t.name) ? " (draf)" : ""}
                  </option>
                ))}
              </Select>
            </Field>
            {ga && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-semibold text-body">Temuan {ga.code} sebagai tugas</p>
                  <Badge tone="blue">{findings.length} dipilih</Badge>
                </div>
                {gaFindings.length ? (
                  <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                    {gaFindings.map((i) => (
                      <Checkbox
                        key={i.id}
                        label={`${i.code} — ${i.title}`}
                        description={i.reviewNote ?? i.aspect}
                        checked={findings.includes(i.id)}
                        onChange={(v) => setFindings((x) => (v ? [...x, i.id] : x.filter((y) => y !== i.id)))}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted">Tidak ada item Tidak Sesuai pada GA ini.</p>
                )}
              </div>
            )}
            <Note title="Baseline checklist">
              Gunakan temuan GA sebagai awal, lalu tinjau ulang kondisi terbaru client. Bila client sempat menunda dan memperbaiki mandiri, sesuaikan tugas di halaman proyek. Hasil GA lama tetap tersimpan
              sebagai arsip.
            </Note>
          </div>
        </Card>
      </div>
      <ErrorBox error={create.error} />
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={() => router.back()}>
          Batal
        </Button>
        <Button
          loading={create.isPending}
          onClick={() =>
            create.mutate({ ...f, assessmentId: f.assessmentId || null, templateId: f.templateId || null, findingItemIds: f.assessmentId ? findings : [] })
          }
        >
          Simpan Draft Proyek
        </Button>
      </div>
    </>
  );
}
