"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { HundredthsGrid } from "@/components/drag/HundredthsGrid";
import { CoordinatePlane } from "@/components/drag/CoordinatePlane";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { DragThermometer } from "@/components/measurelands/DragThermometer";
import { MoneyArt } from "@/components/level3/hands-on/MoneyCount";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { ALL_MONEY, toCents } from "@/lib/money-pieces";
import {
  conversionTypedMatches, fmtSigned, planeResponse, sameFraction, tensAndOnes, TILE_MAX_ROWS, typedNumberMatches, type NumberHandsOn,
} from "@/lib/number-level4-6-hands-on";

/** The tick beside the thermometer has room for a short word: "Current temperature" is marked "Now". */
const thermoMarkerLabel = (label: string) => (/^current\b/i.test(label) ? "Now" : label);

type Mark = { onCorrect?: (answer?: string) => void; onWrong?: (answer?: string) => void };
type Plan<K extends NumberHandsOn["kind"]> = Extract<NumberHandsOn, { kind: K }>;

const markTyped = (answer: string | number, { onCorrect, onWrong }: Mark) => ([typed]: string[]) =>
  (typedNumberMatches(typed ?? "", answer) ? onCorrect?.(typed) : onWrong?.(typed));
const markChoice = (option: string, answer: string, { onCorrect, onWrong }: Mark) => (option === answer ? onCorrect?.(option) : onWrong?.(option));

