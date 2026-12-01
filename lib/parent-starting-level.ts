/**
 * The parent starting level calculator: a school report result in, one level out.
 * These levels are RELIQ's judgement, not an official conversion. They start low
 * on purpose, because the check can move a child up but never down.
 */

export type AustralianState = "VIC" | "NSW" | "QLD" | "WA" | "SA" | "TAS" | "ACT" | "NT";

export type ReportResult = { label: string; value: string };

type StateReport = {
  name: string;
  /** What the state calls the first year of school. */
  firstYear: string;
  resultLabel: string;
  /** The results a parent can choose, or none where we can't be sure what they mean. */
  results: (year: number) => readonly ReportResult[];
};

/** Only Victorian reports give a level. A grade or rating is not one. */
export const DEFAULT_RESULT_LABEL = "Maths result on the report";

/** A result we can't turn into a level, such as an ACT "P". */
export const RESULT_NOT_LISTED = "not-listed";

function worded(...labels: string[]): readonly ReportResult[] {
  return labels.map((label, index) => ({ label, value: String(index) }));
}

function graded(...meanings: string[]) {
  return worded(...["A", "B", "C", "D", "E"].map((grade, index) => meanings[index] ? `${grade} · ${meanings[index]}` : grade));
}

const VIC_SCORES: readonly ReportResult[] = [
  { label: "Below 1.0", value: "0" },
  ...Array.from({ length: 14 }, (_, index) => {
    const score = (1 + index / 2).toFixed(1);
    return { label: score, value: score };
  }),
  { label: "8.0 or above", value: "8.0" },
];

const NSW_GRADES = graded("Outstanding", "High", "Expected", "Basic", "Limited");
const QLD_GRADES = graded();
const WA_GRADES = graded("Excellent", "High", "Satisfactory", "Limited", "Very low");
const SA_GRADES = graded("Excellent", "Good", "Satisfactory", "Partial", "Minimal");
const TAS_RATINGS = worded("Well above", "Above", "At", "Approaching", "Below");
const ACT_GRADES = graded("Outstanding", "High", "Achieved", "Partly achieved", "Limited");

export const STATE_REPORTS: Readonly<Record<AustralianState, StateReport>> = {
  VIC: { name: "Victoria", firstYear: "Prep", resultLabel: "Maths level on the report", results: () => VIC_SCORES },
  NSW: { name: "New South Wales", firstYear: "Kindergarten", resultLabel: DEFAULT_RESULT_LABEL, results: () => NSW_GRADES },
  // Years 1 and 2 use words we haven't been able to confirm officially.
  QLD: { name: "Queensland", firstYear: "Prep", resultLabel: DEFAULT_RESULT_LABEL, results: (year) => (year <= 2 ? [] : QLD_GRADES) },
  WA: { name: "Western Australia", firstYear: "Pre-primary", resultLabel: DEFAULT_RESULT_LABEL, results: () => WA_GRADES },
  SA: { name: "South Australia", firstYear: "Reception", resultLabel: DEFAULT_RESULT_LABEL, results: () => SA_GRADES },
  TAS: { name: "Tasmania", firstYear: "Prep", resultLabel: DEFAULT_RESULT_LABEL, results: () => TAS_RATINGS },
  ACT: { name: "Australian Capital Territory", firstYear: "Kindergarten", resultLabel: DEFAULT_RESULT_LABEL, results: () => ACT_GRADES },
  // We haven't been able to confirm what an NT grade means.
  NT: { name: "Northern Territory", firstYear: "Transition", resultLabel: DEFAULT_RESULT_LABEL, results: () => [] },
};

export const AUSTRALIAN_STATES = Object.keys(STATE_REPORTS) as AustralianState[];

/** Levels below the report's school year, from the highest result to the lowest. */
const LEVELS_BELOW_YEAR = [0, 1, 1, 2, 3] as const;

/** The lowest result that still means a child is on track. */
const ON_TRACK_RESULT = 2;

export type StartingLevelAnswer =
  | { kind: "incomplete" }
  | { kind: "ask-teacher" }
  | { kind: "level"; level: number; checkWithTeacher: boolean };

/** Level 0 is Ground. Year 0 is the first year of school. */
export function startingLevelFromReport(state: AustralianState | null, year: number | null, result: string): StartingLevelAnswer {
  if (!state || year === null) return { kind: "incomplete" };
  if (year === 0) return { kind: "level", level: 0, checkWithTeacher: false };

  const results = STATE_REPORTS[state].results(year);
  if (results.length === 0 || result === RESULT_NOT_LISTED) return { kind: "ask-teacher" };
  if (!results.some(({ value }) => value === result)) return { kind: "incomplete" };

  if (state === "VIC") {
    const level = Math.min(Math.floor(Number(result)), year);
    return { kind: "level", level, checkWithTeacher: level === 0 || level <= year - 2 };
  }

  const position = Number(result);
  const onTrack = position <= ON_TRACK_RESULT;
  // The check can't move a child up from Ground, so an on-track child never starts there.
  const lowestLevel = onTrack ? 1 : 0;
  return { kind: "level", level: Math.max(lowestLevel, year - LEVELS_BELOW_YEAR[position]!), checkWithTeacher: !onTrack };
}

/** Only Victorian reports use curriculum levels, so other states ask about year levels. */
export function teacherLevelMessage(childName: string, state: AustralianState | null) {
  const level = state === "VIC" ? "curriculum level" : "year level of maths work";
  return `Hi, we're setting up RELIQ maths at home. Which ${level} should ${childName} be working on now in each area: number, algebra, measurement, space, statistics and probability? Thank you.`;
}
