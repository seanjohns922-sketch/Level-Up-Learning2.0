"use client";

import { useState } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { ChoiceRow, DragCheckButton, DragHintBar, DragSecondaryButton, DragTaskCard, TypedAnswerRow, WordAnswerRow } from "@/components/drag/DragTaskKit";
import CountMoney from "@/components/level2/hands-on/CountMoney";
import FactFamilyBuild from "@/components/level2/hands-on/FactFamilyBuild";
import { JoinBlocks, TakeAwayBlocks } from "@/components/level2/hands-on/JoinBlocks";
import OpenJumps from "@/components/level2/hands-on/OpenJumps";
import PairCounters from "@/components/level2/hands-on/PairCounters";
import { BuildBlocks, COLUMN_MAX, countLabel, TradeBlocks, valueCaption } from "@/components/level2/hands-on/PlaceBlocks";
import RollHill from "@/components/level2/hands-on/RollHill";
import TouchRows from "@/components/level2/hands-on/TouchRows";
import {
  blocksOf,
  isFlexiblePartition,
  isStandardPartition,
  level2Answer,
  PLACES,
  PLACE_VALUE,
  quantityExpression,
  valueOf,
  type Blocks,
  type Level2HandsOn,
  type Place,
} from "@/lib/level2-hands-on";
import { factFamilyMatches } from "@/lib/fact-family";
import type { Year2QuestionData } from "@/data/activities/year2/lessonEngine";

type Mark = { onCorrect?: (response?: string) => void; onWrong?: (studentAnswer?: string) => void };
type Plan<K extends Level2HandsOn["kind"]> = Extract<Level2HandsOn, { kind: K }>;

const BADGE: Record<Level2HandsOn["kind"], string> = {
  money: "Count the money",
  jumps: "Jump strategy",
  join: "Split strategy",
  takeAway: "Split strategy",
  missingPart: "Missing blocks",
  build: "Build the number",
  trade: "Trade a block",
  regroup: "Regroup",
  roll: "Nearest ten",
  pairs: "Pair them up",
  rows: "Count on",
  factFamily: "Fact family",
};

function hintFor(plan: Level2HandsOn): string {
  switch (plan.kind) {
    case "money": return "Touch each note and coin, biggest first, to count on.";
    case "jumps": {
      const sign = plan.direction === 1 ? "+" : "−";
      const sizes = [plan.tens ? `${sign}10` : "", plan.ones ? `${sign}1` : ""].filter(Boolean).join(" and ");
      return `Drag the ${sizes} jumps onto the line from ${plan.start}, or tap them.`;
    }
    case "join": return "Drag the tens into the total, then the ones. Or tap them.";
    case "takeAway": return "Drag the tens off, then the ones. Or tap them.";
    case "missingPart": return `Drag ${plan.missing} onto the mat until it makes ${plan.target}. Or tap them.`;
    case "build": return "Drag hundreds, tens and ones onto the mat, or tap them, to build the number.";
    case "trade": return "Tap a hundred to trade it for 10 tens, or a ten for 10 ones. Or drag it down a column.";
    case "regroup": return "Tap a hundred, or drag it to Tens, to trade it for 10 tens.";
    case "roll": return `Drop ${plan.value} on the hill and watch which ten it rolls to.`;
    case "pairs": return "Drag each counter into a pair box, or tap it.";
    case "rows": return `Touch each ${plan.label.toLowerCase()} to count on.`;
    case "factFamily": return "Drag the numbers into the boxes, or tap a number to fill the next box.";
  }
}

const WAITING: Partial<Record<Level2HandsOn["kind"], string>> = {
  money: "when every note and coin is counted",
  jumps: "when every jump is on the line",
  join: "when all the blocks are in the total",
  takeAway: "when the blocks are taken away",
  missingPart: "when the mat makes the number",
  regroup: "when you trade a hundred",
  roll: "when the number has rolled",
  pairs: "when every counter that can has a partner",
  rows: "when you have counted on to the end",
};

function answerLabel(plan: Level2HandsOn, question: Year2QuestionData) {
  switch (plan.kind) {
    case "jumps": return `${plan.start} ${plan.direction === 1 ? "+" : "−"} ${plan.tens * 10 + plan.ones} =`;
    case "join": return `${plan.a} + ${plan.b} =`;
    case "takeAway": return `${plan.total} − ${plan.remove} =`;
    case "roll": return "Nearest ten:";
    case "regroup": return "Tens now:";
    case "pairs": return `${plan.value} is`;
    case "missingPart": return plan.missing === "ones" ? "Missing ones:" : `Value of the missing ${plan.missing}:`;
    default: return "placeholder" in question && typeof question.placeholder === "string" ? question.placeholder : "Your answer";
  }
}