/** The scene and its typed box side by side on a wide screen, stacked on a narrow one. */
const Beside = ({ children, aside }: { children: ReactNode; aside: ReactNode }) => (
  <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
    <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#cdebe4] bg-[#f8fdfc] p-4">{children}</div>
    {aside}
  </div>
);
const Hint = ({ children }: { children: ReactNode }) => <p className="m-0 text-center text-[15px] font-bold text-[#3f5f59]" aria-live="polite">{children}</p>;
const Choices = ({ options, asleep, onPick, columns = 3 }: { options: string[]; asleep: boolean; onPick: (option: string) => void; columns?: number }) => (
  <div className={`grid gap-2 ${columns === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
    {options.map((option) => (
      <button key={option} type="button" disabled={asleep} onClick={() => onPick(option)}
        className="flex min-h-[56px] items-center justify-between gap-2 rounded-xl border-2 border-[#9fd9cf] bg-white px-4 text-left text-[18px] font-black text-[#0f2f2a] transition hover:border-[#0f766e] disabled:opacity-40">
        <span>{option}</span>
        <OptionReadAloudButton text={option} />
      </button>
    ))}
  </div>
);

/* ── Shade the hundredths grid, then type the decimal (and the percentage) ── */
export function GridScene({ plan, ...mark }: { plan: Plan<"grid"> } & Mark) {
  const [shaded, setShaded] = useState(0);
  const ready = shaded === plan.hundredths;
  const columns = Math.floor(shaded / 10);
  const tenths = plan.fraction.endsWith("/10");
  return (
    <Beside aside={plan.convert ? (
      <SlimTypedAnswer tone="number" label={`${plan.fraction} as a decimal and a percentage`} units={["", "%"]} ready={ready} waitingNote={`Shade ${plan.fraction} of the grid first.`}
        onSubmit={([decimal = "", percent = ""]) => {
          if (!ready) return;
          const typed = `${decimal}; ${percent.replace(/%$/, "")}%`;
          return conversionTypedMatches(decimal, percent, plan.convert!) ? mark.onCorrect?.(typed) : mark.onWrong?.(typed);
        }} />
    ) : (
      <SlimTypedAnswer tone="number" label={`${plan.fraction} as a decimal =`} units={[""]} ready={ready} waitingNote={`Shade ${plan.fraction} of the grid first.`}
        onSubmit={(typed) => (ready ? markTyped(plan.answer, mark)(typed) : undefined)} />
    )}>
      <div className="mx-auto w-full max-w-[380px]">
        <HundredthsGrid shaded={shaded} onChange={setShaded} label={`Shade ${plan.fraction} of the grid`} />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[16px] font-black text-[#0f2f2a]" data-grid-count={shaded}>
        <span>{shaded} of 100 squares</span>
        <span className="text-[#3f5f59]">{columns} full column{columns === 1 ? "" : "s"} + {shaded % 10} square{shaded % 10 === 1 ? "" : "s"}</span>
      </div>
      <Hint>{ready ? "That is the fraction. Now write it as a decimal." : tenths ? "Each full column is one tenth. Drag down the columns, or tap a square." : `The whole grid is 1. Shade ${plan.fraction} of the 100 squares.`}</Hint>
    </Beside>
  );
}

/* ── The fraction wall: build each choice on its own strip, then pick ── */
export function WallScene({ plan, ...mark }: { plan: Plan<"wall"> } & Mark) {
  const parts = plan.options.map((option) => option.split("/").map(Number) as [number, number]);
  const [shaded, setShaded] = useState<number[]>(() => plan.options.map(() => 0));
  const [picked, setPicked] = useState(false);
  const source = `${plan.source.numerator}/${plan.source.denominator}`;
  const built = (i: number) => shaded[i] === parts[i]![0];
  const setRow = (i: number, n: number) => setShaded((current) => (current[i] === n ? current : current.map((v, j) => (j === i ? n : v))));
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[#cdebe4] bg-[#f8fdfc] p-4" data-fraction-wall>
      <WallStrip label={source} parts={plan.source.denominator} shaded={plan.source.numerator} locked tone="#0f766e" note="The fraction" />
      {plan.options.map((option, i) => {
        const lines = built(i) && sameFraction({ numerator: parts[i]![0], denominator: parts[i]![1] }, plan.source);
        // Level 5 judges the strips itself: whether one lines up shows only once a fraction is picked.
        const shown = built(i) && (picked || !plan.revealAfterPick);
        return (
          <WallStrip key={option} label={option} parts={parts[i]![1]} shaded={shaded[i]!} onShade={(n) => setRow(i, n)} locked={picked} tone="#f97316"
            note={!built(i) ? `Shade ${parts[i]![0]} of ${parts[i]![1]}` : !shown ? `Built: compare it with ${source}` : lines ? `Lines up with ${source}` : `Does not line up with ${source}`}
            lit={shown ? (lines ? "same" : "different") : undefined}
            pick={<button type="button" disabled={!built(i) || picked} data-wall-pick={option} onClick={() => { setPicked(true); markChoice(option, plan.answer, mark); }}
              className="min-h-[44px] shrink-0 rounded-lg bg-[#0f766e] px-4 text-[15px] font-black text-white disabled:opacity-35">Pick {option}</button>} />
        );
      })}
      <Hint>{`Build each fraction on its strip, then pick the one that ${plan.odd ? "does not line up" : "lines up"} with ${source}.`}</Hint>
    </div>
  );
}

function WallStrip({ label, parts, shaded, onShade, locked = false, tone, note, lit, pick }: {
  label: string; parts: number; shaded: number; onShade?: (n: number) => void; locked?: boolean; tone: string; note: string; lit?: "same" | "different"; pick?: ReactNode;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const at = (clientX: number) => {
    const box = barRef.current?.getBoundingClientRect();
    return box?.width ? Math.max(0, Math.min(parts, Math.ceil(((clientX - box.left) / box.width) * parts))) : shaded;
  };
  const set = (n: number) => { if (!locked && onShade && n !== shaded) onShade(n); };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (locked || !onShade || drag.current !== null) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = event.pointerId;
    const n = at(event.clientX);
    // A tap on the last shaded part takes it off.
    set(n === shaded ? n - 1 : n);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => { if (drag.current === event.pointerId) set(at(event.clientX)); };
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => { if (drag.current === event.pointerId) drag.current = null; };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const delta = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    set(Math.max(0, Math.min(parts, shaded + delta)));
  };
  return (
    <div className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-3 gap-y-1 sm:grid-cols-[64px_minmax(0,1fr)_auto]" data-wall-strip={label} data-wall-shaded={shaded}>
      <span className="text-right font-[family-name:var(--font-display)] text-[22px] font-black text-[#0f2f2a]">{label}</span>
      <div ref={barRef} role={onShade ? "slider" : "img"} tabIndex={onShade && !locked ? 0 : -1} aria-label={onShade ? `Strip of ${parts} parts for ${label}. Arrow keys shade one more or one fewer` : `${label} shaded`}
        aria-valuemin={onShade ? 0 : undefined} aria-valuemax={onShade ? parts : undefined} aria-valuenow={onShade ? shaded : undefined}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onKeyDown={onKeyDown}
        className={`flex h-12 touch-none select-none overflow-hidden rounded-lg border-2 outline-none focus-visible:ring-4 focus-visible:ring-[#2dd4bf]/40 ${lit === "same" ? "border-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,0.2)]" : lit === "different" ? "border-[#b45309]" : "border-[#0f2f2a]/60"} ${onShade && !locked ? "cursor-pointer" : ""}`}>
        {Array.from({ length: parts }, (_, i) => (
          <span key={i} className="flex-1 border-r border-[#0f2f2a]/35 last:border-r-0" style={{ background: i < shaded ? tone : "#ffffff" }} />
        ))}
      </div>
      {pick ? <span className="col-start-2 sm:col-start-auto">{pick}</span> : <span className="hidden sm:block" />}
      <span className={`col-start-2 text-[13px] font-black ${lit === "same" ? "text-emerald-700" : lit === "different" ? "text-[#b45309]" : "text-[#3f5f59]"}`}>{note}</span>
    </div>
  );
}

/** The smallest readable label (px in drawing units) for an area-model box. */
const AREA_LABEL_MIN = 13;
const AREA_CALLOUT_SIZE = 18;
/** Room beside (or under) the model for the label of a box too narrow to hold it. */
const AREA_CALLOUT_ROOM = { right: 110, below: 34 };

const areaLabelText = (sum: string, asked: boolean) => (asked ? `${sum} = ?` : sum);
/** The largest font (capped) at which [text] fits across [width]. */
const fitAcross = (text: string, width: number, cap: number) => Math.min(cap, (width - 10) / (text.length * 0.62));
/** Whether a box's label can sit inside it: on one line, or for the asked box on two ("9 × 8" over "= ?"). */
function areaLabelFitsInside(width: number, height: number, sum: string, asked: boolean) {
  if (fitAcross(areaLabelText(sum, asked), width, Math.min(20, height * 0.5)) >= AREA_LABEL_MIN) return true;
  return asked && fitAcross(sum, width, Math.min(20, height * 0.32)) >= AREA_LABEL_MIN;
}

/**
 * A Level 4 area-model box label (one row, so a box can be narrow): every box is labelled, sized to
 * stay inside its box, on two lines ("9 × 8" over "= ?") when one line would cross the cut. A box too
 * narrow for a readable label (the 1 of 8 × 41) has it drawn just outside, at [callout].
 */
function AreaBoxLabel({ cx, cy, width, height, sum, asked, callout }: {
  cx: number; cy: number; width: number; height: number; sum: string; asked: boolean;
  callout?: { x: number; y: number; anchor: "start" | "middle" };
}) {
  const fill = asked ? "#c2410c" : "#0f2f2a";
  const oneLine = areaLabelText(sum, asked);
  if (callout && !areaLabelFitsInside(width, height, sum, asked)) {
    return <text x={callout.x} y={callout.y + AREA_CALLOUT_SIZE * 0.35} textAnchor={callout.anchor} fontSize={AREA_CALLOUT_SIZE} fontWeight={900} fill={fill}>{oneLine}</text>;
  }
  const single = fitAcross(oneLine, width, Math.min(20, height * 0.5));
  if (!asked || single >= 14) {
    return <text x={cx} y={cy + single * 0.35} textAnchor="middle" fontSize={single} fontWeight={900} fill={fill}>{oneLine}</text>;
  }
  const size = fitAcross(sum, width, Math.min(20, height * 0.32));
  return (
    <text textAnchor="middle" fontSize={size} fontWeight={900} fill={fill}>
      <tspan x={cx} y={cy - size * 0.2}>{sum}</tspan>
      <tspan x={cx} y={cy + size * 0.95}>= ?</tspan>
    </text>
  );
}

/* ── The area model: split both sides into tens and ones, then type ── */
// Drawn to scale in these units; on screen it is never taller than 380 px (its width follows).
const AREA_W = 520, AREA_H = 300;
/**
 * Level 4 (one digit × two digits): the one-digit side is drawn at least this long, so 3 × 91 is a
 * box with room for its labels rather than a strip. The two-digit side keeps its split to scale.
 */
const AREA_ONE_DIGIT_MIN = 110;
export function AreaScene({ plan, ...mark }: { plan: Plan<"area"> } & Mark) {
  const rows = tensAndOnes(plan.left), cols = tensAndOnes(plan.top);
  // Each cut starts part-way along its side (never already on the tens), with its own handle, so the
  // two never sit on one corner and the child moves both.
  const startCut = (whole: number, tens: number) => { const half = Math.round(whole / 2); return half === tens ? tens + 1 : half; };
  const [cutX, setCutX] = useState(cols.length > 1 ? startCut(plan.top, cols[0]!) : 0);
  const [cutY, setCutY] = useState(rows.length > 1 ? startCut(plan.left, rows[0]!) : 0);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; side: "x" | "y" } | null>(null);
  // Level 4 multiplies by one digit (9 × 71): only the 2-digit side is split.
  const oneDigitSide = plan.left < 10 || plan.top < 10;
  const scale = Math.min(AREA_W / plan.top, AREA_H / plan.left);
  const sx = plan.top < 10 ? Math.max(scale, AREA_ONE_DIGIT_MIN / plan.top) : scale;
  const sy = plan.left < 10 ? Math.max(scale, AREA_ONE_DIGIT_MIN / plan.left) : scale;
  const [w, h] = [plan.top * sx, plan.left * sy];
  const [ox, oy] = [56, 40];
  // Level 4: the cut handles sit just outside the model, so they never cover a narrow box (the 1 of 3 × 91).
  const handleGap = oneDigitSide ? 17 : 6;
  const marginEnd = oneDigitSide ? 32 : 20;
  const askedBox = (row: number, col: number) => Boolean(plan.ask && plan.ask.row === row && plan.ask.col === col);
  // A ones box too narrow for its label (8 × 41) gets room beside the model (or under it, when the rows
  // are split), reserved from the start so the model does not jump when the cut lands.
  const calloutRight = oneDigitSide && cols.length > 1 && !areaLabelFitsInside(cols[1]! * sx, h, `${plan.left} × ${cols[1]}`, askedBox(0, 1));
  const calloutBelow = oneDigitSide && rows.length > 1 && !areaLabelFitsInside(w, rows[1]! * sy, `${rows[1]} × ${plan.top}`, askedBox(1, 0));
  const [vbW, vbH] = [w + ox + marginEnd + (calloutRight ? AREA_CALLOUT_ROOM.right : 0), h + oy + marginEnd + (calloutBelow ? AREA_CALLOUT_ROOM.below : 0)];
  const splitX = cols.length === 1 || cutX === cols[0];
  const splitY = rows.length === 1 || cutY === rows[0];
  const ready = splitX && splitY;
  const xParts = cols.length === 1 ? [plan.top] : [cutX, plan.top - cutX].filter(Boolean);
  const yParts = rows.length === 1 ? [plan.left] : [cutY, plan.left - cutY].filter(Boolean);
  const unitsAt = (event: PointerEvent<SVGSVGElement>, side: "x" | "y") => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box?.width) return side === "x" ? cutX : cutY;
    const px = ((event.clientX - box.left) / box.width) * vbW;
    const py = ((event.clientY - box.top) / box.height) * vbH;
    return side === "x" ? Math.max(1, Math.min(plan.top, Math.round((px - ox) / sx))) : Math.max(1, Math.min(plan.left, Math.round((py - oy) / sy)));
  };
  const setCut = (side: "x" | "y", n: number) => (side === "x" ? (cols.length > 1 && n !== cutX && setCutX(n)) : (rows.length > 1 && n !== cutY && setCutY(n)));
  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (drag.current) return;
    const box = svgRef.current?.getBoundingClientRect();
    if (!box?.width) return;
    const px = ((event.clientX - box.left) / box.width) * vbW;
    const py = ((event.clientY - box.top) / box.height) * vbH;
    // The nearer cut line (or edge handle) is the one picked up.
    const dx = cols.length > 1 ? Math.abs(px - (ox + cutX * sx)) : Infinity;
    const dy = rows.length > 1 ? Math.abs(py - (oy + cutY * sy)) : Infinity;
    if (Math.min(dx, dy) > 60) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, side: dx <= dy ? "x" : "y" };
    // A tap near a cut moves it there.
    setCut(drag.current.side, unitsAt(event, drag.current.side));
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => { const d = drag.current; if (d && d.id === event.pointerId) setCut(d.side, unitsAt(event, d.side)); };
  const onPointerEnd = (event: PointerEvent<SVGSVGElement>) => { if (drag.current?.id === event.pointerId) drag.current = null; };
  const keys = (side: "x" | "y") => (event: KeyboardEvent<SVGGElement>) => {
    const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const n = (side === "x" ? cutX : cutY) + delta * (event.shiftKey ? 10 : 1);
    setCut(side, Math.max(1, Math.min(side === "x" ? plan.top : plan.left, n)));
  };
  const asked = plan.ask;
  const label = asked ? `${rows[asked.row]} × ${cols[asked.col]} =` : `${plan.left} × ${plan.top} =`;
  const hint = !splitX ? `Drag the orange cut along the top to split ${plan.top} into ${cols[0]} and ${cols[1]}.`
    : !splitY ? `Now drag the orange cut down the side to split ${plan.left} into ${rows[0]} and ${rows[1]}.`
    : asked ? `Work out the orange box: ${rows[asked.row]} × ${cols[asked.col]}.` : "Work out each box, then add them for the total.";
  let x0 = 0;
  return (
    <Beside aside={<SlimTypedAnswer tone="number" label={label} units={[""]} ready={ready} waitingNote={oneDigitSide ? `Split ${Math.max(plan.left, plan.top)} into tens and ones first.` : "Split both sides into tens and ones first."} onSubmit={(typed) => (ready ? markTyped(plan.answer, mark)(typed) : undefined)} />}>
      <svg ref={svgRef} viewBox={`0 0 ${vbW} ${vbH}`} style={{ width: `min(100%, ${Math.round((vbW / vbH) * 380)}px)` }} className="mx-auto block touch-none select-none" data-area-model={`${cutX}x${cutY}`}
        role="img" aria-label={`Area model for ${plan.left} × ${plan.top}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
        {xParts.map((xw, ci) => {
          const left = x0; x0 += xw;
          let y0 = 0;
          return yParts.map((yh, ri) => {
            const top = y0; y0 += yh;
            const isAsked = ready && asked && asked.row === ri && asked.col === ci;
            return (
              <g key={`${ci}-${ri}`}>
                <rect x={ox + left * sx} y={oy + top * sy} width={xw * sx} height={yh * sy} fill={isAsked ? "#ffedd5" : ready ? ["#ccfbf1", "#e0f2fe", "#ecfccb", "#f5f3ff"][ri * 2 + ci] : "#ecfdf5"} stroke={isAsked && oneDigitSide ? "#ea580c" : "#0f2f2a"} strokeWidth={isAsked && oneDigitSide ? 3 : 2} />
                {ready && oneDigitSide ? (
                  <AreaBoxLabel cx={ox + (left + xw / 2) * sx} cy={oy + (top + yh / 2) * sy} width={xw * sx} height={yh * sy} sum={`${yh} × ${xw}`} asked={Boolean(isAsked)}
                    callout={calloutRight && ci === 1 ? { x: ox + w + 10, y: oy + h / 2, anchor: "start" } : calloutBelow && ri === 1 ? { x: ox + w / 2, y: oy + h + 30, anchor: "middle" } : undefined} />
                ) : ready && xw * sx > 46 && yh * sy > 26 ? <text x={ox + (left + xw / 2) * sx} y={oy + (top + yh / 2) * sy + 6} textAnchor="middle" fontSize={Math.min(20, yh * sy * 0.5)} fontWeight={900} fill={isAsked ? "#c2410c" : "#0f2f2a"}>{yh} × {xw}{isAsked ? " = ?" : ""}</text> : null}
              </g>
            );
          });
        })}
        {/* A side label too wide for its narrow part (the 1 of 3 × 91) sits just past the model's corner, clear of the cut. */}
        {(() => { let a = 0; return xParts.map((xw, i) => { const c = a + xw / 2; a += xw; const past = oneDigitSide && i === xParts.length - 1 && xw * sx < 24; return <text key={`tx${i}`} x={past ? ox + w + 6 : ox + c * sx} y={oy - 12} textAnchor={past ? "start" : "middle"} fontSize={18} fontWeight={900} fill="#0f2f2a">{xw}</text>; }); })()}
        {(() => { let a = 0; return yParts.map((yh, i) => { const c = a + yh / 2; a += yh; const past = oneDigitSide && i === yParts.length - 1 && yh * sy < 24; return <text key={`ty${i}`} x={ox - 10} y={past ? oy + h + 20 : oy + c * sy + 6} textAnchor="end" fontSize={18} fontWeight={900} fill="#0f2f2a">{yh}</text>; }); })()}
        {cols.length > 1 ? (
          <g role="slider" tabIndex={0} aria-label={`Cut along the top of ${plan.top}. Arrow keys move it one, Shift for ten`} aria-valuenow={cutX} aria-valuemin={1} aria-valuemax={plan.top} onKeyDown={keys("x")} className="cursor-ew-resize outline-none" data-area-cut="x">
            <line x1={ox + cutX * sx} x2={ox + cutX * sx} y1={oy - 6} y2={oy + h + handleGap} stroke="#f97316" strokeWidth={splitX && oneDigitSide ? 2 : 4} strokeDasharray={splitX ? undefined : "8 6"} />
            <circle cx={ox + cutX * sx} cy={oy + h + handleGap} r={11} fill="#f97316" stroke="#fff" strokeWidth={3} />
          </g>
        ) : null}
        {rows.length > 1 ? (
          <g role="slider" tabIndex={0} aria-label={`Cut down the side of ${plan.left}. Arrow keys move it one, Shift for ten`} aria-valuenow={cutY} aria-valuemin={1} aria-valuemax={plan.left} onKeyDown={keys("y")} className="cursor-ns-resize outline-none" data-area-cut="y">
            <line x1={ox - 6} x2={ox + w + handleGap} y1={oy + cutY * sy} y2={oy + cutY * sy} stroke="#f97316" strokeWidth={splitY && oneDigitSide ? 2 : 4} strokeDasharray={splitY ? undefined : "8 6"} />
            <circle cx={ox + w + handleGap} cy={oy + cutY * sy} r={11} fill="#f97316" stroke="#fff" strokeWidth={3} />
          </g>
        ) : null}
      </svg>
      <Hint>{hint}</Hint>
    </Beside>
  );
}

/* ── Real money: drag notes and coins to pay the total or give the change ── */
const MAX_PIECES = 30;
const moneyName = (value: number) => (value >= 1 ? `$${value}` : `${Math.round(value * 100)}c`);
/** Pieces (sorted biggest first) as one entry per value with its count. */
const groupMoney = (pieces: number[]) =>
  pieces.reduce<Array<{ value: number; count: number }>>((groups, value) => {
    const last = groups[groups.length - 1];
    return last && last.value === value ? [...groups.slice(0, -1), { value, count: last.count + 1 }] : [...groups, { value, count: 1 }];
  }, []);
/** [pieces] without one piece of [value]. */
const removeOne = (pieces: number[], value: number) => {
  const at = pieces.indexOf(value);
  return at < 0 ? pieces : [...pieces.slice(0, at), ...pieces.slice(at + 1)];
};

/** [contextBeside]: a Level 4 Week 8 shop context (a price board, or the item bought) sits beside the money, so Check stays on an iPad screen. */
export function MoneyScene({ plan, context, contextBeside = false, ...mark }: { plan: Plan<"money">; context: ReactNode; contextBeside?: boolean } & Mark) {
  const [pieces, setPieces] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const total = pieces.reduce((sum, value) => sum + toCents(value), 0);
  const money = (cents: number) => (plan.cents ? (cents / 100).toFixed(2) : String(cents / 100));
  const till = ALL_MONEY.filter((piece) => piece.value <= 50 && (plan.cents || piece.value >= 1));
  const zone = plan.mode === "pay" ? "Pay here" : plan.left ? "Money left" : "Change";
  const add = (value: number) => { if (!done && pieces.length < MAX_PIECES) setPieces((current) => [...current, value].sort((a, b) => b - a)); };
  const submit = (cents: number) => {
    if (done) return;
    setDone(true);
    const typed = plan.options.find((o) => typedNumberMatches(o.replace("$", ""), String(cents / 100))) ?? money(cents);
    return cents === toCents(plan.answer) ? mark.onCorrect?.(typed) : mark.onWrong?.(typed);
  };
  const workspace = (
    <>
      <div data-drop-target={done ? undefined : "money-counter"} data-money-counter={money(total)}
        className={`flex ${contextBeside ? "min-h-[100px]" : "min-h-[132px]"} flex-wrap items-center justify-center gap-3 rounded-xl border-[3px] border-dashed border-[#9fd9cf] bg-[#fbfefd] p-3 data-[drag-over]:border-solid data-[drag-over]:border-[#0f766e] data-[drag-over]:shadow-[0_0_0_6px_rgba(15,118,110,0.15)]`}>
        <span className="basis-full text-center text-[13px] font-black uppercase tracking-[0.14em] text-[#0f766e]">{zone}{plan.mode === "change" && plan.paid && !plan.countPaid ? ` · paid $${plan.paid}` : ""}</span>
        {!pieces.length ? <span className="text-[16px] font-bold text-[#6b8f88]">Drag notes and coins here, or tap them.</span>
          : contextBeside ? groupMoney(pieces).map(({ value, count }) => (
            // Beside a price board the pay zone is half as wide: like notes and coins share one picture with
            // a count ("× 6"), drawn a little smaller, so even a big payment stays on one line and Check on screen.
            <button key={value} type="button" disabled={done} aria-label={`Take a ${moneyName(value)} back (${count} given)`} onClick={() => setPieces((current) => removeOne(current, value))} className="relative rounded-xl transition active:scale-95" style={{ zoom: 0.8 }}>
              <MoneyArt value={value} />
              {count > 1 ? <span className="absolute -right-2 -top-2 rounded-full bg-[#0f766e] px-2 py-0.5 text-[19px] font-black text-white shadow">× {count}</span> : null}
            </button>
          ))
          : pieces.map((value, i) => (
            <button key={`${value}-${i}`} type="button" disabled={done} aria-label={`Take a ${moneyName(value)} back`} onClick={() => setPieces((current) => current.filter((_, j) => j !== i))} className="rounded-xl transition active:scale-95">
              <MoneyArt value={value} />
            </button>
          ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl bg-[#f0fbf8] p-3" data-money-till>
        {till.map((piece) => (
          <DragPiece key={piece.value} label={`A ${piece.label} ${piece.type}. Drag it to ${zone.toLowerCase()}, or tap to add it`} accepts={(t) => t === "money-counter"} disabled={done}
            onPlace={() => add(piece.value)} className="rounded-xl">
            <MoneyArt value={piece.value} />
          </DragPiece>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <span className="font-[family-name:var(--font-display)] text-[24px] font-black text-[#0f2f2a]" aria-live="polite">{zone}: ${money(total)}</span>
        <button type="button" disabled={done || !pieces.length} onClick={() => submit(total)} data-money-check className="min-h-[52px] rounded-xl bg-[#0f766e] px-7 text-lg font-black text-white disabled:opacity-40">Check</button>
        {plan.mode === "change" ? <button type="button" disabled={done || pieces.length > 0} onClick={() => submit(0)} data-money-none className="min-h-[52px] rounded-xl border-2 border-[#0f766e] bg-white px-5 text-lg font-black text-[#0f766e] disabled:opacity-40">No {zone.toLowerCase()}</button> : null}
        <button type="button" disabled={done || !pieces.length} onClick={() => setPieces([])} className="min-h-[52px] rounded-xl border-2 border-[#9fd9cf] bg-white px-5 text-[16px] font-black text-[#0f2f2a] disabled:opacity-40">Start again</button>
      </div>
    </>
  );
  if (contextBeside) {
    return (
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0">{context}</div>
        <div className="flex min-w-0 flex-col gap-3">{workspace}</div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {context}
      {workspace}
    </div>
  );
}

/* ── Prime or composite: arrange the tiles in equal rows ── */
export function TilesScene({ plan, options, answer, ...mark }: { plan: Plan<"tiles">; options: string[]; answer: string } & Mark) {
  const [rows, setRows] = useState(1);
  const [tried, setTried] = useState(false);
  const [picked, setPicked] = useState(false);
  const most = Math.min(plan.n, TILE_MAX_ROWS);
  // Equal rows of `across` tiles; any that do not fit wait in an orange row underneath.
  const across = Math.floor(plan.n / rows);
  const left = plan.n % rows;
  const set = (next: number) => { const r = Math.max(1, Math.min(most, next)); if (r !== rows) { setRows(r); if (r > 1) setTried(true); } };
  const size = Math.max(12, Math.min(30, Math.floor(600 / across) - 3));
  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  // A finger drags down a tall board: every 26 px is one more row, however small the tiles are.
  const rowsAt = (clientY: number) => { const box = board.current?.getBoundingClientRect(); return box ? Math.max(1, Math.ceil((clientY - box.top) / 26)) : rows; };
  const words = rows === 1 ? `1 row of ${plan.n}` : left ? `${rows} rows of ${across}, and ${left} left over` : across === 1 ? `${rows} rows of 1: one column, the same as one row` : `${rows} rows of ${across}: a rectangle!`;
  const row = (count: number, colour: string, key: string) => (
    <div key={key} className="flex gap-[3px]">{Array.from({ length: count }, (_, c) => <span key={c} className="rounded-[4px]" style={{ width: size, height: size, background: colour }} />)}</div>
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 rounded-xl border border-[#cdebe4] bg-[#f8fdfc] p-4">
        <div ref={board} role="slider" tabIndex={0} aria-label={`${plan.n} tiles in ${rows} rows. Arrow keys add or take away a row`} aria-valuemin={1} aria-valuemax={most} aria-valuenow={rows}
          data-tile-rows={rows} className="mx-auto flex min-h-[170px] w-full cursor-ns-resize touch-none select-none flex-col items-center gap-[3px] rounded-lg py-1 outline-none focus-visible:ring-4 focus-visible:ring-[#2dd4bf]/40"
          onKeyDown={(event) => { const d = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 0; if (d) { event.preventDefault(); set(rows + d); } }}
          onPointerDown={(event) => { if (drag.current === null) { event.currentTarget.setPointerCapture(event.pointerId); drag.current = event.pointerId; } }}
          onPointerMove={(event) => { if (drag.current === event.pointerId) set(rowsAt(event.clientY)); }}
          onPointerUp={(event) => { if (drag.current === event.pointerId) drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          {Array.from({ length: rows }, (_, r) => row(across, "#14b8a6", `r${r}`))}
          {left ? row(left, "#f97316", "left") : null}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => set(rows - 1)} disabled={rows <= 1} className="min-h-[44px] rounded-lg border-2 border-[#9fd9cf] bg-white px-4 font-black disabled:opacity-40">Fewer rows</button>
          <span className="min-w-[230px] text-center text-[16px] font-black text-[#0f2f2a]" aria-live="polite" data-tile-words>{words}</span>
          <button type="button" onClick={() => set(rows + 1)} disabled={rows >= most} className="min-h-[44px] rounded-lg border-2 border-[#9fd9cf] bg-white px-4 font-black disabled:opacity-40">More rows</button>
        </div>
        <Hint>{`Drag down the tiles (or press More rows) to share ${plan.n} into equal rows. Can you make a rectangle with more than one row and more than one column?`}</Hint>
      </div>
      <Choices options={options} asleep={(!tried && plan.n > 1) || picked} onPick={(option) => { setPicked(true); markChoice(option, answer, mark); }} />
    </div>
  );
}

/* ── A temperature change on the thermometer ── */
export function ThermoScene({ plan, options, ...mark }: { plan: Plan<"thermo">; options: string[] } & Mark) {
  const [value, setValue] = useState(plan.start);
  const [picked, setPicked] = useState(false);
  const moved = value - plan.start;
  const reached = plan.target === null ? moved !== 0 : value === plan.target;
  const movedText = moved === 0 ? "Not moved yet" : `Moved ${moved > 0 ? "up" : "down"} ${Math.abs(moved)}°C`;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[auto_minmax(0,1fr)]">
      <div className="mx-auto rounded-xl border border-[#cdebe4] bg-[#f8fdfc] p-3">
        <DragThermometer value={value} min={plan.min} max={plan.max} onChange={setValue} marker={{ value: plan.start, label: thermoMarkerLabel(plan.startLabel) }} maxHeight="min(460px, 100vh - 360px)" label="The temperature" />
      </div>
      <div className="flex flex-col gap-3">
        {/* When the change is the question, how far it moved is not shown: the child counts it on the scale. */}
        <div className="rounded-xl border border-[#cdebe4] bg-white p-4 text-[17px] font-black text-[#0f2f2a]" data-thermo-moved={moved}>
          {plan.target === null ? <div>{plan.startLabel}: {fmtSigned(plan.start)}°C</div> : null}
          <div className={plan.target === null ? "text-[#3f5f59]" : ""}>{plan.changeText}</div>
          {plan.target === null ? <div className="mt-2 text-[#c2410c]" aria-live="polite">{movedText}</div> : null}
        </div>
        <Hint>{plan.target === null ? "Drag the orange grip (or use the arrow keys) to make the change, then read the new temperature." : `Drag the liquid from ${fmtSigned(plan.start)}°C to ${fmtSigned(plan.target)}°C, then count how far it moved. Did it rise or drop?`}</Hint>
        {plan.typed ? (
          <SlimTypedAnswer tone="number" label={plan.asks === "change" ? "The change (°C): + for a rise, − for a drop" : "The temperature (°C) ="} units={["°C"]} ready={reached} waitingNote="Move the thermometer first." onSubmit={(typed) => (reached ? markTyped(plan.answer, mark)([typed[0]!.replace("−", "-")]) : undefined)} />
        ) : (
          <Choices options={options} columns={2} asleep={!reached || picked} onPick={(option) => { setPicked(true); markChoice(option, plan.answer, mark); }} />
        )}
      </div>
    </div>
  );
}

/* ── Move the point on the plane ── */
export function PlaneScene({ plan, ...mark }: { plan: Plan<"plane"> } & Mark) {
  const [point, setPoint] = useState(plan.start);
  const [done, setDone] = useState(false);
  const moved = point.x !== plan.start.x || point.y !== plan.start.y;
  return (
    <Beside aside={(
      <div className="flex flex-col gap-3 rounded-xl border border-[#cdebe4] bg-white p-4">
        <span className="text-[13px] font-black uppercase tracking-[0.12em] text-[#0f766e]">The move</span>
        <span className="text-[20px] font-black text-[#0f2f2a]">Start ({fmtSigned(plan.start.x)}, {fmtSigned(plan.start.y)})</span>
        <span className="text-[18px] font-black text-[#3f5f59]">Then {plan.move}</span>
        <button type="button" disabled={!moved || done} data-plane-check onClick={() => { setDone(true); const r = planeResponse(point, plan.options); return r === plan.answer ? mark.onCorrect?.(r) : mark.onWrong?.(r); }}
          className="min-h-[52px] rounded-xl bg-[#0f766e] px-7 text-lg font-black text-white disabled:opacity-40">Check where it landed</button>
      </div>
    )}>
      <CoordinatePlane bounds={plan.bounds} start={plan.start} point={point} onMove={setPoint} locked={done} label={`The point that starts at (${fmtSigned(plan.start.x)}, ${fmtSigned(plan.start.y)})`} />
      <Hint>Drag the orange point (or use the arrow keys). Left and right change x; up and down change y.</Hint>
    </Beside>
  );
}
