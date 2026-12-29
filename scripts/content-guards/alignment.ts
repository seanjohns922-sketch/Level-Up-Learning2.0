// CHECK 1 — every weekly quiz question matches its source lesson, and gives no help (Sean, 29 Dec 2026:
// "Lessons teach the skill with explicit instructions and visuals. Weekly quizzes give NO help,
// because children are expected to know the answer.")
//   kind — the quiz tests exactly a kind the lesson produces;
//   form — typed is always allowed; a choice needs the lesson to choose too, unless it is an
//          interpretation or method question; other steps must be ones the lesson practises;
//   rep  — no picture, or a plainer one, is allowed; a picture the lesson never uses is not;
//   help — any help before answering (quiz-help.ts) is a violation, whatever the lesson does.
import { INTERPRETATION_CHOICE, UNCOMPARED } from "@/scripts/content-guards/features";
import type { Axis, LevelSummary } from "@/scripts/content-guards/summary";
import type { Realm } from "@/scripts/content-guards/types";

export type AlignmentViolation = {
  /** Stable identity used by the baseline: L5|pattern|w1|l1|rep|expression_flow · Related division */
  key: string;
  level: number;
  realm: Realm;
  week: number;
  lesson: number;
  axis: Axis;
  value: string;
  /** Quiz questions with this value, over every build. */
  count: number;
  slots: string[];
  example: string;
  /** What the lesson does produce on this axis. */
  lessonValues: string[];
};

export const violationKey = (v: Pick<AlignmentViolation, "level" | "realm" | "week" | "lesson" | "axis" | "value">) =>
  `L${v.level}|${v.realm}|w${v.week}|l${v.lesson}|${v.axis}|${v.value}`;

/** What kind of fault a violation is, for the reports. */
export const CATEGORIES = ["kind mismatch", "easier form", "other form", "foreign representation", "help in quiz"] as const;
export type Category = (typeof CATEGORIES)[number];
export function categoryOf(v: Pick<AlignmentViolation, "axis" | "value">): Category {
  if (v.axis === "kind") return "kind mismatch";
  if (v.axis === "rep") return "foreign representation";
  if (v.axis === "help") return "help in quiz";
  return v.value.split("+").includes("choice") ? "easier form" : "other form";
}

export function alignmentViolations(summary: LevelSummary): { violations: AlignmentViolation[]; checked: number; missingLessons: string[] } {
  const lessons = new Map(summary.lessons.map((lesson) => [`${lesson.realm}|${lesson.week}|${lesson.lesson}`, lesson]));
  const violations: AlignmentViolation[] = [];
  const missingLessons = new Set<string>();
  let checked = 0;
  for (const quiz of summary.quizzes) {
    if (quiz.value === UNCOMPARED) continue;
    const lesson = lessons.get(`${quiz.realm}|${quiz.week}|${quiz.lesson}`);
    if (!lesson) {
      missingLessons.add(`L${summary.level} ${quiz.realm} week ${quiz.week} lesson ${quiz.lesson}`);
      continue;
    }
    checked += quiz.count;
    const produced = quiz.axis === "help" ? {} : lesson[quiz.axis];
    if (quiz.axis !== "help" && matches(quiz.axis, quiz.value, produced)) continue;
    violations.push({
      key: violationKey({ level: summary.level, ...quiz }),
      level: summary.level, realm: quiz.realm, week: quiz.week, lesson: quiz.lesson, axis: quiz.axis, value: quiz.value,
      count: quiz.count, slots: quiz.slots, example: quiz.example,
      lessonValues: Object.keys(produced).filter((value) => value !== UNCOMPARED).sort(),
    });
  }
  return { violations: withoutEchoes(violations), checked, missingLessons: [...missingLessons] };
}

// Kinds and forms can be compound: a word problem that joins then compares ("compare+join"), a lesson
// task that is built then typed ("build+typed"). A quiz kind matches when every part of it is something
// the lesson does.
function matches(axis: Exclude<Axis, "help">, value: string, produced: Record<string, number>) {
  if (produced[value]) return true;
  if (axis === "rep") return plainerRepresentation(value, produced);
  const lessonParts = new Set(Object.keys(produced).flatMap((parts) => parts.split("+")));
  if (axis === "form") return formAllowed(value.split("+"), lessonParts);
  return value.split("+").every((part) => lessonParts.has(part));
}

/**
 * Answer form. Typing the answer (or finishing on a typed step) is never easier than the lesson, so it
 * always matches. A choice makes a quiz easier than a lesson that only typed or built, so it needs the
 * lesson to choose as well, unless it is an interpretation or method question (features.ts). Any other
 * step (number line, ordering, building) must be one the lesson practises.
 */
function formAllowed(steps: string[], lessonParts: Set<string>) {
  if (steps.at(-1) === "typed") return true;
  return steps.every((step) => step === INTERPRETATION_CHOICE || lessonParts.has(step));
}

// Representations are compared by their parts: "measurementCompare · bars", "expression_flow · known
// fact + unknown", "number line + money". No picture is always allowed, and so is a plainer picture: one
// whose parts are all in a picture the lesson uses ("expression_flow · unknown" after "expression_flow ·
// known fact + unknown"). A part the lesson never shows is a foreign representation.
const PLAIN = new Set(["text", "numerals and words"]);
const repParts = (rep: string) => rep.split(/ · | \+ /).map((part) => part.trim()).filter(Boolean);
function plainerRepresentation(value: string, produced: Record<string, number>) {
  if (PLAIN.has(value)) return true;
  const parts = repParts(value);
  return Object.keys(produced).some((rep) => { const lessonParts = new Set(repParts(rep)); return parts.every((part) => lessonParts.has(part)); });
}

// Where a realm's representation starts with its task kind (Starpath "starpathMapCreate", Pattern
// Peaks "expression_flow · known fact + unknown"), a quiz question of the wrong kind is reported once,
// as a kind violation, not again as a representation one.
function withoutEchoes(violations: AlignmentViolation[]) {
  const lessonOf = (v: AlignmentViolation) => `${v.realm}|${v.week}|${v.lesson}`;
  const wrongKinds = new Set(violations.filter((v) => v.axis === "kind").map((v) => `${lessonOf(v)}|${v.value.split(":")[0]}`));
  return violations.filter((v) => v.axis !== "rep" || !wrongKinds.has(`${lessonOf(v)}|${v.value.split(" · ")[0]}`));
}
