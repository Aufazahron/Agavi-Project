"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCheck } from "lucide-react";
import { Badge, Button, Card, Empty, ErrorBox, FilterChips, Loading, PageHeader, cx } from "@/components/ui";
import { fmtDateTime, relTime } from "@/lib/format";
import { useM, useQ } from "@/lib/rpc-client";

const TYPE = { TINDAKAN: { label: "Perlu Tindakan", tone: "red" }, UPDATE: { label: "Update", tone: "blue" }, INFO: { label: "Info", tone: "gray" } } as const;

export default function NotificationsPage() {
  const router = useRouter();
  const [filter, setFilter] = useState<"" | "unread">("");
  const q = useQ("notificationList", { unreadOnly: filter === "unread" });
  const read = useM("notificationRead");
  return (
    <>
      <PageHeader
        title="Notifikasi"
        subtitle="Pemberitahuan untuk akun Anda. Notifikasi penting juga dikirim lewat email."
        actions={
          <Button variant="secondary" icon={CheckCheck} disabled={!q.data?.unread} loading={read.isPending && !read.variables?.id} onClick={() => read.mutate({})}>
            Tandai semua dibaca
          </Button>
        }
      />
      <div className="mb-4">
        <FilterChips
          value={filter}
          onChange={setFilter}
          options={[
            { value: "", label: "Semua" },
            { value: "unread", label: `Belum dibaca${q.data?.unread ? ` (${q.data.unread})` : ""}` },
          ]}
        />
      </div>
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : !q.data?.rows.length ? (
        <Empty title="Tidak ada notifikasi" />
      ) : (
        <Card className="p-0 sm:p-0">
          <ul className="divide-y divide-line">
            {q.data.rows.map((n) => {
              const t = TYPE[n.type as keyof typeof TYPE] ?? TYPE.UPDATE;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!n.readAt) read.mutate({ id: n.id });
                      if (n.link) router.push(n.link);
                    }}
                    className={cx("flex w-full gap-3 px-4 py-4 text-left hover:bg-canvas sm:px-5", !n.readAt && "bg-brand-soft/30")}
                  >
                    <span className={cx("mt-2 h-2 w-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-brand")} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{n.title}</span>
                        <Badge tone={t.tone}>{t.label}</Badge>
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-sm text-body">{n.message}</span>
                      <span className="mt-1 block text-xs text-muted" title={fmtDateTime(n.createdAt)}>
                        {relTime(n.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <p className="mt-4 text-xs text-muted">
        Notifikasi hanya ditampilkan untuk akun yang berwenang. <Link href="/aktivitas" className="text-brand hover:underline">Lihat riwayat aktivitas</Link>
      </p>
    </>
  );
}
