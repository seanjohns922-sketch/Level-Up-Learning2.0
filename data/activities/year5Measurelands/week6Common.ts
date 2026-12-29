import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { clockFace, fmt12, fmt24, MIDDAY } from "@/lib/time-notation";

// ── Measurelands · Level 5 · Week 6 — shared helpers (Time Travellers) ────────
// AC9M5M03: compare 12- and 24-hour time; interpret and use timetables. Times
// are MINUTES from midnight (0-1439); shown as 24-hour HH:MM or 12-hour h:mm am/pm.

export function randInt(n: number): number {
  return Math.floor(Math.random() * n);
}
export function randRange(min: number, max: number): number {
  return min + randInt(max - min + 1);
}
export function choose<T>(items: T[]): T {
  return items[randInt(items.length)]!;
}
export function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = randInt(i + 1);
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

export function fmtDur(mins: number): string {
  const h = Math.floor(mins / 60), m = mins % 60;
  return h > 0 ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}

type Time24Task = Extract<PracticeTask, { kind: "time24" }>;
type TimetableTask = Extract<PracticeTask, { kind: "timetable" }>;

/** A realistic time (minutes), 5-minute resolution, biased across the day + traps. */
function pickTime(): number {
  const specials = [0, 720, 780, 60]; // 00:00, 12:00, 13:00, 01:00 — classic traps
  if (randInt(4) === 0) return choose(specials);
  const h = randInt(24);
  return h * 60 + randInt(12) * 5;
}

// ── Lesson 1: 24-hour conversions ─────────────────────────────────────────────
function to24Options(min: number): string[] {
  const correct = fmt24(min);
  const h24 = Math.floor(min / 60);
  const set = new Set<string>([correct]);
  if (h24 >= 12) set.add(fmt24(min - 720)); // forgot to add 12 (14:15 -> 02:15)
  else set.add(fmt24((min + 720) % 1440)); // added 12 wrongly
  set.add(fmt24((min + 60) % 1440)); // off by an hour
  const opts = shuffle([...set]).slice(0, 3);
  while (opts.length < 3) opts.push(fmt24((min + opts.length * 65) % 1440));
  return shuffle([...new Set([correct, ...opts])].slice(0, 3));
}

export function convertTask(): Time24Task {
  const min = pickTime();
  return {
    kind: "time24",
    scene: "convert",
    minutes: min,
    direction: "to24",
    showClock: true,
    prompt: `What is ${fmt12(min)} in 24-hour time?`,
    speakText: `What is ${fmt12(min)} written in 24-hour time?`,
    badgeLabel: "Convert the Time",
    options: to24Options(min),
    correctOption: fmt24(min),
    feedback: { correct: `Yes — ${fmt12(min)} is ${fmt24(min)}.`, wrong: `${to24Rule(min)} — ${fmt12(min)} is ${fmt24(min)}.` },
  };
}

/** The 12- to 24-hour rule that applies to this time: the "add 12" rule is only true from 1 pm to 11 pm. */
export function to24Rule(min: number): string {
  const h24 = Math.floor(min / 60);
  if (h24 === 0) return "Just after midnight, the hour is 00";
  if (h24 < 12) return "Before midday, keep the hour";
  if (h24 === 12) return "Midday hours stay 12";
  return "After midday, add 12 hours";
}

export function matchTask(): Time24Task {
  const min = pickTime();
  return {
    kind: "time24",
    scene: "match",
    minutes: min,
    prompt: "Which 24-hour time matches the clock?",
    speakText: "Read the clock. Which 24-hour time matches it?",
    badgeLabel: "Match the Time",
    options: to24Options(min),
    correctOption: fmt24(min),
    feedback: { correct: `Yes — that's ${fmt24(min)}.`, wrong: `Read the clock and the am/pm — it's ${fmt24(min)}.` },
  };
}

