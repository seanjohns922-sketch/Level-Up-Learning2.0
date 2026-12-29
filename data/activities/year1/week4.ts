import type { PracticeTask, Difficulty } from "./practice-task";
import { diffRange } from "./practice-task";

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickStartForStep(step: number, min: number, max: number) {
  if (step === 2) {
    const first = min % 2 === 0 ? min : min + 1;
    const count = Math.max(1, Math.floor((max - first) / 2) + 1);
    return first + 2 * randInt(0, count - 1);
  }
  if (step === 5) {
    let first = min;
    if (first % 10 !== 5) first += (15 - (first % 10)) % 10;
    const count = Math.max(1, Math.floor((max - first) / 10) + 1);
    return first + 10 * randInt(0, count - 1);
  }
  if (step === 10) {
    const first = min + ((10 - (min % 10)) % 10);
    const count = Math.max(1, Math.floor((max - first) / 10) + 1);
    return first + 10 * randInt(0, count - 1);
  }
  return randInt(min, max);
}

function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const lessonBags = new Map<string, number[]>();

export function resetWeek4TaskSessionState() {
  lessonBags.clear();
}

function pickFromBag(lessonId: string, count: number) {
  let bag = lessonBags.get(lessonId);
  if (!bag || bag.length === 0) {
    bag = shuffle(Array.from({ length: count }, (_, i) => i));
    lessonBags.set(lessonId, bag);
  }
  return bag.pop() as number;
}

function uniqueInts(n: number, min: number, max: number, avoid: number[] = []) {
  const avoidSet = new Set(avoid);
  const pool: number[] = [];
  for (let x = min; x <= max; x += 1) {
    if (!avoidSet.has(x)) pool.push(x);
  }
  return shuffle(pool).slice(0, Math.max(0, n));
}

function genEqualGroups(d: Difficulty): PracticeTask {
  const [groups, perGroup] = [[3, 2], [3, 3], [4, 2], [4, 3], [5, 2], [5, 3]][randInt(0, 5)];
  return { kind: "equalGroups", prompt: "Make equal groups.", groups, perGroup, difficulty: d };
}

function genEqualGroupsMcq(d: Difficulty): PracticeTask {
  const [gLo, gHi] = diffRange(d, [2, 3], [3, 4], [3, 5]);
  const [pLo, pHi] = diffRange(d, [2, 3], [2, 4], [2, 5]);
  const groups = randInt(gLo, gHi);
  const perGroup = randInt(pLo, pHi);
  const total = groups * perGroup;
  const correct = Array.from({ length: groups }, () => perGroup);

  const unequal = new Map<string, number[]>();
  for (let from = 0; from < groups; from += 1) {
    for (let to = 0; to < groups; to += 1) {
      if (from === to) continue;
      for (let moved = 1; moved <= perGroup; moved += 1) {
        const arrangement = [...correct];
        arrangement[from] -= moved;
        arrangement[to] += moved;
        if (arrangement.some((count) => count < 0)) continue;
        unequal.set(arrangement.join("|"), arrangement);
      }
    }
  }
  const distractors = shuffle([...unequal.values()]).slice(0, 3);
  const options: { groups: number[] }[] = [correct, ...distractors].map((arrangement) => ({ groups: arrangement }));
  if (options.length !== 4 || options.some((option) => option.groups.reduce((sum, count) => sum + count, 0) !== total)) {
    throw new Error("Unable to build four valid equal-groups options.");
  }
  const shuffled = shuffle(options);
  const correctIndex = shuffled.findIndex((o) => JSON.stringify(o.groups) === JSON.stringify(correct));
  return { kind: "equalGroupsMcq", prompt: "Which picture shows equal groups?", options: shuffled, correctIndex, difficulty: d };
}

function genMissingGroupSize(d: Difficulty): PracticeTask {
  const [gLo, gHi] = diffRange(d, [2, 3], [2, 4], [2, 5]);
  const [pLo, pHi] = diffRange(d, [2, 3], [2, 5], [2, 6]);
  const groups = randInt(gLo, gHi);
  const perGroup = randInt(pLo, pHi);
  const total = groups * perGroup;
  const options = shuffle(uniqueInts(3, 2, 6, [perGroup]).concat(perGroup)).map(String);
  return { kind: "mcq", prompt: `${groups} groups of __ make ${total}`, options, answer: String(perGroup), groupPicture: { groups, total }, difficulty: d };
}

function genSkipCountMissing(d: Difficulty, config?: { step: number; start: number; length: number; minOption: number; maxOption: number }): PracticeTask {
  const step = config?.step ?? [2, 5, 10][randInt(0, 2)];
  const length = config?.length ?? (d === "easy" ? 4 : d === "medium" ? 5 : 6);
  const maxStartDefault = Math.max(0, 50 - step * (length - 1));
  const start = config?.start ?? pickStartForStep(step, 0, maxStartDefault);
  const blankIndex = randInt(1, length - 1);
  const seq = Array.from({ length }, (_, i) => start + i * step);
  const answer = seq[blankIndex];
  const minOption = config?.minOption ?? Math.max(0, answer - step * 2);
  const maxOption = config?.maxOption ?? answer + step * 2;
  const distractors = uniqueInts(3, minOption, maxOption, [answer]);
  const options = shuffle([answer, ...distractors]).map(String);
  return { kind: "mcq", prompt: `Fill the missing number: ${seq.map((v, i) => (i === blankIndex ? "__" : v)).join(", ")}`, options, answer: String(answer), difficulty: d };
}

