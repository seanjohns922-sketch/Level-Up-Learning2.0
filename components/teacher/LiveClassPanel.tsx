"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown, Eye, Sparkles } from "lucide-react";
import { FullscreenToggle } from "@/components/FullscreenToggle";
import { fetchLiveClassAttempts } from "@/lib/live-class-attempts";
import { createCoalescedRefresh } from "@/lib/coalesced-refresh";
import { supabase } from "@/lib/supabase";
import { createLiveClassEventReader, fetchLiveClassEvents } from "@/lib/live-class-events";
import { normalizeWorkingLevelLabel } from "@/lib/studentLevelLabel";
import {
  aggregateLearningScores,
  calculateAccuracy,
  formatAccuracy,
  formatPercentage,
  normalizeLearningScore,
} from "@/lib/learning-score";
import {
  buildLiveStudentInsight,
  formatRelativeTime,
  type LearningState,
  type LiveStudentStatus,
} from "@/lib/live-class";
import { LiveStudentDrawer, type LiveStudentDrawerData, type LiveStudentEventRow } from "@/components/teacher/LiveStudentDrawer";
import {
  getRealmActivityCode,
  getRealmDefinition,
  tryCanonicalRealmId,
} from "@/lib/realms/realm-registry";
import { selectCanonicalTeacherProgressRow } from "@/lib/teacher/teacher-student-snapshot";
import { WEEKLY_QUIZ_QUESTION_COUNT } from "@/lib/weekly-quiz-contract";

type ClassRow = {
  id: string;
  class_code: string;
  name: string;
  year_level: string;
};

type StudentRow = {
  id: string;
  display_name: string;
  class_id: string;
  user_id: string;
  working_level?: string | null;
};

type CanonicalProgressRow = {
  student_id: string;
  realm_id?: string | null;
  year: string;
  is_current?: boolean | null;
  week: number | null;
  updated_at?: string | null;
};

type LiveStudentActivityRow = {
  id?: string;
  student_id: string;
  class_id: string;
  current_level?: string | null;
  current_strand?: string | null;
  current_week?: number | null;
  current_lesson?: string | null;
  current_lesson_title?: string | null;
  current_activity_id?: string | null;
  current_activity_label?: string | null;
  current_question_id?: string | null;
  current_question_text?: string | null;
  current_question_type?: string | null;
  current_question_options?: string[] | null;
  current_step_label?: string | null;
  progress_percent?: number | null;
  progress_label?: string | null;
  latest_event_type?: import("@/lib/live-class").LiveLearningEventType | null;
  latest_answer_correct?: boolean | null;
  latest_selected_answer?: string | null;
  latest_correct_answer?: string | null;
  last_event_text?: string | null;
  time_on_current_question?: number | null;
  current_question_attempts?: number | null;
  session_incorrect_count?: number | null;
  consecutive_incorrect_count?: number | null;
  session_hint_count?: number | null;
  attempt_number?: number | null;
  questions_answered?: number | null;
  correct_count?: number | null;
  accuracy_percent?: number | null;
  current_lesson_status?: string | null;
  completed_at?: string | null;
  lesson_started_at?: string | null;
  skill_tag?: string | null;
  misconception_tag?: string | null;
  ai_status?: LiveStudentStatus | null;
  ai_issue?: string | null;
  ai_likely_gap?: string | null;
  ai_suggested_action?: string | null;
  last_active_at?: string | null;
  updated_at?: string | null;
};

type LiveActivityEventRow = {
  id?: string;
  student_id: string;
  class_id: string;
  event_type: string;
  created_at: string;
  payload: Record<string, unknown> | null;
};

type CompletedActivityAttemptRow = {
  student_id: string;
  realm_id: string;
  working_level: string;
  week: number | null;
  lesson?: number | null;
  lesson_id?: string | null;
  quiz_id?: string | null;
  attempt_no: number;
  correct_count: number;
  total_questions: number;
  accuracy_percent: number;
  completed?: boolean | null;
  completed_at: string;
  activity_type: "lesson" | "quiz" | "pretest" | "posttest";
};

type CompletedActivityAttemptSummary = {
  attemptNumber: number | null;
  answered?: number | null;
  correct?: number | null;
  accuracy?: number | null;
};

type DailyClassActivityRow = {
  student_id: string;
  class_id: string;
  activity_date: string;
  seconds_active: number;
  updated_at: string;
};

type LiveStudentCard = {
  id: string;
  displayName: string;
  workingLevelBadge?: string | null;
  status: LiveStudentStatus;
  currentLevel?: string | null;
  currentRealm?: string | null;
  currentWeek?: number | null;
  currentLesson?: string | null;
  currentLessonTitle?: string | null;
  currentActivityLabel?: string | null;
  currentQuestionText?: string | null;
  currentQuestionOptions?: string[] | null;
  currentStepLabel?: string | null;
  progressPercent: number;
  progressLabel: string;
  lastActiveAt?: string | null;
  lastEventText: string;
  latestSelectedAnswer?: string | null;
  latestCorrectAnswer?: string | null;
  latestAnswerCorrect?: boolean | null;
  timeOnCurrentQuestion?: number | null;
  attemptNumber?: number | null;
  questionsAnswered?: number | null;
  correctCount?: number | null;
  accuracyPercent?: number | null;
  scoreSource?: "live" | "canonical" | null;
  assessmentUnmarked?: boolean;
  currentLessonStatus?: string | null;
  completedAt?: string | null;
  lessonStartedAt?: string | null;
  aiIssue?: string | null;
  aiLikelyGap?: string | null;
  aiSuggestedAction?: string | null;
  skillTag?: string | null;
  misconceptionTag?: string | null;
  learningState?: LearningState | null;
};

type LiveCardDisplayGroup = "live" | "needs_support" | "idle" | "waiting_to_start";
type LiveStatusFilter = "all" | LiveCardDisplayGroup;
type LiveSortKey = "student" | "realm" | "level" | "week" | "lesson" | "attempt" | "score" | "percentage" | "lastActive";
type LiveSortDirection = "asc" | "desc";
type LiveSort = { key: LiveSortKey; direction: LiveSortDirection } | null;

const STATUS_PRIORITY: Record<LiveCardDisplayGroup, number> = {
  needs_support: 0,
  live: 1,
  idle: 2,
  waiting_to_start: 3,
};

function formatWorkingLevelBadge(workingLevel?: string | null) {
  const normalized = normalizeWorkingLevelLabel(workingLevel);
  if (!normalized) return null;
  if (normalized === "Prep") return "GROUND";
  const match = /Year\s+(\d+)/i.exec(normalized);
  if (match) return `LVL ${match[1]}`;
  return normalized.toUpperCase();
}

