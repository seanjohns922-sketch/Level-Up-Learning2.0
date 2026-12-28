// Level 1 Number Nexus answer integrity: each check here guards a fault found on screen in the
// 28 Dec 2026 audit (a question whose answer was already shown, could be skipped, or always sat
// in the same place), so it cannot come back.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Difficulty, PracticeTask } from "../data/activities/year1/practice-task";
import { genY1W1L3_NumberLadder } from "../data/activities/year1/week1";
import { generateWeek9Task } from "../data/activities/year1/week9";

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
  checks += 1;
}

console.log(`Level 1 Number Nexus answer integrity passed: ${checks} checks.`);
