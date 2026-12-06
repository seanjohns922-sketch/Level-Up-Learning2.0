"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Flag, LayoutGrid, Lock, Play, RotateCcw, Star, Volume2, VolumeX } from "lucide-react";
import FinishCard from "@/components/finish/FinishCard";
import { FinishActions, FinishKicker, FinishStars, FinishTitle, type FinishAction } from "@/components/finish/FinishParts";
import { cheerCompanion, submitGameBest, type ChronorokGame } from "@/lib/chronorok-cards";
import { chronoSounds, chronoSoundsOn, setChronoMuted, subscribeChronoMute, unlockChronoSounds } from "@/lib/audio/chronorok-sfx";

/** Shared frame for the Chronorok games: back button, score card, sound switch, the start and results
 *  cards, the level picker, and best scores (kept on the device and saved to the server for the friends
 *  board). No XP: these are just for fun. */

export function useBest(game: ChronorokGame) {
  const key = `lul:chronorok:${game}:best`;
  const [best, setBest] = useState(0);
  useEffect(() => {
    try { queueMicrotask(() => setBest(Number(localStorage.getItem(key) ?? 0) || 0)); } catch { /* per device only */ }
  }, [key]);
  /** Records a score; returns true when it beats the best. lowerIsBetter for times and move counts. */
  function record(score: number, lowerIsBetter = false) {
    const better = best === 0 || (lowerIsBetter ? score < best : score > best);
    if (better) {
      setBest(score);
      try { localStorage.setItem(key, String(score)); } catch { /* per device only */ }
      if (!lowerIsBetter) void submitGameBest(game, score).catch(() => undefined);
      cheerCompanion();
    }
    return better;
  }
  return { best, record };
}

