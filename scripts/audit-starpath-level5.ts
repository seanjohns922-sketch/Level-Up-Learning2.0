import { releasedStarpathQuestions } from "@/data/assessments/releases/starpath";
import fs from "node:fs";
import path from "node:path";
import { LEVEL_FIVE_LESSON_CONTENT } from "@/data/activities/starpath/level5";
import { getStarpathQuizTasks } from "@/data/activities/starpath/ground/week1Quiz";
import { foldClash, foldNet, foldTree, HEXOMINOES, INVALID_NET_IDS, VALID_NET_IDS } from "@/data/activities/starpath/level5/nets";
import { fewestMoves, runCommands, samePoint, type MoveDir, type Point } from "@/data/activities/starpath/level5/coordinates";
import { LESSON_CUBE_NETS, LESSON_NON_NETS, shapeKey } from "@/data/activities/starpath/level5/lessonNets";
import { inBounds, reflect, reflectPoint, sameShape } from "@/data/activities/starpath/level5/transforms";
import { isAssessmentAnswerCorrect } from "@/data/assessments/analysis";
import { getPosttestForLevel, getPosttestForYearLabel, getPretestForLevel, getPretestForYearLabel } from "@/data/assessments/api";
import type { IndependentAssessmentItem } from "@/data/assessments/assessmentItemStandard";
import {
  LEVEL5_STARPATH_INDEPENDENT_POSTTEST_ITEMS,
  LEVEL5_STARPATH_INDEPENDENT_PRETEST_ITEMS,
} from "@/data/assessments/level5StarpathIndependentAssessments";
import type { Question } from "@/data/assessments/posttests";
import { STARPATH_ASSESSMENT_BLUEPRINTS } from "@/data/assessments/starpathAssessmentBlueprint";
import { STARPATH_MISCONCEPTION_LIBRARY } from "@/data/assessments/starpathMisconceptions";
import { getStarpathProgram } from "@/data/starpath/program-registry";
import { ASSESSMENT_THRESHOLDS } from "@/lib/assessment-rules";
import { isPracticeTaskSafe } from "@/lib/task-safety";
import { quizQuestionKey, weeklyQuizFingerprint } from "@/lib/weekly-quiz-contract";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { buildLevelFiveVoyageQuiz } from "@/data/activities/starpath/level5/weeklyQuizzes";
import { secondMoveImage, symmetriesOf } from "@/data/activities/starpath/level5/reviewTasks";
import { STARPATH_LESSON_COACHING } from "@/data/starpath/coaching";
import { resolveCoachingKey } from "@/lib/skill-coaching";
import { choiceWords, isStarpathGridTask } from "@/lib/starpath-answer-words";
import { getPracticeTaskCorrectAnswer } from "@/lib/practice-task-answer";
import { copyImage } from "@/lib/starpath-level5-6-hands-on";
import { typedCountTask } from "@/lib/starpath-level4-6-hands-on";

import { QUIZ_ATTEMPTS } from "./test-support/quiz-attempts";

let failures = 0;
const fail = (message: string) => { console.error("FAIL:", message); failures += 1; };
const check = (condition: boolean, message: string) => { if (!condition) fail(message); };

type NetTask = Extract<PracticeTask, { kind: "starpathNet" }>;
type CoordTask = Extract<PracticeTask, { kind: "starpathCoordinate" }>;
type TransformTask = Extract<PracticeTask, { kind: "starpathTransform" }>;
type Candidate = Question & IndependentAssessmentItem;
const key = (cell: { r: number; c: number }) => `${cell.r}:${cell.c}`;
const counts = (values: readonly string[]) => values.reduce<Record<string, number>>((result, value) => {
  result[value] = (result[value] ?? 0) + 1;
  return result;
}, {});

function sameCounts(actual: Record<string, number>, expected: Record<string, number>) {
  return Object.keys({ ...actual, ...expected }).every((key) => (actual[key] ?? 0) === (expected[key] ?? 0));
}

// Can the rover reach the goal within maxSteps, on the grid and off blocked cells?
function routeSolvable(task: CoordTask): boolean {
  if (!task.start || !task.goal) return false;
  const blocked = new Set((task.blocked ?? []).map((c) => `${c.x}:${c.y}`));
  const budget = task.maxSteps ?? task.bounds.x + task.bounds.y;
  const seen = new Set<string>();
  let frontier: Point[] = [task.start];
  seen.add(`${task.start.x}:${task.start.y}`);
  for (let step = 0; step <= budget; step += 1) {
    if (frontier.some((p) => p.x === task.goal!.x && p.y === task.goal!.y)) return true;
    const next: Point[] = [];
    for (const p of frontier) {
      for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const q = { x: p.x + d[0]!, y: p.y + d[1]! };
        const k = `${q.x}:${q.y}`;
        if (q.x < 0 || q.y < 0 || q.x > task.bounds.x || q.y > task.bounds.y || blocked.has(k) || seen.has(k)) continue;
        seen.add(k); next.push(q);
      }
    }
    frontier = next;
  }
  return false;
}

