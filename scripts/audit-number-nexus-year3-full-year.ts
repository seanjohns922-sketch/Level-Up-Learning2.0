import { visualCompareAnswer } from "@/lib/lesson-answer";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { YEAR1_WEEKLY_QUIZZES } from "../app/config/lesson-config";
import { buildLessonActivityPool, generateQuestion } from "../data/activities/year2/lessonEngine";
import { buildLevel3AssessmentQuestions, validateLevel3AssessmentForms } from "../data/assessments/level3Blueprint";
import { NUMBER_NEXUS_ASSESSMENT_BLUEPRINTS } from "../data/assessments/numberNexusAssessmentBlueprint";
import { buildYear3NumberNexusWeeklyQuiz } from "../data/quizzes/year3NumberNexus";
import { YEAR3_PROGRAM } from "../data/programs/year3";
import { isLessonQuestionSafe } from "../lib/task-safety";
import { factFamilyMatches } from "../lib/fact-family";
import {
  columnNeedsTrade,
  currentColumn,
  expectedDigit,
  JUMP_SIZES,
  jumpLandingLabel,
  jumpLandingSay,
  jumpLine,
  jumpRefusal,
  jumpStatusNote,
  level3HandsOn,
  ROUND_UP_BACK_HINT,
  PLACE_VALUE,
  tradePartition,
  stoppingRule,
  startColumn,
  tradeColumn,
  tradedFrom,
  writeDigit,
  writtenAnswer,
  type ColumnPlan,
} from "../lib/level3-hands-on";

/**
 * Jumping on or back, the last landing is the answer: no note, refusal, hint or spoken landing may name it before
 * the child types it. Every note is worked out for a line whose end is a sentinel, so any note built from the end
 * shows up; the real line is then jumped (the straight way and, in W3 L3, rounding up and back) to check the
 * landing on the end is drawn "?" and is not said.
 */
function assertJumpEndHidden(lessonId: string, mode: "add" | "back", total: number, part: number, roundUp: number | undefined, prompt: string) {
  const line = jumpLine(mode, total, part);
  const hidden = { ...line, end: 987654 };
  const names = (text: string | null) => text != null && new RegExp(`(^|[^\\d])${hidden.end}([^\\d]|$)`).test(text);
  const sizes = [...JUMP_SIZES, ...(roundUp ? [roundUp] : []), -1, -2, -3, -4, -5];
  const routes: number[][] = [];
  const straight: number[] = [];
  for (let left = line.goal; left > 0;) { const size = [...JUMP_SIZES].reverse().find((s) => s <= left)!; straight.push(size); left -= size; }
  routes.push(straight);
  if (roundUp) routes.push([roundUp, -(roundUp - part)]);
  for (const route of routes) {
    let jumped = 0;
    for (const size of [...route, null]) {
      const left = line.goal - jumped;
      for (const tried of sizes) assert(!names(jumpRefusal(mode, hidden, left, tried, roundUp)), `${lessonId} a refused jump names the answer: "${prompt}"`);
      assert(!names(jumpStatusNote(mode, hidden, left)), `${lessonId} the jump note names the answer: "${prompt}"`);
      if (size === null) break;
      assert.equal(jumpRefusal(mode, line, left, size, roundUp), "", `${lessonId} refuses a jump on the way to the answer: "${prompt}"`);
      jumped += size;
      const landing = line.start + line.direction * jumped;
      if (landing === line.end) {
        assert.equal(jumpLandingSay(mode, line, landing), null, `${lessonId} says the answer on landing: "${prompt}"`);
        assert.equal(jumpLandingLabel(mode, line, landing, route.length), "?", `${lessonId} writes the answer under the line: "${prompt}"`);
      }
    }
    assert.equal(line.goal - jumped, 0, `${lessonId} a jump route misses the end: "${prompt}"`);
  }
  assert(!new RegExp(`(^|[^\\d])${line.end}([^\\d]|$)`).test(ROUND_UP_BACK_HINT), `${lessonId} the round-up hint names the answer.`);
}

/** Works a W5 column task the way a child must on the mat: trade until the column has enough, then write. */
function workColumn(plan: ColumnPlan) {
  let state = startColumn(plan);
  let trades = 0;
  for (let column = currentColumn(state); column >= 0; column = currentColumn(state)) {
    while (columnNeedsTrade(plan, state)) {
      const froms = plan.operation === "-" ? [column - 1, column - 2] : [column];
      const result = froms.map((from) => tradeColumn(plan, state, from)).find((attempt) => attempt.ok);
      assert(result?.ok, `No trade helps column ${column} of ${plan.top.join("")} ${plan.operation} ${plan.bottom.join("")}.`);
      // LATER-114: only the column traded from is ticked; the column that took the 10 is not, until it is traded from.
      if (plan.operation === "-") {
        const before = plan.top.map((_, at) => tradedFrom(state, at));
        plan.top.forEach((_, at) => assert.equal(tradedFrom(result.state, at), before[at] || at === result.from, `${plan.top.join("")} − ${plan.bottom.join("")}: column ${at} ticked wrongly after trading from ${result.from}.`));
      }
      state = result.state;
      trades += 1;
    }
    const written = writeDigit(plan, state, expectedDigit(plan, state, column));
    assert(written.right && expectedDigit(plan, state, column) <= 9, `Column ${column} cannot be written as one digit.`);
    state = written.state;
  }
  return { answer: writtenAnswer(state), trades };
}
const handsOnCounts = new Map<string, number>();
let compensationTasks = 0;
let jumpEndChecks = 0;

