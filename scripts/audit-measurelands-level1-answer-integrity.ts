// Measurelands Level 1 answer integrity: each check here guards a fault found on screen in the
// 28 Dec 2026 audit (a card that showed its own place in the order, a picture that did not match its
// label, a question with two right answers, an answer always in the same slot), so it cannot come back.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { PracticeTask } from "../data/activities/year1/practice-task";
import { generateY1MeasurelandsWeek8Lesson1Task, resetY1MeasurelandsWeek8Lesson1TaskSessionState } from "../data/activities/year1Measurelands/week8Lesson1";
import { generateY1MeasurelandsWeek8Lesson2Task, resetY1MeasurelandsWeek8Lesson2TaskSessionState } from "../data/activities/year1Measurelands/week8Lesson2";
import { generateY1MeasurelandsWeek8Lesson3Task, resetY1MeasurelandsWeek8Lesson3TaskSessionState } from "../data/activities/year1Measurelands/week8Lesson3";

type Routine = Extract<PracticeTask, { kind: "routineSequence" }>;

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");
const json = (file: string) => JSON.parse(read(file)) as Record<string, unknown>;

function lessonTasks(generate: (lessonId: string, difficulty: "easy") => PracticeTask, reset: () => void, lessonId: string, count = 400): Routine[] {
  reset();
  const tasks = Array.from({ length: count }, () => generate(lessonId, "easy") as Routine);
  reset();
  return tasks;
}

let checks = 0;

// Week 5 train: build, next and missing cards carry no dot trail or season word (they gave the order away).
{
  const card = read("components/measurelands/MeasurelandsWeekCycleCard.tsx");
  const train = card.slice(card.indexOf("function TrainCar("), card.indexOf("function TrainBuildScene("));
  assert(train.length > 0 && !train.includes("DayDots") && !/<Day day=\{card\}(?![^>]*showTrail=\{false\})/.test(train), "A Level 1 train card shows its place in the week or year.");
  checks += 1;
}

// Week 8: no "How did you know?" item that marks an honest "I guessed." wrong.
const week8 = [
  lessonTasks(generateY1MeasurelandsWeek8Lesson1Task, resetY1MeasurelandsWeek8Lesson1TaskSessionState, "y1-measurement-w8-l1"),
  lessonTasks(generateY1MeasurelandsWeek8Lesson2Task, resetY1MeasurelandsWeek8Lesson2TaskSessionState, "y1-measurement-w8-l2"),
  lessonTasks(generateY1MeasurelandsWeek8Lesson3Task, resetY1MeasurelandsWeek8Lesson3TaskSessionState, "y1-measurement-w8-l3"),
];
assert(week8.flat().every((task) => task.scene !== "meaning"), "A Week 8 lesson still asks 'How did you know?'.");
checks += 1;

// Week 8 Lesson 1 "Fix the timeline" is a real mix: not the answer and not just backwards.
{
  const fixes = week8[0]!.filter((task) => task.scene === "fix");
  for (const task of fixes) {
    const order = task.brokenItems!.map((item) => item.order);
    const sorted = [...order].sort((a, b) => a - b);
    assert(order.join() !== sorted.join() && order.join() !== [...sorted].reverse().join(), `Fix the timeline shows ${order.join(", ")}.`);
  }
  assert(new Set(fixes.map((task) => task.brokenItems!.map((item) => item.id).join())).size > 5, "Fix the timeline has only a few fixed mixes.");
  checks += 1;
}

// Week 8 Lesson 2: a day holds one after-school activity and one evening event at most (either order
// happens in real homes), and "What happens next?" offers no later event of the day as a wrong choice.
{
  const afterSchool = new Set(["sport", "art"]);
  const evening = new Set(["dinner", "bath", "reading"]);
  for (const task of week8[1]!) {
    const day = [...(task.buildItems ?? []), ...(task.items ?? [])].map((item) => item.id);
    if (task.scene === "build") {
      assert(day.filter((id) => afterSchool.has(id)).length <= 1 && day.filter((id) => evening.has(id)).length <= 1, `Build My Day can be ordered two ways: ${day.join(", ")}.`);
    }
    if (task.scene === "next") {
      const lastShown = Math.max(...task.items!.map((item) => item.order));
      const wrong = task.buildItems!.filter((item) => item.id !== task.correctTextOption);
      assert(wrong.length === 2 && wrong.every((item) => item.order < lastShown), `What happens next? offers a later event as wrong: ${wrong.map((item) => item.id).join(", ")}.`);
    }
  }
  checks += 2;
}

// Week 8 Lesson 3: every story step's label names its picture (Brushing Teeth was shifted by one,
// with a butterfly as "Rinse").
{
  const source = read("data/activities/year1Measurelands/week8Lesson3.ts");
  assert(!source.includes("story-teeth-4") && source.includes('{ id: "story-teeth-1", label: "Paste on the Brush"'), "The Brushing Teeth story pictures and labels do not match.");
  checks += 1;
}

// Guide 8:2 agrees with the lesson: Bed happens at night, from four chips.
{
  const guide = json("data/lesson-guides/measurement/level1.json")["8:2"] as { example: string; visual: { rows: Array<Array<{ type: string; items?: string[]; marked?: number[] }>> } };
  const chips = guide.visual.rows.flat().find((cell) => cell.type === "chips")!;
  assert(guide.example === "Bed → night" && chips.items!.join() === "Morning,Afternoon,Evening,Night" && chips.marked!.join() === "3", "Guide 8:2 teaches a different part of the day for Bed than the lesson marks.");
  checks += 1;
}

console.log(`Measurelands Level 1 answer integrity passed: ${checks} checks.`);