export function mistakeTask(): Time24Task {
  // Choose a 1 pm to 11 pm time so the "forgot to add 12" trap (and its feedback) is true.
  const h = 13 + randInt(10); // 13..22
  const min = h * 60 + randInt(12) * 5;
  const wrong = fmt24(min - 720);
  return {
    kind: "time24",
    scene: "mistake",
    minutes: min,
    prompt: "What is the correct 24-hour time?",
    speakText: `Professor Gauge wrote ${fmt12(min)} as ${wrong}. That's not right. What is the correct 24-hour time?`,
    badgeLabel: "Professor Gauge's Mistake",
    statement: `Gauge says ${fmt12(min)} = ${wrong}`,
    options: to24Options(min),
    correctOption: fmt24(min),
    feedback: { correct: `Yes — it's a pm time, so add 12: ${fmt24(min)}.`, wrong: `It's after midday — add 12 hours to get ${fmt24(min)}.` },
  };
}

// ── Lessons 2-3: timetables ───────────────────────────────────────────────────
const DESTS = [
  { dest: "Beach", emoji: "🏖️" },
  { dest: "City", emoji: "🏙️" },
  { dest: "Airport", emoji: "✈️" },
  { dest: "Museum", emoji: "🏛️" },
  { dest: "Zoo", emoji: "🦁" },
  { dest: "Stadium", emoji: "🏟️" },
  { dest: "Camp", emoji: "⛺" },
  { dest: "Harbour", emoji: "⚓" },
  { dest: "Mountains", emoji: "⛰️" },
];
const CONTEXTS = [
  { label: "Bus Timetable", emoji: "🚌" },
  { label: "Train Timetable", emoji: "🚆" },
  { label: "Ferry Timetable", emoji: "⛴️" },
  { label: "Coach Timetable", emoji: "🚐" },
];
const NAMES = ["Coastal Express", "Metro Flyer", "Sunrise Line", "Harbour Hopper", "Valley Rider", "Sky Express", "River Runner", "Ranger Coach", "Summit Link"];

type Svc = { id: string; route: string; emoji: string; dest: string; departMin: number; arriveMin: number };

function makeServices(): { context: { label: string; emoji: string }; rows: Svc[]; filters: Array<{ id: string; label: string; dest: string }> } {
  const context = choose(CONTEXTS);
  const names = shuffle(NAMES);
  const four = shuffle(DESTS).slice(0, 4);
  const dup = choose(four);
  const destSeq = shuffle([...four, dup]); // 5 services, one dest appears twice
  let t = randRange(7 * 60, 9 * 60);
  const rows: Svc[] = destSeq.map((d, i) => {
    const departMin = t;
    const journey = choose([25, 30, 40, 45, 50, 60, 75, 90]);
    t += randRange(15, 40);
    return { id: `s${i}`, route: names[i]!, emoji: d.emoji, dest: d.dest, departMin, arriveMin: departMin + journey };
  });
  const used = [...new Set(rows.map((r) => r.dest))];
  const filters = used.map((dest) => ({ id: dest, label: `${DESTS.find((x) => x.dest === dest)!.emoji} ${dest}`, dest }));
  return { context, rows, filters };
}

export function findTask(): TimetableTask {
  const { context, rows, filters } = makeServices();
  const singles = [...new Set(rows.map((r) => r.dest))].filter((d) => rows.filter((r) => r.dest === d).length === 1);
  const target = choose(singles);
  const row = rows.find((r) => r.dest === target)!;
  return {
    kind: "timetable",
    scene: "find",
    context,
    prompt: `Which service goes to the ${target}?`,
    speakText: `Use the timetable. Which service goes to the ${target}? Tap its row.`,
    badgeLabel: "Find the Service",
    rows,
    filters,
    answerRowId: row.id,
    feedback: { correct: `Yes — the ${row.route} goes to the ${target}, leaving at ${fmt24(row.departMin)}.`, wrong: `Use the filter or the emoji to find the ${target} service.` },
  };
}

