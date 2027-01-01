"use client";

import { Component, type CSSProperties, type ReactNode } from "react";
import GroundObjectToken from "@/components/ground/GroundObjectToken";
import { RepeatingPatternToken } from "@/components/number-nexus/RepeatingPatternVisual";
import { PositionObjectVisual } from "@/components/starpath/StarpathPositionCards";
import type { Year1PatternToken } from "@/data/activities/year1/practice-task";
import type { ReplayKind, ReplayPlan, ReplayThing, Tone } from "@/lib/show-me-why";
import styles from "./ShowMeWhy.module.css";
import { NUMBER_REPLAYS } from "./NumberReplays";
import { REALM_REPLAYS } from "./RealmReplays";
import { moneyPieceFor, realMoneyStyle } from "@/lib/money-pieces";
import { moneyText } from "@/lib/show-me-why";
import { at, Caption, MUTED, PartWholeBar, Rows, STEP_MS, TEAL, TONE, toneOf, YELLOW } from "./replay-kit";

/**
 * Draws a "Show me why" replay. Each replay kind has one renderer in REPLAYS;
 * a new kind must add its renderer here (the type below will not compile until it does).
 * Remount the stage (change its key) to play it again.
 */

function CountReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "count" }> }) {
  const step = STEP_MS(plan.total);
  return (
    <>
      {plan.picked != null && plan.picked !== plan.total ? <Caption label="You said" value={plan.picked} colour={TONE.picked} /> : null}
      <Rows perRow={plan.total > 10 ? 10 : 5}>
        {Array.from({ length: plan.total }, (_, i) => (
          <span key={i} className={`${styles.pop} flex flex-col items-center`} style={at(i * step)}>
            <GroundObjectToken objectType={plan.token} size="sm" />
            <span className="text-xs font-black text-white">{i + 1}</span>
          </span>
        ))}
      </Rows>
      <Caption label="There are" value={plan.total} colour={TONE.right} delay={plan.total * step} />
    </>
  );
}

function TenFrameReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "tenFrame" }> }) {
  const whole = plan.start + plan.add;
  const frames = Math.max(1, Math.ceil(whole / 10));
  const step = STEP_MS(whole);
  return (
    <>
      {plan.made != null ? <Caption label="You made" value={plan.made} colour={TONE.picked} /> : null}
      <div className="flex gap-3">
        {Array.from({ length: frames }, (_, f) => (
          <div key={f} className="grid grid-cols-5 gap-1 rounded-xl bg-teal-700 p-1.5">
            {Array.from({ length: 10 }, (_, c) => {
              const i = f * 10 + c;
              const filled = i < whole;
              return (
                <span key={c} className="grid h-10 w-10 place-items-center rounded-lg bg-white/90">
                  {filled ? <span className={styles.pop} style={at((i < plan.start ? i : i + 2) * step)}><span className="block h-7 w-7 rounded-full border-[3px]" style={{ background: i < plan.start ? TEAL : YELLOW, borderColor: i < plan.start ? "#0f766e" : "#ca8a04" }} /></span> : null}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <Caption label={plan.start ? `${plan.start} and ${plan.add}` : "Fill"} value={`make ${whole}`} colour={TONE.right} delay={(whole + 2) * step} />
    </>
  );
}

function CompareGroupsReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "compareGroups" }> }) {
  const max = Math.max(...plan.groups.map((g) => g.value), 1);
  const step = STEP_MS(max);
  if (plan.groups.length === 2) {
    const [a, b] = plan.groups;
    const pairs = Math.min(a.value, b.value);
    return (
      <div className="flex flex-col gap-2">
        {[a, b].map((g, row) => (
          <div key={row} className="flex items-center gap-3">
            <span className="w-24 text-right text-sm font-black" style={{ color: toneOf(g.tone) }}>{g.label}</span>
            <div className="flex gap-1.5">
              {Array.from({ length: g.value }, (_, i) => (
                <span key={i} className={`${styles.pop} rounded-xl`} style={{ ...at(i * step + row * 120), boxShadow: i >= pairs ? `0 0 0 3px ${TONE.picked}` : undefined }}>
                  <GroundObjectToken objectType={g.token ?? "dots"} size="sm" />
                </span>
              ))}
            </div>
          </div>
        ))}
        <p className={`${styles.fadeIn} pl-28 text-sm font-bold`} style={{ ...at(max * step + 300), color: MUTED }}>
          {pairs} pairs{a.value === b.value ? ". Every one has a partner." : `, ${Math.abs(a.value - b.value)} with no partner.`}
        </p>
      </div>
    );
  }
  return (
    <div className="flex items-end gap-6">
      {plan.groups.map((g, gi) => (
        <div key={gi} className="flex flex-col items-center gap-1">
          <Rows perRow={Math.min(5, Math.max(2, Math.ceil(Math.sqrt(max))))}>
            {Array.from({ length: g.value }, (_, i) => <span key={i} className={styles.pop} style={at(gi * 500 + i * step)}><GroundObjectToken objectType={g.token ?? "dots"} size="sm" /></span>)}
          </Rows>
          <span className={`${styles.pop} rounded-full px-3 py-0.5 text-xl font-black`} style={{ ...at(gi * 500 + g.value * step), color: toneOf(g.tone), border: `2px solid ${toneOf(g.tone)}` }}>{g.label}</span>
        </div>
      ))}
    </div>
  );
}

function HopReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "hop" }> }) {
  const step = plan.step || 1;
  const hops = Math.max(0, Math.round((plan.to - plan.from) / step));
  const points = Array.from({ length: Math.min(hops, 24) + 1 }, (_, i) => plan.from + i * step);
  const lo = Math.min(...points), hi = Math.max(...points);
  const track = Math.abs(step) === 1 || hi - lo > 24 ? points.slice().sort((x, y) => x - y) : Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const w = 48, gap = 6, width = track.length * (w + gap);
  const x = (n: number) => track.indexOf(n) * (w + gap) + w / 2;
  const hopMs = Math.max(220, Math.min(450, 3000 / Math.max(1, hops)));
  return (
    <svg viewBox={`0 -60 ${width} 130`} className="h-44 w-full max-w-[52rem]" aria-hidden="true">
      {points.slice(1).map((n, i) => {
        const x1 = x(points[i]), x2 = x(n);
        return <path key={n} pathLength={1} className={styles.draw} style={at(400 + i * hopMs)} d={`M${x1} 0 Q${(x1 + x2) / 2} ${-Math.min(56, 18 + Math.abs(x2 - x1) / 3)} ${x2} 0`} fill="none" stroke={YELLOW} strokeWidth="4" strokeLinecap="round" />;
      })}
      {track.map((n) => {
        const tone: Tone | undefined = n === plan.land || (plan.land == null && n === plan.to) ? "right" : n === plan.picked ? "picked" : undefined;
        const visited = points.indexOf(n);
        return (
          <g key={n} transform={`translate(${x(n) - w / 2} 8)`}>
            <rect width={w} height={44} rx={10} fill={tone ? toneOf(tone) : "rgba(255,255,255,0.92)"} stroke={visited >= 0 ? YELLOW : "transparent"} strokeWidth="3" />
            <text x={w / 2} y={30} textAnchor="middle" fontWeight={900} fontSize={20} fill="#06201c">{n}</text>
            {visited > 0 ? <circle className={styles.pop} style={at(400 + visited * hopMs)} cx={w / 2} cy={-8} r={7} fill={YELLOW} /> : null}
          </g>
        );
      })}
      <circle className={styles.pop} cx={x(plan.from)} cy={0} r={9} fill={TEAL} stroke="#0f766e" strokeWidth="3" />
    </svg>
  );
}

function ActOutReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "actOut" }> }) {
  const count = plan.op === "add" ? plan.start + plan.change : plan.start;
  const step = STEP_MS(count);
  const result = plan.op === "add" ? plan.start + plan.change : plan.start - plan.change;
  return (
    <>
      <Caption label="Start" value={plan.start} />
      <Rows perRow={10}>
        {Array.from({ length: count }, (_, i) => {
          const changed = plan.op === "add" ? i >= plan.start : i >= plan.start - plan.change;
          const cls = plan.op === "add" ? (changed ? styles.slideIn : styles.pop) : changed ? styles.leave : styles.pop;
          return <span key={i} className={`${cls} rounded-xl`} style={{ ...at(plan.op === "add" && changed ? 900 + (i - plan.start) * step : plan.op === "take" && changed ? 1200 + (i - plan.start + plan.change) * step : i * 60), boxShadow: changed ? `0 0 0 3px ${plan.op === "add" ? YELLOW : TONE.picked}` : undefined }}><GroundObjectToken objectType={plan.token} size="sm" /></span>;
        })}
      </Rows>
      <Caption label={plan.op === "add" ? `${plan.change} more` : `Take away ${plan.change}`} value={`= ${result}`} colour={TONE.right} delay={1500 + plan.change * step} />
    </>
  );
}

function ShareReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "share" }> }) {
  const per = plan.total / plan.groups;
  const step = STEP_MS(plan.total);
  return (
    <div className="flex flex-wrap items-start justify-center gap-3">
      {Array.from({ length: plan.groups }, (_, g) => (
        <div key={g} className="flex flex-col items-center gap-1">
          <div className="grid min-h-16 min-w-20 grid-cols-3 place-items-center gap-1 rounded-2xl border-2 border-dashed border-white/40 p-2">
            {Array.from({ length: per }, (_, k) => {
              const order = plan.mode === "deal" ? k * plan.groups + g : g * per + k;
              return <span key={k} className={styles.dropIn} style={at(order * step)}><GroundObjectToken objectType={plan.token} size="sm" /></span>;
            })}
          </div>
          <span className={`${styles.pop} text-lg font-black`} style={{ ...at(plan.total * step + g * 150), color: plan.mode === "groups" ? YELLOW : TONE.right }}>{plan.mode === "groups" ? (g + 1) * per : per}</span>
        </div>
      ))}
    </div>
  );
}

const GROUND_PATTERN_TOKEN: Record<string, string> = { robot: "robots", crystal: "crystals", star: "stars", gem: "gems", planet: "planets", rocket: "rockets", coin: "futuristic_coins", orb: "energy_orbs", block: "blocks" };
function PatternReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "pattern" }> }) {
  const chunks = Math.ceil(plan.sequence.length / plan.unit);
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {Array.from({ length: chunks }, (_, c) => (
        <div key={c} className={`${styles.pop} flex gap-1.5 rounded-2xl border-[3px] p-1.5`} style={{ ...at(c * 700), borderColor: YELLOW }}>
          {plan.sequence.slice(c * plan.unit, (c + 1) * plan.unit).map((token, i) => (
            <span key={i} className={styles.pop} style={at(c * 700 + i * 180)}>
              {plan.tokens === "level1" ? <RepeatingPatternToken token={token as Year1PatternToken} size="sm" /> : <GroundObjectToken objectType={GROUND_PATTERN_TOKEN[token] ?? token} size="md" />}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

function BlocksReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "blocks" }> }) {
  const n = plan.tens * 10 + plan.ones;
  return (
    <>
      <div className="flex flex-col items-center">
        <span className="font-[family-name:var(--font-display)] text-6xl font-black leading-none"><span style={{ color: TEAL }}>{plan.tens}</span><span style={{ color: YELLOW }}>{plan.ones}</span></span>
        <span className="mt-1 text-sm font-bold" style={{ color: MUTED }}>first digit = tens</span>
      </div>
      <div className="flex items-end gap-4 rounded-2xl bg-white/[0.06] px-4 py-2">
        <div className="flex flex-col items-center gap-1">
          <span className="text-xs font-extrabold uppercase tracking-[0.14em]" style={{ color: TEAL }}>Tens</span>
          <div className="flex items-end gap-1.5">
            {Array.from({ length: plan.tens }, (_, t) => (
              <div key={t} className={`${styles.dropIn} flex flex-col items-center`} style={at(t * 380)}>
                <div className="flex flex-col gap-px rounded-sm border-2 border-teal-700 bg-teal-300 p-px">{Array.from({ length: 10 }, (_, k) => <span key={k} className="block h-2.5 w-5 bg-teal-200" />)}</div>
                <span className="text-xs font-black text-white">{(t + 1) * 10}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="text-xs font-extrabold uppercase tracking-[0.14em]" style={{ color: YELLOW }}>Ones</span>
          <div className="grid grid-cols-3 gap-1">
            {Array.from({ length: plan.ones }, (_, o) => <span key={o} className={`${styles.pop} block h-5 w-5 rounded-sm border-2 border-amber-600 bg-amber-200`} style={at(plan.tens * 380 + 200 + o * 220)} />)}
          </div>
        </div>
      </div>
      <Caption label="Makes" value={n} colour={TONE.right} delay={plan.tens * 380 + plan.ones * 220 + 400} />
    </>
  );
}

function BarReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "bar" }> }) {
  return <PartWholeBar parts={plan.parts} unknown={plan.unknown} />;
}

/** Running totals: each step's total after adding it (in cents, so 0.1 + 0.2 never drifts). */
const runningTotals = (start: number, steps: number[]) => steps.map((_, i) => steps.slice(0, i + 1).reduce((n, v) => n + Math.round(v * 100), Math.round(start * 100)) / 100);

function MoneyReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "money" }> }) {
  const totals = runningTotals(plan.start, plan.steps);
  const text = (dollars: number) => moneyText(dollars, plan.format);
  return (
    <div className="flex flex-wrap items-end justify-center gap-3">
      {plan.start ? <Caption label="Start at" value={text(plan.start)} /> : null}
      {plan.steps.map((value, i) => {
        // Real Australian notes and coins only: a value without its picture is written, never drawn.
        const piece = moneyPieceFor(value);
        const size = piece ? realMoneyStyle(piece) : null;
        return (
          <div key={i} className={`${styles.slideIn} flex flex-col items-center gap-1`} style={at(i * 650)}>
            {piece && size ? <img src={piece.src} alt={piece.label} className={piece.type === "coin" ? "rounded-full object-cover" : "object-contain"} style={{ width: size.width * 0.62, height: size.height * 0.62 }} /> : <span className="rounded-xl bg-white/90 px-3 py-2 text-xl font-black text-slate-900">{text(value)}</span>}
            {/* Level 1 labels each piece with its own value; the total shows once, at the end. */}
            {plan.pieceValues ? (piece ? <span className="text-lg font-black text-white">{text(value)}</span> : null) : <span className="text-lg font-black" style={{ color: YELLOW }}>{text(totals[i])}</span>}
          </div>
        );
      })}
      {plan.answer === "change"
        ? <Caption label="Change" value={text(Math.round(((totals.at(-1) ?? plan.start) - plan.start) * 100) / 100)} colour={TONE.right} delay={plan.steps.length * 650 + 200} />
        : <Caption label="Makes" value={text(totals.at(-1) ?? plan.start)} colour={TONE.right} delay={plan.steps.length * 650 + 200} />}
    </div>
  );
}

function Thing({ thing, size = "h-12 w-12" }: { thing: ReplayThing; size?: string }) {
  return thing.image ? <img src={thing.image} alt="" className={`${size} object-contain`} /> : <span className={`${size} grid place-items-center rounded-xl bg-white/90 px-1 text-center text-xs font-black leading-tight text-slate-900`}>{thing.label}</span>;
}

function ScaleReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "scale" }> }) {
  const diff = plan.left.value - plan.right.value;
  const tip = diff === 0 ? 0 : diff > 0 ? -9 : 9;
  // Things and names sit above the beam; "heavier" and "lighter" sit outside it, so nothing overlaps when it tips.
  const side = (thing: ReplayThing, x: number) => (
    <div className="absolute top-0 flex w-32 flex-col items-center gap-0.5" style={{ left: x }}>
      <Thing thing={thing} size="h-11 w-11" />
      <span className="max-w-32 truncate rounded-full px-2 text-sm font-black" style={{ color: toneOf(thing.tone), border: `2px solid ${thing.tone ? toneOf(thing.tone) : "transparent"}` }}>{thing.label}</span>
    </div>
  );
  const word = (down: boolean, align: "left" | "right") => (
    <span className={`${styles.fadeIn} absolute bottom-1 text-sm font-black`} style={{ ...at(1100), [align]: 0, color: down ? "#fdba74" : TONE.right }}>{down ? "↓ heavier" : "↑ lighter"}</span>
  );
  // Sides that are only words (a number sentence such as "18 + 17") are written once, on their pan, and tip with the beam.
  const wordsOnly = !plan.left.image && !plan.right.image;
  const tipStyle = { "--tip": `${tip}deg`, animationDelay: "300ms" } as CSSProperties;
  return (
    <div className="relative h-48 w-[26rem]">
      <svg viewBox="0 0 416 192" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M208 120 L208 184 M168 184 H248" stroke="#fde9c4" strokeWidth="8" strokeLinecap="round" />
        <g className={styles.tip} style={tipStyle}>
          <rect x={40} y={114} width={336} height={10} rx={5} fill="#fde9c4" />
          <rect x={20} y={124} width={92} height={8} rx={4} fill="#c4b5fd" />
          <rect x={304} y={124} width={92} height={8} rx={4} fill="#c4b5fd" />
        </g>
        {wordsOnly ? (
          // Same turning point as the beam above (the centre of its box), so the words ride on the pans.
          <g className={styles.tip} style={{ ...tipStyle, transformBox: "view-box", transformOrigin: "208px 123px" }}>
            {([[plan.left, 66], [plan.right, 350]] as const).map(([thing, x]) => (
              <text key={x} x={x} y={106} textAnchor="middle" fontSize={26} fontWeight={900} fill={toneOf(thing.tone)}>{thing.label}</text>
            ))}
          </g>
        ) : null}
        <circle cx={208} cy={119} r={9} fill="#f2c45a" />
      </svg>
      {wordsOnly ? null : <>{side(plan.left, 0)}{side(plan.right, 288)}</>}
      {diff === 0 ? <span className={`${styles.fadeIn} absolute inset-x-0 top-2 text-center text-sm font-black`} style={{ ...at(1000), color: TONE.right }}>balanced</span> : <>{word(diff > 0, "left")}{word(diff < 0, "right")}</>}
    </div>
  );
}

function LineUpReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "lineUp" }> }) {
  const max = Math.max(...plan.things.map((t) => t.value), 1);
  const units = plan.unit && max <= 24;
  const step = 650;
  if (plan.axis === "height") {
    // The tallest stack of units is never taller than ten units (16 px each, 160 px), so a 20-cup bucket keeps
    // the "Not quite" sheet and its Next Question on an iPad screen; ten or fewer draw at full size.
    const unitH = Math.min(14, Math.floor(160 / max) - 2);
    return (
      <div className="flex items-end gap-5 border-b-4 border-dashed border-white/50 px-2">
        {plan.things.map((thing, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            {units
              ? <div className="flex flex-col-reverse gap-0.5">{Array.from({ length: thing.value }, (_, k) => <span key={k} className={`${styles.pop} block w-10 rounded-sm`} style={{ ...at(i * step + k * 90), height: unitH, background: thing.tone ? toneOf(thing.tone) : YELLOW }} />)}</div>
              : <span className={`${styles.growY} block w-10 rounded-t-lg`} style={{ ...at(i * step), height: `${(thing.value / max) * 7}rem`, background: thing.tone ? toneOf(thing.tone) : YELLOW }} />}
            <span className="text-sm font-black text-white">{units ? thing.value : null}</span>
            <Thing thing={thing} size="h-10 w-10" />
            <span className="max-w-24 truncate text-xs font-black" style={{ color: toneOf(thing.tone) }}>{thing.label}</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="flex w-full max-w-[44rem] flex-col gap-2 border-l-4 border-dashed border-white/50 pl-2">
      {plan.things.map((thing, i) => (
        <div key={i} className="flex items-center gap-2">
          <Thing thing={thing} size="h-9 w-9" />
          {units
            ? <div className="flex gap-0.5">{Array.from({ length: thing.value }, (_, k) => <span key={k} className={`${styles.pop} grid h-7 w-7 place-items-center rounded-sm text-[10px] font-black text-slate-900`} style={{ ...at(i * step + k * 90), background: thing.tone ? toneOf(thing.tone) : YELLOW }}>{k + 1}</span>)}</div>
            : <span className={`${styles.growX} block h-6 rounded-r-lg`} style={{ ...at(i * step), width: `${(thing.value / max) * 22}rem`, background: thing.tone ? toneOf(thing.tone) : YELLOW }} />}
          <span className="truncate text-sm font-black" style={{ color: toneOf(thing.tone) }}>{thing.label}</span>
        </div>
      ))}
    </div>
  );
}

function WaterReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "water" }> }) {
  return (
    <div className="flex items-end gap-6">
      {plan.things.map((thing, i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          <div className="relative h-28 w-20 overflow-hidden rounded-b-2xl rounded-t-md border-4" style={{ borderColor: thing.tone ? toneOf(thing.tone) : "rgba(255,255,255,0.7)" }}>
            <span className={`${styles.growY} absolute inset-x-0 bottom-0 block bg-sky-400/90`} style={{ ...at(i * 500), height: `${Math.max(0, Math.min(1, thing.value)) * 100}%` }} />
          </div>
          <Thing thing={thing} size="h-9 w-9" />
          <span className="max-w-24 truncate text-xs font-black" style={{ color: toneOf(thing.tone) }}>{thing.label}</span>
        </div>
      ))}
    </div>
  );
}

function TrainReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "train" }> }) {
  const rightIndex = plan.cars.findIndex((car) => car.tone === "right");
  return (
    <div className="flex flex-col items-center gap-2">
      {plan.rider ? <span className={styles.dropIn} style={at(plan.cars.length * 300 + 300)}><Thing thing={plan.rider} size="h-12 w-12" /></span> : null}
      <div className="flex flex-wrap items-end justify-center gap-1.5">
        {plan.cars.map((car, i) => (
          <div key={i} className={`${styles.slideIn} flex min-w-20 flex-col items-center gap-1 rounded-xl border-[3px] px-2 py-1.5`} style={{ ...at(i * 300), borderColor: car.tone ? toneOf(car.tone) : "rgba(255,255,255,0.35)", background: i === rightIndex ? "rgba(110,231,183,0.18)" : "rgba(255,255,255,0.08)" }}>
            {car.image ? <img src={car.image} alt="" className="h-10 w-10 object-contain" /> : null}
            <span className="text-center text-sm font-black leading-tight" style={{ color: toneOf(car.tone) }}>{car.label}</span>
          </div>
        ))}
      </div>
      <span className="h-1.5 w-full rounded-full bg-white/30" />
    </div>
  );
}

