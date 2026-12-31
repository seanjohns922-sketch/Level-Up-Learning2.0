import assert from "node:assert/strict";
import { generateQuestion } from "@/data/activities/year2/lessonEngine";
import { YEAR5_PROGRAM } from "@/data/programs/year5";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import {
  getY5MeasurelandsLessonQuizContribution,
  resetY5MeasurelandsLessonSessionState,
  resolveY5MeasurelandsLessonTask,
} from "@/data/activities/year5Measurelands/registry";
import { buildY5MeasurelandsWeek5QuizTasks } from "@/data/activities/year5Measurelands/week5Quiz";
import { buildY5MeasurelandsWeek6QuizTasks } from "@/data/activities/year5Measurelands/week6Quiz";
import { buildY5MeasurelandsWeek1QuizTasks } from "@/data/activities/year5Measurelands/week1Quiz";
import { buildY5MeasurelandsWeek2QuizTasks } from "@/data/activities/year5Measurelands/week2Quiz";
import { level5QuizSourceRepeats } from "@/data/activities/year5Measurelands/quizSources";
import { convertTask } from "@/data/activities/year5Measurelands/week6Common";
import { typed12Matches, typed24Matches } from "@/lib/time-notation";
import { checkTask, compareTask, reflectTapTask, rotateTapTask } from "@/data/activities/starpath/level5/transformTasks";
import { getStarpathQuizTasks } from "@/data/activities/starpath/ground/week1Quiz";
import { LEVEL_FIVE_LESSON_CONTENT } from "@/data/activities/starpath/level5";
import type { Point } from "@/data/activities/starpath/level5/coordinates";
import { getPatternPeaksWeeklyQuizTasks } from "@/data/activities/patternPeaks/weeklyQuizBank";
import { generatePatternPeaksQuestion } from "@/data/activities/patternPeaks/generator";
import { PATTERN_PEAKS_PROGRAMS } from "@/data/programs/patternPeaks";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";
import { getChanceHollowWeeklyQuizTasks } from "@/data/activities/chanceHollow/weeklyQuizBank";
import { getChanceHollowLevel5TaskSet } from "@/data/activities/chanceHollow/level5";
import { buildYear5NumberNexusWeeklyQuiz } from "@/data/quizzes/year5NumberNexus";
import { quizQuestionKey } from "@/lib/weekly-quiz-contract";
import { buildLevelFiveVoyageQuiz } from "@/data/activities/starpath/level5/weeklyQuizzes";
import { buildStatisticaLevel5WeeklyQuiz, spotErrorTask } from "@/data/activities/statistica/level5";

import { QUIZ_ATTEMPTS } from "./test-support/quiz-attempts";
import { readFileSync } from "node:fs";
import path from "node:path";
import { resolveCoachingKey } from "@/lib/skill-coaching";

// Level 5 lesson and weekly-quiz integrity, many draws each. Guards faults found in the
// December 2026 Level 5 audit: a place value chart of 2.3 that offered both "2.3" and
// "2.30" (two right answers), and a rename question whose answer was the number shown;
// "Round 2.610 to the nearest hundredth", already rounded, with "2.610" as a choice; typed
// money answers ("$5.40") that rejected 5.40, and "Which item costs more?" that rejected the item;
// Number lessons with only 10 to 17 fixed questions, so children met the same ones again;
// a 2 × 2 area where "Professor Gauge added 2 + 2 = 4. That's not right." was right;
// Number weekly quizzes where Week 10 repeated Week 9 word for word, "Which value lies halfway
// between 0 and 1?" five times, and lessons whose five answers never changed (6, Yes, 5, 30);
// "Which is holds more?" in the Week 2 capacity comparisons; a Week 1 intro whose two "Choose"
// steps shared a key, and "measured the pool's water in litres" tagged as a length;
// Measurelands weekly quizzes that asked the same question twice within a lesson, or (Weeks 5
// and 6) across lessons; Week 6 Lessons 2 and 3 that replayed Lesson 1;
// Starpath transformations of a square (a flip or turn of a square looks like a slide),
// so "which transformation?" and "is it a slide?" had two right answers; prompts that
// called the purple image "blue"; a Week 7 quiz that repeated six of its questions; lessons that
// used one generator in two slots a round apart, so the fourth question replayed the first; and
// Pattern Peaks Weeks 1–2 quizzes on number sequences after lessons on fact families,
// with a Week 7 quiz that asked "What factor pairs with 2 to make 40?" twice; Statistica
// quizzes whose every Week 2 answer was "Clean before analysing" and every Week 3 answer
// "... is the mode", and "Which entry needs checking?" with the faulty entry nearly always third;
// and Chance Hollow quizzes that asked one question five times with joke choices beside the only
// sensible answer ("36 ordered pairs" against "Let the dice colours decide").
const RUNS = 300;

type NumberQuestion = { kind: string; prompt: string; options?: string[]; answer?: string; correctAnswers?: string[]; visual?: unknown };
const lessonById = new Map(YEAR5_PROGRAM.flatMap((week) => week.lessons.map((lesson) => [lesson.id, lesson] as const)));
const activitiesFor = (lessonId: string, mode: string) => {
  const lesson = lessonById.get(lessonId);
  assert(lesson, `Missing Level 5 lesson ${lessonId}`);
  const activities = (lesson.activities ?? []).filter((activity) => (activity.config as { mode?: string }).mode === mode);
  assert(activities.length > 0, `${lessonId} has no ${mode} activity`);
  return { lesson, activities };
};

// L5-1: Week 7 asks for one equivalent fraction (never "which pair"), and orders related-denominator sets with no
// equal values and no bars under the fractions.
{
  const equivalence = activitiesFor("y5-w7-l1", "equivalent_fraction_visual");
  assert(equivalence.activities.length > 0, "Week 7 Lesson 1 has its equivalent-fraction activity");
  for (const activity of equivalence.activities) for (let run = 0; run < RUNS; run += 1) {
    const question = generateQuestion(5, equivalence.lesson, activity) as { prompt: string };
    assert(!/which pair/i.test(question.prompt), `Week 7 Lesson 1 asks for a pair but offers single fractions: ${question.prompt}`);
  }
  const mixedSets = new Set<string>();
  for (const [lessonId, mode] of [["y5-w7-l2", "order_compare_fractions"], ["y5-w7-l3", "order_number_line_fractions"]] as const) {
    const { lesson, activities } = activitiesFor(lessonId, mode);
    assert(activities.length > 0, `${lessonId} has its ordering activity`);
    for (const activity of activities) for (let run = 0; run < RUNS; run += 1) {
      const question = generateQuestion(5, lesson, activity) as { fractions: string[]; showSupportModel?: boolean };
      // "1 1/4" is a mixed numeral (L5N-08): its value is the whole plus the fraction.
      const values = question.fractions.map((fraction) => { const [whole, part] = fraction.includes(" ") ? fraction.split(" ") : ["0", fraction]; const [n, d] = part!.split("/").map(Number); return Number(whole) + n! / d!; });
      const denominators = question.fractions.map((fraction) => Number(fraction.split("/")[1]));
      if (question.fractions.some((fraction) => fraction.includes(" "))) mixedSets.add(lessonId);
      assert.equal(new Set(values.map((v) => v.toFixed(6))).size, values.length, `${lessonId}: ordering set has equal values (${question.fractions})`);
      assert(new Set(denominators).size > 1, `${lessonId}: ordering set shares one denominator (${question.fractions})`);
      const largest = Math.max(...denominators);
      assert(denominators.every((d) => largest % d === 0), `${lessonId}: denominators are not related (${question.fractions})`);
      assert.equal(question.showSupportModel, false, `${lessonId}: ordering shows bars under the fractions`);
    }
  }
  assert.equal(mixedSets.size, 2, "Week 7 Lessons 2 and 3 order mixed numerals too (AC9M5N03)");

  // Every Level 5 fraction line past 1 (W7 L3 placing 1 1/4, W8 L3 story jumps on 0-3) labels its whole
  // numbers; a 0-1 line keeps just its two ends.
  const pastOne = new Set<string>();
  for (const lesson of lessonById.values()) for (const activity of lesson.activities ?? []) {
    if (activity.activityType !== "number_line_place") continue;
    for (let run = 0; run < 40; run += 1) {
      const question = generateQuestion(5, lesson, activity) as { kind: string; maxWhole?: number; labelWholeNumbers?: boolean };
      if (question.kind !== "number_line_place") continue;
      const past = (question.maxWhole ?? 1) > 1;
      if (past) pastOne.add(lesson.id);
      assert.equal(Boolean(question.labelWholeNumbers), past, `${lesson.id}: a line from 0 to ${question.maxWhole ?? 1} ${past ? "must label" : "labels no"} whole numbers between its ends`);
    }
  }
  assert.deepEqual([...pastOne].sort(), ["y5-w7-l3", "y5-w8-l3"], "Level 5 lines past 1 are in Week 7 Lesson 3 and Week 8 Lesson 3");
}

