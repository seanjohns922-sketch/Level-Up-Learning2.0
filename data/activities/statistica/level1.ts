import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";
import { choiceSlot } from "@/lib/choice-order";
import { quizAttemptRound } from "@/lib/weekly-quiz-contract";

// ── Statistica Level 1 (Year 1) — playable activities on the blueprint ───────
// Covers AC9M1ST01 (acquire & record data) and AC9M1ST02 (represent categorical
// data with one-to-one displays and picture graphs, compare frequencies, discuss).
// Three task kinds carry the level: statisticaSort, statisticaTally, statisticaGraph.

type Cat = { id: string; label: string; color: string };

const C = { red: "#ef4444", amber: "#f59e0b", orange: "#fb923c", blue: "#3b82f6", green: "#22c55e", purple: "#a855f7", teal: "#14b8a6", pink: "#ec4899" };

// Survey topics for tally / graph tasks (favourite X, weather, travel…).
type Survey = { id: string; title: string; question: string; unit: string; cats: Cat[] };
const SURVEYS: Survey[] = [
  { id: "fruit", title: "Favourite Fruit", question: "What is your favourite fruit?", unit: "children", cats: [{ id: "apple", label: "Apple", color: C.red }, { id: "banana", label: "Banana", color: C.amber }, { id: "orange", label: "Orange", color: C.orange }] },
  { id: "pet", title: "Favourite Pet", question: "What is your favourite pet?", unit: "children", cats: [{ id: "dog", label: "Dog", color: C.orange }, { id: "cat", label: "Cat", color: C.purple }, { id: "fish", label: "Fish", color: C.blue }] },
  { id: "colour", title: "Favourite Colour", question: "What is your favourite colour?", unit: "children", cats: [{ id: "red", label: "Red", color: C.red }, { id: "blue", label: "Blue", color: C.blue }, { id: "green", label: "Green", color: C.green }] },
  { id: "weather", title: "Our Weather", question: "What was the weather each day?", unit: "days", cats: [{ id: "sunny", label: "Sunny", color: C.amber }, { id: "cloudy", label: "Cloudy", color: C.teal }, { id: "rainy", label: "Rainy", color: C.blue }] },
  { id: "sport", title: "Favourite Sport", question: "What is your favourite sport?", unit: "children", cats: [{ id: "soccer", label: "Soccer", color: C.green }, { id: "swim", label: "Swimming", color: C.blue }, { id: "run", label: "Running", color: C.pink }] },
  { id: "travel", title: "Getting to School", question: "How do you get to school?", unit: "children", cats: [{ id: "car", label: "Car", color: C.red }, { id: "bus", label: "Bus", color: C.amber }, { id: "walk", label: "Walk", color: C.green }] },
];

// Sorting topics (each item clearly belongs to one category).
type SortSet = { id: string; prompt: string; cats: Cat[]; items: Array<{ label: string; category: string }> };
// Items are interleaved by category so any prefix stays balanced: the first 6
// give 2-per-group (easy) and the full 10 give 4/3/3 (hard).
const SORT_SETS: SortSet[] = [
  { id: "animals", prompt: "Sort each animal into its group.", cats: [{ id: "pet", label: "Pets", color: C.orange }, { id: "farm", label: "Farm", color: C.green }, { id: "wild", label: "Wild", color: C.purple }], items: [{ label: "Dog", category: "pet" }, { label: "Cow", category: "farm" }, { label: "Lion", category: "wild" }, { label: "Cat", category: "pet" }, { label: "Sheep", category: "farm" }, { label: "Zebra", category: "wild" }, { label: "Rabbit", category: "pet" }, { label: "Horse", category: "farm" }, { label: "Tiger", category: "wild" }, { label: "Hamster", category: "pet" }] },
  { id: "food", prompt: "Sort each one: fruit, vegetable or drink?", cats: [{ id: "fruit", label: "Fruit", color: C.red }, { id: "veg", label: "Vegetable", color: C.green }, { id: "drink", label: "Drink", color: C.blue }], items: [{ label: "Apple", category: "fruit" }, { label: "Carrot", category: "veg" }, { label: "Milk", category: "drink" }, { label: "Banana", category: "fruit" }, { label: "Peas", category: "veg" }, { label: "Juice", category: "drink" }, { label: "Grapes", category: "fruit" }, { label: "Corn", category: "veg" }, { label: "Water", category: "drink" }, { label: "Pear", category: "fruit" }] },
  { id: "things", prompt: "Sort each thing into its group.", cats: [{ id: "toy", label: "Toys", color: C.pink }, { id: "clothes", label: "Clothes", color: C.teal }, { id: "food", label: "Food", color: C.amber }], items: [{ label: "Ball", category: "toy" }, { label: "Hat", category: "clothes" }, { label: "Bread", category: "food" }, { label: "Teddy", category: "toy" }, { label: "Sock", category: "clothes" }, { label: "Cheese", category: "food" }, { label: "Kite", category: "toy" }, { label: "Shoe", category: "clothes" }, { label: "Egg", category: "food" }, { label: "Blocks", category: "toy" }] },
  { id: "transport", prompt: "Sort each vehicle by where it travels.", cats: [{ id: "land", label: "Land", color: C.green }, { id: "water", label: "Water", color: C.blue }, { id: "air", label: "Air", color: C.purple }], items: [{ label: "Car", category: "land" }, { label: "Boat", category: "water" }, { label: "Plane", category: "air" }, { label: "Bus", category: "land" }, { label: "Ferry", category: "water" }, { label: "Helicopter", category: "air" }, { label: "Bike", category: "land" }, { label: "Canoe", category: "water" }, { label: "Glider", category: "air" }, { label: "Train", category: "land" }] },
  { id: "rooms", prompt: "Sort each object into the room where it belongs.", cats: [{ id: "kitchen", label: "Kitchen", color: C.amber }, { id: "bedroom", label: "Bedroom", color: C.purple }, { id: "bathroom", label: "Bathroom", color: C.blue }], items: [{ label: "Spoon", category: "kitchen" }, { label: "Pillow", category: "bedroom" }, { label: "Soap", category: "bathroom" }, { label: "Plate", category: "kitchen" }, { label: "Bed", category: "bedroom" }, { label: "Toothbrush", category: "bathroom" }, { label: "Pot", category: "kitchen" }, { label: "Blanket", category: "bedroom" }, { label: "Shampoo", category: "bathroom" }, { label: "Cup", category: "kitchen" }] },
  { id: "garden", prompt: "Sort each garden item into its group.", cats: [{ id: "flower", label: "Flowers", color: C.pink }, { id: "insect", label: "Insects", color: C.orange }, { id: "tool", label: "Tools", color: C.green }], items: [{ label: "Rose", category: "flower" }, { label: "Bee", category: "insect" }, { label: "Spade", category: "tool" }, { label: "Daisy", category: "flower" }, { label: "Ant", category: "insect" }, { label: "Rake", category: "tool" }, { label: "Tulip", category: "flower" }, { label: "Butterfly", category: "insect" }, { label: "Trowel", category: "tool" }, { label: "Sunflower", category: "flower" }] },
];

