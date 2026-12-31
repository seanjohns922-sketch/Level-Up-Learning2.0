// Level 2 Measurelands hands-on rules: the clock whose hands the child drags, and the same dial turned
// for equal parts and fractional turns. Kept free of React so the integrity scripts can check them.

export type ClockGranularity = "hour" | "halfHour" | "quarterHour" | "fiveMinutes" | "minutes";

/** The minutes the minute hand snaps to: o'clock only, the half or quarter hours, every 5 minutes (Level 3), or every minute. */
export function clockMinuteStops(granularity: ClockGranularity): number[] {
  if (granularity === "hour") return [0];
  if (granularity === "halfHour") return [0, 30];
  if (granularity === "quarterHour") return [0, 15, 30, 45];
  const step = granularity === "fiveMinutes" ? 5 : 1;
  return Array.from({ length: 60 / step }, (_, index) => index * step);
}

/** Where the minute hand can stop, said the way a child reads the face: "12, 3, 6 or 9". */
export function minuteStopNames(granularity: ClockGranularity): string {
  const names = clockMinuteStops(granularity).map((stop) => String(stop === 0 ? 12 : stop / 5));
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}` : names[0]!;
}

/** An angle in degrees, clockwise from 12, kept in 0 to 360. */
export function normalizeAngle(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/** The angle of a point around a dial's centre, in degrees clockwise from 12. */
export function dialAngle(dx: number, dy: number): number {
  return normalizeAngle((Math.atan2(dx, -dy) * 180) / Math.PI);
}

/** The shortest way round from one angle to another: -180 to 180, positive clockwise. */
export function angleStep(from: number, to: number): number {
  return normalizeAngle(to - from + 180) - 180;
}

/** Where a dragged minute hand settles: the nearest stop the lesson allows. 60 comes back to 0. */
export function snapMinute(angle: number, granularity: ClockGranularity): number {
  const stops = clockMinuteStops(granularity);
  const minute = normalizeAngle(angle) / 6;
  let best = stops[0]!;
  for (const stop of [...stops, 60]) if (Math.abs(minute - stop) < Math.abs(minute - best)) best = stop;
  return best % 60;
}

const toHour = (value: number) => ((((Math.round(value) - 1) % 12) + 12) % 12) + 1;

/**
 * The hour a dragged hour hand stands for. The hand sits a little past its hour as the minutes go by
 * (halfway to the next at half past), so that share comes off before rounding: at 5:45 the hand is
 * nearly at 6 but still means 5.
 */
export function hourFromHandAngle(angle: number, minute: number): number {
  return toHour((normalizeAngle(angle) - minute * 0.5) / 30);
}

/** Where both hands point for a time: the hour hand moves half a degree for every minute. */
export function clockHandAngles(hour: number, minute: number): { hour: number; minute: number } {
  return { hour: normalizeAngle((toHour(hour) % 12) * 30 + minute * 0.5), minute: normalizeAngle(minute * 6) };
}

/**
 * How a child reads the clock as the hand moves: "5 o'clock", "10 past 5", "quarter past 5",
 * "half past 5", "20 to 6", "quarter to 6". Minutes go to the nearest five while the hand travels.
 */
export function clockReading(hour: number, minute: number): string {
  const five = (Math.round(minute / 5) * 5) % 60;
  const h = toHour(hour);
  const next = toHour(h + 1);
  if (five === 0) return `${Math.round(minute / 5) * 5 === 60 ? next : h} o'clock`;
  if (five === 15) return `quarter past ${h}`;
  if (five === 30) return `half past ${h}`;
  if (five === 45) return `quarter to ${next}`;
  return five < 30 ? `${five} past ${h}` : `${60 - five} to ${next}`;
}

/** The hand that a press on the dial picks up: the one pointed at, else by how far out the press is. */
export function grabbedHand(angle: number, radiusShare: number, hands: { hour: number; minute: number }): "hour" | "minute" {
  const offMinute = Math.abs(angleStep(hands.minute, angle));
  const offHour = Math.abs(angleStep(hands.hour, angle));
  if (Math.min(offMinute, offHour) <= 20) return offMinute <= offHour ? "minute" : "hour";
  return radiusShare > 0.52 ? "minute" : "hour";
}

// ── Turning the dial: fractional turns and equal parts ──

export type TurnName = "quarter" | "half" | "three-quarter" | "full";
export const TURN_QUARTERS: Record<TurnName, number> = { quarter: 1, half: 2, "three-quarter": 3, full: 4 };
const TURN_BY_QUARTERS: Record<number, TurnName> = { 1: "quarter", 2: "half", 3: "three-quarter", 4: "full" };
export const DIRECTION_ANGLES = { up: 0, right: 90, down: 180, left: 270 } as const;

