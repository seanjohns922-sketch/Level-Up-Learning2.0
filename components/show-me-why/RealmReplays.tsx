"use client";

import type { CSSProperties, ReactNode } from "react";
import type { ReplayDirection, ReplayPlan } from "@/lib/show-me-why";
import { MeasurelandsScale } from "@/components/measurelands/MeasurelandsScale";
import styles from "./ShowMeWhy.module.css";
import { at, Caption, MUTED, TEAL, TONE, toneOf, YELLOW } from "./replay-kit";
import { useLessonLevel } from "@/lib/level1-look";

/**
 * The Level 2 and 3 Measurelands, Starpath, Statistica and Chance Hollow replays: clocks, turns, the
 * ruler, jugs, scale dials, angles with a right-angle corner, a "fits" pick, measure cards, the
 * calendar, the star map and the chance line. Everything is drawn where it ends and only animates in
 * (transform and opacity), so reduced motion shows the finished picture.
 */

type P<K extends ReplayPlan["kind"]> = { plan: Extract<ReplayPlan, { kind: K }> };
const INK = "#06201c";
const fmt = (n: number) => n.toLocaleString("en-AU");
/** A rotation that eases in from `from` degrees (CSS transform only). */
const spin = (to: number, from: number, delay: number): CSSProperties => ({ transform: `rotate(${to}deg)`, transformBox: "view-box", transformOrigin: "60px 60px", ["--spin-from" as string]: `${from}deg`, animationDelay: `${delay}ms` });

// ── Clock ───────────────────────────────────────────────────────────────────
const timeWords = (hour: number, minute: number) => `${hour}:${String(minute).padStart(2, "0")}`;
function ClockFace({ hour, minute, tone, delay }: { hour: number; minute: number; tone?: "right" | "picked"; delay: number }) {
  const minuteAngle = minute * 6, hourAngle = (hour % 12) * 30 + minute / 2;
  const colour = toneOf(tone);
  return (
    <svg viewBox="0 0 120 120" className="h-32 w-32" aria-hidden="true">
      <circle cx={60} cy={60} r={56} fill="#fff" stroke={tone ? colour : "rgba(255,255,255,0.6)"} strokeWidth={5} />
      {Array.from({ length: 12 }, (_, i) => { const a = ((i + 1) * 30 * Math.PI) / 180; return <text key={i} x={60 + 44 * Math.sin(a)} y={60 - 44 * Math.cos(a) + 5} textAnchor="middle" fontSize={13} fontWeight={900} fill={INK}>{i + 1}</text>; })}
      {Array.from({ length: 60 }, (_, i) => { const a = (i * 6 * Math.PI) / 180; const r1 = i % 5 ? 52 : 49; return <line key={i} x1={60 + r1 * Math.sin(a)} y1={60 - r1 * Math.cos(a)} x2={60 + 54 * Math.sin(a)} y2={60 - 54 * Math.cos(a)} stroke="#94a3b8" strokeWidth={i % 5 ? 1 : 2} />; })}
      <g className={styles.spin} style={{ ...spin(hourAngle, 0, delay), animationDuration: "1200ms" }}><line x1={60} y1={60} x2={60} y2={32} stroke={INK} strokeWidth={6} strokeLinecap="round" /></g>
      <g className={styles.spin} style={{ ...spin(minuteAngle, 0, delay), animationDuration: "1200ms" }}><line x1={60} y1={60} x2={60} y2={16} stroke={tone === "picked" ? TONE.picked : "#0f766e"} strokeWidth={4} strokeLinecap="round" /></g>
      <circle cx={60} cy={60} r={4} fill={INK} />
    </svg>
  );
}
export function ClockReplay({ plan }: P<"clock">) {
  return (
    <div className="flex flex-wrap items-end justify-center gap-5">
      {plan.clocks.map((clock, i) => (
        <div key={i} className={`${styles.fadeIn} flex flex-col items-center gap-1`} style={at(i * 300)}>
          <ClockFace hour={clock.hour} minute={clock.minute} tone={clock.tone} delay={300 + i * 300} />
          <span className="text-lg font-black" style={{ color: toneOf(clock.tone) }}>{clock.label}</span>
          {/* The digital time, unless the label above already says it. */}
          {clock.label === timeWords(clock.hour, clock.minute) ? null : <span className="text-xs font-bold" style={{ color: MUTED }}>{timeWords(clock.hour, clock.minute)}</span>}
        </div>
      ))}
    </div>
  );
}

