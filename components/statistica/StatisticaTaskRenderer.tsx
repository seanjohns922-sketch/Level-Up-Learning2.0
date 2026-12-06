"use client";

import { createTaskRenderer, type TaskRenderContext } from "@/components/TaskRendererCore";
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

export function renderStatisticaTask({ t, k, onC, onW, assessmentMode, recordAssessmentAnswer }: TaskRenderContext) {
  switch (t.kind) {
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
      return <StatisticaShapeCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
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
    default:
      return null;
  }
}

export const StatisticaTaskRenderer = createTaskRenderer(renderStatisticaTask);
