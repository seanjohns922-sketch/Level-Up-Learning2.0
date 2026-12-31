"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragTaskCard } from "@/components/drag/DragTaskKit";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import ExpressionFlowVisual from "@/components/activities/ExpressionFlowVisual";
import { bracketed, PATTERN46_LABEL, STAGE_MAX_TILES, type Pattern46 } from "@/lib/pattern-level4-6-hands-on";
import { typedNumberMatches } from "@/lib/number-level4-6-hands-on";
import { useLessonLevel } from "@/lib/level1-look";

type Mark = { onCorrect?: (answer?: string) => void; onWrong?: (answer?: string) => void };
type Plan<K extends Pattern46["kind"]> = Extract<Pattern46, { kind: K }>;

const VIOLET = "#6d28d9", TEAL = "#14b8a6", ORANGE = "#f97316";
const markTyped = (answer: string, { onCorrect, onWrong }: Mark) => ([typed = ""]: string[]) => (typedNumberMatches(typed, answer) ? onCorrect?.(typed) : onWrong?.(typed));
const markChoice = (option: string, answer: string, { onCorrect, onWrong }: Mark) => (option === answer ? onCorrect?.(option) : onWrong?.(option));

const Hint = ({ children }: { children: ReactNode }) => <p className="m-0 text-center text-[15px] font-bold text-[#4c3d7a]" aria-live="polite">{children}</p>;
const Panel = ({ children }: { children: ReactNode }) => <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#ddd6fe] bg-[#faf8ff] p-4">{children}</div>;

/** The answer beside the scene: a typed box, or the old choices, asleep until the hands-on step is done. */
function Answer({ typed, ready, waiting, label, answer, options, mark }: { typed: boolean; ready: boolean; waiting: string; label: string; answer: string; options: string[]; mark: Mark }) {
  const [picked, setPicked] = useState(false);
  if (typed) return <SlimTypedAnswer tone="pattern" label={label} units={[""]} ready={ready} waitingNote={waiting} onSubmit={(t) => (ready ? markTyped(answer, mark)(t) : undefined)} />;
  return (
    <div className="flex flex-col gap-2" data-pattern-choices={ready ? "awake" : "asleep"}>
      {!ready ? <span className="text-[14px] font-bold text-[#4c3d7a]">{waiting}</span> : null}
      {options.map((option) => (
        <button key={option} type="button" disabled={!ready || picked} onClick={() => { setPicked(true); markChoice(option, answer, mark); }}
          className="flex min-h-[54px] items-center justify-between gap-2 rounded-xl border-2 border-[#c4b5fd] bg-white px-4 text-left text-[17px] font-black text-[#1e1b3a] hover:border-[#6d28d9] disabled:opacity-40">
          <span>{option}</span>
          <OptionReadAloudButton text={option} />
        </button>
      ))}
    </div>
  );
}
const Beside = ({ scene, answer }: { scene: ReactNode; answer: ReactNode }) => (
  <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">{scene}{answer}</div>
);

/** A dot array, with an optional cut between rows or columns and the two parts in two colours. */
function Dots({ rows, cols, cut, axis = "rows", size = 26 }: { rows: number; cols: number; cut?: number | null; axis?: "rows" | "cols"; size?: number }) {
  const gap = 4;
  return (
    <svg viewBox={`0 0 ${cols * (size + gap) + 8} ${rows * (size + gap) + 8}`} width={cols * (size + gap) + 8} className="block max-w-full" aria-hidden>
      {Array.from({ length: rows * cols }, (_, i) => {
        const [r, c] = [Math.floor(i / cols), i % cols];
        const second = cut != null && (axis === "rows" ? r >= cut : c >= cut);
        const offset = cut != null ? (axis === "rows" ? (r >= cut ? 6 : 0) : 0) : 0;
        const offsetX = cut != null && axis === "cols" && c >= cut ? 6 : 0;
        return <circle key={i} cx={4 + c * (size + gap) + size / 2 + offsetX} cy={4 + r * (size + gap) + size / 2 + offset} r={size / 2 - 2} fill={cut == null ? VIOLET : second ? VIOLET : TEAL} />;
      })}
    </svg>
  );
}

