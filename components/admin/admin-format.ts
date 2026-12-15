/** Date and label formatting for the platform owner console. All dates show in
 * Melbourne time, where the business runs, whatever the server's time zone. */

import { getRealmDefinition, tryCanonicalRealmId } from "@/lib/realms/realm-registry";

const TIME_ZONE = "Australia/Melbourne";

const DAY = new Intl.DateTimeFormat("en-AU", { timeZone: TIME_ZONE, day: "numeric", month: "short", year: "numeric" });
const SHORT_DAY = new Intl.DateTimeFormat("en-AU", { timeZone: TIME_ZONE, day: "numeric", month: "short" });
const DATE_TIME = new Intl.DateTimeFormat("en-AU", { timeZone: TIME_ZONE, dateStyle: "medium", timeStyle: "short" });

function parse(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "6 Dec 2026", or the fallback when there is no valid date. */
export function formatDay(value: string | null | undefined, fallback = "—") {
  const date = parse(value);
  return date ? DAY.format(date) : fallback;
}

/** "6 Dec", for compact lists within the current year. */
export function formatShortDay(value: string | null | undefined, fallback = "—") {
  const date = parse(value);
  return date ? SHORT_DAY.format(date) : fallback;
}

/** "6 Dec 2026, 9:30 pm". */
export function formatDateTime(value: string | null | undefined, fallback = "—") {
  const date = parse(value);
  return date ? DATE_TIME.format(date) : fallback;
}

/** A calendar date stored without a time ("2026-12-01"), shown as that same day. */
export function formatDateOnly(value: string) {
  return DAY.format(new Date(`${value}T12:00:00Z`));
}

/** "home_only" → "Home only". */
export function humanise(value: string) {
  const words = value.replaceAll("_", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "school_link" → "School Link", for headings built from identifiers. */
export function titleCase(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** "Number Y4 · W3" for a child's place in a realm. */
export function realmPosition(realm: { realmId: string; workingLevel: string | null; currentWeek: number | null }) {
  const id = tryCanonicalRealmId(realm.realmId);
  const name = id ? getRealmDefinition(id).shortName : humanise(realm.realmId);
  const level = realm.workingLevel ? realm.workingLevel.replace(/^Year /, "Y") : "Not placed";
  return `${name} ${level}${realm.currentWeek ? ` · W${realm.currentWeek}` : ""}`;
}
