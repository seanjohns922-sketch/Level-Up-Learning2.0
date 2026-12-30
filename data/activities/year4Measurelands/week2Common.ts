// Shared pools + helpers for Measurelands Level 4 · Week 2 (Mass & Capacity).
// Each object has a few believable measurements, and every one lands exactly on
// a graduation: grams on 50 g marks, kilograms on 0.5 kg marks, millilitres on
// 250 mL marks, litres on 0.5 L marks. A reading is drawn fresh each time, so the
// same object does not always weigh or hold the same amount. Emoji MATCHES the label.

import { spreadOptions } from "@/data/activities/year4Measurelands/week1Common";

export type MassItem = { label: string; emoji: string; mass: number; unit: "g" | "kg" };
export type CapItem = { label: string; emoji: string; value: number; unit: "mL" | "L" };
type MassSpec = { label: string; emoji: string; masses: readonly number[]; unit: "g" | "kg" };
type CapSpec = { label: string; emoji: string; values: readonly number[]; unit: "mL" | "L" };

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
  { label: "yoghurt tub", emoji: "🍦", values: [250, 500], unit: "mL" },
  { label: "bowl", emoji: "🥣", values: [500, 750], unit: "mL" },
  { label: "juice box", emoji: "🧃", values: [250], unit: "mL" },
];

// Litres (jug reads to 0.5 L; values ≤ 2.5 L).
export const CAP_L: readonly CapSpec[] = [
  { label: "water bottle", emoji: "🍶", values: [0.5, 1, 1.5], unit: "L" },
  { label: "milk carton", emoji: "🥛", values: [1, 2], unit: "L" },
  { label: "kettle", emoji: "🫖", values: [1, 1.5, 2], unit: "L" },
  { label: "watering can", emoji: "🪣", values: [1.5, 2, 2.5], unit: "L" },
  { label: "saucepan", emoji: "🍲", values: [1.5, 2, 2.5], unit: "L" },
  { label: "jug", emoji: "🏺", values: [1, 1.5, 2, 2.5], unit: "L" },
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
  return { label: spec.label, emoji: spec.emoji, value: choose(spec.values), unit: spec.unit };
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
