"use client";

import { DragTaskCard } from "@/components/drag/DragTaskKit";
import FillBarModel from "@/components/level3/hands-on/FillBarModel";
import BalanceIt from "@/components/pattern-peaks/BalanceIt";
import type { PatternHandsOn } from "@/lib/pattern-level3-hands-on";

type Mark = { onCorrect?: (response?: string) => void; onWrong?: (studentAnswer?: string) => void };

/** A Level 3 or 4 Pattern Peaks lesson question worked out by hand first (lib/pattern-level3-hands-on and lib/pattern-level4-hands-on decide which). */
export default function PatternHandsOnTask({ plan, prompt, onCorrect, onWrong }: { plan: PatternHandsOn; prompt: string } & Mark) {
  return (
    <DragTaskCard badge={plan.kind === "balance" ? "Balance both sides" : plan.steps[0]?.sign === "+" ? "Bar model" : "Use the inverse"} prompt={prompt}>
      {plan.kind === "balance"
        ? <BalanceIt plan={plan} onCorrect={onCorrect} onWrong={onWrong} />
        : <FillBarModel plan={plan} onCorrect={onCorrect} onWrong={onWrong} />}
    </DragTaskCard>
  );
}
