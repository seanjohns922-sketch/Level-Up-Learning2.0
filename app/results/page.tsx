"use client";

import { comparableAssessmentGrowth, hasComparableAssessmentGrowth, isGroundBaseline } from "@/lib/assessment-growth";
import { useInBrowser } from "@/lib/use-in-browser";
import { PostTestNotYet, postTestNotYetMessage } from "@/components/assessment/PostTestNotYet";
import type { RealmLessonThemeId } from "@/components/lesson/RealmLessonHome";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BookOpen, Library, Map as MapIcon } from "lucide-react";
import { getLegendById, getLegendForYear, getLegendIdsBeforeYear, getLegendIdsUpToYear, normalizeLegendRealmId } from "@/data/legends";
import { isPlacementComplete, readProgress, ACTIVE_STUDENT_KEY, type ProgressRealmScope, type StudentProgress } from "@/data/progress";
import { restoreStudentStateFromServer, StudentRestoreSupersededError, type StudentProgressSnapshotRow } from "@/lib/student-progress-sync";
import LegendUnlockReveal from "@/components/LegendUnlockReveal";
import FogClearCinematic from "@/components/lesson/FogClearCinematic";
import { getFogProgress } from "@/lib/fog-progress";
import type { AssessmentResultProfile } from "@/data/assessments/analysis";
import { hasSeenLegendUnlockVideo } from "@/lib/legend-video-state";
import { getProgramWeeks, normalizeWeekList } from "@/lib/program-progress";
import { nextLevelAfter } from "@/lib/next-level";
import { formatStudentLevelLabel } from "@/lib/studentLevelLabel";
import { resolveRealmEntryRoute } from "@/lib/realm-entry";
import MistakeReviewPanel from "@/components/review/MistakeReviewPanel";
import { loadAssessmentReviewItems } from "@/lib/assessment-review-state";
import { buildLessonRoute } from "@/lib/lesson-routing";
import { ASSESSMENT_THRESHOLDS } from "@/lib/assessment-rules";
import { isDemoPreviewMode } from "@/lib/demo-mode";
import { getWorld3DReturnPathForPosttest, realmWeekGateHref } from "@/lib/world3d/return-context";
import AssessmentFinish from "@/components/assessment/AssessmentFinish";
import RealmOpenFinish from "@/components/assessment/RealmOpenFinish";
import { reliqRealmName } from "@/components/brand/ReliqRealmLogo";
import { realmOpenFirstLegend } from "@/lib/realm-open";
import { hasSeenRealmOpen } from "@/lib/realm-open-state";
import type { FinishAction } from "@/components/finish/FinishParts";
const POSTTEST_PASS_THRESHOLD = ASSESSMENT_THRESHOLDS.posttestPassPercent;
const PRETEST_PASS_THRESHOLD = ASSESSMENT_THRESHOLDS.pretestPassPercent;

/** Only a student's starting level has a pre-test. */
const NO_PRETEST_NOTE = "You didn't need a pre-test for this level, so there's no earlier score to compare.";


type SkillGrowthRow = {
  skillId: string;
  skillLabel: string;
  strand: string;
  difficultyBand: string | undefined;
  preAccuracy: number;
  postAccuracy: number;
  improvement: number;
  incorrectCount: number;
};

function getLowestRecommendedWeek(profile: AssessmentResultProfile | null) {
  if (!profile?.recommendedWeeks?.length) return undefined;
  return Math.min(...profile.recommendedWeeks);
}

function getAssignedReviewWeek(profile: AssessmentResultProfile | null) {
  return profile?.assignedWeek ?? getLowestRecommendedWeek(profile);
}

function getRealmHomeRoute(realmId: string | undefined, year: string): string {
  if (realmId === "measurement") return "/measurelands";
  if (realmId === "space") return `/starpath?level=${encodeURIComponent(year)}`;
  if (realmId === "statistics") return "/statistica";
  if (realmId === "pattern") return "/pattern-peaks";
  if (realmId === "chance") return "/chance-hollow";
  // Number Nexus is the first realm students meet, straight from the welcome page: send them
  // into the hub to explore, not into the Tower.
  return "/world";
}

