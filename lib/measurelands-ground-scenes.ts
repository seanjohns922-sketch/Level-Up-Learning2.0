// Ground Measurelands hands-on scenes: which comparison questions use them, and the plain rules
// the scenes follow. Kept free of React so the audit scripts can check them against the lessons.
import type { PracticeTask } from "@/data/activities/year1/practice-task";

type CompareTask = Extract<PracticeTask, { kind: "measurementCompare" }>;
export type MeasureAxis = "length" | "height" | "mass" | "capacity" | "duration";

const MEASURE_AXES = new Set<string>(["length", "height", "mass", "capacity", "duration"]);

function sharedAxis(task: CompareTask): string | undefined {
  const axis = task.objects[0]?.axis;
  return task.objects.every((object) => object.axis === axis) ? axis : undefined;
}

/**
 * "Put both on and see": pair and trio comparisons of something you can measure. Choosing the best
 * activity for the time you have is a judgement rather than a measurement, so it keeps its cards.
 */
export function usesMeasureStage(task: CompareTask): boolean {
  const axis = sharedAxis(task);
  return (task.scene === "pair" || task.scene === "trio")
    && !task.fillState
    && Boolean(axis && MEASURE_AXES.has(axis))
    && !/\bbest\?$/i.test(task.prompt);
}

/** The days train: every three-card days-of-the-week and yesterday/today/tomorrow question. */
export function usesDaysTrain(task: CompareTask): boolean {
  const axis = sharedAxis(task);
  return task.scene === "trio" && (axis === "day" || axis === "calendar");
}

/** What the child is asked to do before the scene can show its result. */
export function measurePlaceHint(axis: MeasureAxis, count: number): string {
  const all = count === 2 ? "both" : "all three";
  switch (axis) {
    case "mass": return count === 2 ? "Put both on the scale." : "Hang all three on the scales.";
    case "capacity": return `Put ${all} by the taps.`;
    case "duration": return `Put ${all} in the race.`;
    case "height": return `Stand ${all} on the ground.`;
    default: return `Put ${all} on the start line.`;
  }
}

export const MEASURE_ANSWER_HINT = "Now tap your answer.";
export const MAX_BEAM_TILT = 12;

/**
 * Balance beam angle in degrees: positive tips the right pan down. Like a real balance, any
 * difference tips it all the way, so a small difference is as easy to see as a big one.
 * An empty pan weighs nothing.
 */
export function balanceTilt(left: number | null, right: number | null): number {
  return Math.sign((right ?? 0) - (left ?? 0)) * MAX_BEAM_TILT;
}

/**
 * Each day keeps one colour everywhere, so a child can find it without reading the name. The 7-dot
 * week trail is the main cue and colour comes second. The colours are from the Okabe–Ito palette, so
 * children with colour blindness can tell them apart. They are not in rainbow order, so a child can't
 * work out the next day from its neighbours' colours. Art requests use the same colours:
 * docs/art-requests/measurelands-days.md.
 */
export const WEEK_DAYS = [
  { name: "Monday", colour: "#0072B2", ink: "#ffffff" },
  { name: "Tuesday", colour: "#E69F00", ink: "#2c1c07" },
  { name: "Wednesday", colour: "#00845F", ink: "#ffffff" },
  { name: "Thursday", colour: "#CC79A7", ink: "#2c1c07" },
  { name: "Friday", colour: "#F0E442", ink: "#2c1c07" },
  { name: "Saturday", colour: "#56B4E9", ink: "#2c1c07" },
  { name: "Sunday", colour: "#C8501A", ink: "#ffffff" },
] as const;

/**
 * Whether a day question's answer cards may light their own dot on the week trail. They only do
 * when the question names the day it wants ("Tap Thursday."), because then the lit dot says no more
 * than the label does. Questions about order, the next or previous day, or weekday versus weekend
 * show a bare trail instead, because the lit dot would be the answer.
 */
export function dayTrailOnOptions(task: CompareTask): boolean {
  const answer = task.objects.find((object) => object.id === task.correctOptionId);
  return answer !== undefined && new RegExp(`\\b${answer.label}\\b`).test(task.prompt);
}

/** Yesterday, today and tomorrow ride in the middle three of five carriages, in that order. */
export const CALENDAR_SPOTS = ["Yesterday", "Today", "Tomorrow"] as const;

/**
 * Which carriages of the week train are written for a gap question. As the guide's day strip does
 * (Week 5 Lesson 2: "After Monday comes Tuesday"), the days are written in order from Monday up to the
 * last day the question names; the gap is left empty, and the carriages after it stay blank, so the
 * answer cannot be found by spotting the one day missing from a full week.
 */
export function weekTrainWrittenDays(prompt: string, gapIndex: number): boolean[] {
  const namedIndexes = WEEK_DAYS.flatMap((day, index) => (new RegExp(`\\b${day.name}\\b`).test(prompt) ? [index] : []));
  const lastWritten = Math.max(0, ...namedIndexes);
  return WEEK_DAYS.map((_, index) => index !== gapIndex && index <= lastWritten);
}

/** A school or weekend question drops at a stop; every other weekday question fills a gap in the train. */
export function daysTrainStop(prompt: string): "school" | "weekend" | null {
  return /school day/i.test(prompt) ? "school" : /weekend day/i.test(prompt) ? "weekend" : null;
}

export function daysTrainHint(task: CompareTask): string {
  if (task.objects[0]?.axis === "calendar") return "Drag the flag onto the train.";
  const stop = daysTrainStop(task.prompt);
  return stop ? `Drag a day to the ${stop} stop.` : "Drag a day onto the train.";
}