// L5-2: "Write it to thousandths" (Week 1 Lesson 1 and Week 12 Lesson 1) wants exactly three decimal places.
for (const lessonId of ["y5-w1-l1", "y5-w12-l1"]) {
  const { lesson, activities } = activitiesFor(lessonId, "read_write_rename_decimals");
  let renames = 0;
  for (const activity of activities) for (let run = 0; run < RUNS; run += 1) {
    const question = generateQuestion(5, lesson, activity) as NumberQuestion & { decimalPlaces?: number };
    if (question.kind !== "typed_response" || !/to thousandths/.test(question.prompt)) continue;
    renames += 1;
    assert(question.decimalPlaces === 3 && /^\d+\.\d{3}$/.test(String(question.answer)), `${lessonId}: "${question.prompt}" must want three decimal places (${question.answer})`);
  }
  assert(renames > 0, `${lessonId} asks no rename-to-thousandths questions`);
}

// Number: no choice has the same value as the answer, and no rename gives the answer away.
for (const [lessonId, mode] of [["y5-w1-l1", "read_write_rename_decimals"], ["y5-w12-l1", "read_write_rename_decimals"], ["y5-w2-l2", "decimal_rounding_estimation"]] as const) {
  const { lesson, activities } = activitiesFor(lessonId, mode);
  for (const activity of activities) {
    for (let run = 0; run < RUNS; run += 1) {
      const question = generateQuestion(5, lesson, activity) as NumberQuestion;
      if (question.options) {
        const answerValue = Number(question.answer);
        const sameValue = question.options.filter((option) => Number(option) === answerValue);
        assert.equal(sameValue.length, 1, `${lessonId} offers two choices worth ${question.answer}: ${question.options.join(" / ")}`);
        assert.equal(question.options.length, 4, `${lessonId} should offer four choices: ${question.options.join(" / ")}`);
        assert(question.options.every((option) => /^\d+(\.\d+)?$/.test(option)), `${lessonId} offers a non-decimal choice: ${question.options.join(" / ")}`);
      }
      const shown = /(?:shows|Round) ([\d.]+)/.exec(question.prompt)?.[1];
      if (shown) assert.notEqual(shown, question.answer, `${lessonId} answer is the number shown: ${question.prompt}`);
      if (mode === "decimal_rounding_estimation") assert(!shown?.endsWith("0"), `${lessonId} asks to round a value that is already rounded: ${question.prompt}`);
    }
  }
}

// Number: typed money answers accept the amount without the dollar sign, and the item when asked for one.
for (const [lessonId, mode] of [["y5-w2-l1", "decimal_context"], ["y5-w2-l3", "decimal_reasonableness"]] as const) {
  const { lesson, activities } = activitiesFor(lessonId, mode);
  for (const activity of activities) {
    for (let run = 0; run < RUNS; run += 1) {
      const question = generateQuestion(5, lesson, activity) as NumberQuestion & { acceptedAnswers?: string[] };
      if (question.kind !== "typed_response" || !question.answer?.startsWith("$")) continue;
      const plain = question.answer.slice(1);
      assert(question.acceptedAnswers?.includes(plain), `${lessonId} rejects ${plain} for ${question.answer}`);
      if (/Which item/.test(question.prompt)) {
        const items = (question.visual as { items?: Array<{ label: string; price: number }> }).items ?? [];
        const dearer = items.find((item) => item.price.toFixed(2) === plain);
        assert(dearer && question.acceptedAnswers?.includes(dearer.label.toLowerCase()), `${lessonId} rejects the item for: ${question.prompt}`);
      }
    }
  }
}

// Number: lessons that once had 10 to 17 fixed questions now draw fresh numbers, so a child
// rarely meets the same question twice, and every multiple-choice question has four
// different choices including the answer.
for (const lessonId of ["y5-w1-l2", "y5-w2-l1", "y5-w4-l1", "y5-w4-l2", "y5-w4-l3", "y5-w5-l1", "y5-w5-l2", "y5-w5-l3", "y5-w6-l1", "y5-w6-l3"]) {
  const lesson = lessonById.get(lessonId)!;
  const seen = new Set<string>();
  for (const activity of lesson.activities ?? []) {
    for (let run = 0; run < RUNS; run += 1) {
      const question = generateQuestion(5, lesson, activity) as NumberQuestion;
      seen.add(JSON.stringify({ ...question, options: question.options?.slice().sort() }));
      if (question.kind !== "multiple_choice") continue;
      assert.equal(new Set(question.options).size, 4, `${lessonId} needs four different choices: ${question.prompt}`);
      assert(question.options?.includes(question.answer!), `${lessonId} hides the answer: ${question.prompt}`);
    }
  }
  assert(seen.size >= 40, `${lessonId} has only ${seen.size} different questions`);
}

// Number Week 6 Lesson 2 (remainders): a count of 1 takes the singular. "1 groups, 9 left over" and
// "1 boxes, 6 left over" once came up whenever the remainder was 1 and fed the swapped choice.
{
  const lesson = lessonById.get("y5-w6-l2")!;
  const plurals = /(?<![\d.r])1 (groups|bags|boxes|crates|packs|buses|teams|rows|cars|lollies|stickers|marbles|cards|people|students|players|books|apples|cupcakes|oranges|pencils|children|parts|slices)\b/;
  assert(plurals.test("46 ÷ 5 = 9 r1: 1 groups, 9 left over"), "The singular check must catch \"1 groups\"");
  assert(!plurals.test("9 groups, 1 left over") && !plurals.test("21 boxes, 2 left over"), "The singular check must not flag 21 or a remainder of 1");
  let ones = 0;
  for (const activity of lesson.activities ?? []) {
    for (let run = 0; run < 2000; run += 1) {
      const question = generateQuestion(5, lesson, activity) as NumberQuestion & { explanation?: string; helper?: string };
      const texts = [question.prompt, String(question.answer ?? ""), ...(question.options ?? []), question.explanation ?? "", question.helper ?? ""];
      if (texts.some((text) => /\b1 [a-z]/.test(text))) ones += 1;
      for (const text of texts) assert(!plurals.test(text), `y5-w6-l2 says "1" with a plural: "${text}" in ${question.prompt}`);
    }
  }
  assert(ones > 50, `y5-w6-l2 rarely drew a count of 1 (${ones}), so the singular check proved nothing`);
}

// Number: a question shown as choices never tells the child to type ("Type Yes or No" once sat
// on the Week 2 Lesson 3 pick-one reasonableness question).
for (const week of YEAR5_PROGRAM) for (const lesson of week.lessons) {
  for (const activity of lesson.activities ?? []) {
    for (let run = 0; run < 40; run += 1) {
      const question = generateQuestion(5, lesson, activity) as NumberQuestion;
      if (question.kind === "multiple_choice") assert(!/\btype\b/i.test(question.prompt), `${lesson.id}: a pick-one question says "${question.prompt}"`);
    }
  }
}

