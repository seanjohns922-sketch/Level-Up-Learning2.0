import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildLessonActivityPool, generateQuestion, getLevelForLesson } from "@/data/activities/year2/lessonEngine";
import { YEAR6_PROGRAM } from "@/data/programs/year6";
import { getYear6WeeklyQuiz } from "@/data/quizzes/year6";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { getY6MeasurelandsLessonQuizContribution, resolveY6MeasurelandsLessonTask } from "@/data/activities/year6Measurelands/registry";
import { distinctWeekQuizTasks, quizTaskKey } from "@/data/activities/year6Measurelands/quizUtils";
import { firstAfterTask, latestTask } from "@/data/activities/year6Measurelands/week5Common";
import { LEVEL_SIX_LESSON_CONTENT } from "@/data/activities/starpath/level6";
import { getStarpathQuizTasks } from "@/data/activities/starpath/ground/week1Quiz";
import { getStatisticaLevel6TaskSet, mediaCalculateTask, mediaCompareTask, mediaSupportedConclusionTask, STATISTICA_LEVEL6_LESSON_IDS } from "@/data/activities/statistica/level6";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";
import { getChanceHollowWeeklyQuizTasks } from "@/data/activities/chanceHollow/weeklyQuizBank";
import { getChanceHollowLevel6TaskSet } from "@/data/activities/chanceHollow/level6";
import { generatePatternPeaksQuestion } from "@/data/activities/patternPeaks/generator";
import { PATTERN_PEAKS_LEVEL6_PROGRAM } from "@/data/programs/patternPeaks";
import { answerPositions, assertBalancedPositions, choiceSets, duplicateChoices, unitGiveaways, type ChoiceSet } from "./test-support/answer-key-checks";
import { placeAnswer } from "@/lib/choice-order";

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
// Choices are reordered (lib/choice-order.ts), so any read-aloud text that lists them must list
// them in the order they are shown; per-choice buttons read the shown choice itself.
const readsChoicesInOrder = (item: { options?: unknown[]; speakText?: unknown; readAloudText?: unknown }) => {
  const text = [item.speakText, item.readAloudText].filter((value): value is string => typeof value === "string").join(" ");
  const options = (item.options ?? []).map(String);
  if (!text || options.length < 2 || !options.every((option) => text.includes(option))) return true;
  const positions = options.map((option) => text.lastIndexOf(option));
  return positions.every((position, index) => index === 0 || position > positions[index - 1]!);
};