function accuracyForSkill(item: { correctCount: number; total: number }) {
  if (!item.total) return 0;
  return Math.round((item.correctCount / item.total) * 100);
}

function buildSkillGrowth(
  preProfile: AssessmentResultProfile | null,
  postProfile: AssessmentResultProfile | null
): SkillGrowthRow[] {
  if (!preProfile || !postProfile) return [];

  const preMap = new Map(
    [...preProfile.strengths, ...preProfile.weakAreas].map((item) => [item.skillId, item])
  );
  const postItems = [...postProfile.strengths, ...postProfile.weakAreas];
  const postMap = new Map(postItems.map((item) => [item.skillId, item]));
  const skillIds = new Set([...preMap.keys(), ...postMap.keys()]);

  const rows = [...skillIds]
    .map((skillId) => {
      const pre = preMap.get(skillId);
      const post = postMap.get(skillId);
      const base = post ?? pre;
      if (!base) return null;
      const preAccuracy = pre ? accuracyForSkill(pre) : 0;
      const postAccuracy = post ? accuracyForSkill(post) : 0;
      return {
        skillId,
        skillLabel: base.skillLabel,
        strand: base.strand,
        difficultyBand: base.difficultyBand,
        preAccuracy,
        postAccuracy,
        improvement: postAccuracy - preAccuracy,
        incorrectCount: post?.incorrectCount ?? 0,
      };
    })
    .filter((item): item is SkillGrowthRow => item !== null);

  return rows.sort((a, b) => b.improvement - a.improvement || a.incorrectCount - b.incorrectCount);
}

function assessmentProfileFromRow(value: unknown): AssessmentResultProfile | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const profile = value as Partial<AssessmentResultProfile>;
  return typeof profile.score === "number" && typeof profile.total === "number" && typeof profile.percentage === "number"
    ? profile as AssessmentResultProfile
    : null;
}

const RESULTS_LOADING = <div className="min-h-screen flex items-center justify-center"><p className="text-muted-foreground">Loading…</p></div>;

export default function ResultsPageWrapper() {
  return <Suspense fallback={RESULTS_LOADING}><ResultsInBrowser /></Suspense>;
}

/** Results are built from saved progress, so they render only in the browser (no server/browser mismatch). */
function ResultsInBrowser() {
  return useInBrowser() ? <ResultsPage /> : RESULTS_LOADING;
}

