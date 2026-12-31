import type { PracticeTask } from "@/data/activities/year1/practice-task";

// ── Measurelands · Level 5 · Week 7 — shared helpers (Angle Masters) ──────────
// AC9M5M04: estimate, measure and construct angles with a protractor. Whole
// degrees, 0-180, no reflex. Reuses MeasurelandsAngle + the new protractor.

export function randInt(n: number): number {
  return Math.floor(Math.random() * n);
}
export function choose<T>(items: T[]): T {
  return items[randInt(items.length)]!;
}
export function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = randInt(i + 1);
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

type ProtractorTask = Extract<PracticeTask, { kind: "protractor" }>;

export const CONTEXTS = [
  { label: "bridge truss", emoji: "🌉" },
  { label: "crane arm", emoji: "🏗️" },
  { label: "roof pitch", emoji: "🏠" },
  { label: "road junction", emoji: "🛣️" },
  { label: "skate ramp", emoji: "🛹" },
  { label: "ladder lean", emoji: "🪜" },
];

// Angles that read cleanly on a protractor (avoid ~90 so the opposite-scale trap
// stays distinct from the correct answer).
const READ_ANGLES = [30, 40, 45, 50, 55, 60, 65, 70, 110, 115, 120, 125, 130, 135, 140, 150];
const EST_ANGLES = [30, 35, 40, 45, 55, 60, 70, 75, 80, 100, 110, 120, 130, 135, 145, 150, 160];
const BUILD_ANGLES = [30, 45, 60, 75, 120, 135, 150];

function spreadOptions(correct: number, minGap = 25): number[] {
  const opts = [correct];
  let guard = 0;
  while (opts.length < 3 && guard++ < 60) {
    const v = Math.max(10, Math.min(170, correct + choose([-60, -50, -40, -30, 30, 40, 50, 60])));
    if (opts.every((o) => Math.abs(o - v) >= minGap)) opts.push(v);
  }
  while (opts.length < 3) opts.push(Math.max(10, Math.min(170, correct + opts.length * 30)));
  return shuffle(opts);
}

// Reading options: correct + the opposite-scale value (180 - angle) + one more.
function readOptions(angle: number): number[] {
  const trap = 180 - angle;
  const opts = [angle, trap];
  let guard = 0;
  while (opts.length < 3 && guard++ < 40) {
    const v = Math.max(10, Math.min(170, angle + choose([-40, -30, -20, 20, 30, 40])));
    if (opts.every((o) => Math.abs(o - v) >= 12)) opts.push(v);
  }
  while (opts.length < 3) opts.push(Math.max(10, Math.min(170, angle + 25 + opts.length * 10)));
  return shuffle(opts.slice(0, 3).includes(angle) ? opts.slice(0, 3) : [angle, trap, opts[2]!]);
}

// ── Lesson 1: estimate ────────────────────────────────────────────────────────
export function estimateTask(): ProtractorTask {
  const angle = choose(EST_ANGLES);
  const ctx = choose(CONTEXTS);
  return {
    kind: "protractor",
    scene: "estimate",
    angle,
    context: ctx,
    prompt: "Estimate the size of this angle.",
    speakText: "Compare it to a right angle. Estimate the size of this angle.",
    badgeLabel: "Estimate the Angle",
    options: spreadOptions(angle),
    correctOption: angle,
    feedback: { correct: `Yes — it's about ${angle}°.`, wrong: `Compare it to 90° — it's about ${angle}°.` },
  };
}

export function closestTask(): ProtractorTask {
  const angle = choose(EST_ANGLES);
  const ctx = choose(CONTEXTS);
  return {
    kind: "protractor",
    scene: "closest",
    angle,
    context: ctx,
    prompt: "Which estimate is closest?",
    speakText: "Which of these is the closest estimate for the angle?",
    badgeLabel: "Which Is Closest?",
    options: spreadOptions(angle, 30),
    correctOption: angle,
    feedback: { correct: `Yes — ${angle}° is closest.`, wrong: `Compare to 90° — ${angle}° is closest.` },
  };
}

export function guessTask(): ProtractorTask {
  const angle = choose(EST_ANGLES);
  const ctx = choose(CONTEXTS);
  const sensible = randInt(2) === 0;
  const guess = sensible
    ? Math.max(10, Math.min(170, angle + choose([-10, -5, 5, 10])))
    : Math.max(10, Math.min(170, angle + choose([-60, -50, 50, 60])));
  return {
    kind: "protractor",
    scene: "guess",
    angle,
    context: ctx,
    prompt: "Is Professor Gauge's estimate sensible?",
    speakText: `Professor Gauge estimates ${guess} degrees. Is that a sensible estimate?`,
    badgeLabel: "Professor Gauge's Guess",
    statement: `Gauge estimates ${guess}°`,
    guessValue: guess,
    sensible,
    feedback: { correct: sensible ? "Yes — that's a close, sensible estimate." : "Right — that estimate is way off.", wrong: sensible ? "It's actually close — that's sensible." : "Compare to 90° — that guess is too far off." },
  };
}

// ── Lesson 3 (Alien Angles game): aim the beam at a target angle ──────────────
// Given a target in degrees, the student drags a bare ray to where they think
// that angle is — NO protractor, NO markings, NO help. On "Estimate" the
// protractor appears behind the angle so they see visually how close they were.
const ALIEN_ANGLES = [20, 25, 30, 35, 40, 50, 55, 60, 65, 70, 75, 80, 100, 105, 110, 115, 120, 125, 130, 135, 140, 150, 155, 160];

