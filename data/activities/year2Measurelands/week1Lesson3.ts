import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";

// ── Measurelands · Level 2 (Year 2) · Week 1 · Lesson 3 — "Measuring Detective" ──
// AC9M2M01 (choose appropriate measuring strategies). Year 2 thinking: not just
// "how long is it?" but "WHICH tool is best, and WHY?" — reasoning about
// appropriate tools for an object's size.
//   A — Choose the Best Tool   (object -> pick the best of 3 tools)
//   B — Why Is This Tool Bad?  (object + a wrong tool -> pick the reason)
//   C — Why Is This Best?      (object + its best tool -> justify "just right")
// Ships on lucide icons; premium tool/object art swaps in later (Codex brief).

type ToolTask = Extract<PracticeTask, { kind: "toolChoice" }>;

// Tools by "reach" (0 tiny … 3 huge). Best tool for a size = matching reach.
const TOOLS: Record<string, { label: string; reach: number }> = {
  cubes: { label: "Cubes", reach: 0 },
  ruler: { label: "Ruler", reach: 1 },
  tape: { label: "Tape Measure", reach: 2 },
  feet: { label: "Footsteps", reach: 2 },
  wheel: { label: "Trundle Wheel", reach: 3 },
};

// Object pool (wide from day one), each with a size 1=small, 2=medium, 3=large.
const whyToolIs = (label: string) => (label.endsWith("s") ? `Why are ${label.toLowerCase()}` : `Why is a ${label.toLowerCase()}`);

/** `distractors`: wrong tools for this object when the size's usual ones would also do the job. */
type Obj = { id: string; label: string; size: 1 | 2 | 3; distractors?: string[] };
const OBJECTS: Obj[] = [
  { id: "eraser", label: "Eraser", size: 1 },
  { id: "pencil", label: "Pencil", size: 1 },
  { id: "book", label: "Book", size: 1 },
  { id: "crayon", label: "Crayon", size: 1 },
  { id: "pencilcase", label: "Pencil Case", size: 1 },
  { id: "bottle", label: "Drink Bottle", size: 1 },
  { id: "chair", label: "Chair", size: 2 },
  { id: "desk", label: "Desk", size: 2 },
  { id: "door", label: "Door", size: 2 },
  { id: "bed", label: "Bed", size: 2 },
  // A classroom is a big space: a trundle wheel is the standard tool for it. A tape measure would also
  // do, so its wrong choices are tools that truly cannot (a ruler, cubes).
  { id: "classroom", label: "Classroom", size: 3, distractors: ["ruler", "cubes"] },
  { id: "car", label: "Car", size: 2 },
  { id: "playground", label: "Playground", size: 3 },
  { id: "oval", label: "School Oval", size: 3 },
  { id: "hallway", label: "Hallway", size: 3 },
  { id: "court", label: "Basketball Court", size: 3 },
  { id: "bridge", label: "Bridge", size: 3 },
];

const BEST_BY_SIZE: Record<1 | 2 | 3, string> = { 1: "ruler", 2: "tape", 3: "wheel" };
// Clearly-wrong distractor tools per size (keeps the best tool unambiguous).
const DISTRACTORS_BY_SIZE: Record<1 | 2 | 3, string[]> = {
  1: ["wheel", "feet"],
  2: ["ruler", "wheel"],
  3: ["ruler", "tape"],
};
// The tools a "Why is this tool bad?" question may name: only ones that truly cannot do the job well.
// Not the tape measure for a big space: it can measure a hallway or a court, just more slowly than a
// trundle wheel, so calling it "too small" would be wrong.
const WHY_BAD_BY_SIZE: Record<1 | 2 | 3, string[]> = {
  1: ["wheel", "feet"],
  2: ["ruler", "wheel"],
  3: ["ruler"],
};

type LessonMemory = { introShown: boolean; cursor: number; lastObjectId: string | null };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"best" | "whyBad" | "whyBest"> = ["best", "whyBad", "best", "whyBest", "whyBad", "best"];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0, lastObjectId: null };
  lessonMemory.set(lessonId, created);
  return created;
}

function randInt(maxExclusive: number) {
  return Math.floor(Math.random() * maxExclusive);
}
function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}
function pickObject(memory: LessonMemory): Obj {
  const pool = OBJECTS.filter((o) => o.id !== memory.lastObjectId);
  const obj = pool[randInt(pool.length)]!;
  memory.lastObjectId = obj.id;
  return obj;
}
const TOOLS_BASE = "/images/measurelands/tools-3d";
const EVERYDAY_BASE = "/images/measurelands/everyday-3d";
function toolImg(id: string) {
  return `${TOOLS_BASE}/tool-${id}.png`;
}
function toolOption(id: string) {
  return { id, label: TOOLS[id]!.label, iconKey: id, imageSrc: toolImg(id) };
}
function toObject(obj: Obj) {
  return { label: obj.label, iconKey: obj.id, imageSrc: `${EVERYDAY_BASE}/object-${obj.id}.png` };
}

// The intro names each tool's job as the lesson marks it: a tape measure for bigger things (a desk, a door),
// a trundle wheel for rooms and big spaces (the classroom's answer).
const INTRO_TOOLS: Array<{ id: string; focus: string }> = [
  { id: "cubes", focus: "tiny things" },
  { id: "ruler", focus: "small things" },
  { id: "tape", focus: "bigger things" },
  { id: "feet", focus: "floors" },
  { id: "wheel", focus: "rooms and big spaces" },
];

