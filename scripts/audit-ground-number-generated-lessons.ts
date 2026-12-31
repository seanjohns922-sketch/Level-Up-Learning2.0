// Ground Number Nexus lesson generators, sampled across many seeds: every generated question has one
// right answer, no repeated or equivalent choices, a solvable picture, and no spoken or flashed giveaway.
import assert from "node:assert/strict";
import fs from "node:fs";
import type { PracticeTask } from "../data/activities/year1/practice-task";
import { generatePrepWeek1Task } from "../data/activities/prep/week1";
import { generatePrepWeek2Task } from "../data/activities/prep/week2";
import { generatePrepWeek3Task } from "../data/activities/prep/week3";
import { generatePrepWeek4Task } from "../data/activities/prep/week4";
import { generatePrepWeek5Task } from "../data/activities/prep/week5";
import { generatePrepWeek6Task } from "../data/activities/prep/week6";
import { generatePrepWeek7Task } from "../data/activities/prep/week7";
import { generatePrepWeek8Task } from "../data/activities/prep/week8";
import { generatePrepWeek9Task } from "../data/activities/prep/week9";
import { generatePrepWeek10Task, resetPrepWeek10TaskSessionState } from "../data/activities/prep/week10";
import { generatePrepWeek11Task, resetPrepWeek11TaskSessionState } from "../data/activities/prep/week11";
import { generatePrepWeek12Task } from "../data/activities/prep/week12";
import { groundAnswer } from "../lib/ground-answer";
import { hopTrackPlan, isHopTask, isPairUpTask, isTouchCountTask, pairUnits, possiblePairs } from "../lib/ground-hands-on";

type Generator = (lessonId: string, difficulty: "easy" | "hard") => PracticeTask;
const GENERATORS: Generator[] = [
  generatePrepWeek1Task, generatePrepWeek2Task, generatePrepWeek3Task, generatePrepWeek4Task,
  generatePrepWeek5Task, generatePrepWeek6Task, generatePrepWeek7Task, generatePrepWeek8Task,
  generatePrepWeek9Task, generatePrepWeek10Task, generatePrepWeek11Task, generatePrepWeek12Task,
] as Generator[];
const SAMPLES = 1500;
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const COUNTING_KINDS = new Set(["groundTapCount", "groundMoveCount", "groundGrowingCount"]);

type Option = { id: string; kind?: string; numeral?: number };
type Group = { id: string; quantity: number };
const say = (n: number) => new RegExp(`(^|[^0-9])${n}([^0-9]|$)|\\b${WORDS[n]}\\b`, "i");

// The plural names Ground counts things with ("1 objects", "1 and 1 gems match"), and "are 1" / "were one".
const ONE_WITH_PLURAL = /(^|[^0-9.,])(1|one) (objects|items|things|gems|stars|blocks|dots|glowing dots|tokens|robot tokens|gold tokens|orbs|energy orbs|number orbs|glowing orbs|energy cells|cells|crystals|robots|cubes|bolts|planets|rockets|counters|coins|beads|apples)\b/i;
const ARE_ONE = /\b(are|were) (1|one)\b(?! more| less| fewer)/i;
/** Every string in a task: prompt, spoken text, options and feedback. */
function textLines(value: unknown, lines: string[] = []): string[] {
  if (typeof value === "string") lines.push(value);
  else if (value && typeof value === "object") for (const child of Object.values(value)) textLines(child, lines);
  return lines;
}

