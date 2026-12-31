import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";

const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

// ── Measurelands · Level 2 (Year 2) · Week 7 · Lesson 3 — "Calendar Problem Solving" ──
// AC9M2M03: apply calendar knowledge to real-world date problems.

type NavTask = Extract<PracticeTask, { kind: "calendarNavigate" }>;

const GRID = { days: 30, startWeekday: 0, monthLabel: "June" };

const EVENTS = [
  { label: "Birthday", icon: "birthday" },
  { label: "Sport", icon: "sport" },
  { label: "Library", icon: "library" },
  { label: "Swimming", icon: "swimming" },
  { label: "Excursion", icon: "excursion" },
  { label: "Assembly", icon: "assembly" },
  { label: "Book Fair", icon: "bookfair" },
  { label: "Music", icon: "music" },
  { label: "Holiday", icon: "holiday" },
  { label: "Grandparent Visit", icon: "grandparent" },
] as const;

type EventTemplate = (typeof EVENTS)[number];
type CalendarEvent = { date: number; label: string; icon: string };
type LessonMemory = { introShown: boolean; cursor: number; lastKey: string | null };

const lessonMemory = new Map<string, LessonMemory>();
const ROTATION: Array<"mystery" | "dateLabel" | "missingDate" | "busyWeek" | "weekday" | "twoWeeks"> = [
  "mystery",
  "dateLabel",
  "weekday",
  "missingDate",
  "busyWeek",
  "twoWeeks",
  "mystery",
  "busyWeek",
  "dateLabel",
  "weekday",
  "missingDate",
  "twoWeeks",
];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function getMemory(lessonId: string): LessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: LessonMemory = { introShown: false, cursor: 0, lastKey: null };
  lessonMemory.set(lessonId, created);
  return created;
}

function randInt(maxExclusive: number) {
  return Math.floor(Math.random() * maxExclusive);
}

/** A month can start on any day (L2-ML-02), but never so late that the grid needs a sixth row. */
function startDay(days: number) {
  return randInt(Math.min(7, 36 - days));
}

function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

function chooseEvents(count: number): EventTemplate[] {
  return shuffle([...EVENTS]).slice(0, count);
}

function makeEvents(dates: number[], templates: EventTemplate[]): CalendarEvent[] {
  return dates.map((date, index) => ({
    date,
    label: templates[index]!.label,
    icon: templates[index]!.icon,
  }));
}

function uniqueStart(memory: LessonMemory, min = 4, max = 14): number {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const value = min + randInt(max - min + 1);
    const key = `start-${value}`;
    if (key !== memory.lastKey) {
      memory.lastKey = key;
      return value;
    }
  }
  return min;
}

function buildIntroTask(): NavTask {
  return {
    kind: "calendarNavigate",
    scene: "intro",
    prompt: "Calendar Detective!",
    speakText:
      "Professor Gauge says: look for clues. Use the calendar. Read the dates carefully, then solve the mystery.",
    badgeLabel: "Professor Gauge",
    days: GRID.days,
    startWeekday: GRID.startWeekday,
    monthLabel: GRID.monthLabel,
    fromDate: 10,
    events: makeEvents([12, 15, 18], [
      { label: "Birthday", icon: "birthday" },
      { label: "Library", icon: "library" },
      { label: "Sport", icon: "sport" },
    ]),
    feedback: { correct: "Read the dates carefully.", wrong: "Read the dates carefully." },
  };
}

function buildCalendarMysteryTask(memory: LessonMemory): NavTask {
  const first = uniqueStart(memory, 6, 12);
  const dates = [first, first + 3, first + 6];
  const events = makeEvents(dates, chooseEvents(3));
  const mode = randInt(3);
  let prompt = "Which event happens first?";
  let answer = events[0]!;
  if (mode === 1) {
    prompt = "Which event happens last?";
    answer = events[2]!;
  } else if (mode === 2) {
    const target = events[1]!;
    const daysAway = target.date - first;
    prompt = `Which event is exactly ${daysAway} days after ${events[0]!.label}?`;
    answer = target;
  }
  return {
    kind: "calendarNavigate",
    scene: "eventPlan",
    prompt,
    speakText: `${prompt} Read the dates on the calendar before choosing.`,
    badgeLabel: "Calendar Mystery",
    days: GRID.days,
    startWeekday: startDay(GRID.days),
    monthLabel: GRID.monthLabel,
    events,
    textOptions: shuffle(events.map((event) => event.label)),
    correctTextOption: answer.label,
    feedback: {
      correct: `${answer.label} is correct. You used the dates to solve the mystery.`,
      wrong: `${answer.label} is correct. Read the dates, then compare them carefully.`,
    },
  };
}