// Exact fraction values (whole numerator and denominator, compared by cross-multiplying) for
// comparison choices such as "2 2/5", "12/5 km" or "3": an integer, a fraction or a mixed
// numeral, then an optional unit.
type Rational = { n: number; d: number };
const gcd = (a: number, b: number): number => (b === 0 ? (a < 0 ? -a : a) : gcd(b, a % b));
const rational = (n: number, d: number): Rational => {
  const g = gcd(n, d) || 1;
  return d < 0 ? { n: -n / g, d: -d / g } : { n: n / g, d: d / g };
};
const parseRational = (text: string): Rational | undefined => {
  const match = /^(?:(\d+) )?(\d+)(?:\/(\d+))?(?: [a-z]+)?$/i.exec(text.trim());
  if (!match) return undefined;
  const [, whole, top, bottom] = match;
  if (whole && !bottom) return undefined;
  const d = Number(bottom ?? "1");
  return rational(Number(whole ?? "0") * d + Number(top!), d);
};
const compare = (a: Rational, b: Rational) => Math.sign(a.n * b.d - b.n * a.d);
const distance = (a: Rational, b: Rational) => {
  const gap = rational(a.n * b.d - b.n * a.d, a.d * b.d);
  return gap.n < 0 ? rational(-gap.n, gap.d) : gap;
};
// The choices a "which is largest / smallest / closest to / furthest from / between" question
// makes right, worked out exactly. Undefined when the prompt is not one of those comparisons.
const comparisonWinners = (prompt: string, options: string[]): string[] | undefined => {
  const equalChoice = options.find((option) => /equal|same/i.test(option));
  const numbers = options.filter((option) => option !== equalChoice).map((option) => [option, parseRational(option)] as const);
  if (numbers.length < 2 || numbers.some(([, value]) => !value)) return undefined;
  const values = numbers as Array<readonly [string, Rational]>;
  const best = (score: (value: Rational) => Rational, sign: 1 | -1) => {
    const top = values.reduce((most, [, value]) => (compare(score(value), most) * sign > 0 ? score(value) : most), score(values[0]![1]));
    const winners = values.filter(([, value]) => compare(score(value), top) === 0).map(([option]) => option);
    return winners.length > 1 && equalChoice && winners.length === values.length ? [equalChoice] : winners;
  };
  const target = (pattern: RegExp) => parseRational(pattern.exec(prompt)?.[1] ?? "");
  const between = /between (\S+) and (\S+?)\?/.exec(prompt);
  if (between) {
    const [low, high] = [parseRational(between[1]!), parseRational(between[2]!)];
    if (!low || !high) return undefined;
    return values.filter(([, value]) => compare(value, low) > 0 && compare(value, high) < 0).map(([option]) => option);
  }
  const closestTo = target(/(?:closest|nearest) to (\d+(?:\/\d+)?)/);
  if (closestTo) return best((value) => distance(value, closestTo), -1);
  const furthestFrom = target(/furthest from (\d+(?:\/\d+)?)/);
  if (furthestFrom) return best((value) => distance(value, furthestFrom), 1);
  if (/\b(largest|greatest|larger|greater|more|further)\b/i.test(prompt)) return best((value) => value, 1);
  if (/\b(smallest|smaller|less|fewer)\b/i.test(prompt)) return best((value) => value, -1);
  return undefined;
};