function assertTask(task: PracticeTask, label: string) {
  check(isPracticeTaskSafe(task), `${label}: task must be supported by production renderer`);
  if (task.kind === "starpathCoordinate") {
    const coord = task as CoordTask;
    const within = (p?: Point) => Boolean(p && p.x >= 0 && p.y >= 0 && p.x <= coord.bounds.x && p.y <= coord.bounds.y);
    if (coord.render === "tap") check(within(coord.answer), `${label}: tap answer must be on the grid`);
    if (coord.render === "options") {
      const ids = new Set((coord.options ?? []).map((o) => o.id));
      check(ids.size >= 2 && (coord.correctOptionIds ?? []).length === 1 && ids.has((coord.correctOptionIds ?? [])[0]!), `${label}: coordinate options need one valid answer`);
    }
    if (coord.render === "commands") check(within(coord.start) && within(coord.goal) && routeSolvable(coord), `${label}: coordinate route must be solvable`);
    return;
  }
  if (task.kind === "starpathTransform") {
    const tf = task as TransformTask;
    check(tf.shape.length >= 3 && inBounds(tf.shape, tf.bounds), `${label}: transform shape must be on grid`);
    if (tf.expectedShape) {
      check(tf.expectedShape.length===tf.shape.length && inBounds(tf.expectedShape,tf.bounds), `${label}: whole image has every vertex on grid`);
      const expected = tf.mode === "translate" ? tf.shape.map((p) => ({ x: p.x + tf.answer!.x - tf.markStart!.x, y: p.y + tf.answer!.y - tf.markStart!.y })) : copyImage({ ...tf, expectedShape: undefined });
      check(expected.every(p=>tf.expectedShape!.some(q=>samePoint(p,q))), `${label}: whole image follows transformation`);
    }
    if (tf.image) check(inBounds(tf.image, tf.bounds), `${label}: transform image must be on grid`);
    if (tf.render === "options") {
      const ids = new Set((tf.options ?? []).map((o) => o.id));
      check(ids.size >= 2 && (tf.correctOptionIds ?? []).length === 1 && ids.has((tf.correctOptionIds ?? [])[0]!), `${label}: transform options need one valid answer`);
    }
    if (tf.render === "tap") check(Boolean(tf.markStart && tf.answer), `${label}: transform tap must name a marked point and answer`);
    return;
  }
  if (task.kind === "starpathNet") {
    const net = task as NetTask;
    check(Boolean(net.feedback?.correct && net.feedback?.wrong), `${label}: net feedback required`);
    if (net.render === "options") check((net.netOptions ?? []).length >= 2 && (net.correctOptionIds ?? []).length > 0, `${label}: net options need valid answers`);
    if (net.render === "build") check(net.buildFaces === 6, `${label}: build net must require six faces`);
    if (net.render === "single" && net.mode !== "trackCell") check((net.textOptions ?? []).length >= 2 && (net.correctOptionIds ?? []).length === 1, `${label}: net single needs one text answer`);
  }
}

function assertAssessmentBank(
  kind: "pretest" | "posttest",
  bank: readonly Candidate[],
  expectedDifficulty: Record<string, number>,
  expectedCognitive: Record<string, number>,
) {
  check(bank.length === 20, `Level 5 ${kind} must contain 20 items`);
  check(new Set(bank.map((item) => item.id)).size === 20, `Level 5 ${kind} IDs must be unique`);
  check(new Set(bank.map((item) => JSON.stringify(item.practiceTask))).size === 20, `Level 5 ${kind} task payloads must be unique`);
  check(new Set(bank.map((item) => item.contextKey)).size === 20, `Level 5 ${kind} contexts must be unique`);
  check(new Set(bank.map((item) => item.structureKey)).size === 20, `Level 5 ${kind} structures must be unique`);
  check(sameCounts(counts(bank.map((item) => item.primaryDescriptorCode)), { AC9M5SP01: 7, AC9M5SP02: 6, AC9M5SP03: 7 }), `Level 5 ${kind} descriptor allocation must be 7/6/7`);
  check(sameCounts(counts(bank.map((item) => item.difficulty)), expectedDifficulty), `Level 5 ${kind} difficulty mix must match blueprint`);
  check(sameCounts(counts(bank.map((item) => item.cognitiveCategory)), expectedCognitive), `Level 5 ${kind} cognitive mix must match blueprint`);
  check(sameCounts(counts(bank.map((item) => item.responseMode)), { selected_response: 13, manipulated_response: 7 }), `Level 5 ${kind} response mix must be 13 selected and 7 independently constructed`);

  const misconceptionById = new Map(STARPATH_MISCONCEPTION_LIBRARY.map((item) => [item.id, item]));
  for (const item of bank) {
    check(item.realm === "space" && item.level === 5 && item.form === kind, `${item.id}: wrong target metadata`);
    check(item.origin === "assessment_authored" && item.sourcePool === kind, `${item.id}: must be independent assessment content`);
    check(item.renderer.type === "starpath_assessment_task" && item.type === "starpathTask", `${item.id}: must launch through Starpath task renderer`);
    check(item.scoring.kind === "interaction" && isAssessmentAnswerCorrect(item, item.correctAnswer), `${item.id}: rejects correct interaction token`);
    check(!isAssessmentAnswerCorrect(item, `incorrect:${item.id}`), `${item.id}: accepts incorrect interaction token`);
    check(item.curriculumCodes?.[0] === item.primaryDescriptorCode && item.descriptorCodes.includes(item.primaryDescriptorCode), `${item.id}: curriculum descriptor metadata mismatch`);
    check(item.misconceptionTags.length > 0 && item.misconceptionTags.every((tag) => misconceptionById.get(tag)?.descriptorCodes.includes(item.primaryDescriptorCode)), `${item.id}: misconception tag outside descriptor`);
    check(Boolean(item.practiceTask && "feedback" in item.practiceTask && item.practiceTask.feedback?.correct === item.practiceTask.feedback?.wrong), `${item.id}: feedback must not reveal correctness`);
    if (item.practiceTask) assertTask(item.practiceTask, item.id);
  }
}

let lessons = 0;
let generators = 0;

