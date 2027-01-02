import type { PracticeTask } from "@/data/activities/year1/practice-task";

// ── Measurelands · Level 6 · Week 7 — "Measurement Mastery" ───────────────────
// Choose the right strategy, then solve (no new concept). L1/L2 are Year 6 problems on the
// investigation card: choose area or perimeter, the right unit, a conversion or the smartest
// first step, then work out the answer. L3 is a bespoke multi-part investigation combining
// strands. Analyse → Choose → Solve.

type ToolTask = Extract<PracticeTask, { kind: "toolChoice" }>;
type InvestigationTask = Extract<PracticeTask, { kind: "investigation" }>;

export function randInt(n: number): number { return Math.floor(Math.random() * n); }
export function choose<T>(items: T[]): T { return items[randInt(items.length)]!; }
export function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) { const j = randInt(i + 1); [next[i], next[j]] = [next[j]!, next[i]!]; }
  return next;
}
function fmt12(min: number): string { const h24 = Math.floor(min / 60) % 24, m = ((min % 60) + 60) % 60, ap = h24 < 12 ? "am" : "pm"; let h = h24 % 12; if (h === 0) h = 12; return `${h}:${String(m).padStart(2, "0")} ${ap}`; }
function fmtDur(min: number): string { const h = Math.floor(min / 60), m = min % 60; if (h && m) return `${h} h ${m} min`; if (h) return `${h} h`; return `${m} min`; }

// ── L1/L2 Year 6 problems: choose the maths, then solve it ──────────────────────
// Each task is two parts on the investigation card: first the strategy (or unit, or first step),
// then the answer. Every answer choice carries the same unit, so the unit never gives it away; the
// wrong values are what the other strategy, or a common slip, would give.

/** The answer and the first two different wrong values from the list. */
const distinctValues = (answer: number, wrongs: number[]) => [answer, ...wrongs.filter((v, i) => v !== answer && wrongs.indexOf(v) === i)].slice(0, 3);

const two = (title: string, emoji: string, badge: string, facts: string[], first: { q: string; strategy: string; options: string[]; answer: string }, solve: { q: string; strategy: string; options: string[]; answer: string }, why: string): InvestigationTask => ({
  kind: "investigation", title, emoji, badgeLabel: badge, prompt: title, facts,
  parts: [{ ...first, options: shuffle(first.options) }, { ...solve, options: shuffle(solve.options) }],
  feedback: { correct: "Solved — right maths, right answer.", wrong: why },
});

/** A weekly quiz gives no help, so its card badge names no method ("Convert, Then Solve" answers "What should you do first?"). */
export const quizBadge = (task: InvestigationTask): InvestigationTask => ({ ...task, badgeLabel: "Investigation" });

/** Lesson 1: area or perimeter of a rectangle, chosen from the story, then worked out. */
export function areaOrPerimeterSolve(): InvestigationTask {
  const L = choose([6, 8, 9, 12, 15]), W = choose([3, 4, 5, 7]), area = L * W, per = 2 * (L + W);
  const job = choose([
    { title: "Fence the Veggie Patch", emoji: "🥕", need: "Perimeter", what: "How much fencing goes all the way around?", unit: "m" },
    { title: "Turf the Backyard", emoji: "🌱", need: "Area", what: "How much turf covers the whole yard?", unit: "m²" },
    { title: "Edge the Pool", emoji: "🏊", need: "Perimeter", what: "How long is the edging that goes around the pool?", unit: "m" },
    { title: "Carpet the Library", emoji: "📚", need: "Area", what: "How much carpet covers the library floor?", unit: "m²" },
  ]);
  const answer = job.need === "Area" ? area : per;
  const other = job.need === "Area" ? per : area;
  return two(job.title, job.emoji, "Choose, Then Solve", [`The space is a rectangle ${L} m long and ${W} m wide.`],
    { q: "What do you need to work out?", strategy: "Plan", options: ["Area", "Perimeter", "Length of one side"], answer: job.need },
    { q: job.what, strategy: job.need, options: distinctValues(answer, [other, L + W, answer + 4]).map((v) => `${v} ${job.unit}`), answer: `${answer} ${job.unit}` },
    job.need === "Area" ? `Covering a surface is area: ${L} × ${W} = ${area} m².` : `Going around the edge is perimeter: ${L} + ${W} + ${L} + ${W} = ${per} m.`);
}

