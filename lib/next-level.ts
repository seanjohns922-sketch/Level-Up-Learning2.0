import { LEVEL7_LIVE } from "./level7-release";
import { LEVEL8_LIVE } from "./level8-release";
import { SCHOOL_YEAR_LEVEL_OPTIONS } from "./studentLevelLabel";

/**
 * The level that 85% on a level's test leads to, or null when there isn't one.
 * A pre-test or diagnostic leads to that level's own test; a post-test starts the level.
 * (A Ground pre-test only records a starting score, so it never leads on.)
 */
export function nextLevelAfter(level: string): string | null {
  const index = SCHOOL_YEAR_LEVEL_OPTIONS.findIndex((option) => option === level);
  const next = index < 0 ? undefined : SCHOOL_YEAR_LEVEL_OPTIONS[index + 1];
  if (!next || (next === "Year 7" && !LEVEL7_LIVE) || (next === "Year 8" && !LEVEL8_LIVE)) return null;
  return next;
}
