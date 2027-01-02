import type { ChanceVisual, PracticeTask } from "@/data/activities/year1/practice-task";
import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";

type Gen = () => PracticeTask;
type LessonSpec = {
  teaching: Gen;
  activities: readonly [Gen, Gen, Gen, ...Gen[]];
};

const RED = "#ef5b62";
const BLUE = "#3b82f6";
const PINK = "#d946ef";
const GOLD = "#f5b942";
const GREEN = "#22c55e";
const COLOURS = [RED, BLUE, PINK, GOLD, GREEN] as const;
const NAMES: Record<string, string> = {
  [RED]: "red", [BLUE]: "blue", [PINK]: "pink", [GOLD]: "gold", [GREEN]: "green",
};

const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;
const randInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const cap = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

function shuffle<T>(items: readonly T[]): T[] {
  const output = [...items];
  for (let index = output.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [output[index], output[swap]] = [output[swap]!, output[index]!];
  }
  return output;
}

function options(answer: string, distractors: readonly string[]): string[] {
  const distinct = distractors.filter((value, index) => value !== answer && distractors.indexOf(value) === index).slice(0, 3);
  return shuffle([answer, ...distinct]);
}

/**
 * A choice question. `method` is the lesson's hint line (what to look at, never the result); the
 * wrong-answer sheet shows `explanation` when one is given, and otherwise the same method line.
 */
function mcq(prompt: string, answer: string, distractors: readonly string[], correct: string, method: string, visual?: ChanceVisual, explanation?: string): PracticeTask {
  return {
    kind: "mcq",
    prompt,
    answer,
    options: options(answer, distractors),
    feedback: { correct, wrong: explanation ?? method },
    hint: method,
    ...(visual ? { visual } : {}),
  };
}

function taskFingerprint(task: PracticeTask) {
  // For mcqs, de-dup on what the child actually reads — the prompt, answer and
  // option set — ignoring the shuffled apparatus so a same-reading question with
  // a differently arranged bag/spinner still counts as a repeat.
  if (task.kind !== "mcq") return JSON.stringify(task);
  return `${task.prompt}${task.answer}${[...task.options].sort().join("")}`;
}

// Each generator remembers recent payloads and rebuilds collisions. The lesson
// engine therefore receives fresh values and arrangements instead of replaying
// authored question instances.
function fresh(build: () => PracticeTask): Gen {
  const recent: string[] = [];
  return () => {
    let task = build();
    let fingerprint = taskFingerprint(task);
    for (let guard = 0; recent.includes(fingerprint) && guard < 30; guard += 1) {
      task = build();
      fingerprint = taskFingerprint(task);
    }
    recent.push(fingerprint);
    if (recent.length > 8) recent.shift();
    return task;
  };
}

function colourPair() {
  return shuffle(COLOURS).slice(0, 2) as [string, string];
}

function spinner(target: number, total: number, targetColour = RED, otherColour = BLUE): ChanceVisual {
  return { type: "spinner", wedges: shuffle([...Array(target).fill(targetColour), ...Array(total - target).fill(otherColour)] as string[]) };
}

function frequency(labels: string[], counts: number[], totalLabel?: string): ChanceVisual {
  return { type: "frequency", labels, counts, total: counts.reduce((sum, count) => sum + count, 0), ...(totalLabel ? { totalLabel } : {}) };
}
const regions = (n: number) => `${n} region${n === 1 ? "" : "s"}`;

function spreadTotal(total: number, buckets: number): number[] {
  const base = Math.floor(total / buckets);
  const remainder = total % buckets;
  return shuffle([
    ...Array(remainder).fill(base + 1),
    ...Array(buckets - remainder).fill(base),
  ] as number[]);
}

// A fair tool's results still vary: start from an even spread, then move a count between two
// random buckets twice, so a fair chart is never perfectly flat (and never close to a loaded spike).
function fairSpread(total: number, buckets: number): number[] {
  let counts: number[];
  do {
    counts = spreadTotal(total, buckets);
    for (let move = 0; move < 2; move += 1) {
      const [from, to] = shuffle(counts.map((_, index) => index)).slice(0, 2) as [number, number];
      if (counts[from]! > 1) { counts[from]! -= 1; counts[to]! += 1; }
    }
  } while (new Set(counts).size === 1);
  return counts;
}

// Week 1: the outcome set depends on what the investigation records. Concrete
// bag example (matches the lesson's concept intro): recording the colour gives
// fewer outcomes than recording the exact counter.
const bagLens = fresh(() => {
  const chosen = shuffle(COLOURS).slice(0, randInt(2, 3));
  const counts = chosen.map((_, i) => (i === 0 ? randInt(2, 3) : randInt(1, 3)));
  const counters = shuffle(chosen.flatMap((colour, i) => Array(counts[i]).fill(colour)) as string[]);
  const total = counters.length;
  const colourList = chosen.map((colour) => NAMES[colour]).sort().join(", ");
  if (Math.random() < 0.5) {
    return mcq("A counter is drawn from this bag and we record only its colour. What is the complete outcome set?", colourList,
      [`all ${total} counters, one by one`, "heads and tails", chosen.map((colour) => NAMES[colour]).sort().slice(0, -1).join(", ")],
      `Correct. Recording colour lists each different colour once — ${chosen.length} outcomes.`, "List each different colour once, not every counter.", { type: "bag", counters });
  }
  return mcq("A counter is drawn from this bag and we record which exact counter it is. How many outcomes are there?", `${total} outcomes, one per counter`,
    // Two other counts that are neither the answer nor the colour count, so no two choices give the same number.
    [`${chosen.length} outcomes, one per colour`, ...[2, total + 1, total - 1, total + 2].filter((n, i, all) => n !== total && n !== chosen.length && all.indexOf(n) === i).slice(0, 2).map((n) => `${n} outcomes`)],
    `Correct. Every counter is its own outcome, so there are ${total}.`, "Each counter is a separate outcome, even when colours repeat.", { type: "bag", counters });
});

const dieLens = fresh(() => {
  // Every choice is a plausible die outcome list: too much detail, too little, or the wrong lens.
  const lens = pick([
    { question: "whether the roll is odd or even", answer: "odd and even", traps: ["1, 2, 3, 4, 5 and 6", "odd only", "1, 3 and 5"] },
    { question: "the exact number rolled", answer: "1, 2, 3, 4, 5 and 6", traps: ["odd and even", "1, 2, 3, 4 and 5", "below 4 and at least 4"] },
    { question: "whether the roll is below 4 or at least 4", answer: "below 4 and at least 4", traps: ["1, 2 and 3", "1, 2, 3, 4, 5 and 6", "odd and even"] },
  ] as const);
  return mcq(`A normal die is rolled and we record ${lens.question}. What are the possible outcomes?`, lens.answer,
    lens.traps,
    "Yes. Those outcomes answer the investigation question.", "Do not list extra detail that the investigation is not recording.", { type: "die", face: randInt(1, 6) });
});

const spinnerLens = fresh(() => {
  const [a, b] = colourPair();
  const countA = randInt(2, 4);
  const countB = randInt(1, 3);
  const visual = { type: "spinner", wedges: shuffle([...Array(countA).fill(a), ...Array(countB).fill(b)] as string[]) } as const;
  return mcq(`This spinner is used and only the colour is recorded. What is the complete outcome set?`, `${cap(NAMES[a]!)} and ${NAMES[b]}`,
    [`${countA + countB} numbered regions`, `${cap(NAMES[a]!)} only`, "heads and tails"],
    "Right. Repeated regions change likelihood, not the list of distinct colour outcomes.", "List each different colour once.", visual);
});

const listCoinOutcomes = fresh(() => mcq("Which list contains every possible outcome for one coin toss?", "heads, tails",
  ["heads", "tails", "heads, tails, edge"], "Correct. A standard classroom coin has two recorded outcomes.", "A complete list includes both faces once.", { type: "coin", face: pick(["heads", "tails"] as const) }));

