import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { YEAR1_WEEKLY_QUIZZES } from "../app/config/lesson-config";
import { buildYear2NumberNexusWeeklyQuiz } from "../data/quizzes/year2NumberNexus";

const allowedDescriptors = new Set([
  "AC9M2N01", "AC9M2N02", "AC9M2N03", "AC9M2N04", "AC9M2N05", "AC9M2N06",
  "AC9M2A01", "AC9M2A02", "AC9M2A03",
]);
const allIds = new Set<string>();
let questions = 0;

for (let week = 1; week <= 12; week += 1) {
  const quiz = buildYear2NumberNexusWeeklyQuiz(week);
  const config = YEAR1_WEEKLY_QUIZZES.find((item) => item.week === week);
  assert(config, `Week ${week} quiz config is missing.`);
  assert.equal(config.totalQuestions, 15);
  assert.equal(config.questionsPerLesson, 5);
  assert.equal(config.passPercent, 80);
  assert.equal(quiz.length, 15, `Week ${week} must build 15 questions.`);

  for (const lesson of [1, 2, 3] as const) {
    assert.equal(quiz.filter((item) => item.lessonTag === lesson).length, 5, `Week ${week} Lesson ${lesson} must contribute five questions.`);
  }
  // Option order rotates with the question, so compare the options as a
  // set and the correct answer by its text, not by its index.
  const contentSignatures = quiz.map((item) => JSON.stringify([
    item.prompt,
    item.visual ?? null,
    item.audioText ?? null,
    [...(item.options ?? [])].sort(),
    item.options?.[item.correctIndex ?? -1] ?? item.correctValue,
  ]));
  assert.equal(new Set(contentSignatures).size, 15, `Week ${week} contains duplicate complete questions.`);
  for (const lesson of [1, 2, 3] as const) {
    const pictures = quiz
      .filter((item) => item.lessonTag === lesson && item.visual)
      .map((item) => JSON.stringify([item.visual, item.options?.[item.correctIndex ?? -1] ?? item.correctValue]));
    assert.equal(new Set(pictures).size, pictures.length, `Week ${week} Lesson ${lesson} repeats the same picture and answer.`);
  }
  const weekPictures = quiz
    .filter((item) => item.visual)
    .map((item) => JSON.stringify([item.visual, item.options?.[item.correctIndex ?? -1] ?? item.correctValue]));
  if (week !== 12) assert.equal(new Set(weekPictures).size, weekPictures.length, `Week ${week} repeats the same picture and answer in two lessons.`);

  // Where the right answer sits must not be learnable: no slot collects the answers, no slot
  // repeats three times running, and no lesson block follows a fixed cycle.
  const slots = quiz.filter((item) => item.options).map((item) => item.correctIndex!);
  if (slots.length >= 5) {
    for (const slot of new Set(slots)) {
      assert(slots.filter((value) => value === slot).length / slots.length <= 0.4, `Week ${week} puts over 40% of answers in slot ${slot + 1}: ${slots.join("")}.`);
    }
  }
  slots.forEach((slot, index) => {
    assert(!(index >= 2 && slot === slots[index - 1] && slot === slots[index - 2]), `Week ${week} puts three answers running in slot ${slot + 1}: ${slots.join("")}.`);
  });
  for (const lesson of [1, 2, 3] as const) {
    const block = quiz.filter((item) => item.lessonTag === lesson && item.options);
    if (block.length < 4) continue;
    const step = (block[1]!.correctIndex! - block[0]!.correctIndex! + block[0]!.options!.length) % block[0]!.options!.length;
    const cycles = block.every((item, index) => index === 0 || item.correctIndex === (block[0]!.correctIndex! + step * index) % item.options!.length);
    assert(!cycles, `Week ${week} Lesson ${lesson} answers follow a fixed cycle: ${block.map((item) => item.correctIndex).join("")}.`);
  }

  // A fact-family set is chosen by checking its facts, not by counting them: every option has
  // the same number of facts.
  for (const item of quiz.filter((question) => /fact family/i.test(question.prompt) && question.options)) {
    const factCounts = new Set(item.options!.map((option) => option.split(";").length));
    assert.equal(factCounts.size, 1, `${item.id} gives the fact family away by its length: ${item.options!.join(" | ")}.`);
  }

  // A picture never shows the answer: sharing and grouping start from the whole set, and money
  // is pictured as the total only when counting it is the question.
  for (const item of quiz) {
    const answer = Number(item.options?.[item.correctIndex ?? -1] ?? item.correctValue);
    if (/\b(share|groups of)\b/i.test(item.prompt) && item.kind === "typed") {
      const visual = item.visual;
      assert(visual?.type !== "rows", `${item.id} pictures the finished share or groups.`);
      if (visual?.type === "dots") assert(visual.cols !== answer && visual.rows !== answer, `${item.id} has ${answer} in a row or column of its picture.`);
    }
    // Two prices are pictured as each price's own money (the lesson's purse), never the total's.
    const prices = /costs \$(\d+) and another costs \$(\d+)/.exec(item.prompt);
    if (item.visual?.type === "money" && prices) {
      const values = item.visual.items.map((coin) => coin.value);
      const own = (amount: number) => [20, 10, 5, 2, 1].flatMap((value) => { const n = Math.floor(amount / value); amount -= n * value; return Array.from({ length: n }, () => value); });
      assert.deepEqual(values, [...own(Number(prices[1])), ...own(Number(prices[2]))], `${item.id} does not picture each price's own money.`);
    } else if (item.visual?.type === "money" && !/how much money is shown/i.test(item.prompt)) {
      const pictured = item.visual.items.reduce((sum, coin) => sum + coin.value, 0);
      assert.notEqual(pictured, answer, `${item.id} pictures the money answer.`);
    }
  }

  for (const item of quiz) {
    assert(!allIds.has(item.id), `Duplicate quiz ID: ${item.id}`);
    allIds.add(item.id);
    assert(item.prompt.trim());
    assert.doesNotMatch(item.prompt, /\bparity\b/i, `${item.id} uses vocabulary beyond Year 2.`);
    assert.doesNotMatch(item.prompt, /\b1 (ones|tens|hundreds)\b/, `${item.id} says "1 ones" instead of "1 one".`);
    if (item.visual?.type === "number_line" && /closest/i.test(item.prompt)) {
      const { marker } = item.visual;
      assert.notEqual(marker % 10, 5, `${item.id} puts the marker exactly halfway between two tens.`);
    }
    assert(item.descriptorCodes.length > 0);
    assert(item.descriptorCodes.every((code) => allowedDescriptors.has(code)), `${item.id} contains an out-of-realm descriptor.`);
    if (item.kind === "mcq" || item.kind === "audio") {
      assert(item.options && item.options.length >= 3);
      assert.equal(new Set(item.options).size, item.options.length);
      assert(Number.isInteger(item.correctIndex) && item.correctIndex! >= 0 && item.correctIndex! < item.options.length);
    } else {
      assert(item.correctValue?.trim());
      assert(Number.isFinite(Number(item.correctValue)));
    }
  }
  questions += quiz.length;
}

