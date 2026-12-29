import { choiceSlot } from "@/lib/choice-order";

export type Year3NumberNexusQuizVisual =
  | { type: "dots"; count: number; cols: number; rows: number; dotSize: number; gap: number }
  | { type: "rows"; rows: number[]; dotSize: number; gap: number; rowGap: number }
  | { type: "money"; items: Array<{ value: number; label: string; image: string; kind: "coin" | "note" }> }
  | { type: "fraction"; parts: number; selected: number; label?: string };

export type Year3NumberNexusQuizQuestion = {
  id: string;
  lessonTag: 1 | 2 | 3;
  descriptorCodes: string[];
  skillId: string;
  kind: "mcq" | "typed";
  prompt: string;
  options?: string[];
  correctIndex?: number;
  correctValue?: string;
  responseType?: "number";
  audioText?: string;
  visual?: Year3NumberNexusQuizVisual;
};

type Lesson = 1 | 2 | 3;
type Draft = Omit<Year3NumberNexusQuizQuestion, "descriptorCodes" | "skillId">;

/** A number as the lessons write it, with a comma between thousands and hundreds. */
const num = (value: number) => value.toLocaleString("en-AU");

const id = (week: number, lesson: Lesson, index: number) =>
  `y3-number-w${String(week).padStart(2, "0")}-l${lesson}-q${index + 1}`;

function typed(questionId: string, lessonTag: Lesson, prompt: string, answer: number, visual?: Year3NumberNexusQuizVisual): Draft {
  return { id: questionId, lessonTag, kind: "typed", prompt, correctValue: String(answer), responseType: "number", ...(visual ? { visual } : {}) };
}

function choice(questionId: string, lessonTag: Lesson, prompt: string, answer: string | number, distractors: Array<string | number>, visual?: Year3NumberNexusQuizVisual): Draft {
  const correct = String(answer);
  const values = [...new Set([correct, ...distractors.map(String)])];
  if (values.length < 3) throw new Error(`${questionId} requires at least 3 unique options.`);
  // The answer is listed first here; placeAnswers moves it to its slot for the week.
  return { id: questionId, lessonTag, kind: "mcq", prompt, options: values.slice(0, 4), correctIndex: 0, ...(visual ? { visual } : {}) };
}

function rows(rowCount: number, rowSize: number): Year3NumberNexusQuizVisual {
  return { type: "rows", rows: Array.from({ length: rowCount }, () => rowSize), dotSize: 16, gap: 6, rowGap: 8 };
}

function dots(count: number): Year3NumberNexusQuizVisual {
  const cols = 10;
  return { type: "dots", count, cols, rows: Math.ceil(count / cols), dotSize: 14, gap: 7 };
}

/**
 * A whole collection to share or group. The row length never divides the total, so the rows
 * cannot be read as the equal groups the child is asked to find.
 */
function collection(total: number): Year3NumberNexusQuizVisual {
  const cols = [8, 9, 7, 10, 6].find((width) => total % width !== 0) ?? 8;
  return { type: "dots", count: total, cols, rows: Math.ceil(total / cols), dotSize: 14, gap: 7 };
}

function fraction(parts: number, selected: number): Year3NumberNexusQuizVisual {
  return { type: "fraction", parts, selected, label: `${selected} of ${parts} equal parts shaded` };
}

function money(amount: number): Year3NumberNexusQuizVisual {
  const denominations = [20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05] as const;
  const items: Array<{ value: number; label: string; image: string; kind: "coin" | "note" }> = [];
  let remaining = Number(amount.toFixed(2));
  for (const value of denominations) {
    while (remaining >= value - 0.001) {
      const kind = value >= 5 ? "note" : "coin";
      const cents = Math.round(value * 100);
      items.push({
        value,
        label: value < 1 ? `${cents}c` : `$${value}`,
        image: kind === "note" ? `/coins/note-${value}.png` : value < 1 ? `/coins/coin-${cents}c.png` : `/coins/coin-${value}.png`,
        kind,
      });
      remaining = Number((remaining - value).toFixed(2));
    }
  }
  return { type: "money", items };
}

