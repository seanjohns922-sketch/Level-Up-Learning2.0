import { ArrowLeft, ArrowRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

/**
 * Shared building blocks for the platform owner console, in the adult brand:
 * Carbon and white with lime (#83E300) accents, uppercase Montserrat Black
 * headings and pill buttons. Pages compose these rather than restyling.
 */

// Button styles, for <button> and <Link> alike.
const BUTTON_BASE =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#83E300] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const BUTTON_VARIANTS = {
  primary: "bg-[#83E300] text-[#121314] hover:bg-[#74CC00]",
  secondary: "border-2 border-[#121314] bg-white text-[#121314] hover:bg-[#EEFBDB]",
  dark: "bg-[#121314] text-white hover:bg-black",
  danger: "bg-[#B42318] text-white hover:bg-[#912018]",
  dangerOutline: "border-2 border-[#B42318] bg-white text-[#B42318] hover:bg-[#FDECEA]",
} as const;
const BUTTON_SIZES = { sm: "h-8 px-3.5 text-xs", md: "h-10 px-5 text-sm" } as const;

export type AdminButtonVariant = keyof typeof BUTTON_VARIANTS;

export function adminButton(variant: AdminButtonVariant = "primary", size: keyof typeof BUTTON_SIZES = "md") {
  return `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]}`;
}

// Form controls.
export const ADMIN_LABEL = "text-sm font-bold text-[#121314]";
/** An input or select with no outer margin, for use outside a label. */
export const ADMIN_CONTROL =
  "h-11 w-full rounded-xl border border-[#C9CCC6] bg-white px-3 text-sm font-normal text-[#121314] outline-none transition placeholder:text-[#858585] focus:border-[#121314] focus:ring-2 focus:ring-[#83E300]/50";
/** An input or select under its label text. */
export const ADMIN_INPUT = `mt-2 ${ADMIN_CONTROL}`;
export const ADMIN_TEXTAREA =
  "mt-2 w-full rounded-xl border border-[#C9CCC6] bg-white p-3 text-sm font-normal text-[#121314] outline-none transition placeholder:text-[#858585] focus:border-[#121314] focus:ring-2 focus:ring-[#83E300]/50";
export const ADMIN_HINT = "mt-1 block text-xs font-normal text-[#5A5E63]";
export const ADMIN_ERROR = "rounded-xl border border-[#D92D20] bg-white px-4 py-3 text-sm font-bold text-[#B42318]";
export const ADMIN_SUCCESS = "rounded-xl border border-[#83E300] bg-[#EEFBDB] px-4 py-3 text-sm font-bold text-[#3D6600]";

/** Small uppercase label above a heading or figure. */
export const ADMIN_KICKER = "text-[11px] font-black uppercase tracking-[0.18em] text-[#3D6600]";

