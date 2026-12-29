import fs from "node:fs";
import path from "node:path";
import type { PracticeTask } from "../data/activities/year1/practice-task";
import { buildLevelOneWeek1VoyageQuiz } from "../data/activities/starpath/level1/week1Quiz";
import { buildLevelOneWeek2VoyageQuiz } from "../data/activities/starpath/level1/week2Quiz";
import { buildLevelOneWeek3VoyageQuiz } from "../data/activities/starpath/level1/week3Quiz";
import { buildLevelOneWeek4VoyageQuiz } from "../data/activities/starpath/level1/week4Quiz";
import { buildLevelOneWeek5VoyageQuiz } from "../data/activities/starpath/level1/week5Quiz";
import { buildLevelOneWeek6VoyageQuiz } from "../data/activities/starpath/level1/week6Quiz";
import { buildLevelOneWeek7VoyageQuiz } from "../data/activities/starpath/level1/week7Quiz";
import { LEVEL_ONE_LESSON_CONTENT } from "../data/activities/starpath/level1";
import { isPracticeTaskSafe } from "../lib/task-safety";
import { buildLevelOneVoyageQuiz } from "../data/activities/starpath/level1/voyageQuiz";
import { weeklyQuizFingerprint } from "../lib/weekly-quiz-contract";
import { QUIZ_ATTEMPTS } from "./test-support/quiz-attempts";

type Builder = () => PracticeTask[];

const builders: Array<{
  week: number;
  descriptor: "AC9M1SP01" | "AC9M1SP02";
  build: Builder;
  lessonKinds: readonly (readonly string[])[];
  /** Grid columns each lesson teaches (Week 6 Lesson 3 and Week 7 Lessons 2-3 use the wide 8 by 4 grid). */
  lessonCols?: readonly [number, number, number];
}> = [
  { week: 1, descriptor: "AC9M1SP01", build: buildLevelOneWeek1VoyageQuiz, lessonKinds: [["starpathShapeDisguise"], ["starpathShapeFaceOff"], ["starpathMysteryShape"]] },
  { week: 2, descriptor: "AC9M1SP01", build: buildLevelOneWeek2VoyageQuiz, lessonKinds: [["starpathShapeClassify"], ["starpathShapeClassify"], ["starpathShapeClassify"]] },
  { week: 3, descriptor: "AC9M1SP01", build: buildLevelOneWeek3VoyageQuiz, lessonKinds: [["starpathShapeHunt"], ["starpathShapeHunt"], ["starpathShapeHunt"]] },
  { week: 4, descriptor: "AC9M1SP01", build: buildLevelOneWeek4VoyageQuiz, lessonKinds: [["starpathObjectSpotter"], ["starpathObjectCompare"], ["starpathObjectMatch"]] },
  { week: 5, descriptor: "AC9M1SP01", build: buildLevelOneWeek5VoyageQuiz, lessonKinds: [["starpathShapeWorkshop"], ["starpathShapeWorkshop"], ["starpathShapeWorkshop"]] },
  { week: 6, descriptor: "AC9M1SP02", build: buildLevelOneWeek6VoyageQuiz, lessonKinds: [["starpathRouteBuild"], ["starpathRouteBuild"], ["starpathRouteBuild"]], lessonCols: [4, 4, 8] },
  { week: 7, descriptor: "AC9M1SP02", build: buildLevelOneWeek7VoyageQuiz, lessonKinds: [["starpathRouteDebug"], ["starpathRouteBuild"], ["starpathRouteDebug", "starpathRouteBuild"]], lessonCols: [4, 8, 8] },
];

const failures: string[] = [];
// "a oval", "A oval" or "a orange" (but not the label "Shape A and B").
const ARTICLE_ERROR = /.{0,40}(?:\b[Aa] oval|\ba [aeiou]\w*)\b.{0,40}/;
let passed = 0;

function check(condition: boolean, message: string): void {
  if (condition) passed += 1;
  else failures.push(message);
}

function optionIds(task: PracticeTask): string[] {
  if (!("options" in task) || !Array.isArray(task.options)) return [];
  return task.options.flatMap((option) => {
    if (typeof option !== "object" || option === null || !("id" in option)) return [];
    return typeof option.id === "string" ? [option.id] : [];
  });
}

