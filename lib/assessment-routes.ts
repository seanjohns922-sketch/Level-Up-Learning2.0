import { getLastProgramWeek, isFinalProgramWeek } from "./program-weeks";

// Single source of truth for where an assessment (pre/post-test) returns to.
// Realm-aware: Measurelands returns to its 8-week program in realm_id=measurement;
// Number Nexus returns to its 12-week program. NEVER hardcode Week 12 or drop the
// realm — that leaks a Number Nexus assumption into Measurelands navigation.

export type AssessmentReturnOptions = {
  year: string;
  /** Raw realm_id from the URL ("measurement" or undefined/"number"). */
  realmId?: string | null;
  /** Override the target week; defaults to the realm's final program week. */
  week?: number;
  /** Append &legacy=1 (default true, matching the program page's expectations). */
  legacy?: boolean;
};

/**
 * Builds the program-return route used by the pre/post-test Back and Exit
 * handlers. For a post-test this lands on the realm's final week
 * (Measurelands → Week 8, Number Nexus → Week 12).
 */
export function buildAssessmentReturnRoute({ year, realmId, week, legacy = true }: AssessmentReturnOptions): string {
  const targetWeek = week ?? getLastProgramWeek(realmId, year);
  const legacyParam = legacy ? "&legacy=1" : "";
  const realmParam = realmId ? `&realm_id=${encodeURIComponent(realmId)}` : "";
  return `/program?year=${encodeURIComponent(year)}&week=${targetWeek}${legacyParam}${realmParam}`;
}

/** The post-test for a level. Number Nexus is the legacy default and carries no realm_id. */
export function buildPostTestRoute({ year, realmId, teacherPreview = false }: { year: string; realmId?: string | null; teacherPreview?: boolean }): string {
  const realmParam = realmId && realmId !== "number" ? `&realm_id=${encodeURIComponent(realmId)}` : "";
  return `/posttest?year=${encodeURIComponent(year)}${realmParam}${teacherPreview ? "&teacher_preview=1" : ""}`;
}

/**
 * The final week of every level ends with the post-test and has no weekly quiz. A weekly quiz
 * link for that week (a typed address or an old route) returns the post-test route; any other
 * week returns null, so the quiz opens as normal.
 */
export function finalWeekQuizRedirect(options: { year: string; realmId: string; week: number | string; teacherPreview?: boolean }): string | null {
  return isFinalProgramWeek(options.realmId, options.year, options.week) ? buildPostTestRoute(options) : null;
}
