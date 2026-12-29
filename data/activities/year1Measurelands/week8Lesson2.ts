import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";

// ── Measurelands · Level 1 · Week 8 · Lesson 2 — "Build My Day" ──
// AC9M1M03: sequence familiar events and describe when they happen. Students
// move from small event groups (L1) to organising a whole day across
// morning -> afternoon -> evening -> night. Daily-routine scenes are primary.
//   A — Morning, Afternoon or Evening?  (classify one event by part of day)
//   B — Build My Day                    (order a 5-event daily routine)
//   C — What Happens Next?              (continue a routine chain)

type RoutineTask = Extract<PracticeTask, { kind: "routineSequence" }>;
type RoutineItem = NonNullable<RoutineTask["items"]>[number];
type DayPart = "Morning" | "Afternoon" | "Evening" | "Night";

const ROUTINE_IMAGE_BASE = "/images/measurelands/routine-3d";
const DAY_PARTS: DayPart[] = ["Morning", "Afternoon", "Evening", "Night"];

// The 9 image-backed routine events, in the order of a typical day.
const ROUTINES: Array<RoutineItem & { daypart: DayPart }> = [
  { id: "wakeup", label: "Wake Up", icon: "wakeup", imageSrc: `${ROUTINE_IMAGE_BASE}/routine-wakeup.png`, order: 0, daypart: "Morning" },
  { id: "breakfast", label: "Breakfast", icon: "breakfast", imageSrc: `${ROUTINE_IMAGE_BASE}/routine-breakfast.png`, order: 1, daypart: "Morning" },
  { id: "school", label: "School", icon: "school", imageSrc: `${ROUTINE_IMAGE_BASE}/routine-school.png`, order: 2, daypart: "Morning" },
  { id: "sport", label: "Sport", icon: "sport", imageSrc: `${ROUTINE_IMAGE_BASE}/routine-sport.png`, order: 3, daypart: "Afternoon" },
  { id: "art", label: "Art", icon: "art", imageSrc: `${ROUTINE_IMAGE_BASE}/routine-art.png`, order: 4, daypart: "Afternoon" },
  { id: "reading", label: "Reading", icon: "reading", imageSrc: `${ROUTINE_IMAGE_BASE}/routine-reading.png`, order: 5, daypart: "Evening" },
  { id: "dinner", label: "Dinner", icon: "dinner", imageSrc: `${ROUTINE_IMAGE_BASE}/routine-dinner.png`, order: 6, daypart: "Evening" },
  { id: "bath", label: "Bath", icon: "bath", imageSrc: `${ROUTINE_IMAGE_BASE}/routine-bath.png`, order: 7, daypart: "Evening" },
  { id: "bed", label: "Bed", icon: "bed", imageSrc: `${ROUTINE_IMAGE_BASE}/routine-bed.png`, order: 8, daypart: "Night" },
];

// The middle of a day, in slots whose order is the same for every child: breakfast, school, one
// after-school activity, one evening event. A "day" is Wake Up + one event from 3 of these slots +
// Bed. Two after-school activities (sport then art?) or two evening events (dinner then bath?)
// happen in either order in real homes, so a day never holds two from one slot.
const DAY_SLOTS = [["breakfast"], ["school"], ["sport", "art"], ["dinner", "bath", "reading"]] as const;

type LessonMemory = { introShown: boolean; cursor: number; lastPodId: string | null; lastDayKey: string | null };
const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"A" | "B" | "C"> = ["A", "B", "C", "A", "B", "C"];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0, lastPodId: null, lastDayKey: null };
  lessonMemory.set(lessonId, created);
  return created;
}

function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}
function byId(id: string) {
  const item = ROUTINES.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`[Y1MeasurelandsW8L2] Unknown routine id: ${id}`);
  return item;
}

// A fresh, valid full-day routine: Wake Up + 3 ordered middles + Bed. Avoids
// repeating the immediately-previous day so consecutive tasks feel different.
function randomDay(memory: LessonMemory): string[] {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const skipped = Math.floor(Math.random() * DAY_SLOTS.length);
    const middles = DAY_SLOTS.filter((_, slot) => slot !== skipped).map((slot) => shuffle([...slot])[0]!);
    const day = ["wakeup", ...middles, "bed"];
    const key = day.join("-");
    if (key !== memory.lastDayKey) {
      memory.lastDayKey = key;
      return day;
    }
  }
  return ["wakeup", "breakfast", "school", "dinner", "bed"];
}
// Strip the daypart field — tasks carry plain RoutineItems.
function asItem(r: RoutineItem & { daypart: DayPart }): RoutineItem {
  const { id, label, icon, order, imageSrc } = r;
  return { id, label, icon, order, imageSrc };
}

