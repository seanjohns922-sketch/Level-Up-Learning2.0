"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import NumberLineActivity from "@/components/activities/NumberLineActivity";
import NumberLinePlace from "@/components/activities/NumberLinePlace";
import { DragTaskCard } from "@/components/drag/DragTaskKit";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import SkipCount from "@/components/activities/SkipCount";
import MoneyContextVisual from "@/components/activities/MoneyContextVisual";
import { MoneyArt } from "@/components/level3/hands-on/MoneyCount";
import type { WrongStep } from "@/components/activities/TypedResponseActivity";
import { AreaScene, GridScene, MoneyScene, PlaneScene, ThermoScene, TilesScene, WallScene } from "@/components/number/NumberRound2";
import type { NumberLineQuestion, NumberLinePlaceQuestion, SkipCountQuestion, Year2QuestionData } from "@/data/activities/year2/lessonEngine";
import { NUMBER_PLAN_LABEL, BAR_MAX_PARTS, barHint, chartRow, numberPlanPrompt, PLACE_HEADS, PLACE_NAMES, placeDigits, typedNumberMatches, type NumberHandsOn } from "@/lib/number-level4-6-hands-on";

type Mark = { onCorrect?: (answer?: string) => void; onWrong?: (answer?: string, step?: WrongStep) => void };
type Plan<K extends NumberHandsOn["kind"]> = Extract<NumberHandsOn, { kind: K }>;

/** A typed answer marked against the question's own ("4,700", "4700" and "4 700" alike). */
const markTyped = (answer: string | number, { onCorrect, onWrong }: Mark) => ([typed]: string[]) =>
  (typedNumberMatches(typed ?? "", answer) ? onCorrect?.(typed) : onWrong?.(typed));

/* ── × and ÷ by 10, 100, 1000: slide the digits across the place-value chart ──
 * The digits sit in their columns. Dragging the row left multiplies (one column is one × 10), right
 * divides; it settles on whole columns. Placeholder zeros fill the empty places up to the ones. The
 * × 10 and ÷ 10 buttons move it a column for a child who finds dragging hard; arrow keys do the same.
 * The drag moves a ref'd transform each frame, never React state, so old iPads keep up.
 * ───────────────────────────────────────────────────────────────────────────*/
const COL = 68;
const TAP_PX = 6;