for (const [lessonId, content] of Object.entries(LEVEL_FIVE_LESSON_CONTENT)) {
  lessons += 1;
  check(content.teaching.taskKind === "starpathShapeIntro", `${lessonId}: teaching should be starpathShapeIntro`);
  const set = content.createTaskSet();

  const week = Number(lessonId.match(/-w(\d)-/)?.[1] ?? 0);
  const expectVariant = week <= 3 ? "l5Nets" : week <= 5 ? "l5Coord" : week <= 7 ? "l5Trans" : "l5Integrate";
  const intro = set.teaching() as PracticeTask;
  check(intro.kind === "starpathShapeIntro" && (intro as { variant?: string }).variant === expectVariant, `${lessonId}: intro must use the ${expectVariant} teach variant`);

  for (const activity of set.activities) {
    for (let round = 0; round < 4; round += 1) {
      const task = activity() as PracticeTask;
      generators += 1;

      if (task.kind === "starpathCoordinate") {
        const coord = task as CoordTask;
        check(coord.prompt.length > 0 && coord.speakText.length > 0, `${lessonId}: prompt/speakText required`);
        const within = (p?: Point) => Boolean(p && p.x >= 0 && p.y >= 0 && p.x <= coord.bounds.x && p.y <= coord.bounds.y);
        if (coord.render === "tap") {
          check(within(coord.answer), `${lessonId}: tap answer must be on the grid`);
        } else if (coord.render === "options") {
          const ids = new Set((coord.options ?? []).map((o) => o.id));
          check(ids.size >= 2, `${lessonId}: options needed`);
          check((coord.correctOptionIds ?? []).length === 1 && ids.has((coord.correctOptionIds ?? [])[0]!), `${lessonId}: one valid option answer`);
        } else {
          check(within(coord.start) && within(coord.goal), `${lessonId}: commands need start and goal on the grid`);
          check(routeSolvable(coord), `${lessonId}: route must be solvable within maxSteps`);
          if (coord.mode === "route") check(coord.maxSteps === fewestMoves(coord.start!, coord.goal!, coord.bounds, coord.blocked ?? []), `${lessonId}: route maxSteps should be the fewest moves round the blocks`);
        }
        continue;
      }

      if (task.kind === "starpathTransform") {
        const tf = task as TransformTask;
        check(tf.prompt.length > 0 && tf.speakText.length > 0, `${lessonId}: prompt/speakText required`);
        check(tf.shape.length >= 3 && inBounds(tf.shape, tf.bounds), `${lessonId}: shape must be on the grid`);
        if (tf.expectedShape) {
      check(tf.expectedShape.length===tf.shape.length && inBounds(tf.expectedShape,tf.bounds), `${lessonId}: whole image has every vertex on grid`);
      const expected = tf.mode === "translate" ? tf.shape.map((p) => ({ x: p.x + tf.answer!.x - tf.markStart!.x, y: p.y + tf.answer!.y - tf.markStart!.y })) : copyImage({ ...tf, expectedShape: undefined });
      check(expected.every(p=>tf.expectedShape!.some(q=>samePoint(p,q))), `${lessonId}: whole image follows transformation`);
    }
    if (tf.image) check(inBounds(tf.image, tf.bounds), `${lessonId}: image must be on the grid`);
        if (tf.render === "tap") {
          check(Boolean(tf.markStart) && Boolean(tf.answer), `${lessonId}: tap needs a marked point and answer`);
          check(inBounds([tf.answer!], tf.bounds), `${lessonId}: answer must be on the grid`);
          check(tf.shape.some((p) => samePoint(p, tf.markStart!)), `${lessonId}: marked point must be part of the shape`);
          if (tf.mode === "reflect" && tf.line) check(samePoint(reflectPoint(tf.markStart!, tf.line), tf.answer!), `${lessonId}: reflect answer must match the engine`);
          if (tf.mode === "rotate" && tf.centre && tf.rotation) check(samePoint(copyImage(tf)[tf.shape.findIndex((p) => samePoint(p, tf.markStart!))]!, tf.answer!), `${lessonId}: rotate answer must match the engine`);
          if (tf.mode === "translate") check(!samePoint(tf.markStart!, tf.answer!), `${lessonId}: translate answer must move the point`);
        } else {
          const ids = new Set((tf.options ?? []).map((o) => o.id));
          check(ids.size >= 2 && (tf.correctOptionIds ?? []).length === 1 && ids.has((tf.correctOptionIds ?? [])[0]!), `${lessonId}: one valid option answer`);
        }
        continue;
      }

      if (task.kind !== "starpathNet") { fail(`${lessonId}: expected a Level 5 task, got ${task.kind}`); continue; }
      const net = task as NetTask;
      check(net.prompt.length > 0 && net.speakText.length > 0, `${lessonId}: prompt/speakText required`);
      check(Boolean(net.feedback?.correct && net.feedback?.wrong), `${lessonId}: feedback required`);

      if (net.render === "options") {
        check(Array.isArray(net.netOptions) && net.netOptions.length >= 2, `${lessonId}: options render needs netOptions`);
        const ids = new Set((net.netOptions ?? []).map((option) => option.id));
        check((net.correctOptionIds ?? []).length > 0, `${lessonId}: options need a correct answer`);
        check((net.correctOptionIds ?? []).every((id) => ids.has(id)), `${lessonId}: correctOptionIds must reference options`);
        // selectValid answers must be exactly the nets that fold.
        if (net.mode === "selectValid") {
          const truth = (net.netOptions ?? []).filter((option) => foldNet(option.cells).valid).map((option) => option.id).sort();
          check(JSON.stringify(truth) === JSON.stringify([...(net.correctOptionIds ?? [])].sort()), `${lessonId}: selectValid answer must match real validity`);
        }
      } else if (net.render === "build") {
        check((net.buildFaces ?? 0) === 6, `${lessonId}: build needs six faces`);
      } else if (net.render === "solid") {
        // Authored 3D solid (cuboid / triangular prism / square pyramid): named
        // solid + a single-answer MCQ, no cube-net cells.
        check(Boolean(net.solid), `${lessonId}: solid render needs a solid`);
        const ids = new Set((net.textOptions ?? []).map((option) => option.id));
        check(ids.size >= 2, `${lessonId}: solid MCQ needs options`);
        check((net.correctOptionIds ?? []).length === 1 && ids.has((net.correctOptionIds ?? [])[0]!), `${lessonId}: solid MCQ needs one valid answer`);
      } else {
        // single
        check(Array.isArray(net.cells) && net.cells!.length >= 5, `${lessonId}: single render needs a net`);
        if (net.mode === "trackCell") {
          const keys = new Set((net.cells ?? []).map(key));
          check((net.answerCells ?? []).length > 0 && (net.answerCells ?? []).every((k) => keys.has(k)), `${lessonId}: trackCell answer must be a real cell`);
          check((net.focusKeys ?? []).every((k) => keys.has(k)), `${lessonId}: focus must be a real cell`);
        } else {
          const ids = new Set((net.textOptions ?? []).map((option) => option.id));
          check(ids.size >= 2, `${lessonId}: single MCQ needs options`);
          check((net.correctOptionIds ?? []).length === 1 && ids.has((net.correctOptionIds ?? [])[0]!), `${lessonId}: single MCQ needs one valid answer`);
        }
        if (net.mode === "foldPredict") {
          const folds = foldNet(net.cells ?? []).valid;
          const answeredYes = (net.correctOptionIds ?? [])[0] === "yes";
          check(folds === answeredYes, `${lessonId}: foldPredict answer must match real validity`);
        }
      }
    }
  }
}

