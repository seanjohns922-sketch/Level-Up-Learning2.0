/* Statistica Level 2 production audit. Validates answer correctness, renderer
 * safety, interaction variety and repeated-call variation across the 8 x 3 scope.
 * Run: npx tsx scripts/audit-statistica-level2.ts
 */
import {
  columnClaimTask,
  compareColumnsTask,
  getStatisticaLevel2TaskSet,
  l2ClaimTask,
  l2CollectTask,
  l2CompareTask,
  l2ReadGraphTask,
  readColumnsTask,
  sameDataDisplayTask,
  STATISTICA_LEVEL2_LESSON_IDS,
  statisticaQuizDataSignature,
} from "@/data/activities/statistica/level2";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";
import { isPracticeTaskSafe } from "@/lib/task-safety";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import level2Guides from "@/data/lesson-guides/statistics/level2.json" with { type: "json" };
import fs from "node:fs";
import { dealsEachVoteOnce, interleaveVotes, MAX_TALLY_MARKS, MAX_VOTES_IN_COLUMN, typedCountRead, votesForCounts } from "@/lib/statistica-level1-hands-on";

let problems = 0;
const check = (condition: boolean, message: string) => {
  if (!condition) { problems += 1; console.error(`FAIL: ${message}`); }
};
const unique = <T,>(v: T[]) => new Set(v).size === v.length;
const inRange = (v: number) => v >= 1 && v <= 12; // Year 2 frequencies

