"use client";

import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ShoppingBag } from "lucide-react";
import FinishCard from "@/components/finish/FinishCard";
import { FinishActions, FinishKicker, FinishReward, FinishTitle } from "@/components/finish/FinishParts";
import { StreakFlame } from "@/components/streak/StreakParts";
import { getCrystalReveal, subscribeCrystalReveal } from "@/lib/chrono-crystals";
import { getRevealQueue, subscribeReveal } from "@/lib/gem-reveal";
import { dismissStreakReward, getStreakReward, subscribeLearningStreak } from "@/lib/learning-streak";

const NONE: never[] = [];

/** The streak reward celebration, shown over whatever screen paid it. It waits
 *  until any gem or Chrono Crystal reveal has been closed. */
export default function StreakRewardReveal() {
  const router = useRouter();
  const reward = useSyncExternalStore(subscribeLearningStreak, getStreakReward, () => null);
  const gemsWaiting = useSyncExternalStore(subscribeReveal, getRevealQueue, () => NONE).length > 0;
  const crystalShowing = useSyncExternalStore(subscribeCrystalReveal, getCrystalReveal, () => null) !== null;
  if (!reward || gemsWaiting || crystalShowing) return null;

  const { award, streak } = reward;
  const shieldEarned = award.day % 5 === 0;
  const spoken = `${award.day}-day streak! You earned ${award.xp} X P.${shieldEarned ? " You also earned a streak shield." : ""}${streak.nextDay ? ` Next reward on day ${streak.nextDay}.` : ""}`;

  // The big button keeps the child learning; spending XP is the quiet choice.
  return (
    <div className="fixed inset-0 z-[2147483000]" role="dialog" aria-modal="true" aria-label={`${award.day}-day streak`}>
      <FinishCard tone="best" accent={null} speech={spoken}>
        <span className="grid h-28 w-28 place-items-center rounded-[34px] bg-gradient-to-b from-[#ffb057] to-[#f0610a] text-orange-50 shadow-[0_0_0_10px_rgb(255_154_60/0.18),0_0_50px_rgb(255_140_40/0.55),inset_0_3px_0_rgb(255_255_255/0.4)]">
          <StreakFlame className="h-16 w-16" />
        </span>
        <FinishKicker>LEARNING STREAK</FinishKicker>
        <FinishTitle size="lg">{award.day}-day streak!</FinishTitle>
        <FinishReward amount={award.xp} size="lg" delay={0.6} />
        <p className="max-w-xs text-sm font-bold text-[var(--ink)]">You kept coming back to learn. That’s how explorers get strong at maths.</p>
        {shieldEarned || streak.nextDay ? (
          <div className={`grid w-full gap-2.5 text-left ${shieldEarned && streak.nextDay ? "grid-cols-2" : ""}`}>
            {shieldEarned ? (
              <p className="flex items-center gap-2.5 rounded-2xl border border-sky-300/35 bg-sky-400/10 px-3.5 py-3 text-sm font-bold">
                <ShieldCheck className="h-7 w-7 shrink-0 text-sky-300" aria-hidden="true" />
                <span>Streak shield: if you miss a day, it saves your streak.</span>
              </p>
            ) : null}
            {streak.nextDay ? (
              <p className="rounded-2xl border border-white/15 bg-white/5 px-3.5 py-3 text-sm font-bold">
                <span className="block text-[var(--ink-dim)]">Next reward</span>
                Day {streak.nextDay} · +{streak.nextXp.toLocaleString("en-AU")} XP
              </p>
            ) : null}
          </div>
        ) : null}
        <FinishActions
          delay={0.9}
          primary={{ label: "Keep learning", onClick: dismissStreakReward }}
          secondary={[{ label: "Spend my XP", icon: ShoppingBag, onClick: () => { dismissStreakReward(); router.push("/marketplace"); } }]}
        />
      </FinishCard>
    </div>
  );
}
