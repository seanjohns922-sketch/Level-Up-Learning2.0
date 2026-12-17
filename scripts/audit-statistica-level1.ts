/* Statistica Level 1 production audit (6-week / 18-lesson structure). Validates
 * answer correctness, renderer safety, interaction variety and repeated-call
 * variation. Run: npx tsx scripts/audit-statistica-level1.ts
 */
import { getStatisticaLevel1TaskSet, STATISTICA_LEVEL1_LESSON_IDS } from "@/data/activities/statistica/level1";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";
import { isPracticeTaskSafe } from "@/lib/task-safety";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { interleaveVotes, MAX_TALLY_MARKS, votesForCounts } from "@/lib/statistica-level1-hands-on";

let problems = 0;
const check = (condition: boolean, message: string) => {
  if (!condition) { problems += 1; console.error(`FAIL: ${message}`); }
};
const unique = <T,>(v: T[]) => new Set(v).size === v.length;
const inRange = (v: number) => v >= 1 && v <= 20; // Year 1 with Codex's raised ranges

const WEATHER = /\b(Sunny|Cloudy|Rainy)\b/;
// Level 1 hands-on: a picture graph column takes about 6 pictures before they shrink, and never more than 12.
const MAX_VOTES_IN_COLUMN = 12;
const sameVotes = (a: { id: string }[], b: { id: string }[]) => a.length === b.length && new Set(a.map((v) => v.id)).size === a.length && a.every((v) => b.some((w) => w.id === v.id));
function auditTask(lessonId: string, task: PracticeTask) {
  check(isPracticeTaskSafe(task), `${lessonId}: ${task.kind} must be renderable`);
  // Weather is recorded, not chosen or voted for.
  const words = JSON.stringify({ p: (task as { prompt?: string }).prompt, o: (task as { options?: unknown }).options, f: (task as { feedback?: unknown }).feedback });
  if (WEATHER.test(words)) check(!/\bchose\b|\bvotes?\b|most popular/i.test(words), `${lessonId}: weather data is described as chosen or voted for: ${words.slice(0, 160)}`);
  check(Boolean((task as { feedback?: { correct?: string } }).feedback?.correct), `${lessonId}: ${task.kind} needs feedback`);

  switch (task.kind) {
    case "statisticaCollect": {
      const ids = new Set(task.categories.map((c) => c.id));
      check(task.categories.length >= 2 && task.items.length >= 4 && task.items.every((it) => ids.has(it.category)), `${lessonId}: collect malformed`);
      const counts = task.categories.map((c) => ({ id: c.id, n: task.items.filter((it) => it.category === c.id).length }));
      const want = /MOST/.test(task.question) ? [...counts].sort((a, b) => b.n - a.n)[0]!.id : [...counts].sort((a, b) => a.n - b.n)[0]!.id;
      check(task.correctOptionIds[0] === want, `${lessonId}: collect answer must match gathered counts`);
      // Votes onto the picture graph: every item becomes one vote card, and every column fits its pictures.
      check(sameVotes(interleaveVotes(task.items, task.categories), task.items), `${lessonId}: collect votes must be every item once`);
      check(counts.every((c) => c.n <= MAX_VOTES_IN_COLUMN), `${lessonId}: collect has a column too tall for the picture graph`);
      break;
    }
    case "statisticaSort": {
      const ids = new Set(task.categories.map((c) => c.id));
      check(task.categories.length >= 2 && task.items.length >= 2 && task.items.every((it) => ids.has(it.category)), `${lessonId}: sort malformed`);
      break;
    }
    case "statisticaTally": {
      check(task.count >= 1 && task.count <= MAX_TALLY_MARKS, `${lessonId}: tally count out of range (the tally box draws up to ${MAX_TALLY_MARKS} marks)`);
      if (task.mode === "read") {
        const ans = task.options?.find((o) => o.id === task.correctOptionIds?.[0]);
        check(task.correctOptionIds?.length === 1 && ans?.label === String(task.count), `${lessonId}: tally read answer must match marks`);
      }
      break;
    }
    case "statisticaGraph": {
      check(task.categories.length >= 2 && task.categories.every((c) => inRange(c.count)), `${lessonId}: graph counts must be 1..20`);
      if (task.mode === "build") {
        // Vote cards for building: one per vote, so a column filled with its own votes matches the data.
        const votes = votesForCounts(task.categories);
        check(task.categories.every((c) => votes.filter((v) => v.category === c.id).length === c.count), `${lessonId}: build vote cards must match each column's count`);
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
      check(task.rows.length >= 2 && task.rows.every((r) => inRange(r.count)), `${lessonId}: table counts must be 1..20`);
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

const coverage: Array<{ lesson: string; teach: string; a1: string; a2: string; a3: string }> = [];
let taskCount = 0;

for (const lessonId of STATISTICA_LEVEL1_LESSON_IDS) {
  const sample = getStatisticaLevel1TaskSet(lessonId);
  check(Boolean(sample), `${lessonId}: missing task set`);
  if (!sample) continue;

  const teaching = sample.teaching() as PracticeTask;
  const activities = sample.activities.map((a) => a() as PracticeTask);
  const week = Number(/-w(\d+)-/.exec(lessonId)?.[1] ?? 0);
  const families = activities.map(family);
  coverage.push({ lesson: lessonId.replace("y1-statistics-", ""), teach: family(teaching), a1: families[0]!, a2: families[1]!, a3: families[2]! });

  if (week >= 2) check(new Set(families).size >= 2, `${lessonId}: cannot repeat one interaction family three times`);

  for (let round = 0; round < 8; round += 1) {
    const set = getStatisticaLevel1TaskSet(lessonId)!;
    for (const task of [set.teaching(), ...set.activities.map((a) => a())] as PracticeTask[]) {
      taskCount += 1;
      auditTask(lessonId, task);
    }
  }

  sample.activities.forEach((_, slot) => {
    const vs = getStatisticaLevel1TaskSet(lessonId)!;
    const sigs = Array.from({ length: 12 }, () => fingerprint(vs.activities[slot]!() as PracticeTask));
    check(new Set(sigs).size >= 5, `${lessonId} activity ${slot + 1}: needs >=5 variants across 12 calls`);
  });
}

check(STATISTICA_LEVEL1_LESSON_IDS.length === 18, `Level 1 should have 18 lessons (6 weeks), found ${STATISTICA_LEVEL1_LESSON_IDS.length}`);

// Weekly quizzes: five questions from each lesson, made by that lesson's own
// activities (so they match what was taught), every question different.
for (let week = 1; week <= 5; week += 1) {
  const quiz = getStatisticaWeeklyQuizTasks(1, week) ?? [];
  check(quiz.length === 15, `Week ${week} quiz needs 15 questions, found ${quiz.length}`);
  check(new Set(quiz.map((task) => JSON.stringify(task))).size === quiz.length, `Week ${week} quiz repeats a question`);
  quiz.forEach((task, index) => {
    const lessonId = `y1-statistics-w${week}-l${Math.floor(index / 5) + 1}`;
    const taught = new Set(Array.from({ length: 6 }, () => getStatisticaLevel1TaskSet(lessonId)!.activities.map((make) => make().kind)).flat());
    check(taught.has(task.kind), `Week ${week} quiz Q${index + 1}: ${task.kind} is not an activity in ${lessonId}`);
    auditTask(`Week ${week} quiz Q${index + 1}`, task);
    taskCount += 1;
  });
}
check(getStatisticaWeeklyQuizTasks(1, 6) === null, "Week 6 leads to the post-test, so it has no weekly quiz");

console.log("\nStatistica Level 1 activity coverage");
console.table(coverage);

if (problems > 0) {
  console.error(`\nStatistica Level 1 audit failed with ${problems} problem(s).`);
  process.exit(1);
}
console.log(`Statistica Level 1 audit passed: 18 lessons, ${taskCount} generated tasks validated.`);