const expectedWeekCodes: Record<number, readonly string[]> = {
  1: ["AC9M3N01"],
  2: ["AC9M3N05"],
  3: ["AC9M3N03"],
  4: ["AC9M3N03"],
  5: ["AC9M3N03"],
  6: ["AC9M3N03", "AC9M3N05", "AC9M3N06"],
  7: ["AC9M3N04"],
  8: ["AC9M3N04"],
  9: ["AC9M3N06", "AC9M3M06"],
  10: ["AC9M3N07"],
  11: ["AC9M3N02"],
  12: ["AC9M3N02"],
};

let generated = 0;
let quizItems = 0;
const generatedModes = new Set<string>();
const fractionDenominators = new Set<number>();
const quizIds = new Set<string>();
const quizAnswerSlots = [0, 0, 0, 0];
const quizBlockPatterns = new Map<string, number>();

assert.equal(YEAR3_PROGRAM.length, 12, "Level 3 must contain exactly 12 weeks.");
assert(YEAR3_PROGRAM[0]!.lessons[0]!.activityIdeas.every((idea) => !/\bto 10,000\b/.test(idea)), "Week 1 Lesson 1 says 'to 10,000' but teaches beyond 10,000 (N3-15).");
for (const week of YEAR3_PROGRAM) {
  assert.equal(week.lessons.length, 3, `Week ${week.week} must contain 3 lessons.`);
  assert.deepEqual([...week.curriculum].sort(), [...expectedWeekCodes[week.week]!].sort(), `Week ${week.week} curriculum metadata is incorrect.`);
  assert(week.curriculum.every((code) => !code.startsWith("AC9M3A")), `Week ${week.week} contains Algebra owned by Pattern Peaks.`);

  for (const lesson of week.lessons) {
    assert(lesson.curriculum.every((code) => week.curriculum.includes(code)), `${lesson.id} is outside its week curriculum.`);
    const pool = buildLessonActivityPool(3, lesson);
    assert.equal(pool.violations.length, 0, `${lesson.id}: ${pool.violations.map((item) => item.message).join(" | ")}`);
    assert(pool.activities.length >= 3, `${lesson.id} must provide at least 3 activities.`);
    if (lesson.id === "y3-w3-l2") assert(pool.activities.every((activity) => activity.activityType !== "number_line"), "Week 3 Lesson 2 (Bridge to 10) must not place numbers on a line (N3-12).");
    for (const activity of pool.activities) {
      for (let sample = 0; sample < 12; sample += 1) {
        const question = generateQuestion(3, lesson, activity);
        assert(isLessonQuestionSafe(activity, question), `${lesson.id} generated an unsafe ${activity.activityType} question.`);
        assert("prompt" in question && question.prompt.trim().length > 0, `${lesson.id} generated a blank prompt.`);
        assert((question.prompt.match(/\?/g) ?? []).length <= 1, `${lesson.id} generated more than one question in a prompt.`);
        assert(question.prompt.trim().split(/\s+/).length <= 32, `${lesson.id} generated an overly long prompt.`);
        assert(!/about -/.test(question.prompt), `${lesson.id} generated a negative estimate.`);
        // X-ALL-J01 (LATER-125): the right answer is never the only decimal among whole-number choices.
        const choices = ("options" in question && Array.isArray(question.options) ? question.options : []).map(String);
        if (choices.length >= 3 && choices.every((choice) => /^-?\d+(?:\.\d+)?$/.test(choice))) {
          const decimals = choices.filter((choice) => choice.includes("."));
          assert(!(decimals.length === 1 && decimals[0] === String((question as { answer?: unknown }).answer)), `${lesson.id}: ${(question as { answer?: unknown }).answer} is the only decimal among ${choices.join(", ")}.`);
        }
        if (question.kind === "subtraction_strategy" && question.strategySteps?.some((step) => step.includes("->"))) {
          // Strategy steps model the jumps but leave the last one for the child.
          assert(question.strategySteps.at(-1)!.includes("?"), `${lesson.id} strategy steps give away the answer: ${question.strategySteps.join(" | ")}`);
          assert(!question.strategySteps.some((step) => /\([+-]0\)/.test(step) || step.includes(`-> ${question.answer} `)), `${lesson.id} strategy steps reach the answer or jump by 0: ${question.strategySteps.join(" | ")}`);
        }
        if ("answer" in question && /^-?[\d,.]+$/.test(String(question.answer))) {
          assert(!/\bor\b[^?.]*\?$/.test(question.prompt), `${lesson.id} asks an either-or question but marks a number: "${question.prompt}"`);
        }
        if ("mode" in question && typeof question.mode === "string") generatedModes.add(question.mode);
        if (week.week === 1 && "target" in question && typeof question.target === "number") {
          assert(question.target > 10_000, `${lesson.id} generated ${question.target}, which is not beyond 10 000.`);
        }
        if (lesson.id === "y3-w1-l1" && question.kind === "number_line") {
          assert(question.expected > 10_000 && question.min === 0 && question.max === 100_000, `${lesson.id} places ${question.expected} on ${question.min}-${question.max}: the number must be beyond 10 000 on the whole 0-100,000 line (N3-15).`);
        }
        const handsOn = level3HandsOn(lesson.id, question);
        if (handsOn) handsOnCounts.set(handsOn.kind, (handsOnCounts.get(handsOn.kind) ?? 0) + 1);
        if (handsOn?.kind === "jumps") {
          // N3-13: only the compensation lesson rounds up, by a friendly ten at most 5 above the part.
          if (lesson.id === "y3-w3-l3" && handsOn.part % 10 >= 5) assert(handsOn.roundUp === Math.ceil(handsOn.part / 10) * 10, `${lesson.id} cannot round ${handsOn.part} up on the jumps board.`);
          if (lesson.id !== "y3-w3-l3") assert.equal(handsOn.roundUp, undefined, `${lesson.id} offers a compensation jump outside Week 3 Lesson 3.`);
          if (handsOn.roundUp) compensationTasks += 1;
        }
        if (week.week === 5) {
          assert(handsOn?.kind === "column", `${lesson.id} W5 task has no place-value mat: "${question.prompt}"`);
          const worked = workColumn(handsOn);
          assert.equal(String(worked.answer), "answer" in question ? String(question.answer) : "", `${lesson.id} mat gives a different answer: "${question.prompt}"`);
          assert.equal(handsOn.check, lesson.lesson === 3, `${lesson.id} inverse check belongs to Lesson 3 only.`);
          // A trade the column does not need is refused, never applied.
          const refused = tradeColumn(handsOn, startColumn(handsOn), 0);
          if (!columnNeedsTrade(handsOn, startColumn(handsOn)) && handsOn.operation === "-") assert(!refused.ok, `${lesson.id} accepts a trade nobody needs.`);
          // Lesson 1 "With Regrouping": every sum carries. Lesson 3 "Across Zeros": 0 tens on top and a ones trade.
          const [top, bottom] = [handsOn.top, handsOn.bottom];
          if (lesson.lesson === 1) assert(top.some((digit, index) => digit + bottom[index]! >= 10), `${lesson.id} needs no regrouping: "${question.prompt}"`);
          if (lesson.lesson === 3) assert(top.length === 3 && top[1] === 0 && top[2]! < bottom[2]!, `${lesson.id} does not subtract across a zero: "${question.prompt}"`);
        }
        if (question.kind === "fraction_compare") {
          // Year 3 compares unit fractions or the same denominator (halves to fifths); never an equal pair.
          const [left, right] = [question.leftFraction, question.rightFraction].map((text) => text.split("/").map(Number) as [number, number]);
          assert(left[1]! <= 5 && right[1]! <= 5 && (left[0] === 1 && right[0] === 1 ? left[1] !== right[1] : left[1] === right[1] && left[0] !== right[0]), `${lesson.id} compares ${question.leftFraction} and ${question.rightFraction}.`);
          const bigger = left[0]! / left[1]! > right[0]! / right[1]! ? question.leftFraction : question.rightFraction;
          if (question.mode !== "true_false") assert.equal(question.answer, bigger === question.leftFraction ? ">" : "<", `${lesson.id} marks the wrong symbol.`);
          // "Which fraction is bigger?" offers the two fractions; the one marked right is the bigger one.
          if (question.mode === "visual_compare") assert.equal(visualCompareAnswer(question), bigger, `${lesson.id} "Which fraction is bigger?" marks the smaller fraction.`);
        }
        if (question.kind === "build_the_whole" && question.mode !== "pick_whole") {
          // Copy the part: the strip is full at `denominator` copies, and the answer must be what it shows.
          const shown = question.mode === "build_whole" ? question.denominator : question.denominator * (question.unitValue ?? NaN);
          assert.equal(question.answer, shown, `${lesson.id} full strip does not show the answer: "${question.prompt}"`);
          if (question.mode === "fill_total") assert(question.options?.some((option) => option.total === question.answer), `${lesson.id} whole choices omit the answer.`);
        }
        if (lesson.id === "y3-w4-l3" || (week.week === 6 && question.kind === "mixed_word_problem")) {
          assert(handsOn?.kind === "bar", `${lesson.id} task has no bar model: "${question.prompt}"`);
          handsOn.steps.forEach((step, index) => {
            assert.equal(step.sign === "+" ? step.from + step.change : step.from - step.change, step.result, `${lesson.id} bar step does not add up.`);
            if (index) assert.equal(step.from, handsOn.steps[index - 1]!.result, `${lesson.id} second bar does not start from the first.`);
          });
          assert.equal(String(handsOn.steps.at(-1)!.result), String(handsOn.response.answer), `${lesson.id} bar model does not lead to the answer: "${question.prompt}"`);
          assert.equal(handsOn.steps.length, week.week === 6 ? 2 : 1, `${lesson.id} has the wrong number of bars.`);
          // Week 6 answers are typed; Lesson 1 asks "add or take away?" first, Lesson 3 asks for an estimate first.
          if (week.week === 6) {
            assert.equal(handsOn.response.type, "number", `${lesson.id} two-step answer is not typed.`);
            const ask = handsOn.ask;
            if (lesson.lesson === 1) assert.equal(ask?.kind, "operation", `${lesson.id} never asks add or take away.`);
            if (lesson.lesson === 3) {
              assert(ask?.kind === "estimate", `${lesson.id} never asks for an estimate: "${question.prompt}"`);
              const exact = handsOn.steps.at(-1)!.result;
              assert(ask.options.includes(ask.answer) && new Set(ask.options).size === 3, `${lesson.id} estimate choices are not three different numbers.`);
              for (const other of ask.options.filter((value) => value !== ask.answer)) {
                assert(Math.abs(other - exact) > Math.abs(ask.answer - exact), `${lesson.id} estimate ${other} is as close to ${exact} as the right one.`);
              }
            }
          }
        }
        if (question.kind === "skip_count" && (question.mode === "algorithm_follow" || question.mode === "algorithm_decision")) {
          assert(handsOn?.kind === (question.mode === "algorithm_follow" ? "machine" : "decision"), `${lesson.id} algorithm has no machine: "${question.prompt}"`);
          if (handsOn.kind === "machine") assert.equal(handsOn.outputs[3], question.answer, `${lesson.id} machine tape does not end on the answer.`);
          if (handsOn.kind === "decision") {
            assert.equal(handsOn.rules[stoppingRule(handsOn.rules, handsOn.value)]!.output, question.answer, `${lesson.id} decision path stops at the wrong rule.`);
            assert(handsOn.options.includes(handsOn.answer), `${lesson.id} codes omit the answer.`);
          }
        }
        if (week.week === 7 && (question.kind === "equal_groups" || question.kind === "arrays" || / groups of \d+(?: makes how many)?\?$/.test(question.prompt))) {
          assert(handsOn?.kind === "rows", `${lesson.id} groups task has no rows to touch: "${question.prompt}"`);
          const shown = handsOn.sentence ? Array(handsOn.rows).fill(handsOn.perRow).join(" + ") : String(handsOn.rows * handsOn.perRow);
          assert.equal(shown, String(handsOn.response.answer), `${lesson.id} rows do not show the answer: "${question.prompt}"`);
          if (handsOn.response.type === "choice") assert(handsOn.response.options.includes(String(handsOn.response.answer)), `${lesson.id} choices omit the answer.`);
        }
        if (week.week === 9 && question.kind === "mixed_word_problem" && question.mode === "money_equivalence") {
          // Real Australian money only: every piece must have its real picture, or the task is reported here.
          assert(handsOn?.kind === "money", `${lesson.id} money task has no real notes and coins to count: "${question.prompt}" ${JSON.stringify(question.visual)}`);
          assert(handsOn.response.type === "number" && handsOn.response.answer === question.answer, `${lesson.id} the typed cents are not the answer.`);
        }
        if (week.week === 9 && question.kind === "mixed_word_problem" && /How much change/.test(question.prompt)) {
          assert(handsOn?.kind === "change", `${lesson.id} change task has no count-up: "${question.prompt}"`);
          assert.equal(Math.round((handsOn.paid - handsOn.cost) * 100), Math.round(question.answer * 100), `${lesson.id} counting up does not make the change.`);
        }
        if ((question.kind === "number_line" && question.mode !== "rounding") || (question.kind === "number_line_place" && question.mode === "place_fraction")) assert.equal(handsOn?.kind, "flag", `${lesson.id} number line has nothing to drag.`);
        if (question.kind === "number_order" && !question.fractions) assert(handsOn?.kind === "order" && handsOn.numbers.length === question.numbers.length, `${lesson.id} ordering has no podium.`);
        if (lesson.id === "y3-w3-l1" && /\d+ \+ \d+/.test(question.prompt)) {
          assert(handsOn?.kind === "join", `${lesson.id} double has no blocks to join: "${question.prompt}"`);
          assert.equal(String(handsOn.a + handsOn.b), String(handsOn.response.answer), `${lesson.id} joined blocks do not make the answer.`);
        }
        // A number that is already a multiple has nothing to roll, so it keeps the plain card.
        const roundingNumbers = (question.prompt.match(/\d[\d,]*/g) ?? []).map((text) => Number(text.replace(/,/g, "")));
        const alreadyRound = roundingNumbers.length >= 2 && roundingNumbers[0]! % roundingNumbers.at(-1)! === 0;
        if ((lesson.id === "y3-w2-l2" || lesson.id === "y3-w2-l3") && /rounded to the nearest|to the nearest \d/.test(question.prompt) && question.kind !== "number_line" && !alreadyRound) {
          assert(handsOn?.kind === "roll", `${lesson.id} rounding task has no hill: "${question.prompt}"`);
          const lo = Math.floor(handsOn.value / handsOn.unit) * handsOn.unit;
          assert.equal(String(handsOn.value >= lo + handsOn.unit / 2 ? lo + handsOn.unit : lo), String(handsOn.response.answer), `${lesson.id} the hill rolls the wrong way: "${question.prompt}"`);
        }
        if (question.kind === "fact_family" && question.mode === "write_sentences") {
          assert(handsOn?.kind === "factFamily", `${lesson.id} fact family has no frames to build.`);
          // Every answer must be buildable in its frame from copies of the three family numbers.
          const built = question.answers.map((sentence, index) => {
            const numbers = (sentence.match(/\d+/g) ?? []).map(Number);
            assert(numbers.length === 3 && numbers.every((n) => handsOn.family.includes(n)), `${lesson.id} answer uses a number outside the family: ${sentence}`);
            return `${numbers[0]} ${handsOn.frames[index]} ${numbers[1]} = ${numbers[2]}`;
          });
          assert(factFamilyMatches(built, question.answers), `${lesson.id} frames cannot build the family.`);
        }
        if (week.week === 9 && question.kind === "mixed_word_problem" && /^One .+ You buy \d+\./.test(question.prompt)) {
          assert(handsOn?.kind === "priceLine", `${lesson.id} equal-price task has no price line: "${question.prompt}"`);
          assert.equal(Math.round(handsOn.price * handsOn.quantity * 100), Math.round(question.answer * 100), `${lesson.id} the price line does not reach the total.`);
        }
        if (question.kind === "partition_expand" && question.mode === "flexible_partition") {
          assert(handsOn?.kind === "partition", `${lesson.id} flexible partition has no trade mat.`);
          const traded = handsOn.places.slice(0, -1).map((_, from) => tradePartition(handsOn.places, handsOn.standard, from)).find((result) => result.ok);
          assert(traded?.ok, `${lesson.id} offers no trade for ${question.target}.`);
          assert.equal(traded.counts.reduce((sum, count, index) => sum + count * PLACE_VALUE[handsOn.places[index]!], 0), question.target, `${lesson.id} a trade changes the number.`);
        }
        const jumpLesson = ["y3-w3-l2", "y3-w3-l3", "y3-w4-l1", "y3-w4-l2"].includes(lesson.id);
        if (jumpLesson && question.kind !== "number_line") {
          assert(handsOn?.kind === "jumps", `${lesson.id} strategy task has no jump line: "${question.prompt}"`);
          for (const mode of handsOn.decide ? (["back", "up"] as const) : [handsOn.mode]) {
            const line = jumpLine(mode, handsOn.total, handsOn.part);
            const found = mode === "up" ? line.goal : line.end;
            assert.equal(String(found), String(handsOn.response.answer), `${lesson.id} jump line does not lead to the answer: "${question.prompt}"`);
            if (mode !== "up") {
              assertJumpEndHidden(lesson.id, mode, handsOn.total, handsOn.part, handsOn.roundUp, question.prompt);
              // Choosing to count back, the advice beside the line must not name the answer either.
              if (handsOn.decide) assert(!new RegExp(`(^|[^\\d])${line.end}([^\\d]|$)`).test(handsOn.decide.reason), `${lesson.id} the count back or up advice names the answer: "${handsOn.decide.reason}"`);
              jumpEndChecks += 1;
            }
          }
          if (lesson.id === "y3-w4-l1") assert(handsOn.decide, `${lesson.id} never asks to decide count back or count up.`);
        }
        // A number with 0 hundreds has no hundred on the mat to trade, so it keeps the plain card.
        const regroupNumber = Number(question.prompt.match(/in ([\d,]+)\./)?.[1]?.replace(/,/g, "") ?? NaN);
        if (lesson.id === "y3-w1-l2" && question.kind === "typed_response" && question.prompt.startsWith("Regroup 1 hundred") && Math.floor(regroupNumber / 100) % 10 > 0) {
          assert(handsOn?.kind === "regroup" && String(handsOn.answer) === question.answer, `${lesson.id} regroup task has no mat: "${question.prompt}"`);
        }
        if (lesson.id === "y3-w1-l2" && activity.activityType === "typed_response" && question.kind === "typed_response") {
          assert.match(question.prompt, /^Regroup 1 hundred as 10 tens in [\d,]+\. How many tens now\?$/);
          assert.equal(question.helper, undefined, `${lesson.id} reveals the regrouping calculation before the student answers.`);
        }
        if (week.week === 9 && question.kind === "mixed_word_problem") {
          assert(question.visual, `${lesson.id} generated a money task without a visual.`);
          assert.equal(question.showStrategyClue, false, `${lesson.id} reveals a strategy clue.`);
        }
        if (week.week === 10 && question.kind === "skip_count") {
          const algorithmSteps = question.algorithmSteps ?? [];
          if (question.mode === "algorithm_follow") {
            assert(question.prompt.includes("starting number as output 1"), `${lesson.id} does not explain how the starting number is counted.`);
          }
          if (question.mode === "algorithm_follow" || question.mode === "algorithm_create") {
            assert(algorithmSteps[0]?.toLowerCase().includes("output 1"), `${lesson.id} does not define output 1.`);
            assert(algorithmSteps.every((step) => !/current number|repeat from step/i.test(step)), `${lesson.id} generated ambiguous algorithm wording.`);
          }
          if (question.mode === "algorithm_decision") {
            assert(algorithmSteps.length === 4, `${lesson.id} does not show each decision as a separate step.`);
            assert(algorithmSteps.slice(0, 3).every((step) => step.endsWith("and stop.")), `${lesson.id} does not make decision priority clear.`);
          }
        }
        if ((week.week === 11 || week.week === 12) && "denominator" in question && typeof question.denominator === "number") {
          fractionDenominators.add(question.denominator);
        }
        generated += 1;
      }
    }
  }
}