// "N or less" lists start at 1; "N or more" lists end at 6. Traps drop an end value, add one value
// too many, or skip a middle value, so no trap ever lists a number twice.
const listDieOutcomes = fresh(() => {
  const threshold = randInt(2, 5);
  const orMore = Math.random() < 0.5;
  const values = orMore ? Array.from({ length: 7 - threshold }, (_, index) => threshold + index) : Array.from({ length: threshold }, (_, index) => index + 1);
  const answer = values.join(", ");
  const short = orMore ? values.slice(1) : values.slice(0, -1);
  const long = orMore ? [threshold - 1, ...values] : [...values, threshold + 1];
  const skipped = values.length >= 3 ? values.filter((_, index) => index !== 1) : orMore ? [threshold - 2, threshold - 1].filter((value) => value >= 1) : [threshold, threshold + 1];
  return mcq(`Which list contains every roll of ${threshold} or ${orMore ? "more" : "less"} on a normal die?`, answer,
    [short.join(", "), long.join(", "), skipped.join(", ")],
    `Yes. The possible numbers are ${answer}.`, orMore ? `Start at ${threshold} and include every die face up to 6.` : `Start at 1 and include every die face up to ${threshold}.`, { type: "die", face: threshold });
});

// One spin of a drawn spinner: the outcome list depends on what is recorded (every colour, or
// only whether it lands on one colour).
const listSpinnerOutcomes = fresh(() => {
  const chosen = shuffle(COLOURS).slice(0, randInt(3, 4));
  const wedges = shuffle(chosen.flatMap((colour) => Array(randInt(1, 2)).fill(colour)) as string[]);
  const colours = chosen.map((colour) => NAMES[colour]!).sort();
  const visual = { type: "spinner", wedges } as const;
  if (Math.random() < 0.5) {
    return mcq("This spinner is spun and we record its colour. Which list contains every outcome?", colours.join(", "),
      [colours.slice(0, -1).join(", "), `${colours.join(", ")}, orange`, `${wedges.length} regions, one by one`],
      "Correct. Each colour the pointer can land on is listed once.", "List every different colour once, not every region.", visual);
  }
  const target = NAMES[pick(chosen)]!;
  return mcq(`This spinner is spun and we record only whether it lands on ${target}. Which list contains every outcome?`, `${target}, not ${target}`,
    [target, colours.join(", "), `${target}, not ${target}, edge`],
    `Correct. When only ${target} is recorded, the outcomes are ${target} and not ${target}.`, "List every result of what is recorded, once each.", visual);
});

const listBagOutcomes = fresh(() => {
  const chosen = shuffle(COLOURS).slice(0, randInt(3, 4));
  const counters = shuffle(chosen.flatMap((colour) => Array(randInt(1, 3)).fill(colour)) as string[]);
  const answer = chosen.map((colour) => NAMES[colour]).sort().join(", ");
  return mcq("Which list names every possible colour that could be drawn?", answer,
    [chosen.slice(0, -1).map((colour) => NAMES[colour]).sort().join(", "), "heads, tails", `${answer}, orange`],
    "Correct. Every visible colour is listed once.", "Look for every different counter colour, not every counter.", { type: "bag", counters });
});

const equalNormalDie = fresh(() => {
  const [a, b] = shuffle([1, 2, 3, 4, 5, 6]).slice(0, 2) as [number, number];
  if (Math.random() < 0.5) {
    return mcq(`Are rolling ${a} and rolling ${b} equally likely on a normal die?`, "Yes, each number appears on one face",
      ["No, the larger number is more likely", "No, even numbers are more likely", "No, a number that was just rolled is less likely"],
      "Correct. Each exact number occupies one of six equal faces.", "Compare how many equal faces show each number.", { type: "dicePair", left: a, right: b });
  }
  const group = pick([
    { name: "an even number", faces: 3 },
    { name: "an odd number", faces: 3 },
    { name: "a number greater than 4", faces: 2 },
  ] as const);
  return mcq(`Are rolling ${a} and rolling ${group.name} equally likely on a normal die?`, `No, ${group.name} is on ${group.faces} faces and ${a} is on 1`,
    ["Yes, each number appears on one face", `No, ${a} is on ${group.faces} faces and ${group.name} is on 1`, "Yes, every roll is equally likely"],
    `Correct. ${cap(group.name)} covers ${group.faces} of the six faces, but ${a} covers only one.`, "Count the faces that make each result.", { type: "die", face: a });
});

const equalBagCheck = fresh(() => {
  const [a, b] = colourPair();
  const countA = randInt(1, 4);
  const equal = Math.random() < 0.5;
  const countB = equal ? countA : countA === 1 ? 2 : countA + pick([-1, 1] as const);
  const answer = equal ? "Yes, the counts are equal" : "No, the counts are unequal";
  return mcq(`Are ${NAMES[a]} and ${NAMES[b]} equally likely to be drawn?`, answer,
    ["Yes, every bag is fair", `${cap(NAMES[countA < countB ? a : b]!)} must be more likely`, `${cap(NAMES[b]!)} is impossible`],
    equal ? "Yes. Equal counts give equal chances." : "Correct. Unequal counts give unequal chances.",
    "Count how many counters there are of each colour.", { type: "bag", counters: shuffle([...Array(countA).fill(a), ...Array(countB).fill(b)] as string[]) });
});

const equalSpinnerCheck = fresh(() => {
  const [a, b] = colourPair();
  const total = pick([4, 6, 8] as const);
  const aCount = randInt(1, total - 1);
  const equal = aCount * 2 === total;
  const answer = equal ? "Yes, both colours cover half" : "No, the colours cover different amounts";
  return mcq(`Are ${NAMES[a]} and ${NAMES[b]} equally likely on this spinner?`, answer,
    ["Yes, all colours are always equal", `${cap(NAMES[a]!)} is impossible`, "The pointer decides before it spins"],
    equal ? "Correct. Both colours cover the same number of equal regions." : "Correct. One colour covers more equal regions.",
    "Compare the number of equal regions covered by each colour.", spinner(aCount, total, a, b));
});

// Week 2: equal and unequal chance machines.
const equalRegions = fresh(() => {
  const [a, b] = colourPair();
  const each = randInt(2, 4);
  return mcq(`Why are ${NAMES[a]} and ${NAMES[b]} equally likely?`, `Each colour has ${each} equal regions`,
    [`Each colour has ${each + 1} equal regions`, `${cap(NAMES[a]!)} has more regions than ${NAMES[b]}`, "The pointer takes turns between colours"],
    "Exactly. Equal regions give equal chances.", "Chance comes from the equal region counts, not the colour names.", spinner(each, each * 2, a, b));
});

const equalCounters = fresh(() => {
  const chosen = shuffle(COLOURS).slice(0, 3);
  const each = randInt(1, 3);
  const equal = Math.random() < 0.5;
  const counters = shuffle([...chosen.flatMap((colour) => Array(each).fill(colour)), ...(equal ? [] : [chosen[0]!])] as string[]);
  const equalText = "Every colour is equally likely";
  const mostText = (colour: string) => `${cap(NAMES[colour]!)} is most likely`;
  return mcq("Which statement is supported by this bag?", equal ? equalText : mostText(chosen[0]!),
    [equal ? mostText(chosen[0]!) : equalText, mostText(chosen[1]!), mostText(chosen[2]!)],
    equal ? "Correct. Every colour has the same number of counters." : `Correct. ${cap(NAMES[chosen[0]!]!)} has one more counter than each other colour.`, "Compare the count for each colour.", { type: "bag", counters });
});

