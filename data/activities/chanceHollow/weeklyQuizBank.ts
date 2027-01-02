import type { ChanceVisual, PracticeTask } from "@/data/activities/year1/practice-task";
import { assertWeeklyQuizQuestionCount } from "@/lib/weekly-quiz-contract";
import { choiceSlot, longestSlotCycleRun, placeAnswer } from "@/lib/choice-order";

type ChanceLevel = 3 | 4 | 5 | 6;
type QuizTask = Extract<PracticeTask, { kind: "chanceQuizQuestion" }>;

const RED = "#e5484d";
const BLUE = "#3b82f6";
const GREEN = "#22c55e";
const YELLOW = "#eab308";
const PURPLE = "#a855f7";
const COLOURS = [RED, BLUE, GREEN, YELLOW, PURPLE] as const;

function rotate<T>(items: readonly T[], amount: number) {
  const offset = amount % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

function question(input: {
  prompt: string;
  answer: string;
  options: readonly string[];
  correct: string;
  wrong: string;
  visual?: ChanceVisual;
}, variant: number, withLocation = true): QuizTask {
  const locations = ["Moon Gate", "Crystal Bridge", "Fortune Wheel", "Dice Grove", "Shadow Vault"];
  const prompt = withLocation
    ? `At the ${locations[variant]}, ${input.prompt.charAt(0).toLowerCase()}${input.prompt.slice(1)}`
    : input.prompt;
  const options = [...new Set(input.options)];
  for (const fallback of ["There is not enough information", "The result is certain", "The tool cannot be used"]) {
    if (options.length >= 4) break;
    if (!options.includes(fallback)) options.push(fallback);
  }
  return {
    kind: "chanceQuizQuestion",
    prompt,
    speakText: `${prompt} Options: ${options.join(", ")}.`,
    options,
    answer: input.answer,
    visual: input.visual,
    feedback: { correct: input.correct, wrong: input.wrong },
  };
}

function countVisual(target: number, total: number): ChanceVisual {
  return { type: "spinner", wedges: [...Array(target).fill(PURPLE), ...Array(total - target).fill(BLUE)] };
}

function level3(week: number, lesson: number, variant: number): QuizTask {
  const n = variant + 1;
  if (week === 1) {
    if (lesson === 1) {
      const certain = variant % 2 === 0;
      const prompt = certain ? `A normal die is rolled. Will the result be less than ${7 + variant}?` : `A normal die is rolled. Will the result be ${7 + variant}?`;
      const answer = certain ? "Certain" : "Impossible";
      return question({ prompt, answer, options: ["Certain", "Likely", "Unlikely", "Impossible"], correct: `A die only shows 1 to 6, so this event is ${answer.toLowerCase()}.`, wrong: "Check every face from 1 to 6 before choosing the chance word.", visual: { type: "die", face: n } }, variant);
    }
    // Never exactly half (4 of 8 is neither likely nor unlikely); Lesson 3 also covers certain and impossible.
    const target = (lesson === 2 ? [5, 3, 6, 2, 7] : [8, 1, 6, 0, 3])[variant]!;
    const word = target === 8 ? "Certain" : target === 0 ? "Impossible" : target > 4 ? "Likely" : "Unlikely";
    const reasons = {
      Certain: "Certain — every part is purple",
      Likely: "Likely — more than half the parts are purple",
      Unlikely: "Unlikely — fewer than half the parts are purple",
      Impossible: "Impossible — no part is purple",
    } as const;
    const answer = lesson === 3 ? reasons[word] : word;
    return question({ prompt: `${target} of 8 equal spinner parts are purple. Which word fits landing on purple${lesson === 3 ? ", and why" : ""}?`, answer, options: lesson === 3 ? Object.values(reasons) : ["Likely", "Unlikely", "Certain", "Impossible"], correct: `${target} of 8 parts are purple, so landing on purple is ${word.toLowerCase()}.`, wrong: "Compare the purple parts with half of all eight parts.", visual: countVisual(target, 8) }, variant);
  }
  if (week === 2) {
    // Each event has exactly one chance word; none is an even chance like a coin toss.
    const events = [
      ["The sun rises tomorrow", "Certain"],
      ["A student rolls a 6 on one die", "Unlikely"],
      ["A student rolls a number less than 6 on one die", "Likely"],
      ["A normal die shows a 9", "Impossible"],
      ["A bird flies past your classroom today", "Likely"],
    ] as const;
    const [event, word] = events[variant]!;
    const because = { Certain: "it must happen", Likely: "it will probably happen", Unlikely: "it can happen but probably will not", Impossible: "it cannot happen" } as const;
    const group = word === "Certain" ? "Certain group" : word === "Impossible" ? "Impossible group" : "Could happen group";
    const answer = lesson === 1 ? word : lesson === 2 ? group : `${word}, because ${because[word]}`;
    const options = lesson === 1 ? ["Certain", "Likely", "Unlikely", "Impossible"] : lesson === 2 ? ["Certain group", "Could happen group", "Impossible group"] : [answer, "Certain, because I want it", "Impossible, because it may not happen", `${word === "Likely" ? "Unlikely" : "Likely"}, because every event is ${word === "Likely" ? "unlikely" : "likely"}`];
    return question({ prompt: `${lesson === 2 ? "Where should this event be sorted" : lesson === 3 ? "Which classification includes a valid reason" : "Which chance word best describes this event"}: ${event}?`, answer, options, correct: `The event is ${word.toLowerCase()}; the reason must describe what can actually happen.`, wrong: "Use real-world evidence, not what you hope will happen." }, variant);
  }
  if (week === 3) {
    const tool = variant % 2 === 0 ? "coin" : "die";
    const outcomes = tool === "coin" ? "heads and tails" : "1, 2, 3, 4, 5 and 6";
    const visual: ChanceVisual = tool === "coin" ? { type: "coin", face: "heads" } : { type: "die", face: n };
    const answer = lesson === 1 ? outcomes : lesson === 2 ? `All outcomes: ${outcomes}` : tool === "coin" ? "A number is not a possible coin outcome" : "A 7 is not a possible die outcome";
    const options = lesson < 3 ? [answer, "Only the result shown", "Any number at all", "There are no possible outcomes"] : [answer, "Every listed result is possible", "Only the shown result can occur", "The tool has infinitely many outcomes"];
    return question({ prompt: lesson === 1 ? `What could happen when this ${tool} is used?` : lesson === 2 ? `Which list includes every possible ${tool} outcome?` : `Which statement correctly matches the event to its outcomes?`, answer, options, correct: `A normal ${tool} has the complete outcome set: ${outcomes}.`, wrong: `List every face of the ${tool}, once each.`, visual }, variant);
  }
  if (week === 4) {
    const purple = 4 + (variant % 2);
    const total = 6;
    const observedPurple = [4, 2, 5, 3, 4][variant]!;
    const answer = lesson === 1 ? "Predict purple because it has the most equal parts" : lesson === 2 ? `The prediction was ${observedPurple >= 4 ? "supported" : "not supported"} by this trial` : "A prediction can miss even when it is sensible";
    const options = lesson === 1 ? [answer, "Predict blue because it has fewer parts", "Purple is certain", "No prediction can be made"] : lesson === 2 ? [answer, "The result proves every future spin", "The spinner must be broken", "The prediction was certain"] : [answer, "A sensible prediction must always happen", "One result proves the spinner is unfair", "Predictions are the same as guesses without evidence"];
    return question({ prompt: lesson === 1 ? "What is the best prediction before spinning?" : lesson === 2 ? `Purple appeared ${observedPurple} times in 6 spins. What does the test show?` : "The most likely colour did not appear on one spin. What should you conclude?", answer, options, correct: "Predictions use the tool design, while trial results can still vary.", wrong: "Separate a sensible prediction from a guaranteed result.", visual: countVisual(purple, total) }, variant);
  }
  if (week === 5) {
    const heads = 4 + variant;
    const tails = 10 - heads;
    const answer = lesson === 1 ? "Repeat the same toss and record every result" : lesson === 2 ? `${heads} heads and ${tails} tails` : heads > tails ? "Heads occurred more often in this trial" : heads < tails ? "Tails occurred more often in this trial" : "Both outcomes occurred equally often";
    const options = lesson === 1 ? [answer, "Record only heads", "Change coins after each toss", "Stop when your prediction wins"] : lesson === 2 ? [answer, `${tails} heads and ${heads} tails`, "10 heads and 10 tails", "The tallies cannot be read"] : [answer, "The coin is definitely unfair", "The next toss is now certain", "Both outcomes must always match"];
    return question({ prompt: lesson === 1 ? "Which plan makes a fair repeated coin experiment?" : lesson === 2 ? `A tally shows ${heads} heads and ${tails} tails. Which record is correct?` : `Compare ${heads} heads with ${tails} tails. What happened in this trial?`, answer, options, correct: "A repeated experiment records every trial and compares the observed counts.", wrong: "Read the two frequencies without claiming that one short run proves the coin is unfair.", visual: { type: "frequency", labels: ["Heads", "Tails"], counts: [heads, tails], total: 10 } }, variant);
  }
  const first = 4 + variant;
  const second = 9 - variant;
  const answer = lesson === 1 ? "The same fair experiment can produce different results" : lesson === 2 ? `Trial A had ${first} heads; Trial B had ${second} heads` : "Short-run variation is expected in chance experiments";
  const options = [answer, "One trial must be erased", "Both trials must always match", "Different results prove the coin is broken"];
  return question({ prompt: lesson === 1 ? `Two fair-coin trials produced ${first} and ${second} heads. What does this show?` : lesson === 2 ? "Which comparison reports both class results accurately?" : "Why can two groups using the same fair coin get different totals?", answer, options, correct: "Chance causes natural variation between repeated short trials.", wrong: "Fair tools do not guarantee identical short-run totals.", visual: { type: "frequency", labels: ["Trial A heads", "Trial B heads"], counts: [first, second], total: 10 } }, variant);
}

function redBlueVisual(red: number, total: number): ChanceVisual {
  return { type: "spinner", wedges: [...Array(red).fill(RED), ...Array(total - red).fill(BLUE)] };
}

/** A spinner of equal parts: `counts[i]` parts of `colours[i]`, colours taking turns around the wheel. */
function mixedSpinner(counts: readonly number[], colours: readonly string[]): ChanceVisual {
  const left = [...counts];
  const wedges: string[] = [];
  while (left.some((n) => n > 0)) left.forEach((n, i) => { if (n > 0) { wedges.push(colours[i]!); left[i] = n - 1; } });
  return { type: "spinner", wedges };
}

function bagOf(red: number, blue: number): ChanceVisual {
  return { type: "bag", counters: [...Array.from({ length: red }, () => RED), ...Array.from({ length: blue }, () => BLUE)] };
}

// Level 4 Weeks 1-5. Every lesson has its own five setups (no picture is reused across a quiz),
// answers vary without alternating, and every choice is a plausible chance statement about the
// tool shown. The pictures show no colour counts (the quiz card hides them at Level 4): counting
// the parts is the skill. Chances are compared in words: fraction notation is Year 5.
function level4(week: number, lesson: number, variant: number): QuizTask {
  if (week === 1) {
    // [red parts, total parts] per lesson.
    const setups = ([
      [[3, 6], [5, 8], [4, 10], [4, 8], [2, 6]],
      [[4, 6], [5, 10], [3, 8], [6, 10], [2, 4]],
      [[3, 10], [6, 12], [5, 6], [2, 8], [7, 12]],
    ] as const)[lesson - 1]![variant]!;
    const [red, total] = setups;
    const blue = total - red;
    const more = red > blue ? "Red" : "Blue";
    const equal = red === blue;
    // Lessons 2 and 3: every choice is about as long as the right one, so the longest is never the answer (X-ALL-01).
    const less = more === "Red" ? "blue" : "red";
    const answer = lesson === 1
      ? (equal ? "Yes, the same chance" : `No, ${more.toLowerCase()} has more chance`)
      : lesson === 2
        ? (equal ? "Both colours are equally likely" : `${more} is more likely than ${less}`)
        : (equal ? "Red and blue have the same number of parts" : `${more} has more of the equal parts than ${less}`);
    const options = lesson === 1
      ? ["Yes, the same chance", "No, red has more chance", "No, blue has more chance", "Red is certain"]
      : lesson === 2
        ? ["Both colours are equally likely", "Red is more likely than blue", "Blue is more likely than red", "Red will win every single spin"]
        : ["Red and blue have the same number of parts", "Red has more of the equal parts than blue", "Blue has more of the equal parts than red", "The colours of the parts do not matter here"];
    return question({ prompt: lesson === 1 ? "Do red and blue have the same chance on this spinner?" : lesson === 2 ? "Which statement compares red and blue?" : "Which reason explains the chance of red and blue?", answer, options, correct: `${red} of ${total} parts are red and ${blue} are blue.`, wrong: "Count the equal parts for each colour.", visual: redBlueVisual(red, total) }, variant);
  }
  if (week === 2) {
    if (lesson === 3) {
      // This spinner or bag against a coin or a normal die: which has more possible outcomes?
      // One pair has the same number. The coin and die are named; the picture is the other tool.
      const pairs: ReadonlyArray<readonly ["spinner" | "bag", ChanceVisual, number, "coin" | "die", number]> = [
        ["spinner", { type: "spinner", wedges: [RED, BLUE, GREEN] }, 3, "coin", 2],
        ["spinner", { type: "spinner", wedges: [RED, BLUE, GREEN, YELLOW] }, 4, "die", 6],
        ["spinner", { type: "spinner", wedges: [RED, BLUE, RED, BLUE] }, 2, "coin", 2],
        ["bag", { type: "bag", counters: [RED, BLUE, GREEN, RED, BLUE, GREEN] }, 3, "coin", 2],
        ["spinner", { type: "spinner", wedges: [RED, BLUE, GREEN, YELLOW, PURPLE] }, 5, "die", 6],
      ];
      const [tool, visual, count, other, otherCount] = pairs[variant]!;
      const same = "They have the same number of outcomes";
      const answer = count === otherCount ? same : `The ${count > otherCount ? tool : other}`;
      const otherName = other === "coin" ? "a coin" : "a normal die";
      return question({ prompt: `Which has more possible outcomes: this ${tool} or ${otherName}?`, answer, options: [`The ${tool}`, `The ${other}`, same, "You cannot tell before using them"], correct: `The ${tool} has ${count} possible colour outcomes and ${otherName} has ${otherCount}.`, wrong: "Count the different results each tool can give, not its parts.", visual }, variant);
    }
    // [colours, parts of each colour] per lesson: count the colours, not the parts.
    const [colours, partsEach] = ([
      [[3, 1], [2, 2], [4, 1], [2, 3], [3, 2]],
      [[4, 2], [2, 1], [5, 1], [3, 1], [3, 3]],
    ] as const)[lesson - 1]![variant]!;
    const names = ["Red", "Blue", "Green", "Yellow", "Purple"];
    const wedges = Array.from({ length: partsEach }, () => COLOURS.slice(0, colours)).flat();
    if (lesson === 1) {
      const listed = names.slice(0, colours).join(", ");
      const options = [listed, colours > 2 ? names.slice(0, colours - 1).join(", ") : "Blue only", names.slice(0, colours + 1).join(", "), "Red only"];
      return question({ prompt: "Which list names every outcome on this spinner?", answer: listed, options, correct: `The spinner has ${colours} colours: ${listed}.`, wrong: "Name each different colour on the spinner once.", visual: { type: "spinner", wedges } }, variant);
    }
    // Lesson 2: a count, typed in the quiz card at Level 4.
    return question({ prompt: "How many possible colour outcomes does this spinner have?", answer: String(colours), options: ["2", "3", "4", "5"], correct: `There are ${colours} different colours.`, wrong: "Count the different colours, not the parts.", visual: { type: "spinner", wedges } }, variant);
  }
  if (week === 3) {
    if (lesson === 3) {
      // A counter is drawn, then the next draw: more likely, less likely or no change?
      const [red, blue, drawn, kept, asked] = ([
        [5, 3, "red", true, "red"],
        [2, 5, "red", true, "blue"],
        [3, 5, "blue", false, "blue"],
        [5, 4, "blue", true, "red"],
        [6, 3, "blue", true, "blue"],
      ] as const)[variant]!;
      const answer = !kept ? "No change" : drawn === asked ? "Less likely" : "More likely";
      const before = asked === "red" ? red : blue;
      const after = kept && drawn === asked ? before - 1 : before;
      return question({ prompt: `A ${drawn} counter is drawn and ${kept ? "kept out" : "put back"}. Is ${asked} now more likely, less likely or unchanged on the next draw?`, answer, options: ["More likely", "Less likely", "No change", `${asked === "red" ? "Red" : "Blue"} is now impossible`], correct: kept ? `Before: ${before} ${asked} out of ${red + blue}. Now: ${after} ${asked} out of ${red + blue - 1}.` : "Putting it back leaves the bag exactly as it was.", wrong: "Picture the bag after the draw, then compare it with the bag before.", visual: bagOf(red, blue) }, variant);
    }
    if (lesson === 2) {
      // Everyday events, as in the lesson: the words carry the question, so there is no picture.
      const [event, dependent] = ([
        ["A jar has 5 red and 5 green lollies. You eat a red one, then take another.", true],
        ["You roll a die, then roll it again.", false],
        ["You spin a spinner, write down the colour, then spin again.", false],
        ["A bag has 3 blue and 4 yellow marbles. You take out a blue one and keep it, then take another.", true],
        ["You take a counter from a bag, put it back and shake the bag, then take another.", false],
      ] as const)[variant]!;
      return question({ prompt: `${event} Are the two events independent or dependent?`, answer: dependent ? "Dependent" : "Independent", options: ["Independent", "Dependent", "Certain", "Impossible"], correct: dependent ? "Something was taken and not put back, so the next chance changes: dependent." : "Nothing was taken away, so the next chance stays the same: independent.", wrong: "Ask: does the first event change what can happen next?" }, variant);
    }
    // Lesson 1: [red, blue, put back?]; put back and kept out do not take turns.
    // The four choices are alike in length and form (the lesson's "The chance stays the same" / "has changed"),
    // so only the bag decides: the right one is never the only long choice.
    const [red, blue, replace] = ([[3, 2, true], [4, 2, false], [2, 3, false], [4, 3, true], [3, 3, false]] as const)[variant]!;
    const total = red + blue;
    return question({ prompt: `${replace ? "A red counter is drawn and put back" : "A red counter is drawn and kept out"}. What happens to the chances for the next draw?`, answer: replace ? "The chances stay the same" : "The chances have changed", options: ["The chances stay the same", "The chances have changed", "Red is now a certain draw", "Blue can no longer be drawn"], correct: replace ? `Putting it back restores the bag: ${red} red out of ${total}.` : `Keeping it out leaves ${red - 1} red out of ${total - 1}.`, wrong: "Check what is in the bag before the next draw.", visual: bagOf(red, blue) }, variant);
  }
  if (week === 4) {
    if (lesson === 3) {
      // Which of four spinner designs is fair? Each variant has its own number of parts (4 to 12).
      const parts = 4 + variant * 2;
      const even = parts / 2;
      const designs = [`${even} red and ${even} blue`, `${even + 1} red and ${even - 1} blue`, `${even - 1} red and ${even + 1} blue`, `${parts} red and 0 blue`];
      return question({ prompt: `You win on blue and Chanzia wins on red. Which spinner with ${parts} equal parts makes the game fair?`, answer: designs[0]!, options: designs, correct: "A fair game gives both players the same number of equal parts.", wrong: "Find the design where red and blue have the same number of parts." }, variant);
    }
    // [red parts, total parts] per lesson.
    const [red, total] = ([
      [[3, 6], [5, 8], [6, 10], [5, 10], [4, 6]],
      [[4, 8], [7, 12], [2, 6], [3, 8], [3, 4]],
    ] as const)[lesson - 1]![variant]!;
    const blue = total - red;
    const answer = lesson === 1
      ? (red === blue ? "The game is fair" : "The game is not fair")
      : red === blue ? "No change is needed" : red > blue ? "Change one red part to blue" : "Change one blue part to red";
    const options = lesson === 1
      ? ["The game is fair", "The game is not fair", "Red is certain to win", "Nobody can win"]
      : ["No change is needed", "Change one red part to blue", "Change one blue part to red", "Add one more red part"];
    return question({ prompt: lesson === 1 ? "You win on blue and Chanzia wins on red. Is the game fair?" : "You win on blue and Chanzia wins on red. What makes the game fair?", answer, options, correct: `The spinner has ${red} red and ${blue} blue parts.`, wrong: "Compare each player's winning parts.", visual: redBlueVisual(red, total) }, variant);
  }
  if (week === 5) {
    if (lesson === 2) {
      // Same chance of purple as Chanzia's half-purple spinner? Equal shares can look different
      // (3 of 6 is the same chance as half).
      const [purple, total] = ([[3, 6], [1, 4], [5, 6], [4, 8], [3, 4]] as const)[variant]!;
      const answer = purple * 2 === total ? "Yes, the same chance" : purple * 2 > total ? "No, this spinner gives purple more chance" : "No, this spinner gives purple less chance";
      return question({ prompt: "Does this spinner give purple the same chance as Chanzia's half-purple spinner?", answer, options: ["Yes, the same chance", "No, this spinner gives purple more chance", "No, this spinner gives purple less chance", "Purple is impossible on this spinner"], correct: `This spinner has ${purple} purple parts out of ${total}. Half of ${total} is ${total / 2}.`, wrong: "Compare the purple parts with half of all the parts.", visual: mixedSpinner([purple, total - purple], [PURPLE, BLUE]) }, variant);
    }
    if (lesson === 3) {
      // Best prediction on a three-colour spinner: [purple, blue, green] parts of 8.
      const counts = ([[4, 3, 1], [2, 5, 1], [1, 2, 5], [3, 1, 4], [2, 4, 2]] as const)[variant]!;
      const names = ["Purple", "Blue", "Green"];
      const best = names[counts.findIndex((count) => count === Math.max(...counts))]!;
      return question({ prompt: "Which colour is the best prediction for this spinner?", answer: `Predict ${best.toLowerCase()}`, options: ["Predict purple", "Predict blue", "Predict green", "No prediction is possible"], correct: `${best} has the most equal parts: ${counts[0]} purple, ${counts[1]} blue and ${counts[2]} green.`, wrong: "The colour with the most equal parts is the best prediction.", visual: mixedSpinner(counts, [PURPLE, BLUE, GREEN]) }, variant);
    }
    // Lesson 1: two colours, never equal.
    const purple = [2, 5, 3, 6, 7][variant]!;
    const blue = 8 - purple;
    const more = purple > blue ? "Purple" : "Blue";
    return question({ prompt: "Which colour has more chance?", answer: `${more} has more chance`, options: ["Purple has more chance", "Blue has more chance", "They have the same chance", "Neither can happen"], correct: `Compare ${purple} purple parts with ${blue} blue parts.`, wrong: "The colour with more equal parts has more chance.", visual: countVisual(purple, 8) }, variant);
  }
  const expected = 10;
  const observed = 7 + variant;
  const answer = lesson === 1 ? "Predict about 10 purple results" : lesson === 2 ? `${observed} purple results were recorded` : `The observed ${observed} is ${observed === expected ? "the same as" : "different from"} the expected ${expected}`;
  return question({ prompt: lesson === 1 ? "A half-purple spinner is used 20 times. What is a sensible prediction?" : lesson === 2 ? "What frequency did the repeated trial record?" : "Which comparison of expected and actual results is correct?", answer, options: [answer, "Purple must occur 20 times", "The next spin is guaranteed", "A fair tool cannot vary"], correct: "Expected and observed frequencies can be compared without expecting an exact match every time.", wrong: "Use half of 20 as the expectation, then compare it with the recorded result.", visual: { type: "expectedObserved", expected, observed, total: 20, eventLabel: "Purple" } }, variant);
}

/** Level 5 Week 2 Lesson 1: why outcomes are equally likely, on a spinner, a bag or a die. */
function level5EqualChance(variant: number): QuizTask {
  if (variant === 1) {
    const counters = [PURPLE, BLUE, PURPLE, BLUE, PURPLE, BLUE];
    return question({ prompt: "Why are purple and blue equally likely to be drawn from this bag?", answer: "Each colour has 3 counters", options: ["Each colour has 3 counters", "Each colour has 6 counters", "Purple has 4 counters and blue has 2", "Counters are drawn in turns"], correct: "Equal numbers of counters give equal chances.", wrong: "Count the counters of each colour.", visual: { type: "bag", counters } }, variant, false);
  }
  if (variant === 3) {
    return question({ prompt: "On a normal die, why are rolling 2 and rolling 5 equally likely?", answer: "Each number is on 1 of the 6 equal faces", options: ["Each number is on 1 of the 6 equal faces", "Each number is on 2 of the 6 faces", "5 is more likely because it is larger", "The die takes turns between numbers"], correct: "Each number appears on one face, and the six faces are equally likely.", wrong: "Count how many faces show each number.", visual: { type: "die", face: 5 } }, variant, false);
  }
  const each = 2 + variant / 2;
  const answer = `Each colour has ${each} equal regions`;
  return question({ prompt: "Why are purple and blue equally likely on this spinner?", answer, options: [answer, `Each colour has ${each + 1} equal regions`, `Purple has ${each + 1} regions and blue has ${each - 1}`, "The pointer takes turns between colours"], correct: "Equal regions give equal chances.", wrong: "Count the equal regions for each colour.", visual: countVisual(each, each * 2) }, variant, false);
}

/** A die's faces as a chart: how many of the 6 faces show each number. */
function dieFaces(faces: readonly number[]): ChanceVisual {
  const labels = ["1", "2", "3", "4", "5", "6"];
  return { type: "frequency", labels, counts: labels.map((label) => faces.filter((face) => String(face) === label).length), total: 6, totalLabel: "Faces on the die" };
}

/** Level 5 Week 2 Lesson 3: a design that hides a bias (a print run, a repeated die face, a mislabelled bag). */
function level5HiddenBias(variant: number): QuizTask {
  if (variant === 0 || variant === 3) {
    const [common, rare, commonCount, rareCount] = variant === 0 ? ["key", "crown", 8, 2] as const : ["map", "dragon", 9, 3] as const;
    const answer = `${common.charAt(0).toUpperCase()}${common.slice(1)} tokens are easier to collect`;
    return question({ prompt: `Each batch has ${commonCount} ${common} tokens and ${rareCount} ${rare} tokens. What hidden bias does this create?`, answer, options: [answer, `${rare.charAt(0).toUpperCase()}${rare.slice(1)} tokens are easier to collect`, "Both tokens are equally easy to collect", "No token can be collected"], correct: "More printed copies give more chances to collect that token.", wrong: "Compare how many of each token are printed.", visual: { type: "frequency", labels: [common, rare], counts: [commonCount, rareCount], total: commonCount + rareCount, totalLabel: `${commonCount + rareCount} tokens in each batch` } }, variant, false);
  }
  if (variant === 1 || variant === 4) {
    const [faces, repeated, missing, other] = variant === 1 ? [[2, 3, 4, 4, 5, 6], 4, 1, 6] as const : [[1, 2, 3, 6, 6, 6], 6, 4, 1] as const;
    const answer = `Rolling ${repeated} is more likely than any other number`;
    return question({ prompt: "This die is sold as normal. The chart shows its faces. What is the hidden bias?", answer, options: [answer, `Rolling ${other} is more likely than any other number`, `Rolling ${missing} is as likely as any other number`, "Every number is equally likely"], correct: `${repeated} is on more faces than any other number.`, wrong: "Count how many faces show each number.", visual: dieFaces(faces) }, variant, false);
  }
  // The lesson's wheel signed "equal chance": the parts are equal in size, but not shared equally.
  return question({ prompt: "This wheel is signed 'Equal chance'. What does it really have?", answer: "More purple parts, so purple is more likely", options: ["More purple parts, so purple is more likely", "More blue parts, so blue is more likely", "Equal parts, so the sign is right", "Only purple parts, so blue is impossible"], correct: "5 purple parts and 3 blue parts: the sign is wrong.", wrong: "Count the parts of each colour.", visual: { type: "spinner", wedges: [PURPLE, BLUE, PURPLE, PURPLE, BLUE, PURPLE, BLUE, PURPLE] } }, variant, false);
}

/** Ordered pairs of two dice that give each difference 0-5. */
const LEVEL5_DIFFERENCE_PAIRS = [6, 10, 8, 6, 4, 2] as const;
type RaceRepair = { a: readonly number[]; b: readonly number[] };
const racePairs = (differences: readonly number[]) => differences.reduce((sum, d) => sum + LEVEL5_DIFFERENCE_PAIRS[d]!, 0);
const differenceList = (differences: readonly number[]) =>
  differences.length === 1 ? `difference ${differences[0]}` : `differences ${differences.join(" or ")}`;
/** Level 5 Week 3 Lesson 3: per question, the fair repair first, then three near-miss unfair repairs. */
export const LEVEL5_RACE_REPAIRS: readonly (readonly RaceRepair[])[] = [
  [{ a: [0], b: [3] }, { a: [0], b: [4] }, { a: [1], b: [2] }, { a: [2], b: [3] }],
  [{ a: [0, 5], b: [2] }, { a: [0, 5], b: [3] }, { a: [1], b: [0, 5] }, { a: [4, 5], b: [2] }],
  [{ a: [4, 5], b: [3] }, { a: [3], b: [4] }, { a: [4], b: [5] }, { a: [2], b: [0] }],
  [{ a: [2], b: [0, 5] }, { a: [1], b: [3] }, { a: [2], b: [4, 5] }, { a: [0], b: [1] }],
  [{ a: [3], b: [4, 5] }, { a: [3], b: [0, 4] }, { a: [5], b: [4] }, { a: [1], b: [2, 4] }],
];

function level5(week: number, lesson: number, variant: number): QuizTask {
  const total = 6 + variant;
  const target = 1 + (variant % Math.max(2, total - 2));
  if (week === 1) {
    // Every choice is a plausible outcome set, so the answer is found by reading the bag.
    if (lesson === 1) {
      // The prompt names only what is recorded; the child counts the counters or the colours in the bag.
      // Bags hold 2 to 4 colours, so the colour answer changes too.
      const exact = variant % 2 === 0;
      const colours = rotate(COLOURS, variant).slice(0, [2, 3, 3, 4, 2][variant]!);
      const counters = Array.from({ length: total }, (_, i) => colours[i < colours.length ? i : (i * 7 + variant) % colours.length]!);
      const count = exact ? total : colours.length;
      const outcomes = (n: number) => `${n} outcome${n === 1 ? "" : "s"}`;
      const traps = exact ? [colours.length, total - 1, total + 1] : [total, colours.length + 1, colours.length - 1];
      const prompt = exact ? "One counter is drawn, and each counter is recorded separately. How many outcomes are possible?" : "One counter is drawn, and only its colour is recorded. How many outcomes are possible?";
      return question({ prompt, answer: outcomes(count), options: [outcomes(count), ...traps.map(outcomes)], correct: exact ? `Every counter is its own outcome, so there are ${total}.` : `Each colour is listed once, so there are ${colours.length}.`, wrong: exact ? "Count every counter in the bag, even when colours repeat." : "Count each different colour once, not every counter.", visual: { type: "bag", counters } }, variant, false);
    }
    if (lesson === 2) {
      const names: Record<string, string> = { [RED]: "red", [BLUE]: "blue", [GREEN]: "green", [YELLOW]: "yellow", [PURPLE]: "purple" };
      const inBag = rotate(COLOURS, variant).slice(0, 2 + (variant % 3));
      const missing = rotate(COLOURS, variant)[inBag.length]!;
      const counters = inBag.flatMap((colour, index) => Array.from({ length: 1 + ((index + variant) % 3) }, () => colour));
      const list = (colours: readonly string[]) => colours.map((colour) => names[colour]!).join(", ");
      const answer = list(inBag);
      const options = [answer, list(inBag.slice(0, -1)), list([...inBag, missing]), list([...inBag, inBag[0]!])];
      return question({ prompt: "Which list gives every colour outcome once?", answer, options, correct: "Each colour in the bag appears in the list exactly once.", wrong: "List every colour in the bag once: none missing, none extra, none twice.", visual: { type: "bag", counters } }, variant, false);
    }
    const equalColours = variant % 2 === 0;
    const perColour = equalColours ? 2 + (variant % 3) : 0;
    const counters = equalColours
      ? [RED, BLUE, GREEN].flatMap((colour) => Array.from({ length: perColour }, () => colour))
      : Array.from({ length: total }, (_, i) => i < target ? RED : i < total - 1 ? BLUE : GREEN);
    const answer = equalColours ? "Both: each colour has the same number of counters" : "Exact counters are equally likely; colours are not";
    return question({ prompt: "Are the exact counters and the three colours both equally likely?", answer, options: ["Both: each colour has the same number of counters", "Exact counters are equally likely; colours are not", "Only the colours are equally likely", "Neither is equally likely"], correct: "Each counter is equally likely; a colour's chance depends on how many counters share it.", wrong: "Count the counters of each colour before comparing colour chances.", visual: { type: "bag", counters } }, variant, false);
  }
  if (week === 2) {
    if (lesson === 1) return level5EqualChance(variant);
    if (lesson === 3) return level5HiddenBias(variant);
    const regionTotal = 4 + variant * 2;
    // The favoured colour does not alternate, so it is read from the spinner, not from the question number.
    const favoured = (["Purple", "Purple", "Blue", "Purple", "Blue"] as const)[variant]!;
    const purple = regionTotal / 2 + (favoured === "Purple" ? 1 : -1);
    const answer = `${favoured} is more likely because it has more equal regions`;
    const options = [answer, `${favoured === "Purple" ? "Blue" : "Purple"} is more likely because it has more equal regions`, "Both colours are equally likely", "Colour brightness controls probability"];
    return question({ prompt: "How do unequal region counts change the chance?", answer, options, correct: "Probability follows the share of equal regions assigned to each outcome.", wrong: "Count equal regions for each colour.", visual: countVisual(purple, regionTotal) }, variant, false);
  }
  if (week === 3) {
    if (lesson === 1 && variant > 0) {
      // After the 36-pair count, count the pairs for a sum, as the lesson does.
      const sum = [4, 6, 9, 11][variant - 1]!;
      const ways = 6 - Math.abs(7 - sum);
      return question({ prompt: `How many ordered dice pairs have a sum of ${sum}?`, answer: String(ways), options: [String(ways), String(ways + 1), String(ways + 2), String(Math.max(1, ways - 1) === ways ? ways + 3 : Math.max(1, ways - 1))], correct: `${ways} of the 36 ordered pairs have a sum of ${sum}.`, wrong: `Find every cell where the two dice add to ${sum}, then count them.`, visual: { type: "diceGrid", mode: "sum", highlight: -1 } }, variant, false);
    }
    if (lesson === 1) {
      // Typed (CH5-15): the count is the skill; the grid shows no highlight.
      return question({ prompt: "How many ordered outcomes are possible when two dice are rolled?", answer: "36", options: ["36", "6", "12", "18"], correct: "6 first-die results × 6 second-die results = 36 ordered pairs.", wrong: "Each of the 6 first-die results pairs with each of the 6 second-die results: 6 × 6 = 36.", visual: { type: "diceGrid", mode: "sum", highlight: -1 } }, variant, false);
    }
    const difference = variant;
    const ways = LEVEL5_DIFFERENCE_PAIRS[difference]!;
    if (lesson === 2) {
      // Tapped on the grid, then typed (CH5-15), as in the lesson.
      const otherCounts = [2, 4, 6, 8, 10].filter((n) => n !== ways).slice(variant % 2, (variant % 2) + 3).map(String);
      const answer = String(ways);
      return question({ prompt: `How many ordered dice pairs have a difference of ${difference}?`, answer, options: [answer, ...otherCounts], correct: `${ways} of the 36 ordered pairs have a difference of ${difference}.`, wrong: `Find every cell where the larger die minus the smaller die is ${difference}, then count them.`, visual: { type: "diceGrid", mode: "difference", highlight: -1 } }, variant, false);
    }
    // Lesson 3: every choice is a repair rule, and each question has its own near-miss unfair ones,
    // so the fair rule is found by counting pairs, not by spotting the one new option.
    const [fair, ...unfair] = LEVEL5_RACE_REPAIRS[variant]!;
    const label = (repair: RaceRepair) => `Racer A: ${differenceList(repair.a)}; Racer B: ${differenceList(repair.b)}`;
    const answer = label(fair!);
    return question({ prompt: "Which new rule gives both racers the same number of winning dice pairs?", answer, options: [answer, ...unfair.map(label)], correct: `Both racers now win on ${racePairs(fair!.a)} of the 36 ordered pairs.`, wrong: "Add up the ordered pairs for each racer's differences. A fair rule gives both racers the same total.", visual: { type: "diceGrid", mode: "difference", highlight: -1 } }, variant, false);
  }
  if (week === 4) {
    // Each lesson has its own data, and every choice is written in the answer's own form.
    if (lesson === 1) {
      // The lesson's own tools and records: what was tallied, then which record is complete.
      const observed = [6, 9, 7, 11, 8][variant]!;
      const [trials, target, other, visual] = ([
        ["spins", "purple", "blue", countVisual(2, 5)],
        ["tosses", "heads", "tails", { type: "coin", face: "heads" }],
        ["spins", "purple", "blue", countVisual(3, 6)],
        ["tosses", "tails", "heads", { type: "coin", face: "tails" }],
        ["spins", "purple", "blue", countVisual(1, 4)],
      ] as const)[variant]!;
      const record = (count: number, name: string) => `${name.charAt(0).toUpperCase()}${name.slice(1)} ${count} times out of 20 ${trials}`;
      const answer = record(observed, target);
      return question({ prompt: `Tally for 20 ${trials}: ${target} ${observed}, ${other} ${20 - observed}. Which record of ${target} is complete?`, answer, options: [answer, `${target.charAt(0).toUpperCase()}${target.slice(1)} ${observed} times`, `Only that there were 20 ${trials}`, record(20 - observed, target)], correct: "A complete record gives the target count and the number of trials.", wrong: "Read the target count, and include how many trials there were.", visual }, variant, false);
    }
    if (lesson === 2) {
      const trials = [25, 40, 25, 40, 25][variant]!;
      const observed = [9, 14, 11, 23, 17][variant]!;
      const answer = `${observed}/${trials}`;
      return question({ prompt: "What is the target outcome's relative frequency?", answer, options: [answer, `${trials}/${observed}`, `${observed}/${trials - observed}`, `${trials - observed}/${trials}`], correct: "Relative frequency is the target count over all completed trials.", wrong: "Write the target count first, then the total number of trials.", visual: { type: "frequency", labels: ["Target", "Other"], counts: [observed, trials - observed], total: trials } }, variant, false);
    }
    const a = [12, 17, 14, 19, 11][variant]!;
    const b = [15, 13, 18, 16, 14][variant]!;
    // One run's relative frequency, typed (CH5-15); the run asked about changes between questions.
    const [run, mine, theirs] = variant % 2 === 0 ? ["A", a, b] as const : ["B", b, a] as const;
    const answer = `${mine}/30`;
    return question({ prompt: `Each run had 30 trials. What is Run ${run}'s relative frequency for the target?`, answer, options: [answer, `${theirs}/30`, `${mine}/60`, `30/${mine}`], correct: `Run ${run} had ${mine} target results out of its own 30 trials: ${mine}/30.`, wrong: "Put that run's target count over the 30 trials of that run.", visual: { type: "frequency", labels: ["Run A", "Run B"], counts: [a, b], total: 30, totalLabel: "30 trials per run" } }, variant, false);
  }
  if (week === 5) {
    if (lesson === 1) {
      // A 10-part spinner design predicts its share of 20 spins; the wedge count is the trap.
      const purple = 2 + variant;
      const predicted = purple * 2;
      // Typed (CH5-15): the predicted count is the skill.
      const label = (n: number) => String(n);
      const traps = [...new Set([purple, 20 - predicted, predicted + 4, predicted - 2])].filter((n) => n !== predicted && n > 0).slice(0, 3);
      return question({ prompt: "In 20 spins, about how many purple results does this spinner design predict?", answer: label(predicted), options: [label(predicted), ...traps.map(label)], correct: `${purple} of 10 equal parts are purple, so about ${purple}/10 of 20 spins: ${predicted}.`, wrong: "Find the purple share of the spinner, then take that share of 20 spins.", visual: countVisual(purple, 10) }, variant, false);
    }
    const expected = 8;
    // Lesson 3 mixes close and unusual results, so the verdict changes from question to question.
    const observed = lesson === 3 ? [14, 7, 2, 10, 15][variant]! : 5 + 2 * variant;
    const unusualVerdict = "The result is unusual; repeat more trials before deciding it is loaded";
    const closeVerdict = "The result is reasonably close; there is not strong evidence of loading";
    // Lesson 2's estimate is a fraction, typed (CH5-15).
    const answer = lesson === 2 ? `${observed}/20` : Math.abs(observed - expected) >= 5 ? unusualVerdict : closeVerdict;
    const estimate = (fraction: string) => fraction;
    const estimates = [answer, estimate(`${20 - observed}/20`), estimate(`${observed}/${20 - observed}`), estimate(`${observed === expected ? expected + 2 : expected}/20`)];
    // The lessons' results chart; the design's expectation is stated for the verdict.
    const prompt = lesson === 2 ? "Use the recorded results. What fraction estimates the target's likelihood?" : `The design expects about ${expected} targets in 20 trials. Which verdict about fairness is most careful?`;
    return question({ prompt, answer, options: lesson === 2 ? estimates : [answer, answer === unusualVerdict ? closeVerdict : unusualVerdict, "One run proves the tool is loaded", "Observed frequency guarantees the next result"], correct: "Compare design probability with observed frequency and use cautious evidence language.", wrong: "One run provides evidence, not absolute proof.", visual: { type: "frequency", labels: ["Target", "Other"], counts: [observed, 20 - observed], total: 20 } }, variant, false);
  }
  const trials = 30 + variant * 10;
  const expected = Math.round(trials / 3);
  const observed = expected + variant - 2;
  const answer = lesson === 1 ? "Keep the tool and method the same and record every trial" : lesson === 2 ? `${observed}/${trials} was observed` : "The evidence is close to one third, with normal chance variation";
  return question({ prompt: lesson === 1 ? "Which plan makes the investigation repeatable and fair?" : lesson === 2 ? "Which relative frequency records the investigation?" : "Which verdict is supported by expected and observed evidence?", answer, options: [answer, "Change the method halfway", "Remove surprising outcomes", "Claim the next result is certain"], correct: "A strong investigation uses one method, complete records and an evidence-based conclusion.", wrong: "Connect the design, trial count and observed frequency.", visual: { type: "expectedObserved", expected, observed, total: trials, eventLabel: "Winning outcome" } }, variant, false);
}

function level6(week: number, lesson: number, variant: number): QuizTask {
  const fractions = [[1, 4], [1, 2], [3, 4], [1, 5], [3, 5]] as const;
  const [winning, total] = fractions[variant]!;
  const decimal = winning / total;
  const percent = decimal * 100;
  if (week === 1) {
    const words = ["Impossible", "Unlikely", "Even chance", "Likely", "Certain"];
    const word = percent < 50 ? "Unlikely" : percent === 50 ? "Even chance" : "Likely";
    // Every choice uses the answer's own form, so the right one cannot be spotted by its shape.
    // Wrong decimals are the common slips: the complement, digits run together (1/4 → 0.14) and tenths.
    const wrongDecimals = [1 - decimal, Number(`0.${winning}${total}`), winning / 10, total / 10]
      .map((value) => Math.round(value * 100) / 100)
      .filter((value, index, all) => value !== decimal && all.indexOf(value) === index)
      .slice(0, 3);
    const forms = (value: number) => `${winning}/${total} = ${value} = ${Math.round(value * 100)}%`;
    const answer = lesson === 1 ? `${decimal}` : lesson === 2 ? forms(decimal) : word;
    const options = lesson === 1 ? [answer, ...wrongDecimals.map(String)] : lesson === 2 ? [answer, ...wrongDecimals.map(forms)] : [answer, ...words.filter((w) => w !== word).slice(0, 3)];
    // A spinner shows the chance without printing it: the scale labels its marker ("25%") and bolds
    // the chance word, which answered all three questions.
    return question({ prompt: lesson === 1 ? `Where does ${winning}/${total} sit on a 0 to 1 probability scale?` : lesson === 2 ? "Which three forms name the same probability?" : `Which chance description best matches ${percent}%?`, answer, options, correct: "Fractions, decimals and percentages can name the same point from impossible to certain.", wrong: "Divide the fraction, then multiply the decimal by 100 for percent.", visual: countVisual(winning, total) }, variant, false);
  }
  if (week === 2) {
    const nonWin = (n: number) => `${n} non-winning ${n === 1 ? "outcome" : "outcomes"}`;
    const design = (w: number, t: number) => `${w} winning ${w === 1 ? "part" : "parts"} out of ${t}`;
    const answer = lesson === 1 ? `${winning}/${total}` : lesson === 2 ? nonWin(total - winning) : design(winning, total);
    // Every choice uses the same form as the answer, so the answer does not stand out.
    const week2Options = lesson === 1
      ? [answer, `${total}/${winning}`, `${winning}/${total - winning}`, `${total - winning}/${total}`]
      : lesson === 2
        ? [answer, ...[...new Set([winning, total, total + winning, total - winning + 1])].filter((n) => n !== total - winning).slice(0, 3).map(nonWin)]
        : [answer, design(total - winning === winning ? winning + 1 : total - winning, total), design(winning, total + winning), design(total, winning + total)];
    return question({ prompt: lesson === 1 ? "Calculate the probability of the purple outcome." : lesson === 2 ? `${winning} of ${total} outcomes win. How many do not win?` : `Which tool design has probability ${winning}/${total}?`, answer, options: week2Options, correct: "Probability compares favourable outcomes with all equally likely outcomes.", wrong: "Put winning outcomes over all outcomes.", visual: countVisual(winning, total) }, variant, false);
  }
  if (week === 3) {
    const trials = total * 20;
    const expected = winning * 20;
    // Never zero: Lesson 3 asks why the counts differ, so they always do.
    const observed = expected + [-2, -1, 1, 2, 3][variant]!;
    const gap = Math.abs(observed - expected);
    const winsLabel = (n: number) => `${n} expected wins`;
    if (lesson === 1) {
      const answer = winsLabel(expected);
      // Numeric choices for the calculation, so the answer is not the only number.
      const wins = [...new Set([trials - expected, expected + total, expected * 2, Math.max(1, expected - total)])].filter((n) => n !== expected).slice(0, 3);
      return question({ prompt: `With probability ${winning}/${total} across ${trials} trials, what is the expected frequency?`, answer, options: [answer, ...wins.map(winsLabel)], correct: "Expected frequency is probability multiplied by trials.", wrong: "Multiply the probability by the number of trials.", visual: countVisual(winning, total) }, variant, false);
    }
    if (lesson === 2) {
      const answer = `Expected ${expected}; observed ${observed}`;
      return question({ prompt: "Which statement compares the two frequencies accurately?", answer, options: [answer, `Expected ${observed}; observed ${expected}`, `Expected ${trials}; observed ${observed}`, "Observed results must equal expected results"], correct: "Expected frequency comes from the probability; observed frequency comes from the trials.", wrong: "Read the expected bar and the observed bar separately.", visual: { type: "expectedObserved", expected, observed, total: trials } }, variant, false);
    }
    // Lesson 3: five different ways to reason about the same variation, one per question.
    // No "Chance variation: −2" line: it would answer "how many wins away" and "why do they differ".
    const visual: ChanceVisual = { type: "expectedObserved", expected, observed, total: trials, hideVariation: true };
    // Every choice is about as long as the answer, so the answer cannot be picked by its length (X-ALL-01).
    const reasoning = [
      { prompt: "Why are the expected and observed counts not identical?", answer: "Chance makes results vary a little", options: ["The spinner must be unfair now", "Someone must have counted wrong", "The expected count is a guess"] },
      { prompt: "How many wins away from the expected frequency is the observed result?", answer: `${gap} ${gap === 1 ? "win" : "wins"}`, options: [`${gap + 1} wins`, `${gap + 3} wins`, `${expected} wins`] },
      { prompt: `Expected ${expected}, observed ${observed}. Is the simulation broken?`, answer: "No — small gaps are normal chance", options: ["Yes — any gap means it is broken", "Yes — the chance must have changed", "No — results always match exactly"] },
      { prompt: `A second run of ${trials} trials gives ${observed + 3} wins. What does this show?`, answer: "Results vary from run to run", options: ["The first run must be wrong", "The chance changed between runs", `The next run will be ${observed + 3}`] },
      { prompt: `What would you expect from many more runs of ${trials} trials?`, answer: `Counts that cluster around ${expected}`, options: [`Exactly ${expected} wins every time`, `Exactly ${observed} wins every time`, `Counts that move away from ${expected}`] },
    ][variant]!;
    return question({ ...reasoning, options: [reasoning.answer, ...reasoning.options], correct: "Expected frequency is probability multiplied by trials; observed results may vary.", wrong: "Calculate the expectation, then allow for chance variation.", visual }, variant, false);
  }
  if (week === 4) {
    const small = [0.2, 0.7, 0.3, 0.8, 0.4][variant]!;
    const large = [0.48, 0.53, 0.49, 0.51, 0.5][variant]!;
    const visual: ChanceVisual = { type: "convergence", expected: 0.5, samples: [{ trials: 10, value: small }, { trials: 200, value: large }] };
    const round2 = (n: number) => Math.round(n * 100) / 100;
    if (lesson === 1) {
      // After the method question, count the wins behind each 10-trial relative frequency.
      if (variant === 0) return question({ prompt: "How should the trial-size effect be investigated?", answer: "Compare relative frequencies at each trial size", options: ["Compare relative frequencies at each trial size", "Ten trials always give the best estimate", "More trials guarantee exactly 0.5", "Ignore relative frequency"], correct: "Larger samples usually steady relative frequency near the expected probability.", wrong: "Compare proportions at each trial size.", visual }, variant, false);
      const wins = Math.round(small * 10);
      return question({ prompt: `A 10-trial run has relative frequency ${small}. How many trials were wins?`, answer: `${wins} wins`, options: [`${wins} wins`, `${10 - wins} wins`, `${wins * 10} wins`, `${wins + 1} wins`], correct: "Relative frequency × trials gives the number of wins.", wrong: `Multiply ${small} by 10.`, visual }, variant, false);
    }
    if (lesson === 2) {
      const answer = `The 200-trial run (${large})`;
      return question({ prompt: `10 trials gave ${small}; 200 trials gave ${large}. Which run is closer to 0.5?`, answer, options: [answer, `The 10-trial run (${small})`, "Both are equally close", "Neither can be compared"], correct: "Larger samples usually land closer to the expected probability.", wrong: "Find how far each run is from 0.5.", visual }, variant, false);
    }
    if (variant === 0) return question({ prompt: "What conclusion is supported by both runs?", answer: "Larger samples usually reduce relative variation but do not guarantee an exact result", options: ["Larger samples usually reduce relative variation but do not guarantee an exact result", "Ten trials always give the best estimate because shorter experiments stay accurate", "More trials guarantee exactly 0.5, so the 200-trial result must match it", "Ignore the relative frequencies, because the two experiments gave different results"], correct: "Larger samples usually steady relative frequency near the expected probability.", wrong: "Compare proportions without claiming an exact result is guaranteed.", visual }, variant, false);
    const gapLarge = round2(Math.abs(large - 0.5));
    const gapSmall = round2(Math.abs(small - 0.5));
    return question({ prompt: `How far is the 200-trial result (${large}) from the expected 0.5?`, answer: `${gapLarge}`, options: [`${gapLarge}`, `${gapSmall}`, `${large}`, `${round2(gapLarge + 0.05)}`], correct: "Subtract to find the distance from the expected probability.", wrong: `Find the difference between ${large} and 0.5.`, visual }, variant, false);
  }
  if (week === 5) {
    const parts = (n: number) => `${n} winning ${n === 1 ? "part" : "parts"}`;
    if (lesson === 1) {
      const answer = `An equal ${total}-part spinner with ${parts(winning)}`;
      const options = [answer, `An equal ${total}-part spinner with ${parts(total - winning === winning ? winning + 1 : total - winning)}`, `An equal ${total + 1}-part spinner with ${parts(winning)}`, "Choose whichever model wins most often"];
      // It shows the event on the scale, not the tool (the tool would be the answer), and no percent marker: turning
      // the fraction into a percent is work the quiz leaves to the child (LATER-026).
      const scaleVisual: ChanceVisual = { type: "scale", highlight: percent < 50 ? "unlikely" : percent === 50 ? "even" : "likely" };
      return question({ prompt: `Which simulator models a ${winning}/${total} event?`, answer, options, correct: "A valid simulation keeps the same probabilities for every independent trial.", wrong: "Check the outcomes and the winning share.", visual: scaleVisual }, variant, false);
    }
    if (lesson === 2) {
      // A different fault each question; the fix must match the fault described.
      const fault = [
        { prompt: "Chanzia removes a winning part after each win. What fixes the simulation?", answer: "Restore every spinner part before the next trial" },
        { prompt: "Chanzia's spinner parts are different sizes. What fixes the simulation?", answer: "Make every spinner part the same size" },
        { prompt: "Chanzia records only the wins she remembers. What fixes the simulation?", answer: "Record the result of every trial" },
        { prompt: "Chanzia stops the moment purple wins. What fixes the simulation?", answer: "Run the planned number of trials" },
        { prompt: "Chanzia adds a winning part after each loss. What fixes the simulation?", answer: "Keep the spinner the same for every trial" },
      ][variant]!;
      return question({ ...fault, options: [fault.answer, "Keep running it the same way", "Change the winning rule after each trial", "Choose whichever model wins most often"], correct: "A valid simulation keeps the same probabilities for every independent trial.", wrong: "Match the fix to the fault.", visual: countVisual(winning, total) }, variant, false);
    }
    // Lesson 3: audit a spinner against the event; equivalent shares (2/8 for 1/4) still pass.
    const [w, t] = ([[winning, total], [Math.min(winning + 1, total), total], [winning, total + 2], [winning * 2, total * 2], [winning, Math.max(winning + 1, total - 1)]] as const)[variant]!;
    const share = w / t;
    const answer = share === decimal ? "It passes: the winning share matches the event" : share > decimal ? "It fails: the winning share is too large" : "It fails: the winning share is too small";
    return question({ prompt: `Audit this spinner. It should model a ${winning}/${total} event. What is the verdict?`, answer, options: ["It passes: the winning share matches the event", "It fails: the winning share is too large", "It fails: the winning share is too small", "There is not enough information"], correct: "Compare the spinner's winning share with the event's probability.", wrong: "Count winning parts over all parts, then compare.", visual: countVisual(w, t) }, variant, false);
  }
  const trials = total * 25;
  const expected = winning * 25;
  const observed = expected + variant - 2;
  const answer = lesson === 1 ? "State the event, model, prediction, trial count and recording method" : lesson === 2 ? `Record ${observed} wins from ${trials} trials` : `The observed frequency ${observed}/${trials} is close to the expected probability ${winning}/${total}, allowing for variation`;
  return question({ prompt: lesson === 1 ? "Which plan could another student repeat?" : lesson === 2 ? "Which record keeps all the investigation evidence?" : "Which conclusion is supported by the investigation?", answer, options: [answer, "Report only successful trials", "Claim certainty from one run", "Ignore expected probability"], correct: "A strong investigation links its model, prediction, complete data and conclusion.", wrong: "Include the method and compare observed results with theoretical probability.", visual: { type: "expectedObserved", expected, observed, total: trials } }, variant, false);
}

function buildTask(level: ChanceLevel, week: number, lesson: number, variant: number) {
  if (level === 3) return level3(week, lesson, variant);
  if (level === 4) return level4(week, lesson, variant);
  if (level === 5) return level5(week, lesson, variant);
  return level6(week, lesson, variant);
}

/** The answer slots of a Level 3, 5 or 6 quiz never follow one cycle for this many questions in a row. */
export const MAX_SLOT_CYCLE_RUN = 6;

/**
 * Each answer starts in a slot picked from its seed, and moves only when that slot is already two
 * ahead of the least-used one. The slots stay even without following a cycle (1, 2, 3, 0, …) a child
 * could learn instead of reading the question. Level 4 seeds from the wording alone. Levels 3, 5 and 6
 * add the question's place in the quiz: Level 5 asks its questions in a repeating run of four
 * wordings, so a seed from the wording alone put the answers in a repeating run of four slots too.
 */
function seededChoices(tasks: readonly QuizTask[], level: ChanceLevel, week: number): string[][] {
  const used = new Map<number, number[]>();
  const placementsOf = tasks.map((task) => Array.from({ length: task.options.length }, (_, slot) => placeAnswer(task.options, task.answer, slot)));
  const slotsOf = placementsOf.map((placements, index) => [...new Set(placements.map((options) => options.indexOf(tasks[index]!.answer)))]);
  const shown: number[] = [];
  return tasks.map((task, index) => {
    const count = task.options.length;
    if (!used.has(count)) used.set(count, Array.from({ length: count }, () => 0));
    const tally = used.get(count)!;
    const placements = placementsOf[index]!;
    const slots = slotsOf[index]!;
    const seed = level === 4 ? task.prompt : `${level}:${week}:${index}:${task.prompt}`;
    const start = slots[choiceSlot(seed, slots.length)]!;
    const least = Math.min(...slots.map((slot) => tally[slot]!));
    const even = (slot: number) => tally[slot]! - least < 2;
    const balanced = even(start) ? start : slots.find((candidate) => tally[candidate] === least)!;
    // Levels 3, 5 and 6: a slot that would make the answers follow a cycle of 2, 3 or 4 slots for six
    // questions is passed over (Level 6 Week 2 ran 2, 3, 1, 0 for ten questions). The questions right
    // after it whose choices cannot move (chance words) count too. An even slot is tried first.
    let fixedAfter = index + 1;
    while (fixedAfter < tasks.length && slotsOf[fixedAfter]!.length === 1) fixedAfter += 1;
    const after = slotsOf.slice(index + 1, fixedAfter).map((only) => only[0]!);
    const breaksNoCycle = (slot: number) => longestSlotCycleRun([...shown, slot, ...after]).length < MAX_SLOT_CYCLE_RUN;
    const others = slots.filter((candidate) => candidate !== balanced).sort((a, b) => Number(even(b)) - Number(even(a)) || tally[a]! - tally[b]!);
    const slot = level === 4 ? balanced : [balanced, ...others].find(breaksNoCycle) ?? balanced;
    tally[slot]! += 1;
    shown.push(slot);
    return placements.find((options) => options.indexOf(task.answer) === slot)!;
  });
}

/** A whole-number count ("7", "7 outcomes"): choices that are all counts of one thing read smallest to largest. */
const COUNT_CHOICE = /^(\d+)( [a-z]+)?$/;
function inNumberOrder(options: string[]): string[] {
  const parsed = options.map((option) => COUNT_CHOICE.exec(option));
  if (!parsed.every(Boolean) || new Set(parsed.map((match) => match![2] ?? "")).size > 1) return options;
  return [...options].sort((a, b) => Number(COUNT_CHOICE.exec(a)![1]) - Number(COUNT_CHOICE.exec(b)![1]));
}

/** Choices read aloud one by one; a choice that is itself a list ("red, blue, green") is numbered, so lists do not run together. */
function spokenChoices(options: string[]): string {
  return options.some((option) => option.includes(","))
    ? options.map((option, index) => `Option ${index + 1}: ${option}.`).join(" ")
    : `Options: ${options.join(", ")}.`;
}

export function getChanceHollowWeeklyQuizTasks(level: number, week: number): PracticeTask[] | null {
  if (!Number.isInteger(level) || level < 3 || level > 6 || !Number.isInteger(week) || week < 1 || week > 5) return null;
  const tasks = [1, 2, 3].flatMap((lesson) =>
    Array.from({ length: 5 }, (_, variant) => buildTask(level as ChanceLevel, week, lesson, variant)),
  );
  // Choices are written with the answer first; rotating them by the variant still left it first
  // in two of every five questions, so the quiz's answers are spread across the positions.
  // Every level (L4-CH-04, copied from Level 4): answer slots follow a seed from the question, never a cycle.
  const choices = seededChoices(tasks, level as ChanceLevel, week).map(inNumberOrder);
  // The read-aloud lists the choices in the order they are shown.
  return assertWeeklyQuizQuestionCount(
    tasks.map((task, index) => ({ ...task, options: choices[index]!, speakText: `${task.prompt} ${spokenChoices(choices[index]!)}` })),
    `Chance Hollow Level ${level} Week ${week}`,
  );
}

export const CHANCE_HOLLOW_WEEKLY_QUIZ_FORMS = ([3, 4, 5, 6] as const).flatMap((level) =>
  [1, 2, 3, 4, 5].map((week) => ({ level, week, tasks: getChanceHollowWeeklyQuizTasks(level, week)! })),
);
