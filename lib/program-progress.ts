/**
 * Shared program progress store – single source of truth for
 * lesson completions, quiz scores, and week gating.
 *
 * Both lesson/page.tsx and program/page.tsx MUST use these helpers
 * to read/write, so data stays in sync.
 */

import { ACTIVE_STUDENT_KEY, type StudentProgress } from "@/data/progress";
import { DEMO_PREVIEW_SCOPE, isDemoPreviewMode } from "@/lib/demo-mode";
import { isReviewMode } from "@/lib/review-mode";
import { requireCanonicalRealmId, type CanonicalRealmId } from "@/lib/realms/realm-registry";
import { weeklyQuizPassed } from "@/lib/assessment-rules";

export type WeekProgress = {
  lessonsCompleted: boolean[];   // [L1, L2, L3]
  quizCompleted: boolean;
  quizScore?: number;
  quizBestScore?: number;
  quizBestCorrect?: number;
  quizTotal?: number;
};

export type ProgramProgressStore = Record<string, WeekProgress>;
export type ProgramRealmId = CanonicalRealmId;

// Realm-specific program length lives in a dependency-free module so scripts can
// import it too. Re-exported here so existing "@/lib/program-progress" imports work.
export {
  NUMBER_PROGRAM_WEEK_COUNT,
  MEASURELANDS_PROGRAM_WEEK_COUNT,
  STARPATH_PROGRAM_WEEK_COUNT,
  getProgramWeekCount,
  getProgramWeeks,
  getLastProgramWeek,
} from "./program-weeks";
import { getLastProgramWeek, getProgramWeeks } from "./program-weeks";

export const PROGRAM_STORE_KEY = "lul_program_progress_v1";

function getActiveStudentScope() {
  if (typeof window === "undefined") return "server";
  if (isDemoPreviewMode()) return DEMO_PREVIEW_SCOPE;
  const active = localStorage.getItem(ACTIVE_STUDENT_KEY);
  if (active && active.trim()) return active.trim();
  const isDemo = new URLSearchParams(window.location.search).get("demo") === "1";
  return isDemo ? "demo" : "anon";
}

export function getScopedProgramStoreKey(scope = getActiveStudentScope()) {
  return `lul:${scope}:program_progress_v1`;
}

export function normalizeRealmId(realmId: string | undefined): ProgramRealmId {
  return realmId == null || realmId.trim() === "" ? "number" : requireCanonicalRealmId(realmId);
}

export function makeProgramProgressKey(year: string, week: number | string, realmId: string = "number") {
  return `${normalizeRealmId(realmId)}|${year}|${week}`;
}

function legacyNumberKey(year: string, week: number | string) {
  return `${year}|${week}`;
}

export function readProgramStore(): ProgramProgressStore {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(getScopedProgramStoreKey());
    if (!raw) return {};
    return JSON.parse(raw) as ProgramProgressStore;
  } catch {
    return {};
  }
}

export function writeProgramStore(store: ProgramProgressStore) {
  if (typeof window === "undefined") return;
  // Reviewing a previous level is read-only — no lesson/quiz completions persist.
  if (isReviewMode()) return;
  localStorage.setItem(getScopedProgramStoreKey(), JSON.stringify(store));
}

export function clearScopedProgramStore(scope = getActiveStudentScope()) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(getScopedProgramStoreKey(scope));
}

export function clearYearProgress(year: string, realmId: string = "number") {
  if (typeof window === "undefined") return {};
  const store = readProgramStore();
  const prefix = `${normalizeRealmId(realmId)}|${year}|`;
  const legacyPrefix = `${year}|`;
  const nextStore = Object.fromEntries(
    Object.entries(store).filter(([key]) => !key.startsWith(prefix) && !(normalizeRealmId(realmId) === "number" && key.startsWith(legacyPrefix)))
  ) as ProgramProgressStore;
  writeProgramStore(nextStore);
  return nextStore;
}

export function getWeekProgress(
  store: ProgramProgressStore,
  year: string,
  week: number | string,
  realmId: string = "number"
): WeekProgress {
  const key = makeProgramProgressKey(year, week, realmId);
  const legacy = normalizeRealmId(realmId) === "number" ? store[legacyNumberKey(year, week)] : undefined;
  return store[key] ?? legacy ?? { lessonsCompleted: [false, false, false], quizCompleted: false };
}

export function isWeekComplete(p: WeekProgress): boolean {
  return weeklyQuizPassed(p.quizBestScore ?? p.quizScore ?? 0);
}

export function isWeekCompleteForRealm(
  p: WeekProgress,
  realmId: string = "number",
  week?: number,
  year?: string | null,
): boolean {
  const lessonsComplete = [0, 1, 2].every((lesson) => p.lessonsCompleted[lesson]);
  // The final week ends with the post-test instead of a weekly quiz, so its lessons finish it.
  // A quiz passed there before this rule still counts. Matches public.realm_week_is_playable.
  if (week != null && week === getLastProgramWeek(realmId, year)) return lessonsComplete || isWeekComplete(p);
  if (year !== "Year 7" && year !== "Year 8" && normalizeRealmId(realmId) === "chance") {
    return lessonsComplete && isWeekComplete(p);
  }
  return isWeekComplete(p);
}

