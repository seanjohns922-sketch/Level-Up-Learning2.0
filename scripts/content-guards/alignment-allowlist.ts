// Justified exceptions to CHECK 1 (qa:quiz-lesson-alignment). Keep this list as small as possible:
// every entry needs a one-line reason a reviewer would accept. A content fault belongs in the baseline
// (to be fixed), never here.
import type { AlignmentViolation } from "@/scripts/content-guards/alignment";

type Exception = { match: Partial<Pick<AlignmentViolation, "level" | "realm" | "week" | "lesson" | "axis" | "value">>; reason: string };

export const ALIGNMENT_EXCEPTIONS: Exception[] = [
  {
    match: { level: 1, realm: "number", week: 12, lesson: 2 },
    // components/week12/TargetedRevision.tsx embeds booster tasks from every earlier Level 1 lesson
    // kind, which the lesson generator does not expose, so its quiz questions cannot be traced.
    reason: "Level 1 Week 12 Lesson 2 (targeted revision) runs earlier lessons' tasks as boosters",
  },
  {
    match: { level: 2, realm: "number", week: 10, axis: "rep", value: "objects" },
    // The lessons' hands-on board deals a loose pile of counters into rows or groups. The quiz
    // pictures that pile (a block of dots) because a picture of the finished share is the answer.
    reason: "Level 2 Week 10 quiz pictures the pile the lessons' sharing and grouping board starts from",
  },
];

export function allowedBy(violation: AlignmentViolation): Exception | undefined {
  return ALIGNMENT_EXCEPTIONS.find(({ match }) =>
    (Object.keys(match) as Array<keyof Exception["match"]>).every((key) => match[key] === violation[key]));
}