// Two-way answers (True/False, Yes/No, Correct/Incorrect) go both ways in every lesson: they were
// True, No or Correct four times in five or more, so a child could learn the pattern (the 80%
// ceiling leaves room for random draws).
const BINARY = new Set(["False|True", "No|Yes", "Correct|Incorrect"]);
for (const week of YEAR6_PROGRAM) for (const lesson of week.lessons) {
  const level = getLevelForLesson(lesson as never);
  const binaryAnswers = new Map<string, Map<string, number>>();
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
      // Best-buy hints are on screen before the answer: they give the method, never a worked
      // price or the verdict ("Pack A is $4 per item. Pack B is $3 per item.").
      if ((q as { visual?: { type?: string } }).visual?.type === "best_buy_card_comparison") {
        const helper = String((q as { helper?: string }).helper ?? "");
        assert(!/\$\d|\bis cheaper\b|\bBoth offers\b/.test(helper), `${where}: hint "${helper}" gives a price or the verdict`);
      }
      const pair = [...(q.options ?? [])].sort().join("|");
      if (BINARY.has(pair)) {
        const counts = binaryAnswers.get(pair) ?? new Map<string, number>();
        binaryAnswers.set(pair, counts.set(String(q.answer), (counts.get(String(q.answer)) ?? 0) + 1));
      }
      const fractions = (q as { fractions?: string[] }).fractions ?? [];
      assert.equal(new Set(fractions.map((fraction) => evaluate(fraction))).size, fractions.length, `${where}: equal fractions ${fractions.join(", ")} make two right orders`);
      const options = q.options ?? [];
      assert(readsChoicesInOrder(q as never), `${where}: the read-aloud lists the choices in a different order from the screen`);
      const answer = String(q.answer ?? "");
      // "Spot the error" and "Is it right?" sums: a true sum is keyed Nothing wrong / Correct and a
      // false one never is (4.56 + 2.3 = 6.86 was keyed "Decimal places not aligned").
      const sum = /^([\d.]+) ([+-]) ([\d.]+) = ([\d.]+)$/.exec(q.prompt);
      if (sum && options.some((option) => /^(Nothing wrong|Correct)$/.test(option))) {
        const exact = sum[2] === "+" ? Number(sum[1]) + Number(sum[3]) : Number(sum[1]) - Number(sum[3]);
        assert.equal(/^(Nothing wrong|Correct)$/.test(answer), close(exact, Number(sum[4])), `${where}: keyed "${answer}"`);
      }
      // Quick estimates: rounding each number to a whole number first and rounding the exact answer
      // agree on the keyed estimate (18.3 − 9.7 gave 8 one way and 9 the other).
      const estimate = /^([\d.]+) ([+-]) ([\d.]+) ≈ \?$/.exec(q.prompt);
      if (estimate) {
        const [a, b] = [Number(estimate[1]), Number(estimate[3])];
        const roundedFirst = estimate[2] === "+" ? Math.round(a) + Math.round(b) : Math.round(a) - Math.round(b);
        const exact = Math.round(estimate[2] === "+" ? a + b : a - b);
        assert(roundedFirst === exact && String(exact) === answer, `${where}: rounding first gives ${roundedFirst}, the exact answer rounds to ${exact}, keyed ${answer}`);
      }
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
      // Fraction comparisons: worked out exactly, exactly one choice is right and it is the keyed one,
      // so no choice ties with it or equals it ("Which is largest?" keyed 2 2/5 beside 5/2 and 12/5;
      // "closest to 3/4" with 7/10 and 4/5 both 1/20 away).
      const winners = (q as { kind?: string }).kind === "multiple_choice" ? comparisonWinners(q.prompt, options) : undefined;
      if (winners) {
        assert.deepEqual(winners, [answer], `${where}: worked out exactly, the right choice of ${options.join(", ")} is ${winners.join(" and ") || "none"}, keyed ${answer}`);
      }
    }
  }
  for (const [pair, counts] of binaryAnswers) {
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    if (total < 40) continue;
    for (const [answer, count] of counts) assert(count / total <= 0.8, `${lesson.id}: ${pair} questions are "${answer}" ${Math.round((100 * count) / total)}% of the time`);
    assert.equal(counts.size, 2, `${lesson.id}: ${pair} questions are always "${[...counts.keys()][0]}"`);
  }
}

// ── Number Nexus weekly quizzes ──────────────────────────────────────────────
for (let week = 1; week <= 12; week += 1) {
  for (const q of getYear6WeeklyQuiz(week)!.questions) {
    assert(readsChoicesInOrder(q as never), `${q.id}: the read-aloud lists the choices in a different order from the screen`);
    const wrongSum = /What went wrong\? ([\d.]+) \+ ([\d.]+) = ([\d.]+)/.exec(q.questionText);
    if (wrongSum) {
      const correct = close(Number(wrongSum[1]) + Number(wrongSum[2]), Number(wrongSum[3]));
      assert.equal(/nothing/i.test(q.correctAnswer), correct, `${q.id}: "${q.questionText}" is keyed "${q.correctAnswer}"`);
    }
    if (q.answerType === "numeric" && !q.correctAnswer.includes("/")) assert(q.placeholder && !(q.correctAnswer.includes(".") && /integer/i.test(q.placeholder)), `${q.id}: answer ${q.correctAnswer} is asked for as "${q.placeholder ?? "Type the integer"}"`);
    // A jump drawn to its landing dot shows the answer (−3 + 8 drew a dot at 5).
    const line = (q as { visual?: { numberLine?: { startValue?: number; movement?: number; hideEnd?: boolean } } }).visual?.numberLine;
    if (line && typeof line.startValue === "number" && typeof line.movement === "number" && !line.hideEnd) {
      assert.notEqual(String(line.startValue + line.movement), q.correctAnswer, `${q.id}: the number line lands on the answer ${q.correctAnswer}`);
    }
    const full = /is (\d+)\/(\d+) full/.exec(q.questionText);
    if (full) assert(Number(full[1]) <= Number(full[2]), `${q.id}: a container cannot be ${full[1]}/${full[2]} full`);
  }
}

