"use client";

import { checkChronoCrystal } from "@/lib/chrono-crystals";
import { claimLearningStreak } from "@/lib/learning-streak";
import { claimXpRewards } from "@/lib/xp-quests";
import { LESSON_XP, QUIZ_PASS_XP } from "@/lib/xp-rules";
import { xpAwardDone, xpAwardFailed, xpAwardSaving } from "@/lib/xp-award-store";
import { YEAR_ORDER } from "@/data/yearOrder";
import { isProgressRealmScope, type ProgressRealmScope, type StudentProgress, writeProgress } from "@/data/progress";
import { makeProgramProgressKey, readProgramStore, writeProgramStore, type ProgramProgressStore } from "@/lib/program-progress";
import {
  getActiveStudentIdentity,
  markActiveStudentIntroSeen,
} from "@/lib/studentIdentity";
import { fetchRealmCompatProgressForStudent } from "@/lib/realm-progress-compat";
import { isDemoPreviewMode } from "@/lib/demo-mode";
import { supabase } from "@/lib/supabase";
import { awardAndReveal } from "@/lib/gem-reveal";
import type { AssessmentResultProfile } from "@/data/assessments/analysis";
import { getRealmDefinition } from "@/lib/realms/realm-registry";

export type StudentProgressSnapshotRow = {
  realm_id?: string | null;
  is_current?: boolean | null;
  year: string | null;
  pretest_score: number | null;
  status: string | null;
  week: number | null;
  placement_complete: boolean | null;
  assigned_week: number | null;
  required_weeks: unknown;
  optional_weeks: unknown;
  unlocked_legends: unknown;
  completed_lesson_ids: unknown;
  quiz_scores: unknown;
  lesson_attempts: unknown;
  pretest_profile?: unknown;
  assessment_attempts?: import("@/lib/realm-progress-compat").NormalizedAssessmentAttempt[];
  posttest_profile?: unknown;
  teacher_advanced_weeks?: unknown;
  has_seen_intro: boolean | null;
  updated_at: string | null;
};

type StudentRuntimeContextRow = {
  class_id: string | null;
  school_year_level: string | null;
  has_seen_intro: boolean | null;
  display_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
};

export type StudentProgressRealmId = ProgressRealmScope;

function realmProgramKey(year: string, realmId: StudentProgressRealmId) {
  return `${year.toLowerCase().replace(/\s+/g, "")}-${getRealmDefinition(realmId).programSuffix}`;
}

function quizIdForRealm(year: string, week: number, realmId: StudentProgressRealmId) {
  const yearNumber = parseInt(year.replace(/\D/g, ""), 10) || 0;
  return `y${yearNumber}-${realmId}-w${week}-quiz`;
}

async function getStudentRuntimeContext(studentId: string) {
  const { data, error } = await supabase.rpc("get_student_runtime_context_secure", {
    p_student_id: studentId,
  });
  if (error) throw error;
  return Array.isArray(data) ? ((data[0] ?? null) as StudentRuntimeContextRow | null) : null;
}

function yearIndex(year: string | null | undefined) {
  if (!year) return -1;
  return YEAR_ORDER.indexOf(year);
}

function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function parseNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => Number(item))
    .filter((item) => Number.isInteger(item) && item >= 1 && item <= 12)
    .sort((a, b) => a - b);
}

function parseRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function parseAssessmentProfile(value: unknown): AssessmentResultProfile | undefined {
  const profile = parseRecord(value);
  if (typeof profile.score !== "number" || typeof profile.percentage !== "number") return undefined;
  return profile as unknown as AssessmentResultProfile;
}

function ensureWeek(store: ProgramProgressStore, year: string, week: number, realmId = "number") {
  const key = makeProgramProgressKey(year, week, realmId);
  if (!store[key]) {
    store[key] = { lessonsCompleted: [false, false, false], quizCompleted: false };
  }
  return store[key];
}