// ── Turn ───────────────────────────────────────────────────────────────────
const START_ANGLE: Record<ReplayDirection, number> = { up: 0, right: 90, down: 180, left: 270 };
export function TurnReplay({ plan }: P<"turn">) {
  const start = START_ANGLE[plan.start], sweep = plan.quarters * 90 * (plan.clockwise ? 1 : -1);
  const point = (deg: number, r: number) => { const a = (deg * Math.PI) / 180; return [60 + r * Math.sin(a), 60 - r * Math.cos(a)]; };
  const arc = Array.from({ length: 31 }, (_, i) => point(start + (sweep * i) / 30, 40)).map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const words = ["", "quarter", "half", "three-quarter", "full"][plan.quarters];
  return (
    <>
      <svg viewBox="0 0 120 120" className="h-40 w-40" aria-hidden="true">
        <circle cx={60} cy={60} r={50} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={2} />
        <line x1={60} y1={60} x2={point(start, 50)[0]} y2={point(start, 50)[1]} stroke="rgba(255,255,255,0.55)" strokeWidth={4} strokeLinecap="round" />
        <path className={styles.fadeIn} style={at(300)} d={arc} fill="none" stroke={YELLOW} strokeWidth={5} strokeLinecap="round" />
        <g className={styles.spin} style={{ ...spin(start + sweep, start, 300), animationDuration: "1400ms" }}>
          <line x1={60} y1={60} x2={60} y2={10} stroke={TONE.right} strokeWidth={6} strokeLinecap="round" />
          <path d="M60 4 L68 16 L52 16 Z" fill={TONE.right} />
        </g>
        <circle cx={60} cy={60} r={5} fill="#fff" />
      </svg>
      <Caption label={plan.clockwise ? "clockwise" : "anticlockwise"} value={`${words} turn`} colour={TONE.right} delay={1700} />
    </>
  );
}

// ── Ruler ──────────────────────────────────────────────────────────────────
export function RulerReplay({ plan }: P<"ruler">) {
  const W = 680, L = 30, cm = (W - 2 * L) / plan.rulerCm, x = (c: number) => L + c * cm;
  const rows = plan.things.length;
  return (
    <svg viewBox={`0 0 ${W} ${rows * 40 + 70}`} className="w-full max-w-[52rem]" style={{ height: rows * 40 + 70 }} aria-hidden="true">
      {plan.things.map((thing, i) => {
        const y = 10 + i * 40, start = i === 0 && plan.wrongStart ? plan.wrongStart : 0;
        return (
          <g key={i}>
            {start ? <rect className={styles.fadeIn} x={x(start)} y={y} width={thing.lengthCm * cm} height={26} rx={8} fill="rgba(251,146,60,0.35)" stroke={TONE.picked} strokeDasharray="5 4" /> : null}
            <g className={styles.shift} style={{ ["--from-x" as string]: `${(start ? start : 2) * cm}px`, ["--from-y" as string]: "0px", animationDelay: `${300 + i * 500}ms`, animationDuration: "800ms" } as CSSProperties}>
              <rect x={x(0)} y={y} width={thing.lengthCm * cm} height={26} rx={8} fill={thing.tone ? toneOf(thing.tone) : TEAL} />
              <text x={x(0) + 8} y={y + 18} fontSize={14} fontWeight={900} fill={INK}>{thing.icon ? `${thing.icon} ` : ""}{thing.label}</text>
            </g>
            <text className={styles.pop} style={at(900 + i * 500)} x={x(thing.lengthCm) + 6} y={y + 19} fontSize={15} fontWeight={900} fill={toneOf(thing.tone)}>{fmt(thing.lengthCm)} cm</text>
          </g>
        );
      })}
      <rect x={L - 10} y={rows * 40 + 14} width={W - 2 * L + 20} height={44} rx={6} fill="#fde68a" />
      {Array.from({ length: plan.rulerCm * 2 + 1 }, (_, i) => <line key={i} x1={x(i / 2)} y1={rows * 40 + 14} x2={x(i / 2)} y2={rows * 40 + 14 + (i % 2 ? 9 : 16)} stroke={INK} strokeWidth={i % 2 ? 1 : 2} />)}
      {Array.from({ length: plan.rulerCm + 1 }, (_, c) => <text key={c} x={x(c)} y={rows * 40 + 50} textAnchor="middle" fontSize={12} fontWeight={c === 0 ? 900 : 700} fill={c === 0 ? "#b45309" : INK}>{c}</text>)}
    </svg>
  );
}

