"use client";

import { isNativeLessonIntro } from "@/data/lesson-guides/lower-level";
import { memo, useEffect, useRef, type ReactNode } from "react";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { PatternPeaksQuestionCard } from "@/components/pattern-peaks/PatternPeaksQuestionCard";
import { level1Speech } from "@/lib/level1-answer";
import QuestionReadAloudBoundary from "@/components/QuestionReadAloudBoundary";
import MatchThePair from "@/components/MatchThePair";
import CountObjects from "@/components/CountObjects";
import FillTheJar from "@/components/FillTheJar";
import CountAndCircle from "@/components/CountAndCircle";
import TypeTheNumber from "@/components/TypeTheNumber";
import NumberLadder from "@/components/NumberLadder";
import NumberLineTap from "@/components/NumberLineTap";
import NumberLineJump from "@/components/NumberLineJump";
import NumberChartFill from "@/components/NumberChartFill";
import TensOnesMCQ from "@/components/placevalue/TensOnesMCQ";
import PartitionTwoWays from "@/components/placevalue/PartitionTwoWays";
import SplitStepper from "@/components/placevalue/SplitStepper";
import MabBuild from "@/components/placevalue/MabBuild";
import MabTrade from "@/components/placevalue/MabTrade";
import PlaceValueDiceMat from "@/components/placevalue/PlaceValueDiceMat";
import EqualGroupsMaker from "@/components/week4/EqualGroupsMaker";
import EqualGroupsMCQ from "@/components/week4/EqualGroupsMCQ";
import GroupBoxesBuilder from "@/components/week4/GroupBoxesBuilder";
import GroupingEstimate from "@/components/week4/GroupingEstimate";
import StarpathHoopSortCard from "@/components/starpath/StarpathHoopSortCard";
import StarpathOppositeSideCard from "@/components/starpath/StarpathOppositeSideCard";
import SkipCountNext from "@/components/week4/SkipCountNext";
import AddDotsMatch from "@/components/week5/AddDotsMatch";
import PartPartWhole from "@/components/week5/PartPartWhole";
import MentalAdd from "@/components/week5/MentalAdd";
import SubtractTakeAway from "@/components/week6/SubtractTakeAway";
import SubtractMoveToTaken from "@/components/week6/SubtractMoveToTaken";
import SubtractMissingPart from "@/components/week6/SubtractMissingPart";
import SubtractBar from "@/components/week6/SubtractBar";
import MentalSubtract from "@/components/week6/MentalSubtract";
import StoryOpChoice from "@/components/week7/StoryOpChoice";
import MissingOperation from "@/components/week7/MissingOperation";
import StorySolve from "@/components/week7/StorySolve";
import MoneyMakeAmount from "@/components/week7/MoneyMakeAmount";
import MoneyChange from "@/components/week7/MoneyChange";
import MoneyEnough from "@/components/week7/MoneyEnough";
import JoinStories from "@/components/week8/JoinStories";
import CombineGroups from "@/components/week8/CombineGroups";
import CompareGroups from "@/components/week8/CompareGroups";
import Make20Visual from "@/components/week8/Make20Visual";
import MoneyAddPrices from "@/components/week8/MoneyAddPrices";
import MoneyCountUp from "@/components/week8/MoneyCountUp";
import MoneyChangeUp from "@/components/week8/MoneyChangeUp";
import BuildStory from "@/components/week8/BuildStory";
import TwoMats from "@/components/week8/TwoMats";
import WhatHappened from "@/components/week8/WhatHappened";
import BarModelBuilder from "@/components/week8/BarModelBuilder";
import CompareBars from "@/components/week8/CompareBars";
import StrategySelect from "@/components/week8/StrategySelect";
import ShareDrag from "@/components/week9/ShareDrag";
import ShareDeal from "@/components/week9/ShareDeal";
import ShareFair from "@/components/week9/ShareFair";
import GroupBoxesInput from "@/components/week9/GroupBoxesInput";
import GroupBoxesTap from "@/components/week9/GroupBoxesTap";
import MissingGroupSize from "@/components/week9/MissingGroupSize";
import PackBoxes from "@/components/week9/PackBoxes";
import GroupGrabBags from "@/components/week9/GroupGrabBags";
import HowManyGroups from "@/components/week9/HowManyGroups";
import TapGroupsSkipCount from "@/components/week10/TapGroupsSkipCount";
import BuildGroupsSkipCount from "@/components/week10/BuildGroupsSkipCount";
import ChooseSkipCount from "@/components/week10/ChooseSkipCount";
import ArrayBuilder from "@/components/week10/ArrayBuilder";
import BarGroupModel from "@/components/week10/BarGroupModel";
import MissingGroupCount from "@/components/week10/MissingGroupCount";
import GroupStory from "@/components/week10/GroupStory";
import HowManyGroupsStory from "@/components/week10/HowManyGroupsStory";
import TwoStepGrouping from "@/components/week10/TwoStepGrouping";
import FlashFacts from "@/components/week11/FlashFacts";
import Make10Builder from "@/components/week11/Make10Builder";
import MissingNumberFacts from "@/components/week11/MissingNumberFacts";
import DoubleIt from "@/components/week11/DoubleIt";
import NearDouble from "@/components/week11/NearDouble";
import DoubleDetective from "@/components/week11/DoubleDetective";
import GridRace from "@/components/week11/GridRace";
import FactMatch from "@/components/week11/FactMatch";
import ClimbLadder from "@/components/week11/ClimbLadder";
import MixedReviewSprint from "@/components/week12/MixedReviewSprint";
import StrategyChoice from "@/components/week12/StrategyChoice";
import TargetedRevision from "@/components/week12/TargetedRevision";
import FunGames from "@/components/week12/FunGames";
import GroundMatchTaskCard from "@/components/ground/GroundMatchTaskCard";
import GroundFoundationTaskCard from "@/components/ground/GroundFoundationTaskCard";
import RepeatingPatternTaskCard from "@/components/number-nexus/RepeatingPatternTaskCard";
import { GroundOrdinalTaskCard } from "@/components/ground/GroundOrdinalTaskCard";
import { GroundSpatialTaskCard } from "@/components/ground/GroundSpatialTaskCard";
import {
  GroundBuildTaskCard,
  GroundCompareTaskCard,
  GroundCollectTaskCard,
  GroundFeedTaskCard,
  GroundFlashTaskCard,
  GroundGrowingCountTaskCard,
  GroundHuntTaskCard,
  GroundMoveCountTaskCard,
  GroundOrderTapTaskCard,
  GroundSequenceTaskCard,
  GroundSoundCountTaskCard,
  GroundTapCountTaskCard,
} from "@/components/ground/GroundMiniGameTask";
import { MeasurelandsCompareTaskCard } from "@/components/measurelands/MeasurelandsCompareTaskCard";
import { MeasurelandsPathTaskCard } from "@/components/measurelands/MeasurelandsPathTaskCard";
import { MeasurelandsValidityTaskCard } from "@/components/measurelands/MeasurelandsValidityTaskCard";
import { MeasurelandsMassMeasureCard } from "@/components/measurelands/MeasurelandsMassMeasureCard";
import { MeasurelandsMassUnitCard } from "@/components/measurelands/MeasurelandsMassUnitCard";
import { MeasurelandsMassScaleCard } from "@/components/measurelands/MeasurelandsMassScaleCard";
import { MeasurelandsCapacityMeasureCard } from "@/components/measurelands/MeasurelandsCapacityMeasureCard";
import { MeasurelandsDurationUnitCard } from "@/components/measurelands/MeasurelandsDurationUnitCard";
import { MeasurelandsWeekCycleCard } from "@/components/measurelands/MeasurelandsWeekCycleCard";
import { MeasurelandsCalendarFindCard } from "@/components/measurelands/MeasurelandsCalendarFindCard";
import { MeasurelandsCalendarNavigateCard } from "@/components/measurelands/MeasurelandsCalendarNavigateCard";
import { MeasurelandsCalendarEventCard } from "@/components/measurelands/MeasurelandsCalendarEventCard";
import { MeasurelandsTimeSequenceCard } from "@/components/measurelands/MeasurelandsTimeSequenceCard";
import { MeasurelandsRoutineSequenceCard } from "@/components/measurelands/MeasurelandsRoutineSequenceCard";
import { MeasurelandsToolChoiceCard } from "@/components/measurelands/MeasurelandsToolChoiceCard";
import { MeasurelandsBalanceScaleCard } from "@/components/measurelands/MeasurelandsBalanceScaleCard";
import { MeasurelandsAnalogClockCard } from "@/components/measurelands/MeasurelandsAnalogClockCard";
import { MeasurelandsRulerCard, MeasurelandsMetreCard, MeasurelandsEstimateCard } from "@/components/measurelands/MeasurelandsRulerCard";
import { MeasurelandsCapacityCard } from "@/components/measurelands/MeasurelandsCapacityCard";
import { MeasurelandsDurationCard } from "@/components/measurelands/MeasurelandsDurationCard";
import { MeasurelandsClockMinuteCard } from "@/components/measurelands/MeasurelandsClockMinuteCard";
import { MeasurelandsPerimeterCard } from "@/components/measurelands/MeasurelandsPerimeterCard";
import { MeasurelandsAreaCard } from "@/components/measurelands/MeasurelandsAreaCard";
import { MeasurelandsVolumeCard } from "@/components/measurelands/MeasurelandsVolumeCard";
import { MeasurelandsMetricConvertCard } from "@/components/measurelands/MeasurelandsMetricConvertCard";
import { MeasurelandsAngleReasonCard } from "@/components/measurelands/MeasurelandsAngleReasonCard";
import { MeasurelandsInvestigationCard } from "@/components/measurelands/MeasurelandsInvestigationCard";
import { MeasurelandsTemperatureCard } from "@/components/measurelands/MeasurelandsTemperatureCard";
import { MeasurelandsSurveyorCard } from "@/components/measurelands/MeasurelandsSurveyorCard";
import { MeasurelandsTimeQuestCard } from "@/components/measurelands/MeasurelandsTimeQuestCard";
import { MeasurelandsAngleCard } from "@/components/measurelands/MeasurelandsAngleCard";
import { MeasurelandsFractionTurnCard } from "@/components/measurelands/MeasurelandsFractionTurnCard";
import { MeasurelandsMetricUnitCard } from "@/components/measurelands/MeasurelandsMetricUnitCard";
import { MeasurelandsPrecisionCard } from "@/components/measurelands/MeasurelandsPrecisionCard";
import { MeasurelandsTime24Card } from "@/components/measurelands/MeasurelandsTime24Card";
import { MeasurelandsTimetableCard } from "@/components/measurelands/MeasurelandsTimetableCard";
import { MeasurelandsProtractorCard } from "@/components/measurelands/MeasurelandsProtractorCard";
import {
  StarpathShapeIntroCard,
  StarpathShapeMatchCard,
  StarpathShapeSceneCard,
  StarpathShapeSortCard,
} from "@/components/starpath/StarpathShapeTaskCard";
import {
  StarpathShapeTapAllCard,
  StarpathOddOneOutCard,
  StarpathCollectMissionCard,
  StarpathObjectShapeCard,
  StarpathShapeCompareCard,
  StarpathShapeNameCard,
  StarpathFamilySortCard,
  StarpathWhatChangedCard,
  StarpathShapeSprintCard,
} from "@/components/starpath/StarpathShapeChallengeCards";
import {
  StarpathPositionFindCard,
  StarpathPositionWordCard,
  StarpathPositionPlaceCard,
  StarpathPositionPictureCard,
  StarpathPositionPutItThereCard,
  StarpathPositionSequenceCard,
} from "@/components/starpath/StarpathPositionCards";
import { usesPutItThere } from "@/lib/starpath-position-geometry";
import {
  StarpathDirectionPathCard,
  StarpathDirectionChoiceCard,
} from "@/components/starpath/StarpathDirectionCards";
import {
  StarpathBuildMatchCard,
  StarpathBuildShapeIdentifyCard,
  StarpathFinishPictureCard,
  StarpathShapeBuilderCard,
  StarpathSpaceMuseumCard,
} from "@/components/starpath/StarpathShapeBuilderCards";
import {
  StarpathMysteryShapeCard,
  StarpathShapeClassifyCard,
  StarpathShapeDisguiseCard,
  StarpathShapeFaceOffCard,
  StarpathViewpointCard,
} from "@/components/starpath/StarpathLevelOneShapeCards";
import {
  StarpathRouteBuildCard,
  StarpathRouteDebugCard,
  StarpathRouteCompareCard,
  StarpathRouteRecordCard,
  StarpathTurnMoveCard,
} from "@/components/starpath/StarpathLevelOnePathCards";
import { StarpathShapeHuntCard } from "@/components/starpath/StarpathShapeHuntCard";
import { StarpathShapeWorkshopCard } from "@/components/starpath/StarpathShapeWorkshopCard";
import {
  StarpathObjectCompareCard,
  StarpathObjectMatchCard,
  StarpathObjectSpotterCard,
} from "@/components/starpath/StarpathWorldObjectCards";
import { StarpathMapCard } from "@/components/starpath/StarpathMapCard";
import { StarpathMapCreateCard } from "@/components/starpath/StarpathMapCreateCard";
import { StarpathMapRouteCard } from "@/components/starpath/StarpathMapRouteCard";
import { StarpathSteerCard } from "@/components/starpath/StarpathSteerCard";
import { StarpathObjectCard } from "@/components/starpath/StarpathObjectCard";
import { StarpathShapeFeatureCard } from "@/components/starpath/StarpathShapeFeatureCard";
import { StarpathGridReferenceCard } from "@/components/starpath/StarpathGridReferenceCard";
import StarpathGridRouteCard from "@/components/starpath/StarpathGridRouteCard";
import StarpathCompositeCard from "@/components/starpath/StarpathCompositeCard";
import StarpathIndependentConstructionCard from "@/components/starpath/StarpathIndependentConstructionCard";
import StarpathSymmetryCard from "@/components/starpath/StarpathSymmetryCard";
import StarpathNetCard from "@/components/starpath/StarpathNetCard";
import StarpathCrossSectionCard from "@/components/starpath/StarpathCrossSectionCard";
import StarpathCartesianCard from "@/components/starpath/StarpathCartesianCard";
import StarpathTessellationCard from "@/components/starpath/StarpathTessellationCard";
import ChanceSpinTallyCard from "@/components/chance-hollow/ChanceSpinTallyCard";
import ChanceAutoTallyCard from "@/components/chance-hollow/ChanceAutoTallyCard";
import ChanceDependentDrawCard from "@/components/chance-hollow/ChanceDependentDrawCard";
import ChanceBuildFairCard from "@/components/chance-hollow/ChanceBuildFairCard";
import ChanceCompareToolsCard from "@/components/chance-hollow/ChanceCompareToolsCard";
import ChancePredictCountCard from "@/components/chance-hollow/ChancePredictCountCard";
import ChanceDiceRaceCard from "@/components/chance-hollow/ChanceDiceRaceCard";
import ChanceQuizQuestionCard from "@/components/chance-hollow/ChanceQuizQuestionCard";
import {
  ChanceMasterTrialCard,
  ChanceModelDebuggerCard,
  ChanceProbabilityForgeCard,
  ChanceScalePortalCard,
  ChanceFormMatchCard,
  ChanceSimulationLabCard,
} from "@/components/chance-hollow/ChanceLevel6Cards";
import StatisticaCollectCard from "@/components/statistica/StatisticaCollectCard";
import StatisticaClassifyCard from "@/components/statistica/StatisticaClassifyCard";
import StatisticaConceptCard from "@/components/statistica/StatisticaConceptCard";
import StatisticaDisplayStudioCard from "@/components/statistica/StatisticaDisplayStudioCard";
import StatisticaMediaAnalysisCard from "@/components/statistica/StatisticaMediaAnalysisCard";
import StatisticaInferenceCard from "@/components/statistica/StatisticaInferenceCard";
import StatisticaPictographCard from "@/components/statistica/StatisticaPictographCard";
import StatisticaShapeCard from "@/components/statistica/StatisticaShapeCard";
import StatisticaInvestigationCard from "@/components/statistica/StatisticaInvestigationCard";
import StatisticaLineGraphCard from "@/components/statistica/StatisticaLineGraphCard";
import StatisticaSortCard from "@/components/statistica/StatisticaSortCard";
import StatisticaTallyCard from "@/components/statistica/StatisticaTallyCard";
import StatisticaGraphCard from "@/components/statistica/StatisticaGraphCard";
import {
  StatisticaGapCard,
  StatisticaRankCard,
  StatisticaTableCard,
  StatisticaTapGraphCard,
} from "@/components/statistica/StatisticaActiveCards";
import StarpathCoordinateCard from "@/components/starpath/StarpathCoordinateCard";
import StarpathTransformCard from "@/components/starpath/StarpathTransformCard";
import StarpathLevel6AssessmentCard from "@/components/starpath/StarpathLevel6AssessmentCard";
import { StarpathGroundAssessmentCard } from "@/components/starpath/StarpathGroundAssessmentCard";
import Space7ChoiceCard from "@/components/starpath/Space7ChoiceCard";
import { isPracticeTaskSafe } from "@/lib/task-safety";