const pick = <T,>(arr: T[], i: number) => arr[((i % arr.length) + arr.length) % arr.length]!;
const order = <T,>(items: T[], round: number) => (round % 2 ? [...items].reverse() : items);

type CountPool = readonly number[];

// Picture graphs stay small enough to count one to one, and below Level 2's (L1-12, 30 Dec):
// Weeks 1-3 2 to 6, Week 4 5 to 9, Week 5 6 to 10.
const BASE_COUNTS = [2, 3, 4, 5, 6] as const;
const WEEK_4_COUNTS = [5, 6, 7, 8, 9] as const;
const WEEK_5_COUNTS = [6, 7, 8, 9, 10] as const;

// Distinct one-to-one frequencies from the requested lesson range. Repeated
// attempts cycle ordered combinations while preserving the lesson's demand.
function countsFor(round: number, forceTie = false, values: CountPool = BASE_COUNTS): number[] {
  const combinations = values.length * (values.length - 1) * (values.length - 2);
  let index = ((round % combinations) + combinations) % combinations;
  const firstIndex = index % values.length;
  const first = values[firstIndex]!;
  index = Math.floor(index / values.length);
  const afterFirst = values.filter((value) => value !== first);
  const secondIndex = index % afterFirst.length;
  const second = afterFirst[secondIndex]!;
  index = Math.floor(index / afterFirst.length);
  const afterSecond = afterFirst.filter((value) => value !== second);
  const third = afterSecond[index % afterSecond.length]!;
  return forceTie ? [first, first, third] : [first, second, third];
}

function tallyCountFor(round: number): number {
  return pick([15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25], round);
}

const numOptions = (correct: number, round: number) => {
  const set = new Set<number>([correct]);
  let d = 1;
  while (set.size < 3) { set.add(Math.max(1, correct + (d % 2 ? d : -d))); d += 1; }
  return order([...set].map((n) => ({ id: `n${n}`, label: String(n) })), round);
};

// ── Task generators ─────────────────────────────────────────────────────────
// Collect the data: put each answer on the picture graph, then answer a
// question about the counts. Built from a survey so the counts vary by round.
function makeCollectTask(round: number, target: number, ask: "most" | "fewest"): PracticeTask {
  const { survey, categories } = surveyCats(round);
  const items = categories.flatMap((c, ci) => Array.from({ length: c.count }, (_, k) => ({ id: `c${ci}_${k}`, label: c.label, category: c.id })));
  const sorted = [...categories].sort((a, b) => b.count - a.count);
  const answer = ask === "most" ? sorted[0]! : sorted[sorted.length - 1]!;
  return {
    kind: "statisticaCollect", target,
    prompt: `Collect the data — put each answer on the picture graph. ${survey.question}`,
    speakText: "Collecting data means gathering and counting every answer. Drag each answer up into its column, or tap it, then read the graph.",
    items, categories: categories.map(({ id, label, color }) => ({ id, label, color })),
    question: ask === "most" ? "Which did you count the MOST of?" : "Which did you count the FEWEST of?",
    correctOptionIds: [answer.id],
    feedback: { correct: `Yes — you counted the ${ask} ${answer.label}.`, wrong: `Look at the picture graph — which column is the ${ask === "most" ? "tallest" : "shortest"}?` },
  };
}
export function collectTask(round: number, target: number): PracticeTask {
  return makeCollectTask(round, target, round % 2 === 0 ? "most" : "fewest");
}

function makeSortTask(round: number, target: number, size: number): PracticeTask {
  const set = pick(SORT_SETS, round);
  // Any run of 6 cards from the interleaved list has 2 per group, so later rounds of the same set
  // start further along and show different cards.
  const start = size >= set.items.length ? 0 : Math.floor(round / SORT_SETS.length) % (set.items.length - size + 1);
  const items = set.items.slice(start, start + size).map((it, i) => ({ id: `i${i}`, label: it.label, category: it.category }));
  const hard = size >= 10;
  return {
    kind: "statisticaSort", target, prompt: hard ? `${set.prompt} There are ${items.length} to sort!` : set.prompt,
    speakText: "Data can be sorted into groups called categories. Tap a card, then tap the group it belongs to.",
    items, categories: set.cats,
    feedback: { correct: "Sorted! Every card is in the right group.", wrong: "The cards marked with a red cross are in the wrong group — each one belongs in a different group." },
  };
}

