"use client";

import type { ReactNode } from "react";
import { RELIQ_KIDS_VIOLET, reliqRealmColor } from "@/components/brand/ReliqRealmLogo";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { FinishConfetti } from "./FinishConfetti";
import type { FinishTone } from "./FinishStage";
import { finishThemeVars } from "./finishTheme";
import styles from "./finish.module.css";
import { useFinishFx } from "./useFinishFx";

/**
 * The in-game form of the finish look: the same card, type, stars, reward and buttons, laid over a
 * game that has just ended (Chronorok, battles, reward pop-ups) so the scene stays visible behind it.
 * `accent` is the realm (or "chronorok", the gold) whose colour lights the card. `inline` sits the card in
 * the page flow (an activity's own finish inside a lesson) instead of over the scene.
 */
export default function FinishCard({ tone = "win", accent = "chronorok", inline = false, speech, children }: { tone?: FinishTone; /** A realm, "chronorok", or null for the child's own moments (the kids' violet). */ accent?: string | null; inline?: boolean; /** Read aloud by the Listen button in the card's corner. */ speech?: string; children: ReactNode }) {
  const fx = useFinishFx();
  return (
    <div className={inline ? "grid place-items-center" : `${styles.cardBackdrop} absolute inset-0 z-20 grid place-items-center p-6`} style={finishThemeVars(accent ? reliqRealmColor(accent) : RELIQ_KIDS_VIOLET)} data-tone={tone}>
      <div className={`${styles.card} ${tone === "best" ? styles.cardBest : ""} relative w-[min(560px,94vw)] overflow-hidden rounded-[32px] px-8 pb-8 pt-9 text-center`}>
        <div className={styles.cardRays} aria-hidden />
        {speech ? (
          <ReadAloudBtn text={speech} size="md" label="Listen" className="!absolute right-4 top-4 z-10 !border-white/25 !bg-white/10 !text-white hover:!bg-white/20" />
        ) : null}
        {tone === "win" || tone === "best" ? <FinishConfetti fx={fx} pieces={26} spread={60} /> : null}
        <div className="relative flex flex-col items-center gap-4">{children}</div>
      </div>
    </div>
  );
}
