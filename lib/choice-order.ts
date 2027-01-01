// Where the correct choice sits in a multiple-choice question. Hand-written choices tend to
// list the answer first, so a child can learn the position instead of the maths. These helpers
// move the answer to a chosen slot and keep the other choices in their written order.
//
// Choices whose order carries meaning are never reordered: Yes/No style pairs, labelled
// choices that name a card or pack (Pack A, Pack B, First, Second), numbers written in
// order, and chance words, which always read Impossible → Certain. Catch-all choices such
// as "They are the same", "Both", "Neither" or "There is not enough information" stay last.

const CHANCE_SCALE = ["impossible", "very unlikely", "unlikely", "even chance", "equally likely", "likely", "very likely", "certain"];

const LABEL = /^(?:(?:pack|option|card|deal|plan|group|box|bag|team|shop|store|point|class|run|spinner)\s+[a-z0-9]|first|second|third|fourth|[a-z]|[a-z]: .+)$/i;

const CATCH_ALL =
  /^(?:same|equal|same value|they are (?:the )?same|they are equal|they (?:cost|save|have) the same(?: chance)?|either costs the same|both(?: of these)?|neither(?: of these)?|none of (?:these|the above)|all of (?:these|the above)|(?:there is )?not enough information|cannot be decided|cannot tell|it depends)$/i;

function numericValue(option: string): number | null {
  const text = option.replace(/[$,%°]|\s?(?:m²|m³|cm|mm|km|kg|mL|m|g|L)$/g, "").replace(/^\+/, "").trim();
  const fraction = /^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(text);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  return /^-?\d+(?:\.\d+)?$/.test(text) ? Number(text) : null;
}

function isWrittenInOrder(options: readonly string[]): boolean {
  const values = options.map(numericValue);
  if (values.length < 3 || values.some((value) => value === null)) return false;
  const numbers = values as number[];
  const rising = numbers.every((value, index) => index === 0 || value > numbers[index - 1]!);
  const falling = numbers.every((value, index) => index === 0 || value < numbers[index - 1]!);
  return rising || falling;
}

const isChanceScale = (options: readonly string[]) => options.every((option) => CHANCE_SCALE.includes(option.trim().toLowerCase()));

/** How many leading choices can move: catch-all choices at the end stay where they are. */
function movableCount(options: readonly string[]): number {
  let movable = options.length;
  while (movable > 0 && CATCH_ALL.test(options[movable - 1]!.trim())) movable -= 1;
  return movable;
}

/** True when reordering these choices would change what they mean. */
export function hasMeaningfulOrder(options: readonly string[]): boolean {
  if (options.length < 3) return true;
  const head = options.filter((option) => !CATCH_ALL.test(option.trim()));
  return head.length < 2 || isChanceScale(options) || head.every((option) => LABEL.test(option.trim())) || isWrittenInOrder(head);
}

/**
 * The choices with the answer moved to `slot` (wrapped to the movable choices). Chance words
 * come back in scale order and other meaningful orders unchanged; catch-all choices stay last.
 */
export function placeAnswer(options: readonly string[], answer: string, slot: number): string[] {
  if (isChanceScale(options) && options.length >= 3) {
    return [...options].sort((a, b) => CHANCE_SCALE.indexOf(a.trim().toLowerCase()) - CHANCE_SCALE.indexOf(b.trim().toLowerCase()));
  }
  if (hasMeaningfulOrder(options)) return [...options];
  const movable = movableCount(options);
  const head = options.slice(0, movable);
  const index = head.indexOf(answer);
  if (index < 0) return [...options];
  const others = head.filter((_, position) => position !== index);
  const target = ((slot % head.length) + head.length) % head.length;
  return [...others.slice(0, target), answer, ...others.slice(target), ...options.slice(movable)];
}

/**
 * The longest run in a quiz's answer slots that follows a repeating cycle of 2, 3 or 4 slots
 * (0, 2, 1, 3, 0, 2, …): a run of [length] questions, starting at question [start] (0-based).
 * A long run lets a child learn the cycle instead of reading the questions.
 */
export function longestSlotCycleRun(slots: readonly number[], periods: readonly number[] = [2, 3, 4]): { length: number; period: number; start: number } {
  let best = { length: 0, period: 0, start: 0 };
  for (const period of periods) {
    let repeats = 0;
    for (let index = period; index < slots.length; index += 1) {
      repeats = slots[index] === slots[index - period] ? repeats + 1 : 0;
      if (repeats > 0 && repeats + period > best.length) best = { length: repeats + period, period, start: index - repeats - period + 1 };
    }
  }
  return best;
}

/** A stable slot for a question, from its text, so the same question always looks the same. */
export function choiceSlot(seed: string, count: number): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  // Finish by mixing every bit, so similar prompts do not share a slot.
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) % Math.max(1, count);
}

/**
 * Choices for a set of questions shown together (a weekly quiz), with each movable answer put
 * in the slot used least so far, so no position collects the answers. Questions whose choices
 * cannot move still count. `null` entries are questions without choices and stay `null`.
 */
export function balanceChoices(questions: ReadonlyArray<{ options: readonly string[]; answer: string } | null>, offset = 0): Array<string[] | null> {
  const used = new Map<number, number[]>();
  const tally = (count: number) => {
    if (!used.has(count)) used.set(count, Array.from({ length: count }, () => 0));
    return used.get(count)!;
  };
  const movable = (question: { options: readonly string[]; answer: string }) =>
    !hasMeaningfulOrder(question.options) && question.options.slice(0, movableCount(question.options)).includes(question.answer);
  const result = questions.map((question) => (question && !movable(question) ? placeAnswer(question.options, question.answer, 0) : null));
  result.forEach((options, index) => {
    const answer = questions[index]?.answer;
    if (options && answer !== undefined && options.includes(answer)) tally(options.length)[options.indexOf(answer)]! += 1;
  });
  questions.forEach((question, index) => {
    if (!question || result[index]) return;
    const counts = tally(question.options.length);
    const slots = movableCount(question.options);
    let best = (offset + index) % slots;
    for (let step = 1; step < slots; step += 1) {
      const slot = (offset + index + step) % slots;
      if (counts[slot]! < counts[best]!) best = slot;
    }
    counts[best]! += 1;
    result[index] = placeAnswer(question.options, question.answer, best);
  });
  return result;
}
