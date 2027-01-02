import assert from "node:assert/strict";
import { generateQuestionForLessonActivity, HANDS_ON_DIVISION_MAX_TOTAL, type DivisionGroupsQuestion, type MixedWordProblemQuestion } from "../data/activities/year2/lessonEngine";
import { PROGRAMS_BY_YEAR } from "../data/programs";

// Level 2 Number Nexus lesson questions, many seeds each: every choice question
// has distinct options containing its answer, and a number line never claims
// markers finer than the line can draw (20 gaps).
//
// "Which number belongs between A and B?" must offer exactly one option inside
// the interval, and it must be the answer.
//
// A choice question with one marked answer offers no other true option:
//   - fact_family word problems: every wrong sentence is false.
//   - arrays repeated_addition: only the row-wise sentence adds to the total
//     (the column-wise sentence is also true, so it is never offered).
const SEEDS = 300;

/** True when "a op b = c" holds; null when the text is not such a sentence. */
function sentenceHolds(sentence: string): boolean | null {
  const match = /^(\d+) ([+\-×÷]) (\d+) = (\d+)$/.exec(sentence.trim());
  if (!match) return null;
  const [a, b, c] = [Number(match[1]), Number(match[3]), Number(match[4])];
  const value = { "+": a + b, "-": a - b, "×": a * b, "÷": a / b }[match[2] as "+" | "-" | "×" | "÷"];
  return value === c;
}

type GeneratedQuestion = {
  kind: string;
  mode?: string;
  helper?: string;
  min?: number;
  max?: number;
  step?: number;
  prompt: string;
  options?: Array<string | number>;
  answer?: string | number;
  answers?: string[];
  repeatedAddition?: string;
};

const toNumber = (value: string | number) => Number(String(value).replace(/,/g, ""));
let checked = 0;
let betweenChecked = 0;
let arraysChecked = 0;
let factFamiliesChecked = 0;
let missingPartsChecked = 0;

for (const week of PROGRAMS_BY_YEAR["Year 2"]) {
  for (const lesson of week.lessons) {
    for (const activity of lesson.activities ?? []) {
      for (let seed = 0; seed < SEEDS; seed += 1) {
        const question = generateQuestionForLessonActivity(lesson, activity) as GeneratedQuestion;
        const where = `${lesson.id} ${question.kind}:${question.mode ?? ""} "${question.prompt}"`;
        checked += 1;
        assert.doesNotMatch(question.prompt, /NaN|undefined|null|Infinity/, `${where} shows a broken value.`);

        const missingMab = question.mode === "missing_mab_part" || (question.kind === "typed_response" && /missing/i.test(question.prompt) && (question as { visual?: { type?: string } }).visual?.type === "mab");
        if (missingMab) {
          missingPartsChecked += 1;
          assert.notEqual(Number(question.answer), 0, `${where} hides a place that has no blocks, so the mat already makes the number.`);
        }

        // Week 4 Lessons 2 and 3 practise their own skill, not Lesson 1's "Is N odd or even?":
        // Lesson 2 continues an odd or even pattern, Lesson 3 decides the parity of a sum.
        if ((lesson.id === "y2-w4-l2" || lesson.id === "y2-w4-l3") && (question.kind === "multiple_choice" || question.kind === "typed_response")) {
          const skill = lesson.id === "y2-w4-l2" ? /^What is the next (odd|even) number\? \d+, \d+, \d+, __$/ : /\b\d+ \+ \d+\b/;
          assert.match(question.prompt, skill, `${where} does not practise its lesson's odd and even skill.`);
        }
        if (question.kind === "odd_even_sort" && question.mode === "odd_even_sums") {
          const rules = (question as { patternOptions?: string[] }).patternOptions ?? [];
          assert(rules.every((rule) => rule.split(",").length === 3), `${where} has a rule that can be picked by its length.`);
        }

        if (question.kind === "number_line" && question.mode !== "rounding") {
          const gaps = (question.max! - question.min!) / question.step!;
          assert(gaps <= 20, `${where}: "${question.helper}" claims ${gaps} marker gaps; the line draws at most 20.`);
        }

        const between = /^Which number belongs between ([\d,]+) and ([\d,]+)\?$/.exec(question.prompt);
        if (between) {
          betweenChecked += 1;
          const [lower, upper] = [toNumber(between[1]!), toNumber(between[2]!)];
          const inside = (question.options ?? []).filter((option) => toNumber(option) > lower && toNumber(option) < upper);
          assert(
            inside.length === 1 && toNumber(inside[0]!) === toNumber(question.answer!),
            `${where} offers ${inside.length} options inside the interval.`,
          );
        }

        if (question.kind === "arrays" && question.mode === "repeated_addition") {
          arraysChecked += 1;
          const sums = (question.options ?? []).filter((option) =>
            String(option).split(" + ").reduce((total, part) => total + Number(part), 0) === Number(question.answer));
          assert.deepEqual(sums, [question.repeatedAddition], `${where} offers ${sums.length} sentences that add to ${question.answer}.`);
          continue;
        }
        if (question.kind === "fact_family" && question.mode === "word_problems") {
          factFamiliesChecked += 1;
          const marked = new Set(question.answers ?? []);
          for (const option of question.options ?? []) {
            assert.notEqual(!marked.has(String(option)) && sentenceHolds(String(option)), true, `${where} offers the true sentence ${option} as a wrong answer.`);
          }
        }

        if (!question.options?.length) continue;
        const options = question.options.map((option) => String(option).replace(/\s+/g, ""));
        assert.equal(new Set(options).size, options.length, `${where} repeats an option.`);
        const answers = question.answers ?? (question.answer === undefined ? [] : [question.answer]);
        for (const answer of answers) {
          assert(options.includes(String(answer).replace(/\s+/g, "")), `${where} does not offer its answer ${answer}.`);
        }
      }
    }
  }
}

