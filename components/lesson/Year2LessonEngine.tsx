"use client";
import NarratedLessonGuide from "./NarratedLessonGuide";
import FeedbackValue from "@/components/FeedbackValue";
import LowerLessonGuide, { LessonHelpDialog, LessonHelpButton } from "./LowerLessonGuide";
import { getLowerLessonGuide } from "@/data/lesson-guides/lower-level";
import {level7Answer} from '@/lib/level7-answer';

import { number7Guide } from "@/data/activities/year7Number/curriculum";
import { SkillGuideDialog as Level8SkillGuideDialog } from "./level8/SkillGuide";
import { LEVEL8_LESSON_MODE, isLevel8Realm } from "@/lib/level8-config";
import {Cave7SkillGuideDialog} from "./cave7/Cave7SkillGuide";
import {Space7SkillGuideDialog} from "./Space7SkillGuide";
import { Measurement7SkillGuideDialog } from "@/components/lesson/Measurement7SkillGuide";
import { Number7SkillGuideDialog } from "@/components/lesson/Number7SkillGuide";
import type { ReactNode } from "react";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { ArrowRight, Sigma, Sparkle, Zap } from "lucide-react";
import { LessonRenderer } from "@/components/lesson/LessonRenderer";
import type { WrongStep } from "@/components/activities/TypedResponseActivity";
import QuestionReadAloudBoundary from "@/components/QuestionReadAloudBoundary";
import Level2HandsOnTask from "@/components/level2/hands-on/Level2HandsOnTask";
import { fractionPictureWords, level2ActivityLabel, level2Answer, level2CorrectAnswer, level2HandsOn, level2Prompt } from "@/lib/level2-hands-on";
import Level3HandsOnTask from "@/components/level3/hands-on/Level3HandsOnTask";
import { level3HandsOn, level3Typed } from "@/lib/level3-hands-on";
import PatternHandsOnTask from "@/components/pattern-peaks/PatternHandsOnTask";
import NumberLevel46Task from "@/components/number/NumberLevel46Task";
import { NUMBER_PLAN_LABEL, numberLevel46HandsOn, numberPlanPrompt, numberPlanTyped } from "@/lib/number-level4-6-hands-on";
import { patternLevel3HandsOn } from "@/lib/pattern-level3-hands-on";
import { patternLevel4HandsOn } from "@/lib/pattern-level4-hands-on";
import { PATTERN46_LABEL, pattern46Typed, patternLevel46HandsOn } from "@/lib/pattern-level4-6-hands-on";
import PatternLevel46Task from "@/components/pattern-peaks/PatternLevel46Task";
import { lessonWrongLine, showMeWhyLevel23 } from "@/lib/show-me-why-level2-3";
import { patternWrongLine, showMeWhyPattern } from "@/lib/show-me-why-realms";
import { wrongSheetSpeech } from "@/lib/show-me-why";
import { LESSON_HUD_ROW, LESSON_LAYOUT, LessonHUDRail } from "@/components/lesson/LessonHUDRail";
import { LessonWrongSheet } from "@/components/lesson/LessonWrongSheet";
import { getWeeklyQuizTheme } from "@/lib/weekly-quiz-theme";
import { LessonCompleteCard } from "@/components/lesson/LessonCompleteCard";
import { ComboMilestonePop } from "@/components/lesson/ComboMilestonePop";
import SurgeAmbience from "@/components/lesson/SurgeAmbience";
import NexusActivation from "@/components/lesson/NexusActivation";
import ComboActivation from "@/components/lesson/ComboActivation";
import LessonReflection from "@/components/lesson/LessonReflection";
import LessonCoachReview from "@/components/lesson/LessonCoachReview";
import LessonMistakesStep from "@/components/lesson/LessonMistakesStep";
import MistakeReviewPanel, { type MistakeReviewItem } from "@/components/review/MistakeReviewPanel";
import { buildCoachReview } from "@/lib/lesson-coach";
import LessonResumeGate from "@/components/lesson/LessonResumeGate";
import {
  clearLessonResume,
  getOrCreateLessonSessionId,
  loadLessonResume,
  lessonResumeHasProgress,
  saveLessonResume,
  startNewLessonSession,
} from "@/lib/resume-state";
import BrainBreakStage from "@/components/brain-breaks/BrainBreakStage";
import { pickBrainBreak, type BrainBreakPick, type BreakId } from "@/lib/brain-breaks/catalogue";
import { getBrainBreakSchedule, type BrainBreakFrequency } from "@/lib/brain-break-settings";
import { clearIdleLiveEventTimer, scheduleIdleLiveEvent, trackLiveLearningEvent } from "@/lib/live-class-client";
import { readBestChain, writeBestChain } from "@/lib/best-chain";
import {
  buildLessonActivityPool,
  generateQuestion,
  getLessonQuestionFingerprint,
  getLevelForLesson,
  type SupportedMathLevel,
  type Year2QuestionData,
} from "@/data/activities/year2/lessonEngine";
import { pickWeightedIndex } from "@/lib/weightedRandom";
import type { Lesson } from "@/data/programs/year1";
import type { LessonActivity } from "@/data/programs/types";
import { isLessonQuestionSafe } from "@/lib/task-safety";
import { buildIncorrectFeedbackSpeech } from "@/lib/incorrect-feedback";
import { drawsModelLevel4, fractionModelChoiceText, getQuestionCorrectAnswer, getQuestionExplanation } from "@/lib/lesson-answer";

function getWorkingLevelForLesson(lesson: Lesson) {
  const yearMatch = lesson.id.match(/^y(\d+)-/);
  const yearNumber = yearMatch ? Number(yearMatch[1]) : 2;
  return yearNumber === 0 ? "Prep" : `Year ${yearNumber}`;
}

export type LessonQuestionGenerator = (
  level: SupportedMathLevel,
  lesson: Lesson,
  activity: LessonActivity,
) => Year2QuestionData;

function buildInitialTurn(
  lesson: Lesson,
  activities: Lesson["activities"] = [],
  questionGenerator: LessonQuestionGenerator = generateQuestion,
) {
  const level = getLevelForLesson(lesson);
  return chooseNextLessonTurn(level, lesson, activities, [], null, [], 0, questionGenerator);
}

function isOrderedStrategyFluencyLesson(level: SupportedMathLevel, lesson: Lesson) {
  return !/^y[78]-/.test(lesson.id) && level === 5 && lesson.week === 11 && lesson.lesson === 2;
}

function isEstimateReasoningLesson(level: SupportedMathLevel, lesson: Lesson) {
  return !/^y[78]-/.test(lesson.id) && level === 5 && lesson.week === 11 && lesson.lesson === 3;
}

function isMultiStepCalculationLesson(level: SupportedMathLevel, lesson: Lesson) {
  return !/^y[78]-/.test(lesson.id) && level === 5 && lesson.week === 12 && lesson.lesson === 2;
}

function isYear6RealWorldModellingLesson(level: SupportedMathLevel, lesson: Lesson) {
  void level;
  return !/^y[78]-/.test(lesson.id) && lesson.week === 12 && (lesson.lesson === 2 || lesson.lesson === 3);
}

function chooseNextLessonTurn(
  level: SupportedMathLevel,
  lesson: Lesson,
  activities: Lesson["activities"],
  currentBag: number[],
  lastIndex: number | null,
  history: QuestionHistoryEntry[],
  questionOrder: number,
  questionGenerator: LessonQuestionGenerator,
) {
  if (!activities || activities.length === 0) {
    return {
      bag: [] as number[],
      lastIndex: null as number | null,
      activityIndex: 0,
      question: null as Year2QuestionData | null,
      fingerprint: null as ReturnType<typeof getLessonQuestionFingerprint> | null,
      reused: false,
      fallbackReason: "",
    };
  }

  const orderedActivityIndex = isOrderedStrategyFluencyLesson(level, lesson)
    ? questionOrder % activities.length
    : isYear6RealWorldModellingLesson(level, lesson)
    ? questionOrder % activities.length
    : null;
  const weighted =
    orderedActivityIndex === null
      ? pickWeightedIndex(activities, currentBag, lastIndex)
      : { index: orderedActivityIndex, bag: currentBag };
  const candidateIndexes =
    orderedActivityIndex === null
      ? Array.from(
          new Set([weighted.index, ...activities.map((_, index) => index)].filter((index) => index >= 0))
        )
      : [orderedActivityIndex];

  let best:
    | {
        activityIndex: number;
        question: Year2QuestionData;
        fingerprint: ReturnType<typeof getLessonQuestionFingerprint>;
        score: number;
        reused: boolean;
        fallbackReason: string;
      }
    | null = null;

  for (const activityIndex of candidateIndexes) {
    const baseActivity = activities[activityIndex];
    if (!baseActivity) continue;
    const boardIndex =
      level === 4 && lesson.week === 8 ? Math.floor(questionOrder / 3) % 5 : null;
    const activity =
      boardIndex === null
        ? baseActivity
        : {
            ...baseActivity,
            config: { ...baseActivity.config, boardIndex },
          };
    const activityMode =
      typeof activity.config?.mode === "string" ? activity.config.mode : undefined;
    const activityUseCount = activityMode
      ? history.filter((entry) => entry.mode === activityMode).length
      : 0;
    const activityWithTemplateIndex = isYear6RealWorldModellingLesson(level, lesson)
      ? {
          ...activity,
          config: {
            ...activity.config,
            templateIndex: activityUseCount,
          },
        }
      : activity;

    const candidateCount =
      activityMode === LEVEL8_LESSON_MODE ? LEVEL8_CANDIDATES_PER_ACTIVITY : CANDIDATES_PER_ACTIVITY;
    for (let attempt = 0; attempt < candidateCount; attempt += 1) {
      const question = questionGenerator(level, lesson, activityWithTemplateIndex);
      if (!isLessonQuestionSafe(activityWithTemplateIndex, question)) {
        continue;
      }
      const fingerprint = getLessonQuestionFingerprint(activity, question);
      const candidateScore = scoreQuestionCandidate(fingerprint, history, questionOrder);
      const candidate = {
        activityIndex,
        question,
        fingerprint,
        score: candidateScore.score,
        reused: candidateScore.reused,
        fallbackReason: candidateScore.fallbackReason,
      };

      if (!best || candidate.score < best.score) {
        best = candidate;
      }

      if (candidate.score === 0) {
        break;
      }
    }

    if (best?.score === 0) {
      break;
    }
  }

  const chosenActivityIndex = best?.activityIndex ?? weighted.index;
  let nextBag = currentBag.length > 0 ? [...currentBag] : [...weighted.bag];
  if (chosenActivityIndex === weighted.index) {
    nextBag = weighted.bag;
  } else {
    const bagIndex = nextBag.lastIndexOf(chosenActivityIndex);
    if (bagIndex >= 0) {
      nextBag.splice(bagIndex, 1);
    } else if (nextBag.length === 0) {
      nextBag = weighted.bag;
    }
  }

  return {
    bag: nextBag,
    lastIndex: chosenActivityIndex,
    activityIndex: chosenActivityIndex,
    question:
      best?.question ??
      questionGenerator(
        level,
        lesson,
        level === 4 && lesson.week === 8
          ? {
              ...activities[chosenActivityIndex]!,
              config: {
                ...activities[chosenActivityIndex]!.config,
                boardIndex: Math.floor(questionOrder / 3) % 5,
              },
            }
          : isYear6RealWorldModellingLesson(level, lesson)
          ? {
              ...activities[chosenActivityIndex]!,
              config: {
                ...activities[chosenActivityIndex]!.config,
                templateIndex:
                  typeof activities[chosenActivityIndex]!.config?.mode === "string"
                    ? history.filter(
                        (entry) => entry.mode === activities[chosenActivityIndex]!.config.mode
                      ).length
                    : 0,
              },
            }
          : activities[chosenActivityIndex]!
      ),
    fingerprint: best?.fingerprint ?? null,
    reused: best?.reused ?? false,
    fallbackReason: best?.fallbackReason ?? "",
  };
}

