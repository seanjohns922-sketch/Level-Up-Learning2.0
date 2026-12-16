import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { YEAR5_MEASURELANDS_PROGRAM } from "@/data/programs/year5Measurelands";
import {
  buildY5MeasurelandsWeek1Lesson1QuizTasks,
  generateY5MeasurelandsWeek1Lesson1Task,
  resetY5MeasurelandsWeek1Lesson1TaskSessionState,
} from "@/data/activities/year5Measurelands/week1Lesson1";
import {
  buildY5MeasurelandsWeek1Lesson2QuizTasks,
  generateY5MeasurelandsWeek1Lesson2Task,
  resetY5MeasurelandsWeek1Lesson2TaskSessionState,
} from "@/data/activities/year5Measurelands/week1Lesson2";
import {
  buildY5MeasurelandsWeek1Lesson3QuizTasks,
  generateY5MeasurelandsWeek1Lesson3Task,
  resetY5MeasurelandsWeek1Lesson3TaskSessionState,
} from "@/data/activities/year5Measurelands/week1Lesson3";
import {
  buildY5MeasurelandsWeek2Lesson1QuizTasks,
  generateY5MeasurelandsWeek2Lesson1Task,
  resetY5MeasurelandsWeek2Lesson1TaskSessionState,
} from "@/data/activities/year5Measurelands/week2Lesson1";
import {
  buildY5MeasurelandsWeek2Lesson2QuizTasks,
  generateY5MeasurelandsWeek2Lesson2Task,
  resetY5MeasurelandsWeek2Lesson2TaskSessionState,
} from "@/data/activities/year5Measurelands/week2Lesson2";
import {
  buildY5MeasurelandsWeek2Lesson3QuizTasks,
  generateY5MeasurelandsWeek2Lesson3Task,
  resetY5MeasurelandsWeek2Lesson3TaskSessionState,
} from "@/data/activities/year5Measurelands/week2Lesson3";
import {
  buildY5MeasurelandsWeek3Lesson1QuizTasks,
  generateY5MeasurelandsWeek3Lesson1Task,
  resetY5MeasurelandsWeek3Lesson1TaskSessionState,
} from "@/data/activities/year5Measurelands/week3Lesson1";
import {
  buildY5MeasurelandsWeek3Lesson2QuizTasks,
  generateY5MeasurelandsWeek3Lesson2Task,
  resetY5MeasurelandsWeek3Lesson2TaskSessionState,
} from "@/data/activities/year5Measurelands/week3Lesson2";
import {
  buildY5MeasurelandsWeek3Lesson3QuizTasks,
  generateY5MeasurelandsWeek3Lesson3Task,
  resetY5MeasurelandsWeek3Lesson3TaskSessionState,
} from "@/data/activities/year5Measurelands/week3Lesson3";
import {
  buildY5MeasurelandsWeek4Lesson1QuizTasks,
  generateY5MeasurelandsWeek4Lesson1Task,
  resetY5MeasurelandsWeek4Lesson1TaskSessionState,
} from "@/data/activities/year5Measurelands/week4Lesson1";
import {
  buildY5MeasurelandsWeek4Lesson2QuizTasks,
  generateY5MeasurelandsWeek4Lesson2Task,
  resetY5MeasurelandsWeek4Lesson2TaskSessionState,
} from "@/data/activities/year5Measurelands/week4Lesson2";
import {
  buildY5MeasurelandsWeek4Lesson3QuizTasks,
  generateY5MeasurelandsWeek4Lesson3Task,
  resetY5MeasurelandsWeek4Lesson3TaskSessionState,
} from "@/data/activities/year5Measurelands/week4Lesson3";
import {
  buildY5MeasurelandsWeek5Lesson1QuizTasks,
  generateY5MeasurelandsWeek5Lesson1Task,
  resetY5MeasurelandsWeek5Lesson1TaskSessionState,
} from "@/data/activities/year5Measurelands/week5Lesson1";
import {
  buildY5MeasurelandsWeek5Lesson2QuizTasks,
  generateY5MeasurelandsWeek5Lesson2Task,
  resetY5MeasurelandsWeek5Lesson2TaskSessionState,
} from "@/data/activities/year5Measurelands/week5Lesson2";
import {
  buildY5MeasurelandsWeek5Lesson3QuizTasks,
  generateY5MeasurelandsWeek5Lesson3Task,
  resetY5MeasurelandsWeek5Lesson3TaskSessionState,
} from "@/data/activities/year5Measurelands/week5Lesson3";
import {
  buildY5MeasurelandsWeek6Lesson1QuizTasks,
  generateY5MeasurelandsWeek6Lesson1Task,
  resetY5MeasurelandsWeek6Lesson1TaskSessionState,
} from "@/data/activities/year5Measurelands/week6Lesson1";
import {
  buildY5MeasurelandsWeek6Lesson2QuizTasks,
  generateY5MeasurelandsWeek6Lesson2Task,
  resetY5MeasurelandsWeek6Lesson2TaskSessionState,
} from "@/data/activities/year5Measurelands/week6Lesson2";
import {
  buildY5MeasurelandsWeek6Lesson3QuizTasks,
  generateY5MeasurelandsWeek6Lesson3Task,
  resetY5MeasurelandsWeek6Lesson3TaskSessionState,
} from "@/data/activities/year5Measurelands/week6Lesson3";
import {
  buildY5MeasurelandsWeek7Lesson1QuizTasks,
  generateY5MeasurelandsWeek7Lesson1Task,
  resetY5MeasurelandsWeek7Lesson1TaskSessionState,
} from "@/data/activities/year5Measurelands/week7Lesson1";
import {
  buildY5MeasurelandsWeek7Lesson2QuizTasks,
  generateY5MeasurelandsWeek7Lesson2Task,
  resetY5MeasurelandsWeek7Lesson2TaskSessionState,
} from "@/data/activities/year5Measurelands/week7Lesson2";
import {
  buildY5MeasurelandsWeek7Lesson3QuizTasks,
  generateY5MeasurelandsWeek7Lesson3Task,
  resetY5MeasurelandsWeek7Lesson3TaskSessionState,
} from "@/data/activities/year5Measurelands/week7Lesson3";
import {
  buildY5MeasurelandsWeek8Lesson1QuizTasks,
  generateY5MeasurelandsWeek8Lesson1Task,
  resetY5MeasurelandsWeek8Lesson1TaskSessionState,
} from "@/data/activities/year5Measurelands/week8Lesson1";
import {
  buildY5MeasurelandsWeek8Lesson2QuizTasks,
  generateY5MeasurelandsWeek8Lesson2Task,
  resetY5MeasurelandsWeek8Lesson2TaskSessionState,
} from "@/data/activities/year5Measurelands/week8Lesson2";
import {
  buildY5MeasurelandsWeek8Lesson3QuizTasks,
  generateY5MeasurelandsWeek8Lesson3Task,
  resetY5MeasurelandsWeek8Lesson3TaskSessionState,
} from "@/data/activities/year5Measurelands/week8Lesson3";