/** Lesson 1: two measurements in different units; convert first, then solve. */
export const CONVERT_SOLVE_COUNT = 3;
export function convertThenSolve(jobIndex?: number): InvestigationTask {
  const jobs = [
    { title: "Cut the Ribbon", emoji: "🎀", fact: (n: number, k: number) => `A ribbon is ${n / 100} m long. Each bow needs ${k} cm.`, total: [150, 200, 240, 300], piece: [20, 25, 30, 50], from: "m", to: "cm", f: 100, ask: "How many bows can be made?", unit: "bows" },
    { title: "Fill the Cups", emoji: "🥤", fact: (n: number, k: number) => `A jug holds ${n / 1000} L. Each cup holds ${k} mL.`, total: [1500, 2000, 3000], piece: [250, 300, 500], from: "L", to: "mL", f: 1000, ask: "How many cups can be filled?", unit: "cups" },
    { title: "Pack the Flour", emoji: "🧁", fact: (n: number, k: number) => `A sack holds ${n / 1000} kg of flour. Each bag holds ${k} g.`, total: [2000, 3000, 4000], piece: [250, 500], from: "kg", to: "g", f: 1000, ask: "How many bags can be filled?", unit: "bags" },
  ];
  const job = jobIndex === undefined ? choose(jobs) : jobs[jobIndex % jobs.length]!;
  let total = choose(job.total), piece = choose(job.piece), guard = 0;
  while (total % piece !== 0 && guard < 30) { total = choose(job.total); piece = choose(job.piece); guard += 1; }
  if (total % piece !== 0) { total = job.total[0]!; piece = job.piece.find((k) => job.total[0]! % k === 0) ?? job.piece[0]!; }
  // Wrong values: ten times too many (a power-of-10 slip in the conversion) and two out.
  const answer = total / piece, near = answer + (answer > 2 ? -2 : 2);
  return two(job.title, job.emoji, "Convert, Then Solve", [job.fact(total, piece)],
    { q: "What should you do first?", strategy: "Plan", options: [`Change ${job.from} to ${job.to}`, `Add the two numbers`, `Divide ${piece} by ${total / job.f}`], answer: `Change ${job.from} to ${job.to}` },
    { q: job.ask, strategy: "Convert", options: [`${answer} ${job.unit}`, `${answer * 10} ${job.unit}`, `${near} ${job.unit}`], answer: `${answer} ${job.unit}` },
    `${total / job.f} ${job.from} = ${total} ${job.to}, then ${total} ÷ ${piece} = ${answer}.`);
}

/** Lesson 1: Professor Gauge used the wrong maths; name the mistake. */
export function gaugeStrategy(fence = randInt(2) === 0): ToolTask {
  const L = choose([8, 9, 12]), W = choose([4, 5, 6]), area = L * W, per = 2 * (L + W);
  const label = fence ? `${area} m of fence` : `${per} m² of turf`;
  const right = fence ? "He found the area, not the perimeter" : "He found the perimeter, not the area";
  return {
    kind: "toolChoice", scene: "whyBad", wrongTool: { label, iconKey: fence ? "m-perimeter" : "m-area" },
    // Every choice names a real slip, so none is ruled out by "What went wrong?".
    reasonOptions: shuffle([right, fence ? "He added only two of the sides" : "He multiplied the wrong two sides", "He forgot to change the units"]),
    correctReason: right,
    prompt: `${fence ? "A fence goes around" : "Turf covers"} a ${L} m × ${W} m yard. Professor Gauge says ${label}. What went wrong?`,
    speakText: `Professor Gauge says ${label}. What went wrong?`,
    badgeLabel: "Professor Gauge's Choice",
    feedback: { correct: "Right — he used the wrong maths.", wrong: fence ? `Fencing goes around: ${L} + ${W} + ${L} + ${W} = ${per} m.` : `Turf covers the surface: ${L} × ${W} = ${area} m².` },
  };
}

/** Lesson 1 (and its quiz): Professor Gauge forgot to change to one unit first. */
// Each Gauge's-division job has its own picture of what is measured: a length, a liquid or a mass.
const GAUGE_CONVERT_JOBS = [
  { total: 2, big: "m", small: "cm", f: 100, piece: 25, thing: "bows from a 2 m ribbon, each 25 cm", icon: "m-tape" },
  { total: 3, big: "L", small: "mL", f: 1000, piece: 250, thing: "cups from a 3 L jug, each 250 mL", icon: "m-capacity" },
  { total: 4, big: "kg", small: "g", f: 1000, piece: 500, thing: "bags from a 4 kg sack, each 500 g", icon: "m-mass" },
  { total: 1.5, big: "m", small: "cm", f: 100, piece: 30, thing: "pieces from a 1.5 m plank, each 30 cm", icon: "m-tape" },
] as const;
export const GAUGE_CONVERT_COUNT = GAUGE_CONVERT_JOBS.length;

