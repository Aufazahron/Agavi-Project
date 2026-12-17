import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { router } from "@/server/router";
import { AppError, requireUser } from "@/server/session";

type Name = keyof typeof router;

async function handle(req: NextRequest, name: string, kind: "query" | "mutation") {
  try {
    const proc = router[name as Name];
    if (!proc || proc.kind !== kind) return NextResponse.json({ error: "Endpoint tidak dikenal." }, { status: 404 });
    const user = await requireUser();
    let raw: unknown;
    if (kind === "query") {
      const s = req.nextUrl.searchParams.get("input");
      raw = s ? JSON.parse(s) : undefined;
    } else {
      const text = await req.text();
      raw = text ? JSON.parse(text) : undefined;
    }
    const input = proc.input.parse(raw ?? {});
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await (proc.run as any)({ user }, input);
    return NextResponse.json({ data: result ?? null });
  } catch (err) {
    if (err instanceof AppError) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof ZodError) {
      const first = err.issues[0];
      return NextResponse.json({ error: first?.message ?? "Input tidak valid." }, { status: 400 });
    }
    console.error(`[rpc] ${name}`, err);
    return NextResponse.json({ error: "Terjadi kesalahan di server." }, { status: 500 });
  }
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  return handle(req, (await params).name, "query");
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  return handle(req, (await params).name, "mutation");
}