// Two-step stories must never undo their own first change (e.g. receive 44, then sell 44).
for (const lesson of YEAR3_PROGRAM[5]!.lessons) {
  for (const activity of buildLessonActivityPool(3, lesson).activities) {
    for (let sample = 0; sample < 400; sample += 1) {
      const question = generateQuestion(3, lesson, activity);
      if (question.kind !== "mixed_word_problem") continue;
      const start = Number(question.prompt.match(/\d+/)?.[0]);
      assert.notEqual(question.answer, start, `${lesson.id} two-step story ends where it started: "${question.prompt}"`);
    }
  }
}

assert(compensationTasks > 0, "Week 3 Lesson 3 never offers a round-up-and-adjust jump (N3-13).");
assert(jumpEndChecks > 0, "No jump-on or count-back line was checked for a hidden answer.");
// The jump card writes its notes through the checked helpers above, never from the end itself.
assert(!/\bline\.end\b/.test(fs.readFileSync(path.join(process.cwd(), "components/level3/hands-on/ChooseJumps.tsx"), "utf8")), "ChooseJumps writes line.end itself; use the jump helpers so the answer stays hidden.");
assert(generatedModes.has("quantity_estimation"), "Week 2 does not estimate a collection.");
assert(generatedModes.has("money_equivalence"), "Week 9 does not represent dollar-cent equivalence.");
assert(generatedModes.has("algorithm_follow") && generatedModes.has("algorithm_decision") && generatedModes.has("algorithm_create"), "Week 10 does not cover all algorithm modes.");

