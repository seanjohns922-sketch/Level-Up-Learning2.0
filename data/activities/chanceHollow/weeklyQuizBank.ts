import type { ChanceVisual, PracticeTask } from "@/data/activities/year1/practice-task";
import { assertWeeklyQuizQuestionCount } from "@/lib/weekly-quiz-contract";
import { balanceChoices } from "@/lib/choice-order";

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

// Level 4 Weeks 1-5. Each lesson's five questions vary their answer, and every choice is a
// plausible chance statement about the tool shown, so the answer is not the only sensible option.
function level4(week: number, lesson: number, variant: number): QuizTask {
  const total = 6 + (variant % 3) * 2;
  const half = total / 2;
  if (week === 1) {
    // Red parts: equal on even variants; one more or one fewer than half on odd variants.
    const red = variant % 2 === 0 ? half : variant % 4 === 1 ? half + 1 : half - 1;
    const blue = total - red;
    const more = red > blue ? "Red" : "Blue";
    const equal = red === blue;
    const answer = lesson === 1
      ? (equal ? "Fair" : "Not fair")
      : lesson === 2
        ? (equal ? "Red and blue are equally likely" : `${more} is more likely`)
        : (equal ? "Red and blue have the same number of equal parts" : `${more} has more of the equal parts`);
    const options = lesson === 1
      ? ["Fair", "Not fair", "Red is certain", "Blue is impossible"]
      : lesson === 2
        ? ["Red and blue are equally likely", "Red is more likely", "Blue is more likely", "Red is certain"]
        : ["Red and blue have the same number of equal parts", "Red has more of the equal parts", "Blue has more of the equal parts", "The colours do not matter"];
    return question({ prompt: lesson === 1 ? "Is this two-colour spinner fair?" : lesson === 2 ? "Which statement compares red and blue?" : "Which reason explains the chance of red and blue?", answer, options, correct: `${red} of ${total} parts are red and ${blue} are blue.`, wrong: "Count the equal parts for each colour.", visual: redBlueVisual(red, total) }, variant);
  }
  if (week === 2) {
    // Each question has its own spinner: 2 to 4 colours, with one or two equal parts per colour.
    const [colours, partsEach] = ([[2, 1], [3, 1], [4, 1], [3, 2], [2, 2]] as const)[variant % 5]!;
    const names = ["Red", "Blue", "Green", "Yellow", "Purple"].slice(0, colours + 1);
    const wedges = Array.from({ length: partsEach }, () => COLOURS.slice(0, colours)).flat();
    const listed = names.slice(0, colours).join(", ");
    const answer = lesson === 1 ? listed : lesson === 2 ? `${colours} possible outcomes` : `1/${colours}`;
    const options = lesson === 1
      ? [listed, colours > 2 ? names.slice(0, colours - 1).join(", ") : "Blue only", names.join(", "), "Red only"]
      : lesson === 2
        ? [2, 3, 4, 5].map((n) => `${n} possible outcomes`)
        : [`1/${colours}`, `1/${colours + 1}`, `${colours}/1`, `1/${colours * 2}`];
    return question({ prompt: lesson === 1 ? "Which list names every outcome on this spinner?" : lesson === 2 ? "How many possible colour outcomes does this spinner have?" : "Every colour has the same number of equal parts. What is the chance of landing on red?", answer, options, correct: `There are ${colours} colours, each with the same share of the spinner.`, wrong: "Count the different colours, not the parts.", visual: { type: "spinner", wedges } }, variant);
  }
  if (week === 3) {
    // Each question has its own bag; put back and kept out take turns.
    const [red, blue] = ([[3, 2], [4, 2], [2, 3], [4, 3], [3, 3]] as const)[variant % 5]!;
    const total = red + blue;
    const replace = variant % 2 === 0;
    const after = replace ? `${red}/${total}` : `${red - 1}/${total - 1}`;
    const answer = lesson === 1 ? (replace ? "The next chances stay the same" : "The next chances change") : lesson === 2 ? (replace ? "Independent" : "Dependent") : after;
    const options = lesson === 1
      ? ["The next chances stay the same", "The next chances change", "Red becomes certain", "Blue becomes impossible"]
      : lesson === 2
        ? ["Independent", "Dependent", "Certain", "Impossible"]
        : [`${red}/${total}`, `${red - 1}/${total - 1}`, `${red}/${total - 1}`, `${red - 1}/${total}`];
    return question({ prompt: `${replace ? "A red counter is drawn and put back" : "A red counter is drawn and kept out"}. ${lesson === 1 ? "What happens to the chances for the next draw?" : lesson === 2 ? "Are the two draws independent or dependent?" : "What is the chance of red on the next draw?"}`, answer, options, correct: replace ? `Putting it back restores the bag: ${red} red of ${total}.` : `Keeping it out leaves ${red - 1} red of ${total - 1}.`, wrong: "Check what is in the bag before the next draw.", visual: { type: "bag", counters: [...Array.from({ length: red }, () => RED), ...Array.from({ length: blue }, () => BLUE)] } }, variant);
  }
  if (week === 4) {
    const red = variant % 2 === 0 ? half : half + 1;
    const fair = red === half;
    if (lesson === 3) {
      // Which of four spinner designs is fair? The fair design moves position with the variant,
      // and each variant has its own number of parts (4 to 12) so no question appears twice.
      const parts = 4 + variant * 2;
      const even = parts / 2;
      const designs = [`${even} red and ${even} blue`, `${even + 1} red and ${even - 1} blue`, `${even - 1} red and ${even + 1} blue`, `${parts} red and 0 blue`];
      return question({ prompt: `You win on blue and Chanzia wins on red. Which spinner with ${parts} equal parts makes the game fair?`, answer: designs[0]!, options: designs, correct: "A fair game gives both players the same number of equal parts.", wrong: "Find the design where red and blue have the same number of parts." }, variant);
    }
    const answer = lesson === 1 ? (fair ? "The game is fair" : "The game is not fair") : fair ? "No change is needed" : `Change one red part to blue`;
    const options = lesson === 1
      ? ["The game is fair", "The game is not fair", "Red is certain to win", "Nobody can win"]
      : ["No change is needed", "Change one red part to blue", "Change one blue part to red", "Add one more red part"];
    return question({ prompt: lesson === 1 ? "You win on blue and Chanzia wins on red. Is the game fair?" : "You win on blue and Chanzia wins on red. What makes the game fair?", answer, options, correct: `The spinner has ${red} red and ${total - red} blue parts.`, wrong: "Compare each player's winning parts.", visual: redBlueVisual(red, total) }, variant);
  }
  if (week === 5) {
    // Lessons 1 and 3 never use equal counts; Lesson 2 includes two different equal spinners
    // (4 of 8 and 3 of 6), so no spinner appears twice in one lesson.
    const total = lesson === 2 && variant === 2 ? 6 : 8;
    const purple = lesson === 2 ? [4, 3, 3, 6, 2][variant]! : [2, 5, 3, 6, 7][variant]!;
    const blue = total - purple;
    const more = purple > blue ? "Purple" : "Blue";
    const answer = lesson === 1 ? `${more} has more chance` : lesson === 2 ? (purple === blue ? "They have the same chance" : "They do not have the same chance") : `Predict ${more.toLowerCase()}`;
    const options = lesson === 1
      ? ["Purple has more chance", "Blue has more chance", "They have the same chance", "Neither can happen"]
      : lesson === 2
        ? ["They have the same chance", "They do not have the same chance", "Purple is certain", "Blue is impossible"]
        : ["Predict purple", "Predict blue", "Predict green", "No prediction is possible"];
    return question({ prompt: lesson === 1 ? "Which colour has more chance?" : lesson === 2 ? "Do purple and blue have the same chance?" : "Which colour is the best prediction?", answer, options, correct: `Compare ${purple} purple parts with ${blue} blue parts.`, wrong: "The colour with more equal parts has more chance.", visual: countVisual(purple, total) }, variant);
  }
  const expected = 10;
  const observed = 7 + variant;
  const answer = lesson === 1 ? "Predict about 10 purple results" : lesson === 2 ? `${observed} purple results were recorded` : `The observed ${observed} is ${observed === expected ? "the same as" : "different from"} the expected ${expected}`;
  return question({ prompt: lesson === 1 ? "A half-purple spinner is used 20 times. What is a sensible prediction?" : lesson === 2 ? "What frequency did the repeated trial record?" : "Which comparison of expected and actual results is correct?", answer, options: [answer, "Purple must occur 20 times", "The next spin is guaranteed", "A fair tool cannot vary"], correct: "Expected and observed frequencies can be compared without expecting an exact match every time.", wrong: "Use half of 20 as the expectation, then compare it with the recorded result.", visual: { type: "expectedObserved", expected, observed, total: 20, eventLabel: "Purple" } }, variant);
}