// Easy sort (6 cards, 2 per group) — the default for intro lessons.
export function sortTask(round: number, target: number): PracticeTask {
  return makeSortTask(round, target, 6);
}

// Harder sort (all 10 cards, uneven groups) — for a step-up sorting lesson.
export function sortTaskHard(round: number, target: number): PracticeTask {
  return makeSortTask(round, target, 10);
}

// Record data with tally marks: the answers are shown as pictures, and the child tallies one of them
// (one mark per picture, every fifth across the bundle) without a running number to copy.
export function tallyRecordTask(round: number, target: number): PracticeTask {
  const survey = pick(SURVEYS, round);
  const cat = pick(survey.cats, round + 1);
  const count = pick([6, 7, 8, 9, 10, 11, 12], round);
  const others = survey.cats.filter((other) => other.id !== cat.id);
  const groups = [
    { cat, n: count },
    { cat: others[0]!, n: 2 + (round % 4) },
    { cat: others[1]!, n: 3 + ((round + 2) % 3) },
  ];
  const observations = interleaveObservations(groups, round);
  const plural = isDays(survey) ? `${cat.label} days` : `answers for ${cat.label}`;
  return {
    kind: "statisticaTally", mode: "record", target, count, label: cat.label.toLowerCase(), observations,
    prompt: `${survey.question} Make a tally of the ${plural}.`,
    speakText: `Look at each picture. Make one tally mark for each ${cat.label}. Every fifth mark goes across the bundle.`,
    feedback: { correct: "Great tally — you recorded the data.", wrong: `There are ${count} ${cat.label} pictures: one mark each, crossing every fifth.` },
  };
}

/** The answers in the order they came in: categories mixed, the same for a given round. */
function interleaveObservations(groups: Array<{ cat: Cat; n: number }>, round: number) {
  const left = groups.map((group) => group.n);
  const total = left.reduce((a, b) => a + b, 0);
  const out: Array<{ label: string; color: string }> = [];
  for (let step = 0; out.length < total; step += 1) {
    const at = (step * 2 + round) % groups.length;
    const pickAt = left[at]! > 0 ? at : left.findIndex((n) => n > 0);
    left[pickAt]! -= 1;
    out.push({ label: groups[pickAt]!.cat.label, color: groups[pickAt]!.cat.color });
  }
  return out;
}

// L1-14 "Lists" (AC9M1ST01): the answers written down one after another, as a list. The child counts
// one answer in the list and types how many.
export function listCountTask(round: number, target: number): PracticeTask {
  const survey = pick(SURVEYS, round + 2);
  const cat = pick(survey.cats, round);
  const others = survey.cats.filter((other) => other.id !== cat.id);
  const count = pick([3, 4, 5, 6, 7], round);
  const observations = interleaveObservations([{ cat, n: count }, { cat: others[0]!, n: 2 + (round % 3) }, { cat: others[1]!, n: 1 + ((round + 1) % 3) }], round);
  const ask = isDays(survey) ? `How many days were ${cat.label}?` : `How many said ${cat.label.toLowerCase()}?`;
  return {
    kind: "statisticaTally", mode: "list", target, count, label: cat.label.toLowerCase(), observations,
    prompt: `Here is a list of answers. ${ask}`,
    speakText: `${survey.question} Here is the list of answers. Count the ${cat.label} answers in the list.`,
    feedback: { correct: `Yes. The list has ${count} ${cat.label}.`, wrong: `Point to each answer in the list and count only ${cat.label}. There are ${count}.` },
  };
}

export function tallyReadTask(round: number, target: number): PracticeTask {
  const count = tallyCountFor(round + 4);
  return {
    kind: "statisticaTally", mode: "read", target, count, label: "votes",
    prompt: "How many does this tally show?",
    speakText: "Count the tally in fives, then add on the extra marks.",
    options: numOptions(count, round), correctOptionIds: [`n${count}`],
    feedback: { correct: "Right — count the fives, then the extras.", wrong: "Count each bundle as five, then add the leftover marks." },
  };
}

// Weather is recorded, not chosen: "How many days were Sunny?", never "How many chose Sunny?".
const isDays = (survey: Survey) => survey.unit === "days";
const howMany = (survey: Survey, label: string) => (isDays(survey) ? `How many days were ${label}?` : `How many chose ${label}?`);
const moreOf = (survey: Survey, label: string) => (isDays(survey) ? `More days were ${label}` : `More chose ${label}`);
const tallies = (survey: Survey) => (isDays(survey) ? "days" : "votes");

function surveyCats(round: number, forceTie = false, countPool: CountPool = BASE_COUNTS) {
  const survey = pick(SURVEYS, round);
  const counts = countsFor(round, forceTie, countPool);
  const categories = survey.cats.map((c, i) => ({ ...c, count: counts[i]! }));
  return { survey, categories };
}

function makeTapGraphTask(round: number, target: number, display: "objects" | "pictures", countPool: CountPool = BASE_COUNTS): PracticeTask {
  const { survey, categories } = surveyCats(round + 2, false, countPool);
  const ask = round % 2 === 0 ? "most" : "fewest";
  const ordered = [...categories].sort((a, b) => ask === "most" ? b.count - a.count : a.count - b.count);
  const answer = ordered[0]!;
  return {
    kind: "statisticaTapGraph", target, ask,
    title: survey.title,
    display,
    categories,
    correctCategoryId: answer.id,
    prompt: `Tap the column with the ${ask === "most" ? "MOST" : "FEWEST"} ${survey.unit}.`,
    speakText: `Read the display. Tap the ${ask === "most" ? "tallest" : "shortest"} column, then check your answer.`,
    feedback: { correct: `Yes — ${answer.label} has the ${ask}.`, wrong: `Compare the column heights and find the ${ask === "most" ? "tallest" : "shortest"}.` },
  };
}