for (let week = 1; week <= 12; week += 1) {
  const quiz = buildYear3NumberNexusWeeklyQuiz(week);
  const config = YEAR1_WEEKLY_QUIZZES.find((item) => item.week === week);
  const programWeek = YEAR3_PROGRAM[week - 1]!;
  assert(config, `Week ${week} quiz config is missing.`);
  assert.equal(config.totalQuestions, 15, `Week ${week} must configure 15 quiz questions.`);
  assert.equal(config.questionsPerLesson, 5, `Week ${week} must configure a 5-5-5 split.`);
  assert.equal(config.passPercent, 80, `Week ${week} pass threshold must be 80%.`);
  assert.equal(quiz.length, 15, `Week ${week} did not build 15 questions.`);

  for (const lessonTag of [1, 2, 3] as const) {
    const lesson = programWeek.lessons[lessonTag - 1]!;
    const items = quiz.filter((item) => item.lessonTag === lessonTag);
    assert.equal(items.length, 5, `Week ${week} Lesson ${lessonTag} did not contribute 5 questions.`);
    for (const item of items) {
      assert(item.descriptorCodes.every((code) => lesson.curriculum.some((lessonCode) => lessonCode === code)), `${item.id} is not aligned with ${lesson.id}.`);
    }
  }

  const questionKeys = new Set<string>();
  for (const item of quiz) {
    const key = JSON.stringify([item.prompt, item.visual ?? null, [...(item.options ?? [])].sort(), item.correctValue ?? null]);
    assert(!questionKeys.has(key), `Week ${week} repeats a question: ${item.id} "${item.prompt}"`);
    questionKeys.add(key);
    assert(!/\b\d+ths\b/.test(item.prompt), `${item.id} names fraction parts with digits ("${item.prompt}").`);
    assert(!quizIds.has(item.id), `Duplicate quiz ID: ${item.id}`);
    quizIds.add(item.id);
    assert(!item.descriptorCodes.some((code) => code.startsWith("AC9M3A")), `${item.id} assesses Algebra owned by Pattern Peaks.`);
    assert(item.prompt.trim(), `${item.id} has a blank prompt.`);
    if (item.kind === "mcq") {
      assert(item.options && item.options.length >= 3, `${item.id} has too few options.`);
      assert.equal(new Set(item.options).size, item.options.length, `${item.id} has duplicate options.`);
      assert(Number.isInteger(item.correctIndex) && item.correctIndex! >= 0 && item.correctIndex! < item.options.length, `${item.id} has an invalid answer index.`);
    } else {
      assert(item.correctValue && Number.isFinite(Number(item.correctValue)), `${item.id} has an invalid constructed answer.`);
    }
    // N3-20: numbers of 1,000 or more carry a thousands comma; subtraction uses the minus sign.
    for (const text of [item.prompt, ...(item.options ?? [])]) {
      assert(!/(?<![\d,/])\d{4,}/.test(text), `${item.id} writes a large number without a comma: ${text}`);
      assert(!/\d - \d/.test(text), `${item.id} writes subtraction with a hyphen: ${text}`);
    }
    quizItems += 1;
  }

  // N3-01: no answer slot may repeat three times running, and answers spread over the year.
  const slots = quiz.filter((item) => item.kind === "mcq").map((item) => item.correctIndex!);
  slots.forEach((slot, index) => {
    quizAnswerSlots[slot]! += 1;
    assert(index < 2 || slot !== slots[index - 1] || slot !== slots[index - 2], `Week ${week} puts three answers running in slot ${slot + 1}.`);
  });
  for (const lessonTag of [1, 2, 3] as const) {
    const block = quiz.filter((item) => item.lessonTag === lessonTag && item.kind === "mcq");
    if (block.length === 5) {
      const pattern = block.map((item) => item.correctIndex).join("");
      quizBlockPatterns.set(pattern, (quizBlockPatterns.get(pattern) ?? 0) + 1);
    }
  }
  const again = buildYear3NumberNexusWeeklyQuiz(week);
  assert.deepEqual(again.map((item) => item.options ?? null), quiz.map((item) => item.options ?? null), `Week ${week} quiz options change between builds.`);

  if (week === 2) assert(quiz.slice(0, 5).every((item) => item.visual?.type === "dots"), "Week 2 collection-estimation quiz items require collection visuals.");
  if (week === 1) {
    const numeralWritingItems = quiz.filter((item) => item.lessonTag === 1);
    assert(numeralWritingItems.every((item) => item.kind === "typed"), "Week 1 Lesson 1 must require independently written numerals.");
    assert(numeralWritingItems.every((item) => !/\d/.test(item.prompt)), "Week 1 Lesson 1 must show the complete number in words without numeral clues.");
  }
  if (week === 5) {
    // Each "Use regrouping" item needs its lesson's skill: a carry, a regroup, or a regroup across a zero.
    for (const item of quiz) {
      const [, x, sign, y] = /^Use regrouping to calculate (\d+) ([+−]) (\d+)\.$/.exec(item.prompt) ?? [];
      assert(x && y, `${item.id} is not a regrouping calculation.`);
      const top = String(x).padStart(3, "0").split("").map(Number);
      const bottom = String(y).padStart(3, "0").split("").map(Number);
      if (item.lessonTag === 1) {
        assert.equal(sign, "+", `${item.id} should add.`);
        assert(top.some((digit, place) => digit + bottom[place]! + (place < 2 && top[place + 1]! + bottom[place + 1]! >= 10 ? 1 : 0) >= 10), `${item.id} needs no carry: ${item.prompt}`);
      } else {
        assert.equal(sign, "−", `${item.id} should subtract.`);
        assert(top[2]! < bottom[2]! || top[1]! < bottom[1]!, `${item.id} needs no regrouping: ${item.prompt}`);
        if (item.lessonTag === 3) assert(top.slice(1).includes(0), `${item.id} has no zero to regroup across: ${item.prompt}`);
      }
    }
  }
  if (week === 3) {
    // N3-02: each lesson's items invite its strategy, not a generic column sum.
    for (const item of quiz) {
      const [, x, y] = /^Calculate (\d+) \+ (\d+)\.$/.exec(item.prompt) ?? [];
      assert(x && y, `${item.id} is not an addition: ${item.prompt}`);
      const [a, b] = [Number(x), Number(y)];
      if (item.lessonTag === 1) assert(Math.abs(a - b) <= 2, `${item.id} is not a near double: ${item.prompt}`);
      if (item.lessonTag === 2) assert(b < 10 && (a % 10) + b > 10, `${item.id} does not bridge a ten: ${item.prompt}`);
      if (item.lessonTag === 3) assert(b % 10 >= 8, `${item.id} has nothing to round and adjust: ${item.prompt}`);
    }
  }
  if (week === 4) {
    const lessonPrompt = [/^Calculate \d+ − \d+\.$/, /^(How much more is|What is the difference between) /, /^If \d+ \+ \d+ = \d+, what is \d+ − \d+\?$/];
    for (const item of quiz) assert(lessonPrompt[item.lessonTag - 1]!.test(item.prompt), `${item.id} does not test its lesson: ${item.prompt}`);
  }
  if (week === 6) {
    // N3-07: the reasonableness checks do not all share one answer.
    const verdicts = quiz.filter((item) => item.lessonTag === 3).map((item) => item.options![item.correctIndex!]);
    assert(new Set(verdicts).size >= 3, `Week 6 Lesson 3 answers barely vary: ${verdicts.join(" | ")}`);
  }
  if (week === 6) assert(quiz.filter((item) => item.lessonTag === 2).every((item) => /, then /.test(item.prompt)), "Week 6 Lesson 2 quiz items must be two-step stories.");
  if (week === 7) assert(quiz.filter((item) => item.lessonTag === 3).every((item) => item.kind === "typed" && /[×÷].*\?$/.test(item.prompt)), "Week 7 Lesson 3 must turn the array around or divide with it.");
  if (week === 8 || week === 11) {
    // N3-03: a division picture shows the whole collection, never the groups already made.
    for (const item of quiz.filter((entry) => /shared|groups of/.test(entry.prompt))) {
      const visual = item.visual;
      assert(visual?.type === "dots" && visual.count % visual.cols !== 0, `${item.id} draws the groups it asks for: ${item.prompt}`);
    }
  }
  if (week === 9) assert(quiz.some((item) => item.visual?.type === "money"), "Week 9 quiz omits Australian money visuals.");
  if (week === 10) assert(quiz.some((item) => item.prompt.includes("If the input is even")), "Week 10 quiz omits decision algorithms.");
  if (week === 10) {
    // N3-08: the right instructions must not be the only choice with a different shape.
    for (const item of quiz.filter((entry) => entry.kind === "mcq")) {
      assert(item.options!.every((option) => /^Start at \d+; add \d+; repeat\.$/.test(option)), `${item.id} has choices of different shapes: ${item.options!.join(" | ")}`);
    }
  }
  if (week === 11 || week === 12) assert(quiz.some((item) => item.visual?.type === "fraction"), `Week ${week} quiz omits fraction visuals.`);
}

