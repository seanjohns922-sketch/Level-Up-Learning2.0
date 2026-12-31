"use client";

import type { CSSProperties, ReactNode } from "react";
import type { MatPlace, ReplayPlan } from "@/lib/show-me-why";
import styles from "./ShowMeWhy.module.css";
import { HundredFlat, TenRod } from "@/components/placevalue/MabPieces";
import { at, Caption, MUTED, PartWholeBar, TEAL, TONE, toneOf, YELLOW } from "./replay-kit";

/**
 * The Level 2 and Level 3 Number replays: open number lines, the place-value mat, the rounding
 * hill, pairs, hoops, fact families, rows, bars, the column method, the machine tape, rules,
 * fraction strips and number lines. Each element is drawn where it ends and only animates in
 * (transform and opacity), so reduced motion shows the finished picture.
 */

type P<K extends ReplayPlan["kind"]> = { plan: Extract<ReplayPlan, { kind: K }> };
const fmt = (n: number) => n.toLocaleString("en-AU");
const INK = "#06201c";
const display = "font-[family-name:var(--font-display)]";

// ── Open number line ────────────────────────────────────────────────────────
export function JumpsReplay({ plan }: P<"jumps">) {
  const points = [plan.start, ...plan.stops];
  const unit = plan.unit ? ` ${plan.unit}` : "";
  const label = (n: number) => (plan.money === "decimal" ? `$${n.toFixed(2)}` : plan.money ? `$${fmt(n)}` : `${fmt(n)}${unit}`);
  const step = (n: number) => (plan.money === "decimal" ? `$${Math.abs(n).toFixed(2)}` : plan.money ? `$${fmt(Math.abs(n))}` : `${fmt(Math.abs(n))}${unit}`);
  // Not to scale (an open line), but bigger jumps look bigger: each gap is at least 70 wide.
  const gaps = points.slice(1).map((n, i) => Math.abs(n - points[i]));
  const total = Math.max(1, gaps.reduce((a, b) => a + b, 0));
  const raw = gaps.map((g) => Math.max(70, (g / total) * 700));
  const scale = Math.min(1, 700 / raw.reduce((a, b) => a + b, 0));
  const xs = raw.reduce<number[]>((acc, w) => [...acc, acc.at(-1)! + Math.max(58, w * scale)], [40]);
  const width = xs.at(-1)! + 40;
  const hopMs = Math.max(450, Math.min(800, 3200 / Math.max(1, gaps.length)));
  const gap = plan.answer === "gap" ? points.at(-1)! - points[0] : null;
  const end = 400 + gaps.length * hopMs;
  return (
    <>
      <svg viewBox={`0 -64 ${width} 140`} className="h-40 w-full max-w-[54rem]" aria-hidden="true">
        <path d={`M10 20 H${width - 10}`} stroke="rgba(255,255,255,0.75)" strokeWidth="5" strokeLinecap="round" />
        {points.slice(1).map((n, i) => {
          const x1 = xs[i], x2 = xs[i + 1], lift = Math.min(58, 22 + (x2 - x1) / 5);
          const colour = i % 2 ? YELLOW : TEAL;
          return (
            <g key={i} className={styles.fadeIn} style={at(400 + i * hopMs)}>
              <path d={`M${x1} 16 Q${(x1 + x2) / 2} ${16 - lift * 2} ${x2} 16`} fill="none" stroke={colour} strokeWidth="4" strokeLinecap="round" />
              <text x={(x1 + x2) / 2} y={10 - lift} textAnchor="middle" fontWeight={900} fontSize={17} fill={colour}>{`${n >= points[i] ? "+" : "−"}${step(n - points[i])}`}</text>
            </g>
          );
        })}
        {points.map((n, i) => {
          const answer = gap == null && (plan.land != null ? n === plan.land && i > 0 : i === points.length - 1);
          const colour = answer ? TONE.right : i === 0 ? TEAL : "#fff";
          return (
            <g key={i} className={i ? styles.pop : undefined} style={i ? at(400 + i * hopMs - 120) : undefined}>
              <path d={`M${xs[i]} 10 V30`} stroke={colour} strokeWidth="4" strokeLinecap="round" />
              <text x={xs[i]} y={58} textAnchor="middle" fontWeight={900} fontSize={19} fill={colour}>{label(n)}</text>
            </g>
          );
        })}
      </svg>
      {gap != null ? <Caption label="The jumps make" value={label(gap)} colour={TONE.right} delay={end} /> : null}
    </>
  );
}

// ── Place-value mat ─────────────────────────────────────────────────────────
const PLACE_LABEL: Record<MatPlace, string> = { ten_thousands: "Ten thousands", thousands: "Thousands", hundreds: "Hundreds", tens: "Tens", ones: "Ones" };
const PLACE_VALUE: Record<MatPlace, number> = { ten_thousands: 10000, thousands: 1000, hundreds: 100, tens: 10, ones: 1 };

/**
 * One block of a place, drawn with the boards' own MAB pieces (a little smaller). A ten rod is as long
 * as a hundred flat's side (a flat is 10 rods wide), so a hundred never looks smaller than a ten (L2-NN-J01).
 */