/** Build the number (W2 L1): the H/T/O boxes fill as blocks go on; the mat is the answer. */
function BuildTask({ plan, onCorrect, onWrong }: { plan: Plan<"build"> } & Mark) {
  const [blocks, setBlocks] = useState<Blocks>({ hundreds: 0, tens: 0, ones: 0 });
  const change = (place: Place, by: number) => setBlocks({ ...blocks, [place]: Math.max(0, Math.min(9, blocks[place] + by)) });
  const check = () => (isStandardPartition(blocks, plan.target) ? onCorrect?.(quantityExpression(blocks)) : onWrong?.(quantityExpression(blocks)));
  return (
    <>
      <BuildBlocks blocks={blocks} editable={[...PLACES]} onAdd={(place) => change(place, 1)} onRemove={(place) => change(place, -1)} caption={(place) => countLabel(place, blocks[place])} />
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3">
        <span aria-live="polite" className="min-w-0 flex-1 font-[family-name:var(--font-display)] text-[22px] font-black text-[#0f2f2a]">
          {quantityExpression(blocks)} <span className="text-[#0f766e]">= {valueOf(blocks)}</span>
        </span>
        <DragSecondaryButton onClick={() => setBlocks({ hundreds: 0, tens: 0, ones: 0 })} disabled={!valueOf(blocks)}>Start again</DragSecondaryButton>
        <DragCheckButton onClick={check} disabled={!valueOf(blocks)} />
      </div>
    </>
  );
}

/** Missing blocks (W1 L2): drag the missing place in until the mat makes the target, then answer. */
function MissingPartTask({ plan, ready, setReady }: { plan: Plan<"missingPart">; ready: boolean; setReady: (ready: boolean) => void }) {
  const [added, setAdded] = useState(0);
  const blocks = { ...plan.shown, [plan.missing]: added };
  const made = valueOf(blocks);
  const change = (by: number) => {
    const next = Math.max(0, Math.min(9, added + by));
    setAdded(next);
    setReady(valueOf({ ...plan.shown, [plan.missing]: next }) === plan.target);
  };
  return (
    <>
      <BuildBlocks blocks={blocks} editable={[plan.missing]} missing={ready ? undefined : plan.missing} onAdd={() => change(1)} onRemove={() => change(-1)} caption={(place) => (place === plan.missing && !added ? "?" : countLabel(place, blocks[place]))} />
      <div aria-live="polite" className="flex flex-wrap items-center justify-center gap-x-3 rounded-xl bg-[#f0fbf8] px-4 py-2.5 font-[family-name:var(--font-display)] text-[22px] font-black text-[#0f2f2a]">
        <span>The mat makes <span className={ready ? "text-[#0f766e]" : "text-[#c2410c]"}>{made}</span></span>
        <span className="font-sans text-[17px] font-bold text-[#3f5f59]">· The number is {plan.target}{ready ? ". It matches!" : ""}</span>
      </div>
    </>
  );
}

/** Trade a block (W1 L2, W2 L3): any trade keeps the number but makes a new partition. */
function TradeTask({ plan, onCorrect, onWrong }: { plan: Plan<"trade"> } & Mark) {
  const [trades, setTrades] = useState<Array<"hundreds" | "tens">>([]);
  const blocks = trades.reduce<Blocks>((current, place) => (place === "hundreds"
    ? { ...current, hundreds: current.hundreds - 1, tens: current.tens + 10 }
    : { ...current, tens: current.tens - 1, ones: current.ones + 10 }), plan.standard);
  const last = trades[trades.length - 1];
  const tradeable = (["hundreds", "tens"] as const).filter((place) => blocks[place] > 0 && blocks[place === "hundreds" ? "tens" : "ones"] + 10 <= COLUMN_MAX);
  const check = () => (isFlexiblePartition(blocks, plan.target) ? onCorrect?.(quantityExpression(blocks)) : onWrong?.(quantityExpression(blocks)));
  return (
    <>
      <TradeBlocks blocks={blocks} tradeable={tradeable} fresh={last ? { [last === "hundreds" ? "tens" : "ones"]: 10 } : undefined} onTrade={(place) => setTrades([...trades, place])} caption={valueCaption(blocks)} />
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3">
        <span aria-live="polite" className="min-w-0 flex-1 font-[family-name:var(--font-display)] text-[24px] font-black text-[#0f2f2a]">
          {PLACES.map((place) => blocks[place] * PLACE_VALUE[place]).join(" + ")} = {valueOf(blocks)}
          <span className="ml-2 font-sans text-[17px] font-bold text-[#3f5f59]">{trades.length ? `· Still ${plan.target}, a new way to make it` : "· The usual way. Trade a block to make it another way."}</span>
        </span>
        <DragSecondaryButton onClick={() => setTrades(trades.slice(0, -1))} disabled={!trades.length}>Undo trade</DragSecondaryButton>
        <DragCheckButton onClick={check} />
      </div>
    </>
  );
}