function descriptorsFor(week: number, lesson: Lesson) {
  if (week === 1) return ["AC9M3N01"];
  if (week === 2) return ["AC9M3N05"];
  if (week >= 3 && week <= 5) return ["AC9M3N03"];
  if (week === 6) return lesson === 3 ? ["AC9M3N03", "AC9M3N05", "AC9M3N06"] : ["AC9M3N03", "AC9M3N06"];
  if (week === 7 || week === 8) return ["AC9M3N04"];
  if (week === 9) return lesson === 1 ? ["AC9M3M06"] : ["AC9M3N06", "AC9M3M06"];
  if (week === 10) return ["AC9M3N07"];
  return ["AC9M3N02"];
}

/** Week 3 addition pairs: Lesson 1 near doubles, Lesson 2 bridges to the next ten, Lesson 3 adds a number just under a ten. */
const WEEK3_ADDITION: Record<Lesson, ReadonlyArray<readonly [number, number]>> = {
  1: [[46, 47], [38, 39], [125, 126], [65, 67], [240, 241]],
  2: [[38, 7], [47, 8], [56, 9], [129, 6], [265, 8]],
  3: [[83, 19], [146, 29], [57, 38], [234, 99], [168, 49]],
};

/** Week 4 subtraction pairs: Lesson 1 counts up across close numbers or back a little, Lesson 2 finds a difference, Lesson 3 uses a known addition fact. */
const WEEK4_SUBTRACTION: Record<Lesson, ReadonlyArray<readonly [number, number]>> = {
  1: [[203, 197], [342, 5], [402, 396], [610, 8], [150, 144]],
  2: [[85, 47], [132, 96], [250, 175], [318, 290], [406, 358]],
  3: [[48, 68], [75, 26], [137, 45], [209, 64], [153, 98]],
};

/** Week 6 Lesson 2 two-step stories: an amount added and an amount taken away. */
const WEEK6_TWO_STEP: ReadonlyArray<readonly [number, number]> = [[48, 30], [64, 45], [37, 80], [55, 120], [72, 64]];

/** Week 6 Lesson 3: which kind of reported result each item checks. */
const WEEK6_RESULT_CHECKS = ["reasonable", "large", "small", "reasonable", "large"] as const;

/** Week 7 Lesson 3 arrays: rows and counters in each row. */
const WEEK7_LINKED_ARRAYS: ReadonlyArray<readonly [number, number]> = [[4, 6], [3, 7], [5, 8], [2, 9], [6, 4]];

/** Week 5 "Use regrouping" pairs: Lesson 1 adds with a carry, Lesson 2 subtracts with a regroup, Lesson 3 subtracts across a zero. */
const WEEK5_REGROUPING: Record<Lesson, ReadonlyArray<readonly [number, number]>> = {
  1: [[544, 138], [563, 145], [582, 152], [601, 159], [627, 168]],
  2: [[771, 84], [792, 97], [823, 98], [843, 107], [871, 116]],
  3: [[802, 197], [804, 236], [703, 245], [890, 218], [905, 227]],
};