function hydrateProgramStore(rows: StudentProgressSnapshotRow[], realmId: StudentProgressRealmId) {
  const prefix = `${realmId}|`;
  const legacyNumberKey = /^(Prep|Year [1-6])\|\d+$/;
  const store: ProgramProgressStore = Object.fromEntries(
    Object.entries(readProgramStore()).filter(([key]) => {
      if (key.startsWith(prefix)) return false;
      if (realmId === "number" && legacyNumberKey.test(key)) return false;
      return true;
    })
  );

  rows.forEach((row) => {
    const year = row.year;
    if (!year) return;
    const rowRealmId = isProgressRealmScope(row.realm_id) ? row.realm_id : realmId;

    const completedLessonIds = parseStringArray(row.completed_lesson_ids);
    completedLessonIds.forEach((lessonId) => {
      const match = /-w(\d+)-l(\d+)$/i.exec(lessonId);
      if (!match) return;
      const week = Number(match[1]);
      const lessonNumber = Number(match[2]);
      if (!Number.isInteger(week) || week < 1 || week > 12) return;
      if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 3) return;
      const wp = ensureWeek(store, year, week, rowRealmId);
      wp.lessonsCompleted[lessonNumber - 1] = true;
    });

    const quizScores = parseRecord(row.quiz_scores);
    Object.entries(quizScores).forEach(([weekKey, value]) => {
      if (weekKey === "posttest") return;
      const week = Number(weekKey);
      if (!Number.isInteger(week) || week < 1 || week > 12) return;
      const quiz = parseRecord(value);
      const wp = ensureWeek(store, year, week, rowRealmId);
      wp.quizCompleted = true;
      const percent = Number(quiz.percent);
      const score = Number(quiz.score);
      if (Number.isFinite(percent)) wp.quizScore = percent;
      else if (Number.isFinite(score)) wp.quizScore = score;

      const attempts = Array.isArray(quiz.attempts)
        ? quiz.attempts.map(parseRecord)
        : [];
      const candidates = [quiz, ...attempts]
        .map((attempt) => ({
          percent: Number(attempt.percent ?? attempt.accuracy ?? attempt.accuracy_percent),
          correct: Number(attempt.score ?? attempt.correct ?? attempt.correctCount),
          total: Number(attempt.total ?? attempt.totalQuestions),
        }))
        .filter((attempt) => Number.isFinite(attempt.percent));
      const best = candidates.reduce<(typeof candidates)[number] | null>(
        (currentBest, attempt) => !currentBest || attempt.percent > currentBest.percent ? attempt : currentBest,
        null,
      );
      if (best) {
        wp.quizBestScore = best.percent;
        if (Number.isFinite(best.correct)) wp.quizBestCorrect = best.correct;
        if (Number.isFinite(best.total)) wp.quizTotal = best.total;
      }
    });

    if (Number.isInteger(row.week) && row.week! >= 1 && row.week! <= 12) {
      ensureWeek(store, year, row.week!, rowRealmId);
    }
  });

  writeProgramStore(store);
}

function choosePrimaryRow(rows: StudentProgressSnapshotRow[]) {
  const usableRows = rows.filter((row) => !!row.year);
  if (!usableRows.length) return null;

  const currentRows = usableRows.filter((row) => row.is_current === true);
  const currentPool = currentRows.length > 0 ? currentRows : usableRows;
  const placementCompleteRows = currentPool.filter((row) => row.placement_complete === true);
  const pool = placementCompleteRows.length > 0 ? placementCompleteRows : currentPool;

  return [...pool].sort((a, b) => {
    const yearDelta = yearIndex(b.year) - yearIndex(a.year);
    if (yearDelta !== 0) return yearDelta;
    const aTime = a.updated_at ? Date.parse(a.updated_at) : 0;
    const bTime = b.updated_at ? Date.parse(b.updated_at) : 0;
    return bTime - aTime;
  })[0] ?? null;
}

export class StudentRestoreSupersededError extends Error {
  constructor() {
    super("Student restore was superseded by another session");
    this.name = "StudentRestoreSupersededError";
  }
}

function assertActiveRestoreStudent(studentId: string) {
  if (getActiveStudentIdentity().studentId !== studentId) {
    throw new StudentRestoreSupersededError();
  }
}

function buildStudentProgress(row: StudentProgressSnapshotRow): StudentProgress | null {
  if (!row.year) return null;
  const pretestProfile = parseAssessmentProfile(row.pretest_profile);
  const posttestProfile = parseAssessmentProfile(row.posttest_profile);
  return {
    year: row.year,
    scorePercent: row.pretest_score ?? 0,
    status: row.status === "PASSED" ? "PASSED" : "ASSIGNED_PROGRAM",
    placementComplete: row.placement_complete === true || row.status === "PASSED",
    assignedWeek: row.assigned_week ?? row.week ?? 1,
    requiredWeeks: parseNumberArray(row.required_weeks),
    optionalWeeks: parseNumberArray(row.optional_weeks),
    unlockedLegends: parseStringArray(row.unlocked_legends),
    lastPreTestPercent: row.pretest_score ?? undefined,
    lastPreTestProfile: pretestProfile,
    lastPostTestPercent: posttestProfile?.percentage,
    lastPostTestProfile: posttestProfile,
    teacherAdvancedWeeks: parseNumberArray(row.teacher_advanced_weeks),
  };
}

