"use client";

import Space8Visual from '@/components/lesson/level8/SpaceVisual';
import Number8Visual from '@/components/lesson/level8/NumberVisual';
import { moneyShowsCents, prefixedOption } from '@/lib/money-pieces';
import Algebra8Visual from '@/components/lesson/level8/AlgebraVisual';
import Chance8Visual from '@/components/lesson/level8/ChanceVisual';
import Number7RatioVisual from './Number7RatioVisual';
import {number7RatioVisual} from '@/lib/number7-ratio-visual';
import {number7Picture,number7QuizPicture} from '@/data/activities/year7Number/pictures';
import Number7Picture from '@/components/lesson/level7/Number7Picture';
import Number7ContextArt, { Number7AreaModel } from './Number7ContextArt';
import PaintTinsVisual from './PaintTinsVisual';
import Level7AnswerInput from './Level7AnswerInput';
import Year8MeasurementAssessmentVisual from '@/components/assessment/Year8MeasurementAssessmentVisual';
import {level7Answer} from '@/lib/level7-answer';
import { useEffect, useState, type ReactNode } from "react";
import type { MultipleChoiceQuestion } from "@/data/activities/year2/lessonEngine";
import Cave7Visual from "@/components/lesson/cave7/Cave7Visual";
import { level7Shown } from "@/lib/level7-text";
import Space7LessonVisual from "@/components/starpath/Space7LessonVisual";
import Year7MeasurementAssessmentVisual from "@/components/assessment/Year7MeasurementAssessmentVisual";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import PlaceValueMABVisual from "@/components/activities/PlaceValueMABVisual";
import DecimalModelVisual from "@/components/activities/DecimalModelVisual";
import DecimalShiftVisual from "@/components/activities/DecimalShiftVisual";
import FractionContextVisual from "@/components/activities/FractionContextVisual";
import FractionNumberLineVisual from "@/components/activities/FractionNumberLineVisual";
import IntegerContextVisual from "@/components/activities/IntegerContextVisual";
import IntegerNumberLineVisual from "@/components/activities/IntegerNumberLineVisual";
import MoneyContextVisual from "@/components/activities/MoneyContextVisual";
import ArrayVisual from "@/components/activities/ArrayVisual";
import RuleBoxVisual from "@/components/activities/RuleBoxVisual";
import DiscountVisual from "@/components/activities/DiscountVisual";
import BestBuyCardComparisonVisual from "@/components/activities/BestBuyCardComparisonVisual";
import PatternSequenceStripVisual from "@/components/activities/PatternSequenceStripVisual";
import GrowingPatternVisual from "@/components/activities/GrowingPatternVisual";
import ErrorPatternVisual from "@/components/activities/ErrorPatternVisual";
import FunctionMachineCardVisual from "@/components/activities/FunctionMachineCardVisual";
import InputOutputTableVisual from "@/components/activities/InputOutputTableVisual";
import MissingRuleMachineVisual from "@/components/activities/MissingRuleMachineVisual";
import ReverseMachineCardVisual from "@/components/activities/ReverseMachineCardVisual";
import RuleMatchCardsVisual from "@/components/activities/RuleMatchCardsVisual";
import ExplainCardVisual from "@/components/activities/ExplainCardVisual";
import MissingTableValueCardVisual from "@/components/activities/MissingTableValueCardVisual";
import OrderedPairBuilderVisual from "@/components/activities/OrderedPairBuilderVisual";
import TableToPairCardsVisual from "@/components/activities/TableToPairCardsVisual";
import MiniCoordinatePreviewVisual from "@/components/activities/MiniCoordinatePreviewVisual";
import CartesianGridVisual from "@/components/activities/CartesianGridVisual";
import ExpressionFlowVisual from "@/components/activities/ExpressionFlowVisual";
import DecisionPathCardVisual from "@/components/activities/DecisionPathCardVisual";
import FactorPairTreeVisual from "@/components/activities/FactorPairTreeVisual";
import {
  BalanceEquationCardVisual,
  BracketEquationCardVisual,
  CheckBySubstitutionCardVisual,
  InverseStepCardVisual,
  UnknownTileEquationVisual,
} from "@/components/activities/EquationVisualCards";
import RuleBuilderCardVisual from "@/components/activities/RuleBuilderCardVisual";
import TermPositionCardVisual from "@/components/activities/TermPositionCardVisual";
import TermPredictorCardVisual from "@/components/activities/TermPredictorCardVisual";
import ReversePatternCardVisual from "@/components/activities/ReversePatternCardVisual";
import { FractionText, MathFormattedText } from "@/components/FractionText";
import { getRealmTheme } from "@/lib/useRealmTheme";
import { hasRequiredRelationshipVisual } from "@/lib/relationship-visual";
import { getPatternQuestionReadAloudText } from "@/lib/pattern-question-read-aloud";

