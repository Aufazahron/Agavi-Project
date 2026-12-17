import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { canReadEvidence, loadProjectFor } from "@/server/access";
import { AppError, notFound, requireUser } from "@/server/session";
import { fileInfo, openRead } from "@/server/storage";

/**
 * Sajikan file bukti (/api/files/<evidenceId>) atau laporan akhir (/api/files/<reportId>?type=report)
 * setelah memeriksa hak akses. Mendukung Range agar video bisa diputar dan digeser.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    let storageKey: string;
    let name: string;
    let mime: string;

    if (req.nextUrl.searchParams.get("type") === "report") {
      const report = await db.finalReport.findUnique({ where: { id } });
      if (!report) throw notFound();
      await loadProjectFor(user, report.projectId);
      storageKey = report.storageKey;
      name = report.fileName;
      mime = "application/pdf";
    } else {
      const ev = await canReadEvidence(user, id);
      if (!ev.storageKey) throw notFound();
      storageKey = ev.storageKey;
      name = ev.name;
      mime = ev.mime ?? "application/octet-stream";
    }

    const info = await fileInfo(storageKey);
    const disposition = `${req.nextUrl.searchParams.get("download") ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(name)}`;
    const headers: Record<string, string> = {
      "Content-Type": mime,
      "Content-Disposition": disposition,
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    };

    const range = req.headers.get("range");
    const match = range?.match(/bytes=(\d*)-(\d*)/);
    if (match && (match[1] || match[2])) {
      const start = match[1] ? Number(match[1]) : Math.max(info.size - Number(match[2]), 0);
      const end = match[1] && match[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1;
      if (start >= info.size || start > end) {
        return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
      }
      const stream = Readable.toWeb(openRead(storageKey, { start, end })) as ReadableStream;
      return new NextResponse(stream, {
        status: 206,
        headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${info.size}`, "Content-Length": String(end - start + 1) },
      });
    }
    const stream = Readable.toWeb(openRead(storageKey)) as ReadableStream;
    return new NextResponse(stream, { headers: { ...headers, "Content-Length": String(info.size) } });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[files]", err);
    return NextResponse.json({ error: "File tidak dapat dibuka." }, { status: 500 });
  }
}
