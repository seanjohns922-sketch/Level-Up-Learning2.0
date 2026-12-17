"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragCheckButton, NumberBox } from "@/components/drag/DragTaskKit";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import ResponseRow from "@/components/level3/hands-on/ResponseRow";
import type { BarStep, Level3HandsOn } from "@/lib/level3-hands-on";

type Plan = Extract<Level3HandsOn, { kind: "bar" }>;
type Slot = "whole" | "a" | "b";
const minus = (sign: BarStep["sign"]) => (sign === "+" ? "+" : "−");

/** What each slot of a step's bar holds: take-away puts the start in the whole, adding puts both numbers in the parts. */
function slotsOf(step: BarStep): Record<Slot, number | null> {
  return step.sign === "-" ? { whole: step.from, a: step.change, b: null } : { whole: null, a: step.from, b: step.change };
}

/** Where a number belongs on the bar, for a tap (or the first empty part when both parts take it). */
function homeOf(step: BarStep, value: number, filled: Partial<Record<Slot, number>>): Slot | null {
  const slots = slotsOf(step);
  const homes = (Object.keys(slots) as Slot[]).filter((slot) => slots[slot] === value || (step.sign === "+" && slot !== "whole" && (value === step.from || value === step.change)));
  return homes.find((slot) => filled[slot] === undefined) ?? null;
}

/** One part-part-whole bar: the whole on top, the two parts below, sized to their numbers. */
function Bar({ step, filled, live }: { step: BarStep; filled: Partial<Record<Slot, number>>; live: boolean }) {
  const slots = slotsOf(step);
  const total = step.sign === "-" ? step.from : step.result;
  const partA = step.sign === "-" ? step.change : step.from;
  const share = Math.min(80, Math.max(20, (partA / total) * 100));
  const cell = (slot: Slot, label: string) => {
    const unknown = slots[slot] === null;
    const value = filled[slot];
    const tone = unknown
      ? "border-[#f97316] bg-[#fff7ed] text-[#c2410c]"
      : value !== undefined
        ? slot === "whole" ? "border-[#0f766e] bg-[#0f766e] text-white" : "border-[#0f9f8f] bg-[#ccfbf1] text-[#134e4a]"
        : "border-dashed border-[#0f9f8f] bg-[#f0fdfa] text-[#3f5f59]";
    return (
      <div
        data-drop-target={live && !unknown && value === undefined ? `bar-${slot}` : undefined}
        data-bar-slot={slot}
        className={`flex h-[64px] min-w-0 items-center justify-center gap-2 rounded-xl border-[2.5px] px-3 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 ${tone}`}
      >
        <span className="font-[family-name:var(--font-display)] text-[28px] font-black">{unknown ? "?" : value ?? ""}</span>
        <span className="text-[14px] font-bold opacity-80">{unknown || value !== undefined ? label : `${label}: drop here`}</span>
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-2 rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] p-3">
      {cell("whole", "the whole")}
      <div className="grid gap-2" style={{ gridTemplateColumns: `${share}fr ${100 - share}fr` }}>
        {cell("a", "part")}
        {cell("b", "part")}
      </div>
    </div>
  );
}

/**
 * Fill the bar model (Level 3 Week 4 Lesson 3, Week 6): the numbers of the fact or story are dragged
 * into a part-part-whole bar (or tapped into place), one bar per step. A number dropped in the
 * wrong place is sent back with why. The bar then reads the calculation ("126 − 75 = ?"); a first
 * step's result is typed to carry it into the next bar, and the final answer is typed or chosen as
 * the lesson always asked. The question and its answer are unchanged.
 */