function buildLesson(week: number, lesson: Lesson): Draft[] {
  return Array.from({ length: 5 }, (_, index) => {
    const qid = id(week, lesson, index);

    if (week === 1) {
      if (lesson === 1) {
        const numberNames = [
          { value: 22_345, words: "twenty-two thousand three hundred and forty-five" },
          { value: 25_562, words: "twenty-five thousand five hundred and sixty-two" },
          { value: 28_779, words: "twenty-eight thousand seven hundred and seventy-nine" },
          { value: 31_996, words: "thirty-one thousand nine hundred and ninety-six" },
          { value: 35_213, words: "thirty-five thousand two hundred and thirteen" },
        ] as const;
        const item = numberNames[index]!;
        return typed(qid, lesson, `Write the numeral: ${item.words}.`, item.value);
      }
      const n = 12_345 + lesson * 10_000 + index * 3_217;
      if (lesson === 2) {
        const missing = Math.floor((n % 10_000) / 1000) * 1000;
        return typed(qid, lesson, `${num(n)} = ${num(Math.floor(n / 10_000) * 10_000)} + ___ + ${n % 1000}. Enter the missing part.`, missing);
      }
      const a = n;
      const b = n + 430;
      const c = n - 270;
      // Semicolons separate the numbers, because each number already has a comma.
      const list = (...values: number[]) => values.map(num).join("; ");
      return choice(qid, lesson, "Which list is ordered from least to greatest?", list(c, a, b), [list(b, a, c), list(a, c, b), list(c, b, a)]);
    }

    if (week === 2) {
      if (lesson === 1) {
        const count = [37, 44, 58, 63, 76][index]!;
        const estimate = Math.round(count / 10) * 10;
        return choice(qid, lesson, "About how many counters are shown? Choose the nearest 10.", estimate, [estimate - 10, estimate + 10, estimate + 20], dots(count));
      }
      if (lesson === 2) {
        const n = [348, 762, 1_249, 2_651, 4_482][index]!;
        return typed(qid, lesson, `Round ${num(n)} to the nearest hundred.`, Math.round(n / 100) * 100);
      }
      const a = [287, 462, 738, 1_146, 2_381][index]!;
      const b = [319, 251, 184, 827, 1_642][index]!;
      const estimate = Math.round(a / 100) * 100 + Math.round(b / 100) * 100;
      return choice(qid, lesson, `${num(a)} + ${num(b)} was reported as ${num(a + b + 1_000)}. Which estimate best checks that result?`, num(estimate), [estimate - 200, estimate + 200, a + b + 1_000].map(num));
    }

    if (week === 3) {
      // Each lesson's numbers invite its strategy: near doubles, bridge to 10, round and adjust.
      const [a, b] = WEEK3_ADDITION[lesson][index]!;
      return typed(qid, lesson, `Calculate ${a} + ${b}.`, a + b);
    }

    if (week === 4) {
      const [a, b] = WEEK4_SUBTRACTION[lesson][index]!;
      if (lesson === 1) return typed(qid, lesson, `Calculate ${a} − ${b}.`, a - b);
      if (lesson === 2) {
        return index % 2 === 0
          ? typed(qid, lesson, `How much more is ${a} than ${b}?`, a - b)
          : typed(qid, lesson, `What is the difference between ${a} and ${b}?`, a - b);
      }
      // Lesson 3: a known addition fact gives both related subtraction facts.
      const takeFirst = index % 2 === 0;
      return typed(qid, lesson, `If ${a} + ${b} = ${a + b}, what is ${a + b} − ${takeFirst ? a : b}?`, takeFirst ? b : a);
    }

    if (week === 5) {
      // Every Week 5 item needs the skill it checks: L1 carries, L2 regroups, L3 regroups across a zero.
      const [top, bottom] = WEEK5_REGROUPING[lesson][index]!;
      return lesson === 1
        ? typed(qid, lesson, `Use regrouping to calculate ${top} + ${bottom}.`, top + bottom)
        : typed(qid, lesson, `Use regrouping to calculate ${top} − ${bottom}.`, top - bottom);
    }

    if (week === 6) {
      const start = 185 + index * 37;
      const change = 48 + lesson * 11 + index * 5;
      if (lesson === 1) return typed(qid, lesson, `A library had ${start} books and received ${change} more. How many books are there now?`, start + change);
      if (lesson === 2) {
        const [first, second] = WEEK6_TWO_STEP[index]!;
        const story = index % 2 === 0
          ? `A hall had ${start} chairs. ${first} more were brought in, then ${second} were packed away. How many chairs are in the hall now?`
          : `A library had ${start} books. It lent out ${second} books, then received ${first} new ones. How many books does it have now?`;
        return typed(qid, lesson, story, start + first - second);
      }
      // The reported result is right, about 500 too large, or smaller than the start.
      const check = WEEK6_RESULT_CHECKS[index]!;
      const reported = start + change + { reasonable: 0, large: 500, small: -200 }[check];
      const verdicts = { reasonable: "Yes, it is reasonable.", large: "No, it is far too large.", small: "No, it is far too small." } as const;
      return choice(qid, lesson, `A calculation for ${start} + ${change} gives ${reported}. Is that result reasonable?`, verdicts[check], Object.values(verdicts).filter((verdict) => verdict !== verdicts[check]));
    }

    if (week === 7) {
      const r = lesson + 2;
      const c = index + 4;
      if (lesson === 1) return typed(qid, lesson, "How many counters are in the array?", r * c, rows(r, c));
      if (lesson === 2) return typed(qid, lesson, `${r} rows of ${c} counters make how many counters?`, r * c, rows(r, c));
      // Lesson 3: turn the array around, or use it to divide.
      const [rowCount, rowSize] = WEEK7_LINKED_ARRAYS[index]!;
      return index % 2 === 0
        ? typed(qid, lesson, `${rowCount} × ${rowSize} = ${rowCount * rowSize}. What is ${rowSize} × ${rowCount}?`, rowCount * rowSize, rows(rowCount, rowSize))
        : typed(qid, lesson, `The array has ${rowCount} equal rows. What is ${rowCount * rowSize} ÷ ${rowCount}?`, rowSize, rows(rowCount, rowSize));
    }

    if (week === 8) {
      const groups = lesson + 2;
      const size = index + 3;
      const total = groups * size;
      if (lesson === 1) return typed(qid, lesson, `${total} counters are shared equally into ${groups} groups. How many are in each group?`, size, collection(total));
      if (lesson === 2) return typed(qid, lesson, `${total} counters are arranged in groups of ${size}. How many groups are made?`, groups, collection(total));
      return choice(qid, lesson, `Which multiplication fact checks ${total} ÷ ${groups} = ${size}?`, `${groups} × ${size} = ${total}`, [`${total} × ${groups} = ${size}`, `${groups} + ${size} = ${total}`, `${total} − ${groups} = ${size}`]);
    }

    if (week === 9) {
      if (lesson === 1) {
        const amount = [1.35, 1.85, 2.4, 2.75, 3.2][index]!;
        return typed(qid, lesson, "How many cents has the same value as the money shown?", Math.round(amount * 100), money(amount));
      }
      if (lesson === 2) {
        const first = 2 + index * 0.5;
        const second = 1.5 + index * 0.25;
        return typed(qid, lesson, `A notebook costs $${first.toFixed(2)} and a pen costs $${second.toFixed(2)}. Enter the total in cents.`, Math.round((first + second) * 100));
      }
      const price = 1 + index * 0.5;
      const quantity = 2 + (index % 3);
      return typed(qid, lesson, `${quantity} identical items cost $${price.toFixed(2)} each. Enter the total in cents.`, Math.round(quantity * price * 100), money(price));
    }

    if (week === 10) {
      const start = index + 2;
      if (lesson === 1) return typed(qid, lesson, `Start at ${start}. Add ${lesson + 2}, then add ${lesson + 2} again. What number is reached?`, start + 2 * (lesson + 2));
      if (lesson === 2) {
        const input = [8, 13, 20, 27, 34][index]!;
        const answer = input % 2 === 0 ? input / 2 : input + 1;
        return typed(qid, lesson, `If the input is even, halve it. Otherwise add 1. What is the output for ${input}?`, answer);
      }
      const step = [3, 4, 5, 6, 10][index]!;
      // Every choice has the same shape, so only the start and the step tell them apart.
      const plan = (start: number, add: number) => `Start at ${start}; add ${add}; repeat.`;
      return choice(qid, lesson, `Which instructions create ${step}, ${step * 2}, ${step * 3}, ${step * 4}?`, plan(step, step), [plan(0, step), plan(step, step + 1), plan(step * 2, step)]);
    }

    if (week === 11) {
      const parts = UNIT_DENOMINATORS[index]!;
      if (lesson === 1) {
        return choice(qid, lesson, "Which fraction of the whole is shaded?", `1/${parts}`, [`${parts}/1`, `2/${parts}`, `1/${NEIGHBOUR_DENOMINATOR[parts]}`], fraction(parts, 1));
      }
      if (lesson === 2) {
        const size = [4, 5, 3, 4, 2][index]!;
        return typed(qid, lesson, `${parts * size} counters are shared equally into ${parts} groups. How many counters are in 1/${parts} of the collection?`, size, collection(parts * size));
      }
      const unit = [6, 4, 5, 3, 2][index]!;
      return typed(qid, lesson, `1/${parts} of a collection is ${unit} counters. How many counters are in the whole collection?`, parts * unit);
    }

    if (lesson === 1) {
      const parts = UNIT_DENOMINATORS[index]!;
      const shown = [1, 1, 1, 2, 3][index]!;
      return typed(qid, lesson, `${shown}/${parts} of a whole is shaded. How many more ${FRACTION_PART_NAMES[parts]} are needed to make one whole?`, parts - shown, fraction(parts, shown));
    }
    if (lesson === 2) {
      const ordered = WEEK12_ORDERING_SETS[index]!;
      const [a, b, c] = ordered;
      return choice(qid, lesson, "Think of a 0 to 1 number line. Which list of fractions is ordered from smallest to largest?", `${a}, ${b}, ${c}`, [`${c}, ${b}, ${a}`, `${b}, ${a}, ${c}`, `${a}, ${c}, ${b}`]);
    }
    const { largest, options } = WEEK12_COMPARISON_SETS[index]!;
    const answer = largest ? options[0]! : options[options.length - 1]!;
    return choice(qid, lesson, `Which fraction is the ${largest ? "largest" : "smallest"}?`, answer, options.filter((option) => option !== answer));
  });
}