export function tapGraphTask(round: number, target: number): PracticeTask {
  return makeTapGraphTask(round, target, round % 3 === 0 ? "objects" : "pictures");
}

export function tapObjectGraphTask(round: number, target: number): PracticeTask {
  return makeTapGraphTask(round, target, "objects");
}

export function tapPictureGraphTask(round: number, target: number): PracticeTask {
  return makeTapGraphTask(round, target, "pictures");
}

function makeRankTask(round: number, target: number, countPool: CountPool = BASE_COUNTS): PracticeTask {
  const { survey, categories } = surveyCats(round + 3, false, countPool);
  const direction = round % 2 === 0 ? "most-to-least" : "least-to-most";
  const correctOrderIds = [...categories]
    .sort((a, b) => direction === "most-to-least" ? b.count - a.count : a.count - b.count)
    .map((category) => category.id);
  return {
    kind: "statisticaRank", target, direction, categories, correctOrderIds, title: survey.title,
    prompt: direction === "most-to-least" ? "Rank the categories from MOST to LEAST." : "Rank the categories from LEAST to MOST.",
    speakText: "Compare all three columns. Tap the category names in the requested order. You can remove one and change your order before checking.",
    feedback: { correct: "Correct — your ranking follows the data from one end to the other.", wrong: "Compare the column heights, starting with the first rank slot." },
  };
}

export function rankTask(round: number, target: number): PracticeTask {
  return makeRankTask(round, target);
}

function makeGapTask(round: number, target: number, countPool: CountPool = BASE_COUNTS): PracticeTask {
  const { survey, categories } = surveyCats(round + 1, false, countPool);
  const pair = categories.slice(0, 2);
  const larger = pair[0]!.count > pair[1]!.count ? pair[0]! : pair[1]!;
  const difference = Math.abs(pair[0]!.count - pair[1]!.count);
  return {
    kind: "statisticaGap", target, categories: pair, title: survey.title,
    largerCategoryId: larger.id, difference,
    prompt: `${isDays(survey) ? `How many MORE days were ${larger.label}` : `How many MORE chose ${larger.label}`}?`,
    speakText: "The two columns are lined up. Count the pictures that have no partner, then type how many more.",
    feedback: { correct: `Right — there are ${difference} more ${larger.label} ${tallies(survey)}.`, wrong: "Only count the marks that do not have a matching mark in the other column." },
  };
}

export function gapTask(round: number, target: number): PracticeTask {
  return makeGapTask(round, target);
}

function makeTableFrequencyTask(round: number, target: number, countPool: CountPool = BASE_COUNTS): PracticeTask {
  const { survey, categories } = surveyCats(round + 4, false, countPool);
  const row = pick(categories, round + 1);
  return {
    kind: "statisticaTable", mode: "count", target, rows: categories,
    answerCount: row.count,
    prompt: `Use the table. ${howMany(survey, row.label)}`,
    speakText: `${survey.question} Find the ${row.label} row and enter its frequency.`,
    feedback: { correct: `Correct — the table shows ${row.count} for ${row.label}.`, wrong: `Find ${row.label} in the first column, then read the number beside it.` },
  };
}

export function tableFrequencyTask(round: number, target: number): PracticeTask {
  return makeTableFrequencyTask(round, target);
}

function makeTableSelectTask(round: number, target: number, countPool: CountPool = BASE_COUNTS): PracticeTask {
  const { survey, categories } = surveyCats(round + 5, false, countPool);
  const askMost = round % 2 === 0;
  const answer = [...categories].sort((a, b) => askMost ? b.count - a.count : a.count - b.count)[0]!;
  return {
    kind: "statisticaTable", mode: "select", target, rows: categories,
    correctRowId: answer.id,
    prompt: `Use the table. Select the row with the ${askMost ? "MOST" : "FEWEST"}.`,
    speakText: `${survey.question} Compare the frequencies in the table and tap the row with the ${askMost ? "largest" : "smallest"} number.`,
    feedback: { correct: `Yes — ${answer.label} has the ${askMost ? "largest" : "smallest"} frequency.`, wrong: `Compare the numbers in the frequency column and choose the ${askMost ? "largest" : "smallest"}.` },
  };
}

export function tableSelectTask(round: number, target: number): PracticeTask {
  return makeTableSelectTask(round, target);
}

export function buildTask(round: number, target: number, display: "objects" | "pictures"): PracticeTask {
  const { survey, categories } = surveyCats(round);
  return {
    kind: "statisticaGraph", mode: "build", target, display, categories, title: survey.title,
    prompt: `${display === "objects" ? "Build the display: one object" : "Build the picture graph: one picture"} for each ${isDays(survey) ? "day" : "vote"}.`,
    speakText: `${survey.question} Add one ${display === "objects" ? "object" : "picture"} for every ${isDays(survey) ? "day" : "vote"} so each column matches its number.`,
    feedback: { correct: "Your display matches the data exactly.", wrong: `Check each column — one symbol stands for one ${isDays(survey) ? "day" : "vote"}.` },
  };
}

function makeReadGraphTask(round: number, target: number, display: "objects" | "pictures"): PracticeTask {
  const { survey, categories } = surveyCats(round + 1);
  const askMost = round % 2 === 0;
  const sorted = [...categories].sort((a, b) => b.count - a.count);
  const answer = askMost ? sorted[0]! : sorted[sorted.length - 1]!;
  const options = order(categories.map((c) => ({ id: c.id, label: c.label })), round);
  return {
    kind: "statisticaGraph", mode: "read", target, display, categories, title: survey.title,
    prompt: askMost ? `Which had the MOST ${tallies(survey)}?` : `Which had the FEWEST ${tallies(survey)}?`,
    speakText: `${survey.question} Read the picture graph and find the ${askMost ? "tallest" : "shortest"} column.`,
    options, correctOptionIds: [answer.id],
    feedback: { correct: `Yes — ${answer.label} is the ${askMost ? "tallest" : "shortest"}.`, wrong: `Compare the columns and find the ${askMost ? "tallest" : "shortest"} one.` },
  };
}


