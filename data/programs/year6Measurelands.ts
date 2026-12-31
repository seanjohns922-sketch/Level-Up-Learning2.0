import { normalizeWeekPlans } from "./buildProgram";
import type { CurriculumCode, Lesson, WeekPlan } from "./year1";

// Measurelands Level 6 (Year 6) — AC v9 physical measurement.
const YEAR6_MEASURELANDS_CURRICULUM: CurriculumCode[] = [
  "AC9M6M01",
  "AC9M6M02",
  "AC9M6M03",
  "AC9M6M04",
];

const WEEK_CURRICULUM: readonly CurriculumCode[][] = [
  ["AC9M6M02"], ["AC9M6M02"], ["AC9M6M02"], ["AC9M6M01"],
  ["AC9M6M03"], ["AC9M6M04"], YEAR6_MEASURELANDS_CURRICULUM,
  YEAR6_MEASURELANDS_CURRICULUM,
];

const WEEK_PLANS = [
  {
    topic: "Area Formula",
    focus: "Discover and use Area = Length × Width.",
    lessons: [
      ["Discover the Formula", "Rows and columns become length × width."],
      ["Calculate Area", "Use the rectangle area formula."],
      ["Area Investigations", "Solve practical rectangle area problems."],
    ],
  },
  {
    topic: "Composite Area",
    focus: "Split composite rectangles, calculate each part, then combine.",
    lessons: [
      ["Split the Shape", "Break composite rectangles into simpler parts."],
      ["Find Composite Area", "Calculate and combine rectangle areas."],
      ["Design Problems", "Use composite area in gardens, buildings and playgrounds."],
    ],
  },
  {
    topic: "Area Design Lab",
    focus: "Apply the rectangle area formula to practical designs and constraints.",
    lessons: [
      ["Area Design Choices", "Choose dimensions and apply the rectangle area formula."],
      ["Composite Area", "Combine rectangle areas in practical layouts."],
      ["Area Constraints", "Compare valid designs and justify the best solution."],
    ],
  },
  {
    topic: "Measurement Lab",
    focus: "Convert metric units by using instruments (tape, scale, jug).",
    lessons: [
      ["Length Lab", "Convert length on a tape measure (cm↔m)."],
      ["Mass & Capacity Lab", "Convert mass and capacity on a scale and jug."],
      ["Lab Challenges", "Use decimals to solve real conversion problems."],
    ],
  },
  {
    topic: "Time Master",
    focus: "Combine 24-hour time, elapsed time and timetables in real investigations.",
    lessons: [
      ["Plan the Journey", "Compare 24-hour timetables and pick the best service."],
      ["Multi-Step Time Problems", "Plan multi-leg trips: start, finish and total time."],
      ["Master Time Mission", "Combine every time skill in a rich investigation."],
    ],
  },
  {
    topic: "Angle Reasoning",
    focus: "Find missing angles by reasoning with 180° and 360°.",
    lessons: [
      ["Angles on a Straight Line", "Find missing angles that total 180°."],
      ["Angles Around a Point", "Find missing angles that total 360°."],
      ["Angle Investigations", "Reason about angles in real structures."],
    ],
  },
  {
    topic: "Measurement Mastery",
    focus: "Choose the best mathematical strategy, then combine strands to solve.",
    lessons: [
      ["Choose the Strategy", "Read a problem, choose area, perimeter or a conversion, then solve it."],
      ["Optimise the Solution", "Choose the right unit or the smartest first step, then solve it."],
      ["Master Engineer Challenge", "Combine strands in an authentic investigation."],
    ],
  },
  {
    topic: "Master Measurement Project",
    focus: "Use everything you've learned to complete authentic engineering projects.",
    lessons: [
      ["Design the Community Park", "Plan a real project — choose the right measurement for each need."],
      ["Engineer the School", "Combine area, conversions, time and angles to design real spaces."],
      ["Master Measurelands Mission", "One coherent project across every strand — then graduate."],
    ],
  },
] as const;

function buildLesson(week: number, lesson: number): Lesson {
  const weekPlan = WEEK_PLANS[week - 1];
  const lessonPlan = weekPlan.lessons[lesson - 1];
  return {
    id: `y6-measurement-w${week}-l${lesson}`,
    week,
    lesson,
    title: lessonPlan[0],
    focus: lessonPlan[1],
    activityIdeas: [
      "Reason about the problem.",
      "Choose an efficient strategy.",
      "Solve and justify the measurement decision.",
    ],
    curriculum: WEEK_CURRICULUM[week - 1]!,
  };
}

const YEAR6_MEASURELANDS_RAW: WeekPlan[] = Array.from({ length: 8 }, (_, index) => {
  const week = index + 1;
  const weekPlan = WEEK_PLANS[index];
  return {
    id: `y6-measurement-w${week}`,
    week,
    topic: weekPlan.topic,
    focus: weekPlan.focus,
    curriculum: WEEK_CURRICULUM[index]!,
    lessons: [1, 2, 3].map((lesson) => buildLesson(week, lesson)),
  };
});

export const YEAR6_MEASURELANDS_PROGRAM = normalizeWeekPlans(
  6,
  YEAR6_MEASURELANDS_RAW,
);

export const YEAR6_MEASURELANDS_META = {
  realm: "Measurelands",
  strand: "Measurement",
  levelLabel: "Level 6",
  legend: "Meazurex Timewielder",
  legendLine: "Meazurex",
  curriculum: YEAR6_MEASURELANDS_CURRICULUM,
} as const;
