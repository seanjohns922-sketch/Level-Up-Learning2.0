// Level 3 Measurelands hands-on rules: which tasks the child works out by doing, and the plain rules
// each scene follows. Kept free of React so the integrity scripts can check them against the lessons.
// The question data itself is never changed: these rules only read it.
import type { PracticeTask } from "@/data/activities/year1/practice-task";

/** The level whose lessons and weekly quizzes get these scenes. Pre-tests and post-tests never do. */
export const MEASURELANDS_HANDS_ON_LEVEL = 3;

type RulerTask = Extract<PracticeTask, { kind: "rulerMeasure" }>;
type EstimateTask = Extract<PracticeTask, { kind: "estimateMeasure" }>;

// ── Line up the ruler ──

/**
 * "How long is the pencil?" with whole-centimetre choices: the child slides the ruler under the
 * object until 0 meets its end, and only then do the choices wake. Detective tasks (a reading that is
 * already wrong, or "what's wrong?") keep their fixed ruler: spotting the mistake is the skill.
 */
export function rulerLineUpTask(task: PracticeTask): task is RulerTask & { object: NonNullable<RulerTask["object"]> } {
  return task.kind === "rulerMeasure"
    && task.scene === "measure"
    && !!task.object
    && (task.options?.length ?? 0) > 0
    && !task.detectiveOptions?.length
    && task.displayedMeasurement === undefined
    && !task.precision;
}

/** "Estimate then measure" in centimetres: the reveal is measured by lining the ruler up first. */
export function estimateLineUpTask(task: PracticeTask): task is EstimateTask {
  return task.kind === "estimateMeasure" && task.scene !== "intro" && (task.unit ?? "cm") === "cm" && !!task.object;
}

/** Closer than this to 0 and a released ruler clicks onto it. */
export const RULER_SNAP_CM = 0.35;

/**
 * Where the ruler's 0 starts, in cm from the object's end: a little past it (the ruler too far right)
 * or a little before it (the object starts at about 1, the classic slip). Fixed per object, so the
 * same task always starts the same way.
 */
export function rulerStartOffset(lengthCm: number): number {
  return lengthCm % 2 === 0 ? 1.5 : -1.5;
}

/** A released ruler settles here: onto 0 when it is close, else where it was let go (to a tenth). */
export function settleRuler(offsetCm: number, limitCm: number): number {
  const clamped = Math.max(-limitCm, Math.min(limitCm, offsetCm));
  return Math.abs(clamped) < RULER_SNAP_CM ? 0 : Math.round(clamped * 10) / 10;
}

/**
 * A weekly quiz ruler settles on the nearest half centimetre, 0 no different from any other place, so
 * nothing clicks it onto 0 for the child: lining it up is the skill the quiz checks.
 */
export function settleQuizRuler(offsetCm: number, limitCm: number): number {
  const clamped = Math.max(-limitCm, Math.min(limitCm, offsetCm));
  return Math.round(clamped * 2) / 2 || 0;
}

/** What the scene says about where 0 sits. A ruler off zero is named as the mistake. */
export function rulerLineUpHint(offsetCm: number, label: string): string {
  if (offsetCm === 0) return `Lined up! 0 is at the end of the ${label}. Read the number at the other end.`;
  if (offsetCm > 0) return `0 is past the end of the ${label}. Slide the ruler left.`;
  return `The ${label} ${pluralNoun(label) ? "start" : "starts"} after 0, so the reading would be wrong. Slide the ruler right.`;
}

/** "scissors", "crayons": a plural object name takes "start", not "starts" (ML4-09). */
function pluralNoun(label: string): boolean {
  const word = label.trim().split(/\s+/).pop()?.toLowerCase() ?? "";
  return word.endsWith("s") && !/(ss|us|is)$/.test(word);
}

// ── Right-angle tester ──

/** A turn this close to 90 degrees counts as on the corner's edge (the drawing marks right angles the same way). */
const RIGHT_ANGLE_TOLERANCE = 0.5;

/** Where the second arm sits against a paper corner laid along the first: inside, on the edge, or outside. */
export function rightAngleSide(turn: number): "inside" | "on the edge of" | "outside" {
  if (Math.abs(turn - 90) < RIGHT_ANGLE_TOLERANCE) return "on the edge of";
  return turn < 90 ? "inside" : "outside";
}


/** Words for a compare-with-a-right-angle answer, as the review shows it. */
export const RIGHT_ANGLE_COMPARE_WORDS = { smaller: "Smaller than a right angle", equal: "A right angle", larger: "Larger than a right angle" } as const;

/** An angle named by how it compares with a right angle and a straight line (Level 3 has no angle names). */
export function angleTurnWords(turn: number): string {
  if (Math.abs(turn - 180) < RIGHT_ANGLE_TOLERANCE) return "the straight angle";
  if (rightAngleSide(turn) === "on the edge of") return "the right angle";
  if (turn < 90) return "the angle smaller than a right angle";
  return turn < 180 ? "the angle larger than a right angle" : "the angle larger than a straight line";
}

/**
 * A figure in "Which one is an angle?", in words: what the child picked or should have picked. When every
 * choice is an angle ("Which one is a right angle?"), each is named by its turn instead, so two choices
 * never read the same.
 */
export function angleFigureWords(figure: { kind?: "angle" | "line" | "ray" | "apart"; turn?: number }, allAngles = false): string {
  if (allAngles && (figure.kind ?? "angle") === "angle" && typeof figure.turn === "number") {
    const words = angleTurnWords(figure.turn);
    return words === "the right angle" ? "The right angle (a square corner)" : words.charAt(0).toUpperCase() + words.slice(1);
  }
  switch (figure.kind ?? "angle") {
    case "apart": return "Two lines that do not meet";
    case "ray": return "One line from a point";
    case "line": return "A straight line";
    default: return "Two lines that meet at a point";
  }
}
