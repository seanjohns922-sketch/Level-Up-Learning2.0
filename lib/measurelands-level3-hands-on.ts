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

/** What the scene says about where 0 sits. A ruler off zero is named as the mistake. */
export function rulerLineUpHint(offsetCm: number, label: string): string {
  if (offsetCm === 0) return `Lined up! 0 is at the end of the ${label}. Read the number at the other end.`;
  if (offsetCm > 0) return `0 is past the end of the ${label}. Slide the ruler left.`;
  return `The ${label} starts after 0, so the reading would be wrong. Slide the ruler right.`;
}

// ── Right-angle tester ──

/** A turn this close to 90 degrees counts as on the corner's edge (the drawing marks right angles the same way). */
const RIGHT_ANGLE_TOLERANCE = 0.5;

/** Where the second arm sits against a paper corner laid along the first: inside, on the edge, or outside. */
export function rightAngleSide(turn: number): "inside" | "on the edge of" | "outside" {
  if (Math.abs(turn - 90) < RIGHT_ANGLE_TOLERANCE) return "on the edge of";
  return turn < 90 ? "inside" : "outside";
}

// ── Drag the clock hands (Week 6 "Build this time") ──

/** An angle in degrees, clockwise from 12, kept in 0 to 360. */
export function normalizeAngle(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/** The angle of a point around the clock's centre, in degrees clockwise from 12. */
export function dialAngle(dx: number, dy: number): number {
  return normalizeAngle((Math.atan2(dx, -dy) * 180) / Math.PI);
}

/** Where a dragged minute hand settles: the nearest whole step (5 minutes, or 1). 60 comes back to 0. */
export function snapMinute(angle: number, step: number): number {
  return (Math.round(normalizeAngle(angle) / 6 / step) * step) % 60;
}

const toHour = (value: number) => ((((Math.round(value) - 1) % 12) + 12) % 12) + 1;

/**
 * The hour a dragged hour hand stands for. The hand sits a little past its hour as the minutes go by
 * (halfway to the next at half past), so that share comes off before rounding: at 7:50 the hand is
 * nearly at 8 but still means 7.
 */
export function hourFromHandAngle(angle: number, minute: number): number {
  return toHour((normalizeAngle(angle) - minute * 0.5) / 30);
}

/** Which hand a press picks up: the one pointed at (within 20 degrees), else the long hand near the rim and the short one near the middle. */
export function grabbedHand(angle: number, radiusShare: number, hour: number, minute: number): "hour" | "minute" {
  const off = (hand: number) => Math.abs(normalizeAngle(angle - hand + 180) - 180);
  const offMinute = off(minute * 6);
  const offHour = off((hour % 12) * 30 + minute * 0.5);
  if (Math.min(offMinute, offHour) <= 20) return offMinute <= offHour ? "minute" : "hour";
  return radiusShare > 0.52 ? "minute" : "hour";
}
