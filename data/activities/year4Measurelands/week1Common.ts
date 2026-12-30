// Shared object pool + helpers for Measurelands Level 4 · Week 1 (Precision
// Measuring). Every object is drawn to scale (width = lengthCm) and its emoji
// MATCHES the label; whole-cm ranges keep sizes believable. Readings land on a
// millimetre mark (AC9M4M01: partial units on a scaled instrument): halves stay
// common as the first step, with every other tenth and some whole centimetres.
// No "ruler" object — a 30 cm ruler exceeds the scale.

export type W1ObjectSpec = { label: string; icon: string; min: number; max: number };

export const W1_OBJECTS: W1ObjectSpec[] = [
  { label: "pencil", icon: "✏️", min: 14, max: 17 },
  { label: "crayon", icon: "🖍️", min: 7, max: 9 },
  { label: "marker", icon: "🖊️", min: 11, max: 13 },
  { label: "spoon", icon: "🥄", min: 11, max: 13 },
  { label: "toy car", icon: "🚗", min: 6, max: 8 },
  { label: "paintbrush", icon: "🖌️", min: 17, max: 19 },
  { label: "toothbrush", icon: "🪥", min: 16, max: 18 },
  { label: "scissors", icon: "✂️", min: 13, max: 15 },
  { label: "leaf", icon: "🍃", min: 7, max: 11 },
  { label: "feather", icon: "🪶", min: 9, max: 12 },
  { label: "key", icon: "🔑", min: 5, max: 6 },
  { label: "ribbon", icon: "🎀", min: 12, max: 15 },
];

export const W1_MAX_RULER = 20;

export function randInt(maxExclusive: number) {
  return Math.floor(Math.random() * maxExclusive);
}

export function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

export type W1Object = { label: string; icon: string; lengthCm: number };

/**
 * Shuffle measured objects so they never start sorted shortest → longest (or longest → shortest),
 * which would hand an ordering task its answer by position. Needs distinct lengths.
 */
export function shuffleUnsorted<T extends { lengthCm: number }>(items: T[]): T[] {
  const sorted = (list: T[]) =>
    list.every((item, i) => i === 0 || list[i - 1]!.lengthCm < item.lengthCm) ||
    list.every((item, i) => i === 0 || list[i - 1]!.lengthCm > item.lengthCm);
  if (items.length < 3) return shuffle(items);
  let next = shuffle(items);
  while (sorted(next)) next = shuffle(items);
  return next;
}

/** Lengths to one decimal place, kept exact (6 + 0.3 is 6.3, never 6.299999). */
export function tenths(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Millimetres past the whole centimetre: a half in [halfShare] of draws, else any other
 * millimetre mark (1-9) or, now and then, exactly on a whole centimetre.
 */
export function pickMillimetres(halfShare = 0.3): number {
  if (Math.random() < halfShare) return 5;
  const others = [0, 1, 2, 3, 4, 6, 7, 8, 9];
  return others[randInt(others.length)]!;
}

/** An object measured to the nearest millimetre within [maxLen]. */
export function pickW1Object(opts?: { maxLen?: number; exclude?: string[]; halfShare?: number }): W1Object {
  const maxLen = opts?.maxLen ?? W1_MAX_RULER;
  const exclude = opts?.exclude ?? [];
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const spec = W1_OBJECTS[randInt(W1_OBJECTS.length)]!;
    const whole = spec.min + randInt(spec.max - spec.min + 1);
    const lengthCm = tenths(whole + pickMillimetres(opts?.halfShare) / 10);
    if (lengthCm <= maxLen && !exclude.includes(spec.label)) {
      return { label: spec.label, icon: spec.icon, lengthCm };
    }
  }
  const spec = W1_OBJECTS.find((s) => s.min + 0.5 <= maxLen && !exclude.includes(s.label)) ?? W1_OBJECTS[1]!;
  return { label: spec.label, icon: spec.icon, lengthCm: spec.min + 0.5 };
}

/** "How long is the pencil?" / "How long are the scissors?" */
export function howLongPrompt(label: string): string {
  return label === "scissors" ? "How long are the scissors?" : `How long is the ${label}?`;
}

/**
 * Three choices around [answer]: both below, one either side, or both above, chosen at random, so the
 * answer is not always the middle value. Steps are multiples of [step]; values stay inside [min, max].
 */
export function spreadOptions(answer: number, step: number, bounds: { min: number; max?: number }): number[] {
  const patterns = shuffle([[-2, -1], [-1, 1], [1, 2]]);
  for (const pattern of patterns) {
    const values = pattern.map((k) => tenths(answer + k * step));
    if (values.every((v) => v >= bounds.min && (bounds.max === undefined || v <= bounds.max))) return shuffle([answer, ...values]);
  }
  return shuffle([answer, tenths(answer + step), tenths(answer + 2 * step)]);
}

/** A ruler a little longer than the object, capped at 20 cm. */
export function rulerFor(lengthCm: number, margin = 3): number {
  return Math.min(W1_MAX_RULER, Math.ceil(lengthCm) + 1 + randInt(margin));
}
