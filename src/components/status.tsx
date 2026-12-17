"use client";

import {
  APPROVAL_STATUS_LABEL,
  ASSESSMENT_STATUS_LABEL,
  deadlineText,
  ITEM_STATUS_LABEL,
  PRIORITY_LABEL,
  PROJECT_STATUS_LABEL,
  REPORT_STATUS_LABEL,
  TASK_STATUS_LABEL,
  USER_STATUS_LABEL,
  type DeadlineTone,
} from "@/lib/domain";
import { Badge, type Tone } from "./ui";

const TASK_TONE: Record<string, Tone> = { BELUM_DIKIRIM: "amber", DRAFT: "gray", MENUNGGU_REVIEW: "blue", PERLU_REVISI: "red", ACC: "green" };
export function TaskStatusBadge({ status }: { status: string }) {
  return <Badge tone={TASK_TONE[status] ?? "gray"}>{TASK_STATUS_LABEL[status as keyof typeof TASK_STATUS_LABEL] ?? status}</Badge>;
}

const PROJECT_TONE: Record<string, Tone> = { PERSIAPAN: "gray", BERJALAN: "green", DITUNDA: "amber", FINALISASI: "blue", SELESAI: "green" };
export function ProjectStatusBadge({ status }: { status: string }) {
  return <Badge tone={PROJECT_TONE[status] ?? "gray"}>{PROJECT_STATUS_LABEL[status as keyof typeof PROJECT_STATUS_LABEL] ?? status}</Badge>;
}

const GA_TONE: Record<string, Tone> = { DRAFT: "gray", PENGISIAN: "amber", MENUNGGU_REVIEW: "blue", PERLU_KLARIFIKASI: "red", SELESAI_DITINJAU: "blue", TERBIT: "green" };
export function AssessmentStatusBadge({ status }: { status: string }) {
  return <Badge tone={GA_TONE[status] ?? "gray"}>{ASSESSMENT_STATUS_LABEL[status as keyof typeof ASSESSMENT_STATUS_LABEL] ?? status}</Badge>;
}

const ITEM_TONE: Record<string, Tone> = { BELUM_DIISI: "amber", TERISI: "blue", PERLU_KLARIFIKASI: "red", DITINJAU: "green" };
export function ItemStatusBadge({ status }: { status: string }) {
  return <Badge tone={ITEM_TONE[status] ?? "gray"}>{ITEM_STATUS_LABEL[status as keyof typeof ITEM_STATUS_LABEL] ?? status}</Badge>;
}

const PRIO_TONE: Record<string, Tone> = { TINGGI: "red", SEDANG: "amber", RENDAH: "gray" };
export function PriorityBadge({ priority }: { priority: string }) {
  return <Badge tone={PRIO_TONE[priority] ?? "gray"}>{PRIORITY_LABEL[priority as keyof typeof PRIORITY_LABEL] ?? priority}</Badge>;
}

const DEADLINE_TONE: Record<DeadlineTone, Tone> = { aman: "green", mendekati: "amber", lewat: "red", selesai: "gray", none: "gray" };
const DEADLINE_LABEL: Record<DeadlineTone, string> = { aman: "On Progress", mendekati: "Mendekati Tenggat", lewat: "Lewat Tenggat", selesai: "Selesai", none: "Tanpa tenggat" };

/** Indikator warna tenggat: hijau / kuning / merah (dihitung dari tanggal). */
export function DeadlineBadge({ tone, due, finished, detail }: { tone: DeadlineTone; due?: string | null; finished?: boolean; detail?: boolean }) {
  return <Badge tone={DEADLINE_TONE[tone]}>{detail ? deadlineText(due ?? null, !!finished) : DEADLINE_LABEL[tone]}</Badge>;
}

const APR_TONE: Record<string, Tone> = { MENUNGGU: "amber", DISETUJUI: "green", DITOLAK: "red" };
export function ApprovalStatusBadge({ status }: { status: string }) {
  return <Badge tone={APR_TONE[status] ?? "gray"}>{APPROVAL_STATUS_LABEL[status as keyof typeof APPROVAL_STATUS_LABEL] ?? status}</Badge>;
}

const REPORT_TONE: Record<string, Tone> = { MENUNGGU_KLIEN: "amber", DISETUJUI_KLIEN: "green", DITANGGAPI: "red", DIGANTI: "gray" };
export function ReportStatusBadge({ status }: { status: string }) {
  return <Badge tone={REPORT_TONE[status] ?? "gray"}>{REPORT_STATUS_LABEL[status as keyof typeof REPORT_STATUS_LABEL] ?? status}</Badge>;
}

const USER_TONE: Record<string, Tone> = { INVITED: "amber", ACTIVE: "green", INACTIVE: "gray" };
export function UserStatusBadge({ status }: { status: string }) {
  return <Badge tone={USER_TONE[status] ?? "gray"}>{USER_STATUS_LABEL[status as keyof typeof USER_STATUS_LABEL] ?? status}</Badge>;
}
