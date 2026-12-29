// Ground Measurelands lessons and weekly quizzes, sampled across many seeds: every comparison has one
// clear answer, orders and "what comes next" sequences are unambiguous, and the balance scale never sits
// level for two different objects.
import assert from "node:assert/strict";
import fs from "node:fs";
import type { PracticeTask } from "../data/activities/year1/practice-task";
import { resolvePrepMeasurelandsLessonTask } from "../data/activities/prepMeasurelands/registry";
import { WEEK2_MASS_OBJECTS } from "../data/activities/prepMeasurelands/week2MassObjects";
import { ACTIVITY_BY_ID, WEEK6_ACTIVITIES, WEEK6_TIMES } from "../data/activities/prepMeasurelands/week6TimesOfDay";
import { buildMeasurelandsWeek1QuizTasks } from "../data/activities/prepMeasurelands/week1Quiz";
import { buildMeasurelandsWeek2QuizTasks } from "../data/activities/prepMeasurelands/week2Quiz";
import { buildMeasurelandsWeek3QuizTasks } from "../data/activities/prepMeasurelands/week3Quiz";
import { buildMeasurelandsWeek4QuizTasks } from "../data/activities/prepMeasurelands/week4Quiz";
import { buildMeasurelandsWeek5QuizTasks } from "../data/activities/prepMeasurelands/week5Quiz";
import { buildMeasurelandsWeek6QuizTasks } from "../data/activities/prepMeasurelands/week6Quiz";
import { buildMeasurelandsWeek7QuizTasks } from "../data/activities/prepMeasurelands/week7Quiz";
import { buildMeasurelandsWeek8QuizTasks } from "../data/activities/prepMeasurelands/week8Quiz";
import { groundAnswer } from "../lib/ground-answer";
import { containerWater } from "../lib/measurelands-level1-hands-on";
import { POUR_PAIRS, POUR_SAME_ID, pourOutcome } from "../data/activities/prepMeasurelands/pour";
import { showMeWhy } from "../lib/show-me-why";
import { CALENDAR_SPOTS, WEEK_DAYS, balanceTilt, dayTrailOnOptions, daysTrainStop, usesDaysTrain, usesMeasureStage, weekTrainWrittenDays } from "../lib/measurelands-ground-scenes";

type Compare = Extract<PracticeTask, { kind: "measurementCompare" }>;
type Balance = Extract<PracticeTask, { kind: "balanceScale" }>;
type Item = Balance["leftItems"][number];
const SAMPLES = 1500;
const QUIZZES = [
  buildMeasurelandsWeek1QuizTasks, buildMeasurelandsWeek2QuizTasks, buildMeasurelandsWeek3QuizTasks, buildMeasurelandsWeek4QuizTasks,
  buildMeasurelandsWeek5QuizTasks, buildMeasurelandsWeek6QuizTasks, buildMeasurelandsWeek7QuizTasks, buildMeasurelandsWeek8QuizTasks,
];
const weight = (items: Item[]) => items.reduce((sum, item) => sum + item.weight, 0);
const value = (object: Compare["objects"][number], fill?: boolean) => (fill ? object.waterLevel ?? 0 : object.compareValue);
const MAX_MODES = new Set(["longer", "taller", "longest", "heavier", "heaviest"]);

// Money is only ever shown as real Australian coins and notes, so no drawn coin may be weighed.
assert(!Object.values(WEEK2_MASS_OBJECTS).some((thing) => /coin|note|money/i.test(`${thing.id} ${thing.label} ${thing.imageSrc}`)), "A Week 2 object is a drawn coin or note.");
const weights = Object.values(WEEK2_MASS_OBJECTS).map((thing) => thing.weight);
assert.equal(new Set(weights).size, weights.length, "Two Week 2 objects share a weight, so a scale could balance two different objects.");