// Number weekly quizzes: no repeated question, no lesson with one answer five times, and Week 10 is its own.
const numberQuizKey = (question: { prompt: string; options?: string[] }) => `${question.prompt}|${(question.options ?? []).slice().sort().join("/")}`;
for (let week = 1; week <= 12; week += 1) {
  const quiz = buildYear5NumberNexusWeeklyQuiz(week);
  assert.equal(new Set(quiz.map(numberQuizKey)).size, 15, `Number Level 5 Week ${week} quiz repeats a question`);
  for (let lesson = 0; lesson < 3; lesson += 1) {
    const answers = quiz.slice(lesson * 5, lesson * 5 + 5).map((question) => question.correctValue ?? question.options?.[question.correctIndex ?? -1]);
    assert(new Set(answers).size > 1, `Number Level 5 Week ${week} Lesson ${lesson + 1} quiz answers "${answers[0]}" five times`);
  }
}
// Divisibility questions only use tests the lessons teach (no test for 7 is taught), are marked
// correctly, and their Yes/No answers do not simply alternate.
for (let week = 1; week <= 12; week += 1) {
  for (let lesson = 0; lesson < 3; lesson += 1) {
    const questions = buildYear5NumberNexusWeeklyQuiz(week).slice(lesson * 5, lesson * 5 + 5);
    const verdicts: string[] = [];
    for (const question of questions) {
      const asked = /^Is ([\d,]+) divisible by (\d+)\?$/.exec(question.prompt);
      if (!asked) continue;
      const [value, divisor] = [Number(asked[1]!.replaceAll(",", "")), Number(asked[2])];
      assert([2, 3, 4, 5, 6, 8, 9, 10].includes(divisor), `Number Level 5 Week ${week}: "${question.prompt}" uses a divisibility test the lessons never teach`);
      const keyed = question.options?.[question.correctIndex ?? -1];
      assert.equal(keyed, value % divisor === 0 ? "Yes" : "No", `Number Level 5 Week ${week}: "${question.prompt}" is keyed ${keyed}`);
      verdicts.push(keyed!);
    }
    if (verdicts.length === 5) assert(verdicts.some((verdict, i) => i > 0 && verdict === verdicts[i - 1]), `Number Level 5 Week ${week} Lesson ${lesson + 1}: divisibility answers alternate (${verdicts.join(", ")})`);
  }
}
const week9 = new Set(buildYear5NumberNexusWeeklyQuiz(9).map(numberQuizKey));
assert(!buildYear5NumberNexusWeeklyQuiz(10).some((question) => week9.has(numberQuizKey(question))), "Number Level 5 Week 10 quiz repeats Week 9 questions");

// Number Week 2 Lesson 3 "Reasonableness": check whether decimal answers are reasonable (29 Dec
// re-check). The lesson and its quiz must show a decimal result to judge, and the lesson must
// include both sensible results and place-value or extra-decimal-place slips.
{
  const { lesson, activities } = activitiesFor("y5-w2-l3", "decimal_reasonableness");
  const judged = activities.flatMap((activity) => Array.from({ length: RUNS }, () => generateQuestion(5, lesson, activity) as NumberQuestion))
    .filter((question) => /and gets \$\d+\.\d{2,3}\. Does it make sense\?$/.test(question.prompt));
  assert(judged.some((question) => question.answer === "Yes") && judged.some((question) => question.answer === "No"), "y5-w2-l3 never asks the child to judge a decimal answer both ways");
  assert(judged.some((question) => /\$\d+\.\d{3}\./.test(question.prompt) && question.answer === "No"), "y5-w2-l3 never shows a money total with three decimal places");
  assert(buildYear5NumberNexusWeeklyQuiz(2).slice(10).some((question) => /gets \$\d+\.\d{2}\. Does it make sense\?$/.test(question.prompt)), "Number Level 5 Week 2 Lesson 3 quiz never judges a decimal answer");
}

// Number Week 4 Lesson 1 "Spot the Pattern": the lesson only uses pairs that share no factor but 1
// (divisible by 3 and 4 means divisible by 12), so the quiz may not test a pair such as 4 and 6.
{
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  for (const question of buildYear5NumberNexusWeeklyQuiz(4).slice(0, 5)) {
    const pair = /divisible by (?:both )?(\d+) and (?:by )?(\d+)/.exec(question.prompt) ?? /multiple of both (\d+) and (\d+)/.exec(question.prompt);
    if (pair) assert.equal(gcd(Number(pair[1]), Number(pair[2])), 1, `Number Level 5 Week 4 Lesson 1 quiz uses a pair the lesson never teaches: ${question.prompt}`);
  }
}

// Number Week 4 Lesson 3 "Explain Patterns and Rules": the quiz asks the lesson's forms (next
// term, nth multiple, increase, which list, which statement), not pattern membership or term n.
for (const question of buildYear5NumberNexusWeeklyQuiz(4).slice(10)) {
  assert(/comes next|positive multiple|increase each time|increases by|which statement is true/i.test(question.prompt), `Number Level 5 Week 4 Lesson 3 quiz asks a form the lesson does not teach: ${question.prompt}`);
}

// Number Week 9 Lesson 2 "Benchmark Fractions": judge against 1/2 without converting (29 Dec
// re-check). Each pair sits on opposite sides of 1/2, or one value is 1/2, or both are equal.
{
  const valueOf = (form: string) => (form.endsWith("%") ? Number(form.slice(0, -1)) / 100 : form.includes("/") ? Number(form.split("/")[0]) / Number(form.split("/")[1]) : Number(form));
  const { lesson, activities } = activitiesFor("y5-w9-l2", "benchmark_compare_half");
  for (const activity of activities) {
    for (let run = 0; run < RUNS; run += 1) {
      const question = generateQuestion(5, lesson, activity) as NumberQuestion & { helper?: string };
      const [a, b] = /^Which is larger: (\S+) or (\S+)\?$/.exec(question.prompt)!.slice(1).map(valueOf) as [number, number];
      assert(a === b || Math.sign(a - 0.5) !== Math.sign(b - 0.5), `y5-w9-l2: 1/2 cannot decide "${question.prompt}"`);
      assert.equal(question.answer, a === b ? "They are equal" : question.prompt.match(/: (\S+) or (\S+)\?/)![a > b ? 1 : 2], `y5-w9-l2 is keyed wrongly: ${question.prompt}`);
      assert(/1\/2/.test(question.helper ?? ""), "y5-w9-l2 must point the child to the 1/2 benchmark");
    }
  }
  // The Week 9 Lesson 2 quiz judges against benchmarks too, not conversions.
  for (const question of buildYear5NumberNexusWeeklyQuiz(9).slice(5, 10)) {
    assert(/benchmark|Which is larger/.test(question.prompt), `Number Level 5 Week 9 Lesson 2 quiz is not a benchmark judgement: ${question.prompt}`);
  }
}

// Measurelands: Professor Gauge's "added instead of multiplied" is always a real mistake.
for (let run = 0; run < RUNS; run += 1) {
  resetY5MeasurelandsLessonSessionState();
  for (let i = 0; i < 12; i += 1) {
    for (const lessonId of ["y5-measurement-w4-l1", "y5-measurement-w4-l2", "y5-measurement-w4-l3"]) {
      const task = resolveY5MeasurelandsLessonTask(lessonId, "medium") as PracticeTask & { gridW?: number; gridH?: number; options?: number[] };
      if (task.kind !== "area" || !task.gridW || !task.gridH) continue;
      assert.notEqual(task.gridW + task.gridH, task.gridW * task.gridH, `${lessonId} uses a ${task.gridW} × ${task.gridH} rectangle, where adding equals multiplying`);
      if (task.options) assert.equal(new Set(task.options).size, task.options.length, `${lessonId} repeats a choice: ${task.options.join(" / ")}`);
    }
  }
}

