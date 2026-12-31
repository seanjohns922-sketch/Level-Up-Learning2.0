import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { RealmLessonTaskSet } from "@/data/activities/realm-lesson-blueprint";

type Gen = () => PracticeTask;
type LessonSpec = { teaching: Gen; activities: readonly [Gen, Gen, Gen, ...Gen[]] };

const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;
const randInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}

function fresh(build: () => PracticeTask): Gen {
  const recent: string[] = [];
  return () => {
    let task = build();
    let key = JSON.stringify(task);
    for (let guard = 0; recent.includes(key) && guard < 30; guard += 1) {
      task = build();
      key = JSON.stringify(task);
    }
    recent.push(key);
    if (recent.length > 10) recent.shift();
    return task;
  };
}

const FRACTIONS = [
  { winning: 1, total: 10 }, { winning: 1, total: 5 }, { winning: 1, total: 4 },
  { winning: 2, total: 5 }, { winning: 1, total: 2 }, { winning: 3, total: 5 },
  { winning: 3, total: 4 }, { winning: 4, total: 5 }, { winning: 9, total: 10 },
] as const;

function scale(prompt: string, displayMode: "decimal" | "percent" | "mixed" = "mixed"): Gen {
  return fresh(() => {
    const f = pick(FRACTIONS);
    const value = f.winning / f.total;
    const label = displayMode === "percent" ? `${Math.round(value * 100)}%` : displayMode === "decimal" ? String(value) : pick([`${f.winning}/${f.total}`, `${Math.round(value * 100)}%`, String(value)]);
    return { kind: "chanceScalePortal", prompt, sourceLabel: label, targetValue: value, scaleStep: 0.05, displayMode };
  });
}

// L3 "Estimate the Event": show the real tool with its winning outcomes and let
// the child estimate the probability from the picture.
function estimate(prompt: string): Gen {
  return fresh(() => {
    const f = pick(FRACTIONS);
    const tool = pick(["spinner", "bag"] as const);
    return { kind: "chanceScalePortal", prompt, sourceLabel: "Estimate", targetValue: f.winning / f.total, scaleStep: 0.05, displayMode: "mixed", scene: { tool, winning: f.winning, total: f.total } };
  });
}

// L2 "Three Forms, One Chance": tap the decimal and percentage that equal the
// shown fraction (a matching game, not a slider).
function makeFormMatch(): Gen {
  return fresh(() => {
    const f = pick(FRACTIONS);
    const value = f.winning / f.total;
    const others = FRACTIONS.filter((g) => g.winning / g.total !== value);
    const d1 = pick(others);
    const d2 = pick(others.filter((g) => g.winning / g.total !== d1.winning / d1.total));
    const options = shuffle([
      { label: `${Math.round(value * 100)}%`, correct: true },
      { label: String(value), correct: true },
      { label: `${Math.round((d1.winning / d1.total) * 100)}%`, correct: false },
      { label: String(d2.winning / d2.total), correct: false },
    ]);
    return { kind: "chanceFormMatch", prompt: "Tap the two cards that show the same chance as this fraction.", anchorLabel: `${f.winning}/${f.total}`, options };
  });
}

// W5 "Choose the Simulator": show three real spinners with different winning
// shares and pick the one whose share models the stated event — a visual device
// comparison instead of reading three text descriptions.
function spinnerWedges(winning: number, total: number): string[] {
  return Array.from({ length: total }, (_, i) => (i < winning ? "#d946ef" : "#22d3ee"));
}
const MODEL_EVENTS = [
  { pct: 25, totals: [4, 8] }, { pct: 50, totals: [4, 6, 8] }, { pct: 75, totals: [4, 8] },
  { pct: 20, totals: [5, 10] }, { pct: 40, totals: [5, 10] }, { pct: 60, totals: [5, 10] }, { pct: 80, totals: [5, 10] },
] as const;
function modelCompare(): Gen {
  return fresh(() => {
    const event = pick(MODEL_EVENTS);
    const total = pick(event.totals);
    const win = Math.round((event.pct / 100) * total);
    const distractors = shuffle([win - 1, win + 1, win - 2, win + 2].filter((w) => w >= 1 && w <= total - 1 && w !== win));
    const wrongs = [...new Set(distractors)].slice(0, 2);
    while (wrongs.length < 2) {
      const alt = randInt(1, total - 1);
      if (alt !== win && !wrongs.includes(alt)) wrongs.push(alt);
    }
    const specs = shuffle([
      { win, correct: true },
      { win: wrongs[0]!, correct: false },
      { win: wrongs[1]!, correct: false },
    ]).map((spec, i) => ({ ...spec, label: `Spinner ${String.fromCharCode(65 + i)}` }));
    const answer = specs.find((spec) => spec.correct)!.label;
    return {
      kind: "chanceCompare",
      prompt: `Which spinner models a ${event.pct}% event?`,
      tools: specs.map((spec) => ({ visual: { type: "spinner" as const, wedges: spinnerWedges(spec.win, total) }, label: spec.label })),
      options: specs.map((spec) => spec.label),
      answer,
      feedback: { correct: "Its shaded share equals the event.", wrong: `Count the shaded sectors — the winning share must equal ${event.pct}%.` },
    };
  });
}