function buildDateLabelTask(memory: LessonMemory): NavTask {
  const date = uniqueStart(memory, 9, 24);
  const event = chooseEvents(1)[0]!;
  const near = shuffle([date - 2, date - 1, date + 1, date + 2].filter((value) => value >= 1 && value <= GRID.days));
  const options = shuffle([date, ...near.slice(0, 2)]);
  return {
    kind: "calendarNavigate",
    scene: "dateLabel",
    prompt: `${event.label} is on ${GRID.monthLabel} __.`,
    speakText: `${event.label} is on ${GRID.monthLabel} blank. Look at the event marker and choose the date number.`,
    badgeLabel: "Label the Date",
    days: GRID.days,
    startWeekday: startDay(GRID.days),
    monthLabel: GRID.monthLabel,
    events: [{ date, label: event.label, icon: event.icon }],
    options,
    correctAnswer: date,
    feedback: {
      correct: `${event.label} is on ${GRID.monthLabel} ${date}.`,
      wrong: `${event.label} is on ${GRID.monthLabel} ${date}. Find the event marker, then read the date number.`,
    },
  };
}

function buildMissingDateTask(memory: LessonMemory): NavTask {
  const libraryDate = uniqueStart(memory, 7, 18);
  const afterMode = randInt(2) === 0;
  const offset = afterMode ? 2 + randInt(4) : -(2 + randInt(3));
  const targetDate = libraryDate + offset;
  const known = afterMode ? "Library" : "Book Fair";
  const target = afterMode ? "Sports Day" : "Swimming";
  return {
    kind: "calendarNavigate",
    scene: "missingDate",
    prompt: `${target} is ${Math.abs(offset)} days ${afterMode ? "after" : "before"} ${known}. ${known} is on the ${nth(libraryDate)}. Tap ${target}'s date.`,
    speakText: `${target} is ${Math.abs(offset)} days ${afterMode ? "after" : "before"} ${known}. ${known} is on the ${nth(libraryDate)}. Tap ${target}'s date.`,
    badgeLabel: "Missing Date",
    days: GRID.days,
    startWeekday: startDay(GRID.days),
    monthLabel: GRID.monthLabel,
    fromDate: libraryDate,
    targetDate,
    events: [{ date: libraryDate, label: known, icon: afterMode ? "library" : "bookfair" }],
    feedback: {
      correct: `${target} is on the ${nth(targetDate)}.`,
      wrong: `${target} is on the ${nth(targetDate)}. Count ${afterMode ? "forward" : "back"} from the ${nth(libraryDate)}.`,
    },
  };
}

/** "What day of the week is the 15th?" (L2-ML-02): find the date, read the top of its column. */
function buildWeekdayTask(memory: LessonMemory): NavTask {
  const date = uniqueStart(memory, 9, 27);
  const startWeekday = startDay(GRID.days);
  const day = DAY_NAMES[(startWeekday + date - 1) % 7]!;
  const others = shuffle(DAY_NAMES.filter((name) => name !== day)).slice(0, 3);
  return {
    kind: "calendarNavigate",
    scene: "weekday",
    prompt: `What day of the week is the ${nth(date)}?`,
    speakText: `What day of the week is the ${nth(date)} of ${GRID.monthLabel}? Find the ${nth(date)}, then look at the top of its column.`,
    badgeLabel: "Day of the Week",
    days: GRID.days,
    startWeekday,
    monthLabel: GRID.monthLabel,
    targetDate: date,
    textOptions: shuffle([day, ...others]),
    correctTextOption: day,
    feedback: {
      correct: `Yes. The ${nth(date)} is a ${day}.`,
      wrong: `The ${nth(date)} is a ${day}. Find the ${nth(date)}, then read the day at the top of its column.`,
    },
  };
}