/* ── Turn the array ── */
function TurnArray({ plan, ...mark }: { plan: Plan<"turn"> } & Mark) {
  const [turned, setTurned] = useState(false);
  const [marked, setMarked] = useState(false);
  // Level 5 keeps the readout hidden until the answer is marked, so it cannot answer the question.
  const showReadout = !plan.hideReadout || marked;
  const marking: Mark = plan.hideReadout
    ? { onCorrect: (answer) => { setMarked(true); mark.onCorrect?.(answer); }, onWrong: (answer) => { setMarked(true); mark.onWrong?.(answer); } }
    : mark;
  const [spin, setSpin] = useState(false);
  const drag = useRef<{ id: number; x: number } | null>(null);
  const [rows, cols] = turned ? [plan.cols, plan.rows] : [plan.rows, plan.cols];
  const turn = () => { if (spin) return; setSpin(true); setTimeout(() => { setTurned((t) => !t); setSpin(false); }, 260); };
  const size = Math.max(14, Math.min(26, Math.floor(300 / Math.max(rows, cols))));
  return (
    <Beside scene={(
      <Panel>
        <div role="button" tabIndex={0} aria-label={`An array of ${rows} rows of ${cols}. Press Enter, or drag sideways, to turn it`} data-array-turned={turned ? "yes" : "no"}
          onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); turn(); } }}
          onPointerDown={(event: PointerEvent<HTMLDivElement>) => { if (!drag.current) { event.currentTarget.setPointerCapture(event.pointerId); drag.current = { id: event.pointerId, x: event.clientX }; } }}
          onPointerUp={(event: PointerEvent<HTMLDivElement>) => { const d = drag.current; if (d?.id === event.pointerId) { drag.current = null; if (Math.abs(event.clientX - d.x) > 30) turn(); } }}
          onPointerCancel={() => { drag.current = null; }}
          className="grid min-h-[320px] w-full cursor-grab touch-none select-none place-items-center outline-none focus-visible:ring-4 focus-visible:ring-[#a78bfa]/40">
          <div style={{ transform: spin ? "rotate(90deg)" : "none", transition: spin ? "transform 260ms ease-in-out" : "none" }}>
            <Dots rows={rows} cols={cols} size={size} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={turn} className="min-h-[48px] rounded-xl bg-[#6d28d9] px-6 text-[17px] font-black text-white">↻ Turn it</button>
          {showReadout ? <span className="text-[17px] font-black text-[#1e1b3a]" aria-live="polite">{rows} rows of {cols}</span> : null}
        </div>
        <Hint>{!turned ? "Drag the array sideways (or press Turn it) to turn it on its side." : showReadout ? `Turned: ${rows} × ${cols}. Same dots, same product.` : "Turned. Count the rows and columns, then answer."}</Hint>
      </Panel>
    )} answer={<Answer typed={plan.typed} ready={turned} waiting="Turn the array first." label="Your answer" answer={plan.answer} options={plan.options} mark={marking} />} />
  );
}