const equalSingleFaces = fresh(() => {
  const target = randInt(1, 6);
  const event = pick([
    { name: String(target), faces: 1 },
    { name: "an even number", faces: 3 },
    { name: "a number less than 3", faces: 2 },
    { name: "a number greater than 2", faces: 4 },
  ] as const);
  const structure = (faces: number) => `${faces} equally likely face${faces === 1 ? "" : "s"} out of 6`;
  return mcq(`What is the chance structure for rolling ${event.name} on a normal die?`, structure(event.faces),
    [1, 2, 3, 4].filter((faces) => faces !== event.faces).map(structure),
    `Right. ${event.faces} of the six equal faces make ${event.name}.`, "Count the faces that make the event.", { type: "die", face: target });
});

const unequalSpinner = fresh(() => {
  const [a, b] = colourPair();
  const big = randInt(3, 5);
  const small = randInt(1, big - 1);
  return mcq(`Which colour is more likely, and why?`, `${cap(NAMES[a]!)} because it has ${regions(big)}`,
    [`${cap(NAMES[b]!)} because it is brighter`, "They are equally likely", `${cap(NAMES[b]!)} because it has ${regions(small)}`],
    "Correct. More equal regions create more winning outcomes.", "Count the equal regions for each colour.", spinner(big, big + small, a, b));
});

/** A die's six faces as a chart: how many faces show each number. */
function dieFaces(faces: readonly number[]): ChanceVisual {
  const labels = ["1", "2", "3", "4", "5", "6"];
  return { type: "frequency", labels, counts: labels.map((label) => faces.filter((face) => String(face) === label).length), total: 6, totalLabel: "Faces on the die" };
}

/** A modified die: one number replaces another, so it is on two faces and the replaced number is on none. */
function modifiedDie() {
  const [repeated, missing] = shuffle([1, 2, 3, 4, 5, 6]).slice(0, 2) as [number, number];
  const faces = [1, 2, 3, 4, 5, 6].map((face) => (face === missing ? repeated : face));
  const single = pick(faces.filter((face) => face !== repeated));
  return { repeated, missing, single, faces };
}

const repeatedFaceDie = fresh(() => {
  const { repeated, single, faces } = modifiedDie();
  const askMore = Math.random() < 0.5;
  const [first, second] = Math.random() < 0.5 ? [repeated, single] : [single, repeated];
  const answer = askMore ? repeated : single;
  return mcq(`On this modified die, which is ${askMore ? "more" : "less"} likely: rolling ${first} or rolling ${second}?`, `${answer} is ${askMore ? "more" : "less"} likely`,
    [`${answer === first ? second : first} is ${askMore ? "more" : "less"} likely`, "They are equally likely", "Neither can occur"],
    `Correct. ${repeated} is on 2 faces and ${single} is on 1.`, "Count how many faces show each number.", dieFaces(faces));
});

const unequalBag = fresh(() => {
  const [a, b] = colourPair();
  const big = randInt(4, 7);
  const small = randInt(1, 3);
  return mcq(`A bag has ${big} ${NAMES[a]} and ${small} ${NAMES[b]} counters. Which draw is less likely?`, cap(NAMES[b]!),
    [cap(NAMES[a]!), "They have the same chance", "Both are impossible"],
    `Yes. Only ${small} of the counters are ${NAMES[b]}.`, "The colour with fewer counters is less likely.", { type: "bag", counters: shuffle([...Array(big).fill(a), ...Array(small).fill(b)] as string[]) });
});

const promotionBias = fresh(() => {
  const rare = pick(["dragon", "crystal", "crown", "portal"] as const);
  const common = pick(["coin", "key", "torch", "map"] as const);
  const rareCount = randInt(1, 3);
  const commonCount = randInt(6, 10);
  return mcq(`A promotion prints ${commonCount} ${common} tokens and ${rareCount} ${rare} tokens in every batch. What is the hidden advantage?`, `${cap(common)} is easier to collect`,
    [`${cap(rare)} is easier to collect`, "Both are equally likely", "Neither token can be collected"],
    "Correct. The more common token has more possible winning items.", "Compare how many copies of each token exist.", frequency([common, rare], [commonCount, rareCount], `${commonCount + rareCount} tokens in each batch`));
});

// A wheel whose sign says every colour has the same chance, though the colours cover different numbers of parts.
const hiddenWheelBias = fresh(() => {
  const [big, mid, small] = shuffle(COLOURS).slice(0, 3) as [string, string, string];
  const parts = { big: randInt(3, 4), mid: 2, small: 1 };
  const total = parts.big + parts.mid + parts.small;
  const favoured = (colour: string, n: number) => `${cap(NAMES[colour]!)} is favoured: it covers ${n} of the ${total} equal parts`;
  return mcq("The sign on this wheel says every colour has the same chance. What is the hidden bias?", favoured(big, parts.big),
    [favoured(mid, parts.mid), favoured(small, parts.small), "There is no bias: every colour is on the wheel"],
    "Correct. The sign is wrong: one colour covers more of the equal parts.", "Count the equal parts each colour covers.",
    { type: "spinner", wedges: shuffle([...Array(parts.big).fill(big), ...Array(parts.mid).fill(mid), ...Array(parts.small).fill(small)] as string[]) });
});

// A die sold as normal whose faces repeat one number, shown face by face.
const hiddenDieBias = fresh(() => {
  const { repeated, missing, single, faces } = modifiedDie();
  return mcq("This die is sold as a normal die. The chart shows its faces. What is the hidden bias?", `Rolling ${repeated} is more likely than any other number`,
    [`Rolling ${single} is more likely than any other number`, `Rolling ${missing} is as likely as any other number`, "Every number is equally likely"],
    `Correct. ${repeated} is on 2 faces and ${missing} is on none.`, "Count how many faces show each number.", dieFaces(faces));
});

// Week 3: all 36 ordered pairs reveal the hidden odds in a two-dice race.
const differenceCounts = [6, 10, 8, 6, 4, 2] as const;
function sumCount(sum: number) { return sum <= 7 ? sum - 1 : 13 - sum; }

const totalDicePairs = fresh(() => mcq("How many ordered outcomes are possible when two six-sided dice are rolled?", "36",
  ["12", "6", "18"], "Correct. Each of 6 first-die results pairs with 6 second-die results.", "Use 6 × 6 to count every ordered pair.", { type: "diceGrid", mode: "sum", highlight: -1 }));

// Two tools together: each result of the first pairs with each result of the second. Every pair is
// drawn (coins, dice and a three-colour spinner), and two dice keep their 36-cell grid.
const countTwoTools = fresh(() => {
  const coin = { name: "a coin", n: 2, tool: { type: "coin" } as const };
  const die = { name: "a normal die", n: 6, tool: { type: "die", face: randInt(1, 6) } as const };
  const spinner3 = { name: "a 3-colour spinner", n: 3, tool: { type: "spinner", wedges: shuffle([RED, BLUE, GOLD]) } as const };
  const [first, second] = pick([
    [coin, die],
    [coin, { ...coin, name: "another coin" }],
    [spinner3, coin],
    [spinner3, die],
    [die, { ...die, name: "another normal die", tool: { type: "die", face: randInt(1, 6) } as const }],
  ] as const);
  const count = first.n * second.n;
  const twoDice = first.n === 6 && second.n === 6;
  return mcq(`How many ordered outcomes are possible when ${first.name} and ${second.name} are used together?`, String(count),
    [String(first.n + second.n), String(count * 2), String(Math.max(first.n, second.n))],
    `Correct. ${first.n} × ${second.n} = ${count} ordered outcomes.`, `Each of the ${first.n} first results pairs with each of the ${second.n} second results.`,
    twoDice ? { type: "diceGrid", mode: "sum", highlight: -1 } : { type: "toolPair", tools: [first.tool, second.tool] });
});

const countSumPairs = fresh(() => {
  const sum = randInt(3, 11);
  const count = sumCount(sum);
  return mcq(`How many ordered dice pairs have a sum of ${sum}?`, String(count),
    [String(Math.max(1, count - 1)), String(count + 1), String(count + 2)],
    `Correct. ${count} of the 36 cells have a sum of ${sum}.`, "Trace the highlighted diagonal and count every ordered pair.", { type: "diceGrid", mode: "sum", highlight: sum });
});

