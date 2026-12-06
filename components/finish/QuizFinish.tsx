"use client";

import { ArrowRight, BookOpen, RotateCcw, Target } from "lucide-react";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishKicker, FinishLine, FinishMedal, FinishPanel, FinishPanelTitle, FinishStars, FinishTitle, FinishXp, type FinishAction } from "@/components/finish/FinishParts";
import type { BankedXp } from "@/components/lesson/useBankedXp";

export type QuizFinishLesson = { title?: string; score: number; total: number };

/**
 * The end of a weekly quiz, in the realm it belongs to: the score, what it opened, how each lesson went,
 * a Coach Tip and one big way forward. On a pass that is the next week (or the post-test); on a "not yet"
 * it is the answers to fix, with Try again beside it. Shared by every realm's weekly quiz.
 */
export default function QuizFinish({
  realmId,
  levelLabel,
  week,
  topic,
  score,
  total,
  requiredCorrect,
  passed,
  junior,
  xp,
  unitWord = "Lesson",
  lessons,
  coachTip,
  next,
  practise,
  onReview,
  onRetry,
  onBack,
  speech,
  speechKey,
}: {
  realmId: string;
  levelLabel?: string;
  week: number;
  topic?: string;
  score: number;
  total: number;
  requiredCorrect: number;
  /** From the quiz's own pass rule (lib/assessment-rules), never recomputed here. */
  passed: boolean;
  junior: boolean;
  xp: BankedXp;
  /** What each part of the week is called: "Lesson", or "Mission" in Starpath. */
  unitWord?: string;
  lessons: QuizFinishLesson[];
  coachTip: string;
  /**
   * What a pass opens, e.g. { name: "Week 3", detail: "Week 3 · Lesson 1" }; absent when the quiz opens nothing
   * new. `label` and `title` override "Go to Week 3" and "Week 3 unlocked!".
   */
  next?: { name: string; detail?: string; label?: string; title?: string; go: () => void };
  /** On a "not yet", a way to practise the weakest lesson. */
  practise?: FinishAction;
  onReview?: () => void;
  onRetry: () => void;
  onBack: () => void;
  speech: string;
  speechKey?: string;
}) {
  const percent = Math.round((score / Math.max(1, total)) * 100);
  const band = junior ? "junior" : "senior";
  const weakest = Math.min(...lessons.map((lesson) => lesson.score / Math.max(1, lesson.total)));
  const back: FinishAction = { label: `Back to Week ${week}`, onClick: onBack };
  const review: FinishAction | null = onReview ? { label: passed ? "Review answers" : "Review my answers", detail: passed ? undefined : "See each one you missed", icon: BookOpen, onClick: onReview } : null;
  const retry: FinishAction = { label: "Try again", icon: RotateCcw, onClick: onRetry };

  const primary: FinishAction = passed
    ? next ? { label: next.label ?? `Go to ${next.name}`, detail: next.detail, icon: ArrowRight, onClick: next.go } : back
    : review ?? { ...retry, detail: `Get ${requiredCorrect} right to pass` };
  const secondary = (passed
    ? [next && review, next && back]
    : [review && retry, practise, back]
  ).filter((action): action is FinishAction => Boolean(action)).slice(0, junior ? 1 : 3);

  const title = passed ? (next ? next.title ?? `${next.name} unlocked!` : "Quiz complete!") : "Nearly there!";
  const toPass = next ? `${requiredCorrect} of ${total} opens ${next.name}` : `${requiredCorrect} of ${total} passes`;
  const stage = { realmId, levelLabel, band, tone: passed ? "win" : "notyet", speech, speechKey } as const;

  if (junior) {
    return (
      <FinishStage {...stage}>
        <div className="flex flex-col items-center gap-5 text-center">
          <FinishKicker>WEEK {week} QUIZ</FinishKicker>
          <FinishTitle size="xl">{title}</FinishTitle>
          <FinishStars earned={passed ? (score === total ? 3 : 2) : 1} size={80} />
          <p className="font-[family-name:var(--font-display)] text-3xl font-black text-white">{score} of {total} right</p>
          {passed ? <FinishXp xp={xp} size="lg" /> : <p className="max-w-md text-xl font-bold text-[#ffe2bd]">Get {requiredCorrect} right to {next ? `open ${next.name}` : "pass"}.</p>}
          <div className="mt-1 w-[520px] max-w-full">
            <FinishActions band="junior" primary={primary} secondary={secondary} />
          </div>
        </div>
      </FinishStage>
    );
  }

  return (
    <FinishStage {...stage}>
      <div className="grid w-full max-w-[1120px] items-center gap-8 md:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] md:gap-10">
        <div className="flex flex-col items-center gap-5">
          <FinishMedal percent={percent} score={score} total={total} tone={passed ? "win" : "notyet"} size={230} />
          {passed ? (
            <FinishXp xp={xp} />
          ) : (
            <span className="rounded-full border-2 border-[#ffc46b]/50 bg-[#ffc46b]/10 px-4 py-2 font-[family-name:var(--font-display)] font-black text-[#ffe2bd]">
              {toPass}
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div><FinishKicker>WEEK {week} QUIZ</FinishKicker></div>
          <FinishTitle>{title}</FinishTitle>
          {topic ? <FinishLine>{topic}</FinishLine> : null}
          <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${Math.max(1, lessons.length)}, minmax(0, 1fr))` }}>
            {lessons.map((lesson, i) => {
              const focus = !passed && lesson.score / Math.max(1, lesson.total) === weakest;
              return (
                <FinishPanel key={`${i}-${lesson.title}`} delay={0.75 + i * 0.08} className={`!p-3.5 ${focus ? "!border-[#ffc46b]" : ""}`}>
                  <div className="flex items-center justify-between gap-1 font-[family-name:var(--font-display)] text-[11px] font-black tracking-[0.14em] text-[var(--ink-dim)]">
                    {unitWord.toUpperCase()} {i + 1}
                    {focus ? <span className="rounded-full bg-[#ffc46b] px-2 py-0.5 text-[10px] tracking-[0.08em] text-[#2a1600]">PRACTISE</span> : null}
                  </div>
                  <div className="mt-1 font-[family-name:var(--font-display)] text-2xl font-black">
                    {lesson.score}<span className="text-base text-white/60"> / {lesson.total}</span>
                  </div>
                  <div className="mt-1.5 flex gap-1" aria-hidden>
                    {Array.from({ length: lesson.total }, (_, n) => (
                      <span key={n} className={`h-2 flex-1 rounded-full ${n < lesson.score ? (focus ? "bg-[#ffc46b]" : "bg-[#ffd76a]") : "bg-white/10"}`} />
                    ))}
                  </div>
                  {lesson.title ? <div className="mt-2 line-clamp-2 text-[13px] font-bold leading-snug text-[var(--ink)]">{lesson.title}</div> : null}
                </FinishPanel>
              );
            })}
          </div>
          <FinishPanel delay={1} className="!p-4">
            <FinishPanelTitle icon={Target}>Coach tip</FinishPanelTitle>
            <p className="mt-1.5 text-[15px] font-bold leading-snug text-[var(--ink)]">{coachTip}</p>
          </FinishPanel>
          <FinishActions delay={1.15} primary={primary} secondary={secondary} />
        </div>
      </div>
    </FinishStage>
  );
}