function forge(prompt: string, targetLabel = "Match the target", fixedTool?: "spinner" | "bag" | "die", battle = false): Gen {
  return fresh(() => {
    const tool = fixedTool ?? pick(["spinner", "bag", "die"] as const);
    const total = tool === "die" ? 6 : tool === "bag" ? pick([5, 6, 8, 10, 12] as const) : pick([4, 5, 6, 8, 10, 12] as const);
    const targetWinning = randInt(1, total - 1);
    let initialWinning = randInt(0, total);
    if (initialWinning === targetWinning) initialWinning = (initialWinning + 1) % (total + 1);
    return { kind: "chanceProbabilityForge", prompt, tool, targetWinning, total, initialWinning, targetLabel, ...(battle ? { battle: true } : {}) };
  });
}

function complement(prompt: string): Gen {
  return fresh(() => {
    const tool = pick(["spinner", "bag", "die"] as const);
    const total = tool === "die" ? 6 : pick([5, 8, 10, 12, 20] as const);
    const sourceWinning = randInt(1, total - 1);
    const targetWinning = total - sourceWinning;
    let initialWinning = randInt(0, total);
    if (initialWinning === targetWinning) initialWinning = (initialWinning + 1) % (total + 1);
    return { kind: "chanceProbabilityForge", prompt, tool, targetWinning, total, initialWinning, targetLabel: "Complete one whole", sourceWinning };
  });
}

function simulation(
  prompt: string,
  challenge: "predict" | "compare" | "convergence",
  stages?: number[],
  analysis?: "closest" | "furthest" | "gap",
): Gen {
  return fresh(() => {
    const f = pick(FRACTIONS.filter((item) => item.total <= 10));
    // A prediction is only asked where the expected count is a whole number (1/4 of 30 is 7.5, and
    // only 8 was accepted).
    const wholePredictions = [20, 30, 40, 50].filter((trials) => (trials * f.winning) % f.total === 0);
    const predictStage = wholePredictions.length ? pick(wholePredictions) : f.total * pick([4, 5, 6]);
    const trialStages = stages ?? (challenge === "predict" ? [predictStage] : challenge === "compare" ? [pick([20, 30]), pick([80, 100, 120])] : [10, 50, pick([200, 300, 500])]);
    const tool = f.total === 2 ? pick(["spinner", "coin"] as const) : "spinner" as const;
    // The outcome is named plainly: heads on a coin, a colour on a spinner (not "portal" or "shield").
    return { kind: "chanceSimulationLab", prompt, tool, winning: f.winning, total: f.total, stages: trialStages, targetName: tool === "coin" ? "heads" : pick(["purple", "blue", "green", "orange"]), challenge, ...(analysis ? { analysis } : {}) };
  });
}

