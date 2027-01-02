// Shared pools + helpers for Measurelands Level 4 · Week 2 (Mass & Capacity).
// Each object has a few believable measurements, and every one lands exactly on
// a graduation: grams on 50 g marks, kilograms on 0.5 kg marks, millilitres on
// 250 mL marks, litres on 0.5 L marks. A reading is drawn fresh each time, so the
// same object does not always weigh or hold the same amount. Emoji MATCHES the label.

import { spreadOptions } from "@/data/activities/year4Measurelands/week1Common";

export type MassItem = { label: string; emoji: string; mass: number; unit: "g" | "kg" };
export type CapItem = { label: string; emoji: string; image?: string; value: number; unit: "mL" | "L" };
type MassSpec = { label: string; emoji: string; masses: readonly number[]; unit: "g" | "kg" };
/** A container with no fitting emoji carries its picture in `image`, and the card shows the picture instead. */
type CapSpec = { label: string; emoji: string; image?: string; values: readonly number[]; unit: "mL" | "L" };

// Grams (analog dial reads to 50 g; values ≤ 950 g stay off the 0/top point).
export const MASS_G: readonly MassSpec[] = [
  { label: "lemon", emoji: "🍋", masses: [100, 150], unit: "g" },
  { label: "apple", emoji: "🍎", masses: [150, 200, 250], unit: "g" },
  { label: "orange", emoji: "🍊", masses: [200, 250, 300, 350], unit: "g" },
  { label: "tomato", emoji: "🍅", masses: [100, 150, 200], unit: "g" },
  { label: "potato", emoji: "🥔", masses: [200, 250, 300, 350, 400, 450], unit: "g" },
  { label: "banana", emoji: "🍌", masses: [100, 150, 200], unit: "g" },
  { label: "carrot", emoji: "🥕", masses: [50, 100, 150], unit: "g" },
  { label: "onion", emoji: "🧅", masses: [150, 200, 250], unit: "g" },
  { label: "mug", emoji: "☕", masses: [300, 350, 400], unit: "g" },
  { label: "chocolate block", emoji: "🍫", masses: [150, 200, 250], unit: "g" },
  { label: "pear", emoji: "🍐", masses: [150, 200, 250], unit: "g" },
  { label: "book", emoji: "📕", masses: [450, 550, 650, 750, 850], unit: "g" },
];

// Kilograms (analog dial reads to 0.5 kg; values 0.5–4.5 kg).
export const MASS_KG: readonly MassSpec[] = [
  { label: "pineapple", emoji: "🍍", masses: [1, 1.5, 2], unit: "kg" },
  { label: "watermelon", emoji: "🍉", masses: [2.5, 3, 3.5, 4, 4.5], unit: "kg" },
  { label: "cat", emoji: "🐱", masses: [3, 3.5, 4, 4.5], unit: "kg" },
  { label: "bag of rice", emoji: "🍚", masses: [1, 1.5, 2], unit: "kg" },
  { label: "melon", emoji: "🍈", masses: [1.5, 2, 2.5], unit: "kg" },
  { label: "backpack", emoji: "🎒", masses: [2, 2.5, 3, 3.5, 4], unit: "kg" },
  { label: "brick", emoji: "🧱", masses: [2, 2.5, 3], unit: "kg" },
  { label: "puppy", emoji: "🐶", masses: [2, 2.5, 3, 3.5, 4], unit: "kg" },
  { label: "pumpkin", emoji: "🎃", masses: [1.5, 2, 2.5, 3, 3.5], unit: "kg" },
  { label: "laptop", emoji: "💻", masses: [1, 1.5, 2], unit: "kg" },
];

// Millilitres (jug reads to 250 mL; values ≤ 750 mL).
export const CAP_ML: readonly CapSpec[] = [
  { label: "cup", emoji: "☕", values: [250], unit: "mL" },
  { label: "glass", emoji: "🥛", values: [250], unit: "mL" },
  { label: "can", emoji: "🥫", values: [250], unit: "mL" },
  { label: "small bottle", emoji: "🧴", values: [250, 500, 750], unit: "mL" },
  { label: "milkshake", emoji: "🥤", values: [250, 500], unit: "mL" },
  { label: "bowl", emoji: "🥣", values: [500, 750], unit: "mL" },
  { label: "juice box", emoji: "🧃", values: [250], unit: "mL" },
];

const CONTAINERS = "/images/measurelands/containers-3d";

// Litres (jug reads to 0.5 L; values ≤ 2.5 L).
export const CAP_L: readonly CapSpec[] = [
  { label: "water bottle", emoji: "🍶", image: `${CONTAINERS}/bottle.png`, values: [0.5, 1, 1.5], unit: "L" },
  { label: "storage tub", emoji: "🥡", image: `${CONTAINERS}/storage-tub.png`, values: [1, 2], unit: "L" },
  { label: "kettle", emoji: "🫖", image: `${CONTAINERS}/kettle.png`, values: [1, 1.5, 2], unit: "L" },
  { label: "watering can", emoji: "🪣", image: `${CONTAINERS}/watering-can.png`, values: [1.5, 2, 2.5], unit: "L" },
  { label: "saucepan", emoji: "🍲", image: `${CONTAINERS}/pot.png`, values: [1.5, 2, 2.5], unit: "L" },
  { label: "jug", emoji: "🏺", image: `${CONTAINERS}/jug.png`, values: [1, 1.5, 2, 2.5], unit: "L" },
];

export function randInt(maxExclusive: number) {
  return Math.floor(Math.random() * maxExclusive);
}
export function shuffle<T>(items: readonly T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}
export function choose<T>(items: readonly T[]): T {
  return items[randInt(items.length)]!;
}