function Block({ place, second }: { place: MatPlace; second?: boolean }) {
  const ring = second ? { boxShadow: "0 0 0 2px #fff", borderRadius: 5 } : undefined;
  if (place === "ones") return <span className="block h-[15px] w-[15px] rounded-[3px] border-2 border-[#b45309] bg-[#fcd34d]" style={ring} />;
  if (place === "tens") return <span className="block" style={ring}><TenRod height={40} width={10} /></span>;
  if (place === "hundreds") return <span className="block" style={ring}><HundredFlat size={40} /></span>;
  return (
    <span className="relative block h-[30px] w-[30px] rounded-[5px] border-2 border-[#5b21b6] bg-[#c4b5fd]" style={{ boxShadow: `4px -4px 0 #7c3aed${second ? ", 0 0 0 2px #fff" : ""}` }}>
      {place === "ten_thousands" ? <span className="absolute inset-0 grid place-items-center text-[9px] font-black text-[#2e1065]">10k</span> : null}
    </span>
  );
}

const MAT_DRAWN = 19;
const PER_ROW: Record<MatPlace, number> = { ten_thousands: 3, thousands: 3, hundreds: 3, tens: 10, ones: 5 };
/** The column's blocks: drawn one by one when they fit, else one block and how many. */
function MatBlocks({ place, total, secondFrom, delayOf, leaving = 0, leaveAt = 0, arriving = 0, arriveAt = 0 }: { place: MatPlace; total: number; secondFrom: number; delayOf: (i: number) => number; leaving?: number; leaveAt?: number; arriving?: number; arriveAt?: number }) {
  if (total + arriving > MAT_DRAWN) {
    return (
      <span className={`${styles.dropIn} flex items-center gap-1.5`} style={at(delayOf(0))}>
        <Block place={place} />
        <span className="text-xl font-black text-white">× {fmt(total)}</span>
      </span>
    );
  }
  return (
    <div className="grid justify-center gap-1" style={{ gridTemplateColumns: `repeat(${Math.min(PER_ROW[place], Math.max(1, total + arriving))}, auto)` }}>
      {Array.from({ length: total }, (_, i) => {
        // The blocks that trade away are the last ones placed.
        const gone = i >= total - leaving;
        return (
          <span key={i} className={gone ? styles.leave : i >= secondFrom ? styles.slideIn : styles.dropIn} style={at(gone ? leaveAt : delayOf(i))}>
            <Block place={place} second={i >= secondFrom} />
          </span>
        );
      })}
      {Array.from({ length: arriving }, (_, i) => <span key={`new${i}`} className={styles.pop} style={{ ...at(arriveAt + i * 70), filter: "drop-shadow(0 0 4px #6ee7b7)" }}><Block place={place} /></span>)}
    </div>
  );
}

export function MatReplay({ plan }: P<"mat">) {
  const { places } = plan;
  const second = plan.second ?? places.map(() => 0);
  const built = plan.counts.map((count, i) => count + second[i]);
  const blockMs = Math.max(70, Math.min(180, 2200 / Math.max(1, built.reduce((a, b) => a + Math.min(b, MAT_DRAWN), 0))));
  // Build left to right; within a column the second number's blocks follow the first's.
  const starts = built.reduce<number[]>((acc, count, i) => [...acc, acc[i] + Math.min(count, MAT_DRAWN) * blockMs + 150], [250]);
  const changeAt = starts.at(-1)! + 500;
  const leaving = places.map(() => 0), arriving = places.map(() => 0);
  if (plan.trade != null) { leaving[plan.trade] += 1; arriving[plan.trade + 1] += 10; }
  for (const column of plan.bundle ?? []) { leaving[column] += 10; arriving[column - 1] += 1; }
  // A ten carried in and bundled straight on (49 + 51) is never drawn: the column just empties.
  places.forEach((_, i) => { const through = Math.max(0, leaving[i] - built[i]); arriving[i] -= through; leaving[i] -= through; });
  const after = built.map((count, i) => count - leaving[i] + arriving[i]);
  const changed = plan.trade != null || (plan.bundle?.length ?? 0) > 0;
  const total = after.reduce((sum, count, i) => sum + count * PLACE_VALUE[places[i]], 0);
  return (
    <>
      <div className="flex items-stretch gap-2">
        {places.map((place, i) => {
          const focus = plan.focus === i;
          return (
            <div key={place} className="flex min-w-[7.5rem] flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-1.5" style={{ borderColor: focus ? TONE.right : "rgba(255,255,255,0.18)", background: focus ? "rgba(110,231,183,0.12)" : "rgba(255,255,255,0.05)" }}>
              <span className="text-[11px] font-extrabold uppercase tracking-[0.12em]" style={{ color: focus ? TONE.right : MUTED }}>{PLACE_LABEL[place]}</span>
              <div className="flex min-h-[3.5rem] flex-1 items-center">
                <MatBlocks place={place} total={built[i]} secondFrom={plan.counts[i]} delayOf={(k) => starts[i] + k * blockMs} leaving={leaving[i]} leaveAt={changeAt} arriving={arriving[i]} arriveAt={changeAt + 350} />
              </div>
              <span className="text-xl font-black leading-none" style={{ color: focus ? TONE.right : "#fff" }}>
                {changed && after[i] !== built[i] ? <>
                  <span className={styles.leave} style={at(changeAt)}>{fmt(built[i])}</span>
                  <span className={styles.fadeIn} style={{ ...at(changeAt + 400), color: MUTED }}> → </span>
                  <span className={styles.pop} style={{ ...at(changeAt + 500), color: TONE.right }}>{fmt(after[i])}</span>
                </> : <span className={styles.fadeIn} style={at(starts[i])}>{fmt(built[i])}</span>}
              </span>
            </div>
          );
        })}
      </div>
      <Caption label={plan.trade != null ? "Still" : "Makes"} value={fmt(total)} colour={TONE.right} delay={changed ? changeAt + 900 : starts.at(-1)!} />
    </>
  );
}

