"use client";

import { useEffect, useRef } from "react";
import AdditionStrategy from "@/components/activities/AdditionStrategy";
import EqualGroups from "@/components/activities/EqualGroups";
import Arrays from "@/components/activities/Arrays";
import DivisionGroups from "@/components/activities/DivisionGroups";
import DivisionDragTask from "@/components/activities/DivisionDragTask";
import CountUpChange from "@/components/activities/CountUpChange";
import FactFamily from "@/components/activities/FactFamily";
import FactFamilyWrite from "@/components/activities/FactFamilyWrite";
import MixedWordProblem from "@/components/activities/MixedWordProblem";
import MultipleChoiceActivity from "@/components/activities/MultipleChoiceActivity";
import NumberOrder from "@/components/activities/NumberOrder";
import NumberLineActivity from "@/components/activities/NumberLineActivity";
import AreaModelSelect from "@/components/activities/AreaModelSelect";
import SetModelSelect from "@/components/activities/SetModelSelect";
import BuildTheWhole from "@/components/activities/BuildTheWhole";
import NumberLinePlace from "@/components/activities/NumberLinePlace";
import FractionCompare from "@/components/activities/FractionCompare";
import EquivalentFractionBar from "@/components/activities/EquivalentFractionBar";
import FractionDecimalPercentMatch from "@/components/activities/FractionDecimalPercentMatch";
import BenchmarkSort from "@/components/activities/BenchmarkSort";
import OddEvenSort from "@/components/activities/OddEvenSort";
import PartitionExpand from "@/components/activities/PartitionExpand";
import PlaceValueBuilder from "@/components/activities/PlaceValueBuilder";
import SkipCount from "@/components/activities/SkipCount";
import SubtractionStrategy from "@/components/activities/SubtractionStrategy";
import TypedResponseActivity, { type WrongStep } from "@/components/activities/TypedResponseActivity";
import SpeedRound from "@/components/activities/SpeedRound";
import type { SpeedRoundQuestion } from "@/data/activities/year2/lessonEngine";
import type {
  AdditionStrategyQuestion,
  EqualGroupsQuestion,
  ArraysQuestion,
  AreaModelSelectQuestion,
  SetModelSelectQuestion,
  BuildTheWholeQuestion,
  NumberLinePlaceQuestion,
  FractionCompareQuestion,
  EquivalentFractionMatchQuestion,
  FractionDecimalPercentMatchQuestion,
  BenchmarkSortQuestion,
  EquivalentFractionBuildQuestion,
  EquivalentFractionYesNoQuestion,
  DivisionGroupsQuestion,
  FactFamilyQuestion,
  MixedWordProblemQuestion,
  MultipleChoiceQuestion,
  NumberLineQuestion,
  NumberOrderQuestion,
  OddEvenSortQuestion,
  PartitionExpandQuestion,
  PlaceValueBuilderQuestion,
  SkipCountQuestion,
  SubtractionStrategyQuestion,
  TypedResponseQuestion,
  Year2QuestionData,
} from "@/data/activities/year2/lessonEngine";
import type { LessonActivity } from "@/data/programs/types";
import { canRenderByGeneratedKind, isLessonQuestionSafe } from "@/lib/task-safety";
import QuestionReadAloudBoundary from "@/components/QuestionReadAloudBoundary";

type LessonRendererProps = {
  initialResponse?: string;
  answerLocked?: boolean;
  activity: LessonActivity;
  prompt: string;
  questionData: Year2QuestionData;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string, step?: WrongStep) => void;
  renderMode?: "lesson" | "quiz";
  realmId?: string;
  /** Level 6 outlines each empty fraction box (TypedResponseActivity). */
  outlineFractionBoxes?: boolean;
  /**
   * Level 4 Number Nexus lessons: the algorithm builder and the odd/even sort set their choices beside
   * what they fill, so every choice and the test button stay on a 1180 x 820 screen.
   */
  sideBySide?: boolean;
};