// Measurelands: every lesson's wording reads correctly ("Which holds more?", not "Which is holds more?").
for (let run = 0; run < 60; run += 1) {
  resetY5MeasurelandsLessonSessionState();
  for (let week = 1; week <= 8; week += 1) {
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      for (let i = 0; i < 9; i += 1) {
        const task = resolveY5MeasurelandsLessonTask(`y5-measurement-w${week}-l${lesson}`, "medium");
        assert(!/\bis holds\b/.test(JSON.stringify(task)), `Measurement Week ${week} Lesson ${lesson} says "is holds"`);
        const { ladder, scene, attribute, prompt } = task as PracticeTask & { ladder?: Array<{ unit: string }>; scene?: string; attribute?: string; prompt?: string };
        if (ladder) assert.equal(new Set(ladder.map((step) => step.unit)).size, ladder.length, `Measurement Week ${week} Lesson ${lesson} intro repeats a ladder step`);
        if (scene === "justify") {
          const expected = /litre/i.test(prompt ?? "") ? "capacity" : /gram/i.test(prompt ?? "") ? "mass" : "length";
          assert.equal(attribute, expected, `Measurement Week ${week} Lesson ${lesson} tags "${prompt}" as ${attribute}`);
        }
      }
    }
  }
}

// Measurelands weekly quizzes: no lesson's five questions repeat one another, and no week repeats across lessons.
const shownKey = quizQuestionKey;
for (let run = 0; run < RUNS; run += 1) {
  for (let week = 1; week <= 7; week += 1) {
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      const quiz = getY5MeasurelandsLessonQuizContribution(`y5-measurement-w${week}-l${lesson}`);
      assert.equal(quiz.length, 5, `Measurement Week ${week} Lesson ${lesson} quiz should give five questions`);
      assert.equal(new Set(quiz.map(shownKey)).size, 5, `Measurement Week ${week} Lesson ${lesson} quiz repeats a question`);
    }
  }
  // Weeks 5 and 6 share questions across lessons, so the whole week must not repeat either.
  for (const [week, buildWeek] of [[5, buildY5MeasurelandsWeek5QuizTasks], [6, buildY5MeasurelandsWeek6QuizTasks]] as const) {
    const quiz = buildWeek();
    assert.equal(quiz.length, 15, `Measurement Week ${week} weekly quiz should give fifteen questions`);
    assert.equal(new Set(quiz.map(shownKey)).size, 15, `Measurement Week ${week} weekly quiz repeats a question across lessons`);
  }
}

// L5-7: Week 3 Lesson 3 solves missing sides and fencing that leaves a gate; Week 5 Lesson 3 decides the
// measurement, then solves it for the same garden.
{
  resetY5MeasurelandsLessonSessionState();
  const kinds = new Set<string>();
  for (let call = 0; call < 24; call += 1) {
    const task = resolveY5MeasurelandsLessonTask("y5-measurement-w3-l3", "medium") as Extract<PracticeTask, { kind: "perimeterCalc" }>;
    if (task.badgeLabel === "Missing Side") {
      const [w, h] = task.sideLabels as [number, number];
      assert.deepEqual(task.hiddenSides, [1, 3], "A missing-side problem hides the sides it asks for");
      assert(task.correctNumber === h && task.perimeter === 2 * (w + h) && task.prompt.includes(`perimeter of ${task.perimeter}`), `Missing side answer is wrong: ${task.prompt}`);
      kinds.add("missing");
    }
    if (task.badgeLabel === "Leave a Gate") {
      const gate = Number(/leaving a (\d+)/.exec(task.prompt)![1]);
      assert.equal(task.correctNumber, task.perimeter! - gate, `Gate fencing answer is wrong: ${task.prompt}`);
      kinds.add("gate");
    }
  }
  assert.deepEqual([...kinds].sort(), ["gate", "missing"], "Week 3 Lesson 3 must ask missing-side and gate problems");
  for (let call = 0; call < 30; call += 1) {
    const decide = resolveY5MeasurelandsLessonTask("y5-measurement-w5-l3", "medium") as Extract<PracticeTask, { kind: "toolChoice" }>;
    assert.equal(decide.kind, "toolChoice", "Week 5 Lesson 3 starts each job with the decision");
    const place = /The (.+?) needs/.exec(decide.prompt)![1]!;
    const solves = (decide.correctToolId === "both" ? [0, 1] : [0]).map(() => resolveY5MeasurelandsLessonTask("y5-measurement-w5-l3", "medium") as PracticeTask & { prompt: string; gridW?: number; gridH?: number; sideLabels?: number[] });
    const needs = solves.map((task) => (task.kind === "area" ? "area" : "perimeter"));
    assert.deepEqual(needs, decide.correctToolId === "both" ? ["area", "perimeter"] : [decide.correctToolId], `Week 5 Lesson 3 solves a different measurement from the one decided: ${decide.prompt}`);
    assert(solves.every((task) => task.prompt.includes(`the ${place}?`)), `Week 5 Lesson 3 solves a different garden: ${decide.prompt}`);
    if (solves.length === 2) assert.deepEqual([solves[1]!.sideLabels![0], solves[1]!.sideLabels![1]], [solves[0]!.gridW, solves[0]!.gridH], "Both measurements are for the same garden");
  }
}

// ML5-18: Level 5 perimeter places are fields, not ovals; side labels read "13 m"; Level 5 shapes are larger.
{
  const contexts = readFileSync(path.join(process.cwd(), "data/activities/year5Measurelands/week3Common.ts"), "utf8");
  assert(!/name: "[^"]*oval"/.test(contexts), "Level 5 perimeter shapes must not be called ovals");
  const surveyor = readFileSync(path.join(process.cwd(), "components/measurelands/MeasurelandsSurveyorCard.tsx"), "utf8");
  assert(surveyor.includes("{task.sideLabels[i]} {task.unit}</text>") && surveyor.includes("const LEVEL5_SHAPE_SIZE = 440;"), "Perimeter labels need a space before the unit, and Level 5 shapes need their larger size");
}

// ML5-16: a Level 5 Measurelands quiz coaches from its weakest lesson's own tip, and every lesson has one.
{
  const session = readFileSync(path.join(process.cwd(), "app/session/page.tsx"), "utf8");
  assert(session.includes('`y5-measurement-w${week}-l${weakestLessonBreakdown.lessonNumber}`') && session.includes("lessonId: weakestLessonId ?? quizLessonId"), "Level 5 Measurelands quiz coach tips must come from the weakest lesson");
  for (let week = 1; week <= 8; week += 1) for (let lesson = 1; lesson <= 3; lesson += 1) {
    assert.equal(resolveCoachingKey({ realmId: "measurement", lessonId: `y5-measurement-w${week}-l${lesson}`, topicLabels: ["length"] }), `ml_y5_w${week}_l${lesson}`, `y5-measurement-w${week}-l${lesson} has no coach tip of its own`);
  }
}

// L5-3: the Week 7 quiz builds five different angles, from 10° to 170°, recorded with no help; across quizzes
// the targets change (not always 45, 90, 120, 60 and 135). The lesson's builds are not recorded.
{
  const targets = new Set<number>();
  for (let run = 0; run < RUNS; run += 1) {
    const builds = getY5MeasurelandsLessonQuizContribution("y5-measurement-w7-l2") as Array<Extract<PracticeTask, { kind: "protractor" }>>;
    assert.equal(builds.length, 5, "Measurement Week 7 Lesson 2 gives five quiz builds");
    assert(builds.every((task) => task.scene === "construct" && task.record === true && task.targetDeg! >= 10 && task.targetDeg! <= 170), "Week 7 quiz builds are recorded, from 10° to 170°");
    assert.equal(new Set(builds.map((task) => task.targetDeg)).size, 5, "Week 7 quiz builds five different angles");
    builds.forEach((task) => targets.add(task.targetDeg!));
  }
  assert(targets.size >= 20, `Week 7 quiz build targets barely change (${targets.size})`);
  const lesson = resolveY5MeasurelandsLessonTask("y5-measurement-w7-l2", "medium") as Extract<PracticeTask, { kind: "protractor" }>;
  assert(lesson.scene === "construct" && !lesson.record, "The Week 7 Lesson 2 build is not a recorded quiz build");
}

