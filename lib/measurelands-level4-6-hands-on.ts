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

// ── Round 2 ──

type TemperatureTask = Extract<PracticeTask, { kind: "temperature" }>;
type AreaTask = Extract<PracticeTask, { kind: "area" }>;
type AngleReasonTask = Extract<PracticeTask, { kind: "angleReason" }>;
type PerimeterTask = Extract<PracticeTask, { kind: "perimeterCalc" }>;
type PrecisionTask = Extract<PracticeTask, { kind: "precisionMeasure" }>;
type ProtractorTask = Extract<PracticeTask, { kind: "protractor" }>;
type TimetableTask = Extract<PracticeTask, { kind: "timetable" }>;

/** "What temperature does it show?" at Level 4: the reading is taken (the liquid rises to it), then typed. */
export function temperatureTypedTask(level: number | null, task: PracticeTask): task is TemperatureTask & { value: number; correctNumber: number } {
  return level === MEASURELANDS_L4_HANDS_ON_LEVEL && temperatureReading(task);
}
/** A thermometer reading whose answer is the reading shown. */
export function temperatureReading(task: PracticeTask): task is TemperatureTask & { value: number; correctNumber: number } {
  return task.kind === "temperature" && task.scene === "read" && typeof task.value === "number" && task.correctNumber === task.value;
}

/** Levels whose rows-by-columns area questions are built by dragging the rectangle (they draw the grid). */
export const DRAG_RECTANGLE_LEVELS: readonly number[] = [5, 6];

/** "How many squares cover the courtyard?" on a grid: drag the rectangle to the garden's size, then type the area. */
export function dragRectangleTask(level: number | null, task: PracticeTask): task is AreaTask & { gridW: number; gridH: number; correctNumber: number } {
  return level !== null && DRAG_RECTANGLE_LEVELS.includes(level) && rectangleArea(task);
}
/** A rows-by-columns area whose answer is rows × columns. */
export function rectangleArea(task: PracticeTask): task is AreaTask & { gridW: number; gridH: number; correctNumber: number } {
  return task.kind === "area" && task.scene === "arrayArea" && typeof task.gridW === "number" && typeof task.gridH === "number"
    && task.correctNumber === task.gridW * task.gridH;
}

/** The biggest rectangle the drag can make: two squares past the garden each way, so a child can overshoot. */
export const rectangleRoom = (gridW: number, gridH: number) => ({ cols: gridW + 2, rows: gridH + 2 });

/** The level whose missing angles on a line or around a point are found by turning a ray. */
export const TURN_RAY_LEVEL = 6;

/** Angles on a line (180°) or around a point (360°) with one unknown: turn the ray, then type the orange angle. */
export function turnRayTask(level: number | null, task: PracticeTask): task is AngleReasonTask & { diagram: NonNullable<AngleReasonTask["diagram"]> } {
  if (level !== TURN_RAY_LEVEL || task.kind !== "angleReason" || (task.scene !== "find" && task.scene !== "which") || !task.diagram || task.diagram.type === "cross") return false;
  const total = task.diagram.type === "line" ? 180 : 360;
  const unknown = task.diagram.sectors.filter((sector) => sector.unknown);
  const answer = task.scene === "find" ? task.answerDeg : task.correctNumber;
  return unknown.length === 1 && unknown[0]!.deg === answer && task.diagram.sectors.reduce((sum, sector) => sum + sector.deg, 0) === total;
}

/** The known angles a ray has to sweep before the unknown one is left. */
export const knownSweep = (diagram: NonNullable<AngleReasonTask["diagram"]>) => diagram.sectors.filter((sector) => !sector.unknown).reduce((sum, sector) => sum + sector.deg, 0);

/** Snap a turned ray to a whole 5 degrees (every L6 angle is a multiple of 5). */
export const settleRay = (deg: number, total: number) => Math.max(0, Math.min(total, Math.round(deg / 5) * 5));