export default function FillBarModel({ plan, onCorrect, onWrong }: {
  plan: Plan;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [filled, setFilled] = useState<Partial<Record<Slot, number>>>({});
  const [note, setNote] = useState("");
  const [result, setResult] = useState("");
  const [resultWrong, setResultWrong] = useState(false);

  const step = plan.steps[stepIndex]!;
  const last = stepIndex === plan.steps.length - 1;
  const chips = [step.from, step.change];
  const placedCount = Object.keys(filled).length;
  const barDone = placedCount === 2;
  const says = `${step.from} ${minus(step.sign)} ${step.change} = ?`;

  function place(value: number, slot: Slot | null) {
    if (barDone) return;
    const target = slot ?? homeOf(step, value, filled);
    const slots = slotsOf(step);
    const fits = target !== null && filled[target] === undefined && slots[target] !== null && (slots[target] === value || (step.sign === "+" && target !== "whole"));
    if (!fits) {
      setNote(step.sign === "-"
        ? value === step.from ? `${value} is the whole: all of them before any are taken away.` : `${value} is a part: the part taken away.`
        : `${value} is a part. The whole is what you get when both parts join, so it is still unknown.`);
      return;
    }
    setNote("");
    setFilled({ ...filled, [target]: value });
  }

  function carry() {
    if (!result) return;
    if (Number(result) !== step.result) {
      // A slip in the first step is shown here and fixed; the task is marked on its final answer.
      setResultWrong(true);
      setNote(`Not quite. Work out ${step.from} ${minus(step.sign)} ${step.change} again.`);
      return;
    }
    setStepIndex(stepIndex + 1);
    setFilled({});
    setResult("");
    setResultWrong(false);
    setNote("");
  }

  const usedChip = (value: number, index: number) => {
    const values = Object.values(filled);
    // With two equal numbers, each chip is used once.
    return values.filter((v) => v === value).length > chips.slice(0, index).filter((v) => v === value).length;
  };

  return (
    <div className="flex flex-col gap-3">
      {plan.steps.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {plan.steps.map((done, index) => (
            <span key={index} className={`rounded-full px-3 py-1 text-[15px] font-extrabold ${index === stepIndex ? "bg-[#0f766e] text-white" : index < stepIndex ? "bg-[#dcfce7] text-[#166534]" : "bg-white text-[#3f5f59] shadow-sm"}`}>
              Step {index + 1}{index < stepIndex ? `: ${done.from} ${minus(done.sign)} ${done.change} = ${done.result} ✓` : ""}
            </span>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">{plan.knownFact ? "Known fact" : `Step ${stepIndex + 1} numbers`}</span>
        {plan.knownFact ? <span className="rounded-xl bg-[#0f2f2a] px-4 py-2 font-[family-name:var(--font-display)] text-[24px] font-black text-white">{plan.knownFact}</span> : null}
        {chips.map((value, index) => (
          <DragPiece
            key={`${stepIndex}-${index}`}
            label={`The number ${value}. Drag it into the bar, or tap to put it in place`}
            accepts={(target) => target.startsWith("bar-")}
            disabled={usedChip(value, index) || barDone}
            onPlace={(target) => place(value, target ? (target.slice(4) as Slot) : null)}
            className="grid h-[58px] min-w-[86px] place-items-center rounded-xl border-2 border-b-[5px] border-[#0f766e] bg-[#14b8a6] px-4 font-[family-name:var(--font-display)] text-[26px] font-black text-white disabled:opacity-30"
          >
            {value}
          </DragPiece>
        ))}
        <span className="min-w-[200px] flex-1 text-[17px] font-bold text-[#3f5f59]">Drag the numbers into the bar. The bar shows how they fit.</span>
      </div>

      <Bar step={step} filled={filled} live={!barDone} />

      <div className={`flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 ${note && !barDone ? "bg-[#fff7ed]" : "bg-[#f0fbf8]"}`}>
        <span className="text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">The bar says</span>
        <span className="font-[family-name:var(--font-display)] text-[26px] font-black text-[#0f2f2a]">{barDone ? says : "…"}</span>
        <span aria-live="polite" className={`min-w-[200px] flex-1 text-[17px] font-bold ${note && !barDone ? "text-[#9a3412]" : "text-[#3f5f59]"}`}>
          {note || (barDone
            ? (step.sign === "-" ? "Take one part from the whole: the other part is left." : "Join the two parts to make the whole.")
            : stepIndex > 0 && !placedCount ? `Step 1 made ${plan.steps[0]!.result}. It starts this bar.` : "")}
        </span>
        {note ? <ReadAloudBtn text={note} /> : null}
      </div>

      {!last ? (
        <div className={`flex flex-wrap items-center justify-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-4 ${barDone ? "" : "opacity-55"}`}>
          <span className="text-[22px] font-extrabold">Step {stepIndex + 1}: {step.from} {minus(step.sign)} {step.change} =</span>
          <span className={resultWrong ? "rounded-xl [&_input]:border-[#ea580c] [&_input]:bg-[#fff7ed]" : ""}>
            <NumberBox value={result} onChange={(value) => { setResult(value); setResultWrong(false); }} label={`Step ${stepIndex + 1} answer`} disabled={!barDone} onEnter={carry} />
          </span>
          <DragCheckButton onClick={carry} disabled={!barDone || !result} />
        </div>
      ) : (
        <ResponseRow
          response={plan.response}
          label={`${step.from} ${minus(step.sign)} ${step.change} =`}
          ready={barDone}
          waitingNote="The answer opens when both numbers are in the bar."
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      )}
    </div>
  );
}
