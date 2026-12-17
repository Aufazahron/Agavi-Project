import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { loadProjectAsLead } from "@/server/access";
import { assertCanEditItem, assertCanEditTaskDraft, refreshItemFilled } from "@/server/guards";
import { AppError, badRequest, requireUser } from "@/server/session";
import { extOf, maxBytesFor, resolveMime, saveStream } from "@/server/storage";

/**
 * Upload satu file sebagai body mentah (tidak lewat form) supaya video besar tidak ditampung di memori.
 * ?target=task:<id> | item:<id>  -> lampiran draft
 * ?target=report:<projectId>     -> file laporan akhir (dipakai oleh aksi "Ajukan Laporan")
 */
export async function PUT(req: NextRequest) {
  try {
    const user = await requireUser();
    const target = req.nextUrl.searchParams.get("target") ?? "";
    const [kind, id] = target.split(":");
    const fileName = decodeURIComponent(req.headers.get("x-file-name") ?? "").trim().slice(0, 200);
    if (!fileName || !id) throw badRequest("Nama file atau tujuan upload tidak ada.");
    if (!req.body) throw badRequest("File kosong.");

    const mime = resolveMime(fileName, kind === "report");
    const draft: { draftTaskId?: string; draftItemId?: string } = {};
    if (kind === "task") {
      await assertCanEditTaskDraft(user, id);
      draft.draftTaskId = id;
    } else if (kind === "item") {
      await assertCanEditItem(user, id);
      draft.draftItemId = id;
    } else if (kind === "report") {
      await loadProjectAsLead(user, id);
    } else {
      throw badRequest("Tujuan upload tidak dikenal.");
    }

    const { storageKey, size } = await saveStream(req.body, extOf(fileName), maxBytesFor(mime));
    const evidence = await db.evidence.create({
      data: { kind: "FILE", name: fileName, storageKey, mime, size, uploadedById: user.id, ...draft },
    });
    if (kind === "task") {
      await db.task.updateMany({ where: { id, status: "BELUM_DIKIRIM" }, data: { status: "DRAFT" } });
    } else if (kind === "item") {
      await refreshItemFilled(id);
    }
    return NextResponse.json({ data: { id: evidence.id, name: evidence.name, size, mime } });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[upload]", err);
    return NextResponse.json({ error: "Upload gagal. Coba lagi." }, { status: 500 });
  }
}
