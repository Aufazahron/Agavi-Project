import Image from "next/image";

const CERTS = [
  { src: "bpom", alt: "Badan POM", w: 186, h: 169 },
  { src: "pirt", alt: "PIRT", w: 136, h: 145 },
  { src: "halal", alt: "Halal Indonesia", w: 90, h: 162 },
  { src: "sni", alt: "SNI", w: 192, h: 192 },
  { src: "slhs", alt: "SLHS", w: 192, h: 149 },
  { src: "haccp", alt: "HACCP", w: 132, h: 127 },
  { src: "fssc", alt: "FSSC 22000", w: 167, h: 110 },
  { src: "iso22000", alt: "ISO 22000", w: 192, h: 173 },
  { src: "cpkb", alt: "CPKB", w: 140, h: 172 },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col bg-sidebar md:flex-row">
      <div className="relative flex flex-col overflow-hidden px-6 pt-10 pb-6 text-white md:w-[44%] md:px-12 md:py-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)", backgroundSize: "22px 22px" }}
          aria-hidden
        />
        <Image
          src="/agavi-mark.png"
          alt=""
          width={520}
          height={520}
          className="pointer-events-none absolute -right-28 bottom-[-6rem] hidden opacity-[0.07] brightness-0 invert md:block"
          aria-hidden
        />

        <div className="relative flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white p-1.5 shadow-[0_2px_8px_rgb(0_0_0/0.25)]">
            <Image src="/agavi-mark.png" alt="" width={36} height={36} priority />
          </span>
          <span className="leading-tight">
            <span className="block text-xl font-extrabold tracking-[0.22em]">AGAVI</span>
            <span className="block text-xs text-sidebar-text">PT Agritama Sinergi Inovasi</span>
          </span>
        </div>

        <div className="relative my-auto hidden max-w-lg py-10 md:block">
          <span className="mb-5 block h-1 w-12 rounded-full bg-leaf" aria-hidden />
          <h2 className="text-[44px] leading-[1.1] font-extrabold tracking-[-0.02em]">Food Safety</h2>
          <p className="mt-3 text-[17px] font-medium text-sidebar-text">Gap Analysis dan Pendampingan Keamanan Pangan</p>

          <div className="mt-12 border-t border-white/10 pt-6">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-sidebar-text/80 uppercase">Layanan Sertifikasi</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-9 gap-y-7">
              {CERTS.map((c) => (
                <Image
                  key={c.src}
                  src={`/certs/${c.src}.png`}
                  alt={c.alt}
                  title={c.alt}
                  width={c.w}
                  height={c.h}
                  className="h-14 w-auto opacity-50 transition-opacity duration-200 hover:opacity-90"
                />
              ))}
            </div>
          </div>
        </div>

        <p className="relative hidden text-xs text-sidebar-text/70 md:block">© {new Date().getFullYear()} PT Agritama Sinergi Inovasi</p>
      </div>
      <div className="flex flex-1 items-start justify-center rounded-t-3xl bg-canvas px-4 py-8 md:items-center md:rounded-none md:px-10">
        <div className="w-full max-w-md animate-pop-in">{children}</div>
      </div>
    </main>
  );
}
