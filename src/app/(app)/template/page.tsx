"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { TemplateMetaDialog } from "@/components/template-meta-dialog";
import { Badge, Button, DataList, ErrorBox, FilterChips, Loading, Note, PageHeader } from "@/components/ui";
import { TEMPLATE_KIND_LABEL, TEMPLATE_STATUS_LABEL } from "@/lib/domain";
import { useQ } from "@/lib/rpc-client";

export default function TemplatesPage() {
  const [kind, setKind] = useState<"" | "GAP" | "PENDAMPINGAN">("");
  const [open, setOpen] = useState(false);
  const list = useQ("templateList", { kind: kind || undefined });
  return (
    <>
      <PageHeader title="Template Checklist" subtitle="Kelola master checklist layanan dan aspek pemeriksaan." actions={<Button icon={Plus} onClick={() => setOpen(true)}>Template Baru</Button>} />
      <div className="mb-4">
        <FilterChips
          value={kind}
          onChange={setKind}
          options={[
            { value: "", label: "Semua" },
            { value: "GAP", label: "Gap Analysis" },
            { value: "PENDAMPINGAN", label: "Pendampingan" },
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
          rowKey={(t) => t.id}
          rowHref={(t) => `/template/${t.id}`}
          columns={[
            { header: "Kode", cell: (t) => <span className="text-muted">{t.code}</span>, mobile: "hide" },
            { header: "Nama Template", cell: (t) => <span className="font-semibold text-ink">{t.name}</span>, mobile: "title" },
            { header: "Jenis", cell: (t) => TEMPLATE_KIND_LABEL[t.kind] },
            { header: "Layanan", cell: (t) => t.service.name },
            { header: "Aspek", cell: (t) => t.aspectCount },
            { header: "Item", cell: (t) => t.itemCount },
            { header: "Status", cell: (t) => <Badge tone={t.status === "AKTIF" ? "green" : t.status === "DRAFT" ? "amber" : "gray"}>{TEMPLATE_STATUS_LABEL[t.status]}</Badge> },
          ]}
        />
      )}
      <div className="mt-5">
        <Note title="Catatan pengelolaan">
          Checklist yang diberikan kepada tiap client adalah salinan template, sehingga bisa ditambah sesuai kondisi perusahaan tanpa mengubah master aslinya. Template pendampingan berstatus
          Draf masih perlu divalidasi konsultan AGAVI.
        </Note>
      </div>
      <TemplateMetaDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
