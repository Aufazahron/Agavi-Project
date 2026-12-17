"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, ErrorBox, Field, Input } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await authClient.signIn.email({ email: email.trim().toLowerCase(), password });
    setLoading(false);
    if (error) {
      setError(error.status === 429 ? "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi." : "Email atau password salah, atau akun belum diaktivasi.");
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <Card className="shadow-raise" bodyClassName="p-6 sm:p-8">
      <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-ink">Masuk</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label="Email" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <ErrorBox error={{ message: error }} />}
        <Button type="submit" loading={loading} className="w-full" size="lg">
          Masuk
        </Button>
      </form>
      <p className="mt-5 text-xs text-muted">Lupa password? Hubungi Admin AGAVI.</p>
    </Card>
  );
}