function parseEventPayload(payload: Record<string, unknown> | null | undefined) {
  return payload && typeof payload === "object" ? payload : {};
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function positiveNumberOrNull(value: unknown): number | null {
  const numberValue = numberOrNull(value);
  return numberValue != null && numberValue >= 0 ? Math.round(numberValue) : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function stringArrayOrNull(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((item): item is string => typeof item === "string");
}

function timestampMs(...values: Array<string | null | undefined>) {
  return values.reduce((latest, value) => {
    if (!value) return latest;
    const parsed = new Date(value).getTime();
    return Number.isFinite(parsed) ? Math.max(latest, parsed) : latest;
  }, 0);
}

function resolveCurrentActivityRow(
  student: StudentRow,
  row: LiveStudentActivityRow | null | undefined,
  events: LiveActivityEventRow[],
  attempts: CompletedActivityAttemptRow[],
  dailyActivity?: DailyClassActivityRow | null,
): LiveStudentActivityRow | null {
  const latestEvent = [...events]
    .filter((event) => {
      const payload = parseEventPayload(event.payload);
      return event.student_id === student.id && (
        positiveNumberOrNull(payload.week) != null ||
        stringOrNull(payload.lessonId) != null
      );
    })
    .sort((left, right) => timestampMs(right.created_at) - timestampMs(left.created_at))[0] ?? null;

  const latestAttempt = attempts
    .filter((attempt) => attempt.student_id === student.id && attempt.completed !== false)
    .sort((left, right) => timestampMs(right.completed_at) - timestampMs(left.completed_at))[0] ?? null;

  if (!row && !latestEvent && !latestAttempt && !dailyActivity) return null;

  let resolved: LiveStudentActivityRow = row
    ? { ...row }
    : { student_id: student.id, class_id: student.class_id };
  // Presence is independent of the most recent learning event.
  let resolvedAt = timestampMs(row?.updated_at ?? row?.completed_at);

  if (latestEvent && timestampMs(latestEvent.created_at) >= resolvedAt) {
    const payload = parseEventPayload(latestEvent.payload);
    const eventAt = latestEvent.created_at;
    const eventType = latestEvent.event_type;
    const completed = eventType === "lesson_completed" || eventType === "quiz_completed";
    const nextLessonId = stringOrNull(payload.lessonId);
    const changedLesson = Boolean(
      nextLessonId && resolved.current_lesson && nextLessonId !== resolved.current_lesson,
    );
    resolved = {
      ...resolved,
      current_level: stringOrNull(payload.level) ?? resolved.current_level ?? null,
      current_strand: stringOrNull(payload.strand) ?? resolved.current_strand ?? null,
      current_week: positiveNumberOrNull(payload.week) ?? resolved.current_week ?? null,
      current_lesson: nextLessonId ?? resolved.current_lesson ?? null,
      current_lesson_title: stringOrNull(payload.lessonTitle) ?? (changedLesson ? null : resolved.current_lesson_title ?? null),
      current_activity_id: completed ? null : (stringOrNull(payload.activityId) ?? (changedLesson ? null : resolved.current_activity_id ?? null)),
      current_activity_label: completed
        ? `${stringOrNull(payload.lessonTitle) ?? "Lesson"} complete`
        : (stringOrNull(payload.activityLabel) ?? (changedLesson ? null : resolved.current_activity_label ?? null)),
      current_question_id: completed ? null : (stringOrNull(payload.questionId) ?? (changedLesson ? null : resolved.current_question_id ?? null)),
      current_question_text: completed ? null : (stringOrNull(payload.questionText) ?? (changedLesson ? null : resolved.current_question_text ?? null)),
      current_question_type: completed ? null : (stringOrNull(payload.questionType) ?? (changedLesson ? null : resolved.current_question_type ?? null)),
      current_question_options: completed ? [] : (stringArrayOrNull(payload.questionOptions) ?? (changedLesson ? [] : resolved.current_question_options ?? [])),
      current_step_label: completed ? null : (stringOrNull(payload.currentStepLabel) ?? (changedLesson ? null : resolved.current_step_label ?? null)),
      progress_percent: positiveNumberOrNull(payload.progressPercent) ?? resolved.progress_percent ?? null,
      progress_label: stringOrNull(payload.progressLabel) ?? resolved.progress_label ?? null,
      latest_event_type: eventType as LiveStudentActivityRow["latest_event_type"],
      latest_answer_correct: typeof payload.isCorrect === "boolean"
        ? payload.isCorrect
        : (changedLesson ? null : resolved.latest_answer_correct ?? null),
      latest_selected_answer: stringOrNull(payload.selectedAnswer) ?? (changedLesson ? null : resolved.latest_selected_answer ?? null),
      latest_correct_answer: stringOrNull(payload.correctAnswer) ?? (changedLesson ? null : resolved.latest_correct_answer ?? null),
      time_on_current_question: positiveNumberOrNull(payload.timeOnQuestion) ?? (changedLesson ? 0 : resolved.time_on_current_question ?? 0),
      questions_answered: positiveNumberOrNull(payload.questionsAnswered) ?? resolved.questions_answered ?? null,
      correct_count: positiveNumberOrNull(payload.correctCount) ?? resolved.correct_count ?? null,
      accuracy_percent: positiveNumberOrNull(payload.accuracyPercent) ?? resolved.accuracy_percent ?? null,
      current_lesson_status: stringOrNull(payload.currentLessonStatus) ?? (completed ? "completed" : resolved.current_lesson_status ?? "active"),
      completed_at: stringOrNull(payload.completedAt) ?? (completed ? eventAt : resolved.completed_at ?? null),
      attempt_number: positiveNumberOrNull(payload.attemptNumber) ?? resolved.attempt_number ?? null,
      skill_tag: stringOrNull(payload.skillTag) ?? (changedLesson ? null : resolved.skill_tag ?? null),
      misconception_tag: stringOrNull(payload.misconceptionTag) ?? (changedLesson ? null : resolved.misconception_tag ?? null),
      last_active_at: timestampMs(resolved.last_active_at) > timestampMs(eventAt) ? resolved.last_active_at : eventAt,
      updated_at: eventAt,
    };
    resolvedAt = timestampMs(eventAt);
  }

  if (latestAttempt && timestampMs(latestAttempt.completed_at) > resolvedAt) {
    const isAssessment = latestAttempt.activity_type === "pretest" || latestAttempt.activity_type === "posttest";
    const assessmentTitle = latestAttempt.activity_type === "pretest" ? "Pre-Test" : "Post-Test";
    const lessonId = isAssessment
      ? `${latestAttempt.activity_type}:${latestAttempt.realm_id}:${latestAttempt.working_level}`
      : latestAttempt.activity_type === "quiz"
        ? latestAttempt.quiz_id
        : latestAttempt.lesson_id;
    const activityTitle = isAssessment
      ? assessmentTitle
      : latestAttempt.activity_type === "quiz"
        ? "Weekly Quiz"
        : `Lesson ${latestAttempt.lesson ?? ""}`.trim();
    resolved = {
      ...resolved,
      current_level: latestAttempt.working_level,
      current_strand: latestAttempt.realm_id,
      current_week: isAssessment ? null : latestAttempt.week,
      current_lesson: lessonId ?? resolved.current_lesson ?? null,
      current_lesson_title: activityTitle,
      current_activity_id: null,
      current_activity_label: `${activityTitle} complete`,
      current_question_id: null,
      current_question_text: null,
      current_question_type: null,
      current_question_options: [],
      current_step_label: null,
      progress_percent: 100,
      progress_label: `${activityTitle} completed`,
      latest_event_type: latestAttempt.activity_type === "quiz" ? "quiz_completed" : "lesson_completed",
      questions_answered: latestAttempt.total_questions,
      correct_count: latestAttempt.correct_count,
      accuracy_percent: latestAttempt.accuracy_percent,
      current_lesson_status: "completed",
      completed_at: latestAttempt.completed_at,
      attempt_number: latestAttempt.attempt_no,
      latest_answer_correct: null,
      latest_selected_answer: null,
      latest_correct_answer: null,
      time_on_current_question: 0,
      current_question_attempts: 0,
      consecutive_incorrect_count: 0,
      skill_tag: null,
      misconception_tag: null,
      ai_status: null,
      ai_issue: null,
      ai_likely_gap: null,
      ai_suggested_action: null,
      last_active_at: timestampMs(resolved.last_active_at) > timestampMs(latestAttempt.completed_at) ? resolved.last_active_at : latestAttempt.completed_at,
      updated_at: latestAttempt.completed_at,
    };
  }

  if (dailyActivity && timestampMs(dailyActivity.updated_at) > resolvedAt) {
    resolved = {
      ...resolved,
      last_active_at: dailyActivity.updated_at,
      updated_at: dailyActivity.updated_at,
      progress_label: resolved.progress_label ?? "Active today",
      last_event_text: resolved.last_event_text ?? "Active in RELIQ today",
    };
  }

  return resolved;
}

function selectCanonicalProgress(
  studentId: string,
  progressRows: CanonicalProgressRow[],
  realmHint?: string | null,
) {
  const realm = realmHint ? tryCanonicalRealmId(realmHint) : null;
  if (realmHint && !realm) return null;

  if (realm) {
    return selectCanonicalTeacherProgressRow(studentId, realm, progressRows);
  }

  const currentRows = progressRows.filter(
    (progress) => progress.student_id === studentId && progress.is_current !== false,
  );

  return [...currentRows].sort(
    (left, right) => timestampMs(right.updated_at) - timestampMs(left.updated_at),
  )[0] ?? null;
}

function canonicalProgressActivityRow(
  student: StudentRow,
  progress: CanonicalProgressRow,
): LiveStudentActivityRow {
  return {
    student_id: student.id,
    class_id: student.class_id,
    current_level: progress.year,
    current_strand: progress.realm_id ?? null,
    current_week: progress.week,
    progress_percent: 0,
    progress_label: "Waiting to start",
  };
}

function alignCompletedActivityWithCanonicalProgress(
  student: StudentRow,
  row: LiveStudentActivityRow | null,
  progressRows: CanonicalProgressRow[],
) {
  // Live Class reports observed activity. Placement changes and realm resets
  // must not rewrite that history as a waiting placeholder from another realm.
  if (row) return row;

  const canonical = selectCanonicalProgress(student.id, progressRows);
  return canonical ? canonicalProgressActivityRow(student, canonical) : null;
}

function getQuestionKey(event: LiveActivityEventRow, index: number) {
  const payload = parseEventPayload(event.payload);
  const questionId = typeof payload.questionId === "string" ? payload.questionId.trim() : "";
  if (questionId) return questionId;
  const questionText = typeof payload.questionText === "string" ? payload.questionText.trim() : "";
  if (questionText) return `text:${questionText}`;
  return event.id ?? `${event.created_at}:${event.event_type}:${index}`;
}

function matchesCurrentLesson(row: LiveStudentActivityRow, event: LiveActivityEventRow) {
  if (event.student_id !== row.student_id) return false;

  const payload = parseEventPayload(event.payload);
  const eventLessonId = typeof payload.lessonId === "string" ? payload.lessonId : null;
  const eventLessonTitle = typeof payload.lessonTitle === "string" ? payload.lessonTitle : null;

  // Canonical activity IDs distinguish quizzes that all share the display
  // title "Weekly Quiz". Only fall back to a title when neither side has an ID.
  if (row.current_lesson || eventLessonId) {
    return Boolean(row.current_lesson && eventLessonId === row.current_lesson);
  }

  return Boolean(
    row.current_lesson_title && eventLessonTitle === row.current_lesson_title
  );
}

function normalizeAttemptRealm(value?: string | null) {
  return tryCanonicalRealmId(value);
}

function formatRealmBadge(realm?: string | null) {
  const normalized = normalizeAttemptRealm(realm);
  return normalized ? getRealmActivityCode(normalized) ?? "—" : "—";
}

function formatRealmName(realm?: string | null) {
  const normalized = normalizeAttemptRealm(realm);
  return normalized ? getRealmDefinition(normalized).name : "Realm unavailable";
}

function compareNullableNumbers(left: number | null, right: number | null, direction: LiveSortDirection) {
  if (left == null && right == null) return 0;
  if (left == null) return 1;
  if (right == null) return -1;
  return direction === "asc" ? left - right : right - left;
}

function levelSortValue(card: LiveStudentCard) {
  const label = card.currentLevel ?? card.workingLevelBadge ?? "";
  if (/prep|ground/i.test(label)) return 0;
  const match = /(?:year|level|lvl)\s*(\d+)/i.exec(label);
  return match ? Number(match[1]) : null;
}

function lessonSortValue(card: LiveStudentCard) {
  const lessonIdMatch = /(?:^|-)l(\d+)$/i.exec(card.currentLesson ?? "");
  if (lessonIdMatch) return Number(lessonIdMatch[1]);
  const titleMatch = /lesson\s*(\d+)/i.exec(card.currentLessonTitle ?? "");
  return titleMatch ? Number(titleMatch[1]) : null;
}

function compareLiveCards(left: LiveStudentCard, right: LiveStudentCard, sort: NonNullable<LiveSort>) {
  const directionFactor = sort.direction === "asc" ? 1 : -1;
  let comparison = 0;

  switch (sort.key) {
    case "student":
      comparison = left.displayName.localeCompare(right.displayName, undefined, { sensitivity: "base", numeric: true }) * directionFactor;
      break;
    case "realm":
      comparison = formatRealmBadge(left.currentRealm).localeCompare(formatRealmBadge(right.currentRealm)) * directionFactor;
      break;
    case "level":
      comparison = compareNullableNumbers(levelSortValue(left), levelSortValue(right), sort.direction);
      break;
    case "week":
      comparison = compareNullableNumbers(left.currentWeek ?? null, right.currentWeek ?? null, sort.direction);
      break;
    case "lesson":
      comparison = compareNullableNumbers(lessonSortValue(left), lessonSortValue(right), sort.direction);
      break;
    case "attempt":
      comparison = compareNullableNumbers(left.attemptNumber ?? null, right.attemptNumber ?? null, sort.direction);
      break;
    case "score":
      comparison = compareNullableNumbers(
        (left.questionsAnswered ?? 0) > 0 ? (left.correctCount ?? null) : null,
        (right.questionsAnswered ?? 0) > 0 ? (right.correctCount ?? null) : null,
        sort.direction,
      );
      if (comparison === 0) {
        comparison = compareNullableNumbers(
          (left.questionsAnswered ?? 0) > 0 ? (left.questionsAnswered ?? null) : null,
          (right.questionsAnswered ?? 0) > 0 ? (right.questionsAnswered ?? null) : null,
          sort.direction,
        );
      }
      break;
    case "percentage":
      comparison = compareNullableNumbers(
        (left.questionsAnswered ?? 0) > 0 ? (left.accuracyPercent ?? null) : null,
        (right.questionsAnswered ?? 0) > 0 ? (right.accuracyPercent ?? null) : null,
        sort.direction,
      );
      break;
    case "lastActive":
      comparison = compareNullableNumbers(
        left.lastActiveAt ? new Date(left.lastActiveAt).getTime() : null,
        right.lastActiveAt ? new Date(right.lastActiveAt).getTime() : null,
        sort.direction,
      );
      break;
  }

  return comparison || left.displayName.localeCompare(right.displayName, undefined, { sensitivity: "base", numeric: true });
}

function SortHeader({
  sortKey,
  children,
  sort,
  onSort,
  align = "left",
}: {
  sortKey: LiveSortKey;
  children: string;
  sort: LiveSort;
  onSort: (key: LiveSortKey) => void;
  align?: "left" | "right";
}) {
  const active = sort?.key === sortKey;
  const Icon = !active ? ChevronsUpDown : sort.direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={`flex min-w-0 items-center gap-1 rounded px-1 py-1 transition hover:bg-slate-200 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
        align === "right" ? "justify-end" : "justify-start"
      } ${active ? "text-slate-700" : "text-slate-400"}`}
      aria-label={`Sort by ${children}${active ? `, currently ${sort.direction}ending` : ""}`}
      title={`Sort by ${children}`}
    >
      <span className="truncate">{children}</span>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
    </button>
  );
}

function lessonNumberFromRow(row: LiveStudentActivityRow) {
  const lessonIdMatch = /(?:^|-)l(\d+)$/i.exec(row.current_lesson ?? "");
  if (lessonIdMatch) return Number(lessonIdMatch[1]);
  const titleMatch = /lesson\s*(\d+)/i.exec(row.current_lesson_title ?? "");
  return titleMatch ? Number(titleMatch[1]) : null;
}

function isQuizActivity(row: LiveStudentActivityRow) {
  return /quiz/i.test(`${row.current_lesson ?? ""} ${row.current_lesson_title ?? ""}`);
}

function matchesCompletedAttempt(row: LiveStudentActivityRow, attempt: CompletedActivityAttemptRow) {
  if (attempt.activity_type === "pretest" || attempt.activity_type === "posttest") return false;
  if (attempt.student_id !== row.student_id) return false;
  const attemptRealm = normalizeAttemptRealm(attempt.realm_id);
  const activityRealm = normalizeAttemptRealm(row.current_strand);
  if (!attemptRealm || !activityRealm || attemptRealm !== activityRealm) return false;
  if (row.current_level && attempt.working_level !== row.current_level) return false;
  if (row.current_week != null && attempt.week !== row.current_week) return false;

  if (isQuizActivity(row)) {
    return attempt.activity_type === "quiz" && (!row.current_lesson || attempt.quiz_id === row.current_lesson || /quiz/i.test(row.current_lesson));
  }

  if (attempt.activity_type !== "lesson") return false;
  const lessonNumber = lessonNumberFromRow(row);
  return Boolean(
    (row.current_lesson && attempt.lesson_id === row.current_lesson) ||
    (lessonNumber != null && attempt.lesson === lessonNumber)
  );
}

function buildCompletedActivityAttemptSummary(
  row: LiveStudentActivityRow | null | undefined,
  attempts: CompletedActivityAttemptRow[],
): CompletedActivityAttemptSummary | null {
  if (!row) return null;

  const completedAttempts = attempts
    .filter((attempt) => attempt.completed !== false && matchesCompletedAttempt(row, attempt))
    .sort((left, right) => {
      if (right.attempt_no !== left.attempt_no) return right.attempt_no - left.attempt_no;
      return new Date(right.completed_at).getTime() - new Date(left.completed_at).getTime();
    });

  const latest = completedAttempts[0] ?? null;
  if (latest) {
    const score = normalizeLearningScore(latest.correct_count, latest.total_questions);
    return {
      attemptNumber: Math.max(1, latest.attempt_no),
      answered: score?.total ?? 0,
      correct: score?.correct ?? 0,
      accuracy: score?.accuracy ?? 0,
    };
  }

  return null;
}

function buildCurrentLessonPerformance(
  row: LiveStudentActivityRow | null | undefined,
  events: LiveActivityEventRow[],
) {
  if (!row) return null;

  const rowAnswered = Math.max(0, row.questions_answered ?? 0);
  const rowCorrect = Math.max(0, row.correct_count ?? 0);
  const rowCompleted = row.current_lesson_status === "completed";

  const lessonEvents = events
    .filter((event) => matchesCurrentLesson(row, event))
    .sort((left, right) => new Date(left.created_at).getTime() - new Date(right.created_at).getTime());

  let answered = 0;
  let correct = 0;
  let eventCompleted = false;
  let hasAttemptAnswerEvents = false;
  let payloadAnswered: number | null = null;
  let payloadCorrect: number | null = null;

  if (lessonEvents.length > 0) {
    let startIndex = 0;
    for (let index = lessonEvents.length - 1; index >= 0; index -= 1) {
      const eventType = lessonEvents[index]?.event_type;
      if (eventType === "lesson_started" || eventType === "quiz_started") {
        startIndex = index;
        break;
      }
    }

    const answerByQuestion = new Map<string, boolean>();
    lessonEvents.slice(startIndex).forEach((event, index) => {
      if (event.event_type === "answer_correct") {
        hasAttemptAnswerEvents = true;
        answerByQuestion.set(getQuestionKey(event, index), true);
        return;
      }
      if (event.event_type === "answer_incorrect") {
        hasAttemptAnswerEvents = true;
        answerByQuestion.set(getQuestionKey(event, index), false);
        return;
      }
      if (event.event_type === "lesson_completed" || event.event_type === "quiz_completed") {
        eventCompleted = true;
        const payload = parseEventPayload(event.payload);
        payloadAnswered = positiveNumberOrNull(payload.questionsAnswered ?? payload.totalQuestions);
        payloadCorrect = positiveNumberOrNull(payload.correctCount ?? payload.correctAnswers);
      }
    });

    answered = answerByQuestion.size;
    correct = Array.from(answerByQuestion.values()).filter(Boolean).length;
  }

  if (payloadAnswered != null && (!hasAttemptAnswerEvents || payloadAnswered <= answered)) {
    answered = payloadAnswered;
    correct = Math.min(payloadCorrect ?? correct, answered);
  }

  if (answered === 0 && rowAnswered > 0 && (lessonEvents.length === 0 || rowCompleted)) {
    answered = rowAnswered;
    correct = Math.min(rowCorrect, answered);
  }

  // Weekly quizzes have one canonical response per question. Telemetry is
  // advisory and must never display a denominator above the quiz contract if
  // a stale counter or retry event slipped through.
  if (isQuizActivity(row)) {
    answered = Math.min(answered, WEEKLY_QUIZ_QUESTION_COUNT);
    correct = Math.min(correct, answered);
  }

  const score = normalizeLearningScore(correct, answered);

  return {
    answered: score?.total ?? 0,
    correct: score?.correct ?? 0,
    accuracy: score?.accuracy ?? 0,
    completed: rowCompleted || eventCompleted,
  };
}

function toLiveCard(
  student: StudentRow,
  row?: LiveStudentActivityRow | null,
  lessonPerformance?: ReturnType<typeof buildCurrentLessonPerformance> | null,
  completedAttemptSummary?: CompletedActivityAttemptSummary | null,
): LiveStudentCard {
  const isCompleted = row?.current_lesson_status === "completed" || lessonPerformance?.completed === true;
  const useCanonicalScore = Boolean(
    completedAttemptSummary &&
    (lessonPerformance?.completed || row?.current_lesson_status === "completed")
  );
  // Pre- and post-tests are marked only when submitted, so an unfinished one has
  // answers but no right/wrong yet. Showing it as 0% would read as a failing class.
  const assessmentUnmarked = !useCanonicalScore && isAssessmentInProgress(row?.current_lesson_title, row?.current_step_label);
  const displayedScore = useCanonicalScore ? completedAttemptSummary : assessmentUnmarked ? null : lessonPerformance;
  const insight = row && !isCompleted
    ? buildLiveStudentInsight({
        studentId: student.id,
        studentName: student.display_name,
        classId: student.class_id,
        currentLevel: row.current_level ?? null,
        currentStrand: row.current_strand ?? null,
        currentWeek: row.current_week ?? null,
        currentLesson: row.current_lesson ?? null,
        currentLessonTitle: row.current_lesson_title ?? null,
        currentActivityId: row.current_activity_id ?? null,
        currentActivityLabel: row.current_activity_label ?? null,
        currentQuestionId: row.current_question_id ?? null,
        currentQuestionText: row.current_question_text ?? null,
        currentQuestionType: row.current_question_type ?? null,
        currentQuestionOptions: row.current_question_options ?? null,
        currentStepLabel: row.current_step_label ?? null,
        progressPercent: row.progress_percent ?? null,
        progressLabel: row.progress_label ?? null,
        latestEventType: row.latest_event_type ?? null,
        latestAnswerCorrect: row.latest_answer_correct ?? null,
        latestSelectedAnswer: row.latest_selected_answer ?? null,
        latestCorrectAnswer: row.latest_correct_answer ?? null,
        lastEventText: row.last_event_text ?? null,
        timeOnCurrentQuestion: row.time_on_current_question ?? null,
        currentQuestionAttempts: row.current_question_attempts ?? null,
        sessionIncorrectCount: row.session_incorrect_count ?? null,
        consecutiveIncorrectCount: row.consecutive_incorrect_count ?? null,
        sessionHintCount: row.session_hint_count ?? null,
        attemptNumber: row.attempt_number ?? null,
        questionsAnswered: assessmentUnmarked ? null : displayedScore?.answered ?? row.questions_answered ?? null,
        correctCount: assessmentUnmarked ? null : displayedScore?.correct ?? row.correct_count ?? null,
        accuracy: assessmentUnmarked ? null : displayedScore?.accuracy ?? row.accuracy_percent ?? null,
        completedAt: row.completed_at ?? null,
        skillTag: row.skill_tag ?? null,
        misconceptionTag: row.misconception_tag ?? null,
        lastActiveAt: row.last_active_at ?? null,
        updatedAt: row.updated_at ?? null,
      })
    : null;

  return {
    id: student.id,
    displayName: student.display_name,
    workingLevelBadge: formatWorkingLevelBadge(row?.current_level ?? student.working_level),
    status: isCompleted ? "idle" : (insight?.status ?? row?.ai_status ?? "idle"),
    currentLevel: row?.current_level ?? null,
    currentRealm: row?.current_strand ?? null,
    currentWeek: row?.current_week ?? null,
    currentLesson: row?.current_lesson ?? null,
    currentLessonTitle: row?.current_lesson_title ?? null,
    currentActivityLabel: row?.current_activity_label ?? null,
    currentQuestionText: row?.current_question_text ?? null,
    currentQuestionOptions: row?.current_question_options ?? [],
    currentStepLabel: row?.current_step_label ?? null,
    progressPercent: Math.max(0, Math.min(100, row?.progress_percent ?? 0)),
    progressLabel: row?.progress_label ?? "Waiting to start",
    lastActiveAt: row?.last_active_at ?? null,
    lastEventText: row?.last_event_text ?? "No live activity yet",
    latestSelectedAnswer: row?.latest_selected_answer ?? null,
    latestCorrectAnswer: row?.latest_correct_answer ?? null,
    latestAnswerCorrect: row?.latest_answer_correct ?? null,
    timeOnCurrentQuestion: row?.time_on_current_question ?? 0,
    attemptNumber: useCanonicalScore
      ? completedAttemptSummary?.attemptNumber ?? null
      : row?.attempt_number ?? completedAttemptSummary?.attemptNumber ?? null,
    questionsAnswered: displayedScore?.answered ?? null,
    correctCount: displayedScore?.correct ?? null,
    accuracyPercent: displayedScore?.accuracy ?? null,
    scoreSource: useCanonicalScore ? "canonical" : displayedScore ? "live" : null,
    assessmentUnmarked,
    currentLessonStatus: lessonPerformance?.completed ? "completed" : (row?.current_lesson_status ?? null),
    completedAt: row?.completed_at ?? null,
    lessonStartedAt: row?.lesson_started_at ?? null,
    aiIssue: isCompleted ? null : (insight?.issue ?? row?.ai_issue ?? null),
    aiLikelyGap: isCompleted ? null : (insight?.likelyGap ?? row?.ai_likely_gap ?? null),
    aiSuggestedAction: isCompleted ? null : (insight?.suggestedTeacherAction ?? row?.ai_suggested_action ?? null),
    skillTag: row?.skill_tag ?? null,
    misconceptionTag: row?.misconception_tag ?? null,
    learningState: insight?.learningState ?? null,
  };
}

function hasLiveTelemetry(card: LiveStudentCard) {
  return Boolean(
    card.lastActiveAt ||
    card.currentLesson ||
    card.currentActivityLabel ||
    card.currentQuestionText ||
    card.questionsAnswered ||
    card.correctCount ||
    card.progressPercent > 0
  );
}

const ACTIVE_NOW_WINDOW_MS = 120_000;

function isCardActiveNow(card: LiveStudentCard, now = Date.now()) {
  if (!card.lastActiveAt) return false;
  const lastActiveAt = new Date(card.lastActiveAt).getTime();
  return Number.isFinite(lastActiveAt) && now - lastActiveAt <= ACTIVE_NOW_WINDOW_MS;
}

function getDisplayStatusSubtext(card: LiveStudentCard, group: LiveCardDisplayGroup) {
  if (group === "waiting_to_start") return "Waiting To Start";
  if (card.currentLessonStatus === "completed") {
    const completedAt = card.completedAt ?? card.lastActiveAt;
    if (!completedAt) return "Completed";

    const completionTime = new Date(completedAt).getTime();
    const activityTime = card.lastActiveAt ? new Date(card.lastActiveAt).getTime() : completionTime;
    const hasNewerUnscoredActivity =
      Number.isFinite(completionTime) &&
      Number.isFinite(activityTime) &&
      activityTime - completionTime > 60_000;

    if (hasNewerUnscoredActivity && card.lastActiveAt) {
      const activityLabel = group === "live"
        ? "Active now"
        : `Active ${formatRelativeTime(card.lastActiveAt)}`;
      return `${activityLabel} · scored ${formatRelativeTime(completedAt)}`;
    }

    return `Scored ${formatRelativeTime(completedAt)}`;
  }
  if (group === "idle" && card.lastActiveAt) {
    return `Idle ${formatRelativeTime(card.lastActiveAt)}`;
  }
  if (group === "live" && card.lastActiveAt) {
    return "Active now";
  }
  return formatRelativeTime(card.lastActiveAt);
}

function isAssessmentInProgress(lessonTitle: string | null | undefined, stepLabel: string | null | undefined) {
  return /^(pre-test|post-test)$/i.test(lessonTitle ?? "") && /^question\s+\d+/i.test(stepLabel ?? "");
}

function getCardDisplayGroup(card: LiveStudentCard): LiveCardDisplayGroup {
  const hasTelemetry = hasLiveTelemetry(card);
  if (!hasTelemetry) return "waiting_to_start";
  if (!isCardActiveNow(card)) return "idle";
  if (card.status === "needs_support") return "needs_support";
  if (card.status === "check_in" || card.status === "on_track") return "live";
  return "live";
}

// Compact-row status: red struggling / amber needs attention / green on track /
// grey idle — finer than the group by splitting the "live" group on card.status.
function rowStatusMeta(card: LiveStudentCard, group: LiveCardDisplayGroup) {
  if (group === "needs_support") return { dot: "bg-rose-500", text: "text-rose-700", label: "Struggling" };
  if (group === "live") return { dot: "bg-emerald-500", text: "text-emerald-700", label: "Active now" };
  if (card.currentLessonStatus === "completed") return { dot: "bg-slate-300", text: "text-slate-500", label: "Completed" };
  if (group === "idle") return { dot: "bg-slate-400", text: "text-slate-500", label: "Idle" };
  if (group === "waiting_to_start") return { dot: "bg-slate-300", text: "text-slate-400", label: "Not started" };
  if (card.status === "check_in") return { dot: "bg-amber-500", text: "text-amber-700", label: "Needs attention" };
  return { dot: "bg-emerald-500", text: "text-emerald-700", label: "Active now" };
}

// Live Class tiles: each count doubles as a filter for the table.
const LIVE_TILES: Array<{ id: LiveCardDisplayGroup; label: string }> = [
  { id: "live", label: "Active now" },
  { id: "needs_support", label: "Need help" },
  { id: "idle", label: "Idle" },
  { id: "waiting_to_start", label: "Not started" },
];

// Same names and accents as the realm pills on the Students tab.
const LIVE_REALM_TAGS: Record<string, { label: string; color: string }> = {
  number: { label: "Number", color: "#0E9C93" },
  measurement: { label: "Measurement", color: "#C2892E" },
  space: { label: "Space", color: "#5B6EE6" },
  statistics: { label: "Statistics", color: "#C2557A" },
  pattern: { label: "Algebra", color: "#7C3AED" },
  chance: { label: "Probability", color: "#0891B2" },
};

function liveRealmTag(realm?: string | null) {
  const normalized = normalizeAttemptRealm(realm);
  if (!normalized) return null;
  return LIVE_REALM_TAGS[normalized] ?? { label: formatRealmName(normalized), color: "#5A5E63" };
}

function liveLevelLabel(badge?: string | null) {
  if (!badge) return "—";
  if (badge === "GROUND") return "Ground";
  const match = /^LVL\s+(\d+)$/.exec(badge);
  return match ? `Level ${match[1]}` : badge;
}

function describeLiveActivity(card: LiveStudentCard, notStarted: boolean, activeNow: boolean): { title: string; detail: string | null } {
  if (notStarted) return { title: "Not started today", detail: null };
  const assessment = /^(pre-test|post-test)$/i.exec(card.currentLessonTitle ?? "");
  if (assessment) {
    const title = assessment[1].toLowerCase().startsWith("pre") ? "Pre-test" : "Post-test";
    const step = card.currentStepLabel?.replace(/^Question\s+/i, "Q") ?? null;
    return { title, detail: step ?? (card.attemptNumber ? `Attempt ${card.attemptNumber}` : null) };
  }
  if (!card.currentLesson && !card.currentActivityLabel) {
    return card.lastActiveAt ? { title: "App open", detail: "Activity unavailable" } : { title: "—", detail: null };
  }
  const tag = card.currentLesson ? card.currentLesson.replace(/^.*-/, "").toUpperCase() : null;
  const lesson = tag && /^L(\d+)$/.exec(tag);
  const title = lesson ? `Lesson ${lesson[1]}` : card.currentLessonTitle ?? tag ?? card.currentActivityLabel ?? "—";
  const detail = activeNow && card.currentStepLabel ? card.currentStepLabel : card.attemptNumber ? `Attempt ${card.attemptNumber}` : null;
  return { title, detail };
}

function shortTimeAgo(value?: string | null, now = Date.now()) {
  if (!value) return "—";
  const minutes = Math.max(0, Math.round((now - new Date(value).getTime()) / 60000));
  if (minutes < 60) return `${Math.max(1, minutes)}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function statusFilterLabel(filter: LiveStatusFilter) {
  switch (filter) {
    case "live":
      return "Active Now";
    case "needs_support":
      return "Needs Support";
    case "idle":
      return "Idle";
    case "waiting_to_start":
      return "Waiting To Start";
    default:
      return "Live View";
  }
}

export default function LiveClassPanel({
  selectedClass,
  students,
  progressRows,
  active = true,
}: {
  active?: boolean;
  selectedClass: ClassRow | null;
  students: StudentRow[];
  progressRows: CanonicalProgressRow[];
}) {
  const [rows, setRows] = useState<LiveStudentActivityRow[]>([]);
  const [events, setEvents] = useState<LiveActivityEventRow[]>([]);
  const [completedAttempts, setCompletedAttempts] = useState<CompletedActivityAttemptRow[]>([]);
  const [dailyActivity, setDailyActivity] = useState<DailyClassActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<LiveStatusFilter>("all");
  const [spotlightMode, setSpotlightMode] = useState(false);
  const [activeOnly, setActiveOnly] = useState(false);
  const [sort, setSort] = useState<LiveSort>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedStudentEvents, setSelectedStudentEvents] = useState<{
    classId: string;
    studentId: string;
    rows: LiveStudentEventRow[];
  } | null>(null);
  const studentIdsKey = students.map((student) => student.id).sort().join(",");

  // Scoped to this mounted class; never persisted or shared between dashboards.
  const activeRef = useRef(active);
  const resumeRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    activeRef.current = active;
    if (active) resumeRef.current?.();
  }, [active]);

  useEffect(() => {
    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    const studentIds = studentIdsKey ? studentIdsKey.split(",") : [];

    async function ensureLiveSession() {
      if (!selectedClass?.id) return;
      const { data: existing } = await supabase
        .from("live_class_sessions")
        .select("id")
        .eq("class_id", selectedClass.id)
        .eq("status", "active")
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existing?.id) return;
      await supabase.from("live_class_sessions").insert({
        class_id: selectedClass.id,
        status: "active",
      });
    }

    const eventReader = createLiveClassEventReader(supabase, {
      compact: true,
      classId: selectedClass?.id ?? "",
      studentIds,
      eventTypes: [
        "activity_started", "lesson_started", "quiz_started", "question_loaded",
        "answer_correct", "answer_incorrect", "hint_used", "lesson_completed",
        "quiz_completed", "idle_detected",
      ],
    });
    let connectedBefore = false;
    let streamReady = false;
    let reconcileOnVisible = false;

    async function loadEvents() {
      if (cancelled || !activeRef.current || document.visibilityState !== "visible" || !selectedClass?.id || !studentIds.length) return;
      const result = await eventReader.read();
      if (result.error) console.warn("[LiveClassPanel] Failed to load live activity events", result.error);
      else if (!cancelled) setEvents((result.data ?? []) as LiveActivityEventRow[]);
    }

    async function loadRows() {
      if (cancelled || !activeRef.current || document.visibilityState !== "visible") return;
      if (!selectedClass?.id) {
        if (!cancelled) {
          setRows([]);
          setEvents([]);
          setCompletedAttempts([]);
          setDailyActivity([]);
          setLoading(false);
        }
        return;
      }
      // Note: don't flip `loading` on refreshes — only the initial load shows the
      // spinner, so periodic polls update in place without flashing the panel.
      const reads = [
        Promise.resolve(supabase
          .from("live_student_activity")
          .select("*")
          .eq("class_id", selectedClass.id)
          .order("last_active_at", { ascending: false })),
        fetchLiveClassAttempts(supabase, "student_lesson_attempts", studentIds, () => !cancelled),
        fetchLiveClassAttempts(supabase, "student_weekly_quiz_attempts", studentIds, () => !cancelled),
        fetchLiveClassAttempts(supabase, "student_realm_assessments", studentIds, () => !cancelled),
        Promise.resolve(supabase.rpc("get_live_class_activity_today", { p_class_id: selectedClass.id })),
      ] as const;
      let results;
      try {
        results = await Promise.all(reads);
      } catch (error) {
        // Keep the refresh scheduler occupied until every started read settles.
        // A rejected transport must not let the next refresh overlap its siblings.
        await Promise.allSettled(reads);
        throw error;
      }
      const [activityResult, lessonAttemptResult, quizAttemptResult, assessmentResult, dailyActivityResult] = results;
      const { data, error } = activityResult;
      const { data: lessonAttemptData, error: lessonAttemptError } = lessonAttemptResult;
      const { data: quizAttemptData, error: quizAttemptError } = quizAttemptResult;
      const { data: assessmentData, error: assessmentError } = assessmentResult;
      const { data: dailyActivityData, error: dailyActivityError } = dailyActivityResult;
      if (error) {
        console.warn("[LiveClassPanel] Failed to load live student activity", error);
      }
      if (lessonAttemptError) {
        console.warn("[LiveClassPanel] Failed to load completed lesson attempts", lessonAttemptError);
      }
      if (quizAttemptError) {
        console.warn("[LiveClassPanel] Failed to load completed quiz attempts", quizAttemptError);
      }
      if (assessmentError) {
        console.warn("[LiveClassPanel] Failed to load completed assessments", assessmentError);
      }
      if (dailyActivityError) {
        console.warn("[LiveClassPanel] Failed to load today's class activity", dailyActivityError);
      }
      if (!cancelled) {
        if (!error) setRows((data ?? []) as LiveStudentActivityRow[]);
        if (!lessonAttemptError && !quizAttemptError && !assessmentError) setCompletedAttempts([
          ...((lessonAttemptData ?? []) as Omit<CompletedActivityAttemptRow, "activity_type">[]).map((attempt) => ({
            ...attempt,
            activity_type: "lesson" as const,
          })),
          ...((quizAttemptData ?? []) as Omit<CompletedActivityAttemptRow, "activity_type" | "completed" | "lesson" | "lesson_id">[]).map((attempt) => ({
            ...attempt,
            completed: true,
            lesson: null,
            lesson_id: null,
            activity_type: "quiz" as const,
          })),
          ...((assessmentData ?? []) as Array<{
            student_id: string;
            realm_id: string;
            working_level: string;
            assessment_type: "pretest" | "posttest";
            correct_count: number;
            total_questions: number;
            score_percent: number;
            completed_at: string;
          }>).map((attempt) => ({
            student_id: attempt.student_id,
            realm_id: attempt.realm_id,
            working_level: attempt.working_level,
            week: null,
            lesson: null,
            lesson_id: null,
            quiz_id: null,
            attempt_no: 1,
            correct_count: attempt.correct_count,
            total_questions: attempt.total_questions,
            accuracy_percent: attempt.score_percent,
            completed: true,
            completed_at: attempt.completed_at,
            activity_type: attempt.assessment_type,
          })),
        ]);
        if (!dailyActivityError) setDailyActivity((dailyActivityData ?? []) as DailyClassActivityRow[]);
        setLoading(false);
      }
    }

    const refresh = createCoalescedRefresh(loadRows, (error) => {
      console.warn("[LiveClassPanel] Refresh failed", error);
    });
    const eventRefresh = createCoalescedRefresh(loadEvents, (error) => {
      console.warn("[LiveClassPanel] Event refresh failed", error);
    }, 30_000);
    let sessionChecked = false;
    const refreshWhenVisible = () => {
      if (activeRef.current && document.visibilityState === "visible") {
        if (!sessionChecked) { sessionChecked = true; void ensureLiveSession(); }
        const immediate = reconcileOnVisible;
        reconcileOnVisible = false;
        refresh.request({ immediate });
        eventRefresh.request({ immediate });
      }
    };
    resumeRef.current = () => {
      reconcileOnVisible = true;
      refreshWhenVisible();
    };
    refreshWhenVisible();
    intervalId = setInterval(refreshWhenVisible, 30000);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    channel = supabase
      .channel(`live-class-${selectedClass?.id ?? "none"}`, { config: { private: true } })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "live_student_activity", filter: `class_id=eq.${selectedClass?.id}` },
        refreshWhenVisible,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "live_activity_events", filter: `class_id=eq.${selectedClass?.id}` },
        (payload) => {
          if (payload.eventType !== "INSERT") eventReader.invalidate();
          else eventReader.inserted(payload.new.created_at);
          refreshWhenVisible();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "student_lesson_attempts", filter: `class_id=eq.${selectedClass?.id}` },
        refreshWhenVisible,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "student_weekly_quiz_attempts", filter: `class_id=eq.${selectedClass?.id}` },
        refreshWhenVisible,
      )
      .on("system", {}, (payload) => {
        if (cancelled || payload.extension !== "postgres_changes") return;
        if (payload.status !== "ok") { streamReady = false; return; }
        if (streamReady) return;
        streamReady = true;
        // SUBSCRIBED can precede database-stream readiness. Reconcile saved
        // activity from that gap, including commits older than our cursor.
        eventReader.invalidate();
        reconcileOnVisible = true;
        refreshWhenVisible();
      })
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") streamReady = false;
        if (status === "SUBSCRIBED") {
          if (connectedBefore && !streamReady) eventReader.invalidate();
          connectedBefore = true;
          refreshWhenVisible();
        }
      });
    return () => {
      cancelled = true;
      resumeRef.current = null;
      refresh.dispose();
      eventRefresh.dispose();
      eventReader.dispose();
      if (intervalId) clearInterval(intervalId);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [selectedClass?.id, studentIdsKey]);

  useEffect(() => {
    let cancelled = false;
    const selectedClassId = selectedClass?.id ?? null;
    if (!active || !selectedClassId || !selectedStudentId) {
      return;
    }

    async function loadStudentEvents() {
      if (cancelled || document.visibilityState === "hidden") return;
      const { data, error } = await fetchLiveClassEvents(supabase, {
        classId: selectedClassId!,
        studentIds: [selectedStudentId!],
        newestFirst: true,
        limit: 15,
      });
      if (error) {
        console.warn("[LiveClassPanel] Failed to load student timeline", error);
        return;
      }
      if (!cancelled) {
        setSelectedStudentEvents({
          classId: selectedClassId!,
          studentId: selectedStudentId!,
          rows: (data ?? []) as LiveStudentEventRow[],
        });
      }
    }

    const refresh = createCoalescedRefresh(loadStudentEvents, (error) => {
      console.warn("[LiveClassPanel] Student timeline refresh failed", error);
    });
    const poll = () => {
      if (document.visibilityState !== "hidden") refresh.request();
    };
    const resume = () => {
      if (document.visibilityState !== "hidden") refresh.request({ immediate: true });
    };
    poll();
    const intervalId = setInterval(poll, 30000);
    document.addEventListener("visibilitychange", resume);
    return () => {
      cancelled = true;
      refresh.dispose();
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [active, selectedClass?.id, selectedStudentId]);

  const cards = useMemo(() => {
    const rowMap = new Map(rows.map((row) => [row.student_id, row]));
    const dailyActivityMap = new Map(dailyActivity.map((row) => [row.student_id, row]));
    const eventMap = new Map<string, LiveActivityEventRow[]>();
    events.forEach((event) => {
      const current = eventMap.get(event.student_id);
      if (current) current.push(event);
      else eventMap.set(event.student_id, [event]);
    });
    return students.map((student) => {
      const studentEvents = eventMap.get(student.id) ?? [];
      const resolvedRow = resolveCurrentActivityRow(
        student,
        rowMap.get(student.id),
        studentEvents,
        completedAttempts,
        dailyActivityMap.get(student.id),
      );
      const row = alignCompletedActivityWithCanonicalProgress(student, resolvedRow, progressRows);
      const lessonPerformance = buildCurrentLessonPerformance(row, studentEvents);
      const completedAttemptSummary = buildCompletedActivityAttemptSummary(row, completedAttempts);
      return toLiveCard(student, row, lessonPerformance, completedAttemptSummary);
    });
  }, [completedAttempts, dailyActivity, events, progressRows, rows, students]);

  const filteredCards = useMemo(() => {
    let base = filter === "all"
      ? cards
      : filter === "live"
        ? cards.filter((card) => isCardActiveNow(card))
        : cards.filter((card) => getCardDisplayGroup(card) === filter);
    if (activeOnly) {
      // Hide idle / not-yet-started students during a live rotation.
      base = base.filter((card) => {
        return isCardActiveNow(card);
      });
    }
    const sorted = [...base].sort((left, right) => {
      if (sort) return compareLiveCards(left, right, sort);
      const leftGroup = getCardDisplayGroup(left);
      const rightGroup = getCardDisplayGroup(right);
      const statusGap = STATUS_PRIORITY[leftGroup] - STATUS_PRIORITY[rightGroup];
      if (statusGap !== 0) return statusGap;
      // Within a group, surface lower accuracy first (needs attention), then recency.
      const leftAcc = (left.questionsAnswered ?? 0) > 0 ? (left.accuracyPercent ?? 100) : 200;
      const rightAcc = (right.questionsAnswered ?? 0) > 0 ? (right.accuracyPercent ?? 100) : 200;
      if (leftAcc !== rightAcc) return leftAcc - rightAcc;
      const leftTime = left.lastActiveAt ? new Date(left.lastActiveAt).getTime() : 0;
      const rightTime = right.lastActiveAt ? new Date(right.lastActiveAt).getTime() : 0;
      return rightTime - leftTime;
    });
    return spotlightMode ? sorted.slice(0, 6) : sorted;
  }, [cards, filter, spotlightMode, activeOnly, sort]);

  function updateSort(key: LiveSortKey) {
    const descendingFirst: LiveSortKey[] = ["score", "percentage", "lastActive"];
    setSort((current) => {
      if (current?.key === key) {
        return { key, direction: current.direction === "asc" ? "desc" : "asc" };
      }
      return { key, direction: descendingFirst.includes(key) ? "desc" : "asc" };
    });
  }

  const selectedStudent = useMemo<LiveStudentDrawerData | null>(
    () => filteredCards.concat(cards).find((card) => card.id === selectedStudentId) ?? null,
    [cards, filteredCards, selectedStudentId]
  );

  const statusCounts = useMemo(() => {
    return cards.reduce(
      (acc, card) => {
        acc[getCardDisplayGroup(card)] += 1;
        return acc;
      },
      {
        live: 0,
        needs_support: 0,
        idle: 0,
        waiting_to_start: 0,
      } as Record<LiveCardDisplayGroup, number>
    );
  }, [cards]);

  const activeStudentCount = cards.filter((card) => isCardActiveNow(card)).length;
  // Students who did any work today (today-scoped RPC feed).
  const activeTodayIds = useMemo(
    () => new Set(dailyActivity.map((activity) => activity.student_id)),
    [dailyActivity]
  );
  const activeTodayCount = cards.filter((card) => activeTodayIds.has(card.id)).length;
  // Accuracy scoped to today's workers, so the number reflects the live picture.
  const classAccuracy = useMemo(() => {
    return aggregateLearningScores(
      cards
        .filter((card) => activeTodayIds.has(card.id))
        .map((card) => ({
          correct: card.correctCount ?? 0,
          total: card.questionsAnswered ?? 0,
        })),
    )?.accuracy ?? null;
  }, [cards, activeTodayIds]);

  const isDrawerOpen = Boolean(selectedStudent);

  return (
    <>
      <section className="grid gap-4" data-live-class>
        {/* Tiles: the class counts, and tapping one filters the table */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {LIVE_TILES.map((tile) => {
            const value = tile.id === "live"
              ? activeStudentCount
              : statusCounts[tile.id];
            const on = filter === tile.id;
            const alert = tile.id === "needs_support" && value > 0;
            return (
              <button
                key={tile.id}
                type="button"
                aria-pressed={on}
                aria-label={tile.id === "live" ? `${value} active now` : `${value} ${tile.label.toLowerCase()}`}
                onClick={() => setFilter((current) => (current === tile.id ? "all" : tile.id))}
                className={[
                  "rounded-2xl border bg-white px-5 py-4 text-left transition hover:border-[#121314]",
                  on ? "border-[#121314] ring-2 ring-[#121314]" : alert ? "border-[#F3B7C0] bg-[#FFF5F6]" : "border-[#E3E5E0]",
                ].join(" ")}
              >
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#8F948C]">{tile.label}</p>
                <p className={`mt-1 font-display text-4xl font-black leading-none tabular-nums ${tile.id === "live" && value > 0 ? "text-[#3D6600]" : alert ? "text-[#C8102E]" : "text-[#121314]"}`}>{value}</p>
                <p className="mt-2 text-[11px] font-semibold text-[#8F948C]">{on ? "Showing only these · tap to clear" : "Tap to show"}</p>
              </button>
            );
          })}
          <div className="rounded-2xl border border-[#E3E5E0] bg-white px-5 py-4">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#8F948C]">Accuracy today</p>
            <p className="mt-1 font-display text-4xl font-black leading-none tabular-nums text-[#121314]">{formatPercentage(classAccuracy, "—", 0)}</p>
            <p className="mt-2 text-[11px] font-semibold text-[#8F948C]">{activeTodayCount} active today</p>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E3E5E0] bg-white px-4 py-2.5">
          <p className="mr-auto text-sm font-bold text-[#121314]">
            {filter === "all" ? `All ${cards.length} students` : `${statusFilterLabel(filter)} · ${filteredCards.length}`}
            {!sort ? <span className="ml-2 text-xs font-semibold text-[#8F948C]">Need help shows first</span> : null}
          </p>
          <button
            type="button"
            aria-pressed={activeOnly}
            onClick={() => setActiveOnly((value) => !value)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-bold transition ${activeOnly ? "border-[#121314] bg-[#121314] text-white" : "border-[#D9DBD4] text-[#121314] hover:border-[#121314]"}`}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />Active only
          </button>
          <button
            type="button"
            aria-pressed={spotlightMode}
            onClick={() => setSpotlightMode((value) => !value)}
            title="Show the six students who most need attention"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-bold transition ${spotlightMode ? "border-[#121314] bg-[#121314] text-white" : "border-[#D9DBD4] text-[#121314] hover:border-[#121314]"}`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />Spotlight
          </button>
          <FullscreenToggle inline className="inline-flex items-center gap-1.5 rounded-full bg-[#121314] px-3.5 py-1.5 text-sm font-bold text-white transition hover:bg-black" />
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#E3E5E0] bg-white p-8 text-center text-sm font-semibold text-[#5A5E63]">
            Loading live class activity…
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="rounded-2xl border border-[#E3E5E0] bg-white p-8 text-center text-sm text-[#5A5E63]">
            No students match the current filter yet.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#E3E5E0] bg-white">
            {/* Column headers */}
            <div className="grid grid-cols-[1.6fr_1fr_0.9fr_1.2fr_1fr_0.6fr] items-center gap-4 border-b border-[#E3E5E0] bg-[#FAFBF8] px-5 py-2 text-[10px] font-black uppercase tracking-[0.16em]">
              <SortHeader sortKey="student" sort={sort} onSort={updateSort}>Student</SortHeader>
              <SortHeader sortKey="realm" sort={sort} onSort={updateSort}>Realm</SortHeader>
              <SortHeader sortKey="level" sort={sort} onSort={updateSort}>Level · Week</SortHeader>
              <SortHeader sortKey="lesson" sort={sort} onSort={updateSort}>Doing now</SortHeader>
              <SortHeader sortKey="percentage" sort={sort} onSort={updateSort}>Score</SortHeader>
              <SortHeader sortKey="lastActive" sort={sort} onSort={updateSort} align="right">Last active</SortHeader>
            </div>
            {filteredCards.map((card) => {
              const displayGroup = getCardDisplayGroup(card);
              const meta = rowStatusMeta(card, displayGroup);
              const answered = Math.max(0, card.questionsAnswered ?? 0);
              const correct = Math.max(0, card.correctCount ?? 0);
              const accuracy = calculateAccuracy(correct, answered);
              const notStarted = displayGroup === "waiting_to_start";
              const needsHelp = displayGroup === "needs_support";
              const activeNow = isCardActiveNow(card);
              const realm = liveRealmTag(card.currentRealm);
              const doing = describeLiveActivity(card, notStarted, activeNow);
              const tone = accuracy == null ? "#C9CCC6" : accuracy >= 70 ? "#5FAE00" : accuracy >= 50 ? "#D08A00" : "#C8102E";
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setSelectedStudentId(card.id)}
                  className={`relative grid w-full grid-cols-[1.6fr_1fr_0.9fr_1.2fr_1fr_0.6fr] items-center gap-4 border-t border-[#F1F2EE] px-5 py-3 text-left transition first:border-t-0 ${needsHelp ? "bg-[#FFF5F6] hover:bg-[#FFECEF]" : "hover:bg-[#FAFBF8]"}`}
                  title="Open student detail"
                >
                  {needsHelp ? <span className="absolute inset-y-0 left-0 w-1 bg-[#C8102E]" aria-hidden="true" /> : null}
                  {/* status dot + name */}
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="relative flex h-2.5 w-2.5 shrink-0" aria-label={meta.label} title={meta.label}>
                      {activeNow || needsHelp ? <span className={`absolute inset-0 animate-ping rounded-full opacity-60 ${meta.dot}`} /> : null}
                      <span className={`relative h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                    </span>
                    <div className="min-w-0">
                      <p className={`truncate text-sm font-black ${notStarted ? "text-[#A3A7A1]" : "text-[#121314]"}`}>{card.displayName}</p>
                      {needsHelp && card.aiIssue ? <p className="truncate text-xs font-bold text-[#C8102E]">{card.aiIssue}</p> : null}
                    </div>
                  </div>
                  {realm ? (
                    <span
                      className="inline-flex w-fit max-w-full items-center gap-1.5 truncate rounded-full px-2.5 py-1 text-xs font-bold"
                      style={{ background: `${realm.color}14`, color: realm.color }}
                      title={formatRealmName(card.currentRealm)}
                      aria-label={`Realm: ${formatRealmName(card.currentRealm)}`}
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: realm.color }} />{realm.label}
                    </span>
                  ) : <span className="text-[#C9CCC6]">—</span>}
                  <span className="text-sm font-semibold text-[#3F4246]">
                    {liveLevelLabel(card.workingLevelBadge)}
                    {card.currentWeek ? <span className="text-[#8F948C]"> · Week {card.currentWeek}</span> : null}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#121314]">{doing.title}</p>
                    {doing.detail ? <p className="truncate text-xs font-semibold text-[#8F948C]">{doing.detail}</p> : null}
                  </div>
                  {/* score + accuracy */}
                  {card.assessmentUnmarked ? (
                    <span className="text-xs font-semibold text-[#8F948C]">Marked at end</span>
                  ) : answered > 0 && accuracy != null ? (
                    <div className="w-28" aria-label={`Current score ${correct}/${answered}, Current accuracy ${formatAccuracy(correct, answered, "—", 0)}`}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-black tabular-nums text-[#121314]">{correct}/{answered}</span>
                        <span className="text-xs font-black tabular-nums" style={{ color: tone }}>{formatAccuracy(correct, answered, "—", 0)}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#EDEEE9]">
                        <div className="h-full rounded-full" style={{ width: `${Math.max(accuracy, 3)}%`, background: tone }} />
                      </div>
                    </div>
                  ) : <span className="text-[#C9CCC6]">—</span>}
                  {/* last active */}
                  <span className={`text-right text-xs font-bold ${activeNow ? "text-[#3D6600]" : "text-[#8F948C]"}`} title={getDisplayStatusSubtext(card, displayGroup)}>
                    {activeNow ? "Now" : shortTimeAgo(card.lastActiveAt)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <LiveStudentDrawer
        open={isDrawerOpen}
        onClose={() => setSelectedStudentId(null)}
        student={selectedStudent}
        events={isDrawerOpen && selectedStudentEvents?.classId === selectedClass?.id
          && selectedStudentEvents?.studentId === selectedStudentId ? selectedStudentEvents.rows : []}
      />
    </>
  );
}