export function compareTask(): TimetableTask {
  const { context, rows, filters } = makeServices();
  const dupDest = [...new Set(rows.map((r) => r.dest))].find((d) => rows.filter((r) => r.dest === d).length === 2);
  const group = dupDest ? rows.filter((r) => r.dest === dupDest) : rows;
  const first = group.reduce((a, b) => (a.arriveMin <= b.arriveMin ? a : b));
  const dest = dupDest ?? "destination";
  return {
    kind: "timetable",
    scene: "compare",
    context,
    prompt: `Two services go to the ${dest}. Which arrives first?`,
    speakText: `Two services go to the ${dest}. Read the arrival times. Which one arrives first?`,
    badgeLabel: "Which Arrives First?",
    rows,
    filters,
    answerRowId: first.id,
    feedback: { correct: `Yes — the ${first.route} arrives first at ${fmt24(first.arriveMin)}.`, wrong: `Compare the Arrives column — the earlier time wins.` },
  };
}

export function detectiveTask(): TimetableTask {
  const { context, rows, filters } = makeServices();
  const row = choose(rows);
  const dur = row.arriveMin - row.departMin;
  const opts = shuffle([...new Set([fmtDur(dur), fmtDur(dur + 15), fmtDur(Math.max(5, dur - 15)), fmtDur(dur + 30)])]).slice(0, 3);
  if (!opts.includes(fmtDur(dur))) opts[0] = fmtDur(dur);
  return {
    kind: "timetable",
    scene: "mcq",
    context,
    prompt: `How long is the ${row.route} journey to the ${row.dest}?`,
    speakText: `The ${row.route} leaves at ${fmt24(row.departMin)} and arrives at ${fmt24(row.arriveMin)}. How long is the journey?`,
    badgeLabel: "Timetable Detective",
    rows,
    filters,
    options: shuffle(opts),
    correctOption: fmtDur(dur),
    feedback: { correct: `Yes — ${fmt24(row.departMin)} to ${fmt24(row.arriveMin)} is ${fmtDur(dur)}.`, wrong: `Count from ${fmt24(row.departMin)} to ${fmt24(row.arriveMin)} — ${fmtDur(dur)}.` },
  };
}

/** L3 — "arrive in time": exactly one service arrives before the deadline, and it
 *  is not necessarily the first-departing (best ≠ earliest). */
export function arriveInTimeTask(kind: "excursion" | "camp"): TimetableTask {
  const context = choose(CONTEXTS);
  const names = shuffle(NAMES);
  const d = choose(DESTS);
  // 3 services to the same place, journeys chosen so depart-order ≠ arrive-order.
  const start = randRange(7 * 60 + 30, 9 * 60);
  const legs = shuffle([
    { dep: start, jrn: 90 },
    { dep: start + 20, jrn: 45 },
    { dep: start + 40, jrn: 60 },
  ]);
  const rows: Svc[] = legs.map((l, i) => ({ id: `s${i}`, route: names[i]!, emoji: d.emoji, dest: d.dest, departMin: l.dep, arriveMin: l.dep + l.jrn }));
  const sortedArr = [...rows].sort((a, b) => a.arriveMin - b.arriveMin);
  const winner = sortedArr[0]!;
  const deadline = Math.floor((winner.arriveMin + sortedArr[1]!.arriveMin) / 2 / 5) * 5;
  const label = kind === "excursion" ? "excursion" : "camp";
  return {
    kind: "timetable",
    scene: "compare",
    context,
    prompt: `The ${label} at the ${d.dest} starts at ${fmt24(deadline)}. Which service gets you there in time?`,
    speakText: `The ${label} starts at ${fmt24(deadline)}. Check the arrival times — which service arrives before it starts? It may not be the first to leave.`,
    badgeLabel: kind === "excursion" ? "School Excursion" : "Adventure Camp",
    rows,
    filters: [{ id: d.dest, label: `${d.emoji} ${d.dest}`, dest: d.dest }],
    answerRowId: winner.id,
    feedback: { correct: `Yes — the ${winner.route} arrives at ${fmt24(winner.arriveMin)}, before ${fmt24(deadline)}.`, wrong: `Check the Arrives column — only one arrives before ${fmt24(deadline)}. The earliest to leave isn't always the one.` },
  };
}

