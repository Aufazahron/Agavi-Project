"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Checkbox, ErrorBox, Field, Input, KeyValue, Loading, Note, PageHeader, Select, Textarea } from "@/components/ui";
import { SCALE_OPTIONS, SCOPE_OPTIONS } from "@/lib/domain";
import { useM, useQ } from "@/lib/rpc-client";

export default function ProfilePage() {
  const q = useQ("companyMine", {});
  const [editing, setEditing] = useState(false);
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const c = q.data!;
  const complete = !!c.profileCompletedAt;
  if (editing || !complete) return <ProfileForm company={c} onDone={() => setEditing(false)} first={!complete} />;
  return (
    <>
      <PageHeader
        title="Profil Perusahaan"
        subtitle={`Informasi ${c.name} yang dapat dilihat dan dikelola oleh PIC.`}
        actions={
          <Button icon={Pencil} onClick={() => setEditing(true)}>
            Edit Profil
          </Button>
        }
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card title="Identitas Legal & Kontak" action={<Badge tone="green">Profil lengkap</Badge>}>
          <KeyValue
            items={[
              { label: "Nama Perusahaan", value: c.name },
              { label: "Nomor Induk Berusaha (NIB)", value: c.nib },
              { label: "Skala Usaha", value: c.scale },
              { label: "Jenis Usaha", value: c.businessType },
              { label: "Alamat", value: c.address },
              { label: "PIC", value: c.picName },
              { label: "Telepon PIC", value: c.picPhone },
              { label: "Email PIC", value: c.picEmail },
            ]}
          />
        </Card>
        <Card title="Ruang Lingkup Kegiatan">
          <ul className="space-y-2 text-sm">
            {c.scopes.map((s) => (
              <li key={s} className="rounded-lg bg-canvas px-3 py-2">
                {s}
              </li>
            ))}
          </ul>
          {c.facilityNote && <p className="mt-3 text-sm text-muted">Fasilitas: {c.facilityNote}</p>}
        </Card>
      </div>
    </>
  );
}

function ProfileForm({ company, onDone, first }: { company: NonNullable<ReturnType<typeof useQ<"companyMine">>["data"]>; onDone: () => void; first: boolean }) {
  const toast = useToast();
  const [f, setF] = useState(() => ({
    nib: company.nib ?? "",
    scale: company.scale ?? "",
    address: company.address ?? "",
    businessType: company.businessType ?? "",
    picPhone: company.picPhone ?? "",
    scopes: company.scopes,
    facilityNote: company.facilityNote ?? "",
  }));
  const save = useM("companyProfileSave", {
    onSuccess: () => {
      toast(first ? "Profil lengkap. Anda sekarang dapat mengisi Gap Analysis." : "Profil disimpan.");
      onDone();
    },
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <>
      <PageHeader title="Edit Profil Perusahaan" subtitle="Periksa data awal dari AGAVI dan lengkapi profil sebelum mengisi assessment." />
      {first && (
        <div className="mb-5">
          <Note tone="amber" title="Lengkapi profil terlebih dahulu">
            Data awal sudah diisi AGAVI. Lengkapi NIB, skala usaha, dan ruang lingkup kegiatan supaya checklist Gap Analysis bisa diisi.
          </Note>
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card title="Informasi Dasar">
          <div className="space-y-4">
            <Field label="Nama Perusahaan">
              <Input value={company.name} disabled />
            </Field>
            <Field label="Nomor Induk Berusaha (NIB)" required>
              <Input value={f.nib} onChange={set("nib")} inputMode="numeric" />
            </Field>
            <Field label="Skala Usaha (berdasarkan NIB)" required>
              <Select value={f.scale} onChange={set("scale")}>
                <option value="">Pilih skala</option>
                {SCALE_OPTIONS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </Field>
            <Field label="Jenis Usaha">
              <Input value={f.businessType} onChange={set("businessType")} />
            </Field>
            <Field label="Alamat / Lokasi Fasilitas" required>
              <Textarea rows={2} value={f.address} onChange={set("address")} />
            </Field>
            <Field label="Telepon PIC">
              <Input value={f.picPhone} onChange={set("picPhone")} inputMode="tel" />
            </Field>
          </div>
        </Card>
        <Card title="Aktivitas operasional yang dilakukan">
          <p className="mb-3 text-sm text-muted">Pilih ruang lingkup proses yang akan dinilai.</p>
          <div className="grid gap-2">
            {SCOPE_OPTIONS.map((s) => (
              <Checkbox key={s} label={s} checked={f.scopes.includes(s)} onChange={(v) => setF((x) => ({ ...x, scopes: v ? [...x.scopes, s] : x.scopes.filter((y) => y !== s) }))} />
            ))}
          </div>
          <div className="mt-4">
            <Field label="Keterangan fasilitas">
              <Input value={f.facilityNote} onChange={set("facilityNote")} placeholder="Satu lokasi produksi" />
            </Field>
          </div>
        </Card>
      </div>
      <ErrorBox error={save.error} />
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {!first && (
          <Button variant="secondary" onClick={onDone}>
            Batal
          </Button>
        )}
        <Button loading={save.isPending} onClick={() => save.mutate(f)}>
          Simpan Perubahan
        </Button>
      </div>
    </>
  );
}
