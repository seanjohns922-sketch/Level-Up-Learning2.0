"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useInBrowser } from "@/lib/use-in-browser";
import { taskNeedsPagePrompt } from "@/lib/task-prompt";
import { quizLineLabelled } from "@/lib/number-line-scale";
import Number7AccessGate from "@/components/lesson/Number7AccessGate";
import { measurement7Quiz } from "@/data/activities/year7Measurement/questions";
import { number7Quiz } from "@/data/activities/year7Number/questions";
import { withMinusSigns } from "@/lib/level7-text";
import { newLevel7QuizAttempt } from "@/lib/level7-quiz";
import { cavernWeekHref } from "@/lib/world3d/shattered-realms";
import { LEVEL7_LIVE, level7LiveHref } from "@/lib/level7-release";
import { level8SessionHref } from "@/lib/level8-release";
import Image from "next/image";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { ACTIVE_STUDENT_KEY, isPlacementComplete, readProgress, updateProgress } from "@/data/progress";
import { restoreStudentStateFromServer, saveRealmLessonAttempt, saveNumberWeeklyQuizAttempt } from "@/lib/student-progress-sync";
import { getProgramForYear } from "@/data/programs";
import { getCurriculumPlan } from "@/data/programs/genres";
import { getYear6WeeklyQuiz, type Year6WeeklyQuizQuestion } from "@/data/quizzes/year6";
import { DEMO_MODE } from "@/data/config";
import { useDemoPreviewMode } from "@/lib/demo-mode";
import PostTestTransition from "@/components/PostTestTransition";
import { ActiveLearningTracker } from "@/components/student/ActiveLearningTracker";
import {
  buildQuizActivityPool,
  generateQuestionForLevelLessonActivity,
  getLevelForLesson,
  type MultipleChoiceQuestion as Year2MultipleChoiceQuestion,
  type PlaceValueBuilderQuestion as Year2PlaceValueBuilderQuestion,
  type PartitionExpandQuestion as Year2PartitionExpandQuestion,
  type TypedResponseQuestion as Year2TypedResponseQuestion,
  type Year2PolicyViolation,
  type Year2QuestionData,
} from "@/data/activities/year2/lessonEngine";
import QuizAnswerLock from "@/components/quiz/QuizAnswerLock";
import { reportedOrTapped } from "@/lib/tapped-choice";
import { getQuestionCorrectAnswer } from "@/lib/lesson-answer";
import WeeklyQuizLessonActivity from "@/components/quiz/WeeklyQuizLessonActivity";
import { TaskRenderer } from "@/components/TaskRenderer";
import { NewLookScope } from "@/lib/level1-look";
import NumberLineTap from "@/components/NumberLineTap";
import NumberLineJump from "@/components/NumberLineJump";
import NumberChartFill from "@/components/NumberChartFill";
import MoneyMakeAmount from "@/components/week7/MoneyMakeAmount";
import MoneyChange from "@/components/week7/MoneyChange";
import MoneyEnough from "@/components/week7/MoneyEnough";
import { MathFormattedText } from "@/components/FractionText";
import { REALM_QUIZ_THEMES, RealmWeeklyQuizChrome } from "@/components/quiz/RealmWeeklyQuizChrome";
import { QUIZ_BUTTON, QuizRuneProgress } from "@/components/quiz/QuizUi";
import { FitToScreen } from "@/components/FitToScreen";
import { getWeeklyQuizTheme } from "@/lib/weekly-quiz-theme";
import MistakeReviewPanel, { type MistakeReviewItem } from "@/components/review/MistakeReviewPanel";
import { joinLines, showMeWhyForQuizVisual, showMeWhyReview, type QuizVisual } from "@/lib/show-me-why";
import { showMeWhyNumberQuiz } from "@/lib/show-me-why-level2-3";
import { showMeWhyRealmReview } from "@/lib/show-me-why-realms";
import { clearIdleLiveEventTimer, scheduleIdleLiveEvent, trackLiveLearningEvent } from "@/lib/live-class-client";
import {
  buildLessonCompletionActivityKey,
  clearCompletionId,
  clearLessonSession,
  getOrCreateCompletionId,
  getOrCreateLessonSessionId,
} from "@/lib/resume-state";
import { formatStudentLevelLabel } from "@/lib/studentLevelLabel";
import { prepareSpeechText, speak, useAutoReadSetting, useSpeakState, useSpeechInteractionReady } from "@/lib/speak";
import { Volume2, Sparkles, Zap, Check, Gem, Square, ArrowRight } from "lucide-react";
import { getSkillCoaching, resolveCoachingKey } from "@/lib/skill-coaching";
import { level7QuizCoachTip } from "@/lib/level7-coach-tips";
import { isFinalProgramWeek } from "@/lib/program-weeks";
import { buildPostTestRoute } from "@/lib/assessment-routes";
import { practiceTaskReview, recordReviewAnswer, reviewAnswerText } from "@/lib/practice-task-answer";
import { recordFirstQuizAnswer, recordQuizInteraction, type QuizActivityResult } from "@/lib/quiz-first-answer";
import type { TeacherAttemptQuestion } from "@/lib/teacher-insights";
import { buildAssessmentQuestionSnapshots, type ReplayQuestionSource } from "@/lib/assessment-replay";
import {
  additiveAnswerMatchesTarget,
  expectedPartitionTarget,
} from "@/lib/math-answer-equivalence";
import { typedQuizAnswerCorrect } from "@/lib/typed-answers";
import {
  assertWeeklyQuizQuestionCount,
  drawLessonsWithoutRepeats,
  WEEKLY_QUIZ_QUESTIONS_PER_LESSON,
} from "@/lib/weekly-quiz-contract";
import { ClickableDotGrid, ClickableDotRows } from "@/components/ClickableDots";
import { StaticDotGrid, StaticDotRow, StaticDotRows } from "@/components/StaticDots";
import {
  getWeekProgress as getPersistedWeekProgress,
  getRecommendedAssignedWeek,
  isWeekPlayable,
  markLessonComplete as persistProgramLessonComplete,
  markQuizComplete as persistProgramQuizComplete,
  readProgramStore as readPersistedProgramStore,
} from "@/lib/program-progress";
import {
  getWeeklyQuizConfig,
} from "@/app/config/lesson-config";
import { getWorld3DReturnPathForQuiz } from "@/lib/world3d/return-context";
import type { Lesson, WeekPlan } from "@/data/programs/year1";
import type { LessonActivity } from "@/data/programs/types";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { level1Answer } from "@/lib/level1-answer";
import { patternTokensFromRowLabel, type Year1PatternToken } from "@/data/activities/year1/practice-task";
import { buildYear1Week11PatternQuizItems } from "@/data/quizzes/year1Week11Patterns";
import { buildYear1NumberNexusWeeklyQuiz } from "@/data/quizzes/year1NumberNexus";
import { YEAR2_NUMBER_QUIZ_WEEKS, buildYear2NumberNexusWeeklyQuiz } from "@/data/quizzes/year2NumberNexus";
import { buildYear3NumberNexusWeeklyQuiz } from "@/data/quizzes/year3NumberNexus";
import { buildYear4NumberNexusWeeklyQuiz } from "@/data/quizzes/year4NumberNexus";
import { buildYear5NumberNexusWeeklyQuiz } from "@/data/quizzes/year5NumberNexus";
import { buildPrepNumberNexusWeeklyQuiz, type PrepNumberNexusQuizVisual } from "@/data/quizzes/prepNumberNexus";
import GroundNumberNexusQuizVisual from "@/components/quiz/GroundNumberNexusQuizVisual";
import GroundNumberQuizHandsOn from "@/components/quiz/GroundNumberQuizHandsOn";
import { groundQuizHandsOn, groundQuizOwnsAnswer, groundQuizPodium } from "@/lib/ground-hands-on";
import Level1NumberQuizHandsOn from "@/components/quiz/Level1NumberQuizHandsOn";
import { level1QuizHandsOn } from "@/lib/level1-hands-on";
import type { Year1NumberNexusQuizQuestion } from "@/data/quizzes/year1NumberNexus";
import Level2NumberQuizHandsOn from "@/components/quiz/Level2NumberQuizHandsOn";
import { MoneyArt } from "@/components/level3/hands-on/MoneyCount";
import { quizMoneyValues } from "@/lib/level2-hands-on";
import type { Year2NumberNexusQuizQuestion } from "@/data/quizzes/year2NumberNexus";
import type { PrepNumberNexusQuizQuestion } from "@/data/quizzes/prepNumberNexus";
import { RepeatingPatternStrip } from "@/components/number-nexus/RepeatingPatternVisual";
import { buildMeasurelandsWeek1QuizTasks } from "@/data/activities/prepMeasurelands/week1Quiz";
import { buildY1MeasurelandsWeek1QuizTasks } from "@/data/activities/year1Measurelands/week1Quiz";
import { buildY1MeasurelandsWeek2QuizTasks } from "@/data/activities/year1Measurelands/week2Quiz";
import { buildY1MeasurelandsWeek3QuizTasks } from "@/data/activities/year1Measurelands/week3Quiz";
import { buildY1MeasurelandsWeek4QuizTasks } from "@/data/activities/year1Measurelands/week4Quiz";
import { buildY1MeasurelandsWeek5QuizTasks } from "@/data/activities/year1Measurelands/week5Quiz";
import { buildY1MeasurelandsWeek6QuizTasks } from "@/data/activities/year1Measurelands/week6Quiz";
import { buildY2MeasurelandsWeek1QuizTasks } from "@/data/activities/year2Measurelands/week1Quiz";
import { buildY2MeasurelandsWeek2QuizTasks } from "@/data/activities/year2Measurelands/week2Quiz";
import { buildY2MeasurelandsWeek3QuizTasks } from "@/data/activities/year2Measurelands/week3Quiz";
import { buildY2MeasurelandsWeek4QuizTasks } from "@/data/activities/year2Measurelands/week4Quiz";
import { buildY2MeasurelandsWeek5QuizTasks } from "@/data/activities/year2Measurelands/week5Quiz";
import { buildY2MeasurelandsWeek6QuizTasks } from "@/data/activities/year2Measurelands/week6Quiz";
import { buildY2MeasurelandsWeek7QuizTasks } from "@/data/activities/year2Measurelands/week7Quiz";
import { y4WeekWithoutRepeats } from "@/data/activities/year4Measurelands/quizRepeats";
import { buildY4MeasurelandsWeek1Lesson1QuizTasks } from "@/data/activities/year4Measurelands/week1Lesson1";
import { buildY4MeasurelandsWeek1Lesson2QuizTasks } from "@/data/activities/year4Measurelands/week1Lesson2";
import { buildY4MeasurelandsWeek1Lesson3QuizTasks } from "@/data/activities/year4Measurelands/week1Lesson3";
import { buildY4MeasurelandsWeek2Lesson1QuizTasks } from "@/data/activities/year4Measurelands/week2Lesson1";
import { buildY4MeasurelandsWeek2Lesson2QuizTasks } from "@/data/activities/year4Measurelands/week2Lesson2";
import { buildY4MeasurelandsWeek2Lesson3QuizTasks } from "@/data/activities/year4Measurelands/week2Lesson3";
import { buildY4MeasurelandsWeek3Lesson1QuizTasks } from "@/data/activities/year4Measurelands/week3Lesson1";
import { buildY4MeasurelandsWeek3Lesson2QuizTasks } from "@/data/activities/year4Measurelands/week3Lesson2";
import { buildY4MeasurelandsWeek3Lesson3QuizTasks } from "@/data/activities/year4Measurelands/week3Lesson3";
import { buildY4MeasurelandsWeek4Lesson1QuizTasks } from "@/data/activities/year4Measurelands/week4Lesson1";
import { buildY4MeasurelandsWeek4Lesson2QuizTasks } from "@/data/activities/year4Measurelands/week4Lesson2";
import { buildY4MeasurelandsWeek4Lesson3QuizTasks } from "@/data/activities/year4Measurelands/week4Lesson3";
import { buildY4MeasurelandsWeek5Lesson1QuizTasks } from "@/data/activities/year4Measurelands/week5Lesson1";
import { buildY4MeasurelandsWeek5Lesson2QuizTasks } from "@/data/activities/year4Measurelands/week5Lesson2";
import { buildY4MeasurelandsWeek5Lesson3QuizTasks } from "@/data/activities/year4Measurelands/week5Lesson3";
import { buildY4MeasurelandsWeek6Lesson1QuizTasks } from "@/data/activities/year4Measurelands/week6Lesson1";
import { buildY4MeasurelandsWeek6Lesson2QuizTasks } from "@/data/activities/year4Measurelands/week6Lesson2";
import { buildY4MeasurelandsWeek6Lesson3QuizTasks } from "@/data/activities/year4Measurelands/week6Lesson3";
import { buildY4MeasurelandsWeek7Lesson1QuizTasks } from "@/data/activities/year4Measurelands/week7Lesson1";
import { buildY4MeasurelandsWeek7Lesson2QuizTasks } from "@/data/activities/year4Measurelands/week7Lesson2";
import { buildY4MeasurelandsWeek7Lesson3QuizTasks } from "@/data/activities/year4Measurelands/week7Lesson3";
import { buildY5MeasurelandsWeek1QuizTasks } from "@/data/activities/year5Measurelands/week1Quiz";
import { distinctWeekQuizTasks } from "@/data/activities/year6Measurelands/quizUtils";
import { buildY6MeasurelandsWeek1Lesson1QuizTasks } from "@/data/activities/year6Measurelands/week1Lesson1";
import { buildY6MeasurelandsWeek1Lesson2QuizTasks } from "@/data/activities/year6Measurelands/week1Lesson2";
import { buildY6MeasurelandsWeek1Lesson3QuizTasks } from "@/data/activities/year6Measurelands/week1Lesson3";
import { buildY6MeasurelandsWeek2Lesson1QuizTasks } from "@/data/activities/year6Measurelands/week2Lesson1";
import { buildY6MeasurelandsWeek2Lesson2QuizTasks } from "@/data/activities/year6Measurelands/week2Lesson2";
import { buildY6MeasurelandsWeek2Lesson3QuizTasks } from "@/data/activities/year6Measurelands/week2Lesson3";
import { buildY6MeasurelandsWeek3Lesson1QuizTasks } from "@/data/activities/year6Measurelands/week3Lesson1";
import { buildY6MeasurelandsWeek3Lesson2QuizTasks } from "@/data/activities/year6Measurelands/week3Lesson2";
import { buildY6MeasurelandsWeek3Lesson3QuizTasks } from "@/data/activities/year6Measurelands/week3Lesson3";
import { buildY6MeasurelandsWeek4Lesson1QuizTasks } from "@/data/activities/year6Measurelands/week4Lesson1";
import { buildY6MeasurelandsWeek4Lesson2QuizTasks } from "@/data/activities/year6Measurelands/week4Lesson2";
import { buildY6MeasurelandsWeek4Lesson3QuizTasks } from "@/data/activities/year6Measurelands/week4Lesson3";
import { buildY6MeasurelandsWeek5Lesson1QuizTasks } from "@/data/activities/year6Measurelands/week5Lesson1";
import { buildY6MeasurelandsWeek5Lesson2QuizTasks } from "@/data/activities/year6Measurelands/week5Lesson2";
import { buildY6MeasurelandsWeek5Lesson3QuizTasks } from "@/data/activities/year6Measurelands/week5Lesson3";
import { buildY6MeasurelandsWeek6Lesson1QuizTasks } from "@/data/activities/year6Measurelands/week6Lesson1";
import { buildY6MeasurelandsWeek6Lesson2QuizTasks } from "@/data/activities/year6Measurelands/week6Lesson2";
import { buildY6MeasurelandsWeek6Lesson3QuizTasks } from "@/data/activities/year6Measurelands/week6Lesson3";
import { buildY6MeasurelandsWeek7Lesson1QuizTasks } from "@/data/activities/year6Measurelands/week7Lesson1";
import { buildY6MeasurelandsWeek7Lesson2QuizTasks } from "@/data/activities/year6Measurelands/week7Lesson2";
import { buildY6MeasurelandsWeek7Lesson3QuizTasks } from "@/data/activities/year6Measurelands/week7Lesson3";
import { buildY5MeasurelandsWeek2QuizTasks } from "@/data/activities/year5Measurelands/week2Quiz";
import { buildY5MeasurelandsWeek3Lesson1QuizTasks } from "@/data/activities/year5Measurelands/week3Lesson1";
import { buildY5MeasurelandsWeek3Lesson2QuizTasks } from "@/data/activities/year5Measurelands/week3Lesson2";
import { buildY5MeasurelandsWeek3Lesson3QuizTasks } from "@/data/activities/year5Measurelands/week3Lesson3";
import { buildY5MeasurelandsWeek4Lesson1QuizTasks } from "@/data/activities/year5Measurelands/week4Lesson1";
import { buildY5MeasurelandsWeek4Lesson2QuizTasks } from "@/data/activities/year5Measurelands/week4Lesson2";
import { buildY5MeasurelandsWeek4Lesson3QuizTasks } from "@/data/activities/year5Measurelands/week4Lesson3";
import { buildY5MeasurelandsWeek5QuizTasks } from "@/data/activities/year5Measurelands/week5Quiz";
import { buildY5MeasurelandsWeek6QuizTasks } from "@/data/activities/year5Measurelands/week6Quiz";
import { buildY5MeasurelandsWeek7Lesson1QuizTasks } from "@/data/activities/year5Measurelands/week7Lesson1";
import { buildY5MeasurelandsWeek7Lesson2QuizTasks } from "@/data/activities/year5Measurelands/week7Lesson2";
import { buildY5MeasurelandsWeek7Lesson3QuizTasks } from "@/data/activities/year5Measurelands/week7Lesson3";
import { buildY3MeasurelandsWeek1Lesson1QuizTasks } from "@/data/activities/year3Measurelands/week1Lesson1";
import { buildY3MeasurelandsWeek1Lesson2QuizTasks } from "@/data/activities/year3Measurelands/week1Lesson2";
import { buildY3MeasurelandsWeek1Lesson3QuizTasks } from "@/data/activities/year3Measurelands/week1Lesson3";
import { buildY3MeasurelandsWeek2Lesson1QuizTasks } from "@/data/activities/year3Measurelands/week2Lesson1";
import { buildY3MeasurelandsWeek2Lesson2QuizTasks } from "@/data/activities/year3Measurelands/week2Lesson2";
import { buildY3MeasurelandsWeek2Lesson3QuizTasks } from "@/data/activities/year3Measurelands/week2Lesson3";
import { buildY3MeasurelandsWeek3Lesson1QuizTasks } from "@/data/activities/year3Measurelands/week3Lesson1";
import { buildY3MeasurelandsWeek3Lesson2QuizTasks } from "@/data/activities/year3Measurelands/week3Lesson2";
import { buildY3MeasurelandsWeek3Lesson3QuizTasks } from "@/data/activities/year3Measurelands/week3Lesson3";
import { buildY3MeasurelandsWeek4Lesson1QuizTasks } from "@/data/activities/year3Measurelands/week4Lesson1";
import { buildY3MeasurelandsWeek4Lesson2QuizTasks } from "@/data/activities/year3Measurelands/week4Lesson2";
import { buildY3MeasurelandsWeek4Lesson3QuizTasks } from "@/data/activities/year3Measurelands/week4Lesson3";
import { buildY3MeasurelandsWeek5Lesson1QuizTasks } from "@/data/activities/year3Measurelands/week5Lesson1";
import { buildY3MeasurelandsWeek5Lesson2QuizTasks } from "@/data/activities/year3Measurelands/week5Lesson2";
import { buildY3MeasurelandsWeek5Lesson3QuizTasks } from "@/data/activities/year3Measurelands/week5Lesson3";
import { buildY3MeasurelandsWeek6Lesson1QuizTasks } from "@/data/activities/year3Measurelands/week6Lesson1";
import { buildY3MeasurelandsWeek6Lesson2QuizTasks } from "@/data/activities/year3Measurelands/week6Lesson2";
import { buildY3MeasurelandsWeek6Lesson3QuizTasks } from "@/data/activities/year3Measurelands/week6Lesson3";
import { buildY3MeasurelandsWeek7Lesson1QuizTasks } from "@/data/activities/year3Measurelands/week7Lesson1";
import { buildY3MeasurelandsWeek7Lesson2QuizTasks } from "@/data/activities/year3Measurelands/week7Lesson2";
import { buildY3MeasurelandsWeek7Lesson3QuizTasks } from "@/data/activities/year3Measurelands/week7Lesson3";
import { buildY3MeasurelandsWeek8Lesson1QuizTasks } from "@/data/activities/year3Measurelands/week8Lesson1";
import { buildY3MeasurelandsWeek8Lesson2QuizTasks } from "@/data/activities/year3Measurelands/week8Lesson2";
import { buildY3MeasurelandsWeek8Lesson3QuizTasks } from "@/data/activities/year3Measurelands/week8Lesson3";
import { buildY1MeasurelandsWeek7QuizTasks } from "@/data/activities/year1Measurelands/week7Quiz";
import { buildMeasurelandsWeek2QuizTasks } from "@/data/activities/prepMeasurelands/week2Quiz";
import { buildMeasurelandsWeek3QuizTasks } from "@/data/activities/prepMeasurelands/week3Quiz";
import { buildMeasurelandsWeek4QuizTasks } from "@/data/activities/prepMeasurelands/week4Quiz";
import { buildMeasurelandsWeek5QuizTasks } from "@/data/activities/prepMeasurelands/week5Quiz";
import { buildMeasurelandsWeek6QuizTasks } from "@/data/activities/prepMeasurelands/week6Quiz";
import { buildMeasurelandsWeek7QuizTasks } from "@/data/activities/prepMeasurelands/week7Quiz";
import { buildMeasurelandsWeek8QuizTasks } from "@/data/activities/prepMeasurelands/week8Quiz";
import { isLessonQuestionSafe, isPracticeTaskSafe } from "@/lib/task-safety";
import { buildLessonRoute, isGroundLevelYear, normalizeStudentYearLabel } from "@/lib/lesson-routing";
import { useBankedXp } from "@/components/lesson/useBankedXp";
import QuizFinish from "@/components/finish/QuizFinish";
import { QuizCardWorkContext, QuizPicksContext } from "@/lib/quiz-picks";

type QuizQuestion = {
  id: string;
  lessonNumber?: number;
  lessonTag?: 1 | 2 | 3;
  skill?: string;
  activityType?: LessonActivity["activityType"];
  kind:
    | "lessonActivity"
    | "practiceTask"
    | "ordering"
    | "mcq"
    | "typed"
    | "audio"
    | "numberLineTap"
    | "numberLineJump"
    | "chartFill"
    | "mab"
    | "moneyMake"
    | "moneyChange"
    | "moneyEnough";
  prompt: string;
  options?: string[];
  correctIndex?: number;
  expectedNumericValue?: number;
  correctValue?: string;
  feedbackCorrect?: string;
  feedbackIncorrect?: string;
  responseType?: "number";
  acceptedValues?: string[];
  /** Marked on the written form (Level 5 fractions): "11/2" is not "1 1/2", and "34" is not "3/4". */
  exactText?: boolean;
  /** A typed answer that must show exactly this many decimal places ("Write 2.35 to thousandths" wants 2.350). */
  decimalPlaces?: number;
  placeholder?: string;
  audioText?: string;
  visual?: {
    type: "dots";
    count: number;
    cols: number;
    rows: number;
    dotSize: number;
    gap: number;
  } | {
    type: "rows";
    rows: number[];
    dotSize: number;
    gap: number;
    rowGap: number;
    highlightRow?: number;
    highlightClassName?: string;
  } | {
    type: "money";
    items: {
      value: number;
      label: string;
      image: string;
      kind: "coin" | "note";
    }[];
  } | {
    type: "repeating_pattern";
    sequence: Year1PatternToken[];
  } | {
    type: "fraction";
    parts: number;
    selected: number;
    label?: string;
  } | {
    type: "number_line";
    min: number;
    max: number;
    marker: number;
    ticks: number[];
    labels?: number[];
  } | {
    type: "number_chart";
    values: Array<number | null>;
  } | {
    type: "place_value";
    tens: number;
    ones: number;
  } | {
    type: "part_whole";
    whole: number;
    knownPart: number;
  } | {
    type: "collection_change";
    start: number;
    change: number;
    action: "add" | "remove";
  } | {
    type: "additive_pattern";
    terms: number[];
    token: "shape" | "object";
  } | {
    type: "jump_line";
    start: number;
    jumps: number[];
  } | PrepNumberNexusQuizVisual;
  line?: {
    min: number;
    max: number;
    target: number;
    start?: number;
    steps?: number[];
    showTargetLabel?: boolean;
  };
  chart?: {
    min: number;
    max: number;
    missing: number[];
  };
  mab?: {
    target: number;
    maxTens: number;
    maxOnes: number;
  };
  moneyMake?: {
    target: number;
  };
  moneyChange?: {
    paid: number;
    cost: number;
    options: string[];
    answer: number;
  };
  moneyEnough?: {
    have: number;
    cost: number;
    answer: "YES" | "NO";
  };
  activity?: LessonActivity;
  questionData?: Year2QuestionData;
  practiceTask?: PracticeTask;
  quizMeta?: {
    type: string;
    operation?: "add" | "subtract";
    denominatorPair?: string;
    difficulty?: "early" | "middle" | "late";
  };
};

function patternTokensFromQuizOption(option: string): Year1PatternToken[] {
  return patternTokensFromRowLabel(option).filter((token): token is Year1PatternToken => token !== undefined);
}

function isQuizChoiceQuestionSafe(question: QuizQuestion) {
  const structurallySafe =
    Array.isArray(question.options) &&
    question.options.length >= 2 &&
    typeof question.correctIndex === "number" &&
    question.correctIndex >= 0 &&
    question.correctIndex < question.options.length;
  if (!structurallySafe) return false;

  if (typeof question.expectedNumericValue === "number") {
    const matchingOptions = question.options!.filter((option) =>
      additiveAnswerMatchesTarget(option, question.expectedNumericValue)
    );
    return (
      matchingOptions.length === 1 &&
      additiveAnswerMatchesTarget(
        question.options![question.correctIndex!],
        question.expectedNumericValue
      )
    );
  }

  return true;
}

function isQuizQuestionSafe(question: QuizQuestion | null | undefined): boolean {
  if (!question) return false;

  switch (question.kind) {
    case "lessonActivity":
      return !!question.activity && !!question.questionData && isLessonQuestionSafe(question.activity, question.questionData);
    case "practiceTask":
      return !!question.practiceTask && isPracticeTaskSafe(question.practiceTask);
    case "mcq":
    case "audio":
      return isQuizChoiceQuestionSafe(question);
    case "typed":
      return typeof question.correctValue === "string" && question.correctValue.trim().length > 0;
    case "numberLineTap":
    case "numberLineJump":
      return !!question.line;
    case "chartFill":
      return !!question.chart;
    case "mab":
      return !!question.mab;
    case "moneyMake":
      return !!question.moneyMake;
    case "moneyChange":
      return !!question.moneyChange;
    case "moneyEnough":
      return !!question.moneyEnough;
    default:
      return false;
  }
}

function buildQuizRecoveryQuestion(question: QuizQuestion, index: number): QuizQuestion {
  return {
    id: question.id || `q${index}`,
    lessonNumber: question.lessonNumber,
    lessonTag: question.lessonTag,
    skill: question.skill,
    activityType: "multiple_choice",
    kind: "mcq",
    prompt: "This challenge did not load. Tap Continue to keep moving.",
    options: ["Continue", "Wait"],
    correctIndex: 0,
    feedbackCorrect: "Moving on.",
    feedbackIncorrect: "Tap Continue to keep moving.",
    quizMeta: question.quizMeta,
  };
}

function getQuizQuestionOptions(question: QuizQuestion | undefined | null) {
  if (!question) return [];
  if (Array.isArray(question.options) && question.options.length > 0) return question.options;
  if (question.kind === "lessonActivity" && question.questionData?.kind === "multiple_choice") {
    return question.questionData.options;
  }
  return [];
}

function getQuizCorrectAnswer(question: QuizQuestion | undefined | null) {
  if (!question) return null;
  if (typeof question.correctValue === "string" && question.correctValue.trim().length > 0) {
    return question.correctValue;
  }
  if (
    typeof question.correctIndex === "number" &&
    Array.isArray(question.options) &&
    question.options[question.correctIndex]
  ) {
    return question.options[question.correctIndex];
  }
  if (
    question.kind === "lessonActivity" &&
    question.questionData &&
    "answer" in question.questionData &&
    question.questionData.answer !== undefined &&
    question.questionData.answer !== null
  ) {
    return String(question.questionData.answer);
  }
  return null;
}

type LessonBreakdown = {
  lessonNumber: number;
  lessonTitle?: string;
  correct: number;
  total: number;
  percent: number;
  skill?: string;
};

function getLessonFeedback(correct: number, total: number) {
  if (total <= 0) return "Needs more practice.";
  if (correct === total) return "Skill mastered.";
  if (correct >= Math.ceil(total * 0.6)) return "Good progress.";
  return "Needs more practice.";
}

function isNumericAnswerValue(value?: string | number | null) {
  if (value === undefined || value === null) return false;
  return /^-?(?:\d+|\d*\.\d+)$/.test(String(value).replace(/,/g, "").trim());
}

function quizQuestionExpectsNumeric(question?: QuizQuestion | null) {
  return (
    question?.kind === "typed" &&
    (question.responseType === "number" || isNumericAnswerValue(question.correctValue))
  );
}

function toYear2QuizQuestion(
  question: Year2MultipleChoiceQuestion | Year2TypedResponseQuestion,
  lessonNumber: number,
  skill: string,
  index: number
): QuizQuestion {
  if (question.kind === "multiple_choice") {
    const expectedNumericValue = expectedPartitionTarget(question.prompt);
    return {
      id: `q${index}`,
      lessonNumber,
      skill,
      kind: "mcq",
      prompt: question.prompt,
      options: question.options,
      correctIndex: question.options.findIndex((option) => option === question.answer),
      expectedNumericValue: expectedNumericValue ?? undefined,
    };
  }

  const expectsNumericAnswer =
    question.inputType === "integer" || isNumericAnswerValue(question.answer);

  return {
    id: `q${index}`,
    lessonNumber,
    skill,
    kind: "typed",
    prompt: question.prompt,
    correctValue: question.answer,
    acceptedValues: question.acceptedAnswers,
    decimalPlaces: question.decimalPlaces,
    responseType: expectsNumericAnswer ? "number" : undefined,
    placeholder:
      question.placeholder ?? (expectsNumericAnswer ? "Type the number" : "Type your answer"),
  };
}

function toAssessmentTypedQuizQuestion(
  questionData: Year2QuestionData,
  lessonNumber: 1 | 2 | 3,
  skill: string,
  index: number,
  quizMeta: NonNullable<QuizQuestion["quizMeta"]>
): QuizQuestion | null {
  if (questionData.kind === "multiple_choice") {
    return {
      id: `q${index}`,
      lessonNumber,
      lessonTag: lessonNumber,
      skill,
      activityType: "multiple_choice",
      kind: "lessonActivity",
      prompt: questionData.prompt,
      activity: {
        activityType: "multiple_choice",
        weight: 1,
        config: {},
      },
      questionData,
      quizMeta,
    };
  }

  if (questionData.kind === "typed_response" && typeof questionData.answer === "string") {
    return {
      id: `q${index}`,
      lessonNumber,
      lessonTag: lessonNumber,
      skill,
      activityType: "typed_response",
      kind: "lessonActivity",
      prompt: questionData.prompt,
      activity: {
        activityType: "typed_response",
        weight: 1,
        config: {},
      },
      questionData,
      quizMeta,
    };
  }

  return null;
}

