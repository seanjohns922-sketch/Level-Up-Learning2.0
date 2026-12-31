/* Statistica Level 3 production audit (6-week / 18-lesson structure). Validates
 * answer correctness, renderer safety, interaction variety and repeated-call
 * variation. Run: npx tsx scripts/audit-statistica-level3.ts
 */
import { readFileSync } from "node:fs";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";
import { catClaimTask, classifyTask, dataNeededTask, getStatisticaLevel3TaskSet, inferenceTask, NUM_FREQ, NUM_FREQ_LARGE, numColumnFrequencyTask, questionOfInterestTask, STATISTICA_LEVEL3_LESSON_IDS } from "@/data/activities/statistica/level3";
import { isPracticeTaskSafe } from "@/lib/task-safety";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

let problems = 0;
const check = (condition: boolean, message: string) => {
  if (!condition) { problems += 1; console.error(`FAIL: ${message}`); }
};
const unique = <T,>(v: T[]) => new Set(v).size === v.length;
const inRange = (v: number) => v >= 1 && v <= 50; // Year 3 W3-4 graphs scale into the 30-40s (by 10s)

function auditTask(lessonId: string, task: PracticeTask) {
  check(isPracticeTaskSafe(task), `${lessonId}: ${task.kind} must be renderable`);
  check(Boolean((task as { feedback?: { correct?: string } }).feedback?.correct), `${lessonId}: ${task.kind} needs feedback`);

  switch (task.kind) {
    case "statisticaClassify": {
      const ids = new Set(task.options.map((o) => o.id));
      // L3-ST-01 round 2: "Which display should we use?" (W4 L1) offers the same four real displays every
      // time; exactly one is right, and the job never names it.
      if (task.variableLabel === "What it must do") {
        const displays = ["list", "tally", "picture", "column"];
        const right = task.options.find((o) => o.id === task.correctOptionIds[0]);
        const named = right ? right.label.replace(/^A /, "").split(" ")[0]!.toLowerCase() : "";
        check(task.options.length === 4 && displays.every((id) => ids.has(id)) && task.correctOptionIds.length === 1 && Boolean(right), `${lessonId}: "${task.prompt}" needs the four displays and exactly one right choice`);
        check(Boolean(named) && !String(task.variable ?? "").toLowerCase().includes(named), `${lessonId}: the job names its display ("${task.variable}")`);
        break;
      }
      // "Which question should we ask everyone?" (W6 L1) offers three choices; only one does the job.
      const chooser = { "Our investigation": ["question"] }[task.variableLabel ?? ""];
      if (chooser) {
        check(task.options.length === 3 && task.correctOptionIds.length === 1 && chooser.includes(task.correctOptionIds[0]!) && task.options.filter((o) => chooser.includes(o.id)).length === 1, `${lessonId}: "${task.prompt}" needs exactly one right choice`);
        break;
      }
      check(task.options.length === 2 && task.correctOptionIds.length === 1 && ids.has(task.correctOptionIds[0]!), `${lessonId}: classify needs one valid answer`);
      const answers = task.variableLabel === "Question" && task.options.some((o) => o.id === "data") ? ["data", "fact"] : ["categorical", "numerical"];
      check(answers.includes(task.correctOptionIds[0]!), `${lessonId}: classify answer must be ${answers.join("/")}`);
      // S3-04: a question-of-interest card never lists the answers people give; that would answer it.
      if (answers[0] === "data") check(!/everyone says|,/i.test(String(task.examples)), `${lessonId}: question-of-interest card shows answers: "${task.examples}"`);
      break;
    }
    case "statisticaInference": {
      const ids = new Set(task.options.map((o) => o.id));
      // Two displays (W4 L3): the asked category differs between the classes, so one answer is right.
      if (task.secondDisplay) {
        const a = task.categories.find((c) => c.id === task.comparedCategoryId)?.count;
        const b = task.secondDisplay.categories.find((c) => c.id === task.comparedCategoryId)?.count;
        check(a !== undefined && b !== undefined && a !== b && task.correctOptionIds[0] === (a > b ? "a" : "b") && task.display !== task.secondDisplay.display, `${lessonId}: compare-displays answer does not match the two graphs`);
      }
      check(task.options.length >= 3 && task.correctOptionIds.length === 1 && ids.has(task.correctOptionIds[0]!), `${lessonId}: inference needs one valid answer among conclusions`);
      check(task.categories.length >= 2 && task.categories.every((c) => inRange(c.count)), `${lessonId}: inference graph counts must be 1..15`);
      break;
    }
    case "statisticaCollect": {
      const ids = new Set(task.categories.map((c) => c.id));
      check(task.categories.length >= 2 && task.items.length >= 4 && task.items.every((it) => ids.has(it.category)), `${lessonId}: collect malformed`);
      const counts = task.categories.map((c) => ({ id: c.id, n: task.items.filter((it) => it.category === c.id).length }));
      const want = /MOST/.test(task.question) ? [...counts].sort((a, b) => b.n - a.n)[0]!.id : [...counts].sort((a, b) => a.n - b.n)[0]!.id;
      check(task.correctOptionIds[0] === want, `${lessonId}: collect answer must match gathered counts`);
      break;
    }
    case "statisticaSort": {
      const ids = new Set(task.categories.map((c) => c.id));
      check(task.categories.length >= 2 && task.items.length >= 2 && task.items.every((it) => ids.has(it.category)), `${lessonId}: sort malformed`);
      break;
    }
    case "statisticaTally": {
      check(task.count >= 1 && task.count <= 25, `${lessonId}: tally count out of range`);
      if (task.mode === "read") {
        const ans = task.options?.find((o) => o.id === task.correctOptionIds?.[0]);
        check(task.correctOptionIds?.length === 1 && ans?.label === String(task.count), `${lessonId}: tally read answer must match marks`);
      }
      // A tally made from a list must count exactly the matching answers in that list.
      const fromList = /Answers: ([\d, ]+)\. Make a tally of every (\d)\./.exec(task.prompt);
      if (task.prompt.includes("Answers: ")) check(Boolean(fromList), `${lessonId}: tally list prompt changed shape`);
      if (fromList) {
        const list = fromList[1]!.split(", ");
        check(list.length >= 13 && list.every((v) => /^[0-4]$/.test(v)), `${lessonId}: tally list must hold 13+ answers from 0 to 4`);
        check(list.filter((v) => v === fromList[2]).length === task.count, `${lessonId}: tally from a list must match the list`);
      }
      break;
    }
    case "statisticaGraph": {
      check(task.categories.length >= 2 && task.categories.every((c) => inRange(c.count)), `${lessonId}: graph counts must be 1..15`);
      if (task.mode !== "build") {
        const ids = new Set(task.options?.map((o) => o.id));
        check(task.correctOptionIds?.length === 1 && ids.has(task.correctOptionIds[0]!), `${lessonId}: graph ${task.mode} needs one valid answer`);
      }
      if (task.mode === "compare") {
        const [a, b] = task.categories;
        const truth = a!.count > b!.count ? "a" : a!.count < b!.count ? "b" : "eq";
        check(task.correctOptionIds?.[0] === truth, `${lessonId}: compare answer must match counts`);
      }
      if (task.mode === "read") {
        const opts = task.options ?? [];
        const answerId = task.correctOptionIds?.[0];
        if (opts.every((o) => task.categories.some((c) => c.id === o.id))) {
          check(task.categories.some((c) => c.id === answerId), `${lessonId}: category read answer must be real`);
        } else {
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
      check(task.rows.length >= 2 && task.rows.every((r) => inRange(r.count)), `${lessonId}: table counts must be 1..15`);
      if (task.mode === "select") check(Boolean(task.correctRowId && task.rows.some((r) => r.id === task.correctRowId)), `${lessonId}: table select needs a real row`);
      else check(Boolean(task.answerCount && task.rows.some((r) => r.count === task.answerCount)), `${lessonId}: table count answer must be shown`);
      // "Complete the table": the missing count is what the total leaves, and only that row is hidden.
      if (task.missingRowId) check(task.rows.find((r) => r.id === task.missingRowId)?.count === task.answerCount && task.total === task.rows.reduce((sum, r) => sum + r.count, 0), `${lessonId}: the missing count does not make the total`);
      break;
    }
    default:
      break;
  }
}

function family(task: PracticeTask) {
  if (task.kind === "statisticaGraph") return `graph:${task.mode}`;
  if (task.kind === "statisticaTally") return `tally:${task.mode}`;
  if (task.kind === "statisticaTable") return `table:${task.mode}${task.missingRowId ? ":complete" : ""}`;
  return task.kind.replace("statistica", "").toLowerCase();
}
function fingerprint(task: PracticeTask) {
  const r = { ...(task as unknown as Record<string, unknown>) };
  delete r.target; delete r.feedback; delete r.speakText;
  return JSON.stringify(r);
}

const coverage: Array<{ lesson: string; teach: string; a1: string; a2: string; a3: string }> = [];
let taskCount = 0;
let sawClassify = false;
let sawNumerical = false;

for (const lessonId of STATISTICA_LEVEL3_LESSON_IDS) {
  const sample = getStatisticaLevel3TaskSet(lessonId);
  check(Boolean(sample), `${lessonId}: missing task set`);
  if (!sample) continue;

  const teaching = sample.teaching() as PracticeTask;
  const activities = sample.activities.map((a) => a() as PracticeTask);
  const week = Number(/-w(\d+)-/.exec(lessonId)?.[1] ?? 0);
  const families = activities.map(family);
  if (activities.some((t) => t.kind === "statisticaClassify")) sawClassify = true;
  if (activities.some((t) => t.kind === "statisticaGraph" && t.display === "columns" && t.categories.every((c) => /^\d+$/.test(c.label)))) sawNumerical = true;
  coverage.push({ lesson: lessonId.replace("y3-statistics-", ""), teach: family(teaching), a1: families[0]!, a2: families[1]!, a3: families[2]! });

  if (week >= 2) check(new Set(families).size >= 2, `${lessonId}: cannot repeat one interaction family three times`);

  for (let round = 0; round < 8; round += 1) {
    const set = getStatisticaLevel3TaskSet(lessonId)!;
    for (const task of [set.teaching(), ...set.activities.map((a) => a())] as PracticeTask[]) {
      taskCount += 1;
      auditTask(lessonId, task);
    }
  }

  // A lesson's teaching question and its first three draws of each activity
  // never repeat one another, whatever order the activities come in.
  const lesson = getStatisticaLevel3TaskSet(lessonId)!;
  const shownInLesson = [lesson.teaching(), ...[0, 1, 2].flatMap(() => lesson.activities.map((a) => a()))].map((task) => fingerprint(task as PracticeTask));
  check(new Set(shownInLesson).size === shownInLesson.length, `${lessonId}: a lesson question repeats the teaching question or another draw`);

  sample.activities.forEach((_, slot) => {
    const vs = getStatisticaLevel3TaskSet(lessonId)!;
    const sigs = Array.from({ length: 12 }, () => fingerprint(vs.activities[slot]!() as PracticeTask));
    check(new Set(sigs).size >= 5, `${lessonId} activity ${slot + 1}: needs >=5 variants across 12 calls`);
  });
}

// Weekly quizzes come from each lesson's own generators: real surveys, Year 3 words, no repeats.
for (let week = 1; week <= 5; week += 1) {
  const quiz = getStatisticaWeeklyQuizTasks(3, week) ?? [];
  check(quiz.length === 15, `Week ${week} quiz must have 15 questions`);
  const shown = quiz.map((task) => JSON.stringify({ ...task, target: undefined }));
  check(new Set(shown).size === shown.length, `Week ${week} quiz repeats a question`);
  for (const task of quiz) {
    const text = JSON.stringify(task);
    check(!/\b(?:class|lunch|playground|library|garden) [A-D]\b/.test(text), `Week ${week} quiz uses a placeholder category: ${text.slice(0, 120)}`);
    check(!/modal|discrete/i.test(text), `Week ${week} quiz uses words above Year 3: ${text.slice(0, 120)}`);
    check(!/how many had\b/i.test(text), `Week ${week} quiz asks "how many had" without saying who: ${text.slice(0, 120)}`);
  }
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    const taught = new Set(getStatisticaLevel3TaskSet(`y3-statistics-w${week}-l${lesson}`)!.activities.map((activity) => (activity() as PracticeTask).kind));
    const asked = quiz.slice((lesson - 1) * 5, lesson * 5);
    check(asked.every((task) => taught.has(task.kind)), `Week ${week} Lesson ${lesson} quiz asks a kind of question the lesson does not teach`);
  }
}

// S3-01, S3-02: where the answer sits must not follow the round. Lessons step rounds by 1 and
// quizzes by 3, so both strides are checked: each answer in each slot 35-65% of the time for two
// choices, every slot at least 20% for three, and true claims 35-65%.
for (const stride of [1, 3]) {
  const rounds = Array.from({ length: 120 }, (_, index) => index * stride);
  const slotOf = (task: PracticeTask) => {
    const shown = task as { options: Array<{ id: string }>; correctOptionIds: string[] };
    return shown.options.findIndex((option) => option.id === shown.correctOptionIds[0]);
  };
  for (const [name, make] of [["classify", classifyTask], ["question of interest", questionOfInterestTask], ["data needed", dataNeededTask]] as const) {
    const byAnswer = new Map<string, number[]>();
    for (const round of rounds) {
      const task = make(round, 1) as { correctOptionIds: string[] } & PracticeTask;
      const tally = byAnswer.get(task.correctOptionIds[0]!) ?? [0, 0];
      tally[slotOf(task)]! += 1;
      byAnswer.set(task.correctOptionIds[0]!, tally);
    }
    for (const [answer, [first, second]] of byAnswer) check(first! / (first! + second!) >= 0.35 && first! / (first! + second!) <= 0.65, `${name} (stride ${stride}): "${answer}" sits first ${first} times and second ${second} times`);
  }
  for (const [name, make] of [["number read", numColumnFrequencyTask], ["inference", inferenceTask]] as const) {
    const slots = [0, 0, 0];
    for (const round of rounds) slots[slotOf(make(round, 1))]! += 1;
    check(slots.every((count) => count / rounds.length >= 0.2), `${name} (stride ${stride}): answer slots ${JSON.stringify(slots)}`);
  }
  const trueClaims = rounds.filter((round) => (catClaimTask(round, 1) as { correctOptionIds: string[] }).correctOptionIds[0] === "t").length / rounds.length;
  check(trueClaims >= 0.35 && trueClaims <= 0.65, `claims (stride ${stride}): ${Math.round(trueClaims * 100)}% are true`);
}

// S3-18: "Which value is the MOST common?" has a clear winner that is not always the same value.
for (const [rows, gap] of [[NUM_FREQ, 3], [NUM_FREQ_LARGE, 5]] as const) {
  const peaks = rows.map((row) => row.indexOf(Math.max(...row)));
  rows.forEach((row) => { const [top, next] = [...row].sort((a, b) => b - a); check(top! - next! >= gap, `frequency row ${row.join(",")} has a near tie for most common`); });
  check([0, 1, 2, 3, 4].every((value) => peaks.filter((peak) => peak === value).length <= 2), `the most common value repeats: peaks ${peaks.join(",")}`);
}

// S3-20: the most popular choice is not "most students" unless more than half chose it.
{
  const guides = JSON.stringify(JSON.parse(readFileSync(new URL("../data/lesson-guides/statistics/level3.json", import.meta.url), "utf8")));
  check(!/most students/i.test(guides), "A Level 3 Statistica guide calls the most popular choice 'most students'.");
}

check(STATISTICA_LEVEL3_LESSON_IDS.length === 18, `Level 3 should have 18 lessons (6 weeks), found ${STATISTICA_LEVEL3_LESSON_IDS.length}`);
check(sawClassify, "Level 3 must use the classify (data type) task");
check(sawNumerical, "Level 3 must use numerical-data column graphs");

console.log("\nStatistica Level 3 activity coverage");
console.table(coverage);

if (problems > 0) {
  console.error(`\nStatistica Level 3 audit failed with ${problems} problem(s).`);
  process.exit(1);
}
console.log(`Statistica Level 3 audit passed: 18 lessons, ${taskCount} generated tasks validated.`);