export function normalizeWeekList(weeks: number[] | undefined | null, realmId?: string | null, year?: string | null): number[] {
  if (!Array.isArray(weeks)) return [];
  const totalWeeks = getProgramWeeks(realmId, year).length;
  return [...new Set(weeks.map((week) => Number(week)).filter((week) => Number.isInteger(week) && week >= 1 && week <= totalWeeks))].sort(
    (a, b) => a - b
  );
}

export function getOptionalWeeks(
  requiredWeeks: number[] | undefined | null,
  realmId?: string | null,
  year?: string | null,
): number[] {
  const required = new Set(normalizeWeekList(requiredWeeks, realmId, year));
  return getProgramWeeks(realmId, year).filter((week) => !required.has(week));
}

export function isFullRequiredPath(
  requiredWeeks: number[] | undefined | null,
  optionalWeeks: number[] | undefined | null,
  realmId?: string | null,
  year?: string | null,
): boolean {
  const required = normalizeWeekList(requiredWeeks, realmId, year);
  const optional = normalizeWeekList(optionalWeeks, realmId, year);
  return required.length === getProgramWeeks(realmId, year).length && optional.length === 0;
}

/**
 * No required weeks and every week optional: how a failed post-test is saved. The whole level
 * is open, in any order. Matches public.realm_practice_is_open.
 */
export function isOpenPracticePlan(
  requiredWeeks: number[] | undefined | null,
  optionalWeeks: number[] | undefined | null,
  realmId?: string | null,
  year?: string | null,
): boolean {
  return normalizeWeekList(requiredWeeks, realmId, year).length === 0
    && normalizeWeekList(optionalWeeks, realmId, year).length === getProgramWeeks(realmId, year).length;
}

/** Lessons go in order within a week, except in open practice. */
export function isLessonInReach(weekProgress: WeekProgress, lessonNumber: number, openPractice: boolean): boolean {
  return openPractice || lessonNumber <= 1 || weekProgress.lessonsCompleted[lessonNumber - 2] === true;
}

/**
 * Whether a student can sit their level's post-test: their required weeks are finished, or
 * they've sat it before without passing and can retry whenever they like.
 */
export function isPosttestOpen(
  store: ProgramProgressStore,
  progress: Pick<StudentProgress, "year" | "requiredWeeks" | "optionalWeeks" | "teacherAdvancedWeeks">,
  realmId: string,
): boolean {
  const { year, requiredWeeks, optionalWeeks, teacherAdvancedWeeks } = progress;
  if (normalizeWeekList(requiredWeeks, realmId, year).length > 0) {
    return hasCompletedRequiredWeeks(store, year, requiredWeeks, realmId, teacherAdvancedWeeks);
  }
  if (isOpenPracticePlan(requiredWeeks, optionalWeeks, realmId, year)) return true;
  // Without a saved plan, the final week's lessons lead to it.
  const finalWeek = getWeekProgress(store, year, getLastProgramWeek(realmId, year), realmId);
  return [0, 1, 2].every((lesson) => finalWeek.lessonsCompleted[lesson]);
}

export function getCompletedRequiredWeeks(
  store: ProgramProgressStore,
  year: string,
  requiredWeeks: number[] | undefined | null,
  realmId: string = "number",
  teacherAdvancedWeeks: number[] = [],
): number[] {
  return normalizeWeekList(requiredWeeks, realmId, year).filter(
    (week) => teacherAdvancedWeeks.includes(week) || isWeekCompleteForRealm(getWeekProgress(store, year, week, realmId), realmId, week, year),
  );
}

export function hasCompletedRequiredWeeks(
  store: ProgramProgressStore,
  year: string,
  requiredWeeks: number[] | undefined | null,
  realmId: string = "number",
  teacherAdvancedWeeks: number[] = [],
): boolean {
  const normalized = normalizeWeekList(requiredWeeks, realmId, year);
  if (!normalized.length) return false;
  return normalized.every(
    (week) => teacherAdvancedWeeks.includes(week) || isWeekCompleteForRealm(getWeekProgress(store, year, week, realmId), realmId, week, year),
  );
}

export function getFirstIncompleteRequiredWeek(
  store: ProgramProgressStore,
  year: string,
  requiredWeeks: number[] | undefined | null,
  realmId: string = "number",
  teacherAdvancedWeeks: number[] = [],
): number | null {
  const normalized = normalizeWeekList(requiredWeeks, realmId, year);
  if (!normalized.length) return null;
  for (const week of normalized) {
    if (teacherAdvancedWeeks.includes(week)) continue;
    if (!isWeekCompleteForRealm(getWeekProgress(store, year, week, realmId), realmId, week, year)) return week;
  }
  return null;
}

