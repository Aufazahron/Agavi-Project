// Aturan bisnis murni (tanpa database) yang dipakai server dan tampilan.

export type AnswerCategory = "SESUAI" | "TIDAK_SESUAI" | "TIDAK_RELEVAN";
export interface AnswerOption {
  value: string;
  label: string;
  category: AnswerCategory;
}

/** Opsi jawaban bawaan bila template tidak mengatur sendiri. */
export const DEFAULT_ANSWER_OPTIONS: AnswerOption[] = [
  { value: "SESUAI", label: "Sesuai", category: "SESUAI" },
  { value: "TIDAK_SESUAI", label: "Tidak Sesuai", category: "TIDAK_SESUAI" },
];

export function parseAnswerOptions(raw: unknown): AnswerOption[] {
  if (!Array.isArray(raw)) return DEFAULT_ANSWER_OPTIONS;
  const opts = raw.filter(
    (o): o is AnswerOption =>
      !!o && typeof o === "object" && typeof (o as AnswerOption).value === "string" && typeof (o as AnswerOption).label === "string",
  );
  return opts.length ? opts : DEFAULT_ANSWER_OPTIONS;
}

export function answerLabel(options: AnswerOption[], value: string | null | undefined): string {
  if (!value) return "-";
  return options.find((o) => o.value === value)?.label ?? value;
}

export function answerCategory(options: AnswerOption[], value: string | null | undefined): AnswerCategory | null {
  if (!value) return null;
  return options.find((o) => o.value === value)?.category ?? null;
}

// ---------- Progress proyek ----------

export interface ProgressInput {
  status: string;
  applicable: boolean;
}

export interface ProgressSummary {
  done: number;
  total: number;
  percent: number;
  counts: Record<"BELUM_DIKIRIM" | "DRAFT" | "MENUNGGU_REVIEW" | "PERLU_REVISI" | "ACC", number>;
}

/** Progress = tugas ACC / tugas yang berlaku. Tanpa bobot (sesuai arahan AGAVI). */
export function computeProgress(tasks: ProgressInput[]): ProgressSummary {
  const counts = { BELUM_DIKIRIM: 0, DRAFT: 0, MENUNGGU_REVIEW: 0, PERLU_REVISI: 0, ACC: 0 };
  const applicable = tasks.filter((t) => t.applicable);
  for (const t of applicable) {
    if (t.status in counts) counts[t.status as keyof typeof counts] += 1;
  }
  const total = applicable.length;
  const done = counts.ACC;
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100), counts };
}

// ---------- Kesiapan Gap Analysis ----------

export interface ReadinessItem {
  aspect: string;
  finalAnswer: string | null;
}

export interface ReadinessRow {
  aspect: string;
  sesuai: number;
  tidakSesuai: number;
  tidakRelevan: number;
  belumDinilai: number;
  dinilai: number;
  percent: number;
}

export interface ReadinessSummary {
  aspects: ReadinessRow[];
  total: ReadinessRow;
}

function emptyRow(aspect: string): ReadinessRow {
  return { aspect, sesuai: 0, tidakSesuai: 0, tidakRelevan: 0, belumDinilai: 0, dinilai: 0, percent: 0 };
}

function finishRow(row: ReadinessRow): ReadinessRow {
  // Item Tidak Relevan dikeluarkan dari penyebut.
  row.dinilai = row.sesuai + row.tidakSesuai;
  row.percent = row.dinilai === 0 ? 0 : Math.round((row.sesuai / row.dinilai) * 100);
  return row;
}

/** % kesiapan = item Sesuai / (item dinilai tanpa Tidak Relevan), per aspek dan total. */
export function computeReadiness(items: ReadinessItem[], options: AnswerOption[]): ReadinessSummary {
  const byAspect = new Map<string, ReadinessRow>();
  const total = emptyRow("Total");
  for (const item of items) {
    const row = byAspect.get(item.aspect) ?? emptyRow(item.aspect);
    byAspect.set(item.aspect, row);
    const cat = answerCategory(options, item.finalAnswer);
    for (const r of [row, total]) {
      if (cat === "SESUAI") r.sesuai += 1;
      else if (cat === "TIDAK_SESUAI") r.tidakSesuai += 1;
      else if (cat === "TIDAK_RELEVAN") r.tidakRelevan += 1;
      else r.belumDinilai += 1;
    }
  }
  return { aspects: [...byAspect.values()].map(finishRow), total: finishRow(total) };
}

// ---------- Tenggat ----------

export type DeadlineTone = "aman" | "mendekati" | "lewat" | "selesai" | "none";

