"use client";

import { getProgramWeekCount } from "@/lib/program-weeks";
import { comparableAssessmentGrowth, hasComparableAssessmentGrowth, isGroundBaseline } from "@/lib/assessment-growth";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BarChart3, ChevronDown, ChevronUp, Eye, FileText } from "lucide-react";
import { assetUrl, openDocumentWindow, writeDocument, type DocumentLogo } from "@/lib/documents/reliq-document";
import { strandReportHtml } from "@/lib/documents/strand-report";
import { buildStrandReport } from "@/lib/teacher/strand-report";
import {
  getGenresForYear,
  getCurriculumPlan,
  lessonIdPrefix,
  DEFAULT_LESSON_XP,
  type Genre,
} from "@/data/programs/genres";
import {
  formatSchoolYearDisplayLabel,
  formatStudentLevelLabel,
  normalizeSchoolYearLabel,
  normalizeWorkingLevelLabel,
} from "@/lib/studentLevelLabel";
import { resolveStudentNameParts } from "@/lib/studentName";
import { highestRosterCurriculumYear } from "@/lib/class-curriculum-year";
import type { Lesson } from "@/data/programs/year1";
import { getLatestPosttestProfile } from "@/data/assessments/analysis";
import {
  ASSESSMENT_THRESHOLDS,
  pretestPathwayForPercent,
} from "@/lib/assessment-rules";
import LessonPreviewDrawer from "./LessonPreviewDrawer";
import type { TeacherInsight } from "@/lib/teacher-insights";
import {
  teacherAdvanceStudentWeek,
  type CompatProgressRow,
  type NormalizedWeeklyQuizAttempt,
  type TeacherProgressOverrideReason,
} from "@/lib/realm-progress-compat";
import StatisticsExtensionReport from "@/components/teacher/StatisticsExtensionReport";
import SpaceExtensionReport from "@/components/teacher/SpaceExtensionReport";
import MeasurementExtensionReport from "./MeasurementExtensionReport";
import NumberExtensionReport from "./NumberExtensionReport";
import AssessmentReplay from "./AssessmentReplay";
import {
  getQuizPercent,
  getQuizScore,
  getQuizTotal,
  latestLessonAccuracy,
  numberOrNull,
  parseLessonAttempts,
  parseQuizScores,
  pickPrimaryInsight,
  type InsightCarrier,
  type JsonObject,
} from "@/lib/teacher/progress-parsing";
import { calculateAccuracy, formatAccuracy } from "@/lib/learning-score";
import {
  getRealmDefinition,
  isLiveRealmId,
  requireCanonicalRealmId,
  tryCanonicalRealmId,
  type LiveRealmId,
} from "@/lib/realms/realm-registry";
import { buildTeacherStudentSnapshot } from "@/lib/teacher/teacher-student-snapshot";

type StudentRow = {
  id: string;
  display_name: string;
  class_id: string;
  user_id: string;
  first_name?: string | null;
  last_name?: string | null;
  school_year_level?: string | null;
  working_level?: string | null;
  year_level?: string | null;
};

type ProgressRow = CompatProgressRow;

type LiveStudentActivityRow = {
  student_id: string;
  class_id: string;
  current_level?: string | null;
  current_week?: number | null;
  current_lesson?: string | null;
  current_lesson_title?: string | null;
  current_activity_label?: string | null;
  progress_percent?: number | null;
  progress_label?: string | null;
  latest_event_type?: string | null;
  current_lesson_status?: string | null;
  questions_answered?: number | null;
  correct_count?: number | null;
  accuracy_percent?: number | null;
  current_question_text?: string | null;
  completed_at?: string | null;
  time_on_current_question?: number | null;
  last_active_at?: string | null;
  updated_at?: string | null;
};

type LessonCardPerformance = {
  lessonId: string;
  status: "Completed" | "In Progress" | "Not Started";
  correct: number | null;
  total: number | null;
  accuracy: number | null;
  attemptCount: number;
};

type WeeklyPerformanceSummary = {
  status: string;
  mainGap: string;
  suggestedAction: string;
  lessonsCompleted: number;
  totalLessons: number;
  lessonCards: LessonCardPerformance[];
  questionsAnswered: number;
  correctCount: number;
  incorrectCount: number;
  weeklyAccuracy: number | null;
  weeklyQuizStatus: "Completed" | "Attempted" | "Not Attempted" | "Not Required";
  weeklyQuizCorrect: number | null;
  weeklyQuizTotal: number | null;
  weeklyQuizAccuracy: number | null;
  weeklyQuizPassed: boolean | null;
};

type Props = {
  yearLabel: string;
  students: StudentRow[];
  progress: ProgressRow[];
  liveRows: LiveStudentActivityRow[];
  progressLoading?: boolean;
  onRealmChange?: (realmId: LiveRealmId) => void;
  onProgressChanged?: () => Promise<void> | void;
  progressAvailable?: boolean;
  /** Letterhead details for the printed strand report. */
  report?: { className: string | null; schoolName: string | null; schoolLogo: DocumentLogo };
};

type StrandStatus = "Not Started" | "In Progress" | "Needs Support" | "Completed";
function yearToLevelLabel(year: string): string {
  return formatStudentLevelLabel(year);
}
type StudentFlagTone = "neutral" | "red" | "yellow" | "green";
type StudentFlag = {
  label: string;
  tone: StudentFlagTone;
};

function parseCompleted(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw as string[];
  if (typeof raw === "string") {
    try { return JSON.parse(raw); } catch { return []; }
  }
  return [];
}

function weekLessonsDone(ids: string[], week: number): number {
  const tag = `-w${week}-`;
  return ids.filter((id) => id.includes(tag)).length;
}

// At-a-glance dots for the current week: the 3 lessons + the quiz, coloured by
// accuracy (green >=80, orange 50-79, red <50, grey = not attempted yet).
type WeekDot = { kind: "lesson" | "quiz"; label: string; accuracy: number | null };

function weekActivityDots(prog: ProgressRow | null, weekNumber: number | null, lessons: Lesson[]): WeekDot[] {
  const round = (value: number | null) => (value == null ? null : Math.round(value));
  const wk = weekNumber != null ? `W${weekNumber} ` : "";
  const lessonAttempts = prog ? parseLessonAttempts(prog.lesson_attempts) : {};
  const dots: WeekDot[] = [];
  for (let i = 0; i < 3; i += 1) {
    const lesson = lessons[i];
    dots.push({ kind: "lesson", label: `${wk}Lesson ${i + 1}`, accuracy: lesson ? round(latestLessonAccuracy(lessonAttempts[lesson.id])) : null });
  }
  const quizScores = prog ? parseQuizScores(prog.quiz_scores) : {};
  dots.push({ kind: "quiz", label: `${wk}Quiz`, accuracy: round(getQuizPercent(weekNumber != null ? quizScores[String(weekNumber)] : undefined)) });
  return dots;
}

// The dots show the week the student is actually working in: their current
// week if they've started it, otherwise the most recent earlier week that has
// results — so a completed week keeps showing until they begin the next lessons.
function pickDisplayWeek(prog: ProgressRow | null, currentWeek: number | null, plan: Array<{ week: number; lessons: Lesson[] }>): number | null {
  if (currentWeek == null) return null;
  const lessonAttempts = prog ? parseLessonAttempts(prog.lesson_attempts) : {};
  const quizScores = prog ? parseQuizScores(prog.quiz_scores) : {};
  const hasActivity = (w: number) => {
    const lessons = plan.find((entry) => entry.week === w)?.lessons ?? [];
    return lessons.some((lesson) => latestLessonAccuracy(lessonAttempts[lesson.id]) != null)
      || getQuizPercent(quizScores[String(w)]) != null;
  };
  for (let w = currentWeek; w >= 1; w -= 1) {
    if (hasActivity(w)) return w;
  }
  return currentWeek;
}

// Flags a student working below or above their school year (Prep counts as 0).
function yearNumber(label: string | null | undefined): number | null {
  if (!label) return null;
  if (/prep|foundation|ground/i.test(label)) return 0;
  const match = /(\d+)/.exec(label);
  return match ? Number(match[1]) : null;
}

