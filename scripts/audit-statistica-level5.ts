/* Statistica Level 5 production audit (6-week / 18-lesson structure). Validates
 * answer correctness for the new Year-5 tasks — line graphs (change over time),
 * mode, nominal/ordinal data-typing and data validation — plus spiralled shape
 * and investigation tasks, renderer safety, interaction variety and
 * repeated-call variation. Run: npx tsx scripts/audit-statistica-level5.ts
 */
import { buildStatisticaLevel5WeeklyQuiz, displayChoiceTask, getStatisticaLevel5TaskSet, STATISTICA_LEVEL5_LESSON_IDS } from "@/data/activities/statistica/level5";
import { isPracticeTaskSafe } from "@/lib/task-safety";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import fs from "node:fs";
import { isFinalProgramWeek } from "@/lib/program-weeks";
import { getPracticeTaskCorrectAnswer, reviewQuestionContext } from "@/lib/practice-task-answer";
import { plotLineTask, typedGraphRead } from "@/lib/statistica-level4-6-hands-on";
import path from "node:path";

let problems = 0;
const check = (condition: boolean, message: string) => {
  if (!condition) { problems += 1; console.error(`FAIL: ${message}`); }
};
const inRange = (v: number) => v >= 1 && v <= 15;
const inRangeGraph = (v: number) => v >= 1 && v <= 60;
const argmax = (f: number[]) => f.reduce((best, v, i) => (v > f[best]! ? i : best), 0);

