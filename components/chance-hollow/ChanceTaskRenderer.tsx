"use client";

import { createTaskRenderer, type TaskRenderContext } from "@/components/TaskRendererCore";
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

export function renderChanceTask({ t, k, onC, onW, assessmentMode, recordAssessmentAnswer }: TaskRenderContext) {
  switch (t.kind) {
    case "chanceQuizQuestion":
      return <ChanceQuizQuestionCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "chanceSpinTally":
      return <ChanceSpinTallyCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "chanceAutoTally":
      return <ChanceAutoTallyCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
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
    default:
      return null;
  }
}

export const ChanceTaskRenderer = createTaskRenderer(renderChanceTask);
