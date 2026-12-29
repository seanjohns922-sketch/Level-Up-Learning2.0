import assert from "node:assert/strict";
import { LEVEL_THREE_LESSON_CONTENT } from "../data/activities/starpath/level3/index";
import { getStarpathQuizTasks } from "../data/activities/starpath/ground/week1Quiz";
import { getPosttestForLevel } from "../data/assessments/api";
import { LEVEL3_STARPATH_INDEPENDENT_POSTTEST_ITEMS } from "../data/assessments/level3StarpathIndependentAssessments";
import { isPracticeTaskSafe } from "../lib/task-safety";
import { isStarpathMapCreationValid } from "../lib/starpath-map-create";
import { steerFirstMoveTask, steerHeadingTask } from "../data/activities/starpath/level3/mapSteer";
import { mapExplorerTask } from "../data/activities/starpath/level3/week4";

function solveCreate(task: Extract<ReturnType<(typeof LEVEL_THREE_LESSON_CONTENT)[string]["createTaskSet"]>["activities"][number] extends () => infer T ? T : never, { kind: "starpathMapCreate" }>) {
  const ids = task.landmarks.map((landmark) => landmark.id);
  const placements: Record<string, { r: number; c: number }> = {};
  const used = new Set<string>();
  const search = (index: number): boolean => {
    if (index === ids.length) return isStarpathMapCreationValid(task, placements);
    for (let r = 0; r < task.rows; r += 1) for (let c = 0; c < task.cols; c += 1) {
      const key = `${r}:${c}`;
      if (used.has(key)) continue;
      placements[ids[index]!] = { r, c }; used.add(key);
      if (search(index + 1)) return true;
      used.delete(key); delete placements[ids[index]!];
    }
    return false;
  };
  return search(0);
}

const ids = Object.keys(LEVEL_THREE_LESSON_CONTENT).filter((id) => /-w[4-8]-/.test(id));
assert.equal(ids.length, 15, "Weeks 4-8 must register 15 lessons");
for (const id of ids) {
  const content = LEVEL_THREE_LESSON_CONTENT[id]!;
  const tasks = content.createTaskSet().activities.flatMap((activity) => Array.from({ length: 5 }, () => activity()));
  assert.equal(tasks.length, 15, `${id} must generate 15 audit tasks`);
  for (const task of tasks) {
    assert(isPracticeTaskSafe(task), `${id} generated an unsafe task`);
    assert("speakText" in task && typeof task.speakText === "string" && Boolean(task.speakText.trim()), `${id} generated a task without read-aloud text`);
    if (task.kind === "starpathMapCreate") assert(solveCreate(task), `${id} generated an unsolvable map`);
    if (task.kind === "starpathMapRoute") assert((task.maxSteps ?? 20) >= Math.abs(task.goal.r - task.start.r) + Math.abs(task.goal.c - task.start.c), `${id} generated an insufficient route budget`);
  }
}

for (const week of [4, 5, 6, 7]) assert.equal(getStarpathQuizTasks("level-3", week)?.length, 15, `Week ${week} must launch 15 independent quiz questions`);
assert.equal(getStarpathQuizTasks("level-3", 8), null, "Week 8 must not launch a weekly quiz");
const production = getPosttestForLevel(3, "space")?.questions ?? [];
assert.deepEqual(production.map((item) => item.id), LEVEL3_STARPATH_INDEPENDENT_POSTTEST_ITEMS.map((item) => item.id), "Week 8 must launch the independent production Post-Test");

// SP3-03, SP3-20, SP3-11 (Week 4): the quiz key shows real map symbols, and only symbol questions
// show a key; Map Explorer's answers sit in every slot.
for (const task of (getStarpathQuizTasks("level-3", 4) ?? []).filter((item) => item.kind === "starpathMapLocate")) {
  const located = task as unknown as { mode: string; legend?: Array<{ symbol: string }> };
  if (located.mode === "symbol") assert(located.legend?.every((entry) => !/^[a-z]+$/i.test(entry.symbol)), "Week 4 quiz key spells symbols as words.");
  else assert(!located.legend, `Week 4 quiz ${located.mode} item shows a key it does not use.`);
}
{
  const slots = new Map<number, number>();
  for (let round = 1; round < 240; round += 3) {
    const task = mapExplorerTask(round, 1) as unknown as { options: Array<{ id: string }>; correctOptionId: string };
    const slot = task.options.findIndex((option) => option.id === task.correctOptionId);
    slots.set(slot, (slots.get(slot) ?? 0) + 1);
  }
  assert(slots.size >= 3 && Math.max(...slots.values()) <= 80 * 0.5, `Map Explorer relative answers bunch in one slot: ${JSON.stringify(Object.fromEntries(slots))}`);
}