// Measurelands (28 Dec audit): Weeks 1, 2 and 5 never ask about the same object, scenario or pair
// of gardens twice; answers are not always the first, middle or largest choice; the 24-hour
// feedback states the rule that applies; Week 8 has no Level 4 temperature tasks.
{
  for (let run = 0; run < RUNS; run += 1) {
    for (const [week, buildWeek] of [[1, buildY5MeasurelandsWeek1QuizTasks], [2, buildY5MeasurelandsWeek2QuizTasks], [5, buildY5MeasurelandsWeek5QuizTasks]] as const) {
      const quiz = buildWeek();
      assert.equal(quiz.length, 15, `Measurement Week ${week} weekly quiz should give fifteen questions`);
      assert.deepEqual(level5QuizSourceRepeats(quiz), [], `Measurement Week ${week} weekly quiz asks about the same thing twice`);
    }
  }
  type Shown = PracticeTask & { scene?: string; prompt?: string; options?: string[]; correctOption?: string; correctSide?: string; correctReason?: string; feedback?: { wrong?: string } };
  const draw = (lessonId: string, n: number) => Array.from({ length: n }, () => resolveY5MeasurelandsLessonTask(lessonId, "medium") as Shown);
  const share = (tasks: Shown[], hit: (task: Shown) => boolean) => {
    assert(tasks.length > 20, "Measurement share check drew too few tasks to judge");
    return tasks.filter(hit).length / tasks.length;
  };
  const value = (text: string) => { const [, whole = "0", , sub = "0"] = /^(?:(\d+) (?:m|kg|L))?\s*(?:((\d+)) (?:cm|g|mL))?$/.exec(text.trim()) ?? []; return Number(whole) * 1000 + Number(sub); };
  const accuracy = draw("y5-measurement-w1-l2", 600).filter((task) => task.scene === "accuracyPick");
  assert(share(accuracy, (task) => task.options?.[0] === task.correctOption) < 0.6, "Measurement W1 L2: the first unit is right in most accuracy questions");
  const match = draw("y5-measurement-w2-l2", 900).filter((task) => task.scene === "matchMixed");
  const middle = (task: Shown) => { const sorted = [...(task.options ?? [])].sort((a, b) => value(a) - value(b)); return sorted[1] === task.correctOption; };
  assert(share(match, middle) < 0.6, "Measurement W2 L2: the realistic measurement is nearly always the middle value");
  const problems = draw("y5-measurement-w2-l3", 900).filter((task) => task.scene === "problem" && task.options?.length);
  const largest = (task: Shown) => [...(task.options ?? [])].sort((a, b) => value(b) - value(a))[0] === task.correctOption;
  assert(share(problems, largest) < 0.7, "Measurement W2 L3: the largest option is nearly always right");
  const compares = [...draw("y5-measurement-w2-l2", 600), ...draw("y5-measurement-w2-l3", 600)].filter((task) => task.scene === "compareMixed");
  assert(Math.abs(share(compares, (task) => task.correctSide === "b") - 0.5) < 0.15, "Measurement W2: the larger card is nearly always B");
  const mistakes = draw("y5-measurement-w7-l1", 600).filter((task) => task.scene === "mistake");
  assert(new Set(mistakes.map((task) => task.correctReason)).size >= 2, "Measurement W7 L1: Professor Gauge always makes the same mistake");
  for (let n = 0; n < 400; n += 1) {
    const task = convertTask() as Shown & { minutes: number };
    if (task.minutes < 13 * 60) assert(!/add 12/.test(task.feedback?.wrong ?? ""), `Measurement W6 convert feedback says "add 12" for ${task.prompt}`);
  }
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    for (const task of draw(`y5-measurement-w8-l${lesson}`, 200)) assert(!/warmest|coldest|temperature|°C/i.test(JSON.stringify(task)), `Measurement W8 L${lesson} pulls a Level 4 temperature task`);
  }
}

// Measurelands Week 6 Lessons 2 and 3 are their own lessons (they once replayed Lesson 1), every
// answer is right, typed times mark "08:30" and "8:30" alike, and no question repeats in a lesson.
{
  type Time24 = Extract<PracticeTask, { kind: "time24" }>;
  // Read a written time independently of the generator: "8:30 pm", "12 midnight", "20:30".
  const readTime = (text: string) => {
    const twelve = /(\d{1,2}):(\d{2}) (am|pm)/.exec(text);
    if (twelve) return ((Number(twelve[1]) % 12) + (twelve[3] === "pm" ? 12 : 0)) * 60 + Number(twelve[2]);
    if (/12 midnight/.test(text)) return 0;
    if (/12 midday/.test(text)) return 720;
    const twentyFour = /(\d{2}):(\d{2})/.exec(text);
    assert(twentyFour, `No time in "${text}"`);
    return Number(twentyFour[1]) * 60 + Number(twentyFour[2]);
  };
  const lessonScenes = { 2: new Set(["same", "order", "type24"]), 3: new Set(["departure", "midnight", "open"]) } as const;
  for (const lesson of [2, 3] as const) {
    const lessonId = `y5-measurement-w6-l${lesson}`;
    const seenScenes = new Set<string>();
    for (let run = 0; run < RUNS; run += 1) {
      resetY5MeasurelandsLessonSessionState();
      const shown = new Set<string>();
      for (let question = 0; question < 12; question += 1) {
        const task = resolveY5MeasurelandsLessonTask(lessonId, "medium") as Time24;
        assert.equal(task.kind, "time24", `${lessonId} should use the time card`);
        assert(lessonScenes[lesson].has(task.scene), `${lessonId} replays another lesson's "${task.scene}" question`);
        seenScenes.add(task.scene);
        const key = JSON.stringify({ ...task, feedback: undefined, speakText: undefined });
        assert(!shown.has(key), `${lessonId} repeats a question: ${task.prompt}`);
        shown.add(key);
        const minutes = task.minutes!;
        if (task.scene === "same") assert.equal(task.correctOption, minutes === task.compareMinutes ? "Same time" : "Different times", `${lessonId}: ${task.prompt}`);
        if (task.scene === "order") {
          const order = [...task.orderTimes!].sort((a, b) => readTime(a.label) - readTime(b.label)).map((time) => time.label).join(", ");
          assert.equal(task.correctOption, order, `${lessonId} orders ${task.orderTimes!.map((time) => time.label).join(", ")}`);
        }
        if (task.scene === "type24" || task.scene === "midnight") {
          assert.equal(readTime(task.prompt), minutes, `${lessonId}: ${task.prompt}`);
          const [hours, mins] = task.correctOption!.split(":");
          assert(typed24Matches(hours!, mins!, minutes) && typed24Matches(String(Number(hours)), mins!, minutes), `${lessonId} rejects ${task.correctOption}`);
          assert(!typed24Matches(String((Number(hours) + 12) % 24), mins!, minutes), `${lessonId} accepts the wrong half of the day for ${task.prompt}`);
          if (minutes < 60) assert(!typed24Matches("24", mins!, minutes) && !typed24Matches("12", mins!, minutes), `${lessonId} accepts 24 or 12 for midnight`);
        }
        if (task.scene === "departure") {
          const asked = readTime(task.prompt.replace(/12-hour/, ""));
          assert.equal(asked, minutes, `${lessonId}: ${task.prompt}`);
          assert(task.board!.some((row) => row.dest === task.boardDest && row.minutes === minutes), `${lessonId}: the board lacks ${task.boardDest}`);
          const [clock, period] = task.correctOption!.split(" ");
          const [hours, mins] = clock!.split(":");
          assert(typed12Matches(hours!, mins!, period as "am" | "pm", minutes), `${lessonId} rejects ${task.correctOption}`);
          assert(!typed12Matches(hours!, mins!, period === "am" ? "pm" : "am", minutes), `${lessonId} accepts the wrong am/pm for ${task.prompt}`);
          assert.equal(readTime(task.correctOption!), minutes, `${lessonId}: ${task.prompt} is not ${task.correctOption}`);
        }
        if (task.scene === "open") {
          const venue = task.venue!;
          const isOpen = minutes >= venue.opensMin && minutes < venue.closesMin;
          assert.equal(readTime(task.prompt), minutes, `${lessonId}: ${task.prompt}`);
          assert.equal(new Set(task.options).size, 3, `${lessonId} needs three different reasons`);
          const rightVerdicts = task.options!.filter((option) => option.startsWith(isOpen ? "Yes." : "No."));
          assert.deepEqual(rightVerdicts, [task.correctOption], `${lessonId}: ${task.prompt} (${task.options!.join(" / ")})`);
        }
      }
    }
    assert.deepEqual([...seenScenes].sort(), [...lessonScenes[lesson]].sort(), `${lessonId} should use all its question types`);
  }
}