function auditTask(lessonId: string, task: PracticeTask) {
  check(isPracticeTaskSafe(task), `${lessonId}: ${task.kind} must be renderable`);
  check(Boolean((task as { feedback?: { correct?: string } }).feedback?.correct), `${lessonId}: ${task.kind} needs feedback`);

  switch (task.kind) {
    case "statisticaCollect": {
      const ids = new Set(task.categories.map((c) => c.id));
      check(task.categories.length >= 2 && task.items.length >= 4 && task.items.every((it) => ids.has(it.category)), `${lessonId}: collect malformed`);
      const counts = task.categories.map((c) => ({ id: c.id, n: task.items.filter((it) => it.category === c.id).length }));
      const want = /MOST/.test(task.question) ? [...counts].sort((a, b) => b.n - a.n)[0]!.id : [...counts].sort((a, b) => a.n - b.n)[0]!.id;
      check(task.correctOptionIds[0] === want, `${lessonId}: collect answer must match gathered counts`);
      // Votes onto the picture graph: every item becomes one vote card, and every column fits its pictures.
      check(dealsEachVoteOnce(interleaveVotes(task.items, task.categories), task.items), `${lessonId}: collect votes must be every item once`);
      check(counts.every((c) => c.n <= MAX_VOTES_IN_COLUMN), `${lessonId}: collect has a column too tall for the picture graph`);
      break;
    }
    case "statisticaSort": {
      const ids = new Set(task.categories.map((c) => c.id));
      check(task.categories.length >= 2 && task.items.length >= 2 && task.items.every((it) => ids.has(it.category)), `${lessonId}: sort malformed`);
      // Groups must not overlap: fruit and vegetables are food too.
      const labels = task.categories.map((c) => c.label.toLowerCase());
      check(!(labels.includes("food") && labels.some((label) => label === "fruit" || label === "vegetable")), `${lessonId}: sort groups overlap (${labels.join(", ")})`);
      // An animal people also eat fits a food group as well as Animals.
      const eaten = new Set(["fish", "chicken", "prawn", "lamb"]);
      check(!(labels.some((label) => label.includes("food")) && task.items.some((item) => eaten.has(item.label.toLowerCase()))), `${lessonId}: an item fits both Animals and a food group`);
      // Drag into the groups: at most four hoops, so they sit two by two.
      check(task.categories.length <= 4, `${lessonId}: sort has more groups than the hoops can show`);
      break;
    }
    case "statisticaTally": {
      check(task.count >= 1 && task.count <= MAX_TALLY_MARKS, `${lessonId}: tally count out of range for the tap-to-draw box`);
      if (task.mode === "read") {
        const ans = task.options?.find((o) => o.id === task.correctOptionIds?.[0]);
        check(task.correctOptionIds?.length === 1 && ans?.label === String(task.count), `${lessonId}: tally read answer must match marks`);
      }
      break;
    }
    case "statisticaGraph": {
      check(task.categories.length >= 2 && task.categories.every((c) => inRange(c.count)), `${lessonId}: graph counts must be 1..12`);
      // Only one display is drawn, so the prompt must not point at another one.
      check(!/(picture|column) graph and this/i.test(task.prompt), `${lessonId}: prompt points at a display that is not shown`);
      if (task.mode === "build" && task.display !== "columns") {
        // Votes onto the picture graph: one vote card for each vote, so the finished graph matches the data.
        const votes = votesForCounts(task.categories);
        check(task.categories.every((c) => votes.filter((v) => v.category === c.id).length === c.count), `${lessonId}: build votes must match the data`);
        check(task.categories.every((c) => c.count <= MAX_VOTES_IN_COLUMN), `${lessonId}: build has a column too tall for the picture graph`);
      }
      if (task.mode !== "build") {
        const ids = new Set(task.options?.map((o) => o.id));
        check(task.correctOptionIds?.length === 1 && ids.has(task.correctOptionIds[0]!), `${lessonId}: graph ${task.mode} needs one valid answer`);
      }
      if (task.mode === "compare") {
        const [a, b] = task.categories;
        const truth = a!.count > b!.count ? "a" : a!.count < b!.count ? "b" : "eq";
        check(task.correctOptionIds?.[0] === truth, `${lessonId}: compare answer must match counts`);
      }
      if (task.mode === "read" || task.mode === "claim") {
        // "which category" reads must name a real category; number reads must equal a count.
        const opts = task.options ?? [];
        const answerId = task.correctOptionIds?.[0];
        if (opts.every((o) => task.categories.some((c) => c.id === o.id))) {
          check(task.categories.some((c) => c.id === answerId), `${lessonId}: category read answer must be real`);
        } else if (task.mode === "read") {
          const n = Number(opts.find((o) => o.id === answerId)?.label);
          check(task.categories.some((c) => c.count === n), `${lessonId}: frequency read answer ${n} must equal a count`);
        }
      }
      break;
    }
    case "statisticaTapGraph": {
      const ordered = [...task.categories].sort((a, b) => task.ask === "most" ? b.count - a.count : a.count - b.count);
      check(task.categories.length >= 3 && unique(task.categories.map((c) => c.count)), `${lessonId}: tap graph needs distinct counts`);
      check(task.correctCategoryId === ordered[0]!.id, `${lessonId}: tap graph answer must be the ${task.ask}`);
      break;
    }
    case "statisticaRank": {
      const ordered = [...task.categories].sort((a, b) => task.direction === "most-to-least" ? b.count - a.count : a.count - b.count).map((c) => c.id);
      check(task.categories.length === 3 && unique(task.categories.map((c) => c.count)), `${lessonId}: rank needs distinct counts`);
      check(task.correctOrderIds.length === 3 && task.correctOrderIds.every((id, i) => id === ordered[i]), `${lessonId}: rank order must match counts`);
      break;
    }
    case "statisticaGap": {
      const [a, b] = task.categories;
      const diff = Math.abs(a!.count - b!.count);
      const larger = a!.count > b!.count ? a! : b!;
      check(task.categories.length === 2 && diff >= 1, `${lessonId}: gap needs a difference`);
      check(task.difference === diff && task.largerCategoryId === larger.id, `${lessonId}: gap answer must match counts`);
      break;
    }
    case "statisticaTable": {
      check(task.rows.length >= 2 && task.rows.every((r) => inRange(r.count)), `${lessonId}: table counts must be 1..12`);
      if (task.mode === "select") check(Boolean(task.correctRowId && task.rows.some((r) => r.id === task.correctRowId)), `${lessonId}: table select needs a real row`);
      else check(Boolean(task.answerCount && task.rows.some((r) => r.count === task.answerCount)), `${lessonId}: table count answer must be shown`);
      break;
    }
    default:
      break;
  }
}

