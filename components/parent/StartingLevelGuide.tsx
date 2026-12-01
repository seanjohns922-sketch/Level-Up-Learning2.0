"use client";

import { AlertTriangle, ArrowRight } from "lucide-react";
import StartingLevelCalculator from "@/components/parent/StartingLevelCalculator";
import { ASSESSMENT_THRESHOLDS } from "@/lib/assessment-rules";
import type { HomeRealmOption } from "@/lib/parent-placement-guide";

const { pretestPassPercent, pretestTargetedMinimumPercent } = ASSESSMENT_THRESHOLDS;

const CHECK_RESULTS = [
  { score: `${pretestPassPercent}% or more`, result: "moves up to the next level's check." },
  { score: `${pretestTargetedMinimumPercent}% to ${pretestPassPercent - 1}%`, result: "works on the weeks with gaps." },
  { score: `Under ${pretestTargetedMinimumPercent}%`, result: "does the whole level from Week 1." },
];

const STEP = "border-l-2 border-[var(--reliq-lime)] pl-4";

/** How to choose a starting level: how the check works, then the level to start at from a school report. */
export default function StartingLevelGuide({ childName, levels, realms, onUseLevel }: { childName: string; levels: readonly string[]; realms: readonly HomeRealmOption[]; onUseLevel?: (level: number) => void }) {
  return (
    <div className="space-y-5">
      <HowLevelsWork childName={childName} levels={levels} />
      <StartingLevelCalculator childName={childName} levels={levels} realms={realms} onUseLevel={onUseLevel} />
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
