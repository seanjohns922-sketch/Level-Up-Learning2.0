import type { PracticeTask, Difficulty } from "./practice-task";
import { diffRange } from "./practice-task";

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** A share for "Is this shared equally?": equal plates, or one counter moved from one child to another. */
export function makeShareFairSplit(groups: number, each: number, isFair: boolean, draw: (count: number) => number = (count) => randInt(0, count - 1)) {
  const distribution = Array.from({ length: groups }, () => each);
  if (!isFair) {
    const from = draw(groups);
    const to = (from + 1 + draw(groups - 1)) % groups;
    distribution[from] -= 1;
    distribution[to] += 1;
  }
  return { total: groups * each, groups, distribution, isFair };
}

export function generateWeek9Task(lessonId: string, d: Difficulty = "easy"): PracticeTask {
  const [gLo, gHi] = diffRange(d, [2, 3], [2, 4], [2, 5]);
  const [pLo, pHi] = diffRange(d, [2, 3], [2, 4], [2, 5]);

  if (lessonId === "y1-w9-l1") {
    const mode = randInt(0, 2);
    if (mode === 0) {
      const groups = randInt(gLo, gHi);
      const perChild = randInt(pLo, pHi);
      const total = Math.min(20, groups * perChild);
      return { kind: "shareDrag", total, groups, difficulty: d };
    }
    if (mode === 1) {
      const groups = randInt(gLo, gHi);
      const perChild = randInt(pLo, pHi);
      const total = Math.min(20, groups * perChild);
      return { kind: "shareDeal", total, groups, difficulty: d };
    }
    return { kind: "shareFair", ...makeShareFairSplit(randInt(gLo, Math.min(gHi, 4)), randInt(pLo, pHi), Math.random() < 0.5), difficulty: d };
  }

  if (lessonId === "y1-w9-l2") {
    const mode = randInt(0, 2);
    if (mode === 0) {
      const groups = randInt(gLo, gHi);
      const perGroup = randInt(pLo, pHi);
      const total = groups * perGroup;
      return { kind: "groupBoxesInput", total, groups, difficulty: d };
    }
    if (mode === 1) {
      const groups = randInt(gLo, gHi);
      const perGroup = randInt(pLo, pHi);
      const total = groups * perGroup;
      return { kind: "groupBoxesTap", total, groups, difficulty: d };
    }
    const groups = randInt(gLo, gHi);
    const perGroup = randInt(pLo, pHi);
    const total = groups * perGroup;
    return { kind: "missingGroupSize", total, groups, answer: perGroup, difficulty: d };
  }

  // Lesson 3 "Model sharing using materials": the counters are dealt, dragged onto plates, or a share
  // is checked for fairness, with up to 20 counters (grouping is Week 10).
  if (lessonId === "y1-w9-l3") {
    const mode = randInt(0, 2);
    const groups = randInt(gLo, gHi);
    const each = randInt(pLo, Math.min(pHi + 1, Math.floor(20 / groups)));
    if (mode === 0) return { kind: "shareDeal", total: groups * each, groups, difficulty: d };
    if (mode === 1) return { kind: "shareDrag", total: groups * each, groups, difficulty: d };
    return { kind: "shareFair", ...makeShareFairSplit(Math.min(groups, 4), each, Math.random() < 0.5), difficulty: d };
  }

  return generateWeek9Task("y1-w9-l1", d);
}
