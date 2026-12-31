import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import { quizAttemptRound } from "@/lib/weekly-quiz-contract";
import {
  shapeConcentratedTask,
  shapeSpreadTask,
  investigationTask,
} from "@/data/activities/statistica/level4";

// ── Statistica Level 5 (Year 5) — AC9M5ST01 (nominal/ordinal categorical +
// discrete numerical data; validate data; describe distributions by MODE and
// shape), AC9M5ST02 (LINE GRAPHS of change over time), AC9M5ST03 (plan and
// conduct an unbiased statistical investigation).
// Year 5's genuinely new content is the LINE GRAPH (change over time), the MODE
// (highest frequency), and the nominal-vs-ordinal categorical distinction —
// none of which exist in Levels 1-4. This level leads with those; it spirals
// distribution shape and the investigation cycle from Level 4.

type Gen = (round: number, target: number) => PracticeTask;

const C = { red: "#ef4444", amber: "#f59e0b", orange: "#fb923c", blue: "#3b82f6", green: "#22c55e", purple: "#a855f7", teal: "#14b8a6", pink: "#ec4899", indigo: "#6366f1" };
const pick = <T,>(arr: T[], i: number) => arr[((i % arr.length) + arr.length) % arr.length]!;
// Options turn one slot each round and flip after every full turn, so the correct option (listed
// first in each generator) visits every slot instead of only the first and last.
const order = <T,>(arr: T[], round: number): T[] => {
  const n = arr.length;
  if (n < 2) return arr;
  const r = ((round % n) + n) % n;
  const turned = [...arr.slice(r), ...arr.slice(0, r)];
  return Math.floor(round / n) % 2 ? turned.reverse() : turned;
};
// Number choices read in value order (up or down): the data decides where the answer sits.
// (Level 6 shares modeReadTask, so its choices stay as they were.)
const valueOrder = <T,>(arr: T[], round: number): T[] => (round % 2 ? [...arr].reverse() : arr);

// ── W1 Data types: nominal / ordinal / discrete numerical (AC9M5ST01) ────────
type DataTypeItem = { v: string; ex: string; type: "nominal" | "ordinal" | "numerical" };
const DATA_TYPES: DataTypeItem[] = [
  { v: "Favourite colour", ex: "Red, Blue, Green, Yellow", type: "nominal" },
  { v: "Type of pet", ex: "Dog, Cat, Fish, Bird", type: "nominal" },
  { v: "Way students travel to school", ex: "Walk, Car, Bus, Bike", type: "nominal" },
  { v: "Eye colour", ex: "Brown, Blue, Green, Hazel", type: "nominal" },
  { v: "Country of birth", ex: "Australia, India, Japan", type: "nominal" },
  { v: "Star rating", ex: "1★, 2★, 3★, 4★, 5★", type: "ordinal" },
  { v: "T-shirt size", ex: "Small, Medium, Large", type: "ordinal" },
  { v: "Race finish", ex: "1st, 2nd, 3rd, 4th", type: "ordinal" },
  { v: "Spice level", ex: "Mild, Medium, Hot", type: "ordinal" },
  { v: "Skill level", ex: "Beginner, Intermediate, Expert", type: "ordinal" },
  { v: "Number of siblings", ex: "0, 1, 2, 3", type: "numerical" },
  { v: "Goals scored each game", ex: "0, 1, 2, 3, 4", type: "numerical" },
  { v: "Books read this month", ex: "2, 5, 7, 10", type: "numerical" },
  { v: "Pets owned", ex: "0, 1, 2, 3", type: "numerical" },
];
export function dataTypeTask(round: number, target: number): PracticeTask {
  const item = pick(DATA_TYPES, round);
  const why = item.type === "nominal" ? "Named groups with no order — that's nominal."
    : item.type === "ordinal" ? "Named groups with a clear order — that's ordinal."
    : "Numbers we count — that's numerical.";
  return {
    kind: "statisticaClassify", target,
    prompt: "What type of data is this?",
    speakText: "Nominal is named groups with no order. Ordinal is groups with an order. Numerical is counts.",
    variable: item.v, examples: item.ex,
    options: order([
      { id: "nominal", label: "Nominal (named groups)" },
      { id: "ordinal", label: "Ordinal (ordered groups)" },
      { id: "numerical", label: "Numerical (counts)" },
    ], round),
    correctOptionIds: [item.type],
    feedback: { correct: `Yes — ${why}`, wrong: "Do the answers sort into named groups (and is there an order?), or are they counts?" },
  };
}

// Sort survey cards into their data-type bin — a hands-on way to contrast all
// three types at once (far livelier than picking a type from a list).
const TYPE_BINS = [
  { id: "nominal", label: "Nominal", color: C.indigo },
  { id: "ordinal", label: "Ordinal", color: C.amber },
  { id: "numerical", label: "Numerical", color: C.teal },
];
// Pool sizes are co-prime (7, 8, 7) so the six-card mix has a long period and
// rarely repeats across a session.
const SORT_ITEMS: Record<"nominal" | "ordinal" | "numerical", string[]> = {
  nominal: ["Favourite colour", "Pet type", "Eye colour", "Way to school", "Favourite fruit", "Football team", "Music genre"],
  ordinal: ["Star rating", "T-shirt size", "Race place", "Spice level", "Skill level", "Medal won", "Year level", "Satisfaction"],
  numerical: ["Number of siblings", "Goals scored", "Books read", "Pets owned", "Cousins", "Cars in car park", "Apps opened"],
};
export function dataTypeSortTask(round: number, target: number): PracticeTask {
  // Two of each type so the three bins stay balanced; the pair chosen per type
  // rotates so the mix rarely repeats.
  const chosen: Array<{ label: string; category: "nominal" | "ordinal" | "numerical" }> = [];
  // Interleaved (nominal, ordinal, numerical, nominal, ...) so neighbouring cards never share a bin.
  for (const offset of [0, 3]) {
    (["nominal", "ordinal", "numerical"] as const).forEach((type, k) => {
      chosen.push({ label: pick(SORT_ITEMS[type], round + k + offset), category: type });
    });
  }
  const items = order(chosen, round).map((it, i) => ({ id: `it${i}`, label: it.label, category: it.category }));
  return {
    kind: "statisticaSort", target,
    prompt: "Sort each survey into its data type.",
    speakText: "Nominal is named groups with no order. Ordinal is groups with an order. Numerical is counts. Tap a card, then tap its bin.",
    items,
    categories: TYPE_BINS,
    hint: "Check the red cards: named group, ordered group, or a count?",
    feedback: { correct: "Sorted! Named groups are nominal, ordered groups are ordinal, counts are numerical.", wrong: "Check the red cards: named group, ordered group, or a count?" },
  };
}

// Week 1 uses a deliberate progression. Each lesson teaches one data type in
// depth before the mixed three-way sort appears as the final consolidation.
const NOMINAL_SURVEYS = [
  { question: "Which pet would you most like?", good: "Dog / Cat / Fish / Bird", ordered: "Small / Medium / Large", count: "0 / 1 / 2 / 3" },
  { question: "What is your favourite fruit?", good: "Apple / Banana / Mango / Pear", ordered: "Not ripe / Ripe / Very ripe", count: "1 / 2 / 3 / 4" },
  { question: "How do you travel to school?", good: "Walk / Bike / Bus / Car", ordered: "Near / Medium / Far", count: "0 / 1 / 2 / 3" },
  { question: "Which music style do you prefer?", good: "Pop / Rock / Jazz / Classical", ordered: "Quiet / Medium / Loud", count: "1 / 2 / 3 / 4" },
  { question: "Which sport do you play most?", good: "Soccer / Netball / Cricket / Swimming", ordered: "Never / Sometimes / Often", count: "0 / 1 / 2 / 3" },
  { question: "What is your favourite season?", good: "Summer / Autumn / Winter / Spring", ordered: "Cold / Mild / Hot", count: "1 / 2 / 3 / 4" },
  { question: "Which lunch would you choose?", good: "Sandwich / Salad / Pasta / Sushi", ordered: "Small / Medium / Large", count: "0 / 1 / 2 / 3" },
  { question: "Which Australian animal is your favourite?", good: "Koala / Kangaroo / Wombat / Echidna", ordered: "Not keen / Like / Love", count: "1 / 2 / 3 / 4" },
];

export function nominalTeachingTask(round: number, target: number): PracticeTask {
  const item = pick(NOMINAL_SURVEYS, round);
  return {
    kind: "statisticaClassify", target,
    prompt: "What makes these responses NOMINAL data?",
    speakText: "Nominal data uses names or labels. The groups do not have a natural first-to-last order.",
    variable: item.question, examples: item.good,
    options: order([
      { id: "names", label: "They are named groups with no order" },
      { id: "ordered", label: "They can be ranked from low to high" },
      { id: "counts", label: "They are whole-number counts" },
    ], round),
    correctOptionIds: ["names"],
    feedback: { correct: "Exactly — the answers are names, and none comes before another.", wrong: "Ask whether the response groups have a natural order. Nominal groups do not." },
  };
}