const UNIT_DENOMINATORS = [2, 3, 4, 5, 10] as const;

/** A different Year 3 denominator, used as a plausible wrong unit fraction. */
const NEIGHBOUR_DENOMINATOR: Record<(typeof UNIT_DENOMINATORS)[number], number> = { 2: 4, 3: 2, 4: 2, 5: 10, 10: 5 };

const FRACTION_PART_NAMES: Record<(typeof UNIT_DENOMINATORS)[number], string> = { 2: "halves", 3: "thirds", 4: "quarters", 5: "fifths", 10: "tenths" };

/** Each set is listed smallest to largest. */
const WEEK12_ORDERING_SETS = [
  ["1/10", "1/4", "1/2"],
  ["1/10", "1/5", "1/3"],
  ["1/4", "2/4", "3/4"],
  ["1/5", "3/5", "4/5"],
  ["1/5", "1/3", "1/2"],
] as const;

/** Options are listed largest to smallest; the question asks for one end of the list. */
const WEEK12_COMPARISON_SETS: Array<{ largest: boolean; options: string[] }> = [
  { largest: true, options: ["1/2", "1/3", "1/5", "1/10"] },
  { largest: false, options: ["1/2", "1/4", "1/5", "1/10"] },
  { largest: true, options: ["4/5", "3/5", "2/5", "1/5"] },
  { largest: false, options: ["9/10", "7/10", "3/10", "2/10"] },
  { largest: true, options: ["1/3", "1/4", "1/5", "1/10"] },
];

