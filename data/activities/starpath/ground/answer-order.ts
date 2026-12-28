// Where answers sit in Ground Starpath questions. Orders were worked out from the round number
// (rotate by round, sort by a round formula), so the answer walked a fixed cycle: slot 1, 2, 3,
// or first every time. A shuffle seeded from the question keeps each question stable but
// scatters the answer, and a seeded flag does the same for same/different style choices.
import { choiceSlot } from "@/lib/choice-order";

/** `items` shuffled by `seed`: the same seed always gives the same order. */
export function seededOrder<T>(items: readonly T[], seed: string): T[] {
  const order = [...items];
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swap = choiceSlot(`${seed}:${index}`, index + 1);
    [order[index], order[swap]] = [order[swap]!, order[index]!];
  }
  return order;
}

/** One of `values`, picked by `seed`. */
export function seededPick<T>(values: readonly T[], seed: string): T {
  return values[choiceSlot(seed, values.length)]!;
}