export function nominalResponseTask(round: number, target: number): PracticeTask {
  const item = pick(NOMINAL_SURVEYS, round + 1);
  return {
    kind: "statisticaClassify", target,
    prompt: "Which response set would collect NOMINAL data?",
    speakText: "Choose named groups that do not have a natural order.",
    variable: item.question, examples: "Choose the best set of possible answers.",
    options: order([
      { id: "nominal", label: item.good },
      { id: "ordinal", label: item.ordered },
      { id: "count", label: item.count },
    ], round),
    correctOptionIds: ["nominal"],
    feedback: { correct: "Yes — those are separate named groups with no ranking.", wrong: "Nominal responses are labels, not ratings and not counts." },
  };
}

// Nominal and not-nominal surveys alternate, so a run of six cards always mixes both bins.
const NOMINAL_CHECK_ITEMS = [
  { label: "Favourite colour", category: "nominal" }, { label: "Star rating", category: "other" },
  { label: "Eye colour", category: "nominal" }, { label: "Books read", category: "other" },
  { label: "Football team", category: "nominal" }, { label: "T-shirt size", category: "other" },
  { label: "Music genre", category: "nominal" }, { label: "Race place", category: "other" },
  { label: "Favourite fruit", category: "nominal" }, { label: "Spice level", category: "other" },
  { label: "Way to school", category: "nominal" }, { label: "Goals scored", category: "other" },
  { label: "Pet type", category: "nominal" }, { label: "Medal won", category: "other" },
];
export function nominalSortTask(round: number, target: number): PracticeTask {
  const start = (round * 3) % NOMINAL_CHECK_ITEMS.length;
  const chosen = Array.from({ length: 6 }, (_, index) => NOMINAL_CHECK_ITEMS[(start + index) % NOMINAL_CHECK_ITEMS.length]!);
  return {
    kind: "statisticaSort", target,
    prompt: "Sort the surveys: nominal data or not nominal?",
    speakText: "Nominal data is named groups with no natural order. Put ratings and counts in not nominal.",
    items: order(chosen, round).map((item, index) => ({ id: `nom${index}`, ...item })),
    categories: [{ id: "nominal", label: "Nominal data", color: C.indigo }, { id: "other", label: "Not nominal", color: C.orange }],
    hint: "Check whether each survey uses unordered names, an ordered rating, or a count.",
    feedback: { correct: "Correct — every nominal survey uses unordered names or labels.", wrong: "Check whether each survey uses unordered names, an ordered rating, or a count." },
  };
}

const NOMINAL_CATEGORY_SETS = [
  { q: "Favourite school lunch", good: "Sandwich / Salad / Pasta / Other", overlap: "Hot food / Pasta / Other", ordered: "Dislike / Okay / Love" },
  { q: "Main way to school", good: "Walk / Bike / Bus / Car / Other", overlap: "Wheels / Bike / Car", ordered: "Near / Medium / Far" },
  { q: "Favourite book genre", good: "Fantasy / Sport / Mystery / Other", overlap: "Fiction / Fantasy / Mystery", ordered: "Good / Better / Best" },
  { q: "Favourite drink", good: "Water / Milk / Juice / Other", overlap: "Cold drinks / Milk / Juice", ordered: "Small / Medium / Large" },
  { q: "Favourite kind of pet", good: "Dog / Cat / Fish / Bird / Other", overlap: "Animals with fur / Dog / Cat", ordered: "Easy / Medium / Hard to care for" },
  { q: "Favourite playground activity", good: "Swings / Slide / Ball games / Other", overlap: "Equipment / Swings / Slide", ordered: "Boring / Fun / Very fun" },
  { q: "Favourite weekend activity", good: "Sport / Reading / Gaming / Other", overlap: "Outdoor fun / Sport / Gaming", ordered: "Rarely / Sometimes / Always" },
];
export function nominalCategoryDesignTask(round: number, target: number): PracticeTask {
  const item = pick(NOMINAL_CATEGORY_SETS, round);
  return {
    kind: "statisticaClassify", target,
    prompt: "Which set gives clear, non-overlapping nominal categories?",
    speakText: "Good survey categories are clear and separate. Each answer should fit one group.",
    variable: item.q, examples: "Choose the clearest response categories.",
    options: order([{ id: "good", label: item.good }, { id: "overlap", label: item.overlap }, { id: "ordered", label: item.ordered }], round),
    correctOptionIds: ["good"],
    feedback: { correct: "Yes — each response has one clear named group, with Other available.", wrong: "Avoid overlapping groups and rating scales. Each response should fit one named category." },
  };
}

const ORDINAL_SCALES = [
  { variable: "Spice level", low: "Mild", middle: "Medium", high: "Hot" },
  { variable: "T-shirt size", low: "Small", middle: "Medium", high: "Large" },
  { variable: "Skill level", low: "Beginner", middle: "Developing", high: "Expert" },
  { variable: "Satisfaction", low: "Unhappy", middle: "Okay", high: "Very happy" },
  { variable: "Medal", low: "Bronze", middle: "Silver", high: "Gold" },
];

export function ordinalTeachingTask(round: number, target: number): PracticeTask {
  const item = pick(ORDINAL_SCALES, round);
  return {
    kind: "statisticaClassify", target,
    prompt: "Why is this ORDINAL data?",
    speakText: "Ordinal data uses named groups that have a meaningful order.",
    variable: item.variable, examples: `${item.low}, ${item.middle}, ${item.high}`,
    options: order([
      { id: "ordered", label: "The named groups have a clear order" },
      { id: "nominal", label: "The names have no order" },
      { id: "count", label: "The answers are counts" },
    ], round),
    correctOptionIds: ["ordered"],
    feedback: { correct: "Yes — the categories can be placed in a meaningful order.", wrong: "Ordinal categories are names, but unlike nominal categories they can be ranked." },
  };
}

export function ordinalOrderTask(round: number, target: number): PracticeTask {
  const item = pick(ORDINAL_SCALES, round + 1);
  const values = [{ label: item.low, category: "low" }, { label: item.middle, category: "middle" }, { label: item.high, category: "high" }];
  return {
    kind: "statisticaSort", target,
    prompt: `Put the ${item.variable.toLowerCase()} categories in order.`,
    speakText: "Place the lowest category first, then the middle category, then the highest category.",
    items: order(values, round).map((value, index) => ({ id: `ord${index}`, ...value })),
    categories: [{ id: "low", label: "Lowest", color: C.blue }, { id: "middle", label: "Middle", color: C.amber }, { id: "high", label: "Highest", color: C.pink }],
    hint: "Think about which category is lowest, in the middle and highest.",
    feedback: { correct: "Ordered correctly — that meaningful ranking makes the data ordinal.", wrong: "Think about which category is lowest, in the middle and highest." },
  };
}

export function ordinalReasonTask(round: number, target: number): PracticeTask {
  const item = pick(ORDINAL_SCALES, round + 2);
  return {
    kind: "statisticaClassify", target,
    prompt: "Which statement about this data is true?",
    speakText: "Ordinal groups have an order, but the gap between neighbouring groups is not a measured amount.",
    variable: item.variable, examples: `${item.low} → ${item.middle} → ${item.high}`,
    options: order([
      { id: "rank", label: `${item.high} ranks above ${item.middle}` },
      { id: "amount", label: `${item.high} is exactly twice ${item.middle}` },
      { id: "none", label: "The groups have no order" },
    ], round),
    correctOptionIds: ["rank"],
    feedback: { correct: "Correct — ordinal categories tell us rank, not an exact numerical gap.", wrong: "The order is meaningful, but ordinal labels do not tell us an exact amount between levels." },
  };
}

export function ordinalScaleFixTask(round: number, target: number): PracticeTask {
  const item = pick(ORDINAL_SCALES, round + 3);
  return {
    kind: "statisticaClassify", target,
    prompt: "Which response scale is ordered clearly from low to high?",
    speakText: "Look for a scale whose labels move in one clear direction from low to high.",
    variable: item.variable, examples: "Choose the correctly ordered scale.",
    options: order([
      { id: "good", label: `${item.low} → ${item.middle} → ${item.high}` },
      { id: "mixed", label: `${item.high} → ${item.low} → ${item.middle}` },
      { id: "nominal", label: "Red → Blue → Green" },
    ], round),
    correctOptionIds: ["good"],
    feedback: { correct: "Yes — the labels move consistently from the lowest to the highest category.", wrong: "Find the scale that moves in one direction from low to middle to high." },
  };
}

// A numbered rating (1 to 5) is still ordinal data: the numbers rank the answers, they do not count
// or measure anything (L5-10, AC9M5ST01).
const RATING_SCALES = [
  { thing: "this film", variable: "Film rating", low: "1 = poor", high: "5 = great" },
  { thing: "the school lunch", variable: "Lunch rating", low: "1 = did not like it", high: "5 = loved it" },
  { thing: "today's excursion", variable: "Excursion rating", low: "1 = boring", high: "5 = amazing" },
  { thing: "this book", variable: "Book rating", low: "1 = poor", high: "5 = great" },
];

