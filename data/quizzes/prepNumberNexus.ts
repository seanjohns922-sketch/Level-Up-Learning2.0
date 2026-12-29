import { choiceSlot } from "@/lib/choice-order";

export type PrepNumberNexusQuizVisual =
  | { type: "ground_quiz_collection"; groups: number[]; labels?: string[]; structured?: boolean; columns?: number[]; layout?: "dice" | "domino" | "ten_frame" }
  | { type: "ground_quiz_sequence"; values: Array<number | null>; direction?: "forward" | "backward" }
  | { type: "ground_quiz_part_whole"; whole: number; parts: Array<number | null> }
  | { type: "ground_quiz_change"; start: number; change: number; action: "add" | "remove" }
  | { type: "ground_quiz_share"; total: number; groups?: number; groupSize?: number }
  | { type: "ground_quiz_pattern"; sequence: string[]; choices?: string[][] };

export type PrepNumberNexusQuizQuestion = {
  id: string;
  lessonTag: 1 | 2 | 3;
  descriptorCodes: string[];
  skillId: string;
  kind: "mcq" | "typed" | "audio";
  prompt: string;
  options?: string[];
  correctIndex?: number;
  correctValue?: string;
  responseType?: "number";
  audioText?: string;
  visual?: PrepNumberNexusQuizVisual;
};

type Lesson = 1 | 2 | 3;
type Draft = Omit<PrepNumberNexusQuizQuestion, "descriptorCodes" | "skillId">;

function id(week: number, lesson: Lesson, index: number) {
  return `ground-number-w${String(week).padStart(2, "0")}-l${lesson}-q${index + 1}`;
}

/** The answer comes first here; spreadAnswers() later moves it to a slot balanced across the whole quiz. */
function choice(questionId: string, lessonTag: Lesson, prompt: string, answer: string | number, distractors: readonly (string | number)[], visual?: PrepNumberNexusQuizVisual): Draft {
  const options = [...new Set([String(answer), ...distractors.map(String)])].slice(0, 4);
  if (options.length < 2) throw new Error(`${questionId} requires at least two options.`);
  return { id: questionId, lessonTag, kind: "mcq", prompt, options, correctIndex: 0, ...(visual ? { visual } : {}) };
}

/** Choices that name a fixed thing keep this reading order: Yes before No, Group A, Group B, then equal. */
const READING_ORDER = ["Yes", "No", "Group A", "Group B", "equal"];
const hasReadingOrder = (options: readonly string[]) => options.every((option) => READING_ORDER.includes(option));

/** Moves `item` from `from` to `to`, keeping the others in their written order. */
function moveTo<T>(items: readonly T[], from: number, to: number): T[] {
  const others = items.filter((_, index) => index !== from);
  return [...others.slice(0, to), items[from]!, ...others.slice(to)];
}

/**
 * True when the answer slots fall into a pattern a child could learn: one slot three times
 * running, a back-and-forth (1,2,1,2) or a staircase (1,2,3,1 or 3,2,1,3).
 */
export function hasSlotRun(slots: readonly number[], size: number): boolean {
  const step = (index: number) => (slots[index + 1]! - slots[index]! + size) % size;
  return slots.some((slot, index) => {
    if (index + 2 >= slots.length) return false;
    if (slot === slots[index + 1] && slot === slots[index + 2]) return true;
    if (index + 3 >= slots.length) return false;
    const backAndForth = slot === slots[index + 2] && slots[index + 1] === slots[index + 3] && slot !== slots[index + 1];
    const staircase = step(index) !== 0 && step(index) === step(index + 1) && step(index) === step(index + 2);
    return backAndForth || staircase;
  });
}

/** An even share of answer slots for `count` questions, shuffled from `seed` until no run shows. */
function slotPlan(seed: string, count: number, size: number): number[] {
  let slots: number[] = [];
  for (let salt = 0; salt < 64; salt += 1) {
    slots = Array.from({ length: count }, (_, index) => index % size);
    for (let index = slots.length - 1; index > 0; index -= 1) {
      const swap = choiceSlot(`${seed}:${salt}:${index}`, index + 1);
      [slots[index], slots[swap]] = [slots[swap]!, slots[index]!];
    }
    if (!hasSlotRun(slots, size)) break;
  }
  return slots;
}