function buildIntroTask(): ToolTask {
  return {
    kind: "toolChoice",
    scene: "intro",
    prompt: "Choose the best tool.",
    speakText:
      "A pencil and a playground are both lengths, but we would not measure them the same way. Here are our measuring tools: cubes for tiny things, a ruler for small things, a tape measure for bigger things like a desk or a door, footsteps for floors, and a trundle wheel for rooms and big spaces. Good measurers choose the best tool for the job!",
    introLines: ["A pencil and a playground are both lengths — but we measure them differently.", "Good measurers choose the best tool for the job!"],
    introTools: INTRO_TOOLS.map(({ id, focus }) => ({ id, label: TOOLS[id]!.label, focus, iconKey: id, imageSrc: toolImg(id) })),
    badgeLabel: "Meazurex Mission",
    feedback: { correct: "Let's be measuring detectives!", wrong: "Let's get ready." },
  };
}

// Activity A — choose the best tool for the object.
function buildBestTask(memory: LessonMemory): ToolTask {
  const obj = pickObject(memory);
  const best = BEST_BY_SIZE[obj.size];
  const tools = shuffle([best, ...(obj.distractors ?? DISTRACTORS_BY_SIZE[obj.size])].map(toolOption));
  return {
    kind: "toolChoice",
    scene: "best",
    prompt: `What is the best tool to measure the ${obj.label.toLowerCase()}?`,
    speakText: `What is the best tool to measure the ${obj.label.toLowerCase()}?`,
    badgeLabel: "Choose the Best Tool",
    object: toObject(obj),
    tools,
    correctToolId: best,
    feedback: { correct: `Yes — a ${TOOLS[best]!.label.toLowerCase()} is just right!`, wrong: "Think about the size of the object, then match the tool." },
  };
}

// Activity B — why is this (wrong) tool a bad choice?
function buildWhyBadTask(memory: LessonMemory): ToolTask {
  const obj = pickObject(memory);
  // Only a clearly wrong tool can be called bad: cubes for an eraser or
  // footsteps for a classroom are sensible informal measures (see the intro).
  const wrongId = shuffle(WHY_BAD_BY_SIZE[obj.size])[0]!;
  const wrongReach = TOOLS[wrongId]!.reach;
  const reason = wrongReach < obj.size ? "Too small" : wrongReach > obj.size ? "Too big" : "Hard to use";
  return {
    kind: "toolChoice",
    scene: "whyBad",
    prompt: `${whyToolIs(TOOLS[wrongId]!.label)} a bad tool for the ${obj.label.toLowerCase()}?`,
    speakText: `${whyToolIs(TOOLS[wrongId]!.label)} a bad tool for the ${obj.label.toLowerCase()}?`,
    badgeLabel: "Why Is This Tool Bad?",
    object: toObject(obj),
    wrongTool: { label: TOOLS[wrongId]!.label, iconKey: wrongId, imageSrc: toolImg(wrongId) },
    reasonOptions: ["Too small", "Too big", "Hard to use"],
    correctReason: reason,
    feedback: { correct: "Good detective work!", wrong: "Think about the tool's size next to the object's size." },
  };
}

// Activity C — why is the best tool the best? (justify "just right")
function buildWhyBestTask(memory: LessonMemory): ToolTask {
  const obj = pickObject(memory);
  const best = BEST_BY_SIZE[obj.size];
  return {
    kind: "toolChoice",
    scene: "whyBest",
    prompt: `A ${TOOLS[best]!.label.toLowerCase()} is the best tool for the ${obj.label.toLowerCase()}. Why?`,
    speakText: `A ${TOOLS[best]!.label.toLowerCase()} is the best tool for the ${obj.label.toLowerCase()}. Why is it the best?`,
    badgeLabel: "Measuring Detective",
    object: toObject(obj),
    reasonOptions: shuffle(["Just the right size", "Too small to reach", "Too big to use"]),
    correctReason: "Just the right size",
    feedback: { correct: "Yes — the right tool is fast and easy!", wrong: "The best tool fits the object just right." },
  };
}

export function generateY2MeasurelandsWeek1Lesson3Task(
  lessonId: string,
  _difficulty: Difficulty,
): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) {
    memory.introShown = true;
    return buildIntroTask();
  }
  const rotation = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  if (rotation === "best") return buildBestTask(memory);
  if (rotation === "whyBad") return buildWhyBadTask(memory);
  return buildWhyBestTask(memory);
}

export function resetY2MeasurelandsWeek1Lesson3TaskSessionState() {
  lessonMemory.clear();
}

// 5 fixed tasks for the weekly quiz / post-test: best, whyBad, whyBest, best, whyBad.
export function buildY2MeasurelandsWeek1Lesson3QuizTasks(): PracticeTask[] {
  const seed: LessonMemory = { introShown: true, cursor: 0, lastObjectId: null };
  return [
    buildBestTask(seed),
    buildWhyBadTask(seed),
    buildWhyBestTask(seed),
    buildBestTask(seed),
    buildWhyBadTask(seed),
  ];
}
