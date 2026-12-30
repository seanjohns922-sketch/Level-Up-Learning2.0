export type Year4NumberNexusQuizQuestion = {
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
};

type Lesson = 1 | 2 | 3;

const num = (value: number) => value.toLocaleString("en-AU");
type Draft = Omit<Year4NumberNexusQuizQuestion, "descriptorCodes" | "skillId">;

const itemId = (week: number, lesson: Lesson, index: number) =>
  `y4-number-w${String(week).padStart(2, "0")}-l${lesson}-q${index + 1}`;

/** FNV-1a hash with a final avalanche: a stable, well-mixed option order for each item id. */
function hashId(id: string): number {
  let hash = 2166136261;
  for (const ch of id) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** Yes/No items: a fixed mixed pattern rather than strict alternation. */
const YES_PATTERN = [true, false, false, true, false] as const;

function typed(id: string, lessonTag: Lesson, prompt: string, answer: number): Draft {
  return { id, lessonTag, kind: "typed", prompt, correctValue: String(answer), responseType: "number" };
}

function choice(
  id: string,
  lessonTag: Lesson,
  prompt: string,
  answer: string | number,
  distractors: Array<string | number>,
): Draft {
  const correct = String(answer);
  const values = [...new Set([correct, ...distractors.map(String)])].slice(0, 4);
  if (values.length < 3) throw new Error(`${id} requires at least three unique options.`);
  // Rotate by a hash of the whole id, so the right answer does not follow the same slot cycle every week.
  const rotation = hashId(id) % values.length;
  const options = [...values.slice(rotation), ...values.slice(0, rotation)];
  return { id, lessonTag, kind: "mcq", prompt, options, correctIndex: options.indexOf(correct) };
}

function descriptorFor(week: number, lesson: Lesson): string[] {
  if (week <= 2) return ["AC9M4N01"];
  if (week === 3) return ["AC9M4N02"];
  if (week === 4) return ["AC9M4N05"];
  if (week === 5 || week === 6) return ["AC9M4N06"];
  if (week === 7) return ["AC9M4N07"];
  if (week === 8) return ["AC9M4N08"];
  if (week === 9) return ["AC9M4N03"];
  if (week === 10) return ["AC9M4N04"];
  if (week === 11) return ["AC9M4N09"];
  if (lesson === 1) return ["AC9M4N03", "AC9M4N04"];
  if (lesson === 2) return ["AC9M4N06", "AC9M4N07", "AC9M4N08"];
  return ["AC9M4N05", "AC9M4N09"];
}

function buildLesson(week: number, lesson: Lesson): Draft[] {
  return Array.from({ length: 5 }, (_, index) => {
    const id = itemId(week, lesson, index);

    if (week === 1) {
      if (lesson === 1) {
        const tenths = [0.3, 0.6, 1.2, 2.7, 4.5][index]!;
        return typed(id, lesson, `Write ${Math.round(tenths * 10)} tenths as a decimal.`, tenths);
      }
      if (lesson === 2) {
        const hundredths = [0.08, 0.24, 0.39, 0.56, 0.72][index]!;
        return typed(id, lesson, `Write ${Math.round(hundredths * 100)} hundredths as a decimal.`, hundredths);
      }
      const values = [1.34, 2.08, 3.62, 4.15, 5.47];
      const value = values[index]!;
      const hundredths = Math.round((value * 100) % 10);
      return choice(id, lesson, `In ${value}, what is the value of the hundredths digit?`, hundredths / 100, [hundredths / 10, hundredths, Math.floor(value)]);
    }

    if (week === 2) {
      const a = Number((1.15 + index * 0.73).toFixed(2));
      const b = Number((a + (index % 2 === 0 ? 0.09 : -0.06)).toFixed(2));
      if (lesson === 1) return choice(id, lesson, `Which symbol makes ${a} ___ ${b} true?`, a < b ? "<" : ">", [a < b ? ">" : "<", "="]);
      if (lesson === 2) {
        const c = Number((a + 0.4).toFixed(2));
        const ascending = index % 2 === 0;
        const sorted = [a, b, c].sort((x, y) => (ascending ? x - y : y - x));
        const ordered = sorted.join(", ");
        // The reversed order is always one distractor; the others are near-orders with two values swapped.
        const [first, second, third] = sorted as [number, number, number];
        const distractors = [[third, second, first], [second, first, third], [first, third, second]].map((list) => list.join(", "));
        return choice(id, lesson, `Which list is ordered from ${ascending ? "least to greatest" : "greatest to least"}?`, ordered, distractors);
      }
      const start = index + 1;
      const intervals = [4, 7, 2, 9, 5][index]!;
      const answer = Number((start + intervals / 10).toFixed(1));
      return typed(id, lesson, `A number line runs from ${start} to ${start + 1} in tenths. What value is ${intervals} intervals after ${start}?`, answer);
    }

    if (week === 3) {
      // Lesson-sized numbers (3-5 digits), so parity is read from the ones digit, not worked out.
      const a = [3_418, 25_067, 7_392, 41_235, 986][index]! + (lesson - 1) * 11;
      const b = [527, 1_384, 263, 9_051, 2_746][index]! + (lesson - 1) * 7;
      if (lesson === 1) {
        const parity = a % 2 === 0 ? "Even" : "Odd";
        return choice(id, lesson, `Is ${num(a)} odd or even?`, parity, [parity === "Even" ? "Odd" : "Even", "It depends on the first digit"]);
      }
      if (lesson === 2) return choice(id, lesson, `Without calculating the total, is ${num(a)} + ${num(b)} odd or even?`, (a + b) % 2 === 0 ? "Even" : "Odd", [(a + b) % 2 === 0 ? "Odd" : "Even", "It cannot be known"]);
      return choice(id, lesson, `Without calculating the product, is ${num(a)} × ${num(b)} odd or even?`, (a * b) % 2 === 0 ? "Even" : "Odd", [(a * b) % 2 === 0 ? "Odd" : "Even", "It cannot be known"]);
    }

    if (week === 4) {
      // Each lesson has its own numbers; item 4 uses a multiple of ten (× 20, × 300) and item 5 is a problem.
      const base = [[7, 46, 18, 12, 35], [9, 58, 24, 14, 26], [6, 83, 41, 15, 52]][lesson - 1]![index]!;
      const power = [10, 100, 1000, 10, 100][index]!;
      if (lesson === 1) {
        if (index === 3) return typed(id, lesson, `${base} × 20 =`, base * 20);
        if (index === 4) return typed(id, lesson, `A box holds ${base} pencils. How many pencils are in 100 boxes?`, base * power);
        return typed(id, lesson, `${base} × ${num(power)} =`, base * power);
      }
      if (lesson === 2) {
        if (index === 3) return typed(id, lesson, `${num(base * 300)} ÷ 300 =`, base);
        if (index === 4) return typed(id, lesson, `${num(base * power)} stickers are shared into packs of ${power}. How many packs?`, base);
        return typed(id, lesson, `${num(base * power)} ÷ ${num(power)} =`, base);
      }
      const product = base * power;
      return choice(id, lesson, `Which operation changes ${base} to ${num(product)}?`, `× ${num(power)}`, [`÷ ${num(power)}`, `+ ${num(power)}`, `× ${num(power * 10)}`]);
    }

    if (week === 5) {
      const a = 1247 + index * 386;
      const b = 568 + index * 127;
      if (lesson === 1) return typed(id, lesson, lesson === 1 && index % 2 === 0 ? `${a} + ${b} =` : `${a + b + 500} - ${b} =`, index % 2 === 0 ? a + b : a + 500);
      if (lesson === 2) {
        // Compensation-friendly: one number sits just below a hundred (or a thousand); the other
        // differs from the Lesson 3 items.
        const near = [99, 198, 399, 497, 999][index]!;
        return typed(id, lesson, `${a + 58} + ${near} =`, a + 58 + near);
      }
      const [near, round, adjust] = ([[99, 100, "then subtract 1"], [198, 200, "then subtract 2"], [49, 50, "then subtract 1"], [101, 100, "then add 1"], [999, 1000, "then subtract 1"]] as const)[index]!;
      return choice(id, lesson, `Which is the most efficient first step for ${a} + ${near}?`, `Add ${round}, ${adjust}`, [`Add ${round + 10}, ${adjust}`, `Subtract ${round}`, "Count by ones"]);
    }

    if (week === 6) {
      const factorA = 23 + index * 4;
      const factorB = 4 + (index % 5);
      if (lesson === 1) return typed(id, lesson, `${factorA} × ${factorB} =`, factorA * factorB);
      if (lesson === 2) {
        const tensPart = Math.floor(factorA / 10) * 10 * factorB;
        return typed(id, lesson, `${factorA} × ${factorB}: what is the tens partial product?`, tensPart);
      }
      const quotient = 12 + index * 3;
      const divisor = 3 + (index % 4);
      return typed(id, lesson, `${quotient * divisor} ÷ ${divisor} =`, quotient);
    }

    if (week === 7) {
      if (lesson === 1) {
        const value = 146 + index * 237;
        return typed(id, lesson, `Round ${value} to the nearest hundred.`, Math.round(value / 100) * 100);
      }
      if (lesson === 2) {
        // No factor ends in 5, so rounding is never a tie. Distractors are place-value and operation slips,
        // so none is closer to the exact product than the rounded estimate.
        const a = [48, 59, 72, 81, 92][index]!;
        const b = [19, 27, 36, 43, 52][index]!;
        const estimate = Math.round(a / 10) * 10 * Math.round(b / 10) * 10;
        return choice(id, lesson, `Which estimate best checks ${a} × ${b}?`, num(estimate), [num(estimate * 10), num(estimate / 10), num(a + b)]);
      }
      const cost = 18 + index * 7;
      const quantity = 3 + (index % 3);
      const estimate = Math.round(cost / 10) * 10 * quantity;
      // Some items show an estimate ten times too big, so the answer is not always "Yes".
      const reasonable = YES_PATTERN[index]!;
      return choice(id, lesson, `${quantity} items cost $${cost} each. Is about $${reasonable ? estimate : estimate * 10} a reasonable estimate?`, reasonable ? "Yes" : "No", [reasonable ? "No" : "Yes", "Not enough information"]);
    }

    if (week === 8) {
      // Each lesson has its own prices, quantities and items.
      const price = [[12, 16, 9, 23, 14], [7, 18, 11, 6, 15], [13, 8, 21, 17, 26]][lesson - 1]![index]!;
      const quantity = [[3, 2, 5, 4, 3], [4, 3, 2, 5, 6], [2, 4, 3, 5, 2]][lesson - 1]![index]!;
      const thing = [["movie tickets", "books", "pizzas", "cricket balls", "plants"], ["sandwiches", "T-shirts", "notebooks", "drinks", "pens"], ["tickets", "hats", "board games", "kites", "towels"]][lesson - 1]![index]!;
      if (lesson === 1) {
        const remaining = [25, 13, 40, 7, 18][index]!;
        const budget = price * quantity + remaining;
        return typed(id, lesson, `Sam has a budget of $${budget} and buys ${quantity} ${thing} at $${price} each. How many dollars are left?`, remaining);
      }
      if (lesson === 2) {
        const spend = price * quantity;
        const paid = [20, 50, 100].find((note) => note > spend)!;
        return typed(id, lesson, `At the shop, ${quantity} ${thing} cost $${price} each. Ava pays with a $${paid} note. How many dollars of change does Ava get?`, paid - spend);
      }
      const extra = [15, 8, 12, 20, 9][index]!;
      return typed(id, lesson, `${quantity} ${thing} cost $${price} each. A delivery fee of $${extra} is added. What is the total in dollars?`, price * quantity + extra);
    }

    if (week === 9) {
      const bases = [2, 3, 4, 5, 10];
      const denominator = bases[index]!;
      if (lesson === 1) {
        // The multiplier changes from item to item, so the answer is not always 2/(2 × denominator).
        const k = [2, 3, 4, 2, 3][index]!;
        const answer = `${k}/${denominator * k}`;
        const added = denominator + k === denominator * k ? `${k + 1}/${denominator * k}` : `${k}/${denominator + k}`;
        return choice(id, lesson, `Which fraction is equivalent to 1/${denominator}?`, answer, [`1/${denominator * k}`, added, `${k}/${denominator}`]);
      }
      if (lesson === 2) {
        // Lesson 2 converts tenths (and one half, as in the skill guide), so the quiz does too.
        const decimalPairs = [[3, 10, 0.3], [1, 2, 0.5], [7, 10, 0.7], [1, 10, 0.1], [9, 10, 0.9]] as const;
        const [numerator, divisor, decimal] = decimalPairs[index]!;
        return typed(id, lesson, `Write ${numerator}/${divisor} as a decimal.`, decimal);
      }
      // Some items compare with a tenths fraction one tenth too big, so the answer is not always "Yes".
      const numerator = index + 1;
      const equivalent = YES_PATTERN[index]!;
      return choice(id, lesson, `Is ${numerator}/5 equivalent to ${numerator * 2 + (equivalent ? 0 : 1)}/10?`, equivalent ? "Yes" : "No", [equivalent ? "No" : "Yes", "Only when the numerator is 1"]);
    }

    if (week === 10) {
      const denominators = [2, 3, 4, 5, 8];
      const denominator = denominators[index]!;
      if (lesson === 1) {
        // The count starts at a different step each time, so the answer is not always 4/denominator.
        // As in the lesson, the count names one whole "1", and the answer is never a whole.
        const start = [0, 2, 0, 3, 1][index]!;
        const term = (step: number) => (step === 0 ? "0" : step === denominator ? "1" : `${step}/${denominator}`);
        const shown = [start, start + 1, start + 2].map(term).join(", ");
        const next = start + 3;
        return choice(id, lesson, `Continue: ${shown}, ...`, term(next), [term(next - 1), term(next + 1), `${next}/${denominator + 1}`]);
      }
      if (lesson === 2) {
        // Varied numerators; every distractor is a real mixed numeral or fraction.
        const extra = [1, 2, 3, 2, 5][index]!;
        return choice(id, lesson, `Which mixed numeral equals ${denominator + extra}/${denominator}?`, `1 ${extra}/${denominator}`, [`2 ${extra}/${denominator}`, `1 ${extra}/${denominator + 1}`, `${extra}/${denominator}`]);
      }
      const jumps = [1, 2, 3, 2, 5][index]!;
      return choice(id, lesson, `A number line from 0 to 1 is split into ${denominator} equal parts. Which fraction is ${jumps} ${jumps === 1 ? "jump" : "jumps"} from 0?`, `${jumps}/${denominator}`, [`${denominator}/${jumps}`, `${jumps}/${denominator + 1}`, `${jumps + 1}/${denominator}`]);
    }

    if (week === 11) {
      const start = 2 + index;
      if (lesson === 1) {
        const step = 5 + index;
        return typed(id, lesson, `Output 1 is ${start}. Add ${step} to make each next output. Enter output 4.`, start + step * 3);
      }
      if (lesson === 2) {
        const factor = index % 2 === 0 ? 2 : 3;
        return typed(id, lesson, `Output 1 is ${start}. Multiply by ${factor} to make each next output. Enter output 4.`, start * factor ** 3);
      }
      const step = 4 + index;
      return choice(id, lesson, `Which rule generates these outputs: ${start}, ${start + step}, ${start + step * 2}, ${start + step * 3}?`, `Record ${start} as output 1; add ${step} each time.`, [`Record ${step} as output 1; add ${start} each time.`, `Record ${start} as output 1; multiply by ${step}.`, `Record ${start} as output 1; subtract ${step}.`]);
    }

    if (lesson === 1) {
      const pairs = [[1, 2, 0.5], [1, 4, 0.25], [3, 4, 0.75], [2, 5, 0.4], [9, 10, 0.9]] as const;
      const [numerator, denominator, decimal] = pairs[index]!;
      return typed(id, lesson, `Write ${numerator}/${denominator} as a decimal.`, decimal);
    }
    if (lesson === 2) {
      const cost = 24 + index * 6;
      const quantity = 3 + (index % 3);
      return typed(id, lesson, `${quantity} packs cost $${cost} each. A $20 fee is added. What is the total?`, cost * quantity + 20);
    }
    const start = 3 + index;
    const factor = index % 2 === 0 ? 10 : 2;
    return typed(id, lesson, `Output 1 is ${start}. Multiply by ${factor} to make each next output. Enter output 3.`, start * factor ** 2);
  });
}

export function buildYear4NumberNexusWeeklyQuiz(week: number): Year4NumberNexusQuizQuestion[] {
  if (!Number.isInteger(week) || week < 1 || week > 12) {
    throw new Error(`Year 4 Number Nexus weekly quiz requires a week from 1 to 12. Received ${week}.`);
  }
  return ([1, 2, 3] as const).flatMap((lesson) =>
    buildLesson(week, lesson).map((question, index) => ({
      ...question,
      descriptorCodes: descriptorFor(week, lesson),
      skillId: `y4-number-w${String(week).padStart(2, "0")}-l${lesson}-${index + 1}`,
    })),
  );
}
