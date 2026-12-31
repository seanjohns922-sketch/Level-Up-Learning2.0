"use client";

import NarratedLessonGuide from "@/components/lesson/NarratedLessonGuide";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RealmActiveLessonShell } from "@/components/lesson/RealmActiveLessonShell";
import { RealmLessonHome, LessonConceptIntro } from "@/components/lesson/RealmLessonHome";
import LowerLessonGuide from "@/components/lesson/LowerLessonGuide";
import { getLowerLessonGuide } from "@/data/lesson-guides/lower-level";
import { Year2LessonEngine } from "@/components/lesson/Year2LessonEngine";
import { generatePatternPeaksQuestion, isPatternPeaksQuestion } from "@/data/activities/patternPeaks/generator";
import { getPatternPeaksLessonConceptIntro, type PatternPeaksYearLabel } from "@/data/programs/patternPeaks";
import { buildRealmProgramHref } from "@/lib/realms/realm-journey";
import { isFinalProgramWeek } from "@/lib/program-weeks";
import { getWorld3DReturnPathForLesson, preserveWorld3DReturnContextForLesson } from "@/lib/world3d/return-context";
import type { Lesson } from "@/data/programs/year1";
import { useDemoPreviewMode } from "@/lib/demo-mode";
import { getActiveStudentIdentity } from "@/lib/studentIdentity";
import { restoreStudentStateFromServer, saveRealmLessonAttempt } from "@/lib/student-progress-sync";
import type { LessonPerformanceSummary } from "@/components/lesson/Year2LessonEngine";

type Phase = "home" | "concept" | "guide" | "active";

