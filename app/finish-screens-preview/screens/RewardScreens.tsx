"use client";

import Image from "next/image";
import { useEffect } from "react";
import { ArrowRight, ShieldCheck, ShoppingBag } from "lucide-react";
import { StreakFlame } from "@/components/streak/StreakParts";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import FinishCard from "@/components/finish/FinishCard";
import { FinishActions, FinishKicker, FinishReward, FinishTitle } from "@/components/finish/FinishParts";
import { DEMO_STREAK, previewStreakReward } from "@/lib/learning-streak";
import { previewXpAward } from "@/lib/xp-quests";
import { realmBackdrop } from "@/components/finish/realmBackdrop";
import { realmFixture } from "./realmFixtures";
import type { PreviewOptions } from "./types";

/** The screen the pop-up lands on (a still of the realm), dimmed behind it. */
function Behind({ realm, children }: { realm: string; children?: React.ReactNode }) {
  return (
    <div className="fixed inset-0 overflow-hidden bg-black text-white">
      <Image src={realmBackdrop(realm) ?? "/images/number-nexus-home-bg-y4-v2.jpg"} alt="" fill sizes="100vw" className="object-cover" priority />
      {children}
    </div>
  );
}

/** Pop-ups that land over another screen. pass = the 5-day streak reward; not yet = Week 3 cleared (+100). */
export function RewardScreen({ v, band, result, realm, replay }: PreviewOptions & { replay: () => void }) {
  const streak = result === "pass";
  const fx = realmFixture(realm, band);
  useEffect(() => {
    if (v !== "today") return;
    if (streak) previewStreakReward({ day: 5, xp: 500 }, { ...DEMO_STREAK, streak: 5, nextDay: 10, nextXp: 1000 });
    else previewXpAward({ kind: "week", xp: 100, realm: fx.realm, level: fx.year, week: 3 });
  }, [fx.realm, fx.year, streak, v]);
  if (v === "today") return <Behind realm={fx.realm} />;

  if (streak) {
    return (
      <Behind realm={fx.realm}>
        <FinishCard tone="best" accent={fx.realm}>
          <div className="absolute right-0 top-0"><ReadAloudBtn text="5-day streak! You earned 500 XP. You also earned a streak shield. Next reward on day 10." size="md" className="!border-white/25 !bg-white/10 !text-white" /></div>
          <span className="grid h-28 w-28 place-items-center rounded-[34px] bg-gradient-to-b from-[#ffb057] to-[#f0610a] text-orange-50 shadow-[0_0_0_10px_rgb(255_154_60/0.18),0_0_50px_rgb(255_140_40/0.55),inset_0_3px_0_rgb(255_255_255/0.4)]">
            <StreakFlame className="h-16 w-16" />
          </span>
          <FinishKicker>LEARNING STREAK</FinishKicker>
          <FinishTitle size="lg">5 days in a row!</FinishTitle>
          <FinishReward amount={500} size="lg" delay={0.6} />
          <div className="grid w-full grid-cols-2 gap-2.5 text-left">
            <div className="flex items-center gap-2.5 rounded-2xl border border-sky-300/35 bg-sky-400/10 px-3.5 py-3 text-sm font-bold"><ShieldCheck className="h-7 w-7 shrink-0 text-sky-300" />Streak shield: saves a missed day</div>
            <div className="rounded-2xl border border-white/15 bg-white/5 px-3.5 py-3 text-sm font-bold"><div className="text-[var(--ink-dim)]">Next reward</div>Day 10 · +1,000 XP</div>
          </div>
          <FinishActions delay={0.9} primary={{ label: "Keep learning", detail: "Back to your lesson", onClick: replay }} secondary={[{ label: "Spend XP", onClick: replay, icon: ShoppingBag }]} />
        </FinishCard>
      </Behind>
    );
  }
  return (
    <Behind realm={fx.realm}>
      <FinishCard tone="best" accent={fx.realm}>
        <div className="absolute right-0 top-0"><ReadAloudBtn text={`${fx.name}. Week 3 cleared! You earned 100 XP. Every lesson in Week 3 done.`} size="md" className="!border-white/25 !bg-white/10 !text-white" /></div>
        <FinishKicker>{fx.name.toUpperCase()}</FinishKicker>
        <FinishTitle size="lg">Week 3 cleared!</FinishTitle>
        <p className="text-lg font-bold text-[var(--ink)]">Every lesson and the quiz, done.</p>
        <FinishReward amount={100} size="lg" delay={0.5} />
        <FinishActions delay={0.8} primary={{ label: "Go to Week 4", detail: `Week 4 · ${fx.unit} 1`, onClick: replay, icon: ArrowRight }} secondary={[{ label: "Not now", onClick: replay }]} />
      </FinishCard>
    </Behind>
  );
}