/** The speaker button: the games' sounds are on unless muted on this device. */
function SoundSwitch() {
  const on = useSyncExternalStore(subscribeChronoMute, chronoSoundsOn, () => true);
  // Every game shows the switch, so it is also where the audio is woken by the first tap or key.
  useEffect(() => {
    const options = { capture: true, passive: true } as const;
    window.addEventListener("pointerdown", unlockChronoSounds, options);
    window.addEventListener("keydown", unlockChronoSounds, options);
    return () => { window.removeEventListener("pointerdown", unlockChronoSounds, options); window.removeEventListener("keydown", unlockChronoSounds, options); };
  }, []);
  return (
    <button type="button" onClick={() => { setChronoMuted(on); if (!on) window.setTimeout(chronoSounds.tap, 30); }} aria-pressed={!on} aria-label={on ? "Mute the game" : "Turn the game's sound on"} title={on ? "Mute" : "Sound on"}
      className="chronoGlass chronoPress pointer-events-auto grid h-12 w-12 place-items-center rounded-full">
      {on ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5 text-[#ffb0c8]" />}
    </button>
  );
}

/** The bar across the top. `pulse` replays a little bump on the score when it changes (a milestone, a
 *  roll); `glow` lights the score up (past your best). */
export function GameHeader({ backHref, title, accent, value, sub, pulse, glow }: { backHref: string; title: string; accent: string; value: string; sub?: string; pulse?: number | string; glow?: string }) {
  const router = useRouter();
  return (
    <header className="pointer-events-none absolute inset-x-4 top-4 z-30 flex items-start justify-between gap-3">
      <button type="button" onClick={() => router.push(backHref)} className="chronoGlass chronoPress pointer-events-auto flex h-12 items-center gap-2 rounded-full px-5 font-display text-[13px] font-black tracking-[0.05em]"><ArrowLeft className="h-4 w-4" />CHRONOROK</button>
      <div className="chronoGlass chronoScore rounded-2xl px-6 pb-2 pt-1.5 text-center" style={glow ? { borderColor: glow, boxShadow: `0 0 0 1px ${glow}, 0 0 26px ${glow}66, 0 10px 30px rgba(0,0,0,.35)` } : undefined}>
        <p className="font-display text-[11px] font-black tracking-[0.16em]" style={{ color: accent }}>{title}</p>
        <p key={pulse} className={`font-display text-4xl font-black leading-tight tabular-nums ${pulse === undefined ? "" : "chronoBump"}`} style={glow ? { color: glow } : undefined}>{value}</p>
        {sub ? <p className="text-[13px] font-bold text-[#e6dcff]">{sub}</p> : null}
      </div>
      <span className="flex w-[154px] justify-end"><SoundSwitch /></span>
    </header>
  );
}

export type CardAction = { label: string; onClick: () => void; primary?: boolean; icon?: "retry" | "next" | "play" | "levels"; hint?: string };
const ICONS = { retry: RotateCcw, next: ArrowRight, play: Play, levels: LayoutGrid } as const;

/** How the card feels: a start card, a win, a new best (gold, confetti, fanfare) or a loss (kind). */
export type CardTone = "ready" | "win" | "best" | "lose";
const FINISH_TONE = { ready: "calm", win: "win", best: "best", lose: "notyet" } as const;

/** The start and results card, in the shared finish look (Chronorok's gold). `delay` (ms) lets the moment
 *  before it land (a crash, the finish line): the card can't be seen or tapped until then. `stars` (0–3)
 *  land one by one with a ping each. */
export function GameCard({ delay = 0, ...card }: { tone: CardTone; kicker: string; title: string; body?: ReactNode; stars?: number; actions: CardAction[]; delay?: number; backHref?: string }) {
  const [shown, setShown] = useState(delay === 0);
  useEffect(() => {
    if (shown) return;
    const timer = window.setTimeout(() => setShown(true), delay);
    return () => window.clearTimeout(timer);
  }, [delay, shown]);
  return shown ? <ShownGameCard {...card} /> : null;
}

function ShownGameCard({ tone, kicker, title, body, stars, actions, backHref }: { tone: CardTone; kicker: string; title: string; body?: ReactNode; stars?: number; actions: CardAction[]; backHref?: string }) {
  const router = useRouter();
  // The card's sounds, scheduled on the audio clock to land with its animations.
  useEffect(() => {
    if (stars) chronoSounds.stars(stars, 0.45, 0.2);
    // A new best's fanfare follows the stars, if there are any.
    if (tone === "best") chronoSounds.newBest(stars ? 0.55 + stars * 0.2 : 0.15);
  }, [tone, stars]);
  const toFinish = (action: CardAction): FinishAction => ({
    label: action.label,
    hint: action.hint,
    icon: action.icon ? ICONS[action.icon] : undefined,
    onClick: () => { chronoSounds.tap(); action.onClick(); },
  });
  const primary = actions.find((action) => action.primary) ?? actions[0];
  const rest = actions.filter((action) => action !== primary).map(toFinish);
  const back: FinishAction[] = backHref ? [{ label: "Back to Chronorok", onClick: () => { chronoSounds.tap(); router.push(backHref); } }] : [];
  return (
    <FinishCard tone={FINISH_TONE[tone]} accent="chronorok">
      <FinishKicker>{kicker}</FinishKicker>
      <FinishTitle size="md">{title}</FinishTitle>
      {stars !== undefined ? <FinishStars earned={stars} size={52} delay={0.45} /> : null}
      {body ? <div className="font-bold text-[var(--ink)]">{body}</div> : null}
      {primary ? <FinishActions delay={0.3} primary={toFinish(primary)} secondary={[...rest, ...back]} /> : null}
    </FinishCard>
  );
}

export type LevelChoice = { name: string; locked: boolean; stars: number; note?: string };

/** The level or track picker: a title card with how to play, then a grid of numbered tiles with stars. */
export function LevelPicker({ unit, heading, intro, controls, choices, onPick }: { unit: "Level" | "Track"; heading: string; intro: ReactNode; controls: ReactNode; choices: LevelChoice[]; onPick: (index: number) => void }) {
  return (
    <div className="mx-auto mt-36 max-w-[760px] pb-24">
      <div className="chronoGlass chronoRise mb-4 rounded-3xl p-5 text-center">
        <h1 className="chronoTitle text-3xl">{heading}</h1>
        <p className="mt-1 font-bold text-[#f1ebff]">{intro}</p>
        <p className="mt-2 text-sm font-bold text-[#e6dcff]">{controls}</p>
      </div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {choices.map((choice, i) => (
          <button key={choice.name} type="button" disabled={choice.locked} onClick={() => { chronoSounds.tap(); onPick(i); }} aria-label={`${unit} ${i + 1}, ${choice.name}${choice.locked ? ", locked" : `, ${choice.stars} of 3 stars`}`}
            className={`chronoGlass chronoRise chronoPress chronoLevel rounded-2xl p-4 text-left ${choice.locked ? "opacity-50" : ""}`} style={{ animationDelay: `${60 + i * 35}ms` }}>
            <p className="flex items-center gap-2 font-display text-[11px] font-black tracking-[0.16em] text-[#c4b5fd]">{unit.toUpperCase()} {i + 1}{unit === "Track" ? <Flag className="h-3.5 w-3.5 text-[#ffc94a]" /> : null}</p>
            <p className="mt-0.5 font-display text-[17px] font-black leading-tight text-white">{choice.name}</p>
            <p className="mt-1.5 flex items-center gap-0.5">{choice.locked ? <Lock className="h-4 w-4" /> : [0, 1, 2].map((n) => <Star key={n} className="h-4 w-4" fill={n < choice.stars ? "#ffd76a" : "transparent"} color="#ffd76a" />)}</p>
            {choice.note ? <p className="text-xs font-bold text-[#e6dcff]">{choice.note}</p> : null}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Set on <html> by GameCanvas when a slow device steps down: the glass panels lose their blur. */
export const LOW_POWER_ATTRIBUTE = "data-chrono-low-power";

export const GAME_STYLES = `
  .chronoGame .chronoGlass{background:rgba(28,16,56,.56);border:1px solid rgba(214,196,255,.28);box-shadow:0 10px 30px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.08);backdrop-filter:blur(12px)}
  .chronoGame .chronoTitle{font-family:var(--font-display);font-weight:900;letter-spacing:.08em;color:#ffe2a0;text-shadow:0 2px 14px rgba(245,180,50,.6)}
  .chronoGame kbd{padding:1px 7px;border-radius:6px;background:rgba(255,255,255,.18);font:800 12px var(--font-sans)}
  .chronoGame .chronoPrimary{color:#fff;background:linear-gradient(180deg,#a78bfa 0%,#7c3aed 100%);box-shadow:0 5px 0 #4c1d95,0 10px 24px rgba(124,58,237,.45),inset 0 1px 0 rgba(255,255,255,.35);text-shadow:0 1px 0 rgba(0,0,0,.25)}
  .chronoGame .chronoPress{transition:transform .12s ease,filter .12s ease}
  .chronoGame .chronoPress:not(:disabled):hover{transform:translateY(-2px);filter:brightness(1.08)}
  .chronoGame .chronoPress:not(:disabled):active{transform:translateY(2px) scale(.97)}
  .chronoGame .chronoLevel:not(:disabled):hover{box-shadow:0 0 0 1px rgba(196,181,253,.7),0 12px 30px rgba(124,58,237,.35)}
  :root[${LOW_POWER_ATTRIBUTE}] .chronoGame .chronoGlass{backdrop-filter:none;background:rgba(28,16,56,.82)}
  @media (hover:hover) and (pointer:fine){.chronoGame .chronoTouch{display:none}}

  .chronoGame .chronoBump{animation:chronoBump .35s cubic-bezier(.3,1.6,.5,1)}
  @keyframes chronoBump{0%{transform:scale(1.28)}100%{transform:scale(1)}}

  .chronoGame .chronoRise{animation:chronoRise .45s cubic-bezier(.2,.9,.3,1) both}
  @keyframes chronoFadeIn{from{opacity:0;visibility:hidden}to{opacity:1;visibility:visible}}
  @keyframes chronoRise{0%{opacity:0;transform:translateY(12px)}100%{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){
    .chronoGame .chronoRise{animation-name:chronoFadeIn}
    .chronoGame .chronoBump{animation:none}
    .chronoGame .chronoPress:not(:disabled):hover,.chronoGame .chronoPress:not(:disabled):active{transform:none}
  }
`;
