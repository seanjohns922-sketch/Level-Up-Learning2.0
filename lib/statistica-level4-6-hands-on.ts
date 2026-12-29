// Statistica Levels 4-6 hands-on rules: which tasks the child builds by dragging, sorts into slim hoops,
// orders on the podium, or answers by typing the number instead of picking it. Kept free of React so
// the integrity scripts can check them against every lesson and weekly quiz. The question data itself
// is never changed: these rules only read it, and every typed number is marked as the matching choice.
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { parseTypedNumber } from "@/lib/typed-answers";

/** The level whose pictographs are built by dragging key symbols, and whose column scales count in the build step. */
export const STATISTICA_L4_HANDS_ON_LEVEL = 4;
/** Levels whose data sorts use the slim hoops (and the ordinal order uses the podium). */
export const STATISTICA_SLIM_SORT_LEVELS: readonly number[] = [5, 6];

type Option = { id: string; label: string };
type PictographTask = Extract<PracticeTask, { kind: "statisticaPictograph" }>;
type SortTask = Extract<PracticeTask, { kind: "statisticaSort" }>;

const isNumberLabel = (label: string) => /^-?\d+(\.\d+)?$/.test(label.trim());
const numberOptions = (options: Option[] | undefined): options is Option[] => !!options?.length && options.every((option) => isNumberLabel(option.label));

/**
 * Graph reads that work out a number ("How many visitors for 10am?", "How many more…", "what is the
 * RANGE?"): the child types the number instead of picking one of three. Level 4 every week; Level 5 the
 * line-graph readings; Level 6 the range. Reading the mode stays a choice of value.
 */
export function typedGraphRead(level: number | null, task: PracticeTask): boolean {
  if (level === STATISTICA_L4_HANDS_ON_LEVEL) {
    if (task.kind === "statisticaGraph") return task.mode === "read" && numberOptions(task.options) && !/\bMODE\b/.test(task.prompt);
    if (task.kind === "statisticaInference") return numberOptions(task.options);
    if (task.kind === "statisticaPictograph") return task.mode !== "build" && numberOptions(task.options);
    return false;
  }
  if (level === 5) return task.kind === "statisticaLineGraph" && (task.mode === "read" || task.mode === "change") && numberOptions(task.options);
  if (level === 6) return task.kind === "statisticaInference" && /\bRANGE\b/.test(task.prompt) && numberOptions(task.options);
  return false;
}

/**
 * The choice a typed number stands for: the option whose number it is ("25", "25 students", "2,400"),
 * or null when it matches none (a number no choice offered, or not a number at all).
 */
export function optionForTyped(typed: string, options: Option[]): Option | null {
  const value = parseTypedNumber(typed.trim().replace(/\s+[a-zA-Z][a-zA-Z\s]*$/, ""));
  if (value === null) return null;
  return options.find((option) => Math.abs(Number(option.label) - value) < 1e-9) ?? null;
}

/** Level 4 "Build the pictograph": whole and half key symbols are dragged into each row. */
export function dragPictographTask(level: number | null, task: PracticeTask): task is PictographTask {
  return level === STATISTICA_L4_HANDS_ON_LEVEL && task.kind === "statisticaPictograph" && task.mode === "build";
}

/** The column scale's gridlines: every build step at Level 4 (5s for cupcakes in 5s), else the plot's own. */
export function buildAxisStep(level: number | null, buildStep: number | undefined): number | undefined {
  return level === STATISTICA_L4_HANDS_ON_LEVEL && (buildStep ?? 1) > 1 ? buildStep : undefined;
}

/** Ordinal "Put the categories in order": three bins named Lowest, Middle and Highest. */
const ORDER_BINS = ["low", "middle", "high"] as const;
export function podiumOrderTask(level: number | null, task: PracticeTask): task is SortTask {
  return level !== null && STATISTICA_SLIM_SORT_LEVELS.includes(level) && task.kind === "statisticaSort"
    && task.categories.length === ORDER_BINS.length && task.categories.every((cat, i) => cat.id === ORDER_BINS[i])
    && task.items.length === ORDER_BINS.length && new Set(task.items.map((item) => item.category)).size === ORDER_BINS.length;
}

/** The podium order as the bin placement the sort always marked: first placed is Lowest, then Middle, then Highest. */
export function placementFromOrder(order: string[]): Record<string, string> {
  return Object.fromEntries(order.map((id, i) => [id, ORDER_BINS[i]!]));
}

