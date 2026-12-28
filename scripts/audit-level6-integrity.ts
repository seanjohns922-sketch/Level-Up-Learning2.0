import assert from "node:assert/strict";
import { buildLessonActivityPool, generateQuestion, getLevelForLesson } from "@/data/activities/year2/lessonEngine";
import { YEAR6_PROGRAM } from "@/data/programs/year6";
import { getYear6WeeklyQuiz } from "@/data/quizzes/year6";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { getY6MeasurelandsLessonQuizContribution, resolveY6MeasurelandsLessonTask } from "@/data/activities/year6Measurelands/registry";
import { quizTaskKey } from "@/data/activities/year6Measurelands/quizUtils";
import { LEVEL_SIX_LESSON_CONTENT } from "@/data/activities/starpath/level6";
import { getStarpathQuizTasks } from "@/data/activities/starpath/ground/week1Quiz";
import { getStatisticaLevel6TaskSet, STATISTICA_LEVEL6_LESSON_IDS } from "@/data/activities/statistica/level6";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";
import { getChanceHollowWeeklyQuizTasks } from "@/data/activities/chanceHollow/weeklyQuizBank";
import { generatePatternPeaksQuestion } from "@/data/activities/patternPeaks/generator";
import { PATTERN_PEAKS_LEVEL6_PROGRAM } from "@/data/programs/patternPeaks";
import { duplicateChoices, unitGiveaways } from "./test-support/answer-key-checks";

// Level 6 lesson and weekly-quiz integrity, many draws each. Guards faults found in the
// December 2026 Level 6 audit: Number discount questions whose keyed answer was not the cheaper
// price or bigger saving ("$99 with 15% off" against "$88 with 5% off"; 20% then 20% off called
// worse than 35% off), "Which equals 6.7?" with two right answers, a labelled number line beside "Which is furthest right?", Week 9 Lesson 1 questions
// about MAB blocks ("1 hundred, 6 tens, 2 ones" = 67162), a quiz asking what went wrong with the
// correct sum 4.56 + 2.3 = 6.86, a tank "4/3 full" and "Type the integer" for 8.495, "Why is Second better?" typed
// and marked against four fixed phrases; Starpath and Statistica lessons whose
// fourth question replayed the second, and a Starpath Week 3 quiz that asked one question twice;
// Statistica weekly quizzes with the same choices and answer fifteen times, or a Week 1 question
// again in Week 3; Chance Hollow quizzes
// that asked one question five times, offered "1/4 = 0.25 = 25%" as the only three-form choice,
// and asked why identical counts differed; Measurelands quizzes that repeated a question within
// a lesson, "Which split works?" with two working splits, Professor Gauge reasons that named the
// wrong tool ("not a length" when he chose Angle) and choices labelled "slow" and "risky"; and
// Pattern Peaks rules where "multiply the stage" was a second right answer, and a Stage 1 count the
// card already labelled.

const DRAWS = Number(process.env.DRAWS ?? 200);
const sameChoices = (task: { options?: unknown[] }) => JSON.stringify((task.options ?? []).map((option) => JSON.stringify(option)).sort());
const keyOf = (task: PracticeTask) => JSON.stringify({ ...task, target: undefined, feedback: undefined, options: sameChoices(task as never) });

// ── Number Nexus lessons ─────────────────────────────────────────────────────
const finalPrice = (price: number, percent: number) => price * (1 - percent / 100);
const evaluate = (expression: string) => {
  const match = /^([\d.]+)\s*([×÷])\s*([\d.]+)$/.exec(expression.trim());
  if (match) return match[2] === "×" ? Number(match[1]) * Number(match[3]) : Number(match[1]) / Number(match[3]);
  const fraction = /^(\d+)\/(\d+)$/.exec(expression.trim());
  return fraction ? Number(fraction[1]) / Number(fraction[2]) : Number.NaN;
};
const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;

