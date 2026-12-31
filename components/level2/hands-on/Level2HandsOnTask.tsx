"use client";

import { useState } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { ChoiceRow, DragCheckButton, DragHintBar, DragSecondaryButton, DragTaskCard, TypedAnswerRow, WordAnswerRow } from "@/components/drag/DragTaskKit";
import CountMoney from "@/components/level2/hands-on/CountMoney";
import FactFamilyBuild from "@/components/level2/hands-on/FactFamilyBuild";
import { JoinBlocks, TakeAwayBlocks } from "@/components/level2/hands-on/JoinBlocks";
import OpenJumps from "@/components/level2/hands-on/OpenJumps";
import PairCounters from "@/components/level2/hands-on/PairCounters";
import SortHoops, { movePlacement } from "@/components/drag/SortHoops";
import { BuildBlocks, COLUMN_MAX, countLabel, TradeBlocks, valueCaption } from "@/components/level2/hands-on/PlaceBlocks";
import RollHill from "@/components/level2/hands-on/RollHill";
import TouchRows, { arrayBesideAnswer } from "@/components/level2/hands-on/TouchRows";
import FactFrames from "@/components/level2/hands-on/FactFrames";
import NumberLineActivity from "@/components/activities/NumberLineActivity";
import FriendlyTen from "@/components/level2/hands-on/FriendlyTen";
import PatternTiles from "@/components/level2/hands-on/PatternTiles";
import PricePurse from "@/components/level2/hands-on/PricePurse";
import PodiumOrder from "@/components/level1/hands-on/PodiumOrder";
import JumpLine from "@/components/ground/hands-on/JumpLine";
import {
  blocksOf,
  isFlexiblePartition,
  isStandardPartition,
  level2Answer,
  level2Prompt,
  PLACES,
  PLACE_VALUE,
  quantityExpression,
  valueOf,
  type Blocks,
  type Level2HandsOn,
  type Place,
} from "@/lib/level2-hands-on";
import { factFamilyMatches } from "@/lib/fact-family";
import type { MixedWordProblemQuestion, OddEvenSortQuestion, Year2QuestionData } from "@/data/activities/year2/lessonEngine";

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
  order: "Put in order",
  flag: "Number line",
  skipJump: "Skip count",
  patternTiles: "Build the pattern",
  friendlyTen: "Friendly ten",
  purse: "Pay the prices",
  hoops: "Odd and even",
  missingNumber: "Missing number",
  addFact: "Addition fact",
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
    case "order": return "Drag each number onto a step, or tap it to fill the next step.";
    case "flag": return "Drag the flag onto the number line, or tap the line where it goes.";
    case "skipJump": return `Drag Numbot one jump of ${plan.step}, or tap the mark he lands on.`;
    case "patternTiles": return "Drag a tile into the next space, or tap it.";
    case "friendlyTen": return `Drag counters into the frame to make ${plan.a + plan.fill}, then add the rest.`;
    case "purse": return "Pay each price into the purse with notes and coins. Drag them or tap them.";
    case "hoops": return "Drag each card into the Odd or Even hoop. Or tap a card, then tap a hoop.";
    case "missingNumber": return `Count on from ${plan.a} to ${plan.total}, or use the fact family.`;
    case "addFact": return plan.strategy === "double" ? "Use a doubles fact you know." : plan.strategy === "nearDouble" ? `Use a near double: think of double ${Math.min(plan.a, plan.b)}, then add 1.` : `Bridge ten: make 10 from ${plan.a} first, then add the rest.`;
  }
}

/** Boards that carry their own hint bar (and Check), so the card does not repeat it. */
// The purse's own line already says what to pay next, so it needs no second hint bar (and the choices fit).
const OWN_HINT = new Set<Level2HandsOn["kind"]>(["order", "flag", "patternTiles", "hoops", "purse"]);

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
  friendlyTen: "when the ten-frame is full",
  purse: "when every price is paid",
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
    case "friendlyTen": return `${plan.a} + ${plan.b} =`;
    case "rows": return "How many altogether?";
    case "missingNumber": return "Missing number:";
    case "addFact": return `${plan.a} + ${plan.b} =`;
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

/** Skip counting (W8 L1-L2): Numbot makes one jump; where he lands is the answer, marked at once. */
function SkipJump({ plan, onLand }: { plan: Plan<"skipJump">; onLand: (value: number) => void }) {
  const [path, setPath] = useState([plan.start]);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <span className="rounded-full bg-[#0f766e] px-3 py-1 text-[16px] font-extrabold text-white">Jump size: {plan.step}</span>
        <span className="rounded-full border-2 border-[#99f6e4] px-3 py-1 text-[16px] font-extrabold text-[#0f766e]">Count by {plan.step}s</span>
      </div>
      <JumpLine lo={plan.lo} hi={plan.hi} tick={plan.tick} path={path} labels={plan.labels} level={2} canLand={() => path.length === 1} onLand={(value) => { setPath([...path, value]); onLand(value); }} />
    </>
  );
}

