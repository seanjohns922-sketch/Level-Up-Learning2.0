/* Statistica Level 4 production audit (6-week / 18-lesson structure). Validates
 * answer correctness for the new many-to-one pictograph and distribution-shape
 * tasks (plus spiralled Year-3 graphs/tables), renderer safety, interaction
 * variety and repeated-call variation. Run: npx tsx scripts/audit-statistica-level4.ts
 */
import { getStatisticaLevel4TaskSet, STATISTICA_LEVEL4_LESSON_IDS } from "@/data/activities/statistica/level4";
import { isPracticeTaskSafe } from "@/lib/task-safety";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { readFileSync } from "node:fs";

let problems = 0;
const check = (condition: boolean, message: string) => {
  if (!condition) { problems += 1; console.error(`FAIL: ${message}`); }
};
const inRange = (v: number) => v >= 1 && v <= 15;
// Year-4 column graphs scale into the 40s (by 10s), so graph/inference reads
// carry two-digit counts; shape/table stay small (0-4 frequencies).
const inRangeGraph = (v: number) => v >= 1 && v <= 50;
const argmax = (f: number[]) => f.reduce((best, v, i) => (v > f[best]! ? i : best), 0);
const bucket = (i: number) => (i <= 1 ? "low" : i === 2 ? "middle" : "high");
const variance = (f: number[]) => {
  const n = f.reduce((a, b) => a + b, 0);
  const mean = f.reduce((s, v, i) => s + v * i, 0) / n;
  return f.reduce((s, v, i) => s + v * (i - mean) ** 2, 0) / n;
};

