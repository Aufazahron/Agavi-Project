"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ErrorBox, Field, Input } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export function ActivateForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Password minimal 8 karakter.");
    if (password !== confirm) return setError("Konfirmasi password tidak sama.");
    setLoading(true);
    setError(null);
    const res = await fetch("/api/activate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLoading(false);
      return setError(body.error ?? "Aktivasi gagal.");
    }
    const { error } = await authClient.signIn.email({ email: body.data.email, password });
    if (error) {
      router.replace("/login");
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <Field label="Password baru" htmlFor="pw" hint="Minimal 8 karakter.">
        <Input id="pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </Field>
      <Field label="Ulangi password" htmlFor="pw2">
        <Input id="pw2" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
      </Field>
      {error && <ErrorBox error={{ message: error }} />}
      <Button type="submit" loading={loading} size="lg" className="w-full">
        Aktifkan dan Masuk
      </Button>
    </form>
  );
}