type Callbacks = {
  markCorrect: () => void;
  markCorrectSoft: () => void;
  /** [explanation]: what went wrong in this answer, when the task's own wrong-answer line does not say it. */
  markWrong: (studentAnswer?: string | number | null, correctAnswer?: string | null, explanation?: string | null) => void;
  advanceIntro?: () => void;
  markAttempted?: () => void;
  recordAssessmentAnswer?: (correct: boolean, response: string) => void;
};

function TaskRecoveryCard({
  onRecover,
}: {
  onRecover: () => void;
}) {
  const hasRecoveredRef = useRef(false);

  useEffect(() => {
    if (hasRecoveredRef.current) return;
    hasRecoveredRef.current = true;
    const timeout = window.setTimeout(() => onRecover(), 450);
    return () => window.clearTimeout(timeout);
  }, [onRecover]);

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 shadow-sm">
      <div className="font-bold">Loading the next challenge…</div>
      <div className="mt-1">This task was not available, so we are moving you on automatically.</div>
    </div>
  );
}

function MeasurelandsTaskFrame({
  taskKey,
  taskKind,
  assessmentMode,
  children,
}: {
  taskKey: string;
  taskKind: string;
  assessmentMode: boolean;
  children: ReactNode;
}) {
  const frameRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;

    let animationFrame = 0;
    const checkOverflow = () => {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(() => {
        const frame = frameRef.current;
        if (!frame || !document.fullscreenElement) return;
        const rect = frame.getBoundingClientRect();
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
        const overflows = rect.bottom > viewportHeight - 8 || frame.scrollHeight > frame.clientHeight + 8;
        if (overflows) {
          console.warn("[Measurelands fullscreen overflow]", {
            taskKind,
            taskKey,
            rectBottom: Math.round(rect.bottom),
            viewportHeight,
            scrollHeight: frame.scrollHeight,
            clientHeight: frame.clientHeight,
          });
        }
      });
    };

    checkOverflow();
    window.addEventListener("resize", checkOverflow);
    document.addEventListener("fullscreenchange", checkOverflow);
    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("resize", checkOverflow);
      document.removeEventListener("fullscreenchange", checkOverflow);
    };
  }, [taskKey, taskKind]);

  return (
    <div
      ref={frameRef}
      className="measurelands-task-frame"
      data-assessment-mode={assessmentMode ? "true" : "false"}
      data-measurelands-task-kind={taskKind}
    >
      {children}
    </div>
  );
}