export function ordinalRatingTask(round: number, target: number): PracticeTask {
  // Week 1 Lesson 2 asks it on every other round, so step through the scales by halves.
  const item = pick(RATING_SCALES, Math.floor(round / 2));
  return {
    kind: "statisticaClassify", target,
    prompt: `Rate ${item.thing} from 1 to 5. What type of data are the ratings?`,
    speakText: "The ratings are numbers, but think about what the numbers mean. Do they count something, or rank the answers in order?",
    variable: item.variable, examples: `1, 2, 3, 4, 5 (${item.low}, ${item.high})`,
    options: order([
      { id: "ordinal", label: "Ordinal: the numbers rank the answers in order" },
      { id: "discrete", label: "Discrete numerical: the numbers count something" },
      { id: "nominal", label: "Nominal: the answers have no order" },
    ], round),
    correctOptionIds: ["ordinal"],
    feedback: { correct: "Yes — a 1 to 5 rating ranks the answers, so it is ordinal data, even though it uses numbers.", wrong: "A rating of 4 is better than 3, but it is not a count of anything. The numbers put the answers in order." },
  };
}

const DISCRETE_COUNTS = [
  { variable: "Number of siblings", question: "How many siblings do you have?", examples: "0, 1, 2, 3", impossible: "2.5" },
  { variable: "Goals scored in a game", question: "How many goals were scored in the game?", examples: "0, 1, 2, 3, 4", impossible: "1.5" },
  { variable: "Books borrowed", question: "How many books did you borrow?", examples: "0, 1, 2, 3", impossible: "2.7" },
  { variable: "Pets owned", question: "How many pets do you own?", examples: "0, 1, 2, 3", impossible: "1.5" },
  { variable: "Students absent", question: "How many students are absent?", examples: "0, 1, 2, 3", impossible: "0.5" },
];

export function discreteTeachingTask(round: number, target: number): PracticeTask {
  const item = pick(DISCRETE_COUNTS, round);
  return {
    kind: "statisticaClassify", target,
    prompt: "Why is this DISCRETE NUMERICAL data?",
    speakText: "Discrete numerical data is counted in separate whole-number steps.",
    variable: item.variable, examples: item.examples,
    options: order([
      { id: "count", label: "It records whole-number counts" },
      { id: "names", label: "It records unordered names" },
      { id: "rank", label: "It records ordered labels" },
    ], round),
    correctOptionIds: ["count"],
    feedback: { correct: "Yes — these answers are counts in whole-number steps.", wrong: "Discrete numerical data answers how many and is recorded as whole-number counts." },
  };
}

export function discreteQuestionTask(round: number, target: number): PracticeTask {
  const item = pick(DISCRETE_COUNTS, round + 1);
  return {
    kind: "statisticaClassify", target,
    prompt: "Which question collects discrete numerical data?",
    speakText: "Choose the question answered by counting how many.",
    variable: "Planning a class survey", examples: "Which question should the class ask?",
    options: order([
      { id: "count", label: item.question },
      { id: "much", label: "How much do you like reading: a little, some or a lot?" },
      { id: "name", label: "Which sport do you play most?" },
    ], round),
    correctOptionIds: ["count"],
    feedback: { correct: "Correct — how many produces a whole-number count.", wrong: "Look for the question answered with a number you can count." },
  };
}

export function discreteValidResponseTask(round: number, target: number): PracticeTask {
  const item = pick(DISCRETE_COUNTS, round + 2);
  const valid = String((round % 4) + 1);
  return {
    kind: "statisticaClassify", target,
    prompt: "Which could be a valid response to this count question?",
    speakText: "A count uses a whole number. You cannot have part of one counted object or person.",
    variable: item.variable, examples: "Choose a possible whole-number count.",
    options: order([{ id: "valid", label: valid }, { id: "decimal", label: item.impossible }, { id: "negative", label: `−${valid}` }], round),
    correctOptionIds: ["valid"],
    feedback: { correct: `Yes — ${valid} is a possible whole-number count.`, wrong: "A discrete count must be a whole number, zero or more, that answers how many." },
  };
}

// ── W2 Valid data: identify and responsibly fix mixed data errors ────────────
type SpotItem = {
  vals: string[];
  rule: string;
  badIndex: number;
  issue: "missing" | "category" | "range" | "type" | "units" | "multiple";
  fix: string;
  unsafeFix: string;
};
const SPOT_ERRORS: SpotItem[] = [
  { rule: "Star ratings must be whole numbers from 1 to 5", vals: ["4", "2", "5", "8", "3"], badIndex: 3, issue: "range", fix: "Ask the student to give a rating from 1 to 5", unsafeFix: "Change 8 to 5 without asking" },
  { rule: "Every student must record one pet choice", vals: ["Dog", "Cat", "—", "Fish", "Bird"], badIndex: 2, issue: "missing", fix: "Ask the student for the missing response", unsafeFix: "Fill the blank with Dog because it is common" },
  { rule: "Travel choices are Walk, Bike, Bus or Car", vals: ["Walk", "Bus", "Buss", "Bike", "Car"], badIndex: 2, issue: "category", fix: "Check that Buss was meant to be Bus", unsafeFix: "Create a new category called Buss" },
  { rule: "Number of pets must be a whole-number count", vals: ["2", "0", "many", "1", "3"], badIndex: 2, issue: "type", fix: "Ask for the actual whole-number count", unsafeFix: "Treat many as 10" },
  { rule: "All heights must be recorded in centimetres", vals: ["142 cm", "135 cm", "1.48 m", "151 cm"], badIndex: 2, issue: "units", fix: "Convert 1.48 m to 148 cm", unsafeFix: "Remove the units from every height" },
  { rule: "Choose one main way of travelling to school", vals: ["Walk", "Bus", "Bike and car", "Car"], badIndex: 2, issue: "multiple", fix: "Ask the student to choose their main way", unsafeFix: "Count the response in both categories" },
  { rule: "Favourite fruit choices are Apple, Banana, Mango or Pear", vals: ["Apple", "Mango", "7", "Pear"], badIndex: 2, issue: "type", fix: "Ask the student to choose one listed fruit", unsafeFix: "Add 7 as a fruit category" },
  { rule: "Use the labels Soccer, Netball or Tennis", vals: ["Soccer", "Netball", "soccer", "Tennis"], badIndex: 2, issue: "category", fix: "Standardise soccer to the Soccer category", unsafeFix: "Count soccer as a different sport" },
  { rule: "Ages must be whole years from 9 to 12", vals: ["10", "11", "110", "9", "12"], badIndex: 2, issue: "range", fix: "Check whether 110 was meant to be 10 or 11", unsafeFix: "Change 110 to 11 without asking" },
  { rule: "Every student must record their year level", vals: ["Year 4", "Year 6", "Year 5", "—"], badIndex: 3, issue: "missing", fix: "Ask the student for their year level", unsafeFix: "Fill the blank with Year 5" },
  { rule: "Lunch choices are Sandwich, Salad, Pasta or Sushi", vals: ["Pasta", "Sandwhich", "Salad", "Sushi"], badIndex: 1, issue: "category", fix: "Check that Sandwhich was meant to be Sandwich", unsafeFix: "Make Sandwhich a new lunch choice" },
  { rule: "Books read must be a whole-number count", vals: ["3", "5", "lots", "2", "4"], badIndex: 2, issue: "type", fix: "Ask for the actual number of books", unsafeFix: "Treat lots as 10" },
  { rule: "All distances must be recorded in metres", vals: ["25 m", "40 m", "3 km", "18 m"], badIndex: 2, issue: "units", fix: "Convert 3 km to 3000 m", unsafeFix: "Remove the units from every distance" },
  { rule: "Choose one favourite season", vals: ["Summer", "Winter", "Spring and Autumn", "Autumn"], badIndex: 2, issue: "multiple", fix: "Ask the student to choose one season", unsafeFix: "Count the response in both seasons" },
  { rule: "Goals scored must be from 0 to 10", vals: ["2", "0", "4", "15", "1"], badIndex: 3, issue: "range", fix: "Check the score sheet for that game", unsafeFix: "Change 15 to 10 without checking" },
  { rule: "Every student must record a bedtime", vals: ["8:00 pm", "8:30 pm", "—", "9:00 pm"], badIndex: 2, issue: "missing", fix: "Ask the student for their bedtime", unsafeFix: "Fill the blank with 8:30 pm because it is common" },
];
const SPOT_RULES = new Set(SPOT_ERRORS.map((item) => item.rule));

const ISSUE_LABELS: Record<SpotItem["issue"], string> = {
  missing: "A response is missing",
  category: "A category label is inconsistent",
  range: "A number is outside the allowed range",
  type: "The response is the wrong type",
  units: "The measurement uses different units",
  multiple: "More than one answer was recorded",
};

export function mixedErrorTeachingTask(round: number, target: number): PracticeTask {
  return {
    kind: "statisticaClassify", target,
    prompt: "What should we check before using collected data?",
    speakText: "Data errors are not only unusual numbers. Check for missing answers, inconsistent categories, wrong response types, mixed units and answers that break the collection rule.",
    variable: "A class survey is ready to analyse", examples: "Think about every way a response could break the survey rule.",
    options: order([
      { id: "mixed", label: "Missing, inconsistent or impossible entries" },
      { id: "numbers", label: "Only numbers that look too large" },
      { id: "none", label: "Nothing if the table looks neat" },
    ], round),
    correctOptionIds: ["mixed"],
    feedback: { correct: "Correct — valid data also needs complete, consistent responses that follow the collection rule.", wrong: "Look beyond large numbers. Text categories, blanks, units and multiple answers can also create errors." },
  };
}