const countDifferencePairs = fresh(() => {
  const difference = randInt(0, 5);
  const count = differenceCounts[difference]!;
  return mcq(`How many ordered dice pairs have a difference of ${difference}?`, String(count),
    [String(Math.max(1, count - 2)), String(count + 2), String(36 - count)],
    `Yes. Difference ${difference} appears in ${count} of 36 ordered pairs.`, "Count every highlighted pair in the grid.", { type: "diceGrid", mode: "difference", highlight: difference });
});

const compareDifferences = fresh(() => {
  const [a, b] = shuffle([0, 1, 2, 3, 4, 5]).slice(0, 2) as [number, number];
  const answer = differenceCounts[a] === differenceCounts[b]
    ? "They are equally likely"
    : differenceCounts[a] > differenceCounts[b] ? `Difference ${a}` : `Difference ${b}`;
  return mcq(`Which result is more likely: a difference of ${a} or ${b}?`, answer,
    [`Difference ${a}`, `Difference ${b}`, "They are equally likely", "Neither difference is possible"],
    `Correct. The grid gives ${differenceCounts[a]} pairs for ${a} and ${differenceCounts[b]} pairs for ${b}.`, "Compare the number of ordered pairs that make each difference.", { type: "diceGrid", mode: "difference", highlight: -1 });
});

const mostLikelyDifference = fresh(() => {
  // Ask most OR least likely, over candidates with distinct pair-counts, so the
  // correct answer genuinely varies instead of always being "Difference 1".
  let candidates: number[];
  do { candidates = shuffle([0, 1, 2, 3, 4, 5]).slice(0, 3); }
  while (new Set(candidates.map((d) => differenceCounts[d])).size !== 3);
  const askMost = Math.random() < 0.5;
  const chosen = [...candidates].sort((a, b) => askMost ? differenceCounts[b]! - differenceCounts[a]! : differenceCounts[a]! - differenceCounts[b]!)[0]!;
  return mcq(`Among differences ${candidates.join(", ")}, which is ${askMost ? "most" : "least"} likely?`, `Difference ${chosen}`,
    [...candidates.map((difference) => `Difference ${difference}`), "They are equally likely"],
    `Correct. Difference ${chosen} appears in ${differenceCounts[chosen]} of the 36 ordered pairs.`, "Count the ordered pairs for each listed difference.", { type: "diceGrid", mode: "difference", highlight: -1 });
});

// Chanzia claims each difference 0-5 is a 1-out-of-6 chance (6 of 36 pairs). Differences 0 and 3
// really are 6 pairs; the others are not, so the verdict changes with the difference checked.
const explainDifferenceOdds = fresh(() => {
  const difference = randInt(0, 5);
  const count = differenceCounts[difference]!;
  const sixPairs = count === 6;
  const answer = sixPairs ? `Difference ${difference} is 6 of 36 pairs, but other differences are not` : `Chanzia is wrong: difference ${difference} is ${count} of 36 pairs, not 6`;
  const nearCount = count === 10 ? 8 : count + 2;
  const wrongCount = pick([2, 4, 8, 10].filter((n) => n !== count && n !== nearCount));
  return mcq(`Chanzia says every difference from 0 to 5 has a 1-out-of-6 chance. Check difference ${difference}.`, answer,
    [sixPairs ? `Chanzia is wrong: difference ${difference} is ${wrongCount} of 36 pairs, not 6` : `Difference ${difference} is 6 of 36 pairs, but other differences are not`,
      "Chanzia is right: every difference is 6 of 36 pairs", `Chanzia is wrong: difference ${difference} is ${nearCount} of 36 pairs, not 6`],
    `Correct. Difference ${difference} appears in ${count} of the 36 ordered pairs.`, "Count the ordered pairs that make the difference, and compare with 6 of 36.", { type: "diceGrid", mode: "difference", highlight: -1 });
});

// The race splits the six differences between the racers. Fair splits give each racer 18 of the
// 36 ordered pairs; the unfair ones are random splits that do not. No counts are printed on the
// rules (CH5-02): the child types each racer's pairs, so the counting is the task.
const FAIR_SPLITS = [[0, 2, 4], [0, 1, 5], [1, 2]] as const;
const pairTotal = (differences: readonly number[]) => differences.reduce((total, difference) => total + differenceCounts[difference]!, 0);
const otherDifferences = (differences: readonly number[]) => [0, 1, 2, 3, 4, 5].filter((difference) => !differences.includes(difference));
const raceLabel = (player: readonly number[], chanzia: readonly number[]) => `You: ${player.join(", ")} · Chanzia: ${chanzia.join(", ")}`;

function unfairSplit(taken: readonly string[]): { player: number[]; chanzia: number[] } {
  for (;;) {
    const player = shuffle([0, 1, 2, 3, 4, 5]).slice(0, randInt(2, 4)).sort((a, b) => a - b);
    const chanzia = otherDifferences(player);
    if (pairTotal(player) !== 18 && !taken.includes(raceLabel(player, chanzia))) return { player, chanzia };
  }
}

function raceTask(): PracticeTask {
  const split = pick(FAIR_SPLITS);
  const [fairPlayer, fairChanzia] = Math.random() < 0.5 ? [[...split], otherDifferences(split)] : [otherDifferences(split), [...split]];
  const fair = { id: "fair", label: raceLabel(fairPlayer, fairChanzia), playerDifferences: fairPlayer, chanziaDifferences: fairChanzia };
  const first = unfairSplit([fair.label]);
  const unfairA = { id: "unfair-a", label: raceLabel(first.player, first.chanzia), playerDifferences: first.player, chanziaDifferences: first.chanzia };
  const second = unfairSplit([fair.label, unfairA.label]);
  const unfairB = { id: "unfair-b", label: raceLabel(second.player, second.chanzia), playerDifferences: second.player, chanziaDifferences: second.chanzia };
  return {
    kind: "chanceDiceRace",
    prompt: pick(["Repair the two-dice race, then test it against Chanzia.", "Find equal-chance rules, then race Chanzia.", "Balance the 36 dice pairs before Chanzia starts the race."]),
    choices: shuffle([fair, unfairA, unfairB]),
    answerId: "fair",
    opponentName: "Chanzia",
    opponentImage: "/images/chanzia-roller-cutout.png",
    winningScore: 3,
    countPairs: true,
  };
}
const repairRaceA = fresh(raceTask);
const repairRaceB = fresh(raceTask);
const repairRaceC = fresh(raceTask);

// Week 4: repeated experiments and relative frequency.
function spinnerTrial(): PracticeTask {
  const [a, b] = colourPair();
  const total = pick([4, 5, 6] as const);
  const countA = randInt(1, total - 1);
  return { kind: "chanceSpinTally", prompt: `Run ${total + 6} spins and record every result.`, tool: "spinner", draw: (spinner(countA, total, a, b) as Extract<ChanceVisual, { type: "spinner" }>).wedges, spins: total + 6, labels: [{ key: a, name: cap(NAMES[a]!), colour: a }, { key: b, name: cap(NAMES[b]!), colour: b }], followUpKey: pick([a, b]) };
}
function coinTrial(): PracticeTask {
  const spins = randInt(10, 20);
  return { kind: "chanceSpinTally", prompt: `Toss the coin ${spins} times and record every outcome.`, tool: "coin", draw: ["heads", "tails"], spins, labels: [{ key: "heads", name: "Heads" }, { key: "tails", name: "Tails" }], followUpKey: pick(["heads", "tails"]) };
}
function dieTrial(): PracticeTask {
  const spins = randInt(12, 24);
  return { kind: "chanceSpinTally", prompt: `Roll the die ${spins} times and record every number.`, tool: "die", draw: ["1", "2", "3", "4", "5", "6"], spins, labels: [1, 2, 3, 4, 5, 6].map((value) => ({ key: String(value), name: String(value) })), followUpKey: String(randInt(1, 6)) };
}
const runSpinner = fresh(spinnerTrial);
const runCoin = fresh(coinTrial);
const runDie = fresh(dieTrial);

