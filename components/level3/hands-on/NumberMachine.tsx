"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { ChoiceRow, DragCheckButton, NumberBox } from "@/components/drag/DragTaskKit";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { ruleHolds, type Level3HandsOn, type PatternCheck } from "@/lib/level3-hands-on";

type Mark = { onCorrect?: (response?: string) => void; onWrong?: (studentAnswer?: string) => void };
type Machine = Extract<Level3HandsOn, { kind: "machine" }>;
type Decision = Extract<Level3HandsOn, { kind: "decision" }>;

/** The lesson's own follow-up, as it always was: which statement describes the outputs? */
function PatternQuestion({ pattern, onCorrect, onWrong }: { pattern: PatternCheck } & Mark) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="rounded-xl border-2 border-[#bbf7d0] bg-[#f0fdf4] p-4">
      <div className="text-[17px] font-black text-[#14532d]">Which statement describes the pattern?</div>
      <div className="mt-3 grid gap-2">
        {pattern.options.map((option) => (
          <div key={option} className={`flex min-h-14 overflow-hidden rounded-xl border-2 bg-white ${picked === option ? "border-[#16a34a]" : "border-[#d1e7dd]"}`}>
            <button type="button" data-pattern-option={option} onClick={() => setPicked(option)} className="min-w-0 flex-1 px-4 py-3 text-left text-[17px] font-bold text-[#0f2f2a]">{option}</button>
            <div className="grid w-14 place-items-center border-l border-[#d1e7dd]"><ReadAloudBtn text={option} /></div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-end">
        <DragCheckButton label="Check pattern" disabled={!picked} onClick={() => picked && (picked === pattern.answer ? onCorrect?.(picked) : onWrong?.(picked))} />
      </div>
    </div>
  );
}

/** The machine itself: the number going in, the rule, and what comes out. */
function MachineBox({ rule, input, output }: { rule: string; input: number | null; output: string }) {
  return (
    <div className="flex flex-col items-center gap-1" aria-hidden>
      <span className={`rounded-full px-3 py-0.5 text-[15px] font-extrabold ${input === null ? "invisible" : "bg-[#fff7ed] text-[#c2410c]"}`}>{input ?? 0} goes in</span>
      <div className="h-4 w-14 rounded-t-lg bg-[#0f766e]" />
      <div className="relative grid h-[130px] w-[170px] place-items-center rounded-[22px] bg-[#134e4a] shadow-[inset_0_-6px_0_rgba(0,0,0,0.25)]">
        <span className="absolute left-3 top-3 flex gap-1.5"><span className="h-3 w-3 rounded-full bg-[#2dd4bf]" /><span className="h-3 w-3 rounded-full bg-[#fbbf24]" /></span>
        <span className="grid h-[84px] w-[84px] place-items-center rounded-full border-[5px] border-[#2dd4bf] bg-[#ecfdf5] font-[family-name:var(--font-display)] text-[30px] font-black text-[#134e4a]">{rule}</span>
      </div>
      <div className="h-4 w-12 bg-[#0f766e]" />
      <span className="grid h-[48px] min-w-[64px] place-items-center rounded-xl bg-[#f97316] px-3 font-[family-name:var(--font-display)] text-[26px] font-black text-white">{output}</span>
    </div>
  );
}

/**
 * Run the number machine (Level 3 Week 10 Lesson 1): tap Run step and the number drops into the
 * machine; the child types what comes out on the output tape, one output at a time. A slip on
 * outputs 1-3 is shown and fixed on the spot; output 4 is the task's answer, then the lesson's own
 * pattern question follows. The steps, numbers and answers are the lesson's own.
 */
export function NumberMachine({ plan, onCorrect, onWrong }: { plan: Machine } & Mark) {
  const [ran, setRan] = useState(0);
  const [done, setDone] = useState(0);
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const [answered, setAnswered] = useState(false);
  const [slip, setSlip] = useState(false);
  const running = ran > done;
  const input = ran >= 2 ? plan.outputs[ran - 2]! : ran === 1 ? plan.start : null;
  const activeStep = ran <= 1 ? 0 : 1;

  function check() {
    if (!running || !typed) return;
    const expected = plan.outputs[done]!;
    setSlip(Number(typed) !== expected);
    if (Number(typed) === expected) {
      setDone(done + 1);
      setTyped("");
      setNote(done === 0 ? `Output 1 is the starting number, ${expected}. Now ${expected} goes in.` : `${plan.outputs[done - 1]} + ${plan.step} = ${expected} ✓ Now ${expected} goes in.`);
      if (done === 3) { setAnswered(true); setNote(`Output 4 is ${expected}.`); }
      return;
    }
    if (done === 3) {
      setNote(`${plan.outputs[2]} + ${plan.step} = ${expected}.`);
      onWrong?.(typed);
      return;
    }
    setNote(done === 0 ? "Output 1 is the starting number." : `Not quite: ${plan.outputs[done - 1]} + ${plan.step} = ?`);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_200px_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          <div className="text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">The steps · start at {plan.start}</div>
          {plan.steps.map((step, index) => (
            <div key={step} className={`flex items-center gap-3 rounded-xl border-2 bg-white px-3 py-2 ${ran > 0 && index === activeStep && !answered ? "border-[#0f9f8f] bg-[#f0fdfa]" : "border-[#cdebe4]"}`}>
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[15px] font-black ${ran > 0 && index === activeStep ? "bg-[#0f766e] text-white" : "bg-[#d1e7dd] text-[#134e4a]"}`}>{index + 1}</span>
              <span className="min-w-0 flex-1 text-[16px] font-bold text-[#0f2f2a]">{step}</span>
              <ReadAloudBtn text={step} />
            </div>
          ))}
          <button
            type="button"
            data-run-step
            disabled={running || answered}
            onClick={() => { setRan(ran + 1); setNote(""); }}
            className="min-h-[60px] rounded-xl border-b-[5px] border-[#134e4a] bg-[#0f766e] text-[22px] font-extrabold text-white disabled:opacity-40"
          >
            Run step {ran === 0 ? 1 : 2}
          </button>
        </div>
        <MachineBox rule={ran <= 1 ? "Start" : `+${plan.step}`} input={running ? input : null} output={running ? "?" : done ? String(plan.outputs[done - 1]) : "?"} />
        <div className="flex flex-col gap-2">
          <div className="text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">Output tape</div>
          {plan.outputs.map((value, index) => (
            <div key={index} className={`flex h-[58px] items-center gap-3 rounded-xl border-2 px-4 ${index < done ? "border-[#86efac] bg-[#f0fdf4]" : index === done && running ? "border-[#0f9f8f] bg-[#f0fdfa]" : "border-[#cdebe4] bg-white"}`}>
              <span className="w-[76px] text-[15px] font-extrabold text-[#3f5f59]">Output {index + 1}</span>
              {index < done ? <span className="font-[family-name:var(--font-display)] text-[28px] font-black text-[#14532d]">{value} ✓</span> : index === done && running ? (
                <span className={slip ? "rounded-xl [&_input]:border-[#ea580c] [&_input]:bg-[#fff7ed]" : ""}>
                  <NumberBox value={typed} onChange={(value) => { setTyped(value); setSlip(false); }} label={`Output ${index + 1}`} onEnter={check} width="w-[110px]" />
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3">
        <span aria-live="polite" className="min-w-[220px] flex-1 text-[18px] font-bold text-[#134e4a]">{note || (running ? `Type output ${done + 1} on the tape.` : answered ? "" : "Run a step, then type what comes out.")}</span>
        {note ? <ReadAloudBtn text={note} /> : null}
        {running ? <DragCheckButton onClick={check} disabled={!typed} label={done === 3 ? "Check answer" : "Check"} /> : null}
      </div>
      {answered ? <PatternQuestion pattern={plan.pattern} onCorrect={onCorrect} onWrong={onWrong} /> : null}
    </div>
  );
}

/**
 * Decision paths (Level 3 Week 10 Lesson 2): the number token is dragged down the rules (or
 * tapped to test the next rule). Each rule says yes or no for that number, and the token stops at
 * the first rule that is true; then the code is picked as the lesson always asked, and the
 * lesson's pattern question follows.
 */
export function DecisionPath({ plan, onCorrect, onWrong }: { plan: Decision } & Mark) {
  const [tested, setTested] = useState(0);
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState(false);
  const stopped = tested > 0 && ruleHolds(plan.rules[tested - 1]!, plan.value);
  const say = (index: number) => {
    const rule = plan.rules[index]!;
    if (rule.test === "otherwise") return `None of the rules before were true, so ${plan.value} outputs ${rule.output}.`;
    const question = rule.test === "even" ? `Is ${plan.value} even?` : `Does ${plan.value} end in ${rule.digit}?`;
    return ruleHolds(rule, plan.value) ? `${question} Yes. Output ${rule.output} and stop.` : `${question} No. Go to the next rule.`;
  };

  function test(target: string | null) {
    if (stopped) return;
    const index = target ? Number(target.replace("rule-", "")) : tested;
    if (index !== tested) {
      setNote(index > tested ? `Rules go in order: test rule ${tested + 1} first.` : "That rule is already tested.");
      return;
    }
    setTested(tested + 1);
    setNote(say(index));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 md:grid-cols-[150px_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] p-3">
          <span className="text-[13px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">Input number</span>
          {stopped ? (
            <span className="grid h-[72px] w-[110px] place-items-center rounded-2xl border-b-[5px] border-[#c2410c] bg-[#f97316] font-[family-name:var(--font-display)] text-[34px] font-black text-white opacity-40">{plan.value}</span>
          ) : (
            <DragPiece
              label={`The number ${plan.value}. Drag it onto the next rule, or tap to test the next rule`}
              accepts={(target) => target.startsWith("rule-")}
              onPlace={test}
              className="grid h-[72px] w-[110px] place-items-center rounded-2xl border-b-[5px] border-[#c2410c] bg-[#f97316] font-[family-name:var(--font-display)] text-[34px] font-black text-white"
            >
              {plan.value}
            </DragPiece>
          )}
          <span className="text-center text-[14px] font-bold text-[#3f5f59]">{stopped ? "Stopped" : `Test rule ${tested + 1}`}</span>
        </div>
        <div className="flex flex-col gap-2">
          {plan.rules.map((rule, index) => {
            const done = index < tested;
            const yes = done && ruleHolds(rule, plan.value);
            return (
              <div
                key={rule.text}
                data-drop-target={!stopped ? `rule-${index}` : undefined}
                data-rule={index}
                className={`flex min-h-[58px] items-center gap-3 rounded-xl border-2 px-3 py-2 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 ${yes ? "border-[#16a34a] bg-[#f0fdf4]" : done ? "border-[#cbd5e1] bg-[#f1f5f9] opacity-70" : index === tested && !stopped ? "border-[#0f9f8f] bg-white" : "border-[#cdebe4] bg-white"}`}
              >
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[15px] font-black ${yes ? "bg-[#16a34a] text-white" : "bg-[#d1e7dd] text-[#134e4a]"}`}>{index + 1}</span>
                <span className="min-w-0 flex-1 text-[16px] font-bold text-[#0f2f2a]">{rule.text}</span>
                {done ? <span className={`rounded-full px-3 py-1 text-[14px] font-black ${yes ? "bg-[#16a34a] text-white" : "bg-[#e2e8f0] text-[#475569]"}`}>{yes ? (rule.test === "otherwise" ? "Stop" : "Yes · stop") : "No"}</span> : null}
                {yes ? <span className="grid h-[44px] min-w-[44px] place-items-center rounded-xl bg-[#f97316] px-2 font-[family-name:var(--font-display)] text-[24px] font-black text-white">{plan.value}</span> : null}
                <ReadAloudBtn text={rule.text} />
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3">
        <span aria-live="polite" className="min-w-[220px] flex-1 text-[18px] font-bold text-[#134e4a]">{note || "Drag the number down the rules in order. It stops at the first rule that is true."}</span>
        {note ? <ReadAloudBtn text={note} /> : null}
      </div>
      {!picked ? (
        <ChoiceRow options={plan.options} ready={stopped} waitingNote="The codes open when the number stops." onChoose={(option) => (option === plan.answer ? setPicked(true) : onWrong?.(option))} />
      ) : (
        <PatternQuestion pattern={plan.pattern} onCorrect={onCorrect} onWrong={onWrong} />
      )}
    </div>
  );
}
