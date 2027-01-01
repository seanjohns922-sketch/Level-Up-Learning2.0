import type { ChanceVisual, PracticeTask } from "@/data/activities/year1/practice-task";
import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";

type Gen = () => PracticeTask;

type ChanceCase = {
  prompt: string;
  answer: string;
  options: readonly string[];
  correct: string;
  wrong: string;
  visual?: ChanceVisual;
};

const RED = "#e5484d";
const BLUE = "#3b82f6";
const GREEN = "#22c55e";
const YELLOW = "#eab308";
const PURPLE = "#8b5cf6";

const choice = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;
const randInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Paint = { k: string; n: string };
const PAL: readonly Paint[] = [
  { k: RED, n: "red" },
  { k: BLUE, n: "blue" },
  { k: GREEN, n: "green" },
  { k: YELLOW, n: "yellow" },
  { k: PURPLE, n: "purple" },
];
const plural = (n: number) => (n === 1 ? "" : "s");

function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

// Pick up to `count` distinct distractors (not equal to answer or each other).
function distinctOptions(answer: string, candidates: readonly string[], count = 3): string[] {
  const picked: string[] = [];
  for (const c of shuffle(candidates)) {
    if (c !== answer && !picked.includes(c) && picked.length < count) picked.push(c);
  }
  return shuffle([answer, ...picked]);
}

// Many cases list the answer first, so the choices are shuffled every time (rotating them by a
// counter walked the answer through the slots in a fixed cycle).
function task(c: ChanceCase): PracticeTask {
  return {
    kind: "mcq",
    prompt: c.prompt,
    options: shuffle(c.options),
    answer: c.answer,
    feedback: { correct: c.correct, wrong: c.wrong },
    ...(c.visual ? { visual: c.visual } : {}),
  };
}

// Parametric: builds a freshly randomised case each call.
function generated(makers: readonly (() => ChanceCase)[]): Gen {
  let lastPrompt = "";
  return () => {
    let c = choice(makers)();
    for (let guard = 0; c.prompt === lastPrompt && guard < 8; guard += 1) c = choice(makers)();
    lastPrompt = c.prompt;
    return task(c);
  };
}

// ───────────────────────── Week 1: Equally Likely Outcomes ───────────────────
// L1 "Fair or Not Fair?" — two colours with random counts (sometimes equal).
function fairMaker(): ChanceCase {
  if (Math.random() < 0.25) {
    return { prompt: "A coin can land heads or tails. Are heads and tails equally likely?", answer: "Yes, each side has the same chance", options: ["Yes, each side has the same chance", "No, heads is more likely", "No, tails is impossible", "No, heads is certain"], correct: "Yes. A fair coin has two sides with the same chance.", wrong: "A fair coin has heads and tails; neither side has more chance.", visual: { type: "coin", face: "heads" } };
  }
  const isSpinner = Math.random() < 0.5;
  const [c1, c2] = shuffle(PAL).slice(0, 2) as [Paint, Paint];
  const a = randInt(1, 4);
  const b = Math.random() < 0.4 ? a : (() => { let x = randInt(1, 4); while (x === a) x = randInt(1, 4); return x; })();
  const items = shuffle([...Array(a).fill(c1.k), ...Array(b).fill(c2.k)] as string[]);
  const equal = a === b;
  const bigger = a > b ? c1 : c2;
  const answer = equal ? "Yes, they are equally likely" : `No, ${bigger.n} is more likely`;
  const prompt = isSpinner
    ? `This spinner has ${a} ${c1.n} part${plural(a)} and ${b} ${c2.n} part${plural(b)}. Is ${c1.n} just as likely as ${c2.n}?`
    : `A bag has ${a} ${c1.n} and ${b} ${c2.n} counter${plural(b)}. Is ${c1.n} just as likely as ${c2.n}?`;
  return {
    prompt,
    answer,
    options: [`Yes, they are equally likely`, `No, ${c1.n} is more likely`, `No, ${c2.n} is more likely`, `No, ${c1.n} is impossible`],
    correct: equal ? `Yes. Both have ${a}, so they are equally likely.` : `Correct. ${cap(bigger.n)} has more, so ${bigger.n} is more likely.`,
    wrong: equal ? `Equal counts (${a} and ${b}) mean an equal chance.` : `Compare the counts: ${a} vs ${b}. The bigger one is more likely.`,
    visual: isSpinner ? { type: "spinner", wedges: items } : { type: "bag", counters: items },
  };
}

// L2 "Equal Chance Outcomes" — spot the equally-likely case.
function equalChanceMaker(): ChanceCase {
  // The die question reads the same each time, so it comes up about one time in four, not most lessons' half.
  if (Math.random() < 0.25) {
    const [x, y] = shuffle([1, 2, 3, 4, 5, 6]).slice(0, 2).sort((p, q) => p - q) as [number, number];
    const answer = `Rolling a ${x} and rolling a ${y}`;
    return {
      prompt: "Which pair of outcomes is equally likely on a normal die?",
      answer,
      options: distinctOptions(answer, ["Rolling an even number and rolling a 6", "Rolling less than 5 and rolling a 1", "Rolling a 7 and rolling a 3", "Rolling a number over 4 and rolling a 2"]),
      correct: "Right. Each single face on a normal die has 1 chance out of 6.",
      wrong: "Single die faces are equally likely — each number sits on one face.",
      visual: { type: "die", face: x },
    };
  }
  const each = randInt(2, 3);
  const isSpinner = Math.random() < 0.5;
  const cols = shuffle(PAL).slice(0, choice([2, 3] as const)) as Paint[];
  const items = shuffle(cols.flatMap((c) => Array(each).fill(c.k)) as string[]);
  const answer = cols.length === 2 ? `${cap(cols[0]!.n)} and ${cols[1]!.n} are equally likely` : "All the colours are equally likely";
  return {
    prompt: `Look at this ${isSpinner ? "spinner" : "bag"}. Which statement is true?`,
    answer,
    options: distinctOptions(answer, [`${cap(cols[0]!.n)} is most likely`, `${cap(cols[1]!.n)} is impossible`, `${cap(cols[0]!.n)} is certain`, `${cap(cols[cols.length - 1]!.n)} is least likely`]),
    correct: "Correct. Equal counts give every colour the same chance.",
    wrong: "Every colour has the same count, so they are equally likely.",
    visual: isSpinner ? { type: "spinner", wedges: items } : { type: "bag", counters: items },
  };
}