export function spotErrorTask(round: number, target: number): PracticeTask {
  const item = pick(SPOT_ERRORS, round);
  const bad = item.vals[item.badIndex]!;
  // Nearly every set lists its faulty entry in the same place, so turn the list to move it around.
  // The buttons follow the data line's order, so the two always match.
  const shift = (round + Math.floor(round / SPOT_ERRORS.length)) % item.vals.length;
  const entries = item.vals.map((value, index) => ({ id: `entry-${index}`, label: value }));
  const listed = [...entries.slice(shift), ...entries.slice(0, shift)];
  return {
    kind: "statisticaClassify", target,
    prompt: "Which entry needs checking?",
    speakText: "One entry breaks the data collection rule. It could be a number, a word, a blank, a unit or more than one answer.",
    variable: listed.map((entry) => entry.label).join(",  "), examples: item.rule,
    variableLabel: "Entries", examplesLabel: "Rule",
    options: listed,
    correctOptionIds: [`entry-${item.badIndex}`],
    feedback: { correct: `Yes — ${bad} needs checking because ${ISSUE_LABELS[item.issue].toLowerCase()}.`, wrong: `Check every entry against this rule: ${item.rule}.` },
  };
}

export function errorReasonTask(round: number, target: number): PracticeTask {
  const item = pick(SPOT_ERRORS, round + 1);
  const issueIds = Object.keys(ISSUE_LABELS) as SpotItem["issue"][];
  const alternatives = issueIds.filter((issue) => issue !== item.issue);
  const options = [item.issue, alternatives[round % alternatives.length]!, alternatives[(round + 2) % alternatives.length]!];
  return {
    kind: "statisticaClassify", target,
    prompt: `Why does “${item.vals[item.badIndex]}” need checking?`,
    speakText: "Use the survey rule to explain the type of data error.",
    variable: item.vals.join(",  "), examples: item.rule,
    variableLabel: "Entries", examplesLabel: "Rule",
    options: order(options.map((issue) => ({ id: issue, label: ISSUE_LABELS[issue] })), round),
    correctOptionIds: [item.issue],
    feedback: { correct: `Correct — ${ISSUE_LABELS[item.issue].toLowerCase()}.`, wrong: "Compare the entry with the collection rule, then name exactly what does not match." },
  };
}

export function cleanErrorTask(round: number, target: number): PracticeTask {
  const item = pick(SPOT_ERRORS, round + 2);
  return {
    kind: "statisticaClassify", target,
    prompt: "What is the most responsible way to clean this entry?",
    speakText: "Cleaning data should preserve the truth. Correct an obvious format only when it is certain. Otherwise, ask the person who supplied the response.",
    variable: `${item.vals[item.badIndex]} needs checking`, examples: item.rule,
    variableLabel: "Entry to check", examplesLabel: "Rule",
    options: order([
      { id: "fix", label: item.fix },
      { id: "guess", label: item.unsafeFix },
      { id: "ignore", label: "Ignore the rule and keep it unchanged" },
    ], round),
    correctOptionIds: ["fix"],
    feedback: { correct: "Yes — that fixes or verifies the entry without inventing data.", wrong: "Do not guess or hide the problem. Make a certain correction or check with the person who gave the response." },
  };
}

// ── W3 Mode: the most frequent value (AC9M5ST01) ─────────────────────────────
const MODE_CTX = [
  { q: "Goals scored each game", color: C.green },
  { q: "Books read each week", color: C.blue },
  { q: "Pets per family", color: C.orange },
  { q: "Siblings per student", color: C.pink },
  { q: "Apps opened each day", color: C.teal },
  { q: "Trophies won each season", color: C.amber },
];
const MODE_VALS = ["0", "1", "2", "3", "4"];
// Single clear mode (one tallest column).
const MODE_SINGLE = [
  [2, 5, 10, 4, 2], [1, 3, 8, 5, 2], [3, 9, 4, 2, 1], [1, 2, 5, 11, 4],
  [2, 4, 6, 10, 3], [8, 5, 3, 2, 1], [1, 2, 4, 7, 11], [2, 6, 11, 5, 2],
];
// Two equal tallest columns (bimodal).
const MODE_BI = [
  [2, 8, 3, 8, 2], [1, 6, 2, 6, 3], [7, 3, 2, 3, 7], [2, 9, 4, 9, 1],
  [1, 5, 8, 5, 8], [6, 2, 6, 3, 1],
];
// Every value equally common: no clear mode.
const MODE_NONE = [
  [4, 4, 4, 4, 4], [3, 3, 3, 3, 3], [6, 6, 6, 6, 6], [5, 5, 5, 5, 5],
];
const MODE_LISTS = [
  { values: ["2", "3", "3", "4", "5"], mode: "3" },
  { values: ["1", "4", "2", "4", "3", "4"], mode: "4" },
  { values: ["0", "2", "1", "2", "3", "2"], mode: "2" },
  { values: ["5", "3", "5", "2", "5", "4"], mode: "5" },
  { values: ["1", "3", "1", "2", "4", "1", "3"], mode: "1" },
  { values: ["6", "4", "4", "5", "6", "4"], mode: "4" },
  { values: ["3", "0", "2", "0", "1", "0"], mode: "0" },
  { values: ["7", "8", "6", "8", "9", "8", "7"], mode: "8" },
  { values: ["2", "5", "2", "4", "2", "3"], mode: "2" },
];
type ModeCat = { id: string; label: string; color: string; count: number };
function modeCats(freq: number[], color: string): ModeCat[] {
  return MODE_VALS.map((v, i) => ({ id: `v${i}`, label: v, color, count: freq[i]! }));
}
function argmax(freq: number[]) { return freq.reduce((best, v, i) => (v > freq[best]! ? i : best), 0); }

export function modeIntroductionTask(round: number, target: number): PracticeTask {
  const item = pick(MODE_LISTS, round);
  const count = item.values.filter((value) => value === item.mode).length;
  return {
    kind: "statisticaConcept", scene: "intro", target,
    title: "What is the mode?",
    definition: "The mode is the value that appears most often in a set of data.",
    speakText: `The mode is the value that appears most often. In this example, ${item.mode} is the mode because it appears ${count} times, more than any other value.`,
    exampleLabel: "Look at this data set",
    exampleValues: item.values,
    highlightValue: item.mode,
    // Each copy of the mode is labelled as the most common value, not the largest.
    highlightLabel: "Most often",
    explanation: `${item.mode} appears ${count} times. Every other value appears fewer times, so the mode is ${item.mode}.`,
    continueLabel: "Find the mode",
    feedback: { correct: "Now use that idea to find the mode.", wrong: "The mode is the value that appears most often." },
  };
}

export function modeFromListTask(round: number, target: number): PracticeTask {
  const item = pick(MODE_LISTS, round + 1);
  const choices = [...new Set(item.values)];
  return {
    kind: "statisticaClassify", target,
    prompt: "Which value is the mode?",
    speakText: "Count how often each value appears. The value that appears most often is the mode.",
    variable: item.values.join(",  "), examples: "Find the value that occurs more often than the others.",
    options: order(choices.map((value) => ({ id: `value-${value}`, label: value })), round),
    correctOptionIds: [`value-${item.mode}`],
    feedback: { correct: `Correct — ${item.mode} appears most often, so it is the mode.`, wrong: "Count each value carefully. The mode has the greatest frequency." },
  };
}

// Level 5 (ST5-31): the mode of a list is typed, like the dot-plot mode. Level 6 keeps the choice above.
export function modeFromListTypedTask(round: number, target: number): PracticeTask {
  return { ...(modeFromListTask(round, target) as Extract<PracticeTask, { kind: "statisticaClassify" }>), prompt: "What is the mode of this data?", typedAnswerLabel: "Type the mode" };
}

/** Level 5's read-the-mode task, with the hint bar's method line (Level 6 shares modeReadTask without it). */
const modeReadTaskL5 = (round: number, target: number): PracticeTask => ({ ...modeReadTask(round, target), hint: "The mode is the value that happened most — the tallest stack of dots." } as PracticeTask);

