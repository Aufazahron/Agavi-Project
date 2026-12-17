"use client";

import { useRouter } from "next/navigation";
import {} from "react";
import { SCALE_OPTIONS, SCOPE_OPTIONS } from "@/lib/domain";
import { useM, type RpcOutput } from "@/lib/rpc-client";
import { useToast } from "../toast";
import { Button, Checkbox, Dialog, ErrorBox, Field, Input, Select } from "../ui";
import { useSyncedState } from "@/lib/use-synced-state";

type Company = RpcOutput<"companyDetail">;

/** Tambah/ubah perusahaan oleh Admin. NIB, skala, dan ruang lingkup boleh dilengkapi client nanti. */
export function CompanyDialog({ open, onClose, company }: { open: boolean; onClose: () => void; company?: Company }) {
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useSyncedState(
    () => ({
      name: company?.name ?? "",
      businessType: company?.businessType ?? "",
      address: company?.address ?? "",
      picName: company?.picName ?? "",
      picPhone: company?.picPhone ?? "",
      picEmail: company?.picEmail ?? "",
      nib: company?.nib ?? "",
      scale: company?.scale ?? "",
      scopes: company?.scopes ?? [],
      active: company?.active ?? true,
    }),
    open ? (company?.id ?? "new") : null,
  );
  const save = useM("companySave", {
    onSuccess: (c) => {
      toast(company ? "Data perusahaan disimpan." : "Perusahaan ditambahkan.");
      onClose();
      if (!company) router.push(`/admin/perusahaan/${c.id}`);
    },
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={company ? "Ubah Perusahaan" : "Tambah Perusahaan"}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button loading={save.isPending} onClick={() => save.mutate({ id: company?.id, ...f })}>
            Simpan Perusahaan
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted">Isi data awal perusahaan yang sudah melalui proses penerimaan layanan AGAVI.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama Perusahaan" required>
          <Input value={f.name} onChange={set("name")} />
        </Field>
        <Field label="Jenis Usaha">
          <Input value={f.businessType} onChange={set("businessType")} placeholder="Industri roti" />
        </Field>
        <Field label="Nama PIC">
          <Input value={f.picName} onChange={set("picName")} />
        </Field>
        <Field label="Telepon PIC">
          <Input value={f.picPhone} onChange={set("picPhone")} inputMode="tel" />
        </Field>
        <Field label="Email PIC">
          <Input value={f.picEmail} onChange={set("picEmail")} type="email" />
        </Field>
        <Field label="Alamat / Lokasi Fasilitas">
          <Input value={f.address} onChange={set("address")} />
        </Field>
        <Field label="NIB" hint="Boleh dilengkapi client.">
          <Input value={f.nib} onChange={set("nib")} inputMode="numeric" />
        </Field>
        <Field label="Skala Usaha">
          <Select value={f.scale} onChange={set("scale")}>
            <option value="">Pilih skala</option>
            {SCALE_OPTIONS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Ruang Lingkup Kegiatan" hint="Aktivitas operasional yang akan dinilai.">
        <div className="grid gap-2 sm:grid-cols-2">
          {SCOPE_OPTIONS.map((s) => (
            <Checkbox key={s} label={s} checked={f.scopes.includes(s)} onChange={(v) => setF((x) => ({ ...x, scopes: v ? [...x.scopes, s] : x.scopes.filter((y) => y !== s) }))} />
          ))}
        </div>
      </Field>
      {company && <Checkbox label="Perusahaan aktif" checked={f.active} onChange={(v) => setF((x) => ({ ...x, active: v }))} />}
      <ErrorBox error={save.error} />
    </Dialog>
  );
}
