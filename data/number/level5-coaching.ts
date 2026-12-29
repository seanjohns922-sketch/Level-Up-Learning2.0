// Level 5 Number Nexus coach tips, one per lesson (L5N-16). Each names the lesson's own skill, so a
// fractions lesson or quiz is never coached with "count back one step at a time". Shown after a
// lesson and on a weekly quiz's results (the weakest lesson's tip).
const TIPS: Record<`w${number}_l${1 | 2 | 3}`, string> = {
  w1_l1: "Read each digit with its place: ones, tenths, hundredths, thousandths.",
  w1_l2: "Pick a strategy, solve, then ask: was it fast and clear?",
  w1_l3: "Use 0, 0.5 and 1 as signposts before you place a decimal.",
  w2_l1: "Line up the decimal points before you add prices.",
  w2_l2: "Look one place to the right: 5 or more rounds up.",
  w2_l3: "Estimate first, then check the answer is close to your estimate.",
  w3_l1: "Factors divide exactly; multiples come from skip counting.",
  w3_l2: "Choose the right test: the last digit, the last two digits or the digit sum.",
  w3_l3: "Follow every step of the algorithm in order, then look for the pattern.",
  w4_l1: "Test a rule on several numbers before you trust it.",
  w4_l2: "Say which divisibility test proves your answer.",
  w4_l3: "Find the step between terms, then use it to predict.",
  w5_l1: "Multiply the ones first and carry into the next column.",
  w5_l2: "Split a tricky factor into tens and ones, then add the parts.",
  w5_l3: "Round both factors to estimate, then compare with your answer.",
  w6_l1: "Check a division by multiplying back and adding the remainder.",
  w6_l2: "Decide what the remainder means in the story before you answer.",
  w6_l3: "Estimate the answer with an easy multiple first.",
  w7_l1: "Multiply the numerator and the denominator by the same number.",
  w7_l2: "Rename fractions with the same denominator to compare them.",
  w7_l3: "Count equal parts from 0 to find where a fraction sits.",
  w8_l1: "Same denominator: add or subtract the numerators only.",
  w8_l2: "Rename one fraction so both have the same-sized parts.",
  w8_l3: "Decide add or subtract from the story, then match the denominators.",
  w9_l1: "Hundredths link fractions, decimals and percentages.",
  w9_l2: "Compare each value with 0, one half and 1.",
  w9_l3: "Write every amount in the same form before you combine them.",
  w10_l1: "The whole is 100%: take away the part you know to find the rest.",
  w10_l2: "Write both values as percentages to compare them.",
  w10_l3: "Count the equal parts: each tenth of a whole is 10%.",
  w11_l1: "Work out the first step, then use that answer in the next step.",
  w11_l2: "Choose the quickest strategy that you can check.",
  w11_l3: "Round to friendly numbers to judge whether an answer makes sense.",
  w12_l1: "Read decimals, fractions and percentages as parts of one whole.",
  w12_l2: "Follow the story one step at a time and write each step.",
  w12_l3: "Use the right test for each divisor and show your check.",
};

/** Coaching table entries: "nn_y5_w8_l1" → { tip }. */
export const NUMBER_LEVEL5_COACHING: Record<string, { tip: string }> = Object.fromEntries(
  Object.entries(TIPS).map(([lesson, tip]) => [`nn_y5_${lesson}`, { tip }]),
);

/** Lesson id → coaching key: "y5-w8-l1" → "nn_y5_w8_l1". */
export const NUMBER_LEVEL5_COACHING_KEYS: Record<string, string> = Object.fromEntries(
  Object.keys(TIPS).map((lesson) => [`y5-${lesson.replace("_", "-")}`, `nn_y5_${lesson}`]),
);