export function readGraphTask(round: number, target: number): PracticeTask {
  return makeReadGraphTask(round, target, "pictures");
}

export function readObjectGraphTask(round: number, target: number): PracticeTask {
  return makeReadGraphTask(round, target, "objects");
}

function makeFrequencyTask(round: number, target: number, display: "objects" | "pictures", countPool: CountPool = BASE_COUNTS): PracticeTask {
  const { survey, categories } = surveyCats(round + 3, false, countPool);
  const cat = pick(categories, round);
  return {
    kind: "statisticaGraph", mode: "read", target, display, categories, title: survey.title,
    prompt: howMany(survey, cat.label),
    speakText: `${survey.question} Count the pictures in the ${cat.label} column.`,
    options: numOptions(cat.count, round), correctOptionIds: [`n${cat.count}`],
    feedback: { correct: `Right — ${cat.count} ${isDays(survey) ? `days were ${cat.label}` : `chose ${cat.label}`}.`, wrong: `Count the pictures in the ${cat.label} column.` },
  };
}


export function frequencyTask(round: number, target: number): PracticeTask {
  return makeFrequencyTask(round, target, "pictures");
}

export function objectFrequencyTask(round: number, target: number): PracticeTask {
  return makeFrequencyTask(round, target, "objects");
}

function makeCompareTask(round: number, target: number, countPool: CountPool = BASE_COUNTS): PracticeTask {
  const forceTie = round % 3 === 2;
  const { survey, categories } = surveyCats(round + 2, forceTie, countPool);
  const a = categories[0]!, b = categories[1]!;
  const correct = a.count > b.count ? "a" : a.count < b.count ? "b" : "eq";
  const options = order([
    { id: "a", label: moreOf(survey, a.label) },
    { id: "b", label: moreOf(survey, b.label) },
    { id: "eq", label: "They are equal" },
  ], round);
  return {
    kind: "statisticaGraph", mode: "compare", target, display: "pictures", categories, title: survey.title,
    prompt: `Compare ${a.label} and ${b.label}. What does the data show?`,
    speakText: `${survey.question} Compare the ${a.label} and ${b.label} columns — which is taller, or are they equal?`,
    options, correctOptionIds: [correct],
    feedback: { correct: "Correct — the taller column has more.", wrong: "Line the two columns up and compare their heights." },
  };
}

export function compareTask(round: number, target: number): PracticeTask {
  return makeCompareTask(round, target);
}

// Each block of four rounds has two true and two false claims in a hashed order, so the answer does
// not alternate and never runs more than four the same.
const CLAIM_BLOCKS = [[true, true, false, false], [true, false, true, false], [true, false, false, true], [false, true, true, false], [false, true, false, true], [false, false, true, true]];

/** True or false for a round's claim. */
export function claimStatedTrue(round: number): boolean {
  const block = Math.floor(round / 4);
  return CLAIM_BLOCKS[choiceSlot(`statistica-1-claim-true:${block}`, CLAIM_BLOCKS.length)]![((round % 4) + 4) % 4]!;
}

// Judge whether a statement about the data is TRUE or FALSE — active reasoning,
// not just spotting the tallest column. The statement is generated from the real
// counts and flipped on some rounds so the answer isn't always the same.
function makeClaimTask(round: number, target: number, display: "objects" | "pictures", countPool: CountPool = BASE_COUNTS): PracticeTask {
  const { survey, categories } = surveyCats(round + 1, false, countPool);
  const top = [...categories].sort((a, b) => b.count - a.count);
  const most = top[0]!, least = top[top.length - 1]!;
  // Three claim shapes; pick one, then decide whether to state it truly or falsely. Both come from
  // a hash of the round, so true and false do not alternate and the shapes do not cycle.
  const shape = choiceSlot(`statistica-1-claim-shape:${round}`, 3);
  const stateTrue = claimStatedTrue(round);
  let statement: string;
  let isActuallyTrue: boolean;
  if (shape === 0) {
    // "X got the most votes."
    const subject = stateTrue ? most : least;
    statement = `${survey.title}: ${subject.label} ${isDays(survey) ? "had" : "got"} the MOST ${tallies(survey)}.`;
    isActuallyTrue = subject.id === most.id;
  } else if (shape === 1) {
    // "X got the fewest votes."
    const subject = stateTrue ? least : most;
    statement = `${survey.title}: ${subject.label} ${isDays(survey) ? "had" : "got"} the FEWEST ${tallies(survey)}.`;
    isActuallyTrue = subject.id === least.id;
  } else {
    // "More chose A than B."
    const a = categories[0]!, b = categories[1]!;
    const [x, y] = stateTrue === a.count > b.count ? [a, b] : [b, a];
    statement = `${survey.title}: ${isDays(survey) ? "more days were" : "more chose"} ${x.label} than ${y.label}.`;
    isActuallyTrue = x.count > y.count;
  }
  return {
    kind: "statisticaGraph", mode: "claim", target, display, categories, title: survey.title,
    prompt: `${statement} Is that true or false?`,
    speakText: "Read the graph, then decide: does the picture graph show that this is true, or false?",
    options: [{ id: "t", label: "True" }, { id: "f", label: "False" }],
    correctOptionIds: [isActuallyTrue ? "t" : "f"],
    feedback: { correct: "Right — you checked the graph to judge the statement.", wrong: "Read each column's count, then check what the data really shows." },
  };
}


