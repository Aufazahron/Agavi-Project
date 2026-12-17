"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Inbox, Loader2, Search, X, type LucideIcon } from "lucide-react";
import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

// ---------- Tombol ----------

type Variant = "primary" | "secondary" | "ghost" | "danger" | "soft";
type Size = "sm" | "md" | "lg";

const variantCls: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  secondary: "border border-line bg-white text-ink hover:bg-canvas",
  soft: "bg-neutral-soft text-ink hover:bg-line",
  ghost: "text-body hover:bg-neutral-soft",
  danger: "border border-danger/25 bg-white text-danger hover:bg-danger-soft",
};
const sizeCls: Record<Size, string> = { sm: "h-9 px-3 text-sm", md: "h-11 px-4 text-sm", lg: "h-12 px-5 text-base" };

export function buttonCls(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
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

export function Card({ className, children, title, action }: { className?: string; children: ReactNode; title?: ReactNode; action?: ReactNode }) {
  return (
    <section className={cx("min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-base font-semibold text-ink sm:text-lg">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="mb-5 sm:mb-7">
      {back && (
        <Link href={back.href} className="no-print mb-2 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-[28px] sm:leading-9">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function StatCard({ label, value, hint, accent = "brand", href }: { label: string; value: ReactNode; hint?: ReactNode; accent?: "brand" | "info" | "warn" | "danger"; href?: string }) {
  const bar = { brand: "bg-brand", info: "bg-info", warn: "bg-[#c9963f]", danger: "bg-danger" }[accent];
  const body = (
    <div className="flex h-full gap-3 rounded-2xl border border-line bg-panel p-4 transition-colors hover:border-brand/30 sm:p-5">
      <span className={cx("w-1 shrink-0 rounded-full", bar)} />
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted sm:text-sm">{label}</p>
        <p className="mt-1 text-xl font-bold text-ink sm:text-2xl xl:text-3xl">{value}</p>
        {hint && <p className="mt-1 truncate text-xs text-muted">{hint}</p>}
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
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
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap", toneCls[tone], className)}>{children}</span>;
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={cx("h-2.5 w-full overflow-hidden rounded-full bg-brand-soft", className)} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${v}%` }} />
    </div>
  );
}

// ---------- Form ----------

export function Field({ label, hint, error, children, required, htmlFor }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; required?: boolean; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-body">
        {label}
        {required && <span className="text-danger"> *</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && <p className="text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-line bg-white px-3.5 text-[15px] text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:bg-canvas disabled:text-muted";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx(inputCls, "h-11", className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, rows = 3, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} className={cx(inputCls, "py-2.5", className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cx(inputCls, "h-11 pr-8", className)} {...rest}>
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

/** Pilihan cepat (chip) untuk filter status. */
export function FilterChips<T extends string>({ value, onChange, options }: { value: T | ""; onChange: (v: T | "") => void; options: { value: T | ""; label: string }[] }) {
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {options.map((o) => (
        <button
          key={o.value || "all"}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            "h-9 shrink-0 rounded-full border px-3.5 text-sm font-medium transition-colors",
            value === o.value ? "border-brand bg-brand text-white" : "border-line bg-white text-body hover:border-brand/40",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Checkbox({ label, checked, onChange, description }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; description?: ReactNode }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-white p-3 hover:border-brand/40">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
      <span className="text-sm">
        <span className="font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-muted">{description}</span>}
      </span>
    </label>
  );
}

// ---------- Status halaman ----------

export function Loading({ label = "Memuat data..." }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
      <Loader2 className="h-5 w-5 animate-spin text-brand" /> {label}
    </div>
  );
}

export function ErrorBox({ error }: { error: { message: string } | null | undefined }) {
  if (!error) return null;
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-danger/20 bg-danger-soft p-4 text-sm text-danger">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error.message}
    </div>
  );
}

export function Empty({ title, children, icon: Icon = Inbox }: { title: string; children?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center">
      <Icon className="h-8 w-8 text-muted/60" />
      <p className="mt-3 font-semibold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Note({ title, children, tone = "green" }: { title?: string; children: ReactNode; tone?: "green" | "amber" | "blue" | "red" }) {
  const cls = { green: "border-brand/15 bg-brand-soft/60", amber: "border-warn/20 bg-warn-soft", blue: "border-info/15 bg-info-soft", red: "border-danger/20 bg-danger-soft" }[tone];
  return (
    <div className={cx("rounded-2xl border p-4 text-sm", cls)}>
      {title && <p className="mb-1 font-semibold text-ink">{title}</p>}
      <div className="text-body">{children}</div>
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={cx("flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-white shadow-xl sm:rounded-3xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-lg p-1.5 text-muted hover:bg-canvas">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div data-dialog-body className="flex-1 space-y-4 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-line px-5 py-4 sm:flex-row sm:justify-end">{footer}</div>}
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
      <div className="hidden overflow-hidden rounded-2xl border border-line bg-white lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-canvas/60 text-xs font-semibold tracking-wide text-muted uppercase">
            <tr>
              {columns.map((c) => (
                <th key={c.header} className={cx("px-4 py-3", c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={rowKey(r)} className={cx("align-middle", rowHref && "cursor-pointer hover:bg-canvas/60")} onClick={rowHref ? () => router.push(rowHref(r)) : undefined}>
                {columns.map((c) => (
                  <td key={c.header} className={cx("px-4 py-3", c.className)}>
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
            <div className="rounded-2xl border border-line bg-white p-4">
              <div className="font-semibold text-ink">{title.cell(r)}</div>
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                {rest.map((c) => (
                  <div key={c.header} className="min-w-0">
                    <dt className="text-xs text-muted">{c.header}</dt>
                    <dd className="mt-0.5 truncate">{c.cell(r)}</dd>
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
          <dt className="text-xs font-medium text-muted">{i.label}</dt>
          <dd className="mt-0.5 text-sm break-words text-ink">{i.value || "-"}</dd>
        </div>
      ))}
    </dl>
  );
}
