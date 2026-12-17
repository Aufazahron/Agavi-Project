"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Camera, ExternalLink, FileText, Film, Link2, Paperclip, Trash2, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { EVIDENCE_TYPE_LABEL } from "@/lib/domain";
import { fmtSize } from "@/lib/format";
import { useM } from "@/lib/rpc-client";
import { useToast } from "./toast";
import { Button, Dialog, Input, cx } from "./ui";

export interface EvidenceView {
  id: string;
  kind: "FILE" | "LINK";
  name: string;
  url?: string | null;
  mime?: string | null;
  size?: number | null;
}

const isImage = (e: EvidenceView) => e.kind === "FILE" && !!e.mime?.startsWith("image/") && !/hei[cf]/.test(e.mime);
const isVideo = (e: EvidenceView) => e.kind === "FILE" && !!e.mime?.startsWith("video/");

/** Daftar bukti: foto tampil sebagai gambar kecil, video bisa diputar, dokumen & link bisa dibuka. */
export function EvidenceList({ items, onRemove, removingId }: { items: EvidenceView[]; onRemove?: (id: string) => void; removingId?: string | null }) {
  const [preview, setPreview] = useState<EvidenceView | null>(null);
  if (!items.length) return <p className="text-sm text-muted">Belum ada bukti.</p>;
  return (
    <>
      <div className="@container"><ul className="grid grid-cols-1 gap-2 @lg:grid-cols-2">
        {items.map((e) => {
          const href = e.kind === "LINK" ? (e.url ?? "#") : `/api/files/${e.id}`;
          const Icon = e.kind === "LINK" ? Link2 : isVideo(e) ? Film : FileText;
          return (
            <li key={e.id} className="flex items-center gap-3 rounded-xl border border-line bg-canvas/50 p-2.5">
              {isImage(e) ? (
                <button type="button" onClick={() => setPreview(e)} className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={href} alt={e.name} loading="lazy" className="h-full w-full object-cover" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => (isVideo(e) ? setPreview(e) : window.open(href, "_blank", "noopener"))}
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-white text-brand"
                  aria-label={`Buka ${e.name}`}
                >
                  <Icon className="h-6 w-6" />
                </button>
              )}
              <div className="min-w-0 flex-1">
                <a href={href} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-medium text-ink hover:text-brand hover:underline">
                  {e.name}
                </a>
                <p className="truncate text-xs text-muted">
                  {e.kind === "LINK" ? (
                    <span className="inline-flex items-center gap-1">
                      Link <ExternalLink className="h-3 w-3" />
                    </span>
                  ) : (
                    [isVideo(e) ? "Video" : isImage(e) ? "Foto" : "Dokumen", fmtSize(e.size)].filter(Boolean).join(" · ")
                  )}
                </p>
              </div>
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(e.id)}
                  disabled={removingId === e.id}
                  aria-label={`Hapus ${e.name}`}
                  className="rounded-lg p-2 text-muted hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          );
        })}
      </ul></div>
      <Dialog open={!!preview} onClose={() => setPreview(null)} title={preview?.name ?? ""} wide>
        {preview && isVideo(preview) ? (
          <video src={`/api/files/${preview.id}`} controls playsInline className="max-h-[70dvh] w-full rounded-xl bg-black" />
        ) : preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/files/${preview.id}`} alt={preview.name} className="max-h-[70dvh] w-full rounded-xl object-contain" />
        ) : null}
      </Dialog>
    </>
  );
}

function acceptFor(types: string[]) {
  const parts = new Set<string>();
  if (!types.length || types.includes("FOTO") || types.includes("DIAGRAM")) parts.add("image/*");
  if (!types.length || types.includes("VIDEO")) parts.add("video/*");
  if (!types.length || types.includes("DOKUMEN") || types.includes("DIAGRAM")) [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx"].forEach((x) => parts.add(x));
  // Jenis bukti hanya panduan: tetap izinkan foto & PDF agar client tidak terhambat.
  parts.add("image/*");
  parts.add(".pdf");
  return [...parts].join(",");
}

interface UploadState {
  name: string;
  progress: number;
  error?: string;
}

/** Upload satu file sebagai body mentah dengan progress (XHR). */
export function uploadFile(target: string, file: File, onProgress: (p: number) => void): Promise<{ id: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `/api/upload?target=${encodeURIComponent(target)}`);
    xhr.setRequestHeader("x-file-name", encodeURIComponent(file.name));
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let body: { data?: { id: string }; error?: string } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && body.data) resolve(body.data);
      else reject(new Error(body.error ?? "Upload gagal."));
    };
    xhr.onerror = () => reject(new Error("Koneksi terputus saat upload. Coba lagi."));
    xhr.send(file);
  });
}

/** Area unggah bukti: banyak file sekaligus, langsung dari kamera/galeri HP, plus link Google Docs. */
export function EvidenceUploader({ target, evidenceTypes = [], allowLink = true }: { target: { kind: "task" | "item"; id: string }; evidenceTypes?: string[]; allowLink?: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<UploadState[]>([]);
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState("");
  const addLink = useM("evidenceAddLink", {
    onSuccess: () => {
      setUrl("");
      setLinkOpen(false);
      toast("Link ditambahkan.");
    },
  });

  async function handle(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files];
    setUploads((u) => [...u, ...list.map((f) => ({ name: f.name, progress: 0 }))]);
    for (const f of list) {
      try {
        await uploadFile(`${target.kind}:${target.id}`, f, (p) => setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, progress: p } : x))));
        setUploads((u) => u.filter((x) => x.name !== f.name));
      } catch (err) {
        setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, error: (err as Error).message } : x)));
      }
    }
    await qc.invalidateQueries();
  }

  const typeHint = evidenceTypes.length ? evidenceTypes.map((t) => EVIDENCE_TYPE_LABEL[t] ?? t).join(", ") : "Foto, video, PDF";

  return (
    <div className="@container space-y-3">
      <div
        className="rounded-2xl border-2 border-dashed border-brand/25 bg-brand-soft/40 p-4 text-center sm:p-6"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handle(e.dataTransfer.files);
        }}
      >
        <Paperclip className="mx-auto h-6 w-6 text-brand" />
        <p className="mt-2 text-sm font-semibold text-ink">Tambah bukti: {typeHint}</p>
        <p className="mt-0.5 text-xs text-muted">Bisa pilih beberapa file sekaligus. Foto & video dari HP langsung diterima tanpa ubah format.</p>
        <div className="mt-4 flex flex-col justify-center gap-2 @md:flex-row @md:flex-wrap">
          <Button variant="primary" icon={Upload} onClick={() => fileRef.current?.click()}>
            Pilih File
          </Button>
          <Button variant="secondary" icon={Camera} onClick={() => camRef.current?.click()} className="lg:hidden">
            Ambil Foto/Video
          </Button>
          {allowLink && (
            <Button variant="secondary" icon={Link2} onClick={() => setLinkOpen((v) => !v)}>
              Tambah Link Google Docs
            </Button>
          )}
        </div>
        <input ref={fileRef} type="file" multiple accept={acceptFor(evidenceTypes)} className="hidden" onChange={(e) => (handle(e.target.files), (e.target.value = ""))} />
        <input ref={camRef} type="file" accept="image/*,video/*" capture="environment" className="hidden" onChange={(e) => (handle(e.target.files), (e.target.value = ""))} />
      </div>

      {linkOpen && (
        <form
          className="flex flex-col gap-2 @md:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            addLink.mutate({ target: target.kind, id: target.id, url }, { onError: (err) => toast(err.message, "error") });
          }}
        >
          <Input type="url" inputMode="url" placeholder="https://docs.google.com/..." value={url} onChange={(e) => setUrl(e.target.value)} required />
          <Button type="submit" loading={addLink.isPending}>
            Simpan Link
          </Button>
        </form>
      )}

      {uploads.length > 0 && (
        <ul className="space-y-2">
          {uploads.map((u) => (
            <li key={u.name} className={cx("rounded-xl border p-3 text-sm", u.error ? "border-danger/25 bg-danger-soft" : "border-line bg-white")}>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-ink">{u.name}</span>
                {u.error ? (
                  <button type="button" onClick={() => setUploads((x) => x.filter((y) => y.name !== u.name))} aria-label="Tutup">
                    <X className="h-4 w-4 text-danger" />
                  </button>
                ) : (
                  <span className="text-xs text-muted">{u.progress}%</span>
                )}
              </div>
              {u.error ? (
                <p className="mt-1 text-xs text-danger">{u.error}</p>
              ) : (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-soft">
                  <div className="h-full bg-brand transition-all" style={{ width: `${u.progress}%` }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Hook hapus bukti draft. */
export function useRemoveDraft() {
  const toast = useToast();
  const m = useM("evidenceRemoveDraft");
  return {
    remove: (id: string) => m.mutate({ id }, { onError: (e) => toast(e.message, "error") }),
    removingId: m.isPending ? (m.variables?.id ?? null) : null,
  };
}
