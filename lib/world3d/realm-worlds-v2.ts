/**
 * The rebuilt realm worlds ("v2": Number Nexus, Measurelands, Starpath, Statistica,
 * Pattern Peaks, Chance Hollow) are the realm worlds for everyone. `?world=classic`
 * opens the previous world for comparison, and NEXT_PUBLIC_REALM_WORLDS_V2=0 switches
 * them off site-wide as an emergency rollback without a code change.
 */
export function isRealmWorldsV2Enabled(search?: { get(name: string): string | null } | null) {
  if (process.env.NEXT_PUBLIC_REALM_WORLDS_V2 === "0") return false;
  return search?.get("world") !== "classic";
}