/** Any other Level 5-6 data sort: dragged into slim hoops instead of tapped into bins. */
export function slimHoopSortTask(level: number | null, task: PracticeTask): task is SortTask {
  return level !== null && STATISTICA_SLIM_SORT_LEVELS.includes(level) && task.kind === "statisticaSort" && !podiumOrderTask(level, task);
}

/** Half symbols a pictograph row can hold: two more whole symbols than the longest row needs. */
export const pictographRowLimit = (targets: number[]) => 2 * (Math.max(1, ...targets) + 1);

// ── Round 2 ──

type GraphTask = Extract<PracticeTask, { kind: "statisticaGraph" }>;
type LineTask = Extract<PracticeTask, { kind: "statisticaLineGraph" }>;

const valueLabels = (categories: Array<{ label: string }>) => categories.length > 1 && categories.every((cat, i) => cat.label === String(Number(categories[0]!.label) + i));

/** Levels whose mode and range questions sit on a dot plot. */
export const DOT_PLOT_LEVELS: readonly number[] = [5, 6];

/** "What is the MODE?" on frequency data (values 0, 1, 2…): a dot plot; tap the stacks, then type the mode. */
export function dotPlotModeTask(level: number | null, task: PracticeTask): task is GraphTask & { options: Option[] } {
  return level !== null && DOT_PLOT_LEVELS.includes(level) && task.kind === "statisticaGraph" && task.mode === "read"
    && /\bMODE\b/.test(task.prompt) && valueLabels(task.categories) && numberOptions(task.options);
}

/** Frequency data shown as columns in another question (how many modes, the shape): drawn as a dot plot instead. */
export function dotPlotDisplay(level: number | null, task: PracticeTask): boolean {
  return level !== null && DOT_PLOT_LEVELS.includes(level) && (task.kind === "statisticaInference" || task.kind === "statisticaGraph")
    && task.display === "columns" && valueLabels(task.categories);
}

/** "What is the RANGE?" on five scores (Level 6): the scores as a dot plot; stretch the bracket lowest to highest, then type. */
export function rangeBracketTask(level: number | null, task: PracticeTask): boolean {
  return level === 6 && task.kind === "statisticaInference" && /\bRANGE\b/.test(task.prompt) && numberOptions(task.options)
    && task.categories.every((cat) => Number.isInteger(cat.count) && cat.count >= 0);
}

/** The line graph is plotted from its table before it is read (Level 5 Week 4: read, change, trend and when-highest questions). */
export function plotLineTask(level: number | null, task: PracticeTask): task is LineTask {
  return level === 5 && task.kind === "statisticaLineGraph" && task.points.length >= 2 && task.points.every((p) => Number.isFinite(p.value) && p.value >= 0);
}

/** The step a plotted point clicks onto: the biggest of 1, 2 or 5 that every value is a multiple of. */
export function plotStep(values: number[]): number {
  return [5, 2, 1].find((step) => values.every((v) => v % step === 0)) ?? 1;
}

/** "Calculate the share who chose Sport" (Level 6): shade the share on the hundredths grid, then type the percentage. */
export function shareGridTask(level: number | null, task: PracticeTask): boolean {
  if (level !== 6 || task.kind !== "statisticaMediaAnalysis" || task.mode !== "calculate" || !task.options?.length) return false;
  const correct = task.options.find((o) => task.correctOptionIds.includes(o.id));
  return !!correct && /^\d+%$/.test(correct.label) && task.options.every((o) => /^\d+%$/.test(o.label));
}

/** The choice a typed percentage stands for ("60", "60%", "60 %"), or null when it matches none. */
export function optionForPercent(typed: string, options: Option[]): Option | null {
  const value = parseTypedNumber(typed.trim().replace(/\s*%$/, ""));
  return value === null ? null : options.find((o) => Number(o.label.replace("%", "")) === value) ?? null;
}

/**
 * Raw values (five scores, say) as the stacks of a dot plot: every whole number from just below the
 * lowest to just above the highest gets a place, so the range is a length along the line.
 */
export function stacksFromValues(values: number[]): Array<{ label: string; count: number }> {
  const lo = Math.max(0, Math.min(...values) - 1), hi = Math.max(...values) + 1;
  return Array.from({ length: hi - lo + 1 }, (_, i) => ({ label: String(lo + i), count: values.filter((v) => v === lo + i).length }));
}
