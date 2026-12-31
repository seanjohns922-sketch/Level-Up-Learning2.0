import { patternTokenName, type Difficulty, type PracticeTask, type Year1PatternToken } from "./practice-task";
import { shuffled } from "./shuffle";

export const YEAR1_PATTERN_UNITS: readonly Year1PatternToken[][] = [
  ["amber-star", "cyan-gem"],
  ["blue-circle", "green-square"],
  ["rose-robot", "amber-star", "cyan-gem"],
  ["violet-triangle", "blue-circle", "blue-circle"],
  ["green-square", "green-square", "amber-star"],
  ["cyan-gem", "rose-robot", "rose-robot"],
];

export const YEAR1_PATTERN_TOKENS: readonly Year1PatternToken[] = [
  "amber-star",
  "cyan-gem",
  "rose-robot",
  "blue-circle",
  "green-square",
  "violet-triangle",
];

/** Easy items are AB repeats; a third pair keeps the opening items from repeating one pattern. */
const EASY_LESSON_UNITS: readonly Year1PatternToken[][] = [...YEAR1_PATTERN_UNITS.slice(0, 2), ["rose-robot", "violet-triangle"]];
const LESSON_UNITS: readonly Year1PatternToken[][] = [...EASY_LESSON_UNITS, ...YEAR1_PATTERN_UNITS.slice(2)];

let cursor = 0;

/*
 * Every pattern item shares one repeat target, so the lesson runner asks for 8 candidates per item and
 * shows the first. Both pools have an odd size (3 and 7, never a factor of 8), so each item starts on
 * a different unit from the one before.
 */
function nextUnit(difficulty: Difficulty): Year1PatternToken[] {
  const pool = difficulty === "easy" ? EASY_LESSON_UNITS : LESSON_UNITS;
  const unit = pool[cursor % pool.length]!;
  cursor += 1;
  return [...unit];
}

const tokenName = patternTokenName;

function paletteFor(unit: readonly Year1PatternToken[]): Year1PatternToken[] {
  const extra = YEAR1_PATTERN_TOKENS.find((token) => !unit.includes(token))!;
  return [...unit.filter((token, index) => unit.indexOf(token) === index), extra];
}

function identifyUnitTask(difficulty: Difficulty): PracticeTask {
  const answerUnit = nextUnit(difficulty);
  const sequence = Array.from({ length: difficulty === "hard" ? 3 : 2 }, () => answerUnit).flat();
  const extended = [...answerUnit, answerUnit[0]!];
  const partial = [answerUnit[0]!];
  const reversed = [...answerUnit].reverse();
  const distractors = [partial, extended, reversed]
    .filter((candidate, index, items) => candidate.join("|") !== answerUnit.join("|") && items.findIndex((item) => item.join("|") === candidate.join("|")) === index)
    .slice(0, 2);
  return {
    kind: "repeatingPattern",
    mode: "identify_unit",
    prompt: "Tap the complete part that repeats.",
    speakText: "Tap the complete part that repeats.",
    sequence,
    unitOptions: shuffled([answerUnit, ...distractors]),
    answerUnit,
  };
}

function continuePatternTask(difficulty: Difficulty): PracticeTask {
  const unit = nextUnit(difficulty);
  const sequence = Array.from({ length: 2 }, () => unit).flat();
  const answer = difficulty === "easy" ? unit.slice(0, 1) : unit.slice(0, 2);
  return {
    kind: "repeatingPattern",
    mode: "continue",
    prompt: answer.length === 1 ? "Build the next part." : `Build the next ${answer.length} parts.`,
    speakText: answer.length === 1 ? "Build the next part in the repeating pattern." : `Build the next ${answer.length} parts in the repeating pattern.`,
    sequence,
    palette: paletteFor(unit),
    answer,
  };
}

function createPatternTask(difficulty: Difficulty): PracticeTask {
  const repeatUnit = nextUnit(difficulty);
  const repeats = difficulty === "hard" ? 3 : 2;
  return {
    kind: "repeatingPattern",
    mode: "create",
    prompt: `Build ${repeats} repeats of ${repeatUnit.map(tokenName).join(", then ")}.`,
    speakText: `Build ${repeats} repeats of ${repeatUnit.map(tokenName).join(", then ")}.`,
    repeatUnit,
    repeats,
    palette: paletteFor(repeatUnit),
  };
}

export function generateWeek11Task(lessonId: string, difficulty: Difficulty = "easy"): PracticeTask {
  if (lessonId === "y1-w11-l1") return identifyUnitTask(difficulty);
  if (lessonId === "y1-w11-l2") return continuePatternTask(difficulty);
  if (lessonId === "y1-w11-l3") return createPatternTask(difficulty);
  return identifyUnitTask(difficulty);
}

export function resetWeek11TaskSessionState(): void {
  cursor = 0;
}