const writeFrequency = fresh(() => {
  const total = pick([12, 16, 20, 24, 30] as const);
  const target = randInt(2, total - 2);
  return mcq(`A target outcome occurred ${target} times in ${total} trials. What is its relative frequency?`, `${target}/${total}`,
    [`${total}/${target}`, `${target}/${total - target}`, `${target + 1}/${total}`],
    "Correct. Frequency is the outcome count over the total number of trials.", "Type the target count first, then the total number of trials.", frequency(["Target", "Other"], [target, total - target]));
});

const readFrequency = fresh(() => {
  const total = pick([20, 24, 30] as const);
  const first = randInt(4, total - 5);
  const second = total - first;
  const equal = "They had equal frequency";
  const answer = first === second ? equal : `Outcome ${first > second ? "A" : "B"}`;
  return mcq(`Outcome A occurred ${first} times and B occurred ${second} times. Which had the greater relative frequency?`, answer,
    ["Outcome A", "Outcome B", equal, "There were no trials"],
    answer === equal ? `Correct. Both outcomes occurred ${first} times out of the same ${total} trials.` : `Correct. ${answer} occurred more often out of the same ${total} trials.`,
    "Compare the two counts because they share the same total.", frequency(["A", "B"], [first, second]));
});

// The blue count is the missing numerator: the child finds it from the other results
// and the total, so neither the prompt nor the chart states the answer. Blue is never
// exactly half, where the blue count would equal the other count shown in the prompt.
const completeFrequency = fresh(() => {
  const total = pick([20, 30, 40] as const);
  const drawn = randInt(5, total - 6);
  const target = drawn >= total / 2 ? drawn + 1 : drawn;
  const other = total - target;
  const otherOnly: ChanceVisual = { type: "frequency", labels: ["Other"], counts: [other], total };
  return mcq(`In ${total} trials, ${other} results were not blue. Blue's relative frequency is the blue count out of ${total}. How many blue results were recorded?`, String(target),
    [String(other), String(total), String(target + 1), String(Math.max(1, target - 1))],
    `Yes. ${total} − ${other} = ${target}, so the numerator is the ${target} blue results.`, "The numerator is the blue count: take the other results away from all the trials.", otherOnly);
});

const compareRuns = fresh(() => {
  const total = pick([20, 30] as const);
  const farApart = Math.random() < 0.3;
  let first: number;
  let second: number;
  if (farApart) {
    first = randInt(Math.floor(total * 0.1), Math.floor(total * 0.2));
    second = randInt(Math.floor(total * 0.8), Math.floor(total * 0.9));
    if (Math.random() < 0.5) [first, second] = [second, first];
  } else {
    first = randInt(Math.floor(total * 0.35), Math.floor(total * 0.65));
    second = randInt(Math.floor(total * 0.35), Math.floor(total * 0.65));
    if (second === first) second = Math.min(total - 1, second + 1);
  }
  const variesText = "Repeated fair trials can have different frequencies";
  const testText = "The runs are very far apart, so test the coin with more trials";
  const higher = first > second ? "A" : "B";
  return mcq(`Trial A recorded ${first} heads out of ${total}; Trial B recorded ${second} heads out of ${total}. What is the best conclusion?`, farApart ? testText : variesText,
    [farApart ? variesText : testText, `Trial ${higher} is the correct run because it has more heads`, `Both trials should have exactly ${total / 2} heads`],
    farApart ? "Correct. A gap that large is unusual for a fair coin, so gather more evidence." : "Correct. Chance creates variation between repeated trials.",
    farApart ? "Small differences are normal, but a gap this large is worth testing." : "Different short-run frequencies can both come from a fair coin.", frequency(["Trial A", "Trial B"], [first, second], `Heads in each trial of ${total} tosses`));
});

const compareTrialsInteractive = fresh(() => {
  const spins = randInt(12, 30);
  return { kind: "chanceAutoTally", prompt: `Run two ${spins}-trial experiments, compare their relative frequencies and explain the variation.`, tool: "coin", draw: ["heads", "tails"], spins, labels: [{ key: "heads", name: "Heads" }, { key: "tails", name: "Tails" }], mode: "compareFrequencies" };
});

const variationReason = fresh(() => {
  const total = pick([20, 30, 40] as const);
  const a = randInt(Math.floor(total * 0.35), Math.floor(total * 0.65));
  let b = randInt(Math.floor(total * 0.35), Math.floor(total * 0.65));
  while (b === a) b = randInt(Math.floor(total * 0.35), Math.floor(total * 0.65));
  return mcq(`Two groups used the same fair spinner. Their target frequencies were ${a}/${total} and ${b}/${total}. Why can both be valid?`, "Chance results can vary between repeated experiments",
    [`Group ${a > b ? "B" : "A"} made a mistake because its count is lower`, `A fair spinner always gives exactly ${total / 2}/${total}`, "Only the first group's result counts"],
    "Right. Repeated random experiments do not have to match exactly.", "Fairness describes the chance structure, not an identical short-run result.",
    { type: "frequency", labels: ["Group A", "Group B"], counts: [a, b], total, totalLabel: `${total} trials per group` });
});

// Week 5: compare designed likelihood with frequency evidence.
function compareSpinnerDesign(): PracticeTask {
  const total = pick([6, 8] as const);
  const a = randInt(1, total - 1);
  let b = randInt(1, total - 1);
  if (a === b) b = a === total - 1 ? a - 1 : a + 1;
  const answer = a > b ? "Machine A" : "Machine B";
  return { kind: "chanceCompare", prompt: "Which machine should produce red more often?", tools: [{ label: "Machine A", visual: spinner(a, total) }, { label: "Machine B", visual: spinner(b, total) }], options: options(answer, [answer === "Machine A" ? "Machine B" : "Machine A", "They have the same chance", "Red is impossible"]), answer, feedback: { correct: `Correct. ${answer} gives red a larger share of equal regions.`, wrong: "Compare the fraction of each machine that is red." } };
}

// One bag has 2 other counters and the other has 5, so the bag with 2 usually wins.
// Which label that bag gets is random, so Bag A and Bag B are each right about half the time.
function compareBagDesign(): PracticeTask {
  const [a, b] = colourPair();
  const fewOthers = { target: randInt(2, 6), others: 2 };
  const manyOthers = { target: randInt(2, 6), others: 5 };
  const [bagA, bagB] = Math.random() < 0.5 ? [fewOthers, manyOthers] : [manyOthers, fewOthers];
  const ratioA = bagA.target / (bagA.target + bagA.others);
  const ratioB = bagB.target / (bagB.target + bagB.others);
  const answer = ratioA > ratioB ? "Bag A" : ratioA < ratioB ? "Bag B" : "They have the same chance";
  const tool = (label: string, bag: typeof fewOthers) => ({ label, visual: { type: "bag" as const, counters: shuffle([...Array(bag.target).fill(a), ...Array(bag.others).fill(b)] as string[]) }, caption: `${bag.target}/${bag.target + bag.others} ${NAMES[a]}` });
  return { kind: "chanceCompare", prompt: `Which bag gives a better chance of drawing ${NAMES[a]}?`, tools: [tool("Bag A", bagA), tool("Bag B", bagB)], options: options(answer, ["Bag A", "Bag B", "They have the same chance", `${cap(NAMES[a]!)} is impossible`]), answer, feedback: { correct: "Correct. You compared the target share, not just the target count.", wrong: "Compare target counters out of all counters in each bag." } };
}
const predictSpinnerDesign = fresh(compareSpinnerDesign);
const predictBagDesign = fresh(compareBagDesign);
const predictCount = fresh(() => {
  const total = pick([5, 6, 8] as const);
  const red = randInt(1, total - 1);
  return { kind: "chancePredictCount", prompt: `Predict how often red will appear in ${total * 3} spins, then test your estimate against Chanzia.`, wedges: (spinner(red, total) as Extract<ChanceVisual, { type: "spinner" }>).wedges, targetKey: RED, targetName: "red", spins: total * 3 };
});

