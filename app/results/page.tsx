"use client";

import { comparableAssessmentGrowth, hasComparableAssessmentGrowth, isGroundBaseline } from "@/lib/assessment-growth";
import { useInBrowser } from "@/lib/use-in-browser";
import { PostTestNotYet, postTestNotYetMessage } from "@/components/assessment/PostTestNotYet";
import type { RealmLessonThemeId } from "@/components/lesson/RealmLessonHome";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getLegendForYear, normalizeLegendRealmId, type LegendRealmId } from "@/data/legends";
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
import { getRealmTheme, type RealmTheme } from "@/lib/useRealmTheme";
import MistakeReviewPanel from "@/components/review/MistakeReviewPanel";
import { loadAssessmentReviewItems } from "@/lib/assessment-review-state";
import { buildLessonRoute } from "@/lib/lesson-routing";
import { ASSESSMENT_THRESHOLDS } from "@/lib/assessment-rules";
import { isDemoPreviewMode } from "@/lib/demo-mode";
import { getWorld3DReturnPathForPosttest, realmWeekGateHref } from "@/lib/world3d/return-context";
import ReadAloudBtn from "@/components/ReadAloudBtn";
const POSTTEST_PASS_THRESHOLD = ASSESSMENT_THRESHOLDS.posttestPassPercent;
const PRETEST_PASS_THRESHOLD = ASSESSMENT_THRESHOLDS.pretestPassPercent;

/** Only a student's starting level has a pre-test. */
const NO_PRETEST_NOTE = "You didn't need a pre-test for this level, so there's no earlier score to compare.";

const YEAR_SEQUENCE = ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"] as const;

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

function getLegendIdsUpToYear(year: string, realmId: LegendRealmId) {
  const yearIndex = YEAR_SEQUENCE.indexOf(year as (typeof YEAR_SEQUENCE)[number]);
  if (yearIndex === -1) return [getLegendForYear(year, realmId).id];
  return YEAR_SEQUENCE.slice(0, yearIndex + 1).map((label) => getLegendForYear(label, realmId).id);
}

function getLegendIdsBeforeYear(year: string, realmId: LegendRealmId) {
  const yearIndex = YEAR_SEQUENCE.indexOf(year as (typeof YEAR_SEQUENCE)[number]);
  if (yearIndex <= 0) return [];
  return YEAR_SEQUENCE.slice(0, yearIndex).map((label) => getLegendForYear(label, realmId).id);
}

function getStrandBadgeClass(strand?: string) {
  switch (strand) {
    case "Measurement":
    case "measurement":
      return "bg-amber-500/15 text-amber-300 border-amber-400/30";
    case "fractions":
      return "bg-violet-500/15 text-violet-300 border-violet-400/30";
    case "patterns":
      return "bg-sky-500/15 text-sky-300 border-sky-400/30";
    case "multiplication_division":
      return "bg-emerald-500/15 text-emerald-300 border-emerald-400/30";
    case "addition_subtraction":
      return "bg-amber-500/15 text-amber-300 border-amber-400/30";
    default:
      return "bg-teal-500/15 text-teal-300 border-teal-400/30";
  }
}

