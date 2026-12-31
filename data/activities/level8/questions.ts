import {
  LEVEL8_WEEK_COUNTS,
  type Level8Realm,
} from "@/lib/level8-config";
import { pickLevel7LessonQuiz, promptTemplate } from "@/lib/level7-quiz";
import { numberLessons, numberFormAliases, numberQuizLessons } from "./number";
import { measurementLessons, measurementFormAliases } from "./measurement";
import { spaceLessons, spaceFormAliases, spaceQuizLessons } from "./space";
import { patternLessons, patternFormAliases } from "./pattern";
import { statisticsLessons, statisticsFormAliases } from "./statistics";
import { chanceLessons, chanceFormAliases } from "./chance";
import { decimalPlacesAsked, question, type LessonFactory } from "./shared";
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
  space: spaceQuizLessons,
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
export function level8Quiz(realm: Level8Realm, week: number, attempt = 0) {
  if (!Number.isInteger(week) || week < 1 || week >= LEVEL8_WEEK_COUNTS[realm])
    throw new Error("The final week uses the post-test, not a quiz");
  // A fixed worked example in the week's skill guides is never asked (the picker already skips generated ones).
  // Its wording is also marked as used, so a question keyed by its experiment cannot repeat it either.
  const taken = new Set<string>(LEVEL8_TEACHING[realm][week - 1].flatMap((guide) => (guide.example ? [guide.example.prompt, "prompt:" + guide.example.prompt] : [])));
  return [1, 2, 3].flatMap((lesson) =>
    pickLevel7LessonQuiz(
      (_role, seed) => drawLevel8Question(realm, week, lesson, seed, true),
      810007 + week * 10007 + lesson * 101 + attempt * 1000003,
      // Identical wording reads as the same question whatever the diagram, so a prompt appears once per quiz,
      // and so does an experiment: two questions on one setup give each other's answers away.
      (q) => q.experiment ?? q.prompt,
      `Level 8 ${realm} ${week}/${lesson}`,
      taken,
      (prompt) => level8PromptTemplate(realm, prompt),
      LEVEL8_FORM_CAP,
    ).map((q, i) => ({
      ...q,
      id: `y8-${realm}-w${week}-quiz-l${lesson}-${i + 1}`,
      lessonTag: lesson as 1 | 2 | 3,
    })),
  );
}
