"use client";

import { Trash2 } from "lucide-react";
import {} from "react";
import { EVIDENCE_TYPE_LABEL, EVIDENCE_TYPES } from "@/lib/domain";
import { toDateInput } from "@/lib/format";
import { useM } from "@/lib/rpc-client";
import { useToast } from "../toast";
import { Button, Checkbox, Dialog, ErrorBox, Field, Input, Select, Textarea } from "../ui";
import { useSyncedState } from "@/lib/use-synced-state";

export interface TaskFormValue {
  id?: string;
  projectId: string;
  title?: string;
  instructions?: string;
  aspect?: string;
  priority?: "TINGGI" | "SEDANG" | "RENDAH";
  dueDate?: string | null;
  picUserId?: string | null;
  evidenceTypes?: string[];
  applicable?: boolean;
  status?: string;
}

type Ev = (typeof EVIDENCE_TYPES)[number];

/** Tambah/ubah tugas proyek oleh konsultan (prioritas & tenggat ditentukan konsultan). */
export function TaskDialog({ value, onClose, clients }: { value: TaskFormValue | null; onClose: () => void; clients: { id: string; name: string }[] }) {
  const toast = useToast();
  const [f, setF] = useSyncedState(
    () => ({
      title: value?.title ?? "",
      instructions: value?.instructions ?? "",
      aspect: value?.aspect ?? "",
      priority: (value?.priority ?? "SEDANG") as "TINGGI" | "SEDANG" | "RENDAH",
      dueDate: toDateInput(value?.dueDate),
      picUserId: value?.picUserId ?? clients[0]?.id ?? "",
      evidenceTypes: value?.evidenceTypes ?? ["DOKUMEN", "FOTO"],
      applicable: value?.applicable ?? true,
    }),
    value ? (value.id ?? "new") : null,
  );
  const save = useM("taskSave", {
    onSuccess: () => {
      toast(value?.id ? "Tugas diperbarui." : "Tugas ditambahkan.");
      onClose();
    },
  });
  const del = useM("taskDelete", {
    onSuccess: () => {
      toast("Tugas dihapus.");
      onClose();
    },
  });

  return (
    <Dialog
      open={!!value}
      onClose={onClose}
      title={value?.id ? "Ubah Tugas" : "Tambah Tugas"}
      footer={
        <>
          {value?.id && value.status !== "ACC" && (
            <Button variant="danger" icon={Trash2} loading={del.isPending} onClick={() => confirm("Hapus tugas ini beserta bukti yang sudah dikirim?") && del.mutate({ id: value.id! }, { onError: (e) => toast(e.message, "error") })} className="sm:mr-auto">
              Hapus
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button
            loading={save.isPending}
            onClick={() => value && save.mutate({ id: value.id, projectId: value.projectId, ...f, evidenceTypes: f.evidenceTypes as Ev[], dueDate: f.dueDate || null, picUserId: f.picUserId || null })}
          >
            Simpan
          </Button>
        </>
      }
    >
      <Field label="Nama pekerjaan" required>
        <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="SOP pembersihan area produksi" />
      </Field>
      <Field label="Instruksi untuk client">
        <Textarea rows={3} value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} placeholder="Jelaskan apa yang perlu dibuat/diperbaiki dan bukti yang diharapkan." />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Prioritas" hint="Ditentukan konsultan.">
          <Select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as typeof f.priority })}>
            <option value="TINGGI">Tinggi</option>
            <option value="SEDANG">Sedang</option>
            <option value="RENDAH">Rendah</option>
          </Select>
        </Field>
        <Field label="Tenggat">
          <Input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} />
        </Field>
        <Field label="PIC client">
          <Select value={f.picUserId} onChange={(e) => setF({ ...f, picUserId: e.target.value })}>
            <option value="">-</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Aspek / kelompok">
          <Input value={f.aspect} onChange={(e) => setF({ ...f, aspect: e.target.value })} placeholder="Dokumentasi" />
        </Field>
      </div>
      <Field label="Jenis bukti">
        <div className="grid grid-cols-2 gap-2">
          {EVIDENCE_TYPES.map((e) => (
            <Checkbox key={e} label={EVIDENCE_TYPE_LABEL[e]} checked={f.evidenceTypes.includes(e)} onChange={(v) => setF({ ...f, evidenceTypes: v ? [...f.evidenceTypes, e] : f.evidenceTypes.filter((x) => x !== e) })} />
          ))}
        </div>
      </Field>
      <Checkbox
        label="Tugas berlaku"
        description="Hilangkan centang bila tugas tidak relevan lagi; tugas tidak dihitung dalam progress."
        checked={f.applicable}
        onChange={(v) => setF({ ...f, applicable: v })}
      />
      <ErrorBox error={save.error} />
    </Dialog>
  );
}
