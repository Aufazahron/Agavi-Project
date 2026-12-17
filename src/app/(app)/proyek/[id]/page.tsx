"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { CalendarClock, FileText, ListChecks, Pencil, Play, Plus, RefreshCw, Users } from "lucide-react";
import { useMe } from "@/components/app-shell";
import { ProjectDialogs } from "@/components/project/project-dialogs";
import { TaskDialog, type TaskFormValue } from "@/components/project/task-dialog";
import { DeadlineBadge, PriorityBadge, ProjectStatusBadge, TaskStatusBadge } from "@/components/status";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, DataList, Empty, ErrorBox, FilterChips, LinkButton, Loading, Note, PageHeader, ProgressRing, SearchInput, Select } from "@/components/ui";
import { APPROVAL_TYPE_LABEL, PROJECT_STATUS_LABEL, TASK_STATUS_LABEL } from "@/lib/domain";
import { fmtDate, fmtDateLong } from "@/lib/format";
import { useM, useQ } from "@/lib/rpc-client";

type TaskStatus = "" | keyof typeof TASK_STATUS_LABEL;

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const toast = useToast();
  const q = useQ("projectDetail", { id });
  const [status, setStatus] = useState<TaskStatus>("");
  const [prio, setPrio] = useState("");
  const [search, setSearch] = useState("");
  const [task, setTask] = useState<TaskFormValue | null>(null);
  const [dialog, setDialog] = useState<"target" | "status" | "team" | null>(null);
  const activate = useM("projectActivate", { onSuccess: () => toast("Proyek mulai berjalan. Client sudah diberi tahu.") });

  const tasks = useMemo(() => {
    const all = q.data?.tasks ?? [];
    return all.filter(
      (t) =>
        (!status || t.status === status) &&
        (!prio || t.priority === prio) &&
        (!search || `${t.code} ${t.title}`.toLowerCase().includes(search.toLowerCase())),
    );
  }, [q.data, status, prio, search]);

  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const p = q.data!;
  const lead = p.members.find((m) => m.isLead)?.user;
  const others = p.members.filter((m) => !m.isLead).map((m) => m.user.name);
  const c = p.progress.counts;
  const staff = p.can.manage;

  return (
    <>
      <PageHeader
        back={{ href: "/proyek", label: "Proyek Pendampingan" }}
        title={`${p.code} — ${p.name}`}
        subtitle={`${p.company.name} · Lead ${lead?.name ?? "-"}${others.length ? ` · Anggota ${others.join(", ")}` : ""}`}
        actions={
          <>
            {p.can.lead && p.status === "PERSIAPAN" && (
              <Button icon={Play} loading={activate.isPending} onClick={() => activate.mutate({ id }, { onError: (e) => toast(e.message, "error") })}>
                Mulai Proyek
              </Button>
            )}
            {staff && p.status !== "SELESAI" && (
              <Button variant={p.status === "PERSIAPAN" ? "secondary" : "primary"} icon={Plus} onClick={() => setTask({ projectId: id })}>
                Tambah Tugas
              </Button>
            )}
            {p.can.admin && p.status !== "SELESAI" && (
              <Button variant="secondary" icon={CalendarClock} onClick={() => setDialog("target")}>
                Ubah Target Selesai
              </Button>
            )}
            {p.can.lead && ["PERSIAPAN", "BERJALAN", "DITUNDA", "FINALISASI"].includes(p.status) && (
              <Button variant="secondary" icon={RefreshCw} onClick={() => setDialog("status")}>
                {p.can.admin ? "Ubah Status" : "Ajukan Status"}
              </Button>
            )}
            {p.can.lead && p.status !== "SELESAI" && (
              <Button variant="secondary" icon={Users} onClick={() => setDialog("team")}>
                Tim
              </Button>
            )}
            {(p.status === "BERJALAN" || p.status === "FINALISASI" || p.status === "SELESAI") && (
              <LinkButton variant="secondary" icon={FileText} href={`/proyek/${id}/laporan`}>
                Laporan Akhir
              </LinkButton>
            )}
          </>
        }
      />

      {p.status === "PERSIAPAN" && (
        <div className="mb-5">
          <Note tone="blue" title="Proyek dalam tahap persiapan" />
        </div>
      )}
      {p.status === "DITUNDA" && (
        <div className="mb-5">
          <Note tone="amber" title="Proyek ditunda" />
        </div>
      )}
      {p.approvals.map((a) => (
        <div key={a.id} className="mb-5">
          <Note tone="amber" title={`${a.code}: ${APPROVAL_TYPE_LABEL[a.type]} menunggu ACC Admin`}>
            {a.type === "PERUBAHAN_STATUS" && a.payload && typeof a.payload === "object" && "to" in a.payload ? `Usulan: ${PROJECT_STATUS_LABEL[(a.payload as { to: keyof typeof PROJECT_STATUS_LABEL }).to]}. ` : ""}
            {a.note}
            {p.can.admin && (
              <Link href={`/admin/persetujuan/${a.id}`} className="ml-1 font-semibold text-brand underline">
                Tinjau
              </Link>
            )}
          </Note>
        </div>
      ))}

      <Card>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <ProgressRing value={p.progress.percent} size={128} stroke={11}>
              <span className="text-[28px] font-bold text-ink">{p.progress.percent}%</span>
              <span className="text-[11px] text-muted">
                {p.progress.done}/{p.progress.total} ACC
              </span>
            </ProgressRing>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-2">
                <ProjectStatusBadge status={p.status} />
                {p.status !== "SELESAI" && <DeadlineBadge tone={p.deadline} due={p.targetDate} detail />}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <CountTile label="ACC" value={c.ACC} dot="bg-brand" />
                <CountTile label="Menunggu Review" value={c.MENUNGGU_REVIEW} dot="bg-info" />
                <CountTile label="Perlu Revisi" value={c.PERLU_REVISI} dot="bg-danger" />
                <CountTile label="Belum Dikirim" value={c.BELUM_DIKIRIM + c.DRAFT} dot="bg-warn" />
              </div>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-4 rounded-lg bg-canvas p-4 text-sm lg:min-w-[300px]">
            <div>
              <dt className="text-xs text-muted">Mulai</dt>
              <dd className="font-medium text-ink">{fmtDate(p.startDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Target Selesai</dt>
              <dd className="font-medium text-ink">{fmtDateLong(p.targetDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Layanan</dt>
              <dd className="font-medium text-ink">{p.service.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Gap Analysis</dt>
              <dd className="font-medium">
                {p.assessment ? (
                  <Link href={`/gap-analysis/${p.assessment.id}/hasil`} className="text-brand hover:underline">
                    {p.assessment.code}
                  </Link>
                ) : (
                  "-"
                )}
              </dd>
            </div>
          </dl>
        </div>
      </Card>

      <Card
        className="mt-6"
        icon={ListChecks}
        title={me.role === "CLIENT" ? "Checklist Pekerjaan" : "Daftar Pekerjaan"}
        action={<span className="text-sm text-muted">{tasks.length} tugas</span>}
      >
        <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <SearchInput value={search} onChange={setSearch} placeholder="Cari nama tugas atau kode..." />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <FilterChips
              value={status}
              onChange={setStatus}
              options={[
                { value: "", label: "Semua" },
                { value: "PERLU_REVISI", label: "Perlu Revisi" },
                { value: "MENUNGGU_REVIEW", label: "Menunggu Review" },
                { value: "BELUM_DIKIRIM", label: "Belum Dikirim" },
                { value: "ACC", label: "ACC" },
              ]}
            />
            <Select value={prio} onChange={(e) => setPrio(e.target.value)} className="sm:w-44" aria-label="Filter prioritas">
              <option value="">Semua prioritas</option>
              <option value="TINGGI">Prioritas tinggi</option>
              <option value="SEDANG">Prioritas sedang</option>
              <option value="RENDAH">Prioritas rendah</option>
            </Select>
          </div>
        </div>
        <DataList
          rows={tasks}
          rowKey={(t) => t.id}
          rowHref={(t) => `/tugas/${t.id}`}
          empty={<Empty title={p.tasks.length ? "Tidak ada tugas sesuai filter" : "Belum ada tugas"} />}
          columns={[
            {
              header: "Tugas",
              mobile: "title",
              cell: (t) => (
                <span className={t.applicable ? "" : "opacity-50"}>
                  <span className="font-semibold text-ink">{t.title}</span>
                  <span className="block text-xs font-normal text-muted">
                    {t.code}
                    {t.aspect ? ` · ${t.aspect}` : ""}
                    {!t.applicable && " · tidak berlaku"}
                  </span>
                </span>
              ),
            },
            { header: "Prioritas", cell: (t) => <PriorityBadge priority={t.priority} /> },
            {
              header: "Tenggat",
              cell: (t) => (
                <span className="flex flex-col items-start gap-1">
                  {t.dueDate ? fmtDate(t.dueDate) : "-"}
                  {t.dueDate && t.status !== "ACC" && <DeadlineBadge tone={t.deadline} due={t.dueDate} detail />}
                </span>
              ),
            },
            { header: "PIC", cell: (t) => <span className="whitespace-nowrap">{t.pic?.name ?? "-"}</span> },
            { header: "Status", cell: (t) => <TaskStatusBadge status={t.status} /> },
            {
              header: "",
              className: "text-right",
              mobile: "hide",
              cell: (t) =>
                staff ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={Pencil}
                    aria-label="Ubah tugas"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTask({
                        id: t.id,
                        projectId: id,
                        title: t.title,
                        instructions: t.instructions ?? "",
                        aspect: t.aspect ?? "",
                        priority: t.priority,
                        dueDate: t.dueDate,
                        picUserId: t.picUserId,
                        evidenceTypes: t.evidenceTypes,
                        applicable: t.applicable,
                        status: t.status,
                      });
                    }}
                  />
                ) : (
                  <Badge tone={["PERLU_REVISI", "BELUM_DIKIRIM", "DRAFT"].includes(t.status) && p.status === "BERJALAN" ? "green" : "gray"}>
                    {["PERLU_REVISI", "BELUM_DIKIRIM", "DRAFT"].includes(t.status) && p.status === "BERJALAN" ? "Kerjakan" : "Detail"}
                  </Badge>
                ),
            },
          ]}
        />
      </Card>

      <TaskDialog value={task} onClose={() => setTask(null)} clients={p.clients} />
      <ProjectDialogs project={p} open={dialog} onClose={() => setDialog(null)} />
    </>
  );
}

function CountTile({ label, value, dot }: { label: string; value: number; dot: string }) {
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2.5">
      <p className="text-xl font-extrabold text-ink tabular-nums">{value}</p>
      <p className="mt-0.5 flex items-start gap-1.5 text-xs leading-snug font-medium text-muted">
        <span className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden />
        {label}
      </p>
    </div>
  );
}
