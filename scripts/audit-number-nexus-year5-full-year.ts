import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { YEAR1_WEEKLY_QUIZZES } from "../app/config/lesson-config";
import { buildLessonActivityPool, generateQuestion } from "../data/activities/year2/lessonEngine";
import { NUMBER_NEXUS_ASSESSMENT_BLUEPRINTS } from "../data/assessments/numberNexusAssessmentBlueprint";
import { buildYear5NumberNexusWeeklyQuiz } from "../data/quizzes/year5NumberNexus";
import { YEAR5_PROGRAM } from "../data/programs/year5";
import { isLessonQuestionSafe } from "../lib/task-safety";
import { hasRequiredRelationshipVisual } from "../lib/relationship-visual";

const expectedWeekCodes: Record<number, readonly string[]> = {
  1: ["AC9M5N01", "AC9M5N08", "AC9M5N09"],
  2: ["AC9M5N01", "AC9M5N08", "AC9M5N09"],
  3: ["AC9M5N02", "AC9M5N10"],
  4: ["AC9M5N02", "AC9M5N10"],
  5: ["AC9M5N06", "AC9M5N08"],
  6: ["AC9M5N07", "AC9M5N08"],
  7: ["AC9M5N03"],
  8: ["AC9M5N05"],
  9: ["AC9M5N04"],
  10: ["AC9M5N04"],
  11: ["AC9M5N08", "AC9M5N09"],
  12: ["AC9M5N01", "AC9M5N02", "AC9M5N03", "AC9M5N04", "AC9M5N05", "AC9M5N06", "AC9M5N07", "AC9M5N08", "AC9M5N09", "AC9M5N10"],
};

const descriptorSet = new Set<string>();
const quizIds = new Set<string>();
let generated = 0;
let quizItems = 0;

assert.equal(YEAR5_PROGRAM.length, 12, "Level 5 must contain exactly 12 weeks.");
for (const week of YEAR5_PROGRAM) {
  assert.equal(week.lessons.length, 3, `Week ${week.week} must contain exactly 3 lessons.`);
  assert.deepEqual([...week.curriculum].sort(), [...expectedWeekCodes[week.week]!].sort(), `Week ${week.week} curriculum metadata is incorrect.`);
  assert(week.curriculum.every((code) => code.startsWith("AC9M5N")), `Week ${week.week} contains content outside Year 5 Number.`);

  for (const code of week.curriculum) descriptorSet.add(code);
  for (const lesson of week.lessons) {
    assert(lesson.curriculum.every((code) => week.curriculum.includes(code)), `${lesson.id} is outside its week curriculum.`);
    assert(lesson.curriculum.every((code) => code.startsWith("AC9M5N")), `${lesson.id} contains Algebra or another realm.`);
    const pool = buildLessonActivityPool(5, lesson);
    assert.equal(pool.violations.length, 0, `${lesson.id}: ${pool.violations.map((item) => item.message).join(" | ")}`);
    assert(pool.activities.length >= 3, `${lesson.id} must provide at least 3 activities.`);

    for (const activity of pool.activities) {
      for (let sample = 0; sample < 8; sample += 1) {
        const question = generateQuestion(5, lesson, activity);
        assert(isLessonQuestionSafe(activity, question), `${lesson.id} generated an unsafe ${activity.activityType} question.`);
        assert("prompt" in question && question.prompt.trim().length > 0, `${lesson.id} generated a blank prompt.`);
        if (question.kind === "multiple_choice" || question.kind === "typed_response") {
          assert(
            hasRequiredRelationshipVisual(question.prompt, question.visual?.type, question.kind),
            `${lesson.id} generated a question rejected by the live relationship-visual gate: ${question.prompt}`,
          );
        }
        assert((question.prompt.match(/\?/g) ?? []).length <= 1, `${lesson.id} generated more than one question in a prompt: ${question.prompt}`);
        assert(question.prompt.trim().split(/\s+/).length <= 34, `${lesson.id} generated an overly long prompt: ${question.prompt}`);
        if (question.kind === "multiple_choice") {
          assert(question.options.length >= 2, `${lesson.id} generated too few answer options.`);
          assert.equal(new Set(question.options).size, question.options.length, `${lesson.id} generated duplicate answer options.`);
          assert(question.options.includes(question.answer), `${lesson.id} generated an answer that is missing from its options: ${question.prompt}`);
        }
        if (week.week === 10) {
          assert(!/discount|sale price|percentage of|% of|find \d+% of/i.test(question.prompt), `${lesson.id} leaks Year 6 percentage-of-quantity content: ${question.prompt}`);
        }
        generated += 1;
      }
    }
  }
}

