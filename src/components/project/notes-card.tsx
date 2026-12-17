"use client";

import { Lock, Plus } from "lucide-react";
import { useState } from "react";
import { fmtDateTime } from "@/lib/format";
import { useM, useQ } from "@/lib/rpc-client";
import { useToast } from "../toast";
import { Button, Card, Dialog, Empty, ErrorBox, Field, Input, Loading, Select, Textarea } from "../ui";

/** Catatan internal antar konsultan; tidak pernah ditampilkan ke client. */
export function NotesCard({ projectId }: { projectId?: string }) {
  const q = useQ("noteList", { projectId });
  const [open, setOpen] = useState(false);
  return (
    <Card
      title={
        <span className="inline-flex items-center gap-2">
          <Lock className="h-4 w-4 text-muted" /> Catatan Internal
        </span>
      }
      action={
        <Button size="sm" variant="secondary" icon={Plus} onClick={() => setOpen(true)}>
          Tambah Catatan
        </Button>
      }
    >
      <p className="mb-4 text-xs text-muted">Tidak ditampilkan kepada client dan tidak otomatis masuk ke laporan.</p>
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : !q.data?.length ? (
        <Empty title="Belum ada catatan" />
      ) : (
        <ul className="space-y-3">
          {q.data.map((n) => (
            <li key={n.id} className="rounded-xl border border-line p-3">
              <p className="font-semibold text-ink">{n.title}</p>
              <p className="mt-1 text-sm whitespace-pre-line">{n.body}</p>
              <p className="mt-2 text-xs text-muted">
                {!projectId && `${n.project.code} · `}
                {n.authorName} · {fmtDateTime(n.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
      <NoteDialog open={open} onClose={() => setOpen(false)} projectId={projectId} />
    </Card>
  );
}

function NoteDialog({ open, onClose, projectId }: { open: boolean; onClose: () => void; projectId?: string }) {
  const toast = useToast();
  const projects = useQ("projectList", {}, { enabled: open && !projectId });
  const [f, setF] = useState({ projectId: projectId ?? "", title: "", body: "" });
  const m = useM("noteCreate", {
    onSuccess: () => {
      toast("Catatan disimpan.");
      setF({ projectId: projectId ?? "", title: "", body: "" });
      onClose();
    },
  });
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Catatan Internal"
      footer={
        <Button loading={m.isPending} onClick={() => m.mutate(f)}>
          Simpan
        </Button>
      }
    >
      {!projectId && (
        <Field label="Proyek" required>
          <Select value={f.projectId} onChange={(e) => setF({ ...f, projectId: e.target.value })}>
            <option value="">Pilih proyek</option>
            {projects.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Judul" required>
        <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      </Field>
      <Field label="Isi catatan" required>
        <Textarea rows={5} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
      </Field>
      <ErrorBox error={m.error} />
    </Dialog>
  );
}