// ── Answer positions ─────────────────────────────────────────────────────────
// Number weekly quizzes had the answer first in 53 of 95 questions, lesson modes such as
// y6_unit_rate_decide in every reasoning question, and Chance quizzes in two of every five. The
// answer slots now spread (each 15–45%), and choices whose order means something keep it.
assert.deepEqual(placeAnswer(["Halve it", "Double it", "Add 10"], "Double it", 0), ["Double it", "Halve it", "Add 10"], "a free choice moves to its slot");
assert.deepEqual(placeAnswer(["Yes", "No"], "No", 0), ["Yes", "No"], "Yes and No keep their order");
assert.deepEqual(placeAnswer(["Pack A", "Pack B", "They are the same"], "Pack B", 0), ["Pack A", "Pack B", "They are the same"], "labelled choices keep their order");
assert.deepEqual(placeAnswer(["18", "36", "54"], "18", 2), ["18", "36", "54"], "numbers written in order stay in order");
assert.deepEqual(placeAnswer(["Likely", "Certain", "Impossible", "Unlikely"], "Likely", 0), ["Impossible", "Unlikely", "Likely", "Certain"], "chance words read Impossible to Certain");
assert.deepEqual(placeAnswer(["20% off", "$35 off", "They save the same"], "20% off", 1), ["$35 off", "20% off", "They save the same"], "a catch-all choice stays last");
{
  const quizSets: ChoiceSet[] = [];
  for (let week = 1; week <= 12; week += 1) {
    const sets = choiceSets(getYear6WeeklyQuiz(week)?.questions ?? []);
    quizSets.push(...sets);
    // A week's quiz never puts most of its answers in one slot.
    for (const [count, { total, shares }] of answerPositions(sets)) assert(total < 4 || Math.max(...shares) <= 0.6, `Number Week ${week} quiz: ${count}-choice answers sit in one slot (${shares.map((share) => Math.round(share * 100)).join("%, ")}%)`);
  }
  assertBalancedPositions(quizSets, "Number Level 6 weekly quizzes");
  // Lessons draw from a seeded sequence so the shares are the same every run.
  const unseeded = Math.random;
  let seed = 6;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const lessonSets: ChoiceSet[] = [];
  for (const week of YEAR6_PROGRAM) for (const lesson of week.lessons) {
    const level = getLevelForLesson(lesson);
    const sets: ChoiceSet[] = [];
    for (const activity of buildLessonActivityPool(level, lesson).activities) {
      for (let draw = 0; draw < 40; draw += 1) {
        const question = generateQuestion(level, lesson, activity);
        if (question.kind === "multiple_choice") sets.push(...choiceSets(question));
      }
    }
    lessonSets.push(...sets);
    // Answers never pile up in one slot within a lesson (labelled "Pack A, Pack B, Same" choices
    // stay in order and follow the numbers, so they are left out of this check).
    const labelled = (set: ChoiceSet) => set.options.some((option) => /^(?:(?:Pack|Option|Card) [A-Z]|First|Second|[A-Z])$/.test(option));
    for (const [count, { total, shares }] of answerPositions(sets.filter((set) => !labelled(set)))) {
      assert(total < 25 || Math.max(...shares) <= 0.6, `${lesson.id}: ${count}-choice answers sit in one slot (${shares.map((share) => Math.round(share * 100)).join("%, ")}% over ${total})`);
    }
  }
  Math.random = unseeded;
  assertBalancedPositions(lessonSets, "Number Level 6 lessons");
  for (const set of [...quizSets, ...lessonSets]) {
    for (const [a, b] of [["Pack A", "Pack B"], ["Option A", "Option B"], ["First", "Second"]] as const) {
      if (set.options.includes(a) && set.options.includes(b)) assert(set.options.indexOf(a) < set.options.indexOf(b), `${set.where}: "${b}" is listed before "${a}"`);
    }
  }
  // Chance quizzes are fixed sets, so each level's answers fill the four slots almost evenly.
  for (const level of [4, 5, 6]) {
    const sets = choiceSets([1, 2, 3, 4, 5].flatMap((week) => getChanceHollowWeeklyQuizTasks(level, week)!));
    for (const [count, { total, shares }] of answerPositions(sets)) {
      assert(shares.every((share) => share >= 0.18 && share <= 0.32), `Chance Level ${level} weekly quizzes: ${count}-choice answers are uneven (${shares.map((share) => Math.round(share * 100)).join("%, ")}% over ${total})`);
    }
  }
}

