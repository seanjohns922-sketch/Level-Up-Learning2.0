import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { y4WithoutRepeats } from "@/data/activities/year4Measurelands/quizRepeats";
import { angleFigure, apartFigure, lineFigure, rayFigure, shuffle, choose, ANGLE_OBJECTS, type AngleType, type Figure } from "@/data/activities/year4Measurelands/week7Common";

// ── Measurelands · Level 4 · Week 7 · Lesson 1 — "Meet Angles" (AC9M4M04) ──
// Recognise angles as measures of turn. Tap the angle, not the line.
// No figure carries an arc or a picture, so the child has to find two arms that meet at a point.
//   A. find the angle (angle vs a straight line, a single ray or two lines that do not meet)
//   B. which shows a turn?
//   C. find the angle in a Measurelands object

type AngleTask = Extract<PracticeTask, { kind: "angleQuest" }>;

type LessonMemory = { introShown: boolean; cursor: number };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"find" | "turn" | "object"> = ["find", "turn", "object", "find", "turn", "object"];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0 };
  lessonMemory.set(lessonId, created);
  return created;
}

function buildIntroTask(): AngleTask {
  return {
    kind: "angleQuest",
    scene: "intro",
    prompt: "An angle measures how much something turns.",
    speakText:
      "Professor Gauge says: angles measure how much something turns. Think of a door opening — as it swings, the angle grows. An angle is the opening between two lines, not the length of the lines.",
    badgeLabel: "Meazurex Mission",
    feedback: { correct: "Let's explore!", wrong: "Let's explore!" },
  };
}

/** Two of: a straight line, a single ray, two arms that do not meet. */
function distractors(): Figure[] {
  return shuffle([lineFigure(), rayFigure(), apartFigure()]).slice(0, 2);
}

// Activity A — Which one is an angle?
function buildFindTask(): AngleTask {
  const angle = { ...angleFigure(choose(["acute", "obtuse"] as AngleType[])) };
  const figs = shuffle([angle, ...distractors()]);
  return {
    kind: "angleQuest",
    scene: "pickAngle",
    prompt: "Which one is an angle?",
    speakText: "An angle is a turn between two lines that meet at a point. Which one is an angle?",
    badgeLabel: "Find the Angle",
    figures: figs,
    correctId: angle.id,
    feedback: { correct: "Yes — two lines meeting at a point make a turn: an angle.", wrong: "An angle needs two lines that meet at a point and make a turn." },
  };
}

// Activity B — Which shows a turn?
function buildTurnTask(): AngleTask {
  const angle = { ...angleFigure(choose(["acute", "obtuse", "reflex"] as AngleType[])) };
  const figs = shuffle([angle, ...distractors()]);
  return {
    kind: "angleQuest",
    scene: "pickAngle",
    prompt: "Which picture shows a turn?",
    speakText: "An angle shows a turn. Which picture shows something turning?",
    badgeLabel: "Which Shows a Turn?",
    figures: figs,
    correctId: angle.id,
    feedback: { correct: "Yes — that shows a turn between two lines.", wrong: "A turn needs two lines that meet at a point and open apart." },
  };
}

// Activity C — Find the angle in a Measurelands object.
// The object is shown (as its picture) above the choices, so only objects whose
// picture visibly opens into an angle are used, each with the angle type its
// picture shows.
const PICTURED_ANGLE_OBJECTS: ReadonlyArray<{ label: string; type: AngleType; plural: boolean }> = [
  { label: "scissors", type: "acute", plural: true },
  { label: "clock hands", type: "acute", plural: true },
  { label: "fan", type: "obtuse", plural: false },
  { label: "open book", type: "obtuse", plural: false },
];

function buildObjectTask(): AngleTask {
  const pictured = choose([...PICTURED_ANGLE_OBJECTS]);
  const obj = ANGLE_OBJECTS.find((o) => o.label === pictured.label)!;
  const angle = angleFigure(pictured.type);
  const figs = shuffle([angle, ...distractors()]);
  const makes = pictured.plural ? "make" : "makes";
  return {
    kind: "angleQuest",
    scene: "pickAngle",
    prompt: `The ${obj.label} ${makes} an angle. Which picture shows an angle?`,
    speakText: `Look at the ${obj.label}. It ${makes} an angle. Which picture shows an angle?`,
    badgeLabel: "Find Angles Around Measurelands",
    context: { label: obj.label, emoji: obj.emoji },
    figures: figs,
    correctId: angle.id,
    feedback: { correct: `Yes — like the ${obj.label}, two lines meet at a point and open into an angle.`, wrong: "Look for two lines that meet at a point and make a turn." },
  };
}

export function generateY4MeasurelandsWeek7Lesson1Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) { memory.introShown = true; return buildIntroTask(); }
  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  if (activity === "turn") return buildTurnTask();
  if (activity === "object") return buildObjectTask();
  return buildFindTask();
}

export function resetY4MeasurelandsWeek7Lesson1TaskSessionState() { lessonMemory.clear(); }

export function buildY4MeasurelandsWeek7Lesson1QuizTasks(): PracticeTask[] {
  // Redraw until no question repeats within this lesson's quiz slots.
  return y4WithoutRepeats(() => {
    return [buildFindTask(), buildTurnTask(), buildObjectTask(), buildFindTask(), buildTurnTask()];
  });
}
