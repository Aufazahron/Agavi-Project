"use client";

import { ActivityTimeline } from "@/components/activity";
import { Card, PageHeader } from "@/components/ui";

export default function ActivityPage() {
  return (
    <>
      <PageHeader title="Riwayat Aktivitas" />
      <Card>
        <ActivityTimeline filter={{}} limit={200} />
      </Card>
    </>
  );
}