assert.deepEqual(
  [...descriptorSet].sort(),
  Array.from({ length: 10 }, (_, index) => `AC9M5N${String(index + 1).padStart(2, "0")}`),
  "Level 5 does not cover every official Year 5 Number descriptor.",
);

const weekFour = YEAR5_PROGRAM[3]!;
const weekFourLessonOne = weekFour.lessons[0]!;
assert.deepEqual(
  (weekFourLessonOne.activities ?? []).map((activity) => activity.activityType),
  ["multiple_choice", "multiple_choice", "typed_response"],
  "Week 4 Lesson 1 must finish with a genuine constructed-response rotation.",
);
for (const lesson of weekFour.lessons) {
  for (const activity of lesson.activities ?? []) {
    for (let sample = 0; sample < 60; sample += 1) {
      const question = generateQuestion(5, lesson, activity);
      if (question.kind === "multiple_choice" || question.kind === "typed_response") {
        assert(
          hasRequiredRelationshipVisual(question.prompt, question.visual?.type, question.kind),
          `${lesson.id} generated a Week 4 question rejected by the live renderer: ${question.prompt}`,
        );
      }
      if (question.kind === "typed_response") {
        assert(
          !/\b(type one|explain why|write a multiples pattern|type your explanation)\b/i.test(question.prompt),
          `${lesson.id} asks for an open response but stores only one exact answer: ${question.prompt}`,
        );
      }
    }
  }
}

