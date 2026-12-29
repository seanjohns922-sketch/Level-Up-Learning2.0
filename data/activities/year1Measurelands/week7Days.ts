import type { PracticeTask } from "@/data/activities/year1/practice-task";

// ── Measurelands · Level 1 · Week 7 — yesterday, today and tomorrow from named days ──
// AC9M1M03 (approved L1-7, 30 Dec, as Ground's Week 7): every question starts from a named day
// ("Today is Wednesday."), the days train shows day names, never Yesterday / Today / Tomorrow, and
// no chip names the answer. The child works out which day is yesterday or tomorrow, or which time
// word a named day is.

export type TimeTask = Extract<PracticeTask, { kind: "timeSequence" }>;
export type When = "yesterday" | "today" | "tomorrow";
type Slot = NonNullable<TimeTask["slots"]>[number];
type Card = NonNullable<TimeTask["buildItems"]>[number];

export const WHENS: When[] = ["yesterday", "today", "tomorrow"];
export const WHEN_WORD: Record<When, string> = { yesterday: "Yesterday", today: "Today", tomorrow: "Tomorrow" };
const OFFSET: Record<When, number> = { yesterday: -1, today: 0, tomorrow: 1 };

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

const EVENTS = [
  { label: "School", icon: "school", phrase: "school", the: "school" },
  { label: "Soccer", icon: "soccer", phrase: "soccer", the: "soccer" },
  { label: "Swimming", icon: "swimming", phrase: "swimming", the: "swimming" },
  { label: "Birthday", icon: "birthday", phrase: "a birthday", the: "the birthday" },
  { label: "Art Day", icon: "art", phrase: "Art Day", the: "Art Day" },
  { label: "Excursion", icon: "excursion", phrase: "an excursion", the: "the excursion" },
  { label: "Celebration", icon: "celebration", phrase: "a celebration", the: "the celebration" },
  { label: "Family Visit", icon: "family", phrase: "a family visit", the: "the family visit" },
] as const;
type Event = (typeof EVENTS)[number];

const randInt = (maxExclusive: number) => Math.floor(Math.random() * maxExclusive);

