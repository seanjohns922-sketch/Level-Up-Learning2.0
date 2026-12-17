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

/** Each day keeps one colour everywhere, so a child can find it without reading the name. */
export const WEEK_DAYS = [
  { name: "Monday", colour: "#ef4444", ink: "#ffffff" },
  { name: "Tuesday", colour: "#f97316", ink: "#ffffff" },
  { name: "Wednesday", colour: "#eab308", ink: "#3c2a63" },
  { name: "Thursday", colour: "#22c55e", ink: "#ffffff" },
  { name: "Friday", colour: "#3b82f6", ink: "#ffffff" },
  { name: "Saturday", colour: "#8b5cf6", ink: "#ffffff" },
  { name: "Sunday", colour: "#ec4899", ink: "#ffffff" },
] as const;

/** Yesterday, today and tomorrow ride in the middle three of five carriages, in that order. */
export const CALENDAR_SPOTS = ["Yesterday", "Today", "Tomorrow"] as const;

/** A school or weekend question drops at a stop; every other weekday question fills a gap in the train. */
export function daysTrainStop(prompt: string): "school" | "weekend" | null {
  return /school day/i.test(prompt) ? "school" : /weekend day/i.test(prompt) ? "weekend" : null;
}

export function daysTrainHint(task: CompareTask): string {
  if (task.objects[0]?.axis === "calendar") return "Drag the flag onto the train.";
  const stop = daysTrainStop(task.prompt);
  return stop ? `Drag a day to the ${stop} stop.` : "Drag a day onto the train.";
}