// ── Jug and scale dial ─────────────────────────────────────────────────────
export function JugReplay({ plan }: P<"jug">) {
  return (
    <div className="flex flex-wrap items-end justify-center gap-6">
      {plan.jugs.map((jug, i) => {
        const marks = Array.from({ length: Math.floor(jug.max / jug.step) + 1 }, (_, k) => k * jug.step);
        return (
          <div key={i} className="flex flex-col items-center gap-1">
            <div className="relative h-36 w-24 overflow-hidden rounded-b-2xl rounded-t-md border-4 bg-white/10" style={{ borderColor: jug.tone ? toneOf(jug.tone) : "rgba(255,255,255,0.7)" }}>
              <span className={`${styles.growY} absolute inset-x-0 bottom-0 block bg-sky-400/90`} style={{ ...at(300 + i * 500), height: `${(jug.value / jug.max) * 100}%` }} />
              {jug.minor ? Array.from({ length: Math.floor(jug.max / jug.minor) + 1 }, (_, k) => k * jug.minor!).filter((m) => m % jug.step !== 0).map((m) => <span key={`minor-${m}`} className="absolute left-0 block h-0.5 w-1.5 bg-white/80" style={{ bottom: `calc(${(m / jug.max) * 100}% - 1px)` }} />) : null}
              {marks.map((m) => <span key={m} className="absolute left-0 flex items-center gap-1" style={{ bottom: `calc(${(m / jug.max) * 100}% - 7px)` }}><span className="block h-0.5 w-3 bg-white" /><span className="text-[10px] font-black text-white">{fmt(m)}</span></span>)}
            </div>
            <span className={`${styles.pop} text-lg font-black`} style={{ ...at(900 + i * 500), color: toneOf(jug.tone) }}>{fmt(jug.value)} {jug.unit}</span>
            {jug.label ? <span className="text-xs font-bold" style={{ color: MUTED }}>{jug.label}</span> : null}
          </div>
        );
      })}
    </div>
  );
}

export function DialReplay({ plan }: P<"dial">) {
  return (
    <div className="flex flex-wrap items-end justify-center gap-5">
      {plan.dials.map((dial, i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          {dial.icon ? <span className={`${styles.dropIn} text-3xl`} style={at(i * 400)}>{dial.icon}</span> : null}
          {/* The task's own scale face, 228px inside its ring: its numbers stay 14px or more when a lesson screen is zoomed to fit (down to 0.75). Clipped, as the stage lets SVGs overflow. */}
          <div className="w-[236px] overflow-hidden rounded-[22px] border-4" style={{ borderColor: dial.tone ? toneOf(dial.tone) : "transparent" }}>
            <MeasurelandsScale
              value={dial.value}
              unit={dial.unit}
              max={dial.max}
              majorStep={dial.majorStep}
              minorStep={dial.minorStep}
              midStep={dial.midStep}
              clearMinorTicks={dial.clearMinorTicks}
              frame="face"
              swing
              clearNeedle
              needleClassName={styles.spin}
              needleStyle={{ ["--spin-from" as string]: "0deg", animationDelay: `${300 + i * 400}ms`, animationDuration: "1200ms" }}
            />
          </div>
          <span className={`${styles.pop} text-lg font-black`} style={{ ...at(1300 + i * 400), color: toneOf(dial.tone) }}>{fmt(dial.value)} {dial.unit}</span>
          {dial.label ? <span className="text-xs font-bold" style={{ color: MUTED }}>{dial.label}</span> : null}
        </div>
      ))}
    </div>
  );
}

