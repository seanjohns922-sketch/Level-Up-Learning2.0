"use client";
import {chanceReleaseVisual,readyReleasedChance} from "@/lib/chance-release-response";
import {patternReleaseVisual,readyReleasedPattern} from "@/lib/pattern-release-response";
import {statisticaReleaseVisual,readyReleasedStatistica} from "@/lib/statistica-release-response";
import {chancePostReleaseVersion} from "@/lib/chance-release-version";
import {patternPostReleaseVersion} from "@/lib/pattern-release-version";
import {statisticaPostReleaseVersion} from "@/lib/statistica-release-version";
import {starpathReleaseVisual,readyReleasedStarpath} from "@/lib/starpath-release-response";
import {starpathPostReleaseVersion} from "@/lib/starpath-release-version";
import { year3MeasurementPostVersion } from "@/lib/year3-measurement-assessment-version";
import { year4MeasurementPostVersion } from "@/lib/year4-measurement-assessment-version";
import ChanceExtensionAssessment from "@/components/assessment/ChanceExtensionAssessment";
import PatternExtensionAssessment from "@/components/assessment/PatternExtensionAssessment";
import StatisticsExtensionAssessment from "@/components/assessment/StatisticsExtensionAssessment";
import SpaceExtensionAssessment from "@/components/assessment/SpaceExtensionAssessment";
import MeasurementExtensionAssessment from "@/components/assessment/MeasurementExtensionAssessment";
import { year1MeasurementPostVersion } from "@/lib/year1-measurement-assessment-version";
import { year2MeasurementPostVersion } from "@/lib/year2-measurement-assessment-version";
import { year5MeasurementPostVersion } from "@/lib/year5-measurement-assessment-version";
import { year6MeasurementPostVersion } from "@/lib/year6-measurement-assessment-version";
import { groundMeasurementPostVersion } from "@/lib/ground-measurement-assessment-version";
import NumberExtensionAssessment from "@/components/assessment/NumberExtensionAssessment";
import { assessmentSpokenPrompt } from "@/lib/assessment-spoken-prompt";
import { year3NumberPostVersion } from "@/lib/year3-number-assessment-version";
import { groundNumberHasAnswer } from "@/lib/ground-number-answer";
import { groundNumberPostVersion } from "@/lib/ground-number-assessment-version";

import { year1NumberPostVersion } from "@/lib/year1-number-assessment-version";
import { year2NumberPostVersion } from "@/lib/year2-number-assessment-version";
import { year4NumberPostVersion } from "@/lib/year4-number-assessment-version";
import { year5NumberPostVersion } from "@/lib/year5-number-assessment-version";
import { year6NumberPostVersion } from "@/lib/year6-number-assessment-version";
import { assessmentEvidenceMetadata } from "@/lib/assessment-growth";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getPosttestForYearLabel } from "@/data/assessments/api";
import { YEAR6_NUMBER_NEXUS_INDEPENDENT_POSTTEST_ITEMS } from "@/data/assessments/year6NumberNexusIndependentBanks";
import { GROUND_STARPATH_INDEPENDENT_POSTTEST_ITEMS } from "@/data/assessments/groundStarpathIndependentPosttest";
import { LEVEL1_STARPATH_INDEPENDENT_POSTTEST_ITEMS } from "@/data/assessments/level1StarpathIndependentAssessments";
import type { Question } from "@/data/assessments/posttests";
import { getLegendForYear, normalizeLegendRealmId } from "@/data/legends";
import ReadAloudBtn, { ReadAloudRateProvider } from "@/components/ReadAloudBtn";
import { ACTIVE_STUDENT_KEY, isPlacementComplete, readProgress, type ProgressRealmScope, type StudentProgress } from "@/data/progress";
import AssessmentQuestionCard from "@/components/assessment/AssessmentQuestionCard";
import AssessmentShell from "@/components/assessment/AssessmentShell";
import { MeasurelandsAssessmentTask } from "@/components/assessment/MeasurelandsAssessmentTask";
import MistakeReviewPanel, { type MistakeReviewItem } from "@/components/review/MistakeReviewPanel";
import { analyzeAssessmentResult, isAssessmentAnswerCorrect } from "@/data/assessments/analysis";
import { ActiveLearningTracker } from "@/components/student/ActiveLearningTracker";
import { DEMO_MODE } from "@/data/config";
import { isDemoPreviewMode, useDemoPreviewMode } from "@/lib/demo-mode";
import { getLastProgramWeek, getProgramWeeks, getWeekProgress, hasCompletedRequiredWeeks, readProgramStore } from "@/lib/program-progress";
import { buildAssessmentReturnRoute } from "@/lib/assessment-routes";
import { buildLessonRoute } from "@/lib/lesson-routing";
import { formatStudentLevelLabel } from "@/lib/studentLevelLabel";
import { restoreStudentStateFromServer, saveRealmAssessment, StudentRestoreSupersededError } from "@/lib/student-progress-sync";
import { ASSESSMENT_THRESHOLDS, posttestPassed } from "@/lib/assessment-rules";
import { getRealmTheme } from "@/lib/useRealmTheme";
import { saveAssessmentReviewState } from "@/lib/assessment-review-state";
import { clearCompletionId, getOrCreateCompletionId } from "@/lib/resume-state";
import { buildAssessmentQuestionSnapshots } from "@/lib/assessment-replay";
import { curriculumCodesForAssessmentQuestion } from "@/lib/assessment-curriculum";

const PASS_THRESHOLD = ASSESSMENT_THRESHOLDS.posttestPassPercent;
const POSTTEST_DRAFT_VERSION = 1;

function getPosttestDraftKey(realmId: string, year: string): string {
  const studentId =
    typeof window !== "undefined" ? localStorage.getItem(ACTIVE_STUDENT_KEY)?.trim() || "demo" : "demo";
  return `posttest-draft:v${POSTTEST_DRAFT_VERSION}:${studentId}:${realmId}:${year}`;
}