function getStrandLabel(strand?: string) {
  switch (strand) {
    case "Measurement":
    case "measurement":
      return "Measurement";
    case "fractions":
      return "Fractions";
    case "patterns":
      return "Patterns";
    case "multiplication_division":
      return "Multiplication & Division";
    case "addition_subtraction":
      return "Addition & Subtraction";
    default:
      return "Number";
  }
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

/* ── animated circular progress ring ── */
function ScoreRing({ percent, passed, theme }: { percent: number; passed: boolean; theme: RealmTheme }) {
  const [animatedPercent, setAnimatedPercent] = useState(0);
  const radius = 80;
  const stroke = 10;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (animatedPercent / 100) * circumference;

  useEffect(() => {
    const timer = setTimeout(() => setAnimatedPercent(percent), 200);
    return () => clearTimeout(timer);
  }, [percent]);

  const ringColor = passed ? theme.passRing : "rgb(251 191 36)";
  const ringGlow = passed ? theme.passRingGlow : "rgb(245 158 11)";

  return (
    <div className="relative flex items-center justify-center my-8">
      <div
        className="absolute w-56 h-56 rounded-full blur-3xl opacity-40"
        style={{ background: ringGlow }}
      />
      <svg width="220" height="220" className="relative z-10 -rotate-90">
        <circle
          cx="110" cy="110" r={radius}
          fill="none"
          stroke="rgba(148, 163, 184, 0.15)"
          strokeWidth={stroke}
        />
        <circle
          cx="110" cy="110" r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 1.4s cubic-bezier(0.4,0,0.2,1)",
            filter: `drop-shadow(0 0 12px ${ringColor})`,
          }}
        />
      </svg>
      <div className="absolute z-20 text-center">
        <div className="text-6xl font-extrabold font-display tracking-tight" style={{ color: ringColor }}>
          {percent}%
        </div>
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em] mt-2">
          Score
        </div>
      </div>
    </div>
  );
}

/* ── decorative floating shapes (deterministic to avoid hydration mismatch) ── */
const SHAPES = [
  { w: 32, h: 28, l: 12, t: 15, dur: 4.2, del: 0.3 },
  { w: 48, h: 44, l: 78, t: 8, dur: 5.1, del: 1.2 },
  { w: 24, h: 36, l: 45, t: 62, dur: 3.8, del: 0.7 },
  { w: 40, h: 30, l: 88, t: 35, dur: 6.0, del: 1.6 },
  { w: 28, h: 42, l: 22, t: 80, dur: 4.5, del: 0.5 },
  { w: 52, h: 38, l: 60, t: 50, dur: 5.5, del: 1.0 },
  { w: 36, h: 46, l: 35, t: 25, dur: 3.5, del: 1.4 },
  { w: 44, h: 34, l: 70, t: 72, dur: 6.5, del: 0.9 },
];

function FloatingShapes({ theme }: { theme: RealmTheme }) {
  const shapeColors = theme.isMeasurement
    ? ["#d6b86c", "#a78bfa"]
    : ["rgb(45 212 191)", "rgb(16 185 129)"];
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* ambient radial glows */}
      <div className="absolute -top-32 -left-32 w-[28rem] h-[28rem] rounded-full blur-[120px]" style={{ background: theme.haloA }} />
      <div className="absolute -bottom-32 -right-32 w-[28rem] h-[28rem] rounded-full blur-[120px]" style={{ background: theme.haloB }} />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[22rem] h-[22rem] rounded-full blur-[100px]" style={{ background: theme.haloC }} />
      {/* grid texture */}
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,1) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      {SHAPES.map((s, i) => (
        <div
          key={i}
          className="absolute rounded-full opacity-20"
          style={{
            width: `${s.w}px`,
            height: `${s.h}px`,
            background: shapeColors[i % shapeColors.length],
            filter: "blur(8px)",
            left: `${s.l}%`,
            top: `${s.t}%`,
            animation: `floatShape ${s.dur}s ease-in-out infinite alternate`,
            animationDelay: `${s.del}s`,
          }}
        />
      ))}
    </div>
  );
}

