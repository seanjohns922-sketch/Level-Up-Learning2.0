"use client";

import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import ReliqRealmLogo, { RELIQ_KIDS_VIOLET, reliqRealmColor } from "@/components/brand/ReliqRealmLogo";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { useInBrowser } from "@/lib/use-in-browser";
import { FinishConfetti } from "./FinishConfetti";
import styles from "./finish.module.css";
import { finishThemeVars } from "./finishTheme";
import { realmBackdrop } from "./realmBackdrop";
import { useFinishFx } from "./useFinishFx";

/** win and best celebrate (confetti); calm is a plain step (Coach Review); notyet is warm amber, never red. */
export type FinishTone = "win" | "best" | "calm" | "notyet";
export type FinishBand = "junior" | "senior";

const MOTE_COLOURS = ["#ffd76a", "#c4b5fd", "#ffffff", "rgb(var(--realm-rgb))"];

/**
 * The stage every finish screen stands on: a near-black night over the realm's own home art, the realm's
 * colour glowing behind the hero piece, slow light rays, rising motes and (for a win) one burst of
 * confetti. The real RELIQ logo (kids' violet Q) sits top-left; Listen sits top-right; the bottom-right
 * corner stays clear for the Full Screen button.
 */
export default function FinishStage({
  realmId,
  levelLabel,
  tone = "win",
  band = "senior",
  speech,
  speechKey,
  backdrop = true,
  children,
}: {
  /** The realm the moment belongs to; null for whole-program moments (the maths check), lit in the kids' violet. */
  realmId: string | null;
  levelLabel?: string;
  tone?: FinishTone;
  band?: FinishBand;
  speech?: string;
  speechKey?: string;
  /** The realm's home art, dimmed, behind the stage. */
  backdrop?: boolean;
  children: ReactNode;
}) {
  const fx = useFinishFx();
  const art = backdrop && realmId ? realmBackdrop(realmId) : null;
  // In the browser the stage is portalled to <body>, so a transformed ancestor (a scaled lesson or quiz
  // frame) can't trap the full-screen stage inside itself.
  const inBrowser = useInBrowser();
  const stage = (
    <div className={styles.stage} style={finishThemeVars(realmId ? reliqRealmColor(realmId) : RELIQ_KIDS_VIOLET)} data-tone={tone} data-band={band} role="dialog" aria-modal="true">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {art ? (
          <>
            <Image src={art} alt="" fill sizes="100vw" className="object-cover opacity-[0.42]" priority />
            <div className={styles.artVeil} />
          </>
        ) : null}
        <div className={styles.rays} />
        <div className={styles.horizon} />
        {fx === "full"
          ? Array.from({ length: 14 }, (_, i) => (
              <i
                key={i}
                className={styles.mote}
                style={{ left: `${(i * 53) % 100}%`, ["--s" as string]: `${3 + (i % 4) * 2}px`, ["--c" as string]: MOTE_COLOURS[i % 4], ["--d" as string]: `${7 + (i % 5) * 1.6}s`, ["--delay" as string]: `${(i * 0.9) % 7}s`, ["--x" as string]: `${((i * 37) % 80) - 40}px` } as CSSProperties}
              />
            ))
          : null}
        {tone === "win" || tone === "best" ? <FinishConfetti fx={fx} pieces={34} spread={90} /> : null}
      </div>

      <div className="relative z-10 flex min-h-full flex-col px-6 pb-24 pt-5 sm:px-10">
        <header className="flex items-start justify-between gap-4">
          <ReliqRealmLogo realmId={realmId ?? ""} levelLabel={levelLabel} align="left" qColor={RELIQ_KIDS_VIOLET} labelColor="var(--ink-dim)" />
          {speech ? (
            <ReadAloudBtn
              text={speech}
              speechKey={speechKey}
              size="md"
              label="Listen"
              className="!border-white/25 !bg-white/10 !text-white hover:!bg-white/20"
            />
          ) : null}
        </header>
        <main className="flex flex-1 items-center justify-center py-4">{children}</main>
      </div>
    </div>
  );
  return inBrowser ? createPortal(stage, document.body) : stage;
}
