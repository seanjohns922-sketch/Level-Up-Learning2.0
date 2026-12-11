// Skill shooting on the hub's courts: hold the button and a power meter rises and falls; let go near the
// sweet spot and it goes in. Far shots need more power and a closer release; close ones stay generous so
// little kids score too. Pure, so it can be tested. Distances are on the real-size court, in metres.
import type { SportKind } from "./sports";

/** What a shot does: goes in, only just misses (rim, post or a behind), falls short or flies long. */
export type ShotOutcome = "make" | "near" | "short" | "long";
export type ShotGame = "basketball" | SportKind;

/** Seconds for the meter to fill from empty to full; then it falls back and rises again. */
export const POWER_RISE = 1;
/** A press shorter than this is a tap: the meter keeps going and the next press throws. */
export const TAP_SECONDS = 0.22;

/** The meter after `seconds` of charging, from 0 to 1 and back again. */
export function powerAt(seconds: number) {
  const t = (Math.max(0, seconds) / POWER_RISE) % 2;
  return t < 1 ? t : 2 - t;
}

/** How hard each game plays at a distance: a soccer pitch is long, so its metres count for less. */
function difficulty(game: ShotGame, metres: number) {
  switch (game) {
    case "basketball": case "netball": return metres;
    case "soccer": return Math.max(0, metres - 4) * 0.45;
    case "footy": return Math.max(0, metres - 6) * 0.45;
    case "tennis": return 4;
  }
}

/** Where the green zone sits on the meter (further needs more power) and how wide it is either side. */
export function sweetZone(game: ShotGame, metres: number) {
  const d = difficulty(game, metres);
  // Lay-ups (and close kicks) are nearly free: most of the meter counts.
  const half = d <= 2 ? 0.34 : Math.max(0.085, 0.2 - (d - 2) * 0.014);
  const spot = Math.min(1 - half, Math.max(half, 0.5 + d * 0.03));
  return { spot, half };
}

/** Judges a release: inside the zone goes in, just outside only just misses, else short or long. */
export function judgeRelease(game: ShotGame, metres: number, power: number): ShotOutcome {
  const { spot, half } = sweetZone(game, metres);
  const off = power - spot;
  if (Math.abs(off) <= half) return "make";
  if (Math.abs(off) <= half * 1.8) return "near";
  return off < 0 ? "short" : "long";
}

/** Points multiply while you keep scoring: three in a row doubles them, five trebles them. */
export const streakMultiplier = (streak: number) => (streak >= 5 ? 3 : streak >= 3 ? 2 : 1);