/** The turn a sweep makes, to the nearest quarter. A sweep past a full turn stays a full turn. */
export function sweepQuarters(sweep: number): number {
  return Math.min(4, Math.round(Math.abs(sweep) / 90));
}

/** Where a released hand settles: the nearest quarter turn. */
export function snapToQuarter(sweep: number): number {
  return Math.round(sweep / 90) * 90 || 0;
}

/**
 * What a lesson's dial says as the hand turns: the quarters so far and the turn's name
 * ("2 quarters · a half turn"), and when it went the wrong way. Weekly quizzes never show it.
 */
export function turnProgress(sweep: number, clockwise: boolean): string {
  const quarters = sweepQuarters(sweep);
  if (quarters === 0) return "Drag the purple hand round from the gold start.";
  const wrongWay = sweep > 0 !== clockwise ? ` · that is ${clockwise ? "anticlockwise" : "clockwise"}` : "";
  return `${quarters} quarter${quarters === 1 ? "" : "s"} · a ${TURN_BY_QUARTERS[quarters]} turn${wrongWay}`;
}

/** The hand is at the finish once a turn of a quarter or more ends on the finishing direction. */
export function turnReachesFinish(start: number, sweep: number, finish: number): boolean {
  return sweepQuarters(sweep) > 0 && Math.abs(angleStep(normalizeAngle(start + sweep), finish)) < 1;
}

/** The finished angle of a turn task: the start direction turned the asked amount, either way. */
export function turnEndAngle(start: keyof typeof DIRECTION_ANGLES, turn: TurnName, clockwise: boolean): number {
  return normalizeAngle(DIRECTION_ANGLES[start] + TURN_QUARTERS[turn] * 90 * (clockwise ? 1 : -1));
}

/** How many equal parts a hand has passed, sweeping clockwise from 12. */
export function partsPassed(sweep: number, parts: number): number {
  return Math.max(0, Math.min(parts, Math.floor((sweep + 0.5) / (360 / parts))));
}

/**
 * Where each part of a whole starts and how wide it is, in degrees clockwise from 12. Equal parts
 * share the turn; `sizes` splits it unequally (L2-ML-01), in proportion.
 */
export function partAngles(parts: number, sizes?: readonly number[]): Array<{ from: number; sweep: number }> {
  const weights = sizes && sizes.length === parts ? sizes : Array<number>(parts).fill(1);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let from = 0;
  return weights.map((weight) => {
    const sweep = (weight / total) * 360;
    const part = { from, sweep };
    from += sweep;
    return part;
  });
}

/** How many parts (equal or not) a hand has passed, sweeping clockwise from 12. */
export function partsPassedSized(sweep: number, parts: number, sizes?: readonly number[]): number {
  return partAngles(parts, sizes).filter((part) => part.from + part.sweep <= sweep + 0.5).length;
}

/** A sweep with each drag step added on, kept from running back past the start or on past one turn. */
export function addSweep(sweep: number, step: number, limit = 360): number {
  return Math.max(-limit, Math.min(limit, sweep + step));
}

/** The minute hand's turn from 12 for each stop: what the turn is, and where the hand goes. */
const MINUTE_TURNS: Record<number, [string, string]> = {
  0: ["straight up", "point it at the 12"],
  15: ["a quarter turn", "drag it from 12 to the 3"],
  30: ["a half turn", "drag it from 12 to the 6"],
  45: ["a three-quarter turn", "drag it from 12 to the 9"],
};

/** The three steps a lesson shows beside the clock: where the hour hand goes, the minute hand's turn, the time read aloud. */
export function clockBuildSteps(hour: number, minute: number): Array<{ title: string; detail: string }> {
  const h = toHour(hour);
  const next = toHour(h + 1);
  const hourSpot = minute === 0 ? `on the ${h}` : minute === 15 ? `just past ${h}` : minute === 30 ? `halfway from ${h} to ${next}` : `nearly at ${next}`;
  const [turn, where] = MINUTE_TURNS[minute] ?? MINUTE_TURNS[0]!;
  return [
    { title: `Hour hand: ${hourSpot}`, detail: minute === 0 ? "the short hand points at the hour" : "it moves a little as the minutes go by" },
    { title: `Minute hand: ${turn}`, detail: where },
    { title: `Read it: ${clockReading(h, minute)}`, detail: minute === 0 ? `${h} o'clock exactly` : `${minute} minutes past ${h}` },
  ];
}
