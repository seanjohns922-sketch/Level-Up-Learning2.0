/** A placement with one card moved into a group, or (with null) back out to the tray. */
export function movePlacement(placement: Record<string, string>, itemId: string, hoopId: string | null): Record<string, string> {
  const next = { ...placement };
  delete next[itemId];
  if (hoopId) next[itemId] = hoopId;
  return next;
}

/** A quiz sort's saved placements (item id to group id), or none when nothing usable was saved. */
export function savedPlacement(saved: unknown): Record<string, string> {
  if (!saved || typeof saved !== "object") return {};
  return Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

/** A quiz order's saved ids, first to last, or none when nothing usable was saved. */
export function savedOrder(saved: unknown): string[] {
  return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
}
