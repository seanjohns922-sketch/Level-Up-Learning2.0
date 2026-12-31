// Chance Hollow Level 5 hands-on rules: Week 3 Lesson 1 dice-grid counts are found by tapping the cells
// first, then typing how many. Pure functions only, so the integrity script can check every task. The
// question data itself is never changed: these rules only read it, and the typed count is marked
// against the task's own answer.
type McqLike = { kind: string; prompt: string; answer?: string; options?: string[]; visual?: { type: string; mode?: string; highlight?: unknown } };

export type DiceTapPlan = { mode: "sum" | "difference"; target: number; answer: number };

const ASK = /^How many ordered dice pairs have a (sum|difference) of (\d+)\?$/;

/** The value of one cell of the two-dice grid: first die a, second die b. */
export const diceCellValue = (mode: DiceTapPlan["mode"], a: number, b: number) => (mode === "sum" ? a + b : Math.abs(a - b));

/** How many of the 36 ordered pairs give the target. */
export function diceCount(mode: DiceTapPlan["mode"], target: number): number {
  let count = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (diceCellValue(mode, a, b) === target) count++;
  return count;
}

/** "How many ordered dice pairs have a sum of 8?" in Level 5 Week 3 Lesson 1: tap the cells, then type the count. */
export function diceTapPlan(lessonId: string | undefined, task: McqLike): DiceTapPlan | null {
  if (lessonId !== "y5-chance-w3-l1" || task.kind !== "mcq" || task.visual?.type !== "diceGrid") return null;
  const match = ASK.exec(task.prompt);
  if (!match || match[1] !== task.visual.mode || Number(match[2]) !== task.visual.highlight) return null;
  const mode = match[1] as DiceTapPlan["mode"];
  const target = Number(match[2]);
  const answer = Number(task.answer);
  return diceCount(mode, target) === answer ? { mode, target, answer } : null;
}

/** The same count in a Level 5 weekly quiz (Week 3): tap the cells, then type the count (CH5-15). */
export function quizDiceTapPlan(level: number | null, task: McqLike): DiceTapPlan | null {
  if (level !== 5 || task.kind !== "chanceQuizQuestion" || task.visual?.type !== "diceGrid") return null;
  const match = ASK.exec(task.prompt);
  if (!match || match[1] !== task.visual.mode) return null;
  const mode = match[1] as DiceTapPlan["mode"];
  const target = Number(match[2]);
  const answer = Number(task.answer);
  return diceCount(mode, target) === answer ? { mode, target, answer } : null;
}
