import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { learnTask, readTask, whichScaleTask, mistakeTask } from "@/data/activities/year5Measurelands/week7Common";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";

// ── Measurelands · Level 5 · Week 7 · Lesson 1 — "Measure Angles" (AC9M5M04) ──
// Meet the protractor first (guided walkthrough), then measure. This is where
// students are exposed to the instrument and to degrees.
//   Intro: Meet the Protractor (Centre → Align → Read).
//   A. read       — read the protractor (correct scale glowing).
//   B. whichScale — read from the glowing baseline (student picks the scale).
//   C. mistake    — what mistake did Professor Gauge make?

type ProtractorTask = Extract<PracticeTask, { kind: "protractor" }>;
type LessonMemory = { introShown: boolean; cursor: number };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"read" | "whichScale" | "mistake"> = ["read", "whichScale", "mistake", "read", "whichScale", "mistake"];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0 };
  lessonMemory.set(lessonId, created);
  return created;
}

export function generateY5MeasurelandsWeek7Lesson1Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) { memory.introShown = true; return learnTask(); }
  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  if (activity === "whichScale") return whichScaleTask();
  if (activity === "mistake") return mistakeTask();
  return readTask();
}

export function resetY5MeasurelandsWeek7Lesson1TaskSessionState() {
  lessonMemory.clear();
}

/**
 * The weekly quiz asks the reading plainly: the protractor shows no glowing scale (assessmentMode),
 * so the prompt and read-aloud do not mention one or say where to start.
 */
function quizReading(task: ProtractorTask): ProtractorTask {
  const prompt = "What is the angle on the protractor?";
  return { ...task, prompt, speakText: prompt, badgeLabel: "Read the Protractor" };
}

export function buildY5MeasurelandsWeek7Lesson1QuizTasks(): PracticeTask[] {
  // Redraw until no question repeats within this lesson's quiz slots.
  return withoutRepeats(() => [quizReading(readTask()), quizReading(whichScaleTask()), mistakeTask(), quizReading(readTask()), quizReading(whichScaleTask())]);
}
