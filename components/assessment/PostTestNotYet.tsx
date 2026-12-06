"use client";

import { BookOpen, Check, Map as MapIcon, Play, RotateCcw } from "lucide-react";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishKicker, FinishLine, FinishMedal, FinishPanel, FinishPanelTitle, FinishTitle, type FinishAction } from "@/components/finish/FinishParts";
import type { RealmLessonThemeId } from "@/components/lesson/RealmLessonHome";
import { ASSESSMENT_THRESHOLDS } from "@/lib/assessment-rules";

const POSTTEST_PASS_THRESHOLD = ASSESSMENT_THRESHOLDS.posttestPassPercent;

export type PostTestPlanWeek = { week: number; skill?: string };
export type PostTestGrowth = { from: number; to: number; strongest?: string; keepPractising?: string };

/** Correct answers needed to reach the post-test pass mark. */
export function postTestCorrectNeeded(total: number) {
  return Math.ceil((total * POSTTEST_PASS_THRESHOLD) / 100);
}

/** The headline and encouragement for a post-test under the pass mark. */
export function postTestNotYetMessage(score: number, total: number, percent: number) {
  const needed = postTestCorrectNeeded(total);
  const more = Math.max(1, needed - score);
  return {
    title: percent >= 70 ? "So close!" : "Not quite yet",
    needed,
    more,
    sub: `You need ${needed} out of ${total} to pass. That's just ${more} more correct answer${more === 1 ? "" : "s"}.`,
  };
}

/**
 * The post-test result when a learner is under the pass mark, in every realm, on the finish stage: how close
 * they are, a numbered plan of the weeks to revisit, then the retry, and a clear note that the plan is
 * optional: any lesson and the retry are already open. Warm amber, never red.
 */