{
  const total = quizAnswerSlots.reduce((sum, count) => sum + count, 0);
  const fourOption = quizAnswerSlots.slice(0, 3).map((count) => count / total);
  assert(fourOption.every((share) => share >= 0.18 && share <= 0.4), `Weekly quiz answers bunch in some slots: ${JSON.stringify(quizAnswerSlots)}.`);
  const blocks = [...quizBlockPatterns.values()].reduce((sum, count) => sum + count, 0);
  assert(Math.max(...quizBlockPatterns.values()) <= Math.max(1, blocks / 3), `Multiple-choice lesson blocks repeat one answer-slot pattern: ${JSON.stringify(Object.fromEntries(quizBlockPatterns))}.`);
  console.log(`Weekly quiz answer slots across the year: ${JSON.stringify(quizAnswerSlots)}.`);
}

{
  // N3-21: the Week 10 Lesson 2 guide asks the decision questions in the lesson's rule order.
  const guides = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/lesson-guides/number/level3.json"), "utf8")) as Record<string, { example: string }>;
  const order = ["Ends in 0?", "Even?", "Ends in 5?"].map((question) => guides["10:2"]!.example.indexOf(question));
  assert(order.every((at, index) => at >= 0 && (index === 0 || at > order[index - 1]!)), `Guide 10:2 does not follow the rule order (ends in 0, even, ends in 5): ${guides["10:2"]!.example}`);
}

