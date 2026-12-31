import type { PracticeTask } from "@/data/activities/year1/practice-task";

// ── Measurelands · Level 6 · Week 6 — "Angle Reasoning" (AC9M6M04; foundation for Year 7 AC9M7SP03) ──
// Find unknown angles using angles on a straight line (180°), around a point (360°)
// and vertically opposite angles where two lines cross (Lesson 3). Reason first; the
// protractor is a check tool. Whole-number angles.

type AngleTask = Extract<PracticeTask, { kind: "angleReason" }>;
type Sector = { deg: number; label: string; unknown?: boolean };

export function randInt(n: number): number { return Math.floor(Math.random() * n); }
export function choose<T>(items: T[]): T { return items[randInt(items.length)]!; }
export function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) { const j = randInt(i + 1); [next[i], next[j]] = [next[j]!, next[i]!]; }
  return next;
}
// A "nice" angle: a multiple of 5 between lo and hi (inclusive, both multiples of 5).
function nice(lo: number, hi: number): number { return lo + randInt((hi - lo) / 5 + 1) * 5; }

const LINE_CTX = [
  { label: "ramp angle", emoji: "🛹" }, { label: "roof pitch", emoji: "🏠" },
  { label: "road junction", emoji: "🛣️" }, { label: "bridge support", emoji: "🌉" },
];
const POINT_CTX = [
  { label: "crane hub", emoji: "🏗️" }, { label: "wheel spokes", emoji: "☸️" },
  { label: "roundabout", emoji: "🔄" }, { label: "tower base", emoji: "🗼" },
];

// Build sectors (knowns + one unknown), placed in a random order around the figure.
function makeSectors(knowns: number[], missing: number): Sector[] {
  const list: Sector[] = knowns.map((k) => ({ deg: k, label: `${k}°` }));
  list.push({ deg: missing, label: "?", unknown: true });
  return shuffle(list);
}

function genLine(): { knowns: number[]; missing: number } {
  if (randInt(3) === 0) {
    const a = nice(35, 85), b = nice(30, Math.max(30, 150 - a - 20));
    if (a + b <= 155) return { knowns: [a, b], missing: 180 - a - b };
  }
  const a = nice(35, 150);
  return { knowns: [a], missing: 180 - a };
}
function genPoint(): { knowns: number[]; missing: number } {
  let knowns: number[] = [], missing = 0, guard = 0;
  do {
    const n = choose([2, 3]);
    knowns = Array.from({ length: n }, () => nice(50, 130));
    missing = 360 - knowns.reduce((s, k) => s + k, 0);
    guard += 1;
  } while ((missing < 40 || missing > 200) && guard < 40);
  if (missing < 40 || missing > 200) { knowns = [130, 90]; missing = 140; }
  return { knowns, missing };
}

// Two straight lines crossing: the four angles are a, 180 − a, a, 180 − a going round. One is named,
// one is asked for; the asked one is either opposite the named one (equal) or next to it (they make 180°).
function genCross(): { sectors: Sector[]; answer: number; opposite: boolean; known: number } {
  let known = nice(35, 145);
  if (known === 90) known = 70;
  const opposite = randInt(2) === 0;
  const answer = opposite ? known : 180 - known;
  const sectors: Sector[] = [
    { deg: known, label: `${known}°` },
    { deg: 180 - known, label: opposite ? "" : "?", unknown: !opposite || undefined },
    { deg: known, label: opposite ? "?" : "", unknown: opposite || undefined },
    { deg: 180 - known, label: "" },
  ].map((sector) => (sector.unknown ? sector : { deg: sector.deg, label: sector.label }));
  return { sectors, answer, opposite, known };
}
const crossWhy = (g: { answer: number; opposite: boolean; known: number }) =>
  g.opposite ? `Vertically opposite angles are equal, so the missing angle is ${g.answer}°.` : `The two angles side by side make a straight line: 180 − ${g.known} = ${g.answer}°.`;

function crossFind(context?: { label: string; emoji: string }): AngleTask {
  const g = genCross();
  return {
    kind: "angleReason", scene: "cross", diagram: { type: "cross", sectors: g.sectors },
    answerDeg: g.answer, total: 360, allowCheck: false, context: context?.label, emoji: context?.emoji,
    prompt: "Two straight lines cross. What is the missing angle?",
    speakText: "Two straight lines cross. One angle is shown. What is the missing angle?",
    badgeLabel: "Crossing Lines",
    feedback: { correct: `Yes — ${crossWhy(g)}`, wrong: crossWhy(g) },
  };
}
function crossWhich(): AngleTask {
  const g = genCross();
  // The cross's other angle size is the tempting wrong choice; 90° is never used, so it never equals the answer.
  const near = g.answer + (g.answer + 10 === 180 - g.answer ? 20 : 10);
  const opts = shuffle([g.answer, 180 - g.answer, near]);
  return {
    kind: "angleReason", scene: "cross", diagram: { type: "cross", sectors: g.sectors },
    // answerDeg as well, so the wrong sheet's Correct answer box shows it (a cross is not a "which" scene).
    options: opts, correctNumber: g.answer, answerDeg: g.answer, total: 360,
    prompt: "Two straight lines cross. What is the missing angle?",
    speakText: "Two straight lines cross. What is the missing angle?",
    badgeLabel: "Crossing Lines",
    feedback: { correct: `Yes — ${crossWhy(g)}`, wrong: crossWhy(g) },
  };
}
function crossMistake(): AngleTask {
  const g = genCross();
  const wrong = g.opposite ? 180 - g.answer : g.known;
  return {
    kind: "angleReason", scene: "mistake", diagram: { type: "cross", sectors: g.sectors },
    statement: `Gauge says the missing angle is ${wrong}°.`,
    reasonOptions: shuffle(g.opposite
      ? ["Vertically opposite angles are equal", "Gauge's answer is right after all", "You must measure to know for sure"]
      : ["Angles beside each other make 180°", "Gauge's answer is right after all", "You must measure to know for sure"]),
    correctReason: g.opposite ? "Vertically opposite angles are equal" : "Angles beside each other make 180°",
    total: 360,
    prompt: "What is wrong with Professor Gauge's answer?",
    speakText: `Gauge says the missing angle is ${wrong} degrees. What is wrong with that?`,
    badgeLabel: "Professor Gauge's Mistake",
    feedback: { correct: `Right — ${crossWhy(g)}`, wrong: crossWhy(g) },
  };
}

