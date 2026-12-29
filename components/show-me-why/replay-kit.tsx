"use client";

import type { CSSProperties, ReactNode } from "react";
import type { Tone } from "@/lib/show-me-why";
import styles from "./ShowMeWhy.module.css";

/** Colours, timing and small pieces shared by every "Show me why" replay. */
export const TONE: Record<Tone | "plain", string> = { right: "#6ee7b7", picked: "#fb923c", plain: "#ffffff" };
export const TEAL = "#5eead4";
export const YELLOW = "#fde68a";
export const MUTED = "rgba(255,255,255,0.62)";
export const at = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });
export const toneOf = (tone?: Tone) => TONE[tone ?? "plain"];

/** A short caption over a part of the picture ("YOU MADE", "COUNT ON"). */
export function Caption({ label, value, colour = "#fff", delay = 0 }: { label: string; value?: ReactNode; colour?: string; delay?: number }) {
  return (
    <div className={`${styles.fadeIn} flex shrink-0 flex-col items-center text-center`} style={at(delay)}>
      <span className="text-xs font-extrabold uppercase tracking-[0.14em]" style={{ color: MUTED }}>{label}</span>
      {value != null ? <span className="font-[family-name:var(--font-display)] text-4xl font-black leading-tight" style={{ color: colour }}>{value}</span> : null}
    </div>
  );
}

export function Rows({ children, perRow }: { children: ReactNode[]; perRow: number }) {
  return <div className="grid justify-center gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(perRow, children.length || 1)}, auto)` }}>{children}</div>;
}

export const STEP_MS = (n: number) => Math.max(90, Math.min(280, 2600 / Math.max(1, n)));

/** A part-part-whole bar: the whole on top, its two parts below; the unknown is ringed green. */
export function PartWholeBar({ parts, unknown, delay = 0, className = "h-40 w-full max-w-[40rem]" }: { parts: [number, number]; unknown: "a" | "b" | "whole"; delay?: number; className?: string }) {
  const [a, b] = parts;
  const whole = a + b;
  const width = 560, aw = Math.min(width - 60, Math.max(60, (a / Math.max(whole, 1)) * width));
  const part = (x: number, w: number, value: number, fill: string, hidden: boolean, wait: number) => (
    <g className={styles.growX} style={at(delay + wait)}>
      <rect x={x} y={62} width={w - 4} height={48} rx={10} fill={fill} stroke={hidden ? TONE.right : "transparent"} strokeWidth="4" />
      <text x={x + (w - 4) / 2} y={94} textAnchor="middle" fontWeight={900} fontSize={24} fill="#06201c">{value}</text>
    </g>
  );
  return (
    <svg viewBox={`0 0 ${width} 120`} className={className} aria-hidden="true">
      <g className={styles.growX} style={at(delay)}>
        <rect x={0} y={4} width={width - 4} height={48} rx={10} fill="rgba(255,255,255,0.9)" stroke={unknown === "whole" ? TONE.right : "transparent"} strokeWidth="4" />
        <text x={width / 2} y={36} textAnchor="middle" fontWeight={900} fontSize={24} fill="#06201c">{whole}</text>
      </g>
      {part(0, aw, a, TEAL, unknown === "a", 600)}
      {part(aw, width - aw, b, YELLOW, unknown === "b", 1100)}
    </svg>
  );
}