const SHAPE_POINTS: Record<string, [number, number][]> = { triangle: [[60, 14], [106, 98], [14, 98]], square: [[20, 20], [100, 20], [100, 100], [20, 100]], rectangle: [[8, 32], [112, 32], [112, 92], [8, 92]] };
function ShapesReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "shapes" }> }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      {plan.shapes.map(({ shape, tone }, i) => {
        const corners = SHAPE_POINTS[shape];
        const colour = toneOf(tone);
        const start = i * 1300;
        return (
          <div key={i} className="flex flex-col items-center gap-1">
            <svg viewBox="0 0 120 120" className="h-28 w-28" aria-hidden="true">
              {corners
                ? <path pathLength={1} className={styles.draw} style={at(start)} d={`M${corners.map(([x, y]) => `${x} ${y}`).join(" L")} Z`} fill="none" stroke={colour} strokeWidth="6" strokeLinejoin="round" />
                : <ellipse pathLength={1} className={styles.draw} style={at(start)} cx={60} cy={60} rx={shape === "oval" ? 52 : 44} ry={shape === "oval" ? 32 : 44} fill="none" stroke={colour} strokeWidth="6" />}
              {corners?.map(([x, y], k) => (
                <g key={k} className={styles.pop} style={at(start + 500 + k * 220)}>
                  <circle cx={x} cy={y} r={11} fill={YELLOW} stroke="#92400e" strokeWidth="2" />
                  <text x={x} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={900} fill="#431407">{k + 1}</text>
                </g>
              ))}
            </svg>
            <span className="text-sm font-black" style={{ color: colour }}><span className="capitalize">{shape}</span>{corners ? ` · ${corners.length} corners` : " · no corners"}</span>
          </div>
        );
      })}
    </div>
  );
}