let checks = 0;
// Hands-on interactions reached per lesson, so a pattern cannot quietly drop out of the lessons it was approved for.
const handsOn = new Map<string, Set<string>>();
const reach = (pattern: string, lesson: string) => handsOn.set(pattern, (handsOn.get(pattern) ?? new Set()).add(lesson));
for (let week = 1; week <= 12; week += 1) {
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    for (let sample = 0; sample < SAMPLES; sample += 1) {
      const task = GENERATORS[week - 1]!(`y0-w${week}-l${lesson}`, sample % 2 ? "easy" : "hard");
      const t = task as unknown as Record<string, unknown> & { kind: string; prompt?: string; speakText?: string; targetNumber?: number };
      const label = `Week ${week} Lesson ${lesson} ${t.kind}: ${t.prompt}`;
      const isCreate = t.kind === "groundFoundation" && t.mode === "create_pattern";
      if (!isCreate) assert(groundAnswer(task), `${label} has no wrong-answer explanation.`);

      const options = (t.options as Option[] | undefined)?.filter((option) => typeof option === "object");
      if (options && typeof t.correctOptionId === "string") {
        assert.equal(new Set(options.map((option) => option.id)).size, options.length, `${label} repeats an option id.`);
        assert(options.some((option) => option.id === t.correctOptionId), `${label} has no correct option.`);
        const numerals = options.filter((option) => typeof option.numeral === "number" && (option.kind ?? "numeral") === "numeral").map((option) => option.numeral!);
        assert.equal(new Set(numerals).size, numerals.length, `${label} offers the same number twice: ${numerals.join(", ")}.`);
      }

      if (t.kind === "groundSequence") {
        const sequence = t.sequence as Array<number | "__">;
        assert.equal(sequence.filter((value) => value === "__").length, 1, `${label} must have one gap.`);
        const answer = options!.find((option) => option.id === t.correctOptionId)!.numeral!;
        const filled = sequence.map((value) => (value === "__" ? answer : value));
        const step = filled[1]! - filled[0]!;
        assert(Math.abs(step) === 1 && filled.every((value, index) => index === 0 || value - filled[index - 1]! === step), `${label} path ${sequence.join(", ")} does not count by ones once filled with ${answer}.`);
      }

      if (t.kind === "groundCompare") {
        const groups = t.groups as Group[];
        const quantities = groups.map((group) => group.quantity);
        const correct = groups.find((group) => group.id === t.correctGroupId);
        const only = (value: number) => quantities.filter((quantity) => quantity === value).length === 1;
        if (correct && ["more", "biggest"].includes(t.comparisonType as string)) assert(correct.quantity === Math.max(...quantities) && only(correct.quantity), `${label} has no single largest group.`);
        if (correct && ["less", "smallest"].includes(t.comparisonType as string)) assert(correct.quantity === Math.min(...quantities) && only(correct.quantity), `${label} has no single smallest group.`);
        if (correct && ["equal", "match", "different"].includes(t.comparisonType as string)) assert(only(correct.quantity), `${label} has two groups with ${correct.quantity}: both look right.`);
      }

      const counting = COUNTING_KINDS.has(t.kind) || (t.kind === "groundMatch" && t.promptType === "group_to_numeral" && t.shownQuantity === t.targetNumber && !!options?.every((option) => option.kind === "numeral"));
      if (counting && typeof t.targetNumber === "number") {
        assert(!say(t.targetNumber).test(`${t.prompt} ${t.speakText ?? ""}`.replace(/\beach one\b/gi, "")), `${label} reads the count aloud: "${t.speakText}".`);
      }
      if (t.kind === "groundFlash" && t.revealType === "numeral" && /\b(back|forward)\b/i.test(String(t.promptAfterReveal ?? ""))) {
        assert.notEqual(t.displayNumber, t.targetNumber, `${label} flashes the answer instead of the start number.`);
      }
      if (t.kind === "groundFoundation" && (t.mode === "equal_share" || t.mode === "equal_group")) {
        const answer = t.mode === "equal_share" ? Number(t.total) / Number(t.groups) : Number(t.total) / Number(t.groupSize);
        assert(answer >= 2, `${label} has only one in each share or one group.`);
      }
      if (t.kind === "groundBuild" && t.buildMode === "split" && Array.isArray(t.exampleParts) && t.showExample !== false) {
        assert(t.requireDifferentFromExample, `${label} shows "one way" and accepts that same way: the example is the answer.`);
      }
      assert(!/(^|[^0-9])1 (gems|stars|crystals|robots|cubes|dots) (are|is)\b/i.test(`${t.prompt} ${t.speakText ?? ""}`), `${label} uses a plural after 1: "${t.prompt}".`);
      assert(!/\beach (gems|stars|blocks|cubes|dots|glowing dots|bolts|crystals|planets|rockets|robots|robot tokens|energy orbs|energy cells)\b/i.test(`${t.prompt} ${t.speakText ?? ""}`), `${label} says "each" with a plural: "${t.speakText}".`);
      const shown = (t.shownSequence as Array<number | string> | undefined)?.filter((value): value is number => typeof value === "number") ?? [];
      assert(shown.every((value) => value >= 0 && value <= 20), `${label} shows ${shown.join(", ")}, outside Ground's 0-20.`);
      if (/biggest|smallest|comes first/i.test(String(t.prompt)) && t.kind === "groundMatch" && shown.length > 2) {
        const rising = shown.every((value, index) => index === 0 || value > shown[index - 1]!);
        const falling = shown.every((value, index) => index === 0 || value < shown[index - 1]!);
        assert(!rising && !falling, `${label} shows ${shown.join(", ")} in order, so the answer is always the first or last card.`);
      }
      if (t.kind === "groundMatch" && /\bstart at\b|\bmove (back|forward)\b/i.test(String(t.speakText ?? ""))) {
        assert(/\d/.test(String(t.prompt)), `${label} gives the move only by sound: "${t.speakText}".`);
      }
      if (t.kind === "groundMatch" && (t.promptType === "number_to_numeral" || (t.promptType === "numeral_to_group" && typeof t.shownNumeral !== "number")) && !shown.length && !/\d/.test(String(t.prompt)) && typeof t.targetNumber === "number" && say(t.targetNumber).test(String(t.speakText ?? ""))) {
        assert(/listen|hear|said/i.test(String(t.prompt)), `${label} names its number only by sound, but the screen does not say to listen.`);
      }
      if (t.kind === "groundMatch" && t.promptType === "numeral_to_word" && typeof t.targetNumber === "number") {
        assert(!new RegExp(`\\b${WORDS[t.targetNumber]}\\b`, "i").test(String(t.speakText ?? "")), `${label} reads the answer word aloud: "${t.speakText}".`);
      }
      assert(!/\b(six|sixteen)s\b/i.test(String(t.speakText ?? "")), `${label} says "${t.speakText}" (the plural is "sixes").`);
      // A count of 1 reads "1 object", "there is 1": checked in every line the child sees or hears, feedback included.
      for (const line of textLines(task)) {
        assert(!ONE_WITH_PLURAL.test(line), `${label} puts a plural after 1: "${line}".`);
        assert(!ARE_ONE.test(line), `${label} says "are" with a count of 1: "${line}".`);
      }
      const lessonKey = `${week}.${lesson}`;
      if (t.kind === "groundSequence" || t.kind === "groundOrderTap") reach("counting order", lessonKey);
      if (t.kind === "groundMatch") {
        const match = task as Extract<PracticeTask, { kind: "groundMatch" }>;
        const yesNo = match.options.every((option) => option.kind === "word" && /^(yes|no)$/i.test(option.word ?? ""));
        if (week === 4 && yesNo) assert(!isTouchCountTask(match), `${label} is a quick-look yes/no item but tells the child to touch and count each one.`);
        if (isTouchCountTask(match)) {
          reach("touch", lessonKey);
          assert(!/instantly|quick|fast|spot|try not to count/i.test(`${match.prompt} ${match.speakText ?? ""}`), `${label} is a quick-look item but asks the child to count one by one.`);
          assert(match.shownQuantity! >= 1 && match.shownQuantity! <= 20, `${label} has ${match.shownQuantity} objects to touch.`);
        }
      }
      if (t.kind === "groundCompare") {
        const compare = task as Extract<PracticeTask, { kind: "groundCompare" }>;
        if (isPairUpTask(compare)) {
          reach("pair", lessonKey);
          const [a, b] = compare.groups.map((group) => group.quantity) as [number, number];
          const unitsA = pairUnits(a, b);
          const unitsB = pairUnits(b, a);
          const size = (units: Array<"ten" | "one">) => units.reduce((sum, unit) => sum + (unit === "ten" ? 10 : 1), 0);
          assert(size(unitsA) === a && size(unitsB) === b, `${label} pairs a different number of objects than it shows.`);
          // Pairing must leave over exactly the difference, so the glowing leftovers tell the truth.
          assert.equal(unitsA.length + unitsB.length - 2 * possiblePairs(unitsA, unitsB), Math.abs(a - b), `${label} leaves the wrong number unpaired.`);
        }
      }
      if (t.kind === "groundOrderTap") {
        const order = task as Extract<PracticeTask, { kind: "groundOrderTap" }>;
        if (isHopTask(order)) {
          reach("hop", lessonKey);
          const plan = hopTrackPlan(order);
          assert(plan.startIndex >= 0 && plan.stones.includes(plan.target), `${label} track misses its start or target.`);
          assert(plan.stones.every((value, index) => value >= 0 && value <= 20 && (index === 0 || value === plan.stones[index - 1]! + 1)), `${label} track is not a 0-20 number path.`);
          assert.equal(Math.abs(plan.stones.indexOf(plan.target) - plan.startIndex), order.pathNumerals!.length, `${label} needs a different number of hops than its path.`);
          assert(/\d/.test(order.prompt) || plan.flagIndex !== null, `${label} gives no number and no flag to stop at.`);
        }
      }
      if (t.kind === "groundBuild") {
        const build = task as Extract<PracticeTask, { kind: "groundBuild" }>;
        reach("build", lessonKey);
        if (build.referenceGroup && build.buildMode !== "split" && /more to make|missing|more\b.*\bmake/i.test(build.prompt)) {
          assert.equal(build.referenceRole, "givenPart", `${label} labels the part already there "Match this group", so a child copies it.`);
        }
        const split = build.buildMode === "split";
        const traySize = Math.max(5, Math.min(20, build.maxBuild ?? build.targetNumber));
        const capacity = (split ? build.targetNumber : traySize) > 10 ? 20 : 10;
        const needed = build.compareMode === "more_than" ? (build.compareBase ?? build.targetNumber) + 1 : build.targetNumber;
        assert(needed <= capacity && (build.startingBuilt ?? 0) <= capacity, `${label} cannot be built in a ${capacity}-space ten-frame.`);
      }
      checks += 1;
    }
  }
}