function level5(week: number, lesson: number, variant: number): QuizTask {
  const total = 6 + variant;
  const target = 1 + (variant % Math.max(2, total - 2));
  if (week === 1) {
    // Every choice is a plausible outcome set, so the answer is found by reading the bag.
    if (lesson === 1) {
      const exact = variant % 2 === 0;
      const counters = Array.from({ length: total }, (_, i) => i < target ? RED : BLUE);
      const answer = exact ? `${total} exact-counter outcomes` : "2 colour outcomes";
      const options = exact ? [answer, "2 colour outcomes", `${total - 1} exact-counter outcomes`, `${total + 1} exact-counter outcomes`] : [answer, `${total} exact-counter outcomes`, "1 colour outcome", "3 colour outcomes"];
      const prompt = exact ? `Each of the ${total} counters is recorded separately. How many outcomes are possible?` : "Only the colour is recorded from this two-colour bag. How many outcomes are possible?";
      return question({ prompt, answer, options, correct: "Define what is recorded, then count each outcome once.", wrong: "Separate individual counters from grouped colour outcomes.", visual: { type: "bag", counters } }, variant, false);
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
    const equal = lesson === 1;
    const regionTotal = 4 + variant * 2;
    // Unequal spinners favour purple or blue in turn, so the answer is read from the spinner.
    const favoured = variant % 2 === 0 ? "Purple" : "Blue";
    const purple = regionTotal / 2 + (equal ? 0 : favoured === "Purple" ? 1 : -1);
    const answer = lesson === 1 ? "Equal regions give equal chances" : lesson === 2 ? `${favoured} is more likely because it has more equal regions` : `The spinner is biased toward ${favoured.toLowerCase()}`;
    const options = lesson === 1
      ? [answer, "Colour brightness controls probability", "All visible outcomes are always equal", "The pointer avoids large regions"]
      : lesson === 2
        ? [answer, `${favoured === "Purple" ? "Blue" : "Purple"} is more likely because it has more equal regions`, "Both colours are equally likely", "Colour brightness controls probability"]
        : [answer, `The spinner is biased toward ${favoured === "Purple" ? "blue" : "purple"}`, "The spinner is fair", "The pointer avoids large regions"];
    return question({ prompt: lesson === 1 ? "Why are the colour outcomes equally likely?" : lesson === 2 ? "How do unequal region counts change the chance?" : "What hidden bias does the design create?", answer, options, correct: "Probability follows the share of equal regions assigned to each outcome.", wrong: "Count equal regions for each colour.", visual: countVisual(purple, regionTotal) }, variant, false);
  }
  if (week === 3) {
    if (lesson === 1 && variant > 0) {
      // After the 36-pair count, count the pairs for a sum, as the lesson does.
      const sum = [4, 6, 9, 11][variant - 1]!;
      const ways = 6 - Math.abs(7 - sum);
      return question({ prompt: `How many ordered dice pairs have a sum of ${sum}?`, answer: String(ways), options: [String(ways), String(ways + 1), String(ways + 2), String(Math.max(1, ways - 1) === ways ? ways + 3 : Math.max(1, ways - 1))], correct: `${ways} of the 36 ordered pairs have a sum of ${sum}.`, wrong: "Trace the highlighted diagonal and count every ordered pair.", visual: { type: "diceGrid", mode: "sum", highlight: sum } }, variant, false);
    }
    const difference = variant;
    const ways = difference === 0 ? 6 : 2 * (6 - difference);
    const other = difference === 0 ? 5 : difference - 1;
    const otherWays = other === 0 ? 6 : 2 * (6 - other);
    const repairs = [
      "Racer A: difference 0; Racer B: difference 3",
      "Racer A: differences 0 or 5; Racer B: difference 2",
      "Racer A: differences 4 or 5; Racer B: difference 3",
      "Racer A: difference 2; Racer B: differences 0 or 5",
      "Racer A: difference 3; Racer B: differences 4 or 5",
    ];
    // Choices for the 36-pair count are all numbers, so the answer is not the only count offered.
    const answer = lesson === 1 ? "36 ordered pairs" : lesson === 2 ? `Difference ${difference} has ${ways} ordered pairs` : repairs[variant]!;
    const prompt = lesson === 1
      ? "How many ordered outcomes are possible when two dice are rolled?"
      : lesson === 2
        ? `How many ordered pairs have a difference of ${difference}?`
        : `The current rules give the racers ${ways} and ${otherWays} winning pairs. Which replacement is fair?`;
    // Lesson 3 choices are all repairs, so the fair one is found by counting pairs, not by its wording.
    const unfairRepairs = ["Racer A: difference 1; Racer B: difference 2", "Racer A: difference 0; Racer B: difference 1", "Racer A: difference 4; Racer B: difference 5"];
    const otherCounts = [2, 4, 6, 8, 10].filter((n) => n !== ways).slice(variant % 2, (variant % 2) + 3).map((n) => `Difference ${difference} has ${n} ordered pairs`);
    return question({ prompt, answer, options: lesson === 1 ? [answer, "6 ordered pairs", "12 ordered pairs", "18 ordered pairs"] : lesson === 3 ? [answer, ...unfairRepairs] : [answer, ...otherCounts], correct: "Count all ordered pairs. A fair repair gives both racers the same number.", wrong: "Compare ordered pairs, not just difference labels.", visual: { type: "diceGrid", mode: "difference", highlight: difference } }, variant, false);
  }
  if (week === 4) {
    const observed = 5 + variant;
    const trials = 20;
    const answer = lesson === 1 ? `${observed} target results in ${trials} trials` : lesson === 2 ? `${observed}/${trials}` : `Run A: ${observed}/${trials}; Run B: ${observed + 2}/${trials}`;
    const visual: ChanceVisual = lesson === 3
      ? { type: "frequency", labels: ["Run A", "Run B"], counts: [observed, observed + 2], total: trials, totalLabel: `${trials} trials per run` }
      : { type: "frequency", labels: ["Target", "Other"], counts: [observed, trials - observed], total: trials };
    return question({ prompt: lesson === 1 ? "Which statement records the experiment completely?" : lesson === 2 ? "Write the target outcome's relative frequency." : "Which comparison preserves both run sizes?", answer, options: [answer, `${trials}/${observed}`, `${observed}/${trials - observed}`, "The next outcome is certain"], correct: "Relative frequency is the target count over all completed trials.", wrong: "Put the target count over the total number of trials.", visual }, variant, false);
  }
  if (week === 5) {
    if (lesson === 1) {
      // A 10-part spinner design predicts its share of 20 spins; the wedge count is the trap.
      const purple = 2 + variant;
      const predicted = purple * 2;
      const label = (n: number) => `About ${n} purple results`;
      const traps = [...new Set([purple, 20 - predicted, predicted + 4, predicted - 2])].filter((n) => n !== predicted && n > 0).slice(0, 3);
      return question({ prompt: "In 20 spins, how many purple results does this spinner design predict?", answer: label(predicted), options: [label(predicted), ...traps.map(label)], correct: `${purple} of 10 equal parts are purple, so about ${purple}/10 of 20 spins: ${predicted}.`, wrong: "Find the purple share of the spinner, then take that share of 20 spins.", visual: countVisual(purple, 10) }, variant, false);
    }
    const expected = 8;
    // Lesson 3 mixes close and unusual results, so the verdict changes from question to question.
    const observed = lesson === 3 ? [14, 7, 2, 10, 15][variant]! : 5 + 2 * variant;
    const answer = lesson === 2 ? `${observed}/${20} estimates the target likelihood` : Math.abs(observed - expected) >= 5 ? "The result is unusual; repeat more trials before deciding it is loaded" : "The result is reasonably close; there is not strong evidence of loading";
    const estimate = (fraction: string) => `${fraction} estimates the target likelihood`;
    const estimates = [answer, estimate(`${20 - observed}/20`), estimate(`${observed}/${20 - observed}`), estimate(`${observed === expected ? expected + 2 : expected}/20`)];
    return question({ prompt: lesson === 2 ? "Which estimate uses the recorded results?" : "What is the most careful verdict about fairness?", answer, options: lesson === 2 ? estimates : [answer, "One run proves the tool is loaded", "Observed frequency guarantees the next result", "Ignore the design and trial count"], correct: "Compare design probability with observed frequency and use cautious evidence language.", wrong: "One run provides evidence, not absolute proof.", visual: { type: "expectedObserved", expected, observed, total: 20, eventLabel: "Target" } }, variant, false);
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
    const visual: ChanceVisual = { type: "expectedObserved", expected, observed, total: trials };
    const reasoning = [
      { prompt: "Why are the expected and observed counts not identical?", answer: "Chance variation can make observed frequency differ from expected frequency", options: ["Observed results must equal expected results", "The simulation is automatically invalid", "Expected frequency is the next guaranteed result"] },
      { prompt: "How many wins away from the expected frequency is the observed result?", answer: `${gap} ${gap === 1 ? "win" : "wins"}`, options: [`${gap + 1} wins`, `${gap + 3} wins`, `${expected} wins`] },
      { prompt: `Expected ${expected}, observed ${observed}. Is the simulation broken?`, answer: "No — a small difference is normal chance variation", options: ["Yes — any difference means it is broken", "Yes — the probability must have changed", "No — observed results always match exactly"] },
      { prompt: `A second run of ${trials} trials gives ${observed + 3} wins. What does this show?`, answer: "Results vary from run to run around the expected frequency", options: ["The first run was wrong", "The probability changed between runs", "Expected frequency is the next guaranteed result"] },
      { prompt: `What would you expect from many more runs of ${trials} trials?`, answer: `Results that cluster around ${expected} wins`, options: [`Exactly ${expected} wins every time`, `Exactly ${observed} wins every time`, "Results that keep moving further from the expected count"] },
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
    if (variant === 0) return question({ prompt: "What conclusion is supported by both runs?", answer: "Larger samples usually reduce relative variation but do not guarantee an exact result", options: ["Larger samples usually reduce relative variation but do not guarantee an exact result", "Ten trials always give the best estimate", "More trials guarantee exactly 0.5", "Ignore relative frequency"], correct: "Larger samples usually steady relative frequency near the expected probability.", wrong: "Compare proportions without claiming an exact result is guaranteed.", visual }, variant, false);
    const gapLarge = round2(Math.abs(large - 0.5));
    const gapSmall = round2(Math.abs(small - 0.5));
    return question({ prompt: `How far is the 200-trial result (${large}) from the expected 0.5?`, answer: `${gapLarge}`, options: [`${gapLarge}`, `${gapSmall}`, `${large}`, `${round2(gapLarge + 0.05)}`], correct: "Subtract to find the distance from the expected probability.", wrong: `Find the difference between ${large} and 0.5.`, visual }, variant, false);
  }
  if (week === 5) {
    const parts = (n: number) => `${n} winning ${n === 1 ? "part" : "parts"}`;
    if (lesson === 1) {
      const answer = `An equal ${total}-part spinner with ${parts(winning)}`;
      const options = [answer, `An equal ${total}-part spinner with ${parts(total - winning === winning ? winning + 1 : total - winning)}`, `An equal ${total + 1}-part spinner with ${parts(winning)}`, "Choose whichever model wins most often"];
      // It shows the event on the scale, not the tool (the tool would be the answer).
      const scaleVisual: ChanceVisual = { type: "scale", highlight: percent < 50 ? "unlikely" : percent === 50 ? "even" : "likely", value: decimal };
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

export function getChanceHollowWeeklyQuizTasks(level: number, week: number): PracticeTask[] | null {
  if (!Number.isInteger(level) || level < 3 || level > 6 || !Number.isInteger(week) || week < 1 || week > 5) return null;
  const tasks = [1, 2, 3].flatMap((lesson) =>
    Array.from({ length: 5 }, (_, variant) => buildTask(level as ChanceLevel, week, lesson, variant)),
  );
  // Choices are written with the answer first; rotating them by the variant still left it first
  // in two of every five questions, so the quiz's answers are spread across the positions.
  const choices = balanceChoices(tasks.map((task) => ({ options: task.options, answer: task.answer })), level + week);
  // The read-aloud lists the choices in the order they are shown.
  return assertWeeklyQuizQuestionCount(
    tasks.map((task, index) => ({ ...task, options: choices[index]!, speakText: `${task.prompt} Options: ${choices[index]!.join(", ")}.` })),
    `Chance Hollow Level ${level} Week ${week}`,
  );
}

export const CHANCE_HOLLOW_WEEKLY_QUIZ_FORMS = ([3, 4, 5, 6] as const).flatMap((level) =>
  [1, 2, 3, 4, 5].map((week) => ({ level, week, tasks: getChanceHollowWeeklyQuizTasks(level, week)! })),
);
