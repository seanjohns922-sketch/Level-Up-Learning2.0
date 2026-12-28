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
