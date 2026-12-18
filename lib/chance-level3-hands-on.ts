// Chance Hollow Level 3 hands-on rules: which lesson tasks put event cards on the chance line, and the
// cards each one deals. Kept free of React so the integrity scripts can check every Week 1-2 task.
// The question data itself is never changed: these rules only read it.

/** The words along the line, from cannot happen to must happen. */
export const CHANCE_LINE_STOPS = [
  { key: "impossible", label: "Impossible", colour: "#dc2626" },
  { key: "unlikely", label: "Unlikely", colour: "#f59e0b" },
  { key: "even", label: "Even chance", colour: "#ca8a04" },
  { key: "likely", label: "Likely", colour: "#65a30d" },
  { key: "certain", label: "Certain", colour: "#16a34a" },
] as const;
export type ChanceStopKey = (typeof CHANCE_LINE_STOPS)[number]["key"];

export type ChanceCard = { id: string; label: string };

/**
 * "place": drag every card onto the line (the word under it lights), then answer the question as before.
 * "pile": the question asks which card belongs in one pile; dragging a card into that pile is the answer.
 */
export type ChanceLinePlan =
  | { mode: "place"; cards: ChanceCard[] }
  | { mode: "pile"; cards: ChanceCard[]; pile: ChanceStopKey }
  /** Week 3 "which result is NOT possible?": sort every outcome into Can happen or Cannot happen; the card in Cannot happen is the answer. */
  | { mode: "possible"; cards: ChanceCard[] };

type McqLike = { kind: string; prompt: string; options?: string[] };

/** "y3-chance-w2-l1" -> { week: 2, lesson: 1 }; anything else -> null. */
export function chanceLevel3Lesson(lessonId: string | undefined) {
  const match = /^y3-chance-w(\d+)-l(\d)$/.exec(lessonId ?? "");
  return match ? { week: Number(match[1]), lesson: Number(match[2]) } : null;
}

// The one event a Week 1 or Week 2 question is about, read from its own words.
const SINGLE_EVENT: Array<[RegExp, (match: RegExpExecArray) => string]> = [
  [/^(.+)\. Certain or impossible\?$/, (m) => m[1]!],
  [/^(.+)\. Likely or unlikely\?$/, (m) => m[1]!],
  [/^(.+)\. Which chance word and why\?$/, (m) => m[1]!],
  [/^You toss a fair coin\. Which chance word fits landing on (heads|tails), and why\?$/, (m) => `A fair coin lands on ${m[1]}`],
  [/^You spin once\. Which chance word fits landing on (\w+), and why\?$/, (m) => `The spinner lands on ${m[1]}`],
  [/^You pick one counter without looking\. Which chance word fits getting (\w+), and why\?$/, (m) => `You pick a ${m[1]} counter`],
  [/^(.+) is (?:certain|likely|unlikely|impossible) because…$/, (m) => m[1]!],
];

const PILE = /^Sort the cards\. Which one belongs in the (CERTAIN|LIKELY|UNLIKELY|IMPOSSIBLE) pile\?$/;
const COMPARE = /^Which event is (?:MOST|LEAST) likely to happen\?$/;
const NOT_POSSIBLE = /Which (?:\w+ )?(?:result|outcome) is NOT possible\?$/;

const cardsOf = (labels: string[]): ChanceCard[] => labels.map((label, index) => ({ id: `card-${index}`, label }));

/** The chance-line plan for a Level 3 Chance Hollow lesson task, or null when it keeps its usual card. */
export function chanceLinePlan(lessonId: string | undefined, task: McqLike): ChanceLinePlan | null {
  const lesson = chanceLevel3Lesson(lessonId);
  if (!lesson || task.kind !== "mcq") return null;
  if (lesson.week === 3) return NOT_POSSIBLE.test(task.prompt) && task.options?.length ? { mode: "possible", cards: cardsOf(task.options) } : null;
  if (lesson.week > 2) return null;
  const pile = PILE.exec(task.prompt);
  if (pile && task.options?.length) return { mode: "pile", cards: cardsOf(task.options), pile: pile[1]!.toLowerCase() as ChanceStopKey };
  if (COMPARE.test(task.prompt) && task.options?.length) return { mode: "place", cards: cardsOf(task.options) };
  for (const [pattern, eventOf] of SINGLE_EVENT) {
    const match = pattern.exec(task.prompt);
    if (match) return { mode: "place", cards: cardsOf([eventOf(match)]) };
  }
  return null;
}

/** What the board says under the line as the cards go on. */
export function chanceLineHint(plan: ChanceLinePlan, placed: number): string {
  if (plan.mode === "possible") return placed >= plan.cards.length ? "All sorted. Check your answer." : "Drag each outcome into Can happen or Cannot happen.";
  if (plan.mode === "pile") return `Drag the card that belongs in the ${plan.pile} pile onto it.`;
  if (placed >= plan.cards.length) return plan.cards.length === 1 ? "On the line! Now answer the question." : "All on the line! Now answer the question.";
  return plan.cards.length === 1 ? "Drag the card onto the chance line." : `Drag each card onto the chance line. ${plan.cards.length - placed} to go.`;
}

/** A sorted "not possible" board's answer: the one card in Cannot happen, or null when there is not exactly one. */
export function cannotHappenAnswer(plan: ChanceLinePlan, placement: Record<string, string>): string | null {
  const cannot = plan.cards.filter((card) => placement[card.id] === "cannot");
  return cannot.length === 1 ? cannot[0]!.label : null;
}
