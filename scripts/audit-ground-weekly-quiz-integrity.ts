// Ground Number Nexus weekly quiz integrity: every question can be answered from what is shown,
// and nothing on screen gives the answer away.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildPrepNumberNexusWeeklyQuiz, type PrepNumberNexusQuizQuestion } from "../data/quizzes/prepNumberNexus";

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

// Grouping pictures show one example group; drawing every finished group shows the answer.
const visualSource = fs.readFileSync(path.join(process.cwd(), "components/quiz/GroundNumberNexusQuizVisual.tsx"), "utf8");
assert.match(visualSource, /const trayCount = visual\.groupSize \? 1 :/, "Grouping visuals must not draw every finished group.");

console.log(`Ground Number Nexus weekly quiz integrity: ${checks} questions pass (options, gaps, giveaways, wording).`);