function ResultsPage() {
  const router = useRouter();
  const sp = useSearchParams();

  const year = sp.get("year") ?? "Year 3";
  const realmId = sp.get("realm_id") ?? undefined;
  const progressRealmId =
    (realmId === "measurement" ? "measurement" : realmId === "space" ? "space" : realmId === "statistics" ? "statistics" : realmId === "pattern" ? "pattern" : realmId === "chance" ? "chance" : "number") as ProgressRealmScope;
  const legendRealmId = normalizeLegendRealmId(realmId);
  const realmParam = realmId ? `&realm_id=${encodeURIComponent(realmId)}` : "";
  const studentLevelLabel = formatStudentLevelLabel(year);
  const queryScore = Number(sp.get("score") ?? "0");
  const queryTotal = Number(sp.get("total") ?? "0");
  const source = sp.get("source") ?? "pretest";
  const isPostTest = sp.get("posttest") === "1";
  const previewMode = isDemoPreviewMode();
  const assessmentReviewItems = source === "program_complete" ? [] : loadAssessmentReviewItems({
      year,
      realmId: progressRealmId,
      mode: isPostTest ? "posttest" : "pretest",
    });
  const [showAssessmentReview, setShowAssessmentReview] = useState(false);
  const initialPreviewProgress = previewMode ? readProgress(progressRealmId) : null;
  const [canonicalProgress, setCanonicalProgress] = useState<StudentProgress | null>(initialPreviewProgress);
  const [storedPretestProfile, setStoredPretestProfile] = useState<AssessmentResultProfile | null>(initialPreviewProgress?.lastPreTestProfile ?? null);
  const [storedPosttestProfile, setStoredPosttestProfile] = useState<AssessmentResultProfile | null>(initialPreviewProgress?.lastPostTestProfile ?? null);
  const [restoreState, setRestoreState] = useState<"loading" | "ready" | "error">(previewMode ? "ready" : "loading");
  const [restoreError, setRestoreError] = useState("");
  const [growthNote, setGrowthNote] = useState<string | null>(null);
  // Read once, so the realm opening stays up after it marks itself seen.
  const [realmOpenUnseen] = useState(() => !hasSeenRealmOpen(progressRealmId, year));

  useEffect(() => {
    if (previewMode) return;
    let cancelled = false;
    async function restore() {
      const studentId = typeof window !== "undefined" ? localStorage.getItem(ACTIVE_STUDENT_KEY)?.trim() : null;
      await Promise.resolve();
      if (!studentId) {
        if (!cancelled) {
          setRestoreError("Your student session has expired. Please log in again.");
          setRestoreState("error");
        }
        return;
      }
      try {
        const restored = await restoreStudentStateFromServer(studentId, progressRealmId);
        if (cancelled) return;
        const levelRow = restored.rows.find((row: StudentProgressSnapshotRow) => row.year === year);
        const preProfile = assessmentProfileFromRow(levelRow?.pretest_profile);
        const postProfile = assessmentProfileFromRow(levelRow?.posttest_profile);
        const requestedProfile = isPostTest ? postProfile : preProfile;
        if (!restored.progress || (!requestedProfile && source !== "program_complete")) {
          setRestoreError("Canonical assessment results were not found for this student and level.");
          setRestoreState("error");
          return;
        }
        if (source === "program_complete") {
          setRestoreError("This legacy program result is no longer available. Return to your realm to continue.");
          setRestoreState("error");
          return;
        }
        setCanonicalProgress(restored.progress);
        if (hasComparableAssessmentGrowth(progressRealmId, year) && isPostTest) {
          const comparison = comparableAssessmentGrowth(levelRow?.assessment_attempts ?? [], progressRealmId, year);
          setStoredPretestProfile(comparison.change !== null && comparison.baseline ? assessmentProfileFromRow(comparison.baseline.placementResult) : null);
          setGrowthNote(!comparison.baseline ? NO_PRETEST_NOTE : comparison.reason ?? `${comparison.days} days between assessments`);
        } else setStoredPretestProfile(preProfile);
        setStoredPosttestProfile(postProfile);
        setRestoreState("ready");
      } catch (error) {
        if (cancelled || error instanceof StudentRestoreSupersededError) return;
        console.warn("[Results] Canonical restore failed", error);
        setRestoreError("We could not load your saved result. Check your connection and retry.");
        setRestoreState("error");
      }
    }
    void restore();
    return () => { cancelled = true; };
  }, [isPostTest, previewMode, progressRealmId, source, year]);

  const activeProfile = isPostTest ? storedPosttestProfile : storedPretestProfile;
  const score = activeProfile?.score ?? (previewMode ? queryScore : 0);
  const total = activeProfile?.total ?? (previewMode ? queryTotal : 0);
  const scorePercent = useMemo(() => {
    if (activeProfile) return activeProfile.percentage;
    if (!total || total <= 0) return 0;
    return Math.round((score / total) * 100);
  }, [activeProfile, score, total]);

  const baselineOnly = isGroundBaseline(progressRealmId, year) && !isPostTest;
  const passedByPretest = !baselineOnly && !isPostTest && scorePercent >= PRETEST_PASS_THRESHOLD;
  const passedByPosttest = isPostTest && scorePercent >= POSTTEST_PASS_THRESHOLD;
  const [fogCinematicDismissed, setFogCinematicDismissed] = useState(false);
  const showFogCinematic = passedByPosttest && !fogCinematicDismissed;
  const passedByProgram = previewMode && source === "program_complete";
  const passed = passedByPretest || passedByPosttest || passedByProgram;
  const displayPercent = passedByProgram ? 100 : scorePercent;
  const nextYear = nextLevelAfter(year);
  const nextStudentLevelLabel = nextYear ? formatStudentLevelLabel(nextYear) : null;
  // Passing the post-test starts the next level at Week 1, with no pre-test.
  const openedLevelLabel = passedByPosttest && nextYear !== null && canonicalProgress?.year === nextYear && isPlacementComplete(canonicalProgress)
    ? nextStudentLevelLabel
    : null;

  const legend = getLegendForYear(year, legendRealmId);
  const skillGrowth = buildSkillGrowth(storedPretestProfile, storedPosttestProfile);
  const strongestGrowth = skillGrowth.find((item) => item.improvement > 0) ?? null;
  const keepPractising =
    [...skillGrowth]
      .sort((a, b) => a.postAccuracy - b.postAccuracy || a.improvement - b.improvement)
      .find((item) => item.postAccuracy < 100) ?? null;
  const initialProgress = canonicalProgress;
  const [unlockDismissed, setUnlockDismissed] = useState(false);
  const unlockTargets = (() => {
    if (passedByPretest) return getLegendIdsUpToYear(year, legendRealmId);
    if (!isPostTest) return getLegendIdsBeforeYear(year, legendRealmId); // failed pretest → unlock all prior years
    return passedByPosttest ? [legend.id] : [];
  })();

  // The card shown is the highest one unlocked. Realms that start later (Pattern Peaks and Chance Hollow
  // start at Level 3) have no earlier card, so a failed first pre-test there unlocks nothing and shows no card.
  const unlockDisplayLegend = unlockTargets.length ? getLegendById(unlockTargets[unlockTargets.length - 1]) : null;

  const shouldShowUnlock =
    unlockDisplayLegend !== null &&
    unlockTargets.some((id) => !(initialProgress?.unlockedLegends ?? []).includes(id)) &&
    !hasSeenLegendUnlockVideo(unlockDisplayLegend.id) &&
    !unlockDismissed;
  const isFailedPretest = !isPostTest && !passedByPretest;
  const requiresFullPathway = baselineOnly || (isFailedPretest && scorePercent < 50);
  const diagnosticRequiredWeeks = !isPostTest
    ? normalizeWeekList(storedPretestProfile?.recommendedWeeks, progressRealmId, year)
    : [];
  // Full-pathway weeks are realm-specific (Measurelands = 8, Number = 12).
  const allProgramWeeks = getProgramWeeks(progressRealmId, year);
  const requiredWeeks = (() => {
    if (isPostTest) return [];
    if (!isFailedPretest) return [];
    if (requiresFullPathway || diagnosticRequiredWeeks.length === 0) return allProgramWeeks;
    return diagnosticRequiredWeeks;
  })();

  const posttestReturnPath = isPostTest
    ? getWorld3DReturnPathForPosttest({ realmId: progressRealmId, level: year })
    : null;
  function goHome() { router.push(posttestReturnPath ?? getRealmHomeRoute(realmId, year)); }
  const assignedStartWeek = baselineOnly ? 1 : isPostTest
    ? getAssignedReviewWeek(storedPosttestProfile) ?? 1
    : getAssignedReviewWeek(storedPretestProfile) ?? 1;

  /** Into the realm's 3D world, standing at the gate of the week the pathway starts with, facing it. */
  function goProgram() {
    router.push(realmWeekGateHref(progressRealmId, year, assignedStartWeek, previewMode));
  }
  function goNextPretest() {
    if (!nextYear) {
      router.push("/legends");
      return;
    }
    router.push(`/pretest?year=${encodeURIComponent(nextYear)}${realmParam}`);
  }
  function goNextLevel() {
    router.push(resolveRealmEntryRoute({ realmId: progressRealmId, progress: canonicalProgress, fallbackYear: year, introSeen: true }));
  }
  function goRetryPostTest() {
    router.push(`/posttest?year=${encodeURIComponent(year)}${realmParam}`);
  }
  function goLegends() { router.push("/legends"); }

  // The RELIQ card's Continue: the next thing to do, never back to this page.
  const revealContinue = passedByPretest
    ? nextYear
      ? { detail: `${formatStudentLevelLabel(nextYear)} pre-test`, go: goNextPretest }
      : { detail: "Back to your realm", go: goHome }
    : passedByPosttest
      ? openedLevelLabel
        ? { detail: `Start ${openedLevelLabel}`, go: goNextLevel }
        : { detail: "Back to your realm", go: goHome }
      : { detail: `Week ${assignedStartWeek} · Lesson 1`, go: goProgram };

  // The headline and line under it, by result.
  const getMessage = () => {
    if (baselineOnly) return { title: "Starting Point Recorded", sub: "Your first score is saved. Start your Ground program and see what you learn." };
    if (passed) return { title: isPostTest ? "Level Mastered" : "Pre-Test Passed", sub: isPostTest ? `You've proven your skills. Your RELIQ card is yours${openedLevelLabel ? ` and ${openedLevelLabel} is open` : ""}.` : nextStudentLevelLabel ? `Strong result. You can skip ${studentLevelLabel} and try ${nextStudentLevelLabel}.` : "Strong result. Every RELIQ card is ready to collect." };
    if (isPostTest) {
      const notYet = postTestNotYetMessage(score, total, scorePercent);
      return { title: notYet.title, sub: notYet.sub };
    }
    if (scorePercent >= 70) return { title: "Nearly There", sub: "Strong attempt. Your personalised program will close the gap." };
    return { title: "Program Assigned", sub: "Your learning path is ready — work through it week by week." };
  };
  const msg = getMessage();
  const topStrengths = storedPosttestProfile?.strengths?.slice(0, 3) ?? [];
  const topWeakAreas = storedPosttestProfile?.weakAreas?.slice(0, 3) ?? [];
  const assignedReviewWeek = getAssignedReviewWeek(storedPosttestProfile);

  function goAssignedWeek() {
    const week = assignedReviewWeek ?? 1;
    const qs = new URLSearchParams({ year, week: String(week) }).toString();
    router.push(`/program?${qs}&legacy=1${realmParam}`);
  }

  const realmSpokenName = reliqRealmName(progressRealmId) ?? "Number Nexus";
  // A first pre-test, not passed, where the realm's cards begin: no earlier card to reveal, so the realm opens.
  const realmOpenLegend = realmOpenUnseen ? realmOpenFirstLegend({ yearLabel: year, realmId: legendRealmId, isPostTest, passed }) : null;
  const levelNumber = year === "Prep" ? 0 : Number.parseInt(year.replace(/\D/g, ""), 10) || 1;
  const finishCopy = baselineOnly
    ? { kicker: "STARTING POINT", title: "Your path is ready!" }
    : passed
      ? isPostTest || passedByProgram
        ? { kicker: isPostTest ? "POST-TEST PASSED" : "PROGRAM COMPLETE", title: `${studentLevelLabel} mastered!` }
        : { kicker: "PRE-TEST PASSED", title: levelNumber <= 2 ? "You know this!" : `${studentLevelLabel} mastered!` }
      : { kicker: `${studentLevelLabel.toUpperCase()} PRE-TEST`, title: scorePercent >= 70 ? "Nearly there!" : "Your path is ready!" };
  const reliqsAction: FinishAction = { label: "My RELIQS", icon: Library, onClick: goLegends };
  const backAction: FinishAction = { label: "Back to your realm", onClick: goHome };
  const reviewAction: FinishAction | null = assessmentReviewItems.length > 0 ? { label: "My answers", icon: BookOpen, onClick: () => setShowAssessmentReview(true) } : null;
  const finishActions: { primary: FinishAction; secondary: FinishAction[] } = passed
    ? isPostTest || passedByProgram
      ? openedLevelLabel
        ? { primary: { label: `Start ${openedLevelLabel}`, detail: "Week 1 · Lesson 1", onClick: goNextLevel }, secondary: [reliqsAction, backAction] }
        : { primary: reliqsAction, secondary: [backAction] }
      : nextStudentLevelLabel
        ? { primary: { label: `${nextStudentLevelLabel} pre-test`, detail: "Show what you know", onClick: goNextPretest }, secondary: [reliqsAction, backAction] }
        : { primary: backAction, secondary: [reliqsAction] }
    : {
        primary: { label: requiresFullPathway ? "Start the full pathway" : `Start Week ${assignedStartWeek}`, detail: `Go to the Week ${assignedStartWeek} gate`, icon: MapIcon, onClick: goProgram },
        secondary: reviewAction ? [reviewAction, backAction] : [backAction],
      };
  const resultActions = `You can choose ${[finishActions.primary, ...finishActions.secondary].map((action) => action.label).join(", or ")}.`;
  const nextSteps = isPostTest && !passed
    ? [
        assignedReviewWeek ? `Start with Week ${assignedReviewWeek}.` : "Replay the weeks you found tricky.",
        "Then retry the post-test.",
        `Score ${POSTTEST_PASS_THRESHOLD} percent or more to unlock your RELIQ card.`,
        "The plan is only a suggestion. You can do any lesson, and retry the post-test whenever you're ready.",
      ]
    : [
        "Complete 3 lessons every week.",
        "Complete 1 quiz to test your skills.",
        "RELIQ cards unlock with mastery.",
      ];
  const resultsSpeech = [
    `${msg.title}. ${msg.sub}`,
    `${realmSpokenName}, ${studentLevelLabel}, ${isPostTest ? "post-test" : source === "program_complete" ? "program" : "pre-test"} results.`,
    `You scored ${score} out of ${total}, which is ${displayPercent} percent. Your status is ${baselineOnly ? "baseline recorded" : passed ? "pass" : "keep growing"}.`,
    passed
      ? isPostTest
        ? openedLevelLabel
          ? `Post-test passed. Your RELIQ card is ready to collect and ${openedLevelLabel} is now open.`
          : "Post-test passed. Your RELIQ card is ready to collect."
        : nextYear
          ? `Pre-test passed. Up next: ${nextStudentLevelLabel}.`
          : "Final pre-test passed. All RELIQS are ready to collect."
      : isPostTest
        ? `${POSTTEST_PASS_THRESHOLD} percent is required to pass. Revisit the recommended weeks and retry when ready.`
        : `Your personalised program for ${studentLevelLabel} is ready. ${requiresFullPathway ? "Complete the full pathway." : requiredWeeks.length > 0 ? `Focus on Weeks ${requiredWeeks.join(", ")}.` : "Work through it week by week."}`,
    isPostTest && storedPretestProfile && storedPosttestProfile
      ? `Your growth: you improved from ${storedPretestProfile.percentage} percent to ${storedPosttestProfile.percentage} percent. ${strongestGrowth ? `Your strongest growth was ${strongestGrowth.skillLabel}.` : ""} ${keepPractising ? `Keep practising ${keepPractising.skillLabel}.` : ""}`
      : "",
    topStrengths.length > 0 ? `You did well with: ${topStrengths.map((item) => item.skillLabel).join(", ")}.` : "",
    topWeakAreas.length > 0 ? `Focus on these next: ${topWeakAreas.map((item) => item.skillLabel).join(", ")}.` : "",
    !passed && isPostTest && storedPosttestProfile?.recommendedWeeks.length
      ? `Start with Week ${storedPosttestProfile.recommendedWeeks.slice(0, 3).join(", then Week ")}.`
      : "",
    `What's next? ${nextSteps.join(" ")}`,
    assessmentReviewItems.length > 0 ? "You can also go back to your incorrect questions." : "",
    resultActions,
  ].filter(Boolean).join(" ");

  if (restoreState !== "ready") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-950 p-6 text-center">
        <div>
          <p className="font-bold text-slate-200">{restoreState === "loading" ? "Loading your saved result..." : restoreError}</p>
          {restoreState === "error" ? (
            <div className="mt-4 flex justify-center gap-3">
              <button type="button" onClick={() => window.location.reload()} className="rounded-xl bg-teal-500 px-5 py-3 font-bold text-slate-950">Retry</button>
              <button type="button" onClick={goHome} className="rounded-xl border border-slate-600 px-5 py-3 font-bold text-slate-200">Return to Realm</button>
            </div>
          ) : null}
        </div>
      </main>
    );
  }

  if (showAssessmentReview) {
    return (
      <MistakeReviewPanel
        mode={isPostTest ? "posttest" : "pretest"}
        realmId={realmId}
        items={assessmentReviewItems}
        onFinish={() => setShowAssessmentReview(false)}
        onPractice={isPostTest && canonicalProgress?.year === year ? (item) => {
          router.push(buildLessonRoute({
            yearLabel: year,
            week: item.week ?? 1,
            lessonNumber: item.lesson ?? 1,
            realmId,
          }));
        } : undefined}
      />
    );
  }

  if (isPostTest && !passed) {
    const planWeeks = (storedPosttestProfile?.recommendedWeeks ?? []).slice(0, 3).map((week) => ({
      week,
      skill: storedPosttestProfile?.weakAreas.find((area) => area.linkedWeeks.includes(week))?.skillLabel,
    }));
    const firstLessonTarget = storedPosttestProfile?.recommendedLessonTargets[0];
    return (
      <PostTestNotYet
        realmId={progressRealmId as RealmLessonThemeId}
        levelLabel={studentLevelLabel}
        levelNumber={levelNumber}
        score={score}
        total={total}
        percent={displayPercent}
        planWeeks={planWeeks}
        strengths={topStrengths.slice(0, 2).map((item) => item.skillLabel)}
        growth={storedPretestProfile && storedPosttestProfile ? {
          from: storedPretestProfile.percentage,
          to: storedPosttestProfile.percentage,
          strongest: strongestGrowth?.skillLabel,
          keepPractising: keepPractising?.skillLabel,
        } : null}
        speech={resultsSpeech}
        speechKey={`assessment-results-${progressRealmId}-${year}-posttest`}
        onStartWeek={(week) => router.push(`/program?${new URLSearchParams({ year, week: String(week) }).toString()}&legacy=1${realmParam}`)}
        onPractise={() => firstLessonTarget
          ? router.push(buildLessonRoute({ yearLabel: year, week: firstLessonTarget.week, lessonNumber: firstLessonTarget.lessons?.[0] ?? 1, realmId }))
          : goAssignedWeek()}
        onReview={assessmentReviewItems.length > 0 ? () => setShowAssessmentReview(true) : undefined}
        onRetry={goRetryPostTest}
        onBack={goHome}
      />
    );
  }

  if (realmOpenLegend) {
    return (
      <main className="min-h-screen bg-[#0a0b0d]">
        <RealmOpenFinish
          realmId={progressRealmId}
          realmName={realmSpokenName}
          levelLabel={studentLevelLabel}
          postTestLevel={year === "Prep" ? "Ground" : studentLevelLabel}
          startWeek={assignedStartWeek}
          firstLegend={realmOpenLegend}
          junior={levelNumber <= 2}
          onStart={goProgram}
          onHub={() => router.push("/world")}
        />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0a0b0d]">
      {showFogCinematic ? (
        <FogClearCinematic progress={getFogProgress()} onDone={() => setFogCinematicDismissed(true)} />
      ) : (
        <AssessmentFinish
          realmId={progressRealmId}
          levelLabel={studentLevelLabel}
          kicker={finishCopy.kicker}
          title={finishCopy.title}
          line={msg.sub}
          passed={passed}
          junior={levelNumber <= 2}
          score={score}
          total={total}
          percent={displayPercent}
          path={!passed && !isPostTest ? { weeks: requiredWeeks, start: assignedStartWeek } : null}
          growth={passedByPosttest && storedPretestProfile && storedPosttestProfile ? {
            from: storedPretestProfile.percentage,
            to: storedPosttestProfile.percentage,
            strongest: strongestGrowth?.skillLabel,
            keepPractising: keepPractising?.skillLabel,
            note: growthNote ?? undefined,
          } : null}
          primary={finishActions.primary}
          secondary={finishActions.secondary}
          speech={resultsSpeech}
          speechKey={`assessment-results-${progressRealmId}-${year}-${isPostTest ? "posttest" : "pretest"}`}
        />
      )}

      {/* Legend Unlock overlay */}
      {shouldShowUnlock && (
        <LegendUnlockReveal
          legend={unlockDisplayLegend}
          scorePercent={isFailedPretest ? undefined : displayPercent}
          headerTitle={isFailedPretest ? "GREAT EFFORT!" : "LEVEL COMPLETE!"}
          scoreLabel={isFailedPretest ? undefined : "Well done"}
          onContinue={() => { setUnlockDismissed(true); revealContinue.go(); }}
          onViewLegends={goLegends}
          continueDetail={revealContinue.detail}
        />
      )}

    </main>
  );
}