export function PostTestNotYet({
  realmId,
  levelLabel,
  levelNumber,
  score,
  total,
  percent,
  planWeeks,
  strengths,
  growth,
  speech,
  speechKey,
  onStartWeek,
  onPractise,
  onReview,
  onRetry,
  onBack,
  backLabel = "Back to realm",
}: {
  realmId: RealmLessonThemeId;
  levelLabel: string;
  levelNumber: number;
  score: number;
  total: number;
  percent: number;
  planWeeks: readonly PostTestPlanWeek[];
  strengths: readonly string[];
  growth?: PostTestGrowth | null;
  speech: string;
  speechKey: string;
  onStartWeek: (week: number) => void;
  onPractise: () => void;
  onReview?: () => void;
  onRetry: () => void;
  onBack: () => void;
  /** Where the quiet back link goes, e.g. "Back to my world" for Levels 7 and 8. */
  backLabel?: string;
}) {
  const message = postTestNotYetMessage(score, total, percent);
  const firstWeek = planWeeks[0]?.week;
  const junior = levelNumber <= 2;
  const more = `${message.more} more right to pass`;
  const primary: FinishAction = firstWeek
    ? { label: `Start Week ${firstWeek}`, detail: planWeeks[0]?.skill ?? "Replay the lessons you found tricky", icon: Play, onClick: () => onStartWeek(firstWeek) }
    : { label: backLabel, onClick: onBack };
  const retry: FinishAction = { label: "Retry post-test", icon: RotateCcw, onClick: onRetry };
  const secondary: FinishAction[] = junior
    ? [retry]
    : [
        { label: "Practise weak areas", onClick: onPractise },
        ...(onReview ? [{ label: "Review my answers", icon: BookOpen, onClick: onReview }] : []),
        retry,
      ];
  const backLink = firstWeek ? (
    <button type="button" onClick={onBack} className="self-center text-[15px] font-bold text-[var(--ink-dim)] underline-offset-4 hover:text-white hover:underline">
      {backLabel}
    </button>
  ) : null;
  const stage = { realmId, levelLabel: `${levelLabel} post-test`, band: junior ? "junior" : "senior", tone: "notyet", speech, speechKey } as const;

  if (junior) {
    return (
      <FinishStage {...stage}>
        <div className="flex flex-col items-center gap-5 text-center">
          <FinishKicker>POST-TEST</FinishKicker>
          <FinishTitle size="xl">{message.title}</FinishTitle>
          <FinishMedal percent={percent} tone="notyet" size={200} />
          <p className="font-[family-name:var(--font-display)] text-2xl font-black text-[#ffe2bd]">{more}</p>
          <div className="mt-1 w-[540px] max-w-full">
            <FinishActions band="junior" primary={primary} secondary={secondary} />
          </div>
          {backLink}
        </div>
      </FinishStage>
    );
  }

  return (
    <FinishStage {...stage}>
      <div className="grid w-full max-w-[1120px] items-center gap-8 md:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] md:gap-10">
        <div className="flex flex-col items-center gap-4 text-center">
          <FinishMedal percent={percent} score={score} total={total} tone="notyet" size={240} />
          <span className="rounded-full border-2 border-[#ffc46b]/50 bg-[#ffc46b]/10 px-4 py-2 font-[family-name:var(--font-display)] font-black text-[#ffe2bd]">{more}</span>
          {strengths.length > 0 ? (
            <div className="flex flex-wrap justify-center gap-2">
              {strengths.map((skill) => (
                <span key={skill} className="inline-flex h-[34px] items-center gap-1.5 rounded-full border border-[rgb(var(--realm-rgb)/0.45)] bg-[rgb(var(--realm-rgb)/0.14)] px-3.5 text-sm font-extrabold text-white">
                  <Check aria-hidden className="h-4 w-4" strokeWidth={3.5} /> {skill}
                </span>
              ))}
            </div>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div><FinishKicker>{`${levelLabel} post-test`.toUpperCase()}</FinishKicker></div>
          <FinishTitle>{message.title}</FinishTitle>
          <FinishLine>
            {message.sub}
            {growth && growth.to > growth.from ? ` You grew from ${growth.from}% to ${growth.to}%.` : ""}
          </FinishLine>
          <FinishPanel delay={0.8} className="!p-4">
            <FinishPanelTitle icon={MapIcon}>Your plan to pass</FinishPanelTitle>
            <ol className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${planWeeks.length + 1}, minmax(0, 1fr))` }}>
              {planWeeks.map((item, index) => (
                <li key={item.week}>
                  <button
                    type="button"
                    onClick={() => onStartWeek(item.week)}
                    className={`flex h-full w-full flex-col items-start rounded-2xl p-3 text-left ${index === 0 ? "border-2 border-[#ffc46b] bg-[#ffc46b]/10" : "border border-white/15 bg-white/5 hover:bg-white/10"}`}
                  >
                    <span className="font-[family-name:var(--font-display)] text-[11px] font-black uppercase tracking-[0.14em] text-[#ffc46b]">{index === 0 ? "Up next" : "Then"} · Week {item.week}</span>
                    {item.skill ? <span className="mt-1 line-clamp-2 text-[14px] font-bold leading-snug text-white">{item.skill}</span> : null}
                  </button>
                </li>
              ))}
              <li className="flex flex-col items-start rounded-2xl border border-white/15 bg-white/5 p-3">
                <span className="font-[family-name:var(--font-display)] text-[11px] font-black uppercase tracking-[0.14em] text-[#ffd76a]">{planWeeks.length ? "Finally" : "Next"}</span>
                <span className="mt-1 text-[14px] font-bold leading-snug text-white">Retry the post-test for your RELIQ card</span>
              </li>
            </ol>
            <p className="mt-2.5 text-sm font-semibold text-[var(--ink)]">
              The plan is only a suggestion. You can do any lesson, and retry the post-test whenever you&apos;re ready.
            </p>
          </FinishPanel>
          <FinishActions delay={1.1} primary={primary} secondary={secondary} />
          {backLink}
        </div>
      </div>
    </FinishStage>
  );
}