// "Put both on and see": with both on, the scale tips to the truly heavier side; with one on, toward it.
assert.equal(balanceTilt(3, 8) > 0, true, "The scale does not tip toward a heavier right pan.");
assert.equal(balanceTilt(8, 3) < 0, true, "The scale does not tip toward a heavier left pan.");
assert(balanceTilt(5, null) < 0 && balanceTilt(null, 5) > 0, "A scale with one object on does not tip toward it.");

assert.equal(new Set(WEEK_DAYS.map((day) => day.colour)).size, 7, "Two days share a colour.");

// AC9MFM02 names lunchtime and the frozen test orders Morning, Lunchtime, Afternoon: Week 6 teaches the same parts, in order.
assert.deepEqual(WEEK6_TIMES.map((time) => time.label), ["Morning", "Lunchtime", "Afternoon", "Evening", "Night"], "Week 6 parts of the day are missing lunchtime or out of order.");
assert(WEEK6_TIMES.every((time, index) => time.partIndex === index), "A Week 6 part of the day is out of place.");
assert.equal(ACTIVITY_BY_ID.lunch?.timeId, "lunchtime", "Eating lunch is not taught as lunchtime.");
assert(WEEK6_TIMES.every((time) => WEEK6_ACTIVITIES.some((activity) => activity.timeId === time.id)), "A Week 6 part of the day has no activity to match.");
const compareCardSource = fs.readFileSync(new URL("../components/measurelands/MeasurelandsCompareTaskCard.tsx", import.meta.url), "utf8");
assert.match(compareCardSource, /lunchtime: \{ icon:/, "The sun slider has no lunchtime stop.");
// The intro header names the speaker its badge and speech name ("Professor Gauge says..."), never a second character.
assert.match(compareCardSource, /\{introSpeaker\(task\.badgeLabel\)\}/, "The intro header does not name the speaker from its badge.");

/** Hands-on scenes: every comparison the lesson asks is one its scene can act out truthfully. */
function checkScene(task: Compare, label: string) {
  const axis = task.objects[0]?.axis;
  // A lit dot on the week trail may only repeat what the label says, never answer an order, next-day or weekend question.
  if (axis === "day" && dayTrailOnOptions(task)) {
    assert(task.scene === "trio" && !/after|before|order|weekday|weekend|school/i.test(task.prompt), `${label} lights the answer's dot on the week trail.`);
  }
  if (task.scene === "pair" && axis && axis !== "timeofday") assert(usesMeasureStage(task), `${label} is a ${axis} pair but does not use the put-both-on scene.`);
  if (usesMeasureStage(task)) {
    assert(task.objects.every((object) => object.compareValue > 0), `${label} has an object with no size to measure.`);
    if (axis === "mass" && task.objects.length === 2) {
      const [left, right] = task.objects;
      const heavier = balanceTilt(left!.compareValue, right!.compareValue) > 0 ? right! : left!;
      const wantsHeavier = !/light/i.test(task.prompt);
      assert.equal(heavier.id === task.correctOptionId, wantsHeavier, `${label}: the scale tips to ${heavier.label} but the answer is ${task.objects.find((o) => o.id === task.correctOptionId)?.label}.`);
    }
  }
  if ((axis === "day" || axis === "calendar") && (task.scene === "pair" || task.scene === "trio")) {
    assert(usesDaysTrain(task), `${label} is a days question but does not use the days train.`);
    if (axis === "calendar") {
      assert(task.objects.every((object) => (CALENDAR_SPOTS as readonly string[]).includes(object.label)), `${label} has a day the calendar train cannot carry.`);
    } else {
      // The train puts each card by its compareValue, so the value must be that day's place in the week.
      for (const object of task.objects) assert.equal(WEEK_DAYS[object.compareValue]?.name, object.label, `${label}: ${object.label} would ride in the wrong carriage.`);
      const stop = daysTrainStop(task.prompt);
      const answer = task.objects.find((object) => object.id === task.correctOptionId)!;
      if (stop) assert.equal(answer.compareValue >= 5, stop === "weekend", `${label} marks ${answer.label} as a ${stop} day.`);
    }
  }
}

let checks = 0;
function check(task: PracticeTask, label: string) {
  if (task.kind === "measurementCompare" && task.scene !== "intro") checkScene(task, label);
  if (task.kind === "measurementCompare" && task.scene === "intro" && /Professor Gauge says/.test(task.speakText ?? "")) {
    assert.equal(task.badgeLabel, "Professor Gauge", `${label}: Professor Gauge speaks but the badge names someone else.`);
  }
  if (task.kind === "measurementCompare" && task.scene !== "intro") {
    const objects = task.objects;
    assert.equal(new Set(objects.map((object) => object.id)).size, objects.length, `${label} repeats an object id.`);
    const values = objects.map((object) => value(object, task.fillState));
    const correct = objects.find((object) => object.id === task.correctOptionId);
    if ((task.scene === "pair" || task.scene === "trio") && task.targetMode && correct && /^(Which|Tap|Find) /.test(task.prompt) && !/same|different/i.test(task.prompt)) {
      const wantsMax = MAX_MODES.has(task.targetMode) && !/short|light|less/i.test(task.prompt);
      const extreme = wantsMax ? Math.max(...values) : Math.min(...values);
      assert.equal(value(correct, task.fillState), extreme, `${label} marks a non-extreme object correct.`);
      assert.equal(values.filter((entry) => entry === extreme).length, 1, `${label} has two objects tied for the answer.`);
    }
    // Show me why must name the answer the way the question asks: a shorter answer is never "longer".
    const why = (task.scene === "pair" || task.scene === "trio") ? showMeWhy(task).say ?? "" : "";
    const spoken = /\bis (longer|longest|taller|tallest|heavier|heaviest|shorter|shortest|lighter|lightest)\b/i.exec(why)?.[1]?.toLowerCase();
    if (spoken) {
      const wantsSmall = /short|light|less|least|different/i.test(task.prompt) && correct && value(correct, task.fillState) === Math.min(...values);
      assert.equal(/short|light/.test(spoken), Boolean(wantsSmall), `${label}: Show me why says the answer is ${spoken} ("${why}").`);
    }
    // A short time is 3 or less and a long time more than 3, as the Week 4 sort teaches: a wrong choice may not also fit.
    if (task.scene === "trio" && objects[0]?.axis === "duration" && correct && /\b(short|long) time\b/i.test(task.prompt)) {
      const long = /\blong time\b/i.test(task.prompt);
      for (const other of objects.filter((object) => object.id !== correct.id)) {
        assert(long ? other.compareValue <= 3 : other.compareValue > 3, `${label}: ${other.label} also takes a ${long ? "long" : "short"} time, so two answers are right.`);
      }
    }
    // How long something takes is never told with speed words: a movie is not slow, it takes a long time.
    if (objects[0]?.axis === "duration") {
      assert(!/\b(quick or slow|slow)\b/i.test(`${task.prompt} ${task.speakText ?? ""} ${(task.bins ?? []).map((bin) => bin.label).join(" ")}`), `${label} uses quick or slow for how long something takes.`);
      if (task.scene === "sort") assert.equal(task.correctOptionId, objects[0].compareValue <= 3 ? "short" : "long", `${label} sorts ${objects[0].label} into the wrong time.`);
    }
    if (task.scene === "order" && task.orderedIds) {
      const ordered = task.orderedIds.map((id) => value(objects.find((object) => object.id === id)!, task.fillState));
      const rising = ordered.every((entry, index) => index === 0 || entry > ordered[index - 1]!);
      const falling = ordered.every((entry, index) => index === 0 || entry < ordered[index - 1]!);
      assert(rising || falling, `${label} expects one order for objects that tie: ${ordered.join(", ")}.`);
    }
    if (task.scene === "sequence" && task.sequencePrefix && correct) {
      const prefix = task.sequencePrefix.map((object) => value(object, task.fillState));
      const last = prefix[prefix.length - 1]!;
      const continues = (entry: number) => (last > prefix[0]! ? entry > last : entry < last);
      assert(continues(value(correct, task.fillState)), `${label} answer does not continue the sequence.`);
      const alsoContinue = objects.filter((object) => object.id !== correct.id && continues(value(object, task.fillState)));
      assert.equal(alsoContinue.length, 0, `${label} has another option that also continues the sequence: ${alsoContinue.map((object) => object.label).join(", ")}.`);
      assert.equal(objects.length, 3, `${label} offers ${objects.length} choices, not 3.`);
    }
    if (task.scene === "sort" && task.bins?.some((bin) => bin.id === "heavy") && objects[0]?.axis === "mass") {
      const weight = objects[0].compareValue;
      assert(task.correctOptionId === "heavy" ? weight >= 10 : weight <= 4, `${label}: ${objects[0].label} is not clearly ${task.correctOptionId}.`);
    }
    if (task.scene === "sort" && task.bins) {
      const answer = task.bins.find((bin) => bin.id === task.correctOptionId)?.label.toLowerCase();
      assert(!objects.some((object) => object.label.toLowerCase() === answer), `${label} names the answer on the card being sorted ("${answer}").`);
    }
    if (task.scene === "order" && task.orderLabels?.includes("First")) {
      assert(!objects.some((object) => object.axis === "duration"), `${label} asks what happens first but is marked by how long things take.`);
    }
  }
  if (task.kind === "balanceScale" && !task.demo) {
    if (task.scales) {
      const balanced = task.scales.filter((scale) => weight(scale.left) === weight(scale.right));
      assert.deepEqual(balanced.map((scale) => scale.id), [task.correctScaleId], `${label} shows ${balanced.length} balanced scales.`);
    } else if (!task.judge && !task.fixActions && task.supply.mode === "shelf") {
      const need = weight(task.target === "right" ? task.leftItems : task.rightItems) - weight(task.target === "right" ? task.rightItems : task.leftItems);
      const fits = task.supply.items.filter((item) => item.weight === need);
      assert.equal(fits.length, 1, `${label} has ${fits.length} shelf objects that balance the scale.`);
    }
  }
  if (!(task.kind === "measurementCompare" && task.scene === "intro") && !(task.kind === "balanceScale" && task.demo) && !(task.kind === "measurePath" && task.scene === "intro")) {
    assert(groundAnswer(task), `${label} has no wrong-answer explanation.`);
  }
  checks += 1;
}

for (let week = 1; week <= 8; week += 1) {
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    for (let sample = 0; sample < SAMPLES; sample += 1) {
      const task = resolvePrepMeasurelandsLessonTask(`y0-measurement-w${week}-l${lesson}`, sample % 2 ? "easy" : "hard");
      assert(task, `Week ${week} Lesson ${lesson} has no generator.`);
      check(task, `Week ${week} Lesson ${lesson} ${task.kind}: ${"prompt" in task ? task.prompt : ""}`);
    }
  }
  const signature = (task: PracticeTask) => {
    const t = task as unknown as { prompt?: string; objects?: Array<{ label: string; imageSrc?: string; compareValue: number; waterLevel?: number }>; paths?: Array<{ length: number }> };
    const objects = (t.objects ?? []).map((object) => `${object.label}:${object.imageSrc ?? ""}:${object.compareValue}:${object.waterLevel ?? ""}`).sort();
    return `${t.prompt}|${objects.join(",")}|${(t.paths ?? []).map((path) => path.length).sort().join(",")}`;
  };
  const quizSignatures = QUIZZES[week - 1]!().filter((task) => "objects" in task || "paths" in task).map(signature);
  assert.equal(new Set(quizSignatures).size, quizSignatures.length, `Week ${week} quiz asks the same question twice.`);
  // The same cards with the same answer, however the question is worded, is the same question.
  for (let sample = 0; sample < 40; sample += 1) {
    const picks = QUIZZES[week - 1]!().flatMap((task) => {
      const t = task as unknown as { scene?: string; objects?: Array<{ id: string; label: string; compareValue: number }>; correctOptionId?: string; scales?: Array<{ id: string; left: Item[]; right: Item[] }>; correctScaleId?: string };
      if (t.scene === "trio" || t.scene === "pair") {
        const card = (object: { label: string; compareValue: number }) => `${object.label}:${object.compareValue}`;
        const answer = t.objects!.find((object) => object.id === t.correctOptionId);
        return [`${t.objects!.map(card).sort().join(",")}>${answer ? card(answer) : ""}`];
      }
      if (t.scales) return [`scales>${t.scales.map((scale) => weight(scale.left) === weight(scale.right) ? "same" : "different").sort().join(",")}`];
      return [];
    });
    const repeat = picks.find((pick, index) => picks.indexOf(pick) !== index);
    assert(!repeat, `Week ${week} quiz asks about the same cards with the same answer twice: ${repeat}.`);
  }
  for (let sample = 0; sample < 40; sample += 1) {
    QUIZZES[week - 1]!().forEach((task, index) => check(task, `Week ${week} quiz Q${index + 1} ${task.kind}: ${"prompt" in task ? task.prompt : ""}`));
  }
}