// Statistica Week 4 media tasks: the claim beside the data never states the answer ("Sport was
// chosen by 60% of students." beside "Calculate the share who chose Sport", answer 60%).
for (let round = 0; round < 12; round += 1) {
  for (const task of [mediaCalculateTask(round, 5), mediaCompareTask(round, 5), mediaSupportedConclusionTask(round, 5)] as Array<{ claim: string; mode: string; options: Array<{ id: string; label: string }>; correctOptionIds: string[] }>) {
    const correct = task.options.find((option) => task.correctOptionIds.includes(option.id))!.label;
    for (const figure of correct.match(/\d+(?:\.\d+)?%?/g) ?? []) {
      assert(!new RegExp(`(?<![\\d.])${figure.replace(".", "\\.")}(?![\\d])`).test(task.claim), `Statistica media ${task.mode}: the claim "${task.claim}" states ${figure} from the answer "${correct}"`);
    }
  }
}

// ── Measurelands ─────────────────────────────────────────────────────────────
for (let draw = 0; draw < DRAWS; draw += 1) {
  for (let week = 1; week <= 7; week += 1) for (let lesson = 1; lesson <= 3; lesson += 1) {
    const quiz = getY6MeasurelandsLessonQuizContribution(`y6-measurement-w${week}-l${lesson}`);
    const keys = quiz.map(quizTaskKey);
    assert.equal(new Set(keys).size, keys.length, `Measurelands Week ${week} Lesson ${lesson} quiz repeats a question`);
  }
  // The whole week's 15 questions, as the session builds them, never repeat one (keys ignore the
  // hidden typed-answer distractors, which once made a repeated 5 × 2 rectangle look new).
  for (let week = 1; week <= 7; week += 1) {
    const keys = distinctWeekQuizTasks([1, 2, 3].map((lesson) => () => getY6MeasurelandsLessonQuizContribution(`y6-measurement-w${week}-l${lesson}`))).flat().map(quizTaskKey);
    assert.equal(new Set(keys).size, keys.length, `Measurelands Week ${week} quiz repeats a question`);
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
      // Gauge's claim states his number only: "(he went around the edge)" named the keyed error.
      const statement = (task as { statement?: string }).statement ?? "";
      assert(!/\(he |— he |\bhe (added|measured|found|went)\b/.test(statement), `${id}: "${statement}" names Gauge's mistake`);
      const [repeated] = duplicateChoices(task);
      assert(!repeated, `${id}: a choice appears twice (${JSON.stringify(repeated?.options)})`);
      // One child carries at most 3 L of water (the camp once gave each student 15–20 L).
      const carried = /\b(?:each|every) (?:student|child|person)\b[^.]*?(\d+) (?:bottles?|containers?) of (\d+(?:\.\d+)?) L\b/i.exec(JSON.stringify(task));
      assert(!carried || Number(carried[1]) * Number(carried[2]) <= 3, `${id}: one student carries ${carried?.[0]}`);
    }
  }
}