// Measurelands Level 5 (Year 5) — registry.
//
// Every lesson resolves inside realm_id=measurement. Unbuilt weeks use a
// non-runnable placeholder (no XP, save, completion, unlock or quiz data);
// built lessons replace their placeholder via BUILT_LESSONS below.

// Built lessons replace their placeholder entry with a real generator. Add a row
// here as each Level 5 lesson ships.
const BUILT_LESSONS: Record<
  string,
  Pick<
    Y5MeasurelandsLessonEntry,
    "generate" | "reset" | "quizContributionBuilder" | "practisedSkills" | "completionTitle" | "unlockMessage"
  >
> = {
  "y5-measurement-w1-l1": {
    generate: generateY5MeasurelandsWeek1Lesson1Task,
    reset: resetY5MeasurelandsWeek1Lesson1TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek1Lesson1QuizTasks,
    practisedSkills: [
      "Choose the most appropriate metric unit",
      "Sort objects by the best measuring unit",
      "Spot an unsuitable unit and correct it",
    ],
    completionTitle: "Choose the Best Unit Complete!",
    unlockMessage: "Lesson 2 unlocked.",
  },
  "y5-measurement-w1-l2": {
    generate: generateY5MeasurelandsWeek1Lesson2Task,
    reset: resetY5MeasurelandsWeek1Lesson2TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek1Lesson2QuizTasks,
    practisedSkills: [
      "Choose a smaller unit when accuracy matters",
      "Pick the better unit for a task",
      "Recognise which unit gives more detail",
    ],
    completionTitle: "Smaller Units for Accuracy Complete!",
    unlockMessage: "Lesson 3 unlocked.",
  },
  "y5-measurement-w1-l3": {
    generate: generateY5MeasurelandsWeek1Lesson3Task,
    reset: resetY5MeasurelandsWeek1Lesson3TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek1Lesson3QuizTasks,
    practisedSkills: [
      "Choose the right tool and unit together",
      "Select appropriate units in science contexts",
      "Justify a measurement choice",
    ],
    completionTitle: "Metric Decisions Complete!",
    unlockMessage: "Weekly Quiz unlocked.",
  },
  "y5-measurement-w2-l1": {
    generate: generateY5MeasurelandsWeek2Lesson1Task,
    reset: resetY5MeasurelandsWeek2Lesson1TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek2Lesson1QuizTasks,
    practisedSkills: [
      "Read a mixed-unit measurement off an instrument",
      "Recognise when a smaller unit adds accuracy",
      "Choose the more accurate measurement",
    ],
    completionTitle: "Measure More Accurately Complete!",
    unlockMessage: "Lesson 2 unlocked.",
  },
  "y5-measurement-w2-l2": {
    generate: generateY5MeasurelandsWeek2Lesson2Task,
    reset: resetY5MeasurelandsWeek2Lesson2TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek2Lesson2QuizTasks,
    practisedSkills: [
      "Read mixed-unit measurements",
      "Compare mixed measurements (both parts)",
      "Match objects to realistic measurements",
    ],
    completionTitle: "Mixed Metric Units Complete!",
    unlockMessage: "Lesson 3 unlocked.",
  },
  "y5-measurement-w2-l3": {
    generate: generateY5MeasurelandsWeek2Lesson3Task,
    reset: resetY5MeasurelandsWeek2Lesson3TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek2Lesson3QuizTasks,
    practisedSkills: [
      "Use precise measurements to solve problems",
      "Compare accurate measurements",
      "Justify a measurement decision",
    ],
    completionTitle: "Precision Challenges Complete!",
    unlockMessage: "Weekly Quiz unlocked.",
  },
  "y5-measurement-w3-l1": {
    generate: generateY5MeasurelandsWeek3Lesson1Task,
    reset: resetY5MeasurelandsWeek3Lesson1TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek3Lesson1QuizTasks,
    practisedSkills: [
      "Recognise equal opposite sides (measure once, use twice)",
      "Calculate perimeter efficiently",
      "Find the perimeter of squares and rectangles",
    ],
    completionTitle: "Efficient Perimeter Complete!",
    unlockMessage: "Lesson 2 unlocked.",
  },
  "y5-measurement-w3-l2": {
    generate: generateY5MeasurelandsWeek3Lesson2Task,
    reset: resetY5MeasurelandsWeek3Lesson2TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek3Lesson2QuizTasks,
    practisedSkills: [
      "Find every outside side of an irregular shape",
      "Calculate the perimeter of L and step shapes",
      "Avoid missing or double-counting sides",
    ],
    completionTitle: "Irregular Perimeters Complete!",
    unlockMessage: "Lesson 3 unlocked.",
  },
  "y5-measurement-w3-l3": {
    generate: generateY5MeasurelandsWeek3Lesson3Task,
    reset: resetY5MeasurelandsWeek3Lesson3TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek3Lesson3QuizTasks,
    practisedSkills: [
      "Solve real-world fencing and path problems",
      "Calculate perimeter of regular and irregular land",
      "Use perimeter to solve survey missions",
    ],
    completionTitle: "Perimeter Problems Complete!",
    unlockMessage: "Weekly Quiz unlocked.",
  },
  "y5-measurement-w4-l1": {
    generate: generateY5MeasurelandsWeek4Lesson1Task,
    reset: resetY5MeasurelandsWeek4Lesson1TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek4Lesson1QuizTasks,
    practisedSkills: [
      "Recognise the rows in a rectangle",
      "Recognise the columns in a rectangle",
      "Use rows and columns to find how many squares",
    ],
    completionTitle: "Rows and Columns Complete!",
    unlockMessage: "Lesson 2 unlocked.",
  },
  "y5-measurement-w4-l2": {
    generate: generateY5MeasurelandsWeek4Lesson2Task,
    reset: resetY5MeasurelandsWeek4Lesson2TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek4Lesson2QuizTasks,
    practisedSkills: [
      "Calculate area as rows × columns",
      "Choose the correct area",
      "Spot the add-instead-of-multiply mistake",
    ],
    completionTitle: "Find the Area Complete!",
    unlockMessage: "Lesson 3 unlocked.",
  },
  "y5-measurement-w4-l3": {
    generate: generateY5MeasurelandsWeek4Lesson3Task,
    reset: resetY5MeasurelandsWeek4Lesson3TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek4Lesson3QuizTasks,
    practisedSkills: [
      "Solve practical area problems",
      "Use area to work out surfaces and carpet",
      "Apply the array strategy to real spaces",
    ],
    completionTitle: "Area Problems Complete!",
    unlockMessage: "Weekly Quiz unlocked.",
  },
  "y5-measurement-w5-l1": {
    generate: generateY5MeasurelandsWeek5Lesson1Task,
    reset: resetY5MeasurelandsWeek5Lesson1TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek5Lesson1QuizTasks,
    practisedSkills: [
      "Decide whether a job needs area or perimeter",
      "Sort jobs by the measurement they need",
      "Recognise when a job needs both",
    ],
    completionTitle: "Area or Perimeter? Complete!",
    unlockMessage: "Lesson 2 unlocked.",
  },
  "y5-measurement-w5-l2": {
    generate: generateY5MeasurelandsWeek5Lesson2Task,
    reset: resetY5MeasurelandsWeek5Lesson2TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek5Lesson2QuizTasks,
    practisedSkills: [
      "Discover that same area can have different perimeter",
      "Compare which shape needs more fencing",
      "Understand area and perimeter are different",
    ],
    completionTitle: "Same Area, Different Perimeter Complete!",
    unlockMessage: "Lesson 3 unlocked.",
  },
  "y5-measurement-w5-l3": {
    generate: generateY5MeasurelandsWeek5Lesson3Task,
    reset: resetY5MeasurelandsWeek5Lesson3TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek5Lesson3QuizTasks,
    practisedSkills: [
      "Choose the correct measurement for a design job",
      "Solve area problems (covering a space)",
      "Solve perimeter problems (fencing a space)",
    ],
    completionTitle: "Design Challenge Complete!",
    unlockMessage: "Weekly Quiz unlocked.",
  },
  "y5-measurement-w6-l1": {
    generate: generateY5MeasurelandsWeek6Lesson1Task,
    reset: resetY5MeasurelandsWeek6Lesson1TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek6Lesson1QuizTasks,
    practisedSkills: [
      "Convert 12-hour time to 24-hour time",
      "Match analog and digital clocks to 24-hour time",
      "Spot an incorrect 24-hour conversion",
    ],
    completionTitle: "24-Hour Time Complete!",
    unlockMessage: "Lesson 2 unlocked.",
  },
  "y5-measurement-w6-l2": {
    generate: generateY5MeasurelandsWeek6Lesson2Task,
    reset: resetY5MeasurelandsWeek6Lesson2TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek6Lesson2QuizTasks,
    practisedSkills: [
      "Decide if a 12-hour and a 24-hour time are the same",
      "Order times written in 12-hour and 24-hour time",
      "Write a 12-hour time in 24-hour time",
    ],
    completionTitle: "Compare Time Systems Complete!",
    unlockMessage: "Lesson 3 unlocked.",
  },
  "y5-measurement-w6-l3": {
    generate: generateY5MeasurelandsWeek6Lesson3Task,
    reset: resetY5MeasurelandsWeek6Lesson3TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek6Lesson3QuizTasks,
    practisedSkills: [
      "Read a 24-hour timetable in 12-hour time",
      "Write midday and midnight times in 24-hour time",
      "Use opening hours to decide if a place is open",
    ],
    completionTitle: "Time Conversion Problems Complete!",
    unlockMessage: "Weekly Quiz unlocked.",
  },
  "y5-measurement-w7-l1": {
    generate: generateY5MeasurelandsWeek7Lesson1Task,
    reset: resetY5MeasurelandsWeek7Lesson1TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek7Lesson1QuizTasks,
    practisedSkills: [
      "Use a protractor: centre, align, read",
      "Read an angle from the correct scale",
      "Spot a protractor reading mistake",
    ],
    completionTitle: "Measure Angles Complete!",
    unlockMessage: "Lesson 2 unlocked.",
  },
  "y5-measurement-w7-l2": {
    generate: generateY5MeasurelandsWeek7Lesson2Task,
    reset: resetY5MeasurelandsWeek7Lesson2TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek7Lesson2QuizTasks,
    practisedSkills: [
      "Construct an angle with a protractor",
      "Build common benchmark angles",
      "Create accurate angles for engineering designs",
    ],
    completionTitle: "Construct Angles Complete!",
    unlockMessage: "Lesson 3 unlocked.",
  },
  "y5-measurement-w7-l3": {
    generate: generateY5MeasurelandsWeek7Lesson3Task,
    reset: resetY5MeasurelandsWeek7Lesson3TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek7Lesson3QuizTasks,
    practisedSkills: [
      "Picture what a target angle looks like",
      "Aim a ray to an angle without a protractor",
      "Check the estimate against a protractor",
    ],
    completionTitle: "Estimate Angles Complete!",
    unlockMessage: "Weekly Quiz unlocked.",
  },
  "y5-measurement-w8-l1": {
    generate: generateY5MeasurelandsWeek8Lesson1Task,
    reset: resetY5MeasurelandsWeek8Lesson1TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek8Lesson1QuizTasks,
    practisedSkills: [
      "Choose the right tool and measurement for a project",
      "Decide area or perimeter for a real layout",
      "Solve authentic park-design problems",
    ],
    completionTitle: "Design the Adventure Park Complete!",
    unlockMessage: "Lesson 2 unlocked.",
  },
  "y5-measurement-w8-l2": {
    generate: generateY5MeasurelandsWeek8Lesson2Task,
    reset: resetY5MeasurelandsWeek8Lesson2TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek8Lesson2QuizTasks,
    practisedSkills: [
      "Choose units and read instruments precisely",
      "Plan with area, perimeter and angles",
      "Combine measurements to solve engineering problems",
    ],
    completionTitle: "Engineering Challenge Complete!",
    unlockMessage: "Lesson 3 unlocked.",
  },
  "y5-measurement-w8-l3": {
    generate: generateY5MeasurelandsWeek8Lesson3Task,
    reset: resetY5MeasurelandsWeek8Lesson3TaskSessionState,
    quizContributionBuilder: buildY5MeasurelandsWeek8Lesson3QuizTasks,
    practisedSkills: [
      "Combine time, capacity, area, perimeter and angles",
      "Choose the correct strategy before solving",
      "Solve multi-step measurement missions",
    ],
    completionTitle: "Master Builder Mission Complete!",
    unlockMessage: "Level 5 Post-Test unlocked.",
  },
};