function auditTask(lessonId: string, task: PracticeTask) {
  check(isPracticeTaskSafe(task), `${lessonId}: ${task.kind} must be renderable`);
  check(Boolean((task as { feedback?: { correct?: string } }).feedback?.correct), `${lessonId}: ${task.kind} needs feedback`);

  switch (task.kind) {
    case "statisticaPictograph": {
      check([2, 5, 10].includes(task.keyUnits), `${lessonId}: pictograph key must be 2/5/10`);
      check(Boolean(task.unitNoun) && Boolean(task.symbolLabel), `${lessonId}: pictograph needs a unit + symbol`);
      check(task.categories.length >= 2 && task.categories.every((c) => c.count > 0), `${lessonId}: pictograph rows malformed`);
      // Every total must be a whole or half number of symbols.
      check(task.categories.every((c) => (c.count * 2) % task.keyUnits === 0), `${lessonId}: pictograph totals must be whole/half symbols`);
      if (task.mode === "build") {
        check(task.categories.every((c) => c.count % task.keyUnits === 0), `${lessonId}: build totals must be whole symbols`);
      } else {
        const ids = new Set((task.options ?? []).map((o) => o.id));
        check((task.options?.length ?? 0) >= 3 && task.correctOptionIds?.length === 1 && ids.has(task.correctOptionIds![0]!), `${lessonId}: pictograph ${task.mode} needs one valid answer`);
        const answer = Number((task.options ?? []).find((o) => o.id === task.correctOptionIds![0])?.label);
        if (task.mode === "compare") {
          const counts = task.categories.map((c) => c.count);
          check(answer === Math.max(...counts) - Math.min(...counts), `${lessonId}: pictograph compare answer must equal the difference`);
        } else {
          check(task.categories.some((c) => c.count === answer), `${lessonId}: pictograph ${task.mode} answer must be a row total`);
        }
      }
      break;
    }
    case "statisticaShape": {
      const ids = new Set(task.options.map((o) => o.id));
      check(task.options.length >= 2 && task.correctOptionIds.length === 1 && ids.has(task.correctOptionIds[0]!), `${lessonId}: shape needs one valid answer`);
      check(task.categories.length >= 2 && task.categories.every((c) => inRange(c.count)), `${lessonId}: shape counts must be 1..15`);
      const fa = task.categories.map((c) => c.count);
      const answer = task.correctOptionIds[0]!;
      if (task.mode === "concentrated") {
        check(bucket(argmax(fa)) === answer, `${lessonId}: concentrated answer must match the tallest columns`);
      } else if (task.mode === "spread") {
        if (answer === "even") check(Math.max(...fa) - Math.min(...fa) <= 2, `${lessonId}: 'even' spread must be near-uniform`);
        else check(bucket(argmax(fa)) === answer, `${lessonId}: spread answer must match the peak`);
      } else {
        check(Boolean(task.categoriesB) && task.categoriesB!.every((c) => inRange(c.count)), `${lessonId}: ${task.mode} needs a valid second data set`);
        const fb = task.categoriesB!.map((c) => c.count);
        if (task.mode === "investigateAgain") {
          // Week 6 Lesson 2: two classes' results for one survey; the answer must be true of both graphs.
          const more = fb.flatMap((value, i) => (value > fa[i]! ? [`c${i}`] : []));
          const topA = argmax(fa), topB = argmax(fb);
          check(fa.filter((v) => v === fa[topA]).length === 1 && fb.filter((v) => v === fb[topB]).length === 1, `${lessonId}: each class needs one clear favourite`);
          if (/MORE/.test(task.prompt)) check(more.length === 1 && answer === more[0], `${lessonId}: exactly one category has more in Class 4B, and it is the answer`);
          else if (/same favourite/.test(task.prompt)) check(answer === (topA === topB ? "same" : "different"), `${lessonId}: the same-favourite answer must match both graphs`);
          else check(answer === `c${topB}`, `${lessonId}: Class 4B's favourite must be its tallest column`);
        } else if (task.mode === "variation") {
          check(variance(fa) !== variance(fb), `${lessonId}: variation sets must differ in spread`);
          check(answer === (variance(fa) > variance(fb) ? "a" : "b"), `${lessonId}: variation answer must be the more-spread set`);
        } else {
          check(argmax(fa) !== argmax(fb), `${lessonId}: compare sets must peak at different values`);
          check(answer === (argmax(fa) > argmax(fb) ? "a" : "b"), `${lessonId}: compare answer must be the higher-peaking set`);
        }
      }
      break;
    }
    case "statisticaGraph": {
      check(task.categories.length >= 2 && task.categories.every((c) => inRangeGraph(c.count)), `${lessonId}: graph counts must be 1..50`);
      if (task.mode !== "build") {
        const ids = new Set(task.options?.map((o) => o.id));
        check(task.correctOptionIds?.length === 1 && ids.has(task.correctOptionIds[0]!), `${lessonId}: graph ${task.mode} needs one valid answer`);
      }
      if (task.mode === "read") {
        const opts = task.options ?? [];
        const answerId = task.correctOptionIds?.[0];
        if (opts.every((o) => task.categories.some((c) => c.id === o.id))) {
          check(task.categories.some((c) => c.id === answerId), `${lessonId}: category read answer must be real`);
        } else {
          const n = Number(opts.find((o) => o.id === answerId)?.label);
          check(task.categories.some((c) => c.count === n), `${lessonId}: frequency read answer must equal a count`);
        }
      }
      break;
    }
    case "statisticaTable": {
      check(task.rows.length >= 2 && task.rows.every((r) => inRange(r.count)), `${lessonId}: table counts must be 1..15`);
      if (task.mode === "select") check(Boolean(task.correctRowId && task.rows.some((r) => r.id === task.correctRowId)), `${lessonId}: table select needs a real row`);
      else check(Boolean(task.answerCount && task.rows.some((r) => r.count === task.answerCount)), `${lessonId}: table count answer must be shown`);
      break;
    }
    case "statisticaInference": {
      const ids = new Set(task.options.map((o) => o.id));
      check(task.options.length >= 3 && task.correctOptionIds.length === 1 && ids.has(task.correctOptionIds[0]!), `${lessonId}: inference needs one valid answer`);
      check(task.categories.length >= 2 && task.categories.every((c) => inRangeGraph(c.count)), `${lessonId}: inference graph counts must be 1..50`);
      break;
    }
    case "statisticaInvestigation": {
      const step = task.buildStep ?? 1;
      check(task.surveys.length === 4, `${lessonId}: investigation must offer 4 survey choices`);
      const questions = new Set(task.surveys.map((s) => s.question));
      check(questions.size === 4, `${lessonId}: the 4 survey choices must be distinct`);
      for (const s of task.surveys) {
        check(s.categories.length >= 2 && s.categories.every((c) => inRangeGraph(c.count) && c.count % step === 0), `${lessonId}: survey counts must be buildable multiples of ${step}`);
        check(s.analyses.length >= 2 && s.analyses.length <= 3, `${lessonId}: each survey needs 2-3 analysis questions`);
        const total = s.categories.reduce((a, c) => a + c.count, 0);
        const counts = s.categories.map((c) => c.count);
        const diff = Math.max(...counts) - Math.min(...counts);
        for (const a of s.analyses) {
          const opts = new Set(a.options.map((o) => o.id));
          check(a.options.length >= 2 && a.correctOptionIds.length === 1 && opts.has(a.correctOptionIds[0]!), `${lessonId}: analysis needs one valid answer`);
          // A numeric answer (id like "n120") must equal a real quantity; a
          // category answer must be one of the survey's categories.
          if (a.correctOptionIds[0]!.startsWith("n")) {
            const nv = Number(a.correctOptionIds[0]!.slice(1));
            check(nv === total || nv === diff, `${lessonId}: numeric analysis answer must equal the total or the difference`);
          } else {
            check(s.categories.some((c) => c.id === a.correctOptionIds[0]), `${lessonId}: category analysis answer must be a real category`);
          }
        }
      }
      break;
    }
    default:
      break;
  }
}