export function gaugeConvert(jobIndex = randInt(GAUGE_CONVERT_JOBS.length)): ToolTask {
  const job = GAUGE_CONVERT_JOBS[jobIndex % GAUGE_CONVERT_JOBS.length]!;
  const count = (job.total * job.f) / job.piece;
  const right = "He forgot to change to one unit first";
  return {
    // Gauge divides the right way round (total ÷ piece) but with mixed units, so forgetting to convert is his only slip.
    kind: "toolChoice", scene: "whyBad", wrongTool: { label: `${job.total} ÷ ${job.piece}`, iconKey: job.icon },
    reasonOptions: shuffle([right, "He should have added the two numbers", "He divided the wrong way round"]),
    correctReason: right,
    prompt: `How many ${job.thing}? Professor Gauge worked out ${job.total} ÷ ${job.piece}. What went wrong?`,
    speakText: `Professor Gauge worked out ${job.total} divided by ${job.piece}. What went wrong?`,
    badgeLabel: "Professor Gauge's Choice",
    feedback: { correct: "Right — the units must match before you divide.", wrong: `${job.total} ${job.big} = ${job.total * job.f} ${job.small}, then ${job.total * job.f} ÷ ${job.piece} = ${count}.` },
  };
}

/**
 * Professor Gauge's number is right but its unit is wrong (Lesson 2 and its quiz). Each job is its own
 * scenario, and its picture shows the unit Gauge wrote, so it matches the card without naming the fix.
 */
// Every choice has the same form and names a unit ("His answer should be an area, in m²"), so only
// knowing what is being measured decides it; Gauge's own unit is never a choice.
const should = (quantity: string, unit: string) => `His answer should be ${quantity}, in ${unit}`;
const GAUGE_UNIT_JOBS: ReadonlyArray<(a: number, b: number) => { label: string; icon: string; story: string; right: string; wrongs: [string, string]; fix: string }> = [
  (a, b) => ({ label: `${a * b} m`, icon: "m-tape", story: `A rug is ${a} m long and ${b} m wide. Professor Gauge says it covers ${a * b} m of floor.`, right: should("an area", "m²"), wrongs: [should("a volume", "m³"), should("a capacity", "L")], fix: `Floor covered is an area: ${a} × ${b} = ${a * b} m².` }),
  (a, b) => ({ label: `${2 * (a + b)} m²`, icon: "m-area", story: `A track is ${a} m long and ${b} m wide. Professor Gauge says one lap is ${2 * (a + b)} m².`, right: should("a length", "m"), wrongs: [should("a volume", "m³"), should("a mass", "kg")], fix: `A lap is a distance around: ${a} + ${b} + ${a} + ${b} = ${2 * (a + b)} m.` }),
  (a, b) => ({ label: `${a * b} m`, icon: "m-tape", story: `${a} buckets each pour ${b} L into a tank. Professor Gauge says the tank holds ${a * b} m of water.`, right: should("a capacity", "L"), wrongs: [should("a mass", "kg"), should("an area", "m²")], fix: `Water poured in is a capacity: ${a} × ${b} = ${a * b} L.` }),
  (a, b) => ({ label: `${a * b} L`, icon: "m-capacity", story: `${a} boxes each weigh ${b} kg. Professor Gauge says the boxes weigh ${a * b} L altogether.`, right: should("a mass", "kg"), wrongs: [should("a length", "m"), should("an area", "m²")], fix: `Weight is a mass: ${a} × ${b} = ${a * b} kg altogether.` }),
  (a, b) => ({ label: `${a * b} km`, icon: "m-tape", story: `A bus trip has ${a} legs, each ${b} minutes long. Professor Gauge says the trip takes ${a * b} km.`, right: should("a time", "minutes"), wrongs: [should("a length", "m"), should("a mass", "kg")], fix: `How long a trip takes is a time: ${a} × ${b} = ${a * b} minutes.` }),
];
export const GAUGE_UNIT_COUNT = GAUGE_UNIT_JOBS.length;

