// ── Measurelands · Level 1 · Week 7 — the story behind a timeline ──
// Events are picked at random, so nothing about "Swimming" or "Soccer" says when
// it happens. Every build, sort or "what comes next?" question therefore gives
// the child a short story ("Tomorrow is swimming.") that names each event's day.
// The lines are shuffled so the child has to use the time words, not the order.

type When = "yesterday" | "today" | "tomorrow";

const EVENT_PHRASE: Record<string, string> = {
  School: "school",
  Soccer: "soccer",
  Swimming: "swimming",
  Birthday: "a birthday",
  "Art Day": "Art Day",
  Excursion: "an excursion",
  Celebration: "a celebration",
  "Family Visit": "a family visit",
};

/** One sentence of the story, such as "Yesterday was swimming." */
export function timeStoryLine(when: When, label: string): string {
  const phrase = EVENT_PHRASE[label] ?? label;
  if (when === "yesterday") return `Yesterday was ${phrase}.`;
  if (when === "today") return `Today is ${phrase}.`;
  return `Tomorrow is ${phrase}.`;
}

function shuffle<T>(items: readonly T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

/** The story for a set of events, one shuffled line per event. */
export function timeStory(events: ReadonlyArray<{ when: When; label: string }>): string[] {
  return shuffle(events.map((e) => timeStoryLine(e.when, e.label)));
}

/** Event cards to place, shuffled, with the story that says which day each is on. */
export function eventsWithStory<T extends { when: When; label: string }>(events: readonly T[]): { buildItems: T[]; story: string[] } {
  return { buildItems: shuffle(events), story: timeStory(events) };
}