function auditTask(lessonId: string, task: PracticeTask) {
  check(isPracticeTaskSafe(task), `${lessonId}: ${task.kind} must be renderable`);
  check(Boolean((task as { feedback?: { correct?: string } }).feedback?.correct), `${lessonId}: ${task.kind} needs feedback`);

  switch (task.kind) {
    case "statisticaClassify": {
      const ids = new Set(task.options.map((o) => o.id));
      check(task.options.length >= 2 && task.correctOptionIds.length === 1 && ids.has(task.correctOptionIds[0]!), `${lessonId}: classify needs one valid answer`);
      check(ids.size === task.options.length, `${lessonId}: classify option ids must be unique`);
      break;
    }
    case "statisticaSort": {
      const cats = new Set(task.categories.map((c) => c.id));
      const itemIds = new Set(task.items.map((it) => it.id));
      check(task.categories.length >= 2 && task.items.length >= 2, `${lessonId}: sort needs bins and items`);
      check(itemIds.size === task.items.length, `${lessonId}: sort item ids must be unique`);
      check(task.items.every((it) => cats.has(it.category)), `${lessonId}: every sort item must belong to a real bin`);
      check(task.categories.every((c) => task.items.some((it) => it.category === c.id)), `${lessonId}: every bin must have at least one item`);
      break;
    }
    case "statisticaGraph": {
      check(task.categories.length >= 2 && task.categories.every((c) => inRangeGraph(c.count)), `${lessonId}: graph counts must be 1..60`);
      const ids = new Set(task.options?.map((o) => o.id));
      if (task.allModes) {
        // "Type every mode" (W3 L2): the answers are exactly the tallest stacks, one or two of them.
        const top = Math.max(...task.categories.map((c) => c.count));
        const modes = task.categories.filter((c) => c.count === top).map((c) => c.id);
        check(modes.length <= 2 && modes.length === task.correctOptionIds?.length && modes.every((id) => task.correctOptionIds!.includes(id) && ids.has(id)), `${lessonId}: every-mode read must list exactly the tallest stacks`);
        break;
      }
      check(task.correctOptionIds?.length === 1 && ids.has(task.correctOptionIds[0]!), `${lessonId}: graph ${task.mode} needs one valid answer`);
      if (task.mode === "read") {
        const opts = task.options ?? [];
        const answerId = task.correctOptionIds?.[0];
        // A category read (mode) answer must be the value with the greatest count.
        if (opts.every((o) => task.categories.some((c) => c.id === o.id))) {
          const top = task.categories[argmax(task.categories.map((c) => c.count))]!;
          check(answerId === top.id, `${lessonId}: mode answer must be the tallest column`);
        } else {
          const n = Number(opts.find((o) => o.id === answerId)?.label);
          check(task.categories.some((c) => c.count === n), `${lessonId}: frequency read answer must equal a count`);
        }
      }
      break;
    }
    case "statisticaShape": {
      check(task.options.length >= 2 && task.correctOptionIds.length === 1, `${lessonId}: shape needs one valid answer`);
      check(task.categories.length >= 2 && task.categories.every((c) => inRange(c.count)), `${lessonId}: shape counts must be 1..15`);
      break;
    }
    case "statisticaInference": {
      const ids = new Set(task.options.map((o) => o.id));
      check(task.options.length >= 2 && task.correctOptionIds.length === 1 && ids.has(task.correctOptionIds[0]!), `${lessonId}: inference needs one valid answer`);
      check(task.categories.length >= 2 && task.categories.every((c) => inRangeGraph(c.count)), `${lessonId}: inference graph counts must be 1..60`);
      break;
    }
    case "statisticaLineGraph": {
      check(task.points.length >= 2 && task.points.every((p) => p.value >= 0 && p.value <= 100), `${lessonId}: line graph needs 2+ points with sensible values`);
      const ids = new Set(task.options.map((o) => o.id));
      check(task.options.length >= 2 && task.correctOptionIds.length === 1 && ids.has(task.correctOptionIds[0]!), `${lessonId}: line graph needs one valid answer`);
      const answerId = task.correctOptionIds[0]!;
      if (task.mode === "read") {
        const n = Number(task.options.find((o) => o.id === answerId)?.label);
        check(task.points.some((p) => p.value === n), `${lessonId}: line read answer must equal a plotted value`);
      } else if (task.mode === "infer") {
        // The answer label must be the peak or the trough.
        const vals = task.points.map((p) => p.value);
        const hi = task.points.find((p) => p.value === Math.max(...vals))!.label;
        const lo = task.points.find((p) => p.value === Math.min(...vals))!.label;
        check(answerId === hi || answerId === lo, `${lessonId}: line infer answer must be the highest or lowest point`);
      }
      break;
    }
    case "statisticaInvestigation": {
      const step = task.buildStep ?? 1;
      check(task.surveys.length === 4, `${lessonId}: investigation must offer 4 survey choices`);
      check(new Set(task.surveys.map((s) => s.question)).size === 4, `${lessonId}: the 4 survey choices must be distinct`);
      for (const s of task.surveys) {
        check(s.categories.every((c) => c.count % step === 0), `${lessonId}: survey counts must be buildable multiples of ${step}`);
        check(s.analyses.length >= 2 && s.analyses.length <= 3, `${lessonId}: each survey needs 2-3 analysis questions`);
      }
      break;
    }
    default:
      break;
  }
}

function family(task: PracticeTask) {
  if (task.kind === "statisticaShape") return `shape:${task.mode}`;
  if (task.kind === "statisticaGraph") return `graph:${task.mode}`;
  return task.kind.replace("statistica", "").toLowerCase();
}
function fingerprint(task: PracticeTask) {
  const r = { ...(task as unknown as Record<string, unknown>) };
  delete r.target; delete r.feedback; delete r.speakText;
  return JSON.stringify(r);
}
// Immersive single-mechanic weeks may run three of one family (like L4's
// all-pictograph and all-investigation lessons).
// The Week 5 display studio is one such mechanic: each lesson is the studio in a different mode.
const SOLO_FAMILIES = new Set(["classify", "linegraph", "investigation", "displaystudio"]);

const coverage: Array<{ lesson: string; a1: string; a2: string; a3: string }> = [];
let taskCount = 0;
let sawLineGraph = false;
let sawMode = false;