// Registry: the nine W1-3 lessons must be flagged implemented.
const program = getStarpathProgram("level-5");
for (let week = 1; week <= 8; week += 1) {
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    const plan = program.weeks[week - 1]?.lessons[lesson - 1];
    check(plan?.status === "implemented", `registry y5-w${week}-l${lesson} should be implemented`);
  }
}

for (let week = 1; week <= 7; week += 1) {
  const quiz = getStarpathQuizTasks("level-5", week);
  check(Boolean(quiz), `Level 5 Week ${week} quiz must resolve through production dispatcher`);
  check(JSON.stringify(quiz) === JSON.stringify(buildLevelFiveVoyageQuiz(week, 0)), `Level 5 Week ${week}: attempt 0 must be the fixed quiz the dispatcher serves`);
  // Every attempt is a whole valid quiz: a retake draws other questions, never a broken one.
  for (const attempt of QUIZ_ATTEMPTS) {
    const tasks = buildLevelFiveVoyageQuiz(week, attempt);
    check(tasks.length === 15, `Level 5 Week ${week} attempt ${attempt} quiz must contain 15 questions`);
    tasks.forEach((task, index) => {
      check("target" in task && task.target === index + 1, `Level 5 Week ${week} attempt ${attempt} question ${index + 1} must keep target order`);
      assertTask(task, `Level 5 Week ${week} attempt ${attempt} question ${index + 1}`);
    });
  }
}
check(getStarpathQuizTasks("level-5", 8) === null, "Level 5 Week 8 must not resolve a weekly quiz");
check(program.status === "implemented", "Level 5 program must be implemented");
check(program.weeks.every((week) => week.status === "implemented"), "Every Level 5 week must be implemented");
check(program.weeks.slice(0, 7).every((week) => week.quiz?.status === "implemented"), "Level 5 Weeks 1-7 quizzes must be implemented");
check(program.weeks[7]?.quiz === null, "Level 5 Week 8 must use the post-test instead of a weekly quiz");
check(program.assessments.preTest?.status === "implemented", "Level 5 Pre-Test must be implemented");
check(program.assessments.postTest.status === "implemented", "Level 5 Post-Test must be implemented");
check(program.assessments.postTest.unlockAfterLessonId === "y5-space-w8-l3", "Level 5 Post-Test must unlock after the final lesson");

const blueprint = STARPATH_ASSESSMENT_BLUEPRINTS.find((item) => item.level === 5);
check(Boolean(blueprint), "Year 5 Starpath blueprint is missing");
check(blueprint?.descriptors.every((item) => item.curriculumMapping.implementationStatus === "aligned") ?? false, "Year 5 Starpath blueprint must be curriculum-aligned");
assertAssessmentBank("pretest", LEVEL5_STARPATH_INDEPENDENT_PRETEST_ITEMS as readonly Candidate[], { easy: 5, moderate: 10, challenging: 5 }, { recall: 1, understanding: 5, application: 7, reasoning: 5, transfer: 2 });
assertAssessmentBank("posttest", LEVEL5_STARPATH_INDEPENDENT_POSTTEST_ITEMS as readonly Candidate[], {"easy": 5, "moderate": 10, "challenging": 5}, {"recall": 1, "understanding": 5, "application": 7, "reasoning": 5, "transfer": 2});

// Numeric level APIs retain the legacy bank; year-label APIs use the frozen release.
const expectedPreIds = LEVEL5_STARPATH_INDEPENDENT_PRETEST_ITEMS.map((item) => item.id);
const expectedPostIds = LEVEL5_STARPATH_INDEPENDENT_POSTTEST_ITEMS.map((item) => item.id);
check(JSON.stringify(getPretestForYearLabel("Year 5", "space").map((item) => item.id)) === JSON.stringify(releasedStarpathQuestions("Year 5", "pretest").map((item) => item.id)), "Year 5 Starpath Pre-Test must resolve through year API");
check(JSON.stringify(getPretestForLevel(5, "space").map((item) => item.id)) === JSON.stringify(expectedPreIds), "Level 5 Starpath Pre-Test must resolve through level API");
check(JSON.stringify((getPosttestForYearLabel("Year 5", "space")?.questions ?? []).map((item) => item.id)) === JSON.stringify(releasedStarpathQuestions("Year 5", "posttest").map((item) => item.id)), "Year 5 Starpath Post-Test must resolve through year API");
check(JSON.stringify((getPosttestForLevel(5, "space")?.questions ?? []).map((item) => item.id)) === JSON.stringify(expectedPostIds), "Level 5 Starpath Post-Test must resolve through level API");
check(ASSESSMENT_THRESHOLDS.pretestPassPercent === 85 && ASSESSMENT_THRESHOLDS.posttestPassPercent === 85, "Level 5 assessment thresholds must remain 85%");

