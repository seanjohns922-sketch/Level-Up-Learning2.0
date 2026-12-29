// Starpath Level 1 answer integrity: each check here guards a fault found on screen in the 28 Dec
// 2026 audit (a quiz question that could not be failed, was decided by luck, gave its answer away
// or had two right answers), so it cannot come back.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { PracticeTask } from "../data/activities/year1/practice-task";
import { routeDebugTask } from "../data/activities/starpath/level1/route-tasks";
import { computeHunts, getHuntScene } from "../data/activities/starpath/level1/shape-hunt-scenes";
import { listWorldObjects } from "../data/activities/starpath/level1/world-objects";
import { reclassifyTask, ruleTask } from "../data/activities/starpath/level1/week2Lessons";
import { LEVEL_ONE_LESSON_CONTENT } from "../data/activities/starpath/level1";
import { createRandomRealmLessonGenerator } from "../data/activities/realm-lesson-blueprint";
import {
  buildLevelOneWeek1QuizBank,
  buildLevelOneWeek2QuizBank,
  buildLevelOneWeek3QuizBank,
  buildLevelOneWeek4QuizBank,
  buildLevelOneWeek5QuizBank,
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

// Week 3 quiz: the lessons' two forms in every block, whole-picture hunts (every kind of shape in
// the picture) and counting hunts (one shape, count hidden, typed), with no hunt asked twice
// (29 Dec re-check: the quiz had become fifteen single-shape hunts with the tally showing).
{
  const hunts = only(buildLevelOneWeek3QuizBank(), "starpathShapeHunt");
  const keys = hunts.map((task) => `${task.sceneId}:${task.hunts.map((hunt) => hunt.shape).join("+")}:${task.askCount ? "count" : "find"}`);
  assert.equal(new Set(keys).size, 15, `Week 3 quiz repeats a hunt: ${keys.join(", ")}.`);
  for (let lesson = 0; lesson < 3; lesson += 1) {
    const block = hunts.slice(lesson * 5, lesson * 5 + 5);
    const whole = block.filter((task) => !task.askCount && task.hunts.length === computeHunts(getHuntScene(task.sceneId)).length);
    const counting = block.filter((task) => task.askCount && task.hunts.length === 1);
    assert(whole.length >= 2, `Week 3 quiz Lesson ${lesson + 1} has ${whole.length} whole-picture hunts; the lessons are mostly whole-picture hunts.`);
    assert(counting.length >= 1, `Week 3 quiz Lesson ${lesson + 1} never asks the child to type a count.`);
    assert.equal(whole.length + counting.length, 5, `Week 3 quiz Lesson ${lesson + 1} has a hunt in neither lesson form.`);
  }
  checks += 1;
}

// Squares look square and rectangles look long, in hunt scenes and Week 4 objects, so the sensible
// answer is the marked one.
{
  const ratio = (w: number, h: number) => Math.max(w, h) / Math.min(w, h);
  for (const id of ["robot", "rocket", "sailboat", "truck", "house", "castle", "train"]) {
    for (const piece of getHuntScene(id).pieces) {
      if (piece.shape === "square") assert.equal(piece.w, piece.h, `${id} ${piece.id} is called a square but is ${piece.w} by ${piece.h}.`);
      if (piece.shape === "rectangle") assert(ratio(piece.w, piece.h) >= 1.3, `${id} ${piece.id} is called a rectangle but looks square (${piece.w} by ${piece.h}).`);
    }
  }
  for (const object of listWorldObjects()) {
    const main = object.pieces[0]!;
    if (object.shape === "square") assert.equal(main.w, main.h, `The ${object.label} is called a square but is ${main.w} by ${main.h}.`);
    if (object.shape === "rectangle") assert(ratio(main.w, main.h) >= 1.3, `The ${object.label} is called a rectangle but looks square.`);
  }
  assert.notEqual(listWorldObjects().find((object) => object.id === "flag")?.label, "flag", "The triangle pennant is called a flag, which children know as a rectangle.");
  checks += 2;
}

// Week 1 and 2 choices: answers move between slots, wrong sorting rules are about shapes, the close
// partner is always offered in clue questions, and no one-shape "family" is shown.
{
  const slotOf = (task: PracticeTask & { options: Array<{ id: string }>; correctOptionId: string }) => task.options.findIndex((option) => option.id === task.correctOptionId);
  type Choice = PracticeTask & { options: Array<{ id: string; label?: string; shape?: string }>; correctOptionId: string };
  const week1 = buildLevelOneWeek1QuizBank() as Choice[];
  for (const [from, label] of [[0, "Q1-5"], [5, "Q6-10"], [10, "Q11-15"]] as const) {
    assert(new Set(week1.slice(from, from + 5).map(slotOf)).size > 1, `Week 1 quiz ${label} answers all sit in one slot.`);
  }
  assert(new Set(week1.slice(5, 10).map((task) => task.correctOptionId)).size > 1, "Week 1 quiz Q6-10 are all 'The shape'.");
  const close: Record<string, string> = { circle: "oval", oval: "circle", square: "rectangle", rectangle: "square" };
  for (const task of week1.slice(10, 15)) {
    const answer = task.options.find((option) => option.id === task.correctOptionId)!.shape!;
    if (close[answer]) assert(task.options.some((option) => option.shape === close[answer]), `Week 1 clue question for ${answer} leaves out the ${close[answer]}.`);
  }
  const sorting = [...(buildLevelOneWeek2QuizBank() as Choice[]), ...Array.from({ length: 8 }, (_, round) => ruleTask(round, round) as Choice), ...Array.from({ length: 8 }, (_, round) => reclassifyTask(round, round) as Choice)];
  const nonsense = /smell|taste|loud|quiet|sweet|salty|how old/i;
  assert(sorting.every((task) => task.options.every((option) => !nonsense.test(option.label ?? ""))), "A Week 2 sorting question offers a rule that is not about shapes.");
  for (const tasks of [sorting.slice(5, 10), sorting.slice(10, 15), sorting.slice(15, 23), sorting.slice(23)]) {
    assert(new Set(tasks.map(slotOf)).size > 1, "Week 2 rule or reclassify answers all sit in one slot.");
  }
  assert(Array.from({ length: 8 }, (_, round) => ruleTask(round, round)).every((task) => task.kind === "starpathShapeClassify" && task.specimens.length > 1), "A Week 2 rule 'family' has only one shape.");
  checks += 4;
}

// Week 4 Q6-10 and Week 5 Q11-15 compare questions mix "same" and "different".
{
  type Choice = PracticeTask & { options: Array<{ id: string }>; correctOptionId: string };
  const objects = (buildLevelOneWeek4QuizBank() as Choice[]).slice(5, 10).map((task) => task.correctOptionId);
  const shapes = buildLevelOneWeek5QuizBank().slice(10, 15) as Choice[];
  assert(objects.filter((answer) => answer === "same").length <= 3 && objects.includes("different"), `Week 4 quiz Q6-10 answers are ${objects.join(", ")}.`);
  assert(new Set(shapes.map((task) => task.correctOptionId)).size === 2 && new Set(shapes.map((task) => task.options.findIndex((option) => option.id === task.correctOptionId))).size > 1, "Week 5 quiz Q11-15 always has the same answer or slot.");
  checks += 2;
}

// Lessons: 60 questions in a row never show the same item twice running (colours and choice order
// aside), and Week 1 Lesson 1's first three questions are three different shapes.
const lessonDraws = (lessonId: string, count: number) => {
  const next = createRandomRealmLessonGenerator(LEVEL_ONE_LESSON_CONTENT[lessonId]!.createTaskSet());
  next();
  return Array.from({ length: count }, () => next());
};
{
  const look = (task: PracticeTask) => JSON.stringify(task, (key, value: unknown) => {
    if (key === "colour" || key === "target") return undefined;
    if (typeof value === "string") return value.replace(/-\d+(?=-|$)/g, "");
    if (Array.isArray(value) && value.every((entry) => entry && typeof entry === "object" && "id" in entry)) return [...value].sort((a, b) => String(a.id).localeCompare(String(b.id)));
    return value;
  });
  for (const lessonId of Object.keys(LEVEL_ONE_LESSON_CONTENT)) {
    const draws = lessonDraws(lessonId, 60).map(look);
    const repeat = draws.findIndex((item, index) => index > 0 && item === draws[index - 1]);
    assert.equal(repeat, -1, `${lessonId} shows the same item twice in a row (questions ${repeat} and ${repeat + 1}).`);
  }
  for (let run = 0; run < 20; run += 1) {
    const shapes = lessonDraws("y1-space-w1-l1", 3).map((task) => (task as Task<"starpathShapeDisguise">).shape);
    assert.equal(new Set(shapes).size, 3, `Week 1 Lesson 1 opens with ${shapes.join(", ")}.`);
  }
  checks += 2;
}

// Warm-ups teach their lesson: no lesson outside Weeks 1 and 6 opens with another week's cards, Week 4
// shows everyday objects, and every card set has a tip for each card.
{
  const warmUp = (lessonId: string) => LEVEL_ONE_LESSON_CONTENT[lessonId]!.createTaskSet().teaching() as Task<"starpathShapeIntro">;
  for (const lessonId of Object.keys(LEVEL_ONE_LESSON_CONTENT)) {
    const intro = warmUp(lessonId);
    const week = Number(/-w(\d+)-/.exec(lessonId)![1]);
    if (week === 4) assert.equal(intro.variant, "objects", `${lessonId} warm-up does not show everyday objects.`);
    else if (week !== 1 && !(week === 6 || (week === 8 && lessonId !== "y1-space-w8-l1"))) assert(intro.cards?.length, `${lessonId} warm-up shows another lesson's cards.`);
    for (const card of intro.cards ?? []) assert(card.tip.trim() && (card.shapes?.length || card.arrows?.length), `${lessonId} card "${card.title}" has nothing to show.`);
  }
  checks += 1;
}

// Choices move between slots in lessons, and "which way" answers do not walk a fixed cycle.
{
  type Choice = PracticeTask & { options: Array<{ id: string; direction?: string }>; correctOptionId: string };
  const slots = (lessonId: string, kind: PracticeTask["kind"]) => lessonDraws(lessonId, 45).filter((task) => task.kind === kind).map((task) => (task as Choice).options.findIndex((option) => option.id === (task as Choice).correctOptionId));
  for (const [lessonId, kind] of [["y1-space-w1-l1", "starpathShapeDisguise"], ["y1-space-w1-l2", "starpathShapeFaceOff"], ["y1-space-w1-l3", "starpathMysteryShape"], ["y1-space-w4-l2", "starpathObjectCompare"], ["y1-space-w5-l3", "starpathShapeWorkshop"]] as const) {
    assert(new Set(slots(lessonId, kind)).size > 1, `${lessonId} keeps its answer in one slot.`);
  }
  const directions = lessonDraws("y1-space-w8-l3", 45).filter((task) => task.kind === "starpathDirectionChoice").map((task) => (task as Choice).options.find((option) => option.id === (task as Choice).correctOptionId)!.direction);
  assert(directions.some((direction, index) => index >= 4 && direction !== directions[index - 4]), `Week 8 Lesson 3 direction answers repeat every four: ${directions.join(", ")}.`);
  // Week 1 Lesson 2 "Shape Face-Off" (29 Dec, Sean): a shape keeps its outline whatever its colour,
  // size or turn, so "What stayed the same?" is always the outline of the same shape recoloured,
  // resized and turned, and "What is different?" is always the close shape. The quiz uses the same
  // forms, turning the shape as the lesson does.
  type FaceOff = Extract<PracticeTask, { kind: "starpathShapeFaceOff" }>;
  const faceOffs = [
    ...lessonDraws("y1-space-w1-l2", 45).filter((task): task is FaceOff => task.kind === "starpathShapeFaceOff"),
    ...only(buildLevelOneWeek1QuizBank(), "starpathShapeFaceOff"),
  ];
  for (const task of faceOffs.filter((item) => item.mode === "similarity")) {
    assert(task.correctOptionId === "outline" && task.right.shape === task.left.shape && task.right.colour !== task.left.colour && task.right.scale !== task.left.scale && task.right.rotation !== task.left.rotation, `Week 1 "What stayed the same?" must keep the outline under a new colour, size and turn (${task.left.shape}).`);
  }
  for (const task of faceOffs.filter((item) => item.mode === "difference")) {
    assert(task.correctOptionId === "shape" && task.right.shape !== task.left.shape && task.right.colour === task.left.colour && task.right.scale === task.left.scale, `Week 1 "What is different?" must change only the shape (${task.left.shape}).`);
  }
  const quizFaceOffs = only(buildLevelOneWeek1QuizBank(), "starpathShapeFaceOff");
  assert(["similarity", "difference"].every((mode) => quizFaceOffs.some((task) => task.mode === mode)), "Week 1 Lesson 2 quiz does not ask both what stayed the same and what is different.");
  checks += 3;
}

// Week 1 labels and clues: only a shape with a look-alike gets a wrong name (its look-alike's), and
// no clue is true of every shape.
{
  const tasks = lessonDraws("y1-space-w1-l3", 60) as Array<Task<"starpathMysteryShape">>;
  for (const task of tasks.filter((item) => item.mode === "label-repair")) {
    const wrong = task.options.find((option) => option.id === task.correctOptionId)!;
    const partner: Record<string, string> = { circle: "Oval", oval: "Circle", square: "Rectangle", rectangle: "Square" };
    assert.equal(wrong.label, partner[wrong.shape], `A ${wrong.shape} is wrongly labelled "${wrong.label}", not as its look-alike.`);
  }
  assert(tasks.every((task) => task.clues.every((clue) => !/can be turned/i.test(clue))), "A Week 1 clue ('I can be turned') is true of every shape.");
  checks += 2;
}

// Week 3: each lesson has a counting hunt (one shape, count hidden, typed at the end); small hunt
// pieces get a bigger tap target; pieces are keyboard buttons.
{
  for (const lessonId of ["y1-space-w3-l1", "y1-space-w3-l2", "y1-space-w3-l3"]) {
    const counting = (lessonDraws(lessonId, 12) as Array<Task<"starpathShapeHunt">>).filter((task) => task.askCount);
    assert(counting.length > 0 && counting.every((task) => task.hunts.length === 1), `${lessonId} has no counting hunt.`);
  }
  const card = read("components/starpath/StarpathShapeHuntCard.tsx");
  assert(/const MIN_TARGET = 8;/.test(card) && card.includes("data-hit-target"), "Small hunt pieces have no enlarged tap target.");
  assert(card.includes('role="button"') && card.includes("onKeyDown={onKeyDown}") && !card.includes('role="img"'), "Hunt pieces cannot be reached by keyboard.");
  assert(/hideCount \? null : <div/.test(card), "A counting hunt shows its count.");
  checks += 3;
}

// Week 5: guided construction goes either way round, one activity uses the open quiz grid, and Level 1
// stars are keyboard buttons.
{
  const tasks = lessonDraws("y1-space-w5-l1", 12) as Array<Task<"starpathShapeWorkshop">>;
  assert(tasks.some((task) => task.freeGrid) && tasks.filter((task) => !task.freeGrid).every((task) => task.eitherDirection), "Week 5 Lesson 1 lacks the open grid or one-way-only construction.");
  const workshops = [...tasks, ...lessonDraws("y1-space-w5-l2", 6), ...only(buildLevelOneWeek5QuizBank(), "starpathShapeWorkshop").filter((task) => task.mode !== "compare")] as Array<Task<"starpathShapeWorkshop">>;
  assert(workshops.every((task) => task.mode === "compare" || task.keyboardPoints), "A Level 1 construction star cannot be reached by keyboard.");
  checks += 2;
}

// Weeks 6 and 7 quizzes test what each lesson taught: missions are solvable within the step limit
// (any checkpoint order, around every asteroid), and a broken route never leaves the grid.
{
  const solvable = (task: Task<"starpathRouteBuild">) => {
    const key = (cell: { r: number; c: number }) => `${cell.r}:${cell.c}`;
    const blocked = new Set((task.blocked ?? []).map(key));
    const checkpoints = (task.checkpoints ?? []).map(key);
    const all = (1 << checkpoints.length) - 1;
    const seen = new Set<string>();
    let frontier = [{ cell: task.start, mask: 0 }];
    for (let step = 0; step <= task.maxSteps; step += 1) {
      if (frontier.some(({ cell, mask }) => mask === all && cell.r === task.goal.r && cell.c === task.goal.c)) return true;
      frontier = frontier.flatMap(({ cell, mask }) => Object.values(MOVE).map((move) => ({ r: cell.r + move.r, c: cell.c + move.c }))
        .filter((next) => next.r >= 0 && next.c >= 0 && next.r < task.rows && next.c < task.cols && !blocked.has(key(next)))
        .map((next) => ({ cell: next, mask: mask | (checkpoints.includes(key(next)) ? 1 << checkpoints.indexOf(key(next)) : 0) }))
        .filter(({ cell, mask }) => !seen.has(`${key(cell)}/${mask}`) && seen.add(`${key(cell)}/${mask}`)));
    }
    return false;
  };
  for (const task of only([...buildLevelOneWeek6QuizBank(), ...buildLevelOneWeek7QuizBank()], "starpathRouteBuild")) {
    assert(solvable(task), `Quiz route ${task.target} cannot be completed within ${task.maxSteps} moves.`);
  }
  const debugs = [...only(buildLevelOneWeek7QuizBank(), "starpathRouteDebug"), ...Array.from({ length: 8 }, (_, round) => routeDebugTask(round, round + 1)), ...Array.from({ length: 8 }, (_, round) => routeDebugTask(round, round + 1, "rover", "wide"))] as Array<Task<"starpathRouteDebug">>;
  for (const task of debugs) {
    let cell = task.start;
    for (const step of task.steps) {
      cell = { r: cell.r + MOVE[step.direction as Direction].r, c: cell.c + MOVE[step.direction as Direction].c };
      assert(cell.r >= 0 && cell.c >= 0 && cell.r < task.rows && cell.c < task.cols, `Broken route ${task.target} sends the rover off the grid.`);
    }
  }
  checks += 2;
}

// The route builder puts the moves and Run beside the grid on wide screens (iPad landscape).
{
  assert(read("components/starpath/StarpathLevelOnePathCards.tsx").includes("lg:grid lg:grid-cols-[minmax(0,1fr)_20rem]"), "On an iPad the Run button sits below the route grid.");
  checks += 1;
}

console.log(`Starpath Level 1 answer integrity passed: ${checks} checks.`);
