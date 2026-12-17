"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { ToastProvider } from "./toast";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Data dianggap segar 10 detik; dicek ulang tiap 20 detik dan saat tab dibuka lagi.
            staleTime: 10_000,
            refetchInterval: 20_000,
            refetchOnWindowFocus: true,
            retry: (count, err) => count < 2 && !(err && "status" in err && [401, 403, 404].includes((err as { status: number }).status)),
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}