/** Levels whose perimeter totals are typed instead of picked. */
export const TYPED_PERIMETER_LEVELS: readonly number[] = [4, 5];

/** A perimeter total with three number choices (choose a side sum, a perimeter problem): typed. */
export function perimeterTypedTask(level: number | null, task: PracticeTask): task is PerimeterTask & { options: number[]; correctNumber: number } {
  return level !== null && TYPED_PERIMETER_LEVELS.includes(level) && task.kind === "perimeterCalc"
    && !!task.options?.length && typeof task.correctNumber === "number" && task.options.includes(task.correctNumber);
}

/** Area totals with number choices (count the squares, Gauge's sum, length × width, composite totals): typed at Levels 4-6. */
export function areaTypedTask(level: number | null, task: PracticeTask): task is AreaTask & { options: number[]; correctNumber: number } {
  if (level === null || level < 4 || level > 6 || task.kind !== "area" || !task.options?.length || typeof task.correctNumber !== "number") return false;
  if (!task.options.includes(task.correctNumber)) return false;
  return task.scene === "countSquares" || task.scene === "spotMistake" || task.scene === "chooseArea" || task.scene === "compositeTotal";
}

/** "1 m 60 cm", "1 kg 950 g": a mixed-unit reading typed in one box per unit (Level 5). */
export function mixedReadingTypedTask(level: number | null, task: PracticeTask): task is PrecisionTask & { correctOption: string } {
  if (level !== 5 || task.kind !== "precisionMeasure" || task.scene !== "readMixed" || !task.correctOption) return false;
  const parts = quantityParts(task.correctOption);
  return parts.length > 0 && parts.every((part) => part.unit);
}

/** A protractor reading picked from three numbers (Level 5): typed in degrees. */
export function protractorTypedTask(level: number | null, task: PracticeTask): task is ProtractorTask & { correctOption: number } {
  return level === 5 && task.kind === "protractor" && (task.scene === "read" || task.scene === "whichScale")
    && typeof task.correctOption === "number" && !!task.options?.includes(task.correctOption);
}

/** A journey time from the timetable ("1 h 15 min"), picked from three (Level 6): typed in hours and minutes. */
export function journeyTypedTask(level: number | null, task: PracticeTask): task is TimetableTask & { correctOption: string } {
  if (level !== 6 || task.kind !== "timetable" || task.scene !== "mcq" || !task.correctOption) return false;
  const parts = quantityParts(task.correctOption);
  return parts.length > 0 && parts.every((part) => /^(h|min)$/.test(part.unit));
}

/** Level 5 angles: a built angle counts within 1° of the target (a protractor is read to the nearest degree). */
export const ANGLE_BUILD_TOLERANCE = 1;
/** Level 5 Alien Angles: an aimed beam counts within 15°, the one-star band. */
export const ANGLE_AIM_TOLERANCE = 15;

/**
 * Arrow keys turn an angle by 1°, or 10° with Shift, kept between 0° and 180° (ML5-25). Up and left turn
 * the arm away from the baseline on the right (a bigger angle); down and right turn it back.
 */
export function angleFromKey(event: { key: string; shiftKey: boolean }, deg: number): number | null {
  const step = event.shiftKey ? 10 : 1;
  const delta = event.key === "ArrowUp" || event.key === "ArrowLeft" ? step : event.key === "ArrowDown" || event.key === "ArrowRight" ? -step : 0;
  return delta ? Math.max(0, Math.min(180, deg + delta)) : null;
}

/** Level 5 rows and columns (Week 4 Lesson 1): light them, then type how many; Level 6 keeps tap-and-confirm. */
export const rowColTypedTask = (level: number | null) => level === 5;

/** Level 5 "Measure once, use twice": once every side is known, the child adds them and types the perimeter. */
export const perimeterOnceTypedTask = (level: number | null) => level !== null && level >= 5;
