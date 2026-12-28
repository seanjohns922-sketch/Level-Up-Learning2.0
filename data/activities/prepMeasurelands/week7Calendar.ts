// ── Measurelands · Week 7 · Calendar Keep — today / yesterday / tomorrow with named days ──
// Foundation calendar concepts (AC9MFM02). Every question starts from a named day ("Today is
// Tuesday.") so the child reasons with the days of the week, never by matching a picture. Day
// cards wear the Week 5 colour band and week trail (WEEK_DAYS, DayCues). The star marks today only
// on the calendar train, where the question names a different day.
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { WEEK5_DAYS, type DayOfWeek } from "@/data/activities/prepMeasurelands/week5Days";

type CompareTask = Extract<PracticeTask, { kind: "measurementCompare" }>;
type MObj = CompareTask["objects"][number];
type Accent = MObj["accent"];
export type Week7Side = "yesterday" | "tomorrow";

export const WEEK7_ACCENTS: Accent[] = ["sky", "teal", "violet", "gold", "rose", "leaf"];

/** The day `offset` days from `day`, round the week (Sunday + 1 = Monday). */
export function dayFrom(day: DayOfWeek, offset: number): DayOfWeek {
  return WEEK5_DAYS[(((day.dayIndex + offset) % 7) + 7) % 7]!;
}

export function dayById(id: string): DayOfWeek {
  return WEEK5_DAYS.find((day) => day.id === id)!;
}

const sideOffset = (side: Week7Side) => (side === "yesterday" ? -1 : 1);
const todayIs = (today: DayOfWeek) => `Today is ${today.label}.`;

export function dayCard(day: DayOfWeek, accent: Accent, suffix: string): MObj {
  return { id: `${day.id}${suffix}`, label: day.label, icon: "", imageSrc: day.imageSrc, compareValue: day.dayIndex, axis: "day", accent };
}

