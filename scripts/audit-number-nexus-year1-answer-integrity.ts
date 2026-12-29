// Level 1 Number Nexus answer integrity: each check here guards a fault found on screen in the
// 28 Dec 2026 audit (a question whose answer was already shown, could be skipped, or always sat
// in the same place), so it cannot come back.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Difficulty, PracticeTask } from "../data/activities/year1/practice-task";
import { genY1W1L3_NumberLadder } from "../data/activities/year1/week1";
import { generateWeek4Task } from "../data/activities/year1/week4";
import { generateWeek5Task } from "../data/activities/year1/week5";
import { generateWeek8Task } from "../data/activities/year1/week8";
import { generateWeek9Task } from "../data/activities/year1/week9";
import { makeQuestion, sprintOptions } from "../data/activities/year1/week12-sprint";
import { partitionTwoWaysCards, pickPartitionTarget } from "../data/activities/year1/partition-two-ways";
import { buildYear1NumberNexusWeeklyQuiz, type Year1NumberNexusQuizQuestion } from "../data/quizzes/year1NumberNexus";

const DIFFICULTIES: readonly Difficulty[] = ["easy", "medium", "hard"];
const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

function sample<K extends PracticeTask["kind"]>(generate: (difficulty: Difficulty) => PracticeTask, kind: K, count = 600): Array<Extract<PracticeTask, { kind: K }>> {
  const found: Array<Extract<PracticeTask, { kind: K }>> = [];
  for (const difficulty of DIFFICULTIES) {
    for (let index = 0; index < count; index += 1) {
      const task = generate(difficulty);
      if (task.kind === kind) found.push(task as Extract<PracticeTask, { kind: K }>);
    }
  }
  assert(found.length > 0, `No ${kind} task was generated.`);
  return found;
}

let checks = 0;

// Week 1 Lesson 3: the ladder always has somewhere to climb ("Climb from 0 to 0" froze the lesson).
{
  const ladders = sample((d) => genY1W1L3_NumberLadder(d), "numberLadder", 2000);
  for (const task of ladders) {
    assert(task.target !== task.start && task.target >= task.min && task.target <= task.max, `Number ladder climbs from ${task.start} to ${task.target} on ${task.min}-${task.max}.`);
  }
  checks += 1;
}

// Week 4: Lesson 2 "Skip count by 2s, 5s and 10s" only groups in 2s, 5s and 10s, and no counting
// card writes its answer before the child answers (the last running total, the pile, or the
// counters left to bundle).
{
  const groups = sample((d) => generateWeek4Task("y1-w4-l2", undefined, d), "groupCountVisual");
  assert(groups.every((task) => [2, 5, 10].includes(task.perGroup)), "Week 4 Lesson 2 groups by a number it does not teach.");
  assert(read("components/level1/hands-on/TouchGroupsCount.tsx").includes("hideFinalTotal"), "Touch-to-count groups write the answer beside the last row.");
  assert(read("components/week10/ArrayBuilder.tsx").includes("showPileCount={false} hideFinalTotal"), "The Week 10 array builder writes its total as the pile or the last row.");
  assert(!read("components/week4/GroupingEstimate.tsx").includes("left to bundle"), "Week 4 bundling shows how many counters there are before they are counted.");
  checks += 4;
}

// Week 8 Lesson 1 "What happened?": the After row is on screen, so the question is the change.
{
  const changes = sample((d) => generateWeek8Task("y1-w8-l1", d), "whatHappened");
  // Lesson 1 "Model additive situations" (29 Dec, Sean): the marked question is "Added or taken
  // away?", decided by comparing the rows, never a count already drawn or a change-unknown.
  assert(changes.every((task) => task.answerOp === (task.after > task.before ? "add" : "subtract")), "Week 8 'What happened?' is keyed against its rows.");
  assert(changes.some((task) => task.answerOp === "add") && changes.some((task) => task.answerOp === "subtract"), "Week 8 'What happened?' never mixes added and taken away.");
  const whatHappened = read("components/week8/WhatHappened.tsx");
  assert(!/TypedAnswerRow|How many (were|are)/.test(whatHappened), "Week 8 'What happened?' asks a count after the operation again.");
  checks += 1;
}

// Week 5 Lesson 3 "Make 10 fast!" bridges through 10, so 10 is never the answer.
{
  const make10 = sample((d) => generateWeek5Task("y1-w5-l3", undefined, d), "mentalAdd").filter((task) => task.strategy === "make10");
  assert(make10.length > 0 && make10.every((task) => task.answer > 10), "Week 5 Lesson 3 'Make 10 fast!' has 10 as its answer.");
  checks += 1;
}

