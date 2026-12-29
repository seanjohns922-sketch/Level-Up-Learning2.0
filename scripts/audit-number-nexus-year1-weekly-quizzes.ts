import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { YEAR1_WEEKLY_QUIZZES } from "../app/config/lesson-config";
import { buildYear1NumberNexusWeeklyQuiz, type Year1NumberNexusQuizQuestion } from "../data/quizzes/year1NumberNexus";
import { buildYear1Week11PatternQuizItems, type Year1Week11PatternQuizItem } from "../data/quizzes/year1Week11Patterns";
import { patternTokensFromRowLabel } from "../data/activities/year1/practice-task";
import { YEAR1_PROGRAM } from "../data/programs/year1";
import { level1QuizHandsOn, quizRows, skipQuizPlan, splitQuizTarget } from "../lib/level1-hands-on";

const allowedDescriptors = new Set([
  "AC9M1N01", "AC9M1N02", "AC9M1N03", "AC9M1N04",
  "AC9M1N05", "AC9M1N06", "AC9M1A01", "AC9M1A02",
]);

const allIds = new Set<string>();
let routes = 0;
let questions = 0;

for (let week = 1; week <= 12; week += 1) {
  const quiz = week === 11 ? buildYear1Week11PatternQuizItems() : buildYear1NumberNexusWeeklyQuiz(week);
  const config = YEAR1_WEEKLY_QUIZZES.find((item) => item.week === week);
  const programWeek = YEAR1_PROGRAM.find((item) => item.week === week);
  assert(config, `Week ${week} quiz config is missing.`);
  assert(programWeek, `Week ${week} program metadata is missing.`);
  assert.equal(config.totalQuestions, 15, `Week ${week} config must require 15 questions.`);
  assert.equal(config.questionsPerLesson, 5, `Week ${week} config must require five questions per lesson.`);
  assert.equal(config.passPercent, 80, `Week ${week} pass threshold must remain 80%.`);
  assert.equal(quiz.length, 15, `Week ${week} must build exactly 15 questions.`);

  for (const lesson of [1, 2, 3] as const) {
    assert.equal(quiz.filter((item) => item.lessonTag === lesson).length, 5, `Week ${week} Lesson ${lesson} must contribute five questions.`);
  }

  for (const item of quiz) {
    assert(!allIds.has(item.id), `Duplicate Year 1 quiz ID: ${item.id}`);
    allIds.add(item.id);
    assert(item.prompt.trim().length > 0, `${item.id} has no prompt.`);
    if (week === 11) {
      const patternItem = item as Year1Week11PatternQuizItem;
      assert(patternItem.options.length >= 3, `${item.id} requires at least three answer options.`);
      assert.equal(new Set(patternItem.options).size, patternItem.options.length, `${item.id} has duplicate answer options.`);
      assert(patternItem.options.includes(patternItem.answer), `${item.id} does not include its correct answer.`);
    } else {
      const bankItem = item as Year1NumberNexusQuizQuestion;
      // Students type number answers; choices are only for comparing, ordering or choosing a method.
      if (/^(How many (?!tens and ones)|Continue the count|Which number is marked|Which number belongs)/.test(bankItem.prompt)) {
        assert.equal(bankItem.kind, "typed", `${item.id} asks for a number, so the child types it: "${bankItem.prompt}"`);
      }
      if (bankItem.kind === "mcq" || bankItem.kind === "audio") {
        assert(bankItem.options && bankItem.options.length >= 3, `${item.id} requires at least three answer options.`);
        assert.equal(new Set(bankItem.options).size, bankItem.options.length, `${item.id} has duplicate answer options.`);
        assert(Number.isInteger(bankItem.correctIndex) && bankItem.correctIndex! >= 0 && bankItem.correctIndex! < bankItem.options.length, `${item.id} has an invalid correct index.`);
      } else {
        assert(bankItem.correctValue && bankItem.correctValue.trim().length > 0, `${item.id} has no constructed-response answer.`);
      }
      assert(bankItem.descriptorCodes.length > 0, `${item.id} has no curriculum descriptor.`);
      assert(bankItem.descriptorCodes.every((code: string) => allowedDescriptors.has(code)), `${item.id} contains an out-of-realm descriptor.`);
    }
  }

  routes += 1;
  questions += quiz.length;
}

