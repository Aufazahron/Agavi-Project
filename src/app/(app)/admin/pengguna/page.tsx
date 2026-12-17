"use client";

import { MailPlus, Pencil, Plus, Power } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { InviteLinkNote, UserDialog, type UserPreset } from "@/components/admin/user-dialog";
import { UserStatusBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { Button, DataList, Dialog, ErrorBox, FilterChips, Loading, PageHeader, SearchInput } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/domain";
import { useM, useQ } from "@/lib/rpc-client";

export default function UsersPage() {
  const params = useSearchParams();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [role, setRole] = useState<"" | "ADMIN" | "KONSULTAN" | "CLIENT">("");
  const [edit, setEdit] = useState<UserPreset | null>(params.get("baru") === "1" ? {} : null);
  const [link, setLink] = useState<string | null>(null);
  const list = useQ("userList", { q: q || undefined, role: role || undefined });
  const resend = useM("userResendInvite", { onSuccess: (r) => setLink(r.inviteLink) });
  const toggle = useM("userSetActive", { onSuccess: () => toast("Status akun diperbarui.") });

  return (
    <>
      <PageHeader title="Pengelolaan Pengguna" subtitle="Kelola akun Admin, Konsultan, dan PIC perusahaan." actions={<Button icon={Plus} onClick={() => setEdit({})}>Tambah Pengguna</Button>} />
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <SearchInput value={q} onChange={setQ} placeholder="Cari pengguna atau email..." />
        <FilterChips
          value={role}
          onChange={setRole}
          options={[
            { value: "", label: "Semua" },
            { value: "CLIENT", label: "Client" },
            { value: "KONSULTAN", label: "Konsultan" },
            { value: "ADMIN", label: "Admin" },
          ]}
        />
      </div>
      {list.isLoading ? (
        <Loading />
      ) : list.error ? (
        <ErrorBox error={list.error} />
      ) : (
        <DataList
          rows={list.data ?? []}
          rowKey={(u) => u.id}
          columns={[
            {
              header: "Nama",
              mobile: "title",
              cell: (u) => (
                <span>
                  <span className="font-semibold text-ink">{u.name}</span>
                  <span className="block text-xs font-normal text-muted">{u.email}</span>
                </span>
              ),
            },
            { header: "Role", cell: (u) => ROLE_LABEL[u.role] },
            { header: "Perusahaan", cell: (u) => u.company?.name ?? "-" },
            { header: "Status", cell: (u) => <UserStatusBadge status={u.status} /> },
            {
              header: "Aksi",
              className: "text-right",
              cell: (u) => (
                <div className="flex flex-wrap justify-end gap-1">
                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit({ id: u.id, name: u.name, email: u.email, role: u.role, companyId: u.company?.id, phone: u.phone, title: u.title })}>
                    Ubah
                  </Button>
                  <Button size="sm" variant="ghost" icon={MailPlus} loading={resend.isPending && resend.variables?.id === u.id} onClick={() => resend.mutate({ id: u.id })}>
                    {u.status === "INVITED" ? "Kirim ulang" : "Reset password"}
                  </Button>
                  {u.status !== "INVITED" && (
                    <Button size="sm" variant="ghost" icon={Power} onClick={() => toggle.mutate({ id: u.id, active: u.status !== "ACTIVE" }, { onError: (e) => toast(e.message, "error") })}>
                      {u.status === "ACTIVE" ? "Nonaktifkan" : "Aktifkan"}
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}
      <UserDialog open={!!edit} onClose={() => setEdit(null)} preset={edit ?? undefined} />
      <Dialog open={!!link} onClose={() => setLink(null)} title="Tautan aktivasi baru" footer={<Button onClick={() => setLink(null)}>Selesai</Button>}>
        {link && <InviteLinkNote link={link} />}
      </Dialog>
    </>
  );
}