// W6 L1 "Plan the Investigation": three plan decisions, one per card — the tool that models the event,
// how many trials, and what to record. Every plan line is about the same length and none repeats the
// event's wording, so the right plan has to be reasoned, not spotted.
type PlanCase = { scenario: string; right: string; wrongs: [string, string]; why: string };
const PLAN_TOOLS: PlanCase[] = [
  { scenario: "Test a 1 in 4 chance of rain.", right: "A spinner with 4 equal parts, 1 shaded", wrongs: ["A spinner with 4 parts, 1 shaded but larger", "A coin, with heads for a rainy day"], why: "4 equal parts with 1 shaded gives exactly 1 in 4; a coin is 1 in 2, and unequal parts change the chance." },
  { scenario: "Test a 1 in 6 chance of winning.", right: "A normal die, with a 6 counting as a win", wrongs: ["A normal die, with 5 or 6 counting as a win", "A coin, with tails counting as a win"], why: "One face of six is 1 in 6; two faces is 2 in 6, and a coin is 1 in 2." },
  { scenario: "Test a 1 in 2 chance of a goal.", right: "A coin, with heads counting as a goal", wrongs: ["A die, with only a 6 counting as a goal", "A spinner with 3 equal parts, 1 shaded"], why: "A coin has two equal outcomes, so heads is 1 in 2; a 6 on a die is 1 in 6 and 1 of 3 parts is 1 in 3." },
  { scenario: "Test a 3 in 5 chance of sunshine.", right: "A bag of 5 counters, 3 yellow and 2 grey", wrongs: ["A bag of 8 counters, 3 yellow and 5 grey", "A bag of 5 counters, 2 yellow and 3 grey"], why: "3 yellow out of 5 counters is 3 in 5; 3 out of 8 and 2 out of 5 are different chances." },
];
const PLAN_TRIALS: PlanCase[] = [
  { scenario: "You want to know if a spinner is fair.", right: "Spin it 200 times and tally each result", wrongs: ["Spin it 5 times and tally each result", "Spin it once and see where it stops"], why: "Many trials give a steadier result; a few trials can be far from the true chance." },
  { scenario: "You want to check a coin lands heads half the time.", right: "Toss it 100 times and record every toss", wrongs: ["Toss it 4 times and record every toss", "Toss it twice and keep the better result"], why: "With 100 tosses, chance swings even out; 2 or 4 tosses can easily all be heads." },
  { scenario: "You want to test the chance of rolling a 6.", right: "Roll the die 120 times and tally the 6s", wrongs: ["Roll the die 6 times and tally the 6s", "Roll the die until the first 6 turns up"], why: "120 rolls should give about 20 sixes; 6 rolls is too few to tell, and stopping early skews the count." },
];
const PLAN_RECORD: PlanCase[] = [
  { scenario: "Your spinner investigation runs 50 trials.", right: "Tally every trial: win or not a win", wrongs: ["Tally only the trials that were wins", "Write down the first and last trials"], why: "Recording every trial keeps all the evidence; leaving trials out changes the result." },
  { scenario: "Your coin investigation runs 80 tosses.", right: "Record heads or tails for every toss", wrongs: ["Record a toss only if it lands heads", "Record the tosses you can remember"], why: "Every toss must be recorded, or the count of heads out of 80 is wrong." },
  { scenario: "Your counter bag investigation runs 60 draws.", right: "Tally each colour, then return the counter", wrongs: ["Tally each colour and keep the counter out", "Tally only the colours you were hoping for"], why: "Returning the counter keeps the chance the same each draw, and every draw is tallied." },
];
function planTask(prompt: string, cases: PlanCase[]): Gen {
  return fresh(() => {
    const item = pick(cases);
    const set = `plan-${randInt(1000, 9999)}`;
    return {
      kind: "chanceModelDebugger", prompt, scenario: item.scenario, briefLabel: "Investigation plan", checkLabel: "Lock in the plan",
      machines: shuffle([
        { id: `${set}-0`, detail: item.wrongs[0], fair: false },
        { id: `${set}-1`, detail: item.right, fair: true },
        { id: `${set}-2`, detail: item.wrongs[1], fair: false },
      ]).map((machine, index) => ({ ...machine, title: `Plan ${String.fromCharCode(65 + index)}` })),
      answerId: `${set}-1`,
      reason: item.why,
      feedback: { correct: `Yes. ${item.why}`, wrong: item.why },
    };
  });
}