// "Which comes next?" wrong choices vary: across a lesson they are not always the two smallest shown items.
for (const lessonId of ["y0-measurement-w1-l2", "y0-measurement-w2-l2", "y0-measurement-w3-l2"]) {
  const wrongSizes = new Set<string>();
  for (let sample = 0; sample < 300; sample += 1) {
    const task = resolvePrepMeasurelandsLessonTask(lessonId, "hard")!;
    if (task.kind !== "measurementCompare" || task.scene !== "sequence") continue;
    const shown = (task.sequencePrefix ?? []).map((object) => object.compareValue);
    const wrong = task.objects.filter((object) => object.id !== task.correctOptionId).map((object) => shown.indexOf(object.compareValue)).sort();
    wrongSizes.add(wrong.join(","));
  }
  assert(wrongSizes.size > 1, `${lessonId} "Which comes next?" always offers the same wrong sizes.`);
}

// AC9MFM01 "explain how they know": Week 1 and Week 2 Lesson 1 each ask how we can tell (line up one
// end; the heavier side goes down), and the Week 2 question puts a smaller heavy object against a bigger light one.
for (const [lessonId, check] of [
  ["y0-measurement-w1-l1", (task: PracticeTask) => task.kind === "measurementCompare" && task.badgeLabel === "How Do You Know?" && task.correctOptionId === "line-up" && task.bins?.length === 3],
  ["y0-measurement-w2-l1", (task: PracticeTask) => task.kind === "balanceScale" && task.badgeLabel === "How Do You Know?" && task.correctFixId === "down"
    && weight(task.leftItems) !== weight(task.rightItems) && new RegExp(`the ${(weight(task.leftItems) > weight(task.rightItems) ? task.leftItems : task.rightItems)[0]!.label.toLowerCase()} is heavier`).test(task.prompt)],
] as const) {
  let asked = 0;
  for (let sample = 0; sample < 40; sample += 1) {
    const task = resolvePrepMeasurelandsLessonTask(lessonId, "hard")!;
    if ("badgeLabel" in task && task.badgeLabel === "How Do You Know?") { assert(check(task), `${lessonId} has a broken "How do you know?" question.`); asked += 1; }
  }
  assert(asked > 0, `${lessonId} never asks how we know.`);
}