// Read the mode off a distribution — the value with the tallest stack of dots (Levels 5-6 draw it as a dot plot).
export function modeReadTask(round: number, target: number): PracticeTask {
  const ctx = pick(MODE_CTX, round);
  const freq = pick(MODE_SINGLE, round);
  const categories = modeCats(freq, ctx.color);
  const top = categories[argmax(freq)]!;
  return {
    kind: "statisticaGraph", mode: "read", target, display: "columns", categories,
    prompt: `${ctx.q}: what is the MODE (most common value)?`,
    speakText: "The mode is the value with the tallest stack of dots — it happened most often.",
    options: valueOrder(categories.map((c) => ({ id: c.id, label: c.label })), round),
    correctOptionIds: [top.id],
    feedback: { correct: `Yes — ${top.label} is the mode; it has the tallest stack of dots.`, wrong: "The mode is the value that happened most — the tallest stack of dots." },
  };
}
// Judge how many modes a distribution has (one vs two).
export function modeCountTask(round: number, target: number): PracticeTask {
  const ctx = pick(MODE_CTX, round + 1);
  // One mode, two modes or no clear mode, in an order that does not simply alternate.
  const shape = pick(["one", "two", "one", "none", "two", "two", "one", "none"] as const, round);
  const bimodal = shape === "two";
  // Step the freq pool by the round so consecutive rounds land on distinct sets.
  const freq = shape === "two" ? pick(MODE_BI, Math.floor(round / 2)) : shape === "none" ? pick(MODE_NONE, Math.floor(round / 3)) : pick(MODE_SINGLE, Math.floor(round / 2));
  const categories = modeCats(freq, ctx.color);
  return {
    kind: "statisticaInference", target, display: "columns", categories,
    prompt: `${ctx.q}: how many modes does this data have?`,
    speakText: "Count how many values share the tallest stack of dots. One tallest is one mode; two equal tallest is two modes.",
    options: order([
      { id: "one", label: "One mode" },
      { id: "two", label: "Two modes" },
      { id: "none", label: "No clear mode" },
    ], round),
    correctOptionIds: [shape],
    feedback: { correct: bimodal ? "Yes — two values are equally the tallest, so there are two modes." : shape === "none" ? "Yes — every value is equally common, so no value is the mode." : "Yes — one value stands tallest, so there is one mode.", wrong: "Look for how many stacks of dots share the greatest height." },
  };
}

// Name the mode or modes (ST5-12): the child types every mode, one value or two, in any order.
// Both answer boxes are always shown, so the number of boxes never tells how many modes there are.
export function modeNameTask(round: number, target: number): PracticeTask {
  const ctx = pick(MODE_CTX, round + 2);
  const bimodal = pick([true, false, true, true, false], round);
  const freq = bimodal ? pick(MODE_BI, round) : pick(MODE_SINGLE, round);
  const categories = modeCats(freq, ctx.color);
  const top = Math.max(...freq);
  const modes = categories.filter((category) => category.count === top);
  const named = modes.map((mode) => mode.label).join(" and ");
  return {
    kind: "statisticaGraph", mode: "read", target, display: "columns", categories, allModes: true,
    prompt: `${ctx.q}: what is the MODE? If two values are equally most common, type both.`,
    speakText: "Find the tallest stack of dots. If two stacks are equally tallest, both values are modes.",
    options: categories.map((category) => ({ id: category.id, label: category.label })),
    correctOptionIds: modes.map((mode) => mode.id),
    hint: "Find every stack of dots that reaches the greatest height. Each of those values is a mode.",
    feedback: { correct: bimodal ? `Yes — ${named} are equally the most common, so both are modes.` : `Yes — ${named} has the tallest stack of dots, so it is the only mode.`, wrong: "Find every stack of dots that reaches the greatest height. Each of those values is a mode." },
  };
}

// ── W4 Line graphs: change over time (AC9M5ST02) ─────────────────────────────
type LineCtx = { y: string; unit: string; x: string[]; color: string; series: number[][] };
const LINE_CTX: LineCtx[] = [
  { y: "Temperature", unit: "°C", x: ["6am", "9am", "12pm", "3pm", "6pm"], color: C.red,
    series: [[12, 18, 24, 22, 15], [10, 15, 21, 25, 18], [14, 19, 28, 23, 16], [12, 18, 18, 22, 16]] },
  { y: "Visitors", unit: "people", x: ["9am", "10am", "11am", "12pm", "1pm"], color: C.indigo,
    series: [[10, 25, 40, 35, 20], [15, 30, 45, 50, 25], [20, 35, 30, 45, 15], [15, 30, 30, 45, 20]] },
  { y: "Rainfall", unit: "mm", x: ["Mon", "Tue", "Wed", "Thu", "Fri"], color: C.teal,
    series: [[5, 12, 20, 8, 3], [8, 4, 15, 22, 10], [12, 18, 6, 2, 14]] },
  { y: "Plant height", unit: "cm", x: ["Wk1", "Wk2", "Wk3", "Wk4", "Wk5"], color: C.green,
    series: [[2, 5, 9, 14, 20], [3, 6, 10, 13, 18], [1, 4, 8, 15, 22], [2, 6, 6, 11, 15]] },
  { y: "Website visits", unit: "visits", x: ["Jan", "Feb", "Mar", "Apr", "May"], color: C.pink,
    series: [[20, 35, 50, 45, 30], [40, 30, 25, 35, 20], [15, 25, 40, 30, 45]] },
  { y: "Temperature", unit: "°C", x: ["Mon", "Tue", "Wed", "Thu", "Fri"], color: C.amber,
    series: [[22, 25, 28, 24, 20], [18, 21, 16, 23, 26], [24, 22, 19, 25, 27], [20, 24, 24, 24, 18]] },
  // The last series in each context has a flat stretch, so "It stayed the same" is sometimes right (L5-9).
];
// Flatten every context's series into one pool so consecutive rounds land on
// distinct (context, data) pairs — nesting made the series index repeat.
const LINE_SERIES = LINE_CTX.flatMap((ctx) => ctx.series.map((values) => ({ ctx, values })));
// "When was it highest/lowest?" only uses series that rise and fall, so the answer is not always the
// first or last time (a plant that always grows would make it so).
const LINE_INFER_SERIES = LINE_SERIES.filter(({ values }) => values.some((v, i) => i > 0 && v > values[i - 1]!) && values.some((v, i) => i > 0 && v < values[i - 1]!));
function lineData(round: number, pool = LINE_SERIES): { ctx: LineCtx; points: Array<{ label: string; value: number }> } {
  const { ctx, values } = pick(pool, round);
  return { ctx, points: ctx.x.map((label, i) => ({ label, value: values[i]! })) };
}
const DAYS: Record<string, string> = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday" };
const MONTHS: Record<string, string> = { Jan: "January", Feb: "February", Mar: "March", Apr: "April", May: "May" };
/** A graph's short time label in full: "Tue" → "Tuesday", "Wk2" → "Week 2", "9am" → "9 am". */
function timeName(label: string): string {
  return DAYS[label] ?? MONTHS[label] ?? label.replace(/^Wk(\d+)$/, "Week $1").replace(/^(\d+)(am|pm)$/, "$1 $2");
}
/** The time with its preposition: "on Tuesday", "in Week 2", "in March", "at 9 am". */
function atTime(label: string): string {
  return `${DAYS[label] ? "on" : MONTHS[label] || /^Wk/.test(label) ? "in" : "at"} ${timeName(label)}`;
}
function lineNumOptions(correct: number, round: number, step: number): Array<{ id: string; label: string }> {
  const cands = [correct + step, correct - step, correct + 2 * step].filter((n) => n > 0 && n !== correct);
  const seen = new Set<number>();
  const wrongs = cands.filter((n) => (seen.has(n) ? false : (seen.add(n), true))).slice(0, 2);
  return order([correct, ...wrongs].map((n) => ({ id: `n${n}`, label: String(n) })), round);
}
function lineTask(mode: Extract<PracticeTask, { kind: "statisticaLineGraph" }>["mode"], ctx: LineCtx, points: Array<{ label: string; value: number }>, extra: Partial<PracticeTask> & { prompt: string; speakText: string; options: Array<{ id: string; label: string }>; correctOptionIds: string[]; feedback: { correct: string; wrong: string } }): PracticeTask {
  return {
    kind: "statisticaLineGraph", mode, target: 0, unit: ctx.unit, yLabel: ctx.y, color: ctx.color, points,
    ...extra,
  } as PracticeTask;
}
// Read one value off the line at a point in time.
export function lineReadTask(round: number, target: number): PracticeTask {
  const { ctx, points } = lineData(round);
  const i = round % points.length;
  const p = points[i]!;
  const step = ctx.unit === "°C" ? 2 : 5;
  return lineTask("read", ctx, points, {
    target,
    prompt: `${ctx.y}: what was the reading ${atTime(p.label)}?`,
    speakText: `Find ${timeName(p.label)} on the bottom, go up to the line, then across to the scale.`,
    options: lineNumOptions(p.value, round, step),
    correctOptionIds: [`n${p.value}`],
    feedback: { correct: `Yes — ${atTime(p.label)} it was ${p.value} ${ctx.unit}.`, wrong: `Go up from ${timeName(p.label)} to the line, then read across to the scale.` },
  });
}
// Describe the trend between two points — rose, fell or stayed the same.
export function lineTrendTask(round: number, target: number): PracticeTask {
  const { ctx, points } = lineData(round);
  const i = round % (points.length - 1);
  const a = points[i]!, b = points[i + 1]!;
  const dir = b.value > a.value ? "up" : b.value < a.value ? "down" : "same";
  return lineTask("trend", ctx, points, {
    target,
    prompt: `${ctx.y}: what happened between ${timeName(a.label)} and ${timeName(b.label)}?`,
    speakText: "Compare the two points. If the line goes up it rose, down it fell, flat it stayed the same.",
    options: order([
      { id: "up", label: "It went up" },
      { id: "down", label: "It went down" },
      { id: "same", label: "It stayed the same" },
    ], round),
    correctOptionIds: [dir],
    feedback: { correct: dir === "up" ? `Yes — it rose from ${a.value} to ${b.value}.` : dir === "down" ? `Yes — it fell from ${a.value} to ${b.value}.` : "Yes — it stayed the same.", wrong: `Compare ${timeName(a.label)} (${a.value}) with ${timeName(b.label)} (${b.value}).` },
  });
}
// How much did it change between two times? Typed, after plotting (L5-9: the guide teaches subtracting).
// The two times are next to each other or one apart, and a flat stretch changes by 0.
export function lineChangeTask(round: number, target: number): PracticeTask {
  const { ctx, points } = lineData(round + 5);
  const gap = 1 + (Math.floor(round / 3) % 2);
  const i = round % (points.length - gap);
  const a = points[i]!, b = points[i + gap]!;
  const change = Math.abs(b.value - a.value);
  const step = ctx.unit === "°C" ? 2 : 5;
  const words = b.value > a.value ? `rose from ${a.value} to ${b.value}` : b.value < a.value ? `fell from ${a.value} to ${b.value}` : `stayed at ${a.value}`;
  return lineTask("change", ctx, points, {
    target,
    prompt: `${ctx.y}: how much did it change from ${timeName(a.label)} to ${timeName(b.label)}?`,
    speakText: `Read the value at ${timeName(a.label)} and at ${timeName(b.label)}, then subtract the smaller from the larger.`,
    options: [change, change + step, Math.abs(change - step), a.value].filter((n, index, all) => all.indexOf(n) === index).map((n) => ({ id: `c${n}`, label: String(n) })),
    correctOptionIds: [`c${change}`],
    feedback: { correct: `Yes — it ${words}, a change of ${change} ${ctx.unit}.`, wrong: `It ${words}. Subtract: the change is ${change} ${ctx.unit}.` },
  });
}
// Infer when the value peaked or bottomed out.
export function lineInferTask(round: number, target: number): PracticeTask {
  const { ctx, points } = lineData(round, LINE_INFER_SERIES);
  const askHigh = round % 2 === 0;
  const idx = points.reduce((best, p, i) => (askHigh ? (p.value > points[best]!.value ? i : best) : (p.value < points[best]!.value ? i : best)), 0);
  const ans = points[idx]!;
  return lineTask("infer", ctx, points, {
    target,
    prompt: `${ctx.y}: when was the reading ${askHigh ? "HIGHEST" : "LOWEST"}?`,
    speakText: askHigh ? "Find the highest point on the line, then read the time below it." : "Find the lowest point on the line, then read the time below it.",
    // Times stay in their natural order, as on the graph's axis.
    options: points.map((p) => ({ id: p.label, label: timeName(p.label) })),
    correctOptionIds: [ans.label],
    feedback: { correct: `Yes — the ${askHigh ? "highest" : "lowest"} point (${ans.value} ${ctx.unit}) was ${atTime(ans.label)}.`, wrong: `Look for the ${askHigh ? "highest" : "lowest"} point on the line.` },
  });
}

