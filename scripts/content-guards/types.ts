// Shared shapes for the content guards (qa:quiz-lesson-alignment and qa:answer-recompute).

export const REALMS = ["number", "measurement", "space", "pattern", "statistics", "chance"] as const;
export type Realm = (typeof REALMS)[number];

export const REALM_NAMES: Record<Realm, string> = {
  number: "Number Nexus",
  measurement: "Measurelands",
  space: "Starpath",
  pattern: "Pattern Peaks",
  statistics: "Statistica",
  chance: "Chance Hollow",
};

export const levelName = (level: number) => (level === 0 ? "Ground" : `Level ${level}`);

/** A generated lesson task or weekly quiz question, as the app produced it. */
export type Item = Record<string, unknown>;

export type Draw = {
  src: "lesson" | "quiz";
  realm: Realm;
  level: number;
  week: number;
  /** The lesson (1–3) a lesson task belongs to, or the lesson a quiz question was drawn from. */
  lesson: number;
  lessonId: string;
  /** The lesson activity slot, or the quiz question number. */
  slot: string;
  draw: number;
  item: Item;
};

/**
 * How a child answers. "choice" covers tapping one or more shown answers (yes/no included); "build"
 * covers dragging, placing or tapping objects, counters, blocks or cells; "none" is a teaching screen.
 */
export type AnswerForm = "typed" | "choice" | "number-line" | "order" | "build" | "none";