/** "What date is 2 weeks after the 10th?" (L2-ML-02): a week is 7 days, so 2 weeks is 14. */
function buildTwoWeeksTask(memory: LessonMemory): NavTask {
  const from = uniqueStart(memory, 2, 15);
  const targetDate = from + 14;
  return {
    kind: "calendarNavigate",
    scene: "missingDate",
    prompt: `What date is 2 weeks after the ${nth(from)}? Tap it.`,
    speakText: `What date is 2 weeks after the ${nth(from)}? One week is 7 days. Tap the date on the calendar.`,
    badgeLabel: "Weeks Later",
    days: GRID.days,
    startWeekday: startDay(GRID.days),
    monthLabel: GRID.monthLabel,
    fromDate: from,
    targetDate,
    feedback: {
      correct: `Yes. 2 weeks after the ${nth(from)} is the ${nth(targetDate)}.`,
      wrong: `2 weeks is 14 days. From the ${nth(from)}, go down 2 rows to the ${nth(targetDate)}.`,
    },
  };
}

type BusyWeekMode = "next" | "count" | "last";
const BUSY_WEEK_MODES: BusyWeekMode[] = ["next", "count", "last"];

function buildBusyWeekTask(memory: LessonMemory, mode: BusyWeekMode = BUSY_WEEK_MODES[randInt(3)]!): NavTask {
  const monday = uniqueStart(memory, 8, 15);
  const firstGap = 2 + randInt(3);
  const secondGap = 1 + randInt(4);
  const events = makeEvents([monday, monday + firstGap, monday + firstGap + secondGap], chooseEvents(3));
  let prompt = "Which event happens next?";
  let answer = events[0]!;
  if (mode === "count") {
    prompt = `How many days is it from ${events[0]!.label} to ${events[1]!.label}?`;
    return {
      kind: "calendarNavigate",
      scene: "whichCount",
      prompt,
      speakText: `${prompt} Count the jumps from one event date to the other.`,
      badgeLabel: "My Busy Week",
      days: GRID.days,
      startWeekday: startDay(GRID.days),
      monthLabel: GRID.monthLabel,
      fromDate: events[0]!.date,
      toDate: events[1]!.date,
      events,
      options: shuffle([firstGap - 1, firstGap, firstGap + 1]),
      correctAnswer: firstGap,
      feedback: {
        correct: `It is ${firstGap} days from ${events[0]!.label} to ${events[1]!.label}.`,
        wrong: `It is ${firstGap} days from ${events[0]!.label} to ${events[1]!.label}. Count the jumps, not the start day.`,
      },
    };
  }
  if (mode === "last") {
    prompt = "Which event is last?";
    answer = events[2]!;
  }
  return {
    kind: "calendarNavigate",
    scene: "eventPlan",
    prompt,
    speakText: `${prompt} Read the event dates on the calendar.`,
    badgeLabel: "My Busy Week",
    days: GRID.days,
    startWeekday: startDay(GRID.days),
    monthLabel: GRID.monthLabel,
    events,
    textOptions: shuffle(events.map((event) => event.label)),
    correctTextOption: answer.label,
    feedback: {
      correct: `${answer.label} is correct. You used the dates.`,
      wrong: `${answer.label} is correct. Compare the event dates carefully.`,
    },
  };
}

export function generateY2MeasurelandsWeek7Lesson3Task(
  lessonId: string,
  _difficulty: Difficulty,
): PracticeTask {
  const memory = getMemory(lessonId);
  if (!memory.introShown) {
    memory.introShown = true;
    return buildIntroTask();
  }
  const activity = ROTATION[memory.cursor % ROTATION.length]!;
  memory.cursor += 1;
  if (activity === "dateLabel") return buildDateLabelTask(memory);
  if (activity === "missingDate") return buildMissingDateTask(memory);
  if (activity === "busyWeek") return buildBusyWeekTask(memory);
  if (activity === "weekday") return buildWeekdayTask(memory);
  if (activity === "twoWeeks") return buildTwoWeeksTask(memory);
  return buildCalendarMysteryTask(memory);
}

export function resetY2MeasurelandsWeek7Lesson3TaskSessionState() {
  lessonMemory.clear();
}

export function buildY2MeasurelandsWeek7Lesson3QuizTasks(): PracticeTask[] {
  const seed: LessonMemory = { introShown: true, cursor: 0, lastKey: null };
  // Every attempt asks "what day of the week?" and "2 weeks after" (L2-ML-02), with one busy-week question.
  return [
    buildCalendarMysteryTask(seed),
    buildDateLabelTask(seed),
    buildWeekdayTask(seed),
    buildTwoWeeksTask(seed),
    buildBusyWeekTask(seed, shuffle(BUSY_WEEK_MODES)[0]),
  ];
}
