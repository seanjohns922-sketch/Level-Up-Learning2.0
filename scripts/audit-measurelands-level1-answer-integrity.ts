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

import { DURATION_ACTIVITIES, generateY1MeasurelandsWeek4Lesson1Task, resetY1MeasurelandsWeek4Lesson1TaskSessionState, buildY1MeasurelandsWeek4Lesson1QuizTasks } from "../data/activities/year1Measurelands/week4Lesson1";
import { buildY1MeasurelandsWeek4Lesson2QuizTasks } from "../data/activities/year1Measurelands/week4Lesson2";
import { buildY1MeasurelandsWeek4Lesson3QuizTasks } from "../data/activities/year1Measurelands/week4Lesson3";
import { MASS_OBJECTS } from "../data/activities/year1Measurelands/week2Lesson1";
import { generateY1MeasurelandsWeek2Lesson1Task, resetY1MeasurelandsWeek2Lesson1TaskSessionState } from "../data/activities/year1Measurelands/week2Lesson1";
import { generateY1MeasurelandsWeek2Lesson2Task, resetY1MeasurelandsWeek2Lesson2TaskSessionState } from "../data/activities/year1Measurelands/week2Lesson2";
import { generateY1MeasurelandsWeek2Lesson3Task, resetY1MeasurelandsWeek2Lesson3TaskSessionState } from "../data/activities/year1Measurelands/week2Lesson3";
import { CONTAINERS, generateY1MeasurelandsWeek3Lesson1Task, resetY1MeasurelandsWeek3Lesson1TaskSessionState } from "../data/activities/year1Measurelands/week3Lesson1";
import { generateY1MeasurelandsWeek3Lesson2Task, resetY1MeasurelandsWeek3Lesson2TaskSessionState } from "../data/activities/year1Measurelands/week3Lesson2";
import { buildY1MeasurelandsWeek6Lesson2QuizTasks } from "../data/activities/year1Measurelands/week6Lesson2";
import { buildY1MeasurelandsWeek6Lesson3QuizTasks } from "../data/activities/year1Measurelands/week6Lesson3";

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
assert(week8.flat().every((task) => !task.textOptions?.some((option) => /guess/i.test(option))), "A Week 8 lesson still offers 'I guessed.'.");
assert(week8[0]!.concat(week8[1]!).every((task) => task.scene !== "meaning"), "Week 8 Lessons 1 and 2 do not explain (their focus has no 'explain'), but one asks 'How did you know?'.");
// Week 8 Lesson 3 "Sequence Events": "place everyday events in a logical order and explain the
// sequence". It must keep an explain item about the story's own logic (29 Dec re-check), shown with
// the two story cards in order, and its answer must be the reason that step comes after the other.
const explain = week8[2]!.filter((task) => task.scene === "meaning");
assert(explain.length > 0, "Week 8 Lesson 3 never asks the child to explain the order.");
for (const task of explain) {
  const [before, after] = task.items ?? [];
  assert(before && after && before.order + 1 === after.order, `Week 8 Lesson 3 explain item does not show two steps in order: ${task.prompt}`);
  assert.equal(task.prompt, `Why does ${after.label} come after ${before.label}?`, "Week 8 Lesson 3 explain item asks about other cards than it shows.");
  assert(task.textOptions?.includes(task.correctTextOption!) && task.textOptions.length === 3, `Week 8 Lesson 3 explain item has no right answer among three: ${task.prompt}`);
}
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