/* ── Split the array ── */
function SplitArray({ plan, ...mark }: { plan: Plan<"split"> } & Mark) {
  const whole = plan.axis === "rows" ? plan.rows : plan.cols;
  // Level 5 (PP5-16) spells the word out: "columns", not "cols".
  const level5 = useLessonLevel() === 5;
  const axisWord = plan.axis === "cols" && level5 ? "columns" : plan.axis;
  const [cut, setCut] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const size = Math.max(14, Math.min(26, Math.floor(520 / Math.max(plan.cols, 1)) - 4, Math.floor(320 / plan.rows) - 4));
  const ready = cut !== null && (plan.at === null || cut === plan.at);
  const set = (n: number) => { const c = Math.max(1, Math.min(whole - 1, n)); if (c !== cut) setCut(c); };
  const cutAt = (event: PointerEvent<HTMLDivElement>) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box?.width) return cut ?? 1;
    const share = plan.axis === "rows" ? (event.clientY - box.top) / box.height : (event.clientX - box.left) / box.width;
    return Math.round(share * whole);
  };
  const [a, b] = cut === null ? [whole, 0] : [cut, whole - cut];
  const other = plan.axis === "rows" ? plan.cols : plan.rows;
  const facts = cut === null ? `${plan.rows} × ${plan.cols}` : plan.axis === "rows" ? `${a} × ${other} and ${b} × ${other}` : `${other} × ${a} and ${other} × ${b}`;
  return (
    <Beside scene={(
      <Panel>
        <div ref={boxRef} role="slider" tabIndex={0} aria-label={`Cut the array between ${axisWord}. Arrow keys move the cut`} aria-valuemin={1} aria-valuemax={whole - 1} aria-valuenow={cut ?? 0} data-array-cut={cut ?? "none"}
          className={`mx-auto touch-none select-none outline-none focus-visible:ring-4 focus-visible:ring-[#a78bfa]/40 ${plan.axis === "rows" ? "cursor-ns-resize" : "cursor-ew-resize"}`}
          onKeyDown={(event) => { const d = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 0; if (d) { event.preventDefault(); set((cut ?? 0) + d); } }}
          onPointerDown={(event) => { if (drag.current === null) { event.currentTarget.setPointerCapture(event.pointerId); drag.current = event.pointerId; set(cutAt(event)); } }}
          onPointerMove={(event) => { if (drag.current === event.pointerId) set(cutAt(event)); }}
          onPointerUp={(event) => { if (drag.current === event.pointerId) drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          <Dots rows={plan.rows} cols={plan.cols} cut={cut} axis={plan.axis} size={size} />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 text-[17px] font-black text-[#1e1b3a]" aria-live="polite">
          {cut === null ? <span>{plan.rows} × {plan.cols}</span> : <><span style={{ color: "#0f766e" }}>{plan.axis === "rows" ? `${a} × ${other}` : `${other} × ${a}`}</span><span>+</span><span style={{ color: VIOLET }}>{plan.axis === "rows" ? `${b} × ${other}` : `${other} × ${b}`}</span></>}
        </div>
        <Hint>{!cut ? `Drag across the array (or use the arrow keys) to cut it between the ${axisWord}.` : plan.at !== null && cut !== plan.at ? `Move the cut so the first part has ${plan.at} ${axisWord}.` : `Split into ${facts}.`}</Hint>
      </Panel>
    )} answer={<Answer typed={plan.typed} ready={ready} waiting={plan.at !== null ? `Cut the array after ${plan.at} ${axisWord} first.` : "Cut the array into two easier facts first."} label="Your answer" answer={plan.answer} options={plan.options} mark={mark} />} />
  );
}

/** A stage of tiles: rows of up to 5, the newest tiles orange. */
function Tiles({ count, fresh = 0, size = 18 }: { count: number; fresh?: number; size?: number }) {
  return (
    <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${Math.min(5, Math.max(1, count))}, ${size}px)` }}>
      {Array.from({ length: count }, (_, i) => <span key={i} className="rounded-[3px]" style={{ width: size, height: size, background: i >= count - fresh ? ORANGE : VIOLET }} />)}
    </div>
  );
}

/* ── Build the next stage ── */
function BuildStage({ plan, ...mark }: { plan: Plan<"stage"> } & Mark) {
  const [built, setBuilt] = useState(0);
  const [copied, setCopied] = useState(0);
  const last = plan.stages.at(-1)!;
  const add = (n: number) => setBuilt((b) => Math.max(0, Math.min(STAGE_MAX_TILES, b + n)));
  return (
    <Beside scene={(
      <Panel>
        <div className="flex flex-wrap items-end justify-center gap-5">
          {plan.stages.map((count, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <Tiles count={count} />
              <span className="text-[13px] font-black text-[#4c3d7a]">Stage {i + 1}</span>
            </div>
          ))}
          <div className="flex flex-col items-center gap-1.5">
            <div data-drop-target="next-stage" data-stage-built={built}
              className="grid min-h-[96px] min-w-[120px] place-items-center rounded-xl border-[3px] border-dashed border-[#a78bfa] bg-white p-2 data-[drag-over]:border-solid data-[drag-over]:border-[#6d28d9]">
              {built ? <Tiles count={built} fresh={Math.max(0, built - copied)} /> : <span className="text-[14px] font-bold text-[#7c6aa6]">Build it here</span>}
            </div>
            <span className="text-[13px] font-black text-[#c2410c]">Stage {plan.stages.length + 1}: {built} tile{built === 1 ? "" : "s"}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button type="button" disabled={built > 0} onClick={() => { setBuilt(last); setCopied(last); }} className="min-h-[46px] rounded-xl border-2 border-[#c4b5fd] bg-white px-4 text-[15px] font-black text-[#1e1b3a] disabled:opacity-40">Copy Stage {plan.stages.length}</button>
          <DragPiece label="A tile. Drag it into the new stage, or tap to add it" accepts={(t) => t === "next-stage"} onPlace={() => add(1)} className="grid min-h-[46px] place-items-center rounded-xl bg-[#ffedd5] px-4">
            <span className="flex items-center gap-2 text-[15px] font-black text-[#9a3412]"><span className="h-5 w-5 rounded-[3px]" style={{ background: ORANGE }} />Add a tile</span>
          </DragPiece>
          <button type="button" disabled={!built} onClick={() => add(-1)} className="min-h-[46px] rounded-xl border-2 border-[#c4b5fd] bg-white px-4 text-[15px] font-black text-[#1e1b3a] disabled:opacity-40">Take one off</button>
        </div>
        <Hint>{built ? `Each stage adds the same number of tiles. Stage ${plan.stages.length} to Stage ${plan.stages.length + 1} adds ${Math.max(0, built - last)} so far.` : `Copy Stage ${plan.stages.length}, then add what each stage adds.`}</Hint>
      </Panel>
    )} answer={<Answer typed={plan.typed} ready={built > 0} waiting="Build the next stage first." label="Your answer" answer={plan.answer} options={plan.options} mark={mark} />} />
  );
}

/* ── Build the machine ── */
function BuildMachine({ plan, ...mark }: { plan: Plan<"machine"> } & Mark) {
  const [slots, setSlots] = useState<Array<string | null>>([null, null]);
  const cards = [plan.steps[1], plan.steps[0]];
  const ready = slots[0] === plan.steps[0] && slots[1] === plan.steps[1];
  const put = (card: string, slot: number | null) => setSlots((current) => {
    const cleared = current.map((s) => (s === card ? null : s));
    const target = slot ?? cleared.findIndex((s) => s === null);
    if (target < 0) return current;
    return cleared.map((s, i) => (i === target ? card : s));
  });
  const wrongOrder = slots[0] === plan.steps[1] && slots[1] === plan.steps[0];
  return (
    <Beside scene={(
      <Panel>
        <div className="flex flex-wrap items-center justify-center gap-2.5" data-machine={slots.map((s) => s ?? "_").join("|")}>
          <span className="rounded-xl bg-[#1e1b3a] px-4 py-3 font-[family-name:var(--font-display)] text-[26px] font-black text-white">{plan.input}</span>
          <span aria-hidden className="text-[24px] font-black text-[#6d28d9]">→</span>
          {slots.map((slot, i) => (
            <span key={i} className="flex items-center gap-2.5">
              <button type="button" data-drop-target={`machine-${i}`} aria-label={slot ? `Step ${i + 1}: ${slot}. Tap to take it out` : `Step ${i + 1}: empty`} onClick={() => slot && setSlots((c) => c.map((s, j) => (j === i ? null : s)))}
                className={`grid h-[68px] min-w-[96px] place-items-center rounded-xl border-[3px] px-3 font-[family-name:var(--font-display)] text-[24px] font-black data-[drag-over]:border-solid data-[drag-over]:border-[#6d28d9] ${slot ? "border-[#6d28d9] bg-[#ede9fe] text-[#1e1b3a]" : "border-dashed border-[#a78bfa] bg-white text-[#a79bd0]"}`}>
                {slot ?? `Step ${i + 1}`}
              </button>
              <span aria-hidden className="text-[24px] font-black text-[#6d28d9]">→</span>
            </span>
          ))}
          <span className="rounded-xl border-[3px] border-dashed border-[#f97316] px-4 py-3 font-[family-name:var(--font-display)] text-[26px] font-black text-[#c2410c]">?</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {cards.map((card) => (
            <DragPiece key={card} label={`The ${card} step. Drag it into the machine, or tap to put it in the next empty step`} accepts={(t) => t.startsWith("machine-")} disabled={slots.includes(card)}
              onPlace={(target) => put(card, target ? Number(target.slice(8)) : null)} className="grid h-[60px] min-w-[90px] place-items-center rounded-xl bg-[#6d28d9] px-3 disabled:opacity-30">
              <span className="font-[family-name:var(--font-display)] text-[24px] font-black text-white">{card}</span>
            </DragPiece>
          ))}
        </div>
        <Hint>{ready ? `${plan.input} goes in: ${plan.steps[0]} first, then ${plan.steps[1]}. Work out what comes out.` : wrongOrder ? `Check the order: the rule does ${plan.steps[0]} first.` : `Put the steps in the machine in the rule's order: ${plan.steps[0]}, then ${plan.steps[1]}.`}</Hint>
      </Panel>
    )} answer={<Answer typed ready={ready} waiting="Build the machine first." label={`Output for ${plan.input}`} answer={plan.answer} options={[]} mark={mark} />} />
  );
}