function family(task: PracticeTask) {
  if (task.kind === "statisticaGraph") return `graph:${task.mode}`;
  if (task.kind === "statisticaTally") return `tally:${task.mode}`;
  if (task.kind === "statisticaTable") return `table:${task.mode}`;
  return task.kind.replace("statistica", "").toLowerCase();
}
function fingerprint(task: PracticeTask) {
  const r = { ...(task as unknown as Record<string, unknown>) };
  delete r.target; delete r.feedback; delete r.speakText;
  return JSON.stringify(r);
}

const coverage: Array<{ lesson: string; teach: string; a1: string; a2: string; a3: string; columns: boolean }> = [];
let taskCount = 0;
let sawColumns = false;

for (const lessonId of STATISTICA_LEVEL2_LESSON_IDS) {
  const sample = getStatisticaLevel2TaskSet(lessonId);
  check(Boolean(sample), `${lessonId}: missing task set`);
  if (!sample) continue;

  const teaching = sample.teaching() as PracticeTask;
  const activities = sample.activities.map((a) => a() as PracticeTask);
  const week = Number(/-w(\d+)-/.exec(lessonId)?.[1] ?? 0);
  const families = activities.map(family);
  const hasColumns = activities.some((t) => t.kind === "statisticaGraph" && t.display === "columns");
  if (hasColumns) sawColumns = true;
  coverage.push({ lesson: lessonId.replace("y2-statistics-", ""), teach: family(teaching), a1: families[0]!, a2: families[1]!, a3: families[2]!, columns: hasColumns });

  if (week >= 2) check(new Set(families).size >= 2, `${lessonId}: cannot repeat one interaction family three times`);

  for (let round = 0; round < 8; round += 1) {
    const set = getStatisticaLevel2TaskSet(lessonId)!;
    for (const task of [set.teaching(), ...set.activities.map((a) => a())] as PracticeTask[]) {
      taskCount += 1;
      auditTask(lessonId, task);
    }
  }

  // A lesson's teaching question and its first three draws of each activity
  // never repeat one another, whatever order the activities come in.
  const lesson = getStatisticaLevel2TaskSet(lessonId)!;
  const shownInLesson = [lesson.teaching(), ...[0, 1, 2].flatMap(() => lesson.activities.map((a) => a()))].map((task) => fingerprint(task as PracticeTask));
  check(new Set(shownInLesson).size === shownInLesson.length, `${lessonId}: a lesson question repeats the teaching question or another draw`);

  sample.activities.forEach((_, slot) => {
    const vs = getStatisticaLevel2TaskSet(lessonId)!;
    const sigs = Array.from({ length: 12 }, () => fingerprint(vs.activities[slot]!() as PracticeTask));
    check(new Set(sigs).size >= 5, `${lessonId} activity ${slot + 1}: needs >=5 variants across 12 calls`);
  });
}

// Weekly quizzes (Weeks 1-5): real survey categories, no repeated question,
// answers checked like lesson tasks, and the right option not always in one place.
const quizSignatures = new Set<string>();
const answerPositions = new Set<number>();
for (let week = 1; week <= 5; week += 1) {
  const quiz = getStatisticaWeeklyQuizTasks(2, week) ?? [];
  check(quiz.length === 15, `Level 2 Week ${week} quiz needs 15 questions, found ${quiz.length}`);
  const weekData = quiz.map(statisticaQuizDataSignature).filter((data): data is string => data !== null);
  check(new Set(weekData).size === weekData.length, `Level 2 Week ${week} quiz shows the same data set twice`);
  for (const task of quiz) {
    auditTask(`quiz w${week}`, task);
    const shown = task as { prompt: string; categories?: Array<{ label: string; count?: number }>; rows?: Array<{ label: string; count: number }>; options?: Array<{ id: string }>; correctOptionIds?: string[] };
    const labels = (shown.categories ?? shown.rows ?? []).map((c) => c.label);
    check(labels.every((label) => !/^\w+ [A-D]$/.test(label)), `quiz w${week}: "${shown.prompt}" uses placeholder categories (${labels.join(", ")})`);
    const signature = JSON.stringify([task.kind, shown.prompt, (shown.categories ?? shown.rows ?? []).map((c) => `${c.label}:${c.count ?? ""}`)]);
    check(!quizSignatures.has(signature), `quiz w${week}: "${shown.prompt}" repeats an earlier question`);
    quizSignatures.add(signature);
    if (shown.options && shown.options.length > 2 && shown.correctOptionIds?.length === 1) answerPositions.add(shown.options.findIndex((o) => o.id === shown.correctOptionIds![0]));
  }
}
check(answerPositions.size >= 3, `Level 2 quiz answers must not sit in the same option position (positions used: ${[...answerPositions].join(", ")})`);