// Hands-on drag tasks: Level 2 and 3 sharing and grouping are done with real counters (never a
// pre-filled picture), small enough to move by hand; Level 2 change is counted up coin by coin.
let handsOnChecked = 0;
for (const year of ["Year 2", "Year 3"] as const) {
  for (const week of PROGRAMS_BY_YEAR[year]) {
    for (const lesson of week.lessons) {
      for (const activity of lesson.activities ?? []) {
        for (let seed = 0; seed < 60; seed += 1) {
          const question = generateQuestionForLessonActivity(lesson, activity);
          if (question.kind === "division_groups") {
            const division = question as DivisionGroupsQuestion;
            if (division.mode === "inverse_link") continue;
            assert(division.handsOn, `${lesson.id} ${division.mode} division is not hands-on.`);
            assert(division.total <= HANDS_ON_DIVISION_MAX_TOTAL && division.groups * division.groupSize === division.total, `${lesson.id} shares ${division.total} counters.`);
            assert(division.explanation?.includes(String(division.answer)), `${lesson.id} division feedback does not explain ${division.answer}.`);
            handsOnChecked += 1;
          }
          const countUp = (question as MixedWordProblemQuestion).countUp;
          if (countUp) {
            assert.equal(lesson.id, "y2-w11-l3", `${lesson.id} should not count up change.`);
            assert.equal(countUp.payment - countUp.cost, (question as MixedWordProblemQuestion).answer, `${lesson.id} change does not match its count-up.`);
            handsOnChecked += 1;
          }
        }
      }
    }
  }
}
assert(handsOnChecked > 0, "No hands-on division or change questions were generated.");

assert(missingPartsChecked > 0, "The missing MAB part questions were not generated.");
assert(betweenChecked > 0, "The Week 3 between questions were not generated.");
assert(arraysChecked > 0 && factFamiliesChecked > 0, "The array and fact family word problems were not generated.");
console.log(`Number Nexus Level 2 question integrity: ${checked} generated questions, no repeated options.`);
console.log(`${missingPartsChecked} missing MAB part questions each hide a place that has blocks.`);
console.log(`All ${betweenChecked} "belongs between" questions have exactly one option inside the interval.`);
console.log(`${arraysChecked} array and ${factFamiliesChecked} fact family questions offer no second true answer.`);
console.log(`${handsOnChecked} hands-on division and count-up change questions are dragged, small and explained.`);

// LATER-086/087: a lesson screen does not state the answer. A repeated-addition array has no "5 rows of 2" caption,
// and the take-away board stops naming what is left once every block is taken.
{
  const { readFileSync } = await import("node:fs");
  const arrays = readFileSync(new URL("../components/activities/Arrays.tsx", import.meta.url), "utf8");
  assert(!/rows of \$\{questionData\.columns\}/.test(arrays), "A repeated-addition array must not caption \"rows of\" (it names the sentence).");
  const takeAway = readFileSync(new URL("../components/level2/hands-on/JoinBlocks.tsx", import.meta.url), "utf8");
  assert(takeAway.includes('{ready ? "What is left?" : `Left: ${blocksLabel(blocks) || "nothing"}`}'), "The take-away board must stop naming what is left once the blocks are taken.");
  // LATER-112: the friendly ten shows no unlabelled count under its frame; its sum line names every number.
  const friendly = readFileSync(new URL("../components/level2/hands-on/FriendlyTen.tsx", import.meta.url), "utf8");
  assert(/<TenFrameBuilder[^>]*showTotal=\{false\}/.test(friendly), "The friendly ten must not show a lone count under the frame.");
  const quiz = readFileSync(new URL("../data/quizzes/year2NumberNexus.ts", import.meta.url), "utf8");
  assert(!/\d+\} another colour/.test(quiz), "Write \"12 of another colour\", not \"12 another colour\".");
  console.log("Level 2 lesson screens: no caption names the repeated-addition sentence or what is left.");
}