export function gaugeUnit(jobIndex = randInt(GAUGE_UNIT_JOBS.length)): ToolTask {
  let a = choose([6, 8, 9, 12]), b = choose([3, 4, 5]);
  // A 6 m × 3 m track has an area and a perimeter of 18, which would blur what went wrong.
  while (a * b === 2 * (a + b)) { a = choose([6, 8, 9, 12]); b = choose([3, 4, 5]); }
  const job = GAUGE_UNIT_JOBS[jobIndex % GAUGE_UNIT_JOBS.length]!(a, b);
  return {
    kind: "toolChoice", scene: "whyBad", wrongTool: { label: job.label, iconKey: job.icon },
    reasonOptions: shuffle([job.right, ...job.wrongs]),
    correctReason: job.right,
    prompt: `${job.story} What went wrong?`,
    speakText: `${job.story} What went wrong?`,
    badgeLabel: "Professor Gauge's Choice",
    feedback: { correct: "Right — the number is right but the unit is wrong.", wrong: job.fix },
  };
}

/** Lesson 2: choose the unit the answer should be in, then solve. */
export function unitThenSolve(): InvestigationTask {
  const job = choose([
    { title: "The Class Rug", emoji: "🟫", fact: (a: number, b: number) => `A rug is ${a} m long and ${b} m wide.`, ask: "How much floor does the rug cover?", unit: "m²", units: ["m²", "m", "kg"], calc: (a: number, b: number) => a * b, wrong: (a: number, b: number) => 2 * (a + b), why: (a: number, b: number) => `A surface is measured in square metres: ${a} × ${b} = ${a * b} m².` },
    { title: "The Running Track", emoji: "🏃", fact: (a: number, b: number) => `A track is ${a} m long and ${b} m wide. You run once around the edge.`, ask: "How far do you run?", unit: "m", units: ["m", "m²", "L"], calc: (a: number, b: number) => 2 * (a + b), wrong: (a: number, b: number) => a * b, why: (a: number, b: number) => `A distance is in metres: ${a} + ${b} + ${a} + ${b} = ${2 * (a + b)} m.` },
    { title: "The Fish Tank", emoji: "🐠", fact: (a: number, b: number) => `${a} buckets each pour ${b} L into a tank.`, ask: "How much water is in the tank?", unit: "L", units: ["L", "kg", "m²"], calc: (a: number, b: number) => a * b, wrong: (a: number, b: number) => a + b, why: (a: number, b: number) => `Water is a capacity, in litres: ${a} × ${b} = ${a * b} L.` },
  ]);
  let a = choose([6, 8, 9, 12]), b = choose([3, 4, 5]);
  while (a * b === 2 * (a + b)) { a = choose([6, 8, 9, 12]); b = choose([3, 4, 5]); }
  const answer = job.calc(a, b), other = job.wrong(a, b);
  return two(job.title, job.emoji, "Right Unit, Right Answer", [job.fact(a, b)],
    { q: "Which unit should the answer be in?", strategy: "Plan", options: job.units, answer: job.unit },
    { q: job.ask, strategy: job.unit === "m²" ? "Area" : job.unit === "m" ? "Perimeter" : "Capacity", options: distinctValues(answer, [other, a + b, answer + 2]).map((v) => `${v} ${job.unit}`), answer: `${answer} ${job.unit}` },
    job.why(a, b));
}

/** Lesson 2: the smartest first step for a two-step problem, then the answer. */
export function efficientSolve(): InvestigationTask {
  const job = choose([
    () => { const side = choose([7, 9, 12, 15]); return { title: "The Square Garden", emoji: "🌻", facts: [`A square garden has sides of ${side} m.`], first: ["4 × the side", "Add the side 4 times one by one", "Measure each side again"], best: "4 × the side", ask: "How much edging goes around it?", strat: "Perimeter", ans: `${4 * side} m`, wrongs: [`${side * side} m`, `${2 * side} m`], why: `A square has 4 equal sides: 4 × ${side} = ${4 * side} m.` }; },
    () => { const known = choose([35, 50, 65, 110, 125]); return { title: "The Ramp Angle", emoji: "🛹", facts: [`A ramp meets the flat ground on a straight line. One angle is ${known}°.`], first: ["Subtract from 180°", "Measure it with a protractor", "Subtract from 360°"], best: "Subtract from 180°", ask: "What is the other angle on the line?", strat: "Angle", ans: `${180 - known}°`, wrongs: [`${360 - known}°`, `${known}°`], why: `Angles on a straight line add to 180°: 180 − ${known} = ${180 - known}°.` }; },
    () => { const L = choose([12, 15, 20]), W = choose([8, 10]); return { title: "The Hall Floor", emoji: "🏫", facts: [`A hall floor is ${L} m by ${W} m.`], first: ["Length × width", "Count every floor tile", "Add the length and width"], best: "Length × width", ask: "What is the area of the floor?", strat: "Area", ans: `${L * W} m²`, wrongs: [`${2 * (L + W)} m²`, `${L + W} m²`], why: `Length × width: ${L} × ${W} = ${L * W} m².` }; },
  ])();
  return two(job.title, job.emoji, "Most Efficient Method", job.facts,
    { q: "What is the smartest first step?", strategy: "Plan", options: job.first, answer: job.best },
    { q: job.ask, strategy: job.strat, options: [job.ans, ...job.wrongs], answer: job.ans },
    job.why);
}