// ── W5 Choosing displays: which display suits the data (AC9M5ST01) ───────────
type DisplayItem = { v: string; ex: string; best: "line" | "column" };
const DISPLAYS: DisplayItem[] = [
  { v: "Temperature every hour today", ex: "6am, 9am, 12pm, 3pm, 6pm", best: "line" },
  { v: "How a plant grew each week", ex: "Week 1 to Week 8", best: "line" },
  { v: "Website visits each month", ex: "Jan, Feb, Mar, Apr", best: "line" },
  { v: "A swimmer's time each race", ex: "Race 1 to Race 6", best: "line" },
  // Daily rainfall totals are usually a column graph, so the daily item is a reading taken each day (L5-11).
  { v: "Temperature at 9 am each day", ex: "Mon to Fri", best: "line" },
  { v: "Your height on each birthday", ex: "age 5, 6, 7, 8", best: "line" },
  { v: "Favourite sport of the class", ex: "Soccer, Netball, Cricket", best: "column" },
  { v: "Number of each type of pet", ex: "Dog, Cat, Fish, Bird", best: "column" },
  { v: "Votes for class captain", ex: "Ana, Ben, Chloe", best: "column" },
  { v: "Favourite ice-cream flavour", ex: "Vanilla, Choc, Mango", best: "column" },
  { v: "How students travel to school", ex: "Walk, Car, Bus, Bike", best: "column" },
  { v: "Books borrowed by genre", ex: "Fantasy, Sport, History", best: "column" },
];
export function displayChoiceTask(round: number, target: number): PracticeTask {
  const item = pick(DISPLAYS, round);
  const why = item.best === "line" ? "It changes over time, so a line graph shows the trend best." : "It compares separate groups, so a column graph compares them best.";
  return {
    kind: "statisticaClassify", target,
    prompt: "Which display best shows this data?",
    speakText: "Data that changes over time suits a line graph. Data that compares groups suits a column graph.",
    variable: item.v, examples: item.ex,
    options: order([
      { id: "line", label: "Line graph" },
      { id: "column", label: "Column graph" },
      { id: "picto", label: "Pictograph" },
    ], round),
    correctOptionIds: [item.best],
    feedback: { correct: `Yes — ${why}`, wrong: "Does the data change over time (line graph) or compare groups (column graph)?" },
  };
}

// ── W6 L3 Report: finish the finding from the results (L5-11) ──────────────
/** `question` names the survey in a sentence: "In our favourite sport survey". */
type FindingSurvey = { question: string; noun: string; results: Array<[string, number]> };
const FINDING_SURVEYS: FindingSurvey[] = [
  { question: "Favourite sport", noun: "students", results: [["Soccer", 9], ["Netball", 6], ["Cricket", 4], ["Swimming", 3]] },
  { question: "Travel to school", noun: "students", results: [["Walk", 5], ["Car", 11], ["Bus", 7], ["Bike", 2]] },
  { question: "Favourite fruit", noun: "students", results: [["Apple", 4], ["Banana", 6], ["Mango", 10], ["Grapes", 5]] },
  { question: "Pets at home", noun: "families", results: [["Dog", 8], ["Cat", 12], ["Fish", 3], ["None", 6]] },
];
const FINDING_COLOURS = [C.blue, C.amber, C.pink, C.teal];

export function reportFindingTask(round: number, target: number): PracticeTask {
  const survey = pick(FINDING_SURVEYS, round);
  const categories = survey.results.map(([label, count], index) => ({ id: `f${index}`, label, color: FINDING_COLOURS[index]!, count }));
  const [top, second] = [...categories].sort((a, b) => b.count - a.count) as [typeof categories[number], typeof categories[number]];
  return {
    kind: "statisticaInference", target, display: "columns", categories,
    prompt: `Finish the finding: "In our ${survey.question.toLowerCase()} survey, the most common answer was ..."`,
    speakText: "A finding says what the data shows, and no more. Find the tallest column and read its value.",
    options: order([
      { id: "right", label: `${top.label}, chosen by ${top.count} ${survey.noun}.` },
      { id: "second", label: `${second.label}, chosen by ${second.count} ${survey.noun}.` },
      { id: "count", label: `${top.label}, chosen by ${top.count + 2} ${survey.noun}.` },
      { id: "claim", label: `${top.label}, so every one of the ${survey.noun} chose ${top.label}.` },
    ], round),
    correctOptionIds: ["right"],
    feedback: {
      correct: `Yes — ${top.label} has the tallest column, ${top.count} ${survey.noun}. That is the finding.`,
      wrong: `Find the tallest column and read its value. A finding only says what the data shows: ${top.label}, ${top.count} ${survey.noun}.`,
    },
  };
}

type StudioDisplay = "line" | "column" | "table";
type StudioItem = {
  question: string;
  /** The reader's need, in words that never name a display or its parts (bars, rows, lines). */
  brief: string;
  labels: string[];
  values: number[];
  unit: string;
  best: StudioDisplay;
  title: string;
  /** A plausible title for different data: the wrong title in the design task. */
  wrongTitle: string;
  /** Labels are times in order. Only then is a line graph an accurate display. */
  ordered: boolean;
};

