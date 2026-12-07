"use client";

import { useEffect, type CSSProperties } from "react";
import Image from "next/image";
import { Lock } from "lucide-react";
import FinishStage from "@/components/finish/FinishStage";
import { FinishActions, FinishKicker, FinishLine, FinishPanel, FinishTitle } from "@/components/finish/FinishParts";
import { realmBackdrop } from "@/components/finish/realmBackdrop";
import { useJuniorAutoRead } from "@/components/finish/useJuniorAutoRead";
import { getLegendGuideImage, type Legend } from "@/data/legends";
import { markRealmOpenSeen } from "@/lib/realm-open-state";
import styles from "./RealmOpenFinish.module.css";

/**
 * "<Realm> is open!": the end of a first pre-test, not passed, at the level a realm's RELIQ cards begin, so
 * there is no earlier card to reveal. The realm stands in an arched doorway with its guide at the corner;
 * the child sees where the path starts and the first card, still locked. No score is shown. Juniors get one
 * column, a huge button, one small choice and the main line read aloud.
 */
export default function RealmOpenFinish({
  realmId,
  realmName,
  levelLabel,
  postTestLevel,
  startWeek,
  firstLegend,
  junior,
  onStart,
  onHub,
}: {
  realmId: string;
  realmName: string;
  /** For the logo: "Level 3", "Ground Level". */
  levelLabel: string;
  /** Child-facing words for the level in "Pass the … post-test": "Level 3", "Ground". */
  postTestLevel: string;
  startWeek: number;
  /** The realm's first RELIQ card, shown locked; its character is the guide at the doorway. */
  firstLegend: Legend;
  junior: boolean;
  onStart: () => void;
  onHub: () => void;
}) {
  const title = `${realmName} is open!`;
  const lineStart = "Great effort. That test showed us where to start, so your path begins at";
  const line = `${lineStart} Week ${startWeek}.`;
  const shownLine = <>{lineStart} <span className="font-black text-white">Week {startWeek}</span>.</>;
  const cardLine = `Pass the ${postTestLevel} post-test to wake this card.`;
  const start = `Start Week ${startWeek}`;
  const hub = "Back to the hub";
  const mainLine = `${title} ${line}`;
  const speech = `${mainLine} Your first RELIQ is ${firstLegend.name}. ${cardLine} Choose ${start}, or ${hub}.`;

  // Shown once per child, realm and level: from now on this result shows the usual finish.
  useEffect(() => markRealmOpenSeen(realmId, firstLegend.yearLabel), [realmId, firstLegend.yearLabel]);
  useJuniorAutoRead(junior, mainLine);

  const art = realmBackdrop(realmId);
  const guide = getLegendGuideImage(firstLegend);
  const hero = (
    <div className={styles.hero} style={(junior ? { "--portal-w": "min(100%, 380px)", "--portal-ratio": "3 / 2", "--guide-w": "112px" } : { "--portal-w": "min(100%, 440px)", "--portal-ratio": "4 / 5", "--guide-w": "140px" }) as CSSProperties}>
      <div className={styles.portal}>
        {art ? <Image src={art} alt="" fill sizes={junior ? "380px" : "440px"} className="object-cover" priority /> : null}
        <div className={styles.portalShade} />
        <div className={styles.portalName}>
          <span className="block font-[family-name:var(--font-display)] text-[11px] font-black tracking-[0.24em] text-[var(--kicker-from)]">NEW REALM</span>
          <span className={`mt-1 block font-[family-name:var(--font-display)] font-black leading-tight text-white drop-shadow-[0_4px_18px_rgb(0_0_0_/_0.7)] ${junior ? "text-[26px]" : "text-[34px]"}`}>{realmName}</span>
        </div>
      </div>
      <div className={styles.stamp} aria-hidden>OPEN</div>
      {guide ? (
        <div className={styles.guide} aria-hidden>
          <div className={`${styles.guideBob} relative`}><Image src={guide} alt="" fill sizes="140px" className="object-contain" /></div>
        </div>
      ) : null}
    </div>
  );
  const startAction = { label: start, onClick: onStart };
  const hubAction = { label: hub, onClick: onHub };
  const stage = { realmId, levelLabel, band: junior ? "junior" : "senior", tone: "calm", speech, speechKey: `realm-open-${realmId}-${firstLegend.yearLabel}` } as const;

  if (junior) {
    return (
      <FinishStage {...stage}>
        <div className="flex flex-col items-center gap-3 text-center">
          <FinishKicker>PRE-TEST DONE</FinishKicker>
          <FinishTitle size="lg">{title}</FinishTitle>
          <div className="w-[440px] max-w-full">{hero}</div>
          <div className="max-w-[640px]"><FinishLine delay={0.9}>{shownLine}</FinishLine></div>
          <div className="w-[540px] max-w-full">
            <FinishActions band="junior" delay={1.1} primary={startAction} secondary={[hubAction]} />
          </div>
        </div>
      </FinishStage>
    );
  }

  return (
    <FinishStage {...stage}>
      <div className="grid w-full max-w-[1180px] items-center gap-10 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:gap-12">
        {hero}
        <div className="flex min-w-0 flex-col items-start gap-4">
          <FinishKicker>PRE-TEST DONE</FinishKicker>
          <FinishTitle>{title}</FinishTitle>
          <div className="max-w-[30ch]"><FinishLine>{shownLine}</FinishLine></div>
          <FinishPanel delay={0.7} className="flex w-full items-center gap-4 !p-4">
            <div className={styles.locked}>
              <Image src={firstLegend.images.cardFront} alt="" fill sizes="78px" className="object-cover" />
              <Lock className="absolute left-1/2 top-1/2 z-[1] h-7 w-7 -translate-x-1/2 -translate-y-1/2 text-white" strokeWidth={2.6} aria-hidden />
            </div>
            <div className="min-w-0">
              <div className="font-[family-name:var(--font-display)] text-[11px] font-black tracking-[0.2em] text-[var(--kicker-from)]">YOUR FIRST RELIQ</div>
              <div className="mt-0.5 font-[family-name:var(--font-display)] text-xl font-black text-white">{firstLegend.name}</div>
              <p className="mt-1 text-[15px] font-semibold leading-snug text-[var(--ink-dim)]">{cardLine}</p>
            </div>
          </FinishPanel>
          <FinishActions delay={1} primary={startAction} secondary={[hubAction]} />
        </div>
      </div>
    </FinishStage>
  );
}