function RecoveryCard({
  message,
  onRecover,
}: {
  message: string;
  onRecover?: () => void;
}) {
  const hasRecoveredRef = useRef(false);

  useEffect(() => {
    if (!onRecover || hasRecoveredRef.current) return;
    hasRecoveredRef.current = true;
    const timeout = window.setTimeout(() => onRecover(), 450);
    return () => window.clearTimeout(timeout);
  }, [onRecover]);

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 shadow-sm">
      <div className="font-bold">Loading the next challenge…</div>
      <div className="mt-1">{message}</div>
    </div>
  );
}

function logFallback(activity: LessonActivity, questionData: Year2QuestionData) {
  console.warn("LessonRenderer fallback", {
    activityType: activity.activityType,
    questionKind: questionData?.kind,
    questionData,
  });
}

function toSafeMultipleChoiceQuestion(
  activity: LessonActivity,
  questionData: Year2QuestionData,
  prompt: string
): MultipleChoiceQuestion {
  function promptAsksForNumericValue(value: string) {
    const lower = value.toLowerCase();
    return (
      lower.includes("what is the value") ||
      lower.includes("what is the total") ||
      lower.includes("what is the output") ||
      lower.includes("what is the input") ||
      lower.includes("what is the final price") ||
      lower.includes("how much") ||
      lower.includes("money is left") ||
      lower.includes("remaining") ||
      lower.includes("sale price") ||
      lower.includes("coordinate") ||
      lower.includes("amount") ||
      lower.includes("measurement") ||
      lower.includes("calculate") ||
      lower.includes("cost") ||
      lower.includes("price") ||
      lower.includes("distance")
    );
  }

  function buildNumericFallbackOptions(answer: string) {
    const trimmed = answer.trim();
    if (/^-?\d+$/.test(trimmed)) {
      const value = Number(trimmed);
      const step = Math.max(1, Math.abs(value) >= 20 ? Math.round(Math.abs(value) / 10) : 1);
      return Array.from(new Set([trimmed, String(value - step), String(value + step), String(value + 2 * step)])).slice(0, 4);
    }
    if (/^-?\d+\.\d+$/.test(trimmed)) {
      const value = Number(trimmed);
      const decimals = (trimmed.split(".")[1] ?? "").length;
      const step = decimals >= 3 ? 0.001 : decimals === 2 ? 0.01 : 0.1;
      const format = (n: number) => n.toFixed(decimals);
      return Array.from(new Set([format(value), format(value - step), format(value + step), format(value + 2 * step)])).slice(0, 4);
    }
    return [trimmed, "1", "2", "3"].slice(0, 4);
  }

  const fallbackPrompt =
    typeof questionData?.prompt === "string" && questionData.prompt.trim().length > 0
      ? questionData.prompt
      : prompt || "Choose the best answer.";
  const fallbackAnswer =
    "answer" in questionData && questionData.answer !== undefined && questionData.answer !== null
      ? String(questionData.answer)
      : "Yes";

  if (questionData.kind === "multiple_choice") {
    const safeOptions = Array.isArray(questionData.options)
      ? questionData.options.filter(
          (option): option is string => typeof option === "string" && option.trim().length > 0
        )
      : [];
    const answerInOptions = safeOptions.includes(questionData.answer);
    if (safeOptions.length >= 2 && answerInOptions) {
      return questionData;
    }

    console.warn("Invalid MC Question:", {
      activityType: activity.activityType,
      questionData,
    });

    const repairedOptions = answerInOptions
      ? safeOptions
      : Array.from(new Set([questionData.answer, ...safeOptions].filter(Boolean)));

    return {
      ...questionData,
      prompt: fallbackPrompt,
      options:
        repairedOptions.length >= 2
          ? repairedOptions
          : promptAsksForNumericValue(fallbackPrompt)
          ? buildNumericFallbackOptions(fallbackAnswer)
          : /^(yes|no)$/i.test(fallbackAnswer)
          ? ["Yes", "No"]
          : [fallbackAnswer, "Not this option", "Check another rule"].slice(0, 3),
      answer:
        repairedOptions.length >= 2 && repairedOptions.includes(questionData.answer)
          ? questionData.answer
          : fallbackAnswer,
    };
  }

  console.warn("Invalid MC Question:", {
    activityType: activity.activityType,
    questionData,
  });

  return {
    kind: "multiple_choice",
    prompt: fallbackPrompt,
    options: promptAsksForNumericValue(fallbackPrompt)
      ? buildNumericFallbackOptions(fallbackAnswer)
      : /^(yes|no)$/i.test(fallbackAnswer)
      ? ["Yes", "No"]
      : [fallbackAnswer, "Not this option", "Check another rule"].slice(0, 3),
    answer: fallbackAnswer,
    helper: "Choose the best answer.",
  };
}

