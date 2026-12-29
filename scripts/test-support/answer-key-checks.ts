// Answer-key checks shared by the Level 4–6 integrity audits. A "choice set" is any list
// of options shown together with the answer that marks it, found anywhere in a task (an
// investigation's parts each carry their own).
export type ChoiceSet = { where: string; options: string[]; correct: string };

type Node = Record<string, unknown>;

const labelOf = (option: unknown) =>
  option && typeof option === "object" ? String((option as Node).label ?? (option as Node).id) : String(option);

function correctOf(node: Node, labels: string[]): string | undefined {
  if (Array.isArray(node.correctOptionIds)) {
    const option = (node.options as Node[]).find((candidate) => (node.correctOptionIds as unknown[]).includes(candidate.id));
    return option ? labelOf(option) : undefined;
  }
  const correct = node.answer ?? node.correctAnswer ?? node.correctNumber ?? node.correctOption;
  if (correct !== undefined) return String(correct);
  return typeof node.correctIndex === "number" ? labels[node.correctIndex] : undefined;
}

export function choiceSets(task: unknown, where = ""): ChoiceSet[] {
  if (Array.isArray(task)) return task.flatMap((item, index) => choiceSets(item, `${where}[${index}]`));
  if (!task || typeof task !== "object") return [];
  const node = task as Node;
  const sets: ChoiceSet[] = [];
  if (Array.isArray(node.options) && node.options.length > 0) {
    const options = node.options.map(labelOf);
    const correct = correctOf(node, options);
    if (correct !== undefined) sets.push({ where: where || String(node.prompt ?? node.q ?? ""), options, correct });
  }
  for (const [key, value] of Object.entries(node)) {
    if (key !== "options" && value && typeof value === "object") sets.push(...choiceSets(value, `${where}.${key}`));
  }
  return sets;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Every choice set shows its correct answer. */
export function missingCorrect(task: unknown): ChoiceSet[] {
  return choiceSets(task).filter((set) => !set.options.some((option) => same(option, set.correct)));
}

const unitOf = (label: string) => /\s(m²|m³|cm²|cm³|km|cm|mm|m|mL|L|kg|g)$/.exec(label.trim())?.[1];

/** Choice sets whose correct answer is the only choice in its unit, so the unit gives it away. */
export function unitGiveaways(task: unknown): ChoiceSet[] {
  return choiceSets(task).filter((set) => {
    const unit = unitOf(set.correct);
    return unit !== undefined && set.options.filter((option) => unitOf(option) === unit).length === 1 && set.options.some((option) => unitOf(option) !== undefined && unitOf(option) !== unit);
  });
}

/** Choice sets that show the same choice twice. */
export function duplicateChoices(task: unknown): ChoiceSet[] {
  return choiceSets(task).filter((set) => new Set(set.options.map((option) => option.trim().toLowerCase())).size !== set.options.length);
}

/**
 * Where the answers sit, per number of choices: shares[count][slot] is the fraction of the
 * `count`-choice sets whose answer is in that slot. Only 3- and 4-choice sets are counted.
 */
export function answerPositions(sets: ChoiceSet[]): Map<number, { total: number; shares: number[] }> {
  const tallies = new Map<number, number[]>();
  for (const set of sets) {
    if (set.options.length < 3 || set.options.length > 4) continue;
    const slot = set.options.findIndex((option) => same(option, set.correct));
    if (slot < 0) continue;
    if (!tallies.has(set.options.length)) tallies.set(set.options.length, Array.from({ length: set.options.length }, () => 0));
    tallies.get(set.options.length)![slot]! += 1;
  }
  return new Map([...tallies].map(([count, slots]) => {
    const total = slots.reduce((sum, n) => sum + n, 0);
    return [count, { total, shares: slots.map((n) => n / total) }];
  }));
}

/** Fails when any answer slot holds under 15% or over 45% of the answers (groups of at least `minimum`). */
export function assertBalancedPositions(sets: ChoiceSet[], label: string, minimum = 20) {
  for (const [count, { total, shares }] of answerPositions(sets)) {
    const shown = shares.map((share) => `${Math.round(share * 100)}%`).join(", ");
    if (total < minimum) {
      if (shares.some((share) => share > 0.45)) throw new Error(`${label}: ${count}-choice answers are lopsided (${shown} over ${total})`);
      continue;
    }
    if (shares.some((share) => share < 0.15 || share > 0.45)) throw new Error(`${label}: ${count}-choice answers are lopsided (${shown} over ${total})`);
  }
}