const ODD_EVEN_HOOPS = [{ id: "odd", label: "Odd", color: "#c2410c" }, { id: "even", label: "Even", color: "#0f766e" }];

/** Odd and even (W4): number cards into the hoops, then (for sums) the rule they show; Check marks both. */
function OddEvenHoops({ question, onCorrect, onWrong }: { question: OddEvenSortQuestion } & Mark) {
  const items = question.numbers.map((value, index) => ({ id: `${value}-${index}`, label: question.labels?.[index] ?? String(value), value }));
  const [placement, setPlacement] = useState<Record<string, string>>({});
  const [pattern, setPattern] = useState<string | null>(null);
  const placed = items.every((item) => placement[item.id]);
  const check = () => {
    const sorted = items.every((item) => placement[item.id] === (item.value % 2 === 0 ? "even" : "odd"));
    const patternRight = !question.patternOptions || pattern === question.patternAnswer;
    // Recorded the way the sorting card always recorded it: "13 → odd, 9 → even".
    const given = items.map((item) => `${item.value} → ${placement[item.id] ?? "unplaced"}`).join(", ");
    const response = pattern ? `${given}; pattern: ${pattern}` : given;
    if (sorted && patternRight) onCorrect?.(response);
    else onWrong?.(response);
  };
  return (
    <>
      {/* With a rule to choose as well, the hoops stay short and the rules sit two by two, so Check fits an iPad screen. */}
      <SortHoops items={items} hoops={ODD_EVEN_HOOPS} placement={placement} compact={Boolean(question.patternOptions)} onPlace={(id, hoop) => setPlacement(movePlacement(placement, id, hoop))} renderItem={(item) => <span className="font-[family-name:var(--font-display)] text-[26px] font-black text-[#134e4a]">{item.label}</span>} />
      {question.patternOptions ? (
        <div className="grid gap-2 md:grid-cols-2">
          <span className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#3f5f59] md:col-span-2">Which rule do the sums show?</span>
          {question.patternOptions.map((option) => (
            <button key={option} type="button" data-pattern-option={option} onClick={() => setPattern(option)} className={`rounded-xl border-2 px-4 py-3 text-left text-[18px] font-bold ${pattern === option ? "border-[#0f9f8f] bg-[#f0fdfa]" : "border-[#cdebe4] bg-white"}`}>{option}</button>
          ))}
        </div>
      ) : null}
      <DragHintBar actions={<DragCheckButton onClick={check} disabled={!placed || (Boolean(question.patternOptions) && !pattern)} />}>
        {placed ? (question.patternOptions && !pattern ? "Now choose the rule." : "All sorted. Check them.") : "Look at the last digit: even numbers end in 0, 2, 4, 6 or 8; odd numbers end in 1, 3, 5, 7 or 9."}
      </DragHintBar>
    </>
  );
}

const OPERATION_LABEL: Record<string, string> = { "+": "Addition", "-": "Subtraction", x: "Multiplication" };

/** Choose the operation first, as the money stories always asked; a wrong pick is a nudge, not a mark. */
/** Paying the same price again and again can be added or multiplied, so both are right for it. */
function operationFits(question: MixedWordProblemQuestion, operation: string) {
  return operation === question.correctOperation || (question.correctOperation === "x" && operation === "+");
}