for (let week = 1; week <= 12; week += 1) {
  const quiz = buildYear5NumberNexusWeeklyQuiz(week);
  const config = YEAR1_WEEKLY_QUIZZES.find((item) => item.week === week);
  const programWeek = YEAR5_PROGRAM[week - 1]!;
  assert(config, `Week ${week} quiz config is missing.`);
  assert.equal(config.totalQuestions, 15, `Week ${week} must configure 15 questions.`);
  assert.equal(config.questionsPerLesson, 5, `Week ${week} must configure a 5-5-5 split.`);
  assert.equal(config.passPercent, 80, `Week ${week} pass threshold must be 80%.`);
  assert.equal(quiz.length, 15, `Week ${week} did not build 15 questions.`);

  for (const lessonTag of [1, 2, 3] as const) {
    const lesson = programWeek.lessons[lessonTag - 1]!;
    const items = quiz.filter((item) => item.lessonTag === lessonTag);
    assert.equal(items.length, 5, `Week ${week} Lesson ${lessonTag} did not contribute 5 questions.`);
    for (const item of items) {
      assert(item.descriptorCodes.every((code) => lesson.curriculum.some((lessonCode) => lessonCode === code)), `${item.id} is not aligned with ${lesson.id}.`);
      if (week === 4 && lessonTag === 3) {
        // The pattern is shown (its terms) or named (multiples of n, increases by n), as in the lesson.
        assert(/\d+, \d+, \d+|multiple of \d+|Multiples of \d+|increases by \d+/.test(item.prompt), `${item.id} does not define the pattern rule it asks about.`);
      }
    }
  }

  for (const item of quiz) {
    assert(!quizIds.has(item.id), `Duplicate quiz ID: ${item.id}`);
    quizIds.add(item.id);
    assert(item.prompt.trim(), `${item.id} has a blank prompt.`);
    assert(item.prompt.trim().split(/\s+/).length <= 28, `${item.id} is too wordy: ${item.prompt}`);
    assert(item.descriptorCodes.every((code) => code.startsWith("AC9M5N")), `${item.id} contains out-of-realm content.`);
    if (week === 10) {
      assert(!/discount|sale price|percentage of|% of|find \d+% of/i.test(item.prompt), `${item.id} leaks Year 6 percentage-of-quantity content.`);
    }
    // Each missed question explains itself with its own numbers, never one generic line.
    assert(item.feedbackIncorrect && !/Review the key idea/.test(item.feedbackIncorrect), `${item.id} has no explanation of its answer.`);
    if (item.kind === "mcq") {
      // Two buttons for a yes/no decision; otherwise at least three choices.
      const binary = item.options?.length === 2 && ["No,Yes", "Divisible,Not divisible"].includes([...item.options].sort().join(","));
      assert(item.options && (item.options.length >= 3 || binary), `${item.id} has too few options.`);
      assert.equal(new Set(item.options).size, item.options.length, `${item.id} has duplicate options.`);
      assert(Number.isInteger(item.correctIndex) && item.correctIndex! >= 0 && item.correctIndex! < item.options.length, `${item.id} has an invalid answer index.`);
    } else {
      // A constructed answer is a number, a fraction or a mixed numeral ("2/3", "1 1/2"). A fraction is
      // marked on how it is written (exactText), so "11/2" is never taken for "1 1/2".
      const fraction = /^\d+( \d+)?\/\d+$/;
      assert(item.correctValue && [item.correctValue, ...(item.acceptedValues ?? [])].some((value) => Number.isFinite(Number(value)) || fraction.test(value)), `${item.id} has an invalid constructed answer.`);
      if (fraction.test(item.correctValue)) assert(item.exactText, `${item.id} is a fraction answer but is not marked on its written form.`);
    }
    quizItems += 1;
  }
}

assert.throws(() => buildYear5NumberNexusWeeklyQuiz(13), /week from 1 to 12/, "The quiz bank accepts a non-existent Week 13.");

// Correct-choice positions across every weekly quiz: no slot holds more than 40% of the answers
// (a rotation by question number once put them in slots 4, 3, 2, 1, 4 in every lesson block).
{
  const slots: number[] = [];
  for (let week = 1; week <= 12; week += 1) {
    for (const item of buildYear5NumberNexusWeeklyQuiz(week)) if (item.kind === "mcq" && item.options!.length >= 3) slots.push(item.correctIndex!);
  }
  for (let slot = 0; slot < 4; slot += 1) {
    const share = slots.filter((value) => value === slot).length / slots.length;
    assert(share <= 0.4, `Level 5 Number weekly quizzes put ${Math.round(share * 100)}% of correct answers in slot ${slot + 1}.`);
  }
}

const blueprint = NUMBER_NEXUS_ASSESSMENT_BLUEPRINTS.find((item) => item.level === 5);
assert(blueprint, "Level 5 assessment blueprint is missing.");
assert.equal(blueprint.descriptors.length, 10, "Level 5 blueprint must contain AC9M5N01-AC9M5N10.");
assert(blueprint.descriptors.every((item) => item.curriculumMapping.implementationStatus === "aligned"), "Level 5 blueprint still contains a curriculum gap.");
assert.equal(blueprint.releaseBlocked, true, "Independent assessment generation must remain blocked until the assessment phase.");
assert.equal(blueprint.crossRealmCoverage?.[0]?.implementationStatus, "owned-by-pattern-peaks", "Level 5 Algebra ownership is not finalised.");