/**
 * Places every answer by a shuffled, even plan for the whole quiz, so the correct choice never
 * walks a fixed staircase. Picture-pattern choices (Pattern A, B, C) keep their labels; the
 * pictures behind them move instead. Yes/No and Group A/B/equal keep their reading order.
 */
function spreadAnswers(week: number, questions: Draft[]): Draft[] {
  const movable = (question: Draft) => question.options && question.correctIndex !== undefined && !hasReadingOrder(question.options);
  const plans = new Map<number, number[]>();
  for (const size of new Set(questions.filter(movable).map((question) => question.options!.length))) {
    plans.set(size, slotPlan(`ground-number-w${week}:${size}`, questions.filter((question) => movable(question) && question.options!.length === size).length, size));
  }
  return questions.map((question) => {
    const { options, correctIndex, visual } = question;
    if (!options || correctIndex === undefined) return question;
    if (!movable(question)) {
      const ordered = [...options].sort((a, b) => READING_ORDER.indexOf(a) - READING_ORDER.indexOf(b));
      return { ...question, options: ordered, correctIndex: ordered.indexOf(options[correctIndex]!) };
    }
    const slot = plans.get(options.length)!.shift()!;
    if (visual?.type === "ground_quiz_pattern" && visual.choices) {
      return { ...question, correctIndex: slot, visual: { ...visual, choices: moveTo(visual.choices, correctIndex, slot) } };
    }
    return { ...question, options: moveTo(options, correctIndex, slot), correctIndex: slot };
  });
}

/** Two distinct neighbours of `target` inside [min, max], closest first, so every choice has three options. */
function near(target: number, min: number, max: number): number[] {
  return [target - 1, target + 1, target - 2, target + 2].filter((value) => value >= min && value <= max).slice(0, 2);
}

/** An order of `values` that is neither least-to-most nor most-to-least. */
function scrambled(values: readonly number[]): string {
  const ascending = [...values].sort((a, b) => a - b);
  const [low, middle, high] = ascending;
  return [middle, high, low].join(", ");
}

function typed(questionId: string, lessonTag: Lesson, prompt: string, answer: number, visual?: PrepNumberNexusQuizVisual): Draft {
  return { id: questionId, lessonTag, kind: "typed", prompt, correctValue: String(answer), responseType: "number", ...(visual ? { visual } : {}) };
}

function audio(questionId: string, lessonTag: Lesson, answer: number, pool: readonly number[]): Draft {
  return { ...choice(questionId, lessonTag, "Listen. Tap the numeral.", answer, pool.filter((value) => value !== answer).slice(0, 3)), kind: "audio", audioText: String(answer) };
}

const PATTERN_TOKENS = ["star", "robot", "crystal", "planet"] as const;
const otherToken = (token: string) => PATTERN_TOKENS.find((candidate) => candidate !== token)!;

const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const word = (value: number) => words[value] ?? String(value);

function descriptorsFor(week: number, lesson: Lesson): string[] {
  if (week === 1) return ["AC9MFN01"];
  if (week === 2) return ["AC9MFN01", "AC9MFN03"];
  if (week === 3) return ["AC9MFN01"];
  if (week === 4) return ["AC9MFN02", "AC9MFN03"];
  if (week === 5) return ["AC9MFN03"];
  if (week === 6) return ["AC9MFN04"];
  if (week === 7) return ["AC9MFN01", "AC9MFN03"];
  if (week === 8) return ["AC9MFN01"];
  if (week === 9) return ["AC9MFN05"];
  if (week === 10) return ["AC9MFN06"];
  if (week === 11) return ["AC9MFA01"];
  if (lesson === 1) return ["AC9MFN01", "AC9MFN03"];
  if (lesson === 2) return ["AC9MFN04"];
  return ["AC9MFN05", "AC9MFN06", "AC9MFA01"];
}