const voyageQuizSource = fs.readFileSync(path.join(process.cwd(), "components/starpath/StarpathVoyageQuiz.tsx"), "utf8");
const attemptQuizSource = fs.readFileSync(path.join(process.cwd(), "components/quiz/AttemptQuiz.tsx"), "utf8");
const starpathQuizPageSource = fs.readFileSync(path.join(process.cwd(), "app/starpath/quiz/[level]/[week]/page.tsx"), "utf8");
check(/function changeAnswer\(\)[\s\S]+delete next\[answerKey\][\s\S]+setNonce/.test(voyageQuizSource), "Level 5 weekly quizzes must reopen the current task when an answer is changed");
check(/Answer recorded\. You can change it before finishing the quiz\.[\s\S]+Change answer/.test(voyageQuizSource), "Level 5 weekly quizzes must offer immediate answer changes without revealing correctness");

// Level 5 audit, 28 Dec 2026. Lessons and quizzes (not the frozen tests): the right choice is not
// always the first button, yes/no answers do not alternate, solids are not pinned, "tap all" has
// 1-3 valid nets of different shapes, quiz Lesson 1 blocks come from Lesson 1, and a quiz is the same on every build (29 Dec: a resume must
// show the questions its saved answers belong to).
{
  type Shown = PracticeTask & { mode?: string; solid?: string; textOptions?: Array<{ id: string }>; options?: Array<{ id: string }>; correctOptionIds?: string[]; netOptions?: unknown[] };
  for (const lessonId of ["y5-space-w1-l2", "y5-space-w1-l3", "y5-space-w2-l3", "y5-space-w6-l3"]) {
    const set = LEVEL_FIVE_LESSON_CONTENT[lessonId]!.createTaskSet();
    const firsts: boolean[] = [];
    const answers: string[] = [];
    for (let call = 0; call < 30; call += 1) for (const make of set.activities) {
      const task = make() as Shown;
      const choices = task.textOptions ?? task.options;
      if (!choices || choices.length !== 2 || !task.correctOptionIds) continue;
      firsts.push(choices[0]!.id === task.correctOptionIds[0]);
      answers.push(task.correctOptionIds[0]!);
    }
    check(firsts.length > 10 && firsts.filter(Boolean).length / firsts.length < 0.75, `${lessonId}: the right two-way choice is nearly always the first button`);
    const alternates = answers.every((answer, index) => index === 0 || answer !== answers[index - 1]);
    check(!alternates, `${lessonId}: two-way answers strictly alternate`);
  }
  for (const lessonId of ["y5-space-w1-l1", "y5-space-w2-l1", "y5-space-w3-l1"]) {
    const set = LEVEL_FIVE_LESSON_CONTENT[lessonId]!.createTaskSet();
    const solids = new Set<string>();
    for (let call = 0; call < 12; call += 1) for (const make of set.activities) solids.add(String((make() as Shown).solid));
    check(solids.size >= 3, `${lessonId}: the solid is pinned (${[...solids].join(", ")})`);
  }
  const select = LEVEL_FIVE_LESSON_CONTENT["y5-space-w3-l3"]!.createTaskSet().activities[2]!;
  const validCounts = new Set<number>();
  for (let call = 0; call < 40; call += 1) validCounts.add(((select() as Shown).correctOptionIds ?? []).length);
  check(validCounts.size >= 2, "y5-space-w3-l3: 'Tap ALL' always has the same number of valid nets");
  for (const [week, modes] of [[1, ["nameSolid"]], [2, ["solidParts", "solidFaces"]], [3, ["nameSolid", "solidFaces"]]] as const) {
    for (const attempt of QUIZ_ATTEMPTS) {
      const firstBlock = buildLevelFiveVoyageQuiz(week, attempt).slice(0, 5) as Shown[];
      check(firstBlock.every((task) => (modes as readonly string[]).includes(String(task.mode))), `Level 5 Week ${week} attempt ${attempt} quiz Lesson 1 block is not from Lesson 1`);
    }
  }
  // A resumed quiz must show the questions its saved answers belong to: every build of an attempt's quiz
  // is the same, and the quiz only restores a save whose question fingerprint matches. A retake (a new
  // attempt number) gets its own questions, so it checks the skill rather than memory.
  for (let week = 1; week <= 7; week += 1) {
    const sets = QUIZ_ATTEMPTS.map((attempt) => weeklyQuizFingerprint(buildLevelFiveVoyageQuiz(week, attempt)));
    QUIZ_ATTEMPTS.forEach((attempt, index) => check(sets[index] === weeklyQuizFingerprint(buildLevelFiveVoyageQuiz(week, attempt)), `Level 5 Week ${week} attempt ${attempt} quiz changes between builds, so a resumed quiz shows other questions`));
    const retakes = new Set(Array.from({ length: 200 }, (_, attempt) => weeklyQuizFingerprint(buildLevelFiveVoyageQuiz(week, attempt + 1))));
    check(weeklyQuizFingerprint(buildLevelFiveVoyageQuiz(week, 1)) !== sets[0] && weeklyQuizFingerprint(buildLevelFiveVoyageQuiz(week, 2)) !== weeklyQuizFingerprint(buildLevelFiveVoyageQuiz(week, 1)), `Level 5 Week ${week}: the next attempt got the identical quiz, so a retake repeats it`);
    check(retakes.size >= 10, `Level 5 Week ${week}: retakes draw only ${retakes.size} different quizzes`);
  }
  const quizSource = fs.readFileSync(path.join(process.cwd(), "data/activities/starpath/level5/weeklyQuizzes.ts"), "utf8");
  check(!/Math\.random/.test(quizSource), "Level 5 weekly quizzes must be seeded from the week and attempt, not Math.random()");
  check(/space: \{[^}]*5: buildLevelFiveVoyageQuiz/.test(attemptQuizSource) && /level === "level-5" \? <AttemptQuiz realm="space" level=\{level === "level-1" \? 1 : 5\}/.test(starpathQuizPageSource), "The Level 5 Starpath quiz page must build each attempt's own questions");
  const week1 = getStarpathQuizTasks("level-5", 1)!;
  const swapped = [week1[1]!, week1[0]!, ...week1.slice(2)];
  check(weeklyQuizFingerprint(week1) === weeklyQuizFingerprint(getStarpathQuizTasks("level-5", 1)!) && weeklyQuizFingerprint(week1) !== weeklyQuizFingerprint(swapped) && weeklyQuizFingerprint(week1) !== weeklyQuizFingerprint(getStarpathQuizTasks("level-5", 2)!), "The quiz fingerprint must change whenever the questions do");
  check(/saved\.fingerprint === weeklyQuizFingerprint\(savedTasks\)/.test(voyageQuizSource), "Weekly quizzes must only resume a save made on the same questions");
}