export default function PatternPeaksLessonShell({
  level,
  levelNumber,
  week,
  lesson,
}: {
  level: string;
  levelNumber: number;
  week: number;
  lesson: Lesson;
}) {
  const router = useRouter();
  const previewMode = useDemoPreviewMode();
  const [phase, setPhase] = useState<Phase>("home");
  const summaryRef = useRef<LessonPerformanceSummary | null>(null);
  const savingRef = useRef(false);
  const completionSavedRef = useRef(false);
  const exitRequestedRef = useRef(false);
  const completionKeyRef = useRef<string | null>(null);
  // Return to the shared Week Home (same as every other realm); prefer the
  // stored 3D return path so a lesson entered from the Pattern Peaks 3D world
  // lands back there.
  const weekHref = getWorld3DReturnPathForLesson({
    realmId: "pattern",
    level,
    week,
    lessonNumber: lesson.lesson,
    lessonId: lesson.id,
  }) ?? buildRealmProgramHref({ realmId: "pattern", year: level, week });
  const back = () => router.push(weekHref);

  const completeLesson = useCallback(() => {
    if (completionSavedRef.current) {
      router.push(weekHref);
      return;
    }
    if (savingRef.current) {
      exitRequestedRef.current = true;
      return;
    }
    if (previewMode) {
      completionSavedRef.current = true;
      return;
    }
    const studentId = getActiveStudentIdentity().studentId;
    if (!studentId) {
      window.alert("We couldn't verify this student, so the lesson was not saved. Please return home and sign in again.");
      return;
    }
    savingRef.current = true;
    const summary = summaryRef.current;
    const completionKey = completionKeyRef.current ?? (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
    completionKeyRef.current = completionKey;
    void saveRealmLessonAttempt(studentId, level, week, lesson.lesson, lesson.id, {
      at: new Date().toISOString(), completed: true, lessonId: lesson.id, lessonNumber: lesson.lesson,
      title: lesson.title, questionsAnswered: summary?.questionsAnswered ?? 0,
      totalQuestions: summary?.questionsAnswered ?? 0, correctAnswers: summary?.correctAnswers ?? 0,
      correctCount: summary?.correctAnswers ?? 0, accuracy: summary?.accuracy ?? 0,
      accuracyPercent: summary?.accuracy ?? 0, bestChain: summary?.bestChain ?? 0,
      timeSpentSeconds: summary?.timeSpentSeconds ?? 0, topicSummaries: summary?.topicSummaries ?? [],
      strengths: summary?.strengths ?? [], areasToImprove: summary?.areasToImprove ?? [],
      struggledQuestionTypes: summary?.struggledQuestionTypes ?? [],
    }, completionKey, "pattern")
      .then(() => {
        completionSavedRef.current = true;
        return restoreStudentStateFromServer(studentId, "pattern").catch((error) => {
          console.warn("[Pattern Peaks] Lesson saved but progress refresh failed", error);
        }).then(() => { if (exitRequestedRef.current) router.push(weekHref); });
      })
      .catch((error) => {
        console.error("[Pattern Peaks] Lesson completion save failed", error);
        window.alert("We couldn't save this lesson yet. Please check the connection and press Finish again.");
      })
      .finally(() => { savingRef.current = false; });
  }, [lesson.id, lesson.lesson, lesson.title, level, previewMode, router, week, weekHref]);

  useEffect(() => {
    preserveWorld3DReturnContextForLesson({
      realmId: "pattern",
      level,
      week,
      lessonNumber: lesson.lesson,
      lessonId: lesson.id,
    });
  }, [lesson.id, lesson.lesson, level, week]);
  // The lesson's focus and the check-and-explain line; the activity's internal name ("Fact-family trail")
  // is not a success criterion a child can read (PP5-18).
  const successCriteria = [
    lesson.focus,
    "check my answer and explain why the rule or equation works",
  ];
  const conceptIntro = getPatternPeaksLessonConceptIntro(level as PatternPeaksYearLabel, week, lesson.lesson);
  // A lesson with a "Meet the idea" page skips the home page's skill guide. At Level 4 (Week 4) the
  // worked example now follows the idea page instead of never being shown (PP4-22).
  const conceptGuide = conceptIntro && levelNumber === 4 ? getLowerLessonGuide("pattern", levelNumber, week, lesson.lesson) : null;

  if (phase === "active") {
    return (
      <main className="min-h-screen bg-[#0c1219] p-3 sm:p-5">
        <div className="mx-auto w-full max-w-[1500px]">
          <RealmActiveLessonShell
            realm="pattern"
            levelNumber={levelNumber}
            levelLabel={`Level ${levelNumber}`}
            year={level}
            week={week}
            lessonNumber={lesson.lesson}
            lessonTitle={lesson.title}
            focus={lesson.focus}
            demoMode={previewMode}
            onBack={back}
          >
            <Year2LessonEngine
              lesson={lesson}
              onTimedComplete={completeLesson}
              onExit={completeLesson}
              onPerformanceSummary={(summary) => { summaryRef.current = summary; }}
              // Level 5 Week 7 opens the written skill guide under "Learn the skill", as every other week
              // does; its "Meet the idea" page still plays at Start (PP5-20).
              lessonHelp={conceptIntro && levelNumber !== 5 ? <LessonConceptIntro realm="pattern" conceptIntro={conceptIntro} /> : undefined}
              realmId="pattern"
              levelNumber={levelNumber}
              practisedSkills={successCriteria}
              // After Lesson 3 comes the week's quiz, or the post-test in the last week (PP5-22).
              nextUpLabel={lesson.lesson < 3 ? `Week ${week} lesson ${lesson.lesson + 1}` : isFinalProgramWeek("pattern", level, week) ? "Post-test" : `Week ${week} quiz`}
              liveContext={{
                level,
                strand: "Algebra",
                week,
                lessonId: lesson.id,
                lessonTitle: lesson.title,
              }}
              questionGenerator={generatePatternPeaksQuestion}
              isQuestionCompatible={isPatternPeaksQuestion}
            />
          </RealmActiveLessonShell>
        </div>
      </main>
    );
  }

  // "Meet the idea" teaching step — a page inside the lesson that explains what
  // to do before the challenge questions begin. Kept off the home page.
  if (phase === "concept" && conceptIntro) {
    // Level 5: the start button sits beside the title, so it is on screen however tall the idea card
    // is (Week 7 Lesson 1's factor-pair arrays pushed it to 877-925 at 1180x820).
    const startBesideTitle = levelNumber === 5;
    const startButton = (
      <button
        type="button"
        onClick={() => setPhase(conceptGuide ? "guide" : "active")}
        className="rounded-xl bg-gradient-to-r from-emerald-600 to-violet-600 px-8 py-3 text-base font-black text-white shadow-[0_16px_40px_rgba(16,185,129,0.24)] transition hover:from-emerald-500 hover:to-violet-500"
      >
        Start the Challenge →
      </button>
    );
    return (
      <main className="min-h-screen bg-[#0c1219] p-3 sm:p-5">
        <div className="mx-auto w-full max-w-[1100px] space-y-5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPhase("home")}
              className="rounded-lg border border-emerald-300/25 px-4 py-2 text-xs font-mono font-black uppercase tracking-[0.14em] text-emerald-50 transition hover:brightness-110"
            >
              ← Back
            </button>
            <span className="text-xs font-mono font-bold uppercase tracking-[0.16em] text-emerald-200/70">
              Level {levelNumber} · Week {week} · Lesson {lesson.lesson}
            </span>
          </div>
          <div className={startBesideTitle ? "flex flex-wrap items-end justify-between gap-4" : undefined}>
            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.2em] text-emerald-300">Pattern Challenge</div>
              <h1 className="mt-1 text-3xl font-black text-white sm:text-4xl">{lesson.title}</h1>
              <p className="mt-2 max-w-3xl text-base font-semibold text-white/70">{lesson.focus}</p>
            </div>
            {startBesideTitle ? startButton : null}
          </div>
          <NarratedLessonGuide title={`${lesson.title}. ${lesson.focus}`}><LessonConceptIntro realm="pattern" conceptIntro={conceptIntro} /></NarratedLessonGuide>
          {startBesideTitle ? null : <div className="flex justify-end">{startButton}</div>}
        </div>
      </main>
    );
  }

  if (phase === "guide" && conceptGuide) {
    return (
      <main className="min-h-screen bg-[#0c1219] p-3 sm:p-5">
        <div className="mx-auto max-w-6xl py-4">
          <button type="button" onClick={() => setPhase("concept")} className="mb-3 rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-900">← Back</button>
          <LowerLessonGuide guide={conceptGuide} title={lesson.title} realm="pattern" onContinue={() => setPhase("active")} />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0c1219] p-3 sm:p-5">
      <RealmLessonHome
        realm="pattern"
        levelNumber={levelNumber}
        levelLabel={`Level ${levelNumber}`}
        year={level}
        week={week}
        lessonNumber={lesson.lesson}
        lessonTitle={lesson.title}
        focus={lesson.focus}
        successCriteria={successCriteria}
        onBack={back}
        hasNativeStartGuide={Boolean(conceptIntro)}
        onStart={() => setPhase(conceptIntro ? "concept" : "active")}
      />
    </main>
  );
}
