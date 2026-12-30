// What the Measurelands measuring instruments print: the numbered marks on each scale and where an
// instrument starts before the child moves it. The components draw from these, and the content guards
// (qa:screen-giveaways) read them, so a check sees exactly the numbers the child sees.

/** The marks on a MeasurelandsJug, from 0 to max: every `minorStep`, the majors numbered. */
export function jugMarks(max: number, majorStep: number, minorStep = majorStep / 5): Array<{ value: number; major: boolean }> {
  const marks: Array<{ value: number; major: boolean }> = [];
  for (let i = 0; i <= Math.round(max / minorStep); i += 1) {
    const value = Number((i * minorStep).toFixed(4));
    marks.push({ value, major: Math.abs(value / majorStep - Math.round(value / majorStep)) < 1e-6 });
  }
  return marks;
}

/** Level 4 partial graduations: litre jugs read to 0.5 L, millilitre jugs to 250 mL (minors unlabelled). Level 3 keeps majorStep/5. */
export function jugMinorStep(unit: "mL" | "L", precision?: boolean): number | undefined {
  if (!precision) return undefined;
  return unit === "L" ? 0.5 : 250;
}

/** A wide thermometer (more than 30 degrees) numbers every 10 degrees; a short one every 5. */
export const thermometerLabelEvery = (min: number, max: number) => (max - min > 30 ? 10 : 5);

/** The numbered degrees on a MeasurelandsThermometer. */
export function thermometerLabels(min = 0, max = 50): number[] {
  const every = thermometerLabelEvery(min, max);
  const labels: number[] = [];
  for (let v = min; v <= max; v += 1) if (v % every === 0) labels.push(v);
  return labels;
}

/** The dial a MeasurelandsMassScaleCard object is weighed on. */
export function massScaleConfig(unit: "g" | "kg", mass: number, precision?: boolean): { max: number; majorStep: number; minorStep?: number } {
  if (precision) {
    // Level 4 partial graduations: g dial reads to 50 g (100 g majors), kg dial
    // reads to 0.5 kg (1 kg majors). One minor between labelled majors.
    if (unit === "g") return { max: 1000, majorStep: 100, minorStep: 50 };
    return { max: 5, majorStep: 1, minorStep: 0.5 };
  }
  if (unit === "g") return { max: 1000, majorStep: 250 };
  return { max: mass > 10 ? 20 : 10, majorStep: mass > 10 ? 5 : 1 };
}

/** The Level 3 0-20 kg dial is read to its 1 kg marks (17, 18 or 19 kg), so its minor marks are drawn longer and darker. */
export const readsToMinorMarks = (unit: "g" | "kg", max: number, precision?: boolean) => !precision && unit === "kg" && max === 20;

/** Level 4 reads the analog dial by default (the interpreting skill); a kg scale with no display set is digital and prints its reading. */
export const massScaleDisplay = (unit: "g" | "kg", precision?: boolean, display?: "dial" | "digital") =>
  display ?? (precision ? "dial" : unit === "g" ? "dial" : "digital");

/** The numbers round a MeasurelandsScale dial: every major from 0, never max (it sits on top of 0). */
export const dialLabels = (max: number, majorStep: number) => Array.from({ length: Math.round(max / majorStep) }, (_, k) => k * majorStep);

/** The Measurement Lab instrument's scale: about four numbered values, a half-mark between, set in `step`s. */
export function labScale(max: number, step: number) {
  const major = Math.max(step, Math.round(max / 4));
  const minor = major / 2;
  const marks: Array<{ value: number; major: boolean }> = [];
  for (let v = 0; v <= max; v += minor) marks.push({ value: v, major: v % major === 0 });
  return { major, minor, marks, snap: (v: number) => Math.max(0, Math.min(max, Math.round(v / step) * step)) };
}

/** The estimate slider: its ends (both printed) and where the thumb starts. */
export function estimateSlider(task: { correctAnswer?: number; estimateMin?: number; estimateMax?: number; estimateTolerance?: number; estimateStart?: number }) {
  const actual = task.correctAnswer ?? 6;
  const min = task.estimateMin ?? Math.max(1, actual - 2);
  const max = task.estimateMax ?? actual + 2;
  const tolerance = task.estimateTolerance ?? 1;
  const start = Math.min(max, Math.max(min, task.estimateStart ?? actual));
  return { actual, min, max, tolerance, start };
}