const sessionSource = fs.readFileSync(path.join(process.cwd(), "app/session/page.tsx"), "utf8");
const engineSource = fs.readFileSync(path.join(process.cwd(), "components/lesson/Year2LessonEngine.tsx"), "utf8");
const globalStyles = fs.readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
assert(sessionSource.includes("buildYear5NumberNexusWeeklyQuiz(Number(week))"), "Level 5 does not use the independent quiz bank.");
assert(sessionSource.includes("isLevelFiveNumberQuiz"), "Level 5 quizzes do not use modern presentation.");
assert(/if \(isFinalProgramWeek\(isMeasurementRealm \? "measurement" : "number", year, week\)\) return \[\];/.test(sessionSource) && sessionSource.includes("? buildPostTestRoute({ year, realmId: quizRealmId, teacherPreview: previewMode })"), "A final-week quiz link does not go to the post-test (scripts/final-week-quiz-route-test.ts).");
assert(!sessionSource.includes("Math.min(12, Number(week) + 1)"), "Final-week quiz can attempt to unlock Week 13.");
assert(engineSource.includes("number-nexus-level-five"), "Level 5 lessons do not expose modern presentation scope.");
assert(globalStyles.includes(".number-nexus-level-five .rounded-2xl"), "Level 5 legacy cards are not normalised to the modern radius system.");

