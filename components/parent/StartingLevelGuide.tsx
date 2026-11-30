"use client";

import { useState } from "react";
import { AlertTriangle, ArrowRight, Copy, FileText, MessageCircle } from "lucide-react";
import { ASSESSMENT_THRESHOLDS } from "@/lib/assessment-rules";
import { reportScoreRows, teacherLevelMessage } from "@/lib/parent-placement-guide";

const { pretestPassPercent, pretestTargetedMinimumPercent } = ASSESSMENT_THRESHOLDS;

const CHECK_RESULTS = [
  { score: `${pretestPassPercent}% or more`, result: "moves up to the next level's check." },
  { score: `${pretestTargetedMinimumPercent}% to ${pretestPassPercent - 1}%`, result: "works on the weeks with gaps." },
  { score: `Under ${pretestTargetedMinimumPercent}%`, result: "does the whole level from Week 1." },
];

const LEVEL_4_POINTS = [
  { score: "3.0", when: "Start of Year 4", align: "items-start text-left", achieved: false },
  { score: "3.5", when: "Halfway through", align: "items-center text-center", achieved: false },
  { score: "4.0", when: "End of Year 4", align: "items-end text-right", achieved: true },
];

const ICON_TILE = "grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#121314] text-[var(--reliq-lime)]";
const STEP = "border-l-2 border-[var(--reliq-lime)] pl-4";

/** How to choose a starting level: how the check works, what to ask the teacher and how to read a report. */
export default function StartingLevelGuide({ childName, levels }: { childName: string; levels: readonly string[] }) {
  return (
    <div className="space-y-5">
      <HowLevelsWork childName={childName} levels={levels} />
      <section className="space-y-4">
        <h2 className="font-display text-xl font-black">Before you choose, find out where {childName} is working</h2>
        <AskTheTeacher childName={childName} />
        <ReadTheReport levels={levels} />
      </section>
    </div>
  );
}

function StepHeading({ step, children }: { step: number; children: React.ReactNode }) {
  return <>
    <p className="font-display text-3xl font-black text-[var(--reliq-lime)]">{step}</p>
    <h3 className="mt-1 font-display text-lg font-black">{children}</h3>
  </>;
}

function ladderStyle(level: string) {
  if (level === "Year 3") return "bg-[var(--reliq-lime)] text-[#121314]";
  if (level === "Year 2") return "border border-[var(--reliq-lime)] text-[var(--reliq-lime)]";
  return "bg-white/10 text-white/70";
}

function HowLevelsWork({ childName, levels }: { childName: string; levels: readonly string[] }) {
  return (
    <section className="rounded-2xl bg-[#121314] p-5 text-white sm:p-7">
      <h2 className="inline-block rounded-md bg-[var(--reliq-lime)] px-2.5 py-1 text-xs font-black text-[#121314]">How levels work</h2>
      <div className="mt-5 grid gap-6 md:grid-cols-3">
        <div className={STEP}>
          <StepHeading step={1}>Choose the level they&apos;re working at</StepHeading>
          <p className="mt-1 text-sm text-white/75">Not always their school year. A Year 3 child can be working at Level 2 in number and Level 3 everywhere else.</p>
          <div className="mt-3 flex gap-1" aria-hidden="true">
            {levels.map((level, index) => <span key={level} className={`grid h-7 flex-1 place-items-center rounded text-xs font-black ${ladderStyle(level)}`}>{index === 0 ? "G" : index}</span>)}
          </div>
          <p className="mt-1.5 text-xs text-white/60">G = Ground (Prep). Each realm can be different.</p>
        </div>
        <div className={STEP}>
          <StepHeading step={2}>{childName} takes a quick check</StepHeading>
          <p className="mt-1 text-sm text-white/75">It&apos;s the pre-test: 20 questions in each realm, at the level you chose. Please don&apos;t help. RELIQ needs to see what {childName} can do alone.</p>
        </div>
        <div className={STEP}>
          <StepHeading step={3}>RELIQ sets the path</StepHeading>
          <ul className="mt-2 space-y-2 text-sm">
            {CHECK_RESULTS.map(({ score, result }) => <li key={score} className="flex gap-2">
              <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-[var(--reliq-lime)]" aria-hidden="true" />
              <span><b>{score}</b> <span className="text-white/75">{result}</span></span>
            </li>)}
          </ul>
          <p className="mt-2 text-xs text-white/60">At Ground, everyone starts at Week 1. The check just records a starting score.</p>
        </div>
      </div>
      <div className="mt-6 flex gap-3 rounded-xl border border-amber-300/40 bg-amber-300/10 p-4">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
        <p className="text-sm text-white/80"><b className="text-amber-200">The check can move a child up, but never down.</b> If you&apos;re unsure, choose the lower level. If {childName} scores under {pretestTargetedMinimumPercent}%, ask the teacher whether to lower the level before the first lesson.</p>
      </div>
    </section>
  );
}