// W3 L3 "Explain the Variation": two runs of the same tool give different counts; choose the explanation.
function variationTask(prompt: string): Gen {
  return fresh(() => {
    const f = pick(FRACTIONS.filter((item) => item.total <= 5 && item.winning < item.total));
    const trials = f.total * pick([8, 10, 12]);
    const expected = (trials * f.winning) / f.total;
    const a = expected - randInt(1, 3), b = expected + randInt(1, 3);
    const set = `idea-${randInt(1000, 9999)}`;
    return {
      kind: "chanceModelDebugger", prompt,
      scenario: `Two groups used the same ${f.winning}/${f.total} spinner for ${trials} spins. Group 1 got ${a} wins and Group 2 got ${b}.`,
      briefLabel: "Two runs", checkLabel: "Choose this idea",
      machines: shuffle([
        { id: `${set}-0`, detail: `Group 2's spinner must be broken`, fair: false },
        { id: `${set}-1`, detail: `Both fit: results vary around ${expected}`, fair: true },
        { id: `${set}-2`, detail: `Group 1 must have spun it wrongly`, fair: false },
      ]).map((machine, index) => ({ ...machine, title: `Idea ${String.fromCharCode(65 + index)}` })),
      answerId: `${set}-1`,
      reason: `${f.winning}/${f.total} of ${trials} spins is ${expected}. ${a} and ${b} are both close to ${expected}, so the difference is normal chance variation.`,
      feedback: {
        correct: `Yes. ${f.winning}/${f.total} of ${trials} spins is ${expected}, and both counts are close to it.`,
        wrong: `${f.winning}/${f.total} of ${trials} spins is ${expected}. ${a} and ${b} are both close to ${expected}, so the difference is normal chance variation.`,
      },
    };
  });
}

// W2 L3 "Build the Device": the target is a percentage only, so it is changed to a fraction first.
function percentForge(prompt: string, tool: "spinner" | "bag"): Gen {
  return fresh(() => {
    const total = pick([4, 5, 10] as const);
    const targetWinning = randInt(1, total - 1);
    let initialWinning = randInt(0, total);
    if (initialWinning === targetWinning) initialWinning = (initialWinning + 1) % (total + 1);
    const percent = (targetWinning / total) * 100, parts = tool === "bag" ? "counters" : "parts";
    const why = `${percent}% = ${percent}/100 = ${targetWinning}/${total}, so ${targetWinning} of the ${total} ${parts} win.`;
    return { kind: "chanceProbabilityForge", prompt, tool, targetWinning, total, initialWinning, targetLabel: "Build this chance", targetForm: "percent", feedback: { correct: `Yes. ${why}`, wrong: why } };
  });
}

const masterTrial = fresh(() => {
  const f = pick(FRACTIONS.filter((item) => item.total <= 10));
  const trials = pick([40, 50, 80, 100] as const);
  const expected = Math.round(trials * f.winning / f.total);
  const drawn = Math.max(0, Math.min(trials, expected + randInt(-Math.max(2, Math.round(trials * 0.08)), Math.max(2, Math.round(trials * 0.08)))));
  // Never exactly the expected count: the verdict is about a difference, so there must be one.
  const observed = drawn !== expected ? drawn : expected < trials ? expected + 1 : expected - 1;
  return { kind: "chanceMasterTrial", prompt: "Break Chanzia's probability shield in three moves.", targetWinning: f.winning, total: f.total, trials, observed, opponentName: "Master Chanzia", opponentImage: "/images/chanzia-master-cutout.png" };
});