// Listed line, column, table in turn, so consecutive rounds cover all three displays.
const STUDIO_ITEMS: StudioItem[] = [
  { question: "How did the temperature change during the day?", brief: "The reader wants to see how the temperature rose and fell across the day.", labels: ["6am", "9am", "12pm", "3pm", "6pm"], values: [12, 17, 24, 22, 16], unit: "°C", best: "line", title: "Temperature through the day", wrongTitle: "Favourite sports of the class", ordered: true },
  { question: "Which class sport received the most votes?", brief: "The reader wants to see at a glance which sport got the most votes.", labels: ["Soccer", "Netball", "Cricket", "Tennis"], values: [12, 9, 6, 4], unit: "votes", best: "column", title: "Class votes for favourite sport", wrongTitle: "Rainfall this week", ordered: false },
  { question: "What was the exact rainfall on Wednesday?", brief: "The reader needs Wednesday's exact rainfall, without estimating from a scale.", labels: ["Mon", "Tue", "Wed", "Thu", "Fri"], values: [4, 9, 13, 7, 5], unit: "mm", best: "table", title: "Daily rainfall this week", wrongTitle: "Temperature through the day", ordered: true },
  { question: "How did the bean plant grow over five weeks?", brief: "The reader wants to follow the plant's growth from week to week.", labels: ["W1", "W2", "W3", "W4", "W5"], values: [3, 7, 11, 16, 22], unit: "cm", best: "line", title: "Bean plant growth by week", wrongTitle: "Pets owned by the class", ordered: true },
  { question: "Which type of pet is most common?", brief: "The reader wants to compare the pet types quickly.", labels: ["Dog", "Cat", "Fish", "Bird"], values: [11, 8, 5, 3], unit: "pets", best: "column", title: "Pets owned by the class", wrongTitle: "How students travel to school", ordered: false },
  { question: "Exactly how many books were borrowed from each genre?", brief: "The reader needs the exact number of books for each genre.", labels: ["Fantasy", "Sport", "History", "Science"], values: [18, 11, 7, 14], unit: "books", best: "table", title: "Library books borrowed by genre", wrongTitle: "Books read each month", ordered: false },
  { question: "How did website visits change from January to May?", brief: "The reader wants to see whether visits went up or down over the months.", labels: ["Jan", "Feb", "Mar", "Apr", "May"], values: [20, 28, 25, 39, 47], unit: "visits", best: "line", title: "Website visits from January to May", wrongTitle: "Favourite websites of the class", ordered: true },
  { question: "Which way of travelling to school is least common?", brief: "The reader wants to spot the least common way to travel, quickly.", labels: ["Walk", "Bike", "Bus", "Car"], values: [8, 4, 10, 13], unit: "students", best: "column", title: "How students travel to school", wrongTitle: "Distance from home to school", ordered: false },
  { question: "What exact time did each runner record?", brief: "The reader needs to copy each runner's exact time.", labels: ["Ari", "Bea", "Chen", "Dani"], values: [14, 12, 16, 13], unit: "sec", best: "table", title: "Runner times for the class race", wrongTitle: "Favourite running shoes", ordered: false },
  { question: "How did library visitors change through the week?", brief: "The reader wants to see whether visitor numbers rose or fell across the week.", labels: ["Mon", "Tue", "Wed", "Thu", "Fri"], values: [22, 30, 27, 35, 41], unit: "visitors", best: "line", title: "Library visitors this week", wrongTitle: "Favourite library books", ordered: true },
  { question: "Which fruit did the class choose most often?", brief: "The reader wants to see quickly which fruit was most popular.", labels: ["Apple", "Banana", "Mango", "Pear"], values: [9, 12, 6, 5], unit: "votes", best: "column", title: "Class votes for favourite fruit", wrongTitle: "Fruit prices this week", ordered: false },
  { question: "Exactly how many tickets did each class sell?", brief: "The reader needs each class's exact ticket total.", labels: ["5A", "5B", "5C", "5D"], values: [34, 28, 41, 25], unit: "tickets", best: "table", title: "Tickets sold by each class", wrongTitle: "Favourite class subjects", ordered: false },
  { question: "How did the puppy's mass change each month?", brief: "The reader wants to follow the puppy's growth month by month.", labels: ["Feb", "Mar", "Apr", "May", "Jun"], values: [3, 5, 8, 10, 12], unit: "kg", best: "line", title: "Puppy's mass each month", wrongTitle: "Pets owned by the class", ordered: true },
  { question: "Which colour of car passed the school most often?", brief: "The reader wants to compare how many cars of each colour passed.", labels: ["White", "Black", "Red", "Silver"], values: [14, 9, 5, 7], unit: "cars", best: "column", title: "Colours of cars passing the school", wrongTitle: "Car speeds this morning", ordered: false },
  { question: "What was the exact temperature at 3 pm?", brief: "The reader needs the exact temperature at one time, without estimating.", labels: ["9am", "12pm", "3pm", "6pm"], values: [16, 21, 24, 19], unit: "°C", best: "table", title: "Temperatures today", wrongTitle: "Rainfall today", ordered: true },
  { question: "How did the water in the tank change over the week?", brief: "The reader wants to see when the water level dropped and when it rose.", labels: ["Mon", "Tue", "Wed", "Thu", "Fri"], values: [80, 72, 65, 70, 58], unit: "L", best: "line", title: "Water tank level this week", wrongTitle: "Rainfall this year", ordered: true },
  { question: "Which school house has the most points?", brief: "The reader wants to see which house is ahead, at a glance.", labels: ["Gold", "Red", "Green", "Purple"], values: [45, 38, 52, 30], unit: "points", best: "column", title: "House points this term", wrongTitle: "Students in each class", ordered: false },
  { question: "What exact score did each team get?", brief: "The reader needs to copy each team's exact score.", labels: ["Kookaburras", "Wombats", "Possums", "Echidnas"], values: [18, 24, 15, 21], unit: "points", best: "table", title: "Team scores in the quiz", wrongTitle: "Team colours", ordered: false },
];
// Guide cards show all three displays, so they use data in time order, where a line is accurate too.
const ORDERED_STUDIO_ITEMS = STUDIO_ITEMS.filter((item) => item.ordered);
const REASONS: Record<StudioDisplay, string> = {
  line: "It makes change over time easy to follow.",
  column: "It makes category frequencies easy to compare.",
  table: "It makes exact values quick to find.",
};
/** A line joining separate categories is not an accurate display, so category data offers column and table only. */
const studioDisplays = (item: StudioItem): StudioDisplay[] => (item.ordered ? ["line", "column", "table"] : ["column", "table"]);

function studioData(item: StudioItem) {
  return { labels: item.labels, values: item.values, unit: item.unit };
}

export function displayMatchGuideTask(round: number, target: number): PracticeTask {
  const item = pick(ORDERED_STUDIO_ITEMS, round);
  return {
    kind: "statisticaDisplayStudio", mode: "guide", scene: "intro", target,
    prompt: "Choose a display that fits the job",
    speakText: "More than one display can show data accurately. Choose a line graph to show change over time, a column graph to compare categories, and a table to look up exact values.",
    question: "What does this display need to do?", purpose: "Several displays may be accurate. The display job tells us which feature matters most.",
    data: studioData(item), displayOptions: ["line", "column", "table"], correctDisplay: item.best,
    guideItems: [
      { title: "Line graph", body: "See change and trends over time.", display: "line" },
      { title: "Column graph", body: "Compare separate categories.", display: "column" },
      { title: "Table", body: "Look up exact values quickly.", display: "table" },
    ],
    feedback: { correct: "Ready to match questions to displays.", wrong: "Choose a display by thinking about what the reader needs to discover." },
  };
}

export function displayMatchStudioTask(round: number, target: number): PracticeTask {
  const item = pick(STUDIO_ITEMS, round);
  return {
    kind: "statisticaDisplayStudio", mode: "match", target,
    prompt: "Which display has the feature needed for this job?",
    speakText: `${item.question} The display job is: ${item.brief} Choose the display with that specific feature.`,
    question: item.question, purpose: item.brief, data: studioData(item),
    displayOptions: studioDisplays(item), correctDisplay: item.best,
    feedback: { correct: `Correct — the ${item.best} display has the feature needed for this job.`, wrong: "Several displays could be accurate. Look for the one feature this display job specifically needs." },
  };
}

export function displayCompareGuideTask(round: number, target: number): PracticeTask {
  const item = pick(ORDERED_STUDIO_ITEMS, round + 2);
  return {
    kind: "statisticaDisplayStudio", mode: "guide", scene: "intro", target,
    prompt: "Accurate displays can serve different purposes",
    speakText: "Two displays can both be accurate, but one may answer a particular question faster and more clearly. Compare what each display makes easy to notice.",
    question: item.question, purpose: "Compare each display with the specific job it needs to do.",
    data: studioData(item), displayOptions: ["line", "column", "table"], correctDisplay: item.best,
    guideItems: [
      { title: "Look", body: "What feature stands out first?", display: "column" },
      { title: "Ask", body: "What question must the display answer?", display: "table" },
      { title: "Decide", body: "Which view communicates it most clearly?", display: "line" },
    ],
    feedback: { correct: "Ready to compare displays.", wrong: "Compare each display against the question it needs to answer." },
  };
}

export function displayCompareStudioTask(round: number, target: number): PracticeTask {
  const item = pick(STUDIO_ITEMS, round + 1);
  const challenger: StudioDisplay = item.best === "table" ? "column" : "table";
  return {
    kind: "statisticaDisplayStudio", mode: "compare", target,
    prompt: "Which accurate display fits this job more directly?",
    speakText: `Both displays use the same accurate data. ${item.question} The display job is: ${item.brief} Choose the display with that requested feature.`,
    question: item.question, purpose: item.brief, data: studioData(item),
    displayOptions: round % 2 ? [challenger, item.best] : [item.best, challenger], correctDisplay: item.best,
    feedback: { correct: "Yes — both displays are accurate, but that one provides the feature needed for this job.", wrong: "Both displays may be accurate. Check whether the reader needs to see change over time, compare categories or find exact values." },
  };
}