// Level 5 audit, 28 Dec 2026: faults that were fixed in place.
{
  const lessonById = new Map(YEAR5_PROGRAM.flatMap((week) => week.lessons.map((lesson) => [lesson.id, lesson] as const)));
  const drawMode = (lessonId: string, mode: string, count: number) => {
    const lesson = lessonById.get(lessonId)!;
    const activities = (lesson.activities ?? []).filter((activity) => (activity.config as { mode?: string }).mode === mode);
    assert(activities.length, `${lessonId} has no ${mode} activity`);
    return Array.from({ length: count }, (_, index) => generateQuestion(5, lesson, activities[index % activities.length]!) as { kind: string; prompt: string; answer?: string; options?: string[]; helper?: string });
  };
  const value = (text: string) => Number(text.replace(/[$,]/g, ""));
  // W5 L3 best estimate: no choice is ever closer to the exact product than the marked answer.
  for (const question of drawMode("y5-w5-l3", "multiplication_quick_estimate", 500)) {
    const [, a, b] = /for (\d+) × (\d+)/.exec(question.prompt)!.map(Number);
    const exact = a! * b!;
    for (const option of question.options!) assert(Math.abs(value(option) - exact) >= Math.abs(value(question.answer!) - exact), `${question.prompt} offers ${option}, closer than the marked ${question.answer}`);
  }
  // W11 L1 multi-step: Year 5 money and grouping models only, no percentages or discounts.
  for (const mode of ["multi_step_decide", "multi_step_build", "multi_step_solve"]) {
    for (const question of drawMode("y5-w11-l1", mode, 200)) assert(!/%|discount|percent/i.test(JSON.stringify(question)), `y5-w11-l1 ${mode} uses Year 6 percentages: ${question.prompt}`);
  }
  // W3 L2, W3 L3 and W12 L3 divisibility: no "Type Yes or No"; yes/no choices are balanced.
  for (const [lessonId, mode] of [["y5-w3-l2", "divisibility_rules"], ["y5-w3-l3", "factor_multiple_algorithm"], ["y5-w12-l3", "factor_multiple_algorithm"]] as const) {
    const questions = drawMode(lessonId, mode, 1500);
    for (const question of questions) assert(!/Type Yes or No/.test(question.prompt) && !(question.kind === "typed_response" && /^(Yes|No)$/.test(question.answer ?? "")), `${lessonId} asks to type Yes or No: ${question.prompt}`);
    const generated = questions.filter((question) => question.options?.length === 2);
    // Typed-only slots (W12 L3) have no choices to balance.
    if (questions.some((question) => question.kind === "multiple_choice")) assert(generated.length > 40 && Math.abs(generated.filter((question) => question.answer === "Yes").length / generated.length - 0.5) < 0.15, `${lessonId} yes/no decisions are unbalanced`);
  }
  // W6 L2: sharing has one answer; some remainders are shared as fractions or decimals.
  const sharing = drawMode("y5-w6-l2", "interpreting_remainders_apply", 400);
  for (const question of sharing) assert(!(question.options ?? []).some((option) => option !== question.answer && option.startsWith(`${question.answer},`)), `${question.prompt} offers "${question.answer}" and a longer version of it`);
  assert(sharing.some((question) => /\d \d\/\d|\$\d+\.\d\d/.test(question.answer ?? "")), "y5-w6-l2 never shares a remainder as a fraction or decimal");
  // W9 L2 / W10 L2 "Which is larger": two named values, and "They are equal" is sometimes right.
  // (Week 9 compares across 1/2, the benchmark it teaches; Week 10 compares familiar equivalents.)
  for (const [lessonId, mode] of [["y5-w9-l2", "benchmark_compare_half"], ["y5-w10-l2", "benchmark_compare_larger"]] as const) {
    const questions = drawMode(lessonId, mode, 300);
    for (const question of questions) assert(/^Which is larger: .+ or .+\?$/.test(question.prompt), `${lessonId} does not name the two values: ${question.prompt}`);
    assert(questions.some((question) => question.answer === "They are equal") && questions.some((question) => question.answer !== "They are equal"), `${lessonId} "They are equal" is never or always right`);
  }
  // W11 L3 and W2 L3: the helper before answering never gives the verdict, and every answer varies.
  for (const [lessonId, mode] of [["y5-w11-l3", "reasonableness_yes_no"], ["y5-w11-l3", "estimate_closer"], ["y5-w11-l3", "quick_estimate"], ["y5-w2-l3", "decimal_reasonableness"]] as const) {
    const questions = drawMode(lessonId, mode, 300).filter((question) => question.kind === "multiple_choice");
    for (const question of questions) assert(!/^(Yes|No)\b|\d/.test(question.helper ?? ""), `${lessonId} ${mode} helper gives the answer away: ${question.helper}`);
    assert(new Set(questions.map((question) => question.prompt)).size > 100, `${lessonId} ${mode} repeats a small fixed list`);
    const slots = questions.filter((question) => (question.options?.length ?? 0) >= 3).map((question) => question.options!.indexOf(question.answer!));
    for (const slot of new Set(slots)) assert(slots.filter((value) => value === slot).length / Math.max(1, slots.length) < 0.6, `${lessonId} ${mode} answer sits in slot ${slot + 1} most of the time`);
    // Estimates of positive numbers: every choice is above zero, and no two choices are the same.
    for (const question of questions.filter((item) => (item.options?.length ?? 0) >= 3)) {
      assert(question.options!.every((option) => Number(option.replace(/[$,]/g, "")) > 0), `${lessonId} ${mode} offers an estimate of zero or less: ${question.prompt} [${question.options!.join(", ")}]`);
      assert.equal(new Set(question.options).size, question.options!.length, `${lessonId} ${mode} repeats a choice: ${question.prompt}`);
    }
    const verdicts = questions.filter((question) => question.options?.length === 2).map((question) => question.answer);
    if (verdicts.length) assert(Math.abs(verdicts.filter((answer) => answer === "Yes").length / verdicts.length - 0.5) < 0.15, `${lessonId} ${mode} is nearly always ${verdicts[0]}`);
  }
}

