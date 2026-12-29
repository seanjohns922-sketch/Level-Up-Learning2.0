import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { decisionTask, choose, withoutDefinitions, type Scenario } from "@/data/activities/year5Measurelands/week5Common";
import { rectDims, areaOptions } from "@/data/activities/year5Measurelands/week4Common";
import { perimeterOptions } from "@/data/activities/year5Measurelands/week3Common";
import { makeRect } from "@/data/activities/year4Measurelands/week4Common";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";

// ── Measurelands · Level 5 · Week 5 · Lesson 3 — "Design Challenge" (AC9M5M02) ──
// Decide the measurement, then solve it for the same garden (L5-7): "The vegetable garden needs turf laid
// inside. Which measurement is needed?" is followed by "How much turf covers the vegetable garden?" on that
// garden. A job that needs both is followed by its area, then its perimeter.

type AreaTask = Extract<PracticeTask, { kind: "area" }>;
type SurveyorTask = Extract<PracticeTask, { kind: "perimeterCalc" }>;
type Job = { emoji: string; place: string; need: "area" | "perimeter" | "both"; inside?: string; around?: string; text: string; why: string };

const JOBS: Job[] = [
  { emoji: "🌱", place: "vegetable garden", need: "area", inside: "turf", text: "needs turf laid inside", why: "Turf covers the space inside — that's area." },
  { emoji: "🧱", place: "courtyard", need: "area", inside: "paving", text: "needs paving inside", why: "Paving covers the space inside — that's area." },
  { emoji: "🏫", place: "classroom floor", need: "area", inside: "carpet", text: "needs new carpet", why: "Carpet covers the floor inside — that's area." },
  { emoji: "🚧", place: "vegetable garden", need: "perimeter", around: "fencing", text: "needs a fence around it", why: "A fence goes around the outside — that's perimeter." },
  { emoji: "🌷", place: "garden bed", need: "perimeter", around: "edging", text: "needs edging around it", why: "Edging goes around the border — that's perimeter." },
  { emoji: "🐕", place: "dog run", need: "perimeter", around: "fencing", text: "needs a fence around it", why: "A fence goes around the outside — that's perimeter." },
  { emoji: "🏡", place: "backyard", need: "both", inside: "grass", around: "fencing", text: "needs grass laid AND a fence built", why: "Grass is area, the fence is perimeter — you need both!" },
  { emoji: "🏰", place: "courtyard", need: "both", inside: "paving", around: "low wall", text: "needs paving AND a low wall around it", why: "Paving is area, the wall around is perimeter — you need both!" },
];

/** The garden every task of one job is about: its job and its size. */
type Garden = { job: Job; w: number; h: number };
const newGarden = (job: Job): Garden => ({ job, ...rectDims(3, 8) });

function decideTask({ job }: Garden): PracticeTask {
  const scenario: Scenario = { emoji: job.emoji, text: `The ${job.place} ${job.text}`, short: job.place, need: job.need, why: job.why };
  return decisionTask(scenario, true);
}

function areaTask({ job, w, h }: Garden): AreaTask {
  const { options, correct } = areaOptions(w, h);
  return {
    kind: "area",
    scene: "arrayArea",
    gridW: w,
    gridH: h,
    context: `${job.place} — ${job.inside}`,
    emoji: job.emoji,
    areaUnit: "m²",
    prompt: `How much ${job.inside} covers the ${job.place}?`,
    speakText: `The ${job.place} needs ${job.inside} on every square metre. How much ${job.inside} covers it?`,
    badgeLabel: "Cover the Space",
    options,
    correctNumber: correct,
    feedback: { correct: `Yes — ${h} × ${w} = ${correct} m².`, wrong: `Rows × columns — ${h} × ${w} = ${correct} m².` },
  };
}

function perimeterTask({ job, w, h }: Garden): SurveyorTask {
  const shape = { ...makeRect(w, h, "m"), shapeName: job.place };
  const { options, correct } = perimeterOptions(shape);
  return {
    kind: "perimeterCalc",
    scene: "problem",
    prompt: `How much ${job.around} goes around the ${job.place}?`,
    speakText: `How much ${job.around} goes all the way around the ${job.place}?`,
    badgeLabel: "Around the Space",
    poly: shape.poly, sideLabels: shape.sideLabels, perimeter: shape.perimeter, unit: shape.unit, theme: shape.theme, shapeName: shape.shapeName,
    options,
    correctNumber: correct,
    answerUnit: shape.unit,
    feedback: { correct: `Yes — ${correct} m of ${job.around}.`, wrong: `Add every side — ${w} + ${h} + ${w} + ${h} = ${correct} m.` },
  };
}

/** One job: decide the measurement, then solve it for the same garden (area, perimeter, or both). */
function jobTasks(job: Job): PracticeTask[] {
  const garden = newGarden(job);
  const solve = job.need === "area" ? [areaTask(garden)] : job.need === "perimeter" ? [perimeterTask(garden)] : [areaTask(garden), perimeterTask(garden)];
  return [decideTask(garden), ...solve];
}

const lessonQueue = new Map<string, PracticeTask[]>();

export function generateY5MeasurelandsWeek5Lesson3Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const queue = lessonQueue.get(lessonId) ?? [];
  // Each step is marked inSequence so the lesson shows it in order instead of rerolling it as a repeat.
  if (queue.length === 0) queue.push(...jobTasks(choose(JOBS)).map((task) => ({ ...task, inSequence: true })));
  lessonQueue.set(lessonId, queue);
  return queue.shift()!;
}

export function resetY5MeasurelandsWeek5Lesson3TaskSessionState() {
  lessonQueue.clear();
}

export function buildY5MeasurelandsWeek5Lesson3QuizTasks(): PracticeTask[] {
  // Two jobs decided and solved for their own gardens (one area, one perimeter), then one more solve.
  // Redraw until no question repeats within this lesson's quiz slots.
  const of = (need: Job["need"]) => JOBS.filter((job) => job.need === need);
  return withoutRepeats(() => [...jobTasks(choose(of("area"))), ...jobTasks(choose(of("perimeter"))), perimeterTask(newGarden(choose(of("both"))))].map(withoutDefinitions));
}