const sessionSource = fs.readFileSync(path.join(process.cwd(), "app/session/page.tsx"), "utf8");
// Hands-on quiz forms: each lesson's questions get the interaction approved for it, the interaction
// models the question it sits on, and no other lesson picks one up by accident.
const HANDS_ON: Record<string, string> = {
  "3.2": "split", "4.2": "jump", "5.1": "join", "6.1": "takeAway", "9.1": "share", "9.2": "share", "10.2": "array", "10.3": "group",
};
let handsOnChecks = 0;
for (let week = 1; week <= 12; week += 1) {
  if (week === 11) continue;
  for (const question of buildYear1NumberNexusWeeklyQuiz(week)) {
    const kind = level1QuizHandsOn(question);
    const lesson = `${week}.${question.lessonTag}`;
    assert.equal(kind, HANDS_ON[lesson] ?? null, `${question.id} should ${HANDS_ON[lesson] ? `be answered with "${HANDS_ON[lesson]}"` : "keep its usual form"}.`);
    if (!kind) continue;
    const answer = question.kind === "typed" ? Number(question.correctValue) : question.options![question.correctIndex!]!;
    const visual = question.visual;
    const rows = quizRows(question);
    if (kind === "split") {
      const target = splitQuizTarget(question.prompt)!;
      const parts = typeof answer === "string" ? answer.split(" + ").map(Number) : [target - answer, answer];
      assert.equal(parts[0]! + parts[1]!, target, `${question.id} splits ${target} into parts that do not add back to it.`);
    }
    if (kind === "jump") {
      const plan = skipQuizPlan(question.prompt)!;
      assert(plan.answer === answer && answer > plan.start && answer <= plan.hi, `${question.id} jump line does not reach ${answer} in one jump.`);
    }
    if (kind === "join" || kind === "takeAway") {
      assert(visual?.type === "collection_change", `${question.id} has no story to act out.`);
      assert.equal(answer, kind === "join" ? visual.start + visual.change : visual.start - visual.change, `${question.id} acts out a different story than it asks.`);
    }
    if (kind === "share" || kind === "group" || kind === "array") {
      assert(rows && rows.total <= 30, `${question.id} needs equal rows of 30 or fewer counters to work with.`);
      assert.equal(answer, kind === "share" ? rows.each : rows.groups, `${question.id} asks for a number the ${kind} does not find.`);
    }
    handsOnChecks += 1;
  }
}
assert(sessionSource.includes("<Level1NumberQuizHandsOn") && sessionSource.includes('currentQuiz?.visual?.type === "rows" && !level1HandsOn') && sessionSource.includes('currentQuiz?.visual?.type === "collection_change" && !level1HandsOn'), "Level 1 hands-on quiz questions still draw the finished picture beside the interaction.");

// Week 11 options are drawn by turning each label part back into a token; a part that maps to no token is dropped on screen.
for (const item of buildYear1Week11PatternQuizItems()) {
  for (const option of [...item.options, item.answer]) {
    const tokens = patternTokensFromRowLabel(option);
    assert(tokens.every(Boolean), `${item.id} option "${option}" has a part that draws no picture.`);
  }
  assert.equal(new Set(item.options).size, item.options.length, `${item.id} repeats an option.`);
}
assert(/function patternTokensFromQuizOption[^}]*patternTokensFromRowLabel/.test(sessionSource), "Week 11 quiz options are not drawn through the token-name lookup.");

const bankSource = fs.readFileSync(path.join(process.cwd(), "data/quizzes/year1NumberNexus.ts"), "utf8");
const patternBankSource = fs.readFileSync(path.join(process.cwd(), "data/quizzes/year1Week11Patterns.ts"), "utf8");
const assessmentApi = fs.readFileSync(path.join(process.cwd(), "data/assessments/api.ts"), "utf8");

assert(!bankSource.includes("data/activities/year1/week"), "Year 1 quiz bank imports lesson generators.");
assert(!bankSource.includes("generateWeek"), "Year 1 quiz bank calls lesson generation.");
assert(!patternBankSource.includes("generateWeek"), "Week 11 quiz bank calls lesson generation.");
assert(sessionSource.includes('year === "Year 1"') && sessionSource.includes("buildYear1NumberNexusWeeklyQuiz(Number(week))"), "Live Year 1 quiz routes do not dispatch to the independent bank.");
assert(!assessmentApi.includes("data/quizzes/year1NumberNexus") && !assessmentApi.includes("year1Week11Patterns"), "A weekly quiz bank leaked into assessment resolution.");
// The final week has no weekly quiz: a typed Week 12 quiz link goes to the post-test (scripts/final-week-quiz-route-test.ts).
assert(/if \(isFinalProgramWeek\(isMeasurementRealm \? "measurement" : "number", year, week\)\) return \[\];/.test(sessionSource), "A final-week quiz link still builds a weekly quiz.");
assert(sessionSource.includes("? buildPostTestRoute({ year, realmId: quizRealmId, teacherPreview: previewMode })"), "Final-week quiz does not route to the Post-Test.");
assert(!sessionSource.includes("Math.min(12, Number(week) + 1)"), "Final-week quiz still loops to the final week.");

console.log(`Year 1 Number Nexus weekly quiz audit passed: ${routes}/12 routes, ${questions} questions, exact 5-5-5 allocation, 80% threshold, independent banks, and no Week 13 navigation; ${handsOnChecks} hands-on questions model their question.`);