/**
 * Renders the active task component using a direct lookup instead of 60+ conditional branches.
 * Only the matched component is instantiated — zero wasted DOM nodes.
 */
function TaskRendererInner({
  task,
  taskNonce,
  callbacks,
  assessmentMode = false,
  editableAssessmentMode = false,
  assessmentAnswer,
  weeklyQuiz = false,
}: {
  task: PracticeTask;
  taskNonce: number;
  callbacks: Callbacks;
  assessmentMode?: boolean;
  editableAssessmentMode?: boolean;
  assessmentAnswer?: string;
  /**
   * A weekly quiz (with assessmentMode): no lesson help, like a test, but it keeps the lessons'
   * hands-on activities and marking. assessmentMode alone is a released test.
   */
  weeklyQuiz?: boolean;
}) {
  const { markCorrect, markCorrectSoft, markWrong, advanceIntro, markAttempted, recordAssessmentAnswer } = callbacks;
  const isIntroTask = isNativeLessonIntro(task);
  const onC = (response?: unknown) => setTimeout(() => {
    if (assessmentMode && recordAssessmentAnswer && typeof response === "string") {
      recordAssessmentAnswer(true, response); return;
    }
    if (isIntroTask && advanceIntro) {
      advanceIntro();
      return;
    }
    markCorrect();
  }, 0);
  const onCS = () => setTimeout(() => markCorrectSoft(), 0);
  const onW = (studentAnswer?: string | number | null, correctAnswer?: string | null, explanation?: string | null) => {
    if (assessmentMode && recordAssessmentAnswer && studentAnswer != null) { recordAssessmentAnswer(false, String(studentAnswer)); return; }
    markWrong(studentAnswer, correctAnswer, explanation);
  };
  // This renderer fans out across many legacy task variants with different payload shapes.
  // Keep the cast local so the switch stays compact without changing runtime behavior.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const t = task as any;
  const k = `${task.kind}-${taskNonce}`;

  if (!isPracticeTaskSafe(task)) {
    return <TaskRecoveryCard onRecover={onW} />;
  }

  const wrapMeasurelands = (children: ReactNode) => (
    <MeasurelandsTaskFrame taskKey={k} taskKind={task.kind} assessmentMode={assessmentMode}>
      {children}
    </MeasurelandsTaskFrame>
  );

  switch (task.kind) {
    case "level8Question":
      return <Space7ChoiceCard key={k} realm={task.realm} question={task.question} selected={assessmentAnswer} onAnswer={(correct,response)=>{if(correct)onC(response);else onW(response);}}/>;
    case "cave7Question":
      return <Space7ChoiceCard key={k} realm={task.question.realm} question={task.question} selected={assessmentAnswer} onAnswer={(correct,response)=>{if(correct)onC(response);else onW(response);}}/>;
    case "space7Question":
      return <Space7ChoiceCard key={k} question={task.question} selected={assessmentAnswer} onAnswer={(correct,response)=>{if(correct)onC(response);else onW(response);}}/>;
    case "chanceQuizQuestion":
      return <ChanceQuizQuestionCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "patternPeaksQuestion":
      return <PatternPeaksQuestionCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "matchPairs":
      return <MatchThePair key={k} config={t.config} onComplete={onC} />;
    case "countObjects":
      return <CountObjects key={k} config={t.config} onComplete={onC} onWrong={onW} />;
    case "fillTheJar":
      return <FillTheJar key={k} config={t.config} onComplete={onC} />;
    case "countCircle":
      return <CountAndCircle key={k} config={t.config} onComplete={onC} onWrong={onW} />;
    case "typeNumber":
      return <TypeTheNumber key={k} min={t.min} max={t.max} rounds={1} answer={t.answer} mode="number" onComplete={onC} onWrong={onW} />;
    case "numberLadder":
      return <NumberLadder key={k} start={t.start} target={t.target} min={t.min} max={t.max} onComplete={onC} />;
    case "numberLineTap":
      return <NumberLineTap key={k} min={t.min} max={t.max} target={t.target} onComplete={onC} onWrong={onW} />;
    case "numberLineJump":
      return <NumberLineJump key={k} min={t.min} max={t.max} start={t.start} target={t.target} steps={t.steps ?? [1, -1]} onComplete={onC} />;
    case "chartFill":
      return <NumberChartFill key={k} min={t.min} max={t.max} missing={t.missing} onComplete={onC} />;
    case "tensOnesMcq":
      return <TensOnesMCQ key={k} min={t.min} max={t.max} onCorrect={onC} onWrong={onW} />;
    case "partitionTwoWays":
      return <PartitionTwoWays key={k} min={t.min} max={t.max} onCorrect={onC} onWrong={onW} />;
    case "splitStepper":
      return <SplitStepper key={k} target={t.target} onCorrect={onC} onWrong={onW} />;
    case "mabBuild":
      return <MabBuild key={k} target={t.target} maxTens={Math.min(t.maxTens ?? 9, 9)} maxOnes={Math.min(t.maxOnes ?? 9, 9)} onCorrect={onC} onWrong={onW} />;
    case "mabTrade":
      return <MabTrade key={k} prompt={t.prompt} tens={t.tens} ones={t.ones} onCorrect={onC} onWrong={onW} />;
    case "placeValueDice":
      return <PlaceValueDiceMat key={k} onCorrect={onC} onWrong={onW} />;
    case "equalGroups":
      return <EqualGroupsMaker key={k} groups={t.groups} perGroup={t.perGroup} onCorrect={onC} onWrong={onW} />;
    case "equalGroupsMcq":
      return <EqualGroupsMCQ key={k} prompt={t.prompt} options={t.options} correctIndex={t.correctIndex} onCorrect={onC} onWrong={onW} />;
    case "groupBoxes":
      return <GroupBoxesBuilder key={k} groups={t.groups} perGroup={t.perGroup} onCorrect={onC} onWrong={onW} />;
    case "groupingEstimate":
      return <GroupingEstimate key={k} tensGroups={t.tensGroups} ones={t.ones} readyTens={t.readyTens} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "skipCountNext":
      return <SkipCountNext key={k} sequence={t.sequence} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "addDots":
      return <AddDotsMatch key={k} a={t.a} b={t.b} maxDots={t.maxDots} onCorrect={onC} onWrong={onW} />;
    case "ppw":
      return <PartPartWhole key={k} mode={t.mode} a={t.a} b={t.b} whole={t.whole} missing={t.missing} onCorrect={onC} onWrong={onW} />;
    case "mentalAdd":
      return <MentalAdd key={k} prompt={t.prompt} equation={t.equation} strategy={t.strategy} a={t.a} b={t.b} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "subtractTakeAway":
      return <SubtractTakeAway key={k} total={t.total} remove={t.remove} mode={t.mode} onCorrect={onC} onWrong={onW} />;
    case "subtractMoveToTaken":
      return <SubtractMoveToTaken key={k} total={t.total} remove={t.remove} onCorrect={onC} onWrong={onW} />;
    case "subtractMissingPart":
      return <SubtractMissingPart key={k} total={t.total} part={t.part} onCorrect={onC} onWrong={onW} />;
    case "subtractBar":
      return <SubtractBar key={k} total={t.total} remove={t.remove} onCorrect={onC} onWrong={onW} />;
    case "mentalSubtract":
      return <MentalSubtract key={k} strategy={t.strategy} total={t.total} remove={t.remove} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "storyOpChoice":
      return <StoryOpChoice key={k} story={t.story} answer={t.answer} variant={t.variant} onCorrect={onC} onWrong={onW} />;
    case "missingOperation":
      return <MissingOperation key={k} story={t.story} a={t.a} b={t.b} result={t.result} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "storySolve":
      return <StorySolve key={k} moneyItems={t.moneyItems} story={t.story} a={t.a} b={t.b} op={t.op} answer={t.answer} requireOpChoice={t.requireOpChoice} hideEquation={t.hideEquation} allowEquationInput={t.allowEquationInput} onCorrect={onC} onWrong={onW} />;
    case "moneyMakeAmount":
      return <MoneyMakeAmount key={k} target={t.target} allowTen={t.allowTen} onCorrect={onC} onWrong={onW} />;
    case "moneyChange":
      return <MoneyChange key={k} paid={t.paid} cost={t.cost} options={t.options} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "moneyEnough":
      return <MoneyEnough key={k} have={t.have} cost={t.cost} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "joinStories":
      return <JoinStories key={k} story={t.story} a={t.a} b={t.b} options={t.options} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "combineGroups":
      return <CombineGroups key={k} a={t.a} b={t.b} options={t.options} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "compareGroups":
      return <CompareGroups key={k} a={t.a} b={t.b} options={t.options} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "make20Visual":
      return <Make20Visual key={k} a={t.a} b={t.b} options={t.options} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "moneyAddPrices":
      return <MoneyAddPrices key={k} itemA={t.itemA} itemB={t.itemB} priceA={t.priceA} priceB={t.priceB} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "moneyHowMuchMore":
      return <MoneyCountUp key={k} have={t.have} cost={t.cost} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "moneyChangeUp":
      return <MoneyChangeUp key={k} paid={t.paid} cost={t.cost} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "buildStory":
      return <BuildStory key={k} story={t.story} mode={t.mode} start={t.start} change={t.change} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "twoMats":
      return <TwoMats key={k} story={t.story} mode={t.mode} a={t.a} b={t.b} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "whatHappened":
      return <WhatHappened key={k} before={t.before} after={t.after} answerOp={t.answerOp} onCorrect={onC} onWrong={onW} />;
    case "barModel":
      return <BarModelBuilder key={k} total={t.total} part={t.part} missing={t.missing} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "compareBars":
      return <CompareBars key={k} story={t.story} a={t.a} b={t.b} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "strategySelect":
      return <StrategySelect key={k} total={t.total} remove={t.remove} options={t.options} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "shareDrag":
      return <ShareDrag key={k} total={t.total} groups={t.groups} onCorrect={onC} onWrong={onW} />;
    case "shareDeal":
      return <ShareDeal key={k} total={t.total} groups={t.groups} onCorrect={onC} onWrong={onW} />;
    case "shareFair":
      return <ShareFair key={k} total={t.total} groups={t.groups} distribution={t.distribution} isFair={t.isFair} onCorrect={onC} onWrong={onW} />;
    case "groupBoxesInput":
      return <GroupBoxesInput key={k} total={t.total} groups={t.groups} onCorrect={onC} onWrong={onW} />;
    case "groupBoxesTap":
      return <GroupBoxesTap key={k} total={t.total} groups={t.groups} onCorrect={onC} onWrong={onW} />;
    case "missingGroupSize":
      return <MissingGroupSize key={k} total={t.total} groups={t.groups} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "packBoxes":
      return <PackBoxes key={k} total={t.total} perBox={t.perBox} onCorrect={onC} onWrong={onW} />;
    case "groupGrabBags":
      return <GroupGrabBags key={k} total={t.total} size={t.size} onCorrect={onC} onWrong={onW} />;
    case "howManyGroups":
      return <HowManyGroups key={k} total={t.total} size={t.size} onCorrect={onC} onWrong={onW} />;
    case "tapGroupsSkipCount":
      return <TapGroupsSkipCount key={k} groups={t.groups} perGroup={t.perGroup} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "buildGroupsSkipCount":
      return <BuildGroupsSkipCount key={k} total={t.total} perGroup={t.perGroup} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "chooseSkipCount":
      return <ChooseSkipCount key={k} groups={t.groups} perGroup={t.perGroup} options={t.options} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "arrayBuilder":
      return <ArrayBuilder key={k} rows={t.rows} cols={t.cols} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "barGroupModel":
      return <BarGroupModel key={k} groups={t.groups} perGroup={t.perGroup} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "missingGroupCount":
      return <MissingGroupCount key={k} perGroup={t.perGroup} total={t.total} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "groupStory":
      return <GroupStory key={k} groups={t.groups} perGroup={t.perGroup} itemLabel={t.itemLabel} containerLabel={t.containerLabel} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "howManyGroupsStory":
      return <HowManyGroupsStory key={k} total={t.total} perGroup={t.perGroup} itemLabel={t.itemLabel} containerLabel={t.containerLabel} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "twoStepGrouping":
      return <TwoStepGrouping key={k} groups={t.groups} perGroup={t.perGroup} broken={t.broken} itemLabel={t.itemLabel} containerLabel={t.containerLabel} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "flashFacts":
      return <FlashFacts key={k} durationSeconds={t.durationSeconds} onCorrect={onC} onStepCorrect={onCS} onWrong={onW} />;
    case "make10Builder":
      return <Make10Builder key={k} onCorrect={onC} onStepCorrect={onCS} onWrong={onW} />;
    case "missingNumberFacts":
      return <MissingNumberFacts key={k} onCorrect={onC} onStepCorrect={onCS} onWrong={onW} />;
    case "doubleIt":
      return <DoubleIt key={k} onCorrect={onC} onStepCorrect={onCS} onWrong={onW} />;
    case "nearDouble":
      return <NearDouble key={k} onCorrect={onC} onStepCorrect={onCS} onWrong={onW} />;
    case "doubleDetective":
      return <DoubleDetective key={k} onCorrect={onC} onStepCorrect={onCS} onWrong={onW} />;
    case "gridRace":
      return <GridRace key={k} onCorrect={onC} onStepCorrect={onCS} onWrong={onW} />;
    case "factMatch":
      return <FactMatch key={k} onCorrect={onC} onStepCorrect={onCS} />;
    case "climbLadder":
      return <ClimbLadder key={k} onCorrect={onC} onStepCorrect={onCS} onWrong={onW} />;
    case "mixedReviewSprint":
      return <MixedReviewSprint key={k} durationSeconds={t.durationSeconds} onCorrect={onC} onStepCorrect={onCS} onWrong={onW} />;
    case "strategyChoice":
      return <StrategyChoice key={k} total={t.total} remove={t.remove} answer={t.answer} onCorrect={onC} onWrong={onW} />;
    case "targetedRevision":
      return <TargetedRevision key={k} onCorrect={onC} onWrong={onW} />;
    case "funGames":
      return <FunGames key={k} onCorrect={onC} onWrong={onW} />;
    case "groundMatch":
      return <GroundMatchTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundFoundation":
      return <GroundFoundationTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "repeatingPattern":
      return <RepeatingPatternTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundOrdinal":
      return <GroundOrdinalTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundSpatial":
      return <GroundSpatialTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "measurementCompare":
      return wrapMeasurelands(<MeasurelandsCompareTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "measurePath":
      return wrapMeasurelands(<MeasurelandsPathTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />);
    case "measureValidity":
      return wrapMeasurelands(<MeasurelandsValidityTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "rulerMeasure":
      return wrapMeasurelands(<MeasurelandsRulerCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} weeklyQuiz={weeklyQuiz} />);
    case "unitChoice":
      return wrapMeasurelands(<MeasurelandsMetreCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "estimateMeasure":
      return wrapMeasurelands(<MeasurelandsEstimateCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "capacity":
      return wrapMeasurelands(<MeasurelandsCapacityCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "duration":
      return wrapMeasurelands(<MeasurelandsDurationCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "clockMinute":
      return wrapMeasurelands(<MeasurelandsClockMinuteCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />);
    case "perimeter":
      return wrapMeasurelands(<MeasurelandsPerimeterCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "area":
      return wrapMeasurelands(<MeasurelandsAreaCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} weeklyQuiz={weeklyQuiz} />);
    case "volume":
      return wrapMeasurelands(<MeasurelandsVolumeCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "metricConvert":
      return wrapMeasurelands(<MeasurelandsMetricConvertCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "angleReason":
      return wrapMeasurelands(<MeasurelandsAngleReasonCard key={k} task={t} onCorrect={onC} onWrong={onW} weeklyQuiz={weeklyQuiz} />);
    case "investigation":
      return wrapMeasurelands(<MeasurelandsInvestigationCard key={k} task={t} onCorrect={onC} onWrong={onW} weeklyQuiz={weeklyQuiz} />);
    case "temperature":
      return wrapMeasurelands(<MeasurelandsTemperatureCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />);
    case "perimeterCalc":
      return wrapMeasurelands(<MeasurelandsSurveyorCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />);
    case "timeQuest":
      return wrapMeasurelands(<MeasurelandsTimeQuestCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} weeklyQuiz={weeklyQuiz} />);
    case "fractionTurn":
      return wrapMeasurelands(<MeasurelandsFractionTurnCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "angleQuest":
      return wrapMeasurelands(<MeasurelandsAngleCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />);
    case "metricUnit":
      return wrapMeasurelands(<MeasurelandsMetricUnitCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "precisionMeasure":
      return wrapMeasurelands(<MeasurelandsPrecisionCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "time24":
      return wrapMeasurelands(<MeasurelandsTime24Card key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />);
    case "timetable":
      return wrapMeasurelands(<MeasurelandsTimetableCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "protractor":
      return wrapMeasurelands(<MeasurelandsProtractorCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} weeklyQuiz={weeklyQuiz} />);
    case "massMeasure":
      return wrapMeasurelands(<MeasurelandsMassMeasureCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />);
    case "massUnit":
      return wrapMeasurelands(<MeasurelandsMassUnitCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "massScale":
      return wrapMeasurelands(<MeasurelandsMassScaleCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "capacityMeasure":
      return wrapMeasurelands(<MeasurelandsCapacityMeasureCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />);
    case "durationUnit":
      return wrapMeasurelands(<MeasurelandsDurationUnitCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "weekCycle":
      return wrapMeasurelands(<MeasurelandsWeekCycleCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />);
    case "calendarFind":
      return wrapMeasurelands(<MeasurelandsCalendarFindCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "calendarNavigate":
      return wrapMeasurelands(<MeasurelandsCalendarNavigateCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />);
    case "calendarEvent":
      return wrapMeasurelands(<MeasurelandsCalendarEventCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "toolChoice":
      return wrapMeasurelands(<MeasurelandsToolChoiceCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "timeSequence":
      return wrapMeasurelands(<MeasurelandsTimeSequenceCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "routineSequence":
      return wrapMeasurelands(<MeasurelandsRoutineSequenceCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "balanceScale":
      return wrapMeasurelands(<MeasurelandsBalanceScaleCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "analogClock":
      return wrapMeasurelands(<MeasurelandsAnalogClockCard key={k} task={t} onCorrect={onC} onWrong={onW} />);
    case "groundCollect":
      return <GroundCollectTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundBuild":
      return <GroundBuildTaskCard key={`${k}-${t.prompt}-${t.targetNumber}-${t.referenceGroup?.quantity ?? "none"}-${t.startingBuilt ?? 0}-${t.objectType}`} task={t} onCorrect={onC} onWrong={onW} onInteract={markAttempted} />;
    case "groundCompare":
      return <GroundCompareTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundFlash":
      return <GroundFlashTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundGrowingCount":
      return <GroundGrowingCountTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundHunt":
      return <GroundHuntTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundOrderTap":
      return <GroundOrderTapTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundSequence":
      return <GroundSequenceTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundTapCount":
      return <GroundTapCountTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundMoveCount":
      return <GroundMoveCountTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundFeed":
      return <GroundFeedTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "groundSoundCount":
      return <GroundSoundCountTaskCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeIntro":
      return <StarpathShapeIntroCard key={k} task={t} onContinue={onC} />;
    case "starpathGroundAssessment":
      return <StarpathGroundAssessmentCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeMatch":
      return <StarpathShapeMatchCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeCompare":
      return <StarpathShapeCompareCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeSort":
      return <StarpathShapeSortCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeScene":
      return <StarpathShapeSceneCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathObjectShape":
      return <StarpathObjectShapeCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeName":
      return <StarpathShapeNameCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeTapAll":
      return <StarpathShapeTapAllCard key={k} task={t} onComplete={onC} onWrong={onW} />;
    case "starpathOddOneOut":
      return <StarpathOddOneOutCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathCollectMission":
      return <StarpathCollectMissionCard key={k} task={t} onComplete={onC} onWrong={onW} />;
    case "starpathFinishPicture":
      return <StarpathFinishPictureCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeBuilder":
      return <StarpathShapeBuilderCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathBuildShapeIdentify":
      return <StarpathBuildShapeIdentifyCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathBuildMatch":
      return <StarpathBuildMatchCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathSpaceMuseum":
      return <StarpathSpaceMuseumCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathFamilySort":
      return <StarpathFamilySortCard key={k} task={t} onComplete={onC} onWrong={onW} />;
    case "starpathWhatChanged":
      return <StarpathWhatChangedCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeDisguise":
      return <StarpathShapeDisguiseCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeFaceOff":
      return <StarpathShapeFaceOffCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathMysteryShape":
      return <StarpathMysteryShapeCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeSprint":
      return <StarpathShapeSprintCard key={k} task={t} onComplete={onC} onWrong={onW} />;
    case "starpathPositionFind":
      return <StarpathPositionFindCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathPositionWord":
      return <StarpathPositionWordCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathPositionPlace":
      return <StarpathPositionPlaceCard key={k} task={t} onComplete={onC} onWrong={onW} />;
    case "starpathPositionPicture":
      // Pre and post tests keep the three pictures; lessons and weekly quizzes place the object in one scene.
      return (!assessmentMode || weeklyQuiz) && usesPutItThere(t)
        ? <StarpathPositionPutItThereCard key={k} task={t} revealAnswer={!assessmentMode} onCorrect={onC} onWrong={onW} />
        : <StarpathPositionPictureCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathPositionSequence":
      return <StarpathPositionSequenceCard key={k} task={t} onComplete={onC} onWrong={onW} />;
    case "starpathDirectionPath":
      return <StarpathDirectionPathCard key={k} task={t} onComplete={onC} />;
    case "starpathDirectionChoice":
      return <StarpathDirectionChoiceCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeClassify":
      return <StarpathShapeClassifyCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathHoopSort":
      return <StarpathHoopSortCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathOppositeSide":
      return <StarpathOppositeSideCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathViewpoint":
      return <StarpathViewpointCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathTurnMove":
      return <StarpathTurnMoveCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathRouteDebug":
      return <StarpathRouteDebugCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathRouteBuild":
      return <StarpathRouteBuildCard key={k} task={t} onComplete={onC} onWrong={onW} />;
    case "starpathRouteRecord":
      return <StarpathRouteRecordCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathRouteCompare":
      return <StarpathRouteCompareCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeHunt":
      return <StarpathShapeHuntCard key={k} task={t} onComplete={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "starpathShapeWorkshop":
      return <StarpathShapeWorkshopCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "starpathObjectSpotter":
      return <StarpathObjectSpotterCard key={k} task={t} onComplete={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "starpathObjectCompare":
      return <StarpathObjectCompareCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathObjectMatch":
      return <StarpathObjectMatchCard key={k} task={t} onComplete={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "starpathMapLocate":
      return <StarpathMapCard key={k} task={t} onCorrect={onC} onWrong={onW} editableAssessmentMode={editableAssessmentMode} assessmentAnswer={assessmentAnswer} onAssessmentAnswer={recordAssessmentAnswer} />;
    case "starpathMapCreate":
      return <StarpathMapCreateCard key={k} task={t} onComplete={onC} onWrong={onW} />;
    case "starpathShapeFeature":
      return <StarpathShapeFeatureCard key={k} task={t} onCorrect={onC} onWrong={onW} editableAssessmentMode={editableAssessmentMode} assessmentAnswer={assessmentAnswer} onAssessmentAnswer={recordAssessmentAnswer} />;
    case "starpathMapRoute":
      return <StarpathMapRouteCard key={k} task={t} onCorrect={onC} onWrong={onW} onComplete={onC} assessmentMode={assessmentMode} editableAssessmentMode={editableAssessmentMode} assessmentAnswer={assessmentAnswer} onAssessmentAnswer={recordAssessmentAnswer} />;
    case "starpathSteer":
      return <StarpathSteerCard key={k} task={t} onCorrect={onC} onWrong={onW} editableAssessmentMode={editableAssessmentMode} assessmentAnswer={assessmentAnswer} onAssessmentAnswer={recordAssessmentAnswer} />;
    case "starpathGridReference":
      return <StarpathGridReferenceCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentAnswer={assessmentAnswer} />;
    case "starpathGridRoute":
      return <StarpathGridRouteCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathComposite":
      return <StarpathCompositeCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathIndependentConstruction":
      return <StarpathIndependentConstructionCard key={k} task={t} onCorrect={onC} onWrong={onW} onAssessmentAnswer={assessmentMode ? recordAssessmentAnswer : undefined} />;
    case "starpathSymmetry":
      return <StarpathSymmetryCard key={k} assessmentMode={assessmentMode} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathNet":
      return <StarpathNetCard key={k} assessmentMode={assessmentMode} task={t} onCorrect={onC} onWrong={onW} assessmentAnswer={assessmentAnswer} />;
    case "starpathCrossSection":
      return <StarpathCrossSectionCard key={k} assessmentMode={assessmentMode} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathCartesian":
      return <StarpathCartesianCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentAnswer={assessmentAnswer} />;
    case "starpathTessellation":
      return <StarpathTessellationCard key={k} task={t} onCorrect={onC} onWrong={onW} weeklyQuiz={weeklyQuiz} />;
    case "chanceSpinTally":
      return <ChanceSpinTallyCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "chanceAutoTally":
      return <ChanceAutoTallyCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "chanceBuildFair":
      return <ChanceBuildFairCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "chanceDependentDraw":
      return <ChanceDependentDrawCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "chanceCompare":
      return <ChanceCompareToolsCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "chancePredictCount":
      return <ChancePredictCountCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "chanceDiceRace":
      return <ChanceDiceRaceCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} onAssessmentAnswer={recordAssessmentAnswer} />;
    case "chanceScalePortal":
      return <ChanceScalePortalCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "chanceFormMatch":
      return <ChanceFormMatchCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "chanceProbabilityForge":
      return <ChanceProbabilityForgeCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "chanceSimulationLab":
      return <ChanceSimulationLabCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "chanceModelDebugger":
      return <ChanceModelDebuggerCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "chanceMasterTrial":
      return <ChanceMasterTrialCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaCollect":
      return <StatisticaCollectCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaClassify":
      return <StatisticaClassifyCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaConcept":
      return <StatisticaConceptCard key={k} task={t} onContinue={onC} />;
    case "statisticaDisplayStudio":
      return <StatisticaDisplayStudioCard key={k} task={t} onCorrect={onC} onWrong={onW} onContinue={onC} />;
    case "statisticaMediaAnalysis":
      return <StatisticaMediaAnalysisCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaInference":
      return <StatisticaInferenceCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaPictograph":
      return <StatisticaPictographCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaShape":
      return <StatisticaShapeCard key={k} task={t} onCorrect={onC} onWrong={onW} weeklyQuiz={weeklyQuiz} />;
    case "statisticaInvestigation":
      return <StatisticaInvestigationCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} onAssessmentAnswer={recordAssessmentAnswer} />;
    case "statisticaLineGraph":
      return <StatisticaLineGraphCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaSort":
      return <StatisticaSortCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaTally":
      return <StatisticaTallyCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaGraph":
      return <StatisticaGraphCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaRank":
      return <StatisticaRankCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaGap":
      return <StatisticaGapCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaTapGraph":
      return <StatisticaTapGraphCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "statisticaTable":
      return <StatisticaTableCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathCoordinate":
      return <StarpathCoordinateCard key={k} assessmentMode={assessmentMode} task={t} onCorrect={onC} onWrong={onW} assessmentAnswer={assessmentAnswer} />;
    case "starpathTransform":
      return <StarpathTransformCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathLevel6Assessment":
      return <StarpathLevel6AssessmentCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathObject":
      return <StarpathObjectCard key={k} task={t} onCorrect={onC} onWrong={onW} editableAssessmentMode={editableAssessmentMode} assessmentAnswer={assessmentAnswer} onAssessmentAnswer={recordAssessmentAnswer} />;
    default:
      return <TaskRecoveryCard onRecover={onW} />;
  }
}

function getTaskReadAloudText(task: PracticeTask): string {
  if ("speakText" in task && typeof task.speakText === "string" && task.speakText.trim()) {
    return task.speakText;
  }
  if ("speechText" in task && typeof task.speechText === "string" && task.speechText.trim()) {
    return task.speechText;
  }
  const spoken = level1Speech(task);
  if (spoken) return spoken;
  if ("prompt" in task && typeof task.prompt === "string" && task.prompt.trim()) {
    return task.prompt.replace(/_{2,}/g, "how many").replace(/\s*\((\w+) → (\w+)\)/, ", $1 to $2");
  }
  return "Listen to the question, then complete the activity.";
}

function AccessibleTaskRenderer(props: Parameters<typeof TaskRendererInner>[0]) {
  return (
    <QuestionReadAloudBoundary
      text={getTaskReadAloudText(props.task)}
      speechKey={`lesson-question-${props.task.kind}`}
    >
      <TaskRendererInner {...props} />
    </QuestionReadAloudBoundary>
  );
}

export const TaskRenderer = memo(AccessibleTaskRenderer);
