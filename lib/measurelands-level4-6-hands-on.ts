// Measurelands Levels 4-6 hands-on rules: which tasks the child works out by doing, and which answers
// are typed instead of picked. Kept free of React so the integrity scripts can check them against every
// lesson and weekly quiz. The question data itself is never changed: these rules only read it, and
// every typed answer is marked against the task's own correct answer.
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { quantityParts } from "@/lib/typed-answers";

/** The level whose rulers, scales, jugs, clocks and angle checks get these scenes. Pre-tests and post-tests never do. */
export const MEASURELANDS_L4_HANDS_ON_LEVEL = 4;
/** Levels whose 12-hour to 24-hour conversions are typed. */
export const TYPED_24_HOUR_LEVELS: readonly number[] = [5, 6];
/** The level whose metric conversions read off the lab instrument are typed. */
export const TYPED_METRIC_LEVEL = 6;
/** Levels that test angles against the paper-corner right-angle tester (Level 3 first, then Level 4). */
export const RIGHT_ANGLE_TESTER_LEVELS: readonly number[] = [3, MEASURELANDS_L4_HANDS_ON_LEVEL];

type RulerTask = Extract<PracticeTask, { kind: "rulerMeasure" }>;
type MassTask = Extract<PracticeTask, { kind: "massScale" }>;
type CapacityTask = Extract<PracticeTask, { kind: "capacity" }>;
type TimeQuestTask = Extract<PracticeTask, { kind: "timeQuest" }>;
type Time24Task = Extract<PracticeTask, { kind: "time24" }>;
type MetricTask = Extract<PracticeTask, { kind: "metricConvert" }>;

/**
 * "How long is the marker?" read to the half centimetre: the child lines the ruler up under the object
 * (the Level 3 scene, with the millimetre ruler), then types the length. Detective tasks keep their
 * fixed ruler and their choices: spotting the mistake is the skill.
 */
export function rulerTypedTask(task: PracticeTask): task is RulerTask & { object: NonNullable<RulerTask["object"]>; correctAnswer: number } {
  return task.kind === "rulerMeasure"
    && task.scene === "measure"
    && !!task.object
    && (task.options?.length ?? 0) > 0
    && typeof task.correctAnswer === "number"
    && !task.detectiveOptions?.length
    && task.displayedMeasurement === undefined;
}

/** A reading written as the task writes it ("150 g", "2.5 kg"): its number and unit, or null when it is not one quantity. */
export function readingOf(label: string | undefined): { value: number; unit: string } | null {
  const parts = quantityParts(label ?? "");
  return parts.length === 1 && parts[0]!.unit ? parts[0]! : null;
}

/** "How much does the tomato weigh?": the child puts it on the scale, the needle swings, and the reading is typed. */
export function weighTypedTask(task: PracticeTask): task is MassTask & { object: NonNullable<MassTask["object"]>; correctOption: string } {
  return task.kind === "massScale" && task.scene === "read" && !!task.object && !!readingOf(task.correctOption)
    && readingOf(task.correctOption)!.value === task.object.mass && readingOf(task.correctOption)!.unit === task.object.unit;
}

/** "How much water is in the jug?": the child pours it in, the water settles, and the level is typed. */
export function pourTypedTask(task: PracticeTask): task is CapacityTask & { jug: NonNullable<CapacityTask["jug"]>; correctNumber: number } {
  return task.kind === "capacity" && task.scene === "readJug" && !!task.jug && typeof task.correctNumber === "number" && task.correctNumber === task.jug.value;
}

/** Elapsed time on the clock face: the minute hand is turned on from the start, then the answer is typed. */
export function clockElapsedTask(task: PracticeTask): task is TimeQuestTask & { startMin: number; durationMin: number } {
  if (task.kind !== "timeQuest" || typeof task.startMin !== "number" || typeof task.durationMin !== "number") return false;
  // The finish is typed as a clock time on the start's half of the day, so it must not cross midday.
  if (task.scene === "finishTime") return task.answerMin === task.startMin + task.durationMin && Math.floor(task.answerMin / 720) === Math.floor(task.startMin / 720);
  if (task.scene === "howLong") return task.finishMin === task.startMin + task.durationMin;
  return false;
}

/** Five-minute stops: Level 4 elapsed times always start and end on one. */
export const ELAPSED_STEP_MIN = 5;
/** The most time the hand can be turned on: two whole turns. */
export const ELAPSED_MAX_MIN = 240;

/** A turned hand settles on the nearest five-minute stop, from no time passed to two whole turns. */
export function settleElapsed(minutes: number): number {
  return Math.max(0, Math.min(ELAPSED_MAX_MIN, Math.round(minutes / ELAPSED_STEP_MIN) * ELAPSED_STEP_MIN));
}

/** "1 hour 25 minutes", "45 minutes", "2 hours": the time passed, as the clock says it. */
export function elapsedWords(minutes: number): string {
  const [hours, mins] = [Math.floor(minutes / 60), minutes % 60];
  const h = hours ? `${hours} hour${hours === 1 ? "" : "s"}` : "";
  const m = mins || !hours ? `${mins} minute${mins === 1 ? "" : "s"}` : "";
  return [h, m].filter(Boolean).join(" ");
}

/** "14 days = ?" with answers such as "2 weeks" or "1 hour 30 min": typed in one box per unit. */
export function conversionTypedTask(task: PracticeTask): task is TimeQuestTask & { correctOption: string } {
  if (task.kind !== "timeQuest" || task.scene !== "convert" || !task.correctOption) return false;
  const parts = quantityParts(task.correctOption);
  return parts.length > 0 && parts.every((part) => part.unit) && parts.map((p) => `${p.value} ${p.unit}`).join(" ") === task.correctOption.replace(/\s+/g, " ").trim();
}

/** 12-hour to 24-hour conversions and Gauge's mistakes, answered "HH:MM": typed instead of picked. */
export function time24TypedTask(task: PracticeTask): task is Time24Task & { correctOption: string } {
  return task.kind === "time24" && (task.scene === "convert" || task.scene === "match" || task.scene === "mistake")
    && !!task.correctOption && /^\d{2}:\d{2}$/.test(task.correctOption);
}

/** A metric conversion read off the lab instrument ("325 mL = ? L"): typed instead of picked. */
export function metricTypedTask(task: PracticeTask): task is MetricTask & { answerValue: number; toUnit: string } {
  return task.kind === "metricConvert" && task.scene === "labRead" && typeof task.answerValue === "number" && !!task.toUnit
    && (task.options ?? []).some((option) => Math.abs(option - task.answerValue!) < 1e-9);
}