type Y5MeasurelandsLessonEntry = {
  prefix: string;
  week: number;
  lessonNumber: number;
  title: string;
  subtitle?: string;
  generate: (lessonId: string, difficulty: Difficulty) => PracticeTask;
  reset: () => void;
  practisedSkills?: string[];
  completionTitle: string;
  unlockMessage: string;
  returnRoute: string;
  quizContributionBuilder?: () => PracticeTask[];
  placeholder?: boolean;
};

function getPlannedWeek(week: number) {
  return YEAR5_MEASURELANDS_PROGRAM.find((candidate) => candidate.week === week);
}

function getPlannedLesson(week: number, lessonNumber: number) {
  return getPlannedWeek(week)?.lessons.find((candidate) => candidate.lesson === lessonNumber);
}

function buildPlaceholderTask(_lessonId: string, week: number, lessonNumber: number): PracticeTask {
  const plannedWeek = getPlannedWeek(week);
  const plannedLesson = getPlannedLesson(week, lessonNumber);
  const lessonTitle = plannedLesson?.title ?? `Week ${week} Lesson ${lessonNumber}`;
  const weekTopic = plannedWeek?.topic ?? `Week ${week}`;

  return {
    kind: "measurementCompare",
    scene: "intro",
    prompt: `${lessonTitle} is coming soon.`,
    speakText: `${lessonTitle} is being built for Measurelands Level 5.`,
    badgeLabel: "Measurelands · Level 5",
    introIcon: "🧭",
    introBody: [
      `${weekTopic}: ${lessonTitle}.`,
      plannedLesson?.focus ?? "Level 5 measurement content is coming soon.",
      "This lesson stays in Measurelands — it will not fall back to Number Nexus.",
    ],
    objects: [],
    correctOptionId: "continue",
    feedback: { correct: "Back to week.", wrong: "Back to week." },
  } as PracticeTask;
}