for (const week of YEAR6_PROGRAM) for (const lesson of week.lessons) {
  const level = getLevelForLesson(lesson as never);
  for (const activity of buildLessonActivityPool(level, lesson).activities) {
    for (let draw = 0; draw < DRAWS; draw += 1) {
      const q = generateQuestion(level, lesson, activity) as { prompt: string; answer?: string; options?: string[] };
      const where = `${lesson.id} "${q.prompt}"`;
      assert(!/\bMAB\b/.test(q.prompt), `${where}: a place-value fallback question in a Level 6 lesson`);
      const markers = (q as { visual?: { type?: string; markers?: Array<{ label: string }> } }).visual;
      if (markers?.type === "fraction_number_line" && q.options?.length && /greatest|greater|larger|furthest|closest|smallest/i.test(q.prompt)) {
        const labelled = new Set(markers.markers?.map((marker) => marker.label));
        assert(!q.options.every((option) => labelled.has(option)), `${where}: the number line labels every choice, so it shows the answer`);
      }
      if (/^Why\b/.test(q.prompt)) {
        assert.equal((q as { kind?: string }).kind, "multiple_choice", `${where}: a reason is typed, so a right reason in other words is marked wrong`);
        assert.equal(new Set(q.options).size, q.options?.length, `${where}: a reason is offered twice`);
        assert.equal(q.options?.filter((option) => option === q.answer).length, 1, `${where}: the keyed reason is not one of the choices`);
      }
      const fractions = (q as { fractions?: string[] }).fractions ?? [];
      assert.equal(new Set(fractions.map((fraction) => evaluate(fraction))).size, fractions.length, `${where}: equal fractions ${fractions.join(", ")} make two right orders`);
      const options = q.options ?? [];
      const answer = String(q.answer ?? "");
      const deals = options.map((option) => /^(?:[AB]: )?\$(\d+) with (\d+)% off$/.exec(option));
      if (deals.filter(Boolean).length === 2) {
        const prices = deals.map((deal) => (deal ? finalPrice(Number(deal[1]), Number(deal[2])) : Number.POSITIVE_INFINITY));
        const best = Math.min(...prices);
        const winners = options.filter((_, index) => close(prices[index]!, best));
        const expected = winners.length === 1 ? winners[0] : options.find((option) => /same|equal/i.test(option));
        if (!/afford|budget is|misleading/i.test(q.prompt)) assert.equal(answer, expected, `${where}: the cheaper final price is ${expected}`);
      }
      const savings = options.map((option) => /^(\d+)% off \$(\d+)$/.exec(option));
      if (/saves more/i.test(q.prompt) && savings.filter(Boolean).length === 2) {
        const amounts = savings.map((saving) => (saving ? (Number(saving[1]) * Number(saving[2])) / 100 : -1));
        const most = Math.max(...amounts);
        const winners = options.filter((_, index) => close(amounts[index]!, most));
        const expected = winners.length === 1 ? winners[0] : options.find((option) => /same/i.test(option));
        assert.equal(answer, expected, `${where}: the bigger saving is ${expected}`);
      }
      const stacked = /which is better: (\d+)% off or (\d+)% off then (\d+)% off/.exec(q.prompt);
      if (stacked) {
        const single = 1 - Number(stacked[1]) / 100;
        const twice = (1 - Number(stacked[2]) / 100) * (1 - Number(stacked[3]) / 100);
        assert.equal(answer, single < twice ? `${stacked[1]}% off` : `${stacked[2]}% off then ${stacked[3]}% off`, `${where}: wrong better offer`);
      }
      if (/^Which (equals|is equal to) /.test(q.prompt)) {
        const target = answer && Number.isFinite(evaluate(answer)) ? evaluate(answer) : Number.NaN;
        if (Number.isFinite(target)) assert.equal(options.filter((option) => close(evaluate(option), target)).length, 1, `${where}: more than one choice equals ${answer}`);
      }
    }
  }
}

