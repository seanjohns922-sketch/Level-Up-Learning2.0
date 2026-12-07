import { rexRandom } from "@/lib/rex";

export type QuestSpot = [x: number, z: number];

/**
 * The day's quest spots from a realm's hand-placed list: only spots the explorer can stand on (and inside the
 * level's bounds, clear of anything listed in `avoid`), shuffled by the day's seed. The first `count` are the
 * day's crystals; any after that are for other quests (the villager's lost item). Same seed, same spots.
 */
export function pickQuestSpots(
  candidates: readonly QuestSpot[],
  count: number,
  seed: number,
  canStandAt: (x: number, z: number) => boolean = () => true,
  avoid: readonly QuestSpot[] = [],
  clearance = 4,
): QuestSpot[] {
  const open = candidates.filter(([x, z]) => canStandAt(x, z) && !avoid.some(([ax, az]) => Math.hypot(ax - x, az - z) < clearance));
  const rnd = rexRandom(seed), out = [...open];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out.slice(0, count);
}

/** The nearest spot not yet found, for the hint arrow. */
export function nearestSpot(from: QuestSpot, spots: readonly QuestSpot[], found: readonly number[]): number | null {
  let best: number | null = null, bestDistance = Infinity;
  spots.forEach(([x, z], index) => {
    if (found.includes(index)) return;
    const distance = Math.hypot(x - from[0], z - from[1]);
    if (distance < bestDistance) { bestDistance = distance; best = index; }
  });
  return best;
}
