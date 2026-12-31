// Shared helpers + pools for Measurelands Level 4 · Week 3 (Temperature).
// Realistic Australian temperatures, whole numbers, 0–40 °C, no negatives, no
// decimals. The thermometer reads to the nearest degree.

export const TEMP_MAX = 50; // thermometer scale top (labels every 10)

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
export function choose<T>(items: T[]): T {
  return items[randInt(items.length)]!;
}

/** A believable temperature in [min, max] (whole degrees). */
export function pickTemp(min = 3, max = 38): number {
  return min + randInt(max - min + 1);
}

/**
 * Sky pictures that fit any temperature from cold to hot. A day's picture is chosen at random, never
 * from its temperature, so a snowflake or a blazing sun can't answer "jumper" or "swimming" for the
 * child: the thermometer has to be read.
 */
const ANY_TEMPERATURE_SKIES = ["⛅", "☁️", "🌦️", "🌬️"];

/** [n] different sky pictures, in random order. */
export function pickSkies(n: number): string[] {
  return shuffle(ANY_TEMPERATURE_SKIES).slice(0, n);
}

export const CITIES = ["Sydney", "Perth", "Hobart", "Darwin", "Melbourne", "Cairns", "Adelaide", "Brisbane"];

/** Temperatures each city can believably have (°C), so no question says "Darwin 5°C". */
const CITY_RANGES: Record<string, readonly [number, number]> = {
  Sydney: [8, 35],
  Perth: [8, 38],
  Hobart: [3, 28],
  Darwin: [20, 36],
  Melbourne: [5, 38],
  Cairns: [17, 34],
  Adelaide: [6, 38],
  Brisbane: [10, 34],
};

/** A city where [value] °C is believable, other than the ones in [exclude]. */
export function cityFor(value: number, exclude: readonly string[] = []): string {
  const unused = CITIES.filter((c) => !exclude.includes(c));
  const believable = unused.filter((c) => value >= CITY_RANGES[c]![0] && value <= CITY_RANGES[c]![1]);
  if (believable.length) return choose(believable);
  // Nothing fits exactly: the unused city whose range comes closest.
  const gap = (c: string) => Math.max(CITY_RANGES[c]![0] - value, value - CITY_RANGES[c]![1], 0);
  return [...unused].sort((a, b) => gap(a) - gap(b))[0]!;
}
export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

/** Three reading options bracketing the true temperature (varied, readable). */
export function readOptions(v: number): { options: number[]; correct: number } {
  const opts = new Set<number>([v]);
  for (const d of shuffle([2, -2, 3, -3, 4, -4, 1, -1])) {
    if (opts.size >= 3) break;
    const c = v + d;
    if (c >= 0 && c <= 45) opts.add(c);
  }
  return { options: shuffle([...opts]), correct: v };
}

/** Three thermometers (one at the target); returns them + the correct id. */
export function matchSet(v: number): { thermometers: Array<{ id: string; value: number; display: "analog" }>; correctId: string } {
  const set = new Set<number>([v]);
  for (const d of shuffle([3, -3, 5, -5, 4, -4])) {
    if (set.size >= 3) break;
    const c = v + d;
    if (c >= 0 && c <= 45) set.add(c);
  }
  const thermometers = shuffle([...set]).map((val, i) => ({ id: `t${i}`, value: val, display: "analog" as const }));
  const correctId = thermometers.find((t) => t.value === v)!.id;
  return { thermometers, correctId };
}

/** The smallest gap between temperatures that are compared or ordered, so each is read off its own thermometer. */
const MIN_TEMP_GAP = 3;

/** Pick n temperatures within [min, max], each at least MIN_TEMP_GAP degrees from the others. */
export function pickDistinctTemps(n: number, min = 5, max = 38): number[] {
  const temps: number[] = [];
  for (let guard = 0; temps.length < n && guard < 400; guard += 1) {
    const t = pickTemp(min, max);
    if (temps.every((other) => Math.abs(other - t) >= MIN_TEMP_GAP)) temps.push(t);
  }
  return temps;
}

/**
 * A thermometer reading (L3-ML-01, Level 4 part): between the numbered marks (every 10 °C), so the
 * child reads the unnumbered marks; [numbered] gives a lesson's warm-up reading on a number instead.
 */
export function pickReadTemp(min: number, max: number, numbered = false): number {
  for (let guard = 0; guard < 200; guard += 1) {
    const value = pickTemp(min, max);
    if ((value % 10 === 0) === numbered) return value;
  }
  return numbered ? 20 : 23;
}