function toExplicitWeeklyQuizQuestion(
  question: Year6WeeklyQuizQuestion,
  index: number
): QuizQuestion | null {
  const prompt = String(question.questionText ?? "").trim();
  const correctAnswer = String(question.correctAnswer ?? "").trim();
  const inputType = question.inputType;
  const typedInputType =
    inputType === "integer" ||
    inputType === "fraction" ||
    inputType === "mixed" ||
    inputType === "flexible_fraction"
      ? inputType
      : undefined;

  const lessonMeta = {
    id: question.id || `q${index}`,
    lessonNumber: question.lessonTag,
    lessonTag: question.lessonTag,
    skill: `lesson${question.lessonTag}`,
    quizMeta: {
      type: "explicit_year6_quiz",
      difficulty: "middle" as const,
    },
  };

  if (question.answerType === "ordering") {
    const values = (question.values ?? []).map((value) => String(value).trim());
    const isFractionOrdering = values.some((value) => value.includes("/"));
    const visual =
      question.visual?.kind === "numberLine"
        ? question.visual.numberLine
        : question.visual?.kind === "fractionNumberLine"
          ? question.visual.fractionNumberLine
          : undefined;
    return {
      ...lessonMeta,
      activityType: "number_order",
      kind: "lessonActivity",
      prompt,
      questionData: {
        kind: "number_order",
        prompt,
        numbers: isFractionOrdering ? [] : values.map((value) => Number(value)),
        fractions: isFractionOrdering ? values : undefined,
        ascending: true,
        visual,
        correctOrder: question.correctOrder,
      },
      activity: {
        activityType: "number_order",
        weight: 1,
        config: {},
      },
      feedbackCorrect: question.feedbackCorrect,
      feedbackIncorrect: "Not quite. Keep going.",
    };
  }

  const mappedVisual =
    question.visual?.kind === "numberLine"
      ? question.visual.numberLine
      : question.visual?.kind === "fractionNumberLine"
        ? question.visual.fractionNumberLine
      : question.visual?.kind === "fractionContext"
        ? question.visual.fractionContext
      : question.visual?.kind === "integerContext"
        ? question.visual.contextVisual
      : question.visual?.kind === "bestBuyCardComparison"
        ? question.visual.bestBuy
      : question.visual?.kind === "patternSequenceStrip"
        ? question.visual.patternSequence
      : question.visual?.kind === "termPredictorCard"
        ? question.visual.termPredictor
      : question.visual?.kind === "reversePatternCard"
        ? question.visual.reversePattern
      : question.visual?.kind === "expressionFlow"
        ? question.visual.expressionFlow
      : question.visual?.kind === "balanceEquationCard"
        ? question.visual.balanceEquation
      : question.visual?.kind === "bracketEquationCard"
        ? question.visual.bracketEquation
      : question.visual?.kind === "checkSubstitutionCard"
        ? question.visual.checkSubstitution
      : question.visual?.kind === "cartesianGrid"
        ? question.visual.cartesianGrid
      : undefined;

  const promptNeedsRelationshipContext = (text: string) => {
    const lower = text.toLowerCase();
    return (
      lower.includes("what is x") ||
      lower.includes("solve the equation") ||
      lower.includes("bracket equation") ||
      lower.includes("find the rule") ||
      lower.includes("which rule") ||
      lower.includes("what is the rule") ||
      lower.includes("find the output") ||
      lower.includes("what is the output") ||
      lower.includes("find the input") ||
      lower.includes("what is the input") ||
      lower.includes("which coordinate") ||
      lower.includes("new coordinate") ||
      lower.includes("quadrant") ||
      lower.includes("moves to") ||
      lower.includes("moves right") ||
      lower.includes("moves left") ||
      lower.includes("moves up") ||
      lower.includes("moves down") ||
      lower.includes("pattern") ||
      lower.includes("sequence")
    );
  };

  if (promptNeedsRelationshipContext(prompt) && !mappedVisual && question.visual?.kind !== "equivalentFractionYesNo") {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[Year6WeeklyQuiz] Missing visible context for algebra/rule question", {
        id: question.id,
        prompt,
      });
    }
    return null;
  }

  const isFractionTypedAnswer = /\/|\d+\s+\d+\/\d+/.test(correctAnswer);

  if (question.visual?.kind === "equivalentFractionYesNo") {
    return {
      ...lessonMeta,
      activityType: "equivalent_fraction_yes_no",
      kind: "lessonActivity",
      prompt,
      questionData: {
        kind: "equivalent_fraction_yes_no",
        prompt,
        left: { id: "left", ...question.visual.left },
        right: { id: "right", ...question.visual.right },
        answer: correctAnswer.toLowerCase() === "yes" ? "yes" : "no",
      },
      activity: {
        activityType: "equivalent_fraction_yes_no",
        weight: 1,
        config: {},
      },
      feedbackCorrect: question.feedbackCorrect,
      feedbackIncorrect: "Not quite. Keep going.",
    };
  }

  if (mappedVisual) {
    if (question.answerType === "numeric" || question.answerType === "typedShort") {
      return {
        ...lessonMeta,
        activityType: "typed_response",
        kind: "lessonActivity",
        prompt,
        questionData: {
          kind: "typed_response",
          prompt,
          answer: correctAnswer,
          acceptedAnswers: question.acceptedAnswers,
          placeholder: question.placeholder ?? "Type the answer",
          inputType: typedInputType,
          visual: mappedVisual,
        },
        activity: {
          activityType: "typed_response",
          weight: 1,
          config: {},
        },
        feedbackCorrect: question.feedbackCorrect,
        feedbackIncorrect: "Not quite. Keep going.",
      };
    }

    return {
      ...lessonMeta,
      activityType: "multiple_choice",
      kind: "lessonActivity",
      prompt,
      questionData: {
        kind: "multiple_choice",
        prompt,
        options: (question.options ?? []).map((option) => String(option ?? "").trim()),
        answer: correctAnswer,
        visual: mappedVisual,
      },
      activity: {
        activityType: "multiple_choice",
        weight: 1,
        config: {},
      },
      feedbackCorrect: question.feedbackCorrect,
      feedbackIncorrect: "Not quite. Keep going.",
    };
  }

  if (question.answerType === "numeric") {
    if (typedInputType || isFractionTypedAnswer) {
      return {
        ...lessonMeta,
        activityType: "typed_response",
        kind: "lessonActivity",
        prompt,
        questionData: {
          kind: "typed_response",
          prompt,
          answer: correctAnswer,
          placeholder:
            question.placeholder ??
            (typedInputType === "integer"
              ? "Type the integer"
              : typedInputType === "mixed"
                ? "Type the mixed number"
                : "Type the fraction"),
          inputType: typedInputType ?? (isFractionTypedAnswer ? "fraction" : undefined),
        },
        activity: {
          activityType: "typed_response",
          weight: 1,
          config: {},
        },
        feedbackCorrect: question.feedbackCorrect,
        feedbackIncorrect: "Not quite. Keep going.",
      };
    }
    return {
      ...lessonMeta,
      activityType: "typed_response",
      kind: "typed",
      prompt,
      correctValue: correctAnswer,
      acceptedValues: question.acceptedAnswers,
      feedbackCorrect: question.feedbackCorrect,
      feedbackIncorrect: "Not quite. Keep going.",
      responseType:
        typedInputType === "integer" || (!typedInputType && !isFractionTypedAnswer) ? "number" : undefined,
      placeholder: question.placeholder ?? "Type the integer",
    };
  }

  if (question.answerType === "typedShort") {
    return {
      ...lessonMeta,
      activityType: "typed_response",
      kind: "lessonActivity",
      prompt,
      questionData: {
        kind: "typed_response",
        prompt,
        answer: correctAnswer,
        acceptedAnswers: question.acceptedAnswers,
        placeholder: question.placeholder ?? "Type a short explanation",
      },
      activity: {
        activityType: "typed_response",
        weight: 1,
        config: {},
      },
      feedbackCorrect: question.feedbackCorrect,
      feedbackIncorrect: "Not quite. Keep going.",
    };
  }

  const options = (question.options ?? []).map((option) => String(option ?? "").trim());
  return {
    ...lessonMeta,
    activityType: "multiple_choice",
    kind: "mcq",
    prompt,
    options,
    correctIndex: options.findIndex((option) => option === correctAnswer),
    feedbackCorrect: question.feedbackCorrect,
    feedbackIncorrect: "Not quite. Keep going.",
  };
}

function buildYear6ExplicitWeeklyQuizQuestions(
  weekNumber: number,
  questionsPerLesson: number
): QuizQuestion[] | null {
  const quiz = getYear6WeeklyQuiz(weekNumber);
  if (!quiz) return null;

  const expectedTotal = questionsPerLesson * 3;
  if (quiz.questions.length !== expectedTotal) {
    throw new Error(
      `[Year6WeeklyQuiz] Week ${weekNumber} expected ${expectedTotal} questions, received ${quiz.questions.length}.`
    );
  }

  ([1, 2, 3] as const).forEach((lessonTag) => {
    const count = quiz.questions.filter((question) => question.lessonTag === lessonTag).length;
    if (count !== questionsPerLesson) {
      throw new Error(
        `[Year6WeeklyQuiz] Week ${weekNumber} Lesson ${lessonTag} expected ${questionsPerLesson} questions, received ${count}.`
      );
    }
  });

  const mappedQuestions = quiz.questions
    .map((question, index) => toExplicitWeeklyQuizQuestion(question, index + 1))
    .filter((question): question is QuizQuestion => question !== null);

  if (mappedQuestions.length !== expectedTotal) {
    throw new Error(
      `[Year6WeeklyQuiz] Week ${weekNumber} lost one or more questions because required algebra/rule visuals were missing.`
    );
  }

  return mappedQuestions;
}

function numericOptionStrings(answer: number, spread: number, min = 0) {
  const lower = Math.max(min, answer - spread);
  const upper = Math.max(lower + 6, answer + spread);
  return shuffle(uniqueInts(3, lower, upper, [answer]).concat([answer]).map(String));
}

function placeValueSummary(question: Year2PlaceValueBuilderQuestion) {
  const counts = {
    hundred_thousands: question.hundredThousands,
    ten_thousands: question.tenThousands,
    thousands: question.thousands,
    hundreds: question.hundreds,
    tens: question.tens,
    ones: question.ones,
  } as const;

  function labelFor(place: keyof typeof counts, count: number | null) {
    if (count === null) {
      if (place === "hundred_thousands") return "hundred thousands";
      if (place === "ten_thousands") return "ten thousands";
      return place;
    }
    if (place === "hundred_thousands") return count === 1 ? "hundred thousand" : "hundred thousands";
    if (place === "ten_thousands") return count === 1 ? "ten thousand" : "ten thousands";
    if (place === "thousands") return count === 1 ? "thousand" : "thousands";
    if (place === "hundreds") return count === 1 ? "hundred" : "hundreds";
    if (place === "tens") return count === 1 ? "ten" : "tens";
    return count === 1 ? "one" : "ones";
  }

  return question.placeValues
    .map((place) => {
      const count = counts[place];
      const label = labelFor(place, count);
      if (count === null) return `? ${label}`;
      if (count <= 0) return null;
      return `${count} ${label}`;
    })
    .filter(Boolean)
    .join(", ");
}

function formatPartitionParts(parts: Array<number | undefined>) {
  return parts
    .filter((part): part is number => typeof part === "number" && part > 0)
    .join(" + ");
}

function buildAlternativePartition(question: Year2PartitionExpandQuestion) {
  const { standard } = question;
  let alternative: string;
  if (standard.hundreds >= 100) {
    alternative = formatPartitionParts([
      standard.thousands,
      standard.hundreds - 100,
      standard.tens + 100,
      standard.ones,
    ]);
  } else if (standard.tens >= 10) {
    alternative = formatPartitionParts([
      standard.thousands,
      standard.hundreds,
      standard.tens - 10,
      standard.ones + 10,
    ]);
  } else {
    alternative = formatPartitionParts([
      Math.max(0, (standard.thousands ?? 0) - 1000),
      standard.hundreds + 1000,
      standard.tens,
      standard.ones,
    ]);
  }

  const standardPartition = formatPartitionParts([
    standard.thousands,
    standard.hundreds,
    standard.tens,
    standard.ones,
  ]);
  return alternative === standardPartition
    ? formatPartitionParts([question.target - 10, 10])
    : alternative;
}

function buildIncorrectPartitionOptions(target: number) {
  const offsets = [1, 10, 100];
  return offsets.map((offset, index) => {
    const incorrectTarget = index % 2 === 0 ? target + offset : Math.max(0, target - offset);
    const thousands = Math.floor(incorrectTarget / 1000) * 1000;
    const hundreds = Math.floor((incorrectTarget % 1000) / 100) * 100;
    const tens = Math.floor((incorrectTarget % 100) / 10) * 10;
    const ones = incorrectTarget % 10;
    return formatPartitionParts([thousands, hundreds, tens, ones]);
  });
}

function buildStructuredQuizSources(lesson: Lesson): LessonActivity[] {
  const level = getLevelForLesson(lesson);
  const { activities, violations } = buildQuizActivityPool(level, lesson, {
    allowGenericFallback: true,
  });
  if (violations.length > 0) {
    const summary = violations
      .map((violation: Year2PolicyViolation) => `${violation.reason}: ${violation.message}`)
      .join(" | ");
    if (process.env.NODE_ENV !== "production") {
      throw new Error(`[StructuredQuizPolicy] ${lesson.title}: ${summary}`);
    }
    console.error(`[StructuredQuizPolicy] ${lesson.title}: ${summary}`);
  }
  const isClearlyPracticeOnly = (activity: LessonActivity) => {
    const mode = typeof activity.config?.mode === "string" ? String(activity.config.mode) : "";
    return mode.includes("whos_right") || mode.includes("spot_pattern_reasoning");
  };

  const quizSafeReasoningModes = new Set([
    "equivalent_fraction_reasoning",
    "equivalent_to_compare",
    "identify_fraction_point",
    "same_denominator_true_false",
    "related_denominator_quick_apply",
    "real_world_fraction_decision",
    "fdp_which_correct",
  ]);

  const filtered = activities.filter((activity) => {
    const rotationRole =
      typeof activity.config?.rotationRole === "string" ? String(activity.config.rotationRole) : "";
    const mode = typeof activity.config?.mode === "string" ? String(activity.config.mode) : "";
    if (
      rotationRole === "reasoning" &&
      !mode.includes("reasoning_check") &&
      !quizSafeReasoningModes.has(mode)
    ) {
      return false;
    }
    if (isClearlyPracticeOnly(activity)) {
      return false;
    }
    return true;
  });

  return filtered.length > 0 ? filtered : activities.filter((activity) => !isClearlyPracticeOnly(activity));
}

function isQuizSafeGeneratedQuestion(questionData: Year2QuestionData) {
  if (questionData.kind === "multiple_choice" || questionData.kind === "typed_response") {
    const visualType = questionData.visual?.type ?? "";
    if (visualType === "rule_box") {
      return false;
    }

    const prompt = typeof questionData.prompt === "string" ? questionData.prompt.toLowerCase() : "";
    if (
      prompt.includes("who used a helpful strategy") ||
      prompt.includes("which method is most efficient") ||
      prompt.includes("who is correct") ||
      prompt.includes("good friendly-number question")
    ) {
      return false;
    }
  }

  return true;
}

function getStructuredQuestionFingerprint(questionData: Year2QuestionData) {
  if (questionData.kind === "multiple_choice") {
    return [
      questionData.kind,
      questionData.prompt,
      questionData.answer,
      questionData.options.join("|"),
      questionData.visual?.type ?? "",
    ].join("::");
  }

  if (questionData.kind === "typed_response") {
    return [
      questionData.kind,
      questionData.prompt,
      questionData.answer,
      questionData.visual?.type ?? "",
    ].join("::");
  }

  return JSON.stringify(questionData);
}

function getStructuredQuizQuestionId(
  questionData: Year2QuestionData,
  activity: LessonActivity,
  fallbackFingerprint: string
) {
  const mode = typeof activity.config?.mode === "string" ? String(activity.config.mode) : activity.activityType;
  if (questionData.kind !== "multiple_choice" && questionData.kind !== "typed_response") {
    return `${mode}-${fallbackFingerprint}`;
  }
  const text = `${questionData.prompt} ${questionData.answer ?? ""}`;
  const normalizedText = String(text ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  const symbolMatch = normalizedText.match(/[+×÷-]/);
  const operation =
    symbolMatch?.[0] === "+"
      ? "add"
      : symbolMatch?.[0] === "-"
      ? "subtract"
      : symbolMatch?.[0] === "×"
      ? "multiply"
      : symbolMatch?.[0] === "÷"
      ? "divide"
      : mode;
  const numbers = [...normalizedText.matchAll(/-?\d[\d,]*(?:\.\d+)?(?:\/\d+)?/g)]
    .map((match) => match[0].replace(/,/g, ""))
    .slice(0, 2);

  if (numbers.length >= 2) {
    return `${operation}-${numbers[0]}-${numbers[1]}`;
  }

  return `${operation}-${fallbackFingerprint}`;
}

type NumericQuizCandidate = {
  id: string;
  operation: "add" | "subtract" | "multiply" | "divide";
  prompt: string;
  answer: string;
  type: string;
};

function formatQuizNumber(value: number) {
  return Number.isInteger(value)
    ? value.toLocaleString()
    : String(Number(value.toFixed(3))).replace(/\.0+$/, "");
}

function numericQuizCandidate(
  operation: NumericQuizCandidate["operation"],
  left: number,
  right: number
): NumericQuizCandidate {
  const symbol =
    operation === "add" ? "+" : operation === "subtract" ? "-" : operation === "multiply" ? "×" : "÷";
  const answer =
    operation === "add"
      ? left + right
      : operation === "subtract"
      ? left - right
      : operation === "multiply"
      ? left * right
      : left / right;
  return {
    id: `${operation}-${left}-${right}`,
    operation,
    prompt: `${formatQuizNumber(left)} ${symbol} ${formatQuizNumber(right)}`,
    answer: formatQuizNumber(answer),
    type: `numeric_${operation}`,
  };
}

function buildNumericOnlyWeeklyQuizQuestions(
  weekPlan: WeekPlan,
  questionsPerLesson: number
): QuizQuestion[] {
  const candidates = shuffle([
    numericQuizCandidate("add", 199, 38),
    numericQuizCandidate("add", 398, 47),
    numericQuizCandidate("add", 999, 246),
    numericQuizCandidate("add", 1250, 375),
    numericQuizCandidate("add", 2499, 518),
    numericQuizCandidate("add", 3.75, 1.2),
    numericQuizCandidate("add", 5.98, 2.4),
    numericQuizCandidate("add", 12.5, 0.75),
    numericQuizCandidate("add", 4.099, 0.901),
    numericQuizCandidate("subtract", 602, 198),
    numericQuizCandidate("subtract", 1000, 376),
    numericQuizCandidate("subtract", 1204, 399),
    numericQuizCandidate("subtract", 3005, 998),
    numericQuizCandidate("subtract", 6.02, 1.98),
    numericQuizCandidate("subtract", 10.5, 2.75),
    numericQuizCandidate("subtract", 8, 3.125),
    numericQuizCandidate("subtract", 12.4, 0.99),
    numericQuizCandidate("multiply", 49, 6),
    numericQuizCandidate("multiply", 25, 16),
    numericQuizCandidate("multiply", 50, 18),
    numericQuizCandidate("multiply", 125, 8),
    numericQuizCandidate("multiply", 99, 11),
    numericQuizCandidate("multiply", 24, 15),
    numericQuizCandidate("multiply", 48, 25),
    numericQuizCandidate("divide", 1200, 6),
    numericQuizCandidate("divide", 450, 6),
    numericQuizCandidate("divide", 1000, 8),
    numericQuizCandidate("divide", 900, 12),
    numericQuizCandidate("divide", 1250, 5),
    numericQuizCandidate("divide", 864, 9),
    numericQuizCandidate("divide", 2400, 50),
  ]);
  const total = questionsPerLesson * 3;
  const seenQuestions = new Set<string>();
  const selected: NumericQuizCandidate[] = [];

  for (const candidate of candidates) {
    if (selected.length >= total) break;
    if (seenQuestions.has(candidate.id)) continue;
    seenQuestions.add(candidate.id);
    selected.push(candidate);
  }

  if (selected.length < total) {
    throw new Error(
      `[StructuredWeeklyQuiz] Year ${weekPlan.id} Week ${weekPlan.week} could not build ${total} unique numeric questions.`
    );
  }

  return selected.map((candidate, index) => {
    const lessonNumber = ((index % 3) + 1) as 1 | 2 | 3;
    return {
      id: `q${index + 1}`,
      lessonNumber,
      lessonTag: lessonNumber,
      skill: candidate.type,
      activityType: "typed_response",
      kind: "typed",
      prompt: candidate.prompt,
      correctValue: candidate.answer,
      responseType: "number",
      quizMeta: {
        type: candidate.type,
        operation: candidate.operation === "add" || candidate.operation === "subtract" ? candidate.operation : undefined,
        difficulty: index < total / 3 ? "early" : index < (total * 2) / 3 ? "middle" : "late",
      },
    };
  });
}

function operationFromSymbol(symbol?: string): "add" | "subtract" | undefined {
  if (symbol === "+") return "add";
  if (symbol === "-") return "subtract";
  return undefined;
}

function quizMetaFromGeneratedQuestion(
  questionData: Year2QuestionData,
  activity: LessonActivity,
  questionNumber: number,
  totalQuestions: number
): NonNullable<QuizQuestion["quizMeta"]> {
  const mode = typeof activity.config?.mode === "string" ? String(activity.config.mode) : activity.activityType;
  const text = questionData.kind === "multiple_choice" || questionData.kind === "typed_response"
    ? `${questionData.prompt} ${questionData.answer ?? ""}`
    : JSON.stringify(questionData);
  const visual =
    (questionData.kind === "multiple_choice" || questionData.kind === "typed_response") &&
    questionData.visual?.type === "same_denominator_operation"
      ? questionData.visual
      : null;
  const fractionMatches = [...text.matchAll(/(\d+)\/(\d+)/g)];
  const denominatorsFromText = fractionMatches.map((match) => Number(match[2])).filter(Number.isFinite);
  const denominators = visual
    ? [
        visual.originalDenominatorA ?? visual.denominator,
        visual.originalDenominatorB ?? visual.denominator,
      ]
    : denominatorsFromText.slice(0, 2);
  const denominatorPair =
    denominators.length >= 2
      ? [...denominators.slice(0, 2)].sort((a, b) => a - b).join("-")
      : undefined;
  const operation =
    visual
      ? operationFromSymbol(visual.operation)
      : text.includes("+")
      ? "add"
      : text.includes("-")
      ? "subtract"
      : undefined;
  const progress = questionNumber / Math.max(1, totalQuestions - 1);

  return {
    type: mode,
    operation,
    denominatorPair,
    difficulty: progress < 0.34 ? "early" : progress < 0.67 ? "middle" : "late",
  };
}

function violatesQuizVarietyRules(
  metadata: NonNullable<QuizQuestion["quizMeta"]>,
  selected: QuizQuestion[],
  totalQuestions: number
) {
  if (
    metadata.denominatorPair &&
    selected.some((question) => question.quizMeta?.denominatorPair === metadata.denominatorPair)
  ) {
    return true;
  }

  const typeCount = selected.filter((question) => question.quizMeta?.type === metadata.type).length;
  if (typeCount >= 2) {
    return true;
  }

  if (metadata.operation && selected.length >= 2) {
    const recent = selected.slice(-2);
    if (recent.every((question) => question.quizMeta?.operation === metadata.operation)) {
      return true;
    }
  }

  const additionCount = selected.filter((question) => question.quizMeta?.operation === "add").length;
  const subtractionCount = selected.filter((question) => question.quizMeta?.operation === "subtract").length;
  const nextAdditionCount = additionCount + (metadata.operation === "add" ? 1 : 0);
  const nextSubtractionCount = subtractionCount + (metadata.operation === "subtract" ? 1 : 0);
  const remainingAfterThisQuestion = totalQuestions - selected.length - 1;

  if (nextAdditionCount + remainingAfterThisQuestion < 4) {
    return true;
  }

  if (nextSubtractionCount + remainingAfterThisQuestion < 4) {
    return true;
  }

  return false;
}

function validateStructuredWeeklyQuizQuestions(
  weekPlan: WeekPlan,
  questions: QuizQuestion[],
  questionsPerLesson: number
) {
  const expectedTotal = questionsPerLesson * 3;
  const counts = new Map<number, number>();

  for (const question of questions) {
    const lessonNumber = question.lessonNumber ?? 0;
    counts.set(lessonNumber, (counts.get(lessonNumber) ?? 0) + 1);
  }

  const issues: string[] = [];
  if (questions.length !== expectedTotal) {
    issues.push(`Expected ${expectedTotal} quiz questions, received ${questions.length}.`);
  }

  for (const lessonNumber of [1, 2, 3] as const) {
    const count = counts.get(lessonNumber) ?? 0;
    if (count !== questionsPerLesson) {
      issues.push(`Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${count}.`);
    }
  }

  if (questions.some((question) => (question.lessonNumber ?? 0) < 1 || (question.lessonNumber ?? 0) > 3)) {
    issues.push(`Quiz contains questions outside lessons 1-3 for week ${weekPlan.week}.`);
  }

  if (issues.length > 0) {
    const message = `[StructuredWeeklyQuiz] Week ${weekPlan.week}: ${issues.join(" | ")}`;
    if (process.env.NODE_ENV !== "production") {
      throw new Error(message);
    }
    console.error(message);
  }
}

function buildStructuredWeeklyQuizQuestions(
  weekPlan: WeekPlan,
  questionsPerLesson: number
): QuizQuestion[] {
  const yearMatch = weekPlan.id.match(/^y(\d+)-/);
  const yearNumber = yearMatch ? Number(yearMatch[1]) : 1;
  if (yearNumber === 6) {
    const explicitQuestions = buildYear6ExplicitWeeklyQuizQuestions(weekPlan.week, questionsPerLesson);
    if (explicitQuestions) return explicitQuestions;
  }
  const quizLessons = weekPlan.lessons.slice(0, 3);

  if (yearNumber === 5 && weekPlan.week === 11) {
    return buildNumericOnlyWeeklyQuizQuestions(weekPlan, questionsPerLesson);
  }

  if (yearNumber === 4 && weekPlan.week === 12) {
    throw new Error(
      `[StructuredWeeklyQuiz] Year 4 Week 12 does not use the standard weekly quiz path.`
    );
  }

  const questions: QuizQuestion[] = [];
  const seenQuestions = new Set<string>();
  const debugCounts: Array<{ lesson: 1 | 2 | 3; availableActivities: number; selectedActivityTypes: string[] }> = [];

  quizLessons.forEach((lesson, lessonIndex) => {
    const lessonNumber = (lessonIndex + 1) as 1 | 2 | 3;
    if (lesson.quizSafe === false) {
      throw new Error(
        `[StructuredWeeklyQuiz] Year ${yearNumber} Week ${weekPlan.week} Lesson ${lessonNumber} is marked quizSafe=false and cannot be included in the standard weekly quiz.`
      );
    }

    const level = getLevelForLesson(lesson);
    const sourceActivities = buildStructuredQuizSources(lesson);

    if (!sourceActivities.length) {
      throw new Error(
        `[StructuredWeeklyQuiz] Year ${yearNumber} Week ${weekPlan.week} Lesson ${lessonNumber} has no validated quiz-safe activities available.`
      );
    }

    const selectedActivityTypes: string[] = [];
    const candidatePool: Array<{
      questionId: string;
      sourceActivity: LessonActivity;
      questionData: Year2QuestionData;
      quizMeta: NonNullable<QuizQuestion["quizMeta"]>;
    }> = [];
    const candidateIds = new Set<string>();
    const maxAttempts = 50;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const sourceActivity = sourceActivities[attempt % sourceActivities.length];
      const questionData = generateQuestionForLevelLessonActivity(level, lesson, sourceActivity);
      if (!isQuizSafeGeneratedQuestion(questionData)) continue;

      const fingerprint = getStructuredQuestionFingerprint(questionData);
      const questionId = getStructuredQuizQuestionId(questionData, sourceActivity, fingerprint);
      if (seenQuestions.has(questionId) || candidateIds.has(questionId)) continue;

      const quizMeta = quizMetaFromGeneratedQuestion(
        questionData,
        sourceActivity,
        questions.length + candidatePool.length,
        questionsPerLesson * 3
      );

      candidateIds.add(questionId);
      candidatePool.push({
        questionId,
        sourceActivity,
        questionData,
        quizMeta,
      });

      if (candidatePool.length >= Math.max(questionsPerLesson * 6, 30)) break;
    }

    const selectedCandidates: typeof candidatePool = [];
    const shuffledCandidates = shuffle(candidatePool);
    for (const candidate of shuffledCandidates) {
      if (selectedCandidates.length >= questionsPerLesson) break;
      if (violatesQuizVarietyRules(candidate.quizMeta, [...questions, ...selectedCandidates.map((item, offset) => ({
        id: `candidate-${offset}`,
        lessonNumber,
        skill: item.sourceActivity.activityType,
        kind: "typed" as const,
        prompt: item.questionData.kind === "multiple_choice" || item.questionData.kind === "typed_response" ? item.questionData.prompt : "",
        correctValue: item.questionData.kind === "multiple_choice" || item.questionData.kind === "typed_response" ? item.questionData.answer : undefined,
        quizMeta: item.quizMeta,
      }))], questionsPerLesson * 3)) {
        continue;
      }
      selectedCandidates.push(candidate);
    }

    for (const candidate of shuffledCandidates) {
      if (selectedCandidates.length >= questionsPerLesson) break;
      if (selectedCandidates.some((item) => item.questionId === candidate.questionId)) continue;
      selectedCandidates.push(candidate);
    }

    if (selectedCandidates.length < questionsPerLesson) {
      throw new Error(
        `[StructuredWeeklyQuiz] Year ${yearNumber} Week ${weekPlan.week} Lesson ${lessonNumber} could not generate ${questionsPerLesson} unique quiz questions after ${maxAttempts} attempts.`
      );
    }

    for (const candidate of selectedCandidates) {
      seenQuestions.add(candidate.questionId);
      selectedActivityTypes.push(candidate.sourceActivity.activityType);
      const index = questions.length + 1;
      const assessmentQuestion = toAssessmentTypedQuizQuestion(
        candidate.questionData,
        lessonNumber,
        candidate.sourceActivity.activityType,
        index,
        candidate.quizMeta
      );
      const convertedQuestion = assessmentQuestion ?? toQuizQuestionFromYear2Data(
        candidate.questionData,
        lessonNumber,
        candidate.sourceActivity.activityType,
        index,
        selectedActivityTypes.length
      );
      questions.push(
        convertedQuestion
          ? {
              ...convertedQuestion,
              id: `q${index}`,
              lessonNumber,
              lessonTag: lessonNumber,
              skill: convertedQuestion.skill ?? candidate.sourceActivity.activityType,
              activityType: convertedQuestion.activityType ?? candidate.sourceActivity.activityType,
              quizMeta: candidate.quizMeta,
            }
          : {
              id: `q${index}`,
              lessonNumber,
              lessonTag: lessonNumber,
              skill: candidate.sourceActivity.activityType,
              activityType: candidate.sourceActivity.activityType,
              kind: "lessonActivity",
              prompt: candidate.questionData.prompt,
              activity: candidate.sourceActivity,
              questionData: candidate.questionData,
              quizMeta: candidate.quizMeta,
            }
      );
    }

    debugCounts.push({
      lesson: lessonNumber,
      availableActivities: sourceActivities.length,
      selectedActivityTypes,
    });
  });

  if (process.env.NODE_ENV !== "production") {
    console.info("[StructuredWeeklyQuiz]", {
      year: yearNumber,
      week: weekPlan.week,
      counts: debugCounts.map((item) => ({
        lesson: item.lesson,
        availableActivities: item.availableActivities,
      })),
      selectedPerLesson: debugCounts.map((item) => ({
        lesson: item.lesson,
        selectedActivityTypes: item.selectedActivityTypes,
      })),
    });
  }

  validateStructuredWeeklyQuizQuestions(weekPlan, questions, questionsPerLesson);
  return questions;
}