export function claimTask(round: number, target: number): PracticeTask {
  return makeClaimTask(round, target, "pictures");
}

export function objectClaimTask(round: number, target: number): PracticeTask {
  return makeClaimTask(round, target, "objects");
}

export function interpretTask(round: number, target: number): PracticeTask {
  const { survey, categories } = surveyCats(round + 4);
  const top = [...categories].sort((x, y) => y.count - x.count)[0]!;
  const options = order(categories.map((c) => ({ id: c.id, label: c.label })), round);
  return {
    kind: "statisticaGraph", mode: "read", target, display: "pictures", categories, title: survey.title,
    prompt: `${survey.question} ${isDays(survey) ? "Which weather happened most often?" : "Which is the most popular answer?"}`,
    speakText: `Use the data as evidence. The ${isDays(survey) ? "weather that happened most often" : "most popular answer"} is the one with the tallest column.`,
    options, correctOptionIds: [top.id],
    feedback: { correct: `Yes — the data shows ${top.label} ${isDays(survey) ? "happened most often" : "is most popular"}.`, wrong: `The answer with the most ${tallies(survey)} has the tallest column.` },
  };
}

// ── Week 6 Mini Investigation (L1-15, small fix) ───────────────────────────────
// Lesson 1 opens by choosing the question to ask, Lesson 2 chooses how to show the data, and
// Lesson 3 finishes with what was found. The lessons' existing activities stay.
const GOOD_QUESTIONS = ["What is your favourite fruit?", "What is your favourite pet?", "How do you get to school?", "What is your favourite sport?"];
const POOR_QUESTIONS: Array<[string, string]> = [["Do you like apples?", "What colour is grass?"], ["Is a cat an animal?", "How old are you today, exactly?"], ["Do you go to school?", "What day is it?"], ["Can you run?", "Is the sun hot?"]];

/** "Which question shall we ask?": one question whose answers can be sorted and counted. */
export function questionChoiceTask(round: number): PracticeTask {
  const good = pick(GOOD_QUESTIONS, round);
  const [poorA, poorB] = pick(POOR_QUESTIONS, round + 1);
  const options = [good, poorA, poorB];
  const slot = choiceSlot(`statistica-1-question:${round}`, 3);
  [options[0], options[slot]] = [options[slot]!, options[0]!];
  return {
    kind: "mcq", prompt: "Our class investigation: which question shall we ask?", options, answer: good,
    feedback: { correct: `Yes! "${good}" gets different answers that we can sort and count.`, wrong: `Choose a question with a few different answers we can count, like "${good}".` },
  };
}

const DISPLAYS: Array<[purpose: string, display: string]> = [
  ["write each answer down as we hear it, one after another", "A list"],
  ["make one mark for each answer, and cross every fifth", "A tally"],
  ["show one picture for each answer, in columns", "A picture graph"],
];

/** "List, tally or picture graph?": the display that does what the class wants. */
export function displayChoiceTask(round: number): PracticeTask {
  const [purpose, display] = pick(DISPLAYS, round);
  const options = DISPLAYS.map(([, name]) => name);
  return {
    kind: "mcq", prompt: `We want to ${purpose}. Which display shall we use?`, options, answer: display,
    feedback: { correct: `Yes! ${display} does that.`, wrong: `To ${purpose}, we use ${display.toLowerCase()}.` },
  };
}

/** Lesson 3 ends with what we found: "Most children chose ___." */
export function findingTask(round: number, target: number): PracticeTask {
  const { survey, categories } = surveyCats(round + 6);
  const top = [...categories].sort((x, y) => y.count - x.count)[0]!;
  const options = order(categories.map((c) => ({ id: c.id, label: c.label })), round);
  return {
    kind: "statisticaGraph", mode: "read", target, display: "pictures", categories, title: survey.title,
    prompt: isDays(survey) ? "Finish what we found: most days were ___." : "Finish what we found: most children chose ___.",
    speakText: `${survey.question} Look at our picture graph and finish the sentence about what we found.`,
    options, correctOptionIds: [top.id],
    feedback: { correct: `Yes! We found that ${isDays(survey) ? `most days were ${top.label}` : `most children chose ${top.label}`}.`, wrong: isDays(survey) ? "The tallest column shows the weather on most days." : "The tallest column shows what most children chose." },
  };
}

// ── Teaching cards (shown first) — one per skill so the opening matches the lesson.
// Graph lessons open by reading the tallest column; sort lessons open by grouping;
// tally lessons open by reading marks. The right teach card is chosen per lesson.
function teachGraphTask(round: number, target: number, display: "objects" | "pictures" | "columns" = "pictures"): PracticeTask {
  const { survey, categories } = surveyCats(round);
  const top = [...categories].sort((x, y) => y.count - x.count)[0]!;
  return {
    kind: "statisticaGraph", mode: "read", target, display, categories, title: survey.title,
    prompt: "Let's read the graph. Which column is the tallest?",
    speakText: `This is a one-to-one ${display === "objects" ? "object display" : "picture graph"}. Each ${display === "objects" ? "object" : "picture"} stands for one ${isDays(survey) ? "day" : "vote"}. The tallest column had the most ${tallies(survey)}. Tap it.`,
    options: order(categories.map((c) => ({ id: c.id, label: c.label })), round), correctOptionIds: [top.id],
    feedback: { correct: `That's the tallest column — the most ${tallies(survey)}.`, wrong: "The tallest column is the one with the most pictures." },
  };
}

