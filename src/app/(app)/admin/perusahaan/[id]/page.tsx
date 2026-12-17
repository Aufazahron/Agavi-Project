"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Pencil, UserPlus } from "lucide-react";
import { ActivityTimeline } from "@/components/activity";
import { CompanyDialog } from "@/components/admin/company-dialog";
import { UserDialog } from "@/components/admin/user-dialog";
import { AssessmentStatusBadge, ProjectStatusBadge, UserStatusBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Empty, ErrorBox, Field, KeyValue, Loading, PageHeader, Select, Textarea } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { useM, useQ } from "@/lib/rpc-client";
import { useSyncedState } from "@/lib/use-synced-state";

export default function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const q = useQ("companyDetail", { id });
  const [edit, setEdit] = useState(false);
  const [addUser, setAddUser] = useState(false);
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const c = q.data!;
  return (
    <>
      <PageHeader
        back={{ href: "/admin/perusahaan", label: "Data Perusahaan" }}
        title={c.name}
        subtitle={`${c.code} · ${c.businessType ?? "Jenis usaha belum diisi"}`}
        actions={
          <>
            <Button variant="secondary" icon={Pencil} onClick={() => setEdit(true)}>
              Ubah
            </Button>
            <Button icon={UserPlus} onClick={() => setAddUser(true)}>
              Buat Akun PIC
            </Button>
          </>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card title="Identitas & Kontak" action={c.profileCompletedAt ? <Badge tone="green">Profil lengkap</Badge> : <Badge tone="amber">Profil belum lengkap</Badge>}>
          <KeyValue
            items={[
              { label: "NIB", value: c.nib },
              { label: "Skala Usaha", value: c.scale },
              { label: "Alamat", value: c.address },
              { label: "PIC", value: c.picName },
              { label: "Telepon PIC", value: c.picPhone },
              { label: "Email PIC", value: c.picEmail },
              { label: "Ruang Lingkup", value: c.scopes.join(", ") },
              { label: "Catatan Fasilitas", value: c.facilityNote },
            ]}
          />
        </Card>
        <Card title="Akun Client">
          {c.users.length ? (
            <ul className="divide-y divide-line">
              {c.users.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{u.name}</p>
                    <p className="truncate text-xs text-muted">{u.email}</p>
                  </div>
                  <UserStatusBadge status={u.status} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Belum ada akun PIC">Buat akun agar client bisa masuk dan mengisi Gap Analysis.</Empty>
          )}
        </Card>
        <IntakeCard companyId={c.id} intake={(c.intake as Record<string, string> | null) ?? {}} />
        <Card title="Layanan">
          {!c.assessments.length && !c.projects.length ? (
            <Empty title="Belum ada layanan" />
          ) : (
            <ul className="divide-y divide-line">
              {c.assessments.map((a) => (
                <li key={a.id}>
                  <Link href={`/gap-analysis/${a.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-brand">
                    <span>
                      <span className="font-medium">{a.code}</span> · Gap Analysis {a.service.name}
                      <span className="block text-xs text-muted">{fmtDate(a.createdAt)}</span>
                    </span>
                    <AssessmentStatusBadge status={a.status} />
                  </Link>
                </li>
              ))}
              {c.projects.map((p) => (
                <li key={p.id}>
                  <Link href={`/proyek/${p.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-brand">
                    <span>
                      <span className="font-medium">{p.code}</span> · {p.name}
                      <span className="block text-xs text-muted">Target {fmtDate(p.targetDate)}</span>
                    </span>
                    <ProjectStatusBadge status={p.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Card title="Riwayat Aktivitas" className="mt-5">
        <ActivityTimeline filter={{ companyId: c.id }} limit={30} />
      </Card>
      <CompanyDialog open={edit} onClose={() => setEdit(false)} company={c} />
      <UserDialog open={addUser} onClose={() => setAddUser(false)} preset={{ role: "CLIENT", companyId: c.id, name: c.picName ?? "", email: c.picEmail ?? "", phone: c.picPhone ?? "" }} />
    </>
  );
}

/** Jawaban form chat awal (pertanyaan per layanan dari Excel AGAVI). */
function IntakeCard({ companyId, intake }: { companyId: string; intake: Record<string, string> }) {
  const toast = useToast();
  const services = useQ("serviceList", {});
  const [svc, setSvc] = useState("");
  const [answers, setAnswers] = useSyncedState<Record<string, string>>(() => intake, JSON.stringify(intake));
  const save = useM("companySave", { onSuccess: () => toast("Jawaban form chat disimpan.") });
  const detail = useQ("companyDetail", { id: companyId });
  const questions = services.data?.find((s) => s.id === svc)?.intakeQuestions ?? [];
  const filled = Object.entries(intake).filter(([, v]) => v);

  return (
    <Card title="Form Chat Awal">
      <Field label="Pertanyaan untuk layanan" hint="Pertanyaan diambil dari daftar Form Chat AGAVI per layanan.">
        <Select value={svc} onChange={(e) => setSvc(e.target.value)}>
          <option value="">Pilih layanan</option>
          {services.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.estimateNote ? ` (tercepat ${s.estimateNote.split("(")[0].trim()})` : ""}
            </option>
          ))}
        </Select>
      </Field>
      {questions.length > 0 ? (
        <div className="mt-4 space-y-3">
          {questions.map((qq) => (
            <Field key={qq} label={qq}>
              <Textarea rows={1} value={answers[qq] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [qq]: e.target.value }))} />
            </Field>
          ))}
          <Button
            loading={save.isPending}
            onClick={() => {
              const c = detail.data!;
              save.mutate({ id: c.id, name: c.name, intake: answers, scopes: c.scopes }, { onError: (e) => toast(e.message, "error") });
            }}
          >
            Simpan Jawaban
          </Button>
        </div>
      ) : filled.length ? (
        <dl className="mt-4 space-y-3">
          {filled.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="text-sm text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-4 text-sm text-muted">Belum ada jawaban. Pilih layanan untuk mengisi.</p>
      )}
    </Card>
  );
}