// SP3-15: map-creation clues say "directly", because the marking wants the same row or column.
for (const week of [5, 7]) {
  for (const task of (getStarpathQuizTasks("level-3", week) ?? []).filter((item) => item.kind === "starpathMapCreate")) {
    for (const constraint of (task as unknown as { constraints: Array<{ text: string }> }).constraints) assert(/ is directly /.test(constraint.text), `Week ${week} quiz clue "${constraint.text}" does not say "directly".`);
  }
}
for (const id of Object.keys(LEVEL_THREE_LESSON_CONTENT)) {
  for (const activity of LEVEL_THREE_LESSON_CONTENT[id]!.createTaskSet().activities) {
    const task = activity();
    if (task.kind !== "starpathMapCreate") continue;
    for (const constraint of task.constraints) assert(/ is directly /.test(constraint.text), `${id} clue "${constraint.text}" does not say "directly".`);
  }
}

// SP3-01, SP3-02, SP3-11, SP3-18: Week 6 steering. The heading answer is any direction and rarely
// the start; the first move is left, forward or right about equally; the read-aloud never says
// where the landmark is; the rover is drawn as a rover.
{
  type Steer = { prompt: string; speakText: string; object: string; start: { facing: string }; options: Array<{ id: string }>; correctOptionId: string };
  const headings = Array.from({ length: 240 }, (_, round) => steerHeadingTask(round, 1) as unknown as Steer);
  const answers = new Map<string, number>();
  for (const task of headings) answers.set(task.correctOptionId, (answers.get(task.correctOptionId) ?? 0) + 1);
  assert([...answers.values()].length === 4 && [...answers.values()].every((count) => count >= 240 * 0.15), `Which Way Now? answers are lopsided: ${JSON.stringify(Object.fromEntries(answers))}`);
  assert(headings.filter((task) => task.correctOptionId === task.start.facing).length <= 240 * 0.25, "Which Way Now? too often ends on the heading in the prompt.");
  assert(new Set(headings.map((task) => task.prompt)).size >= 20, "Which Way Now? has too few different questions.");
  const firstMoves = Array.from({ length: 240 }, (_, round) => steerFirstMoveTask(round, 1) as unknown as Steer);
  const slots = [0, 0, 0];
  for (const task of firstMoves) slots[task.options.findIndex((option) => option.id === task.correctOptionId)]! += 1;
  assert(slots.every((count) => count >= 240 * 0.2), `First Move answers bunch in one slot: ${JSON.stringify(slots)}`);
  const quizSteer = (getStarpathQuizTasks("level-3", 6) ?? []).filter((task) => task.kind === "starpathSteer") as unknown as Array<Steer & { options?: Array<{ id: string; label: string }> }>;
  for (const task of quizSteer) {
    assert(!/on the rover's|straight ahead/.test(`${task.prompt} ${task.speakText}`), `Week 6 quiz says where the target is: ${task.prompt}`);
    for (const option of task.options ?? []) assert(/^[A-Z]/.test(option.label), `Week 6 quiz choice "${option.label}" is not capitalised.`);
  }
  const quizHeadings = quizSteer.filter((task) => /Which way does it face now/.test(task.prompt));
  assert(new Set(quizHeadings.map((task) => task.correctOptionId)).size >= 3, "Week 6 quiz headings barely vary.");
  for (const task of [...headings, ...firstMoves]) {
    assert.equal(task.object, "rover", "Week 6 steering draws the rover as a rocket.");
    assert(!/on their (?:left|right)|straight ahead/.test(task.speakText), `First Move read-aloud gives the answer: ${task.speakText}`);
  }
}

console.log("Starpath Level 3 Weeks 4-8 audit passed: 15 lessons, 4 independent weekly quizzes, and the 20-item production Post-Test checked.");