function buildLessonBucketQuizQuestions(
  lessonNumber: 1 | 2 | 3,
  questionsPerLesson: number,
  generators: Array<() => QuizQuestion>
) {
  const questions: QuizQuestion[] = [];
  const selectedKinds: string[] = [];

  for (let i = 0; i < questionsPerLesson; i += 1) {
    const generator = generators[randInt(0, generators.length - 1)];
    const question = generator();
    selectedKinds.push(question.kind);
    questions.push({
      ...question,
      lessonNumber,
      lessonTag: lessonNumber,
    });
  }

  return { questions, selectedKinds };
}

function buildYear1Week11PatternQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  if (questionsPerLesson !== 5) {
    throw new Error(`[Year1PatternQuiz] Expected 5 questions per lesson, received ${questionsPerLesson}.`);
  }
  const questions = buildYear1Week11PatternQuizItems().map((item) => ({
    id: item.id,
    lessonNumber: item.lessonTag,
    lessonTag: item.lessonTag,
    skill: "repeating_patterns",
    activityType: "multiple_choice" as const,
    kind: "mcq" as const,
    prompt: item.prompt,
    options: item.options,
    correctIndex: item.options.indexOf(item.answer),
    visual: { type: "repeating_pattern" as const, sequence: item.sequence },
  }));
  validateStructuredWeeklyQuizQuestions(
    {
      id: "y1-w11",
      week: 11,
      topic: "Repeating Pattern Laboratory",
      curriculum: ["AC9M1A02"],
      lessons: [1, 2, 3].map((lesson) => ({
        id: `y1-w11-l${lesson}`,
        week: 11,
        lesson,
        title: `Pattern Lesson ${lesson}`,
        focus: "Repeating patterns",
        activityIdeas: [],
        curriculum: ["AC9M1A02"],
        activities: [],
      })),
    },
    questions,
    questionsPerLesson,
  );
  return questions;
}

type GroundQuizPracticeTask = Extract<
  PracticeTask,
  | { kind: "groundMatch" }
  | { kind: "groundFlash" }
  | { kind: "groundHunt" }
  | { kind: "groundTapCount" }
  | { kind: "groundMoveCount" }
  | { kind: "groundBuild" }
  | { kind: "groundCompare" }
  | { kind: "groundFeed" }
  | { kind: "groundSoundCount" }
  | { kind: "groundSequence" }
  | { kind: "groundOrderTap" }
  | { kind: "groundGrowingCount" }
  | { kind: "measurementCompare" }
  | { kind: "measurePath" }
  | { kind: "measureValidity" }
  | { kind: "massMeasure" }
  | { kind: "capacityMeasure" }
  | { kind: "durationUnit" }
  | { kind: "weekCycle" }
  | { kind: "calendarFind" }
  | { kind: "calendarNavigate" }
  | { kind: "analogClock" }
  | { kind: "balanceScale" }
>;

function buildGroundQuizQuestion(
  id: string,
  lessonNumber: 1 | 2 | 3,
  skill: string,
  practiceTask: GroundQuizPracticeTask
): QuizQuestion {
  return {
    id,
    lessonNumber,
    lessonTag: lessonNumber,
    skill,
    kind: "practiceTask",
    prompt: practiceTask.prompt,
    practiceTask,
  };
}

// Measurelands · Ground · Week 1 — 15 questions (5 per lesson), each with
// exactly one defensible answer, built from the lesson task kinds.
function buildMeasurelandsWeek1WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildMeasurelandsWeek1QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Week 1 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `mq${index + 1}`,
      lessonNumber,
      `measurelands_w1_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

// Measurelands · Level 1 · Week 1 — 15 questions (5 per lesson):
// measure (L1) → compare (L2) → evaluate gaps/overlaps (L3).
function buildY1MeasurelandsWeek1WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY1MeasurelandsWeek1QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Y1 Week 1 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y1mq${index + 1}`,
      lessonNumber,
      `y1_measurelands_w1_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

// Measurelands · Level 1 · Week 2 — 15 questions (5 per lesson):
// measure (L1) → compare (L2) → evaluate fairness (L3).
function buildY1MeasurelandsWeek2WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY1MeasurelandsWeek2QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Y1 Week 2 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y1w2mq${index + 1}`,
      lessonNumber,
      `y1_measurelands_w2_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildY1MeasurelandsWeek3WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY1MeasurelandsWeek3QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Y1 Week 3 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y1w3mq${index + 1}`,
      lessonNumber,
      `y1_measurelands_w3_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

// Measurelands · Level 1 · Week 4 — 15 questions (5 per lesson):
// duration units (L1) → compare (L2) → sort/classify (L3).
function buildY1MeasurelandsWeek4WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY1MeasurelandsWeek4QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Y1 Week 4 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y1w4mq${index + 1}`,
      lessonNumber,
      `y1_measurelands_w4_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

// Measurelands · Level 1 · Week 5 — 15 questions (5 per lesson):
// days→week (L1) → week→month (L2) → month→year (L3).
function buildY1MeasurelandsWeek5WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY1MeasurelandsWeek5QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Y1 Week 5 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y1w5mq${index + 1}`,
      lessonNumber,
      `y1_measurelands_w5_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

// Measurelands · Level 1 · Week 6 — 15 questions (5 per lesson):
// find dates (L1) → navigate dates (L2) → plan events (L3).
function buildY1MeasurelandsWeek6WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY1MeasurelandsWeek6QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Y1 Week 6 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y1w6mq${index + 1}`,
      lessonNumber,
      `y1_measurelands_w6_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

// Measurelands · Level 2 (Year 2) weekly quizzes — 15 questions (5 per lesson).
function buildY2MeasurelandsWeek1WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY2MeasurelandsWeek1QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(`[MeasurelandsWeeklyQuiz] Y2 Week 1 expected ${totalExpected} questions, received ${tasks.length}.`);
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y2w1mq${index + 1}`,
      lessonNumber,
      `y2_measurelands_w1_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildY2MeasurelandsWeek2WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY2MeasurelandsWeek2QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(`[MeasurelandsWeeklyQuiz] Y2 Week 2 expected ${totalExpected} questions, received ${tasks.length}.`);
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y2w2mq${index + 1}`,
      lessonNumber,
      `y2_measurelands_w2_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildY2MeasurelandsWeek3WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY2MeasurelandsWeek3QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(`[MeasurelandsWeeklyQuiz] Y2 Week 3 expected ${totalExpected} questions, received ${tasks.length}.`);
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y2w3mq${index + 1}`,
      lessonNumber,
      `y2_measurelands_w3_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

// Measurelands · Level 2 · Week 4 (Closer Count) — 15 questions, 5 from each lesson's own quiz builder:
// measure it your way (L1) → estimate it (L2) → different units, different counts (L3).
function buildY2MeasurelandsWeek4WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY2MeasurelandsWeek4QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(`[MeasurelandsWeeklyQuiz] Y2 Week 4 expected ${totalExpected} questions, received ${tasks.length}.`);
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y2w4mq${index + 1}`,
      lessonNumber,
      `y2_measurelands_w4_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildY2MeasurelandsWeek5WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY2MeasurelandsWeek5QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(`[MeasurelandsWeeklyQuiz] Y2 Week 5 expected ${totalExpected} questions, received ${tasks.length}.`);
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y2w5mq${index + 1}`,
      lessonNumber,
      `y2_measurelands_w5_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildY2MeasurelandsWeek6WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY2MeasurelandsWeek6QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(`[MeasurelandsWeeklyQuiz] Y2 Week 6 expected ${totalExpected} questions, received ${tasks.length}.`);
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y2w6mq${index + 1}`,
      lessonNumber,
      `y2_measurelands_w6_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildY2MeasurelandsWeek7WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY2MeasurelandsWeek7QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(`[MeasurelandsWeeklyQuiz] Y2 Week 7 expected ${totalExpected} questions, received ${tasks.length}.`);
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y2w7mq${index + 1}`,
      lessonNumber,
      `y2_measurelands_w7_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

// Measurelands · Level 3 · Week 1 — 15 ruler questions (5 per lesson).
// Measurelands · Level 4 · Week 1 (Precision Measuring) — 15 questions (5 per
// lesson): read between the marks (L1) → measure precisely (L2) → solve
// measurement problems (L3).
function buildY4MeasurelandsWeek1WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  // No question may come back later in the week: each lesson is drawn against the ones before it.
  const [lesson1, lesson2, lesson3] = y4WeekWithoutRepeats([
    buildY4MeasurelandsWeek1Lesson1QuizTasks,
    buildY4MeasurelandsWeek1Lesson2QuizTasks,
    buildY4MeasurelandsWeek1Lesson3QuizTasks,
  ]);
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: lesson1!.slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: lesson2!.slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: lesson3!.slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y4 Week 1 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y4w1mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y4_measurelands_w1_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 5 · Week 1 (Metric Mastery) — 15 questions (5 per lesson):
// choose the best unit (L1) → smaller units for accuracy (L2) → metric decisions (L3).
function buildY6MeasurelandsWeeklyQuizQuestions(weekNumber: number, questionsPerLesson: number): QuizQuestion[] {
  // Level 6 is being built week by week. Weeks 1–2 have real generators; other
  // weeks stay realm-safe and empty (never fall through to Number Nexus).
  const perWeek: Record<number, [() => PracticeTask[], () => PracticeTask[], () => PracticeTask[]]> = {
    1: [buildY6MeasurelandsWeek1Lesson1QuizTasks, buildY6MeasurelandsWeek1Lesson2QuizTasks, buildY6MeasurelandsWeek1Lesson3QuizTasks],
    2: [buildY6MeasurelandsWeek2Lesson1QuizTasks, buildY6MeasurelandsWeek2Lesson2QuizTasks, buildY6MeasurelandsWeek2Lesson3QuizTasks],
    3: [buildY6MeasurelandsWeek3Lesson1QuizTasks, buildY6MeasurelandsWeek3Lesson2QuizTasks, buildY6MeasurelandsWeek3Lesson3QuizTasks],
    4: [buildY6MeasurelandsWeek4Lesson1QuizTasks, buildY6MeasurelandsWeek4Lesson2QuizTasks, buildY6MeasurelandsWeek4Lesson3QuizTasks],
    5: [buildY6MeasurelandsWeek5Lesson1QuizTasks, buildY6MeasurelandsWeek5Lesson2QuizTasks, buildY6MeasurelandsWeek5Lesson3QuizTasks],
    6: [buildY6MeasurelandsWeek6Lesson1QuizTasks, buildY6MeasurelandsWeek6Lesson2QuizTasks, buildY6MeasurelandsWeek6Lesson3QuizTasks],
    7: [buildY6MeasurelandsWeek7Lesson1QuizTasks, buildY6MeasurelandsWeek7Lesson2QuizTasks, buildY6MeasurelandsWeek7Lesson3QuizTasks],
  };
  const builders = perWeek[weekNumber];
  if (!builders) return [];
  const lessonTasks = distinctWeekQuizTasks(builders).map((tasks, index) => ({ lessonNumber: (index + 1) as 1 | 2 | 3, tasks: tasks.slice(0, questionsPerLesson) }));
  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(`[MeasurelandsWeeklyQuiz] Y6 Week ${weekNumber} Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`);
    }
  });
  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y6w${weekNumber}mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y6_measurelands_w${weekNumber}_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

function buildY5MeasurelandsWeek1WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  return buildY5MeasurelandsWholeWeekQuizQuestions(1, questionsPerLesson, buildY5MeasurelandsWeek1QuizTasks());
}

// Measurelands · Level 5 · Week 2 (Precision Measurement) — 15 questions (5 per
// lesson): measure more accurately (L1) → mixed metric units (L2) → precision
// challenges (L3).
function buildY5MeasurelandsWeek2WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  return buildY5MeasurelandsWholeWeekQuizQuestions(2, questionsPerLesson, buildY5MeasurelandsWeek2QuizTasks());
}

/** Level 5 weeks whose 15 questions are drawn together (5 per lesson, in lesson order). */
function buildY5MeasurelandsWholeWeekQuizQuestions(week: number, questionsPerLesson: number, tasks: PracticeTask[]): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  if (tasks.length !== totalExpected) {
    throw new Error(`[MeasurelandsWeeklyQuiz] Y5 Week ${week} expected ${totalExpected} questions, received ${tasks.length}.`);
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y5w${week}mq${index + 1}`,
      lessonNumber,
      `y5_measurelands_w${week}_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

// Measurelands · Level 5 · Week 3 (Perimeter Pro) — 15 questions (5 per lesson):
// efficient perimeter (L1) → irregular perimeters (L2) → perimeter problems (L3).
function buildY5MeasurelandsWeek3WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY5MeasurelandsWeek3Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY5MeasurelandsWeek3Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY5MeasurelandsWeek3Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y5 Week 3 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y5w3mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y5_measurelands_w3_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 5 · Week 4 (Area Architects) — 15 questions (5 per lesson):
// rows and columns (L1) → find the area (L2) → area problems (L3).
function buildY5MeasurelandsWeek4WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY5MeasurelandsWeek4Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY5MeasurelandsWeek4Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY5MeasurelandsWeek4Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y5 Week 4 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y5w4mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y5_measurelands_w4_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 5 · Week 5 (Area or Perimeter?) — 15 questions (5 per lesson):
// area or perimeter (L1) → same area different perimeter (L2) → design challenge (L3).
function buildY5MeasurelandsWeek5WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  return buildY5MeasurelandsWholeWeekQuizQuestions(5, questionsPerLesson, buildY5MeasurelandsWeek5QuizTasks());
}

// Measurelands · Level 5 · Week 6 (Time Travellers) — 15 questions (5 per lesson):
// 24-hour time (L1) → compare time systems (L2) → time conversion problems (L3).
function buildY5MeasurelandsWeek6WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  return buildY5MeasurelandsWholeWeekQuizQuestions(6, questionsPerLesson, buildY5MeasurelandsWeek6QuizTasks());
}

// Measurelands · Level 5 · Week 7 (Angle Masters) — 15 questions (5 per lesson):
// measure angles (L1) → construct angles (L2) → estimate angles (L3).
function buildY5MeasurelandsWeek7WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY5MeasurelandsWeek7Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY5MeasurelandsWeek7Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY5MeasurelandsWeek7Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y5 Week 7 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y5w7mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y5_measurelands_w7_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Shared by every realm's weekly quiz, so it must not name one realm's skill.
const QUIZ_PERFECT_SCORE_TIP = "Outstanding work — you answered every question correctly!";

// Measurelands · Level 4 · Week 2 (Mass & Capacity) — 15 questions (5 per
// lesson): read the scale (L1) → read the measuring jug (L2) → measurement
// investigations (L3).
// Measurelands · Level 4 · Week 7 (Angle Adventures) — 15 questions (5 per lesson):
// meet angles (L1) → compare angles (L2) → angle explorer (L3).
function buildY4MeasurelandsWeek7WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  // No question may come back later in the week: each lesson is drawn against the ones before it.
  const [lesson1, lesson2, lesson3] = y4WeekWithoutRepeats([
    buildY4MeasurelandsWeek7Lesson1QuizTasks,
    buildY4MeasurelandsWeek7Lesson2QuizTasks,
    buildY4MeasurelandsWeek7Lesson3QuizTasks,
  ]);
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: lesson1!.slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: lesson2!.slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: lesson3!.slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y4 Week 7 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y4w7mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y4_measurelands_w7_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 4 · Week 6 (Time Quest) — 15 questions (5 per lesson):
// convert time (L1) → elapsed time (L2) → solve time problems (L3).
function buildY4MeasurelandsWeek6WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY4MeasurelandsWeek6Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY4MeasurelandsWeek6Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY4MeasurelandsWeek6Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y4 Week 6 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y4w6mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y4_measurelands_w6_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 4 · Week 5 (Area Acres) — 15 questions (5 per lesson):
// measure area (L1) → compare area (L2) → area problems (L3).
function buildY4MeasurelandsWeek5WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY4MeasurelandsWeek5Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY4MeasurelandsWeek5Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY4MeasurelandsWeek5Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y4 Week 5 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y4w5mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y4_measurelands_w5_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 4 · Week 4 (Perimeter Path) — 15 questions (5 per lesson):
// measure the outside (L1) → find the perimeter (L2) → perimeter problems (L3).
function buildY4MeasurelandsWeek4WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  // No question may come back later in the week: each lesson is drawn against the ones before it.
  const [lesson1, lesson2, lesson3] = y4WeekWithoutRepeats([
    buildY4MeasurelandsWeek4Lesson1QuizTasks,
    buildY4MeasurelandsWeek4Lesson2QuizTasks,
    buildY4MeasurelandsWeek4Lesson3QuizTasks,
  ]);
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: lesson1!.slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: lesson2!.slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: lesson3!.slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y4 Week 4 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y4w4mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y4_measurelands_w4_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 4 · Week 3 (Temperature) — 15 questions (5 per lesson):
// meet the thermometer (L1) → read the temperature (L2) → investigations (L3).
function buildY4MeasurelandsWeek3WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY4MeasurelandsWeek3Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY4MeasurelandsWeek3Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY4MeasurelandsWeek3Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y4 Week 3 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y4w3mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y4_measurelands_w3_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

function buildY4MeasurelandsWeek2WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY4MeasurelandsWeek2Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY4MeasurelandsWeek2Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY4MeasurelandsWeek2Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y4 Week 2 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y4w2mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y4_measurelands_w2_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

function buildY3MeasurelandsWeek1WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{
    lessonNumber: 1 | 2 | 3;
    tasks: PracticeTask[];
  }> = [
    {
      lessonNumber: 1,
      tasks: buildY3MeasurelandsWeek1Lesson1QuizTasks().slice(0, questionsPerLesson),
    },
    {
      lessonNumber: 2,
      tasks: buildY3MeasurelandsWeek1Lesson2QuizTasks().slice(0, questionsPerLesson),
    },
    {
      lessonNumber: 3,
      tasks: buildY3MeasurelandsWeek1Lesson3QuizTasks().slice(0, questionsPerLesson),
    },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y3 Week 1 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y3w1mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y3_measurelands_w1_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 3 · Week 2 (Metre Mountain) — 15 questions (5 per lesson):
// meet the metre (L1) → choose cm or m (L2) → estimate then measure (L3).
function buildY3MeasurelandsWeek2WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY3MeasurelandsWeek2Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY3MeasurelandsWeek2Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY3MeasurelandsWeek2Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y3 Week 2 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y3w2mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y3_measurelands_w2_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 3 · Week 3 (Mass Works) — 15 questions (5 per lesson):
// meet grams/kilograms (L1) → read the scale (L2) → compare mass (L3).
function buildY3MeasurelandsWeek3WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY3MeasurelandsWeek3Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY3MeasurelandsWeek3Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY3MeasurelandsWeek3Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y3 Week 3 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y3w3mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y3_measurelands_w3_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 3 · Week 4 (Capacity Lab) — 15 questions (5 per lesson):
// meet mL/L (L1) → read the jug (L2) → compare capacity (L3).
function buildY3MeasurelandsWeek4WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY3MeasurelandsWeek4Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY3MeasurelandsWeek4Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY3MeasurelandsWeek4Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y3 Week 4 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y3w4mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y3_measurelands_w4_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 3 · Week 5 (Time Trails) — 15 questions (5 per lesson):
// minutes and seconds (L1) → estimate a duration (L2) → compare duration (L3).
function buildY3MeasurelandsWeek5WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY3MeasurelandsWeek5Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY3MeasurelandsWeek5Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY3MeasurelandsWeek5Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y3 Week 5 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y3w5mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y3_measurelands_w5_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 3 · Week 6 (Minute Clockworks) — 15 questions (5 per lesson):
// five-minute time (L1) → read to the minute (L2) → build any time (L3).
function buildY3MeasurelandsWeek6WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  // Lessons 2 and 3 both read clocks, so a lesson that repeats an earlier clock is drawn again.
  const lessonTasks = drawLessonsWithoutRepeats([
    () => buildY3MeasurelandsWeek6Lesson1QuizTasks().slice(0, questionsPerLesson),
    () => buildY3MeasurelandsWeek6Lesson2QuizTasks().slice(0, questionsPerLesson),
    () => buildY3MeasurelandsWeek6Lesson3QuizTasks().slice(0, questionsPerLesson),
  ]).map((tasks, index) => ({ lessonNumber: (index + 1) as 1 | 2 | 3, tasks }));

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y3 Week 6 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y3w6mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y3_measurelands_w6_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 3 · Week 7 (Perimeter) — 15 questions (5 per lesson):
// around the edge (L1) → trace the boundary (L2) → explore perimeter (L3).
function buildY3MeasurelandsWeek7WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY3MeasurelandsWeek7Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY3MeasurelandsWeek7Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY3MeasurelandsWeek7Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y3 Week 7 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y3w7mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y3_measurelands_w7_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 3 · Week 8 (Measurement Mastery) — 15 questions (5 per lesson), from the week's
// own lessons: estimate and check (L1) → time reasoning (L2) → angle mission (L3).
function buildY3MeasurelandsWeek8WeeklyQuizQuestions(questionsPerLesson: number): QuizQuestion[] {
  const lessonTasks: Array<{ lessonNumber: 1 | 2 | 3; tasks: PracticeTask[] }> = [
    { lessonNumber: 1, tasks: buildY3MeasurelandsWeek8Lesson1QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 2, tasks: buildY3MeasurelandsWeek8Lesson2QuizTasks().slice(0, questionsPerLesson) },
    { lessonNumber: 3, tasks: buildY3MeasurelandsWeek8Lesson3QuizTasks().slice(0, questionsPerLesson) },
  ];

  lessonTasks.forEach(({ lessonNumber, tasks }) => {
    if (tasks.length !== questionsPerLesson) {
      throw new Error(
        `[MeasurelandsWeeklyQuiz] Y3 Week 8 Lesson ${lessonNumber} expected ${questionsPerLesson} questions, received ${tasks.length}.`,
      );
    }
  });

  return lessonTasks.flatMap(({ lessonNumber, tasks }, lessonIndex) =>
    tasks.map((task, questionIndex) =>
      buildGroundQuizQuestion(
        `y3w8mq${lessonIndex * questionsPerLesson + questionIndex + 1}`,
        lessonNumber,
        `y3_measurelands_w8_l${lessonNumber}_q${questionIndex + 1}`,
        task as GroundQuizPracticeTask
      )
    )
  );
}

// Measurelands · Level 1 · Week 7 — 15 questions (5 per lesson):
// yesterday (L1) → today (L2) → tomorrow (L3).
function buildY1MeasurelandsWeek7WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildY1MeasurelandsWeek7QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Y1 Week 7 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `y1w7mq${index + 1}`,
      lessonNumber,
      `y1_measurelands_w7_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildMeasurelandsWeek2WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildMeasurelandsWeek2QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Week 2 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `mw2q${index + 1}`,
      lessonNumber,
      `measurelands_w2_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildMeasurelandsWeek3WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildMeasurelandsWeek3QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Week 3 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `mw3q${index + 1}`,
      lessonNumber,
      `measurelands_w3_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildMeasurelandsWeek4WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildMeasurelandsWeek4QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Week 4 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `mw4q${index + 1}`,
      lessonNumber,
      `measurelands_w4_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildMeasurelandsWeek5WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildMeasurelandsWeek5QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Week 5 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `mw5q${index + 1}`,
      lessonNumber,
      `measurelands_w5_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildMeasurelandsWeek6WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildMeasurelandsWeek6QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Week 6 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `mw6q${index + 1}`,
      lessonNumber,
      `measurelands_w6_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildMeasurelandsWeek7WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildMeasurelandsWeek7QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Week 7 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `mw7q${index + 1}`,
      lessonNumber,
      `measurelands_w7_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}

function buildMeasurelandsWeek8WeeklyQuizQuestions(
  questionsPerLesson: number
): QuizQuestion[] {
  const totalExpected = questionsPerLesson * 3;
  const tasks = buildMeasurelandsWeek8QuizTasks();
  if (tasks.length !== totalExpected) {
    throw new Error(
      `[MeasurelandsWeeklyQuiz] Week 8 expected ${totalExpected} questions, received ${tasks.length}.`
    );
  }
  return tasks.map((task, index) => {
    const lessonNumber = (Math.floor(index / questionsPerLesson) + 1) as 1 | 2 | 3;
    return buildGroundQuizQuestion(
      `mw8q${index + 1}`,
      lessonNumber,
      `measurelands_w8_l${lessonNumber}_q${(index % questionsPerLesson) + 1}`,
      task as GroundQuizPracticeTask
    );
  });
}



function derivedPlaceValueBuilderAnswer(questionData: Extract<Year2QuestionData, { kind: "place_value_builder" }>) {
  if (questionData.mode === "identify_number") return questionData.targetNumber;
  const place = questionData.place ?? "ones";
  const count =
    place === "hundred_thousands"
      ? questionData.hundredThousands ?? 0
      : place === "ten_thousands"
      ? questionData.tenThousands ?? 0
      : place === "thousands"
      ? questionData.thousands ?? 0
      : place === "hundreds"
      ? questionData.hundreds ?? 0
      : place === "tens"
      ? questionData.tens ?? 0
      : questionData.ones ?? 0;
  if (questionData.mode === "identify_place") return count;
  if (place === "hundred_thousands") return count * 100000;
  if (place === "ten_thousands") return count * 10000;
  if (place === "thousands") return count * 1000;
  if (place === "hundreds") return count * 100;
  if (place === "tens") return count * 10;
  return count;
}

