export type Year5NumberNexusQuizQuestion = {
  id: string;
  lessonTag: 1 | 2 | 3;
  descriptorCodes: string[];
  skillId: string;
  kind: "mcq" | "typed";
  prompt: string;
  options?: string[];
  correctIndex?: number;
  correctValue?: string;
  acceptedValues?: string[];
  responseType?: "number";
  /** Marked on the written form, so a fraction must be typed as a fraction ("11/2" is not "1 1/2"). */
  exactText?: boolean;
  audioText?: string;
  /** Why the answer is right, worked from the question's own numbers (shown after a wrong answer). */
  feedbackIncorrect: string;
};

type Lesson = 1 | 2 | 3;
type Draft = Omit<Year5NumberNexusQuizQuestion, "descriptorCodes" | "skillId">;

const itemId = (week: number, lesson: Lesson, index: number) =>
  `y5-number-w${String(week).padStart(2, "0")}-l${lesson}-q${index + 1}`;

const fmt = (value: number) => value.toLocaleString("en-AU", { maximumFractionDigits: 3 });

function typed(id: string, lessonTag: Lesson, prompt: string, answer: number, feedbackIncorrect: string): Draft {
  return { id, lessonTag, kind: "typed", prompt, correctValue: String(answer), responseType: "number", feedbackIncorrect };
}

/** A typed answer that is not a plain number ("3 1/4"), with the other forms that mean the same. */
function typedText(id: string, lessonTag: Lesson, prompt: string, answer: string, accepted: string[], feedbackIncorrect: string): Draft {
  return { id, lessonTag, kind: "typed", prompt, correctValue: answer, acceptedValues: accepted, exactText: true, feedbackIncorrect };
}

// The order of the choices is fixed for each question (so a review shows what was answered) but
// is mixed by a hash of the question's id, not rotated by its number: a rotation put the correct
// choice in slots 4, 3, 2, 1, 4 in every lesson block.
function seededOrder<T>(items: readonly T[], seed: string): T[] {
  let state = [...seed].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const output = [...items];
  for (let index = output.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(next() * (index + 1));
    [output[index], output[swap]] = [output[swap]!, output[index]!];
  }
  return output;
}

function choice(
  id: string,
  lessonTag: Lesson,
  prompt: string,
  answer: string | number,
  distractors: Array<string | number>,
  feedbackIncorrect: string,
): Draft {
  const correct = String(answer);
  const values = [...new Set([correct, ...distractors.map(String)])].slice(0, 4);
  if (values.length < 2) throw new Error(`${id} requires at least two unique options.`);
  const options = seededOrder(values, id);
  return { id, lessonTag, kind: "mcq", prompt, options, correctIndex: options.indexOf(correct), feedbackIncorrect };
}

const yesNo = (yes: boolean) => (yes ? "Yes" : "No");
const digitSum = (value: number) => String(value).split("").reduce((sum, digit) => sum + Number(digit), 0);

function descriptorFor(week: number, lesson: Lesson): string[] {
  if (week === 1) return lesson === 2 ? ["AC9M5N08", "AC9M5N09"] : ["AC9M5N01"];
  if (week === 2) return lesson === 1 ? ["AC9M5N01"] : lesson === 2 ? ["AC9M5N08"] : ["AC9M5N08", "AC9M5N09"];
  if (week === 3) return lesson === 3 ? ["AC9M5N02", "AC9M5N10"] : ["AC9M5N02"];
  if (week === 4) return ["AC9M5N02", "AC9M5N10"];
  if (week === 5) return lesson === 3 ? ["AC9M5N06", "AC9M5N08"] : ["AC9M5N06"];
  if (week === 6) return lesson === 3 ? ["AC9M5N08"] : ["AC9M5N07"];
  if (week === 7) return ["AC9M5N03"];
  if (week === 8) return ["AC9M5N05"];
  if (week === 9 || week === 10) return ["AC9M5N04"];
  if (week === 11) return lesson === 3 ? ["AC9M5N08"] : lesson === 1 ? ["AC9M5N09"] : ["AC9M5N08", "AC9M5N09"];
  if (lesson === 1) return ["AC9M5N01", "AC9M5N03", "AC9M5N04", "AC9M5N05"];
  if (lesson === 2) return ["AC9M5N06", "AC9M5N07", "AC9M5N08", "AC9M5N09"];
  return ["AC9M5N02", "AC9M5N10"];
}

