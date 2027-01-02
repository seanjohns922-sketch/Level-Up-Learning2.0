// Starpath Levels 4-6 round 2: grid references and coordinates typed instead of picked, and the
// rover moved across an axis by dragging. Pure functions shared by the cards and the integrity
// script. The task data is never changed: a typed answer stands for the choice it names.
import { normaliseGridReference } from "@/lib/starpath-grid-reference";
import { parsePoint } from "@/lib/number-level4-6-hands-on";

type Option = { id: string; label: string };
type TaskLike = { kind: string; mode?: string; render?: string; options?: Option[]; points?: Array<{ kind: string; x: number; y: number }>; answer?: { x: number; y: number } | null };

const uniqueBy = (options: Option[], key: (label: string) => string | null) => {
  const keys = options.map((o) => key(o.label));
  return keys.every((k) => k !== null) && new Set(keys).size === keys.length;
};
const pointKey = (label: string) => { const p = parsePoint(label); return p ? `${p.x},${p.y}` : null; };

/** Level 4 "What is the reference of the highlighted cell?" and "Report the grid reference for the Rover.": typed. */
export function typedReferenceTask(level: number | null, task: TaskLike): boolean {
  return level === 4 && task.kind === "starpathGridReference" && (task.mode === "cellToReference" || task.mode === "landmarkToReference")
    && !!task.options?.length && uniqueBy(task.options, normaliseGridReference);
}

/** Level 5 coordinate reads (read, swapped order, scanner error) and Level 6 signed reads: typed as x and y. */
export function typedPointTask(level: number | null, task: TaskLike): boolean {
  const level5 = level === 5 && task.kind === "starpathCoordinate" && ["read", "error", "order"].includes(task.mode ?? "");
  const level6 = level === 6 && task.kind === "starpathCartesian" && task.mode === "read";
  return (level5 || level6) && task.render === "options" && !!task.options?.length && uniqueBy(task.options, pointKey);
}

/** Level 6 "The rover is at (2, −1). It moves 4 left, crossing an axis. Plot where it lands.": the rover is dragged there. */
export function moveRoverTask(level: number | null, task: TaskLike): boolean {
  return level === 6 && task.kind === "starpathCartesian" && task.mode === "crossAxis" && task.render === "tap"
    && !!task.answer && (task.points ?? []).filter((p) => p.kind === "rover").length === 1;
}

/** Level 5 face counts ("How many faces does this solid have?", "How many faces touch the marked face?"): typed. */
export function typedCountTask(level: number | null, task: TaskLike & { textOptions?: Option[] }): boolean {
  return level === 5 && task.kind === "starpathNet" && (task.mode === "solidFaces" || task.mode === "count")
    && !!task.textOptions?.length && uniqueBy(task.textOptions, countKey);
}
const countKey = (label: string) => /^\s*(\d+)\b/.exec(label)?.[1] ?? null;

export type StarpathTypedKind = "reference" | "point" | "count";

/** The choice the typed boxes name (its id), or null: "c2" is C2; "-2" and "1" are (−2, 1); "5" is "5 faces". */
export function optionForTyped(kind: StarpathTypedKind, typed: string[], options: Option[]): string | null {
  const keyOf = (label: string) => (kind === "reference" ? normaliseGridReference(label) : kind === "point" ? pointKey(label) : countKey(label));
  const key = kind === "point" ? pointKey(`(${typed[0] ?? ""}, ${typed[1] ?? ""})`) : keyOf(typed[0] ?? "");
  return key === null ? null : options.find((o) => keyOf(o.label) === key)?.id ?? null;
}


// What each kind reports when the child's typing names no choice: "(3, -2)", "C2", "6 faces".
const TYPED = { point: /^\((-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)\)$/, reference: /^([A-Za-z]+\d+)$/, count: /^(\d+) faces?$/ } as const;

/**
 * The boxes' text for an answer the quiz already holds (an option id, or what was typed), so Back shows it
 * again. Anything else (a test's stored record) gives nothing, and the boxes open empty.
 */
export function typedBoxesFor(kind: StarpathTypedKind, saved: string | undefined, options: Option[]): string[] | undefined {
  if (!saved) return undefined;
  const text = (options.find((option) => option.id === saved)?.label ?? saved).replace(/\u2212/g, "-").replace(/\s+/g, " ").trim();
  return text.match(TYPED[kind])?.slice(1);
}