function toQuizQuestionFromYear2Data(
  questionData: Year2QuestionData,
  lessonNumber: number,
  skill: string,
  index: number,
  questionIndexInLesson: number
): QuizQuestion | null {
  const useTyped = questionIndexInLesson === 4;

  if (questionData.kind === "multiple_choice" || questionData.kind === "typed_response") {
    return toYear2QuizQuestion(
      questionData as Year2MultipleChoiceQuestion | Year2TypedResponseQuestion,
      lessonNumber,
      skill,
      index
    );
  }

  if (questionData.kind === "place_value_builder") {
    const prompt =
      questionData.mode === "missing_mab_part"
        ? `The number is ${questionData.targetNumber}. The MAB shows ${placeValueSummary(questionData)}. What is the missing value?`
        : questionData.mode === "identify_place"
        ? `The MAB shows ${placeValueSummary(questionData)}. How many ${questionData.place ?? "ones"} are shown?`
        : `The MAB shows ${placeValueSummary(questionData)}. What number is shown?`;
    const expectedAnswer = derivedPlaceValueBuilderAnswer(questionData);
    const options = numericOptionStrings(
      expectedAnswer,
      Math.max(10, expectedAnswer > 99 ? 100 : 10)
    );

    return useTyped
      ? {
          id: `q${index}`,
          lessonNumber,
          skill,
          kind: "typed",
          prompt,
          correctValue: String(expectedAnswer),
          responseType: "number",
          placeholder:
            questionData.mode === "missing_mab_part"
              ? "Type the missing value"
              : questionData.mode === "identify_place"
              ? "Type the count"
              : "Type the number",
        }
      : {
          id: `q${index}`,
          lessonNumber,
          skill,
          kind: "mcq",
          prompt,
          options,
          correctIndex: options.findIndex((option) => option === String(expectedAnswer)),
        };
  }

  if (questionData.kind === "partition_expand") {
    if (questionData.mode === "partition" || questionData.mode === "expand") {
      const target = questionData.target;
      const answerText = formatPartitionParts([
        questionData.standard.thousands,
        questionData.standard.hundreds,
        questionData.standard.tens,
        questionData.standard.ones,
      ]);
      const options = shuffle([answerText, ...buildIncorrectPartitionOptions(target)]);
      return useTyped
        ? {
            id: `q${index}`,
            lessonNumber,
            skill,
            kind: "typed",
            prompt: `What digit is in the tens column in ${target}?`,
            correctValue: String(questionData.standard.tens / 10),
            responseType: "number",
            placeholder: "Type the digit",
          }
        : {
            id: `q${index}`,
            lessonNumber,
            skill,
            kind: "mcq",
            prompt: `Which expanded form matches ${target}?`,
            options,
            correctIndex: options.findIndex((option) => option === answerText),
            expectedNumericValue: target,
          };
    }

    if (questionData.mode === "flexible_partition") {
      const answer = buildAlternativePartition(questionData);
      const options = shuffle([answer, ...buildIncorrectPartitionOptions(questionData.target)]);
      return {
        id: `q${index}`,
        lessonNumber,
        skill,
        kind: "mcq",
        prompt: `Which is a different way to partition ${questionData.target}?`,
        options,
        correctIndex: options.findIndex((option) => option === answer),
        expectedNumericValue: questionData.target,
      };
    }
  }

  if (questionData.kind === "number_order") {
    const askSmallest = questionIndexInLesson % 2 === 0;
    const answer = String(askSmallest ? Math.min(...questionData.numbers) : Math.max(...questionData.numbers));
    const options = shuffle(questionData.numbers.map(String));
    return useTyped
      ? {
          id: `q${index}`,
          lessonNumber,
          skill,
          kind: "typed",
          prompt: `${askSmallest ? "Type the smallest" : "Type the largest"} number: ${questionData.numbers.join(", ")}`,
          correctValue: answer,
          responseType: "number",
          placeholder: "Type the number",
        }
      : {
          id: `q${index}`,
          lessonNumber,
          skill,
          kind: "mcq",
          prompt: `${askSmallest ? "Which number is the smallest" : "Which number is the largest"}: ${questionData.numbers.join(", ")}?`,
          options,
          correctIndex: options.findIndex((option) => option === answer),
        };
  }

  if (questionData.kind === "number_line") {
    const rangePadding = Math.max(questionData.step * 2, 20);
    return {
      id: `q${index}`,
      lessonNumber,
      skill,
      kind: "numberLineTap",
      prompt: questionData.prompt,
      line: {
        min:
          questionData.mode === "rounding"
            ? Math.max(0, questionData.expected - rangePadding)
            : questionData.min,
        max:
          questionData.mode === "rounding"
            ? questionData.expected + rangePadding
            : questionData.max,
        target: questionData.expected,
        showTargetLabel: false,
      },
    };
  }

  if (questionData.kind === "equal_groups") {
    const options = questionData.options.map(String);
    return {
      id: `q${index}`,
      lessonNumber,
      skill,
      kind: useTyped ? "typed" : "mcq",
      prompt: questionData.prompt,
      correctValue: useTyped ? String(questionData.answer) : undefined,
      options: useTyped ? undefined : options,
      correctIndex: useTyped ? undefined : options.findIndex((option) => option === String(questionData.answer)),
      visual: {
        type: "rows",
        rows: Array.from({ length: questionData.groups }, () => questionData.itemsPerGroup),
        dotSize: 16,
        gap: 8,
        rowGap: 12,
      },
    };
  }

  if (questionData.kind === "arrays") {
    const visual = {
      type: "dots" as const,
      count: questionData.rows * questionData.columns,
      cols: questionData.columns,
      rows: questionData.rows,
      dotSize: 16,
      gap: 8,
    };

    if (questionData.mode === "repeated_addition" && questionData.repeatedAddition) {
      const options = questionData.options.map(String);
      return {
        id: `q${index}`,
        lessonNumber,
        skill,
        kind: "mcq",
        prompt: questionData.prompt,
        options,
        correctIndex: options.findIndex((option) => option === questionData.repeatedAddition),
        visual,
      };
    }

    const options = questionData.options.map(String);
    return {
      id: `q${index}`,
      lessonNumber,
      skill,
      kind: useTyped ? "typed" : "mcq",
      prompt: questionData.prompt,
      correctValue: useTyped ? String(questionData.answer) : undefined,
      options: useTyped ? undefined : options,
      correctIndex: useTyped ? undefined : options.findIndex((option) => option === String(questionData.answer)),
      visual,
    };
  }

  if (questionData.kind === "division_groups") {
    const options = questionData.options.map(String);
    return {
      id: `q${index}`,
      lessonNumber,
      skill,
      kind: useTyped ? "typed" : "mcq",
      prompt: questionData.prompt,
      correctValue: useTyped ? String(questionData.answer) : undefined,
      options: useTyped ? undefined : options,
      correctIndex: useTyped ? undefined : options.findIndex((option) => option === String(questionData.answer)),
      visual: {
        type: "rows",
        rows: Array.from({ length: questionData.groups }, () => questionData.groupSize),
        dotSize: 16,
        gap: 8,
        rowGap: 12,
      },
    };
  }

  if (questionData.kind === "fact_family") {
    if (questionData.mode === "write_sentences") {
      return {
        id: `q${index}`,
        lessonNumber,
        skill,
        kind: "typed",
        prompt: questionData.prompt,
        correctValue: questionData.answers.join(" | "),
        visual: questionData.visual
          ? {
              type: "dots",
              count: questionData.visual.rows * questionData.visual.columns,
              cols: questionData.visual.columns,
              rows: questionData.visual.rows,
              dotSize: 16,
              gap: 8,
            }
          : undefined,
      };
    }

    return {
      id: `q${index}`,
      lessonNumber,
      skill,
      kind: "mcq",
      prompt: questionData.prompt,
      options: questionData.options,
      correctIndex: questionData.options.findIndex((option) => option === questionData.answers[0]),
      visual: questionData.visual
        ? {
            type: "dots",
            count: questionData.visual.rows * questionData.visual.columns,
            cols: questionData.visual.columns,
            rows: questionData.visual.rows,
            dotSize: 16,
            gap: 8,
          }
        : undefined,
    };
  }

  if (questionData.kind === "skip_count") {
    const options = questionData.options.map(String);
    return {
      id: `q${index}`,
      lessonNumber,
      skill,
      kind: useTyped ? "typed" : "mcq",
      prompt: questionData.prompt,
      correctValue: useTyped ? String(questionData.answer) : undefined,
      options: useTyped ? undefined : options,
      correctIndex: useTyped ? undefined : options.findIndex((option) => option === String(questionData.answer)),
      visual: questionData.visualGroups?.length
        ? {
            type: "rows",
            rows: questionData.visualGroups,
            dotSize: 16,
            gap: 8,
            rowGap: 12,
          }
        : undefined,
    };
  }

  if (questionData.kind === "mixed_word_problem") {
    const options = questionData.options.map(String);
    return {
      id: `q${index}`,
      lessonNumber,
      skill,
      kind: useTyped ? "typed" : "mcq",
      prompt: questionData.prompt,
      correctValue: useTyped ? String(questionData.answer) : undefined,
      options: useTyped ? undefined : options,
      correctIndex: useTyped ? undefined : options.findIndex((option) => option === String(questionData.answer)),
    };
  }

  if (questionData.kind === "odd_even_sort") {
    if (questionData.mode === "pattern" && questionData.patternOptions && questionData.patternAnswer) {
      return {
        id: `q${index}`,
        lessonNumber,
        skill,
        kind: "mcq",
        prompt: "What pattern do you notice?",
        options: questionData.patternOptions,
        correctIndex: questionData.patternOptions.findIndex(
          (option) => option === questionData.patternAnswer
        ),
      };
    }

    const targetBucket = questionIndexInLesson % 2 === 0 ? "even" : "odd";
    const candidates = questionData.numbers
      .map((value, itemIndex) => ({
        value,
        label: questionData.labels?.[itemIndex] ?? String(value),
      }))
      .filter(({ value }) => (targetBucket === "even" ? value % 2 === 0 : value % 2 !== 0));
    const answer = candidates[0]?.label ?? (questionData.labels?.[0] ?? String(questionData.numbers[0]));
    const options = shuffle(
      questionData.numbers
        .map((value, itemIndex) => questionData.labels?.[itemIndex] ?? String(value))
        .slice(0, 4)
    );
    if (!options.includes(answer)) options[0] = answer;
    return {
      id: `q${index}`,
      lessonNumber,
      skill,
      kind: "mcq",
      prompt:
        questionData.mode === "odd_even_sums"
          ? `Which sum has a ${targetBucket} answer?`
          : `Which number is ${targetBucket}?`,
      options,
      correctIndex: options.findIndex((option) => option === answer),
    };
  }

  if (questionData.kind === "review_quiz") {
    return toQuizQuestionFromYear2Data(
      questionData.question,
      lessonNumber,
      questionData.activityType,
      index,
      questionIndexInLesson
    );
  }

  if ("options" in questionData && Array.isArray(questionData.options) && "answer" in questionData) {
    const options = questionData.options.map(String);
    const answer = String(questionData.answer);
    const expectsNumericAnswer = isNumericAnswerValue(answer);
    return {
      id: `q${index}`,
      lessonNumber,
      skill,
      kind: useTyped ? "typed" : "mcq",
      prompt: questionData.prompt,
      correctValue: useTyped ? answer : undefined,
      responseType: useTyped && expectsNumericAnswer ? "number" : undefined,
      placeholder:
        useTyped && expectsNumericAnswer
          ? "Type the number"
          : useTyped
            ? "Type your answer"
            : undefined,
      options: useTyped ? undefined : options,
      correctIndex: useTyped ? undefined : options.findIndex((option) => option === answer),
    };
  }

  return null;
}

function isQuizQuestionCorrect(
  q: QuizQuestion,
  quizAnswers: Record<string, number>,
  quizTyped: Record<string, string>,
  quizLineAnswers: Record<string, number>,
  quizChartDone: Record<string, boolean>,
  quizMabAnswers: Record<string, { tens: number; ones: number; touched: boolean }>,
  quizMoneyAnswers: Record<string, { attempted: boolean; correct: boolean }>,
  quizLessonActivityResults: Record<string, QuizActivityResult>
) {
  if (q.kind === "lessonActivity" || q.kind === "practiceTask") {
    return quizLessonActivityResults[q.id]?.correct === true;
  }
  if (q.kind === "typed") {
    return typedQuizAnswerCorrect(quizTyped[q.id] ?? "", q.correctValue, q.acceptedValues, {
      decimalPlaces: q.decimalPlaces,
      exactText: q.exactText,
    });
  }
  if (q.kind === "numberLineTap" || q.kind === "numberLineJump") {
    const picked = quizLineAnswers[q.id];
    const target = q.line?.target;
    return typeof picked === "number" && picked === target;
  }
  if (q.kind === "chartFill") {
    return quizChartDone[q.id] === true;
  }
  if (q.kind === "mab") {
    const ans = quizMabAnswers[q.id];
    const target = q.mab?.target ?? 0;
    return !!ans && ans.tens * 10 + ans.ones === target;
  }
  if (q.kind === "moneyMake" || q.kind === "moneyChange" || q.kind === "moneyEnough") {
    return quizMoneyAnswers[q.id]?.correct === true;
  }
  const chosen = quizAnswers[q.id];
  if (
    typeof chosen === "number" &&
    Array.isArray(q.options) &&
    typeof q.expectedNumericValue === "number"
  ) {
    return additiveAnswerMatchesTarget(q.options[chosen], q.expectedNumericValue);
  }
  return chosen === q.correctIndex;
}

function buildLessonBreakdown(
  questions: QuizQuestion[],
  quizAnswers: Record<string, number>,
  quizTyped: Record<string, string>,
  quizLineAnswers: Record<string, number>,
  quizChartDone: Record<string, boolean>,
  quizMabAnswers: Record<string, { tens: number; ones: number; touched: boolean }>,
  quizMoneyAnswers: Record<string, { attempted: boolean; correct: boolean }>,
  quizLessonActivityResults: Record<string, QuizActivityResult>,
  questionsPerLesson: number,
  lessonTitleLookup?: Record<number, string>
): LessonBreakdown[] {
  const breakdown = new Map<number, LessonBreakdown>();

  questions.forEach((q, index) => {
    const lessonNumber = q.lessonNumber ?? Math.floor(index / questionsPerLesson) + 1;
    const current = breakdown.get(lessonNumber) ?? {
      lessonNumber,
      lessonTitle: lessonTitleLookup?.[lessonNumber],
      correct: 0,
      total: 0,
      percent: 0,
      skill: q.skill,
    };
    current.total += 1;
    if (isQuizQuestionCorrect(
      q,
      quizAnswers,
      quizTyped,
      quizLineAnswers,
      quizChartDone,
      quizMabAnswers,
      quizMoneyAnswers,
      quizLessonActivityResults
    )) {
      current.correct += 1;
    }
    if (!current.skill && q.skill) current.skill = q.skill;
    if (!current.lessonTitle && lessonTitleLookup?.[lessonNumber]) {
      current.lessonTitle = lessonTitleLookup[lessonNumber];
    }
    breakdown.set(lessonNumber, current);
  });

  return Array.from(breakdown.values())
    .sort((a, b) => a.lessonNumber - b.lessonNumber)
    .map((item) => ({
      ...item,
      percent: item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0,
    }));
}

function buildQuizQuestionResults(
  questions: QuizQuestion[],
  quizAnswers: Record<string, number>,
  quizTyped: Record<string, string>,
  quizLineAnswers: Record<string, number>,
  quizChartDone: Record<string, boolean>,
  quizMabAnswers: Record<string, { tens: number; ones: number; touched: boolean }>,
  quizMoneyAnswers: Record<string, { attempted: boolean; correct: boolean }>,
  quizLessonActivityResults: Record<string, QuizActivityResult>
): TeacherAttemptQuestion[] {
  return questions.map((q) => {
    let selectedAnswer: string | null = null;
    let correctAnswer: string | null = null;

    if (q.kind === "typed") {
      selectedAnswer = (quizTyped[q.id] ?? "").trim() || null;
      correctAnswer = q.correctValue ?? q.acceptedValues?.[0] ?? null;
    } else if (q.kind === "mcq" || q.kind === "ordering" || q.kind === "audio") {
      const selectedIndex = quizAnswers[q.id];
      // A Ground podium can be built in an order none of the choices list: that order is the answer given.
      selectedAnswer =
        (typeof selectedIndex === "number" && Array.isArray(q.options) ? q.options[selectedIndex] ?? null : null) ?? (quizTyped[q.id]?.trim() || null);
      correctAnswer =
        typeof q.correctIndex === "number" && Array.isArray(q.options) ? q.options[q.correctIndex] ?? null : null;
    } else if (q.kind === "numberLineTap" || q.kind === "numberLineJump") {
      selectedAnswer = typeof quizLineAnswers[q.id] === "number" ? String(quizLineAnswers[q.id]) : null;
      correctAnswer = typeof q.line?.target === "number" ? String(q.line.target) : null;
    } else if (q.kind === "chartFill") {
      selectedAnswer = quizChartDone[q.id] ? "completed" : null;
      correctAnswer = "completed";
    } else if (q.kind === "mab") {
      const answer = quizMabAnswers[q.id];
      selectedAnswer = answer ? String(answer.tens * 10 + answer.ones) : null;
      correctAnswer = typeof q.mab?.target === "number" ? String(q.mab.target) : null;
    } else if (q.kind === "moneyMake") {
      const result = quizMoneyAnswers[q.id];
      selectedAnswer = result?.attempted ? (result.correct ? "correct" : "incorrect") : null;
      correctAnswer = "correct";
    } else if (q.kind === "moneyChange") {
      const result = quizMoneyAnswers[q.id];
      selectedAnswer = result?.attempted ? (result.correct ? "correct" : "incorrect") : null;
      correctAnswer = typeof q.moneyChange?.answer === "number" ? String(q.moneyChange.answer) : "correct";
    } else if (q.kind === "moneyEnough") {
      const result = quizMoneyAnswers[q.id];
      selectedAnswer = result?.attempted ? (result.correct ? "correct" : "incorrect") : null;
      correctAnswer = q.moneyEnough?.answer ?? "correct";
    } else if (q.kind === "lessonActivity" || q.kind === "practiceTask") {
      const result = quizLessonActivityResults[q.id];
      const taskAnswer = q.practiceTask ? practiceTaskAnswerLabel(q.practiceTask, result?.response) : null;
      // A lesson-engine order ("Order from smallest to largest") has no single "answer": its right order is named.
      correctAnswer = q.questionData ? ("answer" in q.questionData ? String(q.questionData.answer) : getQuestionCorrectAnswer(q.questionData)) : taskAnswer;
      selectedAnswer = result?.attempted
        ? (q.practiceTask && result.response ? practiceTaskChoiceLabel(q.practiceTask, result.response) : result.response) ??
          (result.correct ? correctAnswer : null)
        : null;
    }

    const correct = isQuizQuestionCorrect(
      q,
      quizAnswers,
      quizTyped,
      quizLineAnswers,
      quizChartDone,
      quizMabAnswers,
      quizMoneyAnswers,
      quizLessonActivityResults
    );
    if (
      correct &&
      typeof q.expectedNumericValue === "number" &&
      selectedAnswer !== null &&
      additiveAnswerMatchesTarget(selectedAnswer, q.expectedNumericValue)
    ) {
      correctAnswer = selectedAnswer;
    }

    return {
      questionId: q.id,
      prompt: q.prompt,
      lessonTag: q.lessonTag != null ? String(q.lessonTag) : null,
      skillTag: q.skill ?? q.quizMeta?.type ?? null,
      selectedAnswer,
      correctAnswer,
      correct,
    };
  });
}

/** The answer a child would recognise for a quiz task, or null when there is no single answer to show. */
function practiceTaskAnswerLabel(task: PracticeTask, response?: string | null): string | null {
  try {
    return level1Answer(task, response);
  } catch {
    return null;
  }
}

/** Tasks report a chosen option by id; the review shows that option's label instead. */
function practiceTaskChoiceLabel(task: PracticeTask, response: string): string {
  const choices = [
    ...(("options" in task && Array.isArray(task.options)) ? task.options : []),
    ...(("items" in task && Array.isArray(task.items)) ? task.items : []),
  ] as { id?: unknown; label?: unknown }[];
  const match = choices.find((choice) => String(choice.id) === response && typeof choice.label === "string");
  return typeof match?.label === "string" ? match.label : response;
}

function buildQuizMistakeReviewItems(
  questions: QuizQuestion[],
  quizAnswers: Record<string, number>,
  quizTyped: Record<string, string>,
  quizLineAnswers: Record<string, number>,
  quizChartDone: Record<string, boolean>,
  quizMabAnswers: Record<string, { tens: number; ones: number; touched: boolean }>,
  quizMoneyAnswers: Record<string, { attempted: boolean; correct: boolean }>,
  quizLessonActivityResults: Record<string, QuizActivityResult>,
  weekNumber: number,
  lessonTitleLookup?: Record<number, string>,
  /** Review cards that replay the method and say the real line: Ground and Level 1, Level 2 and 3 Number, or the realms. */
  showMeWhyCards: false | QuizShowMeWhyCards = false
): MistakeReviewItem[] {
  return buildQuizQuestionResults(
    questions,
    quizAnswers,
    quizTyped,
    quizLineAnswers,
    quizChartDone,
    quizMabAnswers,
    quizMoneyAnswers,
    quizLessonActivityResults
  ).flatMap((result, index) => {
    if (result.correct) return [];
    const question = questions[index];
    const lessonNumber =
      question?.lessonNumber ??
      question?.lessonTag ??
      (result.lessonTag ? Number(result.lessonTag) : null);
    const safeLessonNumber = typeof lessonNumber === "number" && Number.isFinite(lessonNumber) ? lessonNumber : null;
    // Hands-on items show what the card reported, in words, as the lesson wrong-answer sheet does.
    const task = question?.kind === "practiceTask" ? question.practiceTask : undefined;
    const taskReview = task ? practiceTaskReview(task, quizLessonActivityResults[question!.id]?.review) : null;
    const studentAnswer = taskReview?.studentAnswer ?? reviewAnswerText(result.selectedAnswer, task);
    const correctAnswer = taskReview?.correctAnswer ?? reviewAnswerText(result.correctAnswer, task);
    const explanation = question?.feedbackIncorrect ?? taskReview?.explanation;
    const why = showMeWhyCards ? quizShowMeWhy(showMeWhyCards, question, studentAnswer, correctAnswer) : null;
    return [{
      id: result.questionId ?? question?.id ?? `quiz-mistake-${index + 1}`,
      questionNumber: index + 1,
      prompt: result.prompt || question?.prompt || "Quiz question",
      studentAnswer,
      correctAnswer,
      explanation: why
        ? (showMeWhyCards === "realm-say-once" && why.line ? why.line : joinLines([why.line, question?.feedbackIncorrect])) || (correctAnswer ? `The answer is ${correctAnswer}.` : null)
        : explanation ?? "Review the key idea, then continue your adventure.",
      replay: why?.plan ?? null,
      week: weekNumber,
      lesson: safeLessonNumber,
      lessonTitle: safeLessonNumber ? lessonTitleLookup?.[safeLessonNumber] ?? null : null,
      skillLabel: result.skillTag ?? question?.skill ?? null,
    }];
  });
}

/**
 * The replay and line for one quiz question: Ground and Level 1 from its task or its picture;
 * Level 2 and 3 Number from its prompt and picture.
 */
/**
 * "realm-say-once": Level 3 Measurelands says the method once, as its lesson sheets do: the replay's own line,
 * without the question's tip in other words.
 */
type QuizShowMeWhyCards = "ground-level1" | "level2-3" | "realm" | "realm-say-once";

function quizShowMeWhy(cards: QuizShowMeWhyCards, question: QuizQuestion | undefined, picked: string | null | undefined, correctAnswer: string | null | undefined) {
  if (!question) return null;
  if (cards === "level2-3") { const why = showMeWhyNumberQuiz(question); return { plan: why.plan, line: why.say }; }
  if (cards === "realm" || cards === "realm-say-once") return question.practiceTask ? showMeWhyRealmReview(question.practiceTask, { picked, correctAnswer }, cards === "realm-say-once") : null;
  if (question.practiceTask) return showMeWhyReview(question.practiceTask, { picked, correctAnswer });
  const why = showMeWhyForQuizVisual(question.visual as QuizVisual | undefined, correctAnswer);
  return { plan: why.plan, line: why.say };
}

function getWeakestLessonBreakdown(items: LessonBreakdown[]): LessonBreakdown | null {
  if (items.length === 0) return null;
  return [...items].sort((a, b) => {
    if (a.percent !== b.percent) return a.percent - b.percent;
    if (a.correct !== b.correct) return a.correct - b.correct;
    return a.lessonNumber - b.lessonNumber;
  })[0] ?? null;
}

function getLowestLessonBreakdowns(items: LessonBreakdown[]): LessonBreakdown[] {
  if (items.length === 0) return [];
  const sorted = [...items].sort((a, b) => {
    if (a.percent !== b.percent) return a.percent - b.percent;
    if (a.correct !== b.correct) return a.correct - b.correct;
    return a.lessonNumber - b.lessonNumber;
  });
  const lowest = sorted[0];
  if (!lowest) return [];
  return sorted.filter(
    (item) => item.percent === lowest.percent && item.correct === lowest.correct
  );
}

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function uniqueInts(n: number, min: number, max: number, avoid: number[] = []) {
  const set = new Set<number>();
  const avoidSet = new Set(avoid);
  while (set.size < n) {
    const x = randInt(min, max);
    if (!avoidSet.has(x)) set.add(x);
  }
  return Array.from(set);
}

const WORDS_0_20 = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
];

function toWord(n: number) {
  if (n <= 20) return WORDS_0_20[n];
  const tens = Math.floor(n / 10) * 10;
  const ones = n % 10;
  const tensWord: Record<number, string> = {
    30: "thirty",
    40: "forty",
    50: "fifty",
  };
  if (n < 30) return ones === 0 ? "twenty" : `twenty-${WORDS_0_20[ones]}`;
  if (n % 10 === 0) return tensWord[tens] ?? String(n);
  if (tensWord[tens]) return `${tensWord[tens]}-${WORDS_0_20[ones]}`;
  return String(n);
}

function makeFindNumberQuestion(min: number, max: number): QuizQuestion {
  const answer = randInt(min, max);
  const distractors = uniqueInts(3, min, max, [answer]);
  const options = shuffle([answer, ...distractors]).map(String);
  const correctIndex = options.indexOf(String(answer));
  return {
    id: "",
    kind: "audio",
    prompt: "Tap Listen, then choose the number you hear.",
    options,
    correctIndex,
    audioText: String(answer),
  };
}

function makeAudioPickQuestion(min: number, max: number): QuizQuestion {
  const answer = randInt(min, max);
  const distractors = uniqueInts(3, min, max, [answer]);
  const options = shuffle([answer, ...distractors]).map(String);
  const correctIndex = options.indexOf(String(answer));
  return {
    id: "",
    kind: "audio",
    prompt: "Tap Listen, then choose the number you hear.",
    options,
    correctIndex,
    audioText: String(answer),
  };
}

function makeBeforeAfterQuestion(min: number, max: number): QuizQuestion {
  const target = randInt(min + 1, max - 1);
  const askAfter = Math.random() < 0.5;
  const answer = askAfter ? target + 1 : target - 1;
  const distractors = uniqueInts(3, min, max, [answer]);
  const options = shuffle([answer, ...distractors]).map(String);
  const correctIndex = options.indexOf(String(answer));
  return {
    id: "",
    kind: "mcq",
    prompt: askAfter
      ? `What number comes after ${target}?`
      : `What number comes before ${target}?`,
    options,
    correctIndex,
  };
}

function makeTensOnesQuestion(min: number, max: number): QuizQuestion {
  const target = randInt(min, max);
  const tens = Math.floor(target / 10);
  const ones = target % 10;
  const correct = `${tens} tens, ${ones} ones`;
  const options = new Set<string>([correct]);
  while (options.size < 4) {
    const dt = randInt(1, 9);
    const do1 = randInt(0, 9);
    options.add(`${dt} tens, ${do1} ones`);
  }
  const list = shuffle(Array.from(options));
  const correctIndex = list.indexOf(correct);
  return {
    id: "",
    kind: "mcq",
    prompt: `${target} = ?`,
    options: list,
    correctIndex,
  };
}

function makePartitionTensOnesQuestion(min: number, max: number): QuizQuestion {
  const target = randInt(min, max);
  const tens = Math.floor(target / 10) * 10;
  const ones = target - tens;
  const correct = `${tens} + ${ones}`;
  const options = new Set<string>([correct]);
  while (options.size < 4) {
    const a = randInt(10, target - 1);
    const b = randInt(1, target - 1);
    if (a + b === target) continue;
    options.add(`${a} + ${b}`);
  }
  const list = shuffle(Array.from(options));
  const correctIndex = list.indexOf(correct);
  return {
    id: "",
    kind: "mcq",
    prompt: `Partition ${target}`,
    options: list,
    correctIndex,
  };
}

function makeMatchRepresentationQuestion(min: number, max: number): QuizQuestion {
  const target = randInt(min, max);
  const tens = Math.floor(target / 10);
  const ones = target % 10;
  const distractors = uniqueInts(3, min, max, [target]);
  const options = shuffle([target, ...distractors]).map(String);
  const correctIndex = options.indexOf(String(target));
  return {
    id: "",
    kind: "mcq",
    prompt: `${tens} tens and ${ones} ones is:`,
    options,
    correctIndex,
  };
}

function makeMabBuildQuestion(min: number, max: number): QuizQuestion {
  const target = randInt(min, max);
  return {
    id: "",
    kind: "mab",
    prompt: "Build the number.",
    mab: {
      target,
      maxTens: 9,
      maxOnes: 9,
    },
  };
}

function makeCountDotsQuestion(minCount: number, maxCount: number): QuizQuestion {
  const count = randInt(minCount, maxCount);
  const layout = makeDotsLayout(maxCount);
  const set = new Set<number>([count]);
  while (set.size < 4) {
    set.add(randInt(minCount, maxCount));
  }
  const options = shuffle(Array.from(set)).map(String);
  const correctIndex = options.indexOf(String(count));
  return {
    id: "",
    kind: "mcq",
    prompt: "How many counters?",
    options,
    correctIndex,
    visual: {
      type: "dots",
      count,
      cols: layout.cols,
      rows: layout.rows,
      dotSize: layout.dotSize,
      gap: layout.gap,
    },
  };
}

function makeLargestQuestion(min: number, max: number): QuizQuestion {
  const nums = uniqueInts(4, min, max);
  const answer = Math.max(...nums);
  const options = shuffle(nums).map(String);
  const correctIndex = options.indexOf(String(answer));
  return {
    id: "",
    kind: "mcq",
    prompt: "Which number is the largest?",
    options,
    correctIndex,
  };
}

function makeOrderQuestion(min: number, max: number): QuizQuestion {
  const nums = uniqueInts(3, min, max);
  const sorted = [...nums].sort((a, b) => a - b);
  const correct = sorted.join(", ");
  const wrong1 = shuffle(nums).join(", ");
  const wrong2 = shuffle(nums).join(", ");
  const wrong3 = shuffle(nums).join(", ");
  const options = shuffle([correct, wrong1, wrong2, wrong3]);
  const correctIndex = options.indexOf(correct);
  return {
    id: "",
    kind: "mcq",
    prompt: "Which list is in order (smallest → largest)?",
    options,
    correctIndex,
  };
}

function makeSequenceQuestion(min: number, max: number): QuizQuestion {
  const start = randInt(min, max - 3);
  const answer = start + 2;
  const distractors = uniqueInts(3, min, max, [answer]);
  const options = shuffle([answer, ...distractors]).map(String);
  const correctIndex = options.indexOf(String(answer));
  return {
    id: "",
    kind: "mcq",
    prompt: `What number comes next? ${start}, ${start + 1}, __, ${start + 3}`,
    options,
    correctIndex,
  };
}

function makeTypeNumberQuestion(min: number, max: number): QuizQuestion {
  const answer = randInt(min, max);
  return {
    id: "",
    kind: "typed",
    prompt: `Enter the numeral for ${toWord(answer)}.`,
    correctValue: String(answer),
    responseType: "number",
  };
}

function makeNumberLineTapQuestion(min: number, max: number): QuizQuestion {
  const target = randInt(min, max);
  return {
    id: "",
    kind: "numberLineTap",
    prompt: "Tap where the number belongs.",
    line: { min, max, target },
  };
}

function makeNumberLineJumpQuestion(min: number, max: number): QuizQuestion {
  const start = randInt(min, max - 10);
  const up = Math.random() < 0.5;
  const step = Math.random() < 0.5 ? 1 : 10;
  const jumps = randInt(2, 6);
  const target = Math.min(max, Math.max(min, start + (up ? 1 : -1) * step * jumps));
  return {
    id: "",
    kind: "numberLineJump",
    prompt: `Jump ${up ? "forward" : "back"} ${step}s.`,
    line: { min, max, target, start, steps: [step, -step] },
  };
}

function makeChartFillQuestion(min: number, max: number): QuizQuestion {
  const missing = uniqueInts(6, min, max);
  return {
    id: "",
    kind: "chartFill",
    prompt: "Fill the missing numbers.",
    chart: { min, max, missing },
  };
}

function pickStartForStep(step: number, min: number, max: number) {
  if (step === 2) {
    const first = min % 2 === 0 ? min : min + 1;
    const count = Math.max(1, Math.floor((max - first) / 2) + 1);
    return first + 2 * randInt(0, count - 1);
  }
  if (step === 5) {
    let first = min;
    if (first % 10 !== 5) first += (15 - (first % 10)) % 10;
    const count = Math.max(1, Math.floor((max - first) / 10) + 1);
    return first + 10 * randInt(0, count - 1);
  }
  if (step === 10) {
    const first = min + ((10 - (min % 10)) % 10);
    const count = Math.max(1, Math.floor((max - first) / 10) + 1);
    return first + 10 * randInt(0, count - 1);
  }
  return randInt(min, max);
}

function makeGroupRowsQuestion({
  groupsMin = 3,
  groupsMax = 6,
  perMin = 2,
  perMax = 6,
  ask = "total",
}: {
  groupsMin?: number;
  groupsMax?: number;
  perMin?: number;
  perMax?: number;
  ask?: "total" | "groups";
}): QuizQuestion {
  const groups = randInt(groupsMin, groupsMax);
  const perGroup = randInt(perMin, perMax);
  const total = groups * perGroup;
  const correct = ask === "groups" ? groups : total;
  const options = shuffle(
    uniqueInts(3, Math.max(1, correct - 4), correct + 4, [correct]).concat([
      correct,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: ask === "groups" ? "How many groups?" : "How many altogether?",
    options,
    correctIndex: options.findIndex((o) => o === String(correct)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => perGroup),
      dotSize: 16,
      gap: 6,
      rowGap: 8,
    },
  };
}

function makeMissingGroupSizeQuestion(): QuizQuestion {
  const groups = randInt(2, 5);
  const perGroup = randInt(2, 6);
  const total = groups * perGroup;
  const options = shuffle([2, 3, 4, 5, 6]).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `${groups} groups of __ makes ${total}`,
    options,
    correctIndex: options.findIndex((o) => o === String(perGroup)),
  };
}

function makeGroupingEstimateQuestion(): QuizQuestion {
  const tensGroups = randInt(2, 6);
  const ones = randInt(1, 9);
  const total = tensGroups * 10 + ones;
  const options = shuffle(
    uniqueInts(3, Math.max(10, total - 8), total + 8, [total]).concat([total])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: "What number is shown?",
    options,
    correctIndex: options.findIndex((o) => o === String(total)),
    visual: {
      type: "rows",
      rows: [...Array.from({ length: tensGroups }, () => 10), ones],
      dotSize: 14,
      gap: 5,
      rowGap: 6,
    },
  };
}