// Starpath transformations: a "which move?" or "is it a slide?" picture fits exactly one move.
type Shape = Point[];
const normalise = (shape: Shape) => {
  const minX = Math.min(...shape.map((p) => p.x));
  const minY = Math.min(...shape.map((p) => p.y));
  return shape.map((p) => `${p.x - minX}:${p.y - minY}`).sort().join(" ");
};
const sameSet = (a: Shape, b: Shape) => a.length === b.length && a.map((p) => `${p.x}:${p.y}`).sort().join(" ") === b.map((p) => `${p.x}:${p.y}`).sort().join(" ");
const halfSteps = Array.from({ length: 41 }, (_, i) => i / 2 - 6);
// Exact moves on the grid: any slide, a flip in a vertical or horizontal line, or a quarter, half or
// three-quarter turn about any point.
function movesThatFit(shape: Shape, image: Shape) {
  const moves = new Set<string>();
  if (normalise(shape) === normalise(image)) moves.add("translation");
  if (halfSteps.some((at) => sameSet(shape.map((p) => ({ x: 2 * at - p.x, y: p.y })), image) || sameSet(shape.map((p) => ({ x: p.x, y: 2 * at - p.y })), image))) moves.add("reflection");
  const turnAbout = (p: Point, cx: number, cy: number, turns: number) => {
    let dx = p.x - cx;
    let dy = p.y - cy;
    for (let i = 0; i < turns; i += 1) [dx, dy] = [dy, -dx];
    return { x: cx + dx, y: cy + dy };
  };
  if (halfSteps.some((cx) => halfSteps.some((cy) => [1, 2, 3].some((turns) => sameSet(shape.map((p) => turnAbout(p, cx, cy, turns)), image))))) moves.add("rotation");
  return moves;
}
const onGrid = (points: Shape) => points.every((p) => p.x >= 0 && p.y >= 0 && p.x <= 8 && p.y <= 8);
for (let round = 0; round < 400; round += 1) {
  const compare = compareTask(round, 1);
  const named = compare.options?.find((option) => compare.correctOptionIds?.includes(option.id))?.label ?? "";
  const fits = movesThatFit(compare.shape, compare.image!);
  assert.equal(fits.size, 1, `Starpath Level 5 round ${round}: the image fits ${[...fits].join(" and ")}`);
  assert(named.toLowerCase().startsWith([...fits][0]!), `Starpath Level 5 round ${round}: answer ${named} but the image is a ${[...fits][0]}`);
  assert(onGrid([...compare.shape, ...compare.image!]), `Starpath Level 5 round ${round}: figure leaves the grid`);
  assert(!compare.image!.some((p) => compare.shape.some((q) => q.x === p.x && q.y === p.y)), `Starpath Level 5 round ${round}: image overlaps the shape`);

  const check = checkTask(round, 1);
  const saysSlide = check.correctOptionIds?.[0] === check.options?.find((option) => option.label.startsWith("Yes"))?.id;
  assert.equal(movesThatFit(check.shape, check.image!).has("translation"), saysSlide, `Starpath Level 5 round ${round}: slide check answer does not match the picture`);
  for (const task of [compare, check]) assert(!/blue image/.test(task.prompt), `Starpath Level 5 calls the purple image blue: ${task.prompt}`);
  for (const task of [reflectTapTask(round, 1), rotateTapTask(round, 1)]) assert(onGrid([...task.shape, task.answer!]), `Starpath Level 5 round ${round}: ${task.mode} answer leaves the grid`);
}

// Starpath lessons: a slot never replays another slot's question straight away. Week 4 Lesson 1
// asks the child to tap the origin every third question by design, and "Build a net that folds into a
// cube" is an open build, the same words each time (the child builds a new net).
const lessonContext = { secondsLeft: 300, totalSeconds: 300, elapsedSeconds: 0, difficulty: "medium" as const };
for (const [lessonId, content] of Object.entries(LEVEL_FIVE_LESSON_CONTENT)) {
  if (lessonId === "y5-space-w4-l1") continue;
  const set = content.createTaskSet();
  const seen: string[] = [];
  for (let call = 0; call < 4; call += 1) {
    const task = set.activities[call % 3]!(lessonContext);
    seen.push(task.kind === "starpathNet" && task.mode === "build" ? `build ${call}` : shownKey(task));
  }
  assert.equal(new Set(seen).size, 4, `Starpath ${lessonId} repeats a question within its first four`);
}

// Starpath weekly quizzes: fifteen different questions every week, on every attempt.
for (let week = 1; week <= 7; week += 1) {
  assert.deepEqual(getStarpathQuizTasks("level-5", week), buildLevelFiveVoyageQuiz(week), `Starpath Level 5 Week ${week}: attempt 0 is not the fixed quiz`);
  for (const attempt of QUIZ_ATTEMPTS) {
    const quiz = buildLevelFiveVoyageQuiz(week, attempt);
    assert.equal(new Set(quiz.map(shownKey)).size, quiz.length, `Starpath Level 5 Week ${week} attempt ${attempt} quiz repeats a question`);
  }
}

// L5N-12 / PP5-21: a typed answer's wrong-answer sheet says "You entered" and shows what was typed, also when
// the question is answered in parts (a written method, a division check, a fraction's working).
{
  const typedActivity = readFileSync(path.join(process.cwd(), "components/activities/TypedResponseActivity.tsx"), "utf8");
  assert(!typedActivity.includes("onWrong?.(typed);") && typedActivity.includes("onWrong?.(enteredAnswer());"), "Typed answers in parts must report what was typed");
  const engine = readFileSync(path.join(process.cwd(), "components/lesson/Year2LessonEngine.tsx"), "utf8");
  assert(engine.includes('answerLabel={isConstructedAnswer || currentQuestion?.kind === "typed_response" ||'), "A typed answer's sheet must say You entered");
}

// L5N-13: the child's own fraction shows as typed ("9999/9", not "9999/9 = 1111"); the right answer keeps its mixed form.
{
  const feedbackValue = readFileSync(path.join(process.cwd(), "components/FeedbackValue.tsx"), "utf8");
  const engine = readFileSync(path.join(process.cwd(), "components/lesson/Year2LessonEngine.tsx"), "utf8");
  assert(feedbackValue.includes("if (!asEntered && improper") && /studentAnswer=\{<FeedbackValue [^>]*asEntered \/>\}/.test(engine), "The child's fraction must show exactly as typed");
}

// L5N-09: the fraction bars in Number guides 7:1, 8:2, 10:3 and 12:1 share one whole width, so equal fractions look equal.
{
  const guides = JSON.parse(readFileSync(path.join(process.cwd(), "data/lesson-guides/number/level5.json"), "utf8")) as Record<string, { visual?: { rows?: Array<Array<{ type: string; shape?: string; wholeWidth?: number }>> } }>;
  for (const id of ["7:1", "8:2", "10:3", "12:1"]) {
    const bars = guides[id]!.visual!.rows!.flat().filter((part) => part.type === "fraction" && part.shape === "bar");
    assert(bars.length > 0 && bars.every((bar) => bar.wholeWidth === bars[0]!.wholeWidth && bar.wholeWidth! > 0), `Number guide ${id}: every fraction bar needs the same whole width`);
  }
}

