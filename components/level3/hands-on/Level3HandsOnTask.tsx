"use client";

import { DragTaskCard } from "@/components/drag/DragTaskKit";
import ChooseJumps from "@/components/level3/hands-on/ChooseJumps";
import ColumnTrade from "@/components/level3/hands-on/ColumnTrade";
import FillBarModel from "@/components/level3/hands-on/FillBarModel";
import RegroupTens from "@/components/level3/hands-on/RegroupTens";
import type { Level3HandsOn } from "@/lib/level3-hands-on";
import type { Year2QuestionData } from "@/data/activities/year2/lessonEngine";

const BADGE: Record<Level3HandsOn["kind"], (plan: Level3HandsOn) => string> = {
  column: (plan) => (plan.kind === "column" && plan.operation === "-" ? "Long subtraction" : "Long addition"),
  regroup: () => "Regroup",
  bar: (plan) => (plan.kind === "bar" && plan.steps.length > 1 ? "Two-step problem" : "Inverse fact strategy"),
  jumps: (plan) => (plan.kind === "jumps" && plan.decide ? "Count back or count up" : plan.kind === "jumps" && plan.mode === "add" ? "Jump strategy" : "Count up the gap"),
};

/** A Level 3 Number lesson task worked out by hand first (lib/level3-hands-on decides which). */
export default function Level3HandsOnTask({ plan, question, onCorrect, onWrong }: {
  plan: Level3HandsOn;
  question: Year2QuestionData;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  return (
    <DragTaskCard badge={BADGE[plan.kind](plan)} prompt={question.prompt.replace(/ - /g, " − ")}>
      {plan.kind === "column" ? <ColumnTrade plan={plan} onCorrect={onCorrect} onWrong={onWrong} /> : null}
      {plan.kind === "jumps" ? <ChooseJumps plan={plan} onCorrect={onCorrect} onWrong={onWrong} /> : null}
      {plan.kind === "bar" ? <FillBarModel plan={plan} onCorrect={onCorrect} onWrong={onWrong} /> : null}
      {plan.kind === "regroup" ? <RegroupTens number={plan.number} answer={plan.answer} onCorrect={onCorrect} onWrong={onWrong} /> : null}
    </DragTaskCard>
  );
}
