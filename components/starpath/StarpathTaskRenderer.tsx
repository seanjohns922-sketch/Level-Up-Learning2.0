"use client";

import { createTaskRenderer, type TaskRenderContext } from "@/components/TaskRendererCore";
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
  StarpathPositionSequenceCard,
} from "@/components/starpath/StarpathPositionCards";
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
import StarpathCoordinateCard from "@/components/starpath/StarpathCoordinateCard";
import StarpathTransformCard from "@/components/starpath/StarpathTransformCard";
import StarpathLevel6AssessmentCard from "@/components/starpath/StarpathLevel6AssessmentCard";
import { StarpathGroundAssessmentCard } from "@/components/starpath/StarpathGroundAssessmentCard";

export function renderStarpathTask({ t, k, onC, onW, assessmentMode, editableAssessmentMode, assessmentAnswer, recordAssessmentAnswer }: TaskRenderContext) {
  switch (t.kind) {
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
      return <StarpathShapeTapAllCard key={k} task={t} onComplete={onC} />;
    case "starpathOddOneOut":
      return <StarpathOddOneOutCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathCollectMission":
      return <StarpathCollectMissionCard key={k} task={t} onComplete={onC} />;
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
      return <StarpathFamilySortCard key={k} task={t} onComplete={onC} />;
    case "starpathWhatChanged":
      return <StarpathWhatChangedCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeDisguise":
      return <StarpathShapeDisguiseCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeFaceOff":
      return <StarpathShapeFaceOffCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathMysteryShape":
      return <StarpathMysteryShapeCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeSprint":
      return <StarpathShapeSprintCard key={k} task={t} onComplete={onC} />;
    case "starpathPositionFind":
      return <StarpathPositionFindCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathPositionWord":
      return <StarpathPositionWordCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathPositionPlace":
      return <StarpathPositionPlaceCard key={k} task={t} onComplete={onC} />;
    case "starpathPositionPicture":
      return <StarpathPositionPictureCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathPositionSequence":
      return <StarpathPositionSequenceCard key={k} task={t} onComplete={onC} />;
    case "starpathDirectionPath":
      return <StarpathDirectionPathCard key={k} task={t} onComplete={onC} />;
    case "starpathDirectionChoice":
      return <StarpathDirectionChoiceCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathShapeClassify":
      return <StarpathShapeClassifyCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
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
    case "starpathShapeHunt":
      return <StarpathShapeHuntCard key={k} task={t} onComplete={onC} />;
    case "starpathShapeWorkshop":
      return <StarpathShapeWorkshopCard key={k} task={t} onCorrect={onC} onWrong={onW} assessmentMode={assessmentMode} />;
    case "starpathObjectSpotter":
      return <StarpathObjectSpotterCard key={k} task={t} onComplete={onC} />;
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
      return <StarpathMapRouteCard key={k} task={t} onCorrect={onC} onWrong={onW} onComplete={onC} editableAssessmentMode={editableAssessmentMode} assessmentAnswer={assessmentAnswer} onAssessmentAnswer={recordAssessmentAnswer} />;
    case "starpathSteer":
      return <StarpathSteerCard key={k} task={t} onCorrect={onC} onWrong={onW} editableAssessmentMode={editableAssessmentMode} assessmentAnswer={assessmentAnswer} onAssessmentAnswer={recordAssessmentAnswer} />;
    case "starpathGridReference":
      return <StarpathGridReferenceCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathGridRoute":
      return <StarpathGridRouteCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathComposite":
      return <StarpathCompositeCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathIndependentConstruction":
      return <StarpathIndependentConstructionCard key={k} task={t} onCorrect={onC} onWrong={onW} onAssessmentAnswer={assessmentMode ? recordAssessmentAnswer : undefined} />;
    case "starpathSymmetry":
      return <StarpathSymmetryCard key={k} assessmentMode={assessmentMode} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathNet":
      return <StarpathNetCard key={k} assessmentMode={assessmentMode} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathCrossSection":
      return <StarpathCrossSectionCard key={k} assessmentMode={assessmentMode} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathCartesian":
      return <StarpathCartesianCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathTessellation":
      return <StarpathTessellationCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathCoordinate":
      return <StarpathCoordinateCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathTransform":
      return <StarpathTransformCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathLevel6Assessment":
      return <StarpathLevel6AssessmentCard key={k} task={t} onCorrect={onC} onWrong={onW} />;
    case "starpathObject":
      return <StarpathObjectCard key={k} task={t} onCorrect={onC} onWrong={onW} editableAssessmentMode={editableAssessmentMode} assessmentAnswer={assessmentAnswer} onAssessmentAnswer={recordAssessmentAnswer} />;
    default:
      return null;
  }
}

export const StarpathTaskRenderer = createTaskRenderer(renderStarpathTask);