/* ── Place the brackets ── */
function PlaceBrackets({ plan, ...mark }: { plan: Plan<"brackets"> } & Mark) {
  const [from, setFrom] = useState<number | null>(null);
  const [span, setSpan] = useState<[number, number] | null>(null);
  const [done, setDone] = useState(false);
  const tap = (i: number) => {
    if (done) return;
    if (from === null) { setFrom(i); setSpan(null); return; }
    if (i === from) { setFrom(null); return; }
    setSpan([Math.min(from, i), Math.max(from, i)]);
    setFrom(null);
  };
  const built = span ? bracketed(plan.numbers, plan.ops, span[0], span[1]) : null;
  const check = () => { if (!built || done) return; setDone(true); markChoice(built, plan.answer, mark); };
  return (
    <Beside scene={(
      <Panel>
        <div className="flex flex-wrap items-center justify-center gap-2" data-brackets={built ?? "none"}>
          {plan.numbers.map((n, i) => (
            <span key={i} className="flex items-center gap-2">
              {span && span[0] === i ? <span className="font-[family-name:var(--font-display)] text-[44px] font-black text-[#f97316]">(</span> : null}
              <button type="button" onClick={() => tap(i)} aria-pressed={from === i} aria-label={`${n}. Tap the first and last numbers to go inside the brackets`}
                className={`grid h-[64px] min-w-[64px] place-items-center rounded-xl border-[3px] px-3 font-[family-name:var(--font-display)] text-[30px] font-black ${from === i ? "border-[#f97316] bg-[#ffedd5]" : span && i >= span[0] && i <= span[1] ? "border-[#6d28d9] bg-[#ede9fe]" : "border-[#c4b5fd] bg-white"} text-[#1e1b3a]`}>{n}</button>
              {span && span[1] === i ? <span className="font-[family-name:var(--font-display)] text-[44px] font-black text-[#f97316]">)</span> : null}
              {i < plan.ops.length ? <span className="font-[family-name:var(--font-display)] text-[30px] font-black text-[#4c3d7a]">{plan.ops[i]}</span> : null}
            </span>
          ))}
        </div>
        <Hint>{from !== null ? "Now tap the last number to go inside the brackets." : span ? `Brackets first: ${built}.` : "Tap the first number to go inside the brackets, then the last one."}</Hint>
        {!plan.typed ? (
          <div className="flex justify-center gap-3">
            <button type="button" disabled={!built || done} onClick={check} data-brackets-check className="min-h-[52px] rounded-xl bg-[#6d28d9] px-7 text-[17px] font-black text-white disabled:opacity-40">Check</button>
            <button type="button" disabled={!span || done} onClick={() => { setSpan(null); setFrom(null); }} className="min-h-[52px] rounded-xl border-2 border-[#c4b5fd] bg-white px-5 text-[16px] font-black text-[#1e1b3a] disabled:opacity-40">Take them off</button>
          </div>
        ) : null}
      </Panel>
    )} answer={plan.typed ? <Answer typed ready={!!span} waiting="Place the brackets first." label={built ? `${built} =` : "The largest value"} answer={plan.answer} options={[]} mark={mark} /> : null} />
  );
}

