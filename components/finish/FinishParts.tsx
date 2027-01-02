"use client";

import type { ReactNode } from "react";
import { ArrowRight, Star, Zap, type LucideIcon } from "lucide-react";
import type { BankedXp } from "@/components/lesson/useBankedXp";
import styles from "./finish.module.css";

/** The ribbon above the title: "LESSON COMPLETE", "WEEK 2 UNLOCKED". */
export function FinishKicker({ children, icon: Icon }: { children: ReactNode; icon?: LucideIcon }) {
  return (
    <span className={styles.kicker}>
      {Icon ? <Icon className="h-4 w-4" strokeWidth={3} aria-hidden /> : null}
      {children}
    </span>
  );
}

export function FinishTitle({ children, size = "lg" }: { children: ReactNode; size?: "md" | "lg" | "xl" }) {
  const cls = size === "xl" ? "text-[64px] sm:text-[84px]" : size === "lg" ? "text-[48px] sm:text-[60px]" : "text-[36px] sm:text-[44px]";
  return <h1 className={`${styles.title} ${cls}`}>{children}</h1>;
}

export function FinishLine({ children, delay = 0.35 }: { children: ReactNode; delay?: number }) {
  return <p className={`${styles.rise} text-lg font-bold leading-snug text-[var(--ink)] sm:text-xl`} style={{ animationDelay: `${delay}s` }}>{children}</p>;
}