function buildLesson(week: number, lesson: Lesson): Draft[] {
  return Array.from({ length: 5 }, (_, index) => {
    const questionId = id(week, lesson, index);

    if (week === 1 && lesson === 1) return audio(questionId, lesson, [1, 3, 5, 2, 4][index]!, [1, 2, 3, 4, 5]);
    if (week === 1 && lesson === 2) {
      const target = [3, 5, 2, 4, 1][index]!;
      return choice(questionId, lesson, "How many objects are shown?", target, [Math.max(1, target - 1), Math.min(5, target + 1), target === 5 ? 2 : 5], { type: "ground_quiz_collection", groups: [target], structured: false });
    }
    if (week === 1 && lesson === 3) {
      const target = [2, 4, 1, 5, 3][index]!;
      return choice(questionId, lesson, `Which numeral matches the word ${word(target)}?`, target, near(target, 1, 5));
    }

    if (week === 2 && lesson === 1) return audio(questionId, lesson, [6, 8, 10, 7, 9][index]!, [6, 7, 8, 9, 10]);
    if (week === 2 && lesson === 2) {
      const target = [7, 9, 6, 10, 8][index]!;
      return typed(questionId, lesson, "Count the collection.", target, { type: "ground_quiz_collection", groups: [target], structured: index % 2 === 0 });
    }
    if (week === 2 && lesson === 3) {
      const target = [8, 6, 9, 7, 10][index]!;
      return choice(questionId, lesson, `Which number word matches ${target}?`, word(target), near(target, 6, 10).map(word));
    }

    if (week === 3 && lesson === 1) {
      const start = [1, 3, 5, 6, 8][index]!;
      return typed(questionId, lesson, "Count forward. Fill the gap.", start + 2, { type: "ground_quiz_sequence", values: [start, start + 1, null, start + 3], direction: "forward" });
    }
    if (week === 3 && lesson === 2) {
      const start = [10, 9, 8, 7, 6][index]!;
      return typed(questionId, lesson, "Count backward. Fill the gap.", start - 2, { type: "ground_quiz_sequence", values: [start, start - 1, null, start - 3], direction: "backward" });
    }
    if (week === 3 && lesson === 3) {
      const start = [2, 4, 6, 1, 5][index]!;
      return choice(questionId, lesson, "Which number comes next?", start + 3, [start + 2, start + 4], { type: "ground_quiz_sequence", values: [start, start + 1, start + 2, null] });
    }

    if (week === 4 && lesson === 1) {
      const target = [4, 2, 5, 3, 1][index]!;
      return choice(questionId, lesson, "How many gems? Try not to count one by one.", target, near(target, 1, 5), { type: "ground_quiz_collection", groups: [target], layout: "dice" });
    }
    if (week === 4 && lesson === 2) {
      const target = [3, 5, 2, 4, 1][index]!;
      return choice(questionId, lesson, "How many gems can you see?", target, near(target, 1, 5), { type: "ground_quiz_collection", groups: [target], layout: "ten_frame" });
    }
    if (week === 4 && lesson === 3) {
      const target = [5, 1, 4, 2, 3][index]!;
      return choice(questionId, lesson, "Which numeral matches this pattern?", target, near(target, 1, 5), { type: "ground_quiz_collection", groups: [target], layout: "domino" });
    }

    if (week === 5 && lesson === 1) {
      const left = [4, 7, 8, 5, 6][index]!;
      const right = [6, 3, 5, 9, 6][index]!;
      const answer = left === right ? "equal" : left > right ? "Group A" : "Group B";
      return choice(questionId, lesson, "Which group has more, or are they equal?", answer, ["Group A", "Group B", "equal"].filter((value) => value !== answer), { type: "ground_quiz_collection", groups: [left, right], labels: ["Group A", "Group B"] });
    }
    if (week === 5 && lesson === 2) {
      const target = [6, 8, 5, 9, 7][index]!;
      const same = [true, false, false, true, false][index]!;
      return choice(questionId, lesson, "Do both groups show the same amount?", same ? "Yes" : "No", [same ? "No" : "Yes"], { type: "ground_quiz_collection", groups: [target, same ? target : target - 1], labels: ["Group A", "Group B"], columns: index % 2 === 0 ? [5, 3] : [3, 5] });
    }
    if (week === 5 && lesson === 3) {
      const values = [[2, 6, 4], [7, 3, 5], [1, 8, 4], [9, 2, 6], [3, 10, 7]][index]!;
      return choice(questionId, lesson, "Which list is ordered from least to most?", [...values].sort((a, b) => a - b).join(", "), [[...values].sort((a, b) => b - a).join(", "), scrambled(values)]);
    }

    if (week === 6 && lesson === 1) {
      const whole = [6, 8, 7, 9, 5][index]!;
      const part = [2, 3, 4, 5, 1][index]!;
      return typed(questionId, lesson, "Find the missing part.", whole - part, { type: "ground_quiz_part_whole", whole, parts: [part, null] });
    }
    if (week === 6 && lesson === 2) {
      const part = [4, 7, 3, 6, 2][index]!;
      return typed(questionId, lesson, "What part joins this part to make 10?", 10 - part, { type: "ground_quiz_part_whole", whole: 10, parts: [part, null] });
    }
    if (week === 6 && lesson === 3) {
      const whole = [8, 10, 7, 9, 6][index]!;
      const part = [5, 4, 2, 6, 1][index]!;
      return choice(questionId, lesson, "Which pair makes the whole?", `${part} and ${whole - part}`, [`${part} and ${whole - part + 1}`, `${Math.max(0, part - 1)} and ${whole - part}`], { type: "ground_quiz_part_whole", whole, parts: [null, null] });
    }

    if (week === 7 && lesson === 1) {
      const target = [12, 15, 18, 14, 20][index]!;
      return typed(questionId, lesson, "Count the organised collection.", target, { type: "ground_quiz_collection", groups: [10, target - 10], structured: true });
    }
    if (week === 7 && lesson === 2) {
      const target = [13, 17, 11, 19, 16][index]!;
      return choice(questionId, lesson, `Ten and how many more make ${target}?`, target - 10, near(target - 10, 1, 9), { type: "ground_quiz_collection", groups: [10, target - 10], labels: ["Ten", "More"], structured: true });
    }
    if (week === 7 && lesson === 3) {
      const target = [16, 13, 19, 11, 17][index]!;
      return choice(questionId, lesson, "Which numeral matches the collection?", target, near(target, 11, 20), { type: "ground_quiz_collection", groups: [10, target - 10], structured: false });
    }

    if (week === 8 && lesson === 1) {
      const start = [11, 14, 16, 8, 17][index]!;
      return typed(questionId, lesson, "Fill the missing number.", start + 1, { type: "ground_quiz_sequence", values: [start - 1, start, null, start + 2] });
    }
    if (week === 8 && lesson === 2) {
      const start = [5, 9, 12, 16, 19][index]!;
      const backward = index % 2 === 1;
      return typed(questionId, lesson, `Start at ${start}. Move ${backward ? "back" : "forward"} one step.`, backward ? start - 1 : start + 1, { type: "ground_quiz_sequence", values: backward ? [null, start] : [start, null], direction: backward ? "backward" : "forward" });
    }
    if (week === 8 && lesson === 3) {
      const values = [[12, 18, 15], [20, 11, 16], [14, 19, 13], [17, 10, 15], [16, 12, 20]][index]!;
      return choice(questionId, lesson, "Which list is ordered from greatest to least?", [...values].sort((a, b) => b - a).join(", "), [[...values].sort((a, b) => a - b).join(", "), scrambled(values)]);
    }

    if (week === 9 && lesson === 1) {
      const start = [2, 4, 3, 5, 1][index]!;
      const change = [3, 2, 4, 1, 5][index]!;
      return typed(questionId, lesson, "More objects arrive. How many are there now?", start + change, { type: "ground_quiz_change", start, change, action: "add" });
    }
    if (week === 9 && lesson === 2) {
      const total = [8, 7, 10, 9, 6][index]!;
      const change = [3, 2, 4, 5, 1][index]!;
      return typed(questionId, lesson, "Some objects leave. How many remain?", total - change, { type: "ground_quiz_change", start: total, change, action: "remove" });
    }
    if (week === 9 && lesson === 3) {
      const start = [3, 9, 4, 7, 6][index]!;
      const change = [2, 3, 4, 4, 2][index]!;
      const action = index % 2 === 0 ? "add" : "remove";
      return typed(questionId, lesson, action === "add" ? "Objects join the group. Find the new total." : "Objects leave the group. Find what remains.", action === "add" ? start + change : start - change, { type: "ground_quiz_change", start, change, action });
    }

    if (week === 10 && lesson === 1) {
      const groups = [2, 3, 2, 3, 2][index]!;
      const each = [3, 2, 4, 3, 5][index]!;
      return typed(questionId, lesson, "Share fairly. How many does each team get?", each, { type: "ground_quiz_share", total: groups * each, groups });
    }
    if (week === 10 && lesson === 2) {
      const groupSize = [2, 3, 2, 4, 3][index]!;
      const groupCount = [4, 3, 5, 2, 4][index]!;
      return typed(questionId, lesson, `Make groups of ${groupSize}. How many groups can you make?`, groupCount, { type: "ground_quiz_share", total: groupSize * groupCount, groupSize });
    }
    if (week === 10 && lesson === 3) {
      const groups = [2, 3, 2, 2, 3][index]!;
      const each = [6, 2, 2, 5, 4][index]!;
      const sharing = index % 2 === 0;
      return typed(questionId, lesson, sharing ? "Share between the shown teams. How many does each get?" : `Make groups of ${each}. How many groups can you make?`, sharing ? each : groups, { type: "ground_quiz_share", total: groups * each, ...(sharing ? { groups } : { groupSize: each }) });
    }

    const units = [["star", "crystal"], ["robot", "star"], ["star", "star", "crystal"], ["robot", "crystal", "crystal"], ["star", "robot", "crystal"]];
    if (week === 11 && lesson === 1) {
      const unit = units[index]!;
      // Both wrong units break the repeat: one is too short, one carries an extra picture.
      return choice(questionId, lesson, "Which group is the repeating unit?", unit.join(" then "), [unit.slice(0, -1).join(" then "), [...unit, unit[0]!].join(" then ")], { type: "ground_quiz_pattern", sequence: [...unit, ...unit] });
    }
    if (week === 11 && lesson === 2) {
      const unit = units[index]!;
      // The strip stops part-way through the unit, so the answer can be any picture in it.
      const cut = index % unit.length;
      const answer = unit[cut]!;
      const sequence = [...unit, ...unit, ...unit.slice(0, cut), "?"];
      const others = [...new Set(unit.filter((token) => token !== answer))];
      const spare = PATTERN_TOKENS.filter((token) => token !== answer && !others.includes(token));
      return choice(questionId, lesson, "What comes next?", answer, [...others, ...spare].slice(0, 2), { type: "ground_quiz_pattern", sequence });
    }
    if (week === 11 && lesson === 3) {
      const unit = units[index]!;
      const correct = [...unit, ...unit];
      const wrongA = [...unit, ...unit.slice(1), unit[0]!];
      // Last picture of the second repeat swapped: looks close, but the unit no longer repeats.
      const wrongB = [...unit, ...unit.slice(0, -1), unit.at(-1) === unit[0] ? otherToken(unit[0]!) : unit[0]!];
      return choice(questionId, lesson, "Which choice repeats the unit correctly?", "Pattern A", ["Pattern B", "Pattern C"], { type: "ground_quiz_pattern", sequence: unit, choices: [correct, wrongA, wrongB] });
    }

    if (week === 12 && lesson === 1) {
      const target = [4, 7, 12, 16, 19][index]!;
      return typed(questionId, lesson, "Write the number shown.", target, { type: "ground_quiz_collection", groups: target > 10 ? [10, target - 10] : [target], structured: true });
    }
    if (week === 12 && lesson === 2) {
      const whole = [10, 8, 9, 7, 6][index]!;
      const part = [6, 3, 5, 2, 4][index]!;
      return typed(questionId, lesson, "Find the missing part.", whole - part, { type: "ground_quiz_part_whole", whole, parts: [part, null] });
    }
    if (week === 12 && lesson === 3) {
      if (index < 2) {
        const start = 3 + index;
        const change = 2 + index;
        return typed(questionId, lesson, "Find the new total after more arrive.", start + change, { type: "ground_quiz_change", start, change, action: "add" });
      }
      if (index < 4) {
        const groups = index;
        const each = 3;
        return typed(questionId, lesson, "Share fairly. How many in each group?", each, { type: "ground_quiz_share", total: groups * each, groups });
      }
      // Two full repeats of the unit before the gap, as the Week 11 lessons show, so the unit is clear.
      return choice(questionId, lesson, "What comes next in the repeating pattern?", "robot", ["star", "crystal"], { type: "ground_quiz_pattern", sequence: ["star", "robot", "star", "robot", "star", "?"] });
    }

    throw new Error(`No Ground Number Nexus quiz content for Week ${week}, Lesson ${lesson}.`);
  });
}

export function buildPrepNumberNexusWeeklyQuiz(week: number): PrepNumberNexusQuizQuestion[] {
  if (!Number.isInteger(week) || week < 1 || week > 12) throw new Error(`Unsupported Ground quiz week: ${week}`);
  return spreadAnswers(week, ([1, 2, 3] as const).flatMap((lesson) => buildLesson(week, lesson)))
    .map((question) => ({ ...question, descriptorCodes: descriptorsFor(week, question.lessonTag), skillId: `ground-number-w${week}-l${question.lessonTag}` }));
}