const bankSource = fs.readFileSync(path.join(process.cwd(), "data/quizzes/year2NumberNexus.ts"), "utf8");
const sessionSource = fs.readFileSync(path.join(process.cwd(), "app/session/page.tsx"), "utf8");
const assessmentApi = fs.readFileSync(path.join(process.cwd(), "data/assessments/api.ts"), "utf8");
assert(!bankSource.includes("data/activities"));
assert(!bankSource.includes("generateQuestion"));
assert(sessionSource.includes('!isMeasurementRealm && year === "Year 2"'));
assert(sessionSource.includes("buildYear2NumberNexusWeeklyQuiz(Number(week))"));
assert(
  /year === "Year 2"\) \{\s*(?:\/\/[^\n]*\s*)*if \(Number\(week\) > YEAR2_NUMBER_QUIZ_WEEKS\) return \[\];\s*return buildYear2NumberNexusWeeklyQuiz/.test(sessionSource),
  "A typed link to the last Level 2 Number week must move the child on to the post-test, not build a quiz.",
);
assert(!assessmentApi.includes("data/quizzes/year2NumberNexus"));
assert(/if \(isFinalProgramWeek\(isMeasurementRealm \? "measurement" : "number", year, week\)\) return \[\];/.test(sessionSource) && sessionSource.includes("? buildPostTestRoute({ year, realmId: quizRealmId, teacherPreview: previewMode })"), "A final-week quiz link does not go to the post-test (scripts/final-week-quiz-route-test.ts).");
assert(!sessionSource.includes("Math.min(12, Number(week) + 1)"));

console.log(`Year 2 Number Nexus weekly quiz audit passed: 12/12 routes, ${questions} valid questions, exact 5-5-5 allocation, 80% threshold, independent bank, and no Week 13 navigation.`);