for (const lessonId of STATISTICA_LEVEL5_LESSON_IDS) {
  const sample = getStatisticaLevel5TaskSet(lessonId);
  check(Boolean(sample), `${lessonId}: missing task set`);
  if (!sample) continue;

  const activities = sample.activities.map((a) => a() as PracticeTask);
  const week = Number(/-w(\d+)-/.exec(lessonId)?.[1] ?? 0);
  const families = activities.map(family);
  if (activities.some((t) => t.kind === "statisticaLineGraph")) sawLineGraph = true;
  if (activities.some((t) => t.kind === "statisticaGraph" && t.mode === "read")) sawMode = true;
  coverage.push({ lesson: lessonId.replace("y5-statistics-", ""), a1: families[0]!, a2: families[1]!, a3: families[2]! });

  const solo = families.every((f) => f === families[0] && SOLO_FAMILIES.has(f));
  if (week >= 2 && !solo) check(new Set(families).size >= 2, `${lessonId}: cannot repeat one interaction family three times`);

  for (let round = 0; round < 8; round += 1) {
    const set = getStatisticaLevel5TaskSet(lessonId)!;
    for (const task of [set.teaching(), ...set.activities.map((a) => a())] as PracticeTask[]) {
      taskCount += 1;
      auditTask(lessonId, task);
    }
  }

  sample.activities.forEach((_, slot) => {
    const vs = getStatisticaLevel5TaskSet(lessonId)!;
    const sigs = Array.from({ length: 12 }, () => fingerprint(vs.activities[slot]!() as PracticeTask));
    check(new Set(sigs).size >= 10, `${lessonId} activity ${slot + 1}: needs >=10 distinct variants across 12 calls`);
  });
}

// Answer slots: across a lesson's first 30 choice questions, the correct option visits the middle
// slots too (the old order() put it only first or last).
const correctSlot = (task: PracticeTask): { slot: number; n: number } | null => {
  if (!("options" in task) || !Array.isArray(task.options) || !("correctOptionIds" in task) || !Array.isArray(task.correctOptionIds)) return null;
  const options = task.options as Array<{ id: string }>;
  if (options.length < 3 || task.correctOptionIds.length !== 1) return null;
  return { slot: options.findIndex((option) => option.id === (task.correctOptionIds as string[])[0]), n: options.length };
};
for (const lessonId of ["y5-statistics-w1-l1", "y5-statistics-w1-l2", "y5-statistics-w1-l3", "y5-statistics-w2-l1", "y5-statistics-w3-l2"]) {
  const set = getStatisticaLevel5TaskSet(lessonId)!;
  const slots = new Set<number>();
  for (let call = 0; call < 10; call += 1) for (const make of set.activities) { const at = correctSlot(make() as PracticeTask); if (at && at.slot > 0 && at.slot < at.n - 1) slots.add(at.slot); }
  check(slots.size > 0, `${lessonId}: the correct option is never in a middle slot`);
}

// The first practice question is never the teaching question again.
for (const lessonId of STATISTICA_LEVEL5_LESSON_IDS) {
  const set = getStatisticaLevel5TaskSet(lessonId)!;
  check(fingerprint(set.teaching() as PracticeTask) !== fingerprint(set.activities[0]!() as PracticeTask), `${lessonId}: the first practice question repeats the teaching question`);
}

// No question repeats within the first nine of a lesson (three rounds of the three activities).
for (const lessonId of STATISTICA_LEVEL5_LESSON_IDS) {
  const set = getStatisticaLevel5TaskSet(lessonId)!;
  const seen = Array.from({ length: 3 }, () => set.activities.map((make) => fingerprint(make() as PracticeTask))).flat();
  check(new Set(seen).size === seen.length, `${lessonId}: a question repeats within the first nine`);
}

// Week 2 L2 and L3 mix checking, explaining and cleaning; neither is one generator three times.
for (const lessonId of ["y5-statistics-w2-l2", "y5-statistics-w2-l3"]) {
  const prompts = new Set(getStatisticaLevel5TaskSet(lessonId)!.activities.map((make) => (make() as PracticeTask & { prompt: string }).prompt.split("“")[0]));
  check(prompts.size >= 2, `${lessonId}: every activity asks the same question`);
}
check(getStatisticaLevel5TaskSet("y5-statistics-w2-l3")!.activities.some((make) => /clean/.test((make() as PracticeTask & { prompt: string }).prompt)), "y5-statistics-w2-l3 never asks the child to clean an entry");

