"use client";

import { NotesCard } from "@/components/project/notes-card";
import { PageHeader } from "@/components/ui";

export default function NotesPage() {
  return (
    <>
      <PageHeader title="Catatan Internal Konsultan" />
      <NotesCard />
    </>
  );
}