export async function restoreStudentStateFromServer(
  studentId: string,
  realmId: StudentProgressRealmId,
) {
  if (isDemoPreviewMode()) {
    const progress = {
      year: "Prep",
      scorePercent: 0,
      status: "ASSIGNED_PROGRAM" as const,
      placementComplete: true,
      assignedWeek: 1,
      requiredWeeks: [],
      optionalWeeks: [],
      unlockedLegends: [],
      teacherAdvancedWeeks: [],
    };
    writeProgress(progress, realmId);
    return { rows: [] as StudentProgressSnapshotRow[], progress, introSeen: true };
  }

  assertActiveRestoreStudent(studentId);

  const [realmRows, studentResponse] = await Promise.all([
    fetchRealmCompatProgressForStudent(realmId, studentId),
    getStudentRuntimeContext(studentId),
  ]);

  const compatRows = realmRows as StudentProgressSnapshotRow[];
  const contextRow = studentResponse;
  assertActiveRestoreStudent(studentId);
  const introSeenFromStudentFlag =
    contextRow?.has_seen_intro === true || compatRows.some((row) => row.has_seen_intro === true);
  // Learners from before the flag existed count as having seen the welcome if they sat a pre-test or
  // passed a level. Being placed is not enough: "Skip pre-test" places a new learner straight away,
  // and they must still see the welcome on their first sign-in.
  const introSeenFromHistoricalProgress = compatRows.some(
    (row) => row.pretest_score != null || row.status === "PASSED"
  );
  const introSeen = introSeenFromStudentFlag || introSeenFromHistoricalProgress;
  if (introSeen) {
    markActiveStudentIntroSeen(studentId);
  }

  const primaryRow = choosePrimaryRow(compatRows);
  if (!primaryRow) {
    return { rows: compatRows, progress: null as StudentProgress | null, introSeen };
  }

  const progress = buildStudentProgress(primaryRow);
  assertActiveRestoreStudent(studentId);
  if (progress) {
    writeProgress(progress, realmId);
  }
  hydrateProgramStore(compatRows, realmId);

  return { rows: compatRows, progress, introSeen };
}

export async function saveStudentProgressState(
  studentId: string,
  year: string,
  data: Record<string, unknown>,
  realmId: StudentProgressRealmId = "number",
) {
  if (isDemoPreviewMode()) return;

  const studentRow = await getStudentRuntimeContext(studentId);

  // Only the fields given. The server keeps placement, the week plan and test results to itself: it refuses a
  // value that differs from its own row, so nothing here may fill one in with a default.
  const fields: Record<string, unknown> = {
    status: data.status,
    current_week: data.week,
    assigned_week: data.assigned_week ?? data.week,
    placement_complete: data.placement_complete,
    required_weeks: data.required_weeks,
    optional_weeks: data.optional_weeks,
    unlocked_legends: data.unlocked_legends,
  };
  const payload = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined && value !== null));

  const { error } = await supabase.rpc("save_student_realm_progress_secure", {
    p_student_id: studentId,
    p_class_id: studentRow?.class_id ?? null,
    p_realm_id: realmId,
    p_program_key: realmProgramKey(year, realmId),
    p_school_year_level: studentRow?.school_year_level ?? null,
    p_working_level: year,
    p_data: payload,
  });
  if (error) throw error;

}

/** Lessons report timeSpentSeconds; the server's save_realm_lesson_attempt stores time_spent_seconds. */
function withServerTimeSpent(attempt: Record<string, unknown>): Record<string, unknown> {
  const seconds = attempt.timeSpentSeconds;
  if (attempt.time_spent_seconds != null || typeof seconds !== "number" || !Number.isFinite(seconds)) return attempt;
  return { ...attempt, time_spent_seconds: Math.max(0, Math.round(seconds)) };
}

export async function saveRealmLessonAttempt(
  studentId: string,
  year: string,
  week: number,
  lessonNumber: number,
  lessonId: string,
  attempt: Record<string, unknown>,
  completionKey: string,
  realmId: StudentProgressRealmId = "number",
) {
  if (isDemoPreviewMode()) return;

  xpAwardSaving("lesson");
  let completed: unknown;
  try {
    const studentRow = await getStudentRuntimeContext(studentId);

    const result = await supabase.rpc("complete_realm_lesson", {
      p_student_id: studentId,
      p_class_id: studentRow?.class_id ?? null,
      p_realm_id: realmId,
      p_program_key: realmProgramKey(year, realmId),
      p_school_year_level: studentRow?.school_year_level ?? null,
      p_working_level: year,
      p_week: week,
      p_lesson: lessonNumber,
      p_lesson_id: lessonId,
      p_completion_key: completionKey,
      p_attempt: withServerTimeSpent(attempt),
      // Ignored by the server once the XP rules migration is applied (it pays LESSON_XP itself).
      p_xp: LESSON_XP,
    });
    if (result.error) throw result.error;
    completed = result.data;
  } catch (error) {
    xpAwardFailed("lesson");
    throw error;
  }
  // true = first completion of this lesson, which banks the lesson's XP.
  xpAwardDone("lesson", completed === true ? LESSON_XP : 0);
  void checkChronoCrystal(studentId);
  // Only a first completion can make today a learning day.
  if (completed === true) {
    void claimLearningStreak();
    // Quests, the accuracy bonus and week bonuses all follow a first completion.
    void claimXpRewards();
  }

  if (completed === true) {
    const { error: discoveryError } = await supabase.rpc("discover_realm_collectible_secure", {
      p_student_id: studentId,
      p_realm_id: realmId,
      p_completion_key: completionKey,
    });
    if (discoveryError) {
      console.warn("[Economy] Lesson saved but collectible discovery failed", discoveryError);
    }

    // Gem and collectible rewards share the server's first-completion gate.
    void awardAndReveal(studentId, "lesson", completionKey);
  }
}

