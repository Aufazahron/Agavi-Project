"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowUpRight, Inbox, Loader2, Search, X, type LucideIcon } from "lucide-react";
import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

// ---------- Tombol ----------

type Variant = "primary" | "secondary" | "ghost" | "danger" | "soft";
type Size = "sm" | "md" | "lg";

const variantCls: Record<Variant, string> = {
  primary: "bg-brand text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_1px_2px_rgb(20_46_37/0.2)] hover:bg-brand-dark",
  secondary: "border border-line-strong bg-white text-ink shadow-card hover:border-brand/35 hover:bg-canvas",
  soft: "bg-brand-soft text-brand-text hover:bg-[#d9ede1]",
  ghost: "text-body hover:bg-neutral-soft hover:text-ink",
  danger: "border border-danger/25 bg-white text-danger hover:bg-danger-soft",
};
const sizeCls: Record<Size, string> = { sm: "h-8 px-3 text-[13px]", md: "h-10 px-4 text-sm", lg: "h-11 px-5 text-[15px]" };

export function buttonCls(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition duration-150 select-none active:translate-y-px disabled:active:translate-y-0",
    "focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
    variantCls[variant],
    sizeCls[size],
    extra,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", icon: Icon, loading, className, type = "button", children, disabled, ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} className={buttonCls(variant, size, className)} {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden /> : null}
      {children}
    </button>
  );
});

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  icon: Icon,
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonCls(variant, size, className)}>
      {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden />}
      {children}
    </Link>
  );
}

// ---------- Kartu & judul ----------