// L1-1 (approved 30 Dec): every number answer is typed, so no Level 1 number lesson card offers number
// buttons; strategy and add-or-take-away choices stay buttons.
{
  const typedCards = ["week5/MentalAdd", "week6/SubtractMissingPart", "week6/SubtractBar", "week6/MentalSubtract", "week7/StorySolve", "week8/CompareBars", "week8/MoneyAddPrices", "week9/MissingGroupSize", "week10/TapGroupsSkipCount", "week10/BuildGroupsSkipCount", "week10/ArrayBuilder", "week10/BarGroupModel", "week10/MissingGroupCount", "week10/GroupStory", "week10/HowManyGroupsStory", "week10/TwoStepGrouping", "week12/StrategyChoice", "week4/GroupingEstimate", "week4/SkipCountNext", "level1/hands-on/TouchGroupsCount"];
  for (const card of typedCards) {
    const source = read(`components/${card}.tsx`);
    assert(source.includes("TypedAnswerRow") && !/options\.map|ChoiceRow/.test(source), `${card} gives a number answer by pressing a button again.`);
  }
  assert(read("components/CountObjects.tsx").includes("TypedAnswerRow"), "Week 1 'How many counters?' is pressed, not typed, again.");
  assert(/strategies\.map/.test(read("components/week12/StrategyChoice.tsx")) && /chooseOp\("add"\)/.test(read("components/week7/StorySolve.tsx")), "A strategy or add-or-take-away choice is no longer a button.");
  checks += typedCards.length + 2;
}

// Week 9 Lesson 2: equal sharing has nothing left over (remainders are Year 2+).
{
  for (const kind of ["groupBoxesInput", "groupBoxesTap"] as const) {
    assert(sample((d) => generateWeek9Task("y1-w9-l2", d), kind).every((task) => task.total % task.groups === 0), `Week 9 Lesson 2 ${kind} leaves counters over.`);
  }
  checks += 1;
}

// Week 5 Lesson 1 and Week 6 Lesson 1: the child builds the sum or acts out the take-away, then
// types the total or what is left; no live line works it out for them.
{
  assert(read("components/week5/AddDotsMatch.tsx").includes("askTotal"), "Week 5 'Add dots' shows '4 and 3 make 7' and never asks the total.");
  assert(read("components/week6/SubtractTakeAway.tsx").includes("askLeft"), "Week 6 'Take away' shows how many are left and never asks.");
  checks += 2;
}

// Week 9 Lesson 1: "Is this shared equally?" is sometimes fair and sometimes not, at every difficulty,
// and never one fixed share.
{
  const shares = sample((d) => generateWeek9Task("y1-w9-l1", d), "shareFair");
  for (const difficulty of DIFFICULTIES) {
    const own = shares.filter((task) => task.difficulty === difficulty);
    assert(own.some((task) => task.isFair) && own.some((task) => !task.isFair), `Week 9 Lesson 1 ${difficulty} shareFair is always ${own[0]?.isFair ? "fair" : "unfair"}.`);
  }
  for (const task of shares) {
    assert.equal(task.distribution.reduce((sum, n) => sum + n, 0), task.total, `shareFair ${task.distribution.join("/")} does not add to ${task.total}.`);
    assert.equal(task.isFair, task.distribution.every((n) => n === task.distribution[0]), `shareFair ${task.distribution.join("/")} is marked ${task.isFair ? "fair" : "unfair"}.`);
  }
  assert(new Set(shares.map((task) => task.distribution.join("/"))).size >= 8, "Week 9 Lesson 1 shareFair has too few different shares.");
  // Sharing by dragging or dealing only ends with "how many does each child get?", so the fair/unfair
  // buttons cannot be pressed before sharing.
  const card = read("components/level1/hands-on/ShareCards.tsx");
  assert(!card.includes("judgeWhenDone") && /TypedAnswerRow[^\n]*label="Each child gets"/.test(card), "The Week 9 share card can be judged before sharing, or never asks how many each child gets.");
  checks += 2;
}

// Week 12 Lesson 2 boosters draw from a seed, so a redraw keeps the question the child is working on.
{
  const revision = read("components/week12/TargetedRevision.tsx");
  const render = revision.slice(revision.indexOf("function renderBooster()"), revision.indexOf("  return (\n    <div"));
  assert(render.length > 0 && !render.includes("Math.random") && render.includes("seededDraws("), "Targeted Revision boosters are drawn afresh on every render.");
  // Subtraction boosters: the part taken away (or known) is drawn below the total, so no booster asks
  // a Level 1 child for 0 or a negative missing part (8 - 9).
  const subtraction = render.slice(render.indexOf('area === "Subtraction"'), render.indexOf("<SubtractMissingPart"));
  const draws = [...subtraction.matchAll(/const (\w+) = randInt\(draw, (\d+), ([^;]+)\);/g)].map((match) => ({ name: match[1]!, max: match[3]! }));
  assert(draws.length === 2 && draws[0]!.name === "total" && /^Math\.min\(\d+, total - 1\)$/.test(draws[1]!.max), `Targeted Revision subtraction can take away the whole total or more: ${JSON.stringify(draws)}`);
  checks += 2;
}