const XP_TARGET = 5; // target questions per session for XP bar scaling
const QUESTION_COOLDOWN = 6;
const CANDIDATES_PER_ACTIVITY = 4;
// A Level 8 lesson is one activity whose wordings come up at random, so it needs more draws to find an unused prompt.
const LEVEL8_CANDIDATES_PER_ACTIVITY = 24;
/** Level 8 practice: questions asked before a wording may return with new numbers, and the costs of a reused wording and of each earlier use of a form. */
const LEVEL8_REUSE_AFTER = 8;
const LEVEL8_REUSED_WORDING = 600;
const LEVEL8_FORM_USE = 400;

type QuestionHistoryEntry = {
  fingerprint: string;
  templateFingerprint: string;
  numberSetFingerprint: string;
  mode: string;
  contextType: string;
  order: number;
};

type LessonAttemptEntry = {
  mode: string;
  topicLabel: string;
  questionType: string;
  correct: boolean;
  timeSpentSeconds: number;
};

type LessonTurnState =
  | "answering"
  | "feedback_correct"
  | "feedback_incorrect"
  | "advancing"
  | "advance_error";

type GuidedWrongFeedback = {
  studentAnswer: string;
  correctAnswer: string;
  explanation: string;
};

export type LessonPerformanceTopicSummary = {
  label: string;
  correct: number;
  total: number;
  accuracy: number;
  timeSpentSeconds: number;
};

export type LessonPerformanceSummary = {
  lessonTitle: string;
  questionsAnswered: number;
  correctAnswers: number;
  accuracy: number;
  timeSpentSeconds: number;
  bestChain: number;
  topicSummaries: LessonPerformanceTopicSummary[];
  strengths: LessonPerformanceTopicSummary[];
  areasToImprove: LessonPerformanceTopicSummary[];
  struggledQuestionTypes: string[];
};

type LiveLessonContext = {
  level: string;
  strand: string;
  week: number;
  lessonId: string;
  lessonTitle: string;
};

