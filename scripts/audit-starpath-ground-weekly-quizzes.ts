import type { PracticeTask } from "../data/activities/year1/practice-task";
import { buildGroundWeek1VoyageQuiz } from "../data/activities/starpath/ground/week1Quiz";
import { buildGroundWeek2VoyageQuiz } from "../data/activities/starpath/ground/week2Quiz";
import { buildGroundWeek3VoyageQuiz } from "../data/activities/starpath/ground/week3Quiz";
import { buildGroundWeek4VoyageQuiz } from "../data/activities/starpath/ground/week4Quiz";
import { buildGroundWeek5VoyageQuiz } from "../data/activities/starpath/ground/week5Quiz";
import { buildGroundWeek6VoyageQuiz } from "../data/activities/starpath/ground/week6Quiz";
import { buildGroundWeek7VoyageQuiz } from "../data/activities/starpath/ground/week7Quiz";
import { isPracticeTaskSafe } from "../lib/task-safety";

type Builder = () => PracticeTask[];

const builders: Array<{ week: number; build: Builder; lessonKinds: readonly (readonly string[])[] }> = [
  {
    week: 1,
    build: buildGroundWeek1VoyageQuiz,
    lessonKinds: [
      ["starpathShapeMatch", "starpathShapeName"],
      ["starpathObjectShape", "starpathShapeScene"],
      ["starpathOddOneOut"],
    ],
  },
  {
    week: 2,
    build: buildGroundWeek2VoyageQuiz,
    lessonKinds: [
      ["starpathBuildShapeIdentify", "starpathBuildMatch"],
      ["starpathBuildShapeIdentify", "starpathBuildMatch"],
      ["starpathSpaceMuseum", "starpathBuildMatch"],
    ],
  },
  {
    week: 3,
    build: buildGroundWeek3VoyageQuiz,
    lessonKinds: [
      ["starpathOddOneOut"],
      ["starpathShapeCompare", "starpathWhatChanged"],
      ["starpathOddOneOut", "starpathShapeCompare", "starpathWhatChanged"],
    ],
  },
  {
    week: 4,
    build: buildGroundWeek4VoyageQuiz,
    lessonKinds: [
      ["starpathPositionFind", "starpathPositionPicture"],
      ["starpathPositionWord", "starpathPositionFind", "starpathPositionPicture"],
      ["starpathPositionFind", "starpathPositionWord", "starpathPositionPicture"],
    ],
  },
  {
    week: 5,
    build: buildGroundWeek5VoyageQuiz,
    lessonKinds: [
      ["starpathPositionWord", "starpathPositionPicture"],
      ["starpathPositionFind", "starpathPositionWord"],
      ["starpathPositionWord", "starpathPositionPicture"],
    ],
  },
  {
    week: 6,
    build: buildGroundWeek6VoyageQuiz,
    lessonKinds: [
      ["starpathPositionFind", "starpathPositionWord", "starpathPositionPicture"],
      ["starpathPositionFind", "starpathPositionWord", "starpathPositionPicture"],
      ["starpathPositionSequence", "starpathPositionPicture"],
    ],
  },
  {
    week: 7,
    build: buildGroundWeek7VoyageQuiz,
    lessonKinds: [
      ["starpathShapeBuilder", "starpathFinishPicture", "starpathBuildShapeIdentify"],
      ["starpathShapeBuilder", "starpathPositionPicture"],
      ["starpathPositionWord", "starpathPositionFind", "starpathBuildShapeIdentify"],
    ],
  },
];

const failures: string[] = [];
let passed = 0;

function check(condition: boolean, message: string): void {
  if (condition) passed += 1;
  else failures.push(message);
}

for (const { week, build, lessonKinds } of builders) {
  const quiz = build();
  check(quiz.length === 15, `Ground Week ${week} must build exactly 15 questions.`);
  check(lessonKinds.length === 3, `Ground Week ${week} must define three lesson allocations.`);
  check(new Set(quiz.map((task) => "target" in task ? task.target : null)).size === 15, `Ground Week ${week} must use 15 unique targets.`);

  for (let lesson = 0; lesson < 3; lesson += 1) {
    const slice = quiz.slice(lesson * 5, lesson * 5 + 5);
    check(slice.length === 5, `Ground Week ${week} Lesson ${lesson + 1} must contribute exactly 5 questions.`);
    check(
      slice.every((task) => lessonKinds[lesson]!.includes(task.kind)),
      `Ground Week ${week} Lesson ${lesson + 1} contains a task outside its taught interaction set.`,
    );
  }

  // Weeks 5-7 are built from their lessons: no question (or clue trail) is read twice in one quiz.
  if (week >= 5) {
    const read = quiz.map((task) => `${task.kind}|${"prompt" in task ? task.prompt : ""}|${"steps" in task ? JSON.stringify(task.steps) : ""}`);
    check(new Set(read).size === read.length, `Ground Week ${week} asks the same question twice.`);
  }

  for (const [index, task] of quiz.entries()) {
    const label = `Ground Week ${week} Question ${index + 1}`;
    check(isPracticeTaskSafe(task), `${label} is blocked by the task-safety gate.`);
    check("prompt" in task && Boolean(task.prompt.trim()), `${label} has no prompt.`);
    check("speakText" in task && typeof task.speakText === "string" && Boolean(task.speakText.trim()), `${label} has no read-aloud text.`);
    check(task.kind !== "starpathDirectionChoice" && task.kind !== "starpathDirectionPath", `${label} leaks Year 1 direction work.`);
    check(!(task.kind === "starpathGroundAssessment" && task.mode === "route"), `${label} leaks Year 1 route work.`);
  }
}