// Answer positions over many rounds (15 Dec sweep): no option slot is never or nearly always
// right, true/false claims do not alternate, a false claim is not always the shortest column,
// and ties do not follow the round number.
const ROUNDS = 240;
type Choice = { options?: Array<{ id: string }>; correctOptionIds?: string[]; categories?: Array<{ id: string; count: number }> };
const slotOf = (task: Choice) => task.options!.findIndex((o) => o.id === task.correctOptionIds![0]);
for (const [name, gen] of [["read pictures", l2ReadGraphTask], ["read columns", readColumnsTask], ["same data", sameDataDisplayTask]] as const) {
  const slots = Array.from({ length: ROUNDS }, (_, round) => slotOf(gen(round, 1) as Choice));
  for (let slot = 0; slot < 4; slot += 1) {
    const share = slots.filter((value) => value === slot).length / ROUNDS;
    check(share >= 0.1 && share <= 0.45, `${name}: the answer sits in slot ${slot + 1} on ${Math.round(share * 100)}% of rounds`);
  }
}
const collectColumns = Array.from({ length: ROUNDS }, (_, round) => {
  const task = l2CollectTask(round, 1) as unknown as { categories: Array<{ id: string }>; correctOptionIds: string[] };
  return task.categories.findIndex((c) => c.id === task.correctOptionIds[0]);
});
check(new Set(collectColumns).size === 4, `collect: the answer only ever sits in columns ${[...new Set(collectColumns)].map((c) => c + 1).join(", ")}`);
for (const [name, gen] of [["claim pictures", l2ClaimTask], ["claim columns", columnClaimTask]] as const) {
  const tasks = Array.from({ length: ROUNDS }, (_, round) => gen(round, 1) as Choice & { prompt: string });
  const answers = tasks.map((task) => task.correctOptionIds![0]);
  const changes = answers.filter((answer, index) => index > 0 && answer !== answers[index - 1]).length;
  check(changes < (ROUNDS - 1) * 0.75, `${name}: true and false alternate (${changes} changes in ${ROUNDS - 1})`);
  const falseSubjects = tasks.filter((task) => task.correctOptionIds![0] === "f").map((task) => {
    const counts = [...task.categories!].sort((a, b) => a.count - b.count);
    return counts.findIndex((c) => task.prompt.startsWith(`${(task.categories as unknown as Array<{ id: string; label: string }>).find((x) => x.id === c.id)!.label} `));
  });
  check(new Set(falseSubjects).size >= 2, `${name}: a false claim is always about the same column`);
}
for (const [name, gen] of [["compare pictures", l2CompareTask], ["compare columns", compareColumnsTask]] as const) {
  const tasks = Array.from({ length: ROUNDS }, (_, round) => gen(round, 1) as Choice & { feedback: { correct: string } });
  const slots = tasks.map(slotOf);
  for (let slot = 0; slot < 3; slot += 1) check(slots.includes(slot), `${name}: the answer never sits in slot ${slot + 1}`);
  for (let phase = 0; phase < 3; phase += 1) {
    const ties = tasks.filter((task, round) => round % 3 === phase && task.correctOptionIds![0] === "eq").length;
    check(ties > 0 && ties < ROUNDS / 3, `${name}: ties follow the round number (phase ${phase}: ${ties})`);
  }
  for (const task of tasks) {
    const tie = task.correctOptionIds![0] === "eq";
    check(tie === /equal/.test(task.feedback.correct), `${name}: the right-answer line "${task.feedback.correct}" does not fit the answer`);
  }
}

