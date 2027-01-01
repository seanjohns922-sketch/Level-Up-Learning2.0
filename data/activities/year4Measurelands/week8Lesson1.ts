import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { withoutRepeats } from "@/data/activities/year2Measurelands/quizUtils";
import { choose, shuffle } from "@/data/activities/year4Measurelands/week8Common";
import { makeRect as perimeterRect } from "@/data/activities/year4Measurelands/week4Common";
import { makeRect as areaRect, countOptions } from "@/data/activities/year4Measurelands/week5Common";

// ── Measurelands · Level 4 · Week 8 · Lesson 1 — "Design the Park" ────────────
// Capstone application (AC9M4M01/M02). Students design a Measurelands park:
// FIRST decide what to measure and which instrument to use, THEN work out the fence
// (perimeter) and grass (area) of this visit's own park design, and compare it with a
// second design (L4-ML-04). Each park has two designs: Design A and Design B use the same
// length of fence but cover different areas. No new mechanics — the toolChoice card, the
// Week 4 perimeter card and the Week 5 area card.
//   A. tool    — choose the right measurement / instrument for a park job.
//   B. fence   — how much fencing goes around Design A (then Design B)? (typed)
//   C. grass   — how much grass covers Design A (then Design B)? (typed)
//   D. compare — both designs use the same fence: which gives more grass?

type ToolTask = Extract<PracticeTask, { kind: "toolChoice" }>;

type ParkDesign = { name: "Design A" | "Design B"; w: number; h: number };
type LessonMemory = { introShown: boolean; cursor: number; toolCursor: number; toolOrder: ToolSpec[]; designs: [ParkDesign, ParkDesign] };
const lessonMemory = new Map<string, LessonMemory>();
// The park is worked out in order, Design A then Design B, and compared only once both are done (a compare
// before Design B would give its grass away). Every step is marked inSequence, so the lesson shows it in order:
// Design B's fence and grass are the same kind of task as Design A's, and the park jobs share one kind too, so
// the repeat check would otherwise skip them. Each time round is a new park, so no question comes back.
const ROTATION: Array<"tool" | "fenceA" | "grassA" | "compare" | "fenceB" | "grassB"> = ["tool", "fenceA", "grassA", "tool", "fenceB", "grassB", "compare"];

/** Two park designs with the same fence (perimeter) and different grass (area), sides 2-6 m so the grid fits. */
function drawDesigns(): [ParkDesign, ParkDesign] {
  const half = choose([7, 8, 9, 10]);
  const splits = shuffle(Array.from({ length: 5 }, (_, i) => i + 2).filter((w) => half - w >= 2 && half - w <= 5 && w >= half - w));
  const [first, second] = splits.length >= 2 ? splits : [half - 2, half - 3];
  return [{ name: "Design A", w: first!, h: half - first! }, { name: "Design B", w: second!, h: half - second! }];
}

/** The next park: designs of another size than the last ones. */
function drawNewDesigns(last: [ParkDesign, ParkDesign]): [ParkDesign, ParkDesign] {
  const same = (next: [ParkDesign, ParkDesign]) => next.every((design, i) => design.w === last[i]!.w && design.h === last[i]!.h);
  let next = drawDesigns();
  for (let attempt = 0; attempt < 20 && same(next); attempt += 1) next = drawDesigns();
  return next;
}

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  // Each visit asks the park jobs in a new order, and draws its own park.
  const created: LessonMemory = { introShown: false, cursor: 0, toolCursor: 0, toolOrder: shuffle(TOOL_SPECS), designs: drawDesigns() };
  lessonMemory.set(lessonId, created);
  return created;
}

function buildIntroTask(): ToolTask {
  return {
    kind: "toolChoice",
    scene: "intro",
    prompt: "Design the Park",
    speakText:
      "Professor Gauge says: today you are a Master Surveyor designing a brand-new Measurelands park. Every decision uses measurement. First decide WHAT you are measuring, then choose the right tool, then solve it.",
    badgeLabel: "Meazurex Mission",
    introLines: [
      "Today you're a Master Surveyor designing a brand-new Measurelands park.",
      "Every decision uses measurement — first decide WHAT to measure, then choose the right tool.",
    ],
    introTools: [
      { id: "length", label: "Length", focus: "How long?", iconKey: "m-length" },
      { id: "perimeter", label: "Perimeter", focus: "Around the edge", iconKey: "m-perimeter" },
      { id: "area", label: "Area", focus: "Space covered", iconKey: "m-area" },
      { id: "mass", label: "Mass", focus: "How heavy?", iconKey: "m-mass" },
      { id: "capacity", label: "Capacity", focus: "How much fits?", iconKey: "m-capacity" },
    ],
    feedback: {
      correct: "Let's design it!",
      wrong: "First decide what you are measuring, then choose the tool.",
    },
  };
}

