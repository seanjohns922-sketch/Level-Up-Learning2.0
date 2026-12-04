import { CHRONOROK_OPEN_DAYS, CRYSTALS_TO_AWAKEN } from "./chronorok";

/**
 * What the Chrono Crystal reveal shows after a lesson or quiz, worked out from the server's count and
 * what this browser last showed the learner. Pure, so it can be tested; it never changes the count,
 * only which moment is shown and what is remembered on the device.
 */

export type CrystalMilestone = "first" | "open" | "quarter" | "awaken" | null;
/** What the learner was last shown on this device, per student. */
export type SeenCrystals = { crystals: number; learningDays: number; year: number };
export type CrystalProgress = { crystals: number; learningDays: number; year: number; open: boolean };
export type PlannedReveal = {
  crystals: number;
  learningDays: number;
  milestone: CrystalMilestone;
  /** The count the reveal ticks up from, and how many crystals that is. */
  from: number;
  gained: number;
};
export type CrystalRevealPlan = {
  /** One reveal at most: the open moment folds the new crystals into itself instead of a second pop-up. */
  reveal: PlannedReveal | null;
  /** Always remembered, so the same crystals are never shown twice. */
  seen: SeenCrystals;
  /** The school year whose "Chronorok is open!" moment this learner has seen on this device. */
  openSeenYear: number | null;
};

export function planCrystalReveal(progress: CrystalProgress, seen: SeenCrystals | null, openSeenYear: number | null): CrystalRevealPlan {
  const { crystals, learningDays, year } = progress;
  const next = { crystals, learningDays, year };
  // Every learner sees the hall open once a year, on this device, even if their first check comes after day 5.
  const openDue = (progress.open || learningDays >= CHRONOROK_OPEN_DAYS) && openSeenYear !== year;
  // The count this reveal starts from: what was last shown this school year; a new year starts at none.
  const from = seen && seen.year === year ? seen.crystals : seen ? 0 : null;
  const gained = from === null ? 0 : Math.max(0, crystals - from);
  const quiet = { reveal: null, seen: next, openSeenYear };

  if (crystals < 1) return quiet;
  if (openDue) {
    return { reveal: { crystals, learningDays, milestone: "open", from: from ?? crystals, gained }, seen: next, openSeenYear: year };
  }
  if (from === null) {
    // First time on this device: the very first crystal gets its moment; older ones are recorded quietly.
    if (learningDays > 1) return quiet;
    return { reveal: { crystals, learningDays, milestone: "first", from: 0, gained: crystals }, seen: next, openSeenYear };
  }
  if (gained < 1) return quiet;
  // The awakening itself comes from the server; at 100 without a new card, the count just ticks up.
  const milestone: CrystalMilestone = crystals >= CRYSTALS_TO_AWAKEN ? null
    : crystals === 1 && learningDays <= 1 ? "first"
    : crystals === 25 || crystals === 50 || crystals === 75 ? "quarter"
    : null;
  return { reveal: { crystals, learningDays, milestone, from, gained }, seen: next, openSeenYear };
}

/** "+1 Chrono Crystal", "+3 Chrono Crystals". */
export function gainedHeadline(gained: number) {
  return `+${gained} Chrono Crystal${gained === 1 ? "" : "s"}`;
}
