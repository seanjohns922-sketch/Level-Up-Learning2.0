// CHECK 1 — every weekly quiz question matches its source lesson: its kind, its representation and
// its answer form must each be one that lesson's generators actually produce.
import { UNCOMPARED } from "@/scripts/content-guards/features";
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
    const produced = lesson[quiz.axis];
    if (matches(quiz.axis, quiz.value, produced)) continue;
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
// task that is built then typed ("build+typed"). A quiz question matches when every part of it is
// something the lesson does. Representations are compared whole.
function matches(axis: Axis, value: string, produced: Record<string, number>) {
  if (produced[value]) return true;
  if (axis === "rep") return false;
  const lessonParts = new Set(Object.keys(produced).flatMap((parts) => parts.split("+")));
  return value.split("+").every((part) => lessonParts.has(part));
}

// Where a realm's representation starts with its task kind (Starpath "starpathMapCreate", Pattern
// Peaks "expression_flow · known fact + unknown"), a quiz question of the wrong kind is reported once,
// as a kind violation, not again as a representation one.
function withoutEchoes(violations: AlignmentViolation[]) {
  const lessonOf = (v: AlignmentViolation) => `${v.realm}|${v.week}|${v.lesson}`;
  const wrongKinds = new Set(violations.filter((v) => v.axis === "kind").map((v) => `${lessonOf(v)}|${v.value.split(":")[0]}`));
  return violations.filter((v) => v.axis !== "rep" || !wrongKinds.has(`${lessonOf(v)}|${v.value.split(" · ")[0]}`));
}