const estimateFromFrequency = fresh(() => {
  const total = pick([30, 40, 50] as const);
  // The larger count is strictly more than half (no tie), and it goes to A or B at random.
  const larger = randInt(Math.floor(total / 2) + 1, total - 8);
  const [a, b] = Math.random() < 0.5 ? [larger, total - larger] : [total - larger, larger];
  const winner = a > b ? "A" : "B";
  return mcq(`After ${total} trials, outcome A occurred ${a} times and B occurred ${b} times. Which outcome is estimated to be more likely?`, `Outcome ${winner}`,
    [`Outcome ${winner === "A" ? "B" : "A"}`, "They are equally likely", "Neither outcome is possible"],
    `Correct. ${winner} has the greater observed relative frequency.`, "Use the recorded frequency as evidence for the estimate.", frequency(["A", "B"], [a, b]));
});

const compareFrequencyEvidence = fresh(() => {
  const totalA = pick([20, 30, 40] as const);
  const totalB = pick([20, 30, 40] as const);
  const targetA = Math.round(totalA * pick([0.25, 0.4, 0.6, 0.75] as const));
  let targetB = Math.round(totalB * pick([0.25, 0.4, 0.6, 0.75] as const));
  if (targetA / totalA === targetB / totalB) targetB = Math.min(totalB - 1, targetB + 1);
  const answer = targetA / totalA > targetB / totalB ? "Experiment A" : "Experiment B";
  return mcq(`Target appeared ${targetA}/${totalA} in Experiment A and ${targetB}/${totalB} in Experiment B. Which estimated likelihood is greater?`, answer,
    [answer === "Experiment A" ? "Experiment B" : "Experiment A", "They are equal", "The totals cannot be compared"],
    "Correct. You compared each frequency as a share of its own total.", "Different totals require comparing relative frequency, not only numerators.", frequency(["A target", "A other", "B target", "B other"], [targetA, totalA - targetA, targetB, totalB - targetB]));
});
const estimateSpinnerRun = fresh(() => {
  const [major, minorA, minorB] = shuffle(COLOURS).slice(0, 3) as [string, string, string];
  const majorCount = randInt(3, 5);
  return { kind: "chanceAutoTally", prompt: "Run the uneven spinner and use its recorded frequencies to estimate the most likely outcome.", tool: "spinner", draw: shuffle([...Array(majorCount).fill(major), minorA, minorB] as string[]), spins: randInt(18, 32), labels: [{ key: major, name: cap(NAMES[major]!), colour: major }, { key: minorA, name: cap(NAMES[minorA]!), colour: minorA }, { key: minorB, name: cap(NAMES[minorB]!), colour: minorB }], mode: "most",
    question: "Which colour is most likely on this spinner? Use the results.",
    feedback: { correct: `Yes. It came up most, so it is the best estimate. On this spinner, ${NAMES[major]} has ${majorCount} of the ${majorCount + 2} parts.`, wrong: `The results are the evidence: pick the colour that came up most. On this spinner, ${NAMES[major]} has ${majorCount} of the ${majorCount + 2} parts.`} };
});

// Judge a die-results chart: the correct verdict depends on the data, so the
// answer varies between "looks fair" and "may be loaded".
const judgeDieEvidence = fresh(() => {
  const total = pick([30, 36, 42] as const);
  const loaded = Math.random() < 0.5;
  let counts: number[];
  if (loaded) {
    const heavy = Math.round(total * pick([0.42, 0.48, 0.55] as const));
    const rest = spreadTotal(total - heavy, 5);
    const face = randInt(0, 5);
    counts = [...rest.slice(0, face), heavy, ...rest.slice(face)];
  } else {
    counts = fairSpread(total, 6);
  }
  const fairText = "The numbers are fairly evenly spread, so the die looks fair";
  const loadedText = "One number appears far more often, so the die may be loaded";
  const answer = loaded ? loadedText : fairText;
  return mcq("What do these die results suggest?", answer,
    [loaded ? fairText : loadedText, "Every future roll is now certain", "The die is broken forever"],
    loaded ? "Right. One face stands out far above the rest — that is evidence to test more." : "Right. A broad, even spread is what a fair die usually gives.",
    "Look at whether one number sticks out far above the others.", frequency(["1", "2", "3", "4", "5", "6"], counts));
});
const compareFairLoaded2 = fresh(() => {
  const total = pick([30, 36, 42] as const);
  const loaded = Math.random() < 0.5;
  let counts: number[];
  if (loaded) {
    const heavy = Math.round(total * pick([0.45, 0.5, 0.55] as const));
    const rest = spreadTotal(total - heavy, 5);
    const face = randInt(0, 5);
    counts = [...rest.slice(0, face), heavy, ...rest.slice(face)];
  } else {
    counts = fairSpread(total, 6);
  }
  const balancedText = "Run more trials — the spread is close, so keep the fair verdict for now";
  const suspectText = "Suspect a loaded die and gather more evidence to be sure";
  const answer = loaded ? suspectText : balancedText;
  return mcq("Based only on this chart, what is the fairest next step?", answer,
    [loaded ? balancedText : suspectText, "Declare the result certain after one run", "Ignore the recorded frequencies"],
    loaded ? "Correct. A strong spike is evidence worth testing, not proof yet." : "Correct. A close spread is what a fair die gives — no reason to cry foul yet.",
    "Let the chart's spread decide whether to suspect bias.", frequency(["1", "2", "3", "4", "5", "6"], counts));
});
const compareFairLoaded = fresh(() => {
  const fair = frequency(["1", "2", "3", "4", "5", "6"], [6, 5, 7, 6, 5, 7]);
  const loaded = frequency(["1", "2", "3", "4", "5", "6"], [3, 3, 4, 3, 3, 20]);
  const flip = Math.random() < 0.5;
  return { kind: "chanceCompare", prompt: "Which result chart gives stronger evidence of a loaded die?", tools: flip ? [{ label: "Chart A", visual: loaded }, { label: "Chart B", visual: fair }] : [{ label: "Chart A", visual: fair }, { label: "Chart B", visual: loaded }], options: options(flip ? "Chart A" : "Chart B", [flip ? "Chart B" : "Chart A", "Both charts prove fairness", "Neither chart contains evidence"]), answer: flip ? "Chart A" : "Chart B", feedback: { correct: "Correct. One face dominates that chart far beyond the others.", wrong: "Look for the chart where one face appears far more often." } };
});

