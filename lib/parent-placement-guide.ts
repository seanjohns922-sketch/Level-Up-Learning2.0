import { homeRealmIsReady } from "./realm-unlock";
import { SCHOOL_YEAR_LEVEL_OPTIONS } from "./studentLevelLabel";

/** What parents need to place a child at the level they are working at, realm by realm. */

export type HomeRealmOption = { realmId: string; levels: readonly string[] };

/** Leaves a realm unplaced. It opens once the child reaches its first level in a realm that starts lower. */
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

function floorIndex(realm: HomeRealmOption) {
  return levelIndex(realm.levels[0]!);
}

/** A realm can wait until the child reaches its first level in a realm that starts lower. */
export function canWaitToStart(realm: HomeRealmOption, choices: Readonly<Record<string, string>>) {
  const levels = Object.entries(choices).map(([realm_id, working_level]) => ({ realm_id, working_level }));
  return floorIndex(realm) > 0 && !homeRealmIsReady(realm.realmId, levels);
}

/** The realms that can open this one, because they start lower. */
export function realmsThatOpen(realm: HomeRealmOption, realms: readonly HomeRealmOption[]) {
  return realms.filter((other) => floorIndex(other) < floorIndex(realm));
}

/** Nothing is guessed from the school year: parents choose each level, and realms that start above it wait. */
export function initialStartingLevels(realms: readonly HomeRealmOption[], schoolYear: string): Record<string, string> {
  return Object.fromEntries(
    realms.filter((realm) => floorIndex(realm) > levelIndex(schoolYear)).map((realm) => [realm.realmId, NOT_YET]),
  );
}

/** A realm set to wait needs a level again once the other choices would open it. */
export function realmChoice(realm: HomeRealmOption, choices: Readonly<Record<string, string>>) {
  const choice = choices[realm.realmId] ?? "";
  return choice === NOT_YET && !canWaitToStart(realm, choices) ? "" : choice;
}

export function everyRealmChosen(realms: readonly HomeRealmOption[], choices: Readonly<Record<string, string>>) {
  return realms.every((realm) => Boolean(realmChoice(realm, choices)));
}

/** Live realms that start above a level, so a child placed there leaves them on "Not yet". */
export function realmsAboveLevel(realms: readonly HomeRealmOption[], level: number) {
  return realms.filter((realm) => floorIndex(realm) > level);
}

/** One suggested level for every realm, leaving the realms that start above it on "Not yet". */
export function suggestedStartingLevels(realms: readonly HomeRealmOption[], level: number): Record<string, string> {
  const waiting = realmsAboveLevel(realms, level);
  return Object.fromEntries(
    realms.map((realm) => [realm.realmId, waiting.includes(realm) ? NOT_YET : SCHOOL_YEAR_LEVEL_OPTIONS[level]!]),
  );
}

/** The choices to save. Only a realm that already has a placement needs to be told to wait. */
export function startingLevelsToSave(choices: Readonly<Record<string, string>>, placedRealmIds: readonly string[]): Record<string, string> {
  return Object.fromEntries(
    Object.entries(choices).filter(([realmId, level]) => level !== NOT_YET || placedRealmIds.includes(realmId)),
  );
}
