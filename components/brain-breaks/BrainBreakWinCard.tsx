"use client";

import { ArrowRight, type LucideIcon } from "lucide-react";
import FinishCard from "@/components/finish/FinishCard";
import { FinishActions, FinishKicker, FinishLine, FinishReward, FinishStars, FinishStats, FinishTitle, type FinishStat } from "@/components/finish/FinishParts";
import type { BreakBand } from "@/lib/brain-breaks/catalogue";
import type { BreakResult } from "./types";
import { useCountdown } from "./useCountdown";

export type PersonalBest = { before: number | null; isNew: boolean };

/** "BRAIN BREAK · STARPATH" over both brain-break cards. */
export const breakKicker = (realmName: string | null) => `Brain break${realmName ? ` · ${realmName}` : ""}`.toUpperCase();

function scoreStats(score: number, best: PersonalBest): FinishStat[] {
  const stats: FinishStat[] = [{ label: "Score", value: score.toLocaleString("en-AU") }];
  if (best.isNew) stats.push({ label: "Your best", value: "New best!", accent: true });
  else if (best.before !== null) stats.push({ label: "Your best", value: best.before.toLocaleString("en-AU"), accent: true });
  return stats;
}

/**
 * The end of a brain break, in the same finish card as every other end screen: gold stars, the headline,
 * the senior score and personal best, the gold XP chip (only once the server says it paid), and one big
 * Back to the lesson button that also carries on by itself.
 */
export default function BrainBreakWinCard({ realmId, realmName, icon, band, result, scored, best, paid, autoContinueSeconds, onBack }: {
  realmId: string | null;
  realmName: string | null;
  /** The break's own icon, as on its how-to card. */
  icon: LucideIcon;
  band: BreakBand;
  result: BreakResult;
  scored: boolean;
  best: PersonalBest;
  /** XP the server paid: null while asking, 0 when nothing was paid. */
  paid: number | null;
  /** Seconds until it carries on by itself, or null when it waits for the button. */
  autoContinueSeconds: number | null;
  onBack: () => void;
}) {
  const junior = band === "junior";
  const stars = junior ? 3 : Math.max(1, Math.min(3, result.stars ?? 3));
  const secondsLeft = useCountdown(autoContinueSeconds ?? 0);
  const score = scored && typeof result.score === "number" ? result.score : null;
  return (
    <FinishCard tone={best.isNew ? "best" : "win"} accent={realmId} speech={result.title}>
      <FinishKicker icon={icon}>{breakKicker(realmName)}</FinishKicker>
      <FinishStars earned={stars} size={junior ? 72 : 60} delay={0.2} />
      <FinishTitle size={junior ? "lg" : "md"}>{result.title}</FinishTitle>
      <FinishLine delay={0.4}>{result.line}</FinishLine>
      {score !== null && <FinishStats stats={scoreStats(score, best)} delay={0.55} />}
      {/* Room for the chip is kept while the server answers, so the card doesn't jump when it pays. */}
      {paid === null ? <div className={junior ? "h-16" : "h-[52px]"} aria-hidden />
        : paid > 0 ? <FinishReward amount={paid} delay={0} size={junior ? "lg" : "md"} /> : null}
      <FinishActions
        band={band}
        delay={0.7}
        primary={{
          label: "Back to the lesson",
          detail: autoContinueSeconds === null ? undefined : `Carries on by itself in ${Math.max(1, secondsLeft)} s`,
          icon: ArrowRight,
          onClick: onBack,
        }}
      />
    </FinishCard>
  );
}
