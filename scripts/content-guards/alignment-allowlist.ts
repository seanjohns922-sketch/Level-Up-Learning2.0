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
  {
    match: { level: 1, realm: "number", week: 9, lesson: 3, axis: "rep", value: "objects" },
    // Lesson 3 shares real counters onto plates (L1-2). The quiz pictures the unshared pile, because a
    // picture of the finished share (or the share board with its running count) is the answer.
    reason: "Level 1 Week 9 Lesson 3 quiz pictures the pile the lesson's sharing cards start from",
  },
  ...([[8, 1], [8, 2], [11, 2]] as const).map(([week, lesson]) => ({
    match: { level: 3, realm: "number", week, lesson, axis: "rep", value: "objects" } as const,
    // The lessons draw the counters already in equal groups. In the quiz that picture is the answer
    // (count one row), so the quiz shows the whole collection to be shared or grouped (N3-03).
    reason: `Level 3 Week ${week} Lesson ${lesson} quiz pictures the whole collection; the lesson's grouped picture would show the answer`,
  })),
];

export function allowedBy(violation: AlignmentViolation): Exception | undefined {
  return ALIGNMENT_EXCEPTIONS.find(({ match }) =>
    (Object.keys(match) as Array<keyof Exception["match"]>).every((key) => match[key] === violation[key]));
}
