"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { AlertCircle, ArrowRight, Lightbulb, RotateCcw } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { QUIZ_BUTTON } from "@/components/quiz/QuizUi";
import { ReplayStage } from "@/components/show-me-why/ReplayStage";
import type { ReplayPlan } from "@/lib/show-me-why";
import { getWeeklyQuizTheme } from "@/lib/weekly-quiz-theme";

/** Ground and Level 1 open the sheet with "Show me why": a replay of the method, its line, and Watch again. */
export type ShowMeWhySheet = {
  heading: string;
  subheading: string;
  /** The replay to play; none when the question has no picture to replay. */
  replay: ReplayPlan | null;
  /** Shown in the replay's place when there is no replay (such as pictures of look-alike objects). */
  fallback?: ReactNode;
  speechLabel: string;
};

/**
 * "Not quite" after a wrong answer in lesson practice: a sheet that sticks to
 * the bottom of the screen so the question stays visible above it. Shows what
 * the learner gave beside the correct answer, the tip, and Next Question.
 * With `showMeWhy` it leads with the replay; Next never waits for it.
 */
export function LessonWrongSheet({
  realmId,
  answerLabel,
  studentAnswer,
  strikeStudentAnswer = true,
  correctAnswer,
  explanation,
  speech,
  error,
  nextLabel,
  nextDisabled = false,
  onNext,
  showMeWhy,
  longAnswerText,
}: {
  realmId?: string;
  answerLabel: string;
  studentAnswer?: ReactNode;
  /** Strike through the learner's answer. A single struck character ("1") reads as a stray symbol, so it can be left plain. */
  strikeStudentAnswer?: boolean;
  correctAnswer?: ReactNode;
  explanation?: ReactNode;
  speech: { text: string; speechKey: string };
  error?: string | null;
  nextLabel: string;
  nextDisabled?: boolean;
  onNext: () => void;
  showMeWhy?: ShowMeWhySheet;
  /** Level 7: the answers as plain text, so a sentence answer (a reason) drops to the smaller size and Next stays on screen. */
  longAnswerText?: { student?: string; correct?: string };
}) {
  const [plays, setPlays] = useState(0);
  // A long written answer (a built graph row by row) drops to a smaller size so it wraps whole, not one word per
  // line; 20px, never smaller, so it still reads easily.
  const isLong = (value: ReactNode, text?: string) => (typeof value === "string" ? value : text ?? "").length > 28;
  const answerSize = (value: ReactNode, text?: string) => (isLong(value, text) ? "text-xl leading-snug" : "text-2xl");
  // A short wrong answer is struck through with a light line that leaves the letters readable. A long one is
  // not struck: a line through a whole sentence makes it hard to read, and its box already says it was the child's.
  const strike = strikeStudentAnswer && !isLong(studentAnswer, longAnswerText?.student) ? "line-through decoration-2 decoration-orange-200/60" : "";
  // Each row wraps: an answer too wide to sit beside its label (an unbreakable "4,400 cm³") drops below it, right-aligned, instead of overflowing the box.
  const answers = studentAnswer != null || correctAnswer != null ? (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {studentAnswer != null ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-2xl border-2 border-orange-400/50 bg-orange-500/10 px-4 py-3">
          <span className="text-base font-bold text-orange-200">{answerLabel}</span>
          <span className={`ml-auto min-w-0 max-w-full text-right font-[family-name:var(--font-display)] font-black text-orange-300 ${strike} ${answerSize(studentAnswer, longAnswerText?.student)}`}>{studentAnswer}</span>
        </div>
      ) : null}
      {correctAnswer != null ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-2xl border-2 border-emerald-400 bg-emerald-500/15 px-4 py-3">
          <span className="text-base font-bold text-emerald-100">Correct answer</span>
          <span className={`ml-auto min-w-0 max-w-full text-right font-[family-name:var(--font-display)] font-black text-emerald-300 ${answerSize(correctAnswer, longAnswerText?.correct)}`}>{correctAnswer}</span>
        </div>
      ) : null}
    </div>
  ) : null;
  const nextButton = (
    <button type="button" onClick={onNext} disabled={nextDisabled} className={`${QUIZ_BUTTON.primary} ml-auto min-h-16 px-8 text-xl`}>
      {nextLabel}
      <ArrowRight className="h-6 w-6" aria-hidden="true" />
    </button>
  );

  if (showMeWhy) {
    return (
      <section
        data-lesson-wrong-feedback
        data-show-me-why-sheet
        role="status"
        style={getWeeklyQuizTheme(realmId ?? "number") as CSSProperties}
        className="sticky bottom-0 z-30 mt-5 rounded-t-[28px] rounded-b-[18px] border-t-[3px] border-orange-500 bg-[image:var(--quiz-hero)] px-4 pb-4 pt-3 text-white shadow-[0_-18px_50px_rgba(0,0,0,0.35)] sm:px-6"
      >
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-orange-500 shadow-[0_5px_0_#9a3412]">
            <AlertCircle className="h-7 w-7 text-white" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-[family-name:var(--font-display)] text-2xl font-black sm:text-[1.7rem]">{showMeWhy.heading}</p>
            <p className="text-base font-semibold text-orange-200">{showMeWhy.subheading}</p>
          </div>
          {showMeWhy.replay ? <span className="rounded-full bg-orange-300 px-3 py-1 text-xs font-black uppercase tracking-[0.12em] text-orange-950">Show me why</span> : null}
        </div>
        {answers}
        {showMeWhy.replay ? <ReplayStage key={plays} plan={showMeWhy.replay} className="mt-3" /> : showMeWhy.fallback ? <div className="mt-3">{showMeWhy.fallback}</div> : null}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {explanation ? <div className="min-w-0 flex-[1_1_320px] whitespace-pre-line text-lg font-bold leading-snug">{explanation}</div> : null}
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <ReadAloudBtn text={speech.text} speechKey={speech.speechKey} size="md" label={showMeWhy.speechLabel} className="min-h-14 shrink-0 !rounded-2xl !border-2 !border-white/30 !bg-white/10 !px-4 !text-white hover:!bg-white/20 [&>span]:!text-base [&>span]:!font-extrabold [&>svg]:!h-5 [&>svg]:!w-5" />
            {showMeWhy.replay ? (
              <button type="button" onClick={() => setPlays((n) => n + 1)} className="inline-flex min-h-14 items-center gap-2 rounded-2xl border-2 border-white/30 bg-white/10 px-4 text-base font-extrabold text-white transition hover:bg-white/20">
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                Watch again
              </button>
            ) : null}
            {nextButton}
          </div>
        </div>
        {error ? <p className="mt-3 text-base font-bold text-orange-200">{error}</p> : null}
      </section>
    );
  }

  return (
    <section
      data-lesson-wrong-feedback
      role="status"
      style={getWeeklyQuizTheme(realmId ?? "number") as CSSProperties}
      className="sticky bottom-0 z-30 mt-5 rounded-t-[28px] rounded-b-[18px] border-t-[3px] border-orange-500 bg-[image:var(--quiz-hero)] px-4 pb-5 pt-3 text-white shadow-[0_-18px_50px_rgba(0,0,0,0.35)] sm:px-7"
    >
      <span aria-hidden="true" className="mx-auto mb-3 block h-1.5 w-14 rounded-full bg-white/25" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-orange-500 shadow-[0_5px_0_#9a3412]">
            <AlertCircle className="h-7 w-7 text-white" />
          </span>
          <div>
            <p className="font-[family-name:var(--font-display)] text-2xl font-black sm:text-3xl">Not quite.</p>
            <p className="text-base font-semibold text-orange-200">Keep going!</p>
          </div>
        </div>
        <ReadAloudBtn
          text={speech.text}
          speechKey={speech.speechKey}
          label="Read feedback"
          className="shrink-0 !border-white/20 !bg-white/10 !text-white hover:!bg-white/20"
        />
      </div>

      {answers}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {explanation ? (
          <div className="flex min-w-0 flex-[1_1_320px] items-start gap-3 rounded-2xl bg-white/[0.07] px-4 py-3">
            <Lightbulb className="mt-0.5 h-6 w-6 shrink-0 text-[var(--quiz-rune)]" aria-hidden="true" />
            <div className="whitespace-pre-line text-lg font-semibold leading-snug">{explanation}</div>
          </div>
        ) : null}
        {nextButton}
      </div>
      {error ? <p className="mt-3 text-base font-bold text-orange-200">{error}</p> : null}
    </section>
  );
}