function titleCaseWords(value: string) {
  return value
    .split(/[\s_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatLessonTopicLabel(mode: string) {
  const match=mode.match(/^y7_w(\d+)_l([1-3])_(.+)$/);
  if(match){const guide=number7Guide(Number(match[1]),Number(match[2]));if(guide)return `${guide.title} · ${match[3]==='fast_thinking'?'Fluency':match[3]==='reasoning'?'Reasoning':'Apply'}`;}
  const byMode: Record<string, string> = {
    number_line: "Number Line",
    arrays: "Arrays",
    division_groups: "Division Groups",
    fact_family: "Fact Families",
    addition_strategy: "Addition",
    subtraction_strategy: "Subtraction",
    mixed_ops_addition: "Addition",
    mixed_ops_subtraction: "Subtraction",
    mixed_ops_multiplication: "Multiplication",
    mixed_ops_division: "Division",
    multi_step_calc_add_sub: "Add & Subtract",
    multi_step_calc_mult_div: "Multiply & Divide",
    multi_step_calc_mixed: "Mixed Steps",
  };

  return byMode[mode] ?? titleCaseWords(mode);
}

function getQuestionOptions(question: Year2QuestionData | null) {
  if(question?.kind==='multiple_choice'&&level7Answer(question))return undefined;
  if (!question || !("options" in question) || !Array.isArray(question.options)) return [];
  return question.options
    .map((option) => String(option ?? "").trim())
    .filter((option) => option.length > 0);
}

function buildLessonPerformanceSummary({
  lessonTitle,
  attempts,
  questionsAnswered,
  correctAnswers,
  accuracy,
  timeSpentSeconds,
  bestChain,
}: {
  lessonTitle: string;
  attempts: LessonAttemptEntry[];
  questionsAnswered: number;
  correctAnswers: number;
  accuracy: number;
  timeSpentSeconds: number;
  bestChain: number;
}): LessonPerformanceSummary {
  const topicMap = new Map<string, LessonPerformanceTopicSummary>();
  const struggleMap = new Map<string, number>();

  for (const attempt of attempts) {
    const current = topicMap.get(attempt.topicLabel) ?? {
      label: attempt.topicLabel,
      correct: 0,
      total: 0,
      accuracy: 0,
      timeSpentSeconds: 0,
    };

    current.total += 1;
    current.timeSpentSeconds += attempt.timeSpentSeconds;
    if (attempt.correct) {
      current.correct += 1;
    } else {
      struggleMap.set(attempt.topicLabel, (struggleMap.get(attempt.topicLabel) ?? 0) + 1);
    }

    current.accuracy = current.total > 0 ? Math.round((current.correct / current.total) * 100) : 0;
    topicMap.set(attempt.topicLabel, current);
  }

  const topicSummaries = Array.from(topicMap.values()).sort((left, right) => right.total - left.total);
  const strengths = [...topicSummaries]
    .filter((item) => item.total > 0 && item.accuracy >= 75)
    .sort((left, right) => right.accuracy - left.accuracy || right.total - left.total)
    .slice(0, 3);
  const areasToImprove = [...topicSummaries]
    .filter((item) => item.total > 0 && item.accuracy < 75)
    .sort((left, right) => left.accuracy - right.accuracy || right.total - left.total)
    .slice(0, 3);
  const struggledQuestionTypes = Array.from(struggleMap.entries())
    .sort((left, right) => right[1] - left[1])
    .map(([label]) => label)
    .slice(0, 4);

  return {
    lessonTitle,
    questionsAnswered,
    correctAnswers,
    accuracy,
    timeSpentSeconds,
    bestChain,
    topicSummaries,
    strengths,
    areasToImprove,
    struggledQuestionTypes,
  };
}

function scoreQuestionCandidate(
  fingerprint: ReturnType<typeof getLessonQuestionFingerprint>,
  history: QuestionHistoryEntry[],
  order: number
) {
  // Level 8, once a lesson has run through its forms (LEVEL8_REUSE_AFTER questions): a wording already seen may come
  // back with new numbers, every earlier use of a form counts against it, and shared numbers count only within one
  // form. Otherwise a form whose wording never changes is used up after one showing, and long practice is all of
  // the one form that has fresh wordings.
  const level8Late = fingerprint.mode === LEVEL8_LESSON_MODE && order >= LEVEL8_REUSE_AFTER;
  const sameNumbers = (entry: QuestionHistoryEntry) =>
    entry.numberSetFingerprint !== "" &&
    entry.numberSetFingerprint === fingerprint.numberSetFingerprint &&
    (!level8Late || entry.templateFingerprint === fingerprint.templateFingerprint);
  const exactSeen = history.find((entry) => entry.fingerprint === fingerprint.fingerprint);
  const templateSeen = history.find((entry) => entry.templateFingerprint === fingerprint.templateFingerprint);
  const numberSetSeen = history.find(sameNumbers);
  const contextSeen = history.find(
    (entry) => entry.contextType !== "none" && entry.contextType === fingerprint.contextType
  );
  const recentExact = history.find(
    (entry) => entry.fingerprint === fingerprint.fingerprint && order - entry.order <= QUESTION_COOLDOWN
  );
  const recentTemplate = history.find(
    (entry) => entry.templateFingerprint === fingerprint.templateFingerprint && order - entry.order <= QUESTION_COOLDOWN
  );
  const recentNumberSet = history.find((entry) => sameNumbers(entry) && order - entry.order <= QUESTION_COOLDOWN);
  const recentContext = history.find(
    (entry) => entry.contextType !== "none" && entry.contextType === fingerprint.contextType && order - entry.order <= 3
  );
  const lastExactOrder = exactSeen?.order ?? -1;
  const lastTemplateOrder = templateSeen?.order ?? -1;
  const lastNumberSetOrder = numberSetSeen?.order ?? -1;
  const lastContextOrder = contextSeen?.order ?? -1;

  let score = 0;
  let reused = false;
  let fallbackReason = "";

  if (exactSeen) {
    const sameQuestion = history.some(
      (entry) => entry.fingerprint === fingerprint.fingerprint && entry.numberSetFingerprint === fingerprint.numberSetFingerprint
    );
    const newNumbers = level8Late && !sameQuestion;
    reused = true;
    score += newNumbers ? LEVEL8_REUSED_WORDING : 100000;
    fallbackReason = newNumbers ? "level8_wording_with_new_numbers" : "exact_fingerprint_seen";
  }
  if (level8Late) score += LEVEL8_FORM_USE * history.filter((entry) => entry.templateFingerprint === fingerprint.templateFingerprint).length;
  if (recentExact) score += 50000;
  if (numberSetSeen) score += 2000;
  if (recentNumberSet) {
    reused = true;
    score += 75000;
    if (!fallbackReason) fallbackReason = "number_set_on_cooldown";
  }
  if (templateSeen) score += 500;
  if (recentTemplate) score += 200;
  if (contextSeen) score += 120;
  if (recentContext) score += 600;
  if (fingerprint.contextType !== "none") {
    const recentModeForNumberSet = history.find(
      (entry) =>
        entry.numberSetFingerprint !== "" &&
        entry.numberSetFingerprint === fingerprint.numberSetFingerprint &&
        entry.mode !== fingerprint.mode
    );
    if (recentModeForNumberSet) {
      score += 2500;
      if (!fallbackReason) fallbackReason = "number_set_used_in_other_mode";
    }
  }
  if (lastExactOrder >= 0) score += Math.max(0, QUESTION_COOLDOWN - (order - lastExactOrder));
  if (lastTemplateOrder >= 0) score += Math.max(0, QUESTION_COOLDOWN - (order - lastTemplateOrder));
  if (lastNumberSetOrder >= 0) {
    score += Math.max(0, QUESTION_COOLDOWN - (order - lastNumberSetOrder)) * 25;
  }
  if (lastContextOrder >= 0) {
    score += Math.max(0, 3 - (order - lastContextOrder)) * 15;
  }

  return {
    score,
    reused,
    fallbackReason,
  };
}


export function Year2LessonEngine({
  lesson,
  onTimedComplete,
  onExit,
  onFinish,
  renderCompletionCard,
  onPerformanceSummary,
  liveContext,
  sessionScopeKey,
  realmId,
  levelNumber,
  practisedSkills,
  nextUpLabel,
  brainBreakFrequency = "normal",
  questionGenerator = generateQuestion,
  isQuestionCompatible,
  lessonHelp,
}: {
  lesson: Lesson;
  onTimedComplete: () => void;
  onExit: () => void;
  /**
   * Leaves the end-of-lesson reflection. Resolves false when the lesson still
   * is not saved, so the student stays and can try again. Defaults to onExit.
   */
  onFinish?: () => boolean | Promise<boolean>;
  renderCompletionCard?: (summary: LessonPerformanceSummary) => ReactNode;
  onPerformanceSummary?: (summary: LessonPerformanceSummary) => void;
  liveContext?: LiveLessonContext;
  sessionScopeKey?: string;
  realmId?: string;
  levelNumber?: number;
  practisedSkills?: string[];
  nextUpLabel?: string;
  brainBreakFrequency?: BrainBreakFrequency;
  questionGenerator?: LessonQuestionGenerator;
  isQuestionCompatible?: (question: unknown) => boolean;
  lessonHelp?: ReactNode;
}) {
  const isMeasurement = realmId === "measurement";
  const isPattern = realmId === "pattern";
  const isNumber = !realmId || realmId === "number";
  const isLevelTwoNumber = isNumber && levelNumber === 2;
  const isLevelThreeNumber = isNumber && levelNumber === 3;
  const isLevelFourNumber = isNumber && levelNumber === 4;
  const isLevelFiveNumber = isNumber && levelNumber === 5;
  const isLevelSixNumber = isNumber && levelNumber === 6;
  const isNumber7 = isNumber && levelNumber === 7;
  const isMeasurement7 = isMeasurement && levelNumber === 7;
  const isSpace7 = realmId === "space" && levelNumber === 7;
  const newCaveRealm = realmId === "pattern" || realmId === "statistics" || realmId === "chance" ? realmId : null;
  const isLevel8 = levelNumber === 8;
  const isCave7 = levelNumber === 7 || isLevel8;
  const lowerGuide = getLowerLessonGuide(realmId ?? "number", levelNumber, lesson.week, lesson.lesson);
  const [skillGuideOpen, setSkillGuideOpen] = useState(false);
  const skillGuideOpenRef = useRef(false);
  const isModernNumber = isNumber7 || isLevelTwoNumber || isLevelThreeNumber || isLevelFourNumber || isLevelFiveNumber || isLevelSixNumber;
  const totalSeconds = 9 * 60;
  const level = useMemo(() => getLevelForLesson(lesson), [lesson]);
  const workingLevel = useMemo(() => getWorkingLevelForLesson(lesson), [lesson]);
  const lessonPool = useMemo(() => buildLessonActivityPool(level, lesson), [level, lesson]);
  const activities = lessonPool.activities;
  const initialTurn = useMemo(
    () => buildInitialTurn(lesson, activities, questionGenerator),
    [activities, lesson, questionGenerator],
  );
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [brainBreak, setBrainBreak] = useState<BrainBreakPick | null>(null);
  const [brainBreakKey, setBrainBreakKey] = useState<string | null>(null);
  const brainBreakSchedule = useMemo(
    () => getBrainBreakSchedule(levelNumber, brainBreakFrequency),
    [levelNumber, brainBreakFrequency]
  );
  const nextBreakIdxRef = useRef(0);
  const lastBreakIdRef = useRef<BreakId | null>(null);
  const brainBreakActiveRef = useRef(false);
  const [turnState, setTurnState] = useState<LessonTurnState>("answering");
  const [questionsAnswered, setQuestionsAnswered] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [comboCount, setComboCount] = useState(0);
  const [coachDone, setCoachDone] = useState(false);
  const [lessonMistakeReviewDone, setLessonMistakeReviewDone] = useState(false);
  const [showLessonMistakeReview, setShowLessonMistakeReview] = useState(false);
  const [lessonMistakes, setLessonMistakes] = useState<MistakeReviewItem[]>([]);
  const [wrongFeedback, setWrongFeedback] = useState<GuidedWrongFeedback | null>(null);
  // Level 3 and Level 4 fraction lines show their shaded support bar only after a wrong placement, until the next right one.
  const [fractionSupport, setFractionSupport] = useState(false);
  const [reflectionDone, setReflectionDone] = useState(false);
  // ── Lesson save & resume ──
  const resumeLessonKey = liveContext?.lessonId ?? lesson.id;
  const completionSessionKey = sessionScopeKey ?? resumeLessonKey;
  const lessonSessionIdRef = useRef(getOrCreateLessonSessionId(completionSessionKey));
  const [showLessonResume, setShowLessonResume] = useState(false);
  const resumeResolvedRef = useRef(false);
  const showLessonResumeRef = useRef(false);
  const bestChainRef = useRef(0);
  useEffect(() => {
    bestChainRef.current = readBestChain(realmId ?? "number", workingLevel);
  }, [realmId, workingLevel]);
  function saveBestChain(chain: number) {
    if (chain > bestChainRef.current) {
      bestChainRef.current = chain;
      writeBestChain(realmId ?? "number", workingLevel, chain);
    }
  }
  const [currentActivityIndex, setCurrentActivityIndex] = useState(initialTurn.activityIndex);
  const [currentQuestion, setCurrentQuestion] = useState<Year2QuestionData | null>(initialTurn.question);
  const [questionKey, setQuestionKey] = useState(0);
  const [currentQuestionSequence, setCurrentQuestionSequence] = useState(initialTurn.question ? 1 : 0);
  const bagRef = useRef<number[]>(initialTurn.bag);
  const lastIndexRef = useRef<number | null>(initialTurn.lastIndex);
  const questionHistoryRef = useRef<QuestionHistoryEntry[]>(
    initialTurn.fingerprint
      ? [
        {
          fingerprint: initialTurn.fingerprint.fingerprint,
          templateFingerprint: initialTurn.fingerprint.templateFingerprint,
          numberSetFingerprint: initialTurn.fingerprint.numberSetFingerprint,
          mode: initialTurn.fingerprint.mode,
          contextType: initialTurn.fingerprint.contextType,
          order: 0,
        },
      ]
      : []
  );
  const questionOrderRef = useRef(initialTurn.question ? 1 : 0);
  const feedbackLockRef = useRef<"idle" | "correct" | "incorrect">("idle");
  const markedCompleteRef = useRef(false);
  const scoredThisTurnRef = useRef(false);
  const advanceRequestedRef = useRef(false);
  const [attemptLog, setAttemptLog] = useState<LessonAttemptEntry[]>([]);
  const questionStartedAtElapsedRef = useRef(0);
  const finished = secondsLeft <= 0;
  const currentActivity = activities[currentActivityIndex] ?? null;
  // Level 2 Number tasks worked out by hand first (lib/level2-hands-on decides which).
  const handsOn = useMemo(
    () => (isLevelTwoNumber && currentQuestion ? level2HandsOn(lesson.id, currentQuestion) : null),
    [isLevelTwoNumber, lesson.id, currentQuestion]
  );
  const handsOnTyped = handsOn && currentQuestion ? ["number", "word"].includes(level2Answer(handsOn, currentQuestion).type) : false;
  const showMeWhyLevel = isLevelTwoNumber ? 2 : isLevelThreeNumber ? 3 : null;
  // Pattern Peaks Level 3 lessons run here too and get the same "Show me why" sheet.
  const patternShowMeWhy = isPattern && levelNumber === 3;
  const sheetShowMeWhy = Boolean(showMeWhyLevel) || patternShowMeWhy;
  const whyFor = useCallback(
    (question: Year2QuestionData, ctx: { picked?: string; correctAnswer?: string }) =>
      showMeWhyLevel ? showMeWhyLevel23(showMeWhyLevel, lesson.id, question, ctx) : patternShowMeWhy ? showMeWhyPattern(lesson.id, question, ctx) : null,
    [showMeWhyLevel, patternShowMeWhy, lesson.id],
  );
  /**
   * Answers of 1,000 and more take the comma when the question or the line writes numbers that way ("2,000", not "2000"):
   * on the "Show me why" sheets and on every rounding line (Level 4 rounds 66,644 to 66,640).
   */
  const withCommas = (value: string, writtenIn: string) => {
    const digits = value.trim();
    const roundingLine = currentQuestion?.kind === "number_line" && currentQuestion.mode === "rounding";
    if (!(sheetShowMeWhy || roundingLine) || !/^[1-9]\d{3,}$/.test(digits) || !/\d,\d{3}/.test(writtenIn)) return value;
    return Number(digits).toLocaleString("en-AU");
  };
  // Level 3 Number tasks worked out by hand first (lib/level3-hands-on decides which).
  const level3Plan = useMemo(
    () => (isLevelThreeNumber && currentQuestion ? level3HandsOn(lesson.id, currentQuestion) : null),
    [isLevelThreeNumber, lesson.id, currentQuestion]
  );
  // Levels 4-6 Number tasks worked out by hand first (lib/number-level4-6-hands-on decides which).
  const number46Plan = useMemo(
    () => ((isLevelFourNumber || isLevelFiveNumber || isLevelSixNumber) && currentQuestion ? numberLevel46HandsOn(lesson.id, currentQuestion) : null),
    [isLevelFourNumber, isLevelFiveNumber, isLevelSixNumber, lesson.id, currentQuestion]
  );
  // Pattern Peaks Level 3 (W5, W8 L3, W4 L1) and Level 4 (W1-W2): balance both sides or fill the bar model before typing.
  const patternPlan = useMemo(
    () => (!isPattern || !currentQuestion ? null
      : levelNumber === 3 ? patternLevel3HandsOn(lesson.id, currentQuestion)
        // Level 4 Weeks 1-2 unknowns: the same balance (with bigger tiles) and inverse bar model.
        : levelNumber === 4 ? patternLevel4HandsOn(lesson.id, currentQuestion) : null),
    [isPattern, levelNumber, lesson.id, currentQuestion]
  );
  // Pattern Peaks Levels 4-6 (round 2): arrays turned and split, next stages built, machines, brackets.
  const pattern46Plan = useMemo(
    () => (isPattern && !patternPlan && currentQuestion && (levelNumber ?? 0) >= 4 && (levelNumber ?? 0) <= 6 ? patternLevel46HandsOn(lesson.id, currentQuestion) : null),
    [isPattern, patternPlan, levelNumber, lesson.id, currentQuestion]
  );
  const currentTurnSafe =
    currentActivity !== null &&
    currentQuestion !== null &&
    isLessonQuestionSafe(currentActivity, currentQuestion) &&
    (isQuestionCompatible?.(currentQuestion) ?? true);
  const questionsAnsweredRef = useRef(0);
  const invalidRecoveryCountRef = useRef(0);
  const showMultiStepCalculationFeedback = isMultiStepCalculationLesson(level, lesson);
  const lastLoggedActivityIdRef = useRef<string | null>(null);
  const [advanceError, setAdvanceError] = useState<string | null>(null);
  // The replay on the "Not quite" sheet, from the same plan as the line (Levels 2 and 3 Number, Pattern Peaks Level 3).
  const wrongReplay = useMemo(
    () => (currentQuestion && wrongFeedback ? whyFor(currentQuestion, { picked: wrongFeedback.studentAnswer, correctAnswer: wrongFeedback.correctAnswer })?.plan ?? null : null),
    [whyFor, currentQuestion, wrongFeedback],
  );
  const status: "idle" | "correct" | "wrong" =
    turnState === "feedback_correct" ||
    (turnState === "advance_error" && feedbackLockRef.current === "correct")
      ? "correct"
      : turnState === "feedback_incorrect" ||
          (turnState === "advance_error" && feedbackLockRef.current === "incorrect")
        ? "wrong"
        : "idle";
  const taskLocked = turnState !== "answering";

  const accuracy =
    questionsAnswered > 0
      ? Math.round((correctAnswers / questionsAnswered) * 100)
      : 0;
  const summary = useMemo(
    () =>
      buildLessonPerformanceSummary({
        lessonTitle: lesson.title,
        attempts: attemptLog,
        questionsAnswered,
        correctAnswers,
        accuracy,
        timeSpentSeconds: Math.max(0, totalSeconds - Math.max(0, secondsLeft)),
        bestChain: Math.max(bestChainRef.current, comboCount),
      }),
    [accuracy, attemptLog, comboCount, correctAnswers, lesson.title, questionsAnswered, secondsLeft, totalSeconds]
  );
  const emittedSummaryRef = useRef(false);

  function loadNextQuestion({ fromFeedbackButton = false }: { fromFeedbackButton?: boolean } = {}) {
    if (feedbackLockRef.current !== "idle" && !fromFeedbackButton) return false;

    try {
      if (activities.length === 0) {
        throw new Error("Lesson activity pool is empty");
      }
      const nextTurn = chooseNextLessonTurn(
        level,
        lesson,
        activities,
        bagRef.current,
        lastIndexRef.current,
        questionHistoryRef.current,
        questionOrderRef.current,
        questionGenerator,
      );
      const nextActivity = activities[nextTurn.activityIndex];
      if (
        !nextActivity ||
        !nextTurn.question ||
        !isLessonQuestionSafe(nextActivity, nextTurn.question) ||
        !(isQuestionCompatible?.(nextTurn.question) ?? true)
      ) {
        throw new Error("Generated lesson turn failed safety validation");
      }

      bagRef.current = nextTurn.bag;
      lastIndexRef.current = nextTurn.lastIndex;
      if (nextTurn.fingerprint) {
        questionHistoryRef.current = [
          ...questionHistoryRef.current,
          {
            fingerprint: nextTurn.fingerprint.fingerprint,
            templateFingerprint: nextTurn.fingerprint.templateFingerprint,
            numberSetFingerprint: nextTurn.fingerprint.numberSetFingerprint,
            mode: nextTurn.fingerprint.mode,
            contextType: nextTurn.fingerprint.contextType,
            order: questionOrderRef.current,
          },
        ];
        questionOrderRef.current += 1;
        if (process.env.NODE_ENV !== "production") {
          console.info("[LessonQuestionRepeatGuard]", {
            lessonId: lesson.id,
            fingerprint: nextTurn.fingerprint.fingerprint,
            templateFingerprint: nextTurn.fingerprint.templateFingerprint,
            numberSetFingerprint: nextTurn.fingerprint.numberSetFingerprint,
            mode: nextTurn.fingerprint.mode,
            contextType: nextTurn.fingerprint.contextType,
            reused: nextTurn.reused,
            fallbackReason: nextTurn.fallbackReason || null,
          });
        }
      }

      setCurrentActivityIndex(nextTurn.activityIndex);
      setCurrentQuestion(nextTurn.question);
      setCurrentQuestionSequence(questionOrderRef.current);
      setQuestionKey((v) => v + 1);
      feedbackLockRef.current = "idle";
      scoredThisTurnRef.current = false;
      advanceRequestedRef.current = false;
      setTurnState("answering");
      setAdvanceError(null);
      setWrongFeedback(null);
      questionStartedAtElapsedRef.current = totalSeconds - secondsLeft;
      return true;
    } catch (error) {
      advanceRequestedRef.current = false;
      setTurnState("advance_error");
      setAdvanceError("Something went wrong loading the next question.");
      console.error("[LessonTurnAdvanceFailed]", {
        realmId,
        lessonId: lesson.id,
        level,
        week: lesson.week,
        lesson: lesson.lesson,
        taskType: currentActivity?.activityType ?? "unknown",
        taskId: `${lesson.id}:${currentActivity?.activityType ?? "unknown"}:${currentActivityIndex}`,
        sessionId: lessonSessionIdRef.current,
        turnId: currentQuestionSequence,
        error: error instanceof Error ? error.message : "Unknown generation error",
      });
      return false;
    }
  }

  useEffect(() => {
    // Levels 7–8 build each lesson from one question generator by design, so the
    // Year 2 three-activity rotation contract does not apply to them.
    if (lessonPool.violations.length === 0 || isCave7) return;
    const summary = lessonPool.violations
      .map((v) => `${v.reason}: ${v.message}`)
      .join(" | ");
    console.error(`[Year2LessonPool] ${lesson.title}: ${summary}`);
  }, [lesson.title, lessonPool.violations, isCave7]);

  useEffect(() => {
    if (finished || activities.length === 0) return;
    if (showLessonResumeRef.current || brainBreakActiveRef.current) return;
    if (currentTurnSafe) {
      invalidRecoveryCountRef.current = 0;
      return;
    }
    if (invalidRecoveryCountRef.current >= 3) {
      return;
    }
    invalidRecoveryCountRef.current += 1;
    const timeout = window.setTimeout(() => loadNextQuestion(), 0);
    return () => window.clearTimeout(timeout);
    // loadNextQuestion intentionally reads the latest generated-turn refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activities.length, currentTurnSafe, finished]);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((c) =>
        brainBreakActiveRef.current || showLessonResumeRef.current || skillGuideOpenRef.current ? c : c - 1
      );
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // ── Resume gate: load a saved snapshot once and offer to continue ──
  useEffect(() => {
    const snap = loadLessonResume(resumeLessonKey);
    const expectedRealm = realmId ?? "number";
    const realmMatches = snap?.realmId
      ? snap.realmId === expectedRealm
      : expectedRealm !== "pattern";
    const questionMatches = snap?.currentQuestion
      ? (isQuestionCompatible?.(snap.currentQuestion) ?? true)
      : true;
    if (lessonResumeHasProgress(snap) && realmMatches && questionMatches) {
      setShowLessonResume(true);
      showLessonResumeRef.current = true;
    } else {
      if (snap && (!realmMatches || !questionMatches)) {
        clearLessonResume(resumeLessonKey);
      }
      resumeResolvedRef.current = true;
    }
  }, [isQuestionCompatible, realmId, resumeLessonKey]);

  function resumeLesson() {
    const snap = loadLessonResume(resumeLessonKey);
    if (snap) {
      const expectedRealm = realmId ?? "number";
      const realmMatches = snap.realmId
        ? snap.realmId === expectedRealm
        : expectedRealm !== "pattern";
      const questionMatches = snap.currentQuestion
        ? (isQuestionCompatible?.(snap.currentQuestion) ?? true)
        : true;
      if (!realmMatches || !questionMatches) {
        clearLessonResume(resumeLessonKey);
        restartLesson();
        return;
      }
      setSecondsLeft(snap.secondsLeft);
      setQuestionsAnswered(snap.questionsAnswered);
      questionsAnsweredRef.current = snap.questionsAnswered;
      setCorrectAnswers(snap.correctAnswers);
      setComboCount(snap.comboCount);
      setLessonMistakes(snap.lessonMistakes ?? []);
      setAttemptLog(
        (snap.attemptLog ?? []).map((entry) => ({
          mode: entry.topicLabel,
          topicLabel: entry.topicLabel,
          questionType: "resumed",
          correct: entry.correct,
          timeSpentSeconds: entry.timeSpentSeconds,
        }))
      );
      if (typeof snap.activityIndex === "number" && activities[snap.activityIndex]) {
        setCurrentActivityIndex(snap.activityIndex);
      }
      if (snap.sessionId) lessonSessionIdRef.current = snap.sessionId;
      if (snap.currentQuestion) setCurrentQuestion(snap.currentQuestion as Year2QuestionData);
      if (Array.isArray(snap.questionBag)) bagRef.current = snap.questionBag;
      if (typeof snap.lastActivityIndex === "number" || snap.lastActivityIndex === null) {
        lastIndexRef.current = snap.lastActivityIndex;
      }
      if (Array.isArray(snap.questionHistory)) {
        questionHistoryRef.current = snap.questionHistory as QuestionHistoryEntry[];
      }
      if (typeof snap.questionOrder === "number") questionOrderRef.current = snap.questionOrder;
      if (typeof snap.questionSequence === "number") setCurrentQuestionSequence(snap.questionSequence);
      if (typeof snap.questionKey === "number") setQuestionKey(snap.questionKey);
      setTurnState(
        snap.feedbackStatus === "wrong"
          ? "feedback_incorrect"
          : snap.feedbackStatus === "correct"
            ? "feedback_correct"
            : "answering"
      );
      if (snap.wrongFeedback) setWrongFeedback(snap.wrongFeedback);
      feedbackLockRef.current =
        snap.feedbackStatus === "wrong"
          ? "incorrect"
          : snap.feedbackStatus === "correct"
            ? "correct"
            : "idle";
      scoredThisTurnRef.current = snap.scoredCurrentTurn === true;
      advanceRequestedRef.current = false;
      setCoachDone(snap.coachDone === true);
      setLessonMistakeReviewDone(snap.mistakeReviewDone === true);
      setShowLessonMistakeReview(snap.showMistakeReview === true);
      nextBreakIdxRef.current = brainBreakSchedule.filter((t) => snap.secondsLeft <= t).length;
    }
    setShowLessonResume(false);
    showLessonResumeRef.current = false;
    resumeResolvedRef.current = true;
  }

  function restartLesson() {
    clearLessonResume(resumeLessonKey);
    lessonSessionIdRef.current = startNewLessonSession(completionSessionKey);
    const nextTurn = buildInitialTurn(lesson, activities, questionGenerator);
    setSecondsLeft(totalSeconds);
    setQuestionsAnswered(0);
    questionsAnsweredRef.current = 0;
    setCorrectAnswers(0);
    setComboCount(0);
    setCoachDone(false);
    setReflectionDone(false);
    feedbackLockRef.current = "idle";
    setTurnState("answering");
    setAdvanceError(null);
    setWrongFeedback(null);
    scoredThisTurnRef.current = false;
    advanceRequestedRef.current = false;
    setCurrentActivityIndex(nextTurn.activityIndex);
    setCurrentQuestion(nextTurn.question);
    setQuestionKey((current) => current + 1);
    setCurrentQuestionSequence(nextTurn.question ? 1 : 0);
    bagRef.current = nextTurn.bag;
    lastIndexRef.current = nextTurn.lastIndex;
    questionHistoryRef.current = nextTurn.fingerprint ? [{
      fingerprint: nextTurn.fingerprint.fingerprint,
      templateFingerprint: nextTurn.fingerprint.templateFingerprint,
      numberSetFingerprint: nextTurn.fingerprint.numberSetFingerprint,
      mode: nextTurn.fingerprint.mode,
      contextType: nextTurn.fingerprint.contextType,
      order: 0,
    }] : [];
    questionOrderRef.current = nextTurn.question ? 1 : 0;
    setLessonMistakes([]);
    setLessonMistakeReviewDone(false);
    setShowLessonMistakeReview(false);
    setAttemptLog([]);
    setShowLessonResume(false);
    showLessonResumeRef.current = false;
    resumeResolvedRef.current = true;
  }

  // Auto-save a snapshot as the clock ticks (after the resume gate resolves).
  useEffect(() => {
    if (!resumeResolvedRef.current || finished || brainBreakActiveRef.current) return;
    saveLessonResume({
      lessonKey: resumeLessonKey,
      realmId: realmId ?? "number",
      secondsLeft,
      questionsAnswered,
      correctAnswers,
      comboCount,
      lessonMistakes,
      attemptLog,
      activityIndex: currentActivityIndex,
      sessionId: lessonSessionIdRef.current,
      currentQuestion,
      questionBag: bagRef.current,
      lastActivityIndex: lastIndexRef.current,
      questionHistory: questionHistoryRef.current,
      questionOrder: questionOrderRef.current,
      questionSequence: currentQuestionSequence,
      questionKey,
      feedbackStatus: status,
      wrongFeedback,
      scoredCurrentTurn: scoredThisTurnRef.current,
      coachDone,
      mistakeReviewDone: lessonMistakeReviewDone,
      showMistakeReview: showLessonMistakeReview,
      updatedAt: Date.now(),
    });
  }, [resumeLessonKey, realmId, secondsLeft, finished, questionsAnswered, correctAnswers, comboCount, lessonMistakes, attemptLog, currentActivityIndex, currentQuestion, currentQuestionSequence, questionKey, status, wrongFeedback, coachDone, lessonMistakeReviewDone, showLessonMistakeReview]);

  // Brain breaks fire at the scheduled seconds-left thresholds (count + timing
  // come from the teacher-set frequency × level). Each pauses the clock and uses
  // a different break from the last.
  useEffect(() => {
    if (finished || brainBreakActiveRef.current) return;
    const idx = nextBreakIdxRef.current;
    if (idx >= brainBreakSchedule.length) return;
    const threshold = brainBreakSchedule[idx]!;
    if (secondsLeft <= threshold && secondsLeft > 0) {
      nextBreakIdxRef.current = idx + 1;
      brainBreakActiveRef.current = true;
      const pick = pickBrainBreak(levelNumber ?? 2, { after: lastBreakIdRef.current });
      lastBreakIdRef.current = pick.id;
      setBrainBreakKey(`bb:${levelNumber ?? 0}:${resumeLessonKey}:${idx}`);
      setBrainBreak(pick);
    }
  }, [secondsLeft, finished, levelNumber, brainBreakSchedule, resumeLessonKey]);

  useEffect(() => {
    if (!finished || emittedSummaryRef.current) return;
    emittedSummaryRef.current = true;
    onPerformanceSummary?.(summary);
  }, [finished, onPerformanceSummary, summary]);

  useEffect(() => {
    if (!finished) return;
    if (!markedCompleteRef.current) {
      markedCompleteRef.current = true;
      onTimedComplete();
    }
  }, [finished, onTimedComplete, resumeLessonKey]);

  // How far through the lesson the clock is when a question loads. An effect event, so the clock
  // ticking each second never re-sends the question events below.
  const lessonProgressPercent = useEffectEvent(() =>
    Math.max(0, Math.min(100, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100))),
  );

  useEffect(() => {
    if (!liveContext || !currentActivity || !currentQuestion) return;

    const mode =
      questionHistoryRef.current[questionHistoryRef.current.length - 1]?.mode ??
      ((currentActivity.config ?? {}) as { mode?: string }).mode ??
      currentActivity.activityType ??
      "practice";
    const activityLabel = formatLessonTopicLabel(mode);
    const activityId = `${liveContext.lessonId}:${currentActivity.activityType}:${currentActivityIndex}`;
    const questionId = `${liveContext.lessonId}-q${currentQuestionSequence}`;
    const progressPercent = lessonProgressPercent();
    if (lastLoggedActivityIdRef.current !== activityId) {
      lastLoggedActivityIdRef.current = activityId;
      void trackLiveLearningEvent({
        eventType: "activity_started",
        level: liveContext.level,
        strand: liveContext.strand,
        week: liveContext.week,
        lessonId: liveContext.lessonId,
        lessonTitle: liveContext.lessonTitle,
        activityId,
        activityLabel,
        questionId,
        questionText: currentQuestion.prompt,
        questionType: currentQuestion.kind,
        questionOptions: getQuestionOptions(currentQuestion),
        correctAnswer: getQuestionCorrectAnswer(currentQuestion),
        progressPercent,
        progressLabel: `Question ${currentQuestionSequence}`,
        skillTag: mode,
      });
    }
    void trackLiveLearningEvent({
      eventType: "question_loaded",
      level: liveContext.level,
      strand: liveContext.strand,
      week: liveContext.week,
      lessonId: liveContext.lessonId,
      lessonTitle: liveContext.lessonTitle,
      activityId,
      activityLabel,
      questionId,
      questionText: currentQuestion.prompt,
      questionType: currentQuestion.kind,
      questionOptions: getQuestionOptions(currentQuestion),
      correctAnswer: getQuestionCorrectAnswer(currentQuestion),
      progressPercent,
      progressLabel: `Question ${currentQuestionSequence}`,
      skillTag: mode,
    });
    scheduleIdleLiveEvent({
      level: liveContext.level,
      strand: liveContext.strand,
      week: liveContext.week,
      lessonId: liveContext.lessonId,
      lessonTitle: liveContext.lessonTitle,
      activityId,
      activityLabel,
      questionId,
      questionText: currentQuestion.prompt,
      questionType: currentQuestion.kind,
      progressPercent,
      progressLabel: `Question ${currentQuestionSequence}`,
      skillTag: mode,
    });
    return () => {
      clearIdleLiveEventTimer();
    };
  }, [currentActivity, currentActivityIndex, currentQuestion, currentQuestionSequence, liveContext]);

  function handleCorrect(studentAnswer?: string) {
    if (finished || turnState !== "answering" || scoredThisTurnRef.current) return;
    scoredThisTurnRef.current = true;
    if ((level3Plan?.kind === "flag" || (isLevelFourNumber && number46Plan?.kind === "flag")) && currentQuestion?.kind === "number_line_place") setFractionSupport(false);
    feedbackLockRef.current = "correct";
    const mode =
      questionHistoryRef.current[questionHistoryRef.current.length - 1]?.mode ??
      ((currentActivity?.config ?? {}) as { mode?: string }).mode ??
      currentActivity?.activityType ??
      "practice";
    setAttemptLog((current) => [...current, {
      mode,
      topicLabel: formatLessonTopicLabel(mode),
      questionType: currentQuestion?.kind ?? currentActivity?.activityType ?? "unknown",
      correct: true,
      timeSpentSeconds: Math.max(1, totalSeconds - secondsLeft - questionStartedAtElapsedRef.current),
    }]);
    setTurnState("feedback_correct");
    if (liveContext) {
      const activityId = `${liveContext.lessonId}:${currentActivity?.activityType ?? "activity"}:${currentActivityIndex}`;
      void trackLiveLearningEvent({
        eventType: "answer_correct",
        level: liveContext.level,
        strand: liveContext.strand,
        week: liveContext.week,
        lessonId: liveContext.lessonId,
        lessonTitle: liveContext.lessonTitle,
        activityId,
        activityLabel: formatLessonTopicLabel(mode),
        questionId: `${liveContext.lessonId}-q${currentQuestionSequence}`,
        questionText: currentQuestion?.prompt,
        questionType: currentQuestion?.kind==='multiple_choice'&&level7Answer(currentQuestion)?'typed_response':currentQuestion?.kind,
        questionOptions: getQuestionOptions(currentQuestion),
        correctAnswer: getQuestionCorrectAnswer(currentQuestion),
        selectedAnswer: studentAnswer,
        isCorrect: true,
        timeOnQuestion: Math.max(1, totalSeconds - secondsLeft - questionStartedAtElapsedRef.current),
        attemptNumber: (questionsAnsweredRef.current ?? 0) + 1,
        progressPercent: Math.max(0, Math.min(100, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100))),
        progressLabel: `Question ${currentQuestionSequence}`,
        skillTag: mode,
      });
    }
    questionsAnsweredRef.current += 1;
    setQuestionsAnswered((v) => v + 1);
    setCorrectAnswers((v) => v + 1);
    const newChain = comboCount + 1;
    saveBestChain(newChain);
    setComboCount(newChain);
  }

  /** [step]: a wrong column-chart step; Level 4 Number shows that box and its right number, not the whole answer. */
  function handleWrong(studentAnswer?: string, step?: WrongStep) {
    if (finished || turnState !== "answering" || scoredThisTurnRef.current) return;
    scoredThisTurnRef.current = true;
    if ((level3Plan?.kind === "flag" || (isLevelFourNumber && number46Plan?.kind === "flag")) && currentQuestion?.kind === "number_line_place") setFractionSupport(true);
    const mode =
      questionHistoryRef.current[questionHistoryRef.current.length - 1]?.mode ??
      ((currentActivity?.config ?? {}) as { mode?: string }).mode ??
      currentActivity?.activityType ??
      "practice";
    const topicLabel = formatLessonTopicLabel(mode);
    const questionNumber = questionsAnsweredRef.current + 1;
    // Level 4 Number names a fraction-model choice by its fraction, Level 2 in words ("1 of 4 parts shaded"), never by its internal id.
    const answerText = (answer: string) => (isLevelFourNumber ? fractionModelChoiceText(currentQuestion, answer) : isLevelTwoNumber ? fractionPictureWords(currentQuestion, answer) : answer);
    const shownStep = isLevelFourNumber ? step : undefined;
    const submittedAnswer = shownStep?.entered ?? answerText(studentAnswer?.trim() || "Submitted response");
    // Level 3 money typed in dollars and cents reads as money on the sheet: "$3.25", not "3.25".
    const typedMoney = level3Plan && "response" in level3Plan && level3Plan.response.type === "money" ? `$${level3Plan.response.answer.toFixed(2)}` : null;
    // Level 2 built, shaded and picked answers show the real answer, never "See the worked correction" (L2-NN-J05).
    const correctAnswer = answerText(typedMoney ?? (isLevelTwoNumber ? level2CorrectAnswer(currentQuestion) : null) ?? getQuestionCorrectAnswer(currentQuestion) ?? "See the worked correction");
    // Level 2 money choices read "$13" on the sheet, as they did on the buttons, not a bare 13.
    const moneyPrefix = isLevelTwoNumber ? (currentQuestion as { optionPrefix?: string } | null)?.optionPrefix : undefined;
    const asShown = (value: string) => (moneyPrefix && /^\d/.test(value) ? `${moneyPrefix}${value}` : value);
    const shownCorrect = asShown(shownStep?.correct ?? correctAnswer);
    // Levels 2 and 3 Number and Pattern Peaks Level 3: "Show me why" plans the replay and the method line read with it.
    const why = currentQuestion ? whyFor(currentQuestion, { picked: submittedAnswer, correctAnswer }) : null;
    const explanation = shownStep?.explanation ?? (showMeWhyLevel && currentQuestion && why
      ? lessonWrongLine(showMeWhyLevel, lesson.id, currentQuestion, correctAnswer, why)
      : patternShowMeWhy && currentQuestion && why
        ? patternWrongLine(lesson.id, currentQuestion, correctAnswer, why)
        : getQuestionExplanation(currentQuestion, correctAnswer, !isLevelFourNumber || drawsModelLevel4(currentQuestion)));
    feedbackLockRef.current = "incorrect";
    setWrongFeedback({ studentAnswer: asShown(submittedAnswer), correctAnswer: shownCorrect, explanation });
    setLessonMistakes((current) => [
      ...current,
      {
        id: `${resumeLessonKey}-mistake-${questionNumber}`,
        questionNumber,
        prompt: currentQuestion?.prompt ?? topicLabel,
        studentAnswer: asShown(submittedAnswer),
        correctAnswer: shownCorrect,
        explanation,
        replay: why?.plan ?? null,
        taskId: `${resumeLessonKey}-q${currentQuestionSequence}`,
        taskData: currentQuestion,
        week: liveContext?.week ?? lesson.week ?? null,
        lesson: lesson.lesson ?? null,
        lessonTitle: lesson.title,
        skillLabel: topicLabel,
      },
    ]);
    setAttemptLog((current) => [...current, {
      mode,
      topicLabel,
      questionType: currentQuestion?.kind ?? currentActivity?.activityType ?? "unknown",
      correct: false,
      timeSpentSeconds: Math.max(1, totalSeconds - secondsLeft - questionStartedAtElapsedRef.current),
    }]);
    setTurnState("feedback_incorrect");
    if (liveContext) {
      const activityId = `${liveContext.lessonId}:${currentActivity?.activityType ?? "activity"}:${currentActivityIndex}`;
      void trackLiveLearningEvent({
        eventType: "answer_incorrect",
        level: liveContext.level,
        strand: liveContext.strand,
        week: liveContext.week,
        lessonId: liveContext.lessonId,
        lessonTitle: liveContext.lessonTitle,
        activityId,
        activityLabel: formatLessonTopicLabel(mode),
        questionId: `${liveContext.lessonId}-q${currentQuestionSequence}`,
        questionText: currentQuestion?.prompt,
        questionType: currentQuestion?.kind==='multiple_choice'&&level7Answer(currentQuestion)?'typed_response':currentQuestion?.kind,
        questionOptions: getQuestionOptions(currentQuestion),
        selectedAnswer: submittedAnswer,
        correctAnswer: getQuestionCorrectAnswer(currentQuestion),
        isCorrect: false,
        timeOnQuestion: Math.max(1, totalSeconds - secondsLeft - questionStartedAtElapsedRef.current),
        attemptNumber: (questionsAnsweredRef.current ?? 0) + 1,
        progressPercent: Math.max(0, Math.min(100, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100))),
        progressLabel: `Question ${currentQuestionSequence}`,
        skillTag: mode,
      });
    }
    saveBestChain(comboCount);
    setComboCount(0);
  }

  function handleNextQuestion() {
    const acceptedResult = feedbackLockRef.current;
    if (acceptedResult === "idle" || advanceRequestedRef.current) return;
    advanceRequestedRef.current = true;
    setTurnState("advancing");
    const advanced = loadNextQuestion({ fromFeedbackButton: true });
    if (advanced && acceptedResult === "incorrect") {
      questionsAnsweredRef.current += 1;
      setQuestionsAnswered((value) => value + 1);
    }
  }

  function handleRetryQuestion() {
    if (feedbackLockRef.current !== "idle") {
      handleNextQuestion();
      return;
    }
    if (advanceRequestedRef.current) return;
    advanceRequestedRef.current = true;
    setTurnState("advancing");
    loadNextQuestion();
  }

  const hint = currentQuestion
    ? (currentQuestion as Record<string, unknown>).helper as string | undefined ?? null
    : null;

  // Prefer the actual question kind so a slot seeded as multiple choice that
  // renders a typed "?" input is labelled correctly (and vice versa).
  const isConstructedAnswer=currentQuestion?.kind==='multiple_choice'&&!!level7Answer(currentQuestion);
  // Level 2 place-value boxes, expanded form and sharing or grouping counters are typed, so their sheet says "You entered".
  const level2TypedBoxes = isLevelTwoNumber && !handsOn && (currentQuestion?.kind === "place_value_builder" || currentQuestion?.kind === "partition_expand" || (currentQuestion?.kind === "division_groups" && Boolean(currentQuestion.handsOn)));
  // Level 4 shop questions (Week 8 price boards and money paid) and dollar choices read in dollars on the sheet.
  const moneyQuestion=currentQuestion as {optionPrefix?:string;visual?:{boardLabel?:string;type?:string}}|null;
  // Level 6 typed unit prices read in dollars too: "$2.80", not "2.8".
  const levelSixUnitPrice=isLevelSixNumber&&currentQuestion?.kind==='typed_response'&&moneyQuestion?.visual?.type==='best_buy_card_comparison';
  // So do Level 6 typed prices ("A $160 item has 25% off, then 50% off. What is the final price?" reads "$60").
  const levelSixPrice=isLevelSixNumber&&currentQuestion?.kind==='typed_response'&&/\$\d/.test(currentQuestion.prompt)&&/\b(final|sale) price\b|\bamount left\b/i.test(currentQuestion.prompt);
  const dollars=(isLevelFourNumber&&(Boolean(moneyQuestion?.visual?.boardLabel)||moneyQuestion?.optionPrefix==='$'))||levelSixUnitPrice||levelSixPrice;
  const feedbackUnit=dollars?'$':currentQuestion?.kind==='multiple_choice'?level7Answer(currentQuestion)?.unit:undefined;
  const feedbackLabels=currentQuestion?.kind==='multiple_choice'?level7Answer(currentQuestion)?.labels:undefined;
  const activityLabel = (() => {
    // A hands-on task is named for what the child does, not the choice card it replaced.
    if (number46Plan) return NUMBER_PLAN_LABEL[number46Plan.kind].toUpperCase();
    if (patternPlan && levelNumber === 4) return patternPlan.kind === "balance" ? "BALANCE BOTH SIDES" : "BAR MODEL";
    if (pattern46Plan) return PATTERN46_LABEL[pattern46Plan.kind].toUpperCase();
    if (handsOn && currentQuestion) return level2ActivityLabel(handsOn, currentQuestion);
    if(currentQuestion?.kind==='multiple_choice'&&level7Answer(currentQuestion))return "YOUR ANSWER";
    const kind = currentQuestion?.kind;
    if (kind === "multiple_choice" || kind === "typed_response") {
      return kind.replace(/_/g, " ").toUpperCase();
    }
    return currentActivity ? currentActivity.activityType.replace(/_/g, " ").toUpperCase() : "PRACTISE";
  })();
  const showStrategySwitchPrompt =
    isOrderedStrategyFluencyLesson(level, lesson) && questionsAnswered === 4 && status === "idle";
  const showEstimatePrompt =
    isEstimateReasoningLesson(level, lesson) && questionsAnswered === 4 && status === "idle";

  useEffect(() => {
    if (!finished || !liveContext) return;
    void trackLiveLearningEvent({
      eventType: "lesson_completed",
      level: liveContext.level,
      strand: liveContext.strand,
      week: liveContext.week,
      lessonId: liveContext.lessonId,
      lessonTitle: liveContext.lessonTitle,
      progressPercent: 100,
      progressLabel: `Completed ${questionsAnswered} questions`,
      questionsAnswered,
      totalQuestions: questionsAnswered,
      correctCount: correctAnswers,
      correctAnswers,
    });
  }, [correctAnswers, finished, liveContext, questionsAnswered]);

  // ── Finished state ──
  if (finished) {
    // Coach Review (performance guidance) shows first for every lesson, then
    // the Reflection (celebration + confidence) or a bespoke completion card.
    if (!coachDone) {
      return (
        <LessonCoachReview
          review={buildCoachReview({
            realmId,
            levelNumber,
            accuracy,
            topicSummaries: summary.topicSummaries,
            strengths: summary.strengths,
            areasToImprove: summary.areasToImprove,
            practisedSkills,
            nextUpLabel,
            lessonId: liveContext?.lessonId ?? lesson.id,
          })}
          levelNumber={levelNumber}
          realmId={realmId}
          onContinue={() => setCoachDone(true)}
        />
      );
    }
    if (showLessonMistakeReview) {
      return (
        <MistakeReviewPanel
          mode="lesson"
          realmId={realmId}
          items={lessonMistakes}
          onFinish={() => {
            setShowLessonMistakeReview(false);
            setLessonMistakeReviewDone(true);
          }}
        />
      );
    }
    if (lessonMistakes.length > 0 && !lessonMistakeReviewDone) {
      return (
        <LessonMistakesStep
          count={lessonMistakes.length}
          realmId={realmId}
          level={liveContext?.level}
          junior={(levelNumber ?? 0) <= 2}
          onReview={() => setShowLessonMistakeReview(true)}
          onFinish={() => setLessonMistakeReviewDone(true)}
        />
      );
    }
    if (!renderCompletionCard && !reflectionDone) {
      return (
        <LessonReflection
          lessonId={liveContext?.lessonId ?? lesson.id}
          lessonTitle={lesson.title}
          level={liveContext?.level ?? ""}
          levelNumber={levelNumber}
          week={liveContext?.week ?? 0}
          accuracy={accuracy}
          questionsAnswered={questionsAnswered}
          correctAnswers={correctAnswers}
          bestChain={Math.max(bestChainRef.current, comboCount)}
          practisedSkills={practisedSkills}
          nextUpLabel={nextUpLabel}
          realmId={realmId}
          onComplete={async () => {
            if (onFinish) {
              if (!(await onFinish())) return false;
            } else {
              onExit(); // returns to the week page (lesson already finalised)
            }
            setReflectionDone(true);
            return true;
          }}
        />
      );
    }

    if (renderCompletionCard) {
      return <>{renderCompletionCard(summary)}</>;
    }

    return (
      <LessonCompleteCard
        lessonTitle={lesson.title}
        questionsAnswered={questionsAnswered}
        correctAnswers={correctAnswers}
        accuracy={accuracy}
        realmId={realmId}
        onExit={onExit}
      />
    );
  }

  // ── Active state ──
  function getComboBorder(count: number) {
    if (isMeasurement) {
      if (count >= 10) return "border-amber-400/60 ring-2 ring-amber-300/40 ring-offset-2 ring-offset-amber-950 nexus-card-glow";
      if (count >= 8)  return "border-orange-300/70 shadow-[0_0_22px_rgba(251,146,60,0.35)]";
      if (count >= 5)  return "border-amber-400/60 shadow-[0_0_22px_rgba(200,160,48,0.35)]";
      if (count >= 3)  return "border-amber-600/40 shadow-[0_0_18px_rgba(180,120,20,0.28)]";
      return "border-amber-800/20";
    }
    if (isPattern) {
      if (count >= 10) return "border-emerald-300 ring-2 ring-violet-400/50 ring-offset-2 ring-offset-emerald-950 nexus-card-glow";
      if (count >= 8) return "border-violet-300/80 shadow-[0_0_22px_rgba(139,92,246,0.38)]";
      if (count >= 5) return "border-emerald-300/80 shadow-[0_0_22px_rgba(52,211,153,0.36)]";
      if (count >= 3) return "border-emerald-400/60 shadow-[0_0_18px_rgba(16,185,129,0.28)]";
      return "border-emerald-800/20";
    }
    if (count >= 10) return "border-teal-300 ring-2 ring-emerald-400/50 ring-offset-2 ring-offset-slate-950 nexus-card-glow";
    if (count >= 8)  return "border-orange-300/80 shadow-[0_0_22px_rgba(251,146,60,0.4)]";
    if (count >= 5)  return "border-yellow-300/80 shadow-[0_0_22px_rgba(253,224,71,0.4)]";
    if (count >= 3)  return "border-teal-300/70 shadow-[0_0_22px_rgba(94,234,212,0.35)]";
    return "border-border/50";
  }

  const isNexus = comboCount >= 10;

  const statusBorder =
    status === "correct" && isNexus
      ? isMeasurement
        ? "border-amber-400/60 nexus-correct-pulse ring-2 ring-amber-300/40 ring-offset-2 ring-offset-amber-950"
        : isPattern
          ? "border-emerald-300 nexus-correct-pulse ring-2 ring-violet-400/50 ring-offset-2 ring-offset-emerald-950"
          : "border-teal-300 nexus-correct-pulse ring-2 ring-emerald-400/50 ring-offset-2 ring-offset-slate-950"
      : status === "correct"
      ? "border-emerald-300 shadow-emerald-100/50"
      : status === "wrong"
      ? "border-orange-300 shadow-orange-100/50"
      : getComboBorder(comboCount);

  const feedbackOverlay =
    status === "correct"
      ? "bg-emerald-400/12"
      : status === "wrong"
      ? "bg-orange-400/[0.05]"
      : "bg-transparent";

  const statusMotion = status === "wrong" ? "animate-[shake_0.35s_ease-in-out]" : "";

  return (
    <div
      className={isLevelTwoNumber
        ? "number-nexus-level-two relative"
        : isLevelThreeNumber
          ? "number-nexus-level-three relative"
          : isLevelFourNumber
            ? "number-nexus-level-four relative"
            : isLevelFiveNumber
              ? "number-nexus-level-five relative"
              : isLevelSixNumber
                ? "number-nexus-level-six relative"
            : "relative"}
      data-number-nexus-level={isModernNumber ? String(levelNumber) : undefined}
      data-lesson-realm={realmId ?? "number"}
      data-pattern-level={realmId === "pattern" && (levelNumber ?? 0) >= 3 && (levelNumber ?? 0) <= 6 ? String(levelNumber) : undefined}
      data-cave-level={isCave7 ? "7" : undefined}
    >
      {showLessonResume && (
        <LessonResumeGate
          lessonTitle={liveContext?.lessonTitle ?? lesson.title}
          onResume={resumeLesson}
          onRestart={restartLesson}
        />
      )}
      <style jsx>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-4px); }
          40% { transform: translateX(4px); }
          60% { transform: translateX(-3px); }
          80% { transform: translateX(3px); }
        }
        @keyframes nexusCardGlow {
          0%, 100% { box-shadow: 0 0 38px var(--lesson-glow-strong), 0 0 70px var(--lesson-glow-soft), inset 0 0 20px var(--lesson-glow-inset); }
          50% { box-shadow: 0 0 64px var(--lesson-glow-peak), 0 0 120px var(--lesson-glow-mid), inset 0 0 32px var(--lesson-glow-inset-peak); }
        }
        @keyframes nexusCorrectPulse {
          0% { box-shadow: 0 0 0 0 var(--lesson-pulse); }
          70% { box-shadow: 0 0 0 20px var(--lesson-pulse-clear); }
          100% { box-shadow: 0 0 0 0 var(--lesson-pulse-clear); }
        }
        @keyframes nexusBadgePulse {
          0%, 100% { opacity: 0.9; }
          50% { opacity: 1; }
        }
        .nexus-card-glow {
          animation: nexusCardGlow 2s ease-in-out infinite;
        }
        .nexus-correct-pulse {
          animation: nexusCorrectPulse 0.6s ease-out forwards;
        }
        :global([data-lesson-realm="pattern"] .bg-cyan-50) {
          background-color: #ecfdf5;
        }
        :global([data-lesson-realm="pattern"] .border-cyan-100) {
          border-color: #d1fae5;
        }
        :global([data-lesson-realm="pattern"] .border-cyan-200) {
          border-color: #a7f3d0;
        }
        :global([data-lesson-realm="pattern"] .border-cyan-300) {
          border-color: #a78bfa;
        }
        :global([data-lesson-realm="pattern"] .text-cyan-800) {
          color: #5b21b6;
        }
        :global([data-lesson-realm="pattern"] .text-cyan-700) {
          color: #047857;
        }
        :global([data-lesson-realm="pattern"] .text-cyan-300) {
          color: #a78bfa;
        }
        :global([data-lesson-realm="pattern"] .text-cyan-200) {
          color: #c4b5fd;
        }
        :global([data-lesson-realm="pattern"] .text-cyan-100) {
          color: #d1fae5;
        }
      `}</style>
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-40 transition-all duration-500 ${feedbackOverlay} ${
          status === "correct" ? "animate-pulse" : ""
        }`}
      />

      {(lowerGuide || lessonHelp) && skillGuideOpen && <LessonHelpDialog onClose={() => { skillGuideOpenRef.current = false; setSkillGuideOpen(false); }}>{lessonHelp ? <div className="p-5"><NarratedLessonGuide title={lesson.title}>{lessonHelp}</NarratedLessonGuide><LessonHelpButton realm={realmId ?? "pattern"} label="Back to practice" onClick={() => { skillGuideOpenRef.current = false; setSkillGuideOpen(false); }} /></div> : lowerGuide ? <LowerLessonGuide guide={lowerGuide} realm={realmId ?? "number"} title={lesson.title} review onContinue={() => { skillGuideOpenRef.current = false; setSkillGuideOpen(false); }} /> : null}</LessonHelpDialog>}
      {!isLevel8 && isCave7 && newCaveRealm && skillGuideOpen && <Cave7SkillGuideDialog realm={newCaveRealm} week={lesson.week} lesson={lesson.lesson} onClose={()=>{skillGuideOpenRef.current=false;setSkillGuideOpen(false);}}/>}
      {isSpace7 && skillGuideOpen && <Space7SkillGuideDialog week={lesson.week} lesson={lesson.lesson} onClose={()=>{skillGuideOpenRef.current=false;setSkillGuideOpen(false);}}/>}
      {isMeasurement7 && skillGuideOpen && <Measurement7SkillGuideDialog week={lesson.week} lesson={lesson.lesson} onClose={()=>{skillGuideOpenRef.current=false;setSkillGuideOpen(false);}}/>}
      {isNumber7 && skillGuideOpen && <Number7SkillGuideDialog week={lesson.week} lesson={lesson.lesson} onClose={()=>{skillGuideOpenRef.current=false;setSkillGuideOpen(false);}}/>}
      <SurgeAmbience comboCount={comboCount} realmId={realmId} dimmed={status !== "correct"} />
      {isLevel8 && realmId && isLevel8Realm(realmId) && skillGuideOpen && <Level8SkillGuideDialog realm={realmId} week={lesson.week} lesson={lesson.lesson} onClose={()=>{skillGuideOpenRef.current=false;setSkillGuideOpen(false);}}/>}
      <ComboActivation comboCount={comboCount} realmId={realmId} cave={isCave7} />
      <NexusActivation comboCount={comboCount} realmId={realmId} cave={isCave7} />
      {brainBreak && (
        <BrainBreakStage
          pick={brainBreak}
          realmId={realmId}
          sourceKey={brainBreakKey ?? undefined}
          onComplete={() => {
            brainBreakActiveRef.current = false;
            setBrainBreak(null);
          }}
        />
      )}

      <div className={LESSON_LAYOUT}>
        <aside className={LESSON_HUD_ROW}>
          <LessonHUDRail
            levelNumber={levelNumber}
            correctAnswers={correctAnswers}
            accuracy={accuracy}
            secondsLeft={Math.max(0, secondsLeft)}
            totalSeconds={totalSeconds}
            xpTarget={Math.max(XP_TARGET, questionsAnswered + 2)}
            hint={hint}
            comboCount={comboCount}
            realmId={realmId}
            onLearnSkill={lowerGuide || lessonHelp || isCave7 ? () => { skillGuideOpenRef.current = true; setSkillGuideOpen(true); } : undefined}
          />
        </aside>

        <div data-lesson-workspace data-premium-task style={getWeeklyQuizTheme(realmId ?? "number") as React.CSSProperties} className="min-w-0 space-y-3">
          {showStrategySwitchPrompt ? (
            <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-black text-sky-800 shadow-sm">
              Try a different strategy for the next question.
            </div>
          ) : null}
          {showEstimatePrompt ? (
            <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-black text-sky-800 shadow-sm">
              Estimate first — then decide.
            </div>
          ) : null}

          {/* A wrong answer with feedback gets the sheet under the question instead. */}
          {(advanceError || status === "correct" || (status === "wrong" && !wrongFeedback)) && (
            <div
              className={`flex flex-wrap items-center justify-center gap-3 rounded-xl px-4 py-2.5 text-center text-sm font-extrabold shadow-sm transition-all ${
                status === "correct"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              <span>
                {advanceError
                  ? advanceError
                  : status === "correct"
                    ? showMultiStepCalculationFeedback
                      ? "Nice — well worked."
                      : "✓ Correct! Keep going!"
                    : showMultiStepCalculationFeedback
                      ? "Check each step carefully."
                      : "✗ Not quite — keep going!"}
              </span>
              {status === "correct" ? (
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  disabled={turnState === "advancing"}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 font-black text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-70"
                >
                  {turnState === "advancing" ? "Loading..." : advanceError ? "Try Again" : "Next Question"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
              {status === "idle" && advanceError ? (
                <button
                  type="button"
                  onClick={handleRetryQuestion}
                  disabled={turnState === "advancing"}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 font-black text-white transition hover:bg-amber-800 disabled:cursor-wait disabled:opacity-70"
                >
                  {turnState === "advancing" ? "Loading..." : "Try Again"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
              {advanceError ? (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="rounded-lg border border-current px-4 py-2 font-black transition hover:bg-white/60"
                >
                  Reload Lesson
                </button>
              ) : null}
            </div>
          )}

          {currentTurnSafe && currentActivity && currentQuestion ? (
            <ComboMilestonePop comboCount={comboCount}>
              <div
                data-lesson-question-card
                className={`${
                  isModernNumber
                    ? "rounded-lg border shadow-sm"
                    : isPattern
                      ? "rounded-xl border-2 shadow-lg"
                      : "rounded-[1.75rem] border-2 shadow-lg"
                } p-4 transition-all duration-500 sm:p-6 ${statusBorder} ${statusMotion}`}
                style={{
                  ...(isPattern ? {
                    "--lesson-glow-strong": "rgba(52,211,153,0.62)",
                    "--lesson-glow-soft": "rgba(124,58,237,0.28)",
                    "--lesson-glow-inset": "rgba(110,231,183,0.08)",
                    "--lesson-glow-peak": "rgba(52,211,153,0.9)",
                    "--lesson-glow-mid": "rgba(124,58,237,0.46)",
                    "--lesson-glow-inset-peak": "rgba(196,181,253,0.14)",
                    "--lesson-pulse": "rgba(52,211,153,0.8)",
                    "--lesson-pulse-clear": "rgba(52,211,153,0)",
                  } : {
                    "--lesson-glow-strong": "rgba(45,212,191,0.65)",
                    "--lesson-glow-soft": "rgba(45,212,191,0.3)",
                    "--lesson-glow-inset": "rgba(45,212,191,0.07)",
                    "--lesson-glow-peak": "rgba(45,212,191,0.95)",
                    "--lesson-glow-mid": "rgba(45,212,191,0.5)",
                    "--lesson-glow-inset-peak": "rgba(45,212,191,0.12)",
                    "--lesson-pulse": "rgba(45,212,191,0.8)",
                    "--lesson-pulse-clear": "rgba(45,212,191,0)",
                  }),
                  ...(isMeasurement ? {
                  background: "linear-gradient(180deg, #fffdf7 0%, #fff7e6 100%)",
                  boxShadow: "0 18px 45px rgba(92,56,10,0.10)",
                } : isModernNumber ? {
                  background: "#f8fbfc",
                  boxShadow: "0 8px 24px rgba(15,118,110,0.08)",
                } : isPattern ? {
                  background: "linear-gradient(180deg, #f8fffc 0%, #eefbf6 58%, #f4f0ff 100%)",
                  boxShadow: "0 18px 45px rgba(5,150,105,0.10), 0 8px 28px rgba(91,33,182,0.08)",
                } : {
                  background: "linear-gradient(180deg, #fbfffe 0%, #effcf9 100%)",
                  boxShadow: "0 18px 45px rgba(4,78,70,0.10)",
                }),
                } as React.CSSProperties}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span
                    className="inline-block rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em]"
                    style={isMeasurement ? {
                      background: "rgba(75,40,100,0.08)",
                      border: "1px solid rgba(139,92,246,0.3)",
                      color: "#5b21b6",
                    } : isPattern ? {
                      background: "rgba(236,253,245,0.94)",
                      border: "1px solid rgba(124,58,237,0.28)",
                      color: "#047857",
                    } : {
                      background: "#f0fdf4",
                      color: "#15803d",
                    }}
                  >
                    Activity: {activityLabel}
                  </span>
                  {isNexus && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.14em]"
                      style={isMeasurement ? {
                        background: "rgba(44,15,5,0.85)",
                        border: "1px solid rgba(200,160,48,0.45)",
                        color: "rgba(240,210,150,1)",
                        textShadow: "0 0 10px rgba(200,160,48,0.7)",
                        boxShadow: "0 0 12px rgba(200,160,48,0.25)",
                        animation: "nexusBadgePulse 2s ease-in-out infinite",
                      } : isPattern ? {
                        background: "linear-gradient(135deg, rgba(6,78,59,0.94), rgba(76,29,149,0.94))",
                        border: "1px solid rgba(167,243,208,0.58)",
                        color: "#d1fae5",
                        textShadow: "0 0 10px rgba(52,211,153,0.72)",
                        boxShadow: "0 0 14px rgba(124,58,237,0.34)",
                        animation: "nexusBadgePulse 2s ease-in-out infinite",
                      } : {
                        background: "rgba(4,47,46,0.85)",
                        border: "1px solid rgba(45,212,191,0.5)",
                        color: "rgba(94,234,212,1)",
                        textShadow: "0 0 10px rgba(45,212,191,0.8)",
                        boxShadow: "0 0 12px rgba(45,212,191,0.3)",
                        animation: "nexusBadgePulse 2s ease-in-out infinite",
                      }}
                    >
                      <span className="inline-flex items-center gap-1">
                        {isMeasurement ? <Sparkle className="h-3.5 w-3.5" /> : isPattern ? <Sigma className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
                        {isMeasurement ? "Surge State" : isPattern ? "Pattern State" : "Nexus State"}
                      </span>
                    </span>
                  )}
                </div>

                <fieldset
                  disabled={taskLocked&&!isConstructedAnswer}
                  className={taskLocked&&!isConstructedAnswer ? "pointer-events-none min-w-0 border-0 p-0" : "min-w-0 border-0 p-0"}
                  aria-disabled={taskLocked&&!isConstructedAnswer}
                >
                  {level3Plan && currentQuestion ? (
                    <QuestionReadAloudBoundary key={questionKey} text={currentQuestion.prompt} speechKey={`lesson-question-${currentActivity.activityType}`}>
                      <Level3HandsOnTask plan={level3Plan} question={currentQuestion} fractionSupport={fractionSupport} onCorrect={handleCorrect} onWrong={handleWrong} />
                    </QuestionReadAloudBoundary>
                  ) : number46Plan && currentQuestion ? (
                    <QuestionReadAloudBoundary key={questionKey} text={numberPlanPrompt(currentQuestion.prompt, number46Plan)} speechKey={`lesson-question-${currentActivity.activityType}`}>
                      <NumberLevel46Task plan={number46Plan} question={currentQuestion} fractionSupport={isLevelFourNumber ? fractionSupport : undefined} onCorrect={handleCorrect} onWrong={handleWrong} />
                    </QuestionReadAloudBoundary>
                  ) : patternPlan && currentQuestion ? (
                    <QuestionReadAloudBoundary key={questionKey} text={currentQuestion.prompt} speechKey={`lesson-question-${currentActivity.activityType}`}>
                      <PatternHandsOnTask plan={patternPlan} prompt={currentQuestion.prompt} onCorrect={handleCorrect} onWrong={handleWrong} />
                    </QuestionReadAloudBoundary>
                  ) : pattern46Plan && currentQuestion ? (
                    <QuestionReadAloudBoundary key={questionKey} text={currentQuestion.prompt} speechKey={`lesson-question-${currentActivity.activityType}`}>
                      <PatternLevel46Task plan={pattern46Plan} question={currentQuestion as { prompt: string; visual?: unknown }} onCorrect={handleCorrect} onWrong={handleWrong} />
                    </QuestionReadAloudBoundary>
                  ) : handsOn && currentQuestion ? (
                    <QuestionReadAloudBoundary key={questionKey} text={level2Prompt(handsOn, currentQuestion)} speechKey={`lesson-question-${currentActivity.activityType}`}>
                      <Level2HandsOnTask plan={handsOn} question={currentQuestion} onCorrect={handleCorrect} onWrong={handleWrong} />
                    </QuestionReadAloudBoundary>
                  ) : <LessonRenderer
                    key={questionKey}
                    answerLocked={taskLocked}
                    activity={currentActivity}
                    prompt={lesson.title}
                    questionData={currentQuestion}
                    renderMode="lesson"
                    onCorrect={handleCorrect}
                    onWrong={handleWrong}
                    realmId={realmId}
                    outlineFractionBoxes={isLevelSixNumber}
                    sideBySide={isLevelFourNumber}
                  />}
                </fieldset>
                {status === "wrong" && wrongFeedback ? (
                  <LessonWrongSheet
                    showMeWhy={sheetShowMeWhy ? { heading: "Not quite.", subheading: "Keep going!", replay: wrongReplay, speechLabel: "Read feedback" } : undefined}
                    realmId={realmId}
                    answerLabel={isConstructedAnswer || currentQuestion?.kind === "typed_response" || handsOnTyped || level2TypedBoxes || (level3Plan && level3Typed(level3Plan)) || (number46Plan && numberPlanTyped(number46Plan)) || (pattern46Plan && pattern46Typed(pattern46Plan)) ? "You entered" : "You chose"}
                    studentAnswer={<FeedbackValue value={withCommas(wrongFeedback.studentAnswer, `${currentQuestion?.prompt ?? ""} ${wrongFeedback.explanation}`)} unit={feedbackUnit} labels={feedbackLabels} asEntered />}
                    strikeStudentAnswer={String(wrongFeedback.studentAnswer ?? "").trim().length > 1}
                    correctAnswer={<FeedbackValue value={withCommas(wrongFeedback.correctAnswer, `${currentQuestion?.prompt ?? ""} ${wrongFeedback.explanation}`)} unit={feedbackUnit} labels={feedbackLabels} groupFrom={isLevel8 && /\d,\d{3}/.test(`${currentQuestion?.prompt ?? ""} ${wrongFeedback.explanation}`) ? 1000 : undefined} />}
                    explanation={wrongFeedback.explanation}
                    longAnswerText={levelNumber === 7 ? { student: String(wrongFeedback.studentAnswer ?? ""), correct: String(wrongFeedback.correctAnswer ?? "") } : undefined}
                    speech={{
                      text: sheetShowMeWhy ? wrongSheetSpeech(wrongFeedback.correctAnswer, wrongFeedback.explanation) : buildIncorrectFeedbackSpeech({
                        prompt: currentQuestion?.prompt,
                        studentAnswer: wrongFeedback.studentAnswer,
                        correctAnswer: wrongFeedback.correctAnswer,
                        explanation: wrongFeedback.explanation,
                      }),
                      speechKey: `incorrect-feedback:${resumeLessonKey}:${currentQuestionSequence}`,
                    }}
                    error={advanceError}
                    nextLabel={turnState === "advancing" ? "Loading..." : advanceError ? "Try Again" : "Next Question"}
                    nextDisabled={turnState === "advancing"}
                    onNext={handleNextQuestion}
                  />
                ) : null}
              </div>
            </ComboMilestonePop>
          ) : activities.length > 0 && invalidRecoveryCountRef.current < 3 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
              Loading the next challenge…
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
              This lesson could not load a safe challenge right now.
              <div className="mt-3">
                <button
                  type="button"
                  onClick={onExit}
                  className="rounded-xl bg-amber-700 px-4 py-2 font-black text-white hover:bg-amber-600"
                >
                  Return to Week
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