// Story cards show the picture their step carries (29 Dec: a stale label-to-picture table in the
// routine card showed Rinse as a butterfly and Brush Teeth as rinsing after the steps were fixed).
assert(!/STORY_LABEL_IMAGE_OVERRIDES|"Rinse":|Rinse: "/.test(read("components/measurelands/MeasurelandsRoutineSequenceCard.tsx")), "The routine card overrides a story step's own picture by its label.");
checks += 1;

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

// Week 4 durations: no label names its own answer, each unit has more than one activity, a classify
// question's answer is not mostly "hour", and the quiz asks "which takes about an hour/day/week" only
// in Lesson 1's five.
{
  for (const activity of DURATION_ACTIVITIES) {
    for (const text of [activity.label, activity.phrase]) assert(!new RegExp(`\\b${activity.unit}\\b`, "i").test(text), `"${text}" names its own answer (${activity.unit}).`);
    // "Going to school" reads as the trip there (well under an hour), so a day-long answer has a rival.
    assert(!/^going to\b/i.test(activity.phrase), `"${activity.phrase}" can mean the trip, not the activity.`);
  }
  for (const unit of ["hour", "day", "week"]) assert(DURATION_ACTIVITIES.filter((activity) => activity.unit === unit).length >= 2, `Only one 'about a ${unit}' activity.`);
  const classify = lessonTasks<Extract<PracticeTask, { kind: "durationUnit" }>>(generateY1MeasurelandsWeek4Lesson1Task, resetY1MeasurelandsWeek4Lesson1TaskSessionState, "y1-measurement-w4-l1", 600).filter((task) => task.scene === "classify");
  const hourShare = classify.filter((task) => task.activity?.unit === "hour").length / classify.length;
  assert(hourShare < 0.45, `Week 4 'hour, day or week?' is 'hour' ${Math.round(hourShare * 100)}% of the time.`);
  const prompts = [...buildY1MeasurelandsWeek4Lesson2QuizTasks(), ...buildY1MeasurelandsWeek4Lesson3QuizTasks()].map((task) => ("prompt" in task ? task.prompt : ""));
  assert(prompts.every((prompt) => !/takes about|belongs in the (hour|day|week) group/.test(prompt)), "Week 4 quiz Lessons 2 and 3 repeat Lesson 1's 'which takes about' question.");
  // Week 4 Lesson 1 quiz: only the lesson's practice forms (29 Dec re-check: "Which activity takes
  // about an hour?" was never practised), with hour, day and week each the answer once.
  const practised = new Set(lessonTasks<Extract<PracticeTask, { kind: "durationUnit" }>>(generateY1MeasurelandsWeek4Lesson1Task, resetY1MeasurelandsWeek4Lesson1TaskSessionState, "y1-measurement-w4-l1", 60).filter((task) => task.scene !== "intro").map((task) => task.scene));
  for (let run = 0; run < 40; run += 1) {
    const quiz = buildY1MeasurelandsWeek4Lesson1QuizTasks() as Array<Extract<PracticeTask, { kind: "durationUnit" }>>;
    assert(quiz.every((task) => practised.has(task.scene) && !/Which activity takes/.test(task.prompt)), `Week 4 quiz Lesson 1 asks a form the lesson does not practise: ${quiz.map((task) => task.prompt).join(" | ")}`);
    assert.deepEqual(quiz.filter((task) => task.scene === "classify").map((task) => task.activity!.unit).sort(), ["day", "hour", "week"], "Week 4 quiz Lesson 1 does not ask hour, day and week once each.");
  }
  checks += 4;
}

// Weeks 2 and 3: an intro or fairness task gives an object the cube or cup count it has everywhere else.
{
  const cubes = new Map(MASS_OBJECTS.map((object) => [object.label, object.cubes]));
  const cups = new Map(CONTAINERS.map((container) => [container.label, container.cups]));
  type Intro = { scene: string; teachingItems?: Array<{ label: string; cubes?: number; cups?: number }> };
  const intros = [
    [generateY1MeasurelandsWeek2Lesson1Task, resetY1MeasurelandsWeek2Lesson1TaskSessionState, "y1-measurement-w2-l1"],
    [generateY1MeasurelandsWeek2Lesson2Task, resetY1MeasurelandsWeek2Lesson2TaskSessionState, "y1-measurement-w2-l2"],
    [generateY1MeasurelandsWeek2Lesson3Task, resetY1MeasurelandsWeek2Lesson3TaskSessionState, "y1-measurement-w2-l3"],
    [generateY1MeasurelandsWeek3Lesson1Task, resetY1MeasurelandsWeek3Lesson1TaskSessionState, "y1-measurement-w3-l1"],
    [generateY1MeasurelandsWeek3Lesson2Task, resetY1MeasurelandsWeek3Lesson2TaskSessionState, "y1-measurement-w3-l2"],
  ] as const;
  for (const [generate, reset, lessonId] of intros) {
    const intro = lessonTasks<PracticeTask & Intro>(generate, reset, lessonId, 1)[0]!;
    for (const item of intro.teachingItems ?? []) {
      if (item.cubes !== undefined) assert.equal(item.cubes, cubes.get(item.label), `${lessonId} intro gives the ${item.label} ${item.cubes} cubes.`);
      if (item.cups !== undefined) assert.equal(item.cups, cups.get(item.label), `${lessonId} intro gives the ${item.label} ${item.cups} cups.`);
    }
  }
  type Fair = { object?: { label: string; cubes: number } };
  for (const task of lessonTasks<PracticeTask & Fair>(generateY1MeasurelandsWeek2Lesson3Task, resetY1MeasurelandsWeek2Lesson3TaskSessionState, "y1-measurement-w2-l3", 200)) {
    if (task.object) assert.equal(task.object.cubes, cubes.get(task.object.label), `Week 2 Lesson 3 measures the ${task.object.label} at ${task.object.cubes} cubes.`);
  }
  const guides = json("data/lesson-guides/measurement/level1.json") as Record<string, { example: string }>;
  assert(guides["2:2"]!.example.includes(`Pumpkin ${cubes.get("Pumpkin")} cubes`) && guides["3:2"]!.example.includes(`Kettle ${cups.get("Kettle")} cups, mug ${cups.get("Mug")} cups`), "Guides 2:2 and 3:2 disagree with the lesson counts.");
  checks += 3;
}

// Week 4 intros name each activity and its duration as the activity list does (29 Dec re-check:
// Lesson 2 still said "School Day … lasts about a day" after it became "Going to School").
for (const file of ["week4Lesson1.ts", "week4Lesson2.ts"]) {
  // Comments may name the old labels; only quoted child-facing text counts.
  const source = read(`data/activities/year1Measurelands/${file}`).split("\n").filter((line) => !line.trim().startsWith("//")).join("\n");
  assert(!/School Day|School Holidays|Festival Week|lasts about a day/.test(source), `${file} still uses an old Week 4 activity name or duration.`);
}
checks += 1;

// Week 6 quiz: every item is in its lesson's own form (29 Dec re-check: "two weeks later" and
// "Which event happens between the other two?" are never practised), and no item repeats another.
{
  for (let run = 0; run < 40; run += 1) {
    const nav = buildY1MeasurelandsWeek6Lesson2QuizTasks() as Array<PracticeTask & { stepDays?: number; prompt: string }>;
    assert(nav.every((task) => task.stepDays === 1 || task.stepDays === 7), "Week 6 quiz asks a step Lesson 2 never practises (a day or a week).");
    assert.equal(new Set(nav.map((task) => task.prompt)).size, nav.length, `Week 6 quiz Lesson 2 repeats a question: ${nav.map((task) => task.prompt).join(" | ")}`);
    const events = buildY1MeasurelandsWeek6Lesson3QuizTasks() as Array<PracticeTask & { compareMode?: string; events?: unknown }>;
    assert(events.every((task) => task.compareMode === undefined || task.compareMode === "first" || task.compareMode === "last"), "Week 6 quiz asks a compare Lesson 3 never practises.");
    assert.equal(new Set(events.map((task) => JSON.stringify(task.events))).size, events.length, "Week 6 quiz Lesson 3 repeats a set of events.");
  }
  checks += 2;
}

// Week 8 Lesson 1 asks for the last event as well as the first; calendar badges sit under dates and
// the asked event is shown with its picture.
{
  const asks = new Set(lessonTasks(generateY1MeasurelandsWeek8Lesson1Task, resetY1MeasurelandsWeek8Lesson1TaskSessionState, "y1-measurement-w8-l1", 60).filter((task) => task.scene === "first").map((task) => task.ask ?? "first"));
  assert(asks.has("first") && asks.has("last"), "Week 8 Lesson 1 never asks 'What comes last?'.");
  for (const file of ["components/measurelands/MeasurelandsCalendarFindCard.tsx", "components/measurelands/MeasurelandsCalendarEventCard.tsx"]) {
    const card = read(file);
    assert(!card.includes("absolute -right-2 -top-2") && card.includes("<MeasurelandsEventChip"), `${file}: event badges cover the dates, or the asked event has no picture.`);
  }
  checks += 2;
}

console.log(`Measurelands Level 1 answer integrity passed: ${checks} checks.`);