// L3 "Explain Equal Chance" — pick the reason it is fair.
function explainMaker(): ChanceCase {
  const kind = choice(["coin", "die", "spinner", "bag"] as const);
  if (kind === "coin") {
    return { prompt: "Why are heads and tails equally likely on a fair coin?", answer: "The coin has one head side and one tail side", options: ["The coin has one head side and one tail side", "The coin is made of metal", "The heads side is heavier", "Heads and tails take turns"], correct: "Yes. Two equal sides means an equal chance either way.", wrong: "A fair coin has two matching sides, so neither is more likely.", visual: { type: "coin", face: choice(["heads", "tails"] as const) } };
  }
  if (kind === "die") {
    const [x, y] = shuffle([1, 2, 3, 4, 5, 6]).slice(0, 2) as [number, number];
    return { prompt: `Why is rolling a ${x} just as likely as rolling a ${y}?`, answer: "Each number is on one face", options: ["Each number is on one face", "Six is the highest number on the die", "Smaller numbers are easier to roll", "Both are lucky numbers"], correct: "Yes. Each number appears on exactly one face.", wrong: "Use the die faces: each number appears once.", visual: { type: "die", face: x } };
  }
  const each = randInt(2, 3);
  const [c1, c2] = shuffle(PAL).slice(0, 2) as [Paint, Paint];
  const items = shuffle([...Array(each).fill(c1.k), ...Array(each).fill(c2.k)] as string[]);
  if (kind === "spinner") {
    return { prompt: `Why is this ${c1.n}-${c2.n} spinner fair?`, answer: "It has the same number of each colour part", options: ["It has the same number of each colour part", `${cap(c1.n)} is brighter`, `${cap(c2.n)} is darker`, "The spinner is round"], correct: "Right. Equal colour counts make the outcomes equally likely.", wrong: "Fairness comes from equal counts, not the colours themselves.", visual: { type: "spinner", wedges: items } };
  }
  return { prompt: `A bag has ${each} ${c1.n} and ${each} ${c2.n} counters. Why are the colours equally likely?`, answer: "There is the same number of each colour", options: ["There is the same number of each colour", `${cap(c1.n)} is a more popular colour`, "The bag only holds a few counters", `${cap(c2.n)} counters weigh less`], correct: "Right. Equal counts of each colour give an equal chance.", wrong: `The reason is the counts: ${each} and ${each} is the same number of each.`, visual: { type: "bag", counters: items } };
}

// ───────────────────────────── Week 2: Chance Tools ─────────────────────────
// L1 "Read the Chance Tool" — identify what a tool can land on.
function readToolMaker(): ChanceCase {
  const tool = choice(["coin", "die", "spinner", "bag"] as const);
  if (tool === "coin") {
    return { prompt: "What can this coin land on?", answer: "Heads or tails", options: ["Heads or tails", "Any number 1 to 6", "Red or blue", "Only heads"], correct: "Yes. A coin lands heads or tails.", wrong: "A coin has two faces: heads or tails.", visual: { type: "coin", face: "heads" } };
  }
  if (tool === "die") {
    return { prompt: "What can this die land on?", answer: "Any number from 1 to 6", options: ["Any number from 1 to 6", "Heads or tails", "Any number from 1 to 10", "Red or blue"], correct: "Yes. A die shows the numbers 1 to 6.", wrong: "A normal die has faces numbered 1 to 6.", visual: { type: "die", face: randInt(1, 6) } };
  }
  // Spinners and bags get their own colours each time. The wrong lists leave a colour out, swap one
  // for a colour that is not there, or add one, so the right list is never picked by its length.
  const shuffled = shuffle(PAL);
  const cols = shuffled.slice(0, randInt(3, 4));
  const absent = shuffled[cols.length]!;
  const items = colourItems(cols);
  const answer = colourList(cols);
  const missing = colourList(cols.slice(0, -1));
  const swapAt = randInt(0, cols.length - 1);
  const swapped = colourList(cols.map((c, i) => (i === swapAt ? absent : c)));
  const extra = colourList([...cols, absent]);
  const where = tool === "spinner" ? "on the spinner" : "in the bag";
  return {
    prompt: tool === "spinner" ? "What can this spinner land on?" : "What can you draw from this bag?",
    answer,
    options: [answer, missing, swapped, extra],
    correct: `Yes. Those are the colours ${where}.`,
    wrong: `Find every colour ${where}: ${answer.toLowerCase()}.`,
    visual: tool === "spinner" ? { type: "spinner", wedges: items } : { type: "bag", counters: items },
  };
}