export function displayDesignGuideTask(round: number, target: number): PracticeTask {
  const item = pick(ORDERED_STUDIO_ITEMS, round + 4);
  return {
    kind: "statisticaDisplayStudio", mode: "guide", scene: "intro", target,
    prompt: "Plan a display that communicates clearly",
    speakText: "A strong display uses the right format, a title that says what the data shows, clear labels and a reason connected to the investigation question.",
    question: item.question, purpose: "Build for the reader: fit the display job, label clearly and justify.",
    data: studioData(item), displayOptions: ["line", "column", "table"], correctDisplay: item.best,
    guideItems: [
      { title: "1. Choose", body: "Match the display to the purpose." },
      { title: "2. Label", body: "Use a specific title and clear units." },
      { title: "3. Justify", body: "Explain why the display helps the reader." },
    ],
    feedback: { correct: "Ready to design a display.", wrong: "Choose, label and justify every display." },
  };
}

export function displayDesignStudioTask(round: number, target: number): PracticeTask {
  const item = pick(STUDIO_ITEMS, round + 2);
  // The wrong reasons are the other displays' true reasons: plausible, but not this job's.
  const [otherA, otherB] = (["line", "column", "table"] as const).filter((display) => display !== item.best);
  return {
    kind: "statisticaDisplayStudio", mode: "design", target,
    prompt: "Design the clearest display",
    speakText: `${item.question} The display job is: ${item.brief} Choose the display with that feature, then select a precise title and justification.`,
    question: item.question, purpose: item.brief, data: studioData(item),
    displayOptions: studioDisplays(item), correctDisplay: item.best,
    titleOptions: order([
      { id: "clear", label: item.title },
      { id: "vague", label: "Our data" },
      { id: "wrong", label: item.wrongTitle },
    ], round),
    correctTitleId: "clear",
    reasonOptions: order([
      { id: "purpose", label: REASONS[item.best] },
      { id: "other-a", label: REASONS[otherA!] },
      { id: "other-b", label: REASONS[otherB!] },
    ], round + 1),
    correctReasonId: "purpose",
    feedback: { correct: "Strong design — the display, title and justification all serve the investigation question.", wrong: "Check all three decisions: display purpose, specific title and evidence-based justification." },
  };
}

// ── Lesson map (18 lessons, 6 weeks) ─────────────────────────────────────────
const WEEK1_GENS: Record<string, [Gen, Gen, Gen, Gen]> = {
  // Teaching, fast recognition, reasoning/ordering, then application.
  "y5-statistics-w1-l1": [nominalTeachingTask, nominalResponseTask, nominalSortTask, nominalCategoryDesignTask],
  // The reason slot takes turns with a numbered rating, so the child meets ordinal data written as numbers.
  "y5-statistics-w1-l2": [ordinalTeachingTask, ordinalOrderTask, (round, target) => (round % 2 ? ordinalRatingTask(round, target) : ordinalReasonTask(round, target)), ordinalScaleFixTask],
  "y5-statistics-w1-l3": [discreteTeachingTask, discreteQuestionTask, discreteValidResponseTask, dataTypeSortTask],
};

const FOCUSED_GENS: Record<string, [Gen, Gen, Gen, Gen]> = {
  ...WEEK1_GENS,
  "y5-statistics-w2-l1": [mixedErrorTeachingTask, spotErrorTask, errorReasonTask, cleanErrorTask],
  "y5-statistics-w3-l1": [modeIntroductionTask, modeReadTaskL5, modeFromListTypedTask, modeReadTaskL5],
  "y5-statistics-w5-l1": [displayMatchGuideTask, displayMatchStudioTask, displayMatchStudioTask, displayMatchStudioTask],
  "y5-statistics-w5-l2": [displayCompareGuideTask, displayCompareStudioTask, displayCompareStudioTask, displayCompareStudioTask],
  "y5-statistics-w5-l3": [displayDesignGuideTask, displayDesignStudioTask, displayDesignStudioTask, displayDesignStudioTask],
};

const LESSON_GENS: Record<string, [Gen, Gen, Gen]> = {
  // W2 Valid Data — L2 checks and explains errors; L3 cleans them, then checks and explains.
  "y5-statistics-w2-l2": [spotErrorTask, errorReasonTask, spotErrorTask],
  "y5-statistics-w2-l3": [cleanErrorTask, spotErrorTask, errorReasonTask],
  // W3 Mode & Shape — find the mode, more than one mode, describe the shape
  "y5-statistics-w3-l2": [modeCountTask, modeNameTask, shapeSpreadTask],
  "y5-statistics-w3-l3": [shapeConcentratedTask, shapeSpreadTask, modeReadTaskL5],
  // W4 Line Graphs — read, change over time, make inferences (Year-5 star)
  "y5-statistics-w4-l1": [lineReadTask, lineReadTask, lineTrendTask],
  // L2 asks how much it changed (typed); L3 mixes readings with changes. Flat stretches make "stayed the same" real.
  "y5-statistics-w4-l2": [lineTrendTask, lineReadTask, lineChangeTask],
  "y5-statistics-w4-l3": [lineInferTask, lineTrendTask, (round, target) => (round % 2 ? lineChangeTask((round - 1) / 2, target) : lineReadTask(round, target))],
  // W6 Investigation — L1 & L2 run the full investigation; L3 reviews, and finishes a finding from results
  "y5-statistics-w6-l1": [investigationTask, investigationTask, investigationTask],
  "y5-statistics-w6-l2": [investigationTask, investigationTask, investigationTask],
  "y5-statistics-w6-l3": [lineReadTask, modeReadTaskL5, (round, target) => (round % 2 ? reportFindingTask((round - 1) / 2, target) : displayChoiceTask(round, target))],
};

function focusedTaskSet(gens: [Gen, Gen, Gen, Gen], seed: number): RealmLessonTaskSet {
  let t = 10;
  const rounds = [seed + 3, seed + 7, seed + 11];
  return {
    teaching: () => gens[0](seed, ++t),
    activities: [
      () => gens[1](rounds[0]++, ++t),
      () => gens[2](rounds[1]++, ++t),
      () => gens[3](rounds[2]++, ++t),
    ],
  };
}

// Activity rounds start past the teaching round (seed), and are 7 apart, so a generator used in
// two slots does not replay the other slot's questions within a lesson.
function taskSet(gens: [Gen, Gen, Gen], seed: number): RealmLessonTaskSet {
  let t = 10;
  const rounds = [seed + 3, seed + 10, seed + 17];
  return {
    teaching: () => gens[0](seed, ++t),
    activities: [
      () => gens[0](rounds[0]++, ++t),
      () => gens[1](rounds[1]++, ++t),
      () => gens[2](rounds[2]++, ++t),
    ],
  };
}

export function getStatisticaLevel5TaskSet(lessonId: string): RealmLessonTaskSet | null {
  const m = /-w(\d+)-l(\d+)$/.exec(lessonId);
  const week = m ? Number(m[1]) : 1;
  const lesson = m ? Number(m[2]) : 1;
  const seed = (week - 1) * 2 + (lesson - 1);
  const focusedGens = FOCUSED_GENS[lessonId];
  if (focusedGens) return focusedTaskSet(focusedGens, seed);
  const gens = LESSON_GENS[lessonId];
  if (!gens) return null;
  return taskSet(gens, seed);
}

export const STATISTICA_LEVEL5_LESSON_IDS = [...Object.keys(FOCUSED_GENS), ...Object.keys(LESSON_GENS)];

// Weekly quiz: each lesson's five questions come from that lesson's own practice generators
// (not its teaching card), on rounds past the lesson's opening rounds. A round that would
// repeat an earlier question in the same quiz moves on to the next round.
// Two questions on the same data set (one error list, one display scenario) count as a repeat,
// even when the entries are listed in a different order or a different question is asked of it.
function quizSourceKey(task: PracticeTask): string {
  if (task.kind === "statisticaClassify" && SPOT_RULES.has(task.examples)) return `spot:${task.examples}`;
  if (task.kind === "statisticaDisplayStudio") return `studio:${task.question}`;
  return JSON.stringify({ ...task, target: 0 });
}

/** The weekly quiz gives no help: a lesson task's hint-bar method line is left off. */
function withoutLessonHint(task: PracticeTask): PracticeTask {
  if (!("hint" in task)) return task;
  const { hint: _hint, ...rest } = task as PracticeTask & { hint?: string };
  void _hint;
  return rest as PracticeTask;
}

/** A week's quiz for one attempt: each attempt draws its own rounds, and attempt 0 is the fixed quiz. */
export function buildStatisticaLevel5WeeklyQuiz(week: number, attempt = 0): PracticeTask[] {
  if (!Number.isInteger(week) || week < 1 || week > 5) throw new Error(`[StatisticaLevel5Quiz] No weekly quiz for Week ${week}.`);
  const seen = new Set<string>();
  return [1, 2, 3].flatMap((lesson) => {
    const id = `y5-statistics-w${week}-l${lesson}`;
    const focused = FOCUSED_GENS[id];
    const gens = focused ? focused.slice(1) : LESSON_GENS[id]!;
    return Array.from({ length: 5 }, (_, variant) => {
      const target = (lesson - 1) * 5 + variant + 1;
      const gen = gens[variant % gens.length]!;
      let round = 40 + week * 11 + lesson * 5 + variant + quizAttemptRound(attempt);
      let task = withoutLessonHint(gen(round, target));
      while (seen.has(quizSourceKey(task))) task = withoutLessonHint(gen((round += 1), target));
      seen.add(quizSourceKey(task));
      return task;
    });
  });
}