// Week 6: plan, run and defend a complete investigation.
const planQuestion = fresh(() => {
  const tool = pick(["coin", "spinner", "die", "bag"] as const);
  const trials = pick([20, 30, 40] as const);
  // "trials" appears in both kinds of question, so the keyword alone never picks the answer.
  const testable = [
    `Which ${tool} outcome occurs most often in ${trials} trials?`,
    `Is this ${tool} fair?`,
    `Does one ${tool} outcome come up about half the time?`,
    `Which ${tool} outcome is least common?`,
  ];
  const notTestable = [
    `Which ${tool} looks nicest after ${trials} trials?`,
    `Who invented the ${tool}?`,
    `How heavy is the ${tool} without weighing it?`,
    `What will the next ${trials} trials of the ${tool} be, in order?`,
  ];
  const toolVisual: ChanceVisual = tool === "coin" ? { type: "coin" } : tool === "die" ? { type: "die", face: randInt(1, 6) } : tool === "spinner" ? spinner(2, 4) : { type: "bag", counters: [RED, BLUE, RED, GOLD] };
  // Flip which kind of question is the answer so it is not always the testable one.
  if (Math.random() < 0.5) {
    return mcq("Which question CAN be tested with repeated trials?", pick(testable),
      shuffle(notTestable).slice(0, 3),
      "Correct. It names outcomes we can count across repeated trials.", "Pick the question that repeated chance trials can actually answer.", toolVisual);
  }
  return mcq("Which question can NOT be answered by repeated trials?", pick(notTestable),
    shuffle(testable).slice(0, 3),
    "Correct. That question is not about counting outcomes across trials.", "Pick the question that counting outcomes cannot answer.", toolVisual);
});
const planMethod = fresh(() => {
  const trials = pick([20, 30, 40] as const);
  const tool = pick(["coin", "spinner", "die", "counter bag"] as const);
  const good = [
    "Use the same tool and rule, and record every result",
    "Keep the rule fixed and replace each drawn item before the next trial",
    "Record every outcome, even the ones you did not predict",
  ];
  const bad = [
    "Change the tool after every result",
    "Record only your favourite outcomes",
    "Stop as soon as your prediction is winning",
    "Skip the results that do not match your guess",
  ];
  if (Math.random() < 0.5) {
    return mcq(`Which method makes a ${trials}-trial ${tool} investigation trustworthy?`, pick(good),
      shuffle(bad).slice(0, 3), "Correct. A fair, consistent method makes the frequencies comparable.", "A trustworthy method keeps the rule fixed and records every result.");
  }
  return mcq(`Which choice would SPOIL a ${trials}-trial ${tool} investigation?`, pick(bad),
    shuffle(good).slice(0, 3), "Correct. That breaks the fair, consistent method.", "The spoiler is the choice that changes the rule or hides results.");
});
const planTable = fresh(() => {
  const outcomes = pick(["heads and tails", "die faces 1 to 6", "red, blue and gold"] as const);
  const trials = pick([20, 30, 40] as const);
  const good = [
    "One labelled row for every possible outcome",
    "A clear label and a tally space for each outcome",
    "Room for every outcome, even the unlikely ones",
  ];
  const bad = [
    "A row only for the predicted winner",
    "Tallies that do not add up to the number of trials",
    "Extra rows for outcomes that cannot happen",
    "Rows only for the outcomes you like",
  ];
  if (Math.random() < 0.5) {
    return mcq(`A ${trials}-trial investigation records ${outcomes}. What must the results table include?`, pick(good),
      shuffle(bad).slice(0, 3), "Correct. Every possible outcome needs its own place to be recorded.", "The table must match the complete outcome set.");
  }
  return mcq(`A ${trials}-trial investigation records ${outcomes}. What would make the results table WRONG?`, pick(bad),
    shuffle(good).slice(0, 3), "Correct. That table would not match the real outcome set.", "The wrong table leaves out outcomes or adds ones that cannot happen.");
});

const investigationSpinner = fresh(() => {
  const [major, second, third] = shuffle(COLOURS).slice(0, 3) as [string, string, string];
  const majorCount = randInt(3, 5);
  const secondCount = randInt(1, majorCount - 1);
  const parts = majorCount + secondCount + 1;
  // The prediction is marked against the spinner's parts (CH5-05), so the feedback says so.
  return { kind: "chanceAutoTally", prompt: "Predict, run and record the uneven spinner investigation.", tool: "spinner", draw: shuffle([...Array(majorCount).fill(major), ...Array(secondCount).fill(second), third] as string[]), spins: randInt(24, 40), labels: [{ key: major, name: cap(NAMES[major]!), colour: major }, { key: second, name: cap(NAMES[second]!), colour: second }, { key: third, name: cap(NAMES[third]!), colour: third }], mode: "predictMost",
    feedback: { correct: `Yes. ${cap(NAMES[major]!)} has ${majorCount} of the ${parts} parts, more than any other colour, so it is the best prediction.`, wrong: `Predict from the spinner: ${NAMES[major]} has ${majorCount} of the ${parts} parts, more than any other colour.` } };
});
const investigationCoin = fresh(() => ({ kind: "chanceAutoTally", prompt: "Run and compare two fair-coin investigations, then defend what the relative frequencies show.", tool: "coin", draw: ["heads", "tails"], spins: randInt(20, 40), labels: [{ key: "heads", name: "Heads" }, { key: "tails", name: "Tails" }], mode: "compareFrequencies" }));
const investigationDie = fresh(() => ({ kind: "chanceSpinTally", prompt: "Run the die investigation and record every result, then find a relative frequency.", tool: "die", draw: ["1", "2", "3", "4", "5", "6"], spins: randInt(18, 36), labels: [1, 2, 3, 4, 5, 6].map((value) => ({ key: String(value), name: String(value) })), followUpKey: String(randInt(1, 6)) }));

// Week 6 Lesson 3 "Defend the Verdict" (CH5-14, Sean 31 Dec): a chain on ONE results chart, in the same
// order every time: pick the verdict the chart supports, then pick the one true sentence of evidence for
// it, then type the fraction that backs it. Steps 2 and 3 name the correct verdict, which is the one the
// child picked, or the one the wrong-answer sheet has just shown them. Each chart either has one clear
// winner or is close, and varies the tool (die faces or spinner colours).
function verdictChart() {
  const total = pick([30, 36, 42] as const);
  const winner = Math.random() < 0.5;
  const useDie = Math.random() < 0.5;
  const items = useDie ? ["1", "2", "3", "4", "5", "6"] : shuffle(COLOURS).slice(0, 3).map((c) => cap(NAMES[c]!));
  const k = items.length;
  let counts: number[];
  if (winner) {
    // One clear winner, but not the same chart each time: the winner's share and the spread of the
    // others both vary, and the winner always stays well clear of the next result.
    let rest: number[];
    let top: number;
    do {
      top = Math.round(total * (useDie ? pick([0.28, 0.3, 0.33]) : pick([0.5, 0.53, 0.56, 0.6])));
      rest = fairSpread(total - top, k - 1);
    } while (top - Math.max(...rest) < Math.ceil(total * (useDie ? 0.12 : 0.15)));
    const idx = randInt(0, k - 1);
    counts = [...rest.slice(0, idx), top, ...rest.slice(idx)];
  } else {
    // A close chart still has one most common result (never a tie), so step 3 can ask about it.
    do counts = fairSpread(total, k); while (counts.filter((count) => count === Math.max(...counts)).length > 1);
  }
  const top = Math.max(...counts);
  const low = Math.min(...counts);
  const second = [...counts].sort((a, b) => b - a)[1]!;
  return { total, winner, useDie, items, counts, top, low, second, topName: items[counts.indexOf(top)]!, lowName: items[counts.indexOf(low)]!, even: total / k, visual: frequency(items, counts) };
}
type VerdictChart = ReturnType<typeof verdictChart>;

/** "5s" for a die face, "red" for a colour, read in the middle of a sentence. */
const resultsOf = (name: string) => (/^\d$/.test(name) ? `${name}s` : name.toLowerCase());
/** A result as the subject of a sentence: "The 3" for a die face, "Gold" for a colour. */
const resultName = (chart: VerdictChart, name: string) => (chart.useDie ? `The ${name}` : name);
/** A result's bar: "The bar for the 3", "Gold's bar". */
const barOf = (chart: VerdictChart, name: string) => (chart.useDie ? `The bar for the ${name}` : `${name}'s bar`);
/** "Rolling a 5 is certain next time" / "Gold is certain to come up next time". */
const certainText = (chart: VerdictChart) => (chart.useDie ? `Rolling a ${chart.topName} is certain next time` : `${chart.topName} is certain to come up next time`);