// ── Number Nexus weekly quizzes ──────────────────────────────────────────────
for (let week = 1; week <= 12; week += 1) {
  for (const q of getYear6WeeklyQuiz(week)!.questions) {
    const wrongSum = /What went wrong\? ([\d.]+) \+ ([\d.]+) = ([\d.]+)/.exec(q.questionText);
    if (wrongSum) {
      const correct = close(Number(wrongSum[1]) + Number(wrongSum[2]), Number(wrongSum[3]));
      assert.equal(/nothing/i.test(q.correctAnswer), correct, `${q.id}: "${q.questionText}" is keyed "${q.correctAnswer}"`);
    }
    if (q.answerType === "numeric" && !q.correctAnswer.includes("/")) assert(q.placeholder && !(q.correctAnswer.includes(".") && /integer/i.test(q.placeholder)), `${q.id}: answer ${q.correctAnswer} is asked for as "${q.placeholder ?? "Type the integer"}"`);
    const full = /is (\d+)\/(\d+) full/.exec(q.questionText);
    if (full) assert(Number(full[1]) <= Number(full[2]), `${q.id}: a container cannot be ${full[1]}/${full[2]} full`);
  }
}

// ── Measurelands ─────────────────────────────────────────────────────────────
for (let draw = 0; draw < DRAWS; draw += 1) {
  for (let week = 1; week <= 7; week += 1) for (let lesson = 1; lesson <= 3; lesson += 1) {
    const quiz = getY6MeasurelandsLessonQuizContribution(`y6-measurement-w${week}-l${lesson}`);
    const keys = quiz.map(quizTaskKey);
    assert.equal(new Set(keys).size, keys.length, `Measurelands Week ${week} Lesson ${lesson} quiz repeats a question`);
  }
  for (const lessonId of ["y6-measurement-w7-l1", "y6-measurement-w7-l2"]) {
    const task = resolveY6MeasurelandsLessonTask(lessonId, "medium") as Extract<PracticeTask, { kind: "toolChoice" }>;
    if (task?.kind !== "toolChoice") continue;
    if (task.scene === "whyBad" && task.wrongTool && task.correctReason) {
      const named = /not (?:a |an |the )?([a-z ]+)[.,]/i.exec(task.correctReason)?.[1]?.toLowerCase();
      const synonyms: Record<string, string[]> = { Length: ["length"], Mass: ["weight", "mass"], Perimeter: ["distance around"], Area: ["area"], Angle: ["angle"], Capacity: ["capacity"], Time: ["time"] };
      if (named) assert((synonyms[task.wrongTool.label] ?? [task.wrongTool.label.toLowerCase()]).some((word) => named.includes(word)), `Gauge chose ${task.wrongTool.label} but the reason says "${task.correctReason}"`);
    }
    for (const tool of task.tools ?? []) assert(!/^(slow|slower|risky|longer)$/i.test(tool.focus ?? ""), `"${tool.label}" is labelled "${tool.focus}", giving the answer away`);
  }
}

// Every Measurelands lesson and quiz: no choice appears twice, and the answer is never the only choice in its unit (Weeks 7 and 8
// once offered the area as the only m² beside two lengths in m).
for (let draw = 0; draw < DRAWS; draw += 1) {
  for (let week = 1; week <= 8; week += 1) for (let lesson = 1; lesson <= 3; lesson += 1) {
    const id = `y6-measurement-w${week}-l${lesson}`;
    for (const task of [resolveY6MeasurelandsLessonTask(id, "medium"), ...getY6MeasurelandsLessonQuizContribution(id)]) {
      const [giveaway] = unitGiveaways(task);
      assert(!giveaway, `${id}: ${giveaway?.correct} is the only choice in its unit (${JSON.stringify(giveaway?.options)})`);
      // The camp bushwalk once offered "400 m, 400 m, 4000 m" (km × 100 equals m ÷ 10).
      const [repeated] = duplicateChoices(task);
      assert(!repeated, `${id}: a choice appears twice (${JSON.stringify(repeated?.options)})`);
      // One child carries at most 3 L of water (the camp once gave each student 15–20 L).
      const carried = /\b(?:each|every) (?:student|child|person)\b[^.]*?(\d+) (?:bottles?|containers?) of (\d+(?:\.\d+)?) L\b/i.exec(JSON.stringify(task));
      assert(!carried || Number(carried[1]) * Number(carried[2]) <= 3, `${id}: one student carries ${carried?.[0]}`);
    }
  }
}