// ── Angles and the right-angle corner ──────────────────────────────────────
const angleWord = (turn: number) => (turn === 90 ? "a right angle" : turn < 90 ? "smaller than a right angle" : "larger than a right angle");
export function AngleReplay({ plan }: P<"angle">) {
  return (
    <div className="flex flex-wrap items-end justify-center gap-6">
      {plan.angles.map((angle, i) => {
        // Both arms start at the centre, so straight and reflex turns stay inside the picture; the arc marks the turn.
        const a = (-angle.turn * Math.PI) / 180;
        const point = (r: number) => [60 + r * Math.cos(a), 60 + r * Math.sin(a)];
        const [x, y] = point(50), [ax, ay] = point(16);
        return (
          <div key={i} className={`${styles.fadeIn} flex flex-col items-center gap-1`} style={at(i * 500)}>
            <svg viewBox="0 0 120 120" className="h-28 w-28" aria-hidden="true">
              <path d={`M76 60 A16 16 0 ${angle.turn > 180 ? 1 : 0} 0 ${ax.toFixed(1)} ${ay.toFixed(1)}`} fill="none" stroke={YELLOW} strokeWidth={3} />
              <line x1={60} y1={60} x2={110} y2={60} stroke="#fff" strokeWidth={5} strokeLinecap="round" />
              <line x1={60} y1={60} x2={x} y2={y} stroke={angle.tone ? toneOf(angle.tone) : "#fff"} strokeWidth={5} strokeLinecap="round" />
              {plan.tester ? <g className={styles.dropIn} style={at(700 + i * 500)}><path d="M60 60 H90 V30 H60 Z" fill="rgba(253,230,138,0.35)" stroke={YELLOW} strokeWidth={3} /><path d="M60 50 H70 V60" fill="none" stroke={YELLOW} strokeWidth={2} /></g> : null}
            </svg>
            <span className="text-sm font-black" style={{ color: toneOf(angle.tone) }}>{angle.label ?? angleWord(angle.turn)}</span>
          </div>
        );
      })}
    </div>
  );
}

// ── Pick: the thing, and the choice that fits it ───────────────────────────
const Art = ({ icon, image, label }: { icon?: string; image?: string; label: string }) =>
  image ? <img src={image} alt="" className="h-14 w-14 object-contain" /> : icon ? <span className="text-4xl leading-none">{icon}</span> : <span className="grid h-14 min-w-14 place-items-center rounded-xl bg-white/90 px-2 text-center text-xs font-black leading-tight" style={{ color: INK }}>{label}</span>;
export function PickReplay({ plan }: P<"pick">) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <div className={`${styles.pop} flex flex-col items-center gap-1 rounded-2xl bg-white/10 px-4 py-2`}>
        <Art {...plan.subject} />
        {/* Without a picture the tile already shows the name. */}
        {plan.subject.icon || plan.subject.image ? <span className="text-base font-black text-white">{plan.subject.label}</span> : null}
      </div>
      <span className={`${styles.fadeIn} text-3xl font-black`} style={{ ...at(400), color: YELLOW }}>→</span>
      {plan.choices.map((choice, i) => (
        <div key={i} className={`${styles.slideIn} flex flex-col items-center gap-1 rounded-2xl border-[3px] px-3 py-2`} style={{ ...at(600 + i * 300), borderColor: choice.tone ? toneOf(choice.tone) : "rgba(255,255,255,0.25)", background: choice.tone === "right" ? "rgba(110,231,183,0.15)" : "rgba(255,255,255,0.05)", opacity: choice.tone ? 1 : 0.7 }}>
          {choice.icon || choice.image ? <Art {...choice} /> : null}
          <span className="max-w-[14rem] text-center text-base font-black" style={{ color: toneOf(choice.tone) }}>{choice.label}</span>
        </div>
      ))}
    </div>
  );
}

