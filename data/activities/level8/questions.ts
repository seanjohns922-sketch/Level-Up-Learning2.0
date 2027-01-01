import {
  LEVEL8_WEEK_COUNTS,
  type Level8Realm,
} from "@/lib/level8-config";
import { LEVEL7_GUIDE_SEEDS, pickLevel7LessonQuiz, promptTemplate } from "@/lib/level7-quiz";
import { numberLessons, numberFormAliases, numberQuizLessons } from "./number";
import { measurementLessons, measurementFormAliases, measurementQuizLessons } from "./measurement";
import { spaceLessons, spaceFormAliases, spaceQuizLessons } from "./space";
import { patternLessons, patternFormAliases, patternQuizLessons } from "./pattern";
import { statisticsLessons, statisticsFormAliases } from "./statistics";
import { chanceLessons, chanceFormAliases, chanceQuizSetup } from "./chance";
import { decimalPlacesAsked, question, type Level8Question, type LessonFactory } from "./shared";
import { LEVEL8_TEACHING } from "./teaching/guides";
import { coordinateClear } from "@/lib/level8-coordinate-layout";
export const LEVEL8_FACTORIES: Record<Level8Realm, LessonFactory[]> = {
  number: numberLessons,
  measurement: measurementLessons,
  space: spaceLessons,
  pattern: patternLessons,
  statistics: statisticsLessons,
  chance: chanceLessons,
};
/**
 * Weekly-quiz versions of a few lessons, by lesson index ((week − 1) × 3 + lesson − 1). Each draws the same
 * form and numbers as the lesson for a seed; only the forms noted in the realm's file read differently in a quiz.
 */
const LEVEL8_QUIZ_FACTORIES: Partial<Record<Level8Realm, Readonly<Record<number, LessonFactory>>>> = {
  number: numberQuizLessons,
  measurement: measurementQuizLessons,
  space: spaceQuizLessons,
  pattern: patternQuizLessons,
};
export function level8Question(
  realm: Level8Realm,
  week: number,
  lesson: number,
  seed: number,
) {
  return drawLevel8Question(realm, week, lesson, seed, false);
}
function drawLevel8Question(
  realm: Level8Realm,
  week: number,
  lesson: number,
  seed: number,
  quiz: boolean,
) {
  if (
    !Number.isInteger(week) ||
    !Number.isInteger(lesson) ||
    week < 1 ||
    week > LEVEL8_WEEK_COUNTS[realm] ||
    lesson < 1 ||
    lesson > 3
  )
    throw new Error("Invalid Level 8 lesson");
  const index = (week - 1) * 3 + lesson - 1;
  const factory = (quiz ? LEVEL8_QUIZ_FACTORIES[realm]?.[index] : undefined) ?? LEVEL8_FACTORIES[realm][index];
  if (!factory)
    throw new Error(`Missing Level 8 lesson ${realm}/${week}/${lesson}`);
  // An answer asked for "to N decimal places" is never a whole number, or the instruction would be
  // pointless (an exact 62%, or 59.0 that reads as 59), so such a draw is redrawn from a derived seed.
  // A fixed 3D diagram whose labels or markers would crowd each other (lib/level8-coordinate-layout) is redrawn the same way.
  const redrawn = (q: ReturnType<typeof question>) =>
    (q.answerSpec?.kind === "number" && decimalPlacesAsked(q.prompt) && Number.isInteger(Number(q.answer))) ||
    (q.space8Visual?.coordinate !== undefined && !coordinateClear(q.space8Visual.coordinate));
  let q = question(realm, week, lesson, seed, factory(seed >>> 0));
  for (let redraw = 1; redraw <= 80 && redrawn(q); redraw++) {
    const next = (seed + redraw * 0x9e3779b1) >>> 0;
    q = question(realm, week, lesson, next, factory(next));
  }
  return q;
}
const LEVEL8_FORM_ALIASES: Record<Level8Realm, readonly (readonly [RegExp, string])[]> = {
  number: numberFormAliases,
  measurement: measurementFormAliases,
  space: spaceFormAliases,
  pattern: patternFormAliases,
  statistics: statisticsFormAliases,
  chance: chanceFormAliases,
};
/**
 * The question form of a prompt. "A 9 L tank" and "An 80 L tank" are one form, so the article is evened out
 * before the numbers are blanked; so are "moves +2" and "moves −2", so a sign in front of a number or variable is dropped,
 * and so are "3x°, 4x°" and "x°, 2x°", so a coefficient is dropped and only the expression's shape counts.
 * Each realm also lists wordings that only swap a name or shape.
 */
