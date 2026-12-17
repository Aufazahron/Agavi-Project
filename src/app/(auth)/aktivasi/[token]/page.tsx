import { db } from "@/lib/db";
import { Card } from "@/components/ui";
import { ActivateForm } from "./form";

export const dynamic = "force-dynamic";

export default async function ActivatePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await db.inviteToken.findUnique({ where: { token }, include: { user: { select: { name: true, email: true, status: true } } } });
  const valid = invite && !invite.usedAt && invite.expiresAt > new Date() && invite.user.status !== "INACTIVE";
  return (
    <Card>
      {valid ? (
        <>
          <h1 className="text-2xl font-bold text-ink">Aktivasi Akun</h1>
          <p className="mt-1 text-sm text-muted">
            Halo {invite.user.name}. Buat password untuk akun <strong className="text-ink">{invite.user.email}</strong>.
          </p>
          <ActivateForm token={token} />
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold text-ink">Tautan tidak berlaku</h1>
          <p className="mt-2 text-sm text-muted">Tautan aktivasi sudah dipakai atau kedaluwarsa. Minta Admin AGAVI mengirim ulang undangan.</p>
          <a href="/login" className="mt-5 inline-block text-sm font-semibold text-brand hover:underline">
            Ke halaman masuk
          </a>
        </>
      )}
    </Card>
  );
}