// Weekly quizzes (Week 11 has its own pattern bank).
{
  const quizWeeks = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
  const lessonOf = (week: number, lesson: number) => buildYear1NumberNexusWeeklyQuiz(week).filter((question) => question.lessonTag === lesson);
  const answerOf = (question: Year1NumberNexusQuizQuestion) => question.options![question.correctIndex!]!;
  // The answer's slot never walks a fixed cycle (4, 3, 2, 1) or stays put through a lesson's choices.
  for (const week of quizWeeks) {
    for (const lesson of [1, 2, 3]) {
      const choices = lessonOf(week, lesson).filter((question) => question.options && question.options.length >= 3);
      if (choices.length < 3) continue;
      const slots = choices.map((question) => question.correctIndex!);
      const size = choices[0]!.options!.length;
      const steps = new Set(slots.slice(1).map((slot, index) => (slot - slots[index]! + size) % size));
      assert(steps.size > 1, `Week ${week} Lesson ${lesson} quiz answers sit in slots ${slots.join(", ")}.`);
    }
  }
  // Listening and "greatest" items: the answer is not always the same size among its choices or
  // in the same place in the list.
  const rank = (question: Year1NumberNexusQuizQuestion) => [...question.options!].map(Number).sort((a, b) => a - b).indexOf(Number(answerOf(question)));
  for (const [week, lesson] of [[1, 1], [2, 1]] as const) {
    assert(new Set(lessonOf(week, lesson).map(rank)).size > 1, `Week ${week} Lesson ${lesson} audio answer is always the same size among its choices.`);
  }
  const greatestAt = lessonOf(2, 2).map((question) => {
    const listed = /greatest: (.+)\?$/.exec(question.prompt)![1]!.split(", ");
    return listed.indexOf(answerOf(question));
  });
  assert(new Set(greatestAt).size > 1, "Week 2 Lesson 2 always lists the greatest number in the same place.");
  // Number line: unit marks, numbers only at the ends and the middle, never at the marker.
  for (const question of lessonOf(2, 3)) {
    if (question.visual?.type !== "number_line") continue;
    const { min, max, marker, ticks, labels } = question.visual;
    assert(ticks.length === max - min + 1 && labels && !labels.includes(marker), `${question.id} number line cannot be read to the exact number, or labels the answer.`);
  }
  // "Which fact belongs?" items: every choice is a true equation, so being true does not give it away.
  const isTrue = (equation: string) => {
    const match = /^(\d+) ([+-]) (\d+) = (\d+)$/.exec(equation);
    return Boolean(match) && (match![2] === "+" ? Number(match![1]) + Number(match![3]) : Number(match![1]) - Number(match![3])) === Number(match![4]);
  };
  for (const question of lessonOf(8, 1)) {
    assert(question.options!.every(isTrue), `${question.id} has a false equation beside the answer: ${question.options!.join(" | ")}.`);
  }
  // Week 6 Lesson 3 (typed, L1-1): the known addition fact is given and the subtraction is typed from it.
  for (const question of lessonOf(6, 3)) {
    const match = /^(\d+) \+ (\d+) = (\d+)\. So (\d+) − (\d+) = __$/.exec(question.prompt);
    assert(question.kind === "typed" && match && isTrue(`${match[1]} + ${match[2]} = ${match[3]}`) && match[4] === match[3] && match[5] === match[1] && question.correctValue === match[2], `${question.id} does not derive the subtraction from its addition fact: "${question.prompt}".`);
  }
  // Week 8's diagrams are its own, not Week 6's again.
  const parts = (week: number) => lessonOf(week, 2).map((question) => (question.visual?.type === "part_whole" ? `${question.visual.whole}/${question.visual.knownPart}` : question.id));
  assert(!parts(8).some((item) => parts(6).includes(item)), "Week 8 Lesson 2 repeats a Week 6 part-whole diagram.");
  assert(new Set(lessonOf(8, 2).map((question) => question.correctValue)).size >= 4, "Week 8 Lesson 2 answers barely vary.");
  // Week 7 Lesson 1 "Choose operation for story problems" (guide 7:1: joining means add, leaving or
  // giving away means subtract): only join and take-away stories, both operations, not alternating.
  // Comparison, part-whole and equal-sharing stories are not taught in Week 7 (29 Dec re-check).
  const operations = lessonOf(7, 1).map(answerOf);
  assert(operations.every((operation) => operation === "addition" || operation === "subtraction"), `Week 7 Lesson 1 marks an operation it does not teach: ${operations.join(", ")}.`);
  assert(operations.includes("addition") && operations.includes("subtraction") && operations.some((operation, index) => index > 0 && operation === operations[index - 1]), `Week 7 Lesson 1 operations do not mix well: ${operations.join(", ")}.`);
  for (const question of lessonOf(7, 1)) {
    const joins = /\b(got|bought|found|joined)\b/.test(question.prompt);
    const takes = /\b(lost|ate|gave away)\b/.test(question.prompt);
    assert(joins !== takes, `${question.id} is not a join or take-away story: ${question.prompt}`);
    assert.equal(answerOf(question), joins ? "addition" : "subtraction", `${question.id} is keyed against its action: ${question.prompt}`);
    assert(!/how many more|shared|seats|and \d+ (big|small)/i.test(question.prompt), `${question.id} is a story type Week 7 does not teach: ${question.prompt}`);
  }
  const story = lessonOf(7, 2);
  // Week 7 Lesson 2 practises join and take-away stories, never "more than" comparisons (29 Dec re-check).
  for (const question of story) assert(!/more than/.test(question.prompt), `${question.id} is a comparison story Week 7 does not teach: ${question.prompt}`);
  assert(story.some((question) => /\b(more|wins)\b/.test(question.prompt)) && story.some((question) => /\b(used|taken|away)\b/.test(question.prompt)), "Week 7 Lesson 2 'Apply addition and subtraction' is one operation.");
  const answers = story.map((question) => Number(question.correctValue));
  assert(answers.some((answer, index) => index > 0 && answer < answers[index - 1]!), "Week 7 Lesson 2 answers count up in order.");
  // Money pictures show each price, never one note or coin worth the answer.
  for (const question of lessonOf(7, 3)) {
    if (question.visual?.type !== "money") continue;
    const answer = Number(question.correctValue);
    assert(question.visual.items.every((item) => item.value !== answer), `${question.id} shows a $${answer} note or coin, the answer.`);
  }
  checks += 9;
}