// Activity A — Choose the right measurement / instrument for a park job.
type ToolSpec = {
  prompt: string;
  object: { label: string; iconKey: string };
  tools: Array<{ id: string; label: string; iconKey: string }>;
  correctToolId: string;
  correct: string;
  wrong: string;
};

const TOOL_SPECS: ToolSpec[] = [
  {
    prompt: "You need to measure the long fence right around the whole park. Which tool is best?",
    object: { label: "park fence", iconKey: "playground" },
    tools: [
      { id: "wheel", label: "Trundle wheel", iconKey: "wheel" },
      { id: "ruler", label: "Small ruler", iconKey: "m-length" },
      { id: "scales", label: "Kitchen scales", iconKey: "m-mass" },
    ],
    correctToolId: "wheel",
    correct: "Yes — a trundle wheel measures long distances outdoors.",
    wrong: "A small ruler would take forever outside — use the trundle wheel for big distances.",
  },
  {
    prompt: "You need to measure the width of a small garden sign. Which tool is best?",
    object: { label: "garden sign", iconKey: "book" },
    tools: [
      { id: "ruler", label: "Ruler", iconKey: "m-length" },
      { id: "wheel", label: "Trundle wheel", iconKey: "wheel" },
      { id: "jug", label: "Measuring jug", iconKey: "m-capacity" },
    ],
    correctToolId: "ruler",
    correct: "Yes — a ruler is right for small lengths.",
    wrong: "A trundle wheel is for big spaces — a small sign needs a ruler.",
  },
  {
    prompt: "You want to know how heavy a bag of garden soil is. What should you measure?",
    object: { label: "bag of soil", iconKey: "tree" },
    tools: [
      { id: "mass", label: "Mass (scales)", iconKey: "m-mass" },
      { id: "length", label: "Length (ruler)", iconKey: "m-length" },
      { id: "capacity", label: "Capacity (jug)", iconKey: "m-capacity" },
    ],
    correctToolId: "mass",
    correct: "Yes — how heavy means mass, so use the scales.",
    wrong: "The clue is 'how heavy' — that is mass, measured on scales.",
  },
  {
    prompt: "You want to know how much water the park pond holds. What should you measure?",
    object: { label: "pond", iconKey: "oval" },
    tools: [
      { id: "capacity", label: "Capacity (jug)", iconKey: "m-capacity" },
      { id: "length", label: "Length (ruler)", iconKey: "m-length" },
      { id: "mass", label: "Mass (scales)", iconKey: "m-mass" },
    ],
    correctToolId: "capacity",
    correct: "Yes — how much water fits is capacity, measured with a jug.",
    wrong: "The clue is 'how much water it holds' — that is capacity.",
  },
  {
    prompt: "You want to know how much fencing goes around the playground. What are you measuring?",
    object: { label: "playground", iconKey: "playground" },
    tools: [
      { id: "perimeter", label: "Perimeter", iconKey: "m-perimeter" },
      { id: "area", label: "Area", iconKey: "m-area" },
      { id: "mass", label: "Mass", iconKey: "m-mass" },
    ],
    correctToolId: "perimeter",
    correct: "Yes — the fence goes around the edge, so that's perimeter.",
    wrong: "Fencing goes around the outside — that's the perimeter, not the area.",
  },
  {
    prompt: "You want to know how much grass covers the playground. What are you measuring?",
    object: { label: "playground", iconKey: "playground" },
    tools: [
      { id: "area", label: "Area", iconKey: "m-area" },
      { id: "perimeter", label: "Perimeter", iconKey: "m-perimeter" },
      { id: "capacity", label: "Capacity", iconKey: "m-capacity" },
    ],
    correctToolId: "area",
    correct: "Yes — grass covers the inside space, so that's area.",
    wrong: "Grass covers the space inside — that's the area, not the perimeter.",
  },
];

function buildToolTask(memory: LessonMemory): ToolTask {
  const spec = memory.toolOrder[memory.toolCursor % memory.toolOrder.length]!;
  memory.toolCursor += 1;
  return {
    kind: "toolChoice",
    scene: "best",
    prompt: spec.prompt,
    speakText: spec.prompt,
    badgeLabel: "Choose the Right Tool",
    object: spec.object,
    tools: shuffle(spec.tools),
    correctToolId: spec.correctToolId,
    feedback: { correct: spec.correct, wrong: spec.wrong },
  };
}

