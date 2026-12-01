"use client";

import { useState, type ReactNode } from "react";
import { Copy, MessageCircle } from "lucide-react";
import { parentLevelLabel } from "@/lib/parent-curriculum";
import { parentRealmNames } from "@/lib/parent-insights";
import { realmsAboveLevel, type HomeRealmOption } from "@/lib/parent-placement-guide";
import {
  AUSTRALIAN_STATES,
  DEFAULT_RESULT_LABEL,
  RESULT_NOT_LISTED,
  STATE_REPORTS,
  startingLevelFromReport,
  teacherLevelMessage,
  type AustralianState,
  type StartingLevelAnswer,
} from "@/lib/parent-starting-level";

const FOCUS = "focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-[#121314]";

type CalculatorProps = {
  childName: string;
  levels: readonly string[];
  realms: readonly HomeRealmOption[];
  /** Fills in the suggested level. Left out where each change saves straight away. */
  onUseLevel?: (level: number) => void;
};

/** State, the report's school year and maths result in; a suggested starting level out. */
export default function StartingLevelCalculator({ childName, levels, realms, onUseLevel }: CalculatorProps) {
  const [state, setState] = useState<AustralianState | null>(null);
  const [year, setYear] = useState("");
  const [result, setResult] = useState("");

  const report = state ? STATE_REPORTS[state] : null;
  const results = report && year ? report.results(Number(year)) : [];
  const answer = startingLevelFromReport(state, year ? Number(year) : null, result);
  // The first year of school, and reports we can't read, don't need a result.
  const needsResult = !year || (year !== "0" && results.length > 0);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
      <h2 className="font-display text-2xl font-black">Where should {childName} start?</h2>
      <p className="mt-1 text-slate-600">Use {childName}&apos;s latest school report.</p>

      <p className="mt-6 font-black">State or territory</p>
      <div className="mt-1.5 grid grid-cols-4 gap-2 sm:grid-cols-8" role="group" aria-label="State or territory">
        {AUSTRALIAN_STATES.map((code) => (
          <button
            key={code}
            type="button"
            aria-label={STATE_REPORTS[code].name}
            aria-pressed={code === state}
            onClick={() => { setState(code); setResult(""); }}
            className={`min-h-12 rounded-md border-2 font-black ${FOCUS} ${code === state ? "border-[#121314] bg-[#121314] text-[var(--reliq-lime)]" : "border-slate-200 bg-white hover:border-[#121314]"}`}
          >
            {code}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Picker label="School year on the report" value={year} disabled={!report} onChange={(value) => { setYear(value); setResult(""); }}>
          {levels.map((level, index) => <option key={level} value={index}>{index === 0 ? report?.firstYear ?? level : level}</option>)}
        </Picker>
        {needsResult ? (
          <Picker label={report?.resultLabel ?? DEFAULT_RESULT_LABEL} value={result} disabled={!year} onChange={setResult}>
            {results.map(({ label, value }) => <option key={value} value={value}>{label}</option>)}
            <option value={RESULT_NOT_LISTED}>Something else</option>
          </Picker>
        ) : null}
      </div>
      <p className="mt-3 text-sm text-slate-600">Use the report&apos;s year, even if {childName} has moved up. Marked on work from a different year level? Ask the teacher instead.</p>

      <div aria-live="polite">
        <Answer answer={answer} childName={childName} levels={levels} realms={realms} onUseLevel={onUseLevel} />
      </div>
      <AskTheTeacher key={state ?? "none"} message={teacherLevelMessage(childName, state)} heading={askHeading(answer)} />
    </section>
  );
}

function askHeading(answer: StartingLevelAnswer) {
  if (answer.kind === "incomplete") return "No report? Ask the teacher";
  if (answer.kind === "ask-teacher") return "Send them this message";
  if (answer.checkWithTeacher) return "Ask the teacher";
  return "Want to be sure? Ask the teacher";
}

function Picker({ label, value, onChange, disabled, children }: { label: string; value: string; onChange: (value: string) => void; disabled: boolean; children: ReactNode }) {
  return (
    <label className={`block ${disabled ? "opacity-50" : ""}`}>
      <span className="font-black">{label}</span>
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} className={`mt-1.5 h-14 w-full rounded-lg border-2 border-slate-300 bg-white px-4 text-lg font-bold ${FOCUS}`}>
        <option value="" disabled>Choose</option>
        {children}
      </select>
    </label>
  );
}

function Answer({ answer, childName, levels, realms, onUseLevel }: CalculatorProps & { answer: StartingLevelAnswer }) {
  if (answer.kind === "incomplete") return null;
  if (answer.kind === "ask-teacher") {
    return (
      <div className="mt-6 rounded-xl bg-[#121314] p-6 text-center text-white">
        <p className="font-display text-3xl font-black text-[var(--reliq-lime)]">Ask the teacher</p>
        <p className="mt-3 text-white/85">They can tell you the right level for {childName}.</p>
      </div>
    );
  }

  const { level } = answer;
  return (
    <div className="mt-6 rounded-xl bg-[#121314] p-6 text-center text-white">
      <p className="font-bold text-white/75">Suggested starting level</p>
      <p className="mt-1 font-display text-4xl font-black sm:text-5xl text-[var(--reliq-lime)]">{parentLevelLabel(levels[level]!)}</p>
      <p className="mt-3 text-lg font-bold">{realmsCovered(realms, level, Boolean(onUseLevel))}</p>
      <p className="mt-1 text-sm text-white/75">{answerNote(answer, childName)}</p>
      {onUseLevel ? (
        <button type="button" onClick={() => onUseLevel(level)} className="mt-5 min-h-12 w-full rounded-md bg-[var(--reliq-lime)] px-6 font-black text-[#121314] hover:bg-[var(--reliq-lime-hover)] focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-white sm:w-auto">
          Use these levels
        </button>
      ) : null}
      <p className="mt-4 border-t border-white/15 pt-4 text-sm text-white/75">
        <b className="text-white">Separate results for each area?</b> Use the calculator for each one, then set its realm below.
      </p>
    </div>
  );
}

function realmsCovered(realms: readonly HomeRealmOption[], level: number, fillsIn: boolean) {
  const waiting = realmsAboveLevel(realms, level).map(({ realmId }) => realmId);
  if (waiting.length === 0) return "For all realms";
  const one = waiting.length === 1;
  const notYet = fillsIn ? `${one ? "It's" : "They're"} “Not yet” for now.` : `Choose “Not yet” for ${one ? "it" : "them"}.`;
  return `For every realm except ${parentRealmNames(waiting, "and")}. ${notYet}`;
}

function answerNote({ level, checkWithTeacher }: { level: number; checkWithTeacher: boolean }, childName: string) {
  if (checkWithTeacher) return "Check with the teacher before you start.";
  if (level === 0) return "Everyone starts Ground at Week 1.";
  return `We start low on purpose. If it's too easy, the check can move ${childName} up.`;
}

const COPY_LABELS = { idle: "Copy message", copied: "Copied", failed: "Select the text to copy" } as const;

function AskTheTeacher({ message, heading }: { message: string; heading: string }) {
  const [copyState, setCopyState] = useState<keyof typeof COPY_LABELS>("idle");

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-slate-200 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <MessageCircle className="hidden h-6 w-6 shrink-0 sm:block" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 className="font-black">{heading}</h3>
          <p className="text-sm text-slate-600">If they suggest a different level for any area, use theirs.</p>
        </div>
        <button type="button" onClick={() => void copyMessage()} className={`inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-md bg-[var(--reliq-lime)] px-5 font-black text-[#121314] hover:bg-[var(--reliq-lime-hover)] ${FOCUS}`}>
          <Copy className="h-4 w-4" aria-hidden="true" /> <span aria-live="polite">{COPY_LABELS[copyState]}</span>
        </button>
      </div>
      {copyState === "failed" ? <p className="mt-3 select-text rounded-lg bg-[#F4F4F1] p-3 text-sm text-slate-700">{message}</p> : null}
    </div>
  );
}
