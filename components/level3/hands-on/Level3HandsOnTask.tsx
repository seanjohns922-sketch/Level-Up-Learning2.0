"use client";

import NumberLineActivity from "@/components/activities/NumberLineActivity";
import NumberLinePlace from "@/components/activities/NumberLinePlace";
import MixedWordProblem from "@/components/activities/MixedWordProblem";
import { DragTaskCard } from "@/components/drag/DragTaskKit";
import ChooseJumps from "@/components/level3/hands-on/ChooseJumps";
import ColumnTrade from "@/components/level3/hands-on/ColumnTrade";
import CountRows from "@/components/level3/hands-on/CountRows";
import { CountCents, CountUpCents } from "@/components/level3/hands-on/MoneyCount";
import FillBarModel from "@/components/level3/hands-on/FillBarModel";
import { DecisionPath, NumberMachine } from "@/components/level3/hands-on/NumberMachine";
import FactFamilyBuild from "@/components/level2/hands-on/FactFamilyBuild";
import { JoinBlocks } from "@/components/level2/hands-on/JoinBlocks";
import RollHill from "@/components/level2/hands-on/RollHill";
import ReadyThenAnswer from "@/components/level3/hands-on/ReadyThenAnswer";
import OrderNumbers from "@/components/level3/hands-on/OrderNumbers";
import PartitionTrade from "@/components/level3/hands-on/PartitionTrade";
import PriceLine from "@/components/level3/hands-on/PriceLine";
import RegroupTens from "@/components/level3/hands-on/RegroupTens";
import type { Level3HandsOn } from "@/lib/level3-hands-on";
import { factFamilyMatches } from "@/lib/fact-family";
import type { Year2QuestionData } from "@/data/activities/year2/lessonEngine";

type Mark = { onCorrect?: (response?: string) => void; onWrong?: (studentAnswer?: string) => void };

function badgeOf(plan: Level3HandsOn) {
  switch (plan.kind) {
    case "column": return plan.operation === "-" ? "Long subtraction" : "Long addition";
    case "regroup": return "Regroup";
    case "jumps": return plan.decide ? "Count back or count up" : plan.mode === "add" ? "Jump strategy" : "Count up the gap";
    case "bar": return plan.steps.length > 1 ? "Two-step problem" : "Inverse fact strategy";
    case "machine": return "Run the algorithm";
    case "decision": return "Decision algorithm";
    case "flag": return "Number line";
    case "order": return "Order the numbers";
    case "partition": return "Trade a block";
    case "factFamily": return "Fact family";
    case "roll": return `Nearest ${plan.unit.toLocaleString("en-AU")}`;
    case "join": return plan.a === plan.b ? "Doubles" : "Near doubles";
    case "money": return "Count the money";
    case "change": return "Count up the change";
    case "priceLine": return "Price line";
    case "shopTotal": return "Shop total";
    case "rows": return plan.sentence ? "Repeated addition" : plan.label === "Row" ? "Arrays" : "Equal groups";
  }
}

function Task({ plan, ...mark }: { plan: Level3HandsOn } & Mark) {
  switch (plan.kind) {
    case "column": return <ColumnTrade plan={plan} {...mark} />;
    case "regroup": return <RegroupTens number={plan.number} answer={plan.answer} {...mark} />;
    case "jumps": return <ChooseJumps plan={plan} {...mark} />;
    case "bar": return <FillBarModel plan={plan} {...mark} />;
    case "machine": return <NumberMachine plan={plan} {...mark} />;
    case "decision": return <DecisionPath plan={plan} {...mark} />;
    case "rows": return <CountRows plan={plan} {...mark} />;
    case "flag": return null;
    case "order": return <OrderNumbers plan={plan} {...mark} />;
    case "partition": return <PartitionTrade plan={plan} {...mark} />;
    case "factFamily": return <FactFamilyBuild family={plan.family} frames={plan.frames} onCheck={(sentences) => (factFamilyMatches(sentences, plan.answers) ? mark.onCorrect?.(sentences.join("; ")) : mark.onWrong?.(sentences.join("; ")))} />;
    case "roll": return <ReadyThenAnswer board={(onReady) => <RollHill value={plan.value} unit={plan.unit} onReady={onReady} />} response={plan.response} label="Rounded:" maxLength={6} waitingNote="The answer wakes up when the number has rolled." {...mark} />;
    case "join": return <ReadyThenAnswer board={(onReady) => <JoinBlocks a={plan.a} b={plan.b} wholeColumns onReady={onReady} />} response={plan.response} label={`${plan.a} + ${plan.b} =`} waitingNote="The answer wakes up when every block is in the total." {...mark} />;
    case "money": return <CountCents plan={plan} {...mark} />;
    case "change": return <CountUpCents plan={plan} {...mark} />;
    case "priceLine": return <PriceLine plan={plan} {...mark} />;
    case "shopTotal": return null;
  }
}

/** A Level 3 Number lesson task worked out by hand first (lib/level3-hands-on decides which). */
export default function Level3HandsOnTask({ plan, question, fractionSupport = false, onCorrect, onWrong }: {
  plan: Level3HandsOn;
  question: Year2QuestionData;
  /** A fraction line shows its shaded support bar only once the child has placed one wrongly. */
  fractionSupport?: boolean;
} & Mark) {
  // The number line keeps its own card; only its flag is new.
  if (plan.kind === "flag" && question.kind === "number_line") return <NumberLineActivity questionData={question} dragFlag onCorrect={onCorrect} onWrong={onWrong} />;
  if (plan.kind === "flag" && question.kind === "number_line_place") {
    // Only "place" items carry a card to drag; "pick the point" is tapped and "order" keeps its own buttons.
    return <NumberLinePlace questionData={fractionSupport ? question : { ...question, showSupportModel: false }} dragCard={question.mode === "place_fraction"} bigOrderFractions onCorrect={onCorrect} onWrong={onWrong} />;
  }
  // The shop card keeps its list and operation choice; only its answer is typed.
  if (plan.kind === "shopTotal" && question.kind === "mixed_word_problem") return <MixedWordProblem questionData={question} typedMoney onCorrect={onCorrect} onWrong={onWrong} />;
  return (
    <DragTaskCard badge={badgeOf(plan)} prompt={question.prompt.replace(/ - /g, " − ")}>
      <Task plan={plan} onCorrect={onCorrect} onWrong={onWrong} />
    </DragTaskCard>
  );
}
