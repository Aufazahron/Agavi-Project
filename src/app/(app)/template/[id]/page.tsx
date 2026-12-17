"use client";

import { ArrowDown, ArrowUp, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { PriorityBadge } from "@/components/status";
import { TemplateMetaDialog } from "@/components/template-meta-dialog";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Checkbox, Dialog, Empty, ErrorBox, Field, Input, Loading, Note, PageHeader, Select, Textarea } from "@/components/ui";
import { EVIDENCE_TYPE_LABEL, EVIDENCE_TYPES, parseAnswerOptions, TEMPLATE_KIND_LABEL, TEMPLATE_STATUS_LABEL } from "@/lib/domain";
import { useM, useQ, type RpcOutput } from "@/lib/rpc-client";
import { useSyncedState } from "@/lib/use-synced-state";

type T = RpcOutput<"templateDetail">;
type Item = T["aspects"][number]["items"][number];

export default function TemplateEditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const q = useQ("templateDetail", { id });
  const [meta, setMeta] = useState(false);
  const [aspect, setAspect] = useState<{ id?: string; name: string } | null>(null);
  const [item, setItem] = useState<{ aspectId: string; item?: Item } | null>(null);
  const saveAspect = useM("aspectSave", { onSuccess: () => setAspect(null) });
  const delAspect = useM("aspectDelete");
  const delItem = useM("itemDelete");
  const move = useM("itemMove");
  const dup = useM("templateDuplicate", {
    onSuccess: (t) => {
      toast("Template diduplikasi sebagai draf.");
      router.push(`/template/${t.id}`);
    },
  });

  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const t = q.data!;
  const total = t.aspects.reduce((n, a) => n + a.items.length, 0);
  const isGap = t.kind === "GAP";

  return (
    <>
      <PageHeader
        back={{ href: "/template", label: "Template Checklist" }}
        title={t.name}
        subtitle={`${t.code} · ${TEMPLATE_KIND_LABEL[t.kind]} ${t.service.name} · ${t.aspects.length} aspek · ${total} item`}
        actions={
          <>
            <Button variant="secondary" icon={Copy} loading={dup.isPending} onClick={() => dup.mutate({ id })}>
              Duplikasi
            </Button>
            <Button variant="secondary" icon={Pencil} onClick={() => setMeta(true)}>
              Ubah Info
            </Button>
            <Button icon={Plus} onClick={() => setAspect({ name: "" })}>
              Tambah Aspek
            </Button>
          </>
        }
      />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Badge tone={t.status === "AKTIF" ? "green" : t.status === "DRAFT" ? "amber" : "gray"}>{TEMPLATE_STATUS_LABEL[t.status]}</Badge>
        {isGap &&
          parseAnswerOptions(t.answerOptions).map((o) => (
            <Badge key={o.value} tone={o.category === "SESUAI" ? "green" : o.category === "TIDAK_SESUAI" ? "red" : "gray"}>
              {o.label}
            </Badge>
          ))}
      </div>
      {t.description && (
        <div className="mb-5">
          <Note>{t.description}</Note>
        </div>
      )}
      {!t.aspects.length && <Empty title="Belum ada aspek">Tambahkan aspek pemeriksaan, lalu isi item di dalamnya.</Empty>}
      <div className="space-y-4">
        {t.aspects.map((a) => (
          <Card
            key={a.id}
            title={
              <span>
                {a.name} <span className="text-sm font-normal text-muted">· {a.items.length} item</span>
              </span>
            }
            action={
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setAspect({ id: a.id, name: a.name })} aria-label="Ubah aspek" />
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Trash2}
                  aria-label="Hapus aspek"
                  onClick={() => confirm(`Hapus aspek "${a.name}" beserta ${a.items.length} item?`) && delAspect.mutate({ id: a.id })}
                />
                <Button size="sm" variant="secondary" icon={Plus} onClick={() => setItem({ aspectId: a.id })}>
                  Item
                </Button>
              </div>
            }
          >
            {a.items.length ? (
              <ul className="divide-y divide-line">
                {a.items.map((it, i) => (
                  <li key={it.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink">
                        <span className="mr-2 font-semibold text-muted">{it.code}</span>
                        {it.title}
                      </p>
                      <p className="mt-1 flex flex-wrap gap-1.5 text-xs text-muted">
                        {it.evidenceTypes.map((e) => EVIDENCE_TYPE_LABEL[e] ?? e).join(" / ") || "Bukti bebas"}
                        {!isGap && (
                          <>
                            {" · "}
                            <PriorityBadge priority={it.defaultPriority} />
                            {it.dueOffsetDays != null && ` · tenggat H+${it.dueOffsetDays}`}
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex gap-1 self-end sm:self-auto">
                      <Button size="sm" variant="ghost" icon={ArrowUp} aria-label="Naikkan" disabled={i === 0} onClick={() => move.mutate({ id: it.id, direction: "up" })} />
                      <Button size="sm" variant="ghost" icon={ArrowDown} aria-label="Turunkan" disabled={i === a.items.length - 1} onClick={() => move.mutate({ id: it.id, direction: "down" })} />
                      <Button size="sm" variant="ghost" icon={Pencil} aria-label="Ubah item" onClick={() => setItem({ aspectId: a.id, item: it })} />
                      <Button size="sm" variant="ghost" icon={Trash2} aria-label="Hapus item" onClick={() => confirm("Hapus item ini?") && delItem.mutate({ id: it.id })} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Belum ada item.</p>
            )}
          </Card>
        ))}
      </div>

      <TemplateMetaDialog open={meta} onClose={() => setMeta(false)} template={t} />
      <Dialog
        open={!!aspect}
        onClose={() => setAspect(null)}
        title={aspect?.id ? "Ubah Aspek" : "Tambah Aspek"}
        footer={
          <Button loading={saveAspect.isPending} onClick={() => aspect && saveAspect.mutate({ id: aspect.id, templateId: id, name: aspect.name })}>
            Simpan
          </Button>
        }
      >
        <Field label="Nama aspek">
          <Input value={aspect?.name ?? ""} onChange={(e) => setAspect((a) => (a ? { ...a, name: e.target.value } : a))} placeholder="Area dan Fasilitas Produksi" />
        </Field>
        <ErrorBox error={saveAspect.error} />
      </Dialog>
      <ItemDialog state={item} onClose={() => setItem(null)} isGap={isGap} nextCode={`${isGap ? "GA" : "T"}-${String(total + 1).padStart(2, "0")}`} />
    </>
  );
}

function ItemDialog({ state, onClose, isGap, nextCode }: { state: { aspectId: string; item?: Item } | null; onClose: () => void; isGap: boolean; nextCode: string }) {
  const [f, setF] = useSyncedState(() => {
    const it = state?.item;
    return {
      code: it?.code ?? nextCode,
      title: it?.title ?? "",
      guidance: it?.guidance ?? "",
      evidenceTypes: it?.evidenceTypes ?? ["FOTO", "DOKUMEN"],
      mandatory: it?.mandatory ?? true,
      defaultPriority: (it?.defaultPriority ?? "SEDANG") as "TINGGI" | "SEDANG" | "RENDAH",
      dueOffsetDays: it?.dueOffsetDays != null ? String(it.dueOffsetDays) : "",
    };
  }, state ? (state.item?.id ?? `new:${state.aspectId}`) : null);
  const save = useM("itemSave", { onSuccess: onClose });
  return (
    <Dialog
      open={!!state}
      onClose={onClose}
      title={state?.item ? "Ubah Item" : "Tambah Item"}
      footer={
        <Button
          loading={save.isPending}
          onClick={() =>
            state &&
            save.mutate({
              id: state.item?.id,
              aspectId: state.aspectId,
              ...f,
              evidenceTypes: f.evidenceTypes as ("FOTO" | "VIDEO" | "DOKUMEN" | "DIAGRAM" | "LINK")[],
              dueOffsetDays: f.dueOffsetDays === "" ? null : Number(f.dueOffsetDays),
            })
          }
        >
          Simpan Item
        </Button>
      }
    >
      <div className="grid grid-cols-[110px_1fr] gap-3">
        <Field label="Kode">
          <Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
        </Field>
        <Field label={isGap ? "Pertanyaan / kriteria" : "Nama pekerjaan"} required>
          <Textarea rows={2} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        </Field>
      </div>
      <Field label="Panduan / instruksi">
        <Textarea value={f.guidance} onChange={(e) => setF({ ...f, guidance: e.target.value })} />
      </Field>
      <Field label="Jenis bukti yang diminta">
        <div className="grid grid-cols-2 gap-2">
          {EVIDENCE_TYPES.map((e) => (
            <Checkbox key={e} label={EVIDENCE_TYPE_LABEL[e]} checked={f.evidenceTypes.includes(e)} onChange={(v) => setF({ ...f, evidenceTypes: v ? [...f.evidenceTypes, e] : f.evidenceTypes.filter((x) => x !== e) })} />
          ))}
        </div>
      </Field>
      {!isGap && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Prioritas default">
            <Select value={f.defaultPriority} onChange={(e) => setF({ ...f, defaultPriority: e.target.value as typeof f.defaultPriority })}>
              <option value="TINGGI">Tinggi</option>
              <option value="SEDANG">Sedang</option>
              <option value="RENDAH">Rendah</option>
            </Select>
          </Field>
          <Field label="Tenggat (hari dari mulai)">
            <Input type="number" min={0} value={f.dueOffsetDays} onChange={(e) => setF({ ...f, dueOffsetDays: e.target.value })} />
          </Field>
        </div>
      )}
      <ErrorBox error={save.error} />
    </Dialog>
  );
}
