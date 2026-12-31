"use client";

import { useState } from "react";
import { Check, Minus } from "lucide-react";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import DataIcon from "@/components/statistica/DataIcon";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import DragPiece from "@/components/drag/DragPiece";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { useLessonLevel } from "@/lib/level1-look";
import { dragPictographTask, optionForTyped, pictographRowLimit, typedGraphRead } from "@/lib/statistica-level4-6-hands-on";

type Task = Extract<PracticeTask, { kind: "statisticaPictograph" }>;

const SIZE = 30;
/** Level 4 builds draw the symbols bigger: they are dragged and counted. */
const BIG = 40;
/** The key's symbol and the drag tray's symbols share one colour, so the key visibly matches what is placed. */
const KEY_SYMBOL_COLOR = "#c74f4b";

// A single many-to-one symbol; a half symbol is clipped to its left half so a
// row can show, e.g., "three and a half" stars for a key of 1 = 2.
function Symbol({ label, color, half = false, size = SIZE }: { label: string; color: string; half?: boolean; size?: number }) {
  if (!half) return <DataIcon name={label} color={color} size={size} />;
  return (
    <div className="relative overflow-hidden" style={{ width: size / 2, height: size }} aria-label="half symbol">
      <DataIcon name={label} color={color} size={size} />
    </div>
  );
}

// Render the symbols for one row given a value and the key (units per symbol).
/** A row's symbols in words, as a Year 4 child reads them: "2 and a half symbols", not "2.5 symbols" (ST4-12). */
function symbolWords(count: number): string {
  const whole = Math.floor(count);
  if (count === whole) return `${whole} ${whole === 1 ? "symbol" : "symbols"}`;
  return whole === 0 ? "half a symbol" : `${whole} and a half symbols`;
}

function symbolsFor(value: number, keyUnits: number) {
  const whole = Math.floor(value / keyUnits);
  const remainder = value - whole * keyUnits;
  const half = remainder > 0 && remainder * 2 === keyUnits;
  return { whole, half };
}

// Statistica Level 4 — many-to-one pictographs with a KEY (AC9M4ST01). Each
// symbol stands for keyUnits data points, so children multiply (and read half
// symbols) instead of counting one-to-one.
type Props = { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string, correctAnswer?: string) => void };

export default function StatisticaPictographCard(props: Props) {
  // Level 4 builds drag whole and half key symbols into the rows.
  return dragPictographTask(useLessonLevel(), props.task) ? <DragPictographBuild {...props} /> : <PictographCard {...props} />;
}

/** The frequency table a build works from, when the rows show no aims. */
function SourceFrequencies({ rows }: { rows: NonNullable<Task["sourceFrequencies"]> }) {
  return (
    <div className="mx-auto max-w-lg overflow-hidden rounded-xl border-2 border-[#b9caaa] bg-[#fffaf0] text-[#244531]">
      <div className="grid grid-cols-[1fr_auto] bg-[#e7f0e2] px-4 py-2 text-xs font-black uppercase tracking-[0.12em]"><span>Category</span><span>Frequency</span></div>
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[1fr_auto] border-t border-[#d7dfd2] px-4 py-2 text-sm font-bold"><span>{row.label}</span><span className="tabular-nums">{row.count}</span></div>
      ))}
    </div>
  );
}

/** The key legend, the heart of a many-to-one display. */
function KeyLegend({ task }: { task: Task }) {
  return (
    <>
    {/* Level 4 pictographs carry a title, as a real graph does (L4-ST-03). */}
    {task.title ? <div className="mb-2 text-center text-sm font-black uppercase tracking-[0.12em] text-[#fff0c7]" data-plot-title>{task.title}</div> : null}
    <div className="mb-3 flex items-center justify-center gap-2 rounded-lg border border-[#f2bc45]/30 bg-[#f2bc45]/10 px-3 py-1.5">
      <span className="text-[11px] font-black uppercase tracking-[0.14em] text-[#f2bc45]/80">Key</span>
      <DataIcon name={task.symbolLabel} color={KEY_SYMBOL_COLOR} size={SIZE} />
      <span className="text-sm font-black text-white">= {task.keyUnits} {task.unitNoun}</span>
    </div>
    </>
  );
}