function makePlaceholderEntry(week: number, lessonNumber: number): Y5MeasurelandsLessonEntry {
  const isLastLessonOfWeek = lessonNumber === 3;
  const isLastWeek = week === 8;
  const plannedWeek = getPlannedWeek(week);
  const plannedLesson = getPlannedLesson(week, lessonNumber);
  const title = plannedLesson?.title ?? `Lesson ${lessonNumber}`;
  const subtitle = plannedWeek?.topic ?? `Level 5 — Week ${week}`;

  return {
    prefix: `y5-measurement-w${week}-l${lessonNumber}`,
    week,
    lessonNumber,
    title,
    subtitle,
    generate: (lessonId, difficulty) => buildPlaceholderTask(lessonId, week, lessonNumber),
    reset: () => {},
    quizContributionBuilder: () => [],
    practisedSkills: plannedLesson?.activityIdeas,
    placeholder: true,
    completionTitle: `${title} Complete!`,
    unlockMessage: !isLastLessonOfWeek
      ? `Lesson ${lessonNumber + 1} unlocked.`
      : isLastWeek
        ? "Level 5 Post-Test unlocked."
        : "Weekly Quiz unlocked.",
    returnRoute: `/program?year=Year 5&week=${week}&legacy=1&realm_id=measurement`,
  };
}