const blueprint = NUMBER_NEXUS_ASSESSMENT_BLUEPRINTS.find((item) => item.level === 3);
assert(blueprint, "Level 3 assessment blueprint is missing.");
assert(blueprint.descriptors.every((item) => item.curriculumMapping.implementationStatus === "aligned"), "Level 3 blueprint still contains a curriculum gap.");
assert.equal(blueprint.releaseBlocked, true, "Assessment generation must remain blocked until the independent bank phase.");
assert.equal(blueprint.crossRealmCoverage?.[0]?.implementationStatus, "owned-by-pattern-peaks", "The Algebra boundary is not finalised.");

assert.deepEqual(validateLevel3AssessmentForms(), [], "Level 3 assessment forms failed validation.");
for (const form of ["A", "B"] as const) {
  const questions = buildLevel3AssessmentQuestions(form);
  const constructedTypes = new Set(["numeric", "number_order", "fraction_order", "fraction_number_line"]);
  assert.equal(questions.filter((question) => constructedTypes.has(question.type)).length, 16, `Form ${form} must contain 16 independent responses.`);
  assert.equal(questions.filter((question) => !constructedTypes.has(question.type)).length, 4, `Form ${form} must contain only 4 selected responses.`);
}

const sessionSource = fs.readFileSync(path.join(process.cwd(), "app/session/page.tsx"), "utf8");
const engineSource = fs.readFileSync(path.join(process.cwd(), "components/lesson/Year2LessonEngine.tsx"), "utf8");
const globalStyles = fs.readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const assessmentShellSource = fs.readFileSync(path.join(process.cwd(), "components/assessment/AssessmentShell.tsx"), "utf8");
const assessmentQuestionSource = fs.readFileSync(path.join(process.cwd(), "components/assessment/AssessmentQuestionCard.tsx"), "utf8");
assert(sessionSource.includes("buildYear3NumberNexusWeeklyQuiz"), "Level 3 quiz route does not use the independent bank.");
assert(sessionSource.includes("isLevelThreeNumberQuiz"), "Level 3 quiz route does not use modern presentation.");
assert(/isLevelThreeNumberQuiz \? currentQuiz\.visual\.items\.map\([^)]*\) => \(\s*\/\/[^\n]*\n\s*<MoneyArt /.test(sessionSource), "Level 3 quiz money must use the lesson's labelled, real-size MoneyArt (N3-23).");
assert(/if \(isFinalProgramWeek\(isMeasurementRealm \? "measurement" : "number", year, week\)\) return \[\];/.test(sessionSource) && sessionSource.includes("? buildPostTestRoute({ year, realmId: quizRealmId, teacherPreview: previewMode })"), "A final-week quiz link does not go to the post-test (scripts/final-week-quiz-route-test.ts).");
assert(!sessionSource.includes("Math.min(12, Number(week) + 1)"), "Final-week quiz can attempt to unlock Week 13.");
assert(engineSource.includes("number-nexus-level-three"), "Level 3 lesson engine does not expose modern presentation scope.");
assert(globalStyles.includes(".number-nexus-level-three .rounded-2xl"), "Level 3 legacy cards are not normalised to the modern radius system.");
assert(assessmentShellSource.includes('year === "Year 3"'), "Level 3 assessments do not use the modern Number Nexus shell.");
assert(assessmentQuestionSource.includes('question.id?.startsWith("y3-a-")'), "Level 3 Pre-Test items do not use modern response controls.");
assert(assessmentQuestionSource.includes('question.id?.startsWith("y3-b-")'), "Level 3 Post-Test items do not use modern response controls.");
assert(assessmentQuestionSource.includes('aria-label="Clear fraction order"'), "Level 3 fraction ordering has not been modernised.");

