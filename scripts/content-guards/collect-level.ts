// One level, in its own process (memory stays modest): draws every lesson and weekly quiz, reads
// each item's features, re-computes the answers it can, and writes a compact summary as JSON.
//   node <loader flags> scripts/content-guards/collect-level.ts <level> <out.json> <lessonSeeds> <quizBuilds> <sessionModule>
import fs from "node:fs";
import { LevelSources, installSeededRandom } from "@/scripts/content-guards/sources";
import { featuresOf, unwrap, type Features } from "@/scripts/content-guards/features";
import { quizHelpOf } from "@/scripts/content-guards/quiz-help";
import { recompute, type Recomputed } from "@/scripts/content-guards/recompute";
import type { Draw, Realm } from "@/scripts/content-guards/types";
import type { Axis, LevelSummary, LessonFeatures, QuizFeature, RecomputeGroup } from "@/scripts/content-guards/summary";

const [levelArg, out, lessonSeeds, quizBuilds, sessionModule] = process.argv.slice(2);
const level = Number(levelArg);
installSeededRandom();
// The generators log progress; keep the check's output readable.
console.info = () => {};
console.warn = () => {};

const lessons = new Map<string, LessonFeatures>();
const quizzes = new Map<string, QuizFeature>();
const recomputed = new Map<string, RecomputeGroup>();
const counts = { lessonItems: 0, quizItems: 0, recomputed: 0 };
const AXES = ["kind", "rep", "form"] as const;

const promptOf = (draw: Draw) => {
  const task = unwrap(draw.item);
  const prompt = [task.prompt, task.story, task.question, draw.item.prompt].find((value) => typeof value === "string" && value.trim());
  return String(prompt ?? "").replace(/\s+/g, " ").slice(0, 160);
};
const bump = (map: Record<string, number>, key: string) => { map[key] = (map[key] ?? 0) + 1; };

function addLesson(draw: Draw, features: Features) {
  const key = `${draw.realm}|${draw.week}|${draw.lesson}`;
  const entry = lessons.get(key) ?? { realm: draw.realm, week: draw.week, lesson: draw.lesson, lessonId: draw.lessonId, draws: 0, kind: {}, rep: {}, form: {}, examples: {} };
  entry.draws += 1;
  for (const axis of AXES) {
    bump(entry[axis], features[axis]);
    entry.examples[`${axis}|${features[axis]}`] ??= promptOf(draw);
  }
  lessons.set(key, entry);
}

function countQuiz(draw: Draw, axis: Axis, value: string, example: string) {
  const key = `${draw.realm}|${draw.week}|${draw.lesson}|${axis}|${value}`;
  const entry = quizzes.get(key) ?? { realm: draw.realm as Realm, week: draw.week, lesson: draw.lesson, axis, value, count: 0, slots: [], example };
  entry.count += 1;
  if (!entry.slots.includes(draw.slot)) entry.slots.push(draw.slot);
  quizzes.set(key, entry);
}

function addQuiz(draw: Draw, features: Features) {
  for (const axis of AXES) countQuiz(draw, axis, features[axis], promptOf(draw));
  // Help before answering: one entry per kind of help, with what the child sees as the example.
  for (const found of quizHelpOf(draw, unwrap(draw.item))) countQuiz(draw, "help", found.value, `${promptOf(draw)} — shows: ${found.text}`);
}

function addRecompute(draw: Draw, result: Recomputed) {
  counts.recomputed += 1;
  const key = `${draw.src}|${draw.realm}|${draw.week}|${draw.lesson}|${result.rule}`;
  const entry = recomputed.get(key) ?? { src: draw.src, realm: draw.realm, week: draw.week, lesson: draw.lesson, rule: result.rule, checked: 0, wrong: 0, examples: [] };
  entry.checked += 1;
  if (!result.ok) {
    entry.wrong += 1;
    if (entry.examples.length < 3) entry.examples.push({ prompt: promptOf(draw), shown: result.shown, marked: result.marked, expected: result.expected, slot: draw.slot });
  }
  recomputed.set(key, entry);
}

const sources = new LevelSources(level, { lessonSeeds: Number(lessonSeeds), quizBuilds: Number(quizBuilds), sessionModule: sessionModule! }, (draw) => {
  const features = featuresOf(draw);
  if (draw.src === "lesson") {
    counts.lessonItems += 1;
    addLesson(draw, features);
  } else {
    counts.quizItems += 1;
    addQuiz(draw, features);
  }
  for (const result of recompute(draw)) addRecompute(draw, result);
});
await sources.run();

const summary: LevelSummary = {
  level,
  counts,
  lessons: [...lessons.values()],
  quizzes: [...quizzes.values()],
  recompute: [...recomputed.values()],
  errors: sources.errors,
};
fs.writeFileSync(out!, JSON.stringify(summary));
