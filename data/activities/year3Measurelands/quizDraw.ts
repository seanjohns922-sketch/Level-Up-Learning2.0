import type { PracticeTask } from "@/data/activities/year1/practice-task";

const UNSEEN_KEYS = new Set(["feedback", "speakText"]);

/** What a student sees in a question: everything except the spoken copy and feedback, with choices in a fixed order. */
function shownQuestion(task: PracticeTask): string {
  return JSON.stringify(task, (key, value: unknown) => {
    if (UNSEEN_KEYS.has(key)) return undefined;
    if (key === "options" && Array.isArray(value)) return value.map((option) => JSON.stringify(option)).sort();
    return value;
  });
}

/** Redraws a lesson's randomly built quiz questions until none of them repeats another. */
export function drawWithoutRepeats(draw: () => PracticeTask[], attempts = 40): PracticeTask[] {
  let tasks = draw();
  for (let attempt = 1; attempt < attempts && new Set(tasks.map(shownQuestion)).size !== tasks.length; attempt++) tasks = draw();
  return tasks;
}