function OperationChoice({ question, right, onRight }: { question: MixedWordProblemQuestion; right: boolean; onRight: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const nudge = question.operationChoices!.includes("x")
    ? "Try again. Are you joining prices, taking away, or paying the same price again and again?"
    : "Try again. Read the story carefully and decide whether it is combining or taking away.";
  return (
    <div className="flex flex-col gap-2 rounded-xl border-2 border-[#cdebe4] bg-[#f0fdfa] p-3">
      <span className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#0f766e]">Choose the operation</span>
      <div className="flex flex-wrap gap-2">
        {question.operationChoices!.map((operation) => (
          <button key={operation} type="button" data-operation={operation} disabled={right} onClick={() => { setPicked(operation); if (operationFits(question, operation)) onRight(); }} className={`min-h-[52px] rounded-xl border-2 px-4 text-[18px] font-extrabold ${picked === operation ? (operationFits(question, operation) ? "border-[#0f9f8f] bg-white text-[#0f766e]" : "border-[#fca5a5] bg-white text-[#b91c1c]") : "border-[#cdebe4] bg-white text-[#134e4a]"} disabled:opacity-100`}>
            {operation === "x" ? "×" : operation} {OPERATION_LABEL[operation] ?? "Division"}
          </button>
        ))}
      </div>
      {picked && !right ? <span className="text-[16px] font-bold text-[#b91c1c]">{nudge}</span> : null}
    </div>
  );
}

/**
 * A Level 2 Number lesson task worked out by hand first: the hands-on board for its pattern, then
 * the task's own answer (its choices or typed box), which stays asleep until the board is done.
 * Marking is the task's own: the same answer is right, and a wrong one is recorded as given.
 */
export default function Level2HandsOnTask({ plan, question, onCorrect, onWrong }: { plan: Level2HandsOn; question: Year2QuestionData } & Mark) {
  // A number line keeps its own card (shared with Level 3); only its flag is new.
  if (plan.kind === "flag" && question.kind === "number_line") return <NumberLineActivity questionData={question} dragFlag onCorrect={onCorrect} onWrong={onWrong} />;
  return <HandsOnCard plan={plan} question={question} onCorrect={onCorrect} onWrong={onWrong} />;
}

function HandsOnCard({ plan, question, onCorrect, onWrong }: { plan: Level2HandsOn; question: Year2QuestionData } & Mark) {
  // A missing number or an addition fact has no board to work first: its answer box is open at once.
  const [ready, setReady] = useState(plan.kind === "missingNumber" || plan.kind === "addFact");
  const answer = level2Answer(plan, question);
  const hint = hintFor(plan);
  const waiting = WAITING[plan.kind] ?? "";
  const label = answerLabel(plan, question);

  const mark = (given: string, right: boolean) => (right ? onCorrect?.(given) : onWrong?.(given));
  // A money story asks for the operation first (as it always has); the answer waits for it too.
  const operation = question.kind === "mixed_word_problem" && question.correctOperation && question.operationChoices?.length ? question : null;
  const [operationRight, setOperationRight] = useState(!operation);
  const answerReady = ready && operationRight;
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
      case "order": return <PodiumOrder numbers={plan.numbers} descending={plan.descending} onCheck={(order) => {
        const right = order.every((value, index) => index === 0 || (plan.descending ? value < order[index - 1]! : value > order[index - 1]!));
        mark(order.join(plan.record === "typed" ? "; " : " → "), right);
      }} />;
      case "flag": return null;
      case "skipJump": return <SkipJump plan={plan} onLand={(value) => mark(String(value), value === Number((question as { answer?: number }).answer))} />;
      case "patternTiles": return <PatternTiles start={plan.start} slots={plan.slots} tiles={plan.tiles} representation={plan.representation} onCheck={(built) => mark(built.join(", "), built.length === plan.expected.length && built.every((value, index) => value === plan.expected[index]))} />;
      case "friendlyTen": return <FriendlyTen a={plan.a} b={plan.b} fill={plan.fill} onReady={setReady} />;
      case "purse": return <PricePurse prices={plan.prices} onReady={setReady} />;
      case "hoops": return question.kind === "odd_even_sort" ? <OddEvenHoops question={question} onCorrect={onCorrect} onWrong={onWrong} /> : null;
      case "missingNumber": return null;
      case "addFact": return <FactFrames a={plan.a} b={plan.b} />;
      case "factFamily": return (
        <FactFamilyBuild
          family={plan.family}
          frames={plan.frames}
          onCheck={(sentences) => (question.kind === "fact_family" && factFamilyMatches(sentences, question.answers) ? onCorrect?.(sentences.join("; ")) : onWrong?.(sentences.join("; ")))}
        />
      );
    }
  })();

  const hintBar = OWN_HINT.has(plan.kind) ? null : <DragHintBar><span className="inline-flex items-center gap-2">{hint}<ReadAloudBtn text={hint} size="sm" /></span></DragHintBar>;
  const answerRow = answer.type === "choice" ? (
    <ChoiceRow options={answer.options.map((option) => `${answer.prefix ?? ""}${option}`)} ready={answerReady} waitingNote={`The choices wake up ${waiting}.`} onChoose={(shown) => { const option = shown.slice((answer.prefix ?? "").length); mark(option, option === answer.answer); }} />
  ) : answer.type === "number" ? (
    <TypedAnswerRow label={label} ready={answerReady} waitingNote={`The answer box opens ${waiting}.`} onSubmit={(typed) => mark(String(typed), typed === answer.answer)} />
  ) : answer.type === "word" ? (
    <WordAnswerRow label={label} placeholder={"placeholder" in question ? question.placeholder : undefined} ready={answerReady} waitingNote={`The answer box opens ${waiting}.`} onSubmit={(typed) => mark(typed, typed.toLowerCase() === answer.answer.toLowerCase())} />
  ) : null;
  // A tall array keeps its rows in one block, so its hint and answer sit beside it to fit an iPad screen.
  const besideBoard = plan.kind === "rows" && arrayBesideAnswer(plan);

  return (
    <DragTaskCard badge={plan.kind === "jumps" && plan.thinkAddition ? "Think addition" : BADGE[plan.kind]} prompt={level2Prompt(plan, question)}>
      <div data-hands-on={plan.kind} className="contents">
        {operation ? <OperationChoice question={operation} right={operationRight} onRight={() => setOperationRight(true)} /> : null}
        {besideBoard ? (
          <div className="grid items-center gap-4 md:grid-cols-[auto_minmax(0,1fr)]">
            {board}
            <div className="flex flex-col gap-3">{hintBar}{answerRow}</div>
          </div>
        ) : (
          <>{board}{hintBar}{answerRow}</>
        )}
      </div>
    </DragTaskCard>
  );
}