function buildIntroTask(): RoutineTask {
  return {
    kind: "routineSequence",
    scene: "intro",
    prompt: "A day has different parts.",
    speakText:
      "A day has different parts. We do different things in the morning, afternoon and evening. This is one example of a daily routine.",
    badgeLabel: "Meazurex Mission",
    introLines: ["A day has different parts.", "We do different things in the morning, afternoon, evening and night."],
    items: ["wakeup", "breakfast", "school", "dinner", "bed"].map((id) => asItem(byId(id))),
    feedback: { correct: "Let's build a day!", wrong: "Let's get ready." },
  };
}

// Events whose part of the day is the same for every child. School, sport,
// art and reading happen at different times for different children, so they
// are only ever ordered, never classified.
export const CLEAR_DAYPART_IDS: ReadonlySet<string> = new Set(["wakeup", "breakfast", "dinner", "bath", "bed"]);

// Activity A — classify one event into its part of the day.
function buildPartOfDayTask(memory: LessonMemory): RoutineTask {
  const pool = ROUTINES.filter((r) => CLEAR_DAYPART_IDS.has(r.id) && r.id !== memory.lastPodId);
  const event = shuffle(pool)[0]!;
  memory.lastPodId = event.id;
  return {
    kind: "routineSequence",
    scene: "partOfDay",
    prompt: `When does ${event.label} happen?`,
    speakText: `When does ${event.label} happen? Morning, afternoon, evening or night?`,
    badgeLabel: "When Does It Happen?",
    items: [asItem(event)],
    textOptions: [...DAY_PARTS],
    correctTextOption: event.daypart,
    feedback: { correct: `Yes — ${event.label} happens in the ${event.daypart.toLowerCase()}!`, wrong: "Think about when you usually do this in your day." },
  };
}

// Activity B — build a full daily routine (5 events) in order.
function buildBuildTask(memory: LessonMemory): RoutineTask {
  const set = randomDay(memory).map((id) => asItem(byId(id)));
  return {
    kind: "routineSequence",
    scene: "build",
    prompt: "Build my day in order.",
    speakText: "Tap the events in order, from morning to night.",
    badgeLabel: "Build My Day",
    buildItems: shuffle(set),
    feedback: { correct: "A whole day in order!", wrong: "Start with what happens first, in the morning." },
  };
}

// Where an event sits in every child's day: Wake Up, then the DAY_SLOTS in order, then Bed.
function slotRank(id: string) {
  if (id === "wakeup") return 0;
  if (id === "bed") return DAY_SLOTS.length + 1;
  return DAY_SLOTS.findIndex((slot) => (slot as readonly string[]).includes(id)) + 1;
}

// Events from an earlier slot than `id`, so they cannot come straight after it in any home. Events
// from its own slot (dinner and bath) are left out: either can come first.
function earlierThan(id: string, exclude: readonly string[]) {
  return ROUTINES.filter((r) => slotRank(r.id) < slotRank(id) && !exclude.includes(r.id)).map((r) => r.id);
}

// Activity C — continue the routine: pick the next event.
function buildNextTask(memory: LessonMemory): RoutineTask {
  // Build a fresh day, then show a 2-event contiguous slice; the answer is the immediate next
  // event. Distractors happen earlier in the day than the shown pair, never later (a later event
  // could also come next in some homes).
  const spine = randomDay(memory);
  const starts = [0, 1, 2].filter((start) => earlierThan(spine[start + 1]!, [spine[start]!, spine[start + 2]!]).length >= 2);
  const start = shuffle(starts)[0]!;
  const shownIds = [spine[start]!, spine[start + 1]!];
  const answerId = spine[start + 2]!;
  const distractorIds = shuffle(earlierThan(shownIds[1]!, [...shownIds, answerId])).slice(0, 2);
  const options = shuffle([answerId, ...distractorIds].map((id) => asItem(byId(id))));
  return {
    kind: "routineSequence",
    scene: "next",
    prompt: "What happens next?",
    speakText: "Look at the routine. What happens next?",
    badgeLabel: "What Happens Next?",
    items: shownIds.map((id) => asItem(byId(id))),
    buildItems: options,
    correctTextOption: answerId,
    feedback: { correct: `Yes — ${byId(answerId).label} comes next!`, wrong: "Think about what you do next in your day." },
  };
}


export function generateY1MeasurelandsWeek8Lesson2Task(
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
  if (rotation === "A") return buildPartOfDayTask(memory);
  if (rotation === "B") return buildBuildTask(memory);
  return buildNextTask(memory);
}

export function resetY1MeasurelandsWeek8Lesson2TaskSessionState() {
  lessonMemory.clear();
}