export const level8PromptTemplate = (realm: Level8Realm, prompt: string) =>
  promptTemplate(
    LEVEL8_FORM_ALIASES[realm]
      .reduce((text, [pattern, form]) => text.replace(pattern, form), prompt.replace(/\b[Aa]n?\b(?= [$\d])/g, "a"))
      .replace(/[+−-]\s*(?=\d|[a-z](?![a-z]))/g, "")
      .replace(/(?<![\w.])\d+(?:\.\d+)?(?=[a-z](?![a-z]))/g, ""),
  );
/** A weekly quiz asks one question form at most twice, so no form is drilled across a whole quiz. */
const LEVEL8_FORM_CAP = 2;
/**
 * A quiz question's identity: identical wording reads as the same question whatever the diagram, so a prompt appears once
 * per quiz, and so does an experiment: two questions on one setup give each other's answers away.
 */
const quizKey = (q: Level8Question) => q.experiment ?? q.prompt;
const clash = (a: readonly string[], b: readonly string[]) => a.some((device) => b.includes(device));
/**
 * Every order of a lesson's quiz questions in which no two in a row share a device (a die, a spinner, cards …),
 * counting the question before the block. The picked order comes first when it already works.
 */
function* spreadOrders<Q>(questions: Q[], setup: (q: Q) => readonly string[], before: readonly string[]): Generator<Q[]> {
  const order: Q[] = [], used = questions.map(() => false);
  function* place(last: readonly string[]): Generator<Q[]> {
    if (order.length === questions.length) yield [...order];
    for (let i = 0; i < questions.length; i++) {
      if (used[i] || clash(setup(questions[i]), last)) continue;
      used[i] = true;
      order.push(questions[i]);
      yield* place(setup(questions[i]));
      order.pop();
      used[i] = false;
    }
  }
  yield* place(before);
}
/** The first order from spreadOrders: the picked order when that already works. Null when no order works. */
function spreadOut<Q>(questions: Q[], setup: (q: Q) => readonly string[], before: readonly string[]): Q[] | null {
  return spreadOrders(questions, setup, before).next().value ?? null;
}
/**
 * A lesson's five picks with one question swapped for a fresh one, so that its setups can be spread out (see spreadOut).
 * A fresh question follows the picker's rules for the quiz: never a used question, wording or worked example, and no form
 * past the quiz's cap; for the first tries also no form or answer the lesson already has. Each place is tried from the
 * last, and `used` records the new question as the picker would. Null when no single swap works.
 */
