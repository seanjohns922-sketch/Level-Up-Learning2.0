// Measurelands Level 1 answer integrity: each check here guards a fault found on screen in the
// 28 Dec 2026 audit (a card that showed its own place in the order, a picture that did not match its
// label, a question with two right answers, an answer always in the same slot), so it cannot come back.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { PracticeTask } from "../data/activities/year1/practice-task";
import { buildY1MeasurelandsWeek1Lesson2QuizTasks } from "../data/activities/year1Measurelands/week1Lesson2";
import { buildY1MeasurelandsWeek1Lesson3QuizTasks } from "../data/activities/year1Measurelands/week1Lesson3";
import { buildY1MeasurelandsWeek2Lesson3QuizTasks } from "../data/activities/year1Measurelands/week2Lesson3";
import { buildY1MeasurelandsWeek3Lesson3QuizTasks, generateY1MeasurelandsWeek3Lesson3Task, resetY1MeasurelandsWeek3Lesson3TaskSessionState } from "../data/activities/year1Measurelands/week3Lesson3";
import { buildY1MeasurelandsWeek5Lesson1QuizTasks } from "../data/activities/year1Measurelands/week5Lesson1";
import { buildY1MeasurelandsWeek5Lesson2QuizTasks } from "../data/activities/year1Measurelands/week5Lesson2";
import { buildY1MeasurelandsWeek5Lesson3QuizTasks } from "../data/activities/year1Measurelands/week5Lesson3";
import { generateY1MeasurelandsWeek8Lesson1Task, resetY1MeasurelandsWeek8Lesson1TaskSessionState } from "../data/activities/year1Measurelands/week8Lesson1";
import { generateY1MeasurelandsWeek8Lesson2Task, resetY1MeasurelandsWeek8Lesson2TaskSessionState } from "../data/activities/year1Measurelands/week8Lesson2";
import { generateY1MeasurelandsWeek8Lesson3Task, resetY1MeasurelandsWeek8Lesson3TaskSessionState } from "../data/activities/year1Measurelands/week8Lesson3";

type Routine = Extract<PracticeTask, { kind: "routineSequence" }>;

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");
const json = (file: string) => JSON.parse(read(file)) as Record<string, unknown>;

function lessonTasks<T extends PracticeTask = Routine>(generate: (lessonId: string, difficulty: "easy") => PracticeTask, reset: () => void, lessonId: string, count = 400): T[] {
  reset();
  const tasks = Array.from({ length: count }, () => generate(lessonId, "easy") as T);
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
      // Nor one from the shown event's own slot: after Bath, Dinner could come next in some homes.
      const sameSlot = (a: string, b: string) => [afterSchool, evening].some((slot) => slot.has(a) && slot.has(b));
      const last = task.items![task.items!.length - 1]!.id;
      assert(wrong.every((item) => !sameSlot(last, item.id)), `What happens next? offers ${wrong.map((item) => item.id).join(", ")} after ${last}.`);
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

// Weekly quiz items whose answer sat in one slot (or one value) in every build now vary.
{
  const builds = 300;
  const varies = (label: string, pick: () => string | number | undefined) => {
    const seen = new Set(Array.from({ length: builds }, pick));
    assert(seen.size > 1, `${label} is the same in every quiz build (${[...seen].join(", ")}).`);
  };
  type Any = Record<string, unknown> & { paths?: Array<{ id: string }>; correctPathId?: string };
  const at = <T,>(list: T[], index: number) => list[index] as unknown as Any;
  // Week 1: Q9 equal measurement, Q12-14 diagnose slots.
  varies("Week 1 Q9 equal measurement slot", () => { const task = at(buildY1MeasurelandsWeek1Lesson2QuizTasks(), 3); return task.paths!.findIndex((path) => path.id === task.correctPathId); });
  for (const index of [1, 2, 3]) {
    varies(`Week 1 Q${10 + index + 1} diagnose slot`, () => { const task = at(buildY1MeasurelandsWeek1Lesson3QuizTasks(), index) as Any & { diagnoseOptions: string[]; flaw: string }; return task.diagnoseOptions.indexOf(task.flaw); });
  }
  // Week 2: Q12-14 fair or not.
  for (const index of [1, 2, 3]) varies(`Week 2 Q${10 + index + 1} fair answer`, () => String((at(buildY1MeasurelandsWeek2Lesson3QuizTasks(), index) as Any & { fair: boolean }).fair));
  // Week 3: Q15 'Why the same unit?' slot.
  varies("Week 3 Q15 answer slot", () => { const task = at(buildY1MeasurelandsWeek3Lesson3QuizTasks(), 4) as Any & { problemOptions: string[]; correctProblem: string }; return task.problemOptions.indexOf(task.correctProblem); });
  // Week 5: Q2 missing day, Q8-10 slots, Q11-14 months.
  varies("Week 5 Q2 missing day", () => (at(buildY1MeasurelandsWeek5Lesson1QuizTasks(), 1) as Any & { correctOptionId: string }).correctOptionId);
  for (const index of [2, 3, 4]) varies(`Week 5 Q${6 + index} answer slot`, () => { const task = at(buildY1MeasurelandsWeek5Lesson2QuizTasks(), index) as Any & { textOptions: string[]; correctTextOption: string }; return task.textOptions.indexOf(task.correctTextOption); });
  for (const index of [0, 1, 2]) varies(`Week 5 Q${11 + index} answer`, () => (at(buildY1MeasurelandsWeek5Lesson3QuizTasks(), index) as Any & { correctOptionId: string }).correctOptionId);
  varies("Week 5 Q14 year trail", () => (at(buildY1MeasurelandsWeek5Lesson3QuizTasks(), 3) as Any & { orderedIds: string[] }).orderedIds[0]);
  // Week 1 Q10 uses the curriculum's words for length.
  assert.equal((at(buildY1MeasurelandsWeek1Lesson2QuizTasks(), 4) as Any & { prompt: string }).prompt, "Which one is the longest?", "Week 1 Q10 asks which length is 'greatest'.");
  checks += 6;
}

// Week 3 Lesson 3 teaches its focus (the same unit makes a comparison fair), names the badge for its
// question, and never offers a bucket for measuring a big container.
{
  const tasks = lessonTasks<Extract<PracticeTask, { kind: "capacityMeasure" }>>(generateY1MeasurelandsWeek3Lesson3Task, resetY1MeasurelandsWeek3Lesson3TaskSessionState, "y1-measurement-w3-l3", 60);
  assert(tasks.some((task) => task.scene === "fairChoose") && tasks.some((task) => task.scene === "fairJudge"), "Week 3 Lesson 3 never practises fair comparisons with the same unit.");
  assert(tasks.every((task) => task.badgeLabel !== "Which Takes Longer?" && !(task.sensibleUnits ?? []).some((unit) => unit.id === "bucket")), "Week 3 Lesson 3 still shows 'Which Takes Longer?' or a Bucket Unit.");
  const guide = json("data/lesson-guides/measurement/level1.json")["3:3"] as { example: string };
  assert(!/bucket/i.test(guide.example), "Guide 3:3 teaches 'Bathtub → bucket', which the lesson calls too large.");
  checks += 3;
}

// Week 2 Lesson 3: unfair cube sets mix clearly small and clearly big cubes.
assert(/const MIXED_SIZES = \[16, 36\];/.test(read("data/activities/year1Measurelands/week2Lesson3.ts")), "Week 2 unfair cubes are too close in size to see on an old iPad.");
checks += 1;

console.log(`Measurelands Level 1 answer integrity passed: ${checks} checks.`);