// Line graphs: times in full ("on Tuesday"), never "at Tue"; when-highest choices in time order.
for (const lessonId of ["y5-statistics-w4-l1", "y5-statistics-w4-l2", "y5-statistics-w4-l3"]) {
  const set = getStatisticaLevel5TaskSet(lessonId)!;
  for (let call = 0; call < 12; call += 1) for (const make of set.activities) {
    const task = make() as PracticeTask;
    if (task.kind !== "statisticaLineGraph") continue;
    check(!/\b(at|between) (Mon|Tue|Wed|Thu|Fri|Wk\d|Jan|Feb|Mar|Apr|May)\b/.test(task.prompt) && !/hits/.test(task.unit), `${lessonId}: short time label in "${task.prompt}" (${task.unit})`);
    if (task.mode === "infer") check(task.options.map((o) => o.id).join() === task.points.map((p) => p.label).join(), `${lessonId}: when-highest choices are not in time order`);
  }
}

// Weekly quizzes never ask about the same data set twice (an error list or a display scenario).
for (let week = 1; week <= 5; week += 1) {
  const sources = buildStatisticaLevel5WeeklyQuiz(week).map((task) =>
    task.kind === "statisticaClassify" && /needs checking|clean this entry/.test(task.prompt + task.variable) ? `rule:${task.examples}` : task.kind === "statisticaDisplayStudio" ? `studio:${task.question}` : fingerprint(task));
  check(new Set(sources).size === 15, `Week ${week} quiz asks about the same data set twice`);
}

check(STATISTICA_LEVEL5_LESSON_IDS.length === 18, `Level 5 should have 18 lessons (6 weeks), found ${STATISTICA_LEVEL5_LESSON_IDS.length}`);
check(sawLineGraph, "Level 5 must use line graphs");
check(sawMode, "Level 5 must use mode reads");

// ST5-16 / ST5-17: Level 5-6 draw mode data as dot plots, so mode feedback speaks of stacks of dots, and
// the mode's concept card labels the mode "Most often" (5 is the highest in 2, 3, 3, 4, 5, not 3).
{
  const modeSet = getStatisticaLevel5TaskSet("y5-statistics-w3-l1")!;
  const intro = modeSet.teaching() as Extract<PracticeTask, { kind: "statisticaConcept" }>;
  check(intro.highlightLabel === "Most often", "The mode concept card must label the mode Most often");
  for (const lessonId of ["y5-statistics-w3-l1", "y5-statistics-w3-l2", "y5-statistics-w3-l3"]) {
    const set = getStatisticaLevel5TaskSet(lessonId)!;
    for (let call = 0; call < 9; call += 1) {
      const task = set.activities[call % 3]!();
      const words = JSON.stringify([(task as { speakText?: string }).speakText, (task as { feedback?: unknown }).feedback]);
      if (/mode/i.test((task as { prompt?: string }).prompt ?? "")) check(!/column/i.test(words), `${lessonId}: mode feedback says column on a dot plot: ${words}`);
    }
  }
}

// ST5-27: the last week's Lesson 3 leads to the post-test, not to a Week 6 quiz that does not exist.
{
  const shell = fs.readFileSync(path.join(process.cwd(), "components/statistica/StatisticaLessonShell.tsx"), "utf8");
  check(shell.includes('isFinalProgramWeek("statistics", level, week) ? "Post-test"'), "The last Statistica lesson must name the post-test as next");
  check(isFinalProgramWeek("statistics", "Year 5", 6) && !isFinalProgramWeek("statistics", "Year 5", 5), "Level 5 Statistica must end at Week 6");
}

