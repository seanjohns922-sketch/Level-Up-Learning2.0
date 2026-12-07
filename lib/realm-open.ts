import { getRealmFirstLegend, type Legend, type LegendRealmId } from "@/data/legends";

/**
 * The "<Realm> is open!" finish (approved 7 Dec 2026). A pre-test that isn't passed unlocks every earlier
 * RELIQ card, but at the level a realm's cards begin there is no earlier card to reveal. There the child
 * meets the realm instead, with its first card shown locked. Returns that card, or null for every other
 * result (passed pre-tests, post-tests and higher levels keep their own flow).
 */
export function realmOpenFirstLegend({
  yearLabel,
  realmId,
  isPostTest,
  passed,
}: {
  yearLabel: string;
  realmId: LegendRealmId;
  isPostTest: boolean;
  passed: boolean;
}): Legend | null {
  if (isPostTest || passed) return null;
  return getRealmFirstLegend(yearLabel, realmId);
}

/** One realm opening per child, realm and level. */
export function realmOpenSeenId(realmId: string, yearLabel: string) {
  return `${realmId}:${yearLabel}`;
}
