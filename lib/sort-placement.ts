/** A placement with one card moved into a group, or (with null) back out to the tray. */
export function movePlacement(placement: Record<string, string>, itemId: string, hoopId: string | null): Record<string, string> {
  const next = { ...placement };
  delete next[itemId];
  if (hoopId) next[itemId] = hoopId;
  return next;
}