/** L3 — mission: combine 24-hour + elapsed. "Leave at X, trip takes D — arrive?" */
export function missionTask(): TimetableTask {
  const { context, rows, filters } = makeServices();
  const row = choose(rows);
  const dur = row.arriveMin - row.departMin;
  const set = new Set<string>([fmt24(row.arriveMin), fmt24(row.arriveMin - 60), fmt24(row.arriveMin + dur), fmt24(row.departMin)]);
  const opts = shuffle([...set]).slice(0, 3);
  if (!opts.includes(fmt24(row.arriveMin))) opts[0] = fmt24(row.arriveMin);
  return {
    kind: "timetable",
    scene: "mcq",
    context,
    prompt: `The ${row.route} leaves at ${fmt24(row.departMin)} and takes ${fmtDur(dur)}. What time does it arrive?`,
    speakText: `The ${row.route} leaves at ${fmt24(row.departMin)} and the trip takes ${fmtDur(dur)}. What time does it arrive?`,
    badgeLabel: "Journey Mission",
    rows,
    filters,
    options: shuffle(opts),
    correctOption: fmt24(row.arriveMin),
    feedback: { correct: `Yes — ${fmt24(row.departMin)} plus ${fmtDur(dur)} is ${fmt24(row.arriveMin)}.`, wrong: `Add ${fmtDur(dur)} to ${fmt24(row.departMin)} — ${fmt24(row.arriveMin)}.` },
  };
}

// ── Lesson 2: compare time systems ────────────────────────────────────────────
const PEOPLE = ["Mia", "Noah", "Ava", "Leo", "Isla", "Jack", "Ruby", "Oliver", "Zoe", "Kai", "Amelia", "Lucas"];

/** Where a time sits in the day, as a phrase: "in the evening". */
function partOfDay(min: number): string {
  if (min < 60) return "just after midnight";
  if (min < MIDDAY) return "in the morning";
  if (min < 18 * 60) return "in the afternoon";
  return "in the evening";
}

function dayPart(min: number): NonNullable<Time24Task["dayPart"]> {
  if (min < 5 * 60 || min >= 21 * 60) return "Night";
  if (min < MIDDAY) return "Morning";
  if (min < 18 * 60) return "Afternoon";
  return "Evening";
}

/** A time on the 5-minute grid from `fromMin` to `toMin`. */
function timeBetween(fromMin: number, toMin: number): number {
  return randRange(Math.ceil(fromMin / 5), Math.floor(toMin / 5)) * 5;
}

/** A 12-hour time beside a 24-hour station clock: the same moment, or 12 hours apart. */
export function sameTask(): Time24Task {
  const minutes = timeBetween(0, 1435);
  const same = randInt(2) === 0;
  const compareMinutes = same ? minutes : (minutes + MIDDAY) % 1440;
  const explain = `${fmt12(minutes)} is ${partOfDay(minutes)}. In 24-hour time that is ${fmt24(minutes)}.`;
  return {
    kind: "time24",
    scene: "same",
    minutes,
    compareMinutes,
    prompt: "Do these two times show the same moment?",
    speakText: `Do ${fmt12(minutes)} and ${fmt24(compareMinutes)} on the station clock show the same moment?`,
    badgeLabel: "Same or different?",
    options: ["Same time", "Different times"],
    correctOption: same ? "Same time" : "Different times",
    feedback: {
      correct: same ? `Yes — ${fmt12(minutes)} is ${fmt24(minutes)}.` : `Yes — ${fmt12(minutes)} is ${fmt24(minutes)}, not ${fmt24(compareMinutes)}.`,
      wrong: same ? `${explain} So they show the same time.` : `${explain} ${fmt24(compareMinutes)} is ${clockFace(compareMinutes)} ${partOfDay(compareMinutes)}.`,
    },
  };
}

