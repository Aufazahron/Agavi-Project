"use client";

import { Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/components/app-shell";
import { AssessmentStatusBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { Button, DataList, Dialog, Empty, ErrorBox, Field, FilterChips, Input, Loading, Note, PageHeader, SearchInput, Select } from "@/components/ui";
import { METHOD_LABEL } from "@/lib/domain";
import { fmtDate } from "@/lib/format";
import { useM, useQ } from "@/lib/rpc-client";

type S = "" | "PENGISIAN" | "MENUNGGU_REVIEW" | "PERLU_KLARIFIKASI" | "SELESAI_DITINJAU" | "TERBIT";

export default function AssessmentsPage() {
  const me = useMe();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<S>("");
  const [assign, setAssign] = useState(params.get("tugaskan") === "1");
  const list = useQ("assessmentList", { q: q || undefined, status: status || undefined });
  const isClient = me.role === "CLIENT";

  return (
    <>
      <PageHeader
        title={me.role === "ADMIN" ? "Gap Analysis" : "Gap Analysis Saya"}
        subtitle={
          isClient
            ? "Daftar assessment yang ditugaskan AGAVI kepada perusahaan Anda."
            : me.role === "KONSULTAN"
              ? "Hanya assessment yang ditugaskan kepada akun Anda."
              : "Atur penugasan assessment, konsultan, dan metode pemeriksaan."
        }
        actions={me.role === "ADMIN" && <Button icon={Plus} onClick={() => setAssign(true)}>Tugaskan Assessment</Button>}
      />
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {!isClient && <SearchInput value={q} onChange={setQ} placeholder="Cari nama perusahaan atau kode GA..." />}
        <FilterChips
          value={status}
          onChange={setStatus}
          options={[
            { value: "", label: "Semua" },
            { value: "PENGISIAN", label: "Pengisian" },
            { value: "MENUNGGU_REVIEW", label: "Menunggu Review" },
            { value: "PERLU_KLARIFIKASI", label: "Perlu Klarifikasi" },
            { value: "SELESAI_DITINJAU", label: "Selesai Ditinjau" },
            { value: "TERBIT", label: "Terbit" },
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
          rowKey={(a) => a.id}
          rowHref={(a) => `/gap-analysis/${a.id}`}
          empty={<Empty title="Belum ada Gap Analysis">{isClient ? "Assessment akan muncul setelah ditugaskan oleh Admin AGAVI." : undefined}</Empty>}
          columns={[
            { header: "Kode", cell: (a) => <span className="font-semibold text-ink">{a.code}</span>, mobile: "title" },
            ...(isClient ? [] : [{ header: "Perusahaan", cell: (a: NonNullable<typeof list.data>[number]) => a.company.name }]),
            { header: "Layanan", cell: (a) => a.service.name },
            ...(me.role === "ADMIN" ? [{ header: "Konsultan", cell: (a: NonNullable<typeof list.data>[number]) => a.consultant.name }] : []),
            { header: "Metode", cell: (a) => METHOD_LABEL[a.method] },
            {
              header: "Progres",
              cell: (a) =>
                a.status === "TERBIT" ? (
                  <span className="font-semibold text-brand">Kesiapan {a.readiness}%</span>
                ) : a.status === "PENGISIAN" ? (
                  `${a.filled}/${a.total} terisi`
                ) : (
                  `${a.reviewed}/${a.total} ditinjau${a.clarification ? ` · ${a.clarification} klarifikasi` : ""}`
                ),
            },
            { header: "Tanggal", cell: (a) => fmtDate(a.publishedAt ?? a.submittedAt ?? a.createdAt) },
            { header: "Status", cell: (a) => <AssessmentStatusBadge status={a.status} /> },
          ]}
        />
      )}
      {me.role === "ADMIN" && <AssignDialog open={assign} onClose={() => setAssign(false)} />}
    </>
  );
}

function AssignDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const companies = useQ("companyList", {}, { enabled: open });
  const templates = useQ("templateList", { kind: "GAP", activeOnly: true }, { enabled: open });
  const consultants = useQ("consultantOptions", {}, { enabled: open });
  const [f, setF] = useState({ companyId: "", templateId: "", consultantId: "", method: "REMOTE" as "REMOTE" | "SITE_VISIT", targetDate: "" });
  const m = useM("assessmentAssign", {
    onSuccess: (a) => {
      toast(`${a.code} ditugaskan. Client dan konsultan sudah diberi tahu.`);
      onClose();
      router.push(`/gap-analysis/${a.id}`);
    },
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Tugaskan Gap Analysis"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button loading={m.isPending} onClick={() => m.mutate({ ...f, targetDate: f.targetDate || null })}>
            Buat Penugasan
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted">Pilih perusahaan → template layanan → konsultan dan metode → aktifkan assessment.</p>
      <Field label="Perusahaan" required>
        <Select value={f.companyId} onChange={set("companyId")}>
          <option value="">Pilih perusahaan</option>
          {companies.data
            ?.filter((c) => c.active)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.users.length ? "" : " (belum ada akun PIC)"}
              </option>
            ))}
        </Select>
      </Field>
      <Field label="Template Checklist" required>
        <Select value={f.templateId} onChange={set("templateId")}>
          <option value="">Pilih template</option>
          {templates.data?.map((t) => (
            <option key={t.id} value={t.id}>
              {t.code} · {t.name} ({t.itemCount} item)
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Konsultan" required>
          <Select value={f.consultantId} onChange={set("consultantId")}>
            <option value="">Pilih konsultan</option>
            {consultants.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Metode Assessment">
          <Select value={f.method} onChange={set("method")}>
            <option value="REMOTE">Remote</option>
            <option value="SITE_VISIT">Site Visit</option>
          </Select>
        </Field>
      </div>
      <Field label="Target selesai">
        <Input type="date" value={f.targetDate} onChange={set("targetDate")} />
      </Field>
      <Note tone="blue">Remote: client utama pengisi. Site Visit: konsultan juga dapat mengisi bukti. Keduanya memakai assessment yang sama.</Note>
      <ErrorBox error={m.error} />
    </Dialog>
  );
}
