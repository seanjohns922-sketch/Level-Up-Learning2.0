import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { alienTask, estimateTask, closestTask, guessTask } from "@/data/activities/year5Measurelands/week7Common";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";

// ── Measurelands · Level 5 · Week 7 · Lesson 3 — "Estimate Angles" (AC9M5M04) ──
// Estimate LAST, and it is ONE game: Alien Angles. The student is given a target
// angle in degrees and drags a bare ray to where they think it is — no protractor,
// no markings, no help. When they press Estimate, the protractor appears behind
// the angle so they can SEE how close they were. Having measured (L1) and
// constructed (L2), they now have real degree sense to draw on.
//   alien    — aim the beam at the target, then reveal the protractor (every other round).
//   estimate — estimate the size of a shown angle.
//   guess    — is Professor Gauge's estimate sensible?

// The beam game leads, with an estimate round and an "Is Gauge's estimate sensible?" round in
// between, so the weekly quiz's estimate and judge questions are formats the lesson practised.
const ROTATION = ["alien", "estimate", "alien", "guess"] as const;
const lessonCursor = new Map<string, number>();

export function generateY5MeasurelandsWeek7Lesson3Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const cursor = lessonCursor.get(lessonId) ?? 0;
  lessonCursor.set(lessonId, cursor + 1);
  const round = ROTATION[cursor % ROTATION.length]!;
  return round === "estimate" ? estimateTask() : round === "guess" ? guessTask() : alienTask();
}

export function resetY5MeasurelandsWeek7Lesson3TaskSessionState() {
  lessonCursor.clear();
}

// The weekly quiz needs determinate answers: estimate and judge rounds as practised in the
// lesson, plus one closest-estimate question.
export function buildY5MeasurelandsWeek7Lesson3QuizTasks(): PracticeTask[] {
  // Redraw until no question repeats within this lesson's quiz slots.
  return withoutRepeats(() => [estimateTask(), guessTask(), closestTask(), guessTask(), estimateTask()]);
}
