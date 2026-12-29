import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { shuffled } from "@/data/activities/year2Measurelands/quizUtils";

type Task = Extract<PracticeTask, { kind: "fractionTurn" }>;
type Memory = { cursor: number };
const memory = new Map<string, Memory>();
const PARTS = [2, 4, 8] as const;
const NAMES = { 2: "one half", 4: "one quarter", 8: "one eighth" } as const;

function buildFraction(index = Math.floor(Math.random() * PARTS.length)): Task {
  const parts = PARTS[index % PARTS.length]!;
  const answer = NAMES[parts];
  return {
    kind: "fractionTurn",
    scene: "fraction",
    parts,
    shadedParts: 1,
    prompt: "The whole is split into equal parts. What fraction is shaded?",
    speakText: "The whole is split into equal parts. One part is shaded. Count the parts. What fraction is shaded?",
    badgeLabel: "Equal Parts",
    options: ["one half", "one quarter", "one eighth", "not equal parts"],
    correctOption: answer,
    feedback: { correct: "Correct. Every part is equal.", wrong: `Count ${parts} equal parts in the whole.` },
  };
}

export function generateY2MeasurelandsWeek5Lesson3Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const state = memory.get(lessonId) ?? { cursor: 0 };
  memory.set(lessonId, state);
  const task = buildFraction(state.cursor);
  state.cursor += 1;
  return task;
}

export function resetY2MeasurelandsWeek5Lesson3TaskSessionState() { memory.clear(); }
export function buildY2MeasurelandsWeek5Lesson3QuizTasks(): PracticeTask[] {
  // Only three pictures exist (halves, quarters, eighths), so all three appear
  // and two come again, in a new order each attempt.
  return shuffled([0, 1, 2, ...shuffled([0, 1, 2]).slice(0, 2)]).map((index) => buildFraction(index));
}
