// ── Measurelands · Week 4 · Duration Dunes — shared activity registry ──
// Familiar Foundation events with a relative duration rank (lower = quicker).
// Ranks are spaced so "obviously different" pairs are easy to enforce: a compare
// pair must differ by >= 4, and the short time / long time sort only uses ranks
// <=3 or >=7 (the ambiguous middle is never sorted). Foundation duration is
// experienced, not measured — no minutes, clocks or timers.
import type { PracticeTask } from "@/data/activities/year1/practice-task";

type CompareTask = Extract<PracticeTask, { kind: "measurementCompare" }>;
type Accent = CompareTask["objects"][number]["accent"];

export type DurationActivity = {
  id: string;
  label: string;
  imageSrc: string;
  /** Relative duration rank (1 = quickest … 10 = longest). Ordering only. */
  durationValue: number;
};

const base = "/images/measurelands/duration-3d";

export const WEEK4_ACTIVITIES: Record<string, DurationActivity> = {
  washHands: { id: "wash-hands", label: "Washing Hands", imageSrc: `${base}/wash-hands.png`, durationValue: 1 },
  shoes: { id: "shoes", label: "Putting on Shoes", imageSrc: `${base}/shoes.png`, durationValue: 2 },
  brushTeeth: { id: "brush-teeth", label: "Brushing Teeth", imageSrc: `${base}/brush-teeth.png`, durationValue: 3 },
  drawing: { id: "drawing", label: "Drawing a Picture", imageSrc: `${base}/drawing.png`, durationValue: 5 },
  reading: { id: "reading", label: "Reading a Story", imageSrc: `${base}/reading.png`, durationValue: 5 },
  lunch: { id: "lunch", label: "Eating Lunch", imageSrc: `${base}/lunch.png`, durationValue: 6 },
  sandcastle: { id: "sandcastle", label: "Building a Sandcastle", imageSrc: `${base}/sandcastle.png`, durationValue: 7 },
  travel: { id: "travel", label: "Travelling to School", imageSrc: `${base}/travel.png`, durationValue: 7 },
  movie: { id: "movie", label: "Watching a Movie", imageSrc: `${base}/movie.png`, durationValue: 9 },
  sleeping: { id: "sleeping", label: "Sleeping", imageSrc: `${base}/sleeping.png`, durationValue: 10 },
};

export const WEEK4_ACTIVITY_LIST: DurationActivity[] = Object.values(WEEK4_ACTIVITIES);

/** A short time is a rank of 3 or less, a long time 7 or more. */
export const SHORT_TIME_MAX = 3;
export const LONG_TIME_MIN = 7;

/**
 * "Short time or long time?": one activity into a short-time or long-time basket. Says how long
 * something takes, never "quick" or "slow", which are speed words (a movie is not slow).
 */
export function buildShortLongTimeSort(activity: DurationActivity, accent: Accent): CompareTask {
  if (activity.durationValue > SHORT_TIME_MAX && activity.durationValue < LONG_TIME_MIN) throw new Error(`${activity.label} is neither a short nor a long time.`);
  const short = activity.durationValue <= SHORT_TIME_MAX;
  return {
    kind: "measurementCompare",
    scene: "sort",
    prompt: "Short time or long time?",
    speakText: `Does ${activity.label.toLowerCase()} take a short time or a long time?`,
    badgeLabel: "Short Time or Long Time?",
    objects: [{ id: activity.id, label: activity.label, icon: "", imageSrc: activity.imageSrc, compareValue: activity.durationValue, axis: "duration", accent }],
    bins: [
      { id: "short", label: "Short time", icon: "short-time" },
      { id: "long", label: "Long time", icon: "long-time" },
    ],
    correctOptionId: short ? "short" : "long",
    feedback: {
      correct: short ? "Yes! That takes a short time." : "Yes! That takes a long time.",
      wrong: "Think about how long it usually takes.",
    },
  };
}