// Finish-time tasks stay in one half of the day: the stepper keeps the start's am/pm, so
// 11:00 am + 1 h 45 min could only be entered as 12:45 am.
for (let draw = 0; draw < DRAWS; draw += 1) {
  for (let week = 1; week <= 8; week += 1) for (let lesson = 1; lesson <= 3; lesson += 1) {
    const id = `y6-measurement-w${week}-l${lesson}`;
    for (const task of [resolveY6MeasurelandsLessonTask(id, "medium"), ...getY6MeasurelandsLessonQuizContribution(id)] as Array<{ scene?: string; startMin?: number; answerMin?: number }>) {
      if (task?.scene !== "finishTime" || task.startMin === undefined || task.answerMin === undefined) continue;
      assert.equal(task.startMin < 720, task.answerMin < 720, `${id}: finish time crosses noon (${task.startMin} → ${task.answerMin} minutes)`);
    }
  }
}

// Timetable answers move between rows: "next departure" was always row 2, and "latest service"
// was row 3 in 86% of items, usually arriving exactly at the deadline.
for (const [label, build] of [["next departure", firstAfterTask], ["latest service", latestTask]] as const) {
  const rows = new Map<string, number>();
  for (let draw = 0; draw < 600; draw += 1) {
    const task = build() as { answerRowId: string; prompt: string; rows: Array<{ arriveMin: number }> };
    rows.set(task.answerRowId, (rows.get(task.answerRowId) ?? 0) + 1);
    const deadline = /arrive by (\d\d):(\d\d)/.exec(task.prompt);
    if (deadline) assert(!task.rows.some((row) => row.arriveMin === Number(deadline[1]) * 60 + Number(deadline[2])), `Measurelands ${label}: a service arrives exactly at the deadline`);
  }
  assert(Math.max(...rows.values()) / 600 <= 0.6, `Measurelands ${label}: the answer sits in one row (${JSON.stringify([...rows])})`);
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
// Answer slots spread across Starpath lessons and quizzes (reversing on odd rounds kept answers
// first or last and alternating; "Does order matter?" was always the first button), and a
// cross-section prompt never names the object whose base is the answer.
{
  const sets: ChoiceSet[] = [];
  for (const [id, content] of Object.entries(LEVEL_SIX_LESSON_CONTENT)) {
    const set = content.createTaskSet();
    for (let i = 0; i < 24; i += 1) {
      const task = set.activities[i % set.activities.length]!(ctx as never) as PracticeTask & { prompt?: string; mode?: string };
      sets.push(...choiceSets(task));
      if (task.kind === "starpathCrossSection" && task.mode === "predict") assert(!/\b(prism|pyramid|cylinder|cone)\b/i.test(task.prompt ?? ""), `Starpath ${id}: "${task.prompt}" names the object`);
    }
  }
  assertBalancedPositions(sets, "Starpath Level 6 lessons");
  assertBalancedPositions([1, 2, 3, 4, 5, 6, 7].flatMap((week) => choiceSets(getStarpathQuizTasks("level-6", week)!)), "Starpath Level 6 weekly quizzes");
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
// Answer slots spread across Statistica lessons and quizzes: a plain reverse on odd rounds kept
// the answer first or last, never in the middle (3 choices) and alternating 1-4 (4 choices).
{
  const sets: ChoiceSet[] = [];
  for (const id of STATISTICA_LEVEL6_LESSON_IDS) {
    const set = getStatisticaLevel6TaskSet(id)!;
    // Week 6 investigations come from the shared Level 4 generator, which keeps its own order.
    for (let i = 0; i < 24; i += 1) {
      const task = set.activities[i % set.activities.length]!(ctx as never);
      if (task.kind !== "statisticaInvestigation") sets.push(...choiceSets(task));
    }
  }
  assertBalancedPositions(sets, "Statistica Level 6 lessons");
  assertBalancedPositions([1, 2, 3, 4, 5].flatMap((week) => choiceSets(getStatisticaWeeklyQuizTasks(6, week)!)), "Statistica Level 6 weekly quizzes");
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

// Chance Hollow Level 6 lessons: a prediction's expected count is a whole number (1/4 of 30 = 7.5
// accepted only 8), a master trial's observed count differs from the expected one (the verdict is
// about the difference), and outcomes have plain names (heads, or a colour; not "portal").
for (let week = 1; week <= 6; week += 1) for (let lesson = 1; lesson <= 3; lesson += 1) {
  const set = getChanceHollowLevel6TaskSet(`y6-chance-w${week}-l${lesson}`);
  for (const activity of set?.activities ?? []) for (let draw = 0; draw < 40; draw += 1) {
    const task = activity(ctx as never) as { kind: string; challenge?: string; stages?: number[]; winning?: number; total?: number; targetName?: string; trials?: number; targetWinning?: number; observed?: number };
    if (task.kind === "chanceSimulationLab") {
      if (task.challenge === "predict") assert.equal((task.stages![0]! * task.winning!) % task.total!, 0, `Chance W${week} L${lesson}: ${task.winning}/${task.total} of ${task.stages![0]} trials is not a whole number`);
      assert.match(task.targetName ?? "", /^(heads|purple|blue|green|orange)$/, `Chance W${week} L${lesson}: outcome named "${task.targetName}"`);
    }
    if (task.kind === "chanceMasterTrial") assert.notEqual(task.observed, Math.round((task.trials! * task.targetWinning!) / task.total!), `Chance W${week} L${lesson}: observed equals expected`);
  }
}

// ── Pattern Peaks ────────────────────────────────────────────────────────────
// Choice questions whose answer is the same text every time ("Which stage has N tiles?" was always
// 3; every claim was one growth too many). Week 7 Lesson 2 still does: its misroutes need both
// directions (PP6-08), which waits on the Week 7 gate rebuild.
const PATTERN_FIXED_ANSWER_PENDING = new Set(["y6-algebra-w7-l2"]);
for (const week of PATTERN_PEAKS_LEVEL6_PROGRAM) for (const lesson of week.lessons) for (const activity of lesson.activities ?? []) {
  const choiceAnswers = new Set<string>();
  let choices = 0;
  for (let draw = 0; draw < DRAWS; draw += 1) {
    const q = generatePatternPeaksQuestion(6 as never, lesson as never, activity as never) as { prompt: string; answer?: string; helper?: string; options?: string[]; visual?: { stages?: Array<{ label: string; count: number }> } };
    if (q.options?.length && q.answer !== undefined) { choiceAnswers.add(q.answer); choices += 1; }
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
  if (choices >= 20 && !PATTERN_FIXED_ANSWER_PENDING.has(lesson.id)) assert(choiceAnswers.size > 1, `${lesson.id}: a choice question's answer is always "${[...choiceAnswers][0]}"`);
}

// Pattern Peaks guides use the lessons' meaning of "start" (the Stage 1 count), so their worked
// examples are start + jump × (stage − 1) (guide 1:3 once taught 2 + 3 × 11 = 35 for a lesson keyed 32).
{
  const guides = JSON.parse(readFileSync(new URL("../data/lesson-guides/pattern/level6.json", import.meta.url), "utf8")) as Record<string, { example?: string }>;
  for (const [key, guide] of Object.entries(guides)) {
    const worked = /Start (\d+), add (\d+) each stage → Stage (\d+) = .* = (\d+)$/.exec(guide.example ?? "");
    if (!worked) continue;
    const [start, jump, stage, value] = worked.slice(1).map(Number) as [number, number, number, number];
    assert.equal(value, start + jump * (stage - 1), `Pattern guide ${key}: "${guide.example}" does not match the lessons' Stage 1 start`);
  }
}

console.log("PASS: Level 6 lesson and weekly-quiz integrity (Number deals, equal values and quiz facts, balanced answer positions in Number and Chance, Measurelands quiz repeats, Gauge reasons, repeated choices, unit giveaways and water a child can carry, Starpath and Statistica repeats, media claims that state the answer, Chance Hollow and Pattern Peaks answers).");