// Week 7 today / yesterday / tomorrow: every question names its day, the answer follows from the day
// names (never from a starred or arrowed picture), and each lesson and quiz has five different kinds.
{
  const DAY_NAMES = WEEK_DAYS.map((day) => day.name as string);
  const named = (text: string) => DAY_NAMES.filter((name) => new RegExp(`\\b${name}\\b`).test(text));
  const gap = (from: string, to: string) => (DAY_NAMES.indexOf(to) - DAY_NAMES.indexOf(from) + 7) % 7;
  const checkWeek7 = (task: PracticeTask, label: string) => {
    if (task.kind !== "measurementCompare" || task.scene === "intro") return;
    assert(task.objects.every((object) => !object.imageSrc?.includes("calendar-3d")), `${label} still shows a starred or arrowed calendar picture.`);
    if (task.badgeLabel === "Build My Day") return;
    const today = /^Today is (\w+day)\./.exec(task.prompt)?.[1];
    assert(today ? DAY_NAMES.includes(today) : /school day|weekend day/.test(task.prompt), `${label} does not name its day.`);
    const answer = task.objects.find((object) => object.id === task.correctOptionId);
    const card = task.objects[0]!;
    if (!today) return;
    if (task.bins?.some((bin) => bin.id === "another-day")) assert.equal(task.correctOptionId === "today", card.label === today, `${label} sorts ${card.label} wrongly.`);
    if (task.bins?.some((bin) => bin.id === "yesterday")) assert.equal(task.correctOptionId, gap(today, card.label) === 6 ? "yesterday" : "tomorrow", `${label} sorts ${card.label} to the wrong side.`);
    if (/yesterday\?$/.test(task.prompt)) assert.equal(gap(today, answer!.label), 6, `${label}: ${answer!.label} was not yesterday.`);
    if (/tomorrow\?$/.test(task.prompt) && task.scene === "trio") assert.equal(gap(today, answer!.label), 1, `${label}: ${answer!.label} is not tomorrow.`);
    if (/Put today on the train/.test(task.prompt)) assert.equal(answer!.label, today, `${label} does not put ${today} on the train.`);
    const flag = /Put the flag on (\w+day)\./.exec(task.prompt)?.[1];
    if (flag) assert.equal(answer!.label, gap(today, flag) === 6 ? "Yesterday" : "Tomorrow", `${label} flags the wrong carriage for ${flag}.`);
    if (task.scene === "order") assert.deepEqual(task.orderedIds!.map((id) => task.objects.find((object) => object.id === id)!.label), [-1, 0, 1].map((offset) => DAY_NAMES[(DAY_NAMES.indexOf(today) + offset + 7) % 7]), `${label} orders the wrong three days.`);
    assert(named(task.prompt).length >= 1, `${label} names no day.`);
  };
  for (const lesson of [1, 2]) {
    const kinds = new Set<string>();
    for (let sample = 0; sample < 400; sample += 1) {
      const task = resolvePrepMeasurelandsLessonTask(`y0-measurement-w7-l${lesson}`, "hard")!;
      checkWeek7(task, `Week 7 Lesson ${lesson}: ${"prompt" in task ? task.prompt : ""}`);
      if (task.kind === "measurementCompare" && task.scene !== "intro") kinds.add(task.badgeLabel ?? "");
    }
    assert.equal(kinds.size, 5, `Week 7 Lesson ${lesson} has ${kinds.size} kinds of question, not 5: ${[...kinds].join(", ")}.`);
  }
  for (let sample = 0; sample < 40; sample += 1) {
    const quiz = buildMeasurelandsWeek7QuizTasks();
    quiz.slice(0, 10).forEach((task, index) => checkWeek7(task, `Week 7 quiz Q${index + 1}`));
    for (const part of [quiz.slice(0, 5), quiz.slice(5, 10)]) {
      assert.equal(new Set(part.map((task) => (task as Compare).badgeLabel)).size, 5, "A Week 7 quiz lesson part repeats a kind of question.");
    }
    const prompts = quiz.map((task) => (task as Compare).prompt);
    assert.equal(new Set(prompts).size, prompts.length, "The Week 7 quiz repeats a question.");
  }
}

