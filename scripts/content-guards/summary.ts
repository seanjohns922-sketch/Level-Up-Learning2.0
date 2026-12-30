// What one level's collector process hands back to the runner.
import type { Draw, Realm } from "@/scripts/content-guards/types";
import type { SourceError } from "@/scripts/content-guards/sources";
import type { Certainty, ScreenFamily } from "@/scripts/content-guards/screen-giveaways";

/** kind, rep and form are compared with the source lesson; help (quizzes only) is never allowed. */
export type Axis = "kind" | "rep" | "form" | "help";

/** Everything one lesson's generators produced, by axis value (with draw counts). */
export type LessonFeatures = {
  realm: Realm;
  week: number;
  lesson: number;
  lessonId: string;
  draws: number;
  kind: Record<string, number>;
  rep: Record<string, number>;
  /** Answer forms; a value may list several steps ("build+typed"). */
  form: Record<string, number>;
  /** One prompt per axis value, keyed "axis|value". */
  examples: Record<string, string>;
};

/** One axis value seen on a lesson's weekly quiz questions. */
export type QuizFeature = { realm: Realm; week: number; lesson: number; axis: Axis; value: string; count: number; slots: string[]; example: string };

export type RecomputeGroup = {
  src: Draw["src"];
  realm: Realm;
  week: number;
  lesson: number;
  rule: string;
  checked: number;
  wrong: number;
  examples: Array<{ prompt: string; shown: string; marked: string; expected: string; slot: string }>;
};

/** One screen giveaway rule on one lesson's tasks or one lesson's weekly quiz questions (CHECK 3). */
export type ScreenGroup = {
  src: Draw["src"];
  realm: Realm;
  week: number;
  lesson: number;
  family: ScreenFamily;
  rule: string;
  certainty: Certainty;
  /** Draws showing it, out of `drawn` for that lesson and source. */
  count: number;
  drawn: number;
  examples: Array<{ prompt: string; detail: string; slot: string }>;
};

export type LevelSummary = {
  level: number;
  counts: { lessonItems: number; quizItems: number; recomputed: number };
  screen: ScreenGroup[];
  lessons: LessonFeatures[];
  quizzes: QuizFeature[];
  recompute: RecomputeGroup[];
  errors: SourceError[];
};

/** A known quiz/lesson mismatch, recorded so the check fails only on new ones. */
export type BaselineEntry = { key: string; level: number; realm: Realm; week: number; lesson: number; reason: string };

/** A wrong answer another change is fixing: printed loudly on every run until it is gone. */
export type KnownWrongAnswer = { key: string; level: number; realm: Realm; src: Draw["src"]; week: number; lesson: number; rule: string; example: string; note: string };

export type WrongAnswer = RecomputeGroup & { level: number; key: string };

/** A known screen giveaway, recorded so the check fails only on new certain ones. */
export type ScreenBaselineEntry = { key: string; level: number; realm: Realm; src: Draw["src"]; week: number; lesson: number; family: ScreenFamily; rule: string; certainty: Certainty; example: string };
