"use client";

import Image from "next/image";
import { ArrowRight, Lightbulb, Shield, Sparkles } from "lucide-react";
import { GAME_STYLES, GameCard } from "@/components/chronorok/GameChrome";
import BattleFinishCard from "@/components/world3d/battle/BattleFinishCard";
import FinishCard from "@/components/finish/FinishCard";
import { FinishActions, FinishKicker, FinishReward, FinishTitle } from "@/components/finish/FinishParts";
import { realmBackdrop } from "@/components/finish/realmBackdrop";
import { realmFixture } from "./realmFixtures";
import type { PreviewOptions } from "./types";

/** A still of the place the game happens, standing in for the paused 3D scene behind the card. */
function Scene({ src, children, tint = "rgba(6,2,16,.35)" }: { src: string; children: React.ReactNode; tint?: string }) {
  return (
    <div className="chronoGame fixed inset-0 overflow-hidden bg-black font-sans text-white">
      <Image src={src} alt="" fill sizes="100vw" className="object-cover" priority />
      <div className="absolute inset-0" style={{ background: tint }} />
      <style>{GAME_STYLES}</style>
      {children}
    </div>
  );
}

/** Chronorok mini-game results, the real card: Rune Blocks level cleared (pass) or Chrono Run lost in time (not yet). */
export function ChronorokScreen({ result, replay }: PreviewOptions & { replay: () => void }) {
  return (
    <Scene src="/images/chronorok-home-bg.png">
      {result === "pass"
        ? <GameCard tone="best" kicker="NEW BEST!" title="Level 4 cleared!" stars={3} body={<p>9 rolls · best possible 9</p>} actions={[{ label: "Next level", onClick: replay, primary: true, icon: "next", hint: "Space" }, { label: "Try again", onClick: replay, icon: "retry", hint: "R" }, { label: "Levels", onClick: replay, icon: "levels" }]} backHref="/finish-screens-preview" />
        : <GameCard tone="lose" kicker="LOST IN TIME" title="412 m" body={<p>Reached the Stone Age · Best 530 m</p>} actions={[{ label: "Run again", onClick: replay, primary: true, icon: "retry", hint: "Space" }]} backHref="/finish-screens-preview" />}
    </Scene>
  );
}

/** Battle result, the real card over the arena: a win (pass) or so close (not yet). */
export function BattleScreen({ band, result, realm, replay }: PreviewOptions & { replay: () => void }) {
  const won = result === "pass";
  const fx = realmFixture(realm, band);
  return (
    <Scene src="/images/central-world-valley-panorama.png" tint="rgba(6,2,16,.45)">
      <BattleFinishCard realm={fx.realm} outcome={won ? "me" : "friend"} result={{ status: "finished", xp: won ? 30 : 10, myScore: won ? 9 : 6, friendScore: won ? 7 : 8, won, draw: false }} friendName="Mia" myScore={won ? 9 : 6} friendScore={won ? 7 : 8} onRematch={replay} onHub={replay} />
    </Scene>
  );
}

/** Brain break victory (auto-continues after 2.6 s). Today: a copy of BrainBreak's victory phase. */
export function BrainBreakScreen({ v, band, realm, replay }: PreviewOptions & { replay: () => void }) {
  const victory = band === "junior" ? "Confusion cleared — your mind is sharp again!" : "Distraction dodged — focus locked in!";
  const tip = band === "junior" ? "When it feels confusing, take it one step at a time." : "Put away what distracts you before you start.";
  if (v === "today") {
    return (
      <div className="fixed inset-0 overflow-hidden bg-[#0b0718] text-white">
        <div className="absolute left-1/2 top-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: "radial-gradient(circle, rgba(167,139,250,0.6) 0%, transparent 70%)" }} />
        <div className="absolute left-1/2 top-[40%] -translate-x-1/2 text-center" style={{ width: "min(90vw, 640px)" }}>
          <Sparkles className="mx-auto h-24 w-24" />
          <div className="mt-3 font-mono font-black uppercase" style={{ fontSize: "2.6rem", letterSpacing: "0.08em", background: "linear-gradient(180deg, #fff8e8 0%, #e8c878 60%, #8b6520 100%)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent" }}>Defeated!</div>
          <div className="mt-2 font-sans text-[1.4rem] font-bold text-white/95">{victory}</div>
          <div className="mx-auto mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-300/40 bg-emerald-400/15 px-4 py-1.5 font-mono font-black uppercase tracking-[0.16em] text-emerald-100"><Shield className="h-4 w-4" /> +10 XP earned!</div>
          <div className="mx-auto mt-4 max-w-[460px] rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 font-sans font-semibold text-white/80"><span className="inline-flex items-center gap-1.5"><Lightbulb className="h-4 w-4 shrink-0" /> {tip}</span></div>
          <div className="mt-4 font-mono text-[0.85rem] font-bold uppercase tracking-[0.28em] text-white/55">Back to the adventure…</div>
        </div>
      </div>
    );
  }
  return (
    <Scene src={realmBackdrop(realm) ?? "/images/number-nexus-home-bg-y4-v2.jpg"} tint="rgba(18,8,39,.6)">
      <FinishCard tone="win" accent={realm}>
        <FinishKicker>BRAIN BREAK</FinishKicker>
        <FinishTitle size="lg">Defeated!</FinishTitle>
        <p className="text-xl font-bold text-white">{victory}</p>
        <FinishReward amount={10} delay={0.7} size={band === "junior" ? "lg" : "md"} />
        <div className="flex items-start gap-2 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-left font-bold text-[var(--ink)]"><Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-[#ffd76a]" />{tip}</div>
        <FinishActions band={band} delay={0.9} primary={{ label: "Back to the lesson", detail: "Carries on by itself in 3 s", onClick: replay, icon: ArrowRight }} />
      </FinishCard>
    </Scene>
  );
}