/** Three stars that land one by one; unearned stars stay as soft outlines (never empty-looking). */
export function FinishStars({ earned, size = 76, delay = 0.45 }: { earned: number; size?: number; delay?: number }) {
  return (
    <div className="flex items-end justify-center gap-2" role="img" aria-label={`${earned} of 3 stars`}>
      {[0, 1, 2].map((n) => {
        const on = n < earned;
        const s = n === 1 ? size * 1.22 : size;
        return (
          <Star
            key={n}
            className={on ? styles.star : styles.starOff}
            style={{ width: s, height: s, animationDelay: `${delay + n * 0.22}s`, marginBottom: n === 1 ? size * 0.18 : 0 }}
            fill={on ? "url(#finish-star-gold)" : "rgb(255 255 255 / 0.06)"}
            color={on ? "#ffe9a6" : "rgb(255 255 255 / 0.28)"}
            strokeWidth={1.4}
          />
        );
      })}
      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <linearGradient id="finish-star-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff3c4" />
            <stop offset="45%" stopColor="#ffd76a" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

/** A score medal: a gold (or warm amber, for not yet) ring with the percentage and the raw score. */
export function FinishMedal({ percent, score, total, tone = "win", size = 210 }: { percent: number; score?: number; total?: number; tone?: "win" | "notyet"; size?: number }) {
  const ring = tone === "win" ? "#ffd76a" : "#ffc46b";
  const r = 44, c = 2 * Math.PI * r;
  return (
    <div className={`${styles.medal} relative grid place-items-center`} style={{ width: size, height: size }}>
      <div className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle at 35% 30%, var(--medal-hi), var(--medal-lo) 70%)", boxShadow: `0 0 0 6px rgb(255 255 255 / 0.06), 0 0 60px ${tone === "win" ? "rgb(255 215 106 / 0.35)" : "rgb(255 196 107 / 0.22)"}, inset 0 4px 0 rgb(255 255 255 / 0.12)` }} />
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="7" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={ring} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(c * percent) / 100} ${c}`} style={{ filter: `drop-shadow(0 0 4px ${ring})` }} />
      </svg>
      <div className="absolute inset-0 overflow-hidden rounded-full" aria-hidden>
        <div className={`${styles.medalShine} absolute -inset-y-4 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent`} />
      </div>
      <div className="relative text-center">
        <div className="font-[family-name:var(--font-display)] font-black leading-none text-white" style={{ fontSize: size * 0.27 }}>{percent}%</div>
        {score !== undefined && total !== undefined ? (
          <div className="mt-1.5 font-[family-name:var(--font-display)] text-sm font-extrabold tracking-wide text-[var(--ink-dim)]">{score} of {total} right</div>
        ) : null}
      </div>
    </div>
  );
}

type ChipSize = "md" | "lg";

function RewardChip({ children, delay, size }: { children: ReactNode; delay: number; size: ChipSize }) {
  return (
    <span className={`${styles.reward} ${size === "lg" ? "text-3xl" : "text-xl"}`} style={{ animationDelay: `${delay}s` }}>
      <span className={`grid place-items-center rounded-full bg-[#2a1600] text-[#ffd76a] ${size === "lg" ? "h-12 w-12" : "h-9 w-9"}`}>
        <Zap className={size === "lg" ? "h-7 w-7" : "h-5 w-5"} fill="currentColor" aria-hidden />
      </span>
      {children}
    </span>
  );
}

/** The XP (or other reward) chip: a gold coin-pill that pops in after the stars. */
export function FinishReward({ amount, label = "XP", delay = 1.1, size = "md" }: { amount: number; label?: string; delay?: number; size?: ChipSize }) {
  return <RewardChip delay={delay} size={size}>+{amount.toLocaleString("en-AU")} {label}</RewardChip>;
}

/** The XP chip for what the save really banked (useBankedXp): "+40 XP", or "Saved · no new XP" when nothing new was banked. */
export function FinishXp({ xp, delay = 1.1, size = "md" }: { xp: Pick<BankedXp, "value" | "label">; delay?: number; size?: ChipSize }) {
  return <RewardChip delay={delay} size={size}>{xp.value.startsWith("+") ? `${xp.value} XP` : xp.label}</RewardChip>;
}

export type FinishStat = { label: string; value: string; accent?: boolean };

export function FinishStats({ stats, delay = 0.7 }: { stats: FinishStat[]; delay?: number }) {
  return (
    <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
      {stats.map((stat, i) => (
        <div key={stat.label} className={`${styles.glass} ${styles.rise} rounded-2xl px-4 py-3`} style={{ animationDelay: `${delay + i * 0.08}s` }}>
          <div className="font-[family-name:var(--font-display)] text-[11px] font-black uppercase tracking-[0.16em] text-[var(--ink-dim)]">{stat.label}</div>
          <div className={`mt-0.5 font-[family-name:var(--font-display)] text-[28px] font-black leading-tight ${stat.accent ? "text-[#ffd76a]" : "text-white"}`}>{stat.value}</div>
        </div>
      ))}
    </div>
  );
}

export function FinishPanel({ children, delay = 0.8, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  return <div className={`${styles.glass} ${styles.rise} rounded-3xl p-5 ${className}`} style={{ animationDelay: `${delay}s` }}>{children}</div>;
}

/** A gold heading inside a panel ("Coach tip"); written in sentence case, shown in capitals. */
export function FinishPanelTitle({ children, icon: Icon }: { children: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex items-center gap-2 font-[family-name:var(--font-display)] text-sm font-black uppercase tracking-[0.14em] text-[#ffd76a]">
      {Icon ? <Icon className="h-4 w-4" aria-hidden /> : null}
      {children}
    </div>
  );
}

/** A button: where it goes (`detail`), and `hint`, a keyboard key that does the same (games). */
export type FinishAction = { label: string; detail?: string; onClick: () => void; icon?: LucideIcon; hint?: string };

/**
 * One big way forward lit in the realm colour (it always says where it goes), then quieter choices. Juniors get a
 * taller button and at most one small choice beside it.
 */
export function FinishActions({ primary, secondary = [], band = "senior", delay = 1.3, disabled = false }: { primary: FinishAction; secondary?: FinishAction[]; band?: "junior" | "senior"; delay?: number; /** While a save is in flight. */ disabled?: boolean }) {
  const junior = band === "junior";
  const PrimaryIcon = primary.icon ?? ArrowRight;
  return (
    <div className={`${styles.rise} flex w-full flex-col gap-3 ${junior ? "items-center" : "sm:flex-row sm:flex-wrap sm:items-stretch"}`} style={{ animationDelay: `${delay}s` }}>
      <button
        type="button"
        onClick={primary.onClick}
        disabled={disabled}
        className={`${styles.primary} disabled:opacity-60 flex min-w-0 items-center justify-between gap-4 rounded-[24px] text-left ${junior ? "min-h-[96px] w-full max-w-[560px] pl-8 pr-4" : `min-h-[78px] flex-[2] pl-6 pr-3 ${secondary.length > 1 ? "sm:basis-full" : ""}`}`}
      >
        <span className="min-w-0">
          <span className={`block truncate font-[family-name:var(--font-display)] font-black leading-none ${junior ? "text-[34px]" : "text-[25px]"}`}>{primary.label}{primary.hint ? <kbd className="ml-2 align-middle text-sm opacity-80">{primary.hint}</kbd> : null}</span>
          {primary.detail ? <span className={`mt-1.5 block truncate font-extrabold leading-tight opacity-90 ${junior ? "text-lg" : "text-[15px]"}`}>{primary.detail}</span> : null}
        </span>
        <span className={`grid shrink-0 place-items-center rounded-2xl bg-[var(--btn-tile)] ${junior ? "h-[68px] w-[68px]" : "h-14 w-14"}`}>
          <PrimaryIcon className={junior ? "h-10 w-10" : "h-8 w-8"} strokeWidth={3} aria-hidden />
        </span>
      </button>
      {secondary.map((action) => {
        const Icon = action.icon;
        return (
          <button
            key={action.label}
            type="button"
            onClick={action.onClick}
            disabled={disabled}
            className={`${styles.secondary} disabled:opacity-60 flex items-center justify-center gap-2 rounded-2xl px-5 font-[family-name:var(--font-display)] font-extrabold ${junior ? "min-h-[60px] text-lg" : "min-h-[60px] flex-1 text-base sm:min-h-[78px]"}`}
          >
            {Icon ? <Icon className="h-5 w-5" aria-hidden /> : null}
            {action.label}
            {action.hint ? <kbd className="text-xs opacity-80">{action.hint}</kbd> : null}
          </button>
        );
      })}
    </div>
  );
}

/** The explorer on a lit stand, cheering. Pass the real avatar node (CanonicalStudentAvatar in the app). */
export function FinishExplorer({ children }: { children: ReactNode }) {
  return (
    <div className="relative grid place-items-end">
      <div className={styles.plinth} aria-hidden />
      <div className={`${styles.bounce} relative`}>{children}</div>
    </div>
  );
}
