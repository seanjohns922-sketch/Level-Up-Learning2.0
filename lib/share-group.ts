"use client";

// The state behind a share or group drag task, kept apart from the board so it can be tested
// without a browser.
import { useState } from "react";

/** A tap deals to the plate with the fewest, starting from the next in turn, so tapping is always fair. */
function nextFairPlate(counts: number[], from: number) {
  const fewest = Math.min(...counts);
  for (let step = 0; step < counts.length; step += 1) {
    const plate = (from + step) % counts.length;
    if (counts[plate] === fewest) return plate;
  }
  return from;
}

export type ShareGroupSetup = { mode: "sharing"; total: number; groups: number } | { mode: "grouping"; total: number; groupSize: number };

/**
 * The state of a share or group: how many sit on each plate (sharing, one plate per group from
 * the start) or in each group (grouping, a new group opening each time one fills).
 */
export function useShareGroup(setup: ShareGroupSetup) {
  const sharing = setup.mode === "sharing";
  const fresh = () => (sharing ? Array<number>(setup.groups).fill(0) : [0]);
  const [counts, setCounts] = useState<number[]>(fresh);
  const [nextPlate, setNextPlate] = useState(0);
  const placed = counts.reduce((sum, n) => sum + n, 0);
  const left = setup.total - placed;
  const fair = counts.every((n) => n === counts[0]);
  return {
    setup, counts, left, placed, fair,
    /** Sharing: every plate has the same and too few are left to go round again. Grouping: all placed. */
    ready: sharing ? fair && left < counts.length : left === 0,
    dealTo: nextFairPlate(counts, nextPlate),
    share(plate: number) {
      if (left === 0 || !Number.isInteger(plate) || plate < 0 || plate >= counts.length) return;
      setCounts(counts.map((n, i) => (i === plate ? n + 1 : n)));
      setNextPlate((plate + 1) % counts.length);
    },
    group() {
      if (left === 0 || setup.mode !== "grouping") return;
      const next = [...counts];
      next[next.length - 1] += 1;
      if (next[next.length - 1] === setup.groupSize && left > 1) next.push(0);
      setCounts(next);
    },
    takeBack(plate: number) {
      setCounts(counts.map((n, i) => (i === plate ? Math.max(0, n - 1) : n)));
      setNextPlate(plate);
    },
    startAgain() {
      setCounts(fresh());
      setNextPlate(0);
    },
  };
}

export type ShareGroupState = ReturnType<typeof useShareGroup>;