export const NEAR_DAYS = 7;

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(d: Date): number {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

export function daysUntil(due: Date | string, now: Date = new Date()): number {
  return Math.round((startOfDay(new Date(due)) - startOfDay(now)) / DAY);
}

/** Hijau (aman) / kuning (mendekati, <= 7 hari) / merah (lewat). Dihitung, tidak disimpan. */
export function deadlineTone(due: Date | string | null | undefined, finished: boolean, now: Date = new Date()): DeadlineTone {
  if (finished) return "selesai";
  if (!due) return "none";
  const d = daysUntil(due, now);
  if (d < 0) return "lewat";
  if (d <= NEAR_DAYS) return "mendekati";
  return "aman";
}

export function deadlineText(due: Date | string | null | undefined, finished: boolean, now: Date = new Date()): string {
  if (finished) return "Selesai";
  if (!due) return "Tanpa tenggat";
  const d = daysUntil(due, now);
  if (d < 0) return `Lewat ${-d} hari`;
  if (d === 0) return "Hari ini";
  return `${d} hari lagi`;
}

// ---------- Label ----------

export const ROLE_LABEL = { ADMIN: "Admin", KONSULTAN: "Konsultan", CLIENT: "Client" } as const;

export const USER_STATUS_LABEL = { INVITED: "Belum Aktif", ACTIVE: "Aktif", INACTIVE: "Nonaktif" } as const;

export const TASK_STATUS_LABEL = {
  BELUM_DIKIRIM: "Belum Dikirim",
  DRAFT: "Draft",
  MENUNGGU_REVIEW: "Menunggu Review",
  PERLU_REVISI: "Perlu Revisi",
  ACC: "ACC",
} as const;

export const PROJECT_STATUS_LABEL = {
  PERSIAPAN: "Persiapan",
  BERJALAN: "Berjalan",
  DITUNDA: "Ditunda",
  FINALISASI: "Finalisasi",
  SELESAI: "Selesai",
} as const;

export const ASSESSMENT_STATUS_LABEL = {
  DRAFT: "Draft",
  PENGISIAN: "Pengisian",
  MENUNGGU_REVIEW: "Menunggu Review",
  PERLU_KLARIFIKASI: "Perlu Klarifikasi",
  SELESAI_DITINJAU: "Selesai Ditinjau",
  TERBIT: "Laporan Terbit",
} as const;

export const ITEM_STATUS_LABEL = {
  BELUM_DIISI: "Belum Diisi",
  TERISI: "Terisi",
  PERLU_KLARIFIKASI: "Perlu Klarifikasi",
  DITINJAU: "Sudah Ditinjau",
} as const;

export const METHOD_LABEL = { REMOTE: "Remote", SITE_VISIT: "Site Visit" } as const;

export const PRIORITY_LABEL = { TINGGI: "Tinggi", SEDANG: "Sedang", RENDAH: "Rendah" } as const;
export const PRIORITY_ORDER = { TINGGI: 0, SEDANG: 1, RENDAH: 2 } as const;

export const APPROVAL_TYPE_LABEL = { PENUTUPAN: "Penutupan Proyek", PERUBAHAN_STATUS: "Perubahan Status" } as const;
export const APPROVAL_STATUS_LABEL = { MENUNGGU: "Menunggu ACC", DISETUJUI: "Disetujui", DITOLAK: "Ditolak" } as const;

export const REPORT_STATUS_LABEL = {
  MENUNGGU_KLIEN: "Menunggu Tanggapan Client",
  DISETUJUI_KLIEN: "Disetujui Client",
  DITANGGAPI: "Ada Tanggapan Client",
  DIGANTI: "Versi Lama",
} as const;

export const TEMPLATE_KIND_LABEL = { GAP: "Gap Analysis", PENDAMPINGAN: "Pendampingan" } as const;
export const TEMPLATE_STATUS_LABEL = { DRAFT: "Draft", AKTIF: "Aktif", ARSIP: "Arsip" } as const;

export const EVIDENCE_TYPES = ["FOTO", "VIDEO", "DOKUMEN", "DIAGRAM", "LINK"] as const;
export const EVIDENCE_TYPE_LABEL: Record<string, string> = {
  FOTO: "Foto",
  VIDEO: "Video",
  DOKUMEN: "Dokumen",
  DIAGRAM: "Diagram alir",
  LINK: "Link Google Docs",
};

export const SCOPE_OPTIONS = [
  "Penerimaan bahan baku",
  "Penyimpanan bahan baku",
  "Penggilingan",
  "Produksi/pengolahan",
  "Pemasakan",
  "Pengemasan",
  "Penggudangan",
  "Distribusi produk",
];

export const SCALE_OPTIONS = ["Usaha Mikro", "Usaha Kecil", "Usaha Menengah", "Usaha Besar"];

export const RESPONSE_CATEGORIES = ["Permintaan Klarifikasi", "Koreksi Isi Laporan", "Lainnya"];

/** Status proyek yang boleh diajukan konsultan lewat permintaan ACC. */
export const STATUS_TRANSITIONS: Record<string, string[]> = {
  PERSIAPAN: ["BERJALAN", "DITUNDA"],
  BERJALAN: ["DITUNDA"],
  DITUNDA: ["BERJALAN"],
  FINALISASI: ["BERJALAN"],
  SELESAI: [],
};
