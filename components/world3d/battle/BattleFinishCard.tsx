"use client";

import { Home, Swords } from "lucide-react";
import FinishCard from "@/components/finish/FinishCard";
import { FinishActions, FinishKicker, FinishReward, FinishTitle } from "@/components/finish/FinishParts";
import type { ArenaOutcome } from "@/components/world3d/battle/BattleArena";
import { BATTLE_QUESTIONS } from "@/lib/battle-questions";
import type { BattleResult } from "@/lib/battles";
import { getRealmDefinition } from "@/lib/realms/realm-registry";

/** What the finish card says, and how it feels. */
function finishWords(outcome: ArenaOutcome, friendName: string, result: BattleResult) {
  if (outcome === "me") return { title: "Victory!", line: `You beat ${friendName}!`, tone: "best" } as const;
  if (outcome === "friend") return { title: "So close!", line: `${friendName} won this one. Rematch?`, tone: "notyet" } as const;
  if (outcome === "draw") return { title: "Draw!", line: "Dead level. Nobody wins, so go again!", tone: "win" } as const;
  if (result.status === "error") return { title: "Nice battling!", line: "Your score couldn't be saved just now. Check Battles in the hub.", tone: "calm" } as const;
  if (result.status === "expired") return { title: "Out of time", line: "This battle ran out before you both finished, so it doesn't count. Rematch?", tone: "calm" } as const;
  return { title: "Turn done!", line: `${friendName} plays their turn next. You'll see who won in Battles.`, tone: "calm" } as const;
}

/** The end of a battle, over the arena, in the battle's realm: who won, the scores, the XP and a rematch. */
export default function BattleFinishCard({ realm, outcome, result, friendName, myScore, friendScore, onRematch, onHub }: {
  realm: string;
  outcome: ArenaOutcome;
  result: BattleResult;
  friendName: string;
  myScore: number;
  friendScore: number | null;
  onRematch: () => void;
  onHub: () => void;
}) {
  const words = finishWords(outcome, friendName, result);
  const realmName = getRealmDefinition(realm).name;
  const xp = result.xp ?? 0;
  const turns = outcome === "turns";
  const scoreSpeech = turns ? `You got ${myScore} of ${BATTLE_QUESTIONS}.` : `You ${myScore}, ${friendName} ${friendScore ?? "unknown"}.`;
  return (
    <FinishCard tone={words.tone} accent={realm} speech={`${words.title} ${words.line} ${scoreSpeech}${xp ? ` You earned ${xp} X P.` : result.status === "active" ? ` Your battle X P comes when ${friendName} finishes too.` : ""}`}>
      <FinishKicker icon={Swords}>{`${realmName} battle`.toUpperCase()}</FinishKicker>
      <FinishTitle size="lg">{words.title}</FinishTitle>
      <p className="text-lg font-bold text-[var(--ink)]">{words.line}</p>
      <div className="flex items-center gap-5 font-[family-name:var(--font-display)] font-black tabular-nums">
        <div className="text-center">
          <div className="text-xs tracking-[0.16em] text-[var(--ink-dim)]">YOU</div>
          <div className="text-5xl text-white">{myScore}</div>
        </div>
        <div className="text-2xl text-white/40">{turns ? `of ${BATTLE_QUESTIONS}` : "vs"}</div>
        {turns ? null : (
          <div className="text-center">
            <div className="max-w-[9rem] truncate text-xs tracking-[0.16em] text-[var(--ink-dim)]">{friendName.toUpperCase()}</div>
            <div className="text-5xl text-white/80">{friendScore ?? "?"}</div>
          </div>
        )}
      </div>
      {xp ? <FinishReward amount={xp} delay={0.8} />
        : result.status === "active" ? <p className="text-sm font-semibold text-[var(--ink-dim)]">Your battle XP comes when {friendName} finishes too.</p>
        : result.status === "finished" ? <p className="text-sm font-semibold text-[var(--ink-dim)]">No XP this time (today&apos;s battle XP is used up), but it still counts!</p> : null}
      <FinishActions
        delay={1}
        primary={{ label: "Rematch", detail: realmName, icon: Swords, onClick: onRematch }}
        secondary={[{ label: "Back to the hub", icon: Home, onClick: onHub }]}
      />
    </FinishCard>
  );
}