/** Five times across the day, some in 12-hour and some in 24-hour form, to put in order. */
export function orderTask(): Time24Task {
  const times = new Set<number>();
  while (times.size < 5) {
    const candidate = timeBetween(0, 1435);
    if ([...times].every((time) => Math.abs(time - candidate) >= 40)) times.add(candidate);
  }
  // At least two of each form, so the child has to compare across the systems.
  const twelveHour = new Set(shuffle([...times]).slice(0, randRange(2, 3)));
  const orderTimes = shuffle([...times]).map((minutes, index) => ({ id: `t${index}`, minutes, label: twelveHour.has(minutes) ? fmt12(minutes) : fmt24(minutes) }));
  const sorted = [...orderTimes].sort((a, b) => a.minutes - b.minutes);
  return {
    kind: "time24",
    scene: "order",
    orderTimes,
    prompt: "Drag the times into order, from earliest to latest.",
    speakText: `Put these times in order, from earliest to latest: ${orderTimes.map((time) => time.label).join(", ")}.`,
    badgeLabel: "Order the Day",
    correctOption: sorted.map((time) => time.label).join(", "),
    feedback: {
      correct: "Yes — that's the day in order.",
      wrong: `Change every time to 24-hour first: ${sorted.map((time) => fmt24(time.minutes)).join(", ")}.`,
    },
  };
}

const STORY_TIMES: Array<{ text: (name: string) => string; fromMin: number; toMin: number }> = [
  { text: (name) => `${name}'s soccer training starts at`, fromMin: 16 * 60, toMin: 19 * 60 },
  { text: (name) => `${name}'s swimming lesson starts at`, fromMin: 7 * 60, toMin: 18 * 60 },
  { text: () => "The school bus leaves at", fromMin: 7 * 60, toMin: 8 * 60 + 45 },
  { text: () => "The movie starts at", fromMin: 13 * 60, toMin: 21 * 60 },
  { text: (name) => `${name} eats breakfast at`, fromMin: 6 * 60, toMin: 9 * 60 },
  { text: (name) => `${name}'s piano lesson is at`, fromMin: 15 * 60, toMin: 18 * 60 },
  { text: () => "The baker starts work at", fromMin: 3 * 60, toMin: 5 * 60 + 30 },
  { text: () => "The night train leaves at", fromMin: 21 * 60, toMin: 23 * 60 + 55 },
  { text: () => "Lunch is served at", fromMin: 12 * 60, toMin: 13 * 60 + 30 },
  { text: (name) => `${name}'s dance class finishes at`, fromMin: 17 * 60, toMin: 20 * 60 },
  { text: () => "The library opens at", fromMin: 9 * 60, toMin: 10 * 60 + 30 },
  { text: () => "The farmers market closes at", fromMin: 12 * 60, toMin: 14 * 60 },
];

/** A story time in 12-hour form, typed as 24-hour hours and minutes. */
export function type24Task(): Time24Task {
  const story = choose(STORY_TIMES);
  const minutes = timeBetween(story.fromMin, story.toMin);
  const sentence = `${story.text(choose(PEOPLE))} ${fmt12(minutes)}.`;
  return {
    kind: "time24",
    scene: "type24",
    minutes,
    dayPart: dayPart(minutes),
    prompt: `${sentence} Write it in 24-hour time.`,
    speakText: `${sentence} Write it in 24-hour time. Type the hours, then the minutes.`,
    badgeLabel: "Write it in 24-hour time",
    correctOption: fmt24(minutes),
    feedback: {
      correct: `Yes — ${fmt12(minutes)} is ${fmt24(minutes)}.`,
      wrong: minutes < MIDDAY
        ? `${fmt12(minutes)} is ${partOfDay(minutes)}, so keep the hour: ${fmt24(minutes)}.`
        : minutes < 13 * 60
          ? `${fmt12(minutes)} is just after midday, so the hour stays 12: ${fmt24(minutes)}.`
          : `${fmt12(minutes)} is after midday, so add 12 to the hour: ${fmt24(minutes)}.`,
    },
  };
}

// ── Lesson 3: time conversion problems ────────────────────────────────────────
const TOWNS = ["Geelong", "Ballarat", "Bendigo", "Warrnambool", "Shepparton", "Traralgon", "Seymour", "Echuca", "Mildura", "Bairnsdale", "Castlemaine", "Wodonga"];
const SERVICES = ["train", "bus", "coach"];

