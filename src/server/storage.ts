import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { badRequest } from "./session";

const UPLOAD_DIR = path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR ?? "./uploads");
const MB = 1024 * 1024;

export const MAX_FILE_BYTES = Number(process.env.MAX_FILE_MB ?? 20) * MB;
export const MAX_VIDEO_BYTES = Number(process.env.MAX_VIDEO_MB ?? 1024) * MB;

const EXT_MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  gif: "image/gif",
  mp4: "video/mp4",
  mov: "video/quicktime",
  m4v: "video/x-m4v",
  webm: "video/webm",
  "3gp": "video/3gpp",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

export function extOf(name: string) {
  const i = name.lastIndexOf(".");
  return i < 0 ? "" : name.slice(i + 1).toLowerCase();
}

/** Tentukan MIME dari ekstensi; tolak jenis yang tidak didukung. */
export function resolveMime(fileName: string, onlyPdf = false): string {
  const ext = extOf(fileName);
  const mime = EXT_MIME[ext];
  if (!mime || (onlyPdf && ext !== "pdf")) {
    throw badRequest(onlyPdf ? "Laporan akhir harus berupa PDF." : "Format file tidak didukung. Gunakan foto, video, PDF, atau dokumen Office.");
  }
  return mime;
}

export function maxBytesFor(mime: string) {
  return mime.startsWith("video/") ? MAX_VIDEO_BYTES : MAX_FILE_BYTES;
}

function safePath(storageKey: string) {
  const full = path.resolve(/* turbopackIgnore: true */ UPLOAD_DIR, storageKey);
  if (!full.startsWith(UPLOAD_DIR + path.sep)) throw badRequest("Lokasi file tidak valid.");
  return full;
}

/** Simpan isi request langsung ke disk sambil menghitung ukuran (tidak ditampung di memori). */
export async function saveStream(body: ReadableStream<Uint8Array>, ext: string, maxBytes: number) {
  const now = new Date();
  const dir = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const storageKey = `${dir}/${randomUUID()}${ext ? `.${ext}` : ""}`;
  const full = safePath(storageKey);
  await mkdir(path.dirname(full), { recursive: true });
  let size = 0;
  const limiter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      size += chunk.length;
      if (size > maxBytes) cb(badRequest(`Ukuran file melebihi batas ${Math.round(maxBytes / MB)} MB.`));
      else cb(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(body as import("node:stream/web").ReadableStream), limiter, createWriteStream(full));
  } catch (err) {
    await unlink(full).catch(() => {});
    throw err;
  }
  if (size === 0) {
    await unlink(full).catch(() => {});
    throw badRequest("File kosong.");
  }
  return { storageKey, size };
}

export async function fileInfo(storageKey: string) {
  return stat(safePath(storageKey));
}

export function openRead(storageKey: string, range?: { start: number; end: number }) {
  return createReadStream(safePath(storageKey), range);
}

export async function removeFile(storageKey: string) {
  await unlink(safePath(storageKey)).catch(() => {});
}