// L5-14: Week 8 Lessons 2-3 teach what the tests assess. Symmetry items are marked by testing the whole
// figure, and both moves in a "two ways" item really land on the purple image.
{
  const lessonContext = { secondsLeft: 300, totalSeconds: 300, elapsedSeconds: 0, difficulty: "medium" as const };
  for (const [lessonId, mode] of [["y5-space-w8-l2", "twoWays"], ["y5-space-w8-l3", "symmetry"]] as const) {
    const slot = LEVEL_FIVE_LESSON_CONTENT[lessonId]!.createTaskSet().activities[2]!;
    const items = Array.from({ length: 16 }, () => slot(lessonContext) as TransformTask).filter((task) => task.mode === mode);
    check(items.length === 8, `${lessonId}: the movement slot must take turns with ${mode} items`);
    check(new Set(items.map((task) => task.correctOptionIds![0] && task.options!.findIndex((option) => option.id === task.correctOptionIds![0]))).size >= 3, `${lessonId}: the ${mode} answer must move between places`);
    for (const task of items) {
      const right = task.options!.find((option) => option.id === task.correctOptionIds![0])!.label;
      if (mode === "symmetry") check(right === symmetriesOf(task.shape), `${lessonId}: symmetry answer "${right}" does not match the figure`);
      else {
        const other = right.replace("A flip in the line, or ", "");
        check(sameShape(task.image!, reflect(task.shape, task.line!)) && sameShape(task.image!, secondMoveImage(task.shape, other)), `${lessonId}: both moves must reach the image`);
      }
      check(inBounds(task.shape, task.bounds) && inBounds(task.image ?? task.shape, task.bounds), `${lessonId}: ${mode} figure leaves the grid`);
    }
    if (mode === "symmetry") check(new Set(items.map((task) => symmetriesOf(task.shape))).size === 4, `${lessonId}: every symmetry answer must come up`);
  }
}