// ── Intro ─────────────────────────────────────────────────────────────────────
export function introTask(): AngleTask {
  return {
    kind: "angleReason", scene: "intro",
    prompt: "Reason it out — don't always measure.",
    speakText: "Engineers don't always measure. If you know the total and all but one angle, you can reason out the last one. A straight line is 180 degrees; around a point is 360 degrees.",
    badgeLabel: "Meazurex Mission",
    feedback: { correct: "Let's reason!", wrong: "Let's reason!" },
  };
}

// ── Find (keypad) ─────────────────────────────────────────────────────────────
function findTask(type: "line" | "point", context?: { label: string; emoji: string }): AngleTask {
  const g = type === "line" ? genLine() : genPoint();
  const total = type === "line" ? 180 : 360;
  return {
    kind: "angleReason", scene: "find", diagram: { type, sectors: makeSectors(g.knowns, g.missing) },
    answerDeg: g.missing, total, allowCheck: g.missing <= 180, context: context?.label, emoji: context?.emoji,
    prompt: "What is the missing angle?",
    speakText: `The angles ${type === "line" ? "on this straight line add to 180" : "around this point add to 360"} degrees. What is the missing angle?`,
    badgeLabel: "Find the Missing Angle",
    feedback: { correct: `Yes — ${total} − ${total - g.missing} = ${g.missing}°.`, wrong: `Subtract from ${total}°: the missing angle is ${g.missing}°.` },
  };
}
export function lineFind(): AngleTask { return findTask("line"); }
export function pointFind(): AngleTask { return findTask("point"); }
const CROSS_CTX = [{ label: "scissors", emoji: "✂️" }, { label: "crossing roads", emoji: "🛣️" }, { label: "kite frame", emoji: "🪁" }];
export type AngleDiagramType = "line" | "point" | "cross";
export function investigateTask(type: AngleDiagramType = choose(["line", "point", "cross"] as const)): AngleTask {
  return type === "cross" ? crossFind(choose(CROSS_CTX)) : findTask(type, choose(type === "line" ? LINE_CTX : POINT_CTX));
}

// ── Which is correct (MCQ) ────────────────────────────────────────────────────
function whichTask(type: "line" | "point"): AngleTask {
  const g = type === "line" ? genLine() : genPoint();
  const total = type === "line" ? 180 : 360, other = type === "line" ? 360 : 180;
  const knownSum = g.knowns.reduce((s, k) => s + k, 0);
  const cands = [other - knownSum, g.missing + 10, g.missing - 10, g.missing + 20];
  const opts = [g.missing];
  for (const c of shuffle(cands)) { if (opts.length < 3 && c > 0 && !opts.includes(c)) opts.push(c); }
  while (opts.length < 3) opts.push(g.missing + opts.length * 5);
  return {
    kind: "angleReason", scene: "which", diagram: { type, sectors: makeSectors(g.knowns, g.missing) },
    options: shuffle(opts), correctNumber: g.missing, total,
    prompt: "What is the missing angle?",
    speakText: `What is the missing angle? Remember the total is ${total} degrees.`,
    badgeLabel: "Find the Missing Angle",
    feedback: { correct: `Yes — ${g.missing}°.`, wrong: `Subtract from ${total}°: it's ${g.missing}°.` },
  };
}
export function lineWhich(): AngleTask { return whichTask("line"); }
export function pointWhich(): AngleTask { return whichTask("point"); }
export function anyWhich(type: AngleDiagramType = choose(["line", "point", "cross"] as const)): AngleTask { return type === "cross" ? crossWhich() : whichTask(type); }

// ── Spot the mistake ──────────────────────────────────────────────────────────
function mistakeTask(type: "line" | "point"): AngleTask {
  const g = type === "line" ? genLine() : genPoint();
  const total = type === "line" ? 180 : 360;
  const wrong = Math.max(10, g.missing + choose([-30, -20, 20, 30]));
  return {
    kind: "angleReason", scene: "mistake", diagram: { type, sectors: makeSectors(g.knowns, g.missing) },
    statement: `Gauge says the missing angle is ${wrong}°.`,
    reasonOptions: shuffle([`The angles don't add to ${total}°`, "His angles add up correctly", "You must measure to know for sure"]),
    correctReason: `The angles don't add to ${total}°`,
    total,
    prompt: "What is wrong with Professor Gauge's answer?",
    speakText: `Gauge says the missing angle is ${wrong} degrees. What is wrong with that? The angles must add to ${total} degrees.`,
    badgeLabel: "Professor Gauge's Mistake",
    feedback: { correct: `Right — they must total ${total}°, so it's ${g.missing}°.`, wrong: `Add them up: they must make ${total}°, so the answer is ${g.missing}°.` },
  };
}
export function lineMistake(): AngleTask { return mistakeTask("line"); }
export function pointMistake(): AngleTask { return mistakeTask("point"); }
export function anyMistake(type: AngleDiagramType = choose(["line", "point", "cross"] as const)): AngleTask { return type === "cross" ? crossMistake() : mistakeTask(type); }