/**
 * Level 4 "Build the pictograph": the key's whole symbol and half symbol are dragged into each row (or
 * tapped in to the chosen row; Enter does the same). Tapping a placed symbol takes the last one off.
 * Check marks the rows exactly as the + and − buttons did: each row's symbols against its total ÷ key.
 * A half symbol where a whole one is needed is never right, as no total needs one.
 */
function DragPictographBuild({ task, onCorrect, onWrong }: Props) {
  const targets = task.categories.map((c) => Math.round(c.count / task.keyUnits));
  const limit = pictographRowLimit(targets);
  const [halves, setHalves] = useState<number[]>(() => task.categories.map(() => 0));
  const [row, setRow] = useState(0);
  const [settled, setSettled] = useState(false);
  const add = (index: number, amount: 1 | 2) => {
    if (settled) return;
    setRow(index);
    setHalves((h) => h.map((v, j) => (j === index ? Math.min(limit, v + amount) : v)));
  };
  const place = (amount: 1 | 2) => (target: string | null) => {
    const index = target ? task.categories.findIndex((cat) => `picto-row-${cat.id}` === target) : row;
    if (index >= 0) add(index, amount);
  };
  const takeOff = (index: number) => {
    if (settled) return;
    setRow(index);
    // The last symbol in a row comes off: a half if the row ends in one, else a whole.
    setHalves((h) => h.map((v, j) => (j === index ? Math.max(0, v - (v % 2 === 1 ? 1 : 2)) : v)));
  };
  function submit() {
    if (settled) return;
    setSettled(true);
    const built = halves.map((h) => h / 2);
    if (task.categories.every((_, i) => built[i] === targets[i])) { onCorrect(JSON.stringify(built)); return; }
    // Each row is named ("River: 6 symbols"), so the child can see which row is wrong.
    const rows = (counts: number[]) => task.categories.map((c, i) => `${c.label}: ${symbolWords(counts[i]!)}`).join(", ");
    onWrong(rows(built), rows(targets));
  }
  // Half a symbol is only a whole number of units when the key is even (no build total needs one).
  const halfPiece = task.keyUnits % 2 === 0;
  const piece = "flex h-[52px] items-center gap-2 rounded-lg border-2 border-[#f2bc45]/60 bg-[#fffaf0] px-3 text-sm font-black text-[#244531] shadow-sm outline-none focus-visible:ring-4 focus-visible:ring-[#f2bc45]/60";
  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />
      {task.sourceFrequencies?.length ? <SourceFrequencies rows={task.sourceFrequencies} /> : null}
      <div className="mx-auto grid max-w-3xl items-start gap-4 lg:grid-cols-[minmax(0,1fr)_230px]">
        <div className="rounded-2xl border border-[#f2bc45]/35 bg-gradient-to-b from-[#1c3226] to-[#101d15] p-4 shadow-[inset_0_1px_0_rgba(255,240,199,0.14),0_12px_32px_rgba(0,0,0,0.32)]">
          <KeyLegend task={task} />
          <div className="space-y-2">
            {task.categories.map((cat, i) => {
              const whole = Math.floor(halves[i]! / 2);
              const half = halves[i]! % 2 === 1;
              const value = (halves[i]! / 2) * task.keyUnits;
              return (
                <div key={cat.id} data-drop-target={`picto-row-${cat.id}`} data-picto-row={halves[i]! / 2}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors data-[drag-over]:bg-[#f2bc45]/25 ${row === i && !settled ? "bg-[#f2bc45]/12 ring-1 ring-[#f2bc45]/50" : "bg-black/15"}`}>
                  <button type="button" onClick={() => setRow(i)} disabled={settled} aria-pressed={row === i} aria-label={`Choose the ${cat.label} row`}
                    className="flex w-24 shrink-0 items-center gap-1 text-left text-[12px] font-bold leading-tight text-white/90">
                    <span className="truncate">{cat.label}</span>
                  </button>
                  <button type="button" onClick={() => takeOff(i)} disabled={settled || halves[i] === 0} aria-label={`Take the last symbol off ${cat.label}`}
                    className="flex min-h-[44px] flex-1 flex-wrap items-center gap-1 rounded-md text-left disabled:cursor-default">
                    {Array.from({ length: whole }, (_, s) => <Symbol key={s} label={task.symbolLabel} color={cat.color} size={BIG} />)}
                    {half ? <Symbol label={task.symbolLabel} color={cat.color} half size={BIG} /> : null}
                  </button>
                  {!task.hideBuildTargets ? <span className={`w-14 shrink-0 text-right text-[11px] font-black tabular-nums ${value === cat.count ? "text-emerald-300" : "text-amber-300"}`}>aim {cat.count}</span> : null}
                </div>
              );
            })}
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className="rounded-xl border-2 border-[#b9caaa] bg-[#fffaf0] p-3 text-[#244531]">
            <div className="mb-2 text-xs font-black uppercase tracking-[0.12em]">Drag a symbol into a row</div>
            <div className="flex flex-col gap-2">
              <DragPiece label={`Whole ${task.symbolLabel}, worth ${task.keyUnits} ${task.unitNoun}`} onPlace={place(2)} disabled={settled} className={piece}>
                <DataIcon name={task.symbolLabel} color={KEY_SYMBOL_COLOR} size={BIG} /> = {task.keyUnits}
              </DragPiece>
              {halfPiece ? (
                <DragPiece label={`Half ${task.symbolLabel}, worth ${task.keyUnits / 2} ${task.unitNoun}`} onPlace={place(1)} disabled={settled} className={piece}>
                  <span className="relative block overflow-hidden" style={{ width: BIG / 2, height: BIG }}><DataIcon name={task.symbolLabel} color={KEY_SYMBOL_COLOR} size={BIG} /></span>
                  <span className="pl-5">= {task.keyUnits / 2}</span>
                </DragPiece>
              ) : null}
            </div>
            <p className="mt-2 text-[13px] font-bold leading-snug text-[#496253]">Tap a symbol to add it to the chosen row. Tap a row&apos;s symbols to take the last one off.</p>
          </div>
          <div className="flex justify-center">
            <button type="button" onClick={submit} disabled={settled} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PictographCard({ task, onCorrect, onWrong }: Props) {
  const isBuild = task.mode === "build";
  const typed = typedGraphRead(useLessonLevel(), task);
  const [chosen, setChosen] = useState<string | null>(null);
  const [built, setBuilt] = useState<number[]>(() => task.categories.map(() => 0));
  const [settled, setSettled] = useState(false);

  // Build mode uses whole symbols only; the target is the row's symbol count.
  const targetSymbols = task.categories.map((c) => Math.round(c.count / task.keyUnits));
  const maxSymbols = Math.max(1, ...targetSymbols);

  function step(i: number, delta: number) {
    if (settled) return;
    setBuilt((b) => b.map((v, j) => (j === i ? Math.max(0, Math.min(maxSymbols + 1, v + delta)) : v)));
  }
  // Level 4 reads that work out a number: typed, then marked as the matching choice.
  function submitTyped(text: string) {
    if (settled || !text.trim()) return;
    setSettled(true);
    const option = optionForTyped(text, task.options ?? []);
    if (option && (task.correctOptionIds ?? []).includes(option.id)) onCorrect(option.id); else onWrong(option?.id ?? text);
  }
  function submit() {
    if (settled) return;
    if (isBuild) {
      setSettled(true);
      const ok = task.categories.every((_, i) => built[i] === targetSymbols[i]);
      if (ok) onCorrect(JSON.stringify(built)); else onWrong(built.join(","));
      return;
    }
    if (!chosen) return;
    setSettled(true);
    if ((task.correctOptionIds ?? []).includes(chosen)) onCorrect(chosen); else onWrong(chosen);
  }

  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />

      {isBuild && task.sourceFrequencies?.length ? <SourceFrequencies rows={task.sourceFrequencies} /> : null}

      {/* A number read off the pictograph is typed beside it. */}
      <div className={typed ? "grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_280px]" : undefined}>
      <div className="mx-auto max-w-lg rounded-2xl border border-[#f2bc45]/35 bg-gradient-to-b from-[#1c3226] to-[#101d15] p-4 shadow-[inset_0_1px_0_rgba(255,240,199,0.14),0_12px_32px_rgba(0,0,0,0.32)]">
        <KeyLegend task={task} />

        <div className="space-y-2">
          {task.categories.map((cat, i) => {
            const value = isBuild ? built[i]! * task.keyUnits : cat.count;
            const { whole, half } = symbolsFor(value, task.keyUnits);
            return (
              <div key={cat.id} className="flex items-center gap-2 rounded-lg bg-black/15 px-2 py-1.5">
                <div className="flex w-24 shrink-0 items-center gap-1 text-[12px] font-bold leading-tight text-white/90">
                  <span className="truncate">{cat.label}</span>
                  <OptionReadAloudButton text={cat.label} className="scale-75" />
                </div>
                <div className="flex min-h-[30px] flex-1 flex-wrap items-center gap-1">
                  {Array.from({ length: whole }, (_, s) => <Symbol key={s} label={task.symbolLabel} color={cat.color} />)}
                  {half ? <Symbol label={task.symbolLabel} color={cat.color} half /> : null}
                </div>
                {isBuild ? (
                  <div className="flex shrink-0 items-center gap-1">
                    {!task.hideBuildTargets ? <span className={`mr-1 w-12 text-right text-[11px] font-black tabular-nums ${built[i]! * task.keyUnits === cat.count ? "text-emerald-300" : "text-amber-300"}`}>aim {cat.count}</span> : null}
                    <button type="button" onClick={() => step(i, -1)} disabled={settled} aria-label={`remove a symbol from ${cat.label}`} className="grid h-8 w-8 place-items-center rounded-md border border-white/15 bg-white/5 text-white/70 transition hover:bg-white/10 disabled:opacity-40"><Minus className="h-4 w-4" /></button>
                    <button type="button" onClick={() => step(i, 1)} disabled={settled} aria-label={`add a symbol to ${cat.label}`} className="grid h-8 w-10 place-items-center rounded-md border border-[#f2bc45]/55 bg-[#f2bc45]/15 text-lg font-black text-[#fff0c7] transition hover:bg-[#f2bc45]/25 disabled:opacity-40">+</button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {isBuild ? (
          <div className="mt-2 text-center text-[11px] font-bold text-[#f2bc45]/70">Each symbol you add is worth {task.keyUnits} {task.unitNoun}.</div>
        ) : null}
      </div>
      {typed ? <SlimTypedAnswer tone="statistica" label="Type your answer" units={[task.unitNoun]} ready={!settled} waitingNote="" onSubmit={([typed]) => submitTyped(typed ?? "")} /> : null}
      </div>

      {typed || isBuild ? null : (
        <div className="mx-auto grid max-w-md gap-2" style={{ gridTemplateColumns: `repeat(${task.options?.length ?? 3}, minmax(0,1fr))` }}>
          {task.options?.map((option) => (
            <div key={option.id} className="relative">
              <button type="button" onClick={() => !settled && setChosen(option.id)} className={["min-h-12 w-full rounded-lg border-2 px-2 py-2 pr-8 text-center text-sm font-black transition", chosen === option.id ? "border-[#f06b64] bg-[#fff0df] text-[#5b2e27] ring-2 ring-[#f2bc45]/55" : "border-[#b9caaa] bg-[#fffaf0] text-[#244531] hover:border-[#f06b64]"].join(" ")}>{option.label}</button>
              <OptionReadAloudButton text={option.label} className="absolute right-1 top-1/2 -translate-y-1/2 scale-90" />
            </div>
          ))}
        </div>
      )}

      {typed ? null : <div className="flex justify-center">
        <button type="button" onClick={submit} disabled={settled || (!isBuild && !chosen)} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
      </div>}
    </div>
  );
}