// SP5-10: the wrong-answer sheet and quiz review give every answer in words, never an id such as "b",
// "opp" or "n4" and never raw points: choice labels, "Net 2 of 3", "(3, 4)" and face places.
{
  const lessonContext = { secondsLeft: 300, totalSeconds: 300, elapsedSeconds: 0, difficulty: "medium" as const };
  const tasks = [
    ...Object.values(LEVEL_FIVE_LESSON_CONTENT).flatMap((content) => { const set = content.createTaskSet(); return Array.from({ length: 6 }, (_, call) => set.activities[call % 3]!(lessonContext)); }),
    ...Array.from({ length: 7 }, (_, week) => buildLevelFiveVoyageQuiz(week + 1, 0)).flat(),
  ].filter(isStarpathGridTask);
  for (const task of tasks) {
    const answer = getPracticeTaskCorrectAnswer(task);
    const ids = new Set([...(("textOptions" in task && task.textOptions) || []), ...(("options" in task && task.options) || []), ...(("netOptions" in task && task.netOptions) || [])].map((option) => option.id));
    const routeOrAxes = task.kind === "starpathCoordinate" && (task.render === "commands" || !!task.buildAxes);
    check(routeOrAxes || (!!answer && !ids.has(answer) && !/[{[]|^\d+,\d+$|\d+:\d+/.test(answer)), `${task.kind} ${task.mode}: correct answer "${answer}" is not in words`);
    for (const id of ids) check(choiceWords(task, id) !== id, `${task.kind} ${task.mode}: choice ${id} has no words`);
  }
}

// SP5-27: the Starpath lesson home has the other realms' page margin and calls the lesson a mission.
{
  const missionHome = fs.readFileSync(path.join(process.cwd(), "components/starpath/StarpathMissionHome.tsx"), "utf8");
  const lessonHome = fs.readFileSync(path.join(process.cwd(), "components/lesson/RealmLessonHome.tsx"), "utf8");
  check(/<main className="[^"]*\bp-3 sm:p-5/.test(missionHome), "The Starpath lesson home needs the realm page margin");
  check(lessonHome.includes('{realm === "space" ? "Mission" : "Lesson"} {lessonNumber}'), "The Starpath lesson home badge must say Mission");
}

// SP5-20: the guide's way back stays on screen, and the 8:1 and 8:2 worked examples put the net beside
// the grid. L5-15: the 8:1 tip connects the parts of a brief rather than saying to handle them apart.
{
  const lowerGuide = fs.readFileSync(path.join(process.cwd(), "components/lesson/LowerLessonGuide.tsx"), "utf8");
  check(/sticky bottom-0[^"]*"[^]*\{action\} →/.test(lowerGuide), "The guide's Back to practice must sit in a sticky footer");
  const guides = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/lesson-guides/space/level5.json"), "utf8")) as Record<string, { tip: string; visual?: { rows?: Array<Array<{ type: string; share?: boolean }>> } }>;
  for (const id of ["8:1", "8:2"]) check(guides[id]!.visual!.rows!.some((row) => row.filter((part) => part.type === "visual" && part.share).length === 2), `Guide ${id}: the net and grid must sit side by side`);
  check(!/separately/i.test(guides["8:1"]!.tip), "Guide 8:1 tip must connect the parts of the brief");
}

// L5-16: every Level 5 lesson has its own written coaching, as Ground and Level 1 do, with a short tip.
for (let week = 1; week <= 8; week += 1) {
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    const lessonId = `y5-space-w${week}-l${lesson}`;
    const key = resolveCoachingKey({ realmId: "space", lessonId });
    const authored = STARPATH_LESSON_COACHING[lessonId];
    check(key === lessonId && !!authored && Object.values(authored).every((line) => line.trim().length > 0), `${lessonId}: needs its own written coaching`);
    check(!!authored && authored.tip.split(/\s+/).length <= 15 && !/cyan/i.test(Object.values(authored).join(" ")), `${lessonId}: coaching tip must be under 15 words and never say cyan`);
  }
}

// L5-13: "Fold it up" tells the truth. A six-face net that cannot fold stops at a clash (two faces on
// one side, shown in red); a net that folds, or one with a face missing, never shows a clash. The
// lessons' fold stages show it; the released tests' fold pictures do not.
{
  for (const id of INVALID_NET_IDS) {
    const cells = HEXOMINOES[id]!;
    if (cells.length === 6) check(foldClash(foldTree(cells)!) !== null, `Net ${id} cannot fold but its fold shows no clash`);
  }
  for (const id of VALID_NET_IDS) check(foldClash(foldTree(HEXOMINOES[id]!)!) === null, `Net ${id} folds but its fold shows a clash`);
  check(foldClash(foldTree(HEXOMINOES[VALID_NET_IDS[0]!]!.slice(0, 5))!) === null, "A net with a face missing must not show a clash");
  const netCardSource = fs.readFileSync(path.join(process.cwd(), "components/starpath/StarpathNetCard.tsx"), "utf8");
  check((netCardSource.match(/showClash \/>|showClash\n/g) ?? []).length >= 2 && netCardSource.includes("These two faces land on the same side."), "The lesson fold stages (single net and build) must stop at the clash");
  const assessmentSource = fs.readFileSync(path.join(process.cwd(), "components/starpath/Level5StarpathAssessmentCard.tsx"), "utf8");
  check(!assessmentSource.includes("showClash"), "The released tests' fold pictures must not show the clash");
}

// Level 5 leftovers (30 Dec 2026). Lessons and weekly quizzes, never the frozen tests.
{
  type Drawn = PracticeTask & { prompt?: string; speakText?: string; mode?: string };
  const draws = (lessonId: string, slot: number, n: number) => {
    const set = LEVEL_FIVE_LESSON_CONTENT[lessonId]!.createTaskSet();
    return Array.from({ length: n }, () => set.activities[slot]!() as Drawn);
  };
  const lessonDraws = (lessonId: string, n = 12) => [0, 1, 2].flatMap((slot) => draws(lessonId, slot, n));

  // SP5-14: lessons and quizzes use all 11 cube nets and two dozen six-square shapes that cannot fold.
  check(LESSON_CUBE_NETS.length === 11 && new Set(LESSON_CUBE_NETS.map(shapeKey)).size === 11 && LESSON_CUBE_NETS.every((cells) => foldNet(cells).valid), "Lessons need all 11 different cube nets");
  check(LESSON_NON_NETS.length >= 20 && LESSON_NON_NETS.every((cells) => cells.length === 6 && !foldNet(cells).valid), "Lessons need six-square shapes that cannot fold");
  const shownNets = new Set(["y5-space-w1-l2", "y5-space-w2-l2", "y5-space-w3-l3"].flatMap((id) => lessonDraws(id)).flatMap((task) => (task.kind === "starpathNet" && task.cells ? [shapeKey(task.cells)] : [])));
  check(shownNets.size >= 15, `Net lessons should show many different nets (saw ${shownNets.size})`);

  // Weekly quizzes Weeks 1-7: fifteen questions that differ as the child sees them, a net asked about is
  // drawn only once, no "Fold it up" without a fold button, and the read-aloud is the question itself.
  for (let week = 1; week <= 7; week += 1) {
    for (const attempt of [0, 1, 2, 7]) {
      const quiz = buildLevelFiveVoyageQuiz(week, attempt) as Drawn[];
      check(new Set(quiz.map(quizQuestionKey)).size === 15, `Week ${week} quiz (attempt ${attempt}) repeats a question`);
      check(quiz.every((task) => !/fold it up|across first/i.test(task.prompt ?? "") && task.speakText === task.prompt), `Week ${week} quiz reads a lesson tip aloud or gives one`);
    }
  }
  check(quizQuestionKey({ kind: "starpathNet", mode: "build", netId: "a" }) === quizQuestionKey({ kind: "starpathNet", mode: "build", netId: "b" }), "Two \"Build a net\" questions with different hidden ids are the same question");

  // SP5-11: Week 5 moves go left and down as well as up and right, the number that changed can be both,
  // and the commands to follow are three to five moves in any direction.
  const moves = lessonDraws("y5-space-w5-l1", 30) as CoordTask[];
  const dirs = new Set(moves.flatMap((task) => /moves \d+ squares? (\w+)/.exec(task.prompt)?.[1] ?? []));
  check(["up", "down", "left", "right"].every((dir) => dirs.has(dir)), `Week 5 Lesson 1 moves only ${[...dirs].join(", ")}`);
  check(new Set(moves.filter((task) => task.mode === "moveAxis").map((task) => task.correctOptionIds![0])).size === 3, "Week 5 Lesson 1 \"Which number changed?\" needs across, up and both answers");
  const follows = lessonDraws("y5-space-w5-l2", 30).filter((task): task is CoordTask => task.kind === "starpathCoordinate" && task.mode === "follow");
  check(follows.every((task) => task.givenCommands!.length >= 3 && task.givenCommands!.length <= 5) && new Set(follows.flatMap((task) => task.givenCommands!)).size === 4, "Week 5 Lesson 2 commands should be 3 to 5 moves in all four directions");

  // SP5-25: Week 5 Lesson 3 blocks force a way round, and "Which route?" has one shortest route that misses them.
  for (const task of lessonDraws("y5-space-w5-l3", 20) as CoordTask[]) {
    if (!task.blocked?.length) continue;
    const fewest = fewestMoves(task.start!, task.goal!, task.bounds, task.blocked);
    check(fewest > Math.abs(task.start!.x - task.goal!.x) + Math.abs(task.start!.y - task.goal!.y), "Week 5 Lesson 3 blocked sectors must force a way round");
    if (task.render !== "options") continue;
    const routeOf = (label: string) => label.toLowerCase().split(", ").flatMap((part) => { const [count, dir] = part.split(" "); return Array.from({ length: Number(count) }, () => dir as MoveDir); });
    const clean = task.options!.filter((option) => { const run = runCommands(task.start!, routeOf(option.label), task.bounds, task.blocked); return samePoint(run.end, task.goal!) && run.onGrid && !run.hitBlock; });
    const best = Math.min(...clean.map((option) => routeOf(option.label).length));
    check(best === fewest && clean.filter((option) => routeOf(option.label).length === best).map((option) => option.id).join() === task.correctOptionIds!.join(), `Week 5 "Which route?" must have one shortest clean route: ${task.options!.map((option) => option.label).join(" | ")}`);
  }

  // SP5-12 / SP5-17: Week 7 mirrors stand upright and lie flat in different places, turns go both ways
  // about centres on and off the shape, the rotation lesson only turns, and Week 6 Lesson 3 asks what a slide keeps.
  const reflections = lessonDraws("y5-space-w7-l1", 20) as TransformTask[];
  check(reflections.every((task) => task.mode === "reflect") && new Set(reflections.map((task) => `${task.line!.axis}${task.line!.at}`)).size >= 4 && reflections.some((task) => task.line!.axis === "horizontal"), "Week 7 Lesson 1 needs upright and flat mirror lines in different places");
  const turns = lessonDraws("y5-space-w7-l2", 20) as TransformTask[];
  check(turns.every((task) => task.mode === "rotate") && new Set(turns.map((task) => task.rotation)).size === 3, "Week 7 Lesson 2 must only turn, by a quarter turn either way and a half turn");
  check(turns.some((task) => !task.shape.some((p) => samePoint(p, task.centre!))) && turns.some((task) => task.shape.some((p) => samePoint(p, task.centre!))), "Week 7 Lesson 2 centres should be on and off the shape");
  for (const task of [...reflections, ...turns]) {
    const image = copyImage(task);
    check(inBounds(image, task.bounds) && (!task.expectedShape || image.every((p, i) => samePoint(p, task.expectedShape![i]!))), `Week 7 ${task.mode} image must fit the grid and match the engine`);
    if (!task.expectedShape) check(samePoint(image[task.shape.findIndex((p) => samePoint(p, task.markStart!))]!, task.answer!), `Week 7 ${task.mode} answer must be the marked corner's image`);
  }
  const slides = lessonDraws("y5-space-w6-l1", 20) as TransformTask[];
  check(new Set(slides.filter((task) => task.render === "tap" && !task.expectedShape).map((task) => `${task.answer!.x - task.markStart!.x},${task.answer!.y - task.markStart!.y}`)).size >= 6, "Week 6 Lesson 1 slides need many different moves");
  check(lessonDraws("y5-space-w6-l3", 12).some((task) => /What (changed|stayed the same)\?$/.test(task.prompt ?? "")), "Week 6 Lesson 3 must ask what a slide changes or keeps");

  // SP5-26: Level 5 face counts are typed. SP5-21: solid, Week 5 and Week 7 Lesson 1-2 warm-ups show their own card.
  check(typedCountTask(5, buildLevelFiveVoyageQuiz(2)[0] as never) && !typedCountTask(6, buildLevelFiveVoyageQuiz(2)[0] as never), "Level 5 face counts must be typed (Level 5 only)");
  const focusOf = (id: string) => (LEVEL_FIVE_LESSON_CONTENT[id]!.createTaskSet().teaching() as { l5Focus?: string }).l5Focus;
  check(["y5-space-w1-l1", "y5-space-w2-l1", "y5-space-w3-l1"].every((id) => focusOf(id) === "solids") && focusOf("y5-space-w1-l2") === undefined, "Solid lessons warm up with prism and pyramid nets");
  check(["y5-space-w5-l1", "y5-space-w5-l2", "y5-space-w5-l3"].every((id) => focusOf(id) === "moves") && focusOf("y5-space-w7-l1") === "flip" && focusOf("y5-space-w7-l2") === "turn", "Week 5 and Week 7 warm-ups show their own card");
}

if (failures === 0) {
  console.log(`Starpath Level 5 audit passed: ${lessons} lessons, ${generators} generated lesson tasks, 105 weekly quiz questions and 40 independent assessment items validated.`);
} else {
  console.error(`Starpath Level 5 audit failed with ${failures} problem(s).`);
  process.exit(1);
}
