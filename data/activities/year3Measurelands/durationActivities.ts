// Shared Year 3 duration activity pool — familiar activities with the sensible
// unit and a realistic duration in that unit. Emoji MATCHES the label.
// Used across Week 5 (Time Trails) L1–L3.

export type DurUnit = "s" | "min" | "hr";
/** `label` names the card; `event` is the same activity as it reads inside a sentence ("brushing your teeth takes…"). */
export type DurActivity = { label: string; event: string; emoji: string; unit: DurUnit; value: number };

export const UNIT_WORD: Record<DurUnit, string> = { s: "seconds", min: "minutes", hr: "hours" };
const UNIT_WORD_ONE: Record<DurUnit, string> = { s: "second", min: "minute", hr: "hour" };

/** "1 second", "20 seconds". */
export function durationAmount(value: number, unit: DurUnit) {
  return `${value} ${value === 1 ? UNIT_WORD_ONE[unit] : UNIT_WORD[unit]}`;
}

/** Capitalises the first letter, for an activity event at the start of a sentence. */
export function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function toSeconds(v: number, u: DurUnit) {
  return u === "s" ? v : u === "min" ? v * 60 : v * 3600;
}

export const SEC_ACTIVITIES: DurActivity[] = [
  { label: "blink", event: "a blink", emoji: "👁️", unit: "s", value: 1 },
  { label: "clap", event: "a clap", emoji: "👏", unit: "s", value: 1 },
  { label: "click your fingers", event: "clicking your fingers", emoji: "🫰", unit: "s", value: 1 },
  { label: "sneeze", event: "a sneeze", emoji: "🤧", unit: "s", value: 2 },
  { label: "tie your shoes", event: "tying your shoes", emoji: "👟", unit: "s", value: 20 },
  { label: "wash your hands", event: "washing your hands", emoji: "🧼", unit: "s", value: 30 },
];

export const MIN_ACTIVITIES: DurActivity[] = [
  { label: "brush your teeth", event: "brushing your teeth", emoji: "🪥", unit: "min", value: 2 },
  { label: "read a page", event: "reading a page", emoji: "📖", unit: "min", value: 3 },
  { label: "eat lunch", event: "eating lunch", emoji: "🍽️", unit: "min", value: 20 },
  { label: "do homework", event: "doing homework", emoji: "📝", unit: "min", value: 30 },
  { label: "ride a bike", event: "a bike ride", emoji: "🚲", unit: "min", value: 30 },
  { label: "swimming lesson", event: "a swimming lesson", emoji: "🏊", unit: "min", value: 45 },
  { label: "football game", event: "a football game", emoji: "⚽", unit: "min", value: 90 },
];

export const HR_ACTIVITIES: DurActivity[] = [
  { label: "watch a movie", event: "watching a movie", emoji: "🍿", unit: "hr", value: 2 },
  { label: "car trip", event: "a car trip", emoji: "🚗", unit: "hr", value: 3 },
  { label: "flight", event: "a flight", emoji: "✈️", unit: "hr", value: 5 },
  { label: "school day", event: "a school day", emoji: "🏫", unit: "hr", value: 6 },
  { label: "sleep overnight", event: "a night's sleep", emoji: "😴", unit: "hr", value: 8 },
];

export const ALL_ACTIVITIES: DurActivity[] = [...SEC_ACTIVITIES, ...MIN_ACTIVITIES, ...HR_ACTIVITIES];