/**
 * A many-part investigation's review line names the maths and the answer for each part ("Area: 84 m². Perimeter:
 * 40 m. Convert: 3000 m."), never only "Choose the right maths for each part." (LATER-043).
 */
function withPartReasons(task: InvestigationTask & { parts: NonNullable<InvestigationTask["parts"]>; feedback: { correct: string } }): InvestigationTask {
  return { ...task, feedback: { correct: task.feedback.correct, wrong: `${task.parts.map((part) => `${part.strategy}: ${part.answer}`).join(". ")}.` } };
}

// ── L3 bespoke investigations ─────────────────────────────────────────────────
// Area choices are all in m² (the wrong ones are the perimeter and the two sides
// added), so the unit never gives the answer away.
export function playgroundInvestigation(): InvestigationTask {
  const L = choose([10, 12, 14]), W = choose([6, 8]), area = L * W, per = 2 * (L + W);
  const pathKm = choose([2, 3]), pathM = pathKm * 1000;
  return withPartReasons({
    kind: "investigation", title: "Design the Community Playground", emoji: "🛝", badgeLabel: "Master Engineer Challenge",
    prompt: "Design the community playground.",
    facts: [`Play area: ${L} m × ${W} m rectangle`, `Walking path: ${pathKm} km`, "The play area needs a fence and soft-fall surface."],
    parts: [
      { q: "How much soft-fall covers the play area?", strategy: "Area", options: shuffle([`${area} m²`, `${per} m²`, `${L + W} m²`]), answer: `${area} m²` },
      { q: "How much fencing goes around the play area?", strategy: "Perimeter", options: shuffle([`${per} m`, `${area} m`, `${L} m`]), answer: `${per} m` },
      { q: `How many metres long is the ${pathKm} km walking path?`, strategy: "Convert", options: shuffle([`${pathM} m`, `${pathKm * 100} m`, `${pathKm * 10} m`]), answer: `${pathM} m` },
    ],
    feedback: { correct: "Playground designed!", wrong: "" },
  });
}
export function campInvestigation(): InvestigationTask {
  const dep = 8 * 60 + choose([0, 30]), travel = choose([90, 120, 150]), arr = dep + travel;
  // Water is shared by a tent group (15–20 L), not carried by one student.
  const bottles = choose([3, 4]), litres = bottles * 5, km = choose([3, 4, 5]), m = km * 1000;
  return withPartReasons({
    kind: "investigation", title: "Plan the School Camp", emoji: "🏕️", badgeLabel: "Master Engineer Challenge",
    prompt: "Plan the school camp.",
    facts: [`Bus departs ${fmt12(dep)}, travels ${fmtDur(travel)}`, `Each tent group: ${bottles} water containers of 5 L`, `Bushwalk: ${km} km`],
    parts: [
      { q: "What time does the bus arrive at camp?", strategy: "Time", options: shuffle([fmt12(arr), fmt12(arr + 30), fmt12(dep + 60)]), answer: fmt12(arr) },
      { q: "How many litres of water does each tent group get?", strategy: "Capacity", options: shuffle([`${litres} L`, `${bottles + 5} L`, `${litres * 2} L`]), answer: `${litres} L` },
      { q: `The bushwalk is ${km} km. How many metres is that?`, strategy: "Convert", options: shuffle([`${m} m`, `${km * 100} m`, `${km * 10} m`]), answer: `${m} m` }, // ×100 and ×10 slips; m ÷ 10 was the same as km × 100
    ],
    feedback: { correct: "Camp planned!", wrong: "" },
  });
}
export function towerInvestigation(): InvestigationTask {
  const base = choose([5, 6]), barea = base * base, known = choose([120, 130, 140]), missing = 180 - known;
  return withPartReasons({
    kind: "investigation", title: "Build the Observation Tower", emoji: "🗼", badgeLabel: "Master Engineer Challenge",
    prompt: "Build the observation tower.",
    facts: [`Square base: ${base} m × ${base} m`, `A support brace and the deck meet on a straight line; one angle is ${known}°`, "The square base needs a border on all four sides."],
    parts: [
      // Each part's choices share one unit (as the playground's do), so the unit never gives the answer away.
      { q: "What is the area of the square base?", strategy: "Area", options: shuffle([`${barea} m²`, `${base * 4} m²`, `${base * 2} m²`]), answer: `${barea} m²` },
      { q: "What is the missing angle of the brace?", strategy: "Angle", options: shuffle([`${missing}°`, `${360 - known}°`, `${known}°`]), answer: `${missing}°` },
      { q: "How much border goes around the square base?", strategy: "Perimeter", options: shuffle([`${base * 4} m`, `${barea} m`, `${base * 2} m`]), answer: `${base * 4} m` },
    ],
    feedback: { correct: "Tower complete — you're a Master of Measurelands!", wrong: "" },
  });
}
// The School Garden and Sports Day also mix strands, so Lesson 3 and its quiz have five different
// investigations and the quiz never repeats one.
export function gardenInvestigation(): InvestigationTask {
  const [L, W] = choose([[4, 2], [4, 3], [5, 2], [5, 3], [7, 2], [7, 3]] as const), area = L * W, per = 2 * (L + W);
  const can = choose([8, 9, 10]), fills = choose([3, 4]), litres = can * fills, hose = choose([12, 15, 20]);
  return withPartReasons({
    kind: "investigation", title: "Plan the School Garden", emoji: "🌿", badgeLabel: "Master Engineer Challenge",
    prompt: "Plan the school garden.",
    facts: [`Garden bed: ${L} m × ${W} m rectangle`, `Watering can: ${can} L, filled ${fills} times a week`, `Hose: ${hose} m long`],
    parts: [
      { q: "How much mulch covers the garden bed?", strategy: "Area", options: shuffle([`${area} m²`, `${per} m²`, `${L + W} m²`]), answer: `${area} m²` },
      { q: "How many litres of water does the bed get each week?", strategy: "Capacity", options: shuffle([`${litres} L`, `${can + fills} L`, `${litres + can} L`]), answer: `${litres} L` },
      { q: `The hose is ${hose} m long. How many centimetres is that?`, strategy: "Convert", options: shuffle([`${hose * 100} cm`, `${hose * 10} cm`, `${hose * 1000} cm`]), answer: `${hose * 100} cm` },
    ],
    feedback: { correct: "Garden planned!", wrong: "" },
  });
}
export function sportsInvestigation(): InvestigationTask {
  const start = 9 * 60 + choose([0, 30]), dur = choose([150, 180, 210]), end = start + dur;
  const laps = choose([5, 10]), km = (laps * 400) / 1000;
  const bottles = choose([4, 6]), ml = 500, litres = (bottles * ml) / 1000;
  return withPartReasons({
    kind: "investigation", title: "Run the Sports Day", emoji: "🏅", badgeLabel: "Master Engineer Challenge",
    prompt: "Run the sports day.",
    facts: [`Races start at ${fmt12(start)} and run for ${fmtDur(dur)}`, `The track is 400 m around; the long run is ${laps} laps`, `Each team gets ${bottles} drink bottles of ${ml} mL`],
    parts: [
      { q: "What time do the races finish?", strategy: "Time", options: shuffle([fmt12(end), fmt12(end + 30), fmt12(start + 60)]), answer: fmt12(end) },
      { q: "How many kilometres is the long run?", strategy: "Convert", options: shuffle([`${km} km`, `${km * 10} km`, `${laps} km`]), answer: `${km} km` },
      { q: "How many litres of drink does each team get?", strategy: "Capacity", options: shuffle([`${litres} L`, `${litres * 10} L`, `${bottles} L`]), answer: `${litres} L` },
    ],
    feedback: { correct: "Sports day ready!", wrong: "" },
  });
}