function makeSkipCountMissingQuestion(): QuizQuestion {
  const steps = [2, 5, 10];
  const step = steps[randInt(0, steps.length - 1)];
  const length = 5;
  const start = pickStartForStep(step, 0, 50);
  const blankIndex = randInt(1, length - 1);
  const seq = Array.from({ length }, (_, i) => start + i * step);
  const answer = seq[blankIndex];
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - step * 2), answer + step * 2, [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Fill the missing number: ${seq
      .map((v, i) => (i === blankIndex ? "__" : v))
      .join(", ")}`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeSkipCountTrackQuestion(): QuizQuestion {
  const steps = [2, 5, 10];
  const step = steps[randInt(0, steps.length - 1)];
  const current = pickStartForStep(step, 0, 50);
  const answer = current + step;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - step * 2), answer + step * 2, [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Tap the next number. Start at ${current}, count by ${step}s.`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeCountGroupsQuestion(): QuizQuestion {
  const groups = randInt(4, 6);
  const perGroup = randInt(2, 5);
  const total = groups * perGroup;
  const options = shuffle(
    uniqueInts(3, Math.max(1, total - 6), total + 6, [total]).concat([total])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: "How many altogether?",
    options,
    correctIndex: options.findIndex((o) => o === String(total)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => perGroup),
      dotSize: 16,
      gap: 6,
      rowGap: 8,
    },
  };
}

function makeAdditionQuestion(sumMax = 20): QuizQuestion {
  let a = 0;
  let b = 0;
  for (let i = 0; i < 20; i += 1) {
    a = randInt(0, 10);
    b = randInt(0, 10);
    if (a + b <= sumMax) break;
  }
  const answer = a + b;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 5), answer + 5, [answer]).concat([answer])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `What is ${a} + ${b}?`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeMissingWholeQuestion(): QuizQuestion {
  let a = 0;
  let b = 0;
  for (let i = 0; i < 20; i += 1) {
    a = randInt(0, 10);
    b = randInt(0, 10);
    if (a + b <= 20 && !(a === 0 && b === 0)) break;
  }
  const answer = a + b;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 5), answer + 5, [answer]).concat([answer])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `What is the whole? ${a} + ${b} = ?`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeMissingPartQuestion(): QuizQuestion {
  let a = 0;
  let b = 0;
  let whole = 0;
  for (let i = 0; i < 20; i += 1) {
    a = randInt(0, 10);
    b = randInt(0, 10);
    whole = a + b;
    if (whole <= 20 && !(a === 0 && b === 0)) break;
  }
  const missingA = Math.random() < 0.5;
  const answer = missingA ? a : b;
  const known = missingA ? b : a;
  const options = shuffle(
    uniqueInts(3, 0, 10, [answer]).concat([answer])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `What is the missing part? ? + ${known} = ${whole}`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeMake10Question(): QuizQuestion {
  let a = 8;
  let b = 7;
  for (let i = 0; i < 20; i += 1) {
    a = randInt(6, 9);
    const need = 10 - a;
    b = randInt(Math.max(6, need), 9);
    if (b >= need) break;
  }
  const answer = a + b;
  const options = shuffle(
    uniqueInts(3, Math.max(10, answer - 5), answer + 5, [answer]).concat([answer])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Make 10, then add the rest: ${a} + ${b}`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeDoublesQuestion(): QuizQuestion {
  const n = randInt(2, 10);
  const answer = n + n;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 6), answer + 6, [answer]).concat([answer])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Doubles: ${n} + ${n} = ?`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeNearDoublesQuestion(): QuizQuestion {
  const n = randInt(2, 9);
  const plusOne = Math.random() < 0.5;
  const a = n;
  const b = plusOne ? n + 1 : n - 1;
  const answer = a + b;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 6), answer + 6, [answer]).concat([answer])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Near doubles: ${a} + ${b} = ?`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeOpChoiceStoryQuestion(): QuizQuestion {
  const isAdd = Math.random() < 0.5;
  const a = randInt(3, 12);
  const b = randInt(1, Math.min(8, isAdd ? 20 - a : a));
  const name = Math.random() < 0.5 ? "Tom" : "Mia";
  const story = isAdd
    ? `${name} had ${a} stickers. ${name} got ${b} more. How many altogether?`
    : `${name} had ${a} stickers. ${name} gave away ${b}. How many left?`;
  const options = ["Add", "Subtract"];
  const correctIndex = isAdd ? 0 : 1;
  return {
    id: "",
    kind: "mcq",
    prompt: `Choose the operation: ${story}`,
    options,
    correctIndex,
  };
}

function makeStorySolveQuestion(): QuizQuestion {
  const isAdd = Math.random() < 0.5;
  const a = randInt(4, 14);
  const b = randInt(1, Math.min(8, isAdd ? 20 - a : a));
  const story = isAdd
    ? `There were ${a} kids on the playground. ${b} more came. How many altogether?`
    : `There were ${a} birds in a tree. ${b} flew away. How many left?`;
  const answer = isAdd ? a + b : a - b;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 5), Math.min(20, answer + 5), [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: story,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeMoneyMakeQuestion(): QuizQuestion {
  const target = randInt(5, 9);
  const options = shuffle(
    uniqueInts(3, 3, 12, [target]).concat([target])
  ).map(String);
  return {
    id: "",
    kind: "moneyMake",
    prompt: `Show me $${target} using the money below.`,
    options,
    correctIndex: options.findIndex((o) => o === String(target)),
    moneyMake: { target },
  };
}

function makeMoneyEnoughQuestion(): QuizQuestion {
  const have = randInt(4, 10);
  const cost = randInt(5, 11);
  const options = ["YES", "NO"];
  const correctIndex = have >= cost ? 0 : 1;
  return {
    id: "",
    kind: "moneyEnough",
    prompt: `You have $${have}. The toy costs $${cost}. Do you have enough?`,
    options,
    correctIndex,
    moneyEnough: { have, cost, answer: have >= cost ? "YES" : "NO" },
  };
}

function makeWeek8StoryQuestion(): QuizQuestion {
  const isAdd = Math.random() < 0.5;
  const a = randInt(3, 12);
  const b = randInt(2, Math.min(8, isAdd ? 20 - a : a));
  const name = Math.random() < 0.5 ? "Liam" : "Ava";
  const story = isAdd
    ? `${name} has ${a} apples. ${name} gets ${b} more. How many now?`
    : `${name} has ${a} apples. ${name} eats ${b}. How many left?`;
  const answer = isAdd ? a + b : a - b;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 5), Math.min(20, answer + 5), [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: story,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeWeek8BarModelQuestion(): QuizQuestion {
  const total = randInt(12, 20);
  const part = randInt(3, Math.min(10, total - 3));
  const answer = total - part;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 5), Math.min(20, answer + 5), [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `${part} + ? = ${total}`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeWeek8CompareQuestion(): QuizQuestion {
  const a = randInt(10, 18);
  const b = randInt(4, Math.min(12, a - 1));
  const answer = a - b;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 4), Math.min(20, answer + 4), [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Tom has ${a} stickers. Mia has ${b}. How many more does Tom have?`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeWeek8MoneyAddQuestion(): QuizQuestion {
  let a = randInt(4, 10);
  let b = randInt(4, 10);
  for (let i = 0; i < 10; i += 1) {
    if (a + b <= 20) break;
    a = randInt(4, 10);
    b = randInt(4, 10);
  }
  const answer = a + b;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 5), Math.min(20, answer + 5), [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Juice $${a}, Chips $${b}. How much altogether?`,
    options: options.map((o) => `$${o}`),
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeWeek8MoneyMoreQuestion(): QuizQuestion {
  const have = randInt(9, 16);
  const cost = randInt(have + 2, 20);
  const answer = cost - have;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 3), Math.min(10, answer + 3), [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `You only have $${have} and the cost is $${cost}. How much more do you need?`,
    options: options.map((o) => `$${o}`),
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeWeek8MoneyChangeQuestion(): QuizQuestion {
  const paid = 20;
  const cost = randInt(10, 18);
  const answer = paid - cost;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 3), Math.min(10, answer + 3), [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `You pay $${paid} for a $${cost} toy. How much change will you get?`,
    options: options.map((o) => `$${o}`),
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeWeek9ShareEachQuestion(): QuizQuestion {
  let total = 12;
  let groups = 3;
  for (let i = 0; i < 50; i += 1) {
    groups = randInt(2, 5);
    total = randInt(6, 20);
    if (total % groups === 0) break;
  }
  const answer = total / groups;
  const options = shuffle(
    uniqueInts(3, Math.max(1, answer - 3), Math.min(10, answer + 3), [answer]).concat([
      answer,
    ])
  ).map(String);
  const layout = makeDotsLayout(20);
  return {
    id: "",
    kind: "mcq",
    prompt: `Share ${total} counters between ${groups} children. How many in each?`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
    visual: {
      type: "dots",
      count: total,
      cols: layout.cols,
      rows: layout.rows,
      dotSize: layout.dotSize,
      gap: layout.gap,
    },
  };
}

function makeWeek9DealQuestion(): QuizQuestion {
  let total = 12;
  let groups = 3;
  for (let i = 0; i < 50; i += 1) {
    groups = randInt(2, 5);
    total = randInt(6, 20);
    if (total % groups === 0) break;
  }
  const answer = total / groups;
  const options = shuffle(
    uniqueInts(3, Math.max(1, answer - 3), Math.min(10, answer + 3), [answer]).concat([
      answer,
    ])
  ).map(String);
  const layout = makeDotsLayout(20);
  return {
    id: "",
    kind: "mcq",
    prompt: `Deal ${total} counters into ${groups} equal groups. How many in each?`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
    visual: {
      type: "dots",
      count: total,
      cols: layout.cols,
      rows: layout.rows,
      dotSize: layout.dotSize,
      gap: layout.gap,
    },
  };
}

function makeWeek9FairQuestion(): QuizQuestion {
  const groups = randInt(2, 5);
  const per = randInt(1, 4);
  const isFair = Math.random() < 0.5;
  let rows = Array.from({ length: groups }, () => per);
  if (!isFair) {
    const idx = randInt(0, groups - 1);
    const delta = Math.random() < 0.5 && per > 1 ? -1 : 1;
    rows = rows.map((v, i) => (i === idx ? v + delta : v));
  }
  return {
    id: "",
    kind: "mcq",
    prompt: "Is this shared equally?",
    options: ["YES", "NO"],
    correctIndex: isFair ? 0 : 1,
    visual: {
      type: "rows",
      rows,
      dotSize: 14,
      gap: 8,
      rowGap: 10,
    },
  };
}

function makeWeek9DiagramEachQuestion(): QuizQuestion {
  let total = 12;
  let groups = 3;
  for (let i = 0; i < 50; i += 1) {
    groups = randInt(2, 5);
    total = randInt(6, 20);
    if (total % groups === 0) break;
  }
  const per = total / groups;
  const options = shuffle(
    uniqueInts(3, Math.max(1, per - 3), Math.min(10, per + 3), [per]).concat([
      per,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Diagram: ${total} shared into ${groups} groups. How many in each?`,
    options,
    correctIndex: options.findIndex((o) => o === String(per)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => per),
      dotSize: 14,
      gap: 8,
      rowGap: 10,
    },
  };
}

function makeWeek9DiagramGroupsQuestion(): QuizQuestion {
  let total = 12;
  let groups = 3;
  for (let i = 0; i < 50; i += 1) {
    groups = randInt(2, 5);
    total = randInt(6, 20);
    if (total % groups === 0) break;
  }
  const per = total / groups;
  const options = shuffle(
    uniqueInts(3, 2, 5, [groups]).concat([groups])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: "Each row is one group. How many groups are shown?",
    options,
    correctIndex: options.findIndex((o) => o === String(groups)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => per),
      dotSize: 14,
      gap: 8,
      rowGap: 10,
      highlightRow: 0,
    },
  };
}

function makeWeek9MissingGroupSizeQuestion(): QuizQuestion {
  let total = 12;
  let groups = 3;
  for (let i = 0; i < 50; i += 1) {
    groups = randInt(2, 5);
    total = randInt(6, 20);
    if (total % groups === 0) break;
  }
  const per = total / groups;
  const options = shuffle(
    uniqueInts(3, Math.max(1, per - 3), Math.min(10, per + 3), [per]).concat([
      per,
    ])
  ).map(String);
  const layout = makeDotsLayout(20);
  return {
    id: "",
    kind: "mcq",
    prompt: `${total} shared into ${groups} groups. Each group has ___.`,
    options,
    correctIndex: options.findIndex((o) => o === String(per)),
    visual: {
      type: "dots",
      count: total,
      cols: layout.cols,
      rows: layout.rows,
      dotSize: layout.dotSize,
      gap: layout.gap,
    },
  };
}

function makeWeek9PackBoxesQuestion(): QuizQuestion {
  let total = 12;
  let size = 3;
  for (let i = 0; i < 50; i += 1) {
    size = randInt(2, 5);
    total = randInt(6, 20);
    if (total % size === 0) break;
  }
  const groups = total / size;
  const options = shuffle(
    uniqueInts(3, Math.max(1, groups - 3), Math.min(10, groups + 3), [groups]).concat([
      groups,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Pack ${total} apples into boxes of ${size}. How many boxes?`,
    options,
    correctIndex: options.findIndex((o) => o === String(groups)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => size),
      dotSize: 14,
      gap: 8,
      rowGap: 10,
    },
  };
}

function makeWeek9GroupGrabQuestion(): QuizQuestion {
  let total = 12;
  let size = 3;
  for (let i = 0; i < 50; i += 1) {
    size = randInt(2, 5);
    total = randInt(6, 20);
    if (total % size === 0) break;
  }
  const groups = total / size;
  const options = shuffle(
    uniqueInts(3, Math.max(1, groups - 3), Math.min(10, groups + 3), [groups]).concat([
      groups,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Make equal groups of ${size} from ${total} counters. How many groups?`,
    options,
    correctIndex: options.findIndex((o) => o === String(groups)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => size),
      dotSize: 14,
      gap: 8,
      rowGap: 10,
    },
  };
}

function makeWeek10TapGroupsQuestion(): QuizQuestion {
  const groups = randInt(2, 4);
  const perGroup = randInt(2, 5);
  const total = groups * perGroup;
  const options = shuffle(
    uniqueInts(3, Math.max(4, total - 6), Math.min(20, total + 6), [total]).concat([
      total,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Tap the groups to skip count. How many altogether?`,
    options,
    correctIndex: options.findIndex((o) => o === String(total)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => perGroup),
      dotSize: 14,
      gap: 8,
      rowGap: 10,
    },
  };
}

function makeWeek10BuildGroupsQuestion(): QuizQuestion {
  const perGroup = randInt(3, 5);
  const groups = randInt(2, 4);
  const total = groups * perGroup;
  const options = shuffle(
    uniqueInts(3, Math.max(4, total - 6), Math.min(20, total + 6), [total]).concat([
      total,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Make groups of ${perGroup}. How many altogether?`,
    options,
    correctIndex: options.findIndex((o) => o === String(total)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => perGroup),
      dotSize: 14,
      gap: 8,
      rowGap: 10,
    },
  };
}

function makeWeek10ChooseSkipCountQuestion(): QuizQuestion {
  const perGroup = [2, 5, 10][randInt(0, 2)];
  const groups = perGroup === 10 ? 2 : randInt(2, 4);
  const options = ["Count by 2s", "Count by 5s", "Count by 10s"];
  const answer =
    perGroup === 2 ? "Count by 2s" : perGroup === 5 ? "Count by 5s" : "Count by 10s";
  return {
    id: "",
    kind: "mcq",
    prompt: `Choose the skip count for ${groups} groups of ${perGroup}.`,
    options,
    correctIndex: options.findIndex((o) => o === answer),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => perGroup),
      dotSize: 14,
      gap: 8,
      rowGap: 10,
    },
  };
}

