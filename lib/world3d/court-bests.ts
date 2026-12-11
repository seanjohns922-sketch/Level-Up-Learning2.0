// Personal bests on the hub's courts, one per kind of court (basketball, the Driveway Hoop, each sport),
// kept on this device like the race bests. `points` is the most scored on one court in a visit;
// `aroundSeconds` the fastest Around the World.
export type CourtBest = { points?: number; aroundSeconds?: number };
export type CourtBests = Readonly<Record<string, CourtBest>>;

export const courtBestKey = (scope: string) => `lul:central-world:court-best:v1:${scope}`;

export function readCourtBests(scope: string): CourtBests {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(courtBestKey(scope)) ?? "{}");
    return saved && typeof saved === "object" ? (saved as CourtBests) : {};
  } catch {
    return {};
  }
}

/** The bests with a new score folded in (higher points, faster Around the World), or the same object if nothing beat them. */
export function withCourtBest(bests: CourtBests, game: string, score: CourtBest): CourtBests {
  const was = bests[game] ?? {};
  const points = score.points !== undefined && score.points > (was.points ?? 0) ? score.points : was.points;
  const aroundSeconds = score.aroundSeconds !== undefined && score.aroundSeconds < (was.aroundSeconds ?? Infinity) ? score.aroundSeconds : was.aroundSeconds;
  if (points === was.points && aroundSeconds === was.aroundSeconds) return bests;
  return { ...bests, [game]: { points, aroundSeconds } };
}

export function writeCourtBests(scope: string, bests: CourtBests) {
  try {
    window.localStorage.setItem(courtBestKey(scope), JSON.stringify(bests));
  } catch {
    // Storage full or blocked: the best just isn't remembered.
  }
}