// Week 4 Lesson 1 builds the same data two ways: each column graph rebuilds the picture graph before it.
{
  const set = getStatisticaLevel2TaskSet("y2-statistics-w4-l1")!;
  for (let draw = 0; draw < 6; draw += 1) {
    const [pictures, columns] = [set.activities[0]!(), set.activities[1]!()] as Array<{ display?: string; categories?: Array<{ label: string; count: number }> }>;
    const data = (task: typeof pictures) => JSON.stringify(task.categories?.map((c) => `${c.label}:${c.count}`));
    check(pictures.display === "pictures" && columns.display === "columns" && data(pictures) === data(columns), `w4-l1 draw ${draw + 1}: the column graph does not rebuild the picture graph's data`);
  }
}

check(STATISTICA_LEVEL2_LESSON_IDS.length === 18, `Level 2 should have 18 lessons (6 weeks), found ${STATISTICA_LEVEL2_LESSON_IDS.length}`);
check(sawColumns, "Level 2 must use column graphs somewhere");

// Week 2 teaches lists and tables, so its guides draw a table, never a bar graph.
for (const key of ["2:2", "2:3"]) {
  const visual = JSON.stringify((level2Guides as Record<string, { visual?: unknown }>)[key]?.visual ?? {});
  check(!visual.includes('"kind":"bars"'), `Guide ${key} teaches a table but draws a bar graph.`);
}

// L2-ST-J02: every Level 2 count read off a tally or a graph is typed, in lessons and quizzes.
for (const lessonId of STATISTICA_LEVEL2_LESSON_IDS) {
  for (const make of getStatisticaLevel2TaskSet(lessonId)!.activities) {
    const task = make();
    const numeric = (task.kind === "statisticaTally" || task.kind === "statisticaGraph") && (task.options ?? []).length > 0 && (task.options ?? []).every((option) => /^\d+$/.test(option.label));
    if (numeric) check(typedCountRead(2, task), `${lessonId}: a ${task.kind} count is pressed from buttons instead of typed`);
  }
}
// L2-ST-02 and L2-ST-J01: the cards keep Level 2's typed "how many more", pick-and-drop votes, no tally counter and no quiz ticks.
{
  const source = (file: string) => fs.readFileSync(file, "utf8");
  check(source("components/statistica/StatisticaActiveCards.tsx").includes("level === 1 || level === 2 ? <TypedGap"), "Level 2 \"How many more?\" is not typed");
  check(source("components/statistica/StatisticaGraphCard.tsx").includes("const pickThenDrop = level === 1 || level === 2;"), "Level 2 votes are not picked up and dropped");
  check(source("components/statistica/StatisticaTallyCard.tsx").includes("task.observations || level === 2 ? null"), "Level 2 tally shows a running count");
  check(source("components/starpath/StarpathVoyageQuiz.tsx").includes('realm === "statistics" && levelNumber >= 1 && levelNumber <= 3'), "Level 2 Statistica quizzes still tick answers");
}

// LATER-067: a table lesson does not keep meeting the same table, nor one answer again and again.
{
  const set = getStatisticaLevel2TaskSet("y2-statistics-w2-l3")!;
  const tables: string[] = [], answers: number[] = [];
  for (let i = 0; i < 8; i++) for (const make of set.activities) {
    const t = make() as PracticeTask & { rows?: { count: number }[]; categories?: { count: number }[]; answerCount?: number; correctOptionIds?: string[] };
    tables.push(JSON.stringify((t.rows ?? t.categories ?? []).map((r) => [(r as { label?: string }).label, r.count])));
    const answer = t.answerCount ?? Number(t.correctOptionIds?.[0]?.replace(/^n/, ""));
    if (Number.isFinite(answer)) answers.push(answer);
  }
  const most = (xs: (string | number)[]) => Math.max(...[...new Set(xs)].map((x) => xs.filter((y) => y === x).length));
  check(most(tables) <= 4, `Week 2 Lesson 3 shows one table ${most(tables)} times in 24 questions`);
  check(most(answers) <= 3, `Week 2 Lesson 3 gives one answer ${most(answers)} times in 16 count questions`);
}

console.log("\nStatistica Level 2 activity coverage");
console.table(coverage);

if (problems > 0) {
  console.error(`\nStatistica Level 2 audit failed with ${problems} problem(s).`);
  process.exit(1);
}
console.log(`Statistica Level 2 audit passed: 18 lessons, ${taskCount} generated tasks validated.`);