/**
 * Rotates each question's choices so the answers spread across the slots of the week: every
 * answer goes to a slot used least so far, never a third time running, with ties broken by a
 * hash of the question. The result is the same on every build, so saved option indexes hold.
 */
function placeAnswers(questions: Draft[]): Draft[] {
  const used = [0, 0, 0, 0];
  const recent: number[] = [];
  return questions.map((question) => {
    if (!question.options || question.correctIndex === undefined) return question;
    const count = question.options.length;
    const start = choiceSlot(`${question.id}|${question.prompt}`, count);
    const order = Array.from({ length: count }, (_, step) => (start + step) % count);
    const allowed = order.filter((slot) => !(recent.length >= 2 && recent.at(-1) === slot && recent.at(-2) === slot));
    const slot = allowed.reduce((best, candidate) => (used[candidate]! < used[best]! ? candidate : best));
    used[slot]! += 1;
    recent.push(slot);
    const shift = (question.correctIndex - slot + count) % count;
    const options = [...question.options.slice(shift), ...question.options.slice(0, shift)];
    return { ...question, options, correctIndex: slot };
  });
}

export function buildYear3NumberNexusWeeklyQuiz(week: number): Year3NumberNexusQuizQuestion[] {
  if (!Number.isInteger(week) || week < 1 || week > 12) throw new Error(`Unsupported Year 3 Number Nexus week: ${week}`);
  const drafts = placeAnswers(([1, 2, 3] as const).flatMap((lesson) => buildLesson(week, lesson)));
  return ([1, 2, 3] as const).flatMap((lesson) =>
    drafts.filter((question) => question.lessonTag === lesson).map((question, index) => ({
      ...question,
      descriptorCodes: descriptorsFor(week, lesson),
      skillId: `y3-number-w${week}-l${lesson}-skill-${index + 1}`,
    })),
  );
}
