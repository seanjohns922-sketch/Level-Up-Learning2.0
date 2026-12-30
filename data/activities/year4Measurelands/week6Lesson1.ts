import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { UNIT_PAIRS, CONVERT_MCQ, CONVERT_BUILD, shuffle, choose, type ConvertBuildItem } from "@/data/activities/year4Measurelands/week6Common";

// ── Measurelands · Level 4 · Week 6 · Lesson 1 — "Convert Time" (AC9M4M03) ──
// Convert between common units of time. Friendly numbers, no drills.
//   A. matchUnits    — connect equivalent units.
//   B. convert       — which conversion is correct? (MCQ)
//   C. convertBuild  — type the number that completes a conversion (multiples and halves).

type TimeTask = Extract<PracticeTask, { kind: "timeQuest" }>;

type LessonMemory = { introShown: boolean; cursor: number; built: string[] };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"matchUnits" | "convert" | "convertBuild"> = ["matchUnits", "convert", "convertBuild", "matchUnits", "convert", "convertBuild"];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0, built: [] };
  lessonMemory.set(lessonId, created);
  return created;
}

function buildIntroTask(): TimeTask {
  return {
    kind: "timeQuest",
    scene: "intro",
    prompt: "Time is connected.",
    speakText:
      "Professor Gauge says: time is connected. Small units combine to make bigger ones. Sixty seconds make one minute, sixty minutes make one hour, twenty four hours make one day, and seven days make one week.",
    badgeLabel: "Meazurex Mission",
    feedback: { correct: "Let's convert!", wrong: "Let's convert!" },
  };
}

// Activity A — Match the Time Units.
function buildMatchTask(): TimeTask {
  const pairs = shuffle(UNIT_PAIRS).slice(0, 4);
  return {
    kind: "timeQuest",
    scene: "matchUnits",
    prompt: "Match the equal time units.",
    speakText: "Tap a small unit, then tap the bigger unit that equals it.",
    badgeLabel: "Match the Time Units",
    unitPairs: pairs,
    feedback: { correct: "All matched — those units are equal!", wrong: "Not equal — try another match." },
  };
}

// Activity B — Which Conversion Is Correct?
function buildConvertTask(q = choose(CONVERT_MCQ)): TimeTask {
  return {
    kind: "timeQuest",
    scene: "convert",
    prompt: q.prompt,
    speakText: `${q.prompt} Which conversion is correct?`,
    badgeLabel: "Which Conversion Is Correct?",
    options: shuffle([q.correct, ...shuffle(q.distractors).slice(0, 2)]),
    correctOption: q.correct,
    feedback: { correct: `Yes — ${q.prompt.replace(" = ?", "")} = ${q.correct}.`, wrong: `Remember the time units — it's ${q.correct}.` },
  };
}

/** A time-builder conversion this lesson has not asked yet (until every one has been asked). */
function freshBuild(memory: LessonMemory): ConvertBuildItem {
  const unused = CONVERT_BUILD.filter((q) => !memory.built.includes(q.prompt));
  const q = choose(unused.length ? unused : [...CONVERT_BUILD]);
  memory.built = unused.length ? [...memory.built, q.prompt] : [q.prompt];
  return q;
}

// Activity C — Time Builder (type the number).
function buildBuildTask(q: ConvertBuildItem): TimeTask {
  return {
    kind: "timeQuest",
    scene: "convertBuild",
    prompt: q.prompt,
    speakText: `${q.prompt.replace("½", " and a half")} Type the number.`,
    badgeLabel: "Time Builder",
    answerNumber: q.ans,
    answerUnitWord: q.unit,
    feedback: { correct: `Yes — ${q.prompt.replace(" = ? ", " = ").replace(q.unit, `${q.ans} ${q.unit}`)}.`, wrong: `Count the units carefully — it's ${q.ans} ${q.unit}.` },
  };
}

export function generateY4MeasurelandsWeek6Lesson1Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) { memory.introShown = true; return buildIntroTask(); }
  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  if (activity === "convert") return buildConvertTask();
  if (activity === "convertBuild") return buildBuildTask(freshBuild(memory));
  return buildMatchTask();
}

export function resetY4MeasurelandsWeek6Lesson1TaskSessionState() { lessonMemory.clear(); }

export function buildY4MeasurelandsWeek6Lesson1QuizTasks(): PracticeTask[] {
  // Distinct conversions only: no repeated question, and no "set the number" item that restates a choice item.
  const [c1, c2, c3] = shuffle(CONVERT_MCQ);
  const asked = new Set([c1, c2, c3].map((q) => q!.correct));
  const [b1, b2] = shuffle(CONVERT_BUILD.filter((q) => !asked.has(`${q.ans} ${q.unit}`)));
  return [buildConvertTask(c1), buildBuildTask(b1), buildConvertTask(c2), buildBuildTask(b2), buildConvertTask(c3)];
}