type SwapSource = { draw: (seed: number) => Level8Question; baseSeed: number; template: (prompt: string) => string };
function swapToSpread(
  questions: Level8Question[],
  { draw, baseSeed, template }: SwapSource,
  setup: (q: Level8Question) => readonly string[],
  before: readonly string[],
  used: Set<string>,
): Level8Question[] | null {
  const shown = new Set(LEVEL7_GUIDE_SEEDS.map((seed) => draw(seed).prompt));
  const uses = (form: string) => { let n = 0; while (used.has(`form×${n + 1}:${form}`)) n++; return n; };
  for (let tries = 0; tries < SWAP_TRIES; tries++) {
    const fresh = draw(baseSeed + tries * 104729), form = template(fresh.prompt);
    if (used.has(quizKey(fresh)) || used.has("prompt:" + fresh.prompt) || shown.has(fresh.prompt) || uses(form) >= LEVEL8_FORM_CAP) continue;
    for (let at = questions.length - 1; at >= 0; at--) {
      const others = questions.filter((_, i) => i !== at);
      if (tries < SWAP_TRIES / 2 && others.some((q) => template(q.prompt) === form || q.answer === fresh.answer)) continue;
      const spread = spreadOut([...others.slice(0, at), fresh, ...others.slice(at)], setup, before);
      if (!spread) continue;
      used.add(quizKey(fresh));
      used.add("prompt:" + fresh.prompt);
      used.add("form:" + form);
      used.add(`form×${uses(form) + 1}:${form}`);
      return spread;
    }
  }
  return null;
}
/** Fresh questions a lesson may try when one swap is needed to spread out its setups. */
const SWAP_TRIES = 240;
/** Setups a quiz spreads out, by realm. */
const LEVEL8_QUIZ_SETUP: Partial<Record<Level8Realm, (q: Level8Question) => string[]>> = { chance: chanceQuizSetup };
/** Fresh picks a lesson may take to find questions whose setups can be spread out. */
const SPREAD_RETRIES = 40;
export function level8Quiz(realm: Level8Realm, week: number, attempt = 0) {
  if (!Number.isInteger(week) || week < 1 || week >= LEVEL8_WEEK_COUNTS[realm])
    throw new Error("The final week uses the post-test, not a quiz");
  // A fixed worked example in the week's skill guides is never asked (the picker already skips generated ones).
  // Its wording is also marked as used, so a question keyed by its experiment cannot repeat it either.
  const taken = new Set<string>(LEVEL8_TEACHING[realm][week - 1].flatMap((guide) => (guide.example ? [guide.example.prompt, "prompt:" + guide.example.prompt] : [])));
  const setupOf = LEVEL8_QUIZ_SETUP[realm], setup = (q: Level8Question) => setupOf?.(q) ?? [];
  const pick = (lesson: number, retry: number, used: Set<string>) =>
    pickLevel7LessonQuiz(
      (_role, seed) => drawLevel8Question(realm, week, lesson, seed, true),
      810007 + week * 10007 + lesson * 101 + attempt * 1000003 + retry * 7907,
      quizKey,
      `Level 8 ${realm} ${week}/${lesson}`,
      used,
      (prompt) => level8PromptTemplate(realm, prompt),
      LEVEL8_FORM_CAP,
    );
  const swap = (lesson: number): SwapSource => ({
    draw: (seed) => drawLevel8Question(realm, week, lesson, seed, true),
    baseSeed: 910009 + week * 10007 + lesson * 101 + attempt * 1000003,
    template: (prompt) => level8PromptTemplate(realm, prompt),
  });
  const blocks: Level8Question[][] = [];
  for (const lesson of [1, 2, 3]) {
    let picked = setupOf ? undefined : pick(lesson, 0, taken);
    // A lesson's five questions never share a device twice in a row (nor its first with the last lesson's last).
    // A lesson whose picks cannot be spread out is picked afresh, from the same quiz's unused questions.
    for (let retry = 0; !picked && retry <= SPREAD_RETRIES; retry++) {
      const used = new Set(taken), questions = pick(lesson, retry, used);
      const last = (block: Level8Question[] | undefined) => (block ? setup(block.at(-1)!) : []);
      let spread = spreadOut(questions, setup, last(blocks.at(-1)));
      if (!spread && retry < SPREAD_RETRIES) continue;
      // If no fresh pick can be spread out, the last lesson's block may end on another of its questions (one with
      // other devices); failing that, one of this pick's questions is swapped for another from the same lesson.
      const endings = new Map<string, Level8Question[] | undefined>([[last(blocks.at(-1)).join("+"), blocks.at(-1)]]);
      if (blocks.length)
        for (const order of spreadOrders(blocks.at(-1)!, setup, last(blocks.at(-2))))
          if (!endings.has(last(order).join("+"))) endings.set(last(order).join("+"), order);
      const reorder = (before: readonly string[]) => spreadOut(questions, setup, before);
      const swapOne = (before: readonly string[]) => swapToSpread(questions, swap(lesson), setup, before, used);
      search: for (const spreadAfter of spread ? [] : [reorder, swapOne])
        for (const order of endings.values()) {
          spread = spreadAfter(last(order));
          if (!spread) continue;
          if (order) blocks[blocks.length - 1] = order;
          break search;
        }
      picked = spread ?? questions;
      used.forEach((key) => taken.add(key));
    }
    blocks.push(picked!);
  }
  const quiz = blocks.flatMap((block, l) =>
    block.map((q, i) => ({
      ...q,
      id: `y8-${realm}-w${week}-quiz-l${l + 1}-${i + 1}`,
      lessonTag: (l + 1) as 1 | 2 | 3,
    })),
  );
  return quiz;
}