function genSkipCountTrack(d: Difficulty): PracticeTask {
  const steps = [2, 5, 10];
  const step = steps[randInt(0, steps.length - 1)];
  const [lo, hi] = diffRange(d, [0, 20], [0, 35], [0, 50]);
  const current = pickStartForStep(step, lo, hi);
  const answer = current + step;
  const distractors = uniqueInts(3, Math.max(0, answer - step * 2), answer + step * 2, [answer]);
  const options = shuffle([answer, ...distractors]).map(String);
  return { kind: "mcq", prompt: `Tap the next number. Start at ${current}, count by ${step}s.`, options, answer: String(answer), difficulty: d };
}

/** "What comes next? 15, 20, 25, __": the child makes the next number of a skip count by 2s, 5s or 10s. */
function genSkipCountNext(d: Difficulty, step = [2, 5, 10][randInt(0, 2)]!): PracticeTask {
  const [lo, hi] = diffRange(d, [0, 20], [0, 40], [20, 90]);
  const first = pickStartForStep(step, lo, hi);
  const sequence = [first, first + step, first + step * 2];
  return { kind: "skipCountNext", prompt: `What comes next? ${sequence.join(", ")}, __`, sequence, step, answer: first + step * 3, difficulty: d };
}

/** `skipSizes` limits the group size to the counts a lesson teaches (Lesson 2: 2s, 5s and 10s). */
function genCountGroupsVisual(d: Difficulty, skipSizes?: readonly number[]): PracticeTask {
  const [gLo, gHi] = diffRange(d, [2, 3], [3, 5], [4, 6]);
  const [pLo, pHi] = diffRange(d, [2, 3], [2, 5], [2, 6]);
  const perGroup = skipSizes ? skipSizes[randInt(0, skipSizes.length - 1)]! : randInt(pLo, pHi);
  // Rows of 10 stay short enough to fit on screen.
  const groups = perGroup === 10 ? randInt(2, 3) : randInt(gLo, gHi);
  return { kind: "groupCountVisual", prompt: "How many altogether?", groups, perGroup, answer: String(groups * perGroup), difficulty: d };
}

function genGroupBoxes(d: Difficulty): PracticeTask {
  const [gLo, gHi] = diffRange(d, [2, 3], [3, 4], [3, 5]);
  const [pLo, pHi] = diffRange(d, [2, 3], [2, 5], [2, 6]);
  const groups = randInt(gLo, gHi);
  const perGroup = randInt(pLo, pHi);
  return { kind: "groupBoxes", prompt: `Make ${groups} groups of ${perGroup}.`, groups, perGroup, difficulty: d };
}

function genGroupingEstimate(d: Difficulty): PracticeTask {
  if (d === "hard") {
    // 70 to 120 (AC9M1N03): most tens come ready-made, so only 10 to 29 loose counters are bundled.
    const tensGroups = randInt(7, 11);
    const ones = randInt(1, 9);
    const readyTens = tensGroups - randInt(1, 2);
    return { kind: "groupingEstimate", prompt: "What number is shown?", tensGroups, ones, readyTens, answer: String(tensGroups * 10 + ones), difficulty: d };
  }
  const [tLo, tHi] = diffRange(d, [2, 3], [2, 5], [2, 6]);
  const tensGroups = randInt(tLo, tHi);
  const ones = randInt(1, 9);
  return { kind: "groupingEstimate", prompt: "What number is shown?", tensGroups, ones, answer: String(tensGroups * 10 + ones), difficulty: d };
}

export function generateWeek4Task(
  lessonId: string,
  ctx?: { secondsLeft: number; totalSeconds: number },
  d: Difficulty = "easy"
): PracticeTask {
  if (lessonId === "y1-w4-l1") {
    const kinds = [() => genEqualGroups(d), () => genEqualGroupsMcq(d), () => genMissingGroupSize(d)];
    return kinds[pickFromBag(lessonId, kinds.length)]();
  }
  if (lessonId === "y1-w4-l2") {
    if (d === "hard") {
      const modes = [
        () => genSkipCountMissing(d, { step: 2, start: 0, length: 6, minOption: 0, maxOption: 30 }),
        () => genSkipCountMissing(d, { step: 5, start: 5, length: 6, minOption: 0, maxOption: 40 }),
        () => genSkipCountMissing(d, { step: 10, start: 60, length: 5, minOption: 60, maxOption: 100 }),
        () => genSkipCountNext(d),
      ];
      return modes[pickFromBag(`${lessonId}-hard`, modes.length)]();
    }
    const kinds = [() => genSkipCountMissing(d), () => genSkipCountTrack(d), () => genSkipCountNext(d), () => genCountGroupsVisual(d, [2, 5, 10])];
    return kinds[pickFromBag(lessonId, kinds.length)]();
  }
  if (lessonId === "y1-w4-l3") {
    const kinds = [() => genCountGroupsVisual(d), () => genGroupBoxes(d), () => genGroupingEstimate(d)];
    return kinds[pickFromBag(lessonId, kinds.length)]();
  }
  return genCountGroupsVisual(d);
}