const OFFSET: Record<string, [number, number]> = { above: [0, -60], below: [0, 60], beside: [84, 0], "in-front": [22, 18], behind: [-22, -16], inside: [0, 0] };
const POSITION_WORD: Record<string, string> = { above: "above", below: "below", beside: "beside", "in-front": "in front of", behind: "behind", inside: "inside" };
function PositionReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "position" }> }) {
  const [dx, dy] = OFFSET[plan.relation] ?? [0, 0];
  const behind = plan.relation === "behind";
  return (
    <div className="flex items-center gap-8">
      <div className="relative h-44 w-64">
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ zIndex: 2 }}><PositionObjectVisual objectId={plan.anchor} className="h-16 w-16" /></div>
        <div className="absolute left-1/2 top-1/2" style={{ zIndex: behind ? 1 : 3, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))` }}>
          <div className={styles.shift} style={{ "--from-x": `${-dx}px`, "--from-y": `${-dy + 40}px`, animationDelay: "300ms" } as CSSProperties}>
            <div className="rounded-full p-0.5" style={{ boxShadow: `0 0 0 3px ${TONE.right}`, opacity: behind ? 0.85 : 1 }}><PositionObjectVisual objectId={plan.subject} className="h-12 w-12" /></div>
          </div>
        </div>
      </div>
      <Caption label="Where?" value={POSITION_WORD[plan.relation] ?? plan.relation} colour={TONE.right} delay={900} />
    </div>
  );
}

function TallyMarks({ count, delay }: { count: number; delay: number }) {
  return (
    <div className="flex flex-wrap items-end justify-center gap-3">
      {Array.from({ length: Math.ceil(count / 5) }, (_, b) => {
        const marks = Math.min(5, count - b * 5);
        return (
          <div key={b} className="flex flex-col items-center">
            <svg viewBox="0 0 60 56" className="h-12 w-14" aria-hidden="true">
              {Array.from({ length: Math.min(4, marks) }, (_, m) => <path key={m} pathLength={1} className={styles.draw} style={at(delay + (b * 5 + m) * 160)} d={`M${10 + m * 12} 6 V50`} stroke="#fff" strokeWidth="5" strokeLinecap="round" />)}
              {marks === 5 ? <path pathLength={1} className={styles.draw} style={at(delay + (b * 5 + 4) * 160)} d="M2 44 L58 12" stroke={YELLOW} strokeWidth="5" strokeLinecap="round" /> : null}
            </svg>
            <span className={`${styles.pop} text-sm font-black`} style={{ ...at(delay + (b * 5 + marks) * 160), color: YELLOW }}>{b * 5 + marks}</span>
          </div>
        );
      })}
    </div>
  );
}

function ColumnsReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "columns" }> }) {
  if (plan.tally) return <TallyMarks count={plan.things[0]?.value ?? 0} delay={200} />;
  const max = Math.max(...plan.things.map((t) => t.value), 1);
  const size = Math.max(5, Math.min(14, Math.floor(140 / max)));
  const step = STEP_MS(plan.things.reduce((n, t) => n + t.value, 0));
  const starts = runningTotals(0, plan.things.map((t) => t.value)).map((end, i) => end - plan.things[i].value);
  return (
    <div className="flex items-end gap-5 border-b-4 border-white/40 px-3">
      {plan.things.map((thing, i) => {
        const start = starts[i];
        return (
          <div key={i} className="flex flex-col items-center gap-1">
            <span className={`${styles.pop} text-lg font-black`} style={{ ...at((start + thing.value) * step), color: toneOf(thing.tone) }}>{thing.value}</span>
            <div className="flex flex-col-reverse" style={{ gap: 2 }}>
              {Array.from({ length: thing.value }, (_, k) => <span key={k} className={`${styles.pop} block rounded-[3px]`} style={{ ...at((start + k) * step), width: 36, height: size, background: thing.tone ? toneOf(thing.tone) : "rgba(255,255,255,0.85)" }} />)}
            </div>
            <span className="max-w-24 truncate text-xs font-black" style={{ color: toneOf(thing.tone) }}>{thing.label}</span>
          </div>
        );
      })}
    </div>
  );
}

const MOVE: Record<string, [number, number]> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
function RouteReplay({ plan }: { plan: Extract<ReplayPlan, { kind: "route" }> }) {
  // A grid with named places is drawn larger, with 19 px names: about 14 px on screen once the lesson is zoomed to fit (0.75).
  const cell = plan.places?.length ? Math.min(68, Math.floor(560 / Math.max(plan.cols, plan.rows))) : Math.min(44, Math.floor(300 / Math.max(plan.cols, plan.rows)));
  const centre = (c: { r: number; c: number }) => [c.c * cell + cell / 2, c.r * cell + cell / 2];
  const cells = plan.moves.reduce<{ r: number; c: number }[]>((path, move) => { const last = path.at(-1)!; return [...path, { r: last.r + MOVE[move][0], c: last.c + MOVE[move][1] }]; }, [plan.start]);
  const step = Math.max(160, Math.min(420, 3200 / Math.max(1, plan.moves.length)));
  return (
    <div className="flex items-center gap-6">
      <svg viewBox={`-4 -4 ${plan.cols * cell + 8} ${plan.rows * cell + 8}`} style={{ width: plan.cols * cell, height: plan.rows * cell }} aria-hidden="true">
        {Array.from({ length: plan.rows * plan.cols }, (_, i) => {
          const r = Math.floor(i / plan.cols), c = i % plan.cols;
          const blocked = plan.blocked.some((b) => b.r === r && b.c === c);
          return <rect key={i} x={c * cell + 1} y={r * cell + 1} width={cell - 2} height={cell - 2} rx={6} fill={blocked ? "rgba(15,23,42,0.6)" : "rgba(255,255,255,0.12)"} />;
        })}
        <path pathLength={1} className={styles.draw} style={{ ...at(300), animationDuration: `${plan.moves.length * step}ms` }} d={`M${cells.map((c) => centre(c).join(" ")).join(" L")}`} fill="none" stroke={YELLOW} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        {cells.slice(1).map((c, i) => { const [x, y] = centre(c); return <circle key={i} className={styles.pop} style={at(300 + (i + 1) * step)} cx={x} cy={y} r={5} fill={YELLOW} />; })}
        {(() => { const [x, y] = centre(plan.goal); return <g><circle cx={x} cy={y} r={cell / 3} fill="none" stroke={TONE.right} strokeWidth="4" /><text x={x} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={900} fill={TONE.right}>★</text></g>; })()}
        {(() => { const [x, y] = centre(plan.start); return <circle cx={x} cy={y} r={cell / 3.2} fill={TEAL} stroke="#0f766e" strokeWidth="3" />; })()}
        {plan.places?.map((place) => {
          const [x, y] = centre(place);
          const words = place.label.split(" ");
          return (
            <text key={`${place.r},${place.c}`} x={x} y={y - ((words.length - 1) * 20) / 2 + 7} textAnchor="middle" fontSize={19} fontWeight={800} fill="#fff" stroke="rgba(15,23,42,0.85)" strokeWidth={4} paintOrder="stroke">
              {words.map((word, i) => <tspan key={i} x={x} dy={i ? 20 : 0}>{word}</tspan>)}
            </text>
          );
        })}
      </svg>
      <div className="flex max-w-56 flex-wrap gap-1">
        {plan.moves.map((move, i) => <span key={i} className={`${styles.pop} rounded-lg bg-white/90 px-2 py-0.5 text-sm font-black text-slate-900`} style={at(300 + (i + 1) * step)}>{{ up: "↑", down: "↓", left: "←", right: "→" }[move]} {move}</span>)}
      </div>
    </div>
  );
}

type Renderer<K extends ReplayKind> = (props: { plan: Extract<ReplayPlan, { kind: K }> }) => ReactNode;
/** One renderer per replay kind: adding a kind to ReplayPlan without a renderer fails to compile. */
const REPLAYS: { [K in ReplayKind]: Renderer<K> } = {
  count: CountReplay, tenFrame: TenFrameReplay, compareGroups: CompareGroupsReplay, hop: HopReplay, actOut: ActOutReplay,
  share: ShareReplay, pattern: PatternReplay, blocks: BlocksReplay, bar: BarReplay, money: MoneyReplay, scale: ScaleReplay,
  lineUp: LineUpReplay, water: WaterReplay, train: TrainReplay, shapes: ShapesReplay, position: PositionReplay,
  columns: ColumnsReplay, route: RouteReplay, ...NUMBER_REPLAYS, ...REALM_REPLAYS,
};

/** A replay is extra help: one that cannot be drawn hides itself and never takes the sheet (or Next) with it. */
class ReplayBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

export function ReplayStage({ plan, className = "" }: { plan: ReplayPlan; className?: string }) {
  const Replay = REPLAYS[plan.kind] as Renderer<ReplayKind>;
  return (
    <ReplayBoundary>
      <div data-show-me-why={plan.kind} className={`${styles.stage} ${className}`}>
        <Replay plan={plan as never} />
      </div>
    </ReplayBoundary>
  );
}