// Activity B — Fence your design (perimeter, typed).
function buildFenceTask(design: ParkDesign): PracticeTask {
  const shape = perimeterRect(design.w, design.h, "m");
  return {
    kind: "perimeterCalc",
    scene: "problem",
    prompt: `${design.name} for the park is ${design.w} m by ${design.h} m. How much fencing goes all the way around it?`,
    speakText: `${design.name} for the new park is ${design.w} metres long and ${design.h} metres wide. How much fencing goes all the way around it? Add every side.`,
    badgeLabel: `Fence ${design.name}`,
    poly: shape.poly,
    sideLabels: shape.sideLabels,
    perimeter: shape.perimeter,
    unit: "m",
    theme: "park",
    shapeName: `park (${design.name})`,
    answerValue: shape.perimeter,
    answerUnit: "m",
    answerLabel: "How much fencing?",
    feedback: {
      correct: `Yes — ${design.name} needs ${shape.perimeter} m of fencing.`,
      wrong: `Add all four sides: ${design.w} + ${design.h} + ${design.w} + ${design.h} = ${shape.perimeter} m.`,
    },
  };
}

// Activity C — Grass your design (area, counted in square metres, typed).
function buildGrassTask(design: ParkDesign): PracticeTask {
  const shape = areaRect(design.w, design.h, { label: design.name, emoji: "🌳" });
  const { options, correct } = countOptions(shape);
  return {
    kind: "area",
    scene: "countSquares",
    prompt: `How much grass covers ${design.name}?`,
    speakText: `Each square is one square metre of grass. How much grass covers ${design.name} of the park?`,
    badgeLabel: `Grass for ${design.name}`,
    cells: shape.cells, gridW: shape.gridW, gridH: shape.gridH, label: shape.label, emoji: shape.emoji, areaUnit: "m²",
    options, correctNumber: correct,
    feedback: { correct: `Yes — ${design.name} has ${correct} m² of grass.`, wrong: `Count every square metre once — ${design.name} has ${correct} m² of grass.` },
  };
}

// Activity D — Compare the two designs: the same fence, which gives more grass?
function buildCompareTask([a, b]: [ParkDesign, ParkDesign]): PracticeTask {
  const [shapeA, shapeB] = [areaRect(a.w, a.h, { label: a.name, emoji: "🌳" }), areaRect(b.w, b.h, { label: b.name, emoji: "🌳" })];
  const bigger = shapeA.area > shapeB.area ? shapeA : shapeB;
  const fence = 2 * (a.w + a.h);
  const asShape = (s: typeof shapeA) => ({ cells: s.cells, label: s.label, emoji: s.emoji, gridW: s.gridW, gridH: s.gridH });
  return {
    kind: "area",
    scene: "compareArea",
    prompt: `Both designs use ${fence} m of fence. Which design gives the park more grass?`,
    speakText: `Design A and Design B both use ${fence} metres of fence. Count the square metres. Which design gives the park more grass?`,
    badgeLabel: "Compare the Designs",
    compareShapes: { a: asShape(shapeA), b: asShape(shapeB) },
    feedback: {
      correct: `Yes — ${bigger.label} has ${bigger.area} m² of grass with the same fence.`,
      wrong: `Count the squares: ${shapeA.label} has ${shapeA.area} m² and ${shapeB.label} has ${shapeB.area} m². The same fence can hold different areas.`,
    },
  };
}

export function generateY4MeasurelandsWeek8Lesson1Task(lessonId: string, _difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) {
    memory.introShown = true;
    return buildIntroTask();
  }
  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  if (memory.cursor >= ROTATION.length && memory.cursor % ROTATION.length === 0) memory.designs = drawNewDesigns(memory.designs);
  memory.cursor += 1;
  if (activity === "tool") return { ...buildToolTask(memory), inSequence: true };
  const [designA, designB] = memory.designs;
  const step = activity === "fenceA" ? buildFenceTask(designA)
    : activity === "grassA" ? buildGrassTask(designA)
      : activity === "fenceB" ? buildFenceTask(designB)
        : activity === "grassB" ? buildGrassTask(designB)
          : buildCompareTask(memory.designs);
  return { ...step, inSequence: true };
}

export function resetY4MeasurelandsWeek8Lesson1TaskSessionState() {
  lessonMemory.clear();
}

// Week 8 has NO weekly quiz — the capstone flows straight into the Level 4
// Post-Test. This builder exists only to satisfy the registry contract.
export function buildY4MeasurelandsWeek8Lesson1QuizTasks(): PracticeTask[] {
  // Redraw until no question repeats within this lesson's quiz slots.
  return withoutRepeats(() => {
    return [];
  });
}