// PP5-17 / PP5-18 / PP5-22: Pattern Peaks quiz praise reads "Correct!" (Levels 3, 5 and 6; Level 4 waits for its audit), the lesson home lists no
// internal activity name, and Lesson 3 leads to the week's quiz, or the post-test in the last week.
{
  for (const level of [3, 5, 6]) for (let week = 1; week <= 7; week += 1) {
    for (const task of getPatternPeaksWeeklyQuizTasks(level, week)!) assert.equal((task as { feedback: { correct: string } }).feedback.correct, "Correct!", `Pattern Level ${level} Week ${week} quiz praise must read Correct!`);
  }
  const shell = readFileSync(path.join(process.cwd(), "components/pattern-peaks/PatternPeaksLessonShell.tsx"), "utf8");
  assert(!/config\?\.mechanic/.test(shell), "The Pattern lesson home must not list the activity's internal name");
  assert(shell.includes('isFinalProgramWeek("pattern", level, week) ? "Post-test" : `Week ${week} quiz`'), "Pattern Lesson 3 must lead to the week's quiz or the post-test");
}

// Pattern Peaks Level 5 Weeks 1–2 teach fact families, so every card shows a whole known fact
// (no "?"), such as 7 × 12 = 84 or 84 ÷ 12 = 7, beside the fact to complete.
const showsKnownFact = (visual: unknown): boolean =>
  ((visual as { cards?: Array<{ tokens: string[]; result?: string }> }).cards ?? []).some(({ tokens, result }) => {
    if (result !== undefined || tokens.length !== 5 || tokens[3] !== "=") return false;
    const [x, y, z] = [tokens[0], tokens[2], tokens[4]].map(Number) as [number, number, number];
    return (tokens[1] === "×" && x * y === z) || (tokens[1] === "÷" && y * z === x);
  });

// Pattern Peaks weekly quizzes: fifteen different questions, and Weeks 1–2 test the fact families taught.
for (let week = 1; week <= 7; week += 1) {
  const quiz = getPatternPeaksWeeklyQuizTasks(5, week)!;
  const questions = quiz.map((task) => (task.kind === "patternPeaksQuestion" ? task.question : null));
  assert.equal(new Set(questions.map((question) => JSON.stringify(question))).size, 15, `Pattern Peaks Level 5 Week ${week} quiz repeats a question`);
  if (week > 2) continue;
  for (const question of questions) {
    assert(question && !/sequence/i.test(question.prompt), `Pattern Peaks Level 5 Week ${week} quiz asks about sequences, not the fact families taught: ${question?.prompt}`);
    assert(showsKnownFact(question.visual), `Pattern Peaks Level 5 Week ${week} quiz card shows no known fact: ${question.prompt}`);
  }
}

// Pattern Peaks Level 5 (28 Dec audit): no typed answer is printed on its own card (the Week 2
// scaled cards must not show it beside "960 ÷ 8 = ?"), no choice helper names the answer, and
// number answers are typed, not picked. Week 1 is the exception: its known fact beside the
// related fact (7 × 12 = 84 beside 84 ÷ 7 = ?) is the skill, so it must be shown.
{
  const cardNumbers = (visual: unknown): string[] => {
    const text = JSON.stringify(visual ?? {});
    // Only token cards and captions count: the factor-pair tree's own product is the question.
    return (text.match(/"tokens":\[[^\]]*\]|"label":"[^"]*"|"note":"[^"]*"|"terms":\[[^\]]*\]/g) ?? []).flatMap((part) => part.match(/\d+/g) ?? []);
  };
  // The lessons whose cards printed the answer. (Elsewhere a small number such as 10 can be both
  // a factor on the card and, by chance, an answer, which is not a giveaway.)
  const GIVEAWAY_LESSONS = /^y5-algebra-w(2|8)-l\d$|^y5-algebra-w(3-l3|6-l3|7-l2)$/;
  const FACT_FAMILY_LESSONS = /^y5-algebra-w(1|2)-l\d$/;
  // Cards whose shown number is what the lesson teaches the child to see (Week 6 Lesson 3: the
  // factor shared by both partial products), so it is not a giveaway.
  const SKILL_ON_CARD = new Set(["Spot the shared factor"]);
  for (const week of PATTERN_PEAKS_PROGRAMS["Year 5"]) {
    for (const lesson of week.lessons) {
      for (const activity of lesson.activities ?? []) {
        for (let draw = 0; draw < 60; draw += 1) {
          const question = generatePatternPeaksQuestion(5, lesson, activity) as { kind: string; prompt: string; answer: string; helper?: string; options?: string[]; visual?: unknown };
          if (question.kind === "typed_response") {
            if (FACT_FAMILY_LESSONS.test(lesson.id)) assert(showsKnownFact(question.visual), `Pattern Peaks ${lesson.id}: the card shows no known fact (${question.prompt})`);
            if (GIVEAWAY_LESSONS.test(lesson.id) && !SKILL_ON_CARD.has((question.visual as { title?: string } | undefined)?.title ?? "")) assert(!cardNumbers(question.visual).includes(String(question.answer)), `Pattern Peaks ${lesson.id}: the card shows the answer ${question.answer} (${question.prompt})`);
          } else {
            assert(!question.helper || !question.helper.includes(String(question.answer)), `Pattern Peaks ${lesson.id}: the helper names the answer (${question.helper})`);
            assert(!(question.options ?? []).every((option) => /^\d+$/.test(option)), `Pattern Peaks ${lesson.id}: a number answer is picked, not typed (${question.prompt})`);
          }
        }
      }
    }
  }
  for (let week = 2; week <= 7; week += 1) {
    for (const task of getPatternPeaksWeeklyQuizTasks(5, week)!) {
      // Week 4 relational cards show the factor the child must see: "a × b = ? × a" (commutative)
      // and "a × b = a × (b − 1) + ?" (one more group), as in the lessons.
      if (task.kind !== "patternPeaksQuestion" || task.question.kind !== "typed_response" || /^(Same value, different order|Make it true)$/.test((task.question.visual as { title?: string } | undefined)?.title ?? "")) continue;
      assert(!cardNumbers(task.question.visual).includes(String(task.question.answer)), `Pattern Peaks Level 5 Week ${week} quiz card shows the answer ${task.question.answer} (${task.question.prompt})`);
    }
  }
}

// Pattern Peaks Level 5 skills each lesson must keep teaching (29 Dec re-check: the audit had
// stripped them as "giveaways"). Each predicate must hold for at least one draw of the lesson.
{
  type Shown = { prompt: string; visual?: { type?: string; cards?: Array<{ tokens?: string[] }>; coveredColumns?: boolean } };
  const tokenLines = (question: Shown) => (question.visual?.cards ?? []).map((card) => (card.tokens ?? []).join(" "));
  const REQUIRED: Record<string, { skill: string; shows: (question: Shown) => boolean }> = {
    "y5-algebra-w6-l3": {
      skill: "a distributed expression f × 10 + f × c with the shared factor",
      shows: (question) => tokenLines(question).some((line) => /^(\d+) × 10 \+ \1 × \d+ = \? × \(10 \+ \d+\)$/.test(line)),
    },
    "y5-algebra-w4-l2": {
      skill: "the make-it-true item a × b = a × (b − 1) + ?, the relationship its reasoning item judges",
      shows: (question) => tokenLines(question).some((line) => /^(\d+) × \d+ = \1 × \d+ \+ \?$/.test(line)),
    },
    "y5-algebra-w5-l2": {
      skill: "both bracket groupings, (x × y) × z and x × (y × z), beside the easy-pair item",
      shows: (question) => tokenLines(question).some((line) => /^\d+ × \(\d+ × \d+\) = \d+ × \?$/.test(line)),
    },
    "y5-algebra-w8-l1": {
      skill: "an array with its columns covered (arrays and fact families)",
      shows: (question) => question.visual?.type === "array" && question.visual.coveredColumns === true && /rows\. How many columns\?/.test(question.prompt),
    },
  };
  for (const [lessonId, { skill, shows }] of Object.entries(REQUIRED)) {
    const lesson = PATTERN_PEAKS_PROGRAMS["Year 5"].flatMap((week) => week.lessons).find((item) => item.id === lessonId)!;
    const draws = (lesson.activities ?? []).flatMap((activity) => Array.from({ length: 60 }, () => generatePatternPeaksQuestion(5, lesson, activity) as Shown));
    assert(draws.some(shows), `Pattern Peaks ${lessonId} must show ${skill}`);
  }
}