const Y5_MEASURELANDS_LESSONS: Y5MeasurelandsLessonEntry[] = [];
for (let week = 1; week <= 8; week += 1) {
  for (let lessonNumber = 1; lessonNumber <= 3; lessonNumber += 1) {
    const entry = makePlaceholderEntry(week, lessonNumber);
    const built = BUILT_LESSONS[entry.prefix];
    Y5_MEASURELANDS_LESSONS.push(built ? { ...entry, ...built, placeholder: false } : entry);
  }
}

export function isY5MeasurelandsLessonId(lessonId: string): boolean {
  return Y5_MEASURELANDS_LESSONS.some((entry) => lessonId.startsWith(entry.prefix));
}

export function isY5MeasurelandsPlaceholderLesson(lessonId: string): boolean {
  const entry = Y5_MEASURELANDS_LESSONS.find((candidate) => lessonId.startsWith(candidate.prefix));
  return entry?.placeholder === true;
}

export function resolveY5MeasurelandsLessonTask(
  lessonId: string,
  difficulty: Difficulty,
): PracticeTask | null {
  const entry = Y5_MEASURELANDS_LESSONS.find((candidate) => lessonId.startsWith(candidate.prefix));
  return entry ? entry.generate(lessonId, difficulty) : null;
}

export function getY5MeasurelandsPractisedSkills(lessonId: string): string[] | undefined {
  return Y5_MEASURELANDS_LESSONS.find((entry) => lessonId.startsWith(entry.prefix))?.practisedSkills;
}

export function getY5MeasurelandsLessonQuizContribution(lessonId: string): PracticeTask[] {
  const entry = Y5_MEASURELANDS_LESSONS.find((candidate) => lessonId.startsWith(candidate.prefix));
  return entry?.quizContributionBuilder?.() ?? [];
}

export type Y5MeasurelandsLessonMeta = Omit<Y5MeasurelandsLessonEntry, "generate" | "reset">;

export function getY5MeasurelandsLessonMeta(lessonId: string): Y5MeasurelandsLessonMeta | null {
  const entry = Y5_MEASURELANDS_LESSONS.find((candidate) => lessonId.startsWith(candidate.prefix));
  if (!entry) return null;
  const { generate: _generate, reset: _reset, ...meta } = entry;
  return meta;
}

export function resetY5MeasurelandsLessonSessionState() {
  Y5_MEASURELANDS_LESSONS.forEach((entry) => entry.reset());
}
