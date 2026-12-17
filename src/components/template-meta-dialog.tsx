"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import {} from "react";
import { parseAnswerOptions, type AnswerOption } from "@/lib/domain";
import { useM, useQ, type RpcOutput } from "@/lib/rpc-client";
import { useToast } from "./toast";
import { Button, Dialog, ErrorBox, Field, Input, Select, Textarea } from "./ui";
import { useSyncedState } from "@/lib/use-synced-state";

type T = RpcOutput<"templateDetail">;

const CATEGORY_LABEL = { SESUAI: "Dihitung sesuai", TIDAK_SESUAI: "Dihitung tidak sesuai", TIDAK_RELEVAN: "Tidak dihitung (N/A)" };

export function TemplateMetaDialog({ open, onClose, template }: { open: boolean; onClose: () => void; template?: T }) {
  const router = useRouter();
  const toast = useToast();
  const services = useQ("serviceList", {}, { enabled: open });
  const formKey = open ? (template?.id ?? "new") : null;
  const [f, setF] = useSyncedState(
    () => ({
      name: template?.name ?? "",
      kind: (template?.kind ?? "GAP") as "GAP" | "PENDAMPINGAN",
      serviceId: template?.serviceId ?? "",
      description: template?.description ?? "",
      status: (template?.status ?? "DRAFT") as "DRAFT" | "AKTIF" | "ARSIP",
    }),
    formKey,
  );
  const [opts, setOpts] = useSyncedState<AnswerOption[]>(() => parseAnswerOptions(template?.answerOptions), formKey);
  const save = useM("templateSave", {
    onSuccess: (t) => {
      toast("Template disimpan.");
      onClose();
      if (!template) router.push(`/template/${t.id}`);
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={template ? "Ubah Template" : "Template Baru"}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button loading={save.isPending} onClick={() => save.mutate({ id: template?.id, ...f, answerOptions: f.kind === "GAP" ? opts : null })}>
            Simpan
          </Button>
        </>
      }
    >
      <Field label="Nama Template" required>
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Jenis">
          <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as typeof f.kind })} disabled={!!template}>
            <option value="GAP">Gap Analysis</option>
            <option value="PENDAMPINGAN">Pendampingan</option>
          </Select>
        </Field>
        <Field label="Layanan" required>
          <Select value={f.serviceId} onChange={(e) => setF({ ...f, serviceId: e.target.value })}>
            <option value="">Pilih layanan</option>
            {services.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Status">
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as typeof f.status })}>
            <option value="DRAFT">Draft</option>
            <option value="AKTIF">Aktif</option>
            <option value="ARSIP">Arsip</option>
          </Select>
        </Field>
      </div>
      <Field label="Deskripsi / dasar regulasi">
        <Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      </Field>
      {f.kind === "GAP" && (
        <Field label="Opsi jawaban" hint="Kategori menentukan perhitungan % kesiapan. Contoh Halal: Y / T / TR.">
          <div className="space-y-2">
            {opts.map((o, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:grid-cols-[120px_1fr_1fr_auto]">
                <Input aria-label="Kode" value={o.value} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, value: e.target.value.toUpperCase() } : x)))} className="hidden sm:block" />
                <Input aria-label="Label" value={o.label} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, label: e.target.value, value: x.value || e.target.value.toUpperCase().replace(/\W+/g, "_") } : x)))} />
                <Select aria-label="Kategori" value={o.category} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, category: e.target.value as AnswerOption["category"] } : x)))}>
                  {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
                <Button variant="ghost" icon={Trash2} aria-label="Hapus opsi" onClick={() => setOpts(opts.filter((_, j) => j !== i))} disabled={opts.length <= 2} />
              </div>
            ))}
            <Button variant="secondary" size="sm" icon={Plus} onClick={() => setOpts([...opts, { value: "", label: "", category: "TIDAK_RELEVAN" }])}>
              Tambah opsi
            </Button>
          </div>
        </Field>
      )}
      <ErrorBox error={save.error} />
    </Dialog>
  );
}