// ── Rounding hill ───────────────────────────────────────────────────────────
export function RollReplay({ plan }: P<"roll">) {
  const low = Math.floor(plan.value / plan.unit) * plan.unit, high = low + plan.unit, half = low + plan.unit / 2;
  const to = plan.value >= half ? high : low;
  const W = 640, L = 50, R = W - 50, BASE = 132, PEAK = 82;
  const ball = plan.value >= 1000 ? 24 : 20;
  const point = (n: number) => { const t = (n - low) / plan.unit; return { x: L + (R - L) * t, y: BASE - PEAK * Math.sin(Math.PI * t) }; };
  const from = point(plan.value), stopAt = point(to);
  const close = Math.abs(from.x - stopAt.x) < ball * 2.2;
  const trail = Array.from({ length: 6 }, (_, i) => point(plan.value + ((to - plan.value) * (i + 1)) / 7));
  const hill = Array.from({ length: 41 }, (_, i) => point(low + (plan.unit * i) / 40)).map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
  return (
    <>
      <svg viewBox={`0 0 ${W} 190`} className="h-44 w-full max-w-[44rem]" aria-hidden="true">
        <path d={`${hill} L${R} ${BASE + 6} L${L} ${BASE + 6} Z`} fill="rgba(94,234,212,0.16)" />
        <path d={hill} fill="none" stroke={TEAL} strokeWidth="4" strokeLinecap="round" />
        {[low, half, high].map((n) => { const p = point(n); return <g key={n}><path d={`M${p.x} ${p.y + 4} V${BASE + 14}`} stroke="rgba(255,255,255,0.35)" strokeWidth="2" strokeDasharray="4 4" /><text x={p.x} y={BASE + 34} textAnchor="middle" fontWeight={900} fontSize={18} fill={n === to ? TONE.right : n === half ? YELLOW : "#fff"}>{fmt(n)}</text></g>; })}
        <text x={point(half).x} y={BASE + 54} textAnchor="middle" fontWeight={800} fontSize={13} fill={YELLOW}>halfway</text>
        {/* A number already beside its ten has no roll to show: only where it lands. */}
        {(close ? [{ p: stopAt, fill: TONE.right, delay: 200 }] : [{ p: from, fill: "#fff", delay: 200 }, { p: stopAt, fill: TONE.right, delay: 800 + trail.length * 140 }]).map(({ p, fill, delay }, i) => (
          <g key={i} className={styles.pop} style={at(delay)}><circle cx={p.x} cy={p.y - ball} r={ball} fill={fill} /><text x={p.x} y={p.y - ball + 5} textAnchor="middle" fontWeight={900} fontSize={plan.value >= 1000 ? 12 : 15} fill={INK}>{fmt(plan.value)}</text></g>
        ))}
        {close ? null : trail.map((p, i) => <circle key={i} className={styles.pop} style={at(800 + i * 140)} cx={p.x} cy={p.y - ball} r={4} fill={YELLOW} />)}
      </svg>
      <Caption label="Rounds to" value={fmt(to)} colour={TONE.right} delay={1000 + trail.length * 140} />
    </>
  );
}

// ── Pairs and hoops ─────────────────────────────────────────────────────────
const Counter = ({ colour = TEAL, ring }: { colour?: string; ring?: string }) => <span className="block h-6 w-6 rounded-full border-[3px]" style={{ background: colour, borderColor: "rgba(6,32,28,0.45)", boxShadow: ring ? `0 0 0 3px ${ring}` : undefined }} />;
export function PairsReplay({ plan }: P<"pairs">) {
  const tens = plan.value > 20 ? Math.floor(plan.value / 10) : 0;
  const loose = plan.value - tens * 10;
  const pairs = Math.floor(loose / 2), odd = loose % 2 === 1;
  const step = 260;
  const after = 300 + tens * 180 + (pairs + 1) * step;
  return (
    <>
      {tens ? (
        <div className="flex items-end gap-2">
          {Array.from({ length: Math.min(tens, 11) }, (_, t) => (
            <span key={t} className={`${styles.dropIn} flex flex-col items-center gap-0.5`} style={at(300 + t * 180)}>
              <span className="grid grid-cols-2 gap-0.5 rounded-md border-2 border-teal-700 bg-teal-300/90 p-0.5">{Array.from({ length: 10 }, (_, k) => <span key={k} className="block h-2 w-2 rounded-full bg-teal-800/70" />)}</span>
              <span className="text-[10px] font-black" style={{ color: MUTED }}>5 pairs</span>
            </span>
          ))}
        </div>
      ) : null}
      <div className="flex items-end gap-1.5">
        {Array.from({ length: pairs + (odd ? 1 : 0) }, (_, c) => {
          const lone = c === pairs;
          return (
            <span key={c} className={`${styles.pop} flex flex-col gap-1 rounded-xl p-1`} style={{ ...at(300 + tens * 180 + c * step), background: lone ? "rgba(251,146,60,0.15)" : "rgba(255,255,255,0.06)" }}>
              <Counter ring={lone ? TONE.picked : undefined} colour={lone ? "#fdba74" : TEAL} />
              {lone ? <span className="block h-6 w-6" /> : <Counter colour={YELLOW} />}
            </span>
          );
        })}
      </div>
      <Caption label={odd ? "1 left over" : "Every one has a partner"} value={odd ? "odd" : "even"} colour={TONE.right} delay={after} />
    </>
  );
}