function matchesActivity(activityType: LessonActivity["activityType"], questionKind: Year2QuestionData["kind"]) {
  if (activityType === "multiple_choice" || activityType === "typed_response") {
    return activityType === questionKind;
  }

  return activityType === questionKind;
}

function getSafeQuestion(
  activity: LessonActivity,
  questionData: Year2QuestionData,
  prompt: string
) {
  void prompt;
  if (matchesActivity(activity.activityType, questionData.kind)) {
    return questionData;
  }

  logFallback(activity, questionData);
  return questionData;
}

function renderNestedActivity({
  activityType,
  questionData,
  prompt,
  onCorrect,
  onWrong,
  renderMode,
}: {
  activityType: LessonActivity["activityType"];
  questionData: Year2QuestionData;
  prompt: string;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string, step?: WrongStep) => void;
  renderMode?: "lesson" | "quiz";
}) {
  return (
    <LessonRenderer
      activity={{ activityType, weight: 1, config: {} }}
      prompt={prompt}
      questionData={questionData}
      onCorrect={onCorrect}
      onWrong={onWrong}
      renderMode={renderMode}
    />
  );
}

function LessonRendererInner({
  initialResponse,
  answerLocked,
  activity,
  prompt,
  questionData,
  onCorrect,
  onWrong,
  renderMode = "lesson",
  realmId,
  outlineFractionBoxes,
  sideBySide = false,
}: LessonRendererProps) {
  const safeQuestion = isLessonQuestionSafe(activity, questionData)
    ? questionData
    : null;

  switch (activity.activityType) {
    case "place_value_builder": {
      const resolvedQuestion = safeQuestion ? getSafeQuestion(activity, safeQuestion, prompt) : null;
      if (!resolvedQuestion || resolvedQuestion.kind !== "place_value_builder") {
        return <RecoveryCard message="Place value question failed to load." onRecover={onWrong} />;
      }
      return (
        <PlaceValueBuilder
          questionData={resolvedQuestion as PlaceValueBuilderQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "number_order": {
      const resolvedQuestion = safeQuestion ? getSafeQuestion(activity, safeQuestion, prompt) : null;
      if (!resolvedQuestion || resolvedQuestion.kind !== "number_order") {
        return <RecoveryCard message="Number order question failed to load." onRecover={onWrong} />;
      }
      return (
        <NumberOrder
          questionData={resolvedQuestion as NumberOrderQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
          renderMode={renderMode}
        />
      );
    }
    case "partition_expand": {
      const resolvedQuestion = safeQuestion ? getSafeQuestion(activity, safeQuestion, prompt) : null;
      if (!resolvedQuestion || resolvedQuestion.kind !== "partition_expand") {
        return <RecoveryCard message="Partition question failed to load." onRecover={onWrong} />;
      }
      return (
        <PartitionExpand
          questionData={resolvedQuestion as PartitionExpandQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "number_line": {
      const resolvedQuestion = safeQuestion ? getSafeQuestion(activity, safeQuestion, prompt) : null;
      if (!resolvedQuestion || resolvedQuestion.kind !== "number_line") {
        return <RecoveryCard message="Number line question failed to load." onRecover={onWrong} />;
      }
      return (
        <NumberLineActivity
          questionData={resolvedQuestion as NumberLineQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "area_model_select": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "area_model_select") {
        return <RecoveryCard message="Area model question failed to load." onRecover={onWrong} />;
      }
      return (
        <AreaModelSelect
          questionData={safeQuestion as AreaModelSelectQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "set_model_select": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "set_model_select") {
        return <RecoveryCard message="Set model question failed to load." onRecover={onWrong} />;
      }
      return (
        <SetModelSelect
          questionData={safeQuestion as SetModelSelectQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "build_the_whole": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "build_the_whole") {
        return <RecoveryCard message="Build the whole question failed to load." onRecover={onWrong} />;
      }
      return (
        <BuildTheWhole
          questionData={safeQuestion as BuildTheWholeQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "number_line_place": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "number_line_place") {
        return <RecoveryCard message="Fraction number line question failed to load." onRecover={onWrong} />;
      }
      return (
        <NumberLinePlace
          questionData={safeQuestion as NumberLinePlaceQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
          renderMode={renderMode}
        />
      );
    }
    case "fraction_compare": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "fraction_compare") {
        return <RecoveryCard message="Fraction comparison question failed to load." onRecover={onWrong} />;
      }
      return (
        <FractionCompare
          questionData={safeQuestion as FractionCompareQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "equivalent_fraction_match": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "equivalent_fraction_match") {
        return <RecoveryCard message="Equivalent fraction match failed to load." onRecover={onWrong} />;
      }
      return (
        <EquivalentFractionBar
          questionData={safeQuestion as EquivalentFractionMatchQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "fraction_decimal_percent_match": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "fraction_decimal_percent_match") {
        return <RecoveryCard message="Fraction, decimal and percentage match failed to load." onRecover={onWrong} />;
      }
      return (
        <FractionDecimalPercentMatch
          questionData={safeQuestion as FractionDecimalPercentMatchQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "benchmark_sort": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "benchmark_sort") {
        return <RecoveryCard message="Benchmark sort question failed to load." onRecover={onWrong} />;
      }
      return (
        <BenchmarkSort
          questionData={safeQuestion as BenchmarkSortQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "equivalent_fraction_build": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "equivalent_fraction_build") {
        return <RecoveryCard message="Equivalent fraction build failed to load." onRecover={onWrong} />;
      }
      return (
        <EquivalentFractionBar
          questionData={safeQuestion as EquivalentFractionBuildQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "equivalent_fraction_yes_no": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "equivalent_fraction_yes_no") {
        return <RecoveryCard message="Equivalent fraction yes/no failed to load." onRecover={onWrong} />;
      }
      return (
        <EquivalentFractionBar
          questionData={safeQuestion as EquivalentFractionYesNoQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
          hideHint={renderMode === "quiz"}
        />
      );
    }
    case "addition_strategy": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "addition_strategy") {
        return <RecoveryCard message="Addition strategy question failed to load." onRecover={onWrong} />;
      }
      return (
        <AdditionStrategy
          questionData={safeQuestion as AdditionStrategyQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "equal_groups": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "equal_groups") {
        return <RecoveryCard message="Equal groups question failed to load." onRecover={onWrong} />;
      }
      return (
        <EqualGroups
          questionData={safeQuestion as EqualGroupsQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "arrays": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "arrays") {
        return <RecoveryCard message="Array question failed to load." onRecover={onWrong} />;
      }
      return (
        <Arrays
          questionData={safeQuestion as ArraysQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "division_groups": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "division_groups") {
        return <RecoveryCard message="Division groups question failed to load." onRecover={onWrong} />;
      }
      if ((safeQuestion as DivisionGroupsQuestion).handsOn) {
        return <DivisionDragTask questionData={safeQuestion as DivisionGroupsQuestion} onCorrect={onCorrect} onWrong={onWrong} />;
      }
      return (
        <DivisionGroups
          questionData={safeQuestion as DivisionGroupsQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "mixed_word_problem": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "mixed_word_problem") {
        return <RecoveryCard message="Mixed word problem failed to load." onRecover={onWrong} />;
      }
      const wordProblem = safeQuestion as MixedWordProblemQuestion;
      if (wordProblem.countUp) {
        return <CountUpChange prompt={wordProblem.prompt} answer={wordProblem.answer} countUp={wordProblem.countUp} onCorrect={onCorrect} onWrong={onWrong} />;
      }
      return (
        <MixedWordProblem
          questionData={wordProblem}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "review_quiz": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "review_quiz") {
        return <RecoveryCard message="Review quiz failed to load." onRecover={onWrong} />;
      }
        return renderNestedActivity({
          activityType: safeQuestion.activityType,
          questionData: safeQuestion.question,
          prompt,
          onCorrect,
          onWrong,
          renderMode,
        });
    }
    case "subtraction_strategy": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "subtraction_strategy") {
        return <RecoveryCard message="Subtraction strategy question failed to load." onRecover={onWrong} />;
      }
      return (
        <SubtractionStrategy
          questionData={safeQuestion as SubtractionStrategyQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "fact_family": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "fact_family") {
        return <RecoveryCard message="Fact family question failed to load." onRecover={onWrong} />;
      }
      const ffQuestion = safeQuestion as FactFamilyQuestion;
      if (ffQuestion.mode === "write_sentences") {
        return (
          <FactFamilyWrite
            questionData={ffQuestion}
            onCorrect={onCorrect}
            onWrong={onWrong}
          />
        );
      }
      return (
        <FactFamily
          questionData={ffQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    case "odd_even_sort": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "odd_even_sort") {
        return <RecoveryCard message="Odd and even question failed to load." onRecover={onWrong} />;
      }
      return (
        <OddEvenSort
          questionData={safeQuestion as OddEvenSortQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
          sideBySide={sideBySide}
        />
      );
    }
    case "skip_count": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "skip_count") {
        return <RecoveryCard message="Skip count question failed to load." onRecover={onWrong} />;
      }
      return (
        <SkipCount
          questionData={safeQuestion as SkipCountQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
          sideBySide={sideBySide}
        />
      );
    }
    case "multiple_choice": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (canRenderByGeneratedKind(activity) && safeQuestion.kind === "typed_response") {
        return (
          <TypedResponseActivity
            questionData={safeQuestion as TypedResponseQuestion}
            onCorrect={onCorrect}
            onWrong={onWrong}
            renderMode={renderMode}
            realmId={realmId}
            outlineFractionBoxes={outlineFractionBoxes}
          />
        );
      }
      return (
        <MultipleChoiceActivity
          initialResponse={initialResponse}
          answerLocked={answerLocked}
          questionData={toSafeMultipleChoiceQuestion(activity, safeQuestion, prompt)}
          onCorrect={onCorrect}
          onWrong={onWrong}
          renderMode={renderMode}
          realmId={realmId}
        />
      );
    }
    case "typed_response": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (canRenderByGeneratedKind(activity) && safeQuestion.kind === "multiple_choice") {
        return (
          <MultipleChoiceActivity
          initialResponse={initialResponse}
          answerLocked={answerLocked}
            questionData={toSafeMultipleChoiceQuestion(activity, safeQuestion, prompt)}
            onCorrect={onCorrect}
            onWrong={onWrong}
            renderMode={renderMode}
            realmId={realmId}
          />
        );
      }
      if (safeQuestion.kind !== "typed_response") {
        return <RecoveryCard message="Typed response question failed to load." onRecover={onWrong} />;
      }
      return (
        <TypedResponseActivity
          questionData={safeQuestion as TypedResponseQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
          renderMode={renderMode}
          realmId={realmId}
          outlineFractionBoxes={outlineFractionBoxes}
        />
      );
    }
    case "speed_round": {
      const safeQuestion = getSafeQuestion(activity, questionData, prompt);
      if (safeQuestion.kind !== "speed_round") {
        return <RecoveryCard message="Speed round failed to load." onRecover={onWrong} />;
      }
      return (
        <SpeedRound
          questionData={safeQuestion as SpeedRoundQuestion}
          onCorrect={onCorrect}
          onWrong={onWrong}
        />
      );
    }
    default:
      return <RecoveryCard message="This activity is not available yet." onRecover={onWrong} />;
  }
}

export function LessonRenderer(props: LessonRendererProps) {
  const questionText = typeof props.questionData.prompt === "string" && props.questionData.prompt.trim()
    ? props.questionData.prompt
    : props.prompt;

  return (
    <QuestionReadAloudBoundary
      text={questionText}
      speechKey={`lesson-question-${props.activity.activityType}`}
    >
      <LessonRendererInner {...props} />
    </QuestionReadAloudBoundary>
  );
}
