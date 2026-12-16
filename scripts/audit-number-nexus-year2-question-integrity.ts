import assert from "node:assert/strict";
import { generateQuestionForLessonActivity } from "../data/activities/year2/lessonEngine";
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

for (const week of PROGRAMS_BY_YEAR["Year 2"]) {
  for (const lesson of week.lessons) {
    for (const activity of lesson.activities ?? []) {
      for (let seed = 0; seed < SEEDS; seed += 1) {
        const question = generateQuestionForLessonActivity(lesson, activity) as GeneratedQuestion;
        const where = `${lesson.id} ${question.kind}:${question.mode ?? ""} "${question.prompt}"`;
        checked += 1;
        assert.doesNotMatch(question.prompt, /NaN|undefined|null|Infinity/, `${where} shows a broken value.`);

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

assert(betweenChecked > 0, "The Week 3 between questions were not generated.");
assert(arraysChecked > 0 && factFamiliesChecked > 0, "The array and fact family word problems were not generated.");
console.log(`Number Nexus Level 2 question integrity: ${checked} generated questions, no repeated options.`);
console.log(`All ${betweenChecked} "belongs between" questions have exactly one option inside the interval.`);
console.log(`${arraysChecked} array and ${factFamiliesChecked} fact family questions offer no second true answer.`);