// ── Cards: things side by side, each with its measure ─────────────────────
export function CardsReplay({ plan }: P<"cards">) {
  return (
    <div className="grid w-full max-w-[60rem] auto-cols-fr grid-flow-col gap-6">
      {plan.cards.map((card, i) => (
        <div key={i} className={`${styles.dropIn} flex flex-col items-center gap-1 rounded-3xl border-4 px-6 py-4`} style={{ ...at(i * 400), borderColor: card.tone ? toneOf(card.tone) : "rgba(255,255,255,0.25)", background: card.tone === "right" ? "rgba(110,231,183,0.15)" : "rgba(255,255,255,0.06)" }}>
          {card.icon ? <span className="text-7xl leading-none">{card.icon}</span> : null}
          <span className="text-center text-3xl font-black text-white">{card.label}</span>
          <span className={`${styles.pop} font-[family-name:var(--font-display)] text-5xl font-black`} style={{ ...at(600 + i * 400), color: toneOf(card.tone) }}>{card.value}</span>
        </div>
      ))}
    </div>
  );
}

// ── Calendar ───────────────────────────────────────────────────────────────
const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export function CalendarReplay({ plan }: P<"calendar">) {
  const cells = Array.from({ length: plan.startWeekday + plan.days }, (_, i) => (i < plan.startWeekday ? null : i - plan.startWeekday + 1));
  const lo = Math.min(plan.from ?? 0, plan.to ?? 0), hi = Math.max(plan.from ?? 0, plan.to ?? 0);
  const counted = (d: number) => plan.from != null && plan.to != null && d > lo && d <= hi;
  const step = 160;
  return (
    <div className="flex flex-col items-center gap-1">
      {plan.title ? <span className="text-xs font-extrabold uppercase tracking-[0.14em]" style={{ color: MUTED }}>{plan.title}</span> : null}
      <div className="grid grid-cols-7 gap-1">
        {/* Monday first, as the calendar card draws it (startWeekday 0 is Monday), so a date sits under its real day. */}
        {(plan.dayNames ? DAY_NAMES : DAY_LETTERS).map((d, i) => {
          const named = plan.dayNames && plan.events.some((e) => e.tone === "right" && (plan.startWeekday + e.date - 1) % 7 === i);
          return <span key={i} className={`text-center font-black ${plan.dayNames ? "text-xs" : "text-[10px]"}`} style={{ color: named ? TONE.right : MUTED }}>{d}</span>;
        })}
        {cells.map((d, i) => {
          if (d == null) return <span key={i} />;
          const event = plan.events.find((e) => e.date === d);
          const isFrom = d === plan.from, n = counted(d) ? d - lo : 0;
          return (
            <span key={i} className="relative grid h-9 w-11 place-items-center rounded-lg text-sm font-black" style={{ background: event ? (event.tone === "right" ? TONE.right : event.tone === "picked" ? "#fdba74" : "rgba(253,230,138,0.85)") : isFrom ? TEAL : "rgba(255,255,255,0.9)", color: INK }}>
              {d}
              {n ? <span className={`${styles.pop} absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full px-0.5 text-[9px] font-black`} style={{ ...at(300 + n * step), background: YELLOW, color: INK }}>{n}</span> : null}
            </span>
          );
        })}
      </div>
      {plan.events.length ? <div className="flex flex-wrap justify-center gap-2">{plan.events.map((e) => <span key={e.date + e.label} className="text-xs font-black" style={{ color: e.tone ? toneOf(e.tone) : YELLOW }}>{e.date}: {e.label}</span>)}</div> : null}
    </div>
  );
}