// December 2026 leftovers (L5N-17 to L5N-33): many draws per slot, checked on what the child sees.
{
  const lessonById = new Map(YEAR5_PROGRAM.flatMap((week) => week.lessons).map((lesson) => [lesson.id, lesson]));
  const draws = (lessonId: string, mode: string, count = 300) => {
    const lesson = lessonById.get(lessonId)!;
    const activity = buildLessonActivityPool(5, lesson).activities.find((item) => item.config?.mode === mode);
    assert(activity, `${lessonId} has no ${mode} activity`);
    return Array.from({ length: count }, () => generateQuestion(5, lesson, activity!) as { prompt: string; answer?: string; options?: string[]; [key: string]: unknown });
  };
  const decisions = draws("y5-w4-l1", "spot_pattern_reasoning", 2000).filter((q) => /must it be divisible/.test(q.prompt));
  assert(decisions.some((q) => String(q.answer).startsWith("No")) && decisions.some((q) => String(q.answer).startsWith("Yes")), "W4 L1: divisible by a and b must sometimes not mean divisible by a × b");
  for (const q of draws("y5-w9-l3", "real_world_challenge")) assert(!/About|\/(12|15|20|30|60)\b/.test(`${q.prompt} ${q.answer}`), `W9 L3 needs Year 6 denominators or says "about": ${q.prompt}`);
  for (const q of draws("y5-w12-l2", "multi_step_calc_mixed")) assert(/[a-z]{4}/.test(q.prompt) && !/[×÷]/.test(q.prompt), `W12 L2 modelling item is a bare expression: ${q.prompt}`);
  for (const lessonId of ["y5-w9-l1", "y5-w10-l1", "y5-w10-l3"]) for (const q of draws(lessonId, "fdp_step_conversion")) assert(!/\/8\b/.test(q.prompt), `${lessonId} converts eighths: ${q.prompt}`);
  const points = draws("y5-w7-l3", "identify_fraction_point", 900).map((q) => String(q.answer));
  for (const letter of ["A", "B", "C"]) assert(points.filter((p) => p === letter).length > 200, `W7 L3: point ${letter} is rarely the answer`);
  for (const lessonId of ["y5-w8-l1", "y5-w8-l2", "y5-w8-l3"]) assert(draws(lessonId, lessonId === "y5-w8-l1" ? "fraction_jump_same" : lessonId === "y5-w8-l2" ? "fraction_jump_related" : "fraction_jump_context", 50).every((q) => typeof q.startFraction === "string" && q.cardLabel !== q.answer), `${lessonId} jumps from a drawn start, and the flag is not the answer`);
  for (const q of draws("y5-w1-l1", "placement")) assert(!/^Place (0|1) on/.test(q.prompt) && /\d\.\d{2}\b/.test(q.prompt), `W1 L1 places an end or a tenths-only number: ${q.prompt}`);
  for (const q of draws("y5-w2-l1", "decimal_context")) assert(!/Which item costs more/.test(q.prompt), `W2 L1 asks for an item but marks a price: ${q.prompt}`);
  // Rounding is half up in exact decimals (8.495 -> 8.50), never the float's toFixed (8.49).
  const halfUp = (source: string, places: number) => { const [whole, part = ""] = source.split("."); const units = Number(whole + part.padEnd(places + 1, "0").slice(0, places + 1)); const text = String(Math.floor((units + 5) / 10)).padStart(places + 1, "0"); return Number(places ? `${text.slice(0, -places)}.${text.slice(-places)}` : text); };
  for (const mode of ["decimal_rounding_estimation", "placement"]) for (const q of draws("y5-w2-l2", mode, 1500)) {
    const asked = /Round (\d+\.\d+) to the nearest (hundredth|thousandth)/.exec(q.prompt);
    if (asked) assert.equal(Number(q.answer ?? q.expected), halfUp(asked[1]!, asked[2] === "hundredth" ? 2 : 3), `W2 L2 rounds wrongly: ${q.prompt}`);
  }
}

console.log("Level 5 Number Nexus full-year audit passed.");
console.log("Curriculum: 12/12 weeks and 36/36 lessons aligned to AC9M5N01-AC9M5N10; Algebra owned by Pattern Peaks.");
console.log(`Lesson experience: ${generated}/${generated} generated questions valid.`);
console.log(`Weekly quizzes: 12/12 routes and ${quizItems}/180 questions valid; exact 5-5-5; 80% pass threshold; no Week 13.`);
console.log("Presentation: Level 5 lessons and weekly quizzes use the modern Number Nexus scope.");
console.log("Assessment blueprint: curriculum-ready; independent Pre/Post bank validated separately and awaiting educator approval.");
