// Starpath Level 1 answer integrity: each check here guards a fault found on screen in the 28 Dec
// 2026 audit (a quiz question that could not be failed, was decided by luck, gave its answer away
// or had two right answers), so it cannot come back.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { PracticeTask } from "../data/activities/year1/practice-task";
import { routeDebugTask } from "../data/activities/starpath/level1/route-tasks";
import {
  buildLevelOneWeek4QuizBank,
  buildLevelOneWeek6QuizBank,
  buildLevelOneWeek7QuizBank,
} from "../data/activities/starpath/level1/quizTasks";

type Task<K extends PracticeTask["kind"]> = Extract<PracticeTask, { kind: K }>;
type Direction = "up" | "down" | "left" | "right";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");
const only = <K extends PracticeTask["kind"]>(tasks: PracticeTask[], kind: K) => tasks.filter((task): task is Task<K> => task.kind === kind);
const MOVE: Record<Direction, { r: number; c: number }> = { up: { r: -1, c: 0 }, down: { r: 1, c: 0 }, left: { r: 0, c: -1 }, right: { r: 0, c: 1 } };

let checks = 0;

// Find the Error: exactly one step can be changed to bring the rover to the goal, and it is the one
// marked wrong (a second fixable step would be a right answer marked wrong).
{
  const debugTasks = [
    ...Array.from({ length: 6 }, (_, round) => routeDebugTask(round, round + 1)),
    ...Array.from({ length: 8 }, (_, round) => routeDebugTask(round, round + 1, "rover", "wide")),
    ...only(buildLevelOneWeek7QuizBank(), "starpathRouteDebug"),
  ].filter((task): task is Task<"starpathRouteDebug"> => task.kind === "starpathRouteDebug");
  for (const task of debugTasks) {
    const reaches = (directions: Direction[]) => {
      const end = directions.reduce((cell, direction) => ({ r: cell.r + MOVE[direction].r, c: cell.c + MOVE[direction].c }), task.start);
      return end.r === task.goal.r && end.c === task.goal.c;
    };
    const fixable = task.steps.filter((step, index) =>
      (Object.keys(MOVE) as Direction[]).some((direction) => direction !== step.direction && reaches(task.steps.map((other, at) => (at === index ? direction : other.direction))))
    );
    assert.deepEqual(fixable.map((step) => step.id), [task.wrongStepId], `Route debug ${task.target} can be fixed at ${fixable.map((step) => step.id).join(", ") || "no step"}.`);
  }
  checks += 1;
}

// Week 4 quiz shape match: every card is face up (a face-down memory game is scored on the first
// flip's luck), and no two match questions use the same objects.
{
  const matches = only(buildLevelOneWeek4QuizBank(), "starpathObjectMatch");
  assert(matches.every((task) => task.mode === "open"), "A Week 4 quiz shape match starts face down.");
  const sets = matches.map((task) => task.objects.map((object) => object.objectId).sort().join(","));
  assert.equal(new Set(sets).size, sets.length, "Two Week 4 quiz shape matches use the same objects.");
  checks += 2;
}

// Weekly quiz routes are run once: a failed run is recorded, not retried until it works.
{
  const builds = only([...buildLevelOneWeek6QuizBank(), ...buildLevelOneWeek7QuizBank()], "starpathRouteBuild");
  assert(builds.every((task) => task.singleAttempt === true), "A Week 6 or 7 quiz route can be re-run until it works.");
  // The goal drawn on the board is the one the mission rule names.
  for (const task of builds.filter((build) => build.missionRule)) {
    assert(task.missionRule!.includes(`reach the ${task.goal.object}`), `Mission ${task.target} says "${task.missionRule}" but draws a ${task.goal.object}.`);
  }
  checks += 2;
}

// Hunt and spotter cards record a wrong tap in a weekly quiz instead of always scoring right.
{
  const renderer = read("components/TaskRenderer.tsx");
  for (const card of ["StarpathShapeHuntCard", "StarpathObjectSpotterCard"]) {
    assert(new RegExp(`<${card}[^>]*onWrong=\\{onW\\}[^>]*assessmentMode=\\{assessmentMode\\}`).test(renderer), `${card} never reports a wrong answer in a weekly quiz.`);
  }
  checks += 1;
}

// Week 1 disguise cards: with the name hidden, no option speaker says it; the turned shape never
// covers the Turn button.
{
  const cards = read("components/starpath/StarpathLevelOneShapeCards.tsx");
  assert(/\{showLabel \? \(\s*<OptionReadAloudButton/.test(cards), "Hidden-name shape options still say their name aloud.");
  assert(cards.includes("pointer-events-none mx-auto flex h-40 w-48"), "The turned shape can cover the 'Turn the scanner' button.");
  checks += 2;
}

console.log(`Starpath Level 1 answer integrity passed: ${checks} checks.`);