const COPY_LABELS = { idle: "Copy message", copied: "Copied", failed: "Select the text to copy" } as const;

function AskTheTeacher({ childName }: { childName: string }) {
  const [copyState, setCopyState] = useState<keyof typeof COPY_LABELS>("idle");
  const message = teacherLevelMessage(childName);

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  return (
    <div className="rounded-2xl border-2 border-[#121314] bg-white p-5">
      <div className="flex items-center gap-4">
        <div className={ICON_TILE}><MessageCircle className="h-6 w-6" aria-hidden="true" /></div>
        <div>
          <span className="rounded-md bg-[var(--reliq-lime)] px-2 py-0.5 text-xs font-black text-[#121314]">Best way</span>
          <h3 className="mt-1 font-display text-lg font-black">Ask {childName}&apos;s teacher</h3>
        </div>
      </div>
      <p className="mt-3 text-sm text-slate-600">The teacher can tell you the level for each area of maths. Send this message:</p>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1 select-text rounded-lg bg-[#F4F4F1] p-3 text-sm text-slate-700">{message}</p>
        <button type="button" onClick={() => void copyMessage()} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-[var(--reliq-lime)] px-4 text-sm font-black text-[#121314] hover:bg-[var(--reliq-lime-hover)]">
          <Copy className="h-4 w-4" aria-hidden="true" /> <span aria-live="polite">{COPY_LABELS[copyState]}</span>
        </button>
      </div>
    </div>
  );
}

function ReadTheReport({ levels }: { levels: readonly string[] }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-4">
        <div className={ICON_TILE}><FileText className="h-6 w-6" aria-hidden="true" /></div>
        <h3 className="font-display text-lg font-black">Or check the school report</h3>
      </div>
      <p className="mt-3 text-sm text-slate-600">On Victorian reports, <b>2.0 means Level 2 is achieved</b>, so the next step is Level 3.</p>
      <div className="mt-3 grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <div className="rounded-lg bg-[#121314] p-5 text-white">
          <p className="text-sm font-black text-[var(--reliq-lime)]">Example: Level 4</p>
          <div className="relative mt-5 flex justify-between text-sm">
            <span className="absolute left-2 right-2 top-[7px] h-0.5 bg-white/25" aria-hidden="true" />
            {LEVEL_4_POINTS.map(({ score, when, align, achieved }) => <div key={score} className={`relative flex flex-col ${align}`}>
              <span className={`h-4 w-4 rounded-full border-2 border-[var(--reliq-lime)] ${achieved ? "bg-[#121314]" : "bg-[var(--reliq-lime)]"}`} aria-hidden="true" />
              <b className="mt-2 font-display text-xl">{score}</b>
              <span className="text-white/75">{when}</span>
            </div>)}
          </div>
          <p className="mt-6 text-white/85"><b className="text-white">3.0 or 3.5: start at Level 4.</b> At 4.0, Level 4 is achieved, so start at Level 5.</p>
          <p className="mt-4 border-t border-white/15 pt-4 text-white/85">In Year 4 but scored <b className="text-white">2.5</b>? That&apos;s halfway through Level 3, so <b className="text-[var(--reliq-lime)]">start at Level 3</b>.</p>
        </div>
        <table className="w-full self-start overflow-hidden rounded-lg border border-slate-200 text-left text-sm">
          <thead className="bg-[#F4F4F1] text-xs text-slate-600"><tr><th className="px-3 py-1.5">Maths score</th><th className="px-3 py-1.5 text-right">Start at</th></tr></thead>
          <tbody>{reportScoreRows(levels).map(({ score, startAt }) => <tr key={score} className="border-t border-slate-200">
            <td className="px-3 py-1.5 font-bold">{score}</td><td className="px-3 py-1.5 text-right font-black">{startAt}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-slate-600">Only one score for maths? It can hide a gap in one area, so ask the teacher about each area. Outside Victoria, ask the teacher.</p>
    </div>
  );
}