// Split-the-shape choices: exactly the keyed cut leaves two rectangles (checked on the grid cells).
type Cut = { id: string; orient: "h" | "v"; pos: number; valid?: boolean };
type Composite = { gridW: number; gridH: number; rects: Array<{ x: number; y: number; w: number; h: number }> };
const isRectangle = (cells: Array<[number, number]>) => {
  if (!cells.length) return false;
  const xs = cells.map(([x]) => x), ys = cells.map(([, y]) => y);
  return (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1) === cells.length;
};
const cutMakesTwoRectangles = (shape: Composite, cut: Cut) => {
  const cells = shape.rects.flatMap((r) => Array.from({ length: r.w * r.h }, (_, i): [number, number] => [r.x + (i % r.w), r.y + Math.floor(i / r.w)]));
  const side = (cell: [number, number]) => (cut.orient === "h" ? cell[1] < cut.pos : cell[0] < cut.pos);
  return isRectangle(cells.filter(side)) && isRectangle(cells.filter((cell) => !side(cell)));
};
for (let draw = 0; draw < DRAWS * 3; draw += 1) {
  const task = resolveY6MeasurelandsLessonTask("y6-measurement-w2-l1", "medium") as PracticeTask & { scene?: string; composite?: Composite; splitWorksOptions?: Cut[]; correctSplitId?: string; splitCandidates?: Cut[] };
  const cuts = task.scene === "splitWorks" ? task.splitWorksOptions : task.scene === "splitChoose" ? task.splitCandidates : undefined;
  if (!cuts || !task.composite) continue;
  const working = cuts.filter((cut) => cutMakesTwoRectangles(task.composite!, cut)).map((cut) => cut.id);
  const keyed = task.scene === "splitWorks" ? [task.correctSplitId] : cuts.filter((cut) => cut.valid).map((cut) => cut.id);
  assert.deepEqual(working, keyed, `Measurelands ${task.scene}: cuts ${working.join(", ")} make two rectangles, keyed ${keyed.join(", ")}`);
}

// ── Starpath ─────────────────────────────────────────────────────────────────
const ctx = { secondsLeft: 300, totalSeconds: 300, elapsedSeconds: 0, difficulty: "medium" as const };
for (const [id, content] of Object.entries(LEVEL_SIX_LESSON_CONTENT)) {
  const set = content.createTaskSet();
  const keys = Array.from({ length: 5 }, (_, i) => keyOf(set.activities[i % set.activities.length]!(ctx as never)));
  assert.equal(new Set(keys).size, keys.length, `Starpath ${id}: a question repeats within the first five`);
}
for (let week = 1; week <= 7; week += 1) {
  const keys = getStarpathQuizTasks("level-6", week)!.map(keyOf);
  assert.equal(new Set(keys).size, keys.length, `Starpath Level 6 Week ${week} quiz repeats a question`);
}

// ── Statistica ───────────────────────────────────────────────────────────────
for (const id of STATISTICA_LEVEL6_LESSON_IDS) {
  const set = getStatisticaLevel6TaskSet(id)!;
  const keys = [keyOf(set.teaching(ctx as never)), ...Array.from({ length: 8 }, (_, i) => keyOf(set.activities[i % set.activities.length]!(ctx as never)))];
  assert.equal(new Set(keys).size, keys.length, `Statistica ${id}: a question repeats within the first nine`);
}
const statisticaQuizWeeks = new Map<string, number>();
for (let week = 1; week <= 5; week += 1) {
  const quiz = getStatisticaWeeklyQuizTasks(6, week)!;
  const keys = quiz.map(keyOf);
  assert.equal(new Set(keys).size, keys.length, `Statistica Level 6 Week ${week} quiz repeats a question`);
  for (const key of keys) {
    assert(!statisticaQuizWeeks.has(key), `Statistica Level 6 Week ${week} quiz repeats a Week ${statisticaQuizWeeks.get(key)} question`);
    statisticaQuizWeeks.set(key, week);
  }
  const answers = quiz.map((task) => {
    const shown = task as PracticeTask & { options?: Array<{ id: string; label: string }>; correctOptionIds?: string[] };
    return JSON.stringify(shown.options?.filter((option) => shown.correctOptionIds?.includes(option.id)).map((option) => option.label) ?? null);
  });
  assert(new Set(answers).size > 3, `Statistica Level 6 Week ${week} quiz gives the same answer again and again`);
}

