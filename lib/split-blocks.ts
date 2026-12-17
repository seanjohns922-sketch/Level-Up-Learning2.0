// Tens and ones split between two parts and the whole left in the middle. Pure functions, so the
// board, the lesson card and the marking tests share them.
import { tensAndOnes } from "@/data/activities/year1/number-words";

export type SplitZone = "part1" | "whole" | "part2";
export type Blocks = { tens: number; ones: number };
export type SplitState = Record<SplitZone, Blocks>;

export const valueOf = (blocks: Blocks) => blocks.tens * 10 + blocks.ones;

/** The whole number built in the middle, both parts empty. */
export function startSplit(target: number): SplitState {
  return { part1: { tens: 0, ones: 0 }, whole: { tens: Math.floor(target / 10), ones: target % 10 }, part2: { tens: 0, ones: 0 } };
}

export function move(state: SplitState, from: SplitZone, to: SplitZone, place: keyof Blocks): SplitState {
  if (from === to || state[from][place] === 0) return state;
  return { ...state, [from]: { ...state[from], [place]: state[from][place] - 1 }, [to]: { ...state[to], [place]: state[to][place] + 1 } };
}

/** "2 tens and 3 ones", or just "2 tens" / "3 ones" when the other place is empty. */
export function blocksLabel(blocks: Blocks): string {
  return tensAndOnes(blocks.tens, blocks.ones).split(" and ").filter((part) => !part.startsWith("0 ")).join(" and ");
}