function buildLesson(week: number, lesson: Lesson): Draft[] {
  return Array.from({ length: 5 }, (_, index) => {
    const id = itemId(week, lesson, index);

    if (week === 1) {
      if (lesson === 1) {
        const values = [3.407, 6.025, 8.316, 12.509, 24.083];
        const value = values[index]!;
        const whole = Math.floor(value);
        const thousandths = Math.round((value - whole) * 1000);
        return typed(id, lesson, `Write ${whole} and ${thousandths} thousandths as a decimal.`, value,
          `${thousandths} thousandths is 0.${String(thousandths).padStart(3, "0")}, so the number is ${value}.`);
      }
      if (lesson === 2) {
        // The calculations the lesson asks for, each solved with a strategy of the child's choice.
        const [prompt, answer, worked] = ([
          ["26 × 15 =", 390, "26 × 10 = 260 and 26 × 5 = 130, so 26 × 15 = 390."],
          ["4.5 + 2.35 =", 6.85, "4.50 + 2.35 = 6.85: add the ones, then the tenths and hundredths."],
          ["384 ÷ 4 + 27 =", 123, "384 ÷ 4 = 96, then 96 + 27 = 123."],
          ["2,999 + 456 =", 3455, "3,000 + 456 = 3,456, then take away the 1 you added: 3,455."],
          ["1,203 − 398 =", 805, "1,203 − 400 = 803, then add back 2: 805."],
        ] as const)[index]!;
        return typed(id, lesson, prompt, answer, worked);
      }
      const starts = [0.2, 1.1, 2.3, 3.4, 4.05];
      const start = starts[index]!;
      const step = index === 4 ? 0.01 : 0.1;
      const land = Number((start + 4 * step).toFixed(3));
      return typed(id, lesson, `Start at ${start} and make 4 jumps of ${step}. Where do you land?`, land,
        `4 jumps of ${step} is ${Number((4 * step).toFixed(2))}, and ${start} + ${Number((4 * step).toFixed(2))} = ${land}.`);
    }

    if (week === 2) {
      if (lesson === 1) {
        const a = Number((2.35 + index * 0.61).toFixed(2));
        const b = Number((1.4 + index * 0.27).toFixed(2));
        const sum = Number((a + b).toFixed(2));
        return typed(id, lesson, `$${a.toFixed(2)} + $${b.toFixed(2)} =`, sum, `Add the dollars, then the cents: $${a.toFixed(2)} + $${b.toFixed(2)} = $${sum.toFixed(2)}.`);
      }
      if (lesson === 2) {
        const values = [4.376, 8.941, 2.685, 13.149, 6.555];
        const value = values[index]!;
        const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
        return typed(id, lesson, `Round ${value} to the nearest hundredth.`, rounded,
          `The thousandths digit decides: ${value} rounds to ${rounded.toFixed(2)}.`);
      }
      // Reasonableness with money, as the lesson does: estimate by rounding each price.
      const [first, second] = ([[14.56, 24.68], [8.95, 11.35], [3.2, 6.85], [12.4, 7.7], [5.15, 9.9]] as const)[index]!;
      const estimate = Math.round(first) + Math.round(second);
      const worked = `$${first.toFixed(2)} is about $${Math.round(first)} and $${second.toFixed(2)} is about $${Math.round(second)}, so the total is about $${estimate}.`;
      if (index % 2 === 0) return typed(id, lesson, `Round each price to the nearest dollar: $${first.toFixed(2)} + $${second.toFixed(2)}. Type the estimated total.`, estimate, worked);
      // Judge a decimal answer, as the lesson does: the exact total, or one ten times too big.
      const exact = Math.round((first + second) * 100) / 100;
      const shown = index === 1 ? exact : exact * 10;
      return choice(id, lesson, `A student adds $${first.toFixed(2)} + $${second.toFixed(2)} and gets $${shown.toFixed(2)}. Does it make sense?`, yesNo(shown === exact), [yesNo(shown !== exact)],
        `${worked} ${shown === exact ? `$${shown.toFixed(2)} is close to that, so it makes sense.` : `$${shown.toFixed(2)} is about ten times too big, so it does not make sense.`}`);
    }

    if (week === 3) {
      const number = [24, 36, 42, 54, 72][index]!;
      if (lesson === 1) {
        const factor = [8, 9, 7, 6, 12][index]!;
        const notFactors = [5, 7, 9, 10, 11, 13].filter((n) => number % n !== 0 && n !== factor).slice(index % 2, (index % 2) + 3);
        return choice(id, lesson, `Which number is a factor of ${number}?`, factor, notFactors, `${number} ÷ ${factor} = ${number / factor} with no remainder, so ${factor} is a factor.`);
      }
      if (lesson === 2) {
        // The divisibility tests Lesson 2 teaches (digit sum for 3 and 9, last two digits for 4,
        // even and digit sum for 6, last digit for 10); the answers do not alternate.
        const [shown, divisor] = ([["2,184", 3], ["1,354", 4], ["745", 10], ["3,618", 9], ["4,236", 6]] as const)[index]!;
        const value = Number(shown.replace(",", ""));
        const divisible = value % divisor === 0;
        const why = divisor === 4 ? `its last two digits, ${String(value).slice(-2)}, ${divisible ? "are" : "are not"} divisible by 4`
          : divisor === 10 ? `it ${divisible ? "ends" : "does not end"} in 0`
          : divisor === 6 ? `it is even and its digits add to ${digitSum(value)}, ${digitSum(value) % 3 === 0 ? "a multiple of 3" : "not a multiple of 3"}`
          : `its digits add to ${digitSum(value)}, ${digitSum(value) % divisor === 0 ? "" : "not "}a multiple of ${divisor}`;
        return choice(id, lesson, `Is ${shown} divisible by ${divisor}?`, yesNo(divisible), [yesNo(!divisible)], `${divisible ? "Yes" : "No"}: ${why}.`);
      }
      const candidate = number + index;
      const divisible = candidate % 3 === 0;
      return choice(id, lesson, `Test ${candidate}: is it divisible by 3?`, yesNo(divisible), [yesNo(!divisible)], `${String(candidate).split("").join(" + ")} = ${digitSum(candidate)}, ${divisible ? "a multiple of 3, so yes" : "not a multiple of 3, so no"}.`);
    }

    if (week === 4) {
      if (lesson === 1) {
        // Spot the Pattern: what divisibility by two numbers does and does not tell you.
        if (index === 0) return choice(id, lesson, "Every multiple of 6 is also a multiple of which number?", 3, [4, 5, 12], "6 = 2 × 3, so every multiple of 6 is a multiple of 3 (and of 2).");
        if (index === 1) return choice(id, lesson, "36 is divisible by 4 and by 9. Must a number divisible by 4 and 9 be divisible by 36?", "Yes", ["No"], "4 and 9 share no factor except 1, so 4 × 9 = 36 must divide it too.");
        if (index === 2) return choice(id, lesson, "A number is divisible by 3 and by 5. Must it be divisible by 15?", "Yes", ["No"], "3 and 5 share no factor except 1, so 3 × 5 = 15 must divide it too.");
        // The lesson's typed form, with the pairs it uses (they share no factor except 1).
        const [a, b, above] = index === 3 ? [3, 4, 100] : [2, 5, 40];
        const answer = (Math.floor(above / (a * b)) + 1) * a * b;
        return typed(id, lesson, `Type the smallest number greater than ${above} divisible by both ${a} and ${b}.`, answer, `Divisible by both ${a} and ${b} means divisible by ${a * b}. The first multiple of ${a * b} after ${above} is ${answer}.`);
      }
      if (lesson === 2) {
        const value = 120 + index * 15;
        const tests = { 2: "It ends in an even digit", 3: "Its digits add to a multiple of 3", 5: "It ends in 0 or 5", 10: "It ends in 0" } as const;
        const divisor = ([3, 5, 10, 5, 3] as const)[index]!;
        return choice(id, lesson, `Which test proves ${value} is divisible by ${divisor}?`, tests[divisor], Object.values(tests).filter((test) => test !== tests[divisor]), `The test for ${divisor}: ${tests[divisor].toLowerCase()}.`);
      }
      // Explain Patterns and Rules, in the lesson's forms: the next term, the nth multiple, the
      // increase, which list follows a step, and which statements about multiples are true.
      if (index === 0) return typed(id, lesson, "What number comes next: 18, 27, 36, __?", 45, "The pattern increases by 9 each time: 36 + 9 = 45.");
      if (index === 1) return typed(id, lesson, "What is the seventh positive multiple of 8?", 56, "Count 7 equal jumps of 8: 7 × 8 = 56.");
      if (index === 2) return choice(id, lesson, "Which list increases by 6 each time?", "23, 29, 35, 41", ["23, 30, 37, 44", "23, 35, 47, 59", "23, 28, 33, 38"], "23, 29, 35, 41: each term is 6 more than the one before.");
      if (index === 3) return typed(id, lesson, "How much does this pattern increase each time: 40, 65, 90, 115?", 25, "65 − 40 = 25, and every step is the same.");
      // The statements are labelled A and B, so every choice is as short as the answer (X-ALL-01).
      return choice(id, lesson, "Multiples of 9. A: all are odd. B: digit sum is a multiple of 9. Which statement is true?", "Only B is true", ["Only A is true", "A and B are both true", "Neither is true"],
        "18 is a multiple of 9 and it is even, so “all are odd” is false. The digits of every multiple of 9 add to a multiple of 9.");
    }

    if (week === 5) {
      const a = 126 + index * 37;
      if (lesson === 1) return typed(id, lesson, `${a} × ${3 + index} =`, a * (3 + index), `Split ${a} into hundreds, tens and ones and multiply each by ${3 + index}: the total is ${fmt(a * (3 + index))}.`);
      if (lesson === 2) {
        const b = 12 + index * 3;
        return typed(id, lesson, `${a} × ${b} =`, a * b, `${a} × ${b} = ${a} × ${Math.floor(b / 10) * 10} + ${a} × ${b % 10} = ${fmt(a * b)}.`);
      }
      const factor = 18 + index * 7;
      const multiplier = 21 + index;
      const estimate = Math.round(factor / 10) * 10 * Math.round(multiplier / 10) * 10;
      // Wrong choices are place-value slips (ten times too big or small), never a factor sum.
      return choice(id, lesson, `Which estimate best checks ${factor} × ${multiplier}?`, fmt(estimate), [fmt(estimate * 10), fmt(estimate / 10), fmt(estimate + 1000)],
        `Round ${factor} to ${Math.round(factor / 10) * 10} and ${multiplier} to ${Math.round(multiplier / 10) * 10}: the estimate is ${fmt(estimate)}.`);
    }

    if (week === 6) {
      const divisor = 4 + index;
      const quotient = 17 + index * 3;
      const remainder = (index + 1) % divisor;
      const dividend = divisor * quotient + remainder;
      if (lesson === 1) return choice(id, lesson, `${dividend} ÷ ${divisor} =`, `${quotient} r ${remainder}`, [`${quotient + 1} r ${remainder}`, `${quotient} r ${remainder + 1}`, `${quotient - 1} r ${remainder}`],
        `${divisor} × ${quotient} = ${divisor * quotient}, and ${dividend} − ${divisor * quotient} = ${remainder} left over.`);
      if (lesson === 2) {
        // Interpreting remainders: round up, or share the remainder as a fraction or decimal.
        if (index === 2) return typedText(id, lesson, "13 pizzas are shared equally between 4 families. How many pizzas does each family get? Type a mixed numeral.", "3 1/4", ["13/4", "3.25", "3¼"],
          "13 ÷ 4 = 3 r 1, and the 1 left over is shared into quarters: 3 1/4 pizzas each.");
        if (index === 4) return typedText(id, lesson, "$13 is shared equally by 4 friends. How much does each friend get?", "3.25", ["$3.25", "3.25"],
          "13 ÷ 4 = 3 r 1, and $1 ÷ 4 = $0.25, so each friend gets $3.25.");
        const seats = divisor * quotient + 1;
        return typed(id, lesson, `${seats} people travel in cars holding ${divisor}. How many cars are needed?`, quotient + 1,
          `${seats} ÷ ${divisor} = ${quotient} r 1. The 1 person left over still needs a car, so ${quotient + 1} cars.`);
      }
      // Estimate & Verify Division.
      if (index === 0 || index === 2) {
        const [value, by, estimate] = index === 0 ? [487, 6, 80] : [358, 9, 40];
        return choice(id, lesson, `Which is the best estimate for ${value} ÷ ${by}?`, estimate, [estimate / 10, estimate * 10, estimate - 20],
          `${value} is close to ${estimate * by}, and ${estimate * by} ÷ ${by} = ${estimate}.`);
      }
      if (index === 3) return choice(id, lesson, "Sam says 612 ÷ 3 = 24. Does it make sense?", "No", ["Yes"], "612 is about 600, and 600 ÷ 3 = 200, so 24 is far too small.");
      const [product, by] = index === 1 ? [161, 7] : [275, 5];
      return typed(id, lesson, index === 1 ? `23 × 7 = 161. Use it to check: 161 ÷ 7 = ?` : `Estimate first, then work out ${product} ÷ ${by}.`, product / by,
        index === 1 ? "Division undoes multiplication: 161 ÷ 7 = 23." : `${product} is about 300, so the answer is about 60. ${product} ÷ ${by} = ${product / by}.`);
    }

    if (week === 7) {
      const pairs = [[1, 2, 4, 8], [2, 3, 6, 9], [3, 4, 6, 8], [4, 5, 8, 10], [5, 6, 10, 12]] as const;
      const [a, b, c, d] = pairs[index]!;
      if (lesson === 1) return choice(id, lesson, `Which fraction is equivalent to ${a}/${b}?`, `${c}/${d}`, [`${a}/${d}`, `${c}/${b}`, `${a + 1}/${b + 1}`],
        `Multiply the top and bottom of ${a}/${b} by ${c / a}: ${c}/${d}.`);
      if (lesson === 2) {
        // Typed, as the lesson's comparisons are worked: a/b is always the greater, and it is named second
        // in some prompts. The last item compares a mixed numeral with a proper fraction.
        if (index === 4) return typedText(id, lesson, "Type the greater fraction: 7/8 or 1 1/4.", "1 1/4", ["5/4"], "7/8 is less than 1 whole, and 1 1/4 is more than 1 whole, so 1 1/4 is greater.");
        const named = index % 2 === 1 ? `${c - 1}/${d} or ${a}/${b}` : `${a}/${b} or ${c - 1}/${d}`;
        return typedText(id, lesson, `Type the greater fraction: ${named}.`, `${a}/${b}`, [`${c}/${d}`], `${a}/${b} = ${c}/${d}, which is more than ${c - 1}/${d}.`);
      }
      // Halfway points on a number line, typed, including a mixed numeral on a 1-2 line.
      const [from, to, halfway, also] = ([["0", "1", "1/2", "2/4"], ["0", "1/2", "1/4", "2/8"], ["1/2", "1", "3/4", "6/8"], ["0", "1/4", "1/8", "2/16"], ["1", "2", "1 1/2", "3/2"]] as const)[index]!;
      return typedText(id, lesson, `Type the fraction halfway between ${from} and ${to} on a number line.`, halfway, [also],
        `Halfway between ${from} and ${to} is ${halfway}.`);
    }

    if (week === 8) {
      const denominator = [6, 8, 10, 12, 14][index]!;
      if (lesson === 1) return typed(id, lesson, `Enter the numerator: ${index + 1}/${denominator} + 3/${denominator} = ?/${denominator}.`, index + 4,
        `The denominators match, so add the numerators: ${index + 1} + 3 = ${index + 4}.`);
      if (lesson === 2) return typed(id, lesson, `Enter the numerator: 1/2 + 1/${denominator} = ?/${denominator}.`, denominator / 2 + 1,
        `1/2 = ${denominator / 2}/${denominator}, and ${denominator / 2}/${denominator} + 1/${denominator} = ${denominator / 2 + 1}/${denominator}.`);
      if (index === 4) return typedText(id, lesson, "A ribbon is 2 1/4 m long. 3/4 m is cut off. How many metres are left? Type a mixed numeral.", "1 1/2", ["1 2/4", "3/2", "6/4", "1.5"],
        "2 1/4 is 9/4, and 9/4 − 3/4 = 6/4 = 1 1/2 m.");
      return typed(id, lesson, `A trail is 1/2 km, then 2/${denominator} km. Enter the numerator of the total in ${denominator}ths.`, denominator / 2 + 2,
        `1/2 km = ${denominator / 2}/${denominator} km, and ${denominator / 2} + 2 = ${denominator / 2 + 2}.`);
    }

    if (week === 10) {
      // The Whole Is 100%, Compare Familiar Percentages, Represent Percentage Parts.
      if (lesson === 1) {
        const shaded = [35, 60, 15, 80, 45][index]!;
        return typed(id, lesson, `A grid is ${shaded}% shaded. What percentage is not shaded?`, 100 - shaded, `The whole grid is 100%, and 100% − ${shaded}% = ${100 - shaded}%.`);
      }
      if (lesson === 2) {
        const pairs = [["40%", "1/2", "1/2"], ["75%", "0.7", "75%"], ["25%", "1/4", "They are equal"], ["10%", "0.2", "0.2"], ["60%", "1/2", "60%"]] as const;
        const [first, second, answer] = pairs[index]!;
        return choice(id, lesson, `Which is greater: ${first} or ${second}?`, answer, [first, second, "They are equal"].filter((value) => value !== answer),
          `Write both as percentages: ${first} and ${second === "1/2" ? "50%" : second === "1/4" ? "25%" : `${Number(second) * 100}%`}.`);
      }
      const percent = [40, 70, 20, 90, 50][index]!;
      return typed(id, lesson, `100% is split into 10 equal parts. How many parts make ${percent}%?`, percent / 10, `Each part is 10%, and ${percent}% ÷ 10% = ${percent / 10} parts.`);
    }

    if (week === 9) {
      const sets = [
        ["1/4", "0.25", 25],
        ["1/2", "0.5", 50],
        ["3/4", "0.75", 75],
        ["1/10", "0.1", 10],
        ["1", "1.0", 100],
      ] as const;
      const [fraction, decimal, percent] = sets[index]!;
      if (lesson === 1) return typed(id, lesson, `${fraction} is what percentage? Enter the number only.`, percent, `${fraction} = ${decimal} = ${percent}%.`);
      if (lesson === 2) {
        // Benchmark Fractions: judge against 0, 1/2 and 1 without converting, as the lesson does.
        const closest = ([["9/10", "1"], null, ["15%", "0"], null, ["0.55", "1/2"]] as const)[index];
        if (closest) return choice(id, lesson, `Which benchmark is ${closest[0]} closest to?`, closest[1], ["0", "1/2", "1"].filter((benchmark) => benchmark !== closest[1]),
          `${closest[0]} is ${closest[1] === "1/2" ? "just over one half" : closest[1] === "1" ? "nearly one whole" : "only a small part of one whole"}, so it is closest to ${closest[1]}.`);
        const [low, high, why] = index === 1 ? ["2/5", "0.6", "2/5 is less than 1/2 and 0.6 is more than 1/2"] : ["45%", "1/2", "45% is less than 1/2"];
        const named = index === 1 ? `${low} or ${high}` : `${high} or ${low}`;
        return choice(id, lesson, `Which is larger: ${named}?`, high, [low, "They are equal"], `${why}, so ${high} is larger.`);
      }
      // Real-world problems with familiar fractions, decimals and percentages.
      if (index === 0) return typed(id, lesson, "1/4 of a class walks to school. What percentage of the class walks?", 25, "1/4 = 25/100 = 25%.");
      if (index === 1) return typed(id, lesson, "Mia scored 0.5 of her team's points. What percentage is that?", 50, "0.5 = 50/100 = 50%.");
      if (index === 2) return choice(id, lesson, "A shop sold 75% of its apples. What fraction of the apples was sold?", "3/4", ["1/4", "3/5", "7/5"], "75% = 75/100 = 3/4.");
      if (index === 3) return typed(id, lesson, "Sam ate 0.1 of a pizza. What percentage of the pizza did he eat?", 10, "0.1 = 10/100 = 10%.");
      return choice(id, lesson, "A jar is 1/2 full of marbles. Which decimal shows how full it is?", "0.5", ["0.2", "0.05", "1.2"], "1/2 = 5/10 = 0.5.");
    }

    if (week === 11) {
      const quantity = 3 + index;
      const price = 14 + index * 6;
      if (lesson === 1) return typed(id, lesson, `${quantity} tickets cost $${price} each. A $12 fee is added. What is the total?`, quantity * price + 12,
        `${quantity} × $${price} = $${quantity * price}, then add the $12 fee: $${quantity * price + 12}.`);
      if (lesson === 2) {
        // Strategy Sprint: whole-number and decimal add or subtract, multiply and divide, as the lesson does.
        const [prompt, answer, worked] = ([
          ["3,498 + 1,205 =", 4703, "3,500 + 1,205 = 4,705, then take away 2: 4,703."],
          ["6,012 − 2,998 =", 3014, "6,012 − 3,000 = 3,012, then add back 2: 3,014."],
          ["7.45 + 2.98 =", 10.43, "7.45 + 3 = 10.45, then take away 0.02: 10.43."],
          ["48 × 6 =", 288, "50 × 6 = 300, then take away 2 × 6 = 12: 288."],
          ["672 ÷ 7 =", 96, "7 × 90 = 630 and 7 × 6 = 42, so 672 ÷ 7 = 96."],
        ] as const)[index]!;
        return typed(id, lesson, prompt, answer, worked);
      }
      const total = quantity * price;
      // Claims are clearly reasonable (the total to the nearest $10) or clearly not (about double).
      const claim = index % 2 === 0 ? Math.round(total / 10) * 10 : Math.round((total * 2) / 10) * 10;
      const reasonable = Math.abs(total - claim) <= 5;
      return choice(id, lesson, `Is $${claim} a reasonable estimate for ${quantity} × $${price}?`, yesNo(reasonable), [yesNo(!reasonable)],
        `${quantity} × $${price} = $${total}, which is ${reasonable ? "close to" : "far from"} $${claim}.`);
    }

    if (lesson === 1) {
      // Familiar fractions only (halves, quarters, fifths, tenths).
      const sets = [[0.25, 1, 4], [0.5, 1, 2], [0.2, 1, 5], [0.75, 3, 4], [0.1, 1, 10]] as const;
      const [decimal, numerator, denominator] = sets[index]!;
      return choice(id, lesson, `Which fraction is equal to ${decimal}?`, `${numerator}/${denominator}`, [`${numerator}/${denominator + 1}`, `${numerator + 1}/${denominator}`, `${denominator}/${numerator}`],
        `${decimal} = ${Math.round(decimal * 100)}/100 = ${numerator}/${denominator}.`);
    }
    if (lesson === 2) {
      // Operations & Modelling, as the lesson does: two steps worked left to right, then two-step stories.
      const [prompt, answer, worked] = ([
        ["1,450 + 380 − 625 =", 1205, "1,450 + 380 = 1,830, then 1,830 − 625 = 1,205."],
        ["168 ÷ 8 × 5 =", 105, "168 ÷ 8 = 21, then 21 × 5 = 105."],
        ["4 packs of 36 pencils are shared equally between 6 tables. How many pencils does each table get?", 24, "4 × 36 = 144 pencils, then 144 ÷ 6 = 24 each."],
        ["A class has $200. It buys 7 tickets at $24 each. How much money is left?", 32, "7 × $24 = $168, then $200 − $168 = $32."],
        ["A hall has 12 rows of 18 chairs. 25 chairs are empty. How many chairs are being used?", 191, "12 × 18 = 216 chairs, then 216 − 25 = 191."],
      ] as const)[index]!;
      return typed(id, lesson, prompt, answer, worked);
    }
    const candidate = [132, 143, 150, 161, 168][index]!;
    const divisible = candidate % 3 === 0;
    return choice(id, lesson, `Run the divisibility-by-3 test on ${candidate}. What is the result?`, divisible ? "Divisible" : "Not divisible", [divisible ? "Not divisible" : "Divisible"],
      `${String(candidate).split("").join(" + ")} = ${digitSum(candidate)}, ${divisible ? "a multiple of 3" : "not a multiple of 3"}.`);
  });
}

export function buildYear5NumberNexusWeeklyQuiz(week: number): Year5NumberNexusQuizQuestion[] {
  if (!Number.isInteger(week) || week < 1 || week > 12) {
    throw new Error(`Year 5 Number Nexus weekly quiz requires a week from 1 to 12. Received ${week}.`);
  }

  return ([1, 2, 3] as const).flatMap((lesson) =>
    buildLesson(week, lesson).map((question, index) => ({
      ...question,
      descriptorCodes: descriptorFor(week, lesson),
      skillId: `y5-number-w${String(week).padStart(2, "0")}-l${lesson}-${index + 1}`,
    })),
  );
}