assert((handsOnCounts.get("column") ?? 0) > 0 && (handsOnCounts.get("regroup") ?? 0) > 0, "Level 3 hands-on tasks were never generated.");

// Word problems never have a negative answer or choice ("328 tickets available, 206 sold in the
// morning and 145 in the afternoon" left -23). The fault was 1 draw in 200, so draw many.
for (const week of YEAR3_PROGRAM) for (const lesson of week.lessons) {
  for (const activity of buildLessonActivityPool(3, lesson).activities) {
    if (activity.activityType !== "mixed_word_problem") continue;
    for (let sample = 0; sample < 2000; sample += 1) {
      const question = generateQuestion(3, lesson, activity) as { prompt: string; answer?: unknown; options?: unknown[] };
      const values = [question.answer, ...(question.options ?? [])].filter((value) => typeof value === "number") as number[];
      assert(values.every((value) => value >= 0), `${lesson.id} "${question.prompt}": answer ${question.answer}, choices ${question.options?.join(", ")} include a negative number.`);
      if (/tickets are left/.test(question.prompt)) assert(Number(question.answer) > 0, `${lesson.id} "${question.prompt}": no tickets are left (${question.answer}).`);
    }
  }
}

console.log("Level 3 Number Nexus full-year audit passed.");
console.log(`Hands-on: ${[...handsOnCounts].map(([kind, count]) => `${kind} ${count}`).join(", ")}.`);
console.log("Curriculum: 12/12 weeks and 36/36 lessons aligned; Algebra owned by Pattern Peaks.");
console.log(`Lesson experience: ${generated}/${generated} generated questions valid.`);
console.log(`Weekly quizzes: 12/12 routes and ${quizItems}/180 questions valid; exact 5-5-5; 80% pass threshold.`);
console.log("Assessments: 2/2 forms use 16 constructed/manipulated and 4 selected responses.");
console.log("Assessment blueprint: curriculum-ready; independent Pre/Post bank intentionally remains blocked for the next phase.");