// G3 (Sean, 29 Dec): Week 3 Lesson 1 pours one container into another (as the lesson plan and the frozen
// test's pouring item ask), each outcome happens, the answer follows the pour, and the quiz asks it too.
{
  const outcomes = new Set<string>();
  const checkPour = (task: Compare, label: string) => {
    const [from, into] = task.objects;
    assert(from && into && task.objects.length === 2, `${label} does not pour one container into another.`);
    for (const object of [from, into]) assert(containerWater(object.imageSrc ?? "", 1), `${label}: the ${object.label} has no water outline, so it cannot fill.`);
    const outcome = pourOutcome(from.compareValue, into.compareValue);
    const answer = { overflow: from.id, room: into.id, exact: POUR_SAME_ID }[outcome];
    assert.equal(task.correctOptionId, answer, `${label} marks an answer the pour does not show.`);
    outcomes.add(outcome);
  };
  for (const [from, into] of POUR_PAIRS) assert(from.id !== into.id, `A pour pours the ${from.label} into itself.`);
  for (let sample = 0; sample < 400; sample += 1) {
    const task = resolvePrepMeasurelandsLessonTask("y0-measurement-w3-l1", "hard")!;
    if (task.kind === "measurementCompare" && task.scene === "pour") checkPour(task, `Week 3 Lesson 1 pour ${sample}`);
  }
  assert.deepEqual([...outcomes].sort(), ["exact", "overflow", "room"], "Week 3 Lesson 1 never shows one of spill over, room left and just full.");
  const quizPours = buildMeasurelandsWeek3QuizTasks().filter((task): task is Compare => task.kind === "measurementCompare" && task.scene === "pour");
  assert.equal(quizPours.length, 1, "The Week 3 quiz does not ask the pouring question its lesson teaches.");
  quizPours.forEach((task) => checkPour(task, "Week 3 quiz pour"));
  const card = fs.readFileSync(new URL("../components/measurelands/MeasurelandsCompareTaskCard.tsx", import.meta.url), "utf8");
  assert(/<DragPiece label=\{`Pour the/.test(card) && card.includes('data-drop-target="pour-into"'), "The pour cannot be dragged onto the second container.");
}

// The week train with a gap (29 Dec, Sean): the days are written from Monday up to the day the question
// names, as guide 5:2's day strip does, and the carriages after it stay blank, so the answer is never
// the only day missing from a full week when a later day could be blanked.
{
  const trainSource = fs.readFileSync(new URL("../components/measurelands/MeasurelandsDaysTrain.tsx", import.meta.url), "utf8");
  assert.match(trainSource, /blank=\{!stop && !gap && !written\[index\]\}/, "The week train does not use weekTrainWrittenDays for its blank carriages.");
  const DAY_NAMES = WEEK_DAYS.map((day) => day.name as string);
  const thursday = weekTrainWrittenDays("What day comes after Thursday?", 4);
  assert.deepEqual(thursday, [true, true, true, true, false, false, false], "After Thursday: Monday to Thursday are written, Friday is the gap, the weekend is blank.");
  const wednesday = weekTrainWrittenDays("What day comes before Wednesday?", 1);
  assert.deepEqual(wednesday, [true, false, true, false, false, false, false], "Before Wednesday: Monday and Wednesday are written around the Tuesday gap.");
  for (const [index, name] of DAY_NAMES.entries()) {
    for (const gapIndex of [(index + 1) % 7, (index + 6) % 7]) {
      const written = weekTrainWrittenDays(`What day comes after ${name}?`, gapIndex);
      assert(!written[gapIndex] && written[0] === (gapIndex !== 0) && written.every((shown, at) => shown === (at !== gapIndex && at <= index)), `The week train for ${name} does not write Monday up to ${name}.`);
    }
  }
}

console.log(`Ground Measurelands generated lessons and quizzes: ${checks} sampled questions pass (ties, orders, sequences, balance scales).`);