function PlaceValueSlide({ plan, ...mark }: { plan: Plan<"slide"> } & Mark) {
  const target = (plan.operation === "×" ? 1 : -1) * Math.log10(plan.factor);
  // One spare column past the answer, so a child can slide too far and see it.
  const [top, bottom] = [Math.min(5, plan.places[0] + (target > 0 ? 1 : 0)), Math.max(-3, plan.places[1] - (target < 0 ? 1 : 0))];
  const powers = placeDigits(plan.start).map((d) => d.power);
  const [minShift, maxShift] = [bottom - Math.min(...powers), top - Math.max(...powers)];
  const [shift, setShift] = useState(0);
  const [dragging, setDragging] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; startX: number; moved: boolean; live: number; frame: number } | null>(null);
  const columns = Array.from({ length: top - bottom + 1 }, (_, i) => top - i);
  const row = chartRow(plan.start, shift, [top, bottom]);
  const settle = (next: number) => setShift(Math.max(minShift, Math.min(maxShift, next)));
  // Level 4 opens the box only when the chart shows the question's shift; Level 6 opens it after any slide.
  const ready = plan.matchSlide ? shift === target : shift !== 0;
  const words = shift === 0 ? "Not moved yet." : `${Math.abs(shift)} place${Math.abs(shift) === 1 ? "" : "s"} ${shift > 0 ? "left" : "right"}: ${shift > 0 ? "×" : "÷"} ${10 ** Math.abs(shift)}.`;

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, startX: event.clientX, moved: false, live: 0, frame: 0 };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const scale = (rowRef.current?.getBoundingClientRect().width ?? 1) / ((rowRef.current?.offsetWidth ?? 1) || 1);
    const dx = (event.clientX - d.startX) / (scale || 1);
    if (!d.moved && Math.abs(dx) > TAP_PX) { d.moved = true; setDragging(true); }
    if (!d.moved) return;
    // Left is positive: the digits get bigger. Kept inside the chart.
    d.live = Math.max(minShift * COL, Math.min(maxShift * COL, -dx + shift * COL)) - shift * COL;
    if (!d.frame) d.frame = requestAnimationFrame(() => { d.frame = 0; if (rowRef.current) rowRef.current.style.transform = `translateX(${-d.live}px)`; });
  };
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    cancelAnimationFrame(d.frame);
    drag.current = null;
    setDragging(false);
    if (rowRef.current) rowRef.current.style.transform = "";
    if (d.moved && event.type !== "pointercancel") settle(shift + Math.round(d.live / COL));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowLeft" ? 1 : event.key === "ArrowRight" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    settle(shift + step);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex flex-col gap-3 rounded-xl border border-[#cdebe4] bg-[#f8fdfc] p-4">
          <div className="mx-auto overflow-x-auto">
            <div className="relative" style={{ width: columns.length * COL }}>
              <div className="flex">
                {columns.map((power) => (
                  <div key={power} title={PLACE_NAMES[power]} className={`grid h-9 place-items-center border-b-2 border-[#0f766e]/40 text-[13px] font-black ${plan.headsAsWritten ? "" : "uppercase "}tracking-[0.08em] ${power === 0 ? "bg-[#dff5f0] text-[#0f766e]" : "text-[#3f5f59]"}`} style={{ width: COL }}>
                    {PLACE_HEADS[power]}
                  </div>
                ))}
              </div>
              {/* The column grid, with the decimal point after the ones. */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 top-9 flex">
                {columns.map((power) => (
                  <div key={power} className={`relative border-r border-[#cdebe4] ${power === 0 ? "bg-[#effaf7]" : ""}`} style={{ width: COL }}>
                    {power === 0 && bottom < 0 ? <span className="absolute -right-[5px] bottom-3 h-2.5 w-2.5 rounded-full bg-[#0f2f2a]" aria-hidden /> : null}
                  </div>
                ))}
              </div>
              <div
                role="slider"
                tabIndex={0}
                aria-label={`The digits of ${plan.start}. Slide them left to multiply by 10, right to divide by 10`}
                aria-valuemin={minShift}
                aria-valuemax={maxShift}
                aria-valuenow={shift}
                aria-valuetext={words}
                data-place-slide={shift}
                className="relative cursor-grab touch-none select-none py-2 outline-none focus-visible:ring-4 focus-visible:ring-[#2dd4bf]/40 active:cursor-grabbing"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
                onKeyDown={onKeyDown}
              >
                <div ref={rowRef} className="flex" style={{ transition: dragging ? "none" : "transform 180ms ease-out" }}>
                  {row.map((cell) => (
                    <div key={cell.power} className="grid h-[64px] place-items-center" style={{ width: COL }}>
                      {cell.digit === null ? null : cell.placeholder ? (
                        <span className="grid h-[52px] w-[48px] place-items-center rounded-lg border-2 border-dashed border-[#9fd9cf] text-[30px] font-black text-[#5fa99c]" data-placeholder>0</span>
                      ) : (
                        <span className="grid h-[52px] w-[48px] place-items-center rounded-lg bg-[#0f766e] text-[30px] font-black text-white shadow-sm">{cell.digit}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button type="button" onClick={() => settle(shift + 1)} disabled={shift >= maxShift} className="min-h-[44px] rounded-lg border-2 border-[#9fd9cf] bg-white px-4 text-[16px] font-black text-[#0f2f2a] disabled:opacity-40">← × 10</button>
            <span className="min-w-[180px] text-center text-[15px] font-bold text-[#3f5f59]" aria-live="polite">{words}</span>
            <button type="button" onClick={() => settle(shift - 1)} disabled={shift <= minShift} className="min-h-[44px] rounded-lg border-2 border-[#9fd9cf] bg-white px-4 text-[16px] font-black text-[#0f2f2a] disabled:opacity-40">÷ 10 →</button>
          </div>
        </div>
        <SlimTypedAnswer
          tone="number"
          label={`${plan.start} ${plan.operation} ${plan.factor.toLocaleString("en-AU")} =`}
          units={[""]}
          ready={ready}
          waitingNote={shift === 0 ? "Slide the digits first. One column is one × 10." : `Your chart shows ${shift > 0 ? "×" : "÷"} ${(10 ** Math.abs(shift)).toLocaleString("en-AU")}. Slide to match the question.`}
          onSubmit={(typed) => (ready ? markTyped(plan.answer, mark)(typed) : undefined)}
        />
      </div>
    </div>
  );
}

/* ── A fraction of a quantity: split the bar, shade the parts, then type ──
 * The bar is the whole quantity. The child splits it into equal parts (+ and −, or the arrow keys on
 * the bar), taps parts to shade them, and the box opens once the bar shows the fraction. The typed
 * total is marked against the question's own answer.
 * ───────────────────────────────────────────────────────────────────────────*/
function FractionBar({ plan, ...mark }: { plan: Plan<"bar"> } & Mark) {
  const [parts, setParts] = useState(1);
  const [shaded, setShaded] = useState<boolean[]>([false]);
  const split = (next: number) => {
    const n = Math.max(1, Math.min(BAR_MAX_PARTS, next));
    setParts(n);
    setShaded(Array.from({ length: n }, () => false));
  };
  const count = shaded.filter(Boolean).length;
  const ready = parts === plan.denominator && count === plan.numerator;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    split(parts + step);
  };
  const label = plan.percent !== undefined ? `${plan.percent}% of ${plan.whole} =` : `${plan.numerator}/${plan.denominator} of ${plan.whole} =`;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="flex flex-col gap-3 rounded-xl border border-[#cdebe4] bg-[#f8fdfc] p-4">
        <div className="flex items-center justify-between text-[15px] font-black text-[#0f2f2a]">
          <span>The whole: {plan.whole}</span>
          {plan.percent !== undefined ? <span className="text-[#3f5f59]">{plan.percent}% = {plan.numerator}/{plan.denominator}</span> : null}
        </div>
        <div role="slider" tabIndex={0} aria-label={`The bar for ${plan.whole}, split into ${parts} equal part${parts === 1 ? "" : "s"}. Arrow keys split it into more or fewer parts`}
          aria-valuemin={1} aria-valuemax={BAR_MAX_PARTS} aria-valuenow={parts} onKeyDown={onKeyDown} data-fraction-bar={`${count}/${parts}`}
          className="flex h-[76px] overflow-hidden rounded-lg border-2 border-[#0f766e] outline-none focus-visible:ring-4 focus-visible:ring-[#2dd4bf]/40">
          {shaded.map((on, i) => (
            <button key={`${parts}-${i}`} type="button" aria-pressed={on} aria-label={`Part ${i + 1} of ${parts}${on ? ", shaded" : ""}`}
              onClick={() => setShaded((current) => current.map((value, j) => (j === i ? !value : value)))}
              className={`flex-1 border-r-2 border-[#0f766e] last:border-r-0 transition-colors ${on ? "bg-[#14b8a6]" : "bg-white hover:bg-[#effaf7]"}`} />
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => split(parts - 1)} disabled={parts <= 1} className="min-h-[44px] rounded-lg border-2 border-[#9fd9cf] bg-white px-4 text-[16px] font-black text-[#0f2f2a] disabled:opacity-40">Fewer parts</button>
          <span className="min-w-[120px] text-center text-[16px] font-black text-[#0f2f2a]">{parts} equal part{parts === 1 ? "" : "s"}</span>
          <button type="button" onClick={() => split(parts + 1)} disabled={parts >= BAR_MAX_PARTS} className="min-h-[44px] rounded-lg border-2 border-[#9fd9cf] bg-white px-4 text-[16px] font-black text-[#0f2f2a] disabled:opacity-40">More parts</button>
        </div>
        <p className="m-0 text-center text-[15px] font-bold text-[#3f5f59]" aria-live="polite">{barHint(plan, parts, count)}</p>
      </div>
      <SlimTypedAnswer tone="number" label={label} units={[""]} ready={ready} waitingNote="Split and shade the bar first."
        onSubmit={(typed) => (ready ? markTyped(plan.answer, mark)(typed) : undefined)} />
    </div>
  );
}


/** A Levels 4-6 Number lesson task worked out by hand first (lib/number-level4-6-hands-on decides which). */
export default function NumberLevel46Task({ plan, question, fractionSupport, onCorrect, onWrong }: {
  plan: NumberHandsOn;
  question: Year2QuestionData;
  /** Level 4: a fraction line shows its shaded support bar only once the child has placed one wrongly (undefined: always, as the question says). */
  fractionSupport?: boolean;
} & Mark) {
  const mark = { onCorrect, onWrong };
  // The number line keeps its own card; only its flag is new.
  if (plan.kind === "flag" && question.kind === "number_line") return <NumberLineActivity questionData={question as NumberLineQuestion} dragFlag onCorrect={onCorrect} onWrong={onWrong} />;
  if (plan.kind === "flag" && question.kind === "number_line_place") {
    const line = question as NumberLinePlaceQuestion;
    return <NumberLinePlace questionData={fractionSupport === false ? { ...line, showSupportModel: false } : line} dragCard onCorrect={onCorrect} onWrong={onWrong} />;
  }
  // The algorithm card keeps its steps and its pattern question; only output 4 is typed.
  if (plan.kind === "algorithm") return <SkipCount questionData={question as SkipCountQuestion} typedOutput onCorrect={onCorrect} onWrong={onWrong} />;
  const options = ((question as { options?: Array<string | number> }).options ?? []).map(String);
  const answer = String((question as { answer?: unknown }).answer ?? "");
  return (
    <DragTaskCard badge={NUMBER_PLAN_LABEL[plan.kind]} prompt={numberPlanPrompt(question.prompt, plan)}>
      {plan.kind === "slide" ? <PlaceValueSlide plan={plan} {...mark} /> : null}
      {plan.kind === "bar" ? <FractionBar plan={plan} {...mark} /> : null}
      {plan.kind === "grid" ? <GridScene plan={plan} {...mark} /> : null}
      {plan.kind === "wall" ? <WallScene plan={plan} {...mark} /> : null}
      {plan.kind === "area" ? <AreaScene plan={plan} {...mark} /> : null}
      {plan.kind === "money" ? <MoneyScene plan={plan} context={<MoneyContext question={question} stacked={besideMoney(question)} />} contextBeside={besideMoney(question)} {...mark} /> : null}
      {plan.kind === "tiles" ? <TilesScene plan={plan} options={options} answer={answer} {...mark} /> : null}
      {plan.kind === "thermo" ? <ThermoScene plan={plan} options={options} {...mark} /> : null}
      {plan.kind === "plane" ? <PlaneScene plan={plan} {...mark} /> : null}
      {plan.kind === "typed" ? (
        <div className="max-w-[420px]">
          <SlimTypedAnswer tone="number" label="Type your answer" units={[""]} ready waitingNote="" onSubmit={markTyped(plan.answer, mark)} />
        </div>
      ) : null}
    </DragTaskCard>
  );
}

/**
 * A Level 4 Week 8 shop item (its price board, or what is bought with the money handed over): drawn
 * beside the money rather than above it, so Check stays on an iPad screen.
 */
function besideMoney(question: Year2QuestionData) {
  const visual = (question as { visual?: { type: string; boardLabel?: string } }).visual;
  return (visual?.type === "shopping_list" || visual?.type === "australian_money") && Boolean(visual.boardLabel);
}

/**
 * What the money task is about: the price board, or the item with the real notes and coins paid (none on
 * a total-cost question). [stacked]: the item over the money, for the narrower column beside the till.
 */
function MoneyContext({ question, stacked = false }: { question: Year2QuestionData; stacked?: boolean }) {
  const visual = (question as { visual?: { type: string } }).visual;
  if (visual?.type === "australian_money") {
    const v = visual as unknown as { itemLabel?: string; itemDetail?: string; itemPrice?: number; quantity?: number; pieces: Array<{ value: number }> };
    const paid = v.pieces.length > 0;
    return (
      <div className={`grid gap-3 rounded-xl border border-[#cdebe4] bg-[#f8fdfc] p-3 ${paid && !stacked ? "sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]" : ""}`}>
        <div className="rounded-xl bg-white p-3 shadow-sm">
          <div className="text-[13px] font-black uppercase tracking-[0.12em] text-[#0f766e]">Buying</div>
          <div className="text-[20px] font-black text-[#0f2f2a]">{v.quantity ?? 1} × {v.itemLabel}</div>
          <div className="text-[16px] font-bold text-[#3f5f59]">{v.itemDetail ? `${v.itemDetail} · ` : ""}${v.itemPrice} each</div>
        </div>
        {paid ? (
          <div className="rounded-xl bg-white p-3 shadow-sm">
            <div className="text-[13px] font-black uppercase tracking-[0.12em] text-[#0f766e]">Money paid</div>
            <div className="mt-1 flex flex-wrap items-end gap-3">{v.pieces.map((piece, i) => <MoneyArt key={i} value={piece.value} />)}</div>
          </div>
        ) : null}
      </div>
    );
  }
  return visual ? <MoneyContextVisual visual={visual as never} /> : null;
}