export function alienTask(): ProtractorTask {
  const target = choose(ALIEN_ANGLES);
  return {
    kind: "protractor",
    scene: "alien",
    targetDeg: target,
    prompt: "Aim the beam at the target angle.",
    speakText: `Aim the beam at ${target} degrees. Drag the ray to where you think ${target} degrees is, then press Estimate to reveal the protractor and see how close you were.`,
    badgeLabel: "Alien Angles",
    feedback: { correct: `The target was ${target}°.`, wrong: `The target was ${target}°.` },
  };
}

// ── Meet the protractor (guided walkthrough) ──────────────────────────────────
export function learnTask(): ProtractorTask {
  const angle = choose([40, 60, 120, 130]);
  const side: "left" | "right" = randInt(2) === 0 ? "left" : "right";
  return {
    kind: "protractor",
    scene: "learn",
    angle,
    baselineSide: side,
    prompt: "How to use a protractor.",
    speakText: "Professor Gauge shows you how to use a protractor. Centre on the vertex, line the baseline up with zero, then read the scale that starts at zero.",
    badgeLabel: "Meet the Protractor",
    feedback: { correct: "Now you try!", wrong: "Now you try!" },
  };
}

// ── Lesson 1: measure ─────────────────────────────────────────────────────────
export function readTask(): ProtractorTask {
  const angle = choose(READ_ANGLES);
  const side: "left" | "right" = randInt(2) === 0 ? "left" : "right";
  return {
    kind: "protractor",
    scene: "read",
    angle,
    baselineSide: side,
    guidance: "full",
    prompt: "What is the angle on the protractor?",
    speakText: "Read the protractor. Start from the 0 on your baseline arm. What is the angle?",
    badgeLabel: "Read the Protractor",
    options: readOptions(angle),
    correctOption: angle,
    feedback: { correct: `Yes — ${angle}°.`, wrong: `Start from the 0 on your baseline and read that scale — ${angle}°.` },
  };
}

export function whichScaleTask(): ProtractorTask {
  const angle = choose(READ_ANGLES);
  const side: "left" | "right" = randInt(2) === 0 ? "left" : "right";
  return {
    kind: "protractor",
    scene: "whichScale",
    angle,
    baselineSide: side,
    guidance: "baseline",
    prompt: "Read from the glowing baseline. What is the angle?",
    speakText: "Start reading from the glowing baseline's zero. What is the angle?",
    badgeLabel: "Which Scale?",
    options: readOptions(angle),
    correctOption: angle,
    feedback: { correct: `Yes — ${angle}°.`, wrong: `Read the scale that starts at 0 on your baseline, not the other scale (${180 - angle}°). It's ${angle}°.` },
  };
}

// Two mistakes that the numbers tell apart: reading the other scale (the two readings add to 180°)
// and miscounting one 10° step (the readings are 10° apart).
const WRONG_SCALE = "Read the other scale, starting from the wrong zero";
const MISCOUNT = "Miscounted the 10° marks by one";
const NOT_A_PROTRACTOR = "Measured the arm's length instead of the turn";

export function mistakeTask(): ProtractorTask {
  const angle = choose(READ_ANGLES);
  const side: "left" | "right" = randInt(2) === 0 ? "left" : "right";
  const otherScale = randInt(2) === 0;
  const wrong = otherScale ? 180 - angle : angle + (randInt(2) === 0 ? 10 : -10);
  return {
    kind: "protractor",
    scene: "mistake",
    angle,
    baselineSide: side,
    prompt: "What mistake did Professor Gauge make?",
    speakText: `Professor Gauge read ${wrong} degrees, but the angle is ${angle} degrees. What mistake did he make?`,
    badgeLabel: "Professor Gauge's Mistake",
    statement: `Gauge read ${wrong}° (it's really ${angle}°)`,
    reasonOptions: shuffle([WRONG_SCALE, MISCOUNT, NOT_A_PROTRACTOR]),
    correctReason: otherScale ? WRONG_SCALE : MISCOUNT,
    feedback: otherScale
      ? { correct: `Yes — ${wrong}° + ${angle}° = 180°, so he read the opposite scale.`, wrong: `${wrong}° and ${angle}° add to 180°: he used the other scale. Start from the 0 on the baseline arm.` }
      : { correct: `Yes — ${wrong}° is one 10° mark away from ${angle}°.`, wrong: `${wrong}° is 10° away from ${angle}°: he miscounted one 10° mark.` },
  };
}

// ── Lesson 2: construct ───────────────────────────────────────────────────────
export function constructTask(fixed?: number, context?: { label: string; emoji: string }): ProtractorTask {
  const target = fixed ?? choose(BUILD_ANGLES);
  const ctx = context ?? choose(CONTEXTS);
  return {
    kind: "protractor",
    scene: "construct",
    targetDeg: target,
    context: ctx,
    prompt: `Build a ${target}° angle for the ${ctx.label}.`,
    speakText: `Drag the arm to build a ${target} degree angle for the ${ctx.label}, then press Build.`,
    badgeLabel: "Engineer Challenge",
    feedback: { correct: `Yes — that is a ${target}° angle.`, wrong: `Line the baseline up with 0, then count around the scale that starts at 0 until you reach ${target}°.` },
  };
}

/** The quiz's build: a target from 10° to 170° (not only the lesson's tens), built and recorded with no help. */
export function recordConstructTask(target: number): ProtractorTask {
  const task = constructTask(target);
  return { ...task, record: true, prompt: `Build a ${target}° angle for the ${task.context!.label}, then record it.`, speakText: `Use the protractor to build a ${target} degree angle for the ${task.context!.label}, then press Record angle.` };
}