/** A departure board in 24-hour time; the child writes one departure in 12-hour time. */
export function departureTask(): Time24Task {
  const towns = shuffle(TOWNS).slice(0, 3);
  const board: Array<{ dest: string; minutes: number }> = [];
  const times = new Set<number>();
  while (times.size < 3) times.add(timeBetween(5 * 60, 23 * 60 + 55));
  [...times].sort((a, b) => a - b).forEach((minutes, index) => board.push({ dest: towns[index]!, minutes }));
  const asked = choose(board);
  const service = choose(SERVICES);
  return {
    kind: "time24",
    scene: "departure",
    minutes: asked.minutes,
    board,
    boardDest: asked.dest,
    prompt: `The ${asked.dest} ${service} leaves at ${fmt24(asked.minutes)}. What is that in 12-hour time?`,
    speakText: `The ${asked.dest} ${service} leaves at ${fmt24(asked.minutes)}. What is that in 12-hour time? Type the hours and minutes, then choose am or pm.`,
    badgeLabel: "Read the Timetable",
    correctOption: fmt12(asked.minutes),
    feedback: {
      correct: `Yes — ${fmt24(asked.minutes)} is ${fmt12(asked.minutes)}.`,
      wrong: asked.minutes < MIDDAY
        ? `${fmt24(asked.minutes)} is before midday, so it is am: ${fmt12(asked.minutes)}.`
        : asked.minutes < 13 * 60
          ? `${fmt24(asked.minutes)} is just after midday, so it is ${fmt12(asked.minutes)}.`
          : `${fmt24(asked.minutes)} is after midday: take away 12 from the hour and write pm — ${fmt12(asked.minutes)}.`,
    },
  };
}

const MIDNIGHT_STORIES: Array<{ text: string; card: "midday" | "midnight" }> = [
  { text: "Fireworks start at", card: "midnight" },
  { text: "The night bus leaves at", card: "midnight" },
  { text: "The ghost tour ends at", card: "midnight" },
  { text: "The baby wakes up at", card: "midnight" },
  { text: "The New Year party countdown ends at", card: "midnight" },
  { text: "The school picnic starts at", card: "midday" },
  { text: "Lunch is at", card: "midday" },
  { text: "The parade begins at", card: "midday" },
  { text: "The swimming carnival breaks for lunch at", card: "midday" },
  { text: "The bell for lunch rings at", card: "midday" },
];

/** Midday and midnight: a 12:xx am/pm time typed in 24-hour form (12 midnight is 00:00). */
export function midnightTask(): Time24Task {
  const story = choose(MIDNIGHT_STORIES);
  const pastTwelve = randInt(3) === 0 ? 0 : timeBetween(5, 55);
  const minutes = (story.card === "midday" ? MIDDAY : 0) + pastTwelve;
  const spoken = pastTwelve === 0 ? `12 ${story.card}` : fmt12(minutes);
  return {
    kind: "time24",
    scene: "midnight",
    minutes,
    midnightCard: story.card,
    prompt: `${story.text} ${spoken}. Write it in 24-hour time.`,
    speakText: `${story.text} ${spoken}. Write it in 24-hour time. Type the hours, then the minutes.`,
    badgeLabel: "Midday and midnight",
    correctOption: fmt24(minutes),
    feedback: {
      correct: `Yes — ${spoken} is ${fmt24(minutes)}.`,
      wrong: story.card === "midnight"
        ? `A new day starts at midnight, so the hour is 00: ${spoken} is ${fmt24(minutes)}.`
        : `Midday is 12:00, so the hour stays 12: ${spoken} is ${fmt24(minutes)}.`,
    },
  };
}

