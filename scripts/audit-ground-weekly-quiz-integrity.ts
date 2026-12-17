// Ground Number Nexus weekly quiz integrity: every question can be answered from what is shown,
// and nothing on screen gives the answer away.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildPrepNumberNexusWeeklyQuiz, type PrepNumberNexusQuizQuestion } from "../data/quizzes/prepNumberNexus";
import { groundQuizHandsOn, groundQuizOwnsAnswer, groundQuizPodium, patternOptionTokens } from "../lib/ground-hands-on";

const BINARY_OPTIONS = new Set(["Yes|No", "No|Yes"]);
let checks = 0;

function answerOf(question: PrepNumberNexusQuizQuestion): string {
  return question.kind === "typed" ? question.correctValue! : question.options![question.correctIndex!]!;
}

for (let week = 1; week <= 12; week += 1) {
  const quiz = buildPrepNumberNexusWeeklyQuiz(week);
  const looks = quiz.map((question) => JSON.stringify([question.prompt, question.visual, question.audioText, [...(question.options ?? [])].sort()]));
  assert.equal(new Set(looks).size, looks.length, `Week ${week} quiz asks the same question twice.`);
  for (const question of quiz) {
    const label = question.id;
    const answer = answerOf(question);
    if (question.options) {
      assert.equal(new Set(question.options).size, question.options.length, `${label} repeats an option.`);
      assert.equal(question.options.filter((option) => option === answer).length, 1, `${label} must have exactly one correct option.`);
      if (!BINARY_OPTIONS.has(question.options.join("|"))) {
        assert(question.options.length >= 3, `${label} offers only ${question.options.length} options, a coin-flip guess.`);
      }
    }
    const visual = question.visual;
    if (visual?.type === "ground_quiz_sequence" && question.kind === "typed") {
      assert(visual.values.includes(null), `${label} shows no gap to fill.`);
      assert(!visual.values.includes(Number(answer)), `${label} shows its own answer (${answer}) on the number path.`);
      assert(visual.values.every((value) => value === null || value <= 20), `${label} counts past 20, beyond Ground Level.`);
    }
    if (visual?.type === "ground_quiz_sequence" && /move (forward|back)/i.test(question.prompt)) {
      assert.match(question.prompt, /^Start at \d+\./, `${label} must say where the move starts.`);
    }
    if (visual?.type === "ground_quiz_share" && visual.groupSize) {
      assert(question.prompt.includes(`groups of ${visual.groupSize}`), `${label} must state the group size it asks about.`);
    }
    if (visual?.type === "ground_quiz_collection" && /same amount/i.test(question.prompt)) {
      const [a, b] = visual.columns ?? [];
      assert(a !== undefined && b !== undefined && a !== b, `${label} draws both groups alike, so the layout gives the answer away.`);
    }
    if (/\bdots?\b/i.test(question.prompt)) {
      assert.fail(`${label} asks about dots but Ground quiz collections are drawn as gems.`);
    }
    if (/this teen number/i.test(question.prompt)) {
      assert.fail(`${label} refers to a teen number it never shows.`);
    }
    assert(question.prompt.trim().split(/\s+/).length <= 12, `${label} prompt is too long for Ground Level.`);
    checks += 1;
  }
}

// Hands-on quiz forms: each lesson's questions get the interaction approved for it, and every
// interaction can still give the right answer and a wrong one.
const HANDS_ON: Record<string, string> = {
  "1.2": "touch", "2.2": "touch", "7.1": "touch", "12.1": "touch", "5.1": "pair", "5.2": "pair", "5.3": "podium", "8.3": "podium",
  "3.1": "hop", "3.2": "hop", "3.3": "hop", "8.1": "hop", "8.2": "hop", "9.1": "act", "9.2": "act", "9.3": "act", "10.1": "act", "10.2": "act", "10.3": "act",
  "11.1": "pattern", "11.2": "pattern", "11.3": "pattern",
};
for (let week = 1; week <= 12; week += 1) {
  for (const question of buildPrepNumberNexusWeeklyQuiz(week)) {
    const lesson = `${week}.${question.lessonTag}`;
    const kind = groundQuizHandsOn(question);
    const expected = week === 12 && question.lessonTag === 3 ? (question.visual?.type === "ground_quiz_pattern" ? "pattern" : "act") : HANDS_ON[lesson] ?? null;
    assert.equal(kind, expected, `${question.id} should be ${expected ?? "unchanged"} but is ${kind ?? "unchanged"}.`);
    if (groundQuizOwnsAnswer(question)) assert.equal(question.kind, "mcq", `${question.id} replaces the choices of a question that has none.`);
    if (kind === "touch" || kind === "act") assert(question.kind === "typed" || question.options, `${question.id} has no way to answer after the hands-on part.`);
    if (kind === "podium") {
      const podium = groundQuizPodium(question)!;
      const answer = question.options![question.correctIndex!]!;
      assert.equal(podium.values.join(", "), answer, `${question.id} podium cannot build its own answer.`);
      const sorted = [...podium.values].sort((x, y) => (podium.descending ? y - x : x - y));
      assert.equal(sorted.join(", "), answer, `${question.id} podium runs the wrong way for "${question.prompt}".`);
    }
    if (kind === "pattern" && question.visual?.type === "ground_quiz_pattern") {
      const strips = question.options!.map((option) => patternOptionTokens(option, question.visual?.type === "ground_quiz_pattern" ? question.visual.choices : undefined).join(" "));
      assert(strips.every(Boolean), `${question.id} has a choice with no picture.`);
      assert.equal(new Set(strips).size, strips.length, `${question.id} shows two choices as the same picture.`);
    }
  }
}

// Grouping pictures show one example group; drawing every finished group shows the answer.
const visualSource = fs.readFileSync(path.join(process.cwd(), "components/quiz/GroundNumberNexusQuizVisual.tsx"), "utf8");
assert.match(visualSource, /const trayCount = visual\.groupSize \? 1 :/, "Grouping visuals must not draw every finished group.");
const handsOnSource = fs.readFileSync(path.join(process.cwd(), "components/quiz/GroundNumberQuizHandsOn.tsx"), "utf8");
assert.match(handsOnSource, /length: visual\.groupSize \? 1 :/, "Grouping act-it-out must start with one tray, not every finished group.");

console.log(`Ground Number Nexus weekly quiz integrity: ${checks} questions pass (options, gaps, giveaways, wording).`);
