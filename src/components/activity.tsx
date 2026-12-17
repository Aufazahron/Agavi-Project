"use client";

import { fmtDateTime } from "@/lib/format";
import { useQ, type RpcInput } from "@/lib/rpc-client";
import { Empty, ErrorBox, Loading } from "./ui";

const ROLE = { ADMIN: "Admin", KONSULTAN: "Konsultan", CLIENT: "Client" } as const;

function describe(v: unknown): string {
  if (!v || typeof v !== "object") return "";
  return Object.entries(v as Record<string, unknown>)
    .map(([k, val]) => {
      const s = typeof val === "string" && /^\d{4}-\d{2}-\d{2}T/.test(val) ? fmtDateTime(val).split(",")[0] : String(val ?? "-");
      return `${k === "targetDate" ? "target" : k === "dueDate" ? "tenggat" : k === "priority" ? "prioritas" : k}: ${s.replaceAll("_", " ").toLowerCase()}`;
    })
    .join(", ");
}

/** Riwayat aktivitas: pelaku, waktu, objek, dan status sebelum → sesudah. */
export function ActivityTimeline({ filter, limit, compact }: { filter: RpcInput<"activityList">; limit?: number; compact?: boolean }) {
  const q = useQ("activityList", { ...filter, limit });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const rows = q.data ?? [];
  if (!rows.length) return <Empty title="Belum ada aktivitas" />;
  return (
    <ol className="relative ml-1.5 space-y-5 border-l-2 border-brand-soft pl-6">
      {rows.map((r) => (
        <li key={r.id} className="relative">
          <span className="absolute top-1 -left-[31px] h-3 w-3 rounded-full bg-brand ring-4 ring-brand-soft" />
          <p className="text-sm text-ink">
            {r.ref && <span className="mr-1.5 font-semibold">{r.ref}</span>}
            {r.action}
          </p>
          {!compact && (r.before || r.after) && (
            <p className="mt-0.5 text-xs text-muted">
              {describe(r.before)} → {describe(r.after)}
            </p>
          )}
          <p className="mt-0.5 text-xs text-muted">
            {r.actorName}
            {r.actorRole ? ` (${ROLE[r.actorRole]})` : ""} · {fmtDateTime(r.createdAt)}
          </p>
        </li>
      ))}
    </ol>
  );
}