/** "Red, blue or green" for a list of colours. */
function colourList(cols: readonly Paint[]): string {
  const names = cols.map((c) => c.n);
  return cap(names.length === 1 ? names[0]! : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`);
}

/** One or two parts (or counters) of each colour, mixed up. */
function colourItems(cols: readonly Paint[]): string[] {
  return shuffle(cols.flatMap((c) => Array(randInt(1, 2)).fill(c.k)) as string[]);
}

// L2 "Count the Outcomes" — how many possible outcomes.
function countOutcomesMaker(): ChanceCase {
  const tool = choice(["coin", "die", "spinner", "bag"] as const);
  if (tool === "coin") {
    return { prompt: "How many possible outcomes are there for one fair coin toss?", answer: "2", options: ["2", "1", "4", "6"], correct: "Yes. The outcomes are heads and tails.", wrong: "A coin has two possible outcomes: heads or tails.", visual: { type: "coin", face: "tails" } };
  }
  if (tool === "die") {
    return { prompt: "How many possible outcomes are there for one roll of a normal die?", answer: "6", options: ["6", "2", "4", "8"], correct: "Yes. The outcomes are 1, 2, 3, 4, 5 and 6.", wrong: "A normal die has six numbered faces.", visual: { type: "die", face: randInt(1, 6) } };
  }
  // The picture carries the colours: count the different colours, not every part or counter.
  const cols = shuffle(PAL).slice(0, randInt(2, 5));
  const items = colourItems(cols);
  const count = String(cols.length);
  const options = [count, ...shuffle(["2", "3", "4", "5", "6"].filter((n) => n !== count)).slice(0, 3)].sort((a, b) => Number(a) - Number(b));
  return {
    prompt: `How many colour outcomes are possible ${tool === "spinner" ? "on this spinner" : "from this bag"}?`,
    answer: count,
    options,
    correct: `Yes. ${colourList(cols)}: ${cols.length} different colours.`,
    wrong: "Count the different colours, not every part or counter.",
    visual: tool === "spinner" ? { type: "spinner", wedges: items } : { type: "bag", counters: items },
  };
}

// (W2 L3 "Which Tool Has More Outcomes?" is the visual compareOutcomesTask below.)

// ────────────── Week 3: Events That Affect Each Other (AC9M4P01) ──────────────
// Independent vs dependent events, modelled hands-on with a bag: replacing a
// drawn counter leaves the chances unchanged (independent); keeping it changes
// what is left in the bag (dependent).
const DRAW_PAIRS: ReadonlyArray<readonly [Paint, Paint]> = [
  [{ k: RED, n: "red" }, { k: BLUE, n: "blue" }],
  [{ k: GREEN, n: "green" }, { k: YELLOW, n: "yellow" }],
  [{ k: PURPLE, n: "purple" }, { k: RED, n: "red" }],
  [{ k: BLUE, n: "blue" }, { k: GREEN, n: "green" }],
];

function drawBag(): { key: string; name: string; colour: string; count: number }[] {
  const [a, b] = choice(DRAW_PAIRS);
  return [
    { key: a.k, name: cap(a.n), colour: a.k, count: randInt(2, 4) },
    { key: b.k, name: cap(b.n), colour: b.k, count: randInt(2, 4) },
  ];
}

// L1 "Does It Change?" — draw, replace or keep, then decide if the chance changed.
function makeDependentChangeTask(): PracticeTask {
  const bag = drawBag();
  const drawn = choice(bag);
  const action = choice(["replace", "keep"] as const);
  const answer = action === "replace" ? "The chance stays the same" : "The chance has changed";
  return {
    kind: "chanceDependentDraw",
    prompt: "Draw a counter, then decide what happens to the next draw.",
    bag,
    drawKey: drawn.key,
    action,
    askKey: drawn.key,
    question: `Is the chance of drawing ${drawn.name.toLowerCase()} on the NEXT draw the same, or has it changed?`,
    options: shuffle(["The chance stays the same", "The chance has changed"]),
    answer,
    feedback: {
      correct: action === "replace"
        ? "Right — putting it back leaves the bag exactly as it was, so the chance is unchanged. That is an independent event."
        : "Right — keeping the counter changes what is left, so the chance changes. That is a dependent event.",
      wrong: action === "replace"
        ? "The counter went back in, so the bag is the same as before — the chance does not change."
        : "The counter stayed out, so the bag has fewer counters now — the chance changes.",
    },
  };
}

// L2 "Spot the Link" — classify everyday events as independent or dependent.
// Scenarios that remove one of several identical things name the outcome they ask about.
const SCENARIOS: ReadonlyArray<{ text: string; dependent: boolean; next?: string }> = [
  { text: "You flip a coin, then flip the same coin again", dependent: false },
  { text: "You spin a spinner, then spin it again", dependent: false },
  { text: "You roll a die, then roll it again", dependent: false },
  { text: "You draw a counter, look at it, and put it back before drawing again", dependent: false },
  { text: "A jar has 4 red and 6 green lollies. You take a red one and eat it, then take another", dependent: true, next: "taking a red one next" },
  { text: "You draw a card and keep it, then draw another", dependent: true },
  { text: "You pick a marble and do NOT put it back, then pick again", dependent: true },
  { text: "A bowl has 5 green and 3 red grapes. You eat a green one, then pick another", dependent: true, next: "picking a green one next" },
  { text: "A drawer has 3 black and 3 white socks. You pull out a black sock and keep it, then pull another", dependent: true, next: "pulling out a black sock next" },
];
function dependentScenarioMaker(): ChanceCase {
  const s = choice(SCENARIOS);
  const answer = s.dependent ? "Yes — the chance changes (dependent)" : "No — the chance stays the same (independent)";
  return {
    prompt: `${s.text}. Does the first result change the chance ${s.next ? `of ${s.next}` : "for the next one"}?`,
    answer,
    options: ["Yes — the chance changes (dependent)", "No — the chance stays the same (independent)"],
    correct: s.dependent
      ? "Correct — keeping something changes what is left, so the next chance is different. Dependent."
      : "Correct — nothing is removed, so the next chance is exactly the same. Independent.",
    wrong: s.dependent
      ? "Something was taken and not replaced, so there are fewer left — the chance changes. Dependent."
      : "Nothing was taken away, so the chance for the next one is unchanged. Independent.",
  };
}

// L3 "Predict the Next Draw" — keep a counter, then predict how the next draw shifts.
function makeDependentPredictTask(): PracticeTask {
  const bag = drawBag();
  const drawn = choice(bag);
  const ask = choice(bag);
  const bagTotal = bag.reduce((sum, group) => sum + group.count, 0);
  const answer = ask.key === drawn.key ? "Less likely" : "More likely";
  return {
    kind: "chanceDependentDraw",
    prompt: "Keep the counter you draw, then predict the next draw.",
    bag,
    drawKey: drawn.key,
    action: "keep",
    askKey: ask.key,
    question: `You kept the ${drawn.name.toLowerCase()} counter. Is ${ask.name.toLowerCase()} now more likely, less likely, or unchanged on the next draw?`,
    options: shuffle(["More likely", "Less likely", "No change"]),
    answer,
    feedback: {
      correct: ask.key === drawn.key
        ? `Right — there are fewer ${ask.name.toLowerCase()} counters now, so ${ask.name.toLowerCase()} is less likely.`
        : `Right — a ${drawn.name.toLowerCase()} counter was removed, so ${ask.name.toLowerCase()} takes a bigger share and is more likely.`,
      // The card shows only the bag after the draw, so the feedback names the bag before it.
      wrong: `A ${drawn.name.toLowerCase()} counter was kept out. Before: ${ask.count} ${ask.name.toLowerCase()} out of ${bagTotal} counters. Now: ${ask.count - (ask.key === drawn.key ? 1 : 0)} ${ask.name.toLowerCase()} out of ${bagTotal - 1}.`,
    },
  };
}

// ───────────────────────────── Week 4: Fair Games ───────────────────────────
// L1 "Is the Game Fair?" — one maker per object (coin, die, spinner, bag), each
// varying its setup and fairness, so the lesson rotates through many games.
// The coin game is always the fair one: the die, spinner and bag makers supply the unfair games.
function fairCoinGameMaker(): ChanceCase {
  const answer = "Yes, each player wins on one side";
  return { prompt: "Coin game: Player A wins on heads, Player B wins on tails. Is it fair?", answer, options: distinctOptions(answer, ["No, one player has more winning sides", "No, heads is impossible", "No, coins are never fair", "No, tails wins more often"]), correct: "Yes. Heads and tails are equally likely, and each player has one.", wrong: "Each player wins on one of the two equal sides, so it is fair.", visual: { type: "coin", face: "heads" } };
}

function fairDieGameMaker(): ChanceCase {
  const v = choice(["evenodd", "highlow", "split", "single"] as const);
  if (v === "evenodd") {
    const answer = "Yes, three even and three odd numbers";
    return { prompt: "Die game: you win on an even number, I win on an odd number. Is it fair?", answer, options: distinctOptions(answer, ["No, even numbers are bigger", "No, odds win more often", "No, 6 is impossible", "No, evens win more often"]), correct: "Yes. 2, 4, 6 are even and 1, 3, 5 are odd — three each.", wrong: "Three even and three odd faces is equal.", visual: { type: "die", face: choice([2, 4, 6] as const) } };
  }
  if (v === "highlow") {
    const answer = "Yes, three low and three high numbers";
    return { prompt: "Die game: you win on 1, 2 or 3, I win on 4, 5 or 6. Is it fair?", answer, options: distinctOptions(answer, ["No, the high numbers win more", "No, the low numbers win more", "No, 6 is impossible", "No, the numbers are not equal"]), correct: "Yes. 1-3 and 4-6 are three numbers each.", wrong: "Each player wins on three of the six numbers.", visual: { type: "die", face: choice([1, 2, 3] as const) } };
  }
  if (v === "split") {
    const k = randInt(2, 4);
    const fair = k === 3;
    const answer = fair ? "Yes, each player wins on three numbers" : `No, you win on ${k} numbers and I win on ${6 - k}`;
    const distractors = fair
      ? ["Yes, all dice games are fair", "No, some numbers are impossible", "No, the bigger numbers win more", "No, one player wins on 4 numbers"]
      : ["Yes, all dice games are fair", "No, some numbers are impossible", "Yes, each player wins on three numbers"];
    return { prompt: `Die game: you win on 1 to ${k}, I win on the rest. Is it fair?`, answer, options: distinctOptions(answer, distractors), correct: fair ? "Yes. 1-3 and 4-6 is three numbers each." : `One player wins on ${Math.max(k, 6 - k)} numbers and the other on ${Math.min(k, 6 - k)}.`, wrong: "Count how many numbers each player wins on.", visual: { type: "die", face: k } };
  }
  const target = randInt(1, 6);
  const answer = "No, one player wins on five numbers";
  return { prompt: `Die game: you win only on ${target}, I win on the other five numbers. Is it fair?`, answer, options: distinctOptions(answer, ["Yes, both use the same die", `Yes, ${target} is a lucky number`, "No, both win on three numbers", `No, ${target} is impossible`]), correct: "Correct. You win on 1 number and I win on 5 — not fair.", wrong: "One number versus five numbers is not equal.", visual: { type: "die", face: target } };
}

function fairSpinnerGameMaker(): ChanceCase {
  const [c1, c2] = shuffle(PAL).slice(0, 2) as [Paint, Paint];
  const a = randInt(1, 3);
  const b = Math.random() < 0.5 ? a : (() => { let x = randInt(1, 3); while (x === a) x = randInt(1, 3); return x; })();
  const items = shuffle([...Array(a).fill(c1.k), ...Array(b).fill(c2.k)] as string[]);
  const fair = a === b;
  const bigger = a > b ? c1 : c2;
  const answer = fair ? "Yes, both colours have equal parts" : `No, ${bigger.n} has more parts`;
  return { prompt: `Spinner game: you win on ${c1.n}, I win on ${c2.n}, with ${a} ${c1.n} and ${b} ${c2.n} part${plural(b)}. Is it fair?`, answer, options: [`Yes, both colours have equal parts`, `No, ${c1.n} has more parts`, `No, ${c2.n} has more parts`, `No, ${c2.n} is impossible`], correct: fair ? "Yes. Equal parts give each player the same chance." : `Correct. ${cap(bigger.n)} has more parts, so it is not fair.`, wrong: fair ? "Equal parts means the game is fair." : "Count the winning parts for each player.", visual: { type: "spinner", wedges: items } };
}

function fairBagGameMaker(): ChanceCase {
  const [c1, c2] = shuffle(PAL).slice(0, 2) as [Paint, Paint];
  const a = randInt(1, 4);
  const b = Math.random() < 0.5 ? a : (() => { let x = randInt(1, 4); while (x === a) x = randInt(1, 4); return x; })();
  const items = shuffle([...Array(a).fill(c1.k), ...Array(b).fill(c2.k)] as string[]);
  const fair = a === b;
  const bigger = a > b ? c1 : c2;
  const answer = fair ? "Yes, both colours have equal counts" : `No, ${bigger.n} has more counters`;
  return { prompt: `Bag game: you win on ${c1.n}, I win on ${c2.n}, from a bag of ${a} ${c1.n} and ${b} ${c2.n} counter${plural(b)}. Is it fair?`, answer, options: [`Yes, both colours have equal counts`, `No, ${c1.n} has more counters`, `No, ${c2.n} has more counters`, `No, ${c2.n} is impossible`], correct: fair ? "Yes. Equal counts give each player the same chance." : `Correct. ${cap(bigger.n)} has more counters, so it is not fair.`, wrong: fair ? "Equal counts means the game is fair." : "Count the winning counters for each player.", visual: { type: "bag", counters: items } };
}

// L2 "Fix the Game" — how to make an unfair setup fair.
function fixGameMaker(): ChanceCase {
  const kind = choice(["spinner", "bag", "die"] as const);
  if (kind === "spinner") {
    const [c1, c2] = shuffle(PAL).slice(0, 2) as [Paint, Paint];
    const big = randInt(3, 4);
    const answer = `Use ${big - 1} ${c1.n} parts and ${big - 1} ${c2.n} parts`;
    return { prompt: `A spinner game has ${big} ${c1.n} parts for A and 1 ${c2.n} part for B. What makes it fair?`, answer, options: distinctOptions(answer, [`Use ${big + 1} ${c1.n} parts`, `Use ${big} ${c1.n} parts and 2 ${c2.n} parts`, `Make the ${c2.n} part smaller`, `Add another ${c1.n} part`]), correct: "Correct. Equal parts give equal chance.", wrong: "To make it fair, both colours need the same number of equal parts.", visual: { type: "spinner", wedges: shuffle([...Array(big).fill(c1.k), c2.k] as string[]) } };
  }
  if (kind === "bag") {
    const [c1, c2] = shuffle(PAL).slice(0, 2) as [Paint, Paint];
    const big = randInt(3, 4);
    const answer = `Use ${big - 1} ${c1.n} and ${big - 1} ${c2.n} counters`;
    return { prompt: `A bag game has Player A winning on ${big} ${c1.n} and Player B winning on 1 ${c2.n}. What makes it fair?`, answer, options: distinctOptions(answer, [`Add more ${c1.n} counters`, `Use ${big} ${c1.n} and 1 ${c2.n}`, `Remove the ${c2.n} counter`, `Use only ${c1.n} counters`]), correct: "Correct. Equal counts give each player the same chance.", wrong: "To be fair, both colours need the same number of counters.", visual: { type: "bag", counters: shuffle([...Array(big).fill(c1.k), c2.k] as string[]) } };
  }
  return { prompt: "A die game has Player A winning on 1, 2, 3 and Player B winning on 4, 5. What fixes it best?", answer: "Add 6 to Player B's winning numbers", options: ["Add 6 to Player B's winning numbers", "Remove 1 from the die", "Let Player A also win on 6", "Use only odd numbers"], correct: "Yes. Then each player wins on three numbers.", wrong: "A fair fix gives each player the same number of outcomes.", visual: { type: "die", face: 6 } };
}

// ─────────────────────────── Week 5: Compare Chances ────────────────────────
// L1 "More Chance or Less Chance?" and L2 "Same Chance" are now the visual
// side-by-side compare tasks (compareChanceTask / compareSameTask) below.

// L3 "Best Prediction" — the colour with the most parts, on a three-colour spinner or bag with
// close counts. Yellow is never used, so it stays a colour that cannot happen.
function bestPredictionMaker(): ChanceCase {
  const [winner, second, third] = shuffle(PAL.filter((p) => p.n !== "yellow")).slice(0, 3) as [Paint, Paint, Paint];
  const [top, middle, low] = choice([[3, 2, 1], [4, 3, 1], [3, 2, 2], [4, 2, 1], [5, 4, 2]] as const);
  const items = shuffle([...Array(top).fill(winner.k), ...Array(middle).fill(second.k), ...Array(low).fill(third.k)] as string[]);
  const isSpinner = Math.random() < 0.5;
  const answer = cap(winner.n);
  return {
    prompt: isSpinner ? "Which colour is the best prediction for this spinner?" : "Which colour is the best prediction for a counter drawn from this bag?",
    answer,
    options: [answer, cap(second.n), cap(third.n), "Yellow"],
    correct: `Yes. ${answer} has the most ${isSpinner ? "parts" : "counters"}.`,
    wrong: `The best prediction is the colour with the most ${isSpinner ? "spinner parts" : "counters"}.`,
    visual: isSpinner ? { type: "spinner", wedges: items } : { type: "bag", counters: items },
  };
}

// ───────────────────── Week 6: Chance Investigation ─────────────────────────
// L1 "Predict From the Tool" — interactive: predict the most likely colour, then
// run the spinner and see if you were right.
function makePredictMostTask(): PracticeTask {
  const palette = shuffle([
    { key: RED, name: "Red" },
    { key: BLUE, name: "Blue" },
    { key: GREEN, name: "Green" },
    { key: YELLOW, name: "Yellow" },
  ]).slice(0, 3);
  const maj = palette[0]!;
  const wedges = shuffle([maj.key, maj.key, maj.key, palette[1]!.key, palette[2]!.key]);
  return {
    kind: "chanceAutoTally",
    prompt: "Predict which colour will come up most, then spin 10 times and record each result.",
    tool: "spinner",
    draw: wedges,
    spins: 10,
    // The child records every result with a tally mark (L4-CH-01).
    recordByHand: true,
    labels: palette.map((p) => ({ key: p.key, name: p.name, colour: p.key })),
    mode: "predictMost",
    // The prediction is marked against the spinner's parts, never the luck of one run (CH4-08).
    feedback: {
      correct: `Yes — ${maj.name} fills 3 of the 5 parts, so it is the most likely colour.`,
      wrong: `${maj.name} fills 3 of the 5 parts, so ${maj.name} is the most likely colour. One run of 10 spins can still come out differently — that is luck.`,
    },
  };
}

// L2 "Run and Record" — the same spinner twice, 8 spins each, every result tallied by the child; the
// spinner changes from task to task (L4-CH-01). Then: did the two runs come out the same?
const RECORD_SPINNERS: ReadonlyArray<readonly Paint[]> = [
  [PAL[0]!, PAL[0]!, PAL[0]!, PAL[1]!],
  [PAL[0]!, PAL[1]!, PAL[0]!, PAL[1]!],
  [PAL[2]!, PAL[2]!, PAL[3]!, PAL[1]!],
  [PAL[1]!, PAL[1]!, PAL[3]!, PAL[3]!, PAL[3]!],
  [PAL[4]!, PAL[2]!, PAL[4]!],
  [PAL[0]!, PAL[3]!, PAL[2]!, PAL[3]!, PAL[3]!, PAL[2]!],
];
function makeRunAndRecordTask(): PracticeTask {
  const parts = choice(RECORD_SPINNERS);
  const colours = parts.filter((paint, i) => parts.findIndex((other) => other.k === paint.k) === i);
  return {
    kind: "chanceAutoTally",
    prompt: "Spin 8 times and record each result, then do it again. Did the two runs come out the same?",
    tool: "spinner",
    draw: shuffle(parts.map((paint) => paint.k)),
    spins: 8,
    recordByHand: true,
    labels: colours.map((paint) => ({ key: paint.k, name: cap(paint.n), colour: paint.k })),
    mode: "compareTrials",
  };
}

// L3 "Compare Expected and Actual" — type the expected count, type how far the result was from
// it, or pick the statement that fits the data. Results stay close to expected (within 2 heads
// for 10 tosses, 3 for more).
function expectedActualMaker(): ChanceCase {
  const tosses = choice([10, 20, 20, 30] as const);
  const expected = tosses / 2;
  const actual = expected + choice(tosses === 10 ? [-2, -1, 0, 1, 2] as const : [-3, -2, -1, 0, 1, 2, 3] as const);
  const gap = Math.abs(actual - expected);
  const coin: ChanceVisual = { type: "coin", face: "heads" };
  const kind = choice(["expected", "gap", "statement"] as const);
  if (kind === "expected") {
    const answer = String(expected);
    return {
      prompt: `A fair coin is tossed ${tosses} times. How many heads would you expect?`,
      answer,
      options: [answer, String(tosses), String(expected + 2), String(expected - 2)],
      correct: `Yes. Heads and tails are equally likely, so expect about half of ${tosses}: ${expected}.`,
      wrong: `Heads should come up about half the time. Half of ${tosses} is ${expected}.`,
      visual: coin,
    };
  }
  if (kind === "gap" && gap > 0) {
    const answer = String(gap);
    return {
      prompt: `A fair coin was tossed ${tosses} times. We expected about ${expected} heads, and heads came up ${actual} times. How many heads away from expected was the result?`,
      answer,
      options: [answer, String(gap + 1), String(gap + 2), String(expected)],
      correct: `Yes. ${actual} and ${expected} are ${gap} apart. Close, but not exact.`,
      wrong: `Find the difference between ${actual} and ${expected}.`,
      visual: coin,
    };
  }
  const answer = actual > expected ? "A few more heads than expected" : actual < expected ? "A few fewer heads than expected" : "Exactly as many heads as expected";
  return {
    prompt: `A fair coin was tossed ${tosses} times. We expected about ${expected} heads, and heads came up ${actual} times. Which statement fits?`,
    answer,
    options: ["A few more heads than expected", "A few fewer heads than expected", "Exactly as many heads as expected", "The coin must be unfair"],
    correct: actual === expected ? "Yes. This time the result matched exactly, but results often vary a little." : "Yes. Chance results often vary a little around the expected result.",
    wrong: `Compare ${actual} heads with the expected ${expected}. A small difference does not mean the coin is unfair.`,
    visual: coin,
  };
}

// L4 W4-3 "Design a Fair Game" — repair an unfair spinner, then play Chanzia. The spinner starts
// unfair in a different way each time.
const BUILD_FAIR_STARTS: ReadonlyArray<readonly [number, number]> = [[3, 1], [1, 3], [4, 2], [2, 5], [5, 3], [1, 4]];
function makeBuildFairTask(): PracticeTask {
  const pair = choice([
    [{ key: RED, name: "Red" }, { key: BLUE, name: "Blue" }],
    [{ key: GREEN, name: "Green" }, { key: YELLOW, name: "Yellow" }],
    [{ key: RED, name: "Red" }, { key: GREEN, name: "Green" }],
  ] as const);
  return {
    kind: "chanceBuildFair",
    prompt: "Fix the unfair spinner so both players have an equal chance, then challenge Chanzia to see who wins.",
    colours: pair.map((c) => ({ key: c.key, name: c.name, colour: c.key })),
    maxParts: 6,
    start: choice(BUILD_FAIR_STARTS),
  };
}

// ── Side-by-side compare tasks (chanceCompare) ───────────────────────────────
// Each call returns a fresh compare task; the visuals change every time even
// though the question wording stays constant, so it never truly repeats.
function randTask(makers: readonly (() => PracticeTask)[]): Gen {
  return () => choice(makers)();
}

function spinnerWedges(red: number, total: number): string[] {
  return shuffle([...Array(red).fill(RED), ...Array(total - red).fill(BLUE)] as string[]);
}

// W2 L3 "Which Tool Has More Outcomes?" — compare two tools' outcome counts (sometimes equal).
function randTool(): { visual: ChanceVisual; count: number } {
  const t = choice(["coin", "die", "spinner", "bag"] as const);
  if (t === "coin") return { visual: { type: "coin", face: "heads" }, count: 2 };
  if (t === "die") return { visual: { type: "die", face: randInt(1, 6) }, count: 6 };
  if (t === "spinner") {
    const k = randInt(3, 4);
    return { visual: { type: "spinner", wedges: shuffle(PAL).slice(0, k).map((p) => p.k) }, count: k };
  }
  const cols = shuffle(PAL).slice(0, choice([2, 3] as const));
  const counters = shuffle(cols.flatMap((c) => Array(randInt(1, 2)).fill(c.k)) as string[]);
  return { visual: { type: "bag", counters }, count: cols.length };
}
function compareOutcomesTask(): PracticeTask {
  const A = randTool();
  const wantSame = Math.random() < 0.25;
  let B = randTool();
  for (let g = 0; (wantSame ? A.count !== B.count : A.count === B.count) && g < 40; g += 1) B = randTool();
  const answer = A.count === B.count ? "They have the same number" : A.count > B.count ? "Tool A" : "Tool B";
  return {
    kind: "chanceCompare",
    prompt: "Which tool has more possible outcomes?",
    tools: [{ label: "Tool A", visual: A.visual }, { label: "Tool B", visual: B.visual }],
    options: shuffle(["Tool A", "Tool B", "They have the same number", "You cannot tell before using them"]),
    answer,
    feedback: {
      correct: answer === "They have the same number" ? `Yes. Both tools have ${A.count} different outcomes.` : `Yes. ${answer} can land on more different outcomes.`,
      wrong: "Count how many different results each tool can land on.",
    },
  };
}

// W5 L1 "More Chance or Less Chance?" — two spinners, which has a better chance of red.
function compareChanceTask(): PracticeTask {
  const total = choice([4, 6] as const);
  const a = randInt(1, total - 1);
  let b = randInt(1, total - 1);
  for (let g = 0; a === b && g < 12; g += 1) b = randInt(1, total - 1);
  const answer = a > b ? "Spinner A" : "Spinner B";
  return {
    kind: "chanceCompare",
    prompt: "Which spinner gives a better chance of landing on red?",
    tools: [{ label: "Spinner A", visual: { type: "spinner", wedges: spinnerWedges(a, total) } }, { label: "Spinner B", visual: { type: "spinner", wedges: spinnerWedges(b, total) } }],
    options: shuffle(["Spinner A", "Spinner B", "They are the same", "Red is impossible"]),
    answer,
    feedback: { correct: `Yes. ${answer} has more red parts, so red is more likely on it.`, wrong: "Look at how much of each spinner is red — more red means a better chance." },
  };
}

// W5 L2 "Same Chance" — two spinners that sometimes have equal chance (equivalent
// fractions like 1/2 and 2/4 that look different but are the same).
function compareSameTask(): PracticeTask {
  const same = Math.random() < 0.5;
  let redA: number, totalA: number, redB: number, totalB: number;
  if (same) {
    redA = choice([1, 2] as const); totalA = redA * 2;
    redB = choice([1, 2, 3] as const); totalB = redB * 2; // both exactly one half
  } else {
    // Unequal pairs share a total, so comparing them never needs twelfths (3/4 against 5/6).
    totalA = choice([4, 6] as const); redA = randInt(1, totalA - 1);
    totalB = totalA; redB = randInt(1, totalB - 1);
    for (let g = 0; redA / totalA === redB / totalB && g < 12; g += 1) redB = randInt(1, totalB - 1);
  }
  const answer = same ? "They are the same" : redA / totalA > redB / totalB ? "Spinner A" : "Spinner B";
  return {
    kind: "chanceCompare",
    prompt: "Which spinner gives a better chance of red — or are they the same?",
    tools: [{ label: "Spinner A", visual: { type: "spinner", wedges: spinnerWedges(redA, totalA) } }, { label: "Spinner B", visual: { type: "spinner", wedges: spinnerWedges(redB, totalB) } }],
    options: shuffle(["Spinner A", "Spinner B", "They are the same", "Red is impossible"]),
    answer,
    feedback: { correct: same ? "Right. Both spinners are half red, so the chance is the same even though they look different." : `Yes. ${answer} has the bigger share of red.`, wrong: "Compare the share of red on each — an equal share means the same chance." },
  };
}

// ── Tasks for what the post-test asks (L4-CH-02) ─────────────────────────────
const bagOf = (red: number, blue: number): ChanceVisual => ({ type: "bag", counters: shuffle([...Array(red).fill(RED), ...Array(blue).fill(BLUE)] as string[]) });

/** The three orders a wrong choice can take, beside the right one (least to most likely). */
function orderOptions(rightOrder: readonly string[]): { options: string[]; answer: string } {
  const join = (names: readonly string[]) => names.join(" → ");
  const [a, b, c] = rightOrder as [string, string, string];
  return { answer: join(rightOrder), options: shuffle([join(rightOrder), join([c, b, a]), join([b, a, c]), join([a, c, b])]) };
}

// W5 L1: order three bags from least to most likely to give red (each bag holds 6 counters).
function orderBagsTask(): PracticeTask {
  const reds = shuffle([1, 3, 5]);
  const names = ["Bag A", "Bag B", "Bag C"];
  const { options, answer } = orderOptions([...names].sort((x, y) => reds[names.indexOf(x)]! - reds[names.indexOf(y)]!));
  return {
    kind: "chanceCompare",
    prompt: "Order the bags from least likely to most likely to give a red counter.",
    tools: names.map((label, i) => ({ label, visual: bagOf(reds[i]!, 6 - reds[i]!) })),
    options,
    answer,
    feedback: { correct: "Yes. Fewer red counters out of 6 means less chance of red.", wrong: "Count the red counters in each bag: every bag has 6, so more red means more likely." },
  };
}

// W5 L1: order everyday events (weather and more) from least to most likely.
const EVENT_ORDERS: ReadonlyArray<readonly [string, string, string]> = [
  ["Snow in Darwin in summer", "Rain in Melbourne this winter", "The sun rising tomorrow"],
  ["A 40 °C day in Hobart in July", "A sunny day in Perth in summer", "Night coming after today"],
  ["Snow on Bondi Beach in summer", "A cloudy day in Brisbane this month", "The sun setting tonight"],
];
function weatherOrderMaker(): ChanceCase {
  const events = choice(EVENT_ORDERS);
  const { options, answer } = orderOptions(events);
  return {
    prompt: "Which order goes from least likely to most likely?",
    answer,
    options,
    correct: `Yes. "${events[0]}" is very unlikely, "${events[1]}" is likely and "${events[2]}" is certain.`,
    wrong: `Start with the least likely: "${events[0]}" almost never happens, and "${events[2]}" is certain.`,
  };
}

// W5 L2: bags with different totals. More red counters is not always the better chance.
const TOTAL_PAIRS: ReadonlyArray<readonly [[number, number], [number, number]]> = [
  [[2, 2], [3, 3]], [[1, 1], [4, 4]], [[3, 1], [4, 4]], [[2, 1], [3, 3]], [[1, 3], [2, 2]], [[2, 4], [3, 3]],
];
function differentTotalsTask(): PracticeTask {
  const [[ra, ba], [rb, bb]] = choice(TOTAL_PAIRS);
  const [shareA, shareB] = [ra / (ra + ba), rb / (rb + bb)];
  const answer = shareA === shareB ? "They are the same" : shareA > shareB ? "Bag A" : "Bag B";
  return {
    kind: "chanceCompare",
    prompt: "Which bag gives a better chance of drawing red?",
    tools: [{ label: "Bag A", visual: bagOf(ra, ba) }, { label: "Bag B", visual: bagOf(rb, bb) }],
    options: shuffle(["Bag A", "Bag B", "They are the same", "Red is impossible"]),
    answer,
    feedback: {
      correct: answer === "They are the same" ? `Yes. ${ra} of ${ra + ba} and ${rb} of ${rb + bb} are the same share of red.` : `Yes. Compare red with all the counters: ${ra} of ${ra + ba} against ${rb} of ${rb + bb}.`,
      wrong: `Count red out of ALL the counters in each bag: ${ra} of ${ra + ba} and ${rb} of ${rb + bb}. More red counters is not always a better chance.`,
    },
  };
}

// W2 L2: two coins tossed together have four outcomes (HH, HT, TH, TT).
function twoCoinsMaker(): ChanceCase {
  return {
    prompt: "Two coins are tossed together. How many different outcomes are possible?",
    answer: "4",
    options: ["2", "3", "4", "6"],
    correct: "Yes. Heads-heads, heads-tails, tails-heads and tails-tails: 4 outcomes.",
    wrong: "Coin 1 can land heads or tails, and so can coin 2: heads-heads, heads-tails, tails-heads, tails-tails.",
    visual: { type: "toolPair", tools: [{ type: "coin", face: "heads" }, { type: "coin", face: "tails" }] },
  };
}

// W3 L3: the "tails is due" mistake: a coin does not remember what it landed on.
const DUE_NAMES = ["Jack", "Mia", "Leo", "Ava"];
function tailsDueMaker(): ChanceCase {
  const name = choice(DUE_NAMES);
  const run = randInt(4, 7);
  const options = ["No, tails still has an even chance", "Yes, tails must come up next", "Yes, heads cannot come up again", "No, heads is now more likely"];
  return {
    prompt: `A fair coin landed heads ${run} times in a row. ${name} says tails is due next. Is ${name} right?`,
    answer: options[0]!,
    options,
    correct: "Yes. A coin does not remember earlier tosses: heads and tails still have an even chance.",
    wrong: "Each toss is new. The coin does not remember, so heads and tails still have an even chance.",
    visual: { type: "coin", face: "heads" },
  };
}

const lessonGens: Record<string, Gen> = {
  "1-1": generated([fairMaker]),
  "1-2": generated([equalChanceMaker]),
  "1-3": generated([explainMaker]),
  "2-1": generated([readToolMaker]),
  "2-2": generated([countOutcomesMaker, countOutcomesMaker, twoCoinsMaker]),
  "2-3": randTask([compareOutcomesTask]),
  "3-1": makeDependentChangeTask,
  "3-2": generated([dependentScenarioMaker]),
  "3-3": () => (Math.random() < 0.3 ? task(tailsDueMaker()) : makeDependentPredictTask()),
  "4-1": generated([fairCoinGameMaker, fairDieGameMaker, fairSpinnerGameMaker, fairBagGameMaker]),
  "4-2": generated([fixGameMaker]),
  "4-3": makeBuildFairTask,
  "5-1": randTask([compareChanceTask, compareChanceTask, orderBagsTask, () => task(weatherOrderMaker())]),
  "5-2": randTask([compareSameTask, differentTotalsTask]),
  "5-3": generated([bestPredictionMaker]),
  "6-1": makePredictMostTask,
  "6-2": makeRunAndRecordTask,
  "6-3": generated([expectedActualMaker]),
};

export function getChanceHollowLevel4TaskSet(lessonId: string): RealmLessonTaskSet | null {
  const match = /y4-chance-w(\d+)-l(\d+)/.exec(lessonId);
  if (!match) return null;
  const gen = lessonGens[`${Number(match[1])}-${Number(match[2])}`];
  if (!gen) return null;
  return {
    teaching: () => gen(),
    activities: [() => gen(), () => gen(), () => gen()],
  };
}