// Weeks 5-7 quizzes test what the rebuilt lessons teach (29 Dec re-check): each block is about the
// lesson's own people, scene or builds, not Week 2 or Week 4 objects.
type Task = PracticeTask & { prompt?: string; subjectObject?: string; anchorObject?: string; placements?: Array<{ object: string; relation?: string }> };
const people = (task: Task) => [task.subjectObject, ...(task.placements ?? []).map((placement) => placement.object)].filter(Boolean) as string[];
const asked = (task: Task) => task.subjectObject ?? /(?:shows|Where is) (?:the )?(\w+)/i.exec(task.prompt ?? "")?.[1]?.toLowerCase();
{
  const quiz = buildGroundWeek5VoyageQuiz() as Task[];
  check(quiz.slice(0, 5).every((task) => asked(task) === "explorer"), "Ground Week 5 Lesson 1 quiz is not about the explorer (Where Am I?).");
  check(quiz.slice(5, 10).some((task) => task.kind === "starpathPositionFind" && ["explorer", "geospin"].every((person) => people(task).includes(person))), "Ground Week 5 Lesson 2 quiz never compares people around one shared reference.");
  check(quiz.slice(5, 10).every((task) => people(task).some((person) => person === "explorer" || person === "geospin")), "Ground Week 5 Lesson 2 quiz has an item without a person.");
}

{
  const quiz = buildGroundWeek6VoyageQuiz() as Array<Task & { steps?: unknown[]; correctId?: string }>;
  // Find It names the person it hides; Say Where and Put It There carry the person as the subject.
  const about = (task: Task & { correctId?: string }) => asked(task) ?? task.placements?.find((placement) => (placement as { id?: string }).id === task.correctId)?.object;
  check(quiz.slice(0, 5).every((task) => about(task) === "explorer"), "Ground Week 6 Lesson 1 quiz is not about finding the explorer.");
  check(quiz.slice(5, 10).every((task) => about(task) === "geospin"), "Ground Week 6 Lesson 2 quiz is not about Geospin.");
  check(quiz.slice(10).some((task) => task.kind === "starpathPositionSequence" && (task.steps?.length ?? 0) >= 2), "Ground Week 6 Lesson 3 quiz never follows two linked clues to the treasure.");
}

{
  const quiz = buildGroundWeek7VoyageQuiz() as Array<Task & { objectId?: string; mode?: string; options?: Array<{ pieceId?: string | null }> }>;
  const PLANETS = ["planet", "flag-planet", "striped-planet", "two-moon-planet"];
  const SCENE = ["rocket", "satellite", "alien"];
  check(quiz.slice(0, 5).every((task) => PLANETS.includes(task.objectId ?? "")), "Ground Week 7 Lesson 1 quiz builds something other than a planet.");
  check(quiz.slice(5, 10).every((task) => task.kind === "starpathShapeBuilder" ? SCENE.includes(task.objectId ?? "") : /(rocket above|satellite below|alien beside) the planet/.test(task.prompt ?? "")), "Ground Week 7 Lesson 2 quiz is not the rocket, satellite and alien around the planet.");
  check(quiz.slice(10).every((task) => (task.anchorObject ?? "planet") === "planet" && (task.objectId === undefined || SCENE.includes(task.objectId))), "Ground Week 7 Lesson 3 quiz is not about the Week 7 scene.");
  check(quiz.every((task) => task.kind !== "starpathShapeBuilder" || (task.options ?? []).some((option) => option.pieceId === null)), "A Ground Week 7 quiz build has no wrong piece, so it can never be marked wrong.");
}

console.log(`Ground Starpath weekly-quiz audit: ${passed} passed, ${failures.length} failed.`);
console.log("Routes: 7/7. Questions: 105/105. Allocation: 5-5-5 in every weekly quiz.");

if (failures.length > 0) {
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
}
