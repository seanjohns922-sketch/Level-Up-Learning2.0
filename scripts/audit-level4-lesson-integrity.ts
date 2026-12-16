import assert from "node:assert/strict";
import { getY4MeasurelandsLessonQuizContribution, resetY4MeasurelandsLessonSessionState, resolveY4MeasurelandsLessonTask } from "@/data/activities/year4Measurelands/registry";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

// Level 4 lesson and weekly-quiz integrity, many draws each. Guards faults found in the
// December 2026 Level 4 audit: a "which reading is correct?" claim that equals the true
// reading (feedback then read "it's 250 mL, not 250 mL"), and weekly quizzes that repeat
// a question.
const RUNS = 200;

const shown = (task: PracticeTask) => {
  const { feedback: _feedback, speakText: _speak, ...rest } = task as PracticeTask & { feedback?: unknown; speakText?: unknown };
  const options = "options" in rest && Array.isArray(rest.options) ? [...rest.options].map(String).sort() : undefined;
  return JSON.stringify({ ...rest, options });
};

// Measurelands: Professor Gauge's jug claim is always a misreading.
for (let run = 0; run < RUNS; run += 1) {
  resetY4MeasurelandsLessonSessionState();
  for (let i = 0; i < 12; i += 1) {
    const task = resolveY4MeasurelandsLessonTask("y4-measurement-w2-l2", "medium") as PracticeTask & { statement?: string; jug?: { value: number; unit: string } };
    if (task.kind !== "capacity" || !task.statement || !task.jug) continue;
    const claim = Number(/read ([\d.]+)/.exec(task.statement)?.[1]);
    assert.notEqual(claim, task.jug.value, `Jug claim equals the true reading: ${task.statement}`);
  }
}

// Measurelands weekly quizzes: no question appears twice in one quiz.
for (let run = 0; run < RUNS; run += 1) {
  for (let week = 1; week <= 8; week += 1) {
    const quiz = [1, 2, 3].flatMap((lesson) => getY4MeasurelandsLessonQuizContribution(`y4-measurement-w${week}-l${lesson}`));
    const seen = new Set<string>();
    for (const task of quiz) {
      const key = shown(task);
      assert(!seen.has(key), `Level 4 Measurement Week ${week} quiz repeats a question: ${task.prompt}`);
      seen.add(key);
    }
  }
}

console.log(`PASS: Level 4 lesson integrity — ${RUNS} runs: jug claims are misreadings; Measurement weekly quizzes never repeat a question.`);