function LevelGapFlag({ schoolYear, workingYear }: { schoolYear: string | null | undefined; workingYear: string | null | undefined }) {
  const year = yearNumber(schoolYear);
  const level = yearNumber(workingYear);
  if (year == null || level == null || year === level) return null;
  const below = level < year;
  const gap = Math.abs(level - year);
  return (
    <span
      title={`Working ${gap} level${gap === 1 ? "" : "s"} ${below ? "below" : "above"} ${schoolYear}`}
      className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-black ${below ? "bg-[#FFF3DC] text-[#8A5A00]" : "bg-[#EEFBDB] text-[#3D6600]"}`}
    >
      {below ? "↓ Below" : "↑ Above"}
    </span>
  );
}

function weekDotColor(accuracy: number | null): string {
  if (accuracy == null) return "#E3E5E0";
  if (accuracy >= 80) return "#16A34A";
  if (accuracy >= 50) return "#F59E0B";
  return "#DC2626";
}

// Keep the expanded lesson cards in the same three accuracy bands as the
// four at-a-glance circles: green >=80, amber 50–79, red <50.
function lessonAccuracyTone(accuracy: number | null) {
  if (accuracy == null) {
    return {
      card: "border-[#E3E5E0] bg-white hover:border-teal-300",
      badge: "bg-slate-100 text-slate-500",
      accuracy: "text-[#3F4246]",
    };
  }
  if (accuracy >= 80) {
    return {
      card: "border-green-300 bg-green-50/70 hover:border-green-400",
      badge: "bg-green-600 text-white",
      accuracy: "text-green-700",
    };
  }
  if (accuracy >= 50) {
    return {
      card: "border-amber-300 bg-amber-50/70 hover:border-amber-400",
      badge: "bg-amber-500 text-white",
      accuracy: "text-amber-700",
    };
  }
  return {
    card: "border-red-300 bg-red-50/70 hover:border-red-400",
    badge: "bg-red-600 text-white",
    accuracy: "text-red-700",
  };
}

// Clean strand labels + a realm accent for the strand selector. The realm
// registry uses verbose names ("Reading Comprehension & Fluency"); here reading
// is just Reading, so the picker stays scannable.
const STRAND_SHORT: Record<string, string> = {
  number: "Number", measurement: "Measurement", space: "Space",
  statistics: "Statistics", algebra: "Algebra", probability: "Probability",
  reading: "Reading", writing: "Writing", grammar: "Grammar",
};
const STRAND_ACCENT: Record<string, string> = {
  number: "#0e9c93", measurement: "#c2892e", space: "#5b6ee6",
  statistics: "#c2557a", algebra: "#7c3aed", probability: "#0891b2",
  reading: "#e07a5f", writing: "#3d8b6f", grammar: "#b45309",
};
const MATHS_STRAND_IDS = ["number", "measurement", "space", "statistics", "algebra", "probability"];
const ENGLISH_STRAND_IDS = ["reading", "writing", "grammar"];

function getQuizPassed(quiz: JsonObject | undefined): boolean {
  return quiz?.passed === true;
}

function getQuizAttemptsCount(quiz: JsonObject | undefined): number {
  const attempts = quiz?.attempts;
  return Array.isArray(attempts) ? attempts.length : quiz ? 1 : 0;
}

function countCompletedQuizzes(raw: unknown): number {
  const quizScores = parseQuizScores(raw);
  return Object.entries(quizScores).filter(([key, value]) => {
    if (!/^\d+$/.test(key)) return false;
    if (!value || typeof value !== "object") return false;
    const candidate = value as Record<string, unknown>;
    if (Array.isArray(candidate.attempts)) return true;
    return ["score", "percent", "passed", "total"].some((field) => field in candidate);
  }).length;
}

function hasWeeklyQuizForProgramWeek(realmId: string, week: number, finalWeek: number): boolean {
  return !(realmId === "chance" && week === finalWeek);
}

function totalProgramActivities(plan: ReturnType<typeof getCurriculumPlan>, realmId: string): number {
  if (plan.length === 0) return 0;
  const finalWeek = Math.max(...plan.map((week) => week.week));
  return plan.reduce(
    (sum, week) => sum + week.lessons.length + (hasWeeklyQuizForProgramWeek(realmId, week.week, finalWeek) ? 1 : 0),
    0,
  );
}

function overallProgramPercent(
  completedLessons: number,
  completedQuizzes: number,
  plan: ReturnType<typeof getCurriculumPlan>,
  realmId: string,
): number {
  const totalActivities = totalProgramActivities(plan, realmId);
  if (totalActivities <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round(((completedLessons + completedQuizzes) / totalActivities) * 100)));
}

function computeStatus(prog: ProgressRow | undefined, completedCount: number, pct: number): StrandStatus {
  if (!prog) return completedCount > 0 ? (pct >= 100 ? "Completed" : "In Progress") : "Not Started";
  if (prog.week == null && completedCount === 0) return "Not Started";
  // Latest post-test failed?
  const latest = getLatestPosttestProfile(prog.quiz_scores);
  if (latest && !latest.passed) return "Needs Support";
  if (pct >= 100) return "Completed";
  if (completedCount === 0 && pct === 0) return "Not Started";
  return "In Progress";
}

const ASSESSMENT_PASS_THRESHOLD = ASSESSMENT_THRESHOLDS.pretestPassPercent;

// Teacher-facing placement status for the overview column. Never surfaces the
// internal `placement_complete` flag — only these plain-language stages.
type PlacementStatus =
  | "Progress Unavailable"
  | "Not Placed"
  | "Ready for Pre-Test"
  | "Full Program"
  | "Targeted Program"
  | "Post-Test Ready"
  | "Level Complete";

const PLACEMENT_STATUS_RANK: Record<PlacementStatus, number> = {
  "Progress Unavailable": -1,
  "Not Placed": 0,
  "Ready for Pre-Test": 1,
  "Full Program": 2,
  "Targeted Program": 3,
  "Post-Test Ready": 4,
  "Level Complete": 5,
};

const PLACEMENT_STATUS_STYLE: Record<PlacementStatus, string> = {
  "Progress Unavailable": "bg-[#FFF1F2] text-[#BE123C]",
  "Not Placed": "bg-[#F1F2EE] text-[#5A5E63]",
  "Ready for Pre-Test": "bg-[#FEF3C7] text-[#B45309]",
  "Full Program": "bg-[#F1F2EE] text-[#3F4246]",
  "Targeted Program": "bg-[#EEFBDB] text-[#3D6600]",
  "Post-Test Ready": "bg-[#DCFCE7] text-[#15803D]",
  "Level Complete": "bg-[#D1FAE5] text-[#047857]",
};

function computePlacementStatus(
  prog: ProgressRow | undefined,
  pct: number,
  isPlaceholder: boolean,
  programWeekCount: number,
): PlacementStatus {
  if (isPlaceholder || !prog) return "Not Placed";
  const latestPost = getLatestPosttestProfile(prog.quiz_scores);
  if (latestPost?.passed) return "Level Complete";
  if (prog.placement_complete !== true) {
    return "Ready for Pre-Test";
  }
  if (pct >= 100) return "Post-Test Ready";

  if (isGroundBaseline(prog.realm_id, prog.year)) return "Full Program";
  if (prog.pretest_score != null) {
    const pathway = pretestPathwayForPercent(prog.pretest_score);
    // A pre-test pass may advance the student, but it does not mean the
    // currently displayed level has been completed through its program.
    if (pathway === "pass") return "Full Program";
    return pathway === "targeted" ? "Targeted Program" : "Full Program";
  }

  const req = Array.isArray(prog.required_weeks) ? prog.required_weeks : [];
  if (req.length > 0 && req.length < programWeekCount) return "Targeted Program";
  return "Full Program";
}

function getWeekInsightList(
  prog: ProgressRow | undefined,
  weekNumber: number,
  lessonIds: string[],
): TeacherInsight[] {
  if (!prog) return [];
  const quizScores = parseQuizScores(prog.quiz_scores);
  const lessonAttempts = parseLessonAttempts(prog.lesson_attempts);

  const lessonInsights = lessonIds
    .map((lessonId) => lessonAttempts[lessonId]?.latestInsight as TeacherInsight | null | undefined)
    .filter((insight): insight is TeacherInsight => Boolean(insight));

  const quizInsight = quizScores[String(weekNumber)]?.latestInsight as TeacherInsight | null | undefined;
  return quizInsight ? [...lessonInsights, quizInsight] : lessonInsights;
}

function deriveStudentFlag(
  insight: TeacherInsight | null,
  fallbackStatus: StrandStatus,
): StudentFlag {
  if (insight?.status === "Needs Support" || fallbackStatus === "Needs Support") {
    return { label: "Needs support", tone: "red" };
  }
  if (insight?.status === "Quick Check-in Recommended" || fallbackStatus === "In Progress") {
    return { label: "Check-in", tone: "yellow" };
  }
  if (insight?.status === "On Track" || insight?.status === "Ready to Move On" || fallbackStatus === "Completed") {
    return { label: "On track", tone: "green" };
  }
  return { label: "Not started", tone: "neutral" };
}


function buildWeekSummary(
  insights: TeacherInsight[],
  fallbackStatus: StrandStatus,
  liveRow?: LiveStudentActivityRow | null,
): {
  status: string;
  mainGap: string;
  suggestedAction: string;
} {
  const primary = pickPrimaryInsight(insights);
  if (primary) {
    return {
      status: primary.status,
      mainGap: primary.needsSupport,
      suggestedAction: primary.teacherAction,
    };
  }

  if (liveRow) {
    const answered = liveRow.questions_answered ?? 0;
    const correct = liveRow.correct_count ?? 0;
    const accuracy = calculateAccuracy(correct, answered) ?? 0;
    const lessonLabel = liveRow.current_lesson_title ?? liveRow.current_lesson ?? "current lesson";
    const inactive = timeAgo(liveRow.last_active_at ?? undefined);

    if (liveRow.current_lesson_status === "completed") {
      return {
        status: "Completed",
        mainGap: `Completed ${lessonLabel}`,
        suggestedAction: answered > 0
          ? `Finished with ${correct}/${answered} correct (${accuracy}%). Last active ${inactive}.`
          : `Lesson completed. Last active ${inactive}.`,
      };
    }

    if (answered > 0) {
      return {
        status: fallbackStatus === "Needs Support" ? "Needs Support" : "On Track",
        mainGap: liveRow.current_question_text ? "Student has started but not completed this lesson yet" : "Student worked steadily in this lesson",
        suggestedAction: `Answered ${answered} question${answered === 1 ? "" : "s"} with ${correct}/${answered} correct (${accuracy}%). Last active ${inactive}.`,
      };
    }

    if (liveRow.latest_event_type) {
      return {
        status: fallbackStatus === "Needs Support" ? "Check-in Recommended" : "On Track",
        mainGap: "Student has started but not completed this lesson yet",
        suggestedAction: `No completed attempt data yet. Last active ${inactive}. Check in if they appear stuck.`,
      };
    }
  }

  if (fallbackStatus === "Needs Support") {
    return {
      status: "Needs Support",
      mainGap: "Foundational confidence is not secure yet",
      suggestedAction: "Run a quick teacher check-in before moving on.",
    };
  }

  if (fallbackStatus === "In Progress") {
    return {
      status: "Quick Check-in Recommended",
      mainGap: "This week is still in progress",
      suggestedAction: "Use a short verbal check before the next lesson.",
    };
  }

  if (fallbackStatus === "Completed") {
    return {
      status: "On Track",
      mainGap: "No clear gap recorded this week",
      suggestedAction: "Continue to the next lesson or weekly quiz.",
    };
  }

  return {
    status: "On Track",
    mainGap: "No attempt data yet",
    suggestedAction: "Wait for a completed lesson or quiz to generate insight.",
  };
}

function buildStudentWeeklyPerformanceSummary({
  weekNumber,
  lessons,
  completedIds,
  lessonAttempts,
  weekQuiz,
  weeklyQuizRequired,
  fallbackStatus,
  liveRow,
}: {
  weekNumber: number;
  lessons: Lesson[];
  completedIds: string[];
  lessonAttempts: Record<string, InsightCarrier>;
  weekQuiz: JsonObject | undefined;
  weeklyQuizRequired: boolean;
  fallbackStatus: StrandStatus;
  liveRow?: LiveStudentActivityRow | null;
}): WeeklyPerformanceSummary {
  const liveLessonMatch =
    liveRow &&
    liveRow.current_week === weekNumber &&
    (liveRow.current_lesson ?? liveRow.current_lesson_title)
      ? `${liveRow.current_lesson ?? ""}|${liveRow.current_lesson_title ?? ""}`
      : null;

  const lessonCards = lessons.map((lesson) => {
    const attempt = lessonAttempts[lesson.id];
    const attempts = Array.isArray(attempt?.attempts)
      ? [...attempt.attempts].filter(
          (entry): entry is NonNullable<InsightCarrier["latestSummary"]> =>
            Boolean(entry) && typeof entry === "object",
        )
      : [];
    const latestCompletedAttempt =
      [...attempts]
        .reverse()
        .find((entry) => Boolean(entry.completedAt ?? entry.at)) ??
      attempt?.latestSummary ??
      null;
    const summaryTotal = numberOrNull(
      latestCompletedAttempt?.totalQuestions ?? latestCompletedAttempt?.questionsAnswered,
    );
    const summaryCorrect = numberOrNull(
      latestCompletedAttempt?.correctCount ?? latestCompletedAttempt?.correctAnswers,
    );
    const liveMatchesThisLesson =
      liveLessonMatch &&
      liveRow?.current_lesson_status !== "completed" &&
      (liveRow?.current_lesson === lesson.id || liveRow?.current_lesson_title === lesson.title);

    const liveTotal = liveMatchesThisLesson ? numberOrNull(liveRow?.questions_answered) : null;
    const liveCorrect = liveMatchesThisLesson ? numberOrNull(liveRow?.correct_count) : null;
    const total = summaryTotal ?? liveTotal;
    const correct = summaryCorrect ?? liveCorrect;
    const accuracy = calculateAccuracy(correct, total);

    const attemptCount =
      attempts.length > 0
        ? attempts.length
        : latestCompletedAttempt
          ? 1
          : 0;
    const hasPersistedSummary = summaryTotal != null || summaryCorrect != null;
    const status: LessonCardPerformance["status"] = completedIds.includes(lesson.id) || hasPersistedSummary
      ? "Completed"
      : total != null || liveMatchesThisLesson
        ? "In Progress"
        : "Not Started";

    return {
      lessonId: lesson.id,
      status,
      correct,
      total,
      accuracy,
      attemptCount,
    };
  });

  const lessonsCompleted = lessonCards.filter((card) => card.status === "Completed").length;
  const questionsAnswered = lessonCards.reduce((sum, card) => sum + (card.total ?? 0), 0);
  const correctCount = lessonCards.reduce((sum, card) => sum + (card.correct ?? 0), 0);
  const incorrectCount = Math.max(0, questionsAnswered - correctCount);
  const weeklyAccuracy = calculateAccuracy(correctCount, questionsAnswered);

  const weekInsights = lessons
    .map((lesson) => lessonAttempts[lesson.id]?.latestInsight as TeacherInsight | null | undefined)
    .filter((insight): insight is TeacherInsight => Boolean(insight));
  const weekSummary = buildWeekSummary(weekInsights, fallbackStatus, liveRow ?? undefined);

  const weeklyQuizCorrect = getQuizScore(weekQuiz);
  const weeklyQuizTotal = getQuizTotal(weekQuiz);
  const weeklyQuizAccuracy = calculateAccuracy(weeklyQuizCorrect, weeklyQuizTotal);
  const weeklyQuizPassed = weekQuiz ? getQuizPassed(weekQuiz) : null;
  const weeklyQuizStatus: WeeklyPerformanceSummary["weeklyQuizStatus"] = !weeklyQuizRequired
    ? "Not Required"
    : weekQuiz
    ? weeklyQuizPassed
      ? "Completed"
      : "Attempted"
    : "Not Attempted";

  const hasNoWeekEvidence = questionsAnswered === 0 && !weekQuiz && lessonsCompleted === 0;
  let resolvedStatus = hasNoWeekEvidence ? "Not Started" : weekSummary.status;
  let resolvedMainGap = weekSummary.mainGap;
  let resolvedSuggestedAction = weekSummary.suggestedAction;

  if (hasNoWeekEvidence) {
    resolvedMainGap = "No learning activity recorded for this week";
    resolvedSuggestedAction = `Begin Week ${weekNumber}, Lesson 1.`;
  } else if (lessonsCompleted >= lessons.length && lessons.length > 0) {
    if (!weeklyQuizRequired) {
      resolvedStatus = "Week Complete";
      resolvedMainGap = weekSummary.mainGap === "No attempt data yet" ? "Weekly goals completed" : weekSummary.mainGap;
      resolvedSuggestedAction = "Take the level post-test when ready.";
    } else if (weeklyQuizStatus === "Not Attempted") {
      resolvedStatus = "Lessons Complete — Quiz Pending";
      resolvedMainGap = "Weekly quiz not attempted yet";
      resolvedSuggestedAction = "Complete the weekly quiz to finish this week.";
    } else if (weeklyQuizPassed) {
      resolvedStatus = "Week Complete";
      resolvedMainGap = weekSummary.mainGap === "No attempt data yet" ? "Weekly goals completed" : weekSummary.mainGap;
      resolvedSuggestedAction =
        weekSummary.suggestedAction === "Wait for a completed lesson or quiz to generate insight."
          ? "Move to the next week when ready."
          : weekSummary.suggestedAction;
    } else {
      resolvedStatus = "Needs Review";
      resolvedMainGap = "Weekly quiz needs review";
      resolvedSuggestedAction = "Review this week's gaps, then retry the weekly quiz.";
    }
  } else if (lessonsCompleted > 0 || questionsAnswered > 0 || weeklyQuizStatus !== "Not Attempted") {
    resolvedStatus = "In Progress";
  }

  return {
    status: resolvedStatus,
    mainGap: resolvedMainGap,
    suggestedAction: resolvedSuggestedAction,
    lessonsCompleted,
    totalLessons: lessons.length,
    lessonCards,
    questionsAnswered,
    correctCount,
    incorrectCount,
    weeklyAccuracy,
    weeklyQuizStatus,
    weeklyQuizCorrect,
    weeklyQuizTotal,
    weeklyQuizAccuracy,
    weeklyQuizPassed,
  };
}

function timeAgo(iso?: string): string {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms) || ms < 0) return "—";
  const d = Math.floor(ms / 86400000);
  if (d === 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 7) return `${d}d ago`;
  if (d < 30) return `${Math.floor(d / 7)}w ago`;
  return `${Math.floor(d / 30)}mo ago`;
}

function pretestCompletedAt(row?: ProgressRow): string | undefined {
  const completedAt = row?.pretest_profile?.completedAt;
  return typeof completedAt === "string" ? completedAt : row?.updated_at ?? undefined;
}

function formatDuration(seconds?: number | null) {
  if (!seconds || seconds <= 0) return "n/a";
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  if (minutes <= 0) return `${remaining}s`;
  return `${minutes}m ${remaining}s`;
}

// School years and working levels share one ladder; working levels reach Level 8.
const YEAR_ORDER = ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6", "Year 7", "Year 8"];
function yearOrdinal(label: string | null): number {
  if (!label) return -1;
  const i = YEAR_ORDER.indexOf(label);
  return i;
}

function liveRowToStatus(row?: LiveStudentActivityRow | undefined): StrandStatus {
  if (!row) return "Not Started";
  if (row.latest_event_type && row.current_lesson_status !== "completed") return "In Progress";
  return "Not Started";
}

function resolveDisplayedWeek(prog?: ProgressRow) {
  return prog?.week ?? null;
}

export default function StrandStudentsPanel({ yearLabel, students, progress, liveRows, onRealmChange, onProgressChanged, progressAvailable = true, progressLoading = false, report }: Props) {
  const strandCatalogYear = highestRosterCurriculumYear(
    yearLabel,
    students.map((student) => student.school_year_level ?? student.year_level),
  );
  const genres = getGenresForYear(strandCatalogYear);
  const firstAvail = genres.find((g) => g.available) ?? genres[0];
  const [genreId, setGenreId] = useState<string>(firstAvail.id);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  type SortKey = "name" | "lastName" | "schoolYear" | "workingLevel" | "week" | "status" | "tower";
  const [sortKey, setSortKey] = useState<SortKey>("lastName");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  function toggleSort(k: SortKey) {
    if (sortKey === k) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(k);
      setSortDir(k === "name" || k === "lastName" ? "asc" : "desc");
    }
  }

  const genre = genres.find((g) => g.id === genreId)!;
  const isPlaceholder = !genre.available;
  const canonicalGenreRealmId = tryCanonicalRealmId(genreId);
  const selectedRealmId = genre.available ? canonicalGenreRealmId : null;
  useEffect(() => {
    if (isLiveRealmId(selectedRealmId)) {
      onRealmChange?.(selectedRealmId);
    }
  }, [onRealmChange, selectedRealmId]);

  // Preserve source order and all realms/levels; canonical selection still owns
  // which row is current. Reuse the grouping when only live activity changes.
  const progressByStudent = useMemo(() => {
    const grouped = new Map<string, ProgressRow[]>();
    for (const row of progress) {
      const rows = grouped.get(row.student_id);
      if (rows) rows.push(row);
      else grouped.set(row.student_id, [row]);
    }
    return grouped;
  }, [progress]);

  // Sorting and opening a detail row do not change canonical progress.
  const calculatedRows = useMemo(() => {
    function matchesSelectedRealm(realmId?: string | null) {
      return selectedRealmId != null && realmId != null && tryCanonicalRealmId(realmId) === selectedRealmId;
    }

    function getStudentProgressRows(studentId: string) {
      return (progressByStudent.get(studentId) ?? []).filter((p) => matchesSelectedRealm(p.realm_id));
    }

    function getLatestPretestProgress(studentId: string): ProgressRow | undefined {
      const rows = getStudentProgressRows(studentId).filter((p) => p.pretest_score != null);
      return [...rows].sort((a, b) => {
        const completedAtA = pretestCompletedAt(a);
        const completedAtB = pretestCompletedAt(b);
        const tA = completedAtA ? new Date(completedAtA).getTime() : 0;
        const tB = completedAtB ? new Date(completedAtB).getTime() : 0;
        if (tA !== tB) return tB - tA;
        return yearOrdinal(b.year) - yearOrdinal(a.year);
      })[0];
    }

    function getLiveRow(studentId: string) {
      return liveRows.find((row) => row.student_id === studentId);
    }

    function getSchoolYear(student: StudentRow): string {
      return normalizeSchoolYearLabel(student.school_year_level) ?? formatSchoolYearDisplayLabel(yearLabel);
    }

    return students
      .map((s) => {
        const nameParts = resolveStudentNameParts(s);
        const schoolYear = getSchoolYear(s);
        const snapshot = selectedRealmId
          ? buildTeacherStudentSnapshot({
              studentId: s.id,
              realmId: selectedRealmId,
              progressRows: progressByStudent.get(s.id) ?? [],
              sourceAvailable: progressAvailable,
            })
          : null;
        const prog = snapshot?.progress ?? null;
        const workingYear = snapshot?.currentLevel ?? null;
        const liveRow = getLiveRow(s.id);
        const persistedIds = prog ? parseCompleted(prog.completed_lesson_ids) : [];
        const ids = persistedIds;
        const sPrefix = workingYear
          ? genreId === "measurement"
            ? `${lessonIdPrefix(workingYear)}measurement-`
            : genreId === "space"
              ? `${lessonIdPrefix(workingYear)}space-`
              : genreId === "statistics"
              ? `${lessonIdPrefix(workingYear)}statistics-`
              : selectedRealmId === "pattern"
                ? `${lessonIdPrefix(workingYear)}pattern-`
                : selectedRealmId === "chance"
                  ? `${lessonIdPrefix(workingYear)}chance-`
                : lessonIdPrefix(workingYear)
          : "";
        const strandIds = isPlaceholder ? [] : ids.filter((id) => id.startsWith(sPrefix));
        const planForStudentYear = workingYear ? getCurriculumPlan(workingYear, genreId) : [];
        const completedQuizzes = prog ? countCompletedQuizzes(prog.quiz_scores) : 0;
        const pct = !prog || !workingYear || isPlaceholder ? null : overallProgramPercent(strandIds.length, completedQuizzes, planForStudentYear, selectedRealmId ?? genreId);
        const computedStatus = isPlaceholder ? "Not Started" : computeStatus(prog ?? undefined, strandIds.length, pct ?? 0);
        const status = computedStatus === "Not Started" && liveRow ? liveRowToStatus(liveRow) : computedStatus;
        const placementStatus = !snapshot || snapshot.placementState === "unavailable"
          ? "Progress Unavailable"
          : snapshot.placementState === "not_placed"
            ? "Not Placed"
            : computePlacementStatus(
                prog ?? undefined,
                pct ?? 0,
                isPlaceholder,
                snapshot.realm.totalWeeks ?? planForStudentYear.length,
              );
        const week = snapshot?.currentWeek ?? null;
        const activeWeekPlan = week == null ? undefined : planForStudentYear.find((entry) => entry.week === week);
        const activeLessonIds = activeWeekPlan?.lessons.map((lesson) => lesson.id) ?? [];
        const weekInsights = prog && week != null ? getWeekInsightList(prog, week, activeLessonIds) : [];
        const summary = buildWeekSummary(weekInsights, status, liveRow);
        const flag = deriveStudentFlag(pickPrimaryInsight(weekInsights), status);
        const latestPretest = getLatestPretestProgress(s.id);
        const displayWeek = pickDisplayWeek(prog, week, planForStudentYear);
        const displayWeekPlan = displayWeek != null ? planForStudentYear.find((entry) => entry.week === displayWeek) : undefined;
        const weekDots = weekActivityDots(prog, displayWeek, displayWeekPlan?.lessons ?? []);

        return { s, snapshot, prog, liveRow, pct, status, placementStatus, week, schoolYear, workingYear, summary, flag, latestPretest, nameParts, weekDots };
      });
  }, [students, progressByStudent, liveRows, selectedRealmId, genreId, isPlaceholder, progressAvailable, yearLabel]);

  const studentRows = useMemo(() => [...calculatedRows].sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      const displayNameCmp = a.nameParts.displayName.localeCompare(b.nameParts.displayName);
      const firstNameCmp = a.nameParts.firstName.localeCompare(b.nameParts.firstName) || displayNameCmp;
      const lastNameCmp =
        a.nameParts.lastName.localeCompare(b.nameParts.lastName) ||
        a.nameParts.firstName.localeCompare(b.nameParts.firstName) ||
        displayNameCmp;
      switch (sortKey) {
        case "name":
          return dir * firstNameCmp;
        case "lastName":
          return dir * lastNameCmp;
        case "schoolYear":
          return dir * (yearOrdinal(a.schoolYear) - yearOrdinal(b.schoolYear)) || lastNameCmp;
        case "workingLevel":
          return dir * (yearOrdinal(a.workingYear) - yearOrdinal(b.workingYear)) || lastNameCmp;
        case "week":
          return dir * ((a.week ?? -1) - (b.week ?? -1)) || lastNameCmp;
        case "status":
          return dir * (PLACEMENT_STATUS_RANK[a.placementStatus] - PLACEMENT_STATUS_RANK[b.placementStatus]) || lastNameCmp;
        case "tower":
          return dir * ((a.pct ?? -1) - (b.pct ?? -1)) || lastNameCmp;
      }
    }), [calculatedRows, sortDir, sortKey]);

  return (
    <div className="space-y-5">

      {/* Strand context banner */}
      {isPlaceholder && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-semibold text-amber-800">
          {genre.strand} · {genre.realm} curriculum is coming soon. Student data shown is placeholder.
        </div>
      )}

      {/* Student panel: slim strand filter + table, one connected card */}
      <div className="bg-white rounded-2xl border border-[#E3E5E0] overflow-hidden shadow-[0_4px_16px_-12px_rgba(15,23,42,0.18)]">
        <div className="flex items-center gap-2 overflow-x-auto border-b border-[#E3E5E0] px-5 py-2.5">
          <span className="shrink-0 pr-1 text-[10px] font-black uppercase tracking-[0.18em] text-[#5A5E63]">Realm</span>
          {[...MATHS_STRAND_IDS, "__divider__", ...ENGLISH_STRAND_IDS].map((id, idx) => {
            if (id === "__divider__") return <span key={`div-${idx}`} className="mx-1 h-5 w-px shrink-0 bg-[#E3E5E0]" />;
            const g = genres.find((x) => x.id === id);
            if (!g) return null;
            const active = g.id === genreId;
            const soon = !g.available;
            const accent = STRAND_ACCENT[g.id] ?? "#5A5E63";
            return (
              <button
                key={g.id}
                onClick={() => { if (!soon) { setGenreId(g.id); setExpandedId(null); } }}
                disabled={soon}
                aria-pressed={active}
                title={g.realm}
                className={[
                  "inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border-2 px-3.5 py-1.5 text-[13px] font-bold transition",
                  active
                    ? "border-[#121314] bg-[#121314] text-white"
                    : soon
                      ? "border-[#EEF0EC] bg-[#F7F8F5] text-[#A3A7A1] cursor-not-allowed"
                      : "border-[#121314] bg-white text-[#121314] hover:bg-[#EEFBDB]",
                ].join(" ")}
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: soon ? "#C9CCC6" : active ? "#83E300" : accent }} />
                {STRAND_SHORT[g.id] ?? g.strand}
                {soon ? (
                  <span className="text-[9px] font-extrabold uppercase tracking-wide text-[#8A8E89]">soon</span>
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-[2fr_0.7fr_1.1fr_1.15fr_1.1fr_1.15fr] gap-4 items-center px-5 py-3 bg-gradient-to-b from-[#FAFBF8] to-[#F1F2EE] border-b border-[#E3E5E0]">
          <div className="flex items-center gap-3">
            {([
              ["name", "Student"],
              ["lastName", "Surname"],
            ] as [SortKey, string][]).map(([key, label]) => {
              const active = sortKey === key;
              return (
                <button
                  key={key}
                  onClick={() => toggleSort(key)}
                  className={[
                    "text-left text-[10px] font-extrabold uppercase tracking-[0.12em] whitespace-nowrap transition flex items-center gap-1",
                    active ? "text-[#121314]" : "text-[#8A8E89] hover:text-[#3F4246]",
                  ].join(" ")}
                >
                  {label}
                  <span className="text-[9px] opacity-70">
                    {active ? (sortDir === "asc" ? "▲" : "▼") : "↕"}
                  </span>
                </button>
              );
            })}
          </div>
          {([
            ["schoolYear", "School Year"],
            ["workingLevel", "Level · Week"],
            [null, "This Week"],
            ["status", "Pathway"],
            ["tower", "Year Progress"],
          ] as [SortKey | null, string][]).map(([key, label], idx) => {
            if (!key) {
              return (
                <span key={`hdr-${idx}`} className="whitespace-nowrap text-left text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#8A8E89]">
                  {label}
                  {/* Each week is three lessons and a quiz, in the order of the dots below. */}
                  <span className="mt-1 flex gap-1 text-[9px] tracking-[0.06em] text-[#A3A7A1]" aria-hidden="true">
                    {["L1", "L2", "L3", "Quiz"].map((dotLabel) => <span key={dotLabel} className="w-7 text-center">{dotLabel}</span>)}
                  </span>
                </span>
              );
            }
            const active = sortKey === key;
            return (
              <button
                key={`${key}-${idx}`}
                onClick={() => toggleSort(key)}
                className={[
                  "text-left text-[10px] font-extrabold uppercase tracking-[0.12em] whitespace-nowrap transition flex items-center gap-1",
                  active ? "text-[#121314]" : "text-[#8A8E89] hover:text-[#3F4246]",
                ].join(" ")}
              >
                {label}
                <span className="text-[9px] opacity-70">
                  {active ? (sortDir === "asc" ? "▲" : "▼") : "↕"}
                </span>
              </button>
            );
          })}
        </div>

        {progressLoading ? (
          <div role="status" aria-live="polite" aria-busy="true" className="px-6 py-12 text-center text-sm font-semibold text-[#5A5E63]">
            Loading student progress…
          </div>
        ) : students.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#5A5E63]">
            No students enrolled yet.
          </div>
        ) : (
          studentRows.map(({ s, snapshot, prog, liveRow, pct, placementStatus, week, schoolYear, workingYear, latestPretest, weekDots }) => {
              const isOpen = expandedId === s.id;

            return (
              <div key={s.id} className="border-b border-[#F1F2EE] last:border-0">
                <button
                  onClick={() => setExpandedId(isOpen ? null : s.id)}
                  className={[
                    "w-full grid grid-cols-[2fr_0.7fr_1.1fr_1.15fr_1.1fr_1.15fr] gap-4 items-center px-5 py-3.5 text-left transition",
                    isOpen ? "bg-[#FAFBF8]" : "hover:bg-[#FAFBF8]",
                  ].join(" ")}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-full bg-[#121314] text-[#83E300] flex items-center justify-center text-sm font-black shrink-0">
                      {s.display_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
                      <div className="text-sm font-bold text-[#121314] truncate">{s.display_name}</div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#3F4246]">{schoolYear}</span>
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-[#121314]">
                    {workingYear
                      ? yearToLevelLabel(workingYear)
                      : !snapshot || snapshot.placementState === "unavailable"
                        ? "Unavailable"
                        : "Not placed"}
                    {workingYear ? <span className="font-semibold text-[#8F948C] tabular-nums">· {week ? `W${week}` : "—"}</span> : null}
                    <LevelGapFlag schoolYear={schoolYear} workingYear={workingYear} />
                  </span>
                  <div className="flex items-center gap-1">
                    {weekDots.map((dot, i) => (
                      <span
                        key={i}
                        title={`${dot.label}: ${dot.accuracy == null ? "not attempted" : `${dot.accuracy}%`}`}
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-black tabular-nums ${dot.accuracy == null ? "text-slate-400" : "text-white"} ${dot.kind === "quiz" ? "ring-2 ring-offset-2 ring-[#121314]" : ""}`}
                        style={{ background: weekDotColor(dot.accuracy) }}
                      >
                        {dot.accuracy == null ? "–" : dot.accuracy}
                      </span>
                    ))}
                  </div>
                  <div className="min-w-0">
                    <span className={`inline-block max-w-full whitespace-normal break-words rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] ${PLACEMENT_STATUS_STYLE[placementStatus]}`}>
                      {placementStatus}
                    </span>
                  </div>
                  <div title={pct == null ? undefined : `${pct}% of this year's program done`}>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-[#ECEDE9] overflow-hidden">
                        <div className="h-full rounded-full bg-[#5FAE00] transition-all" style={{ width: `${pct ?? 0}%` }} />
                      </div>
                      <span className="text-[11px] font-bold text-[#121314] tabular-nums w-9 text-right">{pct == null ? "—" : `${pct}%`}</span>
                    </div>
                    {pct != null ? <p className="mt-1 text-[10px] font-semibold text-[#8F948C]">of this year&apos;s program</p> : null}
                  </div>
                </button>

                {isOpen && prog && workingYear && week != null ? (
                  <StudentStrandDetail
                    student={s}
                    studentProgress={progressByStudent.get(s.id) ?? []}
                    report={report}
                    schoolYearLabel={schoolYear}
                    yearLabel={workingYear}
                    genre={genre}
                    prog={prog}
                    liveRow={liveRow}
                    latestPretest={latestPretest}
                    pathwayStatus={placementStatus}
                    isPlaceholder={isPlaceholder}
                    prefix={
                      genre.id === "measurement"
                        ? `${lessonIdPrefix(workingYear)}measurement-`
                        : genre.id === "space"
                          ? `${lessonIdPrefix(workingYear)}space-`
                          : genre.id === "statistics"
                            ? `${lessonIdPrefix(workingYear)}statistics-`
                            : selectedRealmId === "pattern"
                              ? `${lessonIdPrefix(workingYear)}pattern-`
                              : selectedRealmId === "chance"
                                ? `${lessonIdPrefix(workingYear)}chance-`
                              : lessonIdPrefix(workingYear)
                    }
                    onProgressChanged={onProgressChanged}
                  />
                ) : isOpen ? (
                  <div className="border-t border-[#E3E5E0] bg-[#FAFBF8] px-5 py-8 text-sm font-semibold text-[#5A5E63]">
                    {!snapshot || snapshot.placementState === "unavailable"
                      ? "Progress is temporarily unavailable. No placement or week has been inferred."
                      : `This student is not placed in ${snapshot.realm.name}.`}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/* ───────── Detail view ───────── */

function StudentStrandDetail({
  student, studentProgress, report, schoolYearLabel, yearLabel, genre, prog, liveRow, latestPretest, pathwayStatus, isPlaceholder, prefix, onProgressChanged,
}: {
  student: StudentRow;
  studentProgress: ProgressRow[];
  report?: Props["report"];
  schoolYearLabel: string;
  yearLabel: string;
  genre: Genre;
  prog: ProgressRow;
  liveRow?: LiveStudentActivityRow | undefined;
  latestPretest?: ProgressRow | undefined;
  pathwayStatus: PlacementStatus;
  isPlaceholder: boolean;
  prefix: string;
  onProgressChanged?: () => Promise<void> | void;
}) {
  const realmId = requireCanonicalRealmId(genre.id);
  if (!isLiveRealmId(realmId)) {
    throw new Error(`Student detail is unavailable for a realm that is not live: ${realmId}`);
  }
  const supportedRealmId = realmId;
  const plan = useMemo(() => getCurriculumPlan(yearLabel, genre.id), [yearLabel, genre.id]);
  const persistedIds = parseCompleted(prog.completed_lesson_ids);
  const ids = persistedIds;
  const currentWeek = resolveDisplayedWeek(prog)!;
  const [selectedWeek, setSelectedWeek] = useState<number>(currentWeek);
  const [expandedWeek, setExpandedWeek] = useState<number | null>(null);
  const [previewLesson, setPreviewLesson] = useState<Lesson | null>(null);
  const [showAdvanceDialog, setShowAdvanceDialog] = useState(false);
  const [advanceReason, setAdvanceReason] = useState<TeacherProgressOverrideReason | "">("");
  const [advanceNotes, setAdvanceNotes] = useState("");
  const [advanceState, setAdvanceState] = useState<"idle" | "saving" | "error">("idle");
  const [advanceError, setAdvanceError] = useState("");
  const [showQuizAttempts, setShowQuizAttempts] = useState(false);
  const [selectedQuizAttempt, setSelectedQuizAttempt] = useState<NormalizedWeeklyQuizAttempt | null>(null);

  const quizScores = parseQuizScores(prog.quiz_scores);
  const lessonAttempts = parseLessonAttempts(prog.lesson_attempts);
  const latestPost = getLatestPosttestProfile(prog.quiz_scores);
  const teacherAdvancedWeeks = prog.teacher_advanced_weeks ?? [];
  const teacherOverrides = prog.teacher_overrides ?? [];
  const maxWeek = getRealmDefinition(supportedRealmId).totalWeeks == null ? plan.length : getProgramWeekCount(supportedRealmId, prog.year);
  const studentName = resolveStudentNameParts(student).displayName;

  const [weekContext, setWeekContext] = useState({ studentId: student.id, currentWeek });
  if (weekContext.studentId !== student.id || weekContext.currentWeek !== currentWeek) {
    setWeekContext({ studentId: student.id, currentWeek });
    setSelectedWeek(currentWeek);
    setExpandedWeek(null);
  }

  /** Every live realm for this student, this year so far, as a printable report. */
  function openStrandReport() {
    const win = openDocumentWindow();
    if (!win) return;
    const names = resolveStudentNameParts(student);
    const data = buildStrandReport({ studentId: student.id, firstName: names.firstName || names.displayName, progressRows: studentProgress });
    writeDocument(win, strandReportHtml({
      student: names.displayName,
      className: report?.className ?? "",
      schoolName: report?.schoolName ?? "",
      schoolLogo: report?.schoolLogo ? { src: assetUrl(report.schoolLogo.src, window.location.origin), alt: report.schoolLogo.alt } : null,
      yearLevel: schoolYearLabel,
      ...data,
    }));
  }

  async function advanceStudent() {
    if (!advanceReason || selectedWeek !== currentWeek || selectedWeek >= maxWeek) return;
    setAdvanceState("saving");
    setAdvanceError("");
    try {
      await teacherAdvanceStudentWeek({
        studentId: student.id,
        realmId: supportedRealmId,
        workingLevel: yearLabel,
        week: selectedWeek,
        reason: advanceReason,
        notes: advanceNotes,
      });
      await onProgressChanged?.();
      setShowAdvanceDialog(false);
      setAdvanceReason("");
      setAdvanceNotes("");
      setAdvanceState("idle");
      setSelectedWeek(selectedWeek + 1);
    } catch (error) {
      setAdvanceError(error instanceof Error ? error.message : "The student could not be advanced.");
      setAdvanceState("error");
    }
  }

  function weekStatus(w: number): "Complete" | "Quiz Pending" | "In Progress" | "Not Started" | "Struggled" {
    if (isPlaceholder) return "Not Started";
    const done = weekLessonsDone(ids, w);
    const expectedLessons = plan.find((entry) => entry.week === w)?.lessons.length ?? 0;
    const q = quizScores[String(w)];
    const weeklyQuizRequired = hasWeeklyQuizForProgramWeek(supportedRealmId, w, maxWeek);
    if (q && !getQuizPassed(q)) return "Struggled";
    if (expectedLessons > 0 && done >= expectedLessons && (!weeklyQuizRequired || (q && getQuizPassed(q)))) return "Complete";
    if (expectedLessons > 0 && done >= expectedLessons) return "Quiz Pending";
    if (done > 0 || w === currentWeek) return "In Progress";
    return "Not Started";
  }

  const week = plan.find((p) => p.week === selectedWeek);
  if (!week) {
    return (
      <div className="border-t border-[#E3E5E0] bg-[#FAFBF8] px-5 py-8 text-sm font-semibold text-[#5A5E63]">
        Curriculum details are unavailable for {yearToLevelLabel(yearLabel)}, Week {selectedWeek}.
      </div>
    );
  }
  const weekQuiz = quizScores[String(week.week)];
  const weeklyQuizRequired = hasWeeklyQuizForProgramWeek(supportedRealmId, week.week, maxWeek);
  const canonicalWeekQuizAttempts = (prog.weekly_quiz_attempts ?? [])
    .filter((attempt) => attempt.week === week.week && attempt.workingLevel === yearLabel)
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
  const weekQuizAttempts = canonicalWeekQuizAttempts.length || getQuizAttemptsCount(weekQuiz);
  const weekQuizInsight = (weekQuiz?.latestInsight ?? null) as TeacherInsight | null;  const overallPct = overallProgramPercent(ids.filter((id) => id.startsWith(prefix)).length, countCompletedQuizzes(prog.quiz_scores), plan, supportedRealmId);
  const summaryStatus = computeStatus(prog, ids.filter((id) => id.startsWith(prefix)).length, overallPct);
  const weekPerformance = buildStudentWeeklyPerformanceSummary({
    weekNumber: week.week,
    lessons: week.lessons,
    completedIds: ids,
    lessonAttempts,
    weekQuiz,
    weeklyQuizRequired,
    fallbackStatus: summaryStatus,
    liveRow,
  });
  const growth = hasComparableAssessmentGrowth(supportedRealmId, yearLabel) ? comparableAssessmentGrowth(prog.assessment_attempts ?? [], supportedRealmId, yearLabel) : null;
  const currentPretestScore = prog.pretest_score ?? null;
  const previousPretest =
    latestPretest && latestPretest.year !== yearLabel ? latestPretest : undefined;
  const pretestSub =
    currentPretestScore != null
      ? isGroundBaseline(supportedRealmId, yearLabel)
        ? `Ground baseline recorded · ${timeAgo(pretestCompletedAt(prog))}`
        : currentPretestScore >= ASSESSMENT_PASS_THRESHOLD
        ? `${yearToLevelLabel(yearLabel)} pre-test passed · ${timeAgo(pretestCompletedAt(prog))}`
        : `${yearToLevelLabel(yearLabel)} assigned · ${timeAgo(pretestCompletedAt(prog))}`
      : previousPretest?.pretest_score != null
        ? `${yearToLevelLabel(yearLabel)} not completed · Previous: ${yearToLevelLabel(previousPretest.year)} ${previousPretest.pretest_score}%`
        : `${yearToLevelLabel(yearLabel)} not completed`;

  if (process.env.NODE_ENV !== "production") {
    console.debug("[StudentsTabDebug]", {
      student_id: student.id,
      working_level: yearLabel,
      week: week.week,
      expected_lesson_ids: week.lessons.map((lesson) => lesson.id),
      saved_completed_lesson_ids: ids,
      matched_attempt_count: Object.keys(lessonAttempts).filter((key) => week.lessons.some((lesson) => lesson.id === key)).length,
    });
  }

  return (
    <div className="bg-[#FAFBF8] border-t border-[#E3E5E0] px-5 py-5 space-y-5">
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={openStrandReport}
          className="inline-flex items-center gap-2 rounded-xl border border-[#121314] bg-[#121314] px-3.5 py-2 text-sm font-bold text-[#83E300] transition hover:bg-black"
        >
          <FileText className="h-4 w-4" aria-hidden />
          Strand report
        </button>
        <a
          href={`/teacher/student-insights?studentId=${student.id}&realm_id=${encodeURIComponent(supportedRealmId)}`}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E3E5E0] bg-white px-3.5 py-2 text-sm font-bold text-[#121314] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-[#C9CCC6] hover:bg-[#FAFBF8]"
        >
          <BarChart3 className="h-4 w-4" aria-hidden />
          Learning Insights
        </a>
      </div>

      {/* Snapshot */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
        <SnapshotTile label="Strand" value={`${genre.strand}`} sub={genre.realm} />
        <SnapshotTile label="School Year" value={schoolYearLabel} sub="Student's class year" />
        <SnapshotTile label="Working Level / Week" value={yearToLevelLabel(yearLabel)} sub={`Week ${currentWeek} / ${maxWeek}`} />
        <SnapshotTile
          label="Pathway"
          value={pathwayStatus}
          sub={pathwayStatus === "Full Program"
            ? `All ${maxWeek} weeks required`
            : pathwayStatus === "Targeted Program"
              ? `Starts at Week ${currentWeek}`
              : pathwayStatus === "Level Complete"
                ? "Post-test passed"
                : "Canonical placement"}
        />
        <SnapshotTile label="Current Plan" value={`${yearToLevelLabel(yearLabel)} ${genre.realm}`} sub={week?.topic ?? `Week ${currentWeek}`} />
        <SnapshotTile
          label="Current Pre-test"
          value={currentPretestScore != null ? `${currentPretestScore}%` : "—"}
          sub={pretestSub}
        />
        <SnapshotTile
          label="Last Post-test"
          value={latestPost ? `${latestPost.percentage}%` : "—"}
          sub={latestPost ? (latestPost.passed ? "Pass" : "Needs review") : `Last active ${timeAgo(prog.updated_at ?? undefined)}`}
        />
      </div>

      {supportedRealmId === "statistics" ? <StatisticsExtensionReport key={student.id} studentId={student.id} studentName={studentName}/> : null}
      {supportedRealmId === "space" ? <SpaceExtensionReport key={student.id} studentId={student.id} studentName={studentName}/> : null}
      {supportedRealmId === "measurement" ? <MeasurementExtensionReport key={student.id} studentId={student.id} studentName={studentName}/> : null}
      {supportedRealmId === "number" ? <NumberExtensionReport key={student.id} studentId={student.id} studentName={studentName}/> : null}
      {growth && <div className="rounded-2xl border border-indigo-200 bg-white p-4">
        <h3 className="font-bold text-slate-900">{yearToLevelLabel(yearLabel)} assessment growth</h3>
        <p className="mt-2 text-sm text-slate-700">Baseline: {growth.baseline ? `${growth.baseline.scorePercent}% (${new Date(growth.baseline.completedAt).toLocaleDateString("en-AU")})` : "Not recorded"} · Post-test: {growth.post ? `${growth.post.scorePercent}% (${new Date(growth.post.completedAt).toLocaleDateString("en-AU")})` : "Not recorded"}</p>
        <p className="mt-1 text-sm font-semibold text-slate-700">{growth.change !== null ? `${growth.change > 0 ? "+" : ""}${growth.change} percentage points over ${growth.days} days` : growth.reason}</p>
      </div>}

      <div className="bg-white rounded-2xl border border-[#E3E5E0] p-4">
        <div className="text-[10px] font-extrabold text-[#8A8E89] uppercase tracking-[0.12em] mb-2">
          This Week Summary
        </div>
        <div className="grid md:grid-cols-2 xl:grid-cols-5 gap-3">
          <SummaryMetric label="Status" value={weekPerformance.status} />
          <SummaryMetric
            label="Performance"
            value={
              <div className="space-y-1.5">
                <div>Lessons Completed: {weekPerformance.lessonsCompleted} / {weekPerformance.totalLessons}</div>
                <div>Questions Answered: {weekPerformance.questionsAnswered}</div>
                <div>Correct: {weekPerformance.correctCount} / {weekPerformance.questionsAnswered || "—"}</div>
                <div>Accuracy: {weekPerformance.weeklyAccuracy != null ? `${weekPerformance.weeklyAccuracy}%` : "—"}</div>
              </div>
            }
          />
          {weeklyQuizRequired ? (
            <SummaryMetric
              label="Weekly Quiz"
              value={
              <div className="space-y-1.5">
                <div>{weekPerformance.weeklyQuizStatus}</div>
                <div>
                  {weekPerformance.weeklyQuizCorrect != null && weekPerformance.weeklyQuizTotal != null
                    ? `${weekPerformance.weeklyQuizCorrect} / ${weekPerformance.weeklyQuizTotal}`
                    : "— / —"}
                </div>
                <div>
                  {weekPerformance.weeklyQuizAccuracy != null
                    ? `${formatAccuracy(weekPerformance.weeklyQuizCorrect, weekPerformance.weeklyQuizTotal)} accuracy`
                    : "— accuracy"}
                </div>
                <div>
                  {weekPerformance.weeklyQuizPassed == null
                    ? "Not attempted"
                    : weekPerformance.weeklyQuizPassed
                      ? "Passed"
                      : "Needs Review"}
                </div>
              </div>
              }
            />
          ) : (
            <SummaryMetric label="Final Week" value="No weekly quiz. Post-test follows the three lessons." />
          )}
          <SummaryMetric label="Main Gap" value={weekPerformance.mainGap} />
          <SummaryMetric label="Suggested Action" value={weekPerformance.suggestedAction} />
        </div>
      </div>

      {/* Week strip */}
      <div className="bg-white rounded-2xl border border-[#E3E5E0] p-3">
        <div className="px-1 pb-2 text-[10px] font-extrabold text-[#8A8E89] uppercase tracking-[0.12em]">
          Weekly Journey
        </div>
        <div className="grid grid-cols-6 lg:grid-cols-12 gap-1.5">
          {plan.map((w) => {
            const st = weekStatus(w.week);
            const active = w.week === selectedWeek;
            const isExpanded = w.week === expandedWeek;
            const teacherAdvanced = teacherAdvancedWeeks.includes(w.week);
            const teacherOverride = teacherOverrides.find((entry) => entry.week === w.week);
            const tone =
              st === "Complete"   ? "bg-emerald-500 text-white border-emerald-500" :
              st === "Quiz Pending" ? "bg-amber-50 text-amber-700 border-amber-300" :
              st === "In Progress"? "bg-amber-100 text-amber-800 border-amber-300" :
              st === "Struggled"  ? "bg-rose-100 text-rose-800 border-rose-300" :
                                    "bg-slate-50 text-slate-500 border-slate-200";
            return (
              <button
                key={w.week}
                onClick={() => {
                  setSelectedWeek(w.week);
                  setExpandedWeek((prev) => (prev === w.week ? null : w.week));
                  setShowQuizAttempts(false);
                  setSelectedQuizAttempt(null);
                }}
                title={teacherOverride
                  ? `Week ${w.week}: Teacher Advanced on ${new Date(teacherOverride.created_at).toLocaleDateString()} · ${teacherOverrideReasonLabel(teacherOverride.reason)}${teacherOverride.notes ? ` · ${teacherOverride.notes}` : ""}`
                  : `Week ${w.week}: ${st} — click to ${isExpanded ? "collapse" : "expand"}`}
                className={[
                  "rounded-lg border py-2 text-center transition",
                  tone,
                  active && "ring-2 ring-teal-400 ring-offset-1",
                  isExpanded && "shadow-md",
                ].filter(Boolean).join(" ")}
              >
                <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">W{w.week}</div>
                <div className="text-[9px] font-bold mt-0.5 leading-none">{teacherAdvanced ? "Advanced" : shortStatus(st)}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected week detail */}
      {week && expandedWeek === week.week && (
        <div className="bg-white rounded-2xl border border-[#E3E5E0] p-4 space-y-3">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="text-[10px] font-extrabold text-teal-700 uppercase tracking-[0.14em]">
                Week {week.week} Focus
              </div>
              <div className="text-base font-black text-[#121314] mt-0.5">{week.topic}</div>
            </div>
            <button
              type="button"
              onClick={() => setShowAdvanceDialog(true)}
              disabled={isPlaceholder || selectedWeek !== currentWeek || selectedWeek >= maxWeek || teacherAdvancedWeeks.includes(selectedWeek)}
              title={selectedWeek !== currentWeek ? "Select the student's current week to manage progress" : "Manage this student's canonical week progression"}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[#34373A] text-xs font-bold disabled:bg-[#F1F2EE] disabled:text-[#8A8E89] disabled:cursor-not-allowed hover:border-teal-300"
            >
              More · Manage Progress
            </button>
          </div>

          <div className="grid md:grid-cols-3 gap-2.5">
            {week.lessons.map((lsn) => {
              const done = !isPlaceholder && ids.includes(lsn.id);
              const performance =
                weekPerformance.lessonCards.find((card) => card.lessonId === lsn.id) ??
                {
                  lessonId: lsn.id,
                  status: done ? "Completed" : "Not Started",
                  correct: null,
                  total: null,
                  accuracy: null,
                  attemptCount: 0,
                };
              const accuracyTone = lessonAccuracyTone(performance.accuracy);
              return (
                <button
                  key={lsn.id}
                  type="button"
                  onClick={() => setPreviewLesson(lsn)}
                  title="Click to preview lesson content"
                  className={[
                    "text-left rounded-xl border p-3 flex flex-col gap-2 transition hover:shadow-sm cursor-pointer",
                    accuracyTone.card,
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center justify-center h-6 w-6 rounded-md bg-teal-50 text-teal-700 text-[11px] font-black">
                      L{lsn.lesson}
                    </span>
                    <span className={[
                      "text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded",
                      accuracyTone.badge,
                    ].join(" ")}>
                      {performance.status}
                    </span>
                  </div>
                  <div>
                    <div className="text-xs font-black text-[#121314] leading-snug">{lsn.title}</div>
                    <div className="text-[11px] text-[#5A5E63] mt-1 leading-relaxed line-clamp-3">
                      {lsn.focus}
                    </div>
                  </div>
                  <div className="space-y-1 text-[11px]">
                    <div className="font-semibold text-[#3F4246]">
                      {performance.correct != null && performance.total != null
                        ? `${performance.correct} / ${performance.total}`
                        : "— / —"}
                    </div>
                    <div className={`font-semibold ${accuracyTone.accuracy}`}>
                      {performance.accuracy != null
                        ? `${formatAccuracy(performance.correct, performance.total)} accuracy`
                        : "— accuracy"}
                    </div>
                    <div className="font-semibold text-[#8A8E89]">
                      Attempts: {performance.attemptCount}
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-auto pt-1">
                    <span className="text-[10px] font-extrabold text-amber-700 bg-amber-50 border border-amber-100 px-1.5 py-0.5 rounded-md">
                      {DEFAULT_LESSON_XP} XP
                    </span>
                    <span className="text-[10px] font-extrabold text-teal-700">
                      Preview →
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quiz row */}
          {weeklyQuizRequired ? (
            <div className="rounded-xl border border-[#E3E5E0] bg-white px-3 py-2.5 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-extrabold text-indigo-700 uppercase tracking-[0.14em]">
                Weekly Quiz
              </span>
              {weekQuiz ? (
                <span className={[
                  "text-[11px] font-extrabold px-2 py-0.5 rounded-md border",
                  weekPerformance.weeklyQuizPassed ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                   : "bg-rose-50 text-rose-700 border-rose-200",
                ].join(" ")}>
                  {weekPerformance.weeklyQuizStatus}
                </span>
              ) : (
                <span className="text-[11px] font-bold text-[#8A8E89]">Not attempted</span>
              )}
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#5A5E63]">
              <span>Score: <b className="text-[#121314]">{weekPerformance.weeklyQuizCorrect != null && weekPerformance.weeklyQuizTotal != null ? `${weekPerformance.weeklyQuizCorrect} / ${weekPerformance.weeklyQuizTotal}` : "— / —"}</b></span>
              <span>Attempts: <b className="text-[#121314]">{weekQuizAttempts}</b></span>
              <span>Accuracy: <b className="text-[#121314]">{weekPerformance.weeklyQuizAccuracy != null ? `${weekPerformance.weeklyQuizAccuracy}%` : "n/a"}</b></span>
              <span>Result: <b className="text-[#121314]">{weekPerformance.weeklyQuizPassed == null ? "Not attempted" : weekPerformance.weeklyQuizPassed ? "Passed" : "Needs Review"}</b></span>
              {weekQuizAttempts > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowQuizAttempts((current) => !current);
                    setSelectedQuizAttempt(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-extrabold text-indigo-700 hover:bg-indigo-100"
                  aria-expanded={showQuizAttempts}
                >
                  <Eye className="h-3.5 w-3.5" />
                  View attempts
                  {showQuizAttempts ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              ) : null}
              <button
                disabled
                title="Coming soon"
                className="px-2.5 py-1 rounded-md bg-[#F1F2EE] text-[#5A5E63] text-[11px] font-bold cursor-not-allowed"
              >
                Assign Quiz
              </button>
            </div>
            </div>
          ) : null}
          {showQuizAttempts ? (
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3">
              {selectedQuizAttempt ? (
                <AssessmentReplay
                  attempt={selectedQuizAttempt}
                  studentName={studentName}
                  backLabel={`Back to Week ${week.week} attempts`}
                  onBack={() => setSelectedQuizAttempt(null)}
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-indigo-700">
                        Week {week.week} Quiz Attempts
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-600">
                        Canonical attempts for {studentName}. Open an attempt to review the saved answers.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowQuizAttempts(false)}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                    >
                      Close
                    </button>
                  </div>
                  {canonicalWeekQuizAttempts.length > 0 ? (
                    <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-white">
                      {canonicalWeekQuizAttempts.map((attempt) => (
                        <div
                          key={attempt.id}
                          className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-3 py-3 last:border-b-0"
                        >
                          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                            <span className="font-black text-slate-950">Attempt {attempt.attemptNumber}</span>
                            <span className="font-semibold text-slate-600">
                              {new Date(attempt.completedAt).toLocaleString("en-AU", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                            </span>
                            <span className="font-bold text-slate-800">
                              {attempt.correctCount}/{attempt.totalQuestions} ·{" "}
                              {formatAccuracy(attempt.correctCount, attempt.totalQuestions)}
                            </span>
                            <span className={[
                              "rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.06em]",
                              attempt.passed
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-rose-100 text-rose-700",
                            ].join(" ")}>
                              {attempt.passed ? "Passed" : "Needs Review"}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedQuizAttempt(attempt)}
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#121314] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#0E443C]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View attempt
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-xs font-semibold text-amber-900">
                      The summary records {weekQuizAttempts} attempt{weekQuizAttempts === 1 ? "" : "s"}, but no canonical attempt history is available for replay.
                    </div>
                  )}
                </>
              )}
            </div>
          ) : null}
          {weekQuizInsight ? (
            <div className="rounded-xl border border-[#E3E5E0] bg-[#FAFBF8] px-3 py-3">
              <div className="text-[10px] font-extrabold text-indigo-700 uppercase tracking-[0.14em] mb-2">
                AI Quiz Insight
              </div>
              <div className="grid md:grid-cols-2 gap-2 text-xs">
                <div><b className="text-[#5A5E63]">Status:</b> <span className="font-semibold text-[#121314]">{weekQuizInsight.status}</span></div>
                <div><b className="text-[#5A5E63]">Strongest Skill:</b> <span className="font-semibold text-emerald-700">{weekQuizInsight.strongestSkill}</span></div>
                <div><b className="text-[#5A5E63]">Needs Support:</b> <span className="font-semibold text-rose-700">{weekQuizInsight.needsSupport}</span></div>
                <div><b className="text-[#5A5E63]">Teacher Action:</b> <span className="font-semibold text-[#121314]">{weekQuizInsight.teacherAction}</span></div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <LessonPreviewDrawer
        open={!!previewLesson}
        onClose={() => setPreviewLesson(null)}
        lesson={previewLesson}
        weekNumber={previewLesson?.week}
        weekTopic={plan.find((p) => p.week === previewLesson?.week)?.topic}
        strand={genre.strand}
        realm={genre.realm}
        realmId={tryCanonicalRealmId(genre.id) ?? undefined}
        yearLabel={yearLabel}
        isPlaceholder={isPlaceholder}
        student={previewLesson ? (() => {
          const lessonAttempt = lessonAttempts[previewLesson.id];
          const latestSummary = lessonAttempt?.latestSummary;
          const latestInsight = lessonAttempt?.latestInsight as TeacherInsight | null | undefined;
          return {
            id: student.id,
            display_name: student.display_name,
            status: ids.includes(previewLesson.id) ? "Completed" : (previewLesson.week === currentWeek ? "In Progress" : "Not Started"),
            attempts: lessonAttempt?.attempts?.length ?? (ids.includes(previewLesson.id) ? 1 : 0),
            timeSpent: formatDuration(latestSummary?.timeSpentSeconds),
            accuracy: latestSummary?.accuracy ?? null,
            aiInsight: latestInsight ?? null,
            quizPercent: getQuizPercent(quizScores[String(previewLesson.week)]),
            quizPassed: (() => {
              const q = quizScores[String(previewLesson.week)];
              return q ? getQuizPassed(q) : null;
            })(),
          };
        })() : null}
      />

      {showAdvanceDialog ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/55 p-4" role="dialog" aria-modal="true" aria-labelledby="advance-student-title">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="advance-student-title" className="text-xl font-black text-slate-950">Advance Student</h2>
                <p className="mt-1 text-sm text-slate-600">This records a teacher override. It does not create scores, attempts, XP or rewards.</p>
              </div>
              <button type="button" onClick={() => setShowAdvanceDialog(false)} className="h-9 w-9 rounded-lg border border-slate-200 text-lg text-slate-600" aria-label="Close">×</button>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm">
              <div><dt className="font-bold text-slate-500">Student</dt><dd className="mt-1 font-black text-slate-900">{studentName}</dd></div>
              <div><dt className="font-bold text-slate-500">Level</dt><dd className="mt-1 font-black text-slate-900">{formatStudentLevelLabel(yearLabel)}</dd></div>
              <div><dt className="font-bold text-slate-500">Current</dt><dd className="mt-1 font-black text-slate-900">Week {selectedWeek}</dd></div>
              <div><dt className="font-bold text-slate-500">Advance to</dt><dd className="mt-1 font-black text-teal-700">Week {selectedWeek + 1}</dd></div>
            </dl>

            <fieldset className="mt-5">
              <legend className="text-sm font-black text-slate-900">Reason <span className="text-rose-600">(required)</span></legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {([
                  ["additional_needs", "Disability / Additional Needs"],
                  ["iep", "Individual Education Plan"],
                  ["professional_judgement", "Teacher Professional Judgement"],
                  ["extended_absence", "Extended Absence"],
                  ["technical_issue", "Technical Issue"],
                  ["other", "Other"],
                ] as Array<[TeacherProgressOverrideReason, string]>).map(([value, label]) => (
                  <label key={value} className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 p-3 text-sm font-semibold text-slate-700 has-[:checked]:border-teal-500 has-[:checked]:bg-teal-50">
                    <input type="radio" name="advance-reason" value={value} checked={advanceReason === value} onChange={() => setAdvanceReason(value)} className="mt-0.5" />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="mt-4 block text-sm font-black text-slate-900">
              Notes <span className="font-medium text-slate-500">(optional)</span>
              <textarea value={advanceNotes} onChange={(event) => setAdvanceNotes(event.target.value)} rows={3} maxLength={1000} className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-medium text-slate-800 outline-none focus:border-teal-500" />
            </label>
            {advanceError ? <p className="mt-3 text-sm font-bold text-rose-700">{advanceError}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setShowAdvanceDialog(false)} className="rounded-xl border border-slate-300 px-4 py-2.5 font-bold text-slate-700">Cancel</button>
              <button type="button" onClick={() => void advanceStudent()} disabled={!advanceReason || advanceState === "saving"} className="rounded-xl bg-teal-700 px-4 py-2.5 font-bold text-white disabled:cursor-not-allowed disabled:opacity-45">
                {advanceState === "saving" ? "Advancing..." : "Advance Student"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function shortStatus(s: string) {
  if (s === "Complete")    return "✓";
  if (s === "Quiz Pending") return "Quiz";
  if (s === "In Progress") return "•••";
  if (s === "Struggled")   return "!";
  return "—";
}

function teacherOverrideReasonLabel(reason: string) {
  return ({
    additional_needs: "Disability / Additional Needs",
    iep: "Individual Education Plan",
    professional_judgement: "Teacher Professional Judgement",
    extended_absence: "Extended Absence",
    technical_issue: "Technical Issue",
    other: "Other",
  } as Record<string, string>)[reason] ?? reason;
}

function SnapshotTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white rounded-xl border border-[#E3E5E0] px-3 py-2.5">
      <div className="text-[10px] font-extrabold text-[#8A8E89] uppercase tracking-[0.12em]">{label}</div>
      <div className="text-sm font-black text-[#121314] mt-1">{value}</div>
      {sub && <div className="text-[11px] font-semibold text-[#5A5E63] mt-0.5">{sub}</div>}
    </div>
  );
}

function SummaryMetric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl border border-[#E3E5E0] bg-[#FAFBF8] px-3 py-3">
      <div className="text-[10px] font-extrabold text-[#8A8E89] uppercase tracking-[0.12em]">{label}</div>
      <div className="mt-1 text-sm font-bold text-[#121314]">{value}</div>
    </div>
  );
}