function makeWeek10ArrayQuestion(): QuizQuestion {
  let rows = randInt(2, 4);
  let cols = randInt(2, 5);
  while (rows * cols > 20) {
    rows = randInt(2, 4);
    cols = randInt(2, 5);
  }
  const total = rows * cols;
  const options = shuffle(
    uniqueInts(3, Math.max(4, total - 6), Math.min(20, total + 6), [total]).concat([
      total,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Array: ${rows} rows and ${cols} columns. How many dots?`,
    options,
    correctIndex: options.findIndex((o) => o === String(total)),
    visual: {
      type: "dots",
      count: total,
      cols,
      rows,
      dotSize: 14,
      gap: 8,
    },
  };
}

function makeWeek10BarGroupQuestion(): QuizQuestion {
  const groups = randInt(2, 4);
  const perGroup = randInt(3, 5);
  const total = groups * perGroup;
  const equation = Array.from({ length: groups }, () => perGroup).join(" + ");
  const options = shuffle(
    uniqueInts(3, Math.max(4, total - 6), Math.min(20, total + 6), [total]).concat([
      total,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `${equation} = ? How many altogether?`,
    options,
    correctIndex: options.findIndex((o) => o === String(total)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => perGroup),
      dotSize: 14,
      gap: 8,
      rowGap: 10,
    },
  };
}

function makeWeek10MissingGroupCountQuestion(): QuizQuestion {
  const perGroup = randInt(2, 4);
  const groups = randInt(2, 5);
  const total = perGroup * groups;
  const options = shuffle(
    uniqueInts(3, 2, 6, [groups]).concat([groups])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `___ groups of ${perGroup} = ${total}`,
    options,
    correctIndex: options.findIndex((o) => o === String(groups)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => perGroup),
      dotSize: 14,
      gap: 8,
      rowGap: 10,
    },
  };
}

function makeWeek10StoryTotalQuestion(): QuizQuestion {
  const groups = randInt(3, 5);
  const perGroup = randInt(2, 4);
  const total = groups * perGroup;
  const options = shuffle(
    uniqueInts(3, Math.max(4, total - 6), Math.min(20, total + 6), [total]).concat([
      total,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `There are ${groups} baskets with ${perGroup} apples each. How many apples?`,
    options,
    correctIndex: options.findIndex((o) => o === String(total)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => perGroup),
      dotSize: 14,
      gap: 8,
      rowGap: 10,
    },
  };
}

function makeWeek10HowManyGroupsStoryQuestion(): QuizQuestion {
  const perGroup = randInt(2, 4);
  const groups = randInt(3, 5);
  const total = perGroup * groups;
  const options = shuffle(
    uniqueInts(3, 2, 6, [groups]).concat([groups])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `${total} cookies. ${perGroup} in each bag. How many bags?`,
    options,
    correctIndex: options.findIndex((o) => o === String(groups)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => perGroup),
      dotSize: 14,
      gap: 8,
      rowGap: 10,
    },
  };
}

function makeWeek10TwoStepQuestion(): QuizQuestion {
  const groups = randInt(4, 5);
  const perGroup = randInt(2, 3);
  const total = groups * perGroup;
  const broken = randInt(1, Math.min(4, total - 1));
  const answer = total - broken;
  const options = shuffle(
    uniqueInts(3, Math.max(2, answer - 6), Math.min(20, answer + 6), [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `${groups} boxes with ${perGroup} toys each. ${broken} toys break. How many left?`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
    visual: {
      type: "rows",
      rows: Array.from({ length: groups }, () => perGroup),
      dotSize: 14,
      gap: 8,
      rowGap: 10,
    },
  };
}

function makeDotsLayout(max: number) {
  if (max <= 20) return { cols: 5, rows: 4, dotSize: 18, gap: 10 };
  if (max <= 30) return { cols: 6, rows: 5, dotSize: 16, gap: 10 };
  return { cols: 10, rows: 5, dotSize: 14, gap: 9 };
}

function makeSubtractionQuestion(max = 20): QuizQuestion {
  let total = 10;
  let remove = 4;
  for (let i = 0; i < 20; i += 1) {
    total = randInt(6, max);
    remove = randInt(1, Math.min(10, total - 1));
    if (total - remove >= 0) break;
  }
  const answer = total - remove;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 5), Math.min(max, answer + 5), [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `What is ${total} - ${remove}?`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeSubtractionMissingPartQuestion(): QuizQuestion {
  let total = 12;
  let part = 5;
  for (let i = 0; i < 20; i += 1) {
    total = randInt(8, 20);
    part = randInt(1, Math.min(10, total - 1));
    if (total - part >= 0) break;
  }
  const answer = total - part;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 5), Math.min(20, answer + 5), [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Missing part: ${part} + ? = ${total}`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeSubtractionMake10Question(): QuizQuestion {
  let total = 12;
  let remove = 8;
  for (let i = 0; i < 20; i += 1) {
    total = randInt(11, 20);
    const jumpToTen = total - 10;
    remove = randInt(Math.max(2, jumpToTen), 9);
    if (total - remove >= 0) break;
  }
  const answer = total - remove;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 5), Math.min(20, answer + 5), [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Make 10, then subtract: ${total} - ${remove}`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

function makeSubtractionCountUpQuestion(): QuizQuestion {
  let total = 15;
  let remove = 8;
  for (let i = 0; i < 20; i += 1) {
    total = randInt(10, 20);
    remove = randInt(4, 10);
    if (total - remove >= 0) break;
  }
  const answer = total - remove;
  const options = shuffle(
    uniqueInts(3, Math.max(0, answer - 5), Math.min(20, answer + 5), [answer]).concat([
      answer,
    ])
  ).map(String);
  return {
    id: "",
    kind: "mcq",
    prompt: `Count up to solve: ${total} - ${remove}`,
    options,
    correctIndex: options.findIndex((o) => o === String(answer)),
  };
}

const SESSION_LOADING = <div className="min-h-screen flex items-center justify-center"><p className="text-gray-400">Loading…</p></div>;

export default function SessionPageWrapper() {
  return <Suspense fallback={SESSION_LOADING}><SessionPageRouteInstance /></Suspense>;
}

function SessionPageRouteInstance() {
  // Quizzes pick their questions at random, so the page is drawn only in the browser:
  // a server render would choose different questions and the browser would redraw it.
  const inBrowser = useInBrowser();
  const sp = useSearchParams();
  const pathname=usePathname();
  const year = normalizeStudentYearLabel(sp.get("year") ?? "Year 3");
  const week = sp.get("week") ?? "1";
  const type = sp.get("type") ?? "lesson";
  const n = Number(sp.get("n") ?? "1");
  const realmId = sp.get("realm_id") ?? "number";
  const routeKey = `${year}|${week}|${type}|${n}|${realmId}`;
  // Level 8 lessons and quizzes have their own pages; this page only knows the lower levels' questions.
  const level8Href = year === "Year 8" ? level8SessionHref(realmId, week, type, n) : null;
  // A full page load: a client-side replace during this page's first render can be dropped.
  useEffect(() => {
    if (level8Href) window.location.replace(level8Href);
  }, [level8Href]);
  if (!inBrowser) return SESSION_LOADING;
  if (year === "Year 8")
    return level8Href ? SESSION_LOADING : <main className="p-20">This Level 8 activity is not available here.</main>;

  if(year==='Year 7') {
    const liveQuiz=LEVEL7_LIVE&&pathname==='/level7/quiz';
    if(!['number','measurement'].includes(realmId)||(!liveQuiz&&!pathname.startsWith(`/demo-review/shattered-realms/${realmId}/quiz`)))return <main className="p-20">Level 7 quizzes are available in demo review only.</main>;
    return <Number7AccessGate realm={realmId as "number"|"measurement"} key={`${routeKey}-${sp.get("review")}`} week={Number(week)} lesson="quiz"><SessionPage key={routeKey} year={year} week={week} type={type} n={n} realmId={realmId}/></Number7AccessGate>;
  }
  return <SessionPage key={routeKey} year={year} week={week} type={type} n={n} realmId={realmId} />;
}

function SessionPage({
  year,
  week,
  type,
  n,
  realmId,
}: {
  year: string;
  week: string;
  type: string;
  n: number;
  realmId: string;
}) {
  const router = useRouter();
  const isMeasurementRealm = realmId === "measurement";
  const quizRealmId = isMeasurementRealm ? "measurement" : "number";
  const isGroundNumberQuiz = quizRealmId === "number" && year === "Prep";
  const isLevelTwoNumberQuiz = quizRealmId === "number" && year === "Year 2";
  const newLookLevel = year === "Year 1" ? 1 : year === "Year 2" ? 2 : year === "Year 3" ? 3 : year === "Year 4" ? 4 : year === "Year 5" ? 5 : year === "Year 6" ? 6 : 0;
  const isLevelThreeNumberQuiz = quizRealmId === "number" && year === "Year 3";
  const isLevelFourNumberQuiz = quizRealmId === "number" && year === "Year 4";
  const isLevelFiveNumberQuiz = quizRealmId === "number" && year === "Year 5";
  const isLevelSixNumberQuiz = quizRealmId === "number" && year === "Year 6";
  const isTeacherReview = useSearchParams().get("review")==="1";
  const isNumber7 = (quizRealmId === "number" || quizRealmId === "measurement") && year === "Year 7";
  const isModernNumberQuiz = (isNumber7 && !isMeasurementRealm) || isGroundNumberQuiz || isLevelTwoNumberQuiz || isLevelThreeNumberQuiz || isLevelFourNumberQuiz || isLevelFiveNumberQuiz || isLevelSixNumberQuiz;
  const isFinalQuizWeek = isFinalProgramWeek(quizRealmId, year, week);
  const quizStrand = isMeasurementRealm ? "Measurement" : "Number";
  const quizLessonId = `${year}-${quizRealmId}-w${week}-weekly-quiz`;
  const studentLevelLabel = formatStudentLevelLabel(year);

  const isLesson = type === "lesson";
  const previewMode = useDemoPreviewMode();
  const title = isLesson
    ? `Lesson ${n}`
    : year === "Prep" && Number(week) === 4
      ? "Quick Eyes Challenge"
      : year === "Prep" && Number(week) === 5
        ? "Quantity Challenge"
        : year === "Prep" && Number(week) === 6
          ? "Number Builder Challenge"
          : "Weekly Quiz";

  useEffect(() => {
    const progress = readProgress(quizRealmId);
    if (!previewMode && !isPlacementComplete(progress)) {
      router.replace(`/home`);
      return;
    }
    if (!DEMO_MODE && !previewMode && progress?.year && progress.year !== year) {
      router.replace(isMeasurementRealm ? `/measurelands` : `/number-nexus`);
    }
  }, [isMeasurementRealm, previewMode, quizRealmId, router, year]);

  useEffect(() => {
    if (isGroundLevelYear(year) && type === "lesson") {
      router.replace(
        buildLessonRoute({
          yearLabel: year,
          week: Number(week),
          lessonNumber: n,
          realmId,
        })
      );
    }
  }, [router, year, week, type, n, realmId]);

  useEffect(() => {
    const progress = readProgress(quizRealmId);
    if (previewMode || !progress || progress.status !== "ASSIGNED_PROGRAM" || progress.year !== year) return;

    const store = readPersistedProgramStore();
    const numericWeek = Number(week);
    if (!isWeekPlayable(
      store,
      year,
      numericWeek,
      progress.requiredWeeks,
      progress.optionalWeeks,
      quizRealmId,
      progress.teacherAdvancedWeeks,
      progress.assignedWeek,
    )) {
      router.replace(isMeasurementRealm ? `/measurelands` : `/number-nexus`);
      return;
    }

    const weekProgress = getPersistedWeekProgress(store, year, numericWeek, quizRealmId);
    if (!DEMO_MODE && !previewMode && type === "quiz" && weekProgress.lessonsCompleted.filter(Boolean).length < 3) {
      router.replace(isMeasurementRealm ? `/measurelands` : `/number-nexus`);
    }
  }, [isMeasurementRealm, previewMode, quizRealmId, router, type, week, year]);

  const realmParam = isMeasurementRealm ? `&realm_id=${encodeURIComponent(realmId)}` : "";

  // Level 7 quizzes return to the demo week page in review, or the student's week page when live.
  const level7Realm = quizRealmId === "measurement" ? "measurement" : "number";
  const level7WeekHome = (w: number) => previewMode ? cavernWeekHref(level7Realm, w) : level7LiveHref(level7Realm, w, "week");
  function backToWeek() {
    if(isNumber7){router.push(!previewMode?getWorld3DReturnPathForQuiz({realmId:quizRealmId,level:year,week:Number(week)})??level7WeekHome(Number(week)):level7WeekHome(Number(week)));return;}
    const world3DReturnPath = getWorld3DReturnPathForQuiz({
      realmId: quizRealmId,
      level: year,
      week: Number(week),
    });
    if (world3DReturnPath) {
      router.push(world3DReturnPath);
      return;
    }
    router.push(`/program?year=${encodeURIComponent(year)}&week=${encodeURIComponent(week)}&legacy=1${realmParam}`);
  }

  // ---------------------------
  // QUIZ CONFIG
  // ---------------------------
  const quizConfig = useMemo(
    () => getWeeklyQuizConfig(Number(week)),
    [week]
  );

  // Session-stable start time (persists across re-renders)
  const sessionKey = `lul_session_${year}_w${week}_${type}_${n}`;
  const [sessionStartTime] = useState<number>(() => {
    if (typeof window === "undefined") return Date.now();
    const stored = sessionStorage.getItem(sessionKey);
    if (stored) return Number(stored);
    const now = Date.now();
    sessionStorage.setItem(sessionKey, String(now));
    return now;
  });

  // Elapsed seconds
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!isLesson) return;
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - sessionStartTime) / 1000);
      setElapsedSeconds(Math.min(elapsed, 540)); // cap at 9 mins
    }, 1000);
    return () => clearInterval(timer);
  }, [isLesson, sessionStartTime]);

  // ---------------------------
  // LESSON: Intro screen -> Begin Practice -> Complete
  // ---------------------------
  const [lessonStarted, setLessonStarted] = useState(false);

  const [showPostTestTransition, setShowPostTestTransition] = useState(false);
  const hasEmbeddedLessonVideo =
    year === "Year 4" && Number(week) === 2 && n === 1;
  const quizWeekPlan = useMemo(() => {
    const planSource = isMeasurementRealm
      ? getCurriculumPlan(year, "measurement")
      : getProgramForYear(year);
    return planSource.find((plan) => plan.week === Number(week));
  }, [isMeasurementRealm, year, week]);
  const lessonTitleLookup = useMemo<Record<number, string>>(
    () =>
      Object.fromEntries(
        (quizWeekPlan?.lessons ?? []).map((lesson) => [lesson.lesson, lesson.title])
      ),
    [quizWeekPlan]
  );
  const lessonCurriculumLookup = useMemo<Record<number, string[]>>(
    () =>
      Object.fromEntries(
        (quizWeekPlan?.lessons ?? []).map((lesson) => [lesson.lesson, lesson.curriculum ?? []])
      ),
    [quizWeekPlan]
  );

  async function completeLesson() {
    try {
      const studentId = typeof window !== "undefined" ? localStorage.getItem(ACTIVE_STUDENT_KEY) : null;
      if (!studentId) throw new Error("No active student session");
      {
        const yearNum = parseInt(year.replace(/\D/g, ""), 10) || 0;
        const lessonId = quizRealmId === "measurement" ? `y${yearNum}-measurement-w${week}-l${n}` : `y${yearNum}-w${week}-l${n}`;
        const lessonCompletionActivityKey = buildLessonCompletionActivityKey({
          realmId: quizRealmId,
          workingLevel: year,
          week: Number(week),
          lessonNumber: n,
          lessonId,
        });
        const fallbackAttempt = {
          at: new Date().toISOString(),
          completedAt: new Date().toISOString(),
          completed: true,
          lessonId,
          lessonNumber: n,
          title: `Lesson ${n}`,
          questionsAnswered: 0,
          totalQuestions: 0,
          correctAnswers: 0,
          correctCount: 0,
          accuracy: 0,
          accuracyPercent: 0,
          timeSpentSeconds: Math.max(0, elapsedSeconds),
          topicSummaries: [],
          strengths: [],
          areasToImprove: [],
          struggledQuestionTypes: [],
          insight: null,
        };

        await saveRealmLessonAttempt(
          studentId, year, Number(week), n, lessonId, fallbackAttempt,
          getOrCreateLessonSessionId(lessonCompletionActivityKey), quizRealmId
        );
        clearLessonSession(lessonCompletionActivityKey);
        if (previewMode) {
          persistProgramLessonComplete(year, Number(week), n, quizRealmId);
        } else {
          await restoreStudentStateFromServer(studentId!, quizRealmId);
        }
      }
    } catch (e) {
      console.warn("[Lesson] DB save failed:", e);
      window.alert("We couldn't save this lesson yet. Please try again.");
      return;
    }

    // After Week 12 Lesson 3, route to post-test transition
    if (Number(week) === 12 && n === 3) {
      setShowPostTestTransition(true);
      return;
    }

    backToWeek();
  }

  // ---------------------------
  // QUIZ: 15-question mix from 3 lessons
  // Uses YEAR1_WEEKLY_QUIZZES config: 5 questions per lesson, 80% pass
  // ---------------------------
  // Level 7 quizzes get fresh questions on every visit; attempt 0 is the fixed quiz used for teacher review.
  const [year7QuizAttempt, setYear7QuizAttempt] = useState(0);
  const buildQuizQuestions = useCallback(() => {
    // The final week of every level ends with the post-test, so it has no weekly quiz.
    if (isFinalProgramWeek(isMeasurementRealm ? "measurement" : "number", year, week)) return [];
    const questionsPerLesson = WEEKLY_QUIZ_QUESTIONS_PER_LESSON;
    const weekPlan = quizWeekPlan;
    if(year==='Year 7')return (isMeasurementRealm?measurement7Quiz(Number(week),year7QuizAttempt):number7Quiz(Number(week),year7QuizAttempt)).map(q=>({id:q.id,lessonTag:q.lessonTag,sourceLessonId:q.lessonId,activityType:'multiple_choice' as const,prompt:q.prompt,feedbackCorrect:q.explanation?withMinusSigns(q.explanation):'Correct.',feedbackIncorrect:q.explanation?withMinusSigns(q.explanation):'Review this skill and try again.',...({kind:'lessonActivity' as const,activity:{activityType:'multiple_choice' as const,weight:1,config:{}},questionData:q})}));

    if (isMeasurementRealm && year === "Year 1" && Number(week) === 1) {
      return buildY1MeasurelandsWeek1WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 1" && Number(week) === 2) {
      return buildY1MeasurelandsWeek2WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 1" && Number(week) === 3) {
      return buildY1MeasurelandsWeek3WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 1" && Number(week) === 4) {
      return buildY1MeasurelandsWeek4WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 1" && Number(week) === 5) {
      return buildY1MeasurelandsWeek5WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 1" && Number(week) === 6) {
      return buildY1MeasurelandsWeek6WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 2" && Number(week) === 1) {
      return buildY2MeasurelandsWeek1WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 2" && Number(week) === 2) {
      return buildY2MeasurelandsWeek2WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 2" && Number(week) === 3) {
      return buildY2MeasurelandsWeek3WeeklyQuizQuestions(questionsPerLesson);
    }

    // Level 2 Week 4 has its own Measurelands quiz; without this it fell through to the Number Nexus quiz below.
    if (isMeasurementRealm && year === "Year 2" && Number(week) === 4) {
      return buildY2MeasurelandsWeek4WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 2" && Number(week) === 5) {
      return buildY2MeasurelandsWeek5WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 2" && Number(week) === 6) {
      return buildY2MeasurelandsWeek6WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 2" && Number(week) === 7) {
      return buildY2MeasurelandsWeek7WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 3" && Number(week) === 1) {
      return buildY3MeasurelandsWeek1WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 3" && Number(week) === 2) {
      return buildY3MeasurelandsWeek2WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 3" && Number(week) === 3) {
      return buildY3MeasurelandsWeek3WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 3" && Number(week) === 4) {
      return buildY3MeasurelandsWeek4WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 3" && Number(week) === 5) {
      return buildY3MeasurelandsWeek5WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 3" && Number(week) === 6) {
      return buildY3MeasurelandsWeek6WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 3" && Number(week) === 7) {
      return buildY3MeasurelandsWeek7WeeklyQuizQuestions(questionsPerLesson);
    }

    // Level 3 Week 8 has its own Measurelands quiz; without this it fell through to the Number Nexus quiz below.
    if (isMeasurementRealm && year === "Year 3" && Number(week) === 8) {
      return buildY3MeasurelandsWeek8WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Year 1" && Number(week) === 7) {
      return buildY1MeasurelandsWeek7WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Prep" && Number(week) === 1) {
      return buildMeasurelandsWeek1WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Prep" && Number(week) === 2) {
      return buildMeasurelandsWeek2WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Prep" && Number(week) === 3) {
      return buildMeasurelandsWeek3WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Prep" && Number(week) === 4) {
      return buildMeasurelandsWeek4WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Prep" && Number(week) === 5) {
      return buildMeasurelandsWeek5WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Prep" && Number(week) === 6) {
      return buildMeasurelandsWeek6WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Prep" && Number(week) === 7) {
      return buildMeasurelandsWeek7WeeklyQuizQuestions(questionsPerLesson);
    }

    if (isMeasurementRealm && year === "Prep" && Number(week) === 8) {
      return buildMeasurelandsWeek8WeeklyQuizQuestions(questionsPerLesson);
    }

    // Any other Ground to Level 3 Measurelands week has no weekly quiz (Levels 1 and 2 end Week 8
    // with the post-test). Return none, so the page moves the child on, rather than falling
    // through to the Number Nexus quiz below.
    if (isMeasurementRealm && (year === "Prep" || year === "Year 1" || year === "Year 2" || year === "Year 3")) {
      return [];
    }

    if (!isMeasurementRealm && year === "Prep") {
      return buildPrepNumberNexusWeeklyQuiz(Number(week)) as QuizQuestion[];
    }

    if (!isMeasurementRealm && year === "Year 1") {
      return Number(week) === 11
        ? buildYear1Week11PatternQuizQuestions(questionsPerLesson)
        : buildYear1NumberNexusWeeklyQuiz(Number(week)) as QuizQuestion[];
    }

    if (!isMeasurementRealm && year === "Year 2") {
      // The last Level 2 Number week ends with the post-test and has no weekly quiz: return
      // none, so a typed link moves the child on to the post-test.
      if (Number(week) > YEAR2_NUMBER_QUIZ_WEEKS) return [];
      return buildYear2NumberNexusWeeklyQuiz(Number(week)) as QuizQuestion[];
    }

    if (!isMeasurementRealm && year === "Year 3") {
      return buildYear3NumberNexusWeeklyQuiz(Number(week)) as QuizQuestion[];
    }

    if (!isMeasurementRealm && year === "Year 4") {
      return buildYear4NumberNexusWeeklyQuiz(Number(week)) as QuizQuestion[];
    }

    if (!isMeasurementRealm && year === "Year 5") {
      return buildYear5NumberNexusWeeklyQuiz(Number(week)) as QuizQuestion[];
    }

    // Level 4 Measurelands weekly quizzes. Built weeks return their 15-question
    // quiz; unbuilt weeks return no questions rather than falling through to the
    // Number Nexus structured quiz below — Level 4 Measurement must never render
    // Number Nexus content.
    if (isMeasurementRealm && year === "Year 4") {
      if (Number(week) === 1) {
        return buildY4MeasurelandsWeek1WeeklyQuizQuestions(questionsPerLesson);
      }
      if (Number(week) === 2) {
        return buildY4MeasurelandsWeek2WeeklyQuizQuestions(questionsPerLesson);
      }
      if (Number(week) === 3) {
        return buildY4MeasurelandsWeek3WeeklyQuizQuestions(questionsPerLesson);
      }
      if (Number(week) === 4) {
        return buildY4MeasurelandsWeek4WeeklyQuizQuestions(questionsPerLesson);
      }
      if (Number(week) === 5) {
        return buildY4MeasurelandsWeek5WeeklyQuizQuestions(questionsPerLesson);
      }
      if (Number(week) === 6) {
        return buildY4MeasurelandsWeek6WeeklyQuizQuestions(questionsPerLesson);
      }
      if (Number(week) === 7) {
        return buildY4MeasurelandsWeek7WeeklyQuizQuestions(questionsPerLesson);
      }
      return [];
    }

    // Level 5 Measurelands weekly quizzes must never fall through to Number Nexus
    // or generic structured quiz content. Built weeks dispatch here; unbuilt weeks
    // return no quiz.
    if (isMeasurementRealm && year === "Year 5") {
      if (Number(week) === 1) {
        return buildY5MeasurelandsWeek1WeeklyQuizQuestions(questionsPerLesson);
      }
      if (Number(week) === 2) {
        return buildY5MeasurelandsWeek2WeeklyQuizQuestions(questionsPerLesson);
      }
      if (Number(week) === 3) {
        return buildY5MeasurelandsWeek3WeeklyQuizQuestions(questionsPerLesson);
      }
      if (Number(week) === 4) {
        return buildY5MeasurelandsWeek4WeeklyQuizQuestions(questionsPerLesson);
      }
      if (Number(week) === 5) {
        return buildY5MeasurelandsWeek5WeeklyQuizQuestions(questionsPerLesson);
      }
      if (Number(week) === 6) {
        return buildY5MeasurelandsWeek6WeeklyQuizQuestions(questionsPerLesson);
      }
      if (Number(week) === 7) {
        return buildY5MeasurelandsWeek7WeeklyQuizQuestions(questionsPerLesson);
      }
      return [];
    }

    // Level 6 Measurelands: Week 1 is built (Area Formula); later weeks stay
    // realm-safe and empty so they never fall through to Number Nexus.
    if (isMeasurementRealm && year === "Year 6") {
      return buildY6MeasurelandsWeeklyQuizQuestions(Number(week), questionsPerLesson);
    }

    if (
      year === "Year 3" ||
      year === "Year 4" ||
      year === "Year 5" ||
      year === "Year 6"
    ) {
      if (weekPlan) {
        return buildStructuredWeeklyQuizQuestions(weekPlan, questionsPerLesson);
      }
    }

    const questions: QuizQuestion[] = [];
    const weekNum = Number(week);
    const isWeek7 = weekNum === 7;
    const isWeek8 = weekNum === 8;
    const isWeek9 = weekNum === 9;
    const isWeek10 = weekNum === 10;
    const isWeek2 = weekNum === 2;
    const isWeek3 = weekNum === 3;
    const isWeek4 = weekNum === 4;
    const isWeek5 = weekNum === 5;
    const isWeek6 = weekNum === 6;
    const rangeMax = isWeek2 ? 120 : 50;
    const lesson1Generators = isWeek10
      ? [
          () => makeWeek10TapGroupsQuestion(),
          () => makeWeek10BuildGroupsQuestion(),
          () => makeWeek10ChooseSkipCountQuestion(),
        ]
      : isWeek9
      ? [
          () => makeWeek9ShareEachQuestion(),
          () => makeWeek9DealQuestion(),
          () => makeWeek9FairQuestion(),
        ]
      : isWeek8
      ? [
          () => makeWeek8StoryQuestion(),
          () => makeWeek8StoryQuestion(),
          () => makeWeek8StoryQuestion(),
        ]
      : isWeek7
      ? [
          () => makeOpChoiceStoryQuestion(),
          () => makeOpChoiceStoryQuestion(),
          () => makeOpChoiceStoryQuestion(),
        ]
      : isWeek6
      ? [
          () => makeSubtractionQuestion(20),
          () => makeSubtractionQuestion(20),
          () => makeSubtractionQuestion(20),
        ]
      : isWeek5
      ? [
          () => makeAdditionQuestion(20),
          () => makeAdditionQuestion(20),
          () => makeAdditionQuestion(20),
        ]
      : isWeek4
      ? [
          () => makeGroupRowsQuestion({ ask: "groups" }),
          () => makeGroupRowsQuestion({ ask: "total" }),
          () => makeMissingGroupSizeQuestion(),
        ]
      : isWeek3
      ? [
          () => makeTensOnesQuestion(10, 99),
          () => makeMatchRepresentationQuestion(10, 99),
          () => makeTensOnesQuestion(10, 99),
        ]
      : [
          () => makeFindNumberQuestion(0, rangeMax),
          () => makeBeforeAfterQuestion(0, rangeMax),
          () => makeLargestQuestion(0, rangeMax),
        ];
    const lesson2Generators = isWeek10
      ? [
          () => makeWeek10ArrayQuestion(),
          () => makeWeek10BarGroupQuestion(),
          () => makeWeek10MissingGroupCountQuestion(),
        ]
      : isWeek9
      ? [
          () => makeWeek9DiagramEachQuestion(),
          () => makeWeek9DiagramGroupsQuestion(),
          () => makeWeek9MissingGroupSizeQuestion(),
        ]
      : isWeek8
      ? [
          () => makeWeek8BarModelQuestion(),
          () => makeWeek8CompareQuestion(),
          () => makeWeek8BarModelQuestion(),
        ]
      : isWeek7
      ? [
          () => makeStorySolveQuestion(),
          () => makeStorySolveQuestion(),
          () => makeStorySolveQuestion(),
        ]
      : isWeek6
      ? [
          () => makeSubtractionMissingPartQuestion(),
          () => makeSubtractionMissingPartQuestion(),
          () => makeSubtractionQuestion(20),
        ]
      : isWeek5
      ? [
          () => makeMissingWholeQuestion(),
          () => makeMissingPartQuestion(),
          () => makeMissingPartQuestion(),
        ]
      : isWeek4
      ? [
          () => makeSkipCountMissingQuestion(),
          () => makeSkipCountTrackQuestion(),
          () => makeCountGroupsQuestion(),
        ]
      : isWeek3
      ? [
          () => makePartitionTensOnesQuestion(20, 99),
          () => makePartitionTensOnesQuestion(20, 99),
          () => makePartitionTensOnesQuestion(20, 99),
        ]
      : isWeek2
      ? [
          () => makeCountDotsQuestion(10, 24),
          () => makeCountDotsQuestion(15, 30),
          () => makeCountDotsQuestion(20, 40),
        ]
      : [
          () => makeCountDotsQuestion(5, 12),
          () => makeCountDotsQuestion(10, 20),
          () => makeCountDotsQuestion(15, 25),
        ];
    const lesson3Generators = isWeek10
      ? [
          () => makeWeek10StoryTotalQuestion(),
          () => makeWeek10HowManyGroupsStoryQuestion(),
          () => makeWeek10TwoStepQuestion(),
        ]
      : isWeek9
      ? [
          () => makeWeek9PackBoxesQuestion(),
          () => makeWeek9GroupGrabQuestion(),
          () => makeWeek9GroupGrabQuestion(),
        ]
      : isWeek8
      ? [
          () => makeWeek8MoneyAddQuestion(),
          () => makeWeek8MoneyMoreQuestion(),
          () => makeWeek8MoneyChangeQuestion(),
        ]
      : isWeek7
      ? [
          () => makeMoneyMakeQuestion(),
          () => makeMoneyEnoughQuestion(),
        ]
      : isWeek6
      ? [
          () => makeSubtractionMake10Question(),
          () => makeSubtractionCountUpQuestion(),
          () => makeSubtractionMissingPartQuestion(),
        ]
      : isWeek5
      ? [
          () => makeMake10Question(),
          () => makeDoublesQuestion(),
          () => makeNearDoublesQuestion(),
        ]
      : isWeek4
      ? [
          () => makeGroupingEstimateQuestion(),
          () => makeGroupRowsQuestion({ ask: "groups" }),
          () => makeGroupRowsQuestion({ ask: "total" }),
        ]
      : isWeek3
      ? [
          () => makeMatchRepresentationQuestion(10, 99),
          () => makeMabBuildQuestion(10, 99),
          () => makeTensOnesQuestion(10, 99),
        ]
      : isWeek2
      ? [
          () => makeNumberLineTapQuestion(0, rangeMax),
          () => makeNumberLineJumpQuestion(0, rangeMax),
          () => makeChartFillQuestion(1, rangeMax),
        ]
      : [
          () => makeOrderQuestion(0, rangeMax),
          () => makeSequenceQuestion(0, rangeMax),
          () => makeTypeNumberQuestion(0, rangeMax),
        ];

    const lesson1Bucket = buildLessonBucketQuizQuestions(1, questionsPerLesson, lesson1Generators);
    const lesson2Bucket = buildLessonBucketQuizQuestions(2, questionsPerLesson, lesson2Generators);
    const lesson3Bucket = buildLessonBucketQuizQuestions(3, questionsPerLesson, lesson3Generators);

    questions.push(...lesson1Bucket.questions, ...lesson2Bucket.questions, ...lesson3Bucket.questions);

    const base = shuffle(questions).map((q, i) => ({ ...q, id: `q${i + 1}` }));
    if (base.length >= 13 && isWeek2) {
      base[11] = {
        ...base[11],
        ...makeAudioPickQuestion(0, rangeMax),
        id: base[11].id,
      };
      base[12] = {
        ...base[12],
        ...makeAudioPickQuestion(0, rangeMax),
        id: base[12].id,
      };
    }

    if (weekPlan) {
      validateStructuredWeeklyQuizQuestions(weekPlan, base, questionsPerLesson);
    }

    if (process.env.NODE_ENV !== "production") {
      console.info("[StructuredWeeklyQuiz]", {
        year,
        week: Number(week),
        counts: [
          { lesson: 1, availableActivities: lesson1Generators.length },
          { lesson: 2, availableActivities: lesson2Generators.length },
          { lesson: 3, availableActivities: lesson3Generators.length },
        ],
        selectedPerLesson: [
          { lesson: 1, selectedActivityTypes: lesson1Bucket.selectedKinds },
          { lesson: 2, selectedActivityTypes: lesson2Bucket.selectedKinds },
          { lesson: 3, selectedActivityTypes: lesson3Bucket.selectedKinds },
        ],
      });
    }

    return base;
  }, [isMeasurementRealm, quizWeekPlan, week, year, year7QuizAttempt]);

  const buildSafeQuizQuestions = useCallback(() => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const questions = assertWeeklyQuizQuestionCount(
        buildQuizQuestions(),
        `${quizRealmId} ${year} Week ${week}`
      );
      if (questions.every((question) => isQuizQuestionSafe(question))) {
        return questions;
      }
    }

    const recovered = assertWeeklyQuizQuestionCount(
      buildQuizQuestions(),
      `${quizRealmId} ${year} Week ${week}`
    ).map((question, index) =>
      isQuizQuestionSafe(question) ? question : buildQuizRecoveryQuestion(question, index + 1)
    );

    return assertWeeklyQuizQuestionCount(
      recovered,
      `${quizRealmId} ${year} Week ${week} recovery`
    );
  }, [buildQuizQuestions, quizRealmId, week, year]);

  const quizAttemptKey = `${type}|${quizRealmId}|${year}|${week}|${WEEKLY_QUIZ_QUESTIONS_PER_LESSON}`;
  // A week with no quiz (the final week of every level ends with the post-test) is only
  // reachable by a typed link or an old route: move the child on instead of showing an error.
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>(() =>
    !isLesson && buildQuizQuestions().length === 0 ? [] : buildSafeQuizQuestions()
  );
  const weekHasNoQuiz = !isLesson && quizQuestions.length === 0;
  useEffect(() => {
    if (!weekHasNoQuiz) return;
    router.replace(isFinalQuizWeek
      ? buildPostTestRoute({ year, realmId: quizRealmId, teacherPreview: previewMode })
      : `/program?year=${encodeURIComponent(year)}&week=${encodeURIComponent(week)}&legacy=1${realmParam}`);
  }, [weekHasNoQuiz, isFinalQuizWeek, previewMode, quizRealmId, realmParam, router, week, year]);

  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizTyped, setQuizTyped] = useState<Record<string, string>>({});
  const [quizLineAnswers, setQuizLineAnswers] = useState<Record<string, number>>(
    {}
  );
  const [quizChartDone, setQuizChartDone] = useState<Record<string, boolean>>({});
  const [quizMabAnswers, setQuizMabAnswers] = useState<
    Record<string, { tens: number; ones: number; touched: boolean }>
  >({});
  const [quizMoneyAnswers, setQuizMoneyAnswers] = useState<
    Record<string, { attempted: boolean; correct: boolean }>
  >({});
  const [quizLessonActivityResults, setQuizLessonActivityResults] = useState<
    Record<string, QuizActivityResult>
  >({});
  // Work in progress on a hands-on quiz card (a sort's placements), so Back and Next keep it.
  const [quizCardWork, setQuizCardWork] = useState<Readonly<Record<string, unknown>>>({});
  // The words of the choice last tapped on each hands-on card: "Your answer" when the card reports none.
  const quizTappedWordsRef = useRef<Record<string, string | null>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const quizSavingRef = useRef(false);
  const [quizMistakeReviewItems, setQuizMistakeReviewItems] = useState<MistakeReviewItem[]>([]);
  const [showQuizMistakeReview, setShowQuizMistakeReview] = useState(false);
  const quizXp = useBankedXp("quiz");
  const [finalScore, setFinalScore] = useState(0);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizGroupTaps, setQuizGroupTaps] = useState<Record<string, boolean[]>>(
    {}
  );
  const speakState = useSpeakState();
  const isWeek9 = Number(week) === 9;
  const quizAttemptKeyRef = useRef(quizAttemptKey);
  const liveQuizStartedRef = useRef<string | null>(null);
  const liveAnsweredQuestionIdsRef = useRef<Set<string>>(new Set());

  function chooseQuiz(qIndex: number, optIndex: number) {
    if (quizSubmitted) return;
    const q = quizQuestions[qIndex];
    if (!q) return;
    setQuizAnswers((prev) => ({ ...prev, [q.id]: optIndex }));
  }

  const quizComplete = quizQuestions.every((q) => {
    if (q.kind === "lessonActivity" || q.kind === "practiceTask") {
      return quizLessonActivityResults[q.id]?.attempted === true;
    }
    if (q.kind === "typed") return (quizTyped[q.id] ?? "").trim().length > 0;
    if (q.kind === "numberLineTap" || q.kind === "numberLineJump") {
      return typeof quizLineAnswers[q.id] === "number";
    }
    if (q.kind === "chartFill") return quizChartDone[q.id] === true;
    if (q.kind === "mab") return quizMabAnswers[q.id]?.touched === true;
    if (q.kind === "moneyMake" || q.kind === "moneyChange" || q.kind === "moneyEnough") {
      return quizMoneyAnswers[q.id]?.attempted === true;
    }
    return typeof quizAnswers[q.id] === "number" || Boolean(quizTyped[q.id]?.trim());
  });

  const quizScore = useMemo(() => {
    return quizQuestions.reduce((acc, q) => {
      return acc + (isQuizQuestionCorrect(
        q,
        quizAnswers,
        quizTyped,
        quizLineAnswers,
        quizChartDone,
        quizMabAnswers,
        quizMoneyAnswers,
        quizLessonActivityResults
      ) ? 1 : 0);
    }, 0);
  }, [
    quizAnswers,
    quizQuestions,
    quizTyped,
    quizLineAnswers,
    quizChartDone,
    quizMabAnswers,
    quizMoneyAnswers,
    quizLessonActivityResults,
  ]);
  const quizCompletionTitle = isMeasurementRealm
    ? `${quizWeekPlan?.topic ?? "Measurelands"} Complete!`
    : year === "Prep" && Number(week) === 6
    ? "Number Builder Challenge Complete!"
    : year === "Prep" && Number(week) === 7
      ? "Teen Number Challenge Complete!"
      : year === "Prep" && Number(week) === 8
        ? "Number Master Challenge Complete!"
        : year === "Prep" && Number(week) === 9
          ? "Position Master Challenge Complete!"
          : year === "Prep" && Number(week) === 10
            ? "Ground Level Complete!"
            : year === "Prep" && Number(week) === 11
              ? "Ground Level Readiness Challenge Complete!"
              : "Quiz Results";
  const quizCompletionMessage = isMeasurementRealm
    ? quizWeekPlan?.lessons?.length
      ? `You explored ${quizWeekPlan.lessons.map((lesson) => lesson.title).join(", ")}.`
      : "You built your Measurelands skills across all three lessons."
    : year === "Prep" && Number(week) === 6
    ? "You built and split the numbers perfectly!"
    : year === "Prep" && Number(week) === 7
      ? "You mastered collections and teen numbers!"
      : year === "Prep" && Number(week) === 8
        ? "You mastered number paths and ordering!"
        : year === "Prep" && Number(week) === 9
          ? "You mastered ordinal and positional thinking!"
          : year === "Prep" && Number(week) === 10
            ? "You mastered Number Nexus Ground Level!"
            : year === "Prep" && Number(week) === 11
            ? "You proved your Ground Level readiness across every challenge floor!"
              : "Keep building across all three lessons.";
  const measurementQuizFocus = isMeasurementRealm
    ? quizWeekPlan?.lessons?.map((lesson) => lesson.title).filter(Boolean).join(" · ") || null
    : null;
  const quizLevelNumber = year === "Prep" ? 0 : Number(year.replace(/\D/g, "")) || 0;
  const quizChromeTheme = REALM_QUIZ_THEMES[quizRealmId];

  const lessonBreakdown = useMemo(
    () =>
      buildLessonBreakdown(
        quizQuestions,
        quizAnswers,
        quizTyped,
        quizLineAnswers,
        quizChartDone,
        quizMabAnswers,
        quizMoneyAnswers,
        quizLessonActivityResults,
        WEEKLY_QUIZ_QUESTIONS_PER_LESSON,
        lessonTitleLookup
      ),
    [
      quizAnswers,
      quizChartDone,
      quizLineAnswers,
      quizMabAnswers,
      quizMoneyAnswers,
      quizLessonActivityResults,
      quizQuestions,
      quizTyped,
      lessonTitleLookup,
    ]
  );
  const weakestLessonBreakdown = useMemo(
    () => getWeakestLessonBreakdown(lessonBreakdown),
    [lessonBreakdown]
  );
  const weakestLessonBreakdowns = useMemo(
    () => getLowestLessonBreakdowns(lessonBreakdown),
    [lessonBreakdown]
  );
  // No remediation when every question was correct.
  const quizHasMistakes = useMemo(
    () => lessonBreakdown.some((b) => b.correct < b.total),
    [lessonBreakdown]
  );

  // ── Quiz coach tip + Read Aloud summary (presentation layer only) ──
  const quizCoachTip = useMemo(() => {
    const labels = (weakestLessonBreakdown
      ? [weakestLessonBreakdown.lessonTitle ?? "", (weakestLessonBreakdown.skill ?? "").replace(/_/g, " ")]
      : lessonBreakdown.map((b) => b.lessonTitle ?? "")
    ).filter(Boolean);
    // Level 5 Measurelands and Number quizzes coach from the weakest lesson's own tip (ML5-16, L5N-16); the
    // quiz id alone fell through to a tip for another skill ("Compare the ends ...", "Count back one step ...").
    const weakestLessonId = year === "Year 5" && weakestLessonBreakdown
      ? quizRealmId === "measurement"
        ? `y5-measurement-w${week}-l${weakestLessonBreakdown.lessonNumber}`
        : quizRealmId === "number"
          ? `y5-w${week}-l${weakestLessonBreakdown.lessonNumber}`
          : null
      : null;
    // Level 7 Number and Measurelands quizzes get a Year 7 tip for the week (the keyword fallback gave Prep-level tips).
    const level7Tip = year === "Year 7" ? level7QuizCoachTip(quizRealmId, Number(week)) : undefined;
    if (level7Tip) return level7Tip;
    return getSkillCoaching(resolveCoachingKey({ realmId: quizRealmId, lessonId: weakestLessonId ?? quizLessonId, topicLabels: labels })).tip;
  }, [weakestLessonBreakdown, lessonBreakdown, quizLessonId, quizRealmId, year, week]);

  const quizRequiredCorrect = Math.ceil(quizQuestions.length * ((quizConfig?.passPercent ?? 80) / 100));
  const quizPassed = finalScore >= quizRequiredCorrect;
  /** Where a passed weekly quiz leads: the next week. The final week has no quiz; it ends with the post-test. */
  function goAfterQuizPass() {
    router.push(isNumber7
      ? level7WeekHome(Number(week) + 1)
      : `/program?year=${encodeURIComponent(year)}&week=${encodeURIComponent(String(Number(week) + 1))}&legacy=1${realmParam}`);
  }

  const quizReviewSpoken = useMemo(() => {
    const total = Math.max(1, quizQuestions.length);
    const pct = Math.round((finalScore / total) * 100);
    const requiredCorrect = Math.ceil(quizQuestions.length * ((quizConfig?.passPercent ?? 80) / 100));
    const passed = finalScore >= requiredCorrect;
    const parts: string[] = [
      `${quizCompletionTitle}.`,
      `${quizCompletionMessage}`,
      `You scored ${finalScore} out of ${quizQuestions.length}, ${pct} percent.`,
      passed
        ? `You passed. Week ${Number(week) + 1} is unlocked.`
        : `Keep going. You need ${requiredCorrect} out of ${quizQuestions.length} to pass. Week ${Number(week) + 1} is not unlocked yet.`,
    ];
    lessonBreakdown.forEach((b) => parts.push(
      `Lesson ${b.lessonNumber}${b.lessonTitle ? `, ${b.lessonTitle}` : ""}: ${b.correct} out of ${b.total}, ${b.percent} percent. ${getLessonFeedback(b.correct, b.total)}.`
    ));
    if (quizHasMistakes && weakestLessonBreakdowns.length > 0) {
      parts.push(`Recommended practice: ${weakestLessonBreakdowns
        .map((item) => `Lesson ${item.lessonNumber}${item.lessonTitle ? `, ${item.lessonTitle}` : ""}`)
        .join(" and ")}.`);
    } else {
      parts.push("Well done. You mastered every skill this week.");
    }
    parts.push(`Coach tip: ${quizCoachTip}`);
    parts.push("Available buttons include Back to Week.");
    if (quizHasMistakes) parts.push("You can choose Review my answers.");
    if (!passed) parts.push("You can choose Try again, or practise the recommended lesson.");
    if (passed) parts.push(`You can choose Go to Week ${Number(week) + 1}.`);
    return parts.join(" ");
  }, [
    finalScore,
    lessonBreakdown,
    quizCompletionMessage,
    quizCompletionTitle,
    quizConfig,
    quizCoachTip,
    quizHasMistakes,
    quizQuestions.length,
    weakestLessonBreakdowns,
    week,
  ]);
  function completeWeek(currentWeek: number) {
    const p = readProgress(quizRealmId);
    if (!p || p.status !== "ASSIGNED_PROGRAM") return;
    const nextWeek = getRecommendedAssignedWeek(
      readPersistedProgramStore(),
      p.year,
      Math.min(12, currentWeek + 1),
      p.requiredWeeks,
      quizRealmId,
      p.teacherAdvancedWeeks,
    );
    updateProgress({ assignedWeek: nextWeek }, quizRealmId);
  }

  async function submitQuiz() {
    if (quizSavingRef.current || quizSubmitted) return;
    quizSavingRef.current = true;
    const score = quizScore;
    const total = quizQuestions.length;
    const percent = total > 0 ? Math.round((score / total) * 100) : 0;
    const passRate = percent;
    const passThreshold = (quizConfig?.passPercent ?? 80) / 100;
    const passed = score >= Math.ceil(total * passThreshold);

    const questionResults = buildQuizQuestionResults(
      quizQuestions,
      quizAnswers,
      quizTyped,
      quizLineAnswers,
      quizChartDone,
      quizMabAnswers,
      quizMoneyAnswers,
      quizLessonActivityResults
    );
    const completedAt = new Date().toISOString();
    const replaySources: ReplayQuestionSource[] = quizQuestions.map((question, index) => {
      const result = questionResults[index];
      const lessonNumber = question.lessonTag ?? question.lessonNumber ?? Math.floor(index / 5) + 1;
      return {
        id: question.id,
        prompt: question.prompt,
        type: question.kind,
        options: question.options,
        correctAnswer: result?.correctAnswer ?? null,
        skillId: question.skill ?? question.quizMeta?.type,
        skillLabel: question.skill ?? lessonTitleLookup[lessonNumber] ?? `Lesson ${lessonNumber}`,
        strand: isMeasurementRealm ? "Measurement" : "Number",
        curriculumCodes: lessonCurriculumLookup[lessonNumber] ?? quizWeekPlan?.curriculum ?? [],
        linkedWeeks: [Number(week)],
        linkedLessons: [lessonNumber],
        reviewFeedback: question.feedbackIncorrect ?? question.feedbackCorrect,
        visual: question.visual,
        practiceTask: question.practiceTask,
      };
    });
    const replayQuestionResults = buildAssessmentQuestionSnapshots(
      replaySources,
      (_question, index) => questionResults[index]?.selectedAnswer ?? null,
      (question) => {
        const index = replaySources.indexOf(question);
        return questionResults[index]?.correct === true;
      },
      completedAt,
    );
    const mistakeItems = buildQuizMistakeReviewItems(
        quizQuestions,
        quizAnswers,
        quizTyped,
        quizLineAnswers,
        quizChartDone,
        quizMabAnswers,
        quizMoneyAnswers,
        quizLessonActivityResults,
        Number(week),
        lessonTitleLookup,
        year === "Prep" || year === "Year 1" ? "ground-level1" : year === "Year 2" || year === "Year 3" ? (quizRealmId === "number" ? "level2-3" : year === "Year 3" ? "realm-say-once" : "realm") : false
      );

    const quizCompletionKey = `quiz:${quizRealmId}:${year}:${week}`;
    const completionId = getOrCreateCompletionId(quizCompletionKey);
    const studentId = typeof window !== "undefined" ? localStorage.getItem(ACTIVE_STUDENT_KEY) : null;
    const attempt = {
      score,
      total,
      percent,
      passRate,
      passed,
      lessonBreakdown,
      questionResults: replayQuestionResults,
      replay_metadata: {
        duration_seconds: Math.max(0, Math.floor((Date.now() - sessionStartTime) / 1000)),
        question_snapshot_schema: 1,
      },
      insight: null,
      at: completedAt,
    };

    try {
      if (!studentId && !previewMode) throw new Error("No active student session");
      await saveNumberWeeklyQuizAttempt(
        studentId ?? "demo-preview", year, Number(week), attempt, completionId, quizRealmId
      );
      if (previewMode) {
        if(!isNumber7 || !isTeacherReview)persistProgramQuizComplete(year, Number(week), percent, quizRealmId, score, total);
      } else {
        await restoreStudentStateFromServer(studentId!, quizRealmId);
      }
      clearCompletionId(quizCompletionKey);
    } catch (error) {
      quizSavingRef.current = false;
      console.warn("[Quiz] Completion save failed:", error);
      window.alert("We couldn't save this quiz yet. Please try again.");
      return;
    }

    setFinalScore(score);
    setQuizSubmitted(true);
    setShowQuizMistakeReview(false);
    setQuizMistakeReviewItems(mistakeItems);

    if (previewMode && passed && !(isNumber7 && isTeacherReview)) {
      completeWeek(Number(week));
    }

    void trackLiveLearningEvent({
      eventType: "quiz_completed",
      level: year,
      strand: quizStrand,
      week: Number(week),
      lessonId: quizLessonId,
      lessonTitle: "Weekly Quiz",
      progressPercent: 100,
      progressLabel: `Completed weekly quiz · ${score}/${total}`,
      questionsAnswered: total,
      totalQuestions: total,
      correctCount: score,
      correctAnswers: score,
      accuracyPercent: percent,
      selectedAnswer: null,
      correctAnswer: null,
      isCorrect: passed,
      attemptNumber: 1,
      skillTag: weakestLessonBreakdown?.lessonTitle ?? "weekly_quiz",
      misconceptionTag: !passed && weakestLessonBreakdown
        ? `Low accuracy in ${weakestLessonBreakdown.lessonTitle ?? `Lesson ${weakestLessonBreakdown.lessonNumber}`}`
        : null,
    });

  }

  const currentQuiz = quizQuestions[quizIndex];
  // Level 1 choice questions: three choices in a row, four in two rows (none for other levels).
  const level1ChoiceCount = quizLevelNumber === 1 && currentQuiz?.kind === "mcq" ? currentQuiz.options?.length ?? 0 : 0;
  const level1ChoiceColumns = level1ChoiceCount === 3 ? "sm:grid-cols-3" : level1ChoiceCount === 4 ? "sm:grid-cols-2" : "";
  // Ground Number quiz questions with a hands-on way to answer (see lib/ground-hands-on).
  const groundQuiz = isGroundNumberQuiz && currentQuiz ? (currentQuiz as unknown as PrepNumberNexusQuizQuestion) : null;
  const groundHandsOn = groundQuiz ? groundQuizHandsOn(groundQuiz) : null;
  const groundQuizPrompt = groundQuiz ? groundQuizPodium(groundQuiz)?.prompt : undefined;
  // Level 1 Number quiz questions worked out by hand first (see lib/level1-hands-on). The picture
  // they replace drew the finished share or groups, so it is not shown as well.
  const level1Quiz = quizRealmId === "number" && year === "Year 1" && currentQuiz ? (currentQuiz as unknown as Year1NumberNexusQuizQuestion) : null;
  const level1HandsOn = level1Quiz ? level1QuizHandsOn(level1Quiz) : null;
  const isLevel2NumberQuiz = quizRealmId === "number" && year === "Year 2";
  const level2Quiz = isLevel2NumberQuiz && currentQuiz ? (currentQuiz as unknown as Year2NumberNexusQuizQuestion) : null;
  const level2Money = level2Quiz ? quizMoneyValues(level2Quiz) : null;
  function recordGroundBuiltAnswer(question: { id: string; options?: string[] }, answer: string | null) {
    if (quizSubmitted) return;
    const index = answer ? question.options?.indexOf(answer) ?? -1 : -1;
    setQuizAnswers((prev) => {
      const next = { ...prev };
      if (index >= 0) next[question.id] = index;
      else delete next[question.id];
      return next;
    });
    setQuizTyped((prev) => {
      const next = { ...prev };
      if (answer && index < 0) next[question.id] = answer;
      else delete next[question.id];
      return next;
    });
  }
  const currentQuizPrompt =
    groundQuizPrompt ?? (currentQuiz?.kind === "practiceTask"
      ? (currentQuiz.practiceTask && "speakText" in currentQuiz.practiceTask
          ? currentQuiz.practiceTask.speakText
          : undefined) ?? currentQuiz.prompt
      : currentQuiz?.prompt ?? "");
  const currentQuizId = currentQuiz?.id ?? null;
  const { autoReadEnabled } = useAutoReadSetting();
  const speechInteractionReady = useSpeechInteractionReady();
  const isCurrentQuizReading =
    speakState.isSpeaking &&
    speakState.currentText !== null &&
    currentQuizPrompt.length > 0 &&
    speakState.currentText === prepareSpeechText(currentQuizPrompt);

  useEffect(() => {
    if (!currentQuiz || isQuizQuestionSafe(currentQuiz)) return;
    setQuizQuestions((prev) =>
      prev.map((question, index) =>
        question.id === currentQuiz.id ? buildQuizRecoveryQuestion(question, index + 1) : question
      )
    );
  }, [currentQuiz]);

  useEffect(() => {
    if (year !== 'Year 7' || isTeacherReview) return;
    setYear7QuizAttempt(newLevel7QuizAttempt());
  }, [quizAttemptKey, year, isTeacherReview]);

  // A new attempt number rebuilds the quiz before the student has answered anything.
  useEffect(() => {
    if (year7QuizAttempt) setQuizQuestions(buildSafeQuizQuestions());
  }, [year7QuizAttempt, buildSafeQuizQuestions]);

  const lastAutoReadQuizIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (quizAttemptKeyRef.current === quizAttemptKey) return;
    quizAttemptKeyRef.current = quizAttemptKey;

    setQuizQuestions(buildSafeQuizQuestions());
    setQuizAnswers({});
    setQuizTyped({});
    setQuizLineAnswers({});
    setQuizChartDone({});
    setQuizMabAnswers({});
    setQuizMoneyAnswers({});
    setQuizLessonActivityResults({});
    setQuizCardWork({});
    setQuizSubmitted(false);
    setQuizMistakeReviewItems([]);
    setShowQuizMistakeReview(false);
    setFinalScore(0);
    setQuizIndex(0);
    setQuizGroupTaps({});
    liveQuizStartedRef.current = null;
    liveAnsweredQuestionIdsRef.current = new Set();
    lastAutoReadQuizIdRef.current = null;
  }, [buildSafeQuizQuestions, quizAttemptKey]);

  useEffect(() => {
    if (!autoReadEnabled || !speechInteractionReady) return;
    if (!currentQuizId || !currentQuizPrompt) return;
    if (lastAutoReadQuizIdRef.current === currentQuizId) return;

    lastAutoReadQuizIdRef.current = currentQuizId;
    void speak(currentQuizPrompt, undefined, "auto");
  }, [autoReadEnabled, currentQuizId, currentQuizPrompt, speechInteractionReady]);
  const isMoneyQuiz =
    currentQuiz?.kind === "moneyMake" ||
    currentQuiz?.kind === "moneyChange" ||
    currentQuiz?.kind === "moneyEnough";
  const isTapSkipQuiz =
    currentQuiz?.visual?.type === "rows" &&
    currentQuiz?.prompt?.toLowerCase().startsWith("tap the groups");

  const currentQuizGroupTaps =
    currentQuiz && isTapSkipQuiz && currentQuiz.visual?.type === "rows"
      ? (quizGroupTaps[currentQuiz.id] ??
          Array.from({ length: currentQuiz.visual.rows.length }, () => false))
      : [];

  function isQuestionAnswered(question: QuizQuestion | undefined | null) {
    if (!question) return false;
    if (question.kind === "lessonActivity" || question.kind === "practiceTask") {
      return quizLessonActivityResults[question.id]?.attempted === true;
    }
    if (question.kind === "typed") return (quizTyped[question.id] ?? "").trim().length > 0;
    if (question.kind === "numberLineTap" || question.kind === "numberLineJump") {
      return typeof quizLineAnswers[question.id] === "number";
    }
    if (question.kind === "chartFill") return quizChartDone[question.id] === true;
    if (question.kind === "mab") return quizMabAnswers[question.id]?.touched === true;
    if (question.kind === "moneyMake" || question.kind === "moneyChange" || question.kind === "moneyEnough") {
      return quizMoneyAnswers[question.id]?.attempted === true;
    }
    return typeof quizAnswers[question.id] === "number" || Boolean(quizTyped[question.id]?.trim());
  }

  const currentAnswered = isQuestionAnswered(currentQuiz);

  useEffect(() => {
    if (!year || !week || quizQuestions.length === 0 || quizSubmitted) return;
    const quizKey = quizAttemptKey;
    if (liveQuizStartedRef.current === quizKey) return;
    liveQuizStartedRef.current = quizKey;
    void trackLiveLearningEvent({
      eventType: "quiz_started",
      level: year,
      strand: quizStrand,
      week: Number(week),
      lessonId: quizLessonId,
      lessonTitle: "Weekly Quiz",
      progressPercent: 0,
      progressLabel: "Quiz started",
    });
  }, [quizAttemptKey, quizLessonId, quizQuestions.length, quizRealmId, quizStrand, quizSubmitted, week, year]);

  useEffect(() => {
    if (!currentQuiz || quizSubmitted) return;
    const progressPercent = quizQuestions.length
      ? Math.round((quizIndex / quizQuestions.length) * 100)
      : 0;
    void trackLiveLearningEvent({
      eventType: "question_loaded",
      level: year,
      strand: quizStrand,
      week: Number(week),
      lessonId: quizLessonId,
      lessonTitle: "Weekly Quiz",
      activityId: currentQuiz.lessonTag ? `lesson-${currentQuiz.lessonTag}` : currentQuiz.kind,
      activityLabel: currentQuiz.skill ?? currentQuiz.kind,
      questionId: currentQuiz.id,
      questionText: currentQuiz.prompt,
      questionType: currentQuiz.kind,
      questionOptions: getQuizQuestionOptions(currentQuiz),
      correctAnswer: getQuizCorrectAnswer(currentQuiz),
      progressPercent,
      progressLabel: `Quiz question ${quizIndex + 1} of ${quizQuestions.length}`,
      skillTag: currentQuiz.skill ?? currentQuiz.quizMeta?.type ?? currentQuiz.kind,
    });
    scheduleIdleLiveEvent({
      level: year,
      strand: quizStrand,
      week: Number(week),
      lessonId: quizLessonId,
      lessonTitle: "Weekly Quiz",
      activityId: currentQuiz.lessonTag ? `lesson-${currentQuiz.lessonTag}` : currentQuiz.kind,
      activityLabel: currentQuiz.skill ?? currentQuiz.kind,
      questionId: currentQuiz.id,
      questionText: currentQuiz.prompt,
      questionType: currentQuiz.kind,
      progressPercent,
      progressLabel: `Quiz question ${quizIndex + 1} of ${quizQuestions.length}`,
      skillTag: currentQuiz.skill ?? currentQuiz.quizMeta?.type ?? currentQuiz.kind,
    });
    return () => {
      clearIdleLiveEventTimer();
    };
  }, [currentQuiz, quizIndex, quizLessonId, quizQuestions.length, quizStrand, quizSubmitted, week, year]);

  useEffect(() => {
    if (!currentQuiz || !currentAnswered || quizSubmitted) return;
    if (liveAnsweredQuestionIdsRef.current.has(currentQuiz.id)) return;
    liveAnsweredQuestionIdsRef.current.add(currentQuiz.id);
    const distinctAnswered = quizQuestions.filter((question) => {
      if (question.kind === "lessonActivity" || question.kind === "practiceTask") {
        return quizLessonActivityResults[question.id]?.attempted === true;
      }
      if (question.kind === "typed") return (quizTyped[question.id] ?? "").trim().length > 0;
      if (question.kind === "numberLineTap" || question.kind === "numberLineJump") {
        return typeof quizLineAnswers[question.id] === "number";
      }
      if (question.kind === "chartFill") return quizChartDone[question.id] === true;
      if (question.kind === "mab") return quizMabAnswers[question.id]?.touched === true;
      if (question.kind === "moneyMake" || question.kind === "moneyChange" || question.kind === "moneyEnough") {
        return quizMoneyAnswers[question.id]?.attempted === true;
      }
      return typeof quizAnswers[question.id] === "number";
    }).length;
    const distinctCorrect = quizQuestions.filter((question) => isQuizQuestionCorrect(
      question,
      quizAnswers,
      quizTyped,
      quizLineAnswers,
      quizChartDone,
      quizMabAnswers,
      quizMoneyAnswers,
      quizLessonActivityResults,
    )).length;
    void trackLiveLearningEvent({
      eventType: isQuizQuestionCorrect(
        currentQuiz,
        quizAnswers,
        quizTyped,
        quizLineAnswers,
        quizChartDone,
        quizMabAnswers,
        quizMoneyAnswers,
        quizLessonActivityResults
      )
        ? "answer_correct"
        : "answer_incorrect",
      level: year,
      strand: quizStrand,
      week: Number(week),
      lessonId: quizLessonId,
      lessonTitle: "Weekly Quiz",
      activityId: currentQuiz.lessonTag ? `lesson-${currentQuiz.lessonTag}` : currentQuiz.kind,
      activityLabel: currentQuiz.skill ?? currentQuiz.kind,
      questionId: currentQuiz.id,
      questionText: currentQuiz.prompt,
      questionType: currentQuiz.kind,
      questionOptions: getQuizQuestionOptions(currentQuiz),
      selectedAnswer:
        typeof quizAnswers[currentQuiz.id] === "number" && currentQuiz.options?.[quizAnswers[currentQuiz.id]]
          ? currentQuiz.options[quizAnswers[currentQuiz.id]]
          : (quizTyped[currentQuiz.id] ?? "").trim() || null,
      correctAnswer: getQuizCorrectAnswer(currentQuiz),
      isCorrect: isQuizQuestionCorrect(
        currentQuiz,
        quizAnswers,
        quizTyped,
        quizLineAnswers,
        quizChartDone,
        quizMabAnswers,
        quizMoneyAnswers,
        quizLessonActivityResults
      ),
      progressPercent: quizQuestions.length
        ? Math.round(((quizIndex + 1) / quizQuestions.length) * 100)
        : 0,
      progressLabel: `Quiz question ${quizIndex + 1} of ${quizQuestions.length}`,
      questionsAnswered: distinctAnswered,
      totalQuestions: quizQuestions.length,
      correctCount: distinctCorrect,
      skillTag: currentQuiz.skill ?? currentQuiz.quizMeta?.type ?? currentQuiz.kind,
    });
  }, [
    currentAnswered,
    currentQuiz,
    quizAnswers,
    quizChartDone,
    quizIndex,
    quizLessonActivityResults,
    quizLineAnswers,
    quizMabAnswers,
    quizMoneyAnswers,
    quizLessonId,
    quizQuestions,
    quizQuestions.length,
    quizStrand,
    quizSubmitted,
    quizTyped,
    week,
    year,
  ]);

  // Live XP / correct counter for the quiz HUD
  // Count answered, never correct: a live correct count lets a student change an
  // answer until the number goes up, which turns the weekly quiz into guessing.
  const liveAnsweredCount = quizQuestions.filter((q) => isQuestionAnswered(q)).length;
  // ---------------------------
  // UI
  // ---------------------------
  if (weekHasNoQuiz) return SESSION_LOADING;

  if (showPostTestTransition) {
    return <PostTestTransition year={year} realmId={realmId} />;
  }

  if (showQuizMistakeReview) {
    return (
      <MistakeReviewPanel
        mode="quiz"
        realmId={realmId}
        items={quizMistakeReviewItems}
        onFinish={() => setShowQuizMistakeReview(false)}
      />
    );
  }

  if (!isLesson && quizSubmitted) {
    const weakestLessonNumber = weakestLessonBreakdown?.lessonNumber ?? 1;
    return (
      <QuizFinish
        realmId={quizRealmId}
        levelLabel={formatStudentLevelLabel(year)}
        week={Number(week)}
        topic={quizWeekPlan?.topic}
        score={finalScore}
        total={quizQuestions.length}
        requiredCorrect={quizRequiredCorrect}
        passed={quizPassed}
        junior={quizLevelNumber <= 2}
        xp={quizXp}
        lessons={lessonBreakdown.map((item) => ({ title: item.lessonTitle, score: item.correct, total: item.total }))}
        coachTip={quizHasMistakes ? quizCoachTip : QUIZ_PERFECT_SCORE_TIP}
        next={{ name: `Week ${Number(week) + 1}`, detail: `Week ${Number(week) + 1} · Lesson 1`, go: goAfterQuizPass }}
        practise={{
          label: `Practise Lesson ${weakestLessonNumber}`,
          onClick: () => router.push(buildLessonRoute({ yearLabel: year, week: Number(week), lessonNumber: weakestLessonNumber, realmId })),
        }}
        onReview={quizMistakeReviewItems.length > 0 ? () => setShowQuizMistakeReview(true) : undefined}
        onRetry={() => window.location.reload()}
        onBack={backToWeek}
        speech={quizReviewSpoken}
      />
    );
  }

  return (
    <main
      className={isLesson
        ? "min-h-screen bg-background flex items-center justify-center px-6 py-10"
        : "relative isolate min-h-screen px-3 py-4 sm:px-6"}
      style={isLesson ? undefined : (getWeeklyQuizTheme(quizRealmId) as CSSProperties)}
    >
      <ActiveLearningTracker context="session" />
      <FitToScreen className={isLesson ? "w-full max-w-5xl" : "mx-auto w-full max-w-[1500px]"}>
        {isLesson ? <div className="mb-4">
          <button
            onClick={backToWeek}
            className={[
              "text-sm font-bold transition",
              isLesson
                ? "text-primary hover:underline"
                : isMeasurementRealm
                  ? "text-amber-500 hover:text-amber-400"
                  : "text-teal-300 hover:text-teal-200",
            ].join(" ")}
          >
            ← Back to Week {week}
          </button>
        </div> : (
          <RealmWeeklyQuizChrome
            realm={quizRealmId}
            levelNumber={quizLevelNumber}
            levelLabel={studentLevelLabel}
            year={year}
            week={Number(week)}
            questionCount={quizQuestions.length || 15}
            focus={measurementQuizFocus}
            demoMode={previewMode || DEMO_MODE}
            compact
            onBack={backToWeek}
          />
        )}

        {/* Wrapper card */}
        <div
          className={isLesson
            ? "rounded-3xl overflow-hidden shadow-xl border border-border/50 bg-card"
            : "rounded-[30px] bg-[image:var(--quiz-frame)] p-[3px] shadow-[0_30px_80px_rgba(0,0,0,0.5)]"}
        >
          {/* Hero gradient header */}
          {isLesson ? (
            <div className="bg-gradient-to-br from-primary to-primary/80 text-white px-6 py-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-1 text-sm font-semibold mb-3">
                {studentLevelLabel} • Week {week}
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold font-display">{title}</h1>
              <p className="text-white/80 text-sm mt-1">
                {lessonStarted ? "Complete the timed practice" : "Watch the video and begin practice"}
              </p>
            </div>
          ) : null}

          <div
            className={isLesson ? "bg-background px-6 py-8" : "overflow-clip rounded-[27px] px-3 py-5 sm:px-6 sm:py-7"}
            style={!isLesson ? { background: quizChromeTheme.workspaceBg } : undefined}
          >

        {isLesson ? (
          <>
            {!lessonStarted ? (
              <>
                {/* Video section */}
                <div className="bg-card rounded-3xl border border-border shadow-sm p-6 mb-8">
                  <div className="flex items-center gap-2 text-foreground font-bold mb-5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-trust-blue-light text-trust-blue">
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                    Lesson Video
                  </div>
                  {hasEmbeddedLessonVideo ? (
                    <>
                      <div
                        className="rounded-2xl overflow-hidden"
                        style={{ position: "relative", width: "100%", paddingTop: "56.25%" }}
                      >
                        <iframe
                          src="https://player.vimeo.com/video/1183966051?h=ff99ab69f7"
                          width="100%"
                          height="100%"
                          frameBorder="0"
                          allow="autoplay; fullscreen; picture-in-picture"
                          allowFullScreen
                          className="absolute left-0 top-0 h-full w-full"
                          title="Lesson video"
                        />
                      </div>
                      <div className="mt-3 text-sm text-foreground/80">
                        Watch this first, then start the lesson.
                      </div>
                    </>
                  ) : (
                    <div className="aspect-video rounded-2xl border-2 border-dashed border-border bg-card flex items-center justify-center text-muted-foreground" />
                  )}
                </div>

                {/* Motivation banner */}
                <div className="rounded-2xl border border-primary/20 bg-primary-light p-6 mb-8">
                  <div className="flex items-center gap-2 font-bold text-primary mb-2"><Sparkles className="h-4 w-4" /> Keep going!</div>
                  <div className="text-sm text-foreground/80">Keep working to unlock your RELIQ card.</div>
                </div>

                <button
                  onClick={() => setLessonStarted(true)}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-primary to-primary/80 text-primary-foreground font-extrabold text-xl hover:opacity-90 transition-all active:scale-[0.98] shadow-lg"
                  style={{ boxShadow: "0 8px 24px -8px hsl(var(--primary) / 0.4)" }}
                >
                  Begin Practise
                </button>
              </>
            ) : (
              <>
                <div className="text-center mb-6">
                  <div className="text-sm text-muted-foreground">Timed practice — complete questions to finish the lesson</div>
                </div>
                <button
                  onClick={completeLesson}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-primary to-primary/80 text-primary-foreground font-extrabold text-xl hover:opacity-90 transition-all active:scale-[0.98] shadow-lg"
                  style={{ boxShadow: "0 8px 24px -8px hsl(var(--primary) / 0.4)" }}
                >
                  Complete Lesson
                </button>
              </>
            )}
          </>
        ) : (
          <>
            {/* Game-style HUD */}
            {quizQuestions.length ? (
              <div
                className={[
                  // Ground and Level 1: progress and badges share one row, so the question gets the room.
                  quizLevelNumber <= 1 ? "-mx-3 -mt-5 mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t px-3 pt-3 pb-3 sm:-mx-6 sm:-mt-7 sm:px-6" : "-mx-3 -mt-5 mb-6 border-t px-3 pt-3 pb-4 sm:-mx-6 sm:-mt-7 sm:px-6",
                  isMeasurementRealm ? "border-yellow-900/20" : "border-teal-300/15",
                ].join(" ")}
                style={isMeasurementRealm ? {
                  background:
                    "linear-gradient(135deg, #1f1406 0%, #342109 50%, #5b3a10 100%)",
                  boxShadow:
                    "inset 0 1px 0 rgba(200,160,48,0.12), 0 8px 20px -12px rgba(0,0,0,0.55)",
                } : {
                  background:
                    "linear-gradient(135deg, #021716 0%, #042925 55%, #053b35 100%)",
                  boxShadow:
                    "inset 0 1px 0 rgba(94,234,212,0.12), 0 8px 20px -12px rgba(0,0,0,0.55)",
                }}
              >
                <QuizRuneProgress
                  total={quizQuestions.length}
                  current={quizIndex}
                  isDone={(index) => isQuestionAnswered(quizQuestions[index])}
                  // Only answered questions (or the current one) can be revisited; no skipping ahead.
                  onJump={(index) => { if (index === quizIndex || isQuestionAnswered(quizQuestions[index])) setQuizIndex(index); }}
                  // Ground and Level 1: closer diamonds, so progress and badges stay on one row on an iPad.
                  compact={quizLevelNumber <= 1}
                />
                <div className={`flex items-center gap-2 ${quizLevelNumber <= 1 ? "ml-auto shrink-0 whitespace-nowrap" : "mt-3 flex-wrap"}`}>
                  {currentQuiz?.lessonTag ? (
                    <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 font-[family-name:var(--font-display)] text-xs font-black uppercase tracking-[0.1em] text-white">
                      Lesson {currentQuiz.lessonTag}
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-500/15 px-3 py-1.5 font-[family-name:var(--font-display)] text-xs font-black uppercase tracking-[0.1em] text-amber-100">
                    <Zap className="h-3.5 w-3.5" /> {liveAnsweredCount} answered
                  </span>
                  <button
                    type="button"
                    onClick={() => speak(currentQuizPrompt)}
                    aria-label="Read question aloud"
                    className={[
                      "ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-bold transition",
                      isCurrentQuizReading ? "border-white/50 bg-white/20 text-white" : "border-white/20 bg-white/10 text-white hover:bg-white/15",
                    ].join(" ")}
                  >
                    <Volume2 className="h-4 w-4" /> Read
                  </button>
                </div>
              </div>
            ) : null}

            <div className="mb-6">

              {quizQuestions.length ? (
                <div data-level1-look={(newLookLevel === 1 || newLookLevel === 2) && quizRealmId === "number" ? "number" : undefined} data-number-nexus-level={newLookLevel >= 3 && quizRealmId === "number" ? String(newLookLevel) : undefined} data-premium-task className="rounded-[22px] border-2 border-[var(--quiz-border)] bg-white/80 p-3 shadow-[0_6px_0_rgba(15,23,42,0.05)] sm:p-6">
                  {/* Question cards that show their own prompt don't get it printed twice. */}
                  {!isMoneyQuiz && currentQuiz?.kind !== "lessonActivity" && !(currentQuiz?.kind === "practiceTask" && currentQuiz.practiceTask && !taskNeedsPagePrompt(currentQuiz.practiceTask.kind)) ? (
                    <div
                      className={[
                        "mb-4 rounded-xl px-3 py-3 transition-all",
                        isCurrentQuizReading
                          ? "bg-primary/5 ring-2 ring-primary/20"
                          : "",
                      ].join(" ")}
                    >
                      {/* The question stands alone: a "Prompt" label above it cost a line on an iPad screen and told a child nothing. */}
                      <div className="font-[family-name:var(--font-display)] text-[1.5rem] font-extrabold leading-tight text-foreground md:text-[1.75rem]">
                        <MathFormattedText text={groundQuizPrompt ?? currentQuiz?.prompt ?? ""} compactFractions />
                      </div>
                    </div>
                  ) : null}

                  {currentQuiz?.kind === "moneyMake" && currentQuiz.moneyMake ? (
                    <MoneyMakeAmount
                      key={`quiz-money-${currentQuiz.id}`}
                      target={currentQuiz.moneyMake.target}
                      hideCheck={true}
                      hideTotal={true}
                      onAttempt={() =>
                        setQuizMoneyAnswers((prev) => ({
                          ...prev,
                          [currentQuiz.id]: { attempted: true, correct: prev[currentQuiz.id]?.correct ?? false },
                        }))
                      }
                      onCorrect={() =>
                        setQuizMoneyAnswers((prev) => ({
                          ...prev,
                          [currentQuiz.id]: { attempted: true, correct: true },
                        }))
                      }
                      onWrong={() =>
                        setQuizMoneyAnswers((prev) => ({
                          ...prev,
                          [currentQuiz.id]: { attempted: true, correct: false },
                        }))
                      }
                    />
                  ) : null}

                  {currentQuiz?.kind === "moneyChange" && currentQuiz.moneyChange ? (
                    <MoneyChange
                      paid={currentQuiz.moneyChange.paid}
                      cost={currentQuiz.moneyChange.cost}
                      options={currentQuiz.moneyChange.options}
                      answer={currentQuiz.moneyChange.answer}
                      onCorrect={() =>
                        setQuizMoneyAnswers((prev) => ({
                          ...prev,
                          [currentQuiz.id]: { attempted: true, correct: true },
                        }))
                      }
                      onWrong={() =>
                        setQuizMoneyAnswers((prev) => ({
                          ...prev,
                          [currentQuiz.id]: { attempted: true, correct: false },
                        }))
                      }
                    />
                  ) : null}

                  {currentQuiz?.kind === "moneyEnough" && currentQuiz.moneyEnough ? (
                    <MoneyEnough
                      have={currentQuiz.moneyEnough.have}
                      cost={currentQuiz.moneyEnough.cost}
                      answer={currentQuiz.moneyEnough.answer}
                      showExplanation={false}
                      onCorrect={() =>
                        setQuizMoneyAnswers((prev) => ({
                          ...prev,
                          [currentQuiz.id]: { attempted: true, correct: true },
                        }))
                      }
                      onWrong={() =>
                        setQuizMoneyAnswers((prev) => ({
                          ...prev,
                          [currentQuiz.id]: { attempted: true, correct: false },
                        }))
                      }
                    />
                  ) : null}

                  {/* Hands-on cards: the first answer is scored and reviewed, and once given the card takes no retry.
                      An answered card stays mounted (hidden) on other questions, so Back and Next show it as answered. */}
                  {quizQuestions.map((question, questionIndex) => {
                    if (question.kind !== "practiceTask" || !question.practiceTask) return null;
                    const answered = quizLessonActivityResults[question.id]?.answered === true;
                    const isCurrent = question.id === currentQuiz?.id;
                    if (!isCurrent && !answered) return null;
                    return (
                      <div key={question.id} hidden={!isCurrent}>
                        <QuizPicksContext.Provider value>
                          <QuizCardWorkContext.Provider value={{ saved: quizCardWork[question.id], save: (work) => setQuizCardWork((prev) => ({ ...prev, [question.id]: work })) }}>
                            <NewLookScope level={newLookLevel} realm={quizRealmId}>
                              <QuizAnswerLock locked={answered} onChoice={(words) => { quizTappedWordsRef.current[question.id] = words; }}>
                                <TaskRenderer
                                  task={question.practiceTask}
                                  taskNonce={questionIndex}
                                  assessmentMode
                                  weeklyQuiz
                                  callbacks={{
                                    markCorrect: () => setQuizLessonActivityResults((prev) => recordFirstQuizAnswer(prev, question.id, { correct: true })),
                                    markCorrectSoft: () => setQuizLessonActivityResults((prev) => recordFirstQuizAnswer(prev, question.id, { correct: true })),
                                    markWrong: (studentAnswer, correctAnswer) =>
                                      setQuizLessonActivityResults((prev) => recordFirstQuizAnswer(prev, question.id, { correct: false, review: recordReviewAnswer(reportedOrTapped(studentAnswer, quizTappedWordsRef.current[question.id] ?? null), correctAnswer) })),
                                    markAttempted: () => setQuizLessonActivityResults((prev) => recordQuizInteraction(prev, question.id)),
                                  }}
                                />
                              </QuizAnswerLock>
                            </NewLookScope>
                          </QuizCardWorkContext.Provider>
                        </QuizPicksContext.Provider>
                      </div>
                    );
                  })}

                  {/* The first checked answer is final. An answered card stays mounted (hidden) while the child is on
                      another question, so Back and Next show the answer exactly as it was given. */}
                  {quizQuestions.map((question) => {
                    if (question.kind !== "lessonActivity" || !question.activity || !question.questionData) return null;
                    const result = quizLessonActivityResults[question.id];
                    const isCurrent = question.id === currentQuiz?.id;
                    if (!isCurrent && !result?.answered) return null;
                    return (
                      <div key={question.id} hidden={!isCurrent}>
                        <WeeklyQuizLessonActivity
                          activity={question.activity}
                          questionData={question.questionData}
                          prompt={question.prompt}
                          realmId={quizRealmId}
                          level={newLookLevel}
                          result={result}
                          onRecord={(answer) => setQuizLessonActivityResults((prev) => recordFirstQuizAnswer(prev, question.id, answer))}
                        />
                      </div>
                    );
                  })}

                  {currentQuiz?.visual?.type === "dots" ? (
                    <div className="rounded-2xl border bg-white p-4 mb-3">
                      {isWeek9 ? (
                        <ClickableDotGrid
                          key={`quiz-dots-${currentQuiz.id}`}
                          count={currentQuiz.visual.count}
                          cols={currentQuiz.visual.cols}
                          rows={currentQuiz.visual.rows}
                          dotSize={currentQuiz.visual.dotSize}
                          gap={currentQuiz.visual.gap}
                        />
                      ) : (
                        <StaticDotGrid
                          key={`quiz-dots-${currentQuiz.id}`}
                          count={currentQuiz.visual.count}
                          cols={currentQuiz.visual.cols}
                          rows={currentQuiz.visual.rows}
                          dotSize={currentQuiz.visual.dotSize}
                          gap={currentQuiz.visual.gap}
                        />
                      )}
                    </div>
                  ) : null}
                  {currentQuiz?.visual?.type === "repeating_pattern" ? (
                    <div className="mb-3 rounded-lg border-2 border-cyan-800/20 bg-white p-4">
                      <RepeatingPatternStrip sequence={currentQuiz.visual.sequence} />
                    </div>
                  ) : null}
                  {groundQuiz && groundHandsOn ? (
                    <GroundNumberQuizHandsOn
                      key={groundQuiz.id}
                      question={groundQuiz}
                      chosen={quizAnswers[groundQuiz.id]}
                      built={groundQuiz.options?.[quizAnswers[groundQuiz.id] ?? -1] ?? quizTyped[groundQuiz.id]}
                      onChoose={(index) => chooseQuiz(quizIndex, index)}
                      onBuilt={(answer) => recordGroundBuiltAnswer(groundQuiz, answer)}
                    />
                  ) : currentQuiz?.visual?.type.startsWith("ground_quiz_") ? (
                    <GroundNumberNexusQuizVisual visual={currentQuiz.visual as PrepNumberNexusQuizVisual} />
                  ) : null}
                  {level1Quiz && level1HandsOn ? <Level1NumberQuizHandsOn key={level1Quiz.id} question={level1Quiz} /> : null}
                  {level2Quiz && level2Money ? <Level2NumberQuizHandsOn key={level2Quiz.id} question={level2Quiz} /> : null}
                  {currentQuiz?.visual?.type === "money" && !level2Money ? (
                    <div className="mb-3 rounded-lg border border-teal-200 bg-[#f8fbfc] p-4 shadow-sm">
                      <div className="flex min-h-20 flex-wrap items-center justify-center gap-4">
                        {isLevelThreeNumberQuiz ? currentQuiz.visual.items.map((item, index) => (
                          // Level 3 shows the lesson's money: real relative sizes, each labelled.
                          <MoneyArt key={`${currentQuiz.id}-${item.label}-${index}`} value={item.value} />
                        )) : currentQuiz.visual.items.map((item, index) => (
                          <Image
                            key={`${currentQuiz.id}-${item.label}-${index}`}
                            src={item.image}
                            alt={item.label}
                            width={item.kind === "note" ? 112 : 64}
                            height={64}
                            className={item.kind === "note" ? "h-16 w-auto object-contain" : "h-16 w-16 object-contain"}
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {currentQuiz?.visual?.type === "fraction" ? (
                    <div className="mb-3 rounded-lg border border-teal-200 bg-[#f8fbfc] p-5 shadow-sm">
                      <div
                        className="mx-auto grid h-20 max-w-xl overflow-hidden rounded-lg border-2 border-slate-700 bg-white"
                        style={{ gridTemplateColumns: `repeat(${currentQuiz.visual.parts}, minmax(0, 1fr))` }}
                        role="img"
                        aria-label={currentQuiz.visual.label ?? `${currentQuiz.visual.selected} of ${currentQuiz.visual.parts} equal parts shaded`}
                      >
                        {Array.from({ length: currentQuiz.visual.parts }, (_, index) => (
                          <div
                            key={`${currentQuiz.id}-fraction-${index}`}
                            className={[
                              index < (currentQuiz.visual as { type: "fraction"; selected: number }).selected ? "bg-teal-400" : "bg-white",
                              index > 0 ? "border-l-2 border-slate-700" : "",
                            ].join(" ")}
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {currentQuiz?.visual?.type === "number_line" ? (
                    <div className="mb-3 rounded-lg border border-teal-200 bg-[#f8fbfc] px-6 py-5 shadow-sm">
                      <div
                        className="relative mx-auto h-28 max-w-4xl"
                        role="img"
                        aria-label={`Number line from ${currentQuiz.visual.min} to ${currentQuiz.visual.max} with one marked position`}
                      >
                        <div className="absolute left-0 right-0 top-10 h-1 rounded bg-slate-600" />
                        {currentQuiz.visual.ticks.map((tick) => {
                          const line = currentQuiz.visual as { type: "number_line"; min: number; max: number; labels?: number[] };
                          const position = ((tick - line.min) / (line.max - line.min)) * 100;
                          const labelled = quizLineLabelled(line, tick);
                          return (
                            <div
                              key={`${currentQuiz.id}-tick-${tick}`}
                              className="absolute top-7 -translate-x-1/2 text-center"
                              style={{ left: `${position}%` }}
                            >
                              <div className={`mx-auto w-0.5 bg-slate-600 ${labelled ? "h-7" : "mt-1.5 h-4"}`} />
                              {labelled ? <div className="mt-2 text-base font-bold text-slate-700">{tick}</div> : null}
                            </div>
                          );
                        })}
                        <div
                          className="absolute top-[1.15rem] -translate-x-1/2"
                          style={{
                            left: `${((currentQuiz.visual.marker - currentQuiz.visual.min) / (currentQuiz.visual.max - currentQuiz.visual.min)) * 100}%`,
                          }}
                        >
                          <div className="h-11 w-1 rounded bg-teal-500" />
                          <div className="mx-[-0.4rem] mt-[-0.15rem] h-4 w-4 rounded-full border-2 border-white bg-teal-500 shadow" />
                        </div>
                      </div>
                    </div>
                  ) : null}
                  {currentQuiz?.visual?.type === "number_chart" ? (
                    <div className="mb-3 rounded-lg border border-teal-200 bg-[#f8fbfc] p-5 shadow-sm">
                      <div
                        className="mx-auto grid max-w-md grid-cols-3 gap-2"
                        role="img"
                        aria-label="A number chart with one empty cell"
                      >
                        {currentQuiz.visual.values.map((value, index) => (
                          <div
                            key={`${currentQuiz.id}-chart-${index}`}
                            className={[
                              "grid min-h-16 place-items-center rounded-lg border text-2xl font-extrabold",
                              value === null
                                ? "border-2 border-dashed border-teal-500 bg-teal-50 text-teal-800"
                                : "border-slate-200 bg-white text-slate-900",
                            ].join(" ")}
                          >
                            {value ?? "?"}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {currentQuiz?.visual?.type === "place_value" ? (
                    <div className="mb-3 rounded-lg border border-teal-200 bg-[#f8fbfc] p-5 shadow-sm">
                      <div className="mx-auto flex max-w-3xl flex-wrap items-end justify-center gap-10" role="img" aria-label={`${currentQuiz.visual.tens} tens rods and ${currentQuiz.visual.ones} ones blocks`}>
                        <div className="text-center">
                          <div className="mb-3 flex min-h-36 flex-wrap items-end justify-center gap-2">
                            {Array.from({ length: currentQuiz.visual.tens }, (_, index) => (
                              <div key={`${currentQuiz.id}-ten-${index}`} className="grid h-32 w-8 grid-rows-10 overflow-hidden rounded border border-cyan-500 bg-cyan-100 shadow-sm">
                                {Array.from({ length: 10 }, (_, unitIndex) => (
                                  <div key={`${currentQuiz.id}-ten-${index}-unit-${unitIndex}`} className={unitIndex > 0 ? "border-t border-cyan-400" : ""} />
                                ))}
                              </div>
                            ))}
                          </div>
                          <div className="text-sm font-bold uppercase text-slate-600">Tens</div>
                        </div>
                        <div className="text-center">
                          <div className="mb-3 flex min-h-36 max-w-48 flex-wrap content-end justify-center gap-2">
                            {Array.from({ length: currentQuiz.visual.ones }, (_, index) => (
                              <div key={`${currentQuiz.id}-one-${index}`} className="h-8 w-8 rounded border border-amber-500 bg-amber-100 shadow-sm" />
                            ))}
                          </div>
                          <div className="text-sm font-bold uppercase text-slate-600">Ones</div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                  {currentQuiz?.visual?.type === "part_whole" ? (
                    <div className="mb-3 rounded-lg border border-teal-200 bg-[#f8fbfc] p-5 shadow-sm">
                      <div className="mx-auto grid max-w-lg grid-cols-2 gap-3 text-center" role="img" aria-label={`Part-whole model with a whole of ${currentQuiz.visual.whole}, one part of ${currentQuiz.visual.knownPart}, and one missing part`}>
                        <div className="grid min-h-24 place-items-center rounded-lg border-2 border-cyan-500 bg-white text-3xl font-extrabold text-slate-900">
                          {currentQuiz.visual.knownPart}
                        </div>
                        <div className="grid min-h-24 place-items-center rounded-lg border-2 border-dashed border-cyan-500 bg-white text-3xl font-extrabold text-slate-900">?</div>
                        <div className="col-span-2 mx-auto grid min-h-24 w-2/3 place-items-center rounded-lg border-2 border-emerald-600 bg-emerald-50 text-3xl font-extrabold text-slate-900">
                          {currentQuiz.visual.whole}
                        </div>
                      </div>
                    </div>
                  ) : null}
                  {currentQuiz?.visual?.type === "collection_change" && !level1HandsOn ? (
                    <div className="mb-3 rounded-lg border border-teal-200 bg-[#f8fbfc] p-5 shadow-sm">
                      <div
                        className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-5"
                        role="img"
                        aria-label={currentQuiz.visual.action === "add" ? `${currentQuiz.visual.start} objects and ${currentQuiz.visual.change} more objects` : `${currentQuiz.visual.start} objects with ${currentQuiz.visual.change} crossed out`}
                      >
                        <div className="flex max-w-sm flex-wrap justify-center gap-2">
                          {Array.from({ length: currentQuiz.visual.start }, (_, index) => {
                            const removed = currentQuiz.visual?.type === "collection_change"
                              && currentQuiz.visual.action === "remove"
                              && index >= currentQuiz.visual.start - currentQuiz.visual.change;
                            return (
                              <div
                                key={`${currentQuiz.id}-start-${index}`}
                                className={[
                                  "relative h-10 w-10 rounded-full border-2 shadow-sm",
                                  removed ? "border-rose-400 bg-rose-100" : "border-cyan-500 bg-cyan-200",
                                ].join(" ")}
                              >
                                {removed ? <span className="absolute inset-0 grid place-items-center text-2xl font-black text-rose-600" aria-hidden>×</span> : null}
                              </div>
                            );
                          })}
                        </div>
                        {currentQuiz.visual.action === "add" ? (
                          <>
                            <div className="text-4xl font-bold text-teal-700" aria-hidden>+</div>
                            <div className="flex max-w-xs flex-wrap justify-center gap-2">
                              {Array.from({ length: currentQuiz.visual.change }, (_, index) => (
                                <div key={`${currentQuiz.id}-change-${index}`} className="h-10 w-10 rounded-full border-2 border-emerald-500 bg-emerald-200 shadow-sm" />
                              ))}
                            </div>
                          </>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                  {currentQuiz?.visual?.type === "additive_pattern" ? (
                    <div className="mb-3 rounded-lg border border-teal-200 bg-[#f8fbfc] p-5 shadow-sm">
                      <div className="flex flex-wrap items-end justify-center gap-5">
                        {currentQuiz.visual.terms.map((term, termIndex) => {
                          const pattern = currentQuiz.visual as { type: "additive_pattern"; token: "shape" | "object" };
                          const Icon = pattern.token === "object" ? Gem : Square;
                          return (
                            <div key={`${currentQuiz.id}-term-${termIndex}`} className="min-w-28 rounded-lg border border-slate-200 bg-white p-3 text-center shadow-sm">
                              <div className="mb-2 text-xs font-bold uppercase text-slate-500">Term {termIndex + 1}</div>
                              <div className="flex max-w-40 flex-wrap justify-center gap-1.5" aria-label={`${term} ${pattern.token}s`}>
                                {Array.from({ length: term }, (_, iconIndex) => (
                                  <Icon key={`${currentQuiz.id}-term-${termIndex}-icon-${iconIndex}`} className="h-6 w-6 text-teal-600" aria-hidden />
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                  {currentQuiz?.visual?.type === "jump_line" ? (
                    <div className="mb-3 rounded-lg border border-teal-200 bg-[#f8fbfc] p-5 shadow-sm">
                      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-3" role="img" aria-label={`Open number line starting at ${currentQuiz.visual.start} with ${currentQuiz.visual.jumps.length} jumps`}>
                        <div className="grid h-16 min-w-24 place-items-center rounded-lg border-2 border-slate-600 bg-white text-2xl font-extrabold text-slate-900">
                          {currentQuiz.visual.start}
                        </div>
                        {currentQuiz.visual.jumps.map((jump, index) => (
                          <div key={`${currentQuiz.id}-jump-${index}`} className="flex items-center gap-3">
                            <div className="rounded-lg border border-teal-300 bg-teal-50 px-4 py-2 text-xl font-bold text-teal-900">{jump > 0 ? `+${jump}` : jump}</div>
                            <ArrowRight className="h-7 w-7 text-teal-600" aria-hidden />
                          </div>
                        ))}
                        <div className="grid h-16 min-w-24 place-items-center rounded-lg border-2 border-dashed border-teal-500 bg-white text-3xl font-extrabold text-teal-700">?</div>
                      </div>
                    </div>
                  ) : null}
                  {currentQuiz?.visual?.type === "rows" && !level1HandsOn ? (
                    <div className="rounded-2xl border bg-white p-4 mb-3">
                      <div className="mx-auto" style={{ maxWidth: 520 }}>
                        {isTapSkipQuiz ? (
                          <div className="grid" style={{ rowGap: currentQuiz.visual.rowGap }}>
                            {currentQuiz.visual.rows.map((count, ri) => {
                              const tapped = currentQuizGroupTaps[ri] ?? false;
                              const rowCount = currentQuiz.visual?.type === "rows"
                                ? currentQuiz.visual.rows.length
                                : 0;
                              const toggleQuizGroupTap = () =>
                                setQuizGroupTaps((prev) => {
                                  const currentTaps =
                                    prev[currentQuiz.id] ??
                                    Array.from({ length: rowCount }, () => false);

                                  return {
                                    ...prev,
                                    [currentQuiz.id]: currentTaps.map((value, index) =>
                                      index === ri ? !value : value
                                    ),
                                  };
                                });

                              return (
                                <div
                                  key={ri}
                                  role="button"
                                  tabIndex={0}
                                  onClick={toggleQuizGroupTap}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      toggleQuizGroupTap();
                                    }
                                  }}
                                  className={[
                                    "inline-flex cursor-pointer",
                                    tapped ? "bg-emerald-50" : "bg-transparent",
                                  ].join(" ")}
                                  style={{ gap: currentQuiz.visual?.type === "rows" ? currentQuiz.visual.gap : 0 }}
                                >
                                  <StaticDotRow
                                    count={count}
                                    dotSize={currentQuiz.visual?.type === "rows" ? currentQuiz.visual.dotSize : 14}
                                    gap={currentQuiz.visual?.type === "rows" ? currentQuiz.visual.gap : 8}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        ) : isWeek9 ? (
                          <ClickableDotRows
                            key={`quiz-rows-${currentQuiz.id}`}
                            rows={currentQuiz.visual.rows}
                            dotSize={currentQuiz.visual.dotSize}
                            gap={currentQuiz.visual.gap}
                            rowGap={currentQuiz.visual.rowGap}
                            highlightAllRows={true}
                            highlightRowClassName="border-2 border-amber-500 rounded-xl px-2 py-1"
                            fitRows={isLevelTwoNumberQuiz}
                          />
                        ) : (
                          <StaticDotRows
                            key={`quiz-rows-${currentQuiz.id}`}
                            rows={currentQuiz.visual.rows}
                            dotSize={currentQuiz.visual.dotSize}
                            gap={currentQuiz.visual.gap}
                            rowGap={currentQuiz.visual.rowGap}
                            highlightAllRows={false}
                            highlightRowClassName="border-2 border-amber-500 rounded-xl px-2 py-1"
                            fitRows={isLevelTwoNumberQuiz}
                          />
                        )}
                        {isTapSkipQuiz ? (
                          <div className="mt-3 text-sm font-bold text-gray-700">
                            Skip count:{" "}
                            {(() => {
                              const count = currentQuizGroupTaps.filter(Boolean).length;
                              const per = currentQuiz.visual.rows[0] ?? 0;
                              return count
                                ? Array.from({ length: count }, (_, i) => (i + 1) * per).join(" → ")
                                : "—";
                            })()}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {currentQuiz?.kind === "numberLineTap" && currentQuiz.line ? (
                    <div className="rounded-2xl border bg-white p-4 mb-3">
                      {currentQuiz.line.showTargetLabel !== false ? (
                        <div className="text-2xl font-extrabold text-gray-900 mb-3">
                          {currentQuiz.line.target}
                        </div>
                      ) : null}
                      <NumberLineTap
                        key={currentQuiz.id}
                        min={currentQuiz.line.min}
                        max={currentQuiz.line.max}
                        target={currentQuiz.line.target}
                        quiz
                        onAttempt={(val) =>
                          setQuizLineAnswers((prev) => ({
                            ...prev,
                            [currentQuiz.id]: val,
                          }))
                        }
                        onComplete={() => {}}
                      />
                    </div>
                  ) : null}

                  {currentQuiz?.kind === "numberLineJump" && currentQuiz.line ? (
                    <div className="rounded-2xl border bg-white p-4 mb-3">
                      <div className="text-sm text-gray-600 mb-2">
                        Start at {currentQuiz.line.start}. Land exactly on{" "}
                        <span className="font-bold">{currentQuiz.line.target}</span>.
                      </div>
                      <NumberLineJump
                        key={currentQuiz.id}
                        min={currentQuiz.line.min}
                        max={currentQuiz.line.max}
                        start={currentQuiz.line.start ?? currentQuiz.line.min}
                        target={currentQuiz.line.target}
                        steps={currentQuiz.line.steps ?? [1, -1]}
                        onMove={(val) =>
                          setQuizLineAnswers((prev) => ({
                            ...prev,
                            [currentQuiz.id]: val,
                          }))
                        }
                        onComplete={() => {}}
                      />
                    </div>
                  ) : null}

                  {currentQuiz?.kind === "chartFill" && currentQuiz.chart ? (
                    <div className="rounded-2xl border bg-white p-4 mb-3">
                      <NumberChartFill
                        min={currentQuiz.chart.min}
                        max={currentQuiz.chart.max}
                        missing={currentQuiz.chart.missing}
                        onComplete={() =>
                          setQuizChartDone((prev) => ({
                            ...prev,
                            [currentQuiz.id]: true,
                          }))
                        }
                      />
                    </div>
                  ) : null}

                  {currentQuiz?.kind === "mab" && currentQuiz.mab ? (
                    <div className="rounded-2xl border bg-white p-4 mb-3">
                      <div className="text-2xl font-extrabold text-gray-900 mb-3">
                        Make {currentQuiz.mab.target}
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="rounded-2xl border border-gray-200 p-4">
                          <div className="font-bold mb-2">Tens</div>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setQuizMabAnswers((prev) => {
                                  const cur = prev[currentQuiz.id] ?? {
                                    tens: 0,
                                    ones: 0,
                                    touched: false,
                                  };
                                  return {
                                    ...prev,
                                    [currentQuiz.id]: {
                                      ...cur,
                                      tens: Math.max(0, cur.tens - 1),
                                      touched: true,
                                    },
                                  };
                                })
                              }
                              className="w-10 h-10 rounded-xl bg-gray-100 font-extrabold"
                            >
                              –
                            </button>
                            <div className="text-2xl font-extrabold w-10 text-center">
                              {quizMabAnswers[currentQuiz.id]?.tens ?? 0}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setQuizMabAnswers((prev) => {
                                  const cur = prev[currentQuiz.id] ?? {
                                    tens: 0,
                                    ones: 0,
                                    touched: false,
                                  };
                                  return {
                                    ...prev,
                                    [currentQuiz.id]: {
                                      ...cur,
                                      tens: Math.min(
                                        Math.min(currentQuiz.mab?.maxTens ?? 9, 9),
                                        cur.tens + 1
                                      ),
                                      touched: true,
                                    },
                                  };
                                })
                              }
                              className="w-10 h-10 rounded-xl bg-gray-100 font-extrabold"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="rounded-2xl border border-gray-200 p-4">
                          <div className="font-bold mb-2">Ones</div>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setQuizMabAnswers((prev) => {
                                  const cur = prev[currentQuiz.id] ?? {
                                    tens: 0,
                                    ones: 0,
                                    touched: false,
                                  };
                                  return {
                                    ...prev,
                                    [currentQuiz.id]: {
                                      ...cur,
                                      ones: Math.max(0, cur.ones - 1),
                                      touched: true,
                                    },
                                  };
                                })
                              }
                              className="w-10 h-10 rounded-xl bg-gray-100 font-extrabold"
                            >
                              –
                            </button>
                            <div className="text-2xl font-extrabold w-10 text-center">
                              {quizMabAnswers[currentQuiz.id]?.ones ?? 0}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setQuizMabAnswers((prev) => {
                                  const cur = prev[currentQuiz.id] ?? {
                                    tens: 0,
                                    ones: 0,
                                    touched: false,
                                  };
                                  return {
                                    ...prev,
                                    [currentQuiz.id]: {
                                      ...cur,
                                      ones: Math.min(
                                        Math.min(currentQuiz.mab?.maxOnes ?? 9, 9),
                                        cur.ones + 1
                                      ),
                                      touched: true,
                                    },
                                  };
                                })
                              }
                              className="w-10 h-10 rounded-xl bg-gray-100 font-extrabold"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {currentQuiz?.kind === "typed" ? (
                    <input
                      value={quizTyped[currentQuiz.id] ?? ""}
                      onChange={(e) =>
                        setQuizTyped((prev) => ({
                          ...prev,
                          [currentQuiz.id]:
                            quizQuestionExpectsNumeric(currentQuiz)
                              ? e.target.value.replace(/[^\d.,\-−–+]/g, "")
                              : e.target.value,
                        }))
                      }
                      inputMode={quizQuestionExpectsNumeric(currentQuiz) ? "decimal" : "text"}
                      className={isModernNumberQuiz
                        ? "mx-auto block h-20 w-full max-w-xs rounded-lg border-2 border-teal-600 bg-white px-4 text-center text-3xl font-black text-slate-950 shadow-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/20"
                        : "w-full rounded-xl border px-4 py-4 text-xl font-bold"}
                      placeholder={
                        currentQuiz.placeholder ??
                        // Level 2's box is narrow for its big digits: "Type the number" was cut to "Type the numb" (L2-NN-J04).
                        (isLevelTwoNumberQuiz
                          ? "Answer"
                          : quizQuestionExpectsNumeric(currentQuiz)
                          ? "Type the number"
                          : "Type your answer")
                      }
                    />
                  ) : (currentQuiz?.kind === "audio" ||
                    currentQuiz?.kind === "mcq") && !(groundQuiz && groundQuizOwnsAnswer(groundQuiz)) ? (
                    // Level 1: choices side by side (three in a row, four in two rows), so a picture question's choices and Next stay on an iPad screen.
                    <div className={isModernNumberQuiz ? "grid gap-3 sm:grid-cols-2" : level1ChoiceColumns ? `grid gap-2 ${level1ChoiceColumns}` : "grid gap-2"}>
                      {currentQuiz.kind === "audio" ? (
                        <button
                          type="button"
                          onClick={() => speak(currentQuiz.audioText ?? "")}
                          className={isModernNumberQuiz
                            ? "mb-1 inline-flex min-h-14 items-center justify-center rounded-lg border border-teal-400/40 bg-teal-700 px-4 py-3 font-bold text-white transition hover:bg-teal-600 sm:col-span-2"
                            : "mb-2 w-full rounded-2xl bg-trust-blue px-4 py-3 font-bold text-white transition hover:opacity-90"}
                        >
                          <span className="inline-flex items-center gap-1.5"><Volume2 className="h-4 w-4" /> Listen</span>
                        </button>
                      ) : null}

                      {currentQuiz.options?.map((opt, oi) => {
                        const selected = quizAnswers[currentQuiz.id] === oi;
                        if (isModernNumberQuiz) {
                          return (
                            <div
                              key={`${currentQuiz.id}-${oi}`}
                              data-quiz-option
                              className={`flex min-h-16 items-stretch overflow-hidden rounded-lg border-2 bg-white shadow-sm transition ${selected ? "border-teal-500 ring-4 ring-teal-500/15" : "border-slate-200 hover:border-teal-400"}`}
                            >
                              <button
                                type="button"
                                onClick={() => chooseQuiz(quizIndex, oi)}
                                className={`flex min-w-0 flex-1 items-center px-5 py-3 text-left font-extrabold text-slate-950 ${isLevelFourNumberQuiz ? "text-2xl" : "text-xl"}`}
                              >
                                {currentQuiz.visual?.type === "repeating_pattern" ? (
                                  <RepeatingPatternStrip sequence={patternTokensFromQuizOption(opt)} compact />
                                ) : isLevelFourNumberQuiz ? (
                                  // Level 4 fraction choices (1 3/5 beside 1 3/4) are drawn full size so they can be told apart on an iPad.
                                  <MathFormattedText text={opt} fractionSize="lg" />
                                ) : (
                                  <MathFormattedText text={opt} compactFractions />
                                )}
                              </button>
                              {/* A Level 2 listening question tests reading the numeral, so its choices are never read aloud (L2-NN-J04). */}
                              {isLevelTwoNumberQuiz && currentQuiz.kind === "audio" ? null : (
                              <button
                                type="button"
                                onClick={() => speak(String(opt))}
                                className="grid w-14 shrink-0 place-items-center border-l border-slate-200 text-slate-600 transition hover:bg-teal-50 hover:text-teal-800"
                                aria-label={`Read ${opt} aloud`}
                              >
                                <Volume2 className="h-5 w-5" />
                              </button>
                              )}
                            </div>
                          );
                        }
                        return (
                          <button
                            key={`${currentQuiz.id}-${oi}`}
                            data-quiz-option
                            onClick={() => chooseQuiz(quizIndex, oi)}
                             className={[
                              "text-left px-4 py-3 rounded-2xl border-2 font-semibold transition-all",
                              selected
                                ? "border-trust-blue bg-trust-blue-light text-foreground shadow-sm"
                                : "border-border bg-card hover:border-trust-blue/40 text-foreground",
                            ].join(" ")}
                          >
                            {currentQuiz.visual?.type === "repeating_pattern" ? (
                              <RepeatingPatternStrip sequence={patternTokensFromQuizOption(opt)} compact />
                            ) : (
                              <MathFormattedText text={opt} compactFractions />
                            )}
                          </button>
                        );
                      })}
                      {typeof quizAnswers[currentQuiz.id] === "number" ? (
                        <button
                          type="button"
                          onClick={() =>
                            setQuizAnswers((prev) => {
                              const next = { ...prev };
                              delete next[currentQuiz.id];
                              return next;
                            })
                          }
                          className={`justify-self-start rounded-xl border border-border bg-card px-3 py-2 text-sm font-bold text-muted-foreground transition hover:border-trust-blue/40 hover:text-foreground ${level1ChoiceColumns ? "col-span-full" : ""}`}
                        >
                          Clear Answer
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* In the page flow, not sticky: a sticky bar floated over the choices of a tall question.
                The bottom margin keeps Back clear of the corner badges when scrolled to the end. */}
            <div className="quiz-navigation mb-7 flex items-center justify-between gap-3">
              <button
                onClick={() => setQuizIndex((i) => Math.max(0, i - 1))}
                disabled={quizIndex === 0}
                className={QUIZ_BUTTON.secondary}
              >
                ← Back
              </button>

              <div />

              {quizIndex < quizQuestions.length - 1 ? (
                <button
                  onClick={() =>
                    setQuizIndex((i) =>
                      Math.min(quizQuestions.length - 1, i + 1)
                    )
                  }
                  disabled={!currentAnswered}
                  className={QUIZ_BUTTON.primary}
                >
                  Next →
                </button>
              ) : (
                <button
                  onClick={submitQuiz}
                  disabled={!quizComplete}
                  className={QUIZ_BUTTON.primary}
                >
                  <span className="inline-flex items-center justify-center gap-1.5">Submit <Check className="h-4 w-4" /></span>
                </button>
              )}
            </div>

            

          </>
        )}
          </div>{/* end bg-background px-6 py-8 */}
        </div>{/* end wrapper card */}
      </FitToScreen>{/* end max-w-5xl */}
    </main>
  );
}
