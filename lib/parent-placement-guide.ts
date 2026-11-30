import { parentLevelLabel } from "./parent-curriculum";
import { SCHOOL_YEAR_LEVEL_OPTIONS } from "./studentLevelLabel";

/** What parents need to place a child at the level they are working at, realm by realm. */

export type HomeRealmOption = { realmId: string; levels: readonly string[] };

/** Leaves a realm unplaced. It opens once the child reaches its first level in another realm. */
export const NOT_YET = "not-yet";

/** The curriculum area a teacher or school report uses for each realm. */
const REALM_MATHS_AREAS: Readonly<Record<string, string>> = {
  number: "Number",
  measurement: "Measurement",
  space: "Space (shape and location)",
  statistics: "Statistics (data)",
  pattern: "Algebra (patterns)",
  chance: "Probability (chance)",
};

export function realmMathsArea(realmId: string) {
  return REALM_MATHS_AREAS[realmId] ?? null;
}

function levelIndex(level: string) {
  return SCHOOL_YEAR_LEVEL_OPTIONS.findIndex((option) => option === level);
}

/** Creating a child places every realm that teaches their school year, so only later-starting realms can wait. */
export function canWaitToStart(realm: HomeRealmOption, schoolYear: string) {
  return levelIndex(realm.levels[0]!) > levelIndex(schoolYear);
}

/** Nothing is guessed from the school year: parents choose each level, and realms that can wait do. */
export function initialStartingLevels(realms: readonly HomeRealmOption[], schoolYear: string): Record<string, string> {
  return Object.fromEntries(
    realms.filter((realm) => canWaitToStart(realm, schoolYear)).map((realm) => [realm.realmId, NOT_YET]),
  );
}

export function everyRealmChosen(realms: readonly HomeRealmOption[], choices: Readonly<Record<string, string>>) {
  return realms.every((realm) => Boolean(choices[realm.realmId]));
}

/** The realm levels to save, without the realms that are waiting. */
export function startingLevelsToSave(choices: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(Object.entries(choices).filter(([, level]) => level !== NOT_YET));
}

export function teacherLevelMessage(childName: string) {
  return `Hi, we're setting up RELIQ maths at home. Which curriculum level should ${childName} be working on now in each area: number, algebra, measurement, space, statistics and probability? Thank you.`;
}

/**
 * Victorian report scores and the level to start at. A whole score means that
 * level is achieved, and .5 is halfway through the next one, so both start at
 * the next level. The highest level also takes every score above its own.
 */
export function reportScoreRows(levels: readonly string[]) {
  return levels.map((level, index) => {
    const startAt = parentLevelLabel(level);
    if (index === 0) return { score: "Below Foundation (F)", startAt };
    if (index === 1) return { score: "F or F.5", startAt };
    const achieved = index - 1;
    return { score: index === levels.length - 1 ? `${achieved}.0 or above` : `${achieved}.0 or ${achieved}.5`, startAt };
  });
}