/** A Pattern Peaks Levels 4-6 lesson question worked out by hand first (lib/pattern-level4-6-hands-on decides which). */
export default function PatternLevel46Task({ plan, question, onCorrect, onWrong }: { plan: Pattern46; question: { prompt: string; visual?: unknown } } & Mark) {
  const mark = { onCorrect, onWrong };
  const visual = question.visual as { type?: string } | undefined;
  return (
    <DragTaskCard badge={PATTERN46_LABEL[plan.kind]} prompt={question.prompt}>
      {plan.kind === "turn" ? <TurnArray plan={plan} {...mark} /> : null}
      {plan.kind === "split" ? <SplitArray plan={plan} {...mark} /> : null}
      {plan.kind === "stage" ? <BuildStage plan={plan} {...mark} /> : null}
      {plan.kind === "machine" ? <BuildMachine plan={plan} {...mark} /> : null}
      {plan.kind === "brackets" ? <PlaceBrackets plan={plan} {...mark} /> : null}
      {plan.kind === "typed" ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          {visual?.type === "expression_flow" ? <ExpressionFlowVisual visual={visual as never} /> : <span />}
          <SlimTypedAnswer tone="pattern" label="Type your answer" units={[""]} ready waitingNote="" onSubmit={markTyped(plan.answer, mark)} />
        </div>
      ) : null}
    </DragTaskCard>
  );
}
