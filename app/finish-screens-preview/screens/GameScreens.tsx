"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { ArrowRight, Home, LayoutGrid, Lightbulb, RotateCcw, Shield, Sparkles, Swords } from "lucide-react";
import { GAME_STYLES, GameCard } from "@/components/chronorok/GameChrome";
import FinishCard from "@/components/finish/FinishCard";
import { FinishActions, FinishKicker, FinishReward, FinishStars, FinishTitle } from "@/components/finish/FinishParts";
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

/** Chronorok mini-game results: Rune Blocks level cleared (pass) or Chrono Run lost in time (not yet). */
export function ChronorokScreen({ v, result, replay }: PreviewOptions & { replay: () => void }) {
  const won = result === "pass";
  if (v === "today") {
    return (
      <Scene src="/images/chronorok-home-bg.png">
        {won
          ? <GameCard tone="best" kicker="NEW BEST!" title="Level 4 cleared!" stars={3} body="All the runes in 9 moves." actions={[{ label: "NEXT LEVEL", onClick: replay, primary: true, icon: "next" }, { label: "LEVELS", onClick: replay, icon: "levels" }]} backHref="/finish-screens-preview" />
          : <GameCard tone="lose" kicker="CHRONO RUN" title="LOST IN TIME" body="You reached the Stone Age: 412 m." actions={[{ label: "RUN AGAIN", onClick: replay, primary: true, icon: "retry" }]} backHref="/finish-screens-preview" />}
      </Scene>
    );
  }
  return (
    <Scene src="/images/chronorok-home-bg.png">
      <FinishCard tone={won ? "best" : "notyet"} accent="chronorok">
        <FinishKicker>{won ? "NEW BEST!" : "CHRONO RUN"}</FinishKicker>
        <FinishTitle size="md">{won ? "Level 4 cleared!" : "Lost in time!"}</FinishTitle>
        {won ? <FinishStars earned={3} size={58} delay={0.4} /> : null}
        <p className="text-lg font-bold text-[var(--ink)]">{won ? "All the runes in 9 moves." : "You reached the Stone Age: 412 m. Best: 530 m."}</p>
        <FinishActions
          delay={0.9}
          primary={won ? { label: "Next level", detail: "Level 5 · The Bronze Gate", onClick: replay } : { label: "Run again", detail: "Beat 530 m", onClick: replay, icon: RotateCcw }}
          secondary={[...(won ? [{ label: "Levels", onClick: replay, icon: LayoutGrid }] : []), { label: "Chronorok", onClick: replay, icon: Home }]}
        />
      </FinishCard>
    </Scene>
  );
}

const VIOLET = "#a855f7", LIME = "#83e300", GOLD = "#ffcf4a";
const display = "Montserrat, Inter, system-ui, sans-serif";
const glass: CSSProperties = { background: "rgba(12,8,28,.78)", border: "1.5px solid rgba(255,255,255,.14)", backdropFilter: "blur(8px)", borderRadius: 18, color: "#fff" };
const button = (background: string, color = "#fff"): CSSProperties => ({ border: 0, borderRadius: 14, padding: "0 22px", height: 54, background, color, fontFamily: display, fontWeight: 900, fontSize: 17, letterSpacing: ".05em", whiteSpace: "nowrap" });

/** Battle result. Today: a copy of BattleRoom's finish card (it lives inline in the 3D arena). */
export function BattleScreen({ v, band, result, realm, replay }: PreviewOptions & { replay: () => void }) {
  const won = result === "pass";
  const fx = realmFixture(realm, band);
  if (v === "today") {
    return (
      <Scene src="/images/central-world-valley-panorama.png" tint="rgba(6,2,16,.55)">
        <div style={{ position: "absolute", left: 16, right: 16, bottom: 24, display: "flex", justifyContent: "center" }}>
          <div style={{ ...glass, padding: "20px 22px", width: "min(480px, 100%)", display: "grid", justifyItems: "center", gap: 12, textAlign: "center", borderColor: won ? GOLD : "rgba(255,255,255,.14)" }}>
            <div style={{ fontFamily: display, fontWeight: 900, fontSize: 72, lineHeight: 1, ...(won ? { background: `linear-gradient(180deg, #fff6c4, ${GOLD} 55%, #ff9a3c)`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" } : {}) }}>{won ? "VICTORY!" : "SO CLOSE!"}</div>
            <div style={{ fontWeight: 700, fontSize: 16, opacity: .9 }}>{won ? "You beat Mia!" : "Mia won this one. Rematch?"}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: display, fontWeight: 900, fontSize: 30 }}>
              <span style={{ color: VIOLET }}>{won ? 9 : 6}</span><span style={{ opacity: .6, fontSize: 18 }}>–</span><span style={{ color: LIME }}>{won ? 7 : 8}</span>
            </div>
            <span style={{ ...button(GOLD, "#3a2a00"), height: "auto", padding: "10px 20px", fontSize: 24 }}>+{won ? 30 : 10} XP</span>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", marginTop: 4 }}>
              <button type="button" onClick={replay} style={{ ...button("#C94DF2"), display: "inline-flex", alignItems: "center", gap: 8 }}><Swords size={18} aria-hidden="true" />REMATCH</button>
              <button type="button" onClick={replay} style={button("rgba(255,255,255,.14)")}>BACK TO THE HUB</button>
            </div>
          </div>
        </div>
      </Scene>
    );
  }
  return (
    <Scene src="/images/central-world-valley-panorama.png" tint="rgba(6,2,16,.45)">
      <FinishCard tone={won ? "best" : "notyet"} accent={fx.realm}>
        <FinishKicker icon={Swords}>{`${fx.name} battle`.toUpperCase()}</FinishKicker>
        <FinishTitle size="lg">{won ? "Victory!" : "So close!"}</FinishTitle>
        <div className="flex items-center gap-5 font-[family-name:var(--font-display)] font-black">
          <div className="text-center"><div className="text-xs tracking-[0.16em] text-[var(--ink-dim)]">YOU</div><div className="text-5xl text-white">{won ? 9 : 6}</div></div>
          <div className="text-2xl text-white/40">vs</div>
          <div className="text-center"><div className="text-xs tracking-[0.16em] text-[var(--ink-dim)]">MIA</div><div className="text-5xl text-white/80">{won ? 7 : 8}</div></div>
        </div>
        <FinishReward amount={won ? 30 : 10} delay={0.8} />
        <FinishActions delay={1} primary={{ label: "Rematch", detail: fx.battleTopic, onClick: replay, icon: Swords }} secondary={[{ label: "Hub", onClick: replay, icon: Home }]} />
      </FinishCard>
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