function ResultsPage() {
  const router = useRouter();
  const sp = useSearchParams();

  const year = sp.get("year") ?? "Year 3";
  const realmId = sp.get("realm_id") ?? undefined;
  const progressRealmId =
    (realmId === "measurement" ? "measurement" : realmId === "space" ? "space" : realmId === "statistics" ? "statistics" : realmId === "pattern" ? "pattern" : realmId === "chance" ? "chance" : "number") as ProgressRealmScope;
  const legendRealmId = normalizeLegendRealmId(realmId);
  const theme = getRealmTheme(realmId);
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
  const growthPercentagePoints =
    storedPretestProfile && storedPosttestProfile
      ? storedPosttestProfile.percentage - storedPretestProfile.percentage
      : null;
  const growthCorrectCount =
    storedPretestProfile && storedPosttestProfile
      ? storedPosttestProfile.score - storedPretestProfile.score
      : null;

  const initialProgress = canonicalProgress;
  const [unlockDismissed, setUnlockDismissed] = useState(false);
  const unlockTargets = (() => {
    if (passedByPretest) return getLegendIdsUpToYear(year, legendRealmId);
    if (!isPostTest) return getLegendIdsBeforeYear(year, legendRealmId); // failed pretest → unlock all prior years
    return passedByPosttest ? [legend.id] : [];
  })();

  // For a failed pretest we unlock prior-year legends — show the highest one in the overlay
  const unlockDisplayLegend = (() => {
    if (!isPostTest && !passedByPretest && unlockTargets.length > 0) {
      const yearIndex = YEAR_SEQUENCE.indexOf(year as (typeof YEAR_SEQUENCE)[number]);
      if (yearIndex > 0) return getLegendForYear(YEAR_SEQUENCE[yearIndex - 1], legendRealmId);
    }
    return legend;
  })();

  const shouldShowUnlock =
    unlockTargets.length > 0 &&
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

  // Icon + message based on score (no emojis)
  const getMessage = () => {
    if (baselineOnly) return { icon: "play", title: "Starting Point Recorded", sub: "Your first score is saved. Start your Ground program and see what you learn." };
    if (passed) return { icon: "star", title: isPostTest ? "Level Mastered" : "Pre-Test Passed", sub: isPostTest ? "You've proven your skills — collect your Legend." : "Strong result — moving to the next level." };
    if (isPostTest) {
      const notYet = postTestNotYetMessage(score, total, scorePercent);
      return { icon: "arrow", title: notYet.title, sub: notYet.sub };
    }
    if (scorePercent >= 70) return { icon: "arrow", title: "Nearly There", sub: "Strong attempt. Your personalised program will close the gap." };
    return { icon: "play", title: "Program Assigned", sub: "Your learning path is ready — work through it week by week." };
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

  const realmSpokenName = progressRealmId === "measurement"
    ? "Measurelands"
    : progressRealmId === "space"
      ? "Starpath"
      : progressRealmId === "statistics"
        ? "Statistica"
        : progressRealmId === "pattern"
          ? "Pattern Peaks"
          : progressRealmId === "chance"
            ? "Chance Hollow"
        : "Number Nexus";
  const resultActions = passed
    ? isPostTest || passedByProgram
      ? `You can choose View My RELIQS${openedLevelLabel ? `, Start ${openedLevelLabel},` : ""} or Go to Levels.`
      : nextYear
        ? `You can choose Start ${formatStudentLevelLabel(nextYear)} Pre-Test or Go to Levels.`
        : "You can choose Enter the Tower or Go to Levels."
    : isPostTest
      ? `You can choose ${assignedReviewWeek ? `Start Week ${assignedReviewWeek}, ` : ""}Practise weak areas${assessmentReviewItems.length > 0 ? ", Review my answers" : ""}, Retry post-test, or Back to realm.`
      : `You can choose ${requiresFullPathway ? "Start Full Pathway" : `Start Required Pathway at Week ${assignedStartWeek}`} or Go to Levels.`;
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
        "Legends unlock with mastery.",
      ];
  const resultsSpeech = [
    `${msg.title}. ${msg.sub}`,
    `${realmSpokenName}, ${studentLevelLabel}, ${isPostTest ? "post-test" : source === "program_complete" ? "program" : "pre-test"} results.`,
    `You scored ${score} out of ${total}, which is ${displayPercent} percent. Your status is ${baselineOnly ? "baseline recorded" : passed ? "pass" : "keep growing"}.`,
    passed
      ? isPostTest
        ? openedLevelLabel
          ? `Post-test passed. Your Legend is ready to collect and ${openedLevelLabel} is now open.`
          : "Post-test passed. Your Legend is ready to collect."
        : nextYear
          ? `Pre-test passed. Up next: ${nextStudentLevelLabel}.`
          : "Final pre-test passed. All Legends are ready to collect."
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
        realmName={realmSpokenName}
        levelLabel={studentLevelLabel}
        levelNumber={year === "Prep" ? 0 : Number.parseInt(year.replace(/\D/g, ""), 10) || 1}
        year={year}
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

  return (
    <main className="min-h-screen bg-slate-950 flex items-start justify-center p-4 pt-8 relative overflow-y-auto">
      {showFogCinematic && (
        <FogClearCinematic progress={getFogProgress()} onDone={() => setFogCinematicDismissed(true)} />
      )}
      <FloatingShapes theme={theme} />

        <div
        className="relative z-10 w-full max-w-lg lg:max-w-4xl"
        style={{
          opacity: 1,
          transform: "translateY(0)",
          transition: "all 0.6s cubic-bezier(0.4,0,0.2,1)",
        }}
      >
        {/* Hero card */}
        <div className="bg-slate-900/70 backdrop-blur-xl rounded-3xl shadow-[0_20px_70px_-20px_rgba(0,0,0,0.6)] overflow-hidden border border-white/10 ring-1 ring-white/5">
          {/* Top gradient band */}
          <div
            className="h-1"
            style={{
              background: passed
                ? "linear-gradient(90deg, rgb(20 184 166), rgb(16 185 129), rgb(45 212 191))"
                : "linear-gradient(90deg, rgb(251 191 36), rgb(245 158 11), rgb(251 146 60))",
            }}
          />

          <div className="p-8 pb-6 text-center relative">
            {/* Icon badge — SVG, no emoji */}
            <div
              className="mx-auto mb-4 flex items-center justify-center rounded-full"
              style={{
                width: 56,
                height: 56,
                background: passed
                  ? "radial-gradient(circle, rgba(20,184,166,0.2) 0%, rgba(20,184,166,0.05) 100%)"
                  : "radial-gradient(circle, rgba(251,191,36,0.2) 0%, rgba(251,191,36,0.05) 100%)",
                border: passed ? "1px solid rgba(45,212,191,0.3)" : "1px solid rgba(251,191,36,0.3)",
                animation: "bounceIn 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) 0.3s both",
              }}
            >
              {msg.icon === "star" ? (
                <svg viewBox="0 0 24 24" width="26" height="26" fill="rgb(45 212 191)" stroke="none">
                  <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
                </svg>
              ) : msg.icon === "arrow" ? (
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="rgb(251 191 36)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 19V5M5 12l7-7 7 7" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="rgb(251 191 36)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="5,3 19,12 5,21" />
                </svg>
              )}
            </div>

            <div className="mb-1 flex flex-wrap items-center justify-center gap-2">
              <h1 className="text-3xl font-extrabold font-display text-white tracking-tight">
                {msg.title}
              </h1>
              <ReadAloudBtn
                text={resultsSpeech}
                speechKey={`assessment-results-${progressRealmId}-${year}-${isPostTest ? "posttest" : "pretest"}`}
                label="Read results"
                className="border-white/20 bg-white/10 text-white hover:bg-white/15"
              />
            </div>
            <p className="text-sm text-slate-400 mb-3">{msg.sub}</p>
            <div
              className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] px-3 py-1 rounded-full border"
              style={{
                color: theme.accentTextSoft,
                borderColor: theme.borderRing,
                background: theme.surfaceTint,
              }}
            >
              {studentLevelLabel} • {isPostTest ? "Post-Test" : source === "program_complete" ? "Program" : "Pre-Test"}
            </div>

            <ScoreRing percent={displayPercent} passed={passed} theme={theme} />

            {/* Score breakdown */}
            <div className="flex items-center justify-center gap-6 text-sm mb-2">
              <div className="text-center">
                <div className="text-2xl font-extrabold text-white">{score}</div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mt-0.5">Correct</div>
              </div>
              <div className="w-px h-8 bg-white/10" />
              <div className="text-center">
                <div className="text-2xl font-extrabold text-white">{total}</div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mt-0.5">Total</div>
              </div>
              <div className="w-px h-8 bg-white/10" />
              <div className="text-center">
                <div className="text-2xl font-extrabold" style={{ color: passed ? "rgb(45 212 191)" : "rgb(251 191 36)" }}>
                  {baselineOnly ? "BASELINE" : passed ? "PASS" : "GROW"}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mt-0.5">Status</div>
              </div>
            </div>
          </div>

          {/* Info section — tiles into 2 columns on iPad landscape to cut height */}
          <div className="px-8 pb-6 pt-4 space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 lg:items-start [&>*]:lg:min-w-0">
            {passed ? (
              <div
                className="rounded-2xl p-4 border"
                style={{
                  borderColor: theme.borderRing,
                  background: theme.isMeasurement
                    ? "linear-gradient(135deg, rgba(214,184,108,0.12), rgba(167,139,250,0.06))"
                    : "linear-gradient(135deg, rgba(20,184,166,0.10), rgba(16,185,129,0.05))",
                }}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill={theme.accentText} stroke="none">
                    <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
                  </svg>
                  <span className="font-bold text-sm" style={{ color: theme.accentText }}>Legend Unlocked</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {isPostTest
                    ? openedLevelLabel
                      ? `Post-test passed — your Legend is ready to collect and ${openedLevelLabel} is now open.`
                      : "Post-test passed — your Legend is ready to collect."
                    : passedByProgram
                    ? "You completed the 12-week program — your Legend is waiting."
                    : nextYear
                    ? `Pre-test passed. Up next: ${nextStudentLevelLabel}.`
                    : "Final pre-test passed — all Legends are ready to collect."}
                </p>
              </div>
            ) : (
              <>
                <div className="rounded-2xl p-4 border border-amber-400/20 bg-gradient-to-br from-amber-500/10 to-orange-500/5">
                  <div className="flex items-center gap-2 mb-1.5">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="rgb(252 211 77)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                    </svg>
                    <span className="font-bold text-sm text-amber-200">Learning Path Ready</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    You scored {scorePercent}% — your personalised program for {studentLevelLabel} is set up and ready to begin.
                  </p>
                  {requiredWeeks.length > 0 ? (
                    <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                      {requiresFullPathway
                        ? `Complete the full ${allProgramWeeks.length}-week pathway.`
                        : `Focus on Weeks ${requiredWeeks.join(", ")} to reach mastery.`}
                    </p>
                  ) : null}
                </div>
                {unlockTargets.length > 0 && (
                  <div
                    className="rounded-2xl p-4 border"
                    style={{
                      borderColor: theme.borderRing,
                      background: theme.isMeasurement
                        ? "linear-gradient(135deg, rgba(214,184,108,0.12), rgba(167,139,250,0.06))"
                        : "linear-gradient(135deg, rgba(20,184,166,0.10), rgba(16,185,129,0.05))",
                    }}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <svg viewBox="0 0 24 24" width="14" height="14" fill={theme.accentText} stroke="none">
                        <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
                      </svg>
                      <span className="font-bold text-sm" style={{ color: theme.accentText }}>Legends Unlocked</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      All {realmSpokenName} RELIQS from{" "}
                      {formatStudentLevelLabel(YEAR_SEQUENCE[0])}{" "}
                      to{" "}
                      {formatStudentLevelLabel(
                        YEAR_SEQUENCE[Math.max(0, YEAR_SEQUENCE.indexOf(year as (typeof YEAR_SEQUENCE)[number]) - 1)]
                      )}{" "}
                      are now unlocked and ready to collect.
                    </p>
                  </div>
                )}
              </>
            )}

            {isPostTest && storedPosttestProfile ? (
              <>
                <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
                  <div className="font-bold text-sm text-white mb-2">Your Growth</div>
                  {storedPretestProfile ? (
                    <div className="space-y-3">
                      <p className="text-sm text-slate-300">
                        Your score changed from {storedPretestProfile.percentage}% to {storedPosttestProfile.percentage}%. {growthNote}
                      </p>
                      <div className="grid grid-cols-3 gap-3 text-center">
                        <div className="rounded-xl bg-slate-950/60 border border-white/10 p-3">
                          <div className="text-[10px] uppercase tracking-wider text-slate-500">Pre-Test</div>
                          <div className="text-xl font-extrabold text-white mt-1">{storedPretestProfile.percentage}%</div>
                        </div>
                        <div className="rounded-xl bg-slate-950/60 border border-white/10 p-3">
                          <div className="text-[10px] uppercase tracking-wider text-slate-500">Post-Test</div>
                          <div className="text-xl font-extrabold text-white mt-1">{storedPosttestProfile.percentage}%</div>
                        </div>
                        <div className="rounded-xl bg-slate-950/60 border border-white/10 p-3">
                          <div className="text-[10px] uppercase tracking-wider text-slate-500">Growth</div>
                          <div className={`text-xl font-extrabold mt-1 ${growthPercentagePoints && growthPercentagePoints >= 0 ? "text-emerald-400" : "text-amber-400"}`}>
                            {growthPercentagePoints && growthPercentagePoints > 0 ? "+" : ""}
                            {growthPercentagePoints ?? 0} pp
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-slate-400">
                        <span>
                          Pre correct: {storedPretestProfile.score}/{storedPretestProfile.total}
                        </span>
                        <span>
                          Post correct: {storedPosttestProfile.score}/{storedPosttestProfile.total}
                        </span>
                        <span>
                          Improvement: {growthCorrectCount && growthCorrectCount > 0 ? "+" : ""}
                          {growthCorrectCount ?? 0} questions
                        </span>
                      </div>
                      {strongestGrowth ? (
                        <div className="text-xs text-slate-400">
                          Strongest growth: <span className="font-bold text-white">{strongestGrowth.skillLabel}</span>
                        </div>
                      ) : null}
                      {keepPractising ? (
                        <div className="text-xs text-slate-400">
                          Keep practising: <span className="font-bold text-white">{keepPractising.skillLabel}</span>
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">
                      {growthNote ?? NO_PRETEST_NOTE}
                    </p>
                  )}
                </div>

                {storedPretestProfile && skillGrowth.length > 0 ? (
                  <div className="rounded-2xl p-4 border border-white/10 bg-white/5">
                    <div className="font-bold text-sm text-white mb-3">Skill Growth</div>
                    <div className="space-y-2">
                      {skillGrowth.slice(0, 5).map((item) => (
                        <div key={item.skillId} className="rounded-xl border border-white/10 bg-slate-950/50 p-3">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <div className="text-xs font-bold text-white">{item.skillLabel}</div>
                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${getStrandBadgeClass(item.strand)}`}>
                              {getStrandLabel(item.strand)}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
                            <span>Pre: {item.preAccuracy}%</span>
                            <span>Post: {item.postAccuracy}%</span>
                            <span className={item.improvement >= 0 ? "text-emerald-400 font-bold" : "text-amber-400 font-bold"}>
                              {item.improvement > 0 ? "+" : ""}
                              {item.improvement} pp
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {topStrengths.length > 0 ? (
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
                    <div className="font-bold text-sm text-white mb-2">You did well with</div>
                    <div className="space-y-2">
                      {topStrengths.map((item) => (
                        <div key={item.skillId} className="text-xs text-slate-300">
                          {item.skillLabel}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {topWeakAreas.length > 0 ? (
                  <div className="rounded-2xl p-4 border border-amber-400/20 bg-amber-500/5">
                    <div className="font-bold text-sm text-amber-200 mb-2">Focus on these next</div>
                    <div className="space-y-2">
                      {topWeakAreas.map((item) => (
                        <div key={item.skillId} className="rounded-xl bg-slate-950/50 border border-white/10 p-3">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${getStrandBadgeClass(item.strand)}`}>
                              {getStrandLabel(item.strand)}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500">
                              Week{item.linkedWeeks.length > 1 ? "s" : ""} {item.linkedWeeks.join(", ")}
                            </span>
                          </div>
                          <div className="text-xs text-slate-200">
                            {item.skillLabel}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

              </>
            ) : null}

            {/* What's next */}
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <div className="font-bold text-sm text-white mb-3 flex items-center gap-2">
                <span
                  className="inline-block w-1 h-4 rounded-full"
                  style={{
                    background: theme.isMeasurement
                      ? "linear-gradient(180deg, #e8c97e, #b8893a)"
                      : "linear-gradient(180deg, #2dd4bf, #10b981)",
                  }}
                />
                What&apos;s next?
              </div>
              <div className="space-y-2.5">
                {[
                  "3 lessons every week",
                  "1 quiz to test your skills",
                  "Legends unlock with mastery",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-3 text-xs text-slate-300">
                    <span
                      className="flex-shrink-0 w-1.5 h-1.5 rounded-full"
                      style={{ background: theme.isMeasurement ? "rgba(214,184,108,0.65)" : "rgba(20,184,166,0.6)" }}
                    />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="px-8 pb-8 space-y-3 lg:mx-auto lg:w-full lg:max-w-md">
            {assessmentReviewItems.length > 0 ? (
              <button
                type="button"
                onClick={() => setShowAssessmentReview(true)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 py-3 text-sm font-semibold text-slate-200 transition-all hover:bg-white/10 active:scale-[0.98]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Incorrect Questions
              </button>
            ) : null}
            {passed ? (
              <>
                {isPostTest || passedByProgram ? (
                  <button
                    onClick={goLegends}
                    className="w-full py-4 rounded-2xl text-white font-bold text-base transition-all active:scale-[0.98]"
                    style={{ background: theme.ctaGradientCss, boxShadow: theme.ctaShadow }}
                  >
                    View My RELIQS
                  </button>
                ) : (
                  <button
                    onClick={nextYear ? goNextPretest : goHome}
                    className="w-full py-4 rounded-2xl text-white font-bold text-base transition-all active:scale-[0.98]"
                    style={{ background: theme.ctaGradientCss, boxShadow: theme.ctaShadow }}
                  >
                    {nextYear ? `Start ${formatStudentLevelLabel(nextYear)} Pre-Test` : "Enter the Tower"}
                  </button>
                )}
                {openedLevelLabel ? (
                  <button
                    onClick={goNextLevel}
                    className="w-full py-3 rounded-2xl bg-white/5 border border-white/10 text-slate-300 font-semibold text-sm hover:bg-white/10 transition-all active:scale-[0.98]"
                  >
                    Start {openedLevelLabel}
                  </button>
                ) : null}
                <button
                  onClick={goHome}
                  className="w-full py-3 rounded-2xl bg-white/5 border border-white/10 text-slate-300 font-semibold text-sm hover:bg-white/10 transition-all active:scale-[0.98]"
                >
                  Go to Levels
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={goProgram}
                  className="w-full py-4 rounded-2xl font-bold text-base text-white transition-all active:scale-[0.98]"
                  style={{ background: theme.ctaGradientCss, boxShadow: theme.ctaShadow }}
                >
                  {requiresFullPathway ? "Start Full Pathway" : `Start Required Pathway — Week ${assignedStartWeek}`}
                </button>
                <button
                  onClick={goHome}
                  className="w-full py-3 rounded-2xl bg-white/5 border border-white/10 text-slate-300 font-semibold text-sm hover:bg-white/10 transition-all active:scale-[0.98]"
                >
                  Go to Levels
                </button>
              </>
            )}
          </div>
        </div>
      </div>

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

      <style jsx>{`
        @keyframes floatShape {
          0% { transform: translateY(0) scale(1); }
          100% { transform: translateY(-20px) scale(1.1); }
        }
        @keyframes bounceIn {
          0% { transform: scale(0); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </main>
  );
}