// ST5-32: the investigation's build step reads properly and its −/+ buttons are 44 px touch targets.
{
  const card = fs.readFileSync(path.join(process.cwd(), "components/statistica/StatisticaInvestigationCard.tsx"), "utf8");
  check(card.includes('prompt="Build the column graph to match the survey data."'), "The build step must say 'the survey data'");
  check((card.match(/aria-label={`(?:add|remove) \$\{buildStep\}[^`]*`} className="grid h-11 w-11/g) ?? []).length === 2, "The build step's −/+ buttons must be 44 px");
}

// ST5-13: every Level 5 choice card's wrong-answer sheet shows the right answer, in words.
for (const lessonId of STATISTICA_LEVEL5_LESSON_IDS) {
  const set = getStatisticaLevel5TaskSet(lessonId)!;
  for (let call = 0; call < 12; call += 1) {
    const task = set.activities[call % 3]!();
    const choices = (task as { options?: Array<{ id: string; label: string }>; correctOptionIds?: string[] });
    if (task.kind === "statisticaDisplayStudio" || (choices.options?.length && choices.correctOptionIds?.length)) {
      const answer = getPracticeTaskCorrectAnswer(task);
      const expected = choices.correctOptionIds?.length ? choices.options?.find((option) => option.id === choices.correctOptionIds![0])?.label : undefined;
      check(!!answer && (!expected || answer.includes(expected)), `${lessonId}: ${task.kind} wrong-answer sheet has no right answer (${answer})`);
    }
  }
}

// ST5-22: the quiz review heads each card with its own data, so no two cards about different data read
// alike (the Week 2 entries to check and the Week 5 display jobs were all the same heading).
{
  const quizSource = fs.readFileSync(path.join(process.cwd(), "components/starpath/StarpathVoyageQuiz.tsx"), "utf8");
  check(/const context = reviewQuestionContext\(task\);/.test(quizSource), "The quiz review must add each Statistica card's data to its heading");
  for (const week of [2, 3, 5]) {
    const headings = buildStatisticaLevel5WeeklyQuiz(week).map((task) => `${(task as { prompt?: string }).prompt} (${reviewQuestionContext(task)})`);
    check(new Set(headings).size === headings.length, `Week ${week} quiz review has cards that read the same: ${headings.filter((h, i) => headings.indexOf(h) !== i).join(" | ")}`);
  }
}

// L5-10: Week 1 Lesson 2 shows that a 1 to 5 rating is ordinal data, with every rating scale in turn.
{
  const set = getStatisticaLevel5TaskSet("y5-statistics-w1-l2")!;
  const ratings = Array.from({ length: 24 }, (_, call) => set.activities[call % 3]!()).filter((task) => /^Rate .* from 1 to 5/.test((task as { prompt?: string }).prompt ?? "")) as Array<Extract<PracticeTask, { kind: "statisticaClassify" }>>;
  check(ratings.length >= 4 && new Set(ratings.map((task) => task.variable)).size === 4, `Week 1 Lesson 2 must ask about numbered ratings, every scale in turn (${ratings.length})`);
  check(ratings.every((task) => task.correctOptionIds[0] === "ordinal" && task.options.some((option) => option.id === "discrete")), "A 1 to 5 rating is ordinal, with 'counts something' as the trap");
}

// L5-11: Week 6 Lesson 3 reports: "finish the finding" items whose right ending names the tallest column
// and its count, and the daily display item is a reading (temperature at 9 am), not a daily total.
{
  const set = getStatisticaLevel5TaskSet("y5-statistics-w6-l3")!;
  const findings = Array.from({ length: 24 }, (_, call) => set.activities[call % 3]!()).filter((task) => /^Finish the finding/.test((task as { prompt?: string }).prompt ?? "")) as Array<Extract<PracticeTask, { kind: "statisticaInference" }>>;
  check(findings.length >= 4 && new Set(findings.map((task) => task.prompt)).size === 4, `Week 6 Lesson 3 must finish findings from every survey (${findings.length})`);
  for (const task of findings) {
    const top = [...task.categories].sort((a, b) => b.count - a.count)[0]!;
    const right = task.options.find((option) => option.id === task.correctOptionIds[0])!.label;
    check(right.startsWith(`${top.label}, chosen by ${top.count} `), `Finding answer "${right}" must name the tallest column and its count`);
    check(new Set(task.categories.map((category) => category.count)).size === task.categories.length, "A finding's survey has one clear tallest column");
  }
  const display = Array.from({ length: 60 }, (_, round) => displayChoiceTask(round, 1) as Extract<PracticeTask, { kind: "statisticaClassify" }>);
  check(!display.some((task) => /Rainfall each day/.test(task.variable)) && display.some((task) => task.variable === "Temperature at 9 am each day"), "Daily rainfall totals must not be marked as a line graph");
}

// L5-9: change over time asks "by how much" (typed, after plotting) and some graphs have a flat stretch,
// so "It stayed the same" is sometimes the right trend.
{
  const tasks = ["y5-statistics-w4-l2", "y5-statistics-w4-l3"].flatMap((lessonId) => {
    const set = getStatisticaLevel5TaskSet(lessonId)!;
    return Array.from({ length: 60 }, (_, call) => set.activities[call % 3]!());
  }) as Array<Extract<PracticeTask, { kind: "statisticaLineGraph" }>>;
  const changes = tasks.filter((task) => task.kind === "statisticaLineGraph" && task.mode === "change");
  check(changes.length >= 20, `Week 4 Lessons 2-3 must ask how much it changed (${changes.length})`);
  for (const task of changes) {
    const [from, to] = [...task.prompt.matchAll(/from (.+?) to (.+?)\?/g)][0]!.slice(1);
    check(typedGraphRead(5, task) && plotLineTask(5, task), `${task.prompt}: the change is typed after plotting`);
    const answer = Number(task.options.find((option) => option.id === task.correctOptionIds[0])!.label);
    const values = task.points.map((point) => point.value);
    check(values.some((a, i) => values.some((b, j) => j > i && Math.abs(b - a) === answer)) && !!from && !!to, `${task.prompt}: answer ${answer} is not a change on the graph`);
  }
  check(changes.some((task) => task.correctOptionIds[0] === "c0"), "A flat stretch must sometimes give a change of 0");
  check(tasks.some((task) => task.kind === "statisticaLineGraph" && task.mode === "trend" && task.correctOptionIds[0] === "same"), "\"It stayed the same\" must sometimes be the right trend");
  check(buildStatisticaLevel5WeeklyQuiz(4).some((task) => task.kind === "statisticaLineGraph" && task.mode === "change"), "The Week 4 quiz must ask how much it changed");
}

// ST5-23: long classify choices stack in one wider column, and the Level 5 typed mode and line-graph
// answers sit beside the graph in a capped row rather than far to the right.
{
  const classify = fs.readFileSync(path.join(process.cwd(), "components/statistica/StatisticaClassifyCard.tsx"), "utf8");
  check(/const longChoices = task\.options\.some\(\(option\) => option\.label\.length > 24\);/.test(classify) && classify.includes('longChoices ? "minmax(0,1fr)"'), "Long classify choices must stack in one column");
  for (const file of ["components/statistica/StatisticaGraphCard.tsx", "components/statistica/StatisticaLineGraphCard.tsx"]) {
    const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
    check(source.includes('mx-auto grid w-full max-w-4xl items-center gap-4 lg:grid-cols-[minmax(0,1fr)_280px]'), `${file}: the Level 5 typed answer must sit beside the graph`);
  }
}

// ST5-14: every Statistica card shows a friendly activity name, never its code name.
{
  const taskTypes = fs.readFileSync(path.join(process.cwd(), "data/activities/year1/practice-task.ts"), "utf8");
  const runner = fs.readFileSync(path.join(process.cwd(), "components/PracticeRunner.tsx"), "utf8");
  const badges = runner.slice(runner.indexOf("const ACTIVITY_BADGE"), runner.indexOf("};", runner.indexOf("const ACTIVITY_BADGE")));
  for (const kind of new Set([...taskTypes.matchAll(/kind: "(statistica[A-Za-z]+)"/g)].map((match) => match[1]!))) {
    check(new RegExp(`\\b${kind}: "[^"]+"`).test(badges), `${kind} needs a friendly activity badge`);
  }
}

console.log("\nStatistica Level 5 activity coverage");
console.table(coverage);

if (problems > 0) {
  console.error(`\nStatistica Level 5 audit failed with ${problems} problem(s).`);
  process.exit(1);
}
console.log(`Statistica Level 5 audit passed: 18 lessons, ${taskCount} generated tasks validated.`);