// Each lesson gets its OWN generators with unique prompts, so lessons do not
// borrow each other's questions.
// W1 Probability Scales
const placeScale = scale("Open the portal at the matching probability.", "mixed");
const percentScale = scale("Calibrate the percentage portal.", "percent");
const decimalScale = scale("Calibrate the decimal portal.", "decimal");
const formMatch = makeFormMatch();
const estimateEvent = estimate("Estimate the chance shown on the tool, then open the closest portal.");
// W2 Calculate Probability
const countSpinner = forge("Set the winning sectors so the spinner shows the target probability.", "Spinner target", "spinner");
const countBag = forge("Set the winning counters so the bag shows the target probability.", "Bag target", "bag");
const countDie = forge("Choose the winning faces so the die shows the target probability.", "Die target", "die");
const completeWhole = complement("Complete the other side so both probabilities total one whole.");
const buildSpinner = percentForge("Change the percentage to a fraction, then build a spinner with that chance.", "spinner");
const buildBag = percentForge("Change the percentage to a fraction, then load the bag with that chance.", "bag");
// W3 Expected and Observed
const predictFrequency = simulation("Predict the count, then launch the experiment.", "predict");
const expectedObserved = simulation("Run the experiment and compare expected with observed.", "compare");
const explainVariation = variationTask("Two runs of the same spinner gave different results. Which idea explains it?");
// W4 Trial-Size Effect
const trialLadder = simulation("Climb the trial ladder, then find which run sat closest to the expected chance.", "convergence", [10, 50, 200], "closest");
const convergence = simulation("Chase the expected probability, then measure how far the biggest sample missed.", "convergence", [20, 100, 500], "gap");
const variationStorm = simulation("Ride the variation storm, then spot the run that swung the wildest.", "convergence", [10, 50, 300], "furthest");
// W5 Simulation Engineering — three distinct hands-on mechanics: pick the right
// device (visual compare), repair a faulty device (forge), then complete a
// device so every outcome is covered (complement / audit).
const chooseSimulator = modelCompare();
const fixSpinner = forge("Chanzia's spinner is faulty — set the winning sectors so it models the event.", "Model the event", "spinner", true);
const fixBag = forge("Repair the bag simulator so its winning share models the event.", "Model the event", "bag", true);
const fixDie = forge("Fix the die simulator so the winning faces model the event.", "Model the event", "die", true);
const auditComplete = complement("Audit the machine: add the missing outcomes so every result is covered and the chances total one whole.");
// W6 Master's Grand Trial
const planTool = planTask("Which tool models the event fairly?", PLAN_TOOLS);
const planTrials = planTask("How many trials should the plan use?", PLAN_TRIALS);
const planRecord = planTask("What should the plan record?", PLAN_RECORD);
const runInvestigation = simulation("Run the full investigation and track its evidence.", "convergence", [20, 100, 500]);
const masterVerdict = simulation("Read the shield's trials and lock the careful verdict.", "convergence", [30, 120, 400]);

const LESSONS: Record<string, LessonSpec> = {
  "1-1": { teaching: placeScale, activities: [placeScale, percentScale, decimalScale] },
  "1-2": { teaching: formMatch, activities: [formMatch, formMatch, formMatch] },
  "1-3": { teaching: estimateEvent, activities: [estimateEvent, estimateEvent, estimateEvent] },
  "2-1": { teaching: countSpinner, activities: [countSpinner, countBag, countDie] },
  "2-2": { teaching: completeWhole, activities: [completeWhole, completeWhole, completeWhole] },
  "2-3": { teaching: buildSpinner, activities: [buildSpinner, buildBag, buildSpinner] },
  "3-1": { teaching: predictFrequency, activities: [predictFrequency, predictFrequency, predictFrequency] },
  "3-2": { teaching: expectedObserved, activities: [expectedObserved, expectedObserved, expectedObserved] },
  "3-3": { teaching: explainVariation, activities: [explainVariation, explainVariation, explainVariation] },
  "4-1": { teaching: trialLadder, activities: [trialLadder, trialLadder, trialLadder] },
  "4-2": { teaching: convergence, activities: [convergence, convergence, convergence] },
  "4-3": { teaching: variationStorm, activities: [variationStorm, variationStorm, variationStorm] },
  "5-1": { teaching: chooseSimulator, activities: [chooseSimulator, chooseSimulator, chooseSimulator] },
  "5-2": { teaching: fixSpinner, activities: [fixSpinner, fixBag, fixDie] },
  "5-3": { teaching: auditComplete, activities: [auditComplete, auditComplete, auditComplete] },
  "6-1": { teaching: planTool, activities: [planTool, planTrials, planRecord] },
  "6-2": { teaching: runInvestigation, activities: [runInvestigation, runInvestigation, runInvestigation] },
  "6-3": { teaching: masterTrial, activities: [masterTrial, masterVerdict, masterVerdict] },
};

export function getChanceHollowLevel6TaskSet(lessonId: string): RealmLessonTaskSet | null {
  const match = /y6-chance-w(\d+)-l(\d+)/.exec(lessonId);
  if (!match) return null;
  const spec = LESSONS[`${Number(match[1])}-${Number(match[2])}`];
  if (!spec) return null;
  return { teaching: () => spec.teaching(), activities: spec.activities };
}
