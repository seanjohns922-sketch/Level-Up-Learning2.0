"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Check, ChevronRight, Target } from "lucide-react";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishKicker, FinishPanel, FinishPanelTitle, FinishTitle } from "@/components/finish/FinishParts";
import type { CoachReview } from "@/lib/lesson-coach";
import { speak, useAutoReadSetting, useSpeechInteractionReady } from "@/lib/speak";

// Post-lesson "coach" screen: performance guidance only (the Reflection screen owns the celebration and
// confidence). It stands on the finish stage in the lesson's realm, with Listen for non-readers.

function buildSpokenSummary(review: CoachReview): string {
  const parts: string[] = ["Great work!"];
  if (review.practised.length) parts.push(`You practised ${review.practised.join(", ")}.`);
  if (review.didWell.length) parts.push(review.didWell.join(" "));
  if (review.keepPractising.length) parts.push(`Keep practising: ${review.keepPractising.join(" ")}`);
  if (review.coachTip) parts.push(`Coach tip: ${review.coachTip}`);
  if (review.nextUpLabel) parts.push(`Next up: ${review.nextUpLabel}.`);
  parts.push("Choose Continue when you are ready.");
  return parts.join(" ");
}

export default function LessonCoachReview({
  review,
  levelNumber,
  realmId,
  onContinue,
}: {
  review: CoachReview;
  levelNumber?: number;
  realmId?: string;
  onContinue: () => void;
}) {
  const junior = (levelNumber ?? 1) <= 2;
  const { autoReadEnabled } = useAutoReadSetting();
  const speechReady = useSpeechInteractionReady();
  const spoken = buildSpokenSummary(review);
  const autoReadOnceRef = useRef(false);

  useEffect(() => {
    if (!junior || !autoReadEnabled || !speechReady || autoReadOnceRef.current) return;
    autoReadOnceRef.current = true;
    void speak(spoken, undefined, "auto");
  }, [junior, autoReadEnabled, speechReady, spoken]);

  return (
    <FinishStage realmId={realmId ?? "number"} levelLabel={levelNumber === undefined ? undefined : levelNumber === 0 ? "Ground Level" : `Level ${levelNumber}`} band={junior ? "junior" : "senior"} tone="calm" speech={spoken}>
      <div className="flex w-full max-w-[760px] flex-col gap-4">
        <div><FinishKicker>COACH REVIEW</FinishKicker></div>
        <FinishTitle size="md">Great work</FinishTitle>

        {review.practised.length > 0 ? (
          <Section title="What you practised" delay={0.4}>
            <div className="flex flex-wrap gap-2">
              {review.practised.map((s) => (
                <span key={s} className="rounded-full border border-[rgb(var(--realm-rgb)/0.45)] bg-[rgb(var(--realm-rgb)/0.14)] px-3 py-1 text-sm font-bold text-white">
                  {s}
                </span>
              ))}
            </div>
          </Section>
        ) : null}

        {review.didWell.length > 0 ? (
          <Section title="What you did well" delay={0.5}>
            <div className="grid gap-1.5">
              {review.didWell.map((s) => (
                <div key={s} className="flex items-start gap-2 text-base font-semibold text-white">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(var(--realm-rgb))]" aria-hidden />
                  <span>{s}</span>
                </div>
              ))}
            </div>
          </Section>
        ) : null}

        {review.keepPractising.length > 0 ? (
          <Section title="Keep practising" delay={0.6}>
            <div className="grid gap-1.5">
              {review.keepPractising.map((s) => (
                <div key={s} className="rounded-lg border-l-2 border-[rgb(var(--realm-rgb))] bg-white/5 py-1.5 pl-3 pr-2 text-base font-semibold text-white/90">
                  {s}
                </div>
              ))}
            </div>
          </Section>
        ) : null}

        {review.coachTip ? (
          <FinishPanel delay={0.7} className="!p-4">
            <FinishPanelTitle icon={Target}>Coach tip</FinishPanelTitle>
            <p className="mt-1.5 text-base font-bold leading-snug text-[var(--ink)]">{review.coachTip}</p>
          </FinishPanel>
        ) : null}

        {review.nextUpLabel ? (
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
            <span className="font-[family-name:var(--font-display)] text-[11px] font-black tracking-[0.16em] text-[var(--ink-dim)]">NEXT UP</span>
            <ChevronRight className="h-4 w-4 text-[rgb(var(--realm-rgb))]" aria-hidden />
            <span className="font-black text-white">{review.nextUpLabel}</span>
          </div>
        ) : null}

        <FinishActions band={junior ? "junior" : "senior"} delay={0.8} primary={{ label: "Continue", onClick: onContinue }} />
      </div>
    </FinishStage>
  );
}

function Section({ title, delay, children }: { title: string; delay: number; children: ReactNode }) {
  return (
    <FinishPanel delay={delay} className="!p-4">
      <div className="font-[family-name:var(--font-display)] text-[11px] font-black tracking-[0.16em] text-[var(--ink-dim)]">{title.toUpperCase()}</div>
      <div className="mt-2">{children}</div>
    </FinishPanel>
  );
}
