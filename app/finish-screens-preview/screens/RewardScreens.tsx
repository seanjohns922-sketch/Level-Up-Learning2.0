"use client";

import Image from "next/image";
import { useEffect } from "react";
import { DEMO_STREAK, previewStreakReward } from "@/lib/learning-streak";
import { previewXpAward } from "@/lib/xp-quests";
import { realmBackdrop } from "@/components/finish/realmBackdrop";
import { realmFixture } from "./realmFixtures";
import type { PreviewOptions } from "./types";

/**
 * Pop-ups that land over another screen, the real ones (StreakRewardReveal and XpRewardReveal in the root
 * layout) over a still of the realm. pass = the 5-day streak reward; not yet = Week 3 cleared (+100).
 */
export function RewardScreen({ band, result, realm }: PreviewOptions & { replay: () => void }) {
  const streak = result === "pass";
  const fx = realmFixture(realm, band);
  useEffect(() => {
    if (streak) previewStreakReward({ day: 5, xp: 500 }, { ...DEMO_STREAK, streak: 5, nextDay: 10, nextXp: 1000 });
    else previewXpAward({ kind: "week", xp: 100, realm: fx.realm, level: fx.year, week: 3 });
  }, [fx.realm, fx.year, streak]);
  return (
    <div className="fixed inset-0 overflow-hidden bg-black">
      <Image src={realmBackdrop(fx.realm) ?? "/images/number-nexus-home-bg-y4-v2.jpg"} alt="" fill sizes="100vw" className="object-cover" priority />
    </div>
  );
}