export function AdminPageHeading({
  eyebrow,
  title,
  detail,
  action,
  media,
}: {
  eyebrow: string;
  title: string;
  detail?: string;
  action?: ReactNode;
  media?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="flex min-w-0 items-start gap-4">
        {media}
        <div className="min-w-0">
          <p className={ADMIN_KICKER}>{eyebrow}</p>
          <h1 className="mt-2 font-display text-3xl font-black uppercase leading-none tracking-tight text-[#121314] md:text-[34px]">{title}</h1>
          {detail ? <p className="mt-3 max-w-3xl text-sm leading-6 text-[#5A5E63]">{detail}</p> : null}
        </div>
      </div>
      {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function AdminBackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="mb-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#3D6600] hover:underline">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {label}
    </Link>
  );
}

/** A white card with an uppercase title and an optional link or control on the right. */
export function AdminCard({
  title,
  detail,
  action,
  children,
  className = "",
  bodyClassName = "px-5 pb-5",
}: {
  title?: ReactNode;
  detail?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`flex flex-col overflow-hidden rounded-2xl border border-[#E3E5E0] bg-white ${className}`}>
      {title ? (
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-black uppercase tracking-[0.04em] text-[#121314]">{title}</h2>
            {detail ? <p className="mt-1 text-sm text-[#5A5E63]">{detail}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      <div className={`flex-1 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

/** "View all →" style link for a card header. */
export function AdminCardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-xs font-black text-[#3D6600] hover:underline">
      {children}
      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </Link>
  );
}

/** One figure on a white card. "warning" outlines the card amber. Icons are
 * accepted for older callers but not drawn, so the numbers lead. */
export function Metric({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: number | string;
  detail?: string;
  icon?: LucideIcon;
  tone?: "emerald" | "blue" | "amber" | "violet" | "warning";
}) {
  const warning = tone === "warning";
  return (
    <div className={`rounded-2xl border bg-white p-5 ${warning ? "border-[#E5A000]" : "border-[#E3E5E0]"}`}>
      <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#858585]">{label}</p>
      <p className="mt-2 truncate font-display text-3xl font-black tabular-nums tracking-tight text-[#121314]">{value}</p>
      {detail ? <p className={`mt-1 text-xs ${warning ? "font-bold text-[#7A4D00]" : "text-[#5A5E63]"}`}>{detail}</p> : null}
    </div>
  );
}

export type KpiItem = { label: string; value: number | string; detail?: string; positive?: boolean };

/** The black "at a glance" band: the few numbers that matter most on a page. */
export function KpiBand({ items, label }: { items: KpiItem[]; label: string }) {
  return (
    <section
      aria-label={label}
      className="grid gap-px overflow-hidden rounded-2xl bg-[#2A2C2E] text-white sm:grid-cols-2 lg:[grid-template-columns:repeat(var(--kpi-count),minmax(0,1fr))]"
      style={{ "--kpi-count": items.length } as CSSProperties}
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-0 bg-[#121314] px-5 py-5 xl:px-6">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/55">{item.label}</p>
          <p className="mt-2 truncate font-display text-3xl font-black tabular-nums leading-none tracking-tight xl:text-4xl">{item.value}</p>
          {item.detail ? <p className={`mt-2 text-xs font-semibold ${item.positive ? "text-[#83E300]" : "text-white/60"}`}>{item.detail}</p> : null}
        </div>
      ))}
    </section>
  );
}

/** A figure that will exist once a feature is switched on. Never shows a number. */
export function FutureMetric({ label, detail = "Not connected yet" }: { label: string; detail?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#C9CCC6] bg-[#FAFBF8] p-4">
      <p className="text-sm font-bold text-[#121314]">{label}</p>
      <p className="mt-1 text-[10px] font-black uppercase tracking-[0.14em] text-[#858585]">{detail}</p>
    </div>
  );
}

const CHIP_TONES = {
  good: "bg-[#EEFBDB] text-[#3D6600]",
  dark: "bg-[#121314] text-[#83E300]",
  neutral: "bg-[#F1F2EE] text-[#5A5E63]",
  warn: "border border-[#E5A000] bg-white text-[#7A4D00]",
  alert: "border border-[#D92D20] bg-white text-[#B42318]",
} as const;

export type ChipTone = keyof typeof CHIP_TONES;

export function Chip({ tone = "neutral", children }: { tone?: ChipTone; children: ReactNode }) {
  return (
    <span className={`inline-flex w-fit items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.08em] ${CHIP_TONES[tone]}`}>
      {children}
    </span>
  );
}

/** Tone for a school or licence status: active, trial, paused or archived. */
export function statusTone(status: string): ChipTone {
  if (status === "active") return "good";
  if (status === "trial") return "dark";
  if (status === "paused") return "warn";
  return "neutral";
}

export function StatusChip({ status }: { status: string }) {
  return <Chip tone={statusTone(status)}>{status.replaceAll("_", " ")}</Chip>;
}

/** A thin progress bar; turns amber at the warning threshold. */
export function Meter({ percent, warnAt, label }: { percent: number; warnAt?: number; label?: string }) {
  const width = Math.max(0, Math.min(100, percent));
  const warn = warnAt !== undefined && percent >= warnAt;
  return (
    <span
      className="block h-1.5 overflow-hidden rounded-full bg-[#ECEDE9]"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span className={`block h-full rounded-full ${warn ? "bg-[#E5A000]" : "bg-[#83E300]"}`} style={{ width: `${width}%` }} />
    </span>
  );
}

/** A coloured box for a notice inside a page: "warn" for problems, "info" for context. */
export function AdminNotice({ tone = "info", title, children }: { tone?: "info" | "warn"; title: string; children?: ReactNode }) {
  return (
    <section className={`rounded-2xl border border-[#E3E5E0] border-l-4 bg-white p-5 text-sm ${tone === "warn" ? "border-l-[#E5A000]" : "border-l-[#121314]"}`}>
      <p className="font-black text-[#121314]">{title}</p>
      {children ? <div className="mt-1 leading-6 text-[#5A5E63]">{children}</div> : null}
    </section>
  );
}

export function AdminEmpty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-10 text-center text-sm text-[#5A5E63]">{children}</p>;
}

// Tables.
export const ADMIN_TD = "px-5 py-3.5 align-middle";

/**
 * A white card holding a scrollable table. `minWidthClass` keeps columns
 * readable on narrow screens (they scroll rather than squash).
 */
export function AdminTable({
  columns,
  minWidthClass = "min-w-[900px]",
  empty,
  isEmpty,
  header,
  footer,
  children,
}: {
  columns: ReadonlyArray<string>;
  minWidthClass?: string;
  empty?: ReactNode;
  isEmpty?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E3E5E0] bg-white">
      {header}
      <div className="overflow-x-auto">
        <table className={`w-full text-left text-sm text-[#121314] ${minWidthClass}`}>
          <thead>
            <tr className="border-b border-[#E3E5E0] bg-[#FAFBF8]">
              {columns.map((column, index) => (
                <th key={`${column}-${index}`} scope="col" className="px-5 py-3 text-[10px] font-black uppercase tracking-[0.14em] text-[#858585]">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F2EE]">
            {children}
            {isEmpty ? (
              <tr>
                <td colSpan={columns.length}><AdminEmpty>{empty}</AdminEmpty></td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}

/** Header strip for an AdminTable: title on the left, controls on the right. */
export function AdminTableHeader({ title, detail, children }: { title: ReactNode; detail?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-[#E3E5E0] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <h2 className="font-display text-[15px] font-black uppercase tracking-[0.04em] text-[#121314]">{title}</h2>
        {detail ? <p className="mt-1 text-sm text-[#5A5E63]">{detail}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}

/** Pill links for switching a server-rendered view (sort or filter in the URL). */
export function AdminFilterLinks<T extends string>({
  options,
  current,
  href,
  label,
}: {
  options: ReadonlyArray<readonly [T, string]>;
  current: T;
  href: (value: T) => string;
  label: string;
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([value, text]) => (
        <Link
          key={value}
          href={href(value)}
          aria-current={value === current ? "page" : undefined}
          className={`rounded-full border-2 border-[#121314] px-3.5 py-1.5 text-xs font-black ${value === current ? "bg-[#121314] text-[#83E300]" : "bg-white text-[#121314] hover:bg-[#EEFBDB]"}`}
        >
          {text}
        </Link>
      ))}
    </nav>
  );
}