export function Card({
  className,
  bodyClassName,
  children,
  title,
  action,
  icon: Icon,
}: {
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
  title?: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon;
}) {
  const header = title || action;
  return (
    <section className={cx("min-w-0 rounded-xl border border-line bg-panel shadow-card", className)}>
      {header && (
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
          {title && (
            <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-tight text-ink">
              {Icon && <Icon className="h-[18px] w-[18px] text-brand" aria-hidden />}
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      <div className={cx("p-4 sm:p-6", bodyClassName)}>{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="mb-6 sm:mb-8">
      {back && (
        <Link href={back.href} className={buttonCls("primary", "lg", "no-print group mb-5 max-w-full")}>
          <ArrowLeft className="h-4 w-4 shrink-0 transition group-hover:-translate-x-0.5" aria-hidden />
          <span className="truncate">Kembali ke {back.label}</span>
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-extrabold tracking-[-0.02em] text-ink sm:text-[32px]">{title}</h1>
          {subtitle && <p className="mt-1.5 text-[15px] text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

// ---------- Metrik ----------

const StatGroupCtx = createContext(false);

/** Panel metrik bersekat: beberapa StatCard dalam satu permukaan. */
export function StatGroup({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <StatGroupCtx.Provider value={true}>
      <div className={cx("grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line shadow-card xl:grid-cols-4", className)}>{children}</div>
    </StatGroupCtx.Provider>
  );
}

const statIcon: Record<Tone, string> = {
  green: "text-brand",
  amber: "text-warn",
  red: "text-danger",
  blue: "text-info",
  gray: "text-muted",
};

export function StatCard({ label, value, hint, href, icon: Icon, tone = "green" }: { label: string; value: ReactNode; hint?: ReactNode; href?: string; icon?: LucideIcon; tone?: Tone }) {
  const grouped = useContext(StatGroupCtx);
  const body = (
    <div
      className={cx(
        "relative flex h-full min-w-0 flex-col bg-panel p-4 transition-colors duration-150 sm:p-6",
        !grouped && "rounded-xl border border-line shadow-card",
        href && "group-hover:bg-[#fbfcfa]",
      )}
    >
      <div className="flex items-start gap-2 text-[13px] leading-snug font-semibold text-muted">
        {Icon && <Icon className={cx("mt-px h-4 w-4 shrink-0", statIcon[tone])} aria-hidden />}
        <span className="min-w-0 sm:truncate">{label}</span>
        {href && <ArrowUpRight className="ml-auto h-4 w-4 shrink-0 text-muted/0 transition group-hover:text-brand" aria-hidden />}
      </div>
      <p className={cx("mt-auto pt-3 text-[26px] leading-none font-extrabold tracking-[-0.02em] tabular-nums sm:text-[32px]", tone === "red" ? "text-danger" : "text-ink")}>{value}</p>
      {hint && <p className="mt-2.5 line-clamp-2 text-[13px] font-medium text-body">{hint}</p>}
    </div>
  );
  return href ? (
    <Link href={href} className="group block h-full focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none focus-visible:ring-inset">
      {body}
    </Link>
  ) : (
    body
  );
}

/** Judul section/aspek di dalam daftar checklist. */
export function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <h3 className="mt-6 mb-1 flex items-center gap-2.5 border-b border-line-strong pb-2.5 text-[15px] font-bold tracking-tight text-ink">
      <span className="h-3.5 w-1 rounded-full bg-brand" aria-hidden />
      {children}
    </h3>
  );
}

// ---------- Badge & progress ----------

export type Tone = "green" | "amber" | "red" | "gray" | "blue";
const toneCls: Record<Tone, string> = {
  green: "bg-brand-soft text-brand-text",
  amber: "bg-warn-soft text-warn",
  red: "bg-danger-soft text-danger",
  gray: "bg-neutral-soft text-body",
  blue: "bg-info-soft text-info",
};

export function Badge({ tone = "gray", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-semibold whitespace-nowrap", toneCls[tone], className)}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden />
      {children}
    </span>
  );
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={cx("h-2 w-full overflow-hidden rounded-full bg-neutral-soft", className)} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-brand transition-[width] duration-700 ease-out" style={{ width: `${v}%` }} />
    </div>
  );
}

export function ProgressRing({ value, size = 120, stroke = 10, dark, children }: { value: number; size?: number; stroke?: number; dark?: boolean; children?: ReactNode }) {
  const v = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={dark ? "stroke-white/12" : "stroke-neutral-soft"} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v / 100)}
          className={cx("transition-[stroke-dashoffset] duration-700 ease-out", dark ? "stroke-leaf" : "stroke-brand")}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children ?? <span className="text-2xl font-extrabold text-ink">{v}%</span>}</div>
    </div>
  );
}

// ---------- Form ----------

export function Field({ label, hint, error, children, required, htmlFor }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; required?: boolean; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[13px] font-semibold text-ink">
        {label}
        {required && <span className="ml-0.5 align-top text-xs text-danger">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && <p className="text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-line-strong bg-white px-3 text-sm text-ink shadow-card transition duration-150 placeholder:text-muted/60 hover:border-[#bccbc3] focus:border-brand focus:ring-[3px] focus:ring-brand/15 focus:outline-none disabled:bg-canvas disabled:text-muted";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx(inputCls, "h-10", className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, rows = 3, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} className={cx(inputCls, "py-2.5 leading-relaxed", className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cx(inputCls, "h-10 cursor-pointer pr-8", className)} {...rest}>
      {children}
    </select>
  );
});

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative w-full sm:max-w-sm">
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-9" type="search" />
    </div>
  );
}

/** Pilihan cepat untuk filter status (segmented control). */
export function FilterChips<T extends string>({ value, onChange, options }: { value: T | ""; onChange: (v: T | "") => void; options: { value: T | ""; label: string }[] }) {
  return (
    <div className="max-w-full">
      <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-lg bg-neutral-soft p-1">
        {options.map((o) => (
          <button
            key={o.value || "all"}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={value === o.value}
            className={cx(
              "h-8 shrink-0 rounded-md px-3 text-[13px] font-semibold whitespace-nowrap transition duration-150",
              value === o.value ? "bg-white text-ink shadow-[0_1px_2px_rgb(20_46_37/0.1),0_0_0_1px_rgb(20_46_37/0.04)]" : "text-muted hover:text-ink",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Checkbox({ label, checked, onChange, description }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; description?: ReactNode }) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start gap-3 rounded-lg border border-line-strong bg-white p-3 transition duration-150 hover:border-brand/40 has-checked:border-brand/50 has-checked:bg-brand-soft/50"
    >
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-brand" />
      <span className="text-sm">
        <span className="font-semibold text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-muted">{description}</span>}
      </span>
    </label>
  );
}

// ---------- Status halaman ----------

export function Loading({ label = "Memuat data..." }: { label?: string }) {
  return (
    <div className="flex animate-fade-in items-center justify-center gap-2.5 py-20 text-sm font-medium text-muted">
      <Loader2 className="h-4 w-4 animate-spin text-brand" />
      {label}
    </div>
  );
}

export function ErrorBox({ error }: { error: { message: string } | null | undefined }) {
  if (!error) return null;
  return (
    <div className="flex items-start gap-3 rounded-lg border border-danger/20 bg-danger-soft p-3.5 text-sm text-danger">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error.message}
    </div>
  );
}

export function Empty({ title, children, icon: Icon = Inbox, action, className }: { title: string; children?: ReactNode; icon?: LucideIcon; action?: ReactNode; className?: string }) {
  return (
    <div className={cx("flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-canvas/50 px-6 py-12 text-center sm:py-16", className)}>
      <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-white text-brand shadow-card">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-4 text-[15px] font-semibold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Note({ title, children, tone = "green" }: { title?: string; children?: ReactNode; tone?: "green" | "amber" | "blue" | "red" }) {
  const cls = {
    green: "border-brand/20 bg-brand-soft/70 before:bg-brand",
    amber: "border-warn/20 bg-warn-soft before:bg-warn",
    blue: "border-info/20 bg-info-soft before:bg-info",
    red: "border-danger/20 bg-danger-soft before:bg-danger",
  }[tone];
  return (
    <div className={cx("relative overflow-hidden rounded-lg border py-3.5 pr-4 pl-5 text-sm before:absolute before:inset-y-0 before:left-0 before:w-1", cls)}>
      {title && <p className={cx("font-semibold text-ink", children != null && "mb-1")}>{title}</p>}
      {children != null && <div className="text-body">{children}</div>}
    </div>
  );
}

// ---------- Dialog ----------

export function Dialog({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    // Fokus ke kolom isian pertama; bila tidak ada, ke tombol pertama di isi dialog.
    (ref.current?.querySelector<HTMLElement>("input:not([type=hidden]),textarea,select") ?? ref.current?.querySelector<HTMLElement>("[data-dialog-body] button"))?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-[#0d1f18]/50 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx("flex max-h-[92dvh] w-full animate-pop-in flex-col overflow-hidden rounded-t-2xl border border-line bg-white shadow-pop sm:rounded-xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <h2 className="text-[17px] font-bold tracking-tight text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-md p-1.5 text-muted transition hover:bg-neutral-soft hover:text-ink">
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>
        <div data-dialog-body className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {children}
        </div>
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-line bg-canvas px-5 py-3.5 sm:flex-row sm:justify-end sm:px-6">{footer}</div>}
      </div>
    </div>
  );
}

// ---------- Tabel responsif ----------

/** Tabel di layar lebar; di HP tiap baris tampil sebagai kartu. */
export function DataList<T>({
  rows,
  columns,
  rowKey,
  rowHref,
  empty,
}: {
  rows: T[];
  columns: { header: string; cell: (row: T) => ReactNode; className?: string; mobile?: "title" | "hide" | "meta" }[];
  rowKey: (row: T) => string;
  rowHref?: (row: T) => string;
  empty?: ReactNode;
}) {
  const router = useRouter();
  if (!rows.length) return <>{empty ?? <Empty title="Belum ada data" />}</>;
  return (
    <>
      <div className="hidden overflow-hidden rounded-xl border border-line bg-white shadow-card lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-canvas/80">
            <tr>
              {columns.map((c) => (
                <th key={c.header} className={cx("px-5 py-3 text-xs font-semibold text-muted", c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={rowKey(r)} className={cx("align-middle transition-colors duration-150", rowHref && "cursor-pointer hover:bg-brand-soft/35")} onClick={rowHref ? () => router.push(rowHref(r)) : undefined}>
                {columns.map((c) => (
                  <td key={c.header} className={cx("px-5 py-3.5 text-body", c.className)}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:hidden">
        {rows.map((r) => {
          const title = columns.find((c) => c.mobile === "title") ?? columns[0];
          const rest = columns.filter((c) => c !== title && c.mobile !== "hide");
          const inner = (
            <div className="rounded-xl border border-line bg-white p-4 shadow-card transition duration-150 hover:border-brand/30">
              <div className="font-semibold text-ink">{title.cell(r)}</div>
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-line pt-3 text-sm">
                {rest.map((c) => (
                  <div key={c.header} className="min-w-0">
                    <dt className="text-xs text-muted">{c.header}</dt>
                    <dd className="mt-0.5 min-w-0 break-words">{c.cell(r)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          );
          return <li key={rowKey(r)}>{rowHref ? <Link href={rowHref(r)}>{inner}</Link> : inner}</li>;
        })}
      </ul>
    </>
  );
}

export function KeyValue({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-xs font-semibold text-muted">{i.label}</dt>
          <dd className="mt-1 text-sm break-words text-ink">{i.value || "-"}</dd>
        </div>
      ))}
    </dl>
  );
}
