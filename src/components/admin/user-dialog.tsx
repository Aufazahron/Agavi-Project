"use client";

import { Copy } from "lucide-react";
import {} from "react";
import { useM, useQ } from "@/lib/rpc-client";
import { useToast } from "../toast";
import { Button, Dialog, ErrorBox, Field, Input, Note, Select } from "../ui";
import { useSyncedState } from "@/lib/use-synced-state";

export interface UserPreset {
  id?: string;
  name?: string;
  email?: string;
  role?: "ADMIN" | "KONSULTAN" | "CLIENT";
  companyId?: string | null;
  phone?: string | null;
  title?: string | null;
}

/** Tampilkan tautan aktivasi supaya Admin bisa menyalin dan mengirimnya lewat WA bila perlu. */
export function InviteLinkNote({ link }: { link: string }) {
  const toast = useToast();
  return (
    <Note tone="green" title="Undangan dibuat">
      <p>Tautan aktivasi sudah dikirim ke email (berlaku 7 hari). Anda juga bisa menyalin dan mengirimkannya lewat WhatsApp:</p>
      <div className="mt-2 flex gap-2">
        <Input readOnly value={link} onFocus={(e) => e.target.select()} className="text-xs" />
        <Button variant="secondary" icon={Copy} onClick={() => navigator.clipboard.writeText(link).then(() => toast("Tautan disalin."))}>
          Salin
        </Button>
      </div>
    </Note>
  );
}

export function UserDialog({ open, onClose, preset }: { open: boolean; onClose: () => void; preset?: UserPreset }) {
  const companies = useQ("companyList", {}, { enabled: open });
  const toast = useToast();
  const formKey = open ? (preset?.id ?? `new:${preset?.companyId ?? ""}`) : null;
  const [f, setF] = useSyncedState(
    () => ({ name: preset?.name ?? "", email: preset?.email ?? "", role: (preset?.role ?? "CLIENT") as "ADMIN" | "KONSULTAN" | "CLIENT", companyId: preset?.companyId ?? "", phone: preset?.phone ?? "", title: preset?.title ?? "" }),
    formKey,
  );
  const [link, setLink] = useSyncedState<string | null>(() => null, formKey);
  const save = useM("userSave", {
    onSuccess: (r) => {
      if (r.inviteLink) setLink(r.inviteLink);
      else {
        toast("Akun disimpan.");
        onClose();
      }
    },
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={preset?.id ? "Ubah Pengguna" : "Tambah Pengguna"}
      footer={
        link ? (
          <Button onClick={onClose}>Selesai</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Batal
            </Button>
            <Button loading={save.isPending} onClick={() => save.mutate({ id: preset?.id, ...f, companyId: f.role === "CLIENT" ? f.companyId : null })}>
              {preset?.id ? "Simpan" : "Buat & Kirim Undangan"}
            </Button>
          </>
        )
      }
    >
      {link ? (
        <InviteLinkNote link={link} />
      ) : (
        <>
          <p className="text-sm text-muted">Buat akun sesuai peran; pengguna membuat password sendiri saat aktivasi.</p>
          <Field label="Nama Lengkap" required>
            <Input value={f.name} onChange={set("name")} />
          </Field>
          <Field label="Email" required>
            <Input value={f.email} onChange={set("email")} type="email" inputMode="email" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Role" required>
              <Select value={f.role} onChange={set("role")}>
                <option value="CLIENT">Client</option>
                <option value="KONSULTAN">Konsultan</option>
                <option value="ADMIN">Admin</option>
              </Select>
            </Field>
            <Field label="Telepon">
              <Input value={f.phone} onChange={set("phone")} inputMode="tel" />
            </Field>
          </div>
          {f.role === "CLIENT" ? (
            <Field label="Perusahaan" required>
              <Select value={f.companyId} onChange={set("companyId")}>
                <option value="">Pilih perusahaan</option>
                {companies.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field label="Jabatan">
              <Input value={f.title} onChange={set("title")} placeholder={f.role === "KONSULTAN" ? "Konsultan keamanan pangan" : "Administrator"} />
            </Field>
          )}
          <ErrorBox error={save.error} />
        </>
      )}
    </Dialog>
  );
}