function teachSortTask(round: number, target: number): PracticeTask {
  // Use a different sort set from the activities so the teach card isn't a repeat.
  const set = pick(SORT_SETS, round + 2);
  const items = set.items.slice(0, 6).map((it, i) => ({ id: `i${i}`, label: it.label, category: it.category }));
  return {
    kind: "statisticaSort", target, prompt: `Let's start by sorting. ${set.prompt}`,
    speakText: "Data is information we collect. We can put it into groups called categories. Tap a card, then tap the group it belongs in.",
    items, categories: set.cats,
    feedback: { correct: "Nice — sorting data into categories is the first step.", wrong: "Each card belongs in just one group. Check what each one is." },
  };
}

function teachTallyReadTask(round: number, target: number): PracticeTask {
  const count = tallyCountFor(round);
  return {
    kind: "statisticaTally", mode: "read", target, count, label: "votes",
    prompt: "Let's read a tally. How many marks are there?",
    speakText: "A tally uses one mark for each thing we count. Each bundle is five, so count the bundles in fives, then add the extra marks.",
    options: numOptions(count, round), correctOptionIds: [`n${count}`],
    feedback: { correct: "Yes — count the fives, then the extra marks.", wrong: "Count each bundle as five, then add the extra marks." },
  };
}

function teachTallyRecordTask(round: number, target: number): PracticeTask {
  const count = tallyCountFor(round + 2);
  return {
    kind: "statisticaTally", mode: "record", target, count, label: "votes",
    prompt: `Let's make a tally. Add marks until there are ${count}.`,
    speakText: "To record data we make one tally mark for each thing we count. The fifth mark goes across the bundle. Add marks to match the number.",
    feedback: { correct: "Great — one mark for each, bundled in fives.", wrong: `Make one mark for each, and cross every fifth mark: ${count} in all.` },
  };
}

function teachCollectTask(round: number, target: number): PracticeTask {
  // A gentle collect (small survey) framed as the intro to gathering data.
  const base = makeCollectTask(round, target, "most");
  if (base.kind === "statisticaCollect") base.speakText = "Let's collect some data. Drag each answer up into its column, or tap it, then read the graph to answer.";
  return base;
}

// Choose the teaching card that matches the lesson's lead skill (and mode).
function teachFor(gens: [Gen, Gen, Gen], seed: number, target: number): PracticeTask {
  const probe = gens[0](0, 0);
  if (probe.kind === "statisticaCollect") return teachCollectTask(seed, target);
  if (probe.kind === "statisticaSort") return teachSortTask(seed, target);
  if (probe.kind === "statisticaTally") {
    if (probe.mode === "list") return listCountTask(seed + 1000 - 13, target);
    return probe.mode === "record" ? teachTallyRecordTask(seed, target) : teachTallyReadTask(seed, target);
  }
  if (probe.kind === "statisticaGraph") return teachGraphTask(seed, target, probe.display);
  if (["statisticaRank", "statisticaGap", "statisticaTapGraph", "statisticaTable"].includes(probe.kind)) {
    // A round no activity slot reaches in a session (slots start 1000 on; see taskSet).
    return gens[0](seed + 1000 - 13, target);
  }
  return teachGraphTask(seed, target);
}

// ── Lesson content map (24 lessons) ─────────────────────────────────────────
type Gen = (round: number, target: number) => PracticeTask;
// `seed` shifts which survey / sort set each lesson pulls, so the same task type
// shows different subject matter from week to week (W1 fruit/pets vs W2 weather…).
// Each slot has its own stream of rounds, far from the other slots and from the
// teaching card's round, so a generator used in two slots (or by the teaching
// card) never shows the same data twice. A per-session offset makes a replayed
// lesson show new data.
const SLOT_STRIDE = 101;
function taskSet(gens: [Gen, Gen, Gen], seed: number, opening?: (round: number) => PracticeTask): RealmLessonTaskSet {
  let t = 10;
  const base = seed * 31 + Math.floor(Math.random() * 12) * 7;
  const rounds = [0, 1, 2].map((slot) => base + 1000 + slot * SLOT_STRIDE);
  return {
    teaching: () => (opening ? opening(base) : teachFor(gens, base, ++t)),
    activities: [
      () => gens[0](rounds[0]++, ++t),
      () => gens[1](rounds[1]++, ++t),
      () => gens[2](rounds[2]++, ++t),
    ],
  };
}
const buildObjects: Gen = (r, t) => buildTask(r, t, "objects");
const buildPics: Gen = (r, t) => buildTask(r, t, "pictures");
const week4TapGraph: Gen = (r, t) => makeTapGraphTask(r, t, r % 3 === 0 ? "objects" : "pictures", WEEK_4_COUNTS);
const week4Rank: Gen = (r, t) => makeRankTask(r, t, WEEK_4_COUNTS);
const week4Gap: Gen = (r, t) => makeGapTask(r, t, WEEK_4_COUNTS);
const week4Compare: Gen = (r, t) => makeCompareTask(r, t, WEEK_4_COUNTS);
const week5TapGraph: Gen = (r, t) => makeTapGraphTask(r, t, r % 3 === 0 ? "objects" : "pictures", WEEK_5_COUNTS);
const week5Frequency: Gen = (r, t) => makeFrequencyTask(r, t, "pictures", WEEK_5_COUNTS);
const week5Claim: Gen = (r, t) => makeClaimTask(r, t, "pictures", WEEK_5_COUNTS);
const week5Rank: Gen = (r, t) => makeRankTask(r, t, WEEK_5_COUNTS);

// Week 6 Lesson 2 adds choosing the display; Lesson 3 finishes with the finding. Each takes turns in a slot.
const week6DisplayOrBuild: Gen = (r, t) => (r % 2 ? displayChoiceTask(r) : buildObjects(r, t));
const week6ClaimOrFinding: Gen = (r, t) => (r % 2 ? findingTask(r, t) : claimTask(r, t));

