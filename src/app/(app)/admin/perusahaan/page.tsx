"use client";

import { Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { CompanyDialog } from "@/components/admin/company-dialog";
import { Badge, Button, DataList, ErrorBox, Loading, PageHeader, SearchInput } from "@/components/ui";
import { useQ } from "@/lib/rpc-client";

export default function CompaniesPage() {
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(params.get("baru") === "1");
  const list = useQ("companyList", { q: q || undefined });

  return (
    <>
      <PageHeader title="Data Perusahaan" subtitle="Kelola informasi perusahaan client dan PIC yang terdaftar." actions={<Button icon={Plus} onClick={() => setOpen(true)}>Tambah Perusahaan</Button>} />
      <div className="mb-4">
        <SearchInput value={q} onChange={setQ} placeholder="Cari nama perusahaan, PIC, atau email..." />
      </div>
      {list.isLoading ? (
        <Loading />
      ) : list.error ? (
        <ErrorBox error={list.error} />
      ) : (
        <DataList
          rows={list.data ?? []}
          rowKey={(c) => c.id}
          rowHref={(c) => `/admin/perusahaan/${c.id}`}
          columns={[
            { header: "ID", cell: (c) => <span className="text-muted">{c.code}</span>, mobile: "hide" },
            { header: "Nama Perusahaan", cell: (c) => <span className="font-semibold text-ink">{c.name}</span>, mobile: "title" },
            {
              header: "PIC / Akun",
              cell: (c) =>
                c.users.length ? (
                  <span>
                    {c.users.map((u) => u.name).join(", ")}
                    <span className="block text-xs text-muted">{c.users[0]?.email}</span>
                  </span>
                ) : (
                  <span className="text-muted">{c.picName ?? "Belum ada akun"}</span>
                ),
            },
            { header: "Layanan", cell: (c) => (c.services.length ? c.services.join(", ") : "-") },
            { header: "Profil", cell: (c) => (c.profileCompletedAt ? <Badge tone="green">Lengkap</Badge> : <Badge tone="amber">Belum lengkap</Badge>) },
            { header: "Status", cell: (c) => (c.active ? <Badge tone="green">Aktif</Badge> : <Badge>Nonaktif</Badge>) },
          ]}
        />
      )}
      <CompanyDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
