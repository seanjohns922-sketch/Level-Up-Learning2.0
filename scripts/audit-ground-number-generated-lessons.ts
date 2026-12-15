// Ground Number Nexus lesson generators, sampled across many seeds: every generated question has one
// right answer, no repeated or equivalent choices, a solvable picture, and no spoken or flashed giveaway.
import assert from "node:assert/strict";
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
import { generatePrepWeek10Task } from "../data/activities/prep/week10";
import { generatePrepWeek11Task } from "../data/activities/prep/week11";
import { generatePrepWeek12Task } from "../data/activities/prep/week12";
import { groundAnswer } from "../lib/ground-answer";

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

let checks = 0;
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
      checks += 1;
    }
  }
}

console.log(`Ground Number Nexus generated lessons: ${checks} sampled questions across 12 weeks pass (options, paths, comparisons, spoken giveaways).`);
