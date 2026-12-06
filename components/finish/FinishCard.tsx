"use client";

import type { ReactNode } from "react";
import { reliqRealmColor } from "@/components/brand/ReliqRealmLogo";
import { FinishConfetti } from "./FinishConfetti";
import { finishThemeVars } from "./finishTheme";
import styles from "./finish.module.css";
import { useFinishFx } from "./useFinishFx";

/**
 * The in-game form of the finish look: the same card, type, stars, reward and buttons, laid over a
 * game that has just ended (Chronorok, battles, reward pop-ups) so the scene stays visible behind it.
 * `accent` is the realm (or "chronorok", the gold) whose colour lights the card. `inline` sits the card in
 * the page flow (an activity's own finish inside a lesson) instead of over the scene.
 */
export default function FinishCard({ tone = "win", accent = "chronorok", inline = false, children }: { tone?: "win" | "best" | "notyet"; accent?: string; inline?: boolean; children: ReactNode }) {
  const fx = useFinishFx();
  return (
    <div className={inline ? "grid place-items-center" : `${styles.cardBackdrop} absolute inset-0 z-20 grid place-items-center p-6`} style={finishThemeVars(reliqRealmColor(accent))} data-tone={tone}>
      <div className={`${styles.card} ${tone === "best" ? styles.cardBest : ""} relative w-[min(560px,94vw)] overflow-hidden rounded-[32px] px-8 pb-8 pt-9 text-center`}>
        <div className={styles.cardRays} aria-hidden />
        {tone !== "notyet" ? <FinishConfetti fx={fx} pieces={26} spread={60} /> : null}
        <div className="relative flex flex-col items-center gap-4">{children}</div>
      </div>
    </div>
  );
}