// 6-week Year 1: Collect -> Record -> Represent -> Compare -> Interpret ->
// Investigate. Week 1 is the gentle intro; every later lesson mixes at least two
// interaction families and no lesson repeats one family three times.
const LESSON_GENS: Record<string, [Gen, Gen, Gen]> = {
  // W1 What is Data? — meet data by COLLECTING and SORTING it (no tally/build yet).
  "y1-statistics-w1-l1": [collectTask, sortTask, collectTask],
  "y1-statistics-w1-l2": [sortTaskHard, sortTask, collectTask],
  "y1-statistics-w1-l3": [collectTask, sortTask, tapPictureGraphTask],
  // W2 Recording Data — lists and tally marks.
  "y1-statistics-w2-l1": [listCountTask, tallyRecordTask, tallyReadTask],
  "y1-statistics-w2-l2": [tallyRecordTask, tallyRecordTask, tallyReadTask],
  "y1-statistics-w2-l3": [tallyReadTask, tallyReadTask, frequencyTask],
  // W3 One-to-One Displays — build object/picture graphs and read them.
  "y1-statistics-w3-l1": [buildPics, tapPictureGraphTask, buildObjects],
  "y1-statistics-w3-l2": [tapPictureGraphTask, frequencyTask, tapObjectGraphTask],
  "y1-statistics-w3-l3": [frequencyTask, tapPictureGraphTask, compareTask],
  // W4 Comparing Frequencies — rank, compare and count the gap (larger data 9-12).
  "y1-statistics-w4-l1": [week4Rank, week4TapGraph, week4Gap],
  "y1-statistics-w4-l2": [week4Compare, week4Gap, week4Compare],
  "y1-statistics-w4-l3": [week4Compare, week4Gap, week4TapGraph],
  // W5 Interpreting Data — read evidence and judge true/false claims (data 15-20).
  "y1-statistics-w5-l1": [week5Frequency, week5TapGraph, week5Claim],
  "y1-statistics-w5-l2": [week5Claim, week5Frequency, week5Claim],
  "y1-statistics-w5-l3": [interpretTask, week5Rank, week5Claim],
  // W6 Mini Investigation — the full cycle: collect -> represent -> interpret.
  "y1-statistics-w6-l1": [collectTask, sortTask, tallyRecordTask],
  "y1-statistics-w6-l2": [buildPics, week6DisplayOrBuild, tapPictureGraphTask],
  "y1-statistics-w6-l3": [rankTask, gapTask, week6ClaimOrFinding],
};

// Lessons that open with their own first task instead of a teaching card.
const LESSON_OPENING: Record<string, (round: number) => PracticeTask> = {
  "y1-statistics-w6-l1": questionChoiceTask,
};

export function getStatisticaLevel1TaskSet(lessonId: string): RealmLessonTaskSet | null {
  const gens = LESSON_GENS[lessonId];
  if (!gens) return null;
  const m = /-w(\d+)-l(\d+)$/.exec(lessonId);
  const week = m ? Number(m[1]) : 1;
  const lesson = m ? Number(m[2]) : 1;
  // Spread topics across weeks/lessons so the same task type varies its subject.
  const seed = week * 3 + lesson;
  return taskSet(gens, seed, LESSON_OPENING[lessonId]);
}

export const STATISTICA_LEVEL1_LESSON_IDS = Object.keys(LESSON_GENS);

// ── Weekly quiz (weeks 1–5; Week 6 leads to the post-test) ─────────────────
// Five questions from each of the week's three lessons, made by that lesson's own
// generators so the quiz checks exactly what was taught, in Year 1 language.
// Rounds start well past the lesson's opening rounds, so the quiz shows fresh data.
const QUIZ_FIRST_ROUND = 40;

/** The question without its target number: two questions with the same signature are the same question. */
const questionKey = (task: PracticeTask) => JSON.stringify({ ...task, target: 0 });
/** What a question's data is (its survey or sort set), so two questions never share it in a row. */
const dataKey = (task: PracticeTask) => ("categories" in task ? JSON.stringify(task.categories.map((category) => category.label)) : questionKey(task));
const isTie = (task: PracticeTask) => "correctOptionIds" in task && (task.correctOptionIds ?? []).includes("eq");

/** A week's quiz for one attempt (X2): each attempt draws its own rounds; attempt 0 is the fixed quiz. */
export function buildStatisticaLevel1WeeklyQuiz(week: number, attempt = 0): PracticeTask[] | null {
  const lessons = [1, 2, 3].map((lesson) => LESSON_GENS[`y1-statistics-w${week}-l${lesson}`]);
  if (week > 5 || lessons.some((gens) => !gens)) return null;
  // Each question takes the first round from its starting point that gives a new question, on
  // different data from the one before, with no more than one "They are equal" in the quiz.
  // Last week's questions count as seen, so a question never comes back word for word.
  const seen = new Set<string>((week > 1 ? buildStatisticaLevel1WeeklyQuiz(week - 1) ?? [] : []).map(questionKey));
  const quiz: PracticeTask[] = [];
  lessons.forEach((gens, lessonIndex) => {
    for (let question = 0; question < 5; question += 1) {
      const position = lessonIndex * 5 + question;
      const generate = gens![question % 3]!;
      let round = QUIZ_FIRST_ROUND + week * 15 + position + quizAttemptRound(attempt);
      let task = generate(round, 11 + position);
      for (let step = 0; step < 60; step += 1) {
        const previous = quiz[quiz.length - 1];
        const fresh = !seen.has(questionKey(task)) && (!previous || dataKey(previous) !== dataKey(task));
        const tiesOk = !isTie(task) || !quiz.some(isTie);
        if (fresh && tiesOk) break;
        round += 7;
        task = generate(round, 11 + position);
      }
      seen.add(questionKey(task));
      quiz.push(task);
    }
  });
  return quiz;
}
