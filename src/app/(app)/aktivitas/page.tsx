"use client";

import { ActivityTimeline } from "@/components/activity";
import { useMe } from "@/components/app-shell";
import { Card, PageHeader } from "@/components/ui";

export default function ActivityPage() {
  const me = useMe();
  return (
    <>
      <PageHeader
        title="Riwayat Aktivitas"
        subtitle={
          me.role === "CLIENT"
            ? `Jejak kegiatan dan dokumen pada layanan ${me.companyName ?? "perusahaan Anda"}.`
            : me.role === "KONSULTAN"
              ? "Aktivitas pada Gap Analysis dan proyek yang ditugaskan kepada Anda."
              : "Seluruh aktivitas sistem: pelaku, waktu, objek, dan perubahan status."
        }
      />
      <Card>
        <ActivityTimeline filter={{}} limit={200} />
      </Card>
    </>
  );
}