export function shuffle<T>(items: readonly T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = randInt(i + 1);
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

const pickEvents = (n: number): Event[] => shuffle(EVENTS).slice(0, n);
const pickToday = () => DAYS[randInt(DAYS.length)]!;
const phraseOf = (label: string) => EVENTS.find((event) => event.label === label)?.phrase ?? label;
/** "the birthday", "swimming": how a sentence names the event. */
const theOf = (label: string) => EVENTS.find((event) => event.label === label)?.the ?? label;
const capital = (text: string) => `${text[0]!.toUpperCase()}${text.slice(1)}`;

/** The day `offset` days from `today`, round the week (Sunday + 1 = Monday). */
export function dayFrom(today: string, offset: number): string {
  const index = DAYS.indexOf(today as (typeof DAYS)[number]);
  return DAYS[(((index + offset) % 7) + 7) % 7]!;
}

export const todayIs = (today: string) => `Today is ${today}.`;

/** "Swimming was on Tuesday." / "Soccer is on Wednesday.": an event and its day, never its time word. */
export function dayLine(label: string, offset: number, today: string): string {
  return `${capital(theOf(label))} ${offset < 0 ? "was" : "is"} on ${dayFrom(today, offset)}.`;
}

/** "Yesterday was swimming.": an event and its time word, for the build question (the carriages show days). */
export function timeLine(when: When, label: string): string {
  const phrase = phraseOf(label);
  return when === "yesterday" ? `Yesterday was ${phrase}.` : when === "today" ? `Today is ${phrase}.` : `Tomorrow is ${phrase}.`;
}

const slot = (event: Event, offset: number, today: string): Slot => ({ offset, day: dayFrom(today, offset), label: event.label, icon: event.icon });
const card = (event: Event, when: When, today: string): Card => ({ label: event.label, icon: event.icon, when, day: dayFrom(today, OFFSET[when]) });

/**
 * "Today is Wednesday. Which event happened yesterday?" Four day carriages, one event each: the three
 * days around today and one more before or after, so the answer is not always the same carriage.
 */
export function buildWhichTask(askWhen: When, badgeLabel: string, today = pickToday()): TimeTask {
  const start = Math.random() < 0.5 ? -2 : -1;
  const events = pickEvents(4);
  const slots = events.map((event, index) => slot(event, start + index, today));
  const answer = slots.find((s) => s.offset === OFFSET[askWhen])!;
  const verb = askWhen === "yesterday" ? "happened" : "happens";
  // "Today is Monday" would name the answer's carriage, so a "today" question names yesterday or tomorrow.
  const clue = askWhen !== "today" ? todayIs(today) : Math.random() < 0.5 ? `Yesterday was ${dayFrom(today, -1)}.` : `Tomorrow is ${dayFrom(today, 1)}.`;
  return {
    kind: "timeSequence",
    scene: "which",
    today,
    prompt: `${clue} Which event ${verb} ${askWhen}?`,
    speakText: `${clue} Which event ${verb} ${askWhen}?`,
    badgeLabel,
    slots,
    askWhen,
    textOptions: shuffle(slots.map((s) => s.label)),
    correctTextOption: answer.label,
    feedback: {
      correct: `Yes! ${WHEN_WORD[askWhen]} ${askWhen === "yesterday" ? "was" : "is"} ${answer.day}, so ${answer.label} ${verb} ${askWhen}.`,
      wrong: `${clue} ${WHEN_WORD[askWhen]} ${askWhen === "yesterday" ? "was" : "is"} ${answer.day}.`,
    },
  };
}

/** "Today is Wednesday. Which event happened first?" Two events on different days of the train. */
export function buildBeforeTask(today = pickToday()): TimeTask {
  const [a, b] = pickEvents(2);
  const pairs: Array<[number, number]> = [[-1, 0], [-1, 1], [0, 1]];
  const [first, second] = pairs[randInt(pairs.length)]!;
  const slots = [slot(a!, first, today), slot(b!, second, today)];
  return {
    kind: "timeSequence",
    scene: "before",
    today,
    prompt: `${todayIs(today)} Which event happened first?`,
    speakText: `${todayIs(today)} Look at the days on the train. Which event happened first?`,
    badgeLabel: "What Came First?",
    slots,
    textOptions: shuffle(slots.map((s) => s.label)),
    correctTextOption: slots[0]!.label,
    feedback: { correct: `Yes! ${slots[0]!.day} comes before ${slots[1]!.day}.`, wrong: `${slots[0]!.day} comes before ${slots[1]!.day}, so ${slots[0]!.label} was first.` },
  };
}

/** "Today is Wednesday. Swimming was on Tuesday. When was swimming?" The answer is the time word. */
export function buildWhenTask(when: When, today = pickToday()): TimeTask {
  const [event] = pickEvents(1);
  const day = dayFrom(today, OFFSET[when]);
  const verb = when === "yesterday" ? "was" : "is";
  return {
    kind: "timeSequence",
    scene: "when",
    today,
    prompt: `${todayIs(today)} ${dayLine(event!.label, OFFSET[when], today)} When ${verb} ${theOf(event!.label)}?`,
    speakText: `${todayIs(today)} ${dayLine(event!.label, OFFSET[when], today)} When ${verb} ${theOf(event!.label)}? Yesterday, today or tomorrow?`,
    badgeLabel: "Yesterday, Today or Tomorrow?",
    eventIcon: event!.icon,
    textOptions: WHENS.map((w) => WHEN_WORD[w]),
    correctTextOption: WHEN_WORD[when],
    feedback: {
      correct: `Yes! ${day} is ${when === "today" ? "today" : `the day ${when === "yesterday" ? "before" : "after"} ${today}`}.`,
      wrong: `${todayIs(today)} ${day} is ${when === "today" ? "today" : `the day ${when === "yesterday" ? "before" : "after"} today`}: ${WHEN_WORD[when].toLowerCase()}.`,
    },
  };
}

/** "Yesterday was Tuesday. What day is today?" The time words give a day name. */
export function buildWhichDayTask(): TimeTask {
  const today = pickToday();
  const from: When = Math.random() < 0.5 ? "yesterday" : "tomorrow";
  const known = dayFrom(today, OFFSET[from]);
  const wrong = shuffle(DAYS.filter((day) => day !== today && day !== known)).slice(0, 2);
  return {
    kind: "timeSequence",
    scene: "when",
    prompt: from === "yesterday" ? `Yesterday was ${known}. What day is today?` : `Tomorrow is ${known}. What day is today?`,
    speakText: from === "yesterday" ? `Yesterday was ${known}. What day is today?` : `Tomorrow is ${known}. What day is today?`,
    badgeLabel: "Which Day Is Today?",
    textOptions: shuffle([today, known, wrong[0]!]),
    correctTextOption: today,
    feedback: {
      correct: `Yes! The day ${from === "yesterday" ? "after" : "before"} ${known} is ${today}.`,
      wrong: `Today is the day ${from === "yesterday" ? "after" : "before"} ${known}: ${today}.`,
    },
  };
}

/**
 * "Today is Wednesday. Build the timeline." The carriages show the three days; the story says which
 * event was yesterday, is today and is tomorrow, so the child puts each on its day.
 */
export function buildBuildTask(badgeLabel: string, today = pickToday()): TimeTask {
  const events = pickEvents(3);
  const buildItems = WHENS.map((when, index) => card(events[index]!, when, today));
  return {
    kind: "timeSequence",
    scene: "build",
    today,
    prompt: `${todayIs(today)} Put each event on its day.`,
    speakText: `${todayIs(today)} Put each event on its day, in order.`,
    badgeLabel,
    buildItems: shuffle(buildItems),
    story: shuffle(buildItems.map((item) => timeLine(item.when, item.label))),
    orderedWhen: WHENS,
    feedback: { correct: `Yes! ${buildItems.map((item) => `${item.day}: ${item.label}`).join(", ")}.`, wrong: `${todayIs(today)} Put yesterday's event on ${dayFrom(today, -1)}.` },
  };
}

/** "Today is Wednesday. Sort each event." The story gives each event's day; the hoops are the time words. */
export function buildSortTask(today = pickToday()): TimeTask {
  const events = pickEvents(3);
  const buildItems = WHENS.map((when, index) => card(events[index]!, when, today));
  return {
    kind: "timeSequence",
    scene: "sort",
    today,
    prompt: `${todayIs(today)} Sort each event into yesterday, today or tomorrow.`,
    speakText: `${todayIs(today)} Sort each event into yesterday, today or tomorrow.`,
    badgeLabel: "Sort the Events",
    buildItems: shuffle(buildItems),
    story: shuffle(buildItems.map((item) => dayLine(item.label, OFFSET[item.when], today))),
    orderedWhen: WHENS,
    feedback: { correct: "All sorted: yesterday, today and tomorrow!", wrong: `${todayIs(today)} ${dayFrom(today, -1)} was yesterday and ${dayFrom(today, 1)} is tomorrow.` },
  };
}

/**
 * "Today is Wednesday. What happens tomorrow?" Tomorrow's carriage is empty and has no day name.
 * The story gives each choice's day, and one choice is on another day, so the child must work out
 * which day tomorrow is. "predict" also shows yesterday's carriage; "plan" shows today only.
 */
export function buildNextTask(mode: "predict" | "plan", today = pickToday()): TimeTask {
  const [past, now, next, later] = pickEvents(4);
  const slots = mode === "predict" ? [slot(past!, -1, today), slot(now!, 0, today)] : [slot(now!, 0, today)];
  // Yesterday's event (or, with yesterday on the train, today's) is a choice too, as is one two days on.
  const offTrain = mode === "predict" ? { event: now!, offset: 0 } : { event: past!, offset: -1 };
  const choices = [{ event: next!, offset: 1 }, { event: later!, offset: 2 }, offTrain];
  return {
    kind: "timeSequence",
    scene: "next",
    today,
    prompt: `${todayIs(today)} What happens tomorrow?`,
    speakText: `${todayIs(today)} What happens tomorrow?`,
    badgeLabel: mode === "predict" ? "What Comes Next?" : "Plan Tomorrow",
    slots,
    story: shuffle(choices.map(({ event, offset }) => dayLine(event.label, offset, today))),
    textOptions: shuffle(choices.map(({ event }) => event.label)),
    optionIcons: Object.fromEntries(choices.map(({ event }) => [event.label, event.icon])),
    correctTextOption: next!.label,
    feedback: { correct: `Yes! Tomorrow is ${dayFrom(today, 1)}, so ${theOf(next!.label)} is tomorrow.`, wrong: `${todayIs(today)} Tomorrow is ${dayFrom(today, 1)}. Find ${dayFrom(today, 1)} in the story.` },
  };
}

export function buildMeaningTask(when: When): TimeTask {
  const meaning: Record<When, [string, string[]]> = {
    yesterday: ["The day before today", ["The day after today", "A week ago"]],
    today: ["Happening right now", ["Happened yesterday", "Happens tomorrow"]],
    tomorrow: ["The day after today", ["The day before today", "A week ago"]],
  };
  const [right, wrong] = meaning[when];
  return {
    kind: "timeSequence",
    scene: "meaning",
    prompt: `What does ${when} mean?`,
    speakText: `What does ${when} mean?`,
    badgeLabel: "What Does It Mean?",
    textOptions: shuffle([right, ...wrong]),
    correctTextOption: right,
    feedback: { correct: `Yes! ${WHEN_WORD[when]} ${when === "today" ? "is happening right now" : `is ${right.toLowerCase()}`}.`, wrong: `${WHEN_WORD[when]} ${when === "today" ? "is happening right now" : `is ${right.toLowerCase()}`}.` },
  };
}

/** A Week 7 lesson: its teaching intro once, then its activities in turn. */
export function week7Lesson(intro: TimeTask, rotation: ReadonlyArray<() => TimeTask>) {
  const cursors = new Map<string, number>();
  return {
    generate(lessonId: string): TimeTask {
      const cursor = cursors.get(lessonId);
      cursors.set(lessonId, (cursor ?? -1) + 1);
      return cursor === undefined ? { ...intro } : rotation[cursor % rotation.length]!();
    },
    reset() {
      cursors.clear();
    },
  };
}