// Step 1: the verdict. The right one depends on whether one result clearly won or the results were
// close, and never overclaims; the sheet says why each overclaim is wrong for this chart. The hint is
// a method line only: the explanation names the winner and its count.
function verdictStep(chart: VerdictChart): PracticeTask {
  const { winner, topName, top, total, second, low } = chart;
  const name = resultName(chart, topName);
  const winnerText = `${name} came up most often in this investigation`;
  const closeText = "The results were close — no outcome clearly stood out";
  // A close chart still has one bar a count or two higher, so "came up most often" would be true there
  // too; the close case's trap is the overclaim a child might make from that small lead.
  const overclaimText = `${name} clearly beat the others, so it is more likely to come up`;
  const answer = winner ? winnerText : closeText;
  const explanation = winner
    ? `${name} came up ${top} of ${total} times, far more than the next result (${second}), so it came up most often. That does not make it certain next time: the other results still came up ${total - top} times, so they are not impossible.`
    : `Every result came up between ${low} and ${top} of ${total} times. ${name} came up only ${top} of ${total} times, ${top - second} more than the next result, so nothing clearly stood out. A lead that small does not make ${chart.useDie ? `the ${topName}` : topName} more likely or certain, and no result is impossible.`;
  return mcq("Step 1 of 3. Read the results. Which verdict fits the evidence?", answer,
    [winner ? closeText : overclaimText, certainText(chart), "The other outcomes are now impossible"],
    "Correct. The verdict matches the frequencies without overclaiming.",
    "Compare the tallest bar with the others: is the gap big, or are the bars close? A verdict should not claim more than the chart shows.",
    chart.visual, explanation);
}

// Step 2: the evidence for that verdict. Every choice quotes numbers in the same form, and only one is
// true of this chart.
function evidenceStep(chart: VerdictChart): PracticeTask {
  const { total, winner, top, low, second, topName, lowName } = chart;
  const name = resultName(chart, topName);
  const outOf = (result: string, count: number) => `${resultName(chart, result)} came up ${count} of ${total} times`;
  const method = "Check each sentence against the bar heights. Only one of them is true of this chart.";
  if (winner) {
    const answer = `${outOf(topName, top)}, far more than the others`;
    return mcq(`Step 2 of 3. Verdict: "${name} came up most often." Which evidence backs it?`, answer,
      [`${outOf(lowName, low)}, far more than the others`, `Every result came up between ${low} and ${low + 2} times`, `${outOf(topName, low)}, the same as the others`],
      `Correct. ${name} has ${top} of the ${total} results, well above every other bar.`, method, chart.visual,
      `${barOf(chart, topName)} reaches ${top} of ${total}; the next tallest is only ${second}. That gap is the evidence. ${resultName(chart, lowName)} came up just ${low} times, and the bars do not all sit between ${low} and ${low + 2}.`);
  }
  const answer = `Every result came up between ${low} and ${top} times`;
  return mcq('Step 2 of 3. Verdict: "The results were close." Which evidence backs it?', answer,
    [`${outOf(topName, top)}, far more than the others`, `${resultName(chart, lowName)} never came up in the ${total} trials`, `Every result came up between ${low + 3} and ${top + 3} times`],
    `Correct. Every bar is between ${low} and ${top}, so no result stands out.`, method, chart.visual,
    `The bars run from ${low} to ${top} of ${total}, only ${top - low} apart, so ${chart.useDie ? `the ${topName}` : topName} was not far ahead and every result came up at least ${low} times.`);
}

// Step 3: the fraction that backs the verdict. A clear winner's share is far above an even share;
// on a close chart even the most common result's share is near an even share.
function fractionStep(chart: VerdictChart): PracticeTask {
  const { total, winner, top, topName, even } = chart;
  const name = resultName(chart, topName);
  const answer = `${top}/${total}`;
  const prompt = winner
    ? `Step 3 of 3. Back the verdict "${name} came up most often" with a fraction. What fraction of all ${total} results were ${resultsOf(topName)}?`
    : `Step 3 of 3. Back the verdict "The results were close." ${name} came up most. What fraction of all ${total} results were ${resultsOf(topName)}?`;
  const why = winner
    ? `far more than an even share of ${even}/${total}, so ${chart.useDie ? `the ${topName}` : topName} really did come up most often.`
    : `close to an even share of ${even}/${total}, so even the most common result was not far ahead: the results were close.`;
  return mcq(prompt, answer, [`${total}/${top}`, `${top}/${total - top}`, `${total - top}/${total}`],
    `Correct. ${answer} is ${why}`,
    "Read that result's bar, then write its count over the total number of results.",
    chart.visual,
    `${name} came up ${top} times out of all ${total} results, so the fraction is ${answer}. That is ${why}`);
}

/**
 * The lesson's own chain: every chart is asked about three times in order (verdict, evidence, fraction),
 * then a new chart starts. Each step is marked inSequence so the lesson never rerolls it as a repeat.
 */
function defendVerdictTaskSet(): RealmLessonTaskSet {
  let queue: PracticeTask[] = [];
  const nextStep = () => {
    if (queue.length === 0) {
      const chart = verdictChart();
      queue = [verdictStep(chart), evidenceStep(chart), fractionStep(chart)].map((task) => ({ ...task, inSequence: true }));
    }
    return queue.shift()!;
  };
  return { teaching: nextStep, activities: [nextStep, nextStep, nextStep] };
}

const LESSONS: Record<string, LessonSpec> = {
  "1-1": { teaching: bagLens, activities: [bagLens, dieLens, spinnerLens] },
  "1-2": { teaching: listCoinOutcomes, activities: [listSpinnerOutcomes, listDieOutcomes, listBagOutcomes] },
  "1-3": { teaching: equalNormalDie, activities: [equalNormalDie, equalBagCheck, equalSpinnerCheck] },
  "2-1": { teaching: equalRegions, activities: [equalRegions, equalCounters, equalSingleFaces] },
  "2-2": { teaching: unequalSpinner, activities: [unequalSpinner, repeatedFaceDie, unequalBag] },
  "2-3": { teaching: promotionBias, activities: [promotionBias, hiddenWheelBias, hiddenDieBias] },
  "3-1": { teaching: totalDicePairs, activities: [countTwoTools, countSumPairs, countDifferencePairs] },
  "3-2": { teaching: compareDifferences, activities: [compareDifferences, mostLikelyDifference, explainDifferenceOdds] },
  "3-3": { teaching: explainDifferenceOdds, activities: [repairRaceA, repairRaceB, repairRaceC] },
  "4-1": { teaching: runSpinner, activities: [runSpinner, runCoin, runDie] },
  "4-2": { teaching: writeFrequency, activities: [writeFrequency, readFrequency, completeFrequency] },
  "4-3": { teaching: compareRuns, activities: [compareRuns, compareTrialsInteractive, variationReason] },
  "5-1": { teaching: predictSpinnerDesign, activities: [predictSpinnerDesign, predictBagDesign, predictCount] },
  "5-2": { teaching: estimateFromFrequency, activities: [estimateFromFrequency, compareFrequencyEvidence, estimateSpinnerRun] },
  "5-3": { teaching: judgeDieEvidence, activities: [judgeDieEvidence, compareFairLoaded2, compareFairLoaded] },
  "6-1": { teaching: planQuestion, activities: [planQuestion, planMethod, planTable] },
  "6-2": { teaching: investigationSpinner, activities: [investigationSpinner, investigationCoin, investigationDie] },
};

export function getChanceHollowLevel5TaskSet(lessonId: string): RealmLessonTaskSet | null {
  const match = /y5-chance-w(\d+)-l(\d+)/.exec(lessonId);
  if (!match) return null;
  // Week 6 Lesson 3 is one chain on one chart, so its steps share state for the lesson.
  if (Number(match[1]) === 6 && Number(match[2]) === 3) return defendVerdictTaskSet();
  const spec = LESSONS[`${Number(match[1])}-${Number(match[2])}`];
  if (!spec) return null;
  return {
    teaching: () => spec.teaching(),
    activities: spec.activities,
  };
}