const expected: Record<string, string[]> = {
  touch: ["1.1", "1.2", "2.1", "2.2", "2.3", "4.2", "4.3", "7.1", "7.2", "7.3", "12.1"],
  pair: ["5.1", "5.2", "7.2", "7.3"],
  hop: ["8.2"],
  "counting order": ["3.1", "3.2", "3.3"],
  build: ["1.1", "1.2", "2.2", "4.1", "4.2", "4.3", "5.1", "5.2", "6.1", "6.2", "6.3", "7.1", "7.2", "7.3", "12.1", "12.2"],
};
for (const [pattern, lessons] of Object.entries(expected)) {
  for (const lesson of lessons) assert(handsOn.get(pattern)?.has(lesson), `Week ${lesson.replace(".", " Lesson ")} lost its ${pattern} interaction.`);
}

// Sharing and pattern lessons: a session never asks the same question twice running, offers
// real variety, and a wrong pattern choice never repeats correctly.
const patternTokens = new Set<string>();
const repeatsCorrectly = (tokens: readonly string[], unit: readonly string[]) => tokens.length % unit.length === 0 && tokens.every((token, index) => token === unit[index % unit.length]);
for (const [week, reset] of [[10, resetPrepWeek10TaskSessionState], [11, resetPrepWeek11TaskSessionState]] as const) {
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    for (const difficulty of ["easy", "hard"] as const) {
      const where = `Week ${week} Lesson ${lesson} (${difficulty})`;
      const answers = new Set<string>();
      for (let session = 0; session < 200; session += 1) {
        reset();
        const looks = Array.from({ length: 10 }, () => {
          const task = GENERATORS[week - 1]!(`y0-w${week}-l${lesson}`, difficulty) as unknown as Record<string, unknown>;
          if (task.mode === "continue_pattern") answers.add(String(task.answer));
          if (task.mode === "continue_pattern" || task.mode === "identify_pattern") {
            for (const token of [task.sequence, task.options].flat(2) as string[]) if (token !== "?") patternTokens.add(token);
          }
          if (task.mode === "identify_pattern") {
            const sequence = task.sequence as string[];
            const wrong = (task.options as string[][]).filter((option) => option.join() !== (task.answer as string[]).join());
            for (const option of wrong) assert(!repeatsCorrectly(sequence, option), `Week 11 Lesson 1 wrong unit ${option.join("-")} also builds ${sequence.join("-")}.`);
          }
          return JSON.stringify([task.prompt, task.sequence, task.total, task.groups, task.groupSize]);
        });
        looks.forEach((look, index) => assert(index === 0 || look !== looks[index - 1], `${where} asks the same question twice running: ${look}.`));
        assert(new Set(looks).size >= 3, `${where} has only ${new Set(looks).size} different questions in 10.`);
      }
      if (week === 11 && lesson === 2) assert(answers.size >= 2, `${where} always has the same answer.`);
    }
  }
}

// Every pattern picture has its own drawing: a name the token art does not know falls back to a plain dot.
const tokenSource = fs.readFileSync(new URL("../components/ground/GroundObjectToken.tsx", import.meta.url), "utf8");
for (const token of patternTokens) assert.match(tokenSource, new RegExp(`\\b${token}: "`), `Pattern picture "${token}" has no drawing, so it shows as a plain dot.`);

console.log(`Ground Number Nexus generated lessons: ${checks} sampled questions across 12 weeks pass (options, paths, comparisons, spoken giveaways).`);