export function SortReplay({ plan }: P<"sort">) {
  let order = 0;
  return (
    <div className="flex flex-wrap justify-center gap-4">
      {plan.bins.map((bin) => (
        <div key={bin.label} className="flex min-w-[13rem] flex-col items-center gap-2 rounded-[2rem] border-[3px] border-dashed px-4 py-2" style={{ borderColor: bin.label === "Odd" ? "#fdba74" : TEAL }}>
          <span className="text-sm font-black uppercase tracking-[0.14em]" style={{ color: bin.label === "Odd" ? "#fdba74" : TEAL }}>{bin.label}</span>
          <div className="flex flex-wrap justify-center gap-1.5">
            {bin.items.map((item) => <span key={item} className={`${styles.dropIn} rounded-xl bg-white/90 px-2.5 py-1 text-lg font-black`} style={{ ...at(300 + order++ * 260), color: INK }}>{item}</span>)}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Fact family ─────────────────────────────────────────────────────────────
const NUMBER_TONE = (n: string, whole: number, parts: [number, number]) => (Number(n) === whole ? YELLOW : Number(n) === parts[0] ? TEAL : Number(n) === parts[1] ? "#c4b5fd" : "#fff");
export function FactFamilyReplay({ plan }: P<"factFamily">) {
  const [a, b] = plan.parts;
  const node = (n: number, x: number, y: number, fill: string, delay: number) => (
    <g className={styles.pop} style={at(delay)}><circle cx={x} cy={y} r={28} fill={fill} /><text x={x} y={y + 8} textAnchor="middle" fontWeight={900} fontSize={22} fill={INK}>{n}</text></g>
  );
  return (
    <>
      <svg viewBox="0 0 200 160" className="h-40 w-48 shrink-0" aria-hidden="true">
        <path d="M100 36 L44 120 M100 36 L156 120 M44 120 L156 120" stroke="rgba(255,255,255,0.4)" strokeWidth="4" />
        {node(plan.whole, 100, 36, YELLOW, 200)}
        {node(a, 44, 120, TEAL, 500)}
        {node(b, 156, 120, "#c4b5fd", 700)}
        <text className={styles.fadeIn} style={at(900)} x={100} y={98} textAnchor="middle" fontWeight={900} fontSize={26} fill="#fff">{plan.op}</text>
      </svg>
      <div className="grid gap-1.5">
        {plan.sentences.map((sentence, i) => (
          <span key={i} className={`${styles.slideIn} rounded-xl bg-white/10 px-3 py-1 text-xl font-black`} style={at(1100 + i * 450)}>
            {sentence.replace(/-/g, "−").split(/(\d+)/).map((part, k) => (/^\d+$/.test(part) ? <span key={k} style={{ color: NUMBER_TONE(part, plan.whole, plan.parts) }}>{part}</span> : <span key={k}>{part}</span>))}
          </span>
        ))}
      </div>
    </>
  );
}

// ── Rows of counters ────────────────────────────────────────────────────────
export function RowsReplay({ plan }: P<"rows">) {
  const total = plan.total ?? plan.rows * plan.perRow;
  // Keep tall arrays short enough for the sheet on a small iPad.
  // Two named rows (an addition fact) are drawn bigger, so each counter is easy to see.
  const size = plan.rowLabels ? 22 : plan.rows > 6 || plan.rows * plan.perRow > 60 ? 11 : 16;
  const rowMs = Math.max(260, Math.min(520, 3600 / plan.rows));
  const end = 300 + plan.rows * rowMs;
  const word = plan.label === "row" ? "rows" : "groups";
  return (
    <>
      <div className={`flex flex-col ${plan.rows > 6 ? "gap-0" : "gap-1"}`}>
        {Array.from({ length: plan.rows }, (_, r) => {
          const inRow = Math.min(plan.perRow, total - r * plan.perRow);
          const lit = plan.count === "each" ? r === 0 : true;
          return (
            <div key={r} className="flex items-center gap-2">
              {plan.count === "groups" ? <span className={`${styles.pop} w-6 text-right text-sm font-black`} style={{ ...at(300 + r * rowMs), color: YELLOW }}>{r + 1}</span> : null}
              <span className={`${styles.slideIn} flex gap-1 rounded-full px-1.5 py-0.5`} style={{ ...at(300 + r * rowMs), background: plan.count === "each" && r === 0 ? "rgba(110,231,183,0.18)" : "rgba(255,255,255,0.06)" }}>
                {Array.from({ length: plan.perRow }, (_, k) => <span key={k} className="block rounded-full" style={{ width: size, height: size, background: k < inRow ? (lit ? TEAL : "rgba(94,234,212,0.55)") : "transparent", border: k < inRow ? "2px solid rgba(6,32,28,0.4)" : "none" }} />)}
              </span>
              {plan.rowLabels ? <span className={`${styles.pop} min-w-8 text-lg font-black`} style={{ ...at(300 + r * rowMs + 200), color: YELLOW }}>{plan.rowLabels[r]}</span>
                : plan.count === "total" ? <span className={`${styles.pop} min-w-8 text-sm font-black`} style={{ ...at(300 + r * rowMs + 200), color: r === plan.rows - 1 ? TONE.right : YELLOW }}>{fmt(Math.min(total, (r + 1) * plan.perRow))}</span> : null}
              {plan.count === "each" && r === 0 ? <span className={`${styles.pop} text-sm font-black`} style={{ ...at(end), color: TONE.right }}>{plan.perRow} in each</span> : null}
            </div>
          );
        })}
      </div>
      {plan.sentence ? <Caption label={`${plan.rows} ${word} of ${plan.perRow}`} value={<span className="text-2xl">{Array(plan.rows).fill(plan.perRow).join(" + ")}</span>} colour={YELLOW} delay={end} /> : null}
      <Caption label={plan.count === "each" ? `in each ${plan.label}` : plan.count === "groups" ? word : plan.about != null && plan.about !== total ? `${fmt(total)} is about` : "makes"} value={fmt(plan.count === "each" ? plan.perRow : plan.count === "groups" ? plan.rows : plan.about ?? total)} colour={TONE.right} delay={end + 300} />
    </>
  );
}

// ── Bars, one per step ──────────────────────────────────────────────────────
export function BarsReplay({ plan }: P<"bars">) {
  return (
    <div className="flex w-full max-w-[40rem] flex-col gap-1">
      {plan.bars.map((bar, i) => (
        <div key={i} className="flex items-center gap-2">
          {plan.bars.length > 1 ? <span className={`${styles.fadeIn} w-14 shrink-0 text-xs font-black uppercase tracking-[0.12em]`} style={{ ...at(i * 1700), color: MUTED }}>Step {i + 1}</span> : null}
          <PartWholeBar parts={bar.parts} unknown={bar.unknown} delay={i * 1700} className={plan.bars.length > 1 ? "h-24 w-full" : "h-40 w-full"} />
        </div>
      ))}
    </div>
  );
}

// ── Column method ───────────────────────────────────────────────────────────
const SHORT: Record<MatPlace, string> = { ten_thousands: "TTh", thousands: "Th", hundreds: "H", tens: "T", ones: "O" };
export function ColumnReplay({ plan }: P<"column">) {
  const stepMs = 750, t = (step: number) => 400 + step * stepMs;
  const cell = "grid h-11 w-11 place-items-center";
  const last = Math.max(0, ...plan.digits.map((d) => d.step));
  const leading = (i: number) => plan.top.slice(0, i + 1).every((d) => d === 0) && plan.bottom.slice(0, i + 1).every((d) => d === 0);
  return (
    <div className="flex items-center gap-6">
      <div className={`${display} grid gap-x-1 text-3xl font-black`} style={{ gridTemplateColumns: `2rem repeat(${plan.places.length}, 2.75rem)` }}>
        <span />
        {plan.places.map((place, i) => <span key={place} className="text-center text-xs font-extrabold tracking-[0.12em]" style={{ color: MUTED, opacity: leading(i) ? 0 : 1 }}>{SHORT[place]}</span>)}
        {/* Room above the digits for the trades' new digits and the carries. */}
        <span className="col-span-full" style={{ height: 24 + 16 * Math.max(0, ...plan.places.map((_, i) => plan.marks.filter((m) => m.column === i).length - 1)) }} />
        <span />
        {plan.top.map((digit, i) => {
          const marks = plan.marks.filter((m) => m.column === i);
          const carry = plan.carries.find((c) => c.column === i);
          return (
            <span key={i} className={`${cell} relative`}>
              {marks.map((m, k) => (
                <span key={k} className={`${styles.pop} absolute text-base`} style={{ ...at(t(m.step)), top: -18 - k * 16, color: k === marks.length - 1 ? YELLOW : MUTED, textDecoration: k < marks.length - 1 ? "line-through" : undefined }}>{m.value}</span>
              ))}
              {carry ? <span className={`${styles.pop} absolute -top-4 text-base`} style={{ ...at(t(carry.step)), color: YELLOW }}>1</span> : null}
              <span style={{ opacity: leading(i) ? 0 : 1 }}>{digit}</span>
              {marks.length ? <span className={`${styles.growX} absolute left-1.5 right-1.5 top-1/2 h-[3px] rounded`} style={{ ...at(t(marks[0].step)), background: TONE.picked }} /> : null}
            </span>
          );
        })}
        <span className={`${cell} text-white`}>{plan.operation === "+" ? "+" : "−"}</span>
        {plan.bottom.map((digit, i) => <span key={i} className={cell} style={{ opacity: leading(i) ? 0 : 1 }}>{digit}</span>)}
        <span className="col-span-full h-1 rounded bg-white/70" />
        <span />
        {plan.top.map((_, i) => {
          const d = plan.digits.find((x) => x.column === i);
          return <span key={i} className={`${cell} ${styles.pop}`} style={{ ...at(d ? t(d.step) : 0), color: TONE.right, opacity: d && !(d.digit === 0 && plan.digits.filter((x) => x.column < i).every((x) => x.digit === 0)) ? undefined : 0 }}>{d?.digit}</span>;
        })}
      </div>
      <Caption label="Answer" value={Number([...plan.digits].sort((a, b) => a.column - b.column).map((d) => d.digit).join(""))} colour={TONE.right} delay={t(last) + 300} />
    </div>
  );
}

// ── Machine tape and rules ──────────────────────────────────────────────────
export function TapeReplay({ plan }: P<"tape">) {
  const given = plan.given ?? 1, stepMs = 600;
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      {plan.cells.map((n, i) => {
        const fresh = i >= given, last = i === plan.cells.length - 1;
        const delay = fresh ? 300 + (i - given + 1) * stepMs : 0;
        return (
          <span key={i} className="flex items-center gap-1.5">
            {i ? <span className={`${styles.fadeIn} rounded-full px-2.5 py-0.5 text-lg font-black`} style={{ ...at(fresh ? delay - 250 : 0), background: "rgba(253,230,138,0.18)", color: YELLOW }}>{plan.rules?.[i - 1] ?? plan.rule}</span> : null}
            <span className={`${fresh ? styles.slideIn : ""} ${display} grid h-14 min-w-14 place-items-center rounded-xl border-[3px] px-2 text-2xl font-black`} style={{ ...at(delay), borderColor: last ? TONE.right : fresh ? YELLOW : "rgba(255,255,255,0.4)", color: last ? TONE.right : "#fff", background: "rgba(255,255,255,0.07)" }}>{fmt(n)}</span>
          </span>
        );
      })}
    </div>
  );
}

export function DecisionReplay({ plan }: P<"decision">) {
  const stepMs = 750;
  return (
    <>
      <Caption label="Number" value={fmt(plan.value)} colour={YELLOW} />
      <div className="grid gap-1.5">
        {plan.rules.map((rule, i) => (
          <div key={i} className={`${styles.slideIn} flex items-center gap-2 rounded-xl px-3 py-1.5`} style={{ ...at(300 + i * stepMs), background: rule.holds ? "rgba(110,231,183,0.18)" : "rgba(255,255,255,0.06)", opacity: rule.holds ? 1 : 0.75 }}>
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-base font-black" style={{ background: rule.holds ? TONE.right : "rgba(255,255,255,0.18)", color: INK }}>{rule.holds ? "✓" : "✗"}</span>
            <span className="text-base font-bold">{rule.text}</span>
          </div>
        ))}
      </div>
      <Caption label="Output" value={fmt(plan.output)} colour={TONE.right} delay={300 + plan.rules.length * stepMs} />
    </>
  );
}

// ── Fractions ───────────────────────────────────────────────────────────────
const PIZZA = { crust: "#c2843a", rim: "#f6d38b", cheese: "#fef3c7", topped: "#fdba74", line: "#9a5b1f" };
/** One whole drawn as a circle or a pizza (Level 2 Measurelands): its parts (equal, or cut by `sizes`) fill one by one. */
function RoundWhole({ strip, begin, cellMs }: { strip: FractionPlanStrip; begin: number; cellMs: number }) {
  const C = 90, R = 74, pizza = strip.round === "pizza";
  const weights = strip.sizes && strip.sizes.length === strip.parts ? strip.sizes : Array<number>(strip.parts).fill(1);
  const total = weights.reduce((a, b) => a + b, 0);
  const point = (deg: number, r: number) => { const a = ((deg - 90) * Math.PI) / 180; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  const parts = weights.reduce<{ from: number; sweep: number }[]>((acc, w) => [...acc, { from: acc.length ? acc.at(-1)!.from + acc.at(-1)!.sweep : 0, sweep: (w / total) * 360 }], []);
  const wedge = (from: number, sweep: number) => {
    if (sweep >= 359.5) return `M ${C - R} ${C} a ${R} ${R} 0 1 0 ${R * 2} 0 a ${R} ${R} 0 1 0 ${-R * 2} 0`;
    const [x1, y1] = point(from, R), [x2, y2] = point(from + sweep, R);
    return `M ${C} ${C} L ${x1} ${y1} A ${R} ${R} 0 ${sweep > 180 ? 1 : 0} 1 ${x2} ${y2} Z`;
  };
  return (
    <svg viewBox="0 0 180 180" className="h-44 w-44 shrink-0" aria-hidden="true">
      <circle cx={C} cy={C} r={86} fill={pizza ? PIZZA.crust : "rgba(255,255,255,0.18)"} stroke={strip.tone ? toneOf(strip.tone) : "transparent"} strokeWidth={4} />
      <circle cx={C} cy={C} r={80} fill={pizza ? PIZZA.rim : "transparent"} />
      {parts.map(({ from, sweep }, k) => (
        <g key={k}>
          <path d={wedge(from, sweep)} fill={pizza ? PIZZA.cheese : "rgba(255,255,255,0.9)"} stroke={pizza ? PIZZA.line : "#0f766e"} strokeWidth={3} />
          {k < strip.shaded ? (
            <g className={styles.fadeIn} style={at(begin + k * cellMs)}>
              <path d={wedge(from, sweep)} fill={pizza ? PIZZA.topped : TEAL} stroke={pizza ? PIZZA.line : "#0f766e"} strokeWidth={3} />
              {pizza ? (sweep < 60 ? [0.6] : [0.45, 0.72]).map((r) => { const [x, y] = point(from + sweep / 2, R * r); return <circle key={r} cx={x} cy={y} r={8} fill="#dc2626" stroke="#991b1b" strokeWidth={1.5} />; }) : null}
            </g>
          ) : null}
        </g>
      ))}
    </svg>
  );
}
type FractionPlanStrip = Extract<ReplayPlan, { kind: "fraction" }>["strips"][number];

export function FractionReplay({ plan }: P<"fraction">) {
  if (plan.strips.some((strip) => strip.round)) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-8">
        {plan.strips.map((strip, s) => {
          const cellMs = Math.max(160, Math.min(400, 2400 / strip.parts));
          const begin = 200 + s * 600;
          return (
            <div key={s} className={`${styles.fadeIn} flex flex-col items-center gap-2`} style={at(s * 600)}>
              <RoundWhole strip={strip} begin={begin} cellMs={cellMs} />
              {strip.label ? <span className={`${styles.pop} ${display} text-xl font-black`} style={{ ...at(begin + strip.shaded * cellMs), color: toneOf(strip.tone) }}>{strip.label}</span> : null}
            </div>
          );
        })}
      </div>
    );
  }
  const width = plan.strips.length > 2 ? 440 : 540;
  // Each strip starts when the one above has finished: its cells, then a 300 ms pause.
  const schedule = plan.strips.reduce<{ begin: number; cellMs: number; end: number }[]>((timings, strip) => {
    const begin = timings.length ? timings[timings.length - 1].end : 200;
    const cellMs = Math.max(140, Math.min(360, 2400 / strip.parts));
    return [...timings, { begin, cellMs, end: begin + (strip.parts + (strip.extra ?? 0)) * cellMs + 300 }];
  }, []);
  return (
    <div className="flex w-full max-w-[44rem] flex-col gap-2">
      {plan.strips.map((strip, s) => {
        const partW = width / strip.parts;
        const { begin, cellMs, end: clock } = schedule[s];
        return (
          <div key={s} className="flex items-center gap-3">
            <div className={`relative flex ${plan.strips.length > 2 ? "h-10" : "h-16"} shrink-0 overflow-hidden rounded-lg border-[3px]`} style={{ width, borderColor: strip.tone ? toneOf(strip.tone) : "rgba(255,255,255,0.7)" }}>
              {Array.from({ length: strip.parts }, (_, k) => {
                const filled = k < strip.shaded, extra = !filled && k < strip.shaded + (strip.extra ?? 0);
                const delay = begin + (strip.build ? k : filled ? k : extra ? strip.shaded + (k - strip.shaded) + 1 : 0) * cellMs;
                const fill = filled ? (strip.build ? (k % 2 ? YELLOW : TEAL) : TEAL) : extra ? YELLOW : "transparent";
                return (
                  <span key={k} className={`relative block h-full ${strip.build ? styles.slideIn : ""}`} style={{ ...(strip.build ? at(delay) : {}), width: partW, borderRight: k < strip.parts - 1 ? "2px solid rgba(255,255,255,0.65)" : undefined }}>
                    {fill !== "transparent" ? <span className={`absolute inset-0 ${strip.build ? "" : styles.fadeIn}`} style={{ ...(strip.build ? {} : at(delay)), background: fill }} /> : null}
                    {strip.partValue != null || strip.build ? <span className="absolute inset-0 grid place-items-center text-xs font-black" style={{ color: INK }}>{strip.partValue != null ? fmt((k + 1) * strip.partValue) : partW >= 34 ? `1/${strip.parts}` : ""}</span> : null}
                  </span>
                );
              })}
            </div>
            {strip.label ? <span className={`${styles.pop} ${display} text-xl font-black`} style={{ ...at(clock - 200), color: toneOf(strip.tone) }}>{strip.label}</span> : null}
          </div>
        );
      })}
    </div>
  );
}

export function FractionLineReplay({ plan }: P<"fractionLine">) {
  const W = 680, L = 40, R = W - 40, x = (v: number) => L + (R - L) * v;
  const ticks = plan.denominator > 1 ? Array.from({ length: plan.denominator + 1 }, (_, i) => i / plan.denominator) : [0, 0.5, 1];
  const single = plan.points.length === 1 ? plan.points[0] : null;
  const hops = single ? single.n : 0;
  const hopMs = Math.max(220, Math.min(500, 2400 / Math.max(1, hops)));
  return (
    <svg viewBox={`0 -50 ${W} 130`} className="h-36 w-full max-w-[48rem]" aria-hidden="true">
      <path d={`M${L} 20 H${R}`} stroke="rgba(255,255,255,0.75)" strokeWidth="5" strokeLinecap="round" />
      {ticks.map((v, i) => <g key={i}><path d={`M${x(v)} 10 V30`} stroke="#fff" strokeWidth="3" /><text x={x(v)} y={54} textAnchor="middle" fontWeight={800} fontSize={15} fill={MUTED}>{v === 0 ? "0" : v === 1 ? "1" : plan.denominator > 1 ? `${Math.round(v * plan.denominator)}/${plan.denominator}` : "1/2"}</text></g>)}
      {single ? Array.from({ length: hops }, (_, i) => { const x1 = x(i / single.d), x2 = x((i + 1) / single.d); return <path key={i} className={styles.fadeIn} style={at(300 + i * hopMs)} d={`M${x1} 14 Q${(x1 + x2) / 2} ${-14} ${x2} 14`} fill="none" stroke={i % 2 ? YELLOW : TEAL} strokeWidth="4" strokeLinecap="round" />; }) : null}
      {plan.points.map((p, i) => {
        const delay = single ? 300 + hops * hopMs : 300 + i * 600;
        const colour = toneOf(p.tone);
        return <g key={i} className={styles.pop} style={at(delay)}><circle cx={x(p.n / p.d)} cy={20} r={10} fill={colour} /><text x={x(p.n / p.d)} y={-24 - (single ? 0 : (i % 2) * 18)} textAnchor="middle" fontWeight={900} fontSize={20} fill={colour}>{`${p.n}/${p.d}`}</text></g>;
      })}
    </svg>
  );
}

// ── A number on a marked line ───────────────────────────────────────────────
export function PlaceOnLineReplay({ plan }: P<"placeOnLine">) {
  const W = 700, L = 40, R = W - 40, x = (v: number) => L + ((R - L) * (v - plan.min)) / (plan.max - plan.min);
  const lo = [...plan.ticks].reverse().find((t) => t <= plan.value) ?? plan.min, hi = plan.ticks.find((t) => t >= plan.value) ?? plan.max;
  const vx = x(plan.value);
  const labelSize = plan.max >= 10000 ? 12 : 15;
  return (
    <svg viewBox={`0 -54 ${W} 136`} className="h-36 w-full max-w-[50rem]" aria-hidden="true">
      <path d={`M${L} 20 H${R}`} stroke="rgba(255,255,255,0.75)" strokeWidth="5" strokeLinecap="round" />
      {lo !== hi ? <rect className={styles.fadeIn} style={at(300)} x={x(lo)} y={13} width={x(hi) - x(lo)} height={14} rx={7} fill="rgba(110,231,183,0.35)" /> : null}
      {plan.ticks.map((t, i) => {
        const side = t === lo || t === hi;
        // A line with more markers than numbers (0 to 100,000 marked every 5,000) numbers the same marks as
        // the question's line, every 10,000, in one row: the markers either side stand out but are not
        // numbered unless the question's line numbers them too.
        const dense = plan.labels.length < plan.ticks.length;
        // On a line that numbers every marker, the two markers either side are always named; others give
        // them room, and when the two are close the right one drops to a second row.
        const near = Math.min(Math.abs(i - plan.ticks.indexOf(lo)), Math.abs(i - plan.ticks.indexOf(hi)));
        const named = dense ? plan.labels.includes(t) : side || (plan.labels.includes(t) && (near >= 2 || plan.ticks.length <= 11));
        const tall = named || (dense && side);
        const second = !dense && t === hi && lo !== hi && x(hi) - x(lo) < 70;
        return <g key={i}><path d={`M${x(t)} ${tall ? 10 : 14} V${tall ? 30 : 26}`} stroke="#fff" strokeWidth={tall ? 3 : 2} />{named ? <text x={x(t)} y={second ? 72 : 52} textAnchor="middle" fontWeight={800} fontSize={labelSize} fill={side ? "#fff" : MUTED}>{fmt(t)}</text> : null}</g>;
      })}
      {plan.picked != null && plan.picked >= plan.min && plan.picked <= plan.max && plan.picked !== plan.value ? <g><path d={`M${x(plan.picked)} 20 V-14`} stroke={TONE.picked} strokeWidth="3" /><text x={x(plan.picked)} y={-20} textAnchor="middle" fontWeight={900} fontSize={14} fill={TONE.picked}>{fmt(plan.picked)}</text></g> : null}
      <g className={styles.shift} style={{ "--from-x": `${x(lo) - vx}px`, "--from-y": "0px", animationDelay: "700ms", animationDuration: "900ms" } as CSSProperties}>
        <path d={`M${vx} 22 V-26`} stroke={TONE.right} strokeWidth="4" strokeLinecap="round" />
        <path d={`M${vx} -26 L${vx + 22} -19 L${vx} -12 Z`} fill={TONE.right} />
        <text x={vx} y={-32} textAnchor="middle" fontWeight={900} fontSize={18} fill={TONE.right}>{fmt(plan.value)}</text>
      </g>
    </svg>
  );
}

/** Level 2 and 3 Number renderers, keyed by replay kind (ReplayStage merges them into its table). */
export const NUMBER_REPLAYS: { [K in "jumps" | "mat" | "roll" | "pairs" | "sort" | "factFamily" | "rows" | "bars" | "column" | "tape" | "decision" | "fraction" | "fractionLine" | "placeOnLine"]: (props: P<K>) => ReactNode } = {
  jumps: JumpsReplay, mat: MatReplay, roll: RollReplay, pairs: PairsReplay, sort: SortReplay, factFamily: FactFamilyReplay, rows: RowsReplay,
  bars: BarsReplay, column: ColumnReplay, tape: TapeReplay, decision: DecisionReplay, fraction: FractionReplay, fractionLine: FractionLineReplay, placeOnLine: PlaceOnLineReplay,
};
