"use client";

import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from "@tanstack/react-query";
import type { z } from "zod";
import type { router } from "@/server/router";

type Router = typeof router;

/** Tanggal dikirim sebagai string JSON. */
export type Json<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Json<U>[]
    : T extends object
      ? { [K in keyof T]: Json<T[K]> }
      : T;

type QueryName = { [K in keyof Router]: Router[K]["kind"] extends "query" ? K : never }[keyof Router];
type MutationName = { [K in keyof Router]: Router[K]["kind"] extends "mutation" ? K : never }[keyof Router];

export type RpcInput<N extends keyof Router> = z.input<Router[N]["input"]>;
export type RpcOutput<N extends keyof Router> = Json<Awaited<ReturnType<Router[N]["run"]>>>;

export class RpcError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call(method: "GET" | "POST", name: string, input: unknown) {
  const url =
    method === "GET" ? `/api/rpc/${name}${input === undefined ? "" : `?input=${encodeURIComponent(JSON.stringify(input))}`}` : `/api/rpc/${name}`;
  const res = await fetch(url, {
    method,
    headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
    body: method === "POST" ? JSON.stringify(input ?? {}) : undefined,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Sesi habis: muat ulang halaman login (reload penuh agar cache data lama ikut bersih).
    if (res.status === 401 && typeof window !== "undefined") window.location.assign(new URL("/login", window.location.origin));
    throw new RpcError(res.status, body.error ?? "Terjadi kesalahan.");
  }
  return body.data;
}

export function useQ<N extends QueryName>(
  name: N,
  input: RpcInput<N>,
  options?: Omit<UseQueryOptions<RpcOutput<N>, RpcError>, "queryKey" | "queryFn">,
) {
  return useQuery<RpcOutput<N>, RpcError>({
    queryKey: [name, input],
    queryFn: () => call("GET", name, input),
    ...options,
  });
}

export function useM<N extends MutationName>(name: N, options?: { onSuccess?: (data: RpcOutput<N>) => void }) {
  const qc = useQueryClient();
  return useMutation<RpcOutput<N>, RpcError, RpcInput<N>>({
    mutationFn: (input) => call("POST", name, input),
    onSuccess: async (data) => {
      // Segarkan semua data di layar supaya status, progress, dan badge langsung ikut berubah.
      await qc.invalidateQueries();
      options?.onSuccess?.(data);
    },
  });
}