// Pattern Peaks Level 5 weekly quizzes test each lesson in the lesson's own form (29 Dec re-check).
{
  const quizLesson = (week: number, lesson: number) => getPatternPeaksWeeklyQuizTasks(5, week)!.slice((lesson - 1) * 5, lesson * 5).map((task) => (task as PracticeTask & { question: { prompt: string; visual?: Record<string, unknown> } }).question);
  // Week 3 Lesson 3 "Large-Number Inverses": a small fact scaled by ten, never 2-digit by 2-digit.
  // The equation on the lesson's expression card, as one line.
  const cardEquation = (question: { visual?: Record<string, unknown> }) => ((question.visual?.cards ?? []) as Array<{ tokens: string[] }>).map((card) => card.tokens.join(" ")).join(" ");
  for (const question of quizLesson(3, 3)) {
    const numbers = cardEquation(question).match(/\d+/g)!.map(Number);
    assert(numbers.every((n) => n <= 12 || n % 10 === 0), `Pattern Peaks Level 5 Week 3 Lesson 3 quiz is not a scaled small fact: ${cardEquation(question)}`);
  }
  // Week 4 Lesson 2 "True or False Relationships": complete a × b = a × (b − 1) + ?, and judge statements.
  const week4Lesson2 = quizLesson(4, 2);
  assert(week4Lesson2.some((question) => /^(\d+) × \d+ = \1 × \d+ \+ \?$/.test(cardEquation(question))), "Pattern Peaks Level 5 Week 4 Lesson 2 quiz has no make-it-true item from the lesson");
  assert(week4Lesson2.some((question) => /statement/.test(question.prompt)), "Pattern Peaks Level 5 Week 4 Lesson 2 quiz has no true-or-false judgement from the lesson");
  assert(!week4Lesson2.some((question) => /÷/.test(JSON.stringify(question.visual))), "Pattern Peaks Level 5 Week 4 Lesson 2 quiz tests a division equivalence the lesson does not teach");
  // Week 6 Lesson 1 "Split an Array": the split array the lesson always shows.
  for (const question of quizLesson(6, 1)) {
    assert(question.visual?.type === "array" && question.visual.splitAfterColumns === 10, `Pattern Peaks Level 5 Week 6 Lesson 1 quiz does not show the split array: ${question.prompt}`);
  }
}

// Statistica: weekly quizzes come from the lessons, with varied answers, and the faulty entry moves.
// A retake (a new attempt number) draws other questions; every attempt is checked the same way.
for (let week = 1; week <= 5; week += 1) {
  assert.deepEqual(getStatisticaWeeklyQuizTasks(5, week), buildStatisticaLevel5WeeklyQuiz(week), `Statistica Level 5 Week ${week}: attempt 0 is not the fixed quiz`);
  assert.notDeepEqual(buildStatisticaLevel5WeeklyQuiz(week, 2), buildStatisticaLevel5WeeklyQuiz(week, 1), `Statistica Level 5 Week ${week}: the next attempt repeats the identical quiz`);
}
for (let week = 1; week <= 5; week += 1) for (const attempt of QUIZ_ATTEMPTS) {
  const quiz = buildStatisticaLevel5WeeklyQuiz(week, attempt);
  assert.deepEqual(quiz, buildStatisticaLevel5WeeklyQuiz(week, attempt), `Statistica Level 5 Week ${week} attempt ${attempt} changes between builds, so a resume shows other questions`);
  assert.equal(new Set(quiz.map(shownKey)).size, 15, `Statistica Level 5 Week ${week} attempt ${attempt} quiz repeats a question`);
  // What the child picks: the correct choice's wording, so ids such as "entry-2" do not count as one answer.
  const answers = quiz.map((task) => {
    const { options, correctOptionIds } = task as PracticeTask & { options?: Array<{ id: string; label: string }>; correctOptionIds?: string[] };
    return options?.find((option) => option.id === correctOptionIds?.[0])?.label ?? "";
  }).filter(Boolean);
  const mostCommon = Math.max(...answers.map((answer) => answers.filter((other) => other === answer).length));
  assert(answers.length === 0 || mostCommon < answers.length * 0.6, `Statistica Level 5 Week ${week} attempt ${attempt} quiz gives the same answer ${mostCommon} times of ${answers.length}`);
}
const faultyPositions = new Set<number>();
for (let round = 0; round < 80; round += 1) {
  const task = spotErrorTask(round, 1) as PracticeTask & { options: Array<{ id: string }>; correctOptionIds: string[] };
  faultyPositions.add(task.options.findIndex((option) => option.id === task.correctOptionIds[0]));
}
assert(faultyPositions.size >= 4, `Statistica Level 5 faulty entry only appears in positions ${[...faultyPositions].join(", ")}`);

// Chance Hollow weekly quizzes: answers change within a lesson, and a numeric answer has numeric rivals.
for (let week = 1; week <= 5; week += 1) {
  const quiz = getChanceHollowWeeklyQuizTasks(5, week)! as Array<PracticeTask & { answer: string; options: string[] }>;
  for (let lesson = 0; lesson < 3; lesson += 1) {
    const answers = quiz.slice(lesson * 5, lesson * 5 + 5).map((task) => task.answer);
    // Week 2 Lesson 1 asks why equal regions give equal chances, so its reason stays the same.
    if (!(week === 2 && lesson === 0)) assert(new Set(answers).size > 1, `Chance Level 5 Week ${week} Lesson ${lesson + 1} quiz gives "${answers[0]}" five times`);
  }
  for (const task of quiz) {
    if (/\d/.test(task.answer)) assert(task.options.filter((option) => /\d/.test(option)).length >= 3, `Chance Level 5 Week ${week}: "${task.answer}" is the only number among ${task.options.join(" / ")}`);
  }
}

// Chance Hollow lessons show the tool each outcome question is about, using only tools the realm
// draws and Level 5 teaches (29 Dec re-check: playing-card lists had no picture and needed deck
// knowledge that is never taught).
const chanceDraws = (lessonId: string) => getChanceHollowLevel5TaskSet(lessonId)!.activities.flatMap((activity) => Array.from({ length: 80 }, () => activity() as unknown as { prompt: string; visual?: { type: string } }));
for (const task of chanceDraws("y5-chance-w1-l2")) {
  assert(task.visual, `Chance Level 5 Week 1 Lesson 2 has no picture for: ${task.prompt}`);
  assert(!/\bcard|deck|suit\b/i.test(task.prompt), `Chance Level 5 Week 1 Lesson 2 asks about playing cards: ${task.prompt}`);
}
const week3Lesson1 = chanceDraws("y5-chance-w3-l1");
for (const task of week3Lesson1) assert(task.visual, `Chance Level 5 Week 3 Lesson 1 has no picture for: ${task.prompt}`);
assert(week3Lesson1.some((task) => task.visual?.type === "toolPair"), "Chance Level 5 Week 3 Lesson 1 never pictures two tools used together");
assert(week3Lesson1.some((task) => /used together/.test(task.prompt) && task.visual?.type === "diceGrid"), "Chance Level 5 Week 3 Lesson 1 two-tool activity has no two-dice grid item");

console.log("PASS: Level 5 lesson and weekly-quiz integrity (Number decimals, money and weekly quizzes, taught divisibility tests, pick-one prompts that never say type, Measurelands area and quiz repeats, Starpath transformations and quizzes, Pattern Peaks, Statistica and Chance Hollow quizzes).");