function buildPosttestPracticeReviewItems(
  questions: Question[],
  answers: Record<string, string>
): MistakeReviewItem[] {
  return questions.flatMap((question, index) => {
    if (isAssessmentAnswerCorrect(question, answers[question.id])) return [];
    return [{
      id: question.id,
      questionNumber: index + 1,
      prompt: question.prompt,
      week: question.linkedWeeks?.[0] ?? null,
      lesson: question.linkedLessons?.[0] ?? null,
      lessonTitle: question.skillLabel ?? null,
      skillLabel: question.skillLabel ?? null,
      explanation: question.reviewFeedback ?? "Practice this lesson to improve.",
    }];
  });
}

function MabPicker({
  target,
  maxTens = 10,
  maxOnes = 10,
  value,
  onChange,
}: {
  target: number;
  maxTens?: number;
  maxOnes?: number;
  value: { tens: number; ones: number };
  onChange: (v: { tens: number; ones: number }) => void;
}) {
  function toggleTens(idx: number) {
    const next = idx < value.tens ? idx : idx + 1;
    onChange({ tens: next, ones: value.ones });
  }

  function toggleOnes(idx: number) {
    const next = idx < value.ones ? idx : idx + 1;
    onChange({ tens: value.tens, ones: next });
  }

  return (
    <div className="mt-4">
      <div className="flex items-center justify-end gap-4 mb-4">
        <div className="px-4 py-2 rounded-xl font-bold border bg-slate-700/50 border-slate-600 text-slate-300">
          Target: {target}
        </div>
      </div>

      <div className="mb-5">
        <div className="text-sm font-bold text-slate-400 mb-2">Tens</div>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: maxTens }).map((_, i) => {
            const selected = i < value.tens;
            return (
              <button
                key={`t-${i}`}
                type="button"
                onClick={() => toggleTens(i)}
                className={[
                  "w-10 h-20 rounded-xl border-2 transition",
                  selected
                    ? "border-teal-500 bg-teal-500/20"
                    : "border-slate-600 bg-slate-700/50 hover:bg-slate-700",
                ].join(" ")}
              >
                <div className="h-full w-full flex flex-col gap-1 p-2">
                  {Array.from({ length: 10 }).map((__, k) => (
                    <div
                      key={k}
                      className={[
                        "h-2 rounded",
                        selected ? "bg-teal-500/60" : "bg-slate-600",
                      ].join(" ")}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-sm font-bold text-slate-400 mb-2">Ones</div>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: maxOnes }).map((_, i) => {
            const selected = i < value.ones;
            return (
              <button
                key={`o-${i}`}
                type="button"
                onClick={() => toggleOnes(i)}
                className={[
                  "w-10 h-10 rounded-lg border-2 transition",
                  selected
                    ? "border-teal-500 bg-teal-500/20"
                    : "border-slate-600 bg-slate-700/50 hover:bg-slate-700",
                ].join(" ")}
              >
                <div className="w-6 h-6 rounded-md border border-slate-500 mx-auto my-auto" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function GroupsVisual({ groups }: { groups: number[] }) {
  return (
    <div className="rounded-xl border border-slate-600 bg-slate-700/50 p-3">
      <div className="grid gap-2">
        {groups.map((count, rowIdx) => (
          <div key={rowIdx} className="flex flex-wrap gap-2">
            {Array.from({ length: count }).map((_, i) => (
              <span
                key={i}
                className="inline-block h-4 w-4 rounded-full border border-slate-500 bg-slate-600"
                aria-hidden
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function DotAddVisual({
  leftTarget,
  rightTarget,
  maxDots = 10,
}: {
  leftTarget: number;
  rightTarget: number;
  maxDots?: number;
}) {
  const [leftOn, setLeftOn] = useState<boolean[]>(
    Array.from({ length: maxDots }, () => false)
  );
  const [rightOn, setRightOn] = useState<boolean[]>(
    Array.from({ length: maxDots }, () => false)
  );

  function toggle(side: "left" | "right", idx: number) {
    if (side === "left") {
      setLeftOn((prev) => prev.map((v, i) => (i === idx ? !v : v)));
    } else {
      setRightOn((prev) => prev.map((v, i) => (i === idx ? !v : v)));
    }
  }

  function clear() {
    setLeftOn(Array.from({ length: maxDots }, () => false));
    setRightOn(Array.from({ length: maxDots }, () => false));
  }

  return (
    <div className="rounded-2xl border border-slate-600 bg-slate-700/50 p-5 mb-4">
      <div className="text-sm text-slate-400 mb-3">
        Click dots to show <span className="font-bold text-white">{leftTarget}</span> +{" "}
        <span className="font-bold text-white">{rightTarget}</span>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <div className="flex flex-wrap gap-2 justify-center">
          {leftOn.map((on, i) => (
            <button
              key={`left-${i}`}
              type="button"
              onClick={() => toggle("left", i)}
              className={[
                "h-8 w-8 rounded-full border transition",
                on
                  ? "bg-teal-500 border-teal-400"
                  : "bg-slate-700 border-slate-500 hover:bg-slate-600",
              ].join(" ")}
            />
          ))}
        </div>
        <div className="text-4xl font-extrabold text-slate-400 select-none">+</div>
        <div className="flex flex-wrap gap-2 justify-center">
          {rightOn.map((on, i) => (
            <button
              key={`right-${i}`}
              type="button"
              onClick={() => toggle("right", i)}
              className={[
                "h-8 w-8 rounded-full border transition",
                on
                  ? "bg-teal-500 border-teal-400"
                  : "bg-slate-700 border-slate-500 hover:bg-slate-600",
              ].join(" ")}
            />
          ))}
        </div>
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={clear}
          className="px-3 py-2 rounded-xl bg-slate-700 text-slate-300 font-bold hover:bg-slate-600 transition border border-slate-600"
        >
          Clear
        </button>
      </div>
    </div>
  );
}

function GroupCountersVisual({
  totalCounters,
  groupSize,
  selectTarget,
}: {
  totalCounters: number;
  groupSize: number;
  selectTarget: number;
}) {
  const [selected, setSelected] = useState<boolean[]>(
    Array.from({ length: totalCounters }, () => false)
  );

  function toggle(idx: number) {
    setSelected((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  }

  function clear() {
    setSelected(Array.from({ length: totalCounters }, () => false));
  }

  return (
    <div className="rounded-2xl border border-slate-600 bg-slate-700/50 p-5 mb-4">
      <div className="text-sm text-slate-400 mb-3">
        Click counters to show <b className="text-white">{selectTarget}</b> counters grouped in{" "}
        <b className="text-white">{groupSize}s</b>
      </div>

      <div
        className="grid gap-2 justify-center"
        style={{ gridTemplateColumns: "repeat(6, 1fr)" }}
      >
        {selected.map((on, i) => (
          <button
            key={i}
            type="button"
            onClick={() => toggle(i)}
            className={[
              "h-10 w-10 rounded-full border transition",
              on
                ? "bg-teal-500 border-teal-400"
                : "bg-slate-700 border-slate-500 hover:bg-slate-600",
            ].join(" ")}
          />
        ))}
      </div>

      <div className="mt-4 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={clear}
          className="px-3 py-2 rounded-xl bg-slate-700 text-slate-300 font-bold hover:bg-slate-600 transition border border-slate-600"
        >
          Clear
        </button>
      </div>
    </div>
  );
}

export default function PostTestPageWrapper() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-950">
          <p className="text-slate-500">Loading…</p>
        </div>
      }
    >
      <AssessmentRoute />
    </Suspense>
  );
}

function AssessmentRoute() {
  const params=useSearchParams();
  if (["Year 7","Year 8"].includes(params.get("year")??"") && params.get("realm_id")==="statistics") return <StatisticsExtensionAssessment key={`posttest-${params.get("year")}`} level={params.get("year")==="Year 8"?8:7} form="posttest"/>;
  if (["Year 7","Year 8"].includes(params.get("year")??"") && params.get("realm_id")==="chance") return <ChanceExtensionAssessment key={`posttest-${params.get("year")}`} level={params.get("year")==="Year 8"?8:7} form="posttest"/>;
  if (["Year 7","Year 8"].includes(params.get("year")??"") && params.get("realm_id")==="pattern") return <PatternExtensionAssessment key={`posttest-${params.get("year")}`} level={params.get("year")==="Year 8"?8:7} form="posttest"/>;
  if (["Year 7","Year 8"].includes(params.get("year")??"") && params.get("realm_id")==="space") return <SpaceExtensionAssessment key={`posttest-${params.get("year")}`} level={params.get("year")==="Year 8"?8:7} form="posttest"/>;
  if (["Year 7","Year 8"].includes(params.get("year")??"") && params.get("realm_id")==="measurement") return <MeasurementExtensionAssessment key={`posttest-${params.get("year")}`} level={params.get("year")==="Year 8"?8:7} form="posttest"/>;
  return ["Year 7","Year 8"].includes(params.get("year")??"") && (params.get("realm_id")??"number")==="number"
    ? <NumberExtensionAssessment key={`posttest-${params.get("year")}`} level={params.get("year")==="Year 8"?8:7} form="posttest"/> : <PostTestPage/>;
}

function PostTestPage() {
  const router = useRouter();
  const params = useSearchParams();
  const year = params.get("year") ?? "Year 3";
  const realmId = params.get("realm_id") ?? undefined;
  if (realmId !== undefined && realmId !== "number" && realmId !== "measurement" && realmId !== "space" && realmId !== "statistics" && realmId !== "pattern" && realmId !== "chance") {
    throw new Error(`Unsupported post-test realm: ${realmId}`);
  }
  const progressRealmId =
    realmId === "measurement" ? "measurement" : realmId === "space" ? "space" : realmId === "statistics" ? "statistics" : realmId === "pattern" ? "pattern" : realmId === "chance" ? "chance" : "number";
  const localProgressRealmId = progressRealmId as ProgressRealmScope;
  // Final week is realm-specific: Measurelands = 8, Number Nexus = 12. Never
  // hardcode 12 for a realm-aware assessment (that leaks a Number assumption).
  const lastWeek = getLastProgramWeek(progressRealmId, year);
  const legendRealmId = normalizeLegendRealmId(realmId);
  const theme = getRealmTheme(realmId);
  const studentLevelLabel = formatStudentLevelLabel(year);
  const reviewBank = params.get("review_bank");
  const starpathCandidateReviewRequested = progressRealmId === "space"
    && year === "Prep"
    && reviewBank === "ground-starpath-rc1";
  const starpathLevel1CandidateRequested = progressRealmId === "space"
    && year === "Year 1"
    && reviewBank === "level1-starpath-post-rc1";
  const candidateReviewRequested = (progressRealmId === "number" && year === "Year 6" && reviewBank === "year6-number-post-rc1")
    || starpathCandidateReviewRequested
    || starpathLevel1CandidateRequested;
  const [candidateReviewEnabled, setCandidateReviewEnabled] = useState(false);

  useEffect(() => {
    setCandidateReviewEnabled(candidateReviewRequested && isDemoPreviewMode());
  }, [candidateReviewRequested]);

  const [chanceReleaseVersion,setChanceReleaseVersion]=useState<0|1>(1);
  const [patternReleaseVersion,setPatternReleaseVersion]=useState<0|1>(1);
  const [statisticsReleaseVersion,setStatisticsReleaseVersion]=useState<0|1>(1);
  const [spaceReleaseVersion,setSpaceReleaseVersion]=useState<0|1>(1);
  const [groundMeasurementVersion,setGroundMeasurementVersion]=useState<3|4>(4);
  const [year1MeasurementVersion,setYear1MeasurementVersion]=useState<3|4>(4);
  const [year2MeasurementVersion,setYear2MeasurementVersion]=useState<3|4>(4);
  const [year5MeasurementVersion,setYear5MeasurementVersion]=useState<3|4>(4);
  const [measurementReleaseVersion,setMeasurementReleaseVersion]=useState<0|1>(1);
  const [year6MeasurementVersion,setYear6MeasurementVersion]=useState<3|4>(4);
  const [groundNumberVersion,setGroundNumberVersion]=useState<1|3>(3);
  const [numberLevel1Version, setNumberLevel1Version] = useState<2 | 3 | 5>(2);
  // Until the recorded baseline is restored, Level 2 stays on the original pair.
  const [numberLevel2Version, setNumberLevel2Version] = useState<2 | 3>(2);
  const [numberLevel4Version, setNumberLevel4Version] = useState<2 | 3>(2);
  const [numberLevel5Version, setNumberLevel5Version] = useState<2 | 3>(2);
  const [numberLevel6Version, setNumberLevel6Version] = useState<2 | 3>(2);
  const [numberLevel3Version, setNumberLevel3Version] = useState<2 | 3>(2);
  const questions = useMemo<Question[]>(
    () => candidateReviewEnabled
      ? starpathCandidateReviewRequested
        ? [...GROUND_STARPATH_INDEPENDENT_POSTTEST_ITEMS] as unknown as Question[]
        : starpathLevel1CandidateRequested
          ? [...LEVEL1_STARPATH_INDEPENDENT_POSTTEST_ITEMS] as unknown as Question[]
        : [...YEAR6_NUMBER_NEXUS_INDEPENDENT_POSTTEST_ITEMS] as unknown as Question[]
      : getPosttestForYearLabel(year, progressRealmId, numberLevel1Version,groundNumberVersion,numberLevel2Version,numberLevel4Version,numberLevel5Version,numberLevel6Version,numberLevel3Version,groundMeasurementVersion,year1MeasurementVersion,year2MeasurementVersion,year5MeasurementVersion,year6MeasurementVersion,measurementReleaseVersion,spaceReleaseVersion,statisticsReleaseVersion,patternReleaseVersion,chanceReleaseVersion)?.questions ?? [],
    [candidateReviewEnabled, starpathCandidateReviewRequested, starpathLevel1CandidateRequested, year, progressRealmId, numberLevel1Version,groundNumberVersion,numberLevel2Version,numberLevel4Version,numberLevel5Version,numberLevel6Version,numberLevel3Version,groundMeasurementVersion,year1MeasurementVersion,year2MeasurementVersion,year5MeasurementVersion,year6MeasurementVersion,measurementReleaseVersion,spaceReleaseVersion,statisticsReleaseVersion,patternReleaseVersion,chanceReleaseVersion],
  );

  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [assessmentStartedAt, setAssessmentStartedAt] = useState(() => Date.now());
  const [posttestReviewItems, setPosttestReviewItems] = useState<MistakeReviewItem[]>([]);
  const [pendingResultsUrl, setPendingResultsUrl] = useState<string | null>(null);
  const [mab, setMab] = useState<{ tens: number; ones: number }>({
    tens: 0,
    ones: 0,
  });
  const previewMode = useDemoPreviewMode();
  const [canonicalProgress, setCanonicalProgress] = useState<StudentProgress | null>(null);
  const [restoreState, setRestoreState] = useState<"loading" | "ready" | "error">(previewMode ? "ready" : "loading");
  const [restoreError, setRestoreError] = useState("");
  const [draftLoaded, setDraftLoaded] = useState(false);

  const q = questions[idx];
  const picked = answers[q?.id ?? ""] ?? "";
  const mabHasSelection = mab.tens > 0 || mab.ones > 0;

  useEffect(() => {
    if (!candidateReviewEnabled) return;
    setIdx(0);
    setAnswers({});
    setSubmitted(false);
    setPosttestReviewItems([]);
    setPendingResultsUrl(null);
  }, [candidateReviewEnabled]);

  useEffect(() => {
    if (isDemoPreviewMode()) {
      setNumberLevel1Version(5);
      setGroundNumberVersion(3);
      setNumberLevel2Version(3);
      setNumberLevel4Version(3);
    setNumberLevel5Version(3);
    setNumberLevel6Version(3);
    setNumberLevel3Version(3);
      setRestoreState("ready");
      setCanonicalProgress(readProgress(localProgressRealmId));
      return;
    }
    const studentId = typeof window !== "undefined" ? localStorage.getItem(ACTIVE_STUDENT_KEY)?.trim() : null;
    if (!studentId) {
      router.replace("/login");
      return;
    }
    let cancelled = false;
    void restoreStudentStateFromServer(studentId, localProgressRealmId)
      .then((restored) => {
        if (cancelled) return;
        const progress = restored.progress;
        if (!progress) {
          setRestoreError("Your saved program could not be found. Ask your teacher to check your placement.");
          setRestoreState("error");
          return;
        }
        if(progressRealmId==='space'){
          let draftIds:string[]|undefined;
          try{const draft=JSON.parse(localStorage.getItem(getPosttestDraftKey(progressRealmId,year))??'null');draftIds=draft?.questionIds??(draft?.answers?Object.keys(draft.answers):undefined);}catch{/* Keep the baseline version. */}
          setSpaceReleaseVersion(starpathPostReleaseVersion(year,restored.rows.flatMap(row=>row.assessment_attempts??[]),draftIds));
        }
        if(progressRealmId==='statistics'){
          let draftIds:string[]|undefined;
          try{const draft=JSON.parse(localStorage.getItem(getPosttestDraftKey(progressRealmId,year))??'null');draftIds=draft?.questionIds??(draft?.answers?Object.keys(draft.answers):undefined);}catch{/* Keep the baseline version. */}
          setChanceReleaseVersion(chancePostReleaseVersion(year,restored.rows.flatMap(row=>row.assessment_attempts??[]),draftIds));
          setPatternReleaseVersion(patternPostReleaseVersion(year,restored.rows.flatMap(row=>row.assessment_attempts??[]),draftIds));
          setStatisticsReleaseVersion(statisticaPostReleaseVersion(year,restored.rows.flatMap(row=>row.assessment_attempts??[]),draftIds));
        }
        if(progressRealmId === "measurement" && year === "Prep") {
          let draftIds:string[]|undefined;
          try { const draft=JSON.parse(localStorage.getItem(getPosttestDraftKey(progressRealmId,year))??"null");draftIds=draft?.questionIds??(draft?.answers?Object.keys(draft.answers):undefined); } catch { /* Retain baseline version. */ }
          setGroundMeasurementVersion(groundMeasurementPostVersion(restored.rows.flatMap(row=>row.assessment_attempts??[]),draftIds));
        }
        if(progressRealmId === "measurement" && year === "Year 1") {
          let draftIds:string[]|undefined;
          try { const draft=JSON.parse(localStorage.getItem(getPosttestDraftKey(progressRealmId,year))??"null");draftIds=draft?.questionIds??(draft?.answers?Object.keys(draft.answers):undefined); } catch { /* Retain baseline version. */ }
          setYear1MeasurementVersion(year1MeasurementPostVersion(restored.rows.flatMap(row=>row.assessment_attempts??[]),draftIds));
        }
        if(progressRealmId === "measurement") {
          let draftIds:string[]|undefined;
          try { const draft=JSON.parse(localStorage.getItem(getPosttestDraftKey(progressRealmId,year))??"null");draftIds=draft?.questionIds??(draft?.answers?Object.keys(draft.answers):undefined); } catch { /* Retain baseline version. */ }
          setYear2MeasurementVersion(year2MeasurementPostVersion(restored.rows.flatMap(row=>row.assessment_attempts??[]),draftIds));
          setYear5MeasurementVersion(year5MeasurementPostVersion(restored.rows.flatMap(row=>row.assessment_attempts??[]),draftIds));
          setYear6MeasurementVersion(year6MeasurementPostVersion(restored.rows.flatMap(row=>row.assessment_attempts??[]),draftIds));
          setMeasurementReleaseVersion((year==="Year 3" ? year3MeasurementPostVersion(restored.rows.flatMap(row=>row.assessment_attempts??[]),draftIds) : year==="Year 4" ? year4MeasurementPostVersion(restored.rows.flatMap(row=>row.assessment_attempts??[]),draftIds) : 4)===4?1:0);
        }
        if (progressRealmId === "number" && year === "Prep") {
          let draftIds: string[] | undefined;
          try {
            const draft=JSON.parse(localStorage.getItem(getPosttestDraftKey(progressRealmId,year))??"null");
            draftIds=draft?.questionIds??(draft?.answers?Object.keys(draft.answers):undefined);
          } catch { /* Keep baseline version when a draft cannot be read. */ }
          setGroundNumberVersion(groundNumberPostVersion(restored.rows.flatMap(row=>row.assessment_attempts??[]),draftIds));
        }
        if (progressRealmId === "number" && year === "Year 1") {
          let draftIds: string[] | undefined;
          try {
            const draft = JSON.parse(localStorage.getItem(getPosttestDraftKey(progressRealmId, year)) ?? "null");
            draftIds = draft?.questionIds ?? (draft?.answers ? Object.keys(draft.answers) : undefined);
          } catch { /* A malformed draft does not change the recorded baseline version. */ }
          setNumberLevel1Version(year1NumberPostVersion(restored.rows.flatMap(row => row.assessment_attempts ?? []), draftIds));
        }
        if (progressRealmId === "number" && year === "Year 2") {
          let draftIds: string[] | undefined;
          try {
            const draft = JSON.parse(localStorage.getItem(getPosttestDraftKey(progressRealmId, year)) ?? "null");
            draftIds = draft?.questionIds ?? (draft?.answers ? Object.keys(draft.answers) : undefined);
          } catch { /* A malformed draft does not change the recorded baseline version. */ }
          setNumberLevel2Version(year2NumberPostVersion(restored.rows.flatMap(row => row.assessment_attempts ?? []), draftIds));
        }
        if (progressRealmId === "number" && year === "Year 4") {
          let draftIds: string[] | undefined;
          try {
            const draft = JSON.parse(localStorage.getItem(getPosttestDraftKey(progressRealmId, year)) ?? "null");
            draftIds = draft?.questionIds ?? (draft?.answers ? Object.keys(draft.answers) : undefined);
          } catch { /* A malformed draft does not change the recorded baseline version. */ }
          setNumberLevel4Version(year4NumberPostVersion(restored.rows.flatMap(row => row.assessment_attempts ?? []), draftIds));
        }
        if (progressRealmId === "number" && year === "Year 5") {
          let draftIds: string[] | undefined;
          try {
            const draft = JSON.parse(localStorage.getItem(getPosttestDraftKey(progressRealmId, year)) ?? "null");
            draftIds = draft?.questionIds ?? (draft?.answers ? Object.keys(draft.answers) : undefined);
          } catch { /* A malformed draft does not change the recorded baseline version. */ }
          setNumberLevel5Version(year5NumberPostVersion(restored.rows.flatMap(row => row.assessment_attempts ?? []), draftIds));
        }
        if (progressRealmId === "number" && year === "Year 6") {
          let draftIds: string[] | undefined;
          try {
            const draft = JSON.parse(localStorage.getItem(getPosttestDraftKey(progressRealmId, year)) ?? "null");
            draftIds = draft?.questionIds ?? (draft?.answers ? Object.keys(draft.answers) : undefined);
          } catch { /* A malformed draft does not change the recorded baseline version. */ }
          setNumberLevel6Version(year6NumberPostVersion(restored.rows.flatMap(row => row.assessment_attempts ?? []), draftIds));
        }
        if (progressRealmId === "number" && year === "Year 3") {
          let draftIds: string[] | undefined;
          try {
            const draft = JSON.parse(localStorage.getItem(getPosttestDraftKey(progressRealmId, year)) ?? "null");
            draftIds = draft?.questionIds ?? (draft?.answers ? Object.keys(draft.answers) : undefined);
          } catch { /* A malformed draft does not change the recorded baseline version. */ }
          setNumberLevel3Version(year3NumberPostVersion(restored.rows.flatMap(row => row.assessment_attempts ?? []), draftIds));
        }
        setCanonicalProgress(progress);
        setRestoreState("ready");
        if (!isPlacementComplete(progress)) {
          router.replace("/home");
          return;
        }
        if (!DEMO_MODE && progress.year !== year) {
          router.replace(progressRealmId === "measurement" ? "/measurelands" : "/levels");
          return;
        }
        if (!DEMO_MODE && progress.status === "ASSIGNED_PROGRAM") {
          const store = readProgramStore();
          const hasRequiredPlan = Array.isArray(progress.requiredWeeks) && progress.requiredWeeks.length > 0;
          const eligibleForPostTest = hasRequiredPlan
            ? hasCompletedRequiredWeeks(store, year, progress.requiredWeeks, progressRealmId, progress.teacherAdvancedWeeks)
            : getWeekProgress(store, year, lastWeek, progressRealmId).lessonsCompleted.filter(Boolean).length === 3;
          if (!eligibleForPostTest) {
            const fallbackWeek = Math.max(1, Math.min(lastWeek, progress.assignedWeek ?? 1));
            router.replace(`/program?year=${encodeURIComponent(year)}&week=${fallbackWeek}&legacy=1${realmId ? `&realm_id=${encodeURIComponent(realmId)}` : ""}`);
          }
        }
      })
      .catch((error) => {
        if (cancelled || error instanceof StudentRestoreSupersededError) return;
        console.warn("[Posttest] Canonical restore failed", error);
        setRestoreError("We could not load your saved program. Check your connection and retry.");
        setRestoreState("error");
      });
    return () => { cancelled = true; };
  }, [lastWeek, localProgressRealmId, previewMode, progressRealmId, realmId, router, year]);

  useEffect(() => {
    if (restoreState !== "ready" || draftLoaded || questions.length === 0) return;
    try {
      const raw = localStorage.getItem(getPosttestDraftKey(progressRealmId, year));
      if (raw) {
        const draft = JSON.parse(raw) as { index?: unknown; answers?: unknown; startedAt?: unknown };
        if (draft.answers && typeof draft.answers === "object") {
          const validIds = new Set(questions.map((question) => question.id));
          const restoredAnswers = Object.fromEntries(
            Object.entries(draft.answers as Record<string, unknown>).flatMap(([id, value]) =>
              validIds.has(id) && typeof value === "string" ? [[id, value]] : []
            )
          );
          setAnswers(restoredAnswers);
        }
        if (typeof draft.index === "number" && Number.isInteger(draft.index)) {
          setIdx(Math.max(0, Math.min(questions.length - 1, draft.index)));
        }
        if (typeof draft.startedAt === "number" && Number.isFinite(draft.startedAt)) {
          setAssessmentStartedAt(draft.startedAt);
        }
      }
    } catch {
      localStorage.removeItem(getPosttestDraftKey(progressRealmId, year));
    } finally {
      setDraftLoaded(true);
    }
  }, [draftLoaded, progressRealmId, questions, restoreState, year]);

  useEffect(() => {
    if (!draftLoaded || submitted || questions.length === 0) return;
    localStorage.setItem(
      getPosttestDraftKey(progressRealmId, year),
      JSON.stringify({ index: idx, answers, questionIds: questions.map(q => q.id), startedAt: assessmentStartedAt })
    );
  }, [answers, assessmentStartedAt, draftLoaded, idx, progressRealmId, questions, submitted, year]);

  function pick(option: string) {
    if (!q) return;
    setAnswers((prev) => ({ ...prev, [q.id]: option }));
  }

  function clearCurrentAnswer() {
    if (!q) return;
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
  }

  function changeMab(nextMab: { tens: number; ones: number }) {
    setMab(nextMab);
    if (!q || q.type !== "mab") return;
    const nextTotal = nextMab.tens * 10 + nextMab.ones;
    const hasSelection = nextMab.tens > 0 || nextMab.ones > 0;
    setAnswers((prev) => ({
      ...prev,
      [q.id]: hasSelection ? String(nextTotal) : "",
    }));
  }

  function next() {
    if (idx < questions.length - 1) {
      setMab({ tens: 0, ones: 0 });
      setIdx((v) => v + 1);
    }
  }

  function back() {
    if (idx > 0) {
      setMab({ tens: 0, ones: 0 });
      setIdx((v) => v - 1);
    }
  }

  // "I Don't Know" — records the current question as incorrect and advances (or
  // submits on the last question). Mirrors the pre-test behaviour.
  function answerIdk() {
    if (!q) return;
    const nextAnswers = { ...answers, [q.id]: "idk" };
    setAnswers(nextAnswers);
    if (idx < questions.length - 1) {
      setMab({ tens: 0, ones: 0 });
      setIdx((v) => v + 1);
    } else {
      void submit(nextAnswers);
    }
  }

  const submittingRef = useRef(false);

  async function submit(answersOverride?: Record<string, string>) {
    if (!questions.length) return;
    if (submittingRef.current) return;
    submittingRef.current = true;

    const finalAnswers = answersOverride ?? answers;
    const studentId = typeof window !== "undefined" ? localStorage.getItem(ACTIVE_STUDENT_KEY) : null;
    const profile = analyzeAssessmentResult({
      questions,
      answers: finalAnswers,
      yearLevel: year === "Prep" ? 0 : Number(year.replace(/\D/g, "")) || 3,
      testType: "post",
      passThreshold: PASS_THRESHOLD,
      studentId,
    });
    const prev = canonicalProgress;
    const correct = profile.score;
    const percent = profile.percentage;
    const assignedWeek = profile.assignedWeek ?? prev?.assignedWeek;
    const unlockedLegends = prev?.unlockedLegends ?? [];

    const legend = getLegendForYear(year, legendRealmId);
    const didPass = posttestPassed(percent);
    const allPracticeWeeks = getProgramWeeks(progressRealmId, year);
    const nextUnlocked = didPass
      ? Array.from(new Set([...unlockedLegends, legend.id]))
      : unlockedLegends;
    const completedAt = new Date().toISOString();
    const durationSeconds = Math.max(0, Math.round((Date.now() - assessmentStartedAt) / 1000));
    const replayQuestions = questions.map((question) => ({
      ...question,
      curriculumCodes: curriculumCodesForAssessmentQuestion(progressRealmId, year, question),
    }));
    const questionResults = buildAssessmentQuestionSnapshots(
      replayQuestions,
      (snapshotQuestion) => finalAnswers[snapshotQuestion.id] ?? null,
      (snapshotQuestion, answer) =>
        isAssessmentAnswerCorrect(snapshotQuestion as Question, typeof answer === "string" ? answer : undefined),
      completedAt,
    );

    try {
      if (!studentId) throw new Error("No active student session");
      const assessmentCompletionKey = `posttest:${progressRealmId}:${year}`;
      const completionId = getOrCreateCompletionId(assessmentCompletionKey);
      const latest = {
        ...profile,
        ...assessmentEvidenceMetadata(progressRealmId, year, questions),
        assignedWeek,
        at: completedAt,
        replay_metadata: {
          started_at: new Date(assessmentStartedAt).toISOString(),
          completed_at: completedAt,
          duration_seconds: durationSeconds,
        },
      };
      const progressPayload = {
        status: didPass ? "PASSED" : "ASSIGNED_PROGRAM",
        current_week: didPass ? prev?.assignedWeek ?? null : assignedWeek ?? prev?.assignedWeek ?? 1,
        placement_complete: true,
        assigned_week: didPass ? prev?.assignedWeek ?? null : assignedWeek ?? prev?.assignedWeek ?? 1,
        required_weeks: didPass ? prev?.requiredWeeks ?? [] : [],
        optional_weeks: didPass ? prev?.optionalWeeks ?? [] : allPracticeWeeks,
        unlocked_legends: nextUnlocked,
      };
      await saveRealmAssessment(studentId, year, "posttest", {
          correct_count: correct,
          total_questions: questions.length,
          score_percent: percent,
          passed: didPass,
          placement_result: latest,
          question_results: questionResults,
          completed_at: completedAt,
        }, completionId, progressPayload, localProgressRealmId);
      const restored = await restoreStudentStateFromServer(studentId, localProgressRealmId);
      if (!restored.progress) throw new Error("Saved post-test did not produce canonical progress");
      setCanonicalProgress(restored.progress);
      clearCompletionId(assessmentCompletionKey);
      localStorage.removeItem(getPosttestDraftKey(progressRealmId, year));
    } catch (error) {
      submittingRef.current = false;
      console.warn("[PostTest] DB save failed:", error);
      window.alert("We couldn't save your post-test result yet. Please try again.");
      return;
    }

    setSubmitted(true);

    const resultsUrl = `/results?year=${encodeURIComponent(year)}&score=${correct}&total=${questions.length}&posttest=1${realmId ? `&realm_id=${encodeURIComponent(realmId)}` : ""}`;
    const reviewItems = buildPosttestPracticeReviewItems(questions, finalAnswers);
    saveAssessmentReviewState({
      year,
      realmId: localProgressRealmId,
      mode: "posttest",
      items: reviewItems,
    });
    if (reviewItems.length > 0) {
      setPosttestReviewItems(reviewItems);
      setPendingResultsUrl(resultsUrl);
      return;
    }
    router.push(resultsUrl);
  }

  if (restoreState !== "ready") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-950 p-6 text-center">
        <div>
          <p className="font-bold text-slate-200">{restoreState === "loading" ? "Loading your program..." : restoreError}</p>
          {restoreState === "error" ? <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-xl bg-teal-500 px-5 py-3 font-bold text-slate-950">Retry</button> : null}
        </div>
      </main>
    );
  }

  if (!questions.length) {
    return (
      <main className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="bg-slate-800 rounded-3xl shadow-xl p-8 w-full max-w-xl text-center border border-slate-700/60">
          <h1 className="text-2xl font-extrabold text-white mb-2">
            Post-Test coming soon
          </h1>
          <p className="text-slate-400 mb-6">
            A post-test for <span className="font-bold text-white">{studentLevelLabel}</span>{" "}
            is not available yet.
          </p>
          <button
            onClick={() => router.push(buildAssessmentReturnRoute({ year, realmId }))}
            className="w-full py-3 rounded-xl text-white font-bold transition" style={{ background: theme.ctaGradientCss }}
          >
            Back to Home
          </button>
        </div>
      </main>
    );
  }

  if (pendingResultsUrl) {
    return (
      <MistakeReviewPanel
        mode="posttest"
        realmId={realmId}
        items={posttestReviewItems}
        onFinish={() => router.push(pendingResultsUrl)}
        // A pass can open the next level, which closes this level's lessons.
        onPractice={canonicalProgress?.year === year ? (item) => {
          router.push(
            buildLessonRoute({
              yearLabel: year,
              week: item.week ?? 1,
              lessonNumber: item.lesson ?? 1,
              realmId,
            })
          );
        } : undefined}
      />
    );
  }

  const isInteractiveTask =
    (q?.type === "measurelandsTask" || q?.type === "starpathTask" || q?.type === "statisticaTask" || q?.type === "patternPeaksTask" || q?.type === "chanceHollowTask") && Boolean(q.practiceTask);
  const hasAnswer = q && chanceReleaseVisual(q) ? readyReleasedChance(q,picked) : q && patternReleaseVisual(q) ? readyReleasedPattern(q,picked) : q && statisticaReleaseVisual(q) ? readyReleasedStatistica(q,picked) : q && starpathReleaseVisual(q) ? readyReleasedStarpath(q,picked) : q?.type === "prepNumberTask" ? groundNumberHasAnswer(q,picked) :
    q?.type === "mab" ? mabHasSelection : q?.type === "numeric" ? picked.trim().length > 0 : !!picked;

  let questionContent: React.ReactNode;

  if (isInteractiveTask && q.practiceTask) {
    questionContent = (
      <MeasurelandsAssessmentTask
        key={q.id}
        questionId={q.id}
        task={q.practiceTask}
        value={picked}
        correctToken={q.correctAnswer}
        onRecord={pick}
        onClear={clearCurrentAnswer}
      />
    );
  } else if (q.type === "mab") {
    questionContent = (
      <MabPicker
        target={Number(q.answer ?? q.correctAnswer ?? 0)}
        maxTens={(q as Question & { maxTens?: number }).maxTens ?? 10}
        maxOnes={(q as Question & { maxOnes?: number }).maxOnes ?? 10}
        value={mab}
        onChange={changeMab}
      />
    );
  } else if (q.type === "numberLine") {
    questionContent = (
      <div className="mt-4">
        <div className="relative w-full h-20">
          <div className="absolute left-0 right-0 top-1/2 h-1 bg-slate-600 rounded" />
          <div className="absolute left-0 top-[55%] text-xs text-slate-400">
            {(q as Question & { min?: number }).min}
          </div>
          <div className="absolute right-0 top-[55%] text-xs text-slate-400">
            {(q as Question & { max?: number }).max}
          </div>

          {(((q.options ?? []) as number[])).map((n) => {
            const qMin = (q as Question & { min?: number }).min ?? 0;
            const qMax = (q as Question & { max?: number }).max ?? 100;
            const pct = ((n - qMin) / (qMax - qMin)) * 100;
            const isSelected = picked === String(n);

            return (
              <button
                key={n}
                onClick={() => pick(String(n))}
                className={[
                  "absolute top-1/2 -translate-y-1/2 -translate-x-1/2",
                  "w-14 h-14 rounded-full border-2 font-extrabold transition",
                  isSelected
                    ? "border-teal-500 bg-teal-500/20 text-teal-300"
                    : "border-slate-500 bg-slate-700 hover:bg-slate-600 text-slate-300",
                ].join(" ")}
                style={{ left: `${pct}%` }}
              >
                {n}
              </button>
            );
          })}
        </div>
        <div className="mt-3 text-sm text-slate-400">Tap the correct point on the line.</div>
      </div>
    );
  } else if (q.type === "groups") {
    questionContent = (
      <div className="grid gap-4">
        {((q.options ?? []) as Array<{ id: string; label: string; groups: number[] }>).map((opt) => {
          const isSelected = picked === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => pick(opt.id)}
              className={[
                "w-full rounded-2xl border p-5 text-left transition",
                isSelected
                  ? "border-teal-500 bg-teal-500/10"
                  : "border-slate-600 bg-slate-700/50 hover:bg-slate-700",
              ].join(" ")}
            >
              <div className="text-lg font-extrabold text-white mb-3">{opt.label}</div>
              <GroupsVisual groups={opt.groups} />
            </button>
          );
        })}
      </div>
    );
  } else {
    const visual =
      typeof q.visual === "object" && q.visual !== null
        ? (q.visual as Record<string, unknown>)
        : undefined;

    questionContent = (
      <>
        {visual?.type === "dot_add" ? (
          <DotAddVisual
            leftTarget={Number(visual.leftTarget)}
            rightTarget={Number(visual.rightTarget)}
            maxDots={Number(visual.maxDots ?? 10)}
          />
        ) : visual?.type === "group_counters" &&
          visual.groupSize !== undefined &&
          visual.selectTarget !== undefined &&
          !((q.options ?? []) as Array<string | { groups?: number[] }>).some(
            (opt) => typeof opt !== "string" && opt.groups
          ) ? (
          <GroupCountersVisual
            totalCounters={Number(visual.totalCounters)}
            groupSize={Number(visual.groupSize)}
            selectTarget={Number(visual.selectTarget)}
          />
        ) : null}
        <AssessmentQuestionCard question={q} value={picked} onChange={pick} realmId={realmId} />
      </>
    );
  }

  return (
    <>
      <ActiveLearningTracker
        context="posttest"
        level={year}
        realmId={progressRealmId}
        questionId={q?.id ?? null}
        questionText={q?.prompt ?? null}
        questionIndex={idx}
        totalQuestions={questions.length}
        questionsAnswered={Object.values(answers).filter((answer) => answer !== "").length}
      />
      <ReadAloudRateProvider rate={realmId === "space" ? 0.85 : undefined}>
        <AssessmentShell
          testType="Post-Test"
          year={year}
          currentIndex={idx}
          totalQuestions={questions.length}
          subtitle={`Complete all ${questions.length} questions to unlock your Legend (${PASS_THRESHOLD}%+)`}
          questionPrompt={q.prompt}
          promptAction={isInteractiveTask ? undefined : <ReadAloudBtn text={assessmentSpokenPrompt(q)} />}
          questionContent={questionContent}
          hasAnswer={hasAnswer}
          isLast={idx === questions.length - 1}
          submitted={submitted}
          onBack={back}
          onNext={next}
          onSubmit={() => submit()}
          onIdk={answerIdk}
          onExit={() => router.push(isDemoPreviewMode() ? `/demo-review?realm=${progressRealmId}&year=${encodeURIComponent(year)}` : buildAssessmentReturnRoute({ year, realmId }))}
          wideContent={isInteractiveTask || (!!chanceReleaseVisual(q)||!!patternReleaseVisual(q)||!!starpathReleaseVisual(q)||!!statisticaReleaseVisual(q))}
          hidePrompt={isInteractiveTask || (!!chanceReleaseVisual(q)||!!patternReleaseVisual(q)||!!starpathReleaseVisual(q)||!!statisticaReleaseVisual(q))}
          lightSurface={isInteractiveTask}
          answeredFlags={questions.map((qq) => {
            const a = answers[qq.id];
            return chanceReleaseVisual(qq) ? readyReleasedChance(qq,a) : patternReleaseVisual(qq) ? readyReleasedPattern(qq,a) : statisticaReleaseVisual(qq) ? readyReleasedStatistica(qq,a) : starpathReleaseVisual(qq) ? readyReleasedStarpath(qq,a) : qq.type === "prepNumberTask" ? groundNumberHasAnswer(qq,a) : a !== undefined && a !== "";
          })}
          onJump={(i) => {
            setMab({ tens: 0, ones: 0 });
            setIdx(i);
          }}
          realmId={realmId}
        />
      </ReadAloudRateProvider>
    </>
  );
}