export function fmtMass(mass: number, unit: "g" | "kg") {
  return `${Number(mass.toFixed(2))} ${unit}`;
}
export function fmtCap(value: number, unit: "mL" | "L") {
  return `${Number(value.toFixed(2))} ${unit}`;
}

/** One of the object's believable masses, drawn fresh. */
export function weigh(spec: MassSpec): MassItem {
  return { label: spec.label, emoji: spec.emoji, mass: choose(spec.masses), unit: spec.unit };
}

/** One of the container's believable amounts, drawn fresh. */
export function fill(spec: CapSpec): CapItem {
  return { label: spec.label, emoji: spec.emoji, ...(spec.image ? { image: spec.image } : {}), value: choose(spec.values), unit: spec.unit };
}

export const MASS_STEP = { g: 50, kg: 0.5 } as const;
export const CAP_STEP = { mL: 250, L: 0.5 } as const;
/** The highest reading each dial or jug shows a value on (below the top of its scale). */
export const MASS_TOP = { g: 950, kg: 4.5 } as const;
export const CAP_TOP = { mL: 1000, L: 3 } as const;

/** Three mass readings one or two graduations apart, the true one among them (not always the middle). */
export function massOptions(mass: number, unit: "g" | "kg"): { options: string[]; correct: string } {
  const step = MASS_STEP[unit];
  return { options: spreadOptions(mass, step, { min: step, max: MASS_TOP[unit] }).map((v) => fmtMass(v, unit)), correct: fmtMass(mass, unit) };
}

/** Three capacity readings one or two graduations apart, the true one among them (not always the middle). */
export function capOptions(value: number, unit: "mL" | "L"): { options: number[]; correct: number } {
  const step = CAP_STEP[unit];
  return { options: spreadOptions(value, step, { min: step, max: CAP_TOP[unit] }), correct: value };
}

/** Pick n distinct items (by label) from a pool, optionally with distinct values. */
export function pickDistinct<T extends { label: string }>(pool: T[], n: number): T[] {
  return shuffle(pool).slice(0, n);
}

// ── Scales and jugs with different marks (L4-ML-02) and readings between the numbers (L3-ML-01) ──
// Each dial or jug numbers its big marks and leaves the small marks blank. The small marks are worth
// 20 g, 50 g, 0.25 kg or 0.5 kg on a scale, and 50 mL, 100 mL, 250 mL, 0.25 L or 0.5 L on a jug, so
// the child has to work out what an unnumbered mark is worth. A lesson's first reading sits on a
// numbered mark (a warm-up); every other lesson reading, and every weekly quiz reading, sits between
// the numbered marks.

export type Dial = { max: number; majorStep: number; minorStep: number };
export const MASS_DIALS: Record<"g" | "kg", readonly Dial[]> = {
  g: [{ max: 1000, majorStep: 100, minorStep: 50 }, { max: 1000, majorStep: 200, minorStep: 20 }, { max: 500, majorStep: 100, minorStep: 20 }],
  kg: [{ max: 5, majorStep: 1, minorStep: 0.5 }, { max: 5, majorStep: 1, minorStep: 0.25 }],
};
export const JUG_DIALS: Record<"mL" | "L", readonly Dial[]> = {
  mL: [{ max: 1000, majorStep: 500, minorStep: 250 }, { max: 1000, majorStep: 500, minorStep: 100 }, { max: 1000, majorStep: 200, minorStep: 50 }],
  L: [{ max: 3, majorStep: 1, minorStep: 0.5 }, { max: 2, majorStep: 1, minorStep: 0.25 }],
};

const round4 = (value: number) => Number(value.toFixed(4));
/** Whether a reading sits on one of the dial's numbered marks. */
export const onNumberedMark = (dial: Dial, value: number) => Math.abs(value / dial.majorStep - Math.round(value / dial.majorStep)) < 1e-6;

/**
 * A reading on one of the dial's marks (never 0 or the top), near the object's believable amounts:
 * on a numbered mark for a lesson's warm-up, otherwise between two numbered marks.
 */
export function markReading(dial: Dial, believable: readonly number[], numbered: boolean): number {
  const marks = Array.from({ length: Math.round(dial.max / dial.minorStep) - 1 }, (_, k) => round4((k + 1) * dial.minorStep))
    .filter((value) => onNumberedMark(dial, value) === numbered);
  const [lo, hi] = [Math.min(...believable) * 0.6, Math.max(...believable) * 1.4];
  const near = marks.filter((value) => value >= lo && value <= hi);
  return choose(near.length ? near : marks);
}

/** A dial that has a mark of the wanted kind near the object's believable amounts. */
export function dialFor(dials: readonly Dial[], believable: readonly number[]): Dial {
  const fits = dials.filter((dial) => Math.max(...believable) * 0.6 < dial.max - dial.minorStep);
  return choose(fits.length ? fits : dials);
}

/** Three readings one or two small marks apart on this dial, the true one among them. */
export function dialOptions(value: number, dial: Dial): number[] {
  // Like spreadOptions, but kept to the dial's own marks (0.25 kg would round to tenths there).
  // A decimal answer always has another decimal beside it, so it is never the only decimal among whole numbers.
  const top = round4(dial.max - dial.minorStep);
  const decimal = (v: number) => !Number.isInteger(v);
  for (const pattern of shuffle([[-2, -1], [-1, 1], [1, 2], [-3, -1], [1, 3], [-1, 2], [-2, 1]])) {
    const values = pattern.map((k) => round4(value + k * dial.minorStep));
    if (!values.every((v) => v >= dial.minorStep && v <= top)) continue;
    if (decimal(value) && !values.some(decimal)) continue;
    return shuffle([value, ...values]);
  }
  return shuffle([value, round4(value + dial.minorStep), round4(value + 2 * dial.minorStep)]);
}