// ── Star map ───────────────────────────────────────────────────────────────
const FACING: Record<"N" | "E" | "S" | "W", number> = { N: 0, E: 90, S: 180, W: 270 };
const MOVE: Record<ReplayDirection, [number, number]> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
export function MapReplay({ plan }: P<"map">) {
  // Level 2 place names are as big as the question map's (about 14 px on screen once the sheet is
  // zoomed to fit) and wrap onto two lines, on a map drawn wider to make room (L2-SP-J02).
  const levelTwo = useLessonLevel() === 2;
  // Level 2 squares are wide enough for a two-line name and a little shorter than wide, so the sheet still fits.
  const cw = levelTwo ? Math.min(110, Math.floor(880 / plan.cols)) : Math.min(64, Math.floor(560 / plan.cols));
  const ch = levelTwo ? Math.round(cw * 0.75) : cw;
  const cell = Math.min(cw, ch);
  const facings = plan.explorer ? (plan.explorer.turns ?? []).reduce<number[]>((acc, t) => [...acc, acc.at(-1)! + (t === "right" ? 90 : -90)], [FACING[plan.explorer.facing]]) : [];
  const path = plan.explorer && plan.moves ? plan.moves.reduce<{ r: number; c: number }[]>((acc, m) => { const last = acc.at(-1)!; return [...acc, { r: last.r + MOVE[m][0], c: last.c + MOVE[m][1] }]; }, [{ r: plan.explorer.r, c: plan.explorer.c }]) : [];
  const width = plan.cols * cw, height = plan.rows * ch;
  const map = (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width, height }} aria-hidden="true">
      {Array.from({ length: plan.rows * plan.cols }, (_, i) => <rect key={i} x={(i % plan.cols) * cw + 1} y={Math.floor(i / plan.cols) * ch + 1} width={cw - 2} height={ch - 2} rx={6} fill="rgba(255,255,255,0.1)" />)}
      {plan.landmarks.map((l, i) => (
        <g key={i} className={l.tone ? styles.pop : undefined} style={l.tone ? at(400) : undefined}>
          <rect x={l.c * cw + 3} y={l.r * ch + 3} width={cw - 6} height={ch - 6} rx={8} fill={l.tone === "right" ? "rgba(110,231,183,0.3)" : l.tone === "picked" ? "rgba(251,146,60,0.3)" : "rgba(196,181,253,0.25)"} stroke={l.tone ? toneOf(l.tone) : "transparent"} strokeWidth={3} />
          {levelTwo ? (
            <text x={l.c * cw + cw / 2} y={l.r * ch + 26} textAnchor="middle" fontSize={20} fill="#fff">{l.symbol ?? "★"}</text>
          ) : (
            <>
              <text x={l.c * cell + cell / 2} y={l.r * cell + cell / 2 - 2} textAnchor="middle" fontSize={16} fill="#fff">{l.symbol ?? "★"}</text>
              <text x={l.c * cell + cell / 2} y={l.r * cell + cell - 8} textAnchor="middle" fontSize={Math.max(7, Math.min(10, (cell - 6) / Math.max(4, l.label.length) * 1.6))} fontWeight={800} fill={l.tone ? toneOf(l.tone) : "#fff"}>{l.label}</text>
            </>
          )}
        </g>
      ))}
      {path.length > 1 ? <path className={styles.fadeIn} style={at(500)} d={`M${path.map((p) => `${p.c * cw + cw / 2} ${p.r * ch + ch / 2}`).join(" L")}`} fill="none" stroke={YELLOW} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" /> : null}
      {plan.explorer ? (
        <g transform={`translate(${plan.explorer.c * cw + cw / 2} ${plan.explorer.r * ch + ch / 2})`}>
          <circle r={cell / 3} fill={TEAL} />
          {/* Each facing in turn: earlier ones faint, the last one bright. */}
          {facings.map((deg, k) => <path key={k} className={styles.fadeIn} style={{ ...at(400 + k * 500), opacity: k === facings.length - 1 ? 1 : 0.3 }} transform={`rotate(${deg})`} d={`M0 ${-cell / 2.2} L${cell / 6} ${-cell / 6} L${-cell / 6} ${-cell / 6} Z`} fill={k === facings.length - 1 ? TONE.right : YELLOW} />)}
        </g>
      ) : null}
    </svg>
  );
  if (!levelTwo) return map;
  // The names are page text laid over each square, so a long one wraps instead of shrinking.
  return (
    <div className="relative" style={{ width, height }}>
      {map}
      {plan.landmarks.map((l, i) => (
        <span key={i} data-map-name aria-hidden="true" className={`absolute flex items-start justify-center px-1 text-center text-[19px] font-black leading-[1.05] tracking-tight [text-shadow:0_1px_2px_rgba(15,23,42,0.9)] ${l.tone ? styles.pop : ""}`}
          style={{ left: l.c * cw, top: l.r * ch + 30, width: cw, height: ch - 32, color: l.tone ? toneOf(l.tone) : "#fff", ...(l.tone ? at(400) : {}) }}>
          {l.label}
        </span>
      ))}
    </div>
  );
}