// Week 12 review sprint checks every Level 1 number topic, not only adding, taking away, sharing and
// grouping; every question has four different choices with the answer among them.
{
  const prompts = Array.from({ length: 11 }, (_, kind) => Array.from({ length: 40 }, () => makeQuestion(kind))).flat();
  for (const topic of [/tens and \d+ ones/, /comes (after|before) \d{3}/, /Count by (2|5|10)s/, /\$2 coins/, /What comes next in the pattern\?/]) {
    assert(prompts.some((question) => topic.test(question.prompt)), `The Week 12 sprint never asks ${topic}.`);
  }
  for (const question of prompts) {
    const options = sprintOptions(question);
    if (question.pattern) {
      // Patterns are shown with Week 11's tokens (29 Dec re-check: not "3, 5, 5, 3, 5, 5, __").
      const { shown, choices } = question.pattern;
      // The shortest repeat that the shown tokens follow, worked out again, gives the next token.
      const period = shown.findIndex((_, size) => size > 0 && size < shown.length && shown.every((token, index) => token === shown[index % size]));
      assert(period > 0 && choices[question.answer] === shown[shown.length % period], `Sprint pattern is keyed wrongly: ${shown.join(", ")}.`);
      assert(new Set(choices).size === choices.length && options.length === choices.length, `Sprint pattern repeats a choice: ${choices.join(", ")}.`);
      continue;
    }
    assert(options.length === 4 && new Set(options).size === 4 && options.includes(question.answer) && options.every((n) => n >= 0), `Sprint "${question.prompt}" offers ${options.join(", ")}.`);
  }
  // Week 3 practises tens and ones from 10 to 99 only.
  for (const question of prompts.filter((item) => /tens and \d+ ones/.test(item.prompt))) assert(question.answer >= 11 && question.answer <= 99, `Sprint asks ${question.prompt}, beyond Week 3's 10 to 99.`);
  assert(prompts.filter((question) => question.twoDollarCoins).every((question) => question.answer === question.twoDollarCoins! * 2), "A sprint coin question has the wrong total.");
  checks += 3;
}

// Week 3 "Split two ways": two different right splits (tens and ones, and one ten traded for ones),
// two near-miss wrong cards, and never a multiple of ten.
{
  for (let run = 0; run < 300; run += 1) {
    const target = pickPartitionTarget(20, 99);
    assert(target % 10 !== 0, `Split two ways asks to split ${target}.`);
    const { right, nearMisses } = partitionTwoWaysCards(target);
    assert(right.every((pair) => pair.a + pair.b === target && pair.a >= 10) && right[0]!.a !== right[1]!.a, `Split two ways for ${target} lacks two different right splits.`);
    assert(nearMisses.every((pair) => pair.a + pair.b !== target && Math.abs(pair.a + pair.b - target) <= 10), `Split two ways for ${target} has a random wrong card.`);
  }
  checks += 2;
}

console.log(`Level 1 Number Nexus answer integrity passed: ${checks} checks.`);