// ── Chance Hollow ────────────────────────────────────────────────────────────
for (let week = 1; week <= 5; week += 1) {
  const quiz = getChanceHollowWeeklyQuizTasks(6, week)! as Array<PracticeTask & { prompt: string; answer: string; options: string[]; visual?: { type: string; expected?: number; observed?: number } }>;
  const keys = quiz.map((task) => `${task.prompt}|${JSON.stringify(task.visual)}|${[...task.options].sort().join("/")}`);
  assert.equal(new Set(keys).size, keys.length, `Chance Level 6 Week ${week} quiz asks the same question twice`);
  for (const task of quiz) {
    if (/not identical/.test(task.prompt)) assert.notEqual(task.visual?.expected, task.visual?.observed, `Chance Week ${week}: "${task.prompt}" when the counts are identical`);
    if (/=.*=/.test(task.answer)) assert(task.options.every((option) => /=.*=/.test(option)), `Chance Week ${week}: "${task.answer}" is the only three-form choice`);
    if (/^\d*\.?\d+$/.test(task.answer)) assert(task.options.every((option) => /^\d*\.?\d+$/.test(option)), `Chance Week ${week}: "${task.answer}" has a choice that is not a number (a repeated distractor was padded)`);
  }
}

// ── Pattern Peaks ────────────────────────────────────────────────────────────
for (const week of PATTERN_PEAKS_LEVEL6_PROGRAM) for (const lesson of week.lessons) for (const activity of lesson.activities ?? []) {
  for (let draw = 0; draw < DRAWS; draw += 1) {
    const q = generatePatternPeaksQuestion(6 as never, lesson as never, activity as never) as { prompt: string; answer?: string; helper?: string; options?: string[]; visual?: { stages?: Array<{ label: string; count: number }> } };
    // The Gatekeeper hint is on screen before the child answers: it gives the divisibility
    // test, never the verdict for this number or the answer itself.
    if (week.week === 7 && q.helper) {
      assert.doesNotMatch(q.helper, /leaves no remainder|divides evenly|so it (passes|belongs)|belongs on the (Yes|No) exit/, `${lesson.id}: hint "${q.helper}" gives the verdict`);
      assert(!q.answer || /^\d+$/.test(q.answer) || !q.helper.includes(q.answer), `${lesson.id}: hint "${q.helper}" states the answer "${q.answer}"`);
    }
    const askedStage = /Stage (\d+)\?/.exec(q.prompt)?.[1];
    const shown = q.visual?.stages?.find((stage) => stage.label === `Stage ${askedStage}`);
    assert(!shown || String(shown.count) !== q.answer, `${lesson.id}: "${q.prompt}" is labelled on the card (${shown?.count})`);
    if (!/rule (gives|models)/.test(q.prompt) || !q.visual?.stages) continue;
    const counts = q.visual.stages.map((stage) => stage.count);
    const multiply = q.options?.find((option) => /^Multiply the stage by (\d+)$/.test(option));
    const factor = Number(/(\d+)$/.exec(multiply ?? "")?.[1]);
    if (multiply) assert(!counts.every((count, index) => count === factor * (index + 1)), `${lesson.id}: "${multiply}" also fits ${counts.join(", ")}`);
  }
}

console.log("PASS: Level 6 lesson and weekly-quiz integrity (Number deals, equal values and quiz facts, Measurelands quiz repeats, Gauge reasons, repeated choices, unit giveaways and water a child can carry, Starpath and Statistica repeats, Chance Hollow and Pattern Peaks answers).");