export function getRecommendedAssignedWeek(
  store: ProgramProgressStore,
  year: string,
  currentAssignedWeek: number | undefined,
  requiredWeeks: number[] | undefined | null,
  realmId: string = "number",
  teacherAdvancedWeeks: number[] = [],
): number {
  const canonicalAssignedWeek = Math.max(
    1,
    Math.min(getProgramWeeks(realmId, year).length, currentAssignedWeek ?? 1),
  );
  const firstIncompleteRequired = getFirstIncompleteRequiredWeek(store, year, requiredWeeks, realmId, teacherAdvancedWeeks);
  if (firstIncompleteRequired != null) {
    // The server-owned assignment is authoritative. Local completion cache can
    // move a student forward, but it must never undo a teacher advancement.
    return Math.max(canonicalAssignedWeek, firstIncompleteRequired);
  }
  return canonicalAssignedWeek;
}

export function getPlayableWeeks(
  store: ProgramProgressStore,
  year: string,
  requiredWeeks: number[] | undefined | null,
  optionalWeeks: number[] | undefined | null,
  realmId: string = "number",
  teacherAdvancedWeeks: number[] = [],
  currentAssignedWeek?: number,
): number[] {
  const normalizedRequired = normalizeWeekList(requiredWeeks, realmId, year);
  const allProgramWeeks = getProgramWeeks(realmId, year);
  if (!normalizedRequired.length) {
    if (isOpenPracticePlan(requiredWeeks, optionalWeeks, realmId, year)) return allProgramWeeks;
    const assignedWeek = Math.max(1, Math.min(allProgramWeeks.length, currentAssignedWeek ?? 1));
    return [assignedWeek];
  }

  if (hasCompletedRequiredWeeks(store, year, normalizedRequired, realmId, teacherAdvancedWeeks)) {
    return getProgramWeeks(realmId, year);
  }

  const completedRequired = getCompletedRequiredWeeks(store, year, normalizedRequired, realmId, teacherAdvancedWeeks);
  const firstIncompleteRequired = getFirstIncompleteRequiredWeek(store, year, normalizedRequired, realmId, teacherAdvancedWeeks);
  const canonicalAssignedWeek =
    currentAssignedWeek == null
      ? null
      : Math.max(1, Math.min(getProgramWeeks(realmId, year).length, currentAssignedWeek));
  const canonicallyReachedWeeks =
    canonicalAssignedWeek == null
      ? []
      : normalizedRequired.filter((week) => week <= canonicalAssignedWeek);

  return normalizeWeekList([
    ...completedRequired,
    ...canonicallyReachedWeeks,
    ...(firstIncompleteRequired != null ? [firstIncompleteRequired] : []),
  ], realmId, year);
}

export function isWeekPlayable(
  store: ProgramProgressStore,
  year: string,
  week: number,
  requiredWeeks: number[] | undefined | null,
  optionalWeeks: number[] | undefined | null,
  realmId: string = "number",
  teacherAdvancedWeeks: number[] = [],
  currentAssignedWeek?: number,
): boolean {
  return getPlayableWeeks(
    store,
    year,
    requiredWeeks,
    optionalWeeks,
    realmId,
    teacherAdvancedWeeks,
    currentAssignedWeek,
  ).includes(week);
}

/**
 * Mark a specific lesson as complete in the store and persist.
 * lessonNumber is 1-based (1, 2, or 3).
 */
export function markLessonComplete(year: string, week: number, lessonNumber: number, realmId: string = "number") {
  const store = readProgramStore();
  const key = makeProgramProgressKey(year, week, realmId);
  const current = getWeekProgress(store, year, week, realmId);
  const nextLessons = [...current.lessonsCompleted];
  nextLessons[lessonNumber - 1] = true;
  store[key] = { ...current, lessonsCompleted: nextLessons };
  writeProgramStore(store);
  return store;
}

/**
 * Record a quiz score and mark quiz as complete.
 */
export function markQuizComplete(
  year: string,
  week: number,
  score: number,
  realmId: string = "number",
  correct?: number,
  total?: number,
) {
  const store = readProgramStore();
  const key = makeProgramProgressKey(year, week, realmId);
  const current = getWeekProgress(store, year, week, realmId);
  const previousBest = current.quizBestScore ?? current.quizScore ?? 0;
  const isNewBest = score >= previousBest;
  store[key] = {
    ...current,
    quizCompleted: true,
    quizScore: score,
    quizBestScore: Math.max(previousBest, score),
    quizBestCorrect: isNewBest && Number.isFinite(correct) ? correct : current.quizBestCorrect,
    quizTotal: isNewBest && Number.isFinite(total) ? total : current.quizTotal,
  };
  writeProgramStore(store);
  return store;
}
