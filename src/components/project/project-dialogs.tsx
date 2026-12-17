"use client";

import {} from "react";
import { PROJECT_STATUS_LABEL, STATUS_TRANSITIONS } from "@/lib/domain";
import { toDateInput } from "@/lib/format";
import { useM, useQ, type RpcOutput } from "@/lib/rpc-client";
import { useToast } from "../toast";
import { Button, Checkbox, Dialog, ErrorBox, Field, Input, Note, Select, Textarea } from "../ui";
import { useSyncedState } from "@/lib/use-synced-state";

type P = RpcOutput<"projectDetail">;

export function ProjectDialogs({ project, open, onClose }: { project: P; open: "target" | "status" | "team" | null; onClose: () => void }) {
  return (
    <>
      <TargetDialog project={project} open={open === "target"} onClose={onClose} />
      <StatusDialog project={project} open={open === "status"} onClose={onClose} />
      <TeamDialog project={project} open={open === "team"} onClose={onClose} />
    </>
  );
}

function TargetDialog({ project, open, onClose }: { project: P; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [date, setDate] = useSyncedState(() => toDateInput(project.targetDate), open);
  const [reason, setReason] = useSyncedState(() => "", open);
  const m = useM("projectChangeTarget", {
    onSuccess: () => {
      toast("Target selesai diperbarui dan tercatat di riwayat.");
      onClose();
    },
  });
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Ubah Target Selesai"
      footer={
        <Button loading={m.isPending} onClick={() => m.mutate({ id: project.id, targetDate: date, reason })}>
          Simpan Perubahan
        </Button>
      }
    >
      <Note tone="amber">Target selesai diubah oleh Admin berdasarkan persetujuan Client dan Konsultan. Client dan tim konsultan akan menerima notifikasi.</Note>
      <Field label="Target selesai baru" required>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="Alasan / kesepakatan" required>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Disepakati client & lead konsultan pada rapat 12 Des karena..." />
      </Field>
      <ErrorBox error={m.error} />
    </Dialog>
  );
}

function StatusDialog({ project, open, onClose }: { project: P; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const options = (STATUS_TRANSITIONS[project.status] ?? []).filter((s) => s === "BERJALAN" || s === "DITUNDA") as ("BERJALAN" | "DITUNDA")[];
  const [to, setTo] = useSyncedState<"BERJALAN" | "DITUNDA">(() => options[0] ?? "DITUNDA", open);
  const [note, setNote] = useSyncedState(() => "", open);
  const m = useM("projectRequestStatus", {
    onSuccess: (r) => {
      toast(r.applied ? "Status proyek diubah." : "Permintaan dikirim ke Admin untuk ACC.");
      onClose();
    },
  });
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={project.can.admin ? "Ubah Status Proyek" : "Ajukan Perubahan Status"}
      footer={
        <Button disabled={!options.length} loading={m.isPending} onClick={() => m.mutate({ id: project.id, to, note })}>
          {project.can.admin ? "Ubah Status" : "Ajukan ke Admin"}
        </Button>
      }
    >
      {options.length ? (
        <>
          {!project.can.admin && <Note tone="blue">Perubahan status tidak langsung berlaku; Admin perlu memberi ACC terlebih dahulu.</Note>}
          <Field label={`Status saat ini: ${PROJECT_STATUS_LABEL[project.status]}. Ubah menjadi`}>
            <Select value={to} onChange={(e) => setTo(e.target.value as typeof to)}>
              {options.map((s) => (
                <option key={s} value={s}>
                  {s === "DITUNDA" ? "Ditunda (On hold)" : PROJECT_STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Alasan" required>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </>
      ) : (
        <p className="text-sm text-muted">Tidak ada perubahan status yang bisa diajukan dari status {PROJECT_STATUS_LABEL[project.status]}. Penyelesaian proyek diajukan lewat halaman Laporan Akhir.</p>
      )}
      <ErrorBox error={m.error} />
    </Dialog>
  );
}

function TeamDialog({ project, open, onClose }: { project: P; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const consultants = useQ("consultantOptions", {}, { enabled: open });
  const [leadId, setLead] = useSyncedState(() => project.members.find((m) => m.isLead)?.userId ?? "", open);
  const [members, setMembers] = useSyncedState<string[]>(() => project.members.filter((m) => !m.isLead).map((m) => m.userId), open);
  const m = useM("projectUpdateTeam", {
    onSuccess: () => {
      toast("Tim konsultan diperbarui.");
      onClose();
    },
  });
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Tim Konsultan"
      footer={
        <Button loading={m.isPending} onClick={() => m.mutate({ id: project.id, leadId, memberIds: members })}>
          Simpan Tim
        </Button>
      }
    >
      <Field label="Lead konsultan">
        <Select value={leadId} onChange={(e) => setLead(e.target.value)}>
          {consultants.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Anggota">
        <div className="grid gap-2 sm:grid-cols-2">
          {consultants.data
            ?.filter((c) => c.id !== leadId)
            .map((c) => (
              <Checkbox key={c.id} label={c.name} checked={members.includes(c.id)} onChange={(v) => setMembers((x) => (v ? [...x, c.id] : x.filter((y) => y !== c.id)))} />
            ))}
        </div>
      </Field>
      <ErrorBox error={m.error} />
    </Dialog>
  );
}