function family(task: PracticeTask) {
  if (task.kind === "statisticaPictograph") return `pictograph:${task.mode}`;
  if (task.kind === "statisticaShape") return `shape:${task.mode}`;
  if (task.kind === "statisticaGraph") return `graph:${task.mode}`;
  if (task.kind === "statisticaTable") return `table:${task.mode}`;
  if (task.kind === "statisticaInvestigation") return "investigation";
  return task.kind.replace("statistica", "").toLowerCase();
}
function fingerprint(task: PracticeTask) {
  const r = { ...(task as unknown as Record<string, unknown>) };
  delete r.target; delete r.feedback; delete r.speakText;
  return JSON.stringify(r);
}

const coverage: Array<{ lesson: string; teach: string; a1: string; a2: string; a3: string }> = [];
let taskCount = 0;
let sawPictoRead = false;
let sawPictoBuild = false;
let sawConcentrated = false;
let sawVariation = false;

for (const lessonId of STATISTICA_LEVEL4_LESSON_IDS) {
  const sample = getStatisticaLevel4TaskSet(lessonId);
  check(Boolean(sample), `${lessonId}: missing task set`);
  if (!sample) continue;

  const teaching = sample.teaching() as PracticeTask;
  const activities = sample.activities.map((a) => a() as PracticeTask);
  const week = Number(/-w(\d+)-/.exec(lessonId)?.[1] ?? 0);
  const families = activities.map(family);
  if (lessonId === "y4-statistics-w1-l3") {
    check(
      [family(teaching), ...families].every((item) => item.startsWith("pictograph:")),
      `${lessonId}: Calculate Frequencies must stay on many-to-one pictographs, not Level 3 column graphs`,
    );
  }
  if (activities.some((t) => t.kind === "statisticaPictograph" && (t.mode === "read" || t.mode === "calc"))) sawPictoRead = true;
  if (activities.some((t) => t.kind === "statisticaPictograph" && t.mode === "build")) sawPictoBuild = true;
  if (activities.some((t) => t.kind === "statisticaShape" && t.mode === "concentrated")) sawConcentrated = true;
  if (activities.some((t) => t.kind === "statisticaShape" && t.mode === "variation")) sawVariation = true;
  coverage.push({ lesson: lessonId.replace("y4-statistics-", ""), teach: family(teaching), a1: families[0]!, a2: families[1]!, a3: families[2]! });

  // A whole-lesson investigation deliberately runs three investigation goes;
  // every other week-2+ lesson must mix at least two interaction families.
  const allInvestigation = families.every((f) => f === "investigation");
  if (week >= 2 && !allInvestigation) check(new Set(families).size >= 2, `${lessonId}: cannot repeat one interaction family three times`);

  for (let round = 0; round < 8; round += 1) {
    const set = getStatisticaLevel4TaskSet(lessonId)!;
    for (const task of [set.teaching(), ...set.activities.map((a) => a())] as PracticeTask[]) {
      taskCount += 1;
      auditTask(lessonId, task);
    }
  }

  sample.activities.forEach((_, slot) => {
    const vs = getStatisticaLevel4TaskSet(lessonId)!;
    const sigs = Array.from({ length: 12 }, () => fingerprint(vs.activities[slot]!() as PracticeTask));
    check(new Set(sigs).size >= 10, `${lessonId} activity ${slot + 1}: needs >=10 distinct variants across 12 calls (kids should rarely see a repeat)`);
  });
}

check(STATISTICA_LEVEL4_LESSON_IDS.length === 18, `Level 4 should have 18 lessons (6 weeks), found ${STATISTICA_LEVEL4_LESSON_IDS.length}`);
check(sawPictoRead, "Level 4 must use many-to-one pictograph reading");
check(sawPictoBuild, "Level 4 must use pictograph building");
check(sawConcentrated, "Level 4 must use distribution-concentration tasks");
check(sawVariation, "Level 4 must use variation tasks");
// The two-group and "which statement" cards are tall: after Check, the answer message sits in the lesson
// bar and Next Question is pinned to the screen's bottom, so Next stays on a 1180 x 820 screen.
const runner = readFileSync("components/PracticeRunner.tsx", "utf8");
check(/const pinNext = groundOrLevel1 \|\| \(\(isStatistics \|\| isMeasurement\) && levelNumber === 4\) \|\| level2MeasureCount;/.test(runner) && /const statusInBar = pinNext \|\| level2MeasureCard \|\| level3Ruler;/.test(runner) && /const nextRowClass = pinNext \? "sticky bottom-3/.test(runner),
  "Level 4 Statistica lessons must show the answer message in the bar and pin Next Question on screen");

console.log("\nStatistica Level 4 activity coverage");
console.table(coverage);

if (problems > 0) {
  console.error(`\nStatistica Level 4 audit failed with ${problems} problem(s).`);
  process.exit(1);
}
console.log(`Statistica Level 4 audit passed: 18 lessons, ${taskCount} generated tasks validated.`);
