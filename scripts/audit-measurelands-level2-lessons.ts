import assert from "node:assert/strict";
import {
  resetY2MeasurelandsLessonSessionState,
  resolveY2MeasurelandsLessonTask,
} from "../data/activities/year2Measurelands/registry";

// Level 2 Measurelands lessons, many runs each: every choice offers its answer
// once, and an intro never says a count that differs from the count pictured.
const RUNS = 40;
const TASKS_PER_LESSON = 24;
const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

type Task = {
  kind: string;
  scene: string;
  prompt: string;
  speakText?: string;
  options?: Array<string | number | { id: string; label: string }>;
  correctAnswer?: string | number;
  correctOption?: string;
  correctOptionId?: string;
  teachingItems?: Array<{ label: string; cubes?: number; cups?: number }>;
  teachingPaths?: Array<{ objectLabel?: string; length: number }>;
};

const optionKey = (option: NonNullable<Task["options"]>[number]) =>
  typeof option === "object" ? option.id : String(option);

// "The apple is three cubes." -> the count said for each pictured object.
function spokenCounts(speakText: string, labels: string[]) {
  const counts = new Map<string, number>();
  for (const label of labels) {
    const match = new RegExp(`\\bthe ${label} (?:is|holds) (\\d+|${NUMBER_WORDS.join("|")})\\b`, "i").exec(speakText);
    if (match) {
      const spoken = match[1]!.toLowerCase();
      counts.set(label, /^\d+$/.test(spoken) ? Number(spoken) : NUMBER_WORDS.indexOf(spoken));
    }
  }
  return counts;
}

let tasks = 0;
let introsChecked = 0;
for (let run = 0; run < RUNS; run += 1) {
  resetY2MeasurelandsLessonSessionState();
  for (let week = 1; week <= 8; week += 1) {
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      const lessonId = `y2-measurement-w${week}-l${lesson}`;
      for (let index = 0; index < TASKS_PER_LESSON; index += 1) {
        const difficulty = (["easy", "medium", "hard"] as const)[index % 3]!;
        const task = resolveY2MeasurelandsLessonTask(lessonId, difficulty) as Task | null;
        assert(task, `${lessonId} did not build a task.`);
        tasks += 1;
        const where = `${lessonId} ${task.kind}:${task.scene} "${task.prompt}"`;
        assert.doesNotMatch(`${task.prompt} ${task.speakText ?? ""}`, /NaN|undefined|null/, `${where} shows a broken value.`);

        if (task.options?.length) {
          const keys = task.options.map(optionKey);
          assert.equal(new Set(keys).size, keys.length, `${where} repeats an option.`);
          const answer = task.correctOptionId ?? task.correctOption ?? task.correctAnswer;
          if (answer !== undefined) assert(keys.includes(String(answer)), `${where} does not offer its answer.`);
        }

        const pictured = [
          ...(task.teachingItems ?? []).map((item) => [item.label.toLowerCase(), item.cubes ?? item.cups] as const),
          ...(task.teachingPaths ?? []).map((path) => [(path.objectLabel ?? "").toLowerCase(), path.length] as const),
        ].filter(([label, count]) => label && count !== undefined);
        if (task.scene === "intro" && task.speakText && pictured.length) {
          const said = spokenCounts(task.speakText, pictured.map(([label]) => label));
          for (const [label, count] of pictured) {
            if (!said.has(label)) continue;
            introsChecked += 1;
            assert.equal(said.get(label), count, `${where}: the narration says the ${label} is ${said.get(label)}, the picture shows ${count}.`);
          }
        }
      }
    }
  }
}

assert(introsChecked > 0, "No intro narration was checked.");
console.log(`Measurelands Level 2 lessons: ${tasks} generated tasks, options distinct and answered, ${introsChecked} intro counts match their pictures.`);