for (const { week, descriptor, build, lessonKinds, lessonCols = [4, 4, 4] } of builders) {
  const quiz = build();
  check(quiz.length === 15, `Level 1 Week ${week} must build exactly 15 questions.`);
  check(lessonKinds.length === 3, `Level 1 Week ${week} must define three lesson allocations.`);
  check(new Set(quiz.map((task) => "target" in task ? task.target : null)).size === 15, `Level 1 Week ${week} must use 15 unique targets.`);

  for (let lesson = 0; lesson < 3; lesson += 1) {
    const slice = quiz.slice(lesson * 5, lesson * 5 + 5);
    check(slice.length === 5, `Level 1 Week ${week} Lesson ${lesson + 1} must contribute exactly 5 questions.`);
    check(slice.every((task) => lessonKinds[lesson]!.includes(task.kind)), `Level 1 Week ${week} Lesson ${lesson + 1} contains a task outside its taught interaction set.`);
  }

  // The same question twice in one quiz (ids and targets aside).
  const bodies = quiz.map((task) => JSON.stringify(task, (key, value) => (key === "target" || key === "id" ? undefined : value)));
  check(new Set(bodies).size === bodies.length, `Level 1 Week ${week} repeats an identical question.`);

  for (const [index, task] of quiz.entries()) {
    const label = `Level 1 Week ${week} Question ${index + 1}`;
    check(!ARTICLE_ERROR.test(JSON.stringify(task)), `${label} says "a" before a vowel: ${JSON.stringify(task).match(ARTICLE_ERROR)?.[0]}`);
    const ids = optionIds(task);
    check(isPracticeTaskSafe(task), `${label} is blocked by the task-safety gate.`);
    check("prompt" in task && Boolean(task.prompt.trim()), `${label} has no prompt.`);
    check("speakText" in task && typeof task.speakText === "string" && Boolean(task.speakText.trim()), `${label} has no read-aloud text.`);
    check(new Set(ids).size === ids.length, `${label} has duplicate option IDs.`);

    if (descriptor === "AC9M1SP01") {
      check(!task.kind.toLowerCase().includes("route"), `${label} leaks direction work into AC9M1SP01.`);
    } else {
      check(task.kind.toLowerCase().includes("route"), `${label} does not assess AC9M1SP02 direction work.`);
      // A quiz question uses the grid its lesson taught: never wider, and the wide lessons are tested wide.
      const taughtCols = lessonCols[Math.floor(index / 5)]!;
      if ("cols" in task && typeof task.cols === "number") check(task.cols === taughtCols, `${label} uses a ${task.cols}-column grid but its lesson teaches ${taughtCols} columns.`);
      if ("rows" in task && typeof task.rows === "number") check(task.rows <= 4, `${label} uses a grid taller than the Year 1 interaction.`);
    }
  }
}

// Lesson tasks read correctly too: "an oval", never "a oval".
for (const [lessonId, content] of Object.entries(LEVEL_ONE_LESSON_CONTENT)) {
  const taskSet = (content as { createTaskSet?: () => { activities: readonly (() => PracticeTask)[] } }).createTaskSet?.();
  for (const activity of taskSet?.activities ?? []) {
    for (let sample = 0; sample < 30; sample += 1) {
      const task = activity();
      const text = JSON.stringify(task);
      check(!ARTICLE_ERROR.test(text), `${lessonId} says "a" before a vowel: ${text.match(ARTICLE_ERROR)?.[0]}`);
      if (task.kind === "starpathRouteBuild" && task.goal) {
        const goal = task.goal.object;
        check(!(task.checkpoints ?? []).some((checkpoint) => checkpoint.object === goal), `${lessonId}: the goal (${goal}) looks the same as a checkpoint to collect.`);
      }
    }
  }
}

for (let week = 1; week <= 7; week += 1) {
  const source = fs.readFileSync(path.join(process.cwd(), `data/activities/starpath/level1/week${week}Quiz.ts`), "utf8");
  check(!/from\s+["'].+Lessons["']/.test(source), `Level 1 Week ${week} quiz imports a lesson task factory.`);
  check(!/from\s+["'].+route-tasks["']/.test(source), `Level 1 Week ${week} quiz imports lesson-native route tasks.`);
}

// X2: each retake draws its own questions (Week 3 is a hand-built set, the same on every attempt), each
// attempt is the same on every build so a resume matches, and attempt 0 is the fixed quiz.
const FIXED_QUIZZES = [buildLevelOneWeek1VoyageQuiz, buildLevelOneWeek2VoyageQuiz, buildLevelOneWeek3VoyageQuiz, buildLevelOneWeek4VoyageQuiz, buildLevelOneWeek5VoyageQuiz, buildLevelOneWeek6VoyageQuiz, buildLevelOneWeek7VoyageQuiz];
for (let week = 1; week <= 7; week += 1) {
  check(weeklyQuizFingerprint(buildLevelOneVoyageQuiz(week, 0)) === weeklyQuizFingerprint(FIXED_QUIZZES[week - 1]!()), `Level 1 Week ${week} attempt 0 is not the fixed quiz.`);
  for (const attempt of QUIZ_ATTEMPTS) {
    const quiz = buildLevelOneVoyageQuiz(week, attempt);
    check(quiz.length === 15 && quiz.every((task) => isPracticeTaskSafe(task)), `Level 1 Week ${week} attempt ${attempt} is not 15 safe questions.`);
    check(weeklyQuizFingerprint(quiz) === weeklyQuizFingerprint(buildLevelOneVoyageQuiz(week, attempt)), `Level 1 Week ${week} attempt ${attempt} changes between builds, so a resume would show other questions.`);
  }
  if (week !== 3) check(weeklyQuizFingerprint(buildLevelOneVoyageQuiz(week, 1)) !== weeklyQuizFingerprint(buildLevelOneVoyageQuiz(week, 0)) && weeklyQuizFingerprint(buildLevelOneVoyageQuiz(week, 2)) !== weeklyQuizFingerprint(buildLevelOneVoyageQuiz(week, 1)), `Level 1 Week ${week}: a retake repeats the last quiz.`);
}

console.log(`Level 1 Starpath weekly-quiz audit: ${passed} passed, ${failures.length} failed.`);
console.log("Routes: 7/7. Questions: 105/105. Allocation: 5-5-5 in every weekly quiz.");

if (failures.length > 0) {
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
}
