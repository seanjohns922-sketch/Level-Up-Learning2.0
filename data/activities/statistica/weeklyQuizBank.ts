import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { STATISTICA_PROGRAMS } from "@/data/programs/statistica";
import { buildStatisticaLevel1WeeklyQuiz } from "@/data/activities/statistica/level1";
import { getStatisticaLevel2QuizTasks } from "@/data/activities/statistica/level2";
import { getStatisticaLevel3QuizTasks } from "@/data/activities/statistica/level3";
import { buildStatisticaLevel4WeeklyQuiz } from "@/data/activities/statistica/level4";
import { buildStatisticaLevel5WeeklyQuiz } from "@/data/activities/statistica/level5";

export type StatisticaQuizLevel = 1 | 2 | 3 | 4 | 5 | 6;

const CONTEXTS = [
  "class pets",
  "lunch choices",
  "playground games",
  "library books",
  "garden insects",
] as const;

function feedback(correct: string, wrong: string) {
  return { correct, wrong };
}

function options(values: readonly string[]) {
  return values.map((label, index) => ({ id: String(index), label }));
}

function yearSixTask(week: number, lesson: number, variant: number): PracticeTask {
  const context = CONTEXTS[variant];
  const title = STATISTICA_PROGRAMS[6][week - 1]!.lessons[lesson - 1]!.title;
  if (week === 1) {
    const continuous = (variant + lesson) % 2 === 0;
    return {
      kind: "statisticaClassify",
      prompt: `${title}: decide how to collect and compare ${context}.`,
      speakText: `Distinguish measurements from counts and check that the comparison is fair.`,
      target: 1,
      variable: continuous ? `Time spent on ${context}` : `Number of ${context} events`,
      examples: continuous ? "12.4, 15.8, 9.6 minutes" : "4, 7, 5 events",
      supportingDetails: [{ label: "Comparison rule", value: "Both groups must use the same definition and collection period." }],
      options: options(["Continuous measurement", "Discrete count", "Categorical label"]),
      correctOptionIds: [continuous ? "0" : "1"],
      feedback: feedback("You classified the data and protected the fairness of the comparison.", "Measurements can take values between whole numbers; counts cannot."),
    };
  }
  if (week <= 3) {
    const a = [2, 3, 3, 4, 8].map((value) => value + variant);
    const b = [1, 3, 4, 5, 7].map((value) => value + variant);
    const catsA = a.map((value, index) => ({ id: `a${index}`, label: String(index + 1), color: "#20b486", count: value }));
    const catsB = b.map((value, index) => ({ id: `b${index}`, label: String(index + 1), color: "#6c63d9", count: value }));
    return {
      kind: "statisticaShape",
      mode: week === 2 ? "variation" : "compare",
      prompt: `${title}: compare both ${context} distributions.`,
      speakText: `Use mode, range and shape together before selecting a conclusion.`,
      target: 1,
      display: "columns",
      categories: catsA,
      categoriesB: catsB,
      setLabelA: "Group A",
      setLabelB: "Group B",
      options: options(["Group A has a clearer peak while both groups vary.", "The colours prove Group B is better.", "One tallest bar describes the entire distribution."]),
      correctOptionIds: ["0"],
      feedback: feedback("You compared more than one feature of the distributions.", "Use mode, range and overall shape, not a single bar."),
    };
  }
  const earlier = 64 + variant;
  const current = 61 + variant;
  const axisMin = week === 5 ? 60 : undefined;
  return {
    kind: "statisticaMediaAnalysis",
    mode: week === 4 ? (lesson === 1 ? "method" : lesson === 2 ? "conclusion" : "defend") : lesson === 1 ? "distortion" : lesson === 2 ? "quantify" : "repair",
    prompt: `${title}: evaluate the ${context} report.`,
    speakText: `Compare the claim, collection method, exact values and visual scale.`,
    target: 1,
    claim: `The current result is unbelievably better than before.`,
    data: { title: `${context} result`, labels: ["Earlier", "Current"], values: [earlier, current], unit: "points" },
    display: "columns",
    axisMin,
    sample: week === 4 ? "The organiser asked 12 volunteers from its own club." : undefined,
    method: week === 4 ? "Voluntary response survey" : "Same measure on both dates",
    evidenceNote: `The exact difference is ${earlier - current} points.`,
    options: options(week === 4 ? ["The sample and method are too narrow for the broad claim.", "The claim is proven because two values are shown.", "The graph colour guarantees accuracy."] : [`The truncated axis exaggerates a ${earlier - current}-point difference.`, "Horizontal labels make the graph misleading.", "Different values are never allowed in a graph."]),
    correctOptionIds: ["0"],
    feedback: feedback("You tested the claim against the method, values and representation.", "Identify the precise source of distortion or weakness and quantify its effect."),
  };
}

export function getStatisticaWeeklyQuizTasks(level: number, week: number): PracticeTask[] | null {
  if (!Number.isInteger(level) || level < 1 || level > 6 || !Number.isInteger(week) || week < 1 || week > 5) return null;
  if (level === 1) return buildStatisticaLevel1WeeklyQuiz(week);
  if (level === 2) return getStatisticaLevel2QuizTasks(week);
  if (level === 3) return getStatisticaLevel3QuizTasks(week);
  if (level === 4) return buildStatisticaLevel4WeeklyQuiz(week);
  if (level === 5) return buildStatisticaLevel5WeeklyQuiz(week);
  // Levels 1 to 5 build their quizzes from their own lessons (level1.ts to level5.ts).
  return [1, 2, 3].flatMap((lesson) =>
    Array.from({ length: 5 }, (_, variant) => yearSixTask(week, lesson, variant)),
  );
}

export const STATISTICA_WEEKLY_QUIZ_FORMS = ([1, 2, 3, 4, 5, 6] as const).flatMap((level) =>
  [1, 2, 3, 4, 5].map((week) => ({ level, week, tasks: getStatisticaWeeklyQuizTasks(level, week)! })),
);