// ── Chance line ────────────────────────────────────────────────────────────
const STOPS = ["impossible", "unlikely", "even", "likely", "certain"] as const;
const STOP_LABEL: Record<(typeof STOPS)[number], string> = { impossible: "Impossible", unlikely: "Unlikely", even: "Even chance", likely: "Likely", certain: "Certain" };
const STOP_COLOUR: Record<(typeof STOPS)[number], string> = { impossible: "#f87171", unlikely: "#fbbf24", even: "#facc15", likely: "#a3e635", certain: "#4ade80" };
export function ChanceLineReplay({ plan }: P<"chanceLine">) {
  return (
    <div className="flex w-full max-w-[52rem] flex-col gap-2">
      <div className="grid grid-cols-5 gap-2">
        {STOPS.map((stop) => {
          const cards = plan.cards.filter((c) => c.stop === stop);
          return (
            <div key={stop} className="flex min-h-[5rem] flex-col items-center justify-end gap-1">
              {cards.map((card, i) => <span key={i} className={`${styles.dropIn} rounded-xl px-2 py-1 text-center text-xs font-black leading-tight`} style={{ ...at(500 + i * 300), background: card.tone === "picked" ? "#fdba74" : "#fff", color: INK, boxShadow: card.tone === "right" ? `0 0 0 3px ${TONE.right}` : undefined }}>{card.label}</span>)}
            </div>
          );
        })}
      </div>
      <div className="relative h-3 rounded-full" style={{ background: `linear-gradient(90deg, ${STOPS.map((s) => STOP_COLOUR[s]).join(", ")})` }} />
      <div className="grid grid-cols-5 gap-2">{STOPS.map((stop) => <span key={stop} className="text-center text-xs font-black" style={{ color: plan.cards.some((c) => c.stop === stop && c.tone === "right") ? TONE.right : MUTED }}>{STOP_LABEL[stop]}</span>)}</div>
    </div>
  );
}

/** Realm renderers, keyed by replay kind (ReplayStage merges them into its table). */
export const REALM_REPLAYS: { [K in "clock" | "turn" | "ruler" | "jug" | "dial" | "angle" | "pick" | "cards" | "calendar" | "map" | "chanceLine"]: (props: P<K>) => ReactNode } = {
  clock: ClockReplay, turn: TurnReplay, ruler: RulerReplay, jug: JugReplay, dial: DialReplay, angle: AngleReplay, pick: PickReplay, cards: CardsReplay, calendar: CalendarReplay, map: MapReplay, chanceLine: ChanceLineReplay,
};
