import "server-only";
import type { z } from "zod";
import type { CurrentUser } from "./session";

export interface Ctx {
  user: CurrentUser;
}

export interface Procedure<K extends "query" | "mutation", I extends z.ZodType, O> {
  kind: K;
  input: I;
  run: (ctx: Ctx, input: z.infer<I>) => Promise<O>;
}

/** Query (baca data). Dipanggil lewat GET dan di-cache TanStack Query di browser. */
export function query<I extends z.ZodType, O>(input: I, run: (ctx: Ctx, input: z.infer<I>) => Promise<O>): Procedure<"query", I, O> {
  return { kind: "query", input, run };
}

/** Mutation (ubah data). Dipanggil lewat POST; semua query di layar disegarkan setelahnya. */
export function mutation<I extends z.ZodType, O>(input: I, run: (ctx: Ctx, input: z.infer<I>) => Promise<O>): Procedure<"mutation", I, O> {
  return { kind: "mutation", input, run };
}