function FractionBar({
  numerator,
  denominator,
  tone = "emerald",
}: {
  numerator: number;
  denominator: number;
  tone?: "emerald" | "amber" | "slate";
}) {
  const fill =
    tone === "amber" ? "bg-amber-300" : tone === "slate" ? "bg-slate-300" : "bg-emerald-400";
  return (
    <div className="w-full">
      <div
        className="grid overflow-hidden rounded-xl border-2 border-slate-300 bg-slate-100 p-1"
        style={{ gridTemplateColumns: `repeat(${denominator}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: denominator }).map((_, index) => (
          <div
            key={index}
            className={[
              "h-9 rounded-[4px]",
              index < numerator ? fill : "bg-white",
            ].join(" ")}
          />
        ))}
      </div>
    </div>
  );
}

function SameDenominatorOperationVisual({
  visual,
}: {
  visual: Extract<NonNullable<MultipleChoiceQuestion["visual"]>, { type: "same_denominator_operation" }>;
}) {
  const hasConversion =
    typeof visual.originalNumeratorA === "number" &&
    typeof visual.originalDenominatorA === "number" &&
    typeof visual.originalNumeratorB === "number" &&
    typeof visual.originalDenominatorB === "number";
  const leftLabel = hasConversion
    ? `${visual.originalNumeratorA}/${visual.originalDenominatorA}`
    : `${visual.numeratorA}/${visual.denominator}`;
  const rightLabel = hasConversion
    ? `${visual.originalNumeratorB}/${visual.originalDenominatorB}`
    : `${visual.numeratorB}/${visual.denominator}`;

  return (
    <div className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
      <div className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">
        {hasConversion ? "Make the Pieces Match" : "Matching Fraction Pieces"}
      </div>
      {hasConversion ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-3 text-lg font-black text-slate-900 shadow-sm">
          <FractionText value={leftLabel} size="sm" />
          <span className="text-emerald-700">{visual.operation}</span>
          <FractionText value={rightLabel} size="sm" />
          <span className="text-slate-400">→</span>
          <MathFormattedText text={visual.conversionLabel ?? ""} />
        </div>
      ) : null}
      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:items-center">
        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <div className="mb-2 text-center text-lg font-black text-slate-900">
            <FractionText value={`${visual.numeratorA}/${visual.denominator}`} size="sm" />
          </div>
          <FractionBar numerator={visual.numeratorA} denominator={visual.denominator} />
        </div>
        <div className="text-center text-2xl font-black text-emerald-700">{visual.operation}</div>
        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <div className="mb-2 text-center text-lg font-black text-slate-900">
            <FractionText value={`${visual.numeratorB}/${visual.denominator}`} size="sm" />
          </div>
          <FractionBar
            numerator={visual.numeratorB}
            denominator={visual.denominator}
            tone={visual.operation === "+" ? "emerald" : "amber"}
          />
        </div>
        <div className="text-center text-2xl font-black text-emerald-700">=</div>
        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <div className="mb-2 text-center text-lg font-black text-slate-900">Result</div>
          <FractionBar numerator={visual.resultNumerator} denominator={visual.denominator} />
        </div>
      </div>
    </div>
  );
}

// Diagram on the left, answer on the right when the card is wide enough, so students don't scroll
// between the measurements and the answer box. Stacks on smaller screens.
function VisualAnswerLayout({visual,children,even=false,besideWhenNarrow=false}:{visual?:ReactNode;children:ReactNode;/** Level 7 weekly quiz sentence choices: half the card each, so a choice wraps to one or two lines, not three. */even?:boolean;/** Level 8 graphs: the answer stays beside the graph when the feedback panel narrows the card, so it stays on an iPad screen. */besideWhenNarrow?:boolean}){
  if(!visual)return <>{children}</>;
  // Container query, not viewport: the card narrows when the feedback panel opens beside it.
  return <div className="@container mt-4"><div data-visual-answer-layout className={`grid items-start gap-5 ${besideWhenNarrow?"@md:grid-cols-[minmax(0,2fr)_minmax(160px,1fr)] ":""}${even?"@2xl:grid-cols-[minmax(0,1fr)_minmax(232px,1fr)]":"@2xl:grid-cols-[minmax(0,2fr)_minmax(232px,1fr)]"}`}>
    <div className="min-w-0 [&>*:first-child]:mt-0">{visual}</div>
    {/* Beside a graph in a narrow card, the answer box's read-aloud button wraps under its line instead of poking out. */}
    <div className={`min-w-0 [&>*:first-child]:mt-0${besideWhenNarrow?" [&_form>div:first-child]:flex-wrap":""}`}>{children}</div>
  </div></div>;
}

/**
 * Level 7 headings and choices write negative numbers with a true minus sign (P(−4, −1), not P(-4, -1)), and Measurelands
 * keeps a number with its unit ("13 m" never wraps to "13 / m").
 */
function level7Heading(question: MultipleChoiceQuestion, text: string) {
  const id = "lessonId" in question ? String(question.lessonId) : "";
  if (!/^y7-/.test(id)) return text;
  const signed = level7Shown(id, text);
  return /^y7-measurement-/.test(id) ? signed.replace(/(\d) (?=(?:cm|mm|km|kg|mL|m|g|L)(?:[²³]|\b))/g, "$1\u00a0") : signed;
}

export default function MultipleChoiceActivity({
  questionData,
  onCorrect,
  onWrong,
  renderMode = "lesson",
  realmId,
  assessmentMode = false,
  initialResponse,
  answerLocked=false,
}: {
  questionData: MultipleChoiceQuestion;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
  renderMode?: "lesson" | "quiz";
  realmId?: string;
  assessmentMode?: boolean;
  initialResponse?: string;
  answerLocked?: boolean;
}) {
  const isNumber7Question = "lessonId" in questionData && typeof questionData.lessonId === "string" && /^y7-w\d+-l[1-3]$/.test(questionData.lessonId);
  const isCoreHunt = renderMode === "lesson" && (isNumber7Question || ("lessonId" in questionData && /^y7-(measurement|space|pattern|statistics|chance)-/.test(String(questionData.lessonId))));
  const isMeasurement = realmId === "measurement";
  const isPattern = realmId === "pattern";
  // Money questions set a prefix such as "$" on their numeric options.
  const optionPrefix = (questionData as { optionPrefix?: string }).optionPrefix ?? "";
  const optionCents = moneyShowsCents(questionData.prompt, questionData.options ?? []);
  const isSpace = realmId === "space";
  const ratioVisual=number7RatioVisual(questionData as MultipleChoiceQuestion & {lessonId?:string});
  // Level 7 Number pictures are drawn from the question's own numbers and sit beside the answer.
  // Weekly quizzes leave out the Week 1–3 teaching pictures (area model, factor tree, place-value chart): quizzes give no help.
  const number7Pic=isNumber7Question&&!ratioVisual&&!questionData.visual&&!questionData.paintContext?(renderMode==='quiz'?number7QuizPicture:number7Picture)(questionData.prompt):undefined;
  const answerSpec=level7Answer(questionData as MultipleChoiceQuestion & {lessonId?:string});
  const questionReadAloudText = answerSpec?.prompt ?? (isPattern
    ? getPatternQuestionReadAloudText(questionData, { includeSupport: !assessmentMode })
    : questionData.prompt);
  const theme = getRealmTheme(realmId);
  const isLevel7Question = "lessonId" in questionData && /^y7-/.test(String(questionData.lessonId));
  // A Level 7 Number weekly quiz's number line sits beside the answer boxes, so Next stays on an iPad screen.
  const numberLineBeside = questionData.visual?.type === "fraction_number_line" && (Boolean(questionData.visual.besideChoices) || (isNumber7Question && renderMode === "quiz"));
  const isNewCaveQuestion = "lessonId" in questionData && /^y7-(pattern|statistics|chance)-/.test(String(questionData.lessonId));
  const [picked, setPicked] = useState<string | null>(null);
  // Quiz answers are not marked on the spot, so say clearly when a typed answer has been saved.
  const [quizRecorded, setQuizRecorded] = useState(Boolean(initialResponse));
  const [selected, setSelected] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackTone, setFeedbackTone] = useState<"correct" | "partial" | "wrong" | null>(null);

  const constructed=level7Answer(questionData as MultipleChoiceQuestion & {lessonId?:string});
  // Level 5 remainder arrays (the only arrays with a short last row) sit beside the choices, so a tall
  // array never pushes the last choice off the screen.
  const remainderArray=questionData.visual?.type==="array"&&(questionData.visual.leftOver??0)>0;
  const isMultiSelect =
    Array.isArray(questionData.correctAnswers) && questionData.correctAnswers.length > 0;
  const longestOptionLength = questionData.options.reduce(
    (longest, option) => Math.max(longest, option.length),
    0,
  );
  // Level 7 weekly quiz choices written as sentences: half the card beside a picture, at the compact size.
  const level7QuizSentences = isLevel7Question && renderMode === "quiz" && !constructed && longestOptionLength >= 36;
  // A Level 7 Number weekly quiz's typed answer beside its picture (Week 8's jugs, Week 11's receipts): the answer takes half the
  // card, so its instructions and maths keys each fit one line, the picture is capped at 208 px (not 260) and the answer box is
  // spaced tighter, so a two-line question keeps Next on an iPad screen (it was at 799-841 and 791-833).
  const level7QuizTypedBesidePicture = renderMode === "quiz" && !!constructed && !!number7Pic;
  const compactPatternOptions =
    isPattern &&
    !questionData.cave7Visual &&
    !questionData.algebra8Visual &&
    !isMultiSelect &&
    questionData.options.length >= 2 &&
    questionData.options.length <= 4 &&
    longestOptionLength <= 44;
  // Level 4 Week 1 Lesson 2's hundredths square: its four short decimals sit two by two, so all of them
  // stay on an iPad screen under the square (NN4-24).
  const squareGrid = questionData.visual?.type === "decimal_model" && questionData.visual.model === "hundredths_grid" && Boolean(questionData.visual.square);
  const compactOptionColumns = squareGrid ? "grid-cols-2" : compactPatternOptions
    ? questionData.options.length === 2
      ? "md:grid-cols-2"
      : questionData.options.length === 3
        ? "lg:grid-cols-3"
        : "md:grid-cols-2 xl:grid-cols-4"
    : "";
  // Level 6 weekly quiz: short integer answers under a number line sit in one row, so Next stays on an iPad screen.
  const integerLineQuizColumns =
    renderMode === "quiz" && questionData.visual?.type === "integer_number_line" && !isMultiSelect && longestOptionLength <= 8
      ? questionData.options.length === 4 ? "grid-cols-4" : questionData.options.length === 3 ? "grid-cols-3" : questionData.options.length === 2 ? "grid-cols-2" : ""
      : "";
  // Level 7–8 generated questions are written to stand alone; the younger-level rule
  // ("pattern", "quadrant", "new coordinates" need a pattern/grid visual) misfires on
  // a quarter-circle "quadrant" or a car-park bay.
  const isUpperGenerated = "lessonId" in questionData && /^y[78]-/.test(String(questionData.lessonId));
  const missingRelationshipVisual = !isUpperGenerated && !questionData.cave7Visual && !questionData.spaceVisual && !questionData.space8Visual && !questionData.measurement8Visual && !questionData.number8Visual && !questionData.algebra8Visual && !questionData.chance8Visual && !hasRequiredRelationshipVisual(
    questionData.prompt,
    questionData.visual?.type,
    "multiple_choice",
  );

  useEffect(() => {
    if (missingRelationshipVisual && process.env.NODE_ENV !== "production") {
      console.warn("[MultipleChoiceActivity] Missing relationship visual context", {
        prompt: questionData.prompt,
        answer: questionData.answer,
        visualType: questionData.visual?.type,
      });
    }
  }, [missingRelationshipVisual, questionData.answer, questionData.prompt, questionData.visual?.type]);

  if (missingRelationshipVisual) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 shadow-sm">
        <div className="text-xs font-mono font-bold uppercase tracking-[0.22em] text-amber-700/90">
          Question Unavailable
        </div>
        <p className="mt-3 text-lg font-bold text-slate-900">
          This question is missing its equation, rule, pattern, or coordinate visual.
        </p>
        <p className="mt-2 text-sm text-slate-600">Refresh the lesson or load the next question.</p>
      </div>
    );
  }

  function choose(option: string) {
    if (renderMode === "lesson" && submitted) return;
    if (isMultiSelect) {
      if (submitted) return;
      setSelected((current) =>
        current.includes(option) ? current.filter((item) => item !== option) : [...current, option]
      );
      return;
    }
    setPicked(option);
    if (renderMode === "lesson") setSubmitted(true);
    if (option === questionData.answer) onCorrect?.(option);
    else onWrong?.(option);
  }

  function submitMultiSelect() {
    if (!isMultiSelect || submitted) return;
    const correctAnswers = new Set(questionData.correctAnswers ?? []);
    const hasIncorrect = selected.some((option) => !correctAnswers.has(option));
    const selectedCorrectCount = selected.filter((option) => correctAnswers.has(option)).length;
    const allCorrectSelected =
      selected.length === correctAnswers.size && selected.every((option) => correctAnswers.has(option));

    setSubmitted(true);

    if (allCorrectSelected) {
      setFeedback(
        questionData.allCorrectFeedback ??
          "Great thinking. You found all the answers that make sense."
      );
      setFeedbackTone("correct");
      onCorrect?.(selected.join(", "));
      return;
    }

    if (!hasIncorrect && selectedCorrectCount > 0) {
      setFeedback(
        questionData.partialFeedback ??
          "Partly right. You found one correct answer, but there is another one too."
      );
      setFeedbackTone("partial");
      onWrong?.(selected.join(", "));
      return;
    }

    setFeedback(
      questionData.incorrectFeedback ?? "That selection does not match the question."
    );
    setFeedbackTone("wrong");
    onWrong?.(selected.join(", "));
  }

  return (
    <div
      data-lesson-multiple-choice
      className="rounded-3xl border p-6 shadow-[0_1px_2px_rgba(2,23,22,0.04),0_8px_24px_rgba(2,23,22,0.05)]"
      style={
        isMeasurement
          ? {
              borderColor: "rgba(184,137,58,0.28)",
              background: "linear-gradient(180deg, #fff9ee 0%, #fdf6e8 100%)",
            }
          : isPattern
            ? {
                borderColor: "rgba(124,58,237,0.24)",
                background: "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(236,253,245,0.74) 100%)",
              }
          : undefined
      }
    >
      {questionData.visual?.type === "shopping_list" ||
      questionData.visual?.type === "australian_money" ||
      questionData.visual?.type === "receipt" ? (
        <MoneyContextVisual visual={questionData.visual} />
      ) : null}
      <div style={isNewCaveQuestion?{color:theme.ctaFrom}:undefined} className={`inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.22em] ${isMeasurement ? "text-[#7c5a20]" : (isPattern || isSpace) ? "text-violet-700" : "text-teal-700/90"}`}>
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ background: theme.ctaTo, boxShadow: `0 0 6px ${theme.ctaFrom}` }}
        />
        {isCoreHunt ? "Core challenge" : constructed ? "Your answer" : "Multiple Choice"}
      </div>
      <div data-number7-question-heading={isNumber7Question || undefined} className="flex items-start gap-2.5 mt-2">
        {isNumber7Question && !ratioVisual && !number7Pic && !questionData.visual && !questionData.paintContext && <Number7ContextArt prompt={questionData.prompt}/>}

        <h2 className="min-w-0 flex-1 text-[1.65rem] md:text-[1.85rem] font-bold text-slate-900 leading-[1.15] tracking-[-0.02em]">
          <MathFormattedText text={level7Heading(questionData, answerSpec?.prompt??questionData.prompt)} />
        </h2>
        <div className="mt-1.5">
          <ReadAloudBtn text={questionReadAloudText} label={isPattern ? "Read all" : undefined} />
        </div>
      </div>
      {renderMode === "lesson" && questionData.helper && !constructed ? (
        <p className="mt-2 text-[15px] text-slate-500 leading-relaxed">
          <MathFormattedText text={questionData.helper} />
        </p>
      ) : null}
      {isMultiSelect && questionData.instruction ? (
        <p className={`mt-2 text-sm font-bold ${isMeasurement ? "text-[#7c5a20]" : (isPattern || isSpace) ? "text-violet-700" : "text-emerald-700"}`}>
          <MathFormattedText text={questionData.instruction} />
        </p>
      ) : null}
      {questionData.visual?.type === "mab" ? (
        <PlaceValueMABVisual questionData={questionData.visual} title="MAB model" />
      ) : null}
      {questionData.visual?.type === "decimal_model" ? (
        <DecimalModelVisual visual={questionData.visual} title="Decimal model" />
      ) : null}
      {questionData.visual?.type === "decimal_shift" ? (
        <DecimalShiftVisual visual={questionData.visual} />
      ) : null}
      {isNumber7Question && renderMode !== "quiz" && <Number7AreaModel prompt={questionData.prompt}/>}
      {/* The ratio picture (crystals, or a bar of equal parts with the total) models the method, so a weekly quiz
          does not show it (LATER-029); a lesson does. */}
      {ratioVisual && renderMode !== "quiz" && <Number7RatioVisual model={ratioVisual}/>}
      {questionData.paintContext && <PaintTinsVisual {...questionData.paintContext} />}
      {/* A Level 6 comparison line (besideChoices), and a Level 7 Number quiz line or ratio picture, sit beside the answer instead (VisualAnswerLayout below). */}
      {questionData.visual?.type === "fraction_number_line" && !numberLineBeside ? (
        <div data-core-number-line={isCoreHunt || undefined}>
          {isNumber7Question && "diagramSpeech" in questionData && typeof questionData.diagramSpeech === "string" && <div className="mt-4 flex justify-end"><ReadAloudBtn text={questionData.diagramSpeech} label="Read diagram" /></div>}
          <FractionNumberLineVisual visual={questionData.visual} />
        </div>
      ) : null}
      {questionData.visual?.type === "fraction_context" ? (
        <FractionContextVisual visual={questionData.visual} />
      ) : null}
      {/* A Level 6 integer context sits beside its choices (VisualAnswerLayout below), so they fit an iPad screen. */}
      {questionData.visual?.type === "integer_number_line" ? (
        <IntegerNumberLineVisual visual={questionData.visual} compact={renderMode === "quiz"} />
      ) : null}
      {questionData.visual?.type === "array" && !remainderArray ? (
        <ArrayVisual
          rows={questionData.visual.rows}
          cols={questionData.visual.columns}
          highlightedRows={questionData.visual.highlightedRows}
          rotatable={questionData.visual.rotatable}
          splitAfterColumns={questionData.visual.splitAfterColumns}
          leftOver={questionData.visual.leftOver}
          noHelp={questionData.visual.noHelp}
          hideCount={questionData.visual.hideCount}
          title={questionData.visual.title ?? "Grouped set model"}
        />
      ) : null}
      {questionData.visual?.type === "rule_box" ? (
        <RuleBoxVisual visual={questionData.visual} title="Step-by-step rule" />
      ) : null}
      {questionData.visual?.type === "same_denominator_operation" ? (
        <SameDenominatorOperationVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "discount_price_tag" ? (
        <DiscountVisual visual={questionData.visual} />
      ) : null}
      {/* Level 6 best-buy cards sit beside their choices too (VisualAnswerLayout below), so the choices stay on an iPad screen. */}
      {questionData.visual?.type === "pattern_sequence_strip" ? (
        <PatternSequenceStripVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "growing_pattern" ? (
        <GrowingPatternVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "error_pattern" ? (
        <ErrorPatternVisual visual={questionData.visual} revealIncorrect={picked !== null} />
      ) : null}
      {questionData.visual?.type === "function_machine_card" ? (
        <FunctionMachineCardVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "input_output_table" ? (
        <InputOutputTableVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "missing_rule_machine" ? (
        <MissingRuleMachineVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "reverse_machine_card" ? (
        <ReverseMachineCardVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "rule_match_cards" ? (
        <RuleMatchCardsVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "explain_card" ? (
        <ExplainCardVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "missing_table_value_card" ? (
        <MissingTableValueCardVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "ordered_pair_builder" ? (
        <OrderedPairBuilderVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "table_to_pair_cards" ? (
        <TableToPairCardsVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "mini_coordinate_preview" ? (
        <MiniCoordinatePreviewVisual visual={questionData.visual} />
      ) : null}
      {/* Level 6 coordinate grids also sit beside their choices (VisualAnswerLayout below). */}
      {questionData.visual?.type === "expression_flow" ? (
        <ExpressionFlowVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "factor_pair_tree" ? (
        <FactorPairTreeVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "balance_equation_card" ? (
        <BalanceEquationCardVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "inverse_step_card" ? (
        <InverseStepCardVisual visual={questionData.visual} showSupport={!assessmentMode} />
      ) : null}
      {questionData.visual?.type === "unknown_tile_equation" ? (
        <UnknownTileEquationVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "bracket_equation_card" ? (
        <BracketEquationCardVisual visual={questionData.visual} showSupport={!assessmentMode} />
      ) : null}
      {questionData.visual?.type === "check_substitution_card" ? (
        <CheckBySubstitutionCardVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "rule_builder_card" ? (
        <RuleBuilderCardVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "term_position_card" ? (
        <TermPositionCardVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "term_predictor_card" ? (
        <TermPredictorCardVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "reverse_pattern_card" ? (
        <ReversePatternCardVisual visual={questionData.visual} />
      ) : null}
      {questionData.visual?.type === "decision_path_card" ? (
        <DecisionPathCardVisual visual={questionData.visual} />
      ) : null}

      {/* In a weekly quiz a Number picture sits beside its choices too, so Next stays on an iPad screen. */}
      {number7Pic&&!constructed&&renderMode!=='quiz'&&<div className="mt-4"><Number7Picture picture={number7Pic}/></div>}
      {/* Level 7 weekly quizzes cap a Measurelands drawing or Number picture at 260 px tall, so Next stays on an iPad screen. */}
      <VisualAnswerLayout even={level7QuizSentences||level7QuizTypedBesidePicture} besideWhenNarrow={renderMode==='lesson'&&questionData.algebra8Visual?.kind==="graph"} visual={questionData.visual?.type === "fraction_number_line" && questionData.visual.besideChoices?<FractionNumberLineVisual visual={questionData.visual} />:questionData.visual?.type === "fraction_number_line" && numberLineBeside?<div>{isNumber7Question && "diagramSpeech" in questionData && typeof questionData.diagramSpeech === "string" && <div className="mb-2 flex justify-end"><ReadAloudBtn text={questionData.diagramSpeech} label="Read diagram" /></div>}<FractionNumberLineVisual visual={questionData.visual} /></div>:questionData.visual?.type === "integer_context"?<IntegerContextVisual visual={questionData.visual} compact={renderMode === "quiz"} />:questionData.visual?.type === "cartesian_grid"?<CartesianGridVisual visual={questionData.visual} />:questionData.visual?.type === "best_buy_card_comparison"?<BestBuyCardComparisonVisual visual={questionData.visual} revealUnitRates={picked !== null && renderMode !== "quiz"} />:number7Pic&&(constructed||renderMode==='quiz')?(renderMode==='quiz'?<div className={level7QuizTypedBesidePicture?"[&_svg]:!max-h-[208px]":"[&_svg]:!max-h-[260px]"}><Number7Picture picture={number7Pic}/></div>:<Number7Picture picture={number7Pic}/>):questionData.chance8Visual?<Chance8Visual visual={questionData.chance8Visual}/>:questionData.algebra8Visual?<Algebra8Visual visual={questionData.algebra8Visual}/>:questionData.number8Visual?<Number8Visual visual={questionData.number8Visual}/>:questionData.space8Visual?<Space8Visual visual={questionData.space8Visual}/>:questionData.measurement8Visual?<Year8MeasurementAssessmentVisual visual={questionData.measurement8Visual}/>:questionData.measurementVisual?(isLevel7Question&&renderMode==='quiz'?<div className="[&_svg]:!max-h-[260px]"><Year7MeasurementAssessmentVisual visual={questionData.measurementVisual}/></div>:<Year7MeasurementAssessmentVisual visual={questionData.measurementVisual}/>):questionData.cave7Visual?<Cave7Visual visual={questionData.cave7Visual} realm={realmId??"number"}/>:questionData.spaceVisual?<Space7LessonVisual visual={questionData.spaceVisual}/>:remainderArray&&questionData.visual?.type==="array"?<ArrayVisual rows={questionData.visual.rows} cols={questionData.visual.columns} leftOver={questionData.visual.leftOver} hideCount={questionData.visual.hideCount} compact={questionData.visual.rows > 5} title={questionData.visual.title ?? "Grouped set model"}/>:undefined}>
      {constructed?<><Level7AnswerInput key={questionData.prompt+questionData.answer} spec={constructed} compact={level7QuizTypedBesidePicture} initialValue={initialResponse} onEditing={renderMode==='quiz'?()=>{setQuizRecorded(false);onWrong?.('');}:undefined} realm={realmId} disabled={answerLocked||(renderMode==='lesson'&&submitted)} onAnswer={(correct,response)=>{setPicked(response);if(renderMode==='lesson')setSubmitted(true);else setQuizRecorded(true);if(correct)onCorrect?.(response);else onWrong?.(response);}} recorded={isLevel7Question&&renderMode==='quiz'&&quizRecorded?<p role="status" className="min-w-0 rounded-lg border-2 border-emerald-300 bg-emerald-50 px-3 py-1 text-lg font-bold leading-tight text-emerald-900">✓ Answer recorded.</p>:undefined}/>{!isLevel7Question&&renderMode==='quiz'&&quizRecorded&&<p role="status" className="mt-3 rounded-lg border-2 border-emerald-300 bg-emerald-50 px-4 py-2 font-bold text-emerald-900">✓ Answer recorded.</p>}</>:<div data-lesson-answer-options className={["mt-6 grid gap-2.5", (questionData.measurementVisual||questionData.cave7Visual||questionData.spaceVisual) && longestOptionLength <= 12 ? "grid-cols-2" : integerLineQuizColumns || compactOptionColumns].join(" ")}>
        {questionData.options.map((option, index) => {
          const isPicked = isMultiSelect
            ? selected.includes(option)
            : picked === option;
          return (
            <button
              key={`${option}-${index}`}
              type="button"
              onClick={() => choose(option)}
              style={isNewCaveQuestion&&!submitted?{borderColor:isPicked?theme.ctaFrom:theme.borderRing,background:isPicked?theme.surfaceTint:"white",outlineColor:theme.ctaFrom}:undefined}
              className={[
                "group relative w-full rounded-2xl border px-5 text-left font-extrabold tracking-tight transition-all duration-150",
                // Level 7 choices show a clear keyboard focus ring.
                isLevel7Question ? "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-slate-900" : "",
                // Level 7 weekly quiz sentence choices use the compact size too, so Next stays on an iPad screen.
                compactPatternOptions || level7QuizSentences
                  ? "min-h-[68px] py-3 text-lg md:text-xl"
                  : "py-4 text-xl md:text-[1.4rem]",
                "active:translate-y-[1px] active:shadow-none",
                renderMode === "lesson" && submitted && !isMultiSelect
                  ? option === questionData.answer
                    ? "border-emerald-400 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-300"
                    : isPicked
                    ? "border-red-400 bg-red-50 text-red-900 ring-1 ring-red-300"
                    : "border-slate-200 bg-white text-slate-500"
                : isNewCaveQuestion
                  ? "border-slate-300 bg-white text-slate-900 hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2"
                : isSpace
                  ? isPicked ? "border-violet-500 bg-violet-50 text-violet-950 ring-1 ring-violet-300" : "border-violet-200 bg-white text-slate-800 hover:border-violet-400 hover:bg-violet-50"
                : isMeasurement
                  ? isPicked
                    ? "border-amber-500/60 bg-amber-50 text-amber-900 shadow-[0_2px_0_rgba(180,83,9,0.2),inset_0_1px_0_rgba(255,255,255,0.8)] ring-1 ring-amber-400/40"
                    : "border-amber-800/25 bg-[#fdf6e8] text-slate-800 hover:-translate-y-[1px] hover:border-amber-600/40 hover:shadow-[0_4px_12px_rgba(180,83,9,0.1)]"
                  : isPattern
                    ? isPicked
                      ? "border-violet-400 bg-gradient-to-br from-emerald-50 to-violet-50 text-emerald-950 shadow-[0_2px_0_rgba(91,33,182,0.22),inset_0_1px_0_rgba(255,255,255,0.85)] ring-1 ring-violet-300/60"
                      : "border-emerald-900/20 bg-white text-slate-800 hover:-translate-y-[1px] hover:border-violet-300 hover:bg-emerald-50/40 hover:shadow-[0_4px_12px_rgba(91,33,182,0.1)]"
                  : isPicked
                    ? "border-teal-400 bg-gradient-to-br from-teal-50 to-emerald-50 text-teal-900 shadow-[0_2px_0_rgba(13,148,136,0.25),inset_0_1px_0_rgba(255,255,255,0.8)] ring-1 ring-teal-300/60"
                    : "border-slate-200 bg-white text-slate-800 hover:-translate-y-[1px] hover:border-teal-300 hover:bg-teal-50/30 hover:shadow-[0_4px_12px_rgba(13,148,136,0.08)]",
              ].join(" ")}
            >
              <span className="absolute right-3 top-3 z-10">
                <OptionReadAloudButton text={prefixedOption(option, optionPrefix, optionCents)} />
              </span>
              {/* Left accent bar */}
              <span
                aria-hidden
                style={isNewCaveQuestion?{background:theme.ctaGradientCss}:undefined}
                className={[
                  "absolute left-0 top-2 bottom-2 w-[3px] rounded-full transition-opacity",
                  isMeasurement
                    ? isPicked
                      ? "opacity-100 bg-gradient-to-b from-amber-400 to-amber-600"
                      : "opacity-0 group-hover:opacity-60 bg-amber-500"
                    : isPattern
                      ? isPicked
                        ? "bg-gradient-to-b from-emerald-400 to-violet-500 opacity-100"
                        : "bg-violet-400 opacity-0 group-hover:opacity-60"
                    : isPicked
                      ? "bg-gradient-to-b from-teal-400 to-emerald-500 opacity-100"
                      : "bg-teal-400 opacity-0 group-hover:opacity-60",
                ].join(" ")}
              />
              {isCoreHunt && <span data-core-answer-letter aria-hidden="true">{String.fromCharCode(65 + index)}</span>}
              <div className="pr-10">
                <MathFormattedText text={level7Heading(questionData, prefixedOption(option, optionPrefix, optionCents))} fractionSize="md" />
              </div>
            </button>
          );
        })}
      </div>}
      </VisualAnswerLayout>
      {isMultiSelect ? (
        <div className="mt-5">
          <button
            type="button"
            onClick={submitMultiSelect}
            disabled={selected.length === 0 || submitted}
            className={`rounded-2xl px-5 py-3 text-lg font-black text-white transition disabled:cursor-not-allowed disabled:bg-gray-300 ${isMeasurement ? "bg-[#8a6422] hover:bg-[#a2732e]" : (isPattern || isSpace) ? "bg-violet-700 hover:bg-violet-800" : "bg-teal-600 hover:bg-teal-700"}`}
          >
            Check answer
          </button>
        </div>
      ) : null}
      {isMultiSelect && submitted ? (
        <div
          className={[
            "mt-4 rounded-2xl border px-4 py-3 text-sm font-semibold",
            feedbackTone === "correct"
              ? isMeasurement
                ? "border-[#d6b86c] bg-[#fff7e5] text-[#5c3d0e]"
                : "border-emerald-200 bg-emerald-50 text-emerald-900"
              : feedbackTone === "partial"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-red-200 bg-red-50 text-red-900",
          ].join(" ")}
        >
          {feedback ? <p>{feedback}</p> : null}
          {selected.length > 0 && questionData.selectionFeedback ? (
            <div className="mt-2 grid gap-1">
              {selected
                .filter((option) => questionData.selectionFeedback?.[option])
                .map((option) => (
                  <p key={option}>
                    <MathFormattedText text={questionData.selectionFeedback?.[option] ?? ""} />
                  </p>
                ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
