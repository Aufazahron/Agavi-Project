export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col bg-sidebar md:flex-row">
      <div className="flex flex-col justify-between px-6 pt-10 pb-6 text-white md:w-[44%] md:px-12 md:py-14">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-xl font-bold">A</span>
          <span className="leading-tight">
            <span className="block text-xl font-bold">AGAVI</span>
            <span className="block text-xs tracking-wide text-sidebar-text uppercase">Food Safety Platform</span>
          </span>
        </div>
        <div className="mt-8 hidden md:block">
          <h2 className="max-w-sm text-3xl leading-tight font-bold">Gap Analysis dan pendampingan dalam satu tempat.</h2>
          <p className="mt-4 max-w-sm text-sidebar-text">Isi checklist, kirim bukti, pantau progres, dan terima laporan dari konsultan AGAVI.</p>
        </div>
        <p className="mt-8 hidden text-xs text-sidebar-text md:block">Akun dibuat oleh Admin AGAVI setelah layanan disepakati.</p>
      </div>
      <div className="flex flex-1 items-start justify-center rounded-t-3xl bg-canvas px-4 py-8 md:items-center md:rounded-none md:px-10">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </main>
  );
}