function calendarSpot(label: "Yesterday" | "Today" | "Tomorrow", suffix: string): MObj {
  return { id: `${label.toLowerCase()}${suffix}`, label, icon: "", compareValue: 0, axis: "calendar", accent: "gold" };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

/** Three day cards for the week train: the answer and two others that are neither the answer nor today. */
function trainCards(answer: DayOfWeek, today: DayOfWeek, tag: string, random: () => number, others?: DayOfWeek[]): MObj[] {
  const wrong = others ?? shuffled(WEEK5_DAYS.filter((day) => day.id !== answer.id && day.id !== today.id), random).slice(0, 2);
  const accents = shuffled(WEEK7_ACCENTS, random);
  return shuffled([dayCard(answer, accents[0]!, `-${tag}a`), dayCard(wrong[0]!, accents[1]!, `-${tag}b`), dayCard(wrong[1]!, accents[2]!, `-${tag}c`)], random);
}

const TODAY_BINS: NonNullable<CompareTask["bins"]> = [
  { id: "today", label: "Today", icon: "today" },
  { id: "another-day", label: "Another Day", icon: "another-day" },
];

const WEEKDAY_WEEKEND_BINS: NonNullable<CompareTask["bins"]> = [
  { id: "weekday", label: "Weekday", icon: "weekday" },
  { id: "weekend", label: "Weekend", icon: "weekend" },
];

const SIDE_BINS: NonNullable<CompareTask["bins"]> = [
  { id: "yesterday", label: "Yesterday", icon: "yesterday" },
  { id: "tomorrow", label: "Tomorrow", icon: "tomorrow" },
];

// ── Lesson 1: Today ─────────────────────────────────────────────────────────

/** "Today is Tuesday. Is this today?" One named day card into Today or Another Day. */
export function todaySortTask(today: DayOfWeek, card: DayOfWeek, tag: string): CompareTask {
  const isToday = card.id === today.id;
  return {
    kind: "measurementCompare",
    scene: "sort",
    prompt: `${todayIs(today)} Is this today?`,
    speakText: `${todayIs(today)} Is ${card.label} today, or another day?`,
    badgeLabel: "Today or Another Day?",
    objects: [dayCard(card, "gold", `-${tag}`)],
    bins: TODAY_BINS,
    correctOptionId: isToday ? "today" : "another-day",
    feedback: {
      correct: isToday ? `Yes! ${today.label} is today.` : `Yes! ${card.label} is another day.`,
      wrong: `${todayIs(today)} Only ${today.label} is today.`,
    },
  };
}

/** "Today is Thursday. Put today on the train." The week train with today's carriage empty. */
export function todayTrainTask(today: DayOfWeek, tag: string, random: () => number, others?: DayOfWeek[]): CompareTask {
  return {
    kind: "measurementCompare",
    scene: "trio",
    prompt: `${todayIs(today)} Put today on the train.`,
    speakText: `${todayIs(today)} Put today on the train.`,
    badgeLabel: "Find Today",
    objects: trainCards(today, today, tag, random, others),
    correctOptionId: `${today.id}-${tag}a`,
    feedback: { correct: `Yes! Today is ${today.label}.`, wrong: `${todayIs(today)} Find ${today.label}.` },
  };
}

/** "Today is Saturday. Is today a weekday or the weekend?" */
export function todaySchoolTask(today: DayOfWeek, tag: string): CompareTask {
  return {
    kind: "measurementCompare",
    scene: "sort",
    prompt: `${todayIs(today)} Weekday or weekend?`,
    speakText: `${todayIs(today)} Is today a weekday, or the weekend?`,
    badgeLabel: "Is Today a School Day?",
    objects: [dayCard(today, "teal", `-${tag}`)],
    bins: WEEKDAY_WEEKEND_BINS,
    correctOptionId: today.isWeekend ? "weekend" : "weekday",
    feedback: {
      correct: today.isWeekend ? `Yes! ${today.label} is the weekend.` : `Yes! ${today.label} is a school day.`,
      wrong: "Monday to Friday are weekdays. Saturday and Sunday are the weekend.",
    },
  };
}

/** "Today is a school day. Which day could today be?" Drag a day to the school (or weekend) stop. */
export function todayStopTask(weekend: boolean, tag: string, random: () => number): CompareTask {
  const fits = WEEK5_DAYS.filter((day) => day.isWeekend === weekend);
  const misfits = WEEK5_DAYS.filter((day) => day.isWeekend !== weekend);
  const answer = fits[Math.floor(random() * fits.length)]!;
  const wrong = shuffled(misfits, random).slice(0, 2);
  const accents = shuffled(WEEK7_ACCENTS, random);
  const stop = weekend ? "a weekend day" : "a school day";
  return {
    kind: "measurementCompare",
    scene: "trio",
    prompt: `Today is ${stop}. Which day could today be?`,
    speakText: `Today is ${stop}. Which day could today be?`,
    badgeLabel: "Which Day Is Today?",
    objects: shuffled([dayCard(answer, accents[0]!, `-${tag}a`), dayCard(wrong[0]!, accents[1]!, `-${tag}b`), dayCard(wrong[1]!, accents[2]!, `-${tag}c`)], random),
    correctOptionId: `${answer.id}-${tag}a`,
    feedback: {
      correct: `Yes! ${answer.label} is ${stop}.`,
      wrong: weekend ? "Saturday and Sunday are the weekend." : "Monday to Friday are school days.",
    },
  };
}

// ── Lesson 2: Yesterday and Tomorrow ────────────────────────────────────────

/** "Today is Tuesday. What day was yesterday?" The week train with the answer's carriage empty. */
export function sideTrainTask(today: DayOfWeek, side: Week7Side, tag: string, random: () => number, others?: DayOfWeek[]): CompareTask {
  const answer = dayFrom(today, sideOffset(side));
  const question = side === "yesterday" ? "What day was yesterday?" : "What day will it be tomorrow?";
  return {
    kind: "measurementCompare",
    scene: "trio",
    prompt: `${todayIs(today)} ${question}`,
    speakText: `${todayIs(today)} ${question}`,
    badgeLabel: side === "yesterday" ? "Find Yesterday" : "Find Tomorrow",
    objects: trainCards(answer, today, tag, random, others),
    correctOptionId: `${answer.id}-${tag}a`,
    feedback: {
      correct: side === "yesterday" ? `Yes! Yesterday was ${answer.label}.` : `Yes! Tomorrow will be ${answer.label}.`,
      wrong: side === "yesterday" ? `Yesterday is the day before ${today.label}.` : `Tomorrow is the day after ${today.label}.`,
    },
  };
}

/** "Today is Thursday. Put the flag on Friday." Today's carriage has the star; the child works out which side. */
export function flagTask(today: DayOfWeek, side: Week7Side, tag: string): CompareTask {
  const target = dayFrom(today, sideOffset(side));
  return {
    kind: "measurementCompare",
    scene: "trio",
    prompt: `${todayIs(today)} Put the flag on ${target.label}.`,
    speakText: `${todayIs(today)} Put the flag on ${target.label}.`,
    badgeLabel: "Flag the Day",
    objects: [calendarSpot("Yesterday", `-${tag}`), calendarSpot("Today", `-${tag}`), calendarSpot("Tomorrow", `-${tag}`)],
    correctOptionId: `${side}-${tag}`,
    feedback: {
      correct: `Yes! ${target.label} is ${side}.`,
      wrong: side === "yesterday" ? `${target.label} comes before ${today.label}, so it was yesterday.` : `${target.label} comes after ${today.label}, so it is tomorrow.`,
    },
  };
}

/** "Today is Wednesday. Is Thursday yesterday or tomorrow?" One named day card into a side bin. */
export function sideSortTask(today: DayOfWeek, side: Week7Side, tag: string): CompareTask {
  const card = dayFrom(today, sideOffset(side));
  return {
    kind: "measurementCompare",
    scene: "sort",
    prompt: `${todayIs(today)} Yesterday or tomorrow?`,
    speakText: `${todayIs(today)} Was ${card.label} yesterday, or is it tomorrow?`,
    badgeLabel: "Yesterday or Tomorrow?",
    objects: [dayCard(card, "violet", `-${tag}`)],
    bins: SIDE_BINS,
    correctOptionId: side,
    feedback: {
      correct: `Yes! ${card.label} is ${side}.`,
      wrong: side === "yesterday" ? `${card.label} comes before ${today.label}.` : `${card.label} comes after ${today.label}.`,
    },
  };
}

/** "Today is Friday. Put yesterday, today and tomorrow in order." Never across Sunday to Monday. */
export function threeDaysTask(today: DayOfWeek, tag: string, random: () => number): CompareTask {
  if (today.dayIndex === 0 || today.dayIndex === 6) throw new Error("Three-day order needs a today from Tuesday to Saturday.");
  const accents = shuffled(WEEK7_ACCENTS, random);
  const ordered = [-1, 0, 1].map((offset, i) => dayCard(dayFrom(today, offset), accents[i]!, `-${tag}${i}`));
  return {
    kind: "measurementCompare",
    scene: "order",
    prompt: `${todayIs(today)} Put yesterday, today and tomorrow in order.`,
    speakText: `${todayIs(today)} Put yesterday, today and tomorrow in order.`,
    badgeLabel: "Yesterday, Today, Tomorrow",
    objects: shuffled(ordered, random),
    orderedIds: ordered.map((object) => object.id),
    orderLabels: ["Yesterday", "Today", "Tomorrow"],
    correctOptionId: ordered[2]!.id,
    feedback: { correct: "Perfect! Yesterday, today, tomorrow.", wrong: `${todayIs(today)} Yesterday comes first.` },
  };
}
