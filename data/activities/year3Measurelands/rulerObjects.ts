// Level 3 Measurelands Week 1: two measured objects shown side by side must be two different objects,
// so "which is longer?" always has one clear answer (and no two cards share a name).

export type RulerObjectSpec = { label: string; icon: string; min: number; max: number };
export type MeasuredObject = { label: string; icon: string; lengthCm: number };

/**
 * The second object of a pair, swapped for the next different object in the pool when it is the same
 * object as the first. The swap draws no random numbers, so every other task stays exactly as it was:
 * the new object keeps the length (moved into its own range) nearest the old one that `fits` the pair.
 */
export function differentObject(first: MeasuredObject, second: MeasuredObject, pool: readonly RulerObjectSpec[], fits: (lengthCm: number) => boolean): MeasuredObject {
  if (second.label !== first.label) return second;
  const start = pool.findIndex((spec) => spec.label === second.label);
  for (let step = 1; step < pool.length; step += 1) {
    const spec = pool[(start + step) % pool.length]!;
    if (spec.label === first.label) continue;
    const lengths = Array.from({ length: spec.max - spec.min + 1 }, (_, i) => spec.min + i)
      .sort((a, b) => Math.abs(a - second.lengthCm) - Math.abs(b - second.lengthCm) || a - b);
    const lengthCm = lengths.find(fits);
    if (lengthCm !== undefined) return { label: spec.label, icon: spec.icon, lengthCm };
  }
  return second;
}