const VENUES: Array<{ place: string; name: string; opensMin: number; closesMin: number; note: string }> = [
  { place: "pool", name: "Riverside Pool", opensMin: 6 * 60, closesMin: 20 * 60, note: "Open every day" },
  { place: "library", name: "Town Library", opensMin: 9 * 60, closesMin: 17 * 60 + 30, note: "Monday to Saturday" },
  { place: "skate park", name: "Hilltop Skate Park", opensMin: 7 * 60, closesMin: 21 * 60, note: "Lights off at closing" },
  { place: "museum", name: "Science Museum", opensMin: 10 * 60, closesMin: 17 * 60, note: "Last entry 30 minutes before closing" },
  { place: "café", name: "Corner Café", opensMin: 7 * 60 + 30, closesMin: 15 * 60, note: "Open every day" },
  { place: "supermarket", name: "Fresh Market", opensMin: 7 * 60, closesMin: 22 * 60, note: "Open every day" },
  { place: "bakery", name: "Sunrise Bakery", opensMin: 5 * 60 + 30, closesMin: 14 * 60, note: "Fresh bread daily" },
  { place: "cinema", name: "Star Cinema", opensMin: 11 * 60, closesMin: 23 * 60 + 30, note: "Open every day" },
  { place: "zoo", name: "City Zoo", opensMin: 9 * 60, closesMin: 17 * 60, note: "Open every day" },
  { place: "gym", name: "Peak Gym", opensMin: 5 * 60, closesMin: 21 * 60 + 30, note: "Members and visitors" },
];

/** A sign with opening hours in 24-hour time, an arrival in 12-hour time, and three reasons. */
export function openTask(): Time24Task {
  const venue = choose(VENUES);
  const visitor = choose(PEOPLE);
  const when = choose(["open", "open", "afterClose", "beforeOpen"] as const);
  // The museum's last entry rule would make late arrivals a second question, so arrive with time to spare.
  const minutes = when === "open"
    ? timeBetween(venue.opensMin + 15, venue.closesMin - 35)
    : when === "afterClose"
      ? timeBetween(venue.closesMin + 15, Math.min(venue.closesMin + 180, 1435))
      : timeBetween(Math.max(5, venue.opensMin - 150), venue.opensMin - 15);
  const arrival = fmt12(minutes);
  const open = fmt24(venue.opensMin), close = fmt24(venue.closesMin);
  // Wrong reasons use real mix-ups: reading the 12-hour digits as 24-hour, or adding or forgetting 12.
  const shifted = minutes < MIDDAY ? minutes + MIDDAY : minutes - MIDDAY;
  const reasons = when === "open"
    ? {
        correct: `Yes. ${arrival} is ${fmt24(minutes)}, which is before ${close}.`,
        wrong: [`No. ${clockFace(minutes)} is earlier than ${open}.`, `No. ${arrival} is ${fmt24(shifted)}, which is after closing.`],
      }
    : when === "afterClose"
      ? {
          correct: `No. ${arrival} is ${fmt24(minutes)}, which is after ${close}.`,
          wrong: [`Yes. ${clockFace(minutes)} is before ${close}.`, `Yes. ${arrival} is ${fmt24(shifted)}, which is after ${open}.`],
        }
      : {
          correct: `No. ${arrival} is ${fmt24(minutes)}, which is before ${open}.`,
          wrong: [`Yes. ${arrival} is ${fmt24(shifted)}, which is after ${open}.`, `Yes. ${clockFace(minutes)} is before ${close}.`],
        };
  return {
    kind: "time24",
    scene: "open",
    minutes,
    venue: { name: venue.name, opensMin: venue.opensMin, closesMin: venue.closesMin, note: venue.note },
    visitor,
    prompt: `${visitor} gets to the ${venue.place} at ${arrival}. Is it open?`,
    speakText: `The ${venue.name} is open from ${open} to ${close}. ${visitor} gets there at ${arrival}. Is it open? Choose the right reason.`,
    badgeLabel: "Is it open?",
    options: shuffle([reasons.correct, ...reasons.wrong]),
    correctOption: reasons.correct,
    feedback: {
      correct: `Yes — ${arrival} is ${fmt24(minutes)}, and the ${venue.place} is open from ${open} to ${close}.`,
      wrong: `Change ${arrival} to 24-hour time first: ${fmt24(minutes)}. The ${venue.place} is open from ${open} to ${close}.`,
    },
  };
}