export async function saveNumberLessonAttempt(
  studentId: string,
  year: string,
  week: number,
  lessonNumber: number,
  lessonId: string,
  attempt: Record<string, unknown>,
  completionKey: string,
) {
  return saveRealmLessonAttempt(studentId, year, week, lessonNumber, lessonId, attempt, completionKey, "number");
}

export async function saveNumberWeeklyQuizAttempt(
  studentId: string,
  year: string,
  week: number,
  attempt: Record<string, unknown>,
  completionKey: string,
  realmId: StudentProgressRealmId = "number",
) {
  if (isDemoPreviewMode()) return;

  xpAwardSaving("quiz");
  let rewardEligible: unknown;
  try {
    const studentRow = await getStudentRuntimeContext(studentId);

    const quizId = quizIdForRealm(year, week, realmId);

    const percent = typeof attempt.percent === "number" ? attempt.percent : 0;
    const result = await supabase.rpc("complete_realm_quiz", {
      p_student_id: studentId,
      p_class_id: studentRow?.class_id ?? null,
      p_realm_id: realmId,
      p_program_key: realmProgramKey(year, realmId),
      p_school_year_level: studentRow?.school_year_level ?? null,
      p_working_level: year,
      p_week: week,
      p_quiz_id: quizId,
      p_completion_key: completionKey,
      p_attempt: attempt,
      // Ignored by the server once the XP rules migration is applied (it pays QUIZ_PASS_XP on a first pass).
      p_xp: Math.round((percent / 100) * QUIZ_PASS_XP),
    });
    if (result.error) throw result.error;
    rewardEligible = result.data;
  } catch (error) {
    xpAwardFailed("quiz");
    throw error;
  }
  // true = this attempt banked the quiz's XP (its first pass).
  xpAwardDone("quiz", rewardEligible === true ? QUIZ_PASS_XP : 0);
  void checkChronoCrystal(studentId);
  if (rewardEligible === true) void claimLearningStreak();
  // Gems are judged on the server from all attempts, so check after every quiz.
  void awardAndReveal(studentId, "quiz", completionKey);
}

export async function saveRealmAssessment(
  studentId: string,
  year: string,
  assessmentType: "pretest" | "posttest",
  attempt: Record<string, unknown>,
  completionKey: string,
  progress: Record<string, unknown>,
  realmId: StudentProgressRealmId = "number",
) {
  if (isDemoPreviewMode()) return;

  const studentRow = await getStudentRuntimeContext(studentId);

  const { error } = await supabase.rpc("complete_realm_assessment", {
    p_student_id: studentId,
    p_class_id: studentRow?.class_id ?? null,
    p_realm_id: realmId,
    p_program_key: realmProgramKey(year, realmId),
    p_school_year_level: studentRow?.school_year_level ?? null,
    p_working_level: year,
    p_assessment_type: assessmentType,
    p_completion_key: completionKey,
    p_attempt: attempt,
    p_progress: progress,
  });
  if (error) throw error;

  void awardAndReveal(studentId, "assessment", completionKey);
  // Finishing the end-of-level test pays the level bonus.
  if (assessmentType === "posttest") void claimXpRewards();
}

export async function saveNumberAssessment(
  studentId: string,
  year: string,
  assessmentType: "pretest" | "posttest",
  attempt: Record<string, unknown>,
  completionKey: string,
  progress: Record<string, unknown>,
) {
  return saveRealmAssessment(studentId, year, assessmentType, attempt, completionKey, progress, "number");
}

export async function markStudentIntroSeen(studentId: string) {
  if (isDemoPreviewMode()) return;

  const { error } = await supabase.rpc("mark_student_intro_seen_secure", {
    p_student_id: studentId,
  });
  if (error) throw error;
}