/** Regroup (W2 L3): one hundred becomes 10 tens; the new tens glow beside the tens already there. */
function RegroupTask({ plan, setReady }: { plan: Plan<"regroup">; setReady: (ready: boolean) => void }) {
  const [traded, setTraded] = useState(false);
  const start = blocksOf(plan.number);
  const blocks = traded ? { ...start, hundreds: start.hundreds - 1, tens: start.tens + 10 } : start;
  const trade = () => { setTraded(true); setReady(true); };
  return (
    <>
      <TradeBlocks blocks={blocks} tradeable={traded ? [] : ["hundreds"]} fresh={traded ? { tens: 10 } : undefined} onTrade={trade} caption={(place) => (place === "tens" && traded ? `${countLabel("tens", start.tens)} and 10 more tens` : countLabel(place, blocks[place]))} />
      <div aria-live="polite" className="rounded-xl bg-[#f0fbf8] px-4 py-2.5 text-center text-[18px] font-bold text-[#3f5f59]">
        {traded ? "1 hundred is now 10 tens. Count all the tens." : `${plan.number} is ${countLabel("hundreds", start.hundreds)}, ${countLabel("tens", start.tens)} and ${countLabel("ones", start.ones)}.`}
      </div>
    </>
  );
}

/**
 * A Level 2 Number lesson task worked out by hand first: the hands-on board for its pattern, then
 * the task's own answer (its choices or typed box), which stays asleep until the board is done.
 * Marking is the task's own: the same answer is right, and a wrong one is recorded as given.
 */
export default function Level2HandsOnTask({ plan, question, onCorrect, onWrong }: { plan: Level2HandsOn; question: Year2QuestionData } & Mark) {
  const [ready, setReady] = useState(false);
  const answer = level2Answer(plan, question);
  const hint = hintFor(plan);
  const waiting = WAITING[plan.kind] ?? "";
  const label = answerLabel(plan, question);

  const board = (() => {
    switch (plan.kind) {
      case "money": return <CountMoney values={plan.values} onReady={setReady} />;
      case "jumps": return <OpenJumps start={plan.start} tens={plan.tens} ones={plan.ones} direction={plan.direction} onReady={setReady} />;
      case "join": return <JoinBlocks a={plan.a} b={plan.b} onReady={setReady} />;
      case "takeAway": return <TakeAwayBlocks total={plan.total} remove={plan.remove} onReady={setReady} />;
      case "missingPart": return <MissingPartTask plan={plan} ready={ready} setReady={setReady} />;
      case "build": return <BuildTask plan={plan} onCorrect={onCorrect} onWrong={onWrong} />;
      case "trade": return <TradeTask plan={plan} onCorrect={onCorrect} onWrong={onWrong} />;
      case "regroup": return <RegroupTask plan={plan} setReady={setReady} />;
      case "roll": return <RollHill value={plan.value} onReady={setReady} />;
      case "pairs": return <PairCounters value={plan.value} onReady={setReady} />;
      case "rows": return <TouchRows rows={plan.rows} perRow={plan.perRow} label={plan.label} onReady={setReady} />;
      case "factFamily": return (
        <FactFamilyBuild
          family={plan.family}
          frames={plan.frames}
          onCheck={(sentences) => (question.kind === "fact_family" && factFamilyMatches(sentences, question.answers) ? onCorrect?.(sentences.join("; ")) : onWrong?.(sentences.join("; ")))}
        />
      );
    }
  })();

  const mark = (given: string, right: boolean) => (right ? onCorrect?.(given) : onWrong?.(given));
  return (
    <DragTaskCard badge={BADGE[plan.kind]} prompt={question.prompt}>
      <div data-hands-on={plan.kind} className="contents">
        {board}
        <DragHintBar><span className="inline-flex items-center gap-2">{hint}<ReadAloudBtn text={hint} size="sm" /></span></DragHintBar>
        {answer.type === "choice" ? (
          <ChoiceRow options={answer.options.map((option) => `${answer.prefix ?? ""}${option}`)} ready={ready} waitingNote={`The choices wake up ${waiting}.`} onChoose={(shown) => { const option = shown.slice((answer.prefix ?? "").length); mark(option, option === answer.answer); }} />
        ) : answer.type === "number" ? (
          <TypedAnswerRow label={label} ready={ready} waitingNote={`The answer box opens ${waiting}.`} onSubmit={(typed) => mark(String(typed), typed === answer.answer)} />
        ) : answer.type === "word" ? (
          <WordAnswerRow label={label} placeholder={"placeholder" in question ? question.placeholder : undefined} ready={ready} waitingNote={`The answer box opens ${waiting}.`} onSubmit={(typed) => mark(typed, typed.toLowerCase() === answer.answer.toLowerCase())} />
        ) : null}
      </div>
    </DragTaskCard>
  );
}
