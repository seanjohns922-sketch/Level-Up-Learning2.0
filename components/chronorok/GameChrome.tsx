"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Flag, LayoutGrid, Lock, Play, RotateCcw, Star, Volume2, VolumeX } from "lucide-react";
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
const TONE_COLOUR: Record<CardTone, string> = { ready: "#c4b5fd", win: "#86efac", best: "#ffd76a", lose: "#ffb0c8" };

const CONFETTI = ["#ffd76a", "#c4b5fd", "#7ff0ff", "#ff9ad5", "#86efac", "#ffffff"];

/** The start and results card. `delay` (ms) lets the moment before it land (a crash, the finish line):
 *  the card can't be seen or tapped until then. `stars` (0–3) land one by one with a ping each. */
export function GameCard({ tone, kicker, title, body, stars, actions, delay = 0, backHref }: { tone: CardTone; kicker: string; title: string; body?: ReactNode; stars?: number; actions: CardAction[]; delay?: number; backHref?: string }) {
  const router = useRouter();
  const colour = TONE_COLOUR[tone];
  const seconds = delay / 1000;
  // The card's sounds, scheduled on the audio clock to land with its animations.
  useEffect(() => {
    if (stars) chronoSounds.stars(stars, seconds + 0.45, 0.2);
    // A new best's fanfare follows the stars, if there are any.
    if (tone === "best") chronoSounds.newBest(seconds + (stars ? 0.55 + stars * 0.2 : 0.15));
  }, [tone, stars, seconds]);
  const all: CardAction[] = backHref ? [...actions, { label: "BACK TO CHRONOROK", onClick: () => router.push(backHref) }] : actions;
  return (
    <div className="chronoCardBackdrop absolute inset-0 z-20 grid place-items-center p-6" style={{ animationDelay: `${delay}ms` }}>
      <div className={`chronoGlass chronoCard relative w-[min(480px,92vw)] rounded-[28px] px-7 pb-7 pt-8 text-center ${tone === "best" ? "chronoCardBest" : ""}`} style={{ animationDelay: `${delay}ms`, ["--tone" as string]: colour }}>
        {tone === "best" ? (
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[28px]" aria-hidden="true">
            {Array.from({ length: 22 }, (_, i) => (
              <i key={i} className="chronoConfetti" style={{ left: `${(i * 37) % 100}%`, background: CONFETTI[i % CONFETTI.length], animationDelay: `${delay + 200 + ((i * 53) % 600)}ms`, ["--drift" as string]: `${((i * 29) % 60) - 30}px`, ["--spin" as string]: `${(i % 2 ? 1 : -1) * (240 + i * 20)}deg` }} />
            ))}
          </div>
        ) : null}
        <p className="chronoKicker font-display text-xs font-black tracking-[0.24em]" style={{ color: colour, animationDelay: `${delay + 80}ms` }}>{kicker}</p>
        <h1 className="chronoTitle chronoCardTitle mt-1 text-4xl sm:text-5xl" style={{ animationDelay: `${delay + 140}ms` }}>{title}</h1>
        {stars !== undefined ? (
          <div className="mt-3 flex justify-center gap-2" role="img" aria-label={`${stars} of 3 stars`}>
            {[0, 1, 2].map((n) => (
              <Star key={n} className={`h-11 w-11 ${n < stars ? "chronoStarOn" : "chronoStarOff"}`} style={{ animationDelay: `${delay + 450 + n * 200}ms` }} fill={n < stars ? "#ffd76a" : "transparent"} color={n < stars ? "#ffd76a" : "rgba(255,255,255,.35)"} strokeWidth={1.6} />
            ))}
          </div>
        ) : null}
        {body ? <div className="chronoRise mt-2 font-bold text-[#f1ebff]" style={{ animationDelay: `${delay + 220}ms` }}>{body}</div> : null}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {all.map((action, i) => {
            const Icon = action.icon ? ICONS[action.icon] : null;
            return (
              <button key={action.label} type="button" onClick={() => { chronoSounds.tap(); action.onClick(); }} style={{ animationDelay: `${delay + 300 + i * 60}ms` }}
                className={`chronoRise chronoPress inline-flex items-center gap-2 rounded-full font-display font-black ${action.primary ? "chronoPrimary h-14 px-8 text-[15px]" : "chronoGlass h-12 px-5 text-sm"}`}>
                {Icon ? <Icon className="h-4 w-4" /> : null}{action.label}{action.hint ? <kbd className="ml-1">{action.hint}</kbd> : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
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

  .chronoGame .chronoCardBackdrop{background:radial-gradient(ellipse at 50% 45%,rgba(40,16,80,.35),rgba(6,2,16,.72));animation:chronoFadeIn .35s ease-out both}
  .chronoGame .chronoCard{box-shadow:0 0 0 1px color-mix(in srgb,var(--tone) 45%,transparent),0 0 40px color-mix(in srgb,var(--tone) 22%,transparent),0 24px 60px rgba(0,0,0,.5);animation:chronoCardIn .55s cubic-bezier(.2,1.25,.35,1) both}
  .chronoGame .chronoCardBest{border-color:#ffd76a}
  .chronoGame .chronoKicker{animation:chronoKicker .6s cubic-bezier(.2,.9,.3,1) both}
  .chronoGame .chronoCardTitle{animation:chronoTitleIn .55s cubic-bezier(.2,1.5,.4,1) both}
  .chronoGame .chronoRise{animation:chronoRise .45s cubic-bezier(.2,.9,.3,1) both}
  .chronoGame .chronoStarOn{animation:chronoStar .5s cubic-bezier(.2,1.7,.4,1) both;filter:drop-shadow(0 0 10px rgba(255,215,106,.8))}
  .chronoGame .chronoStarOff{animation:chronoRise .4s ease-out both}
  .chronoGame .chronoConfetti{position:absolute;top:-14px;width:8px;height:14px;border-radius:2px;opacity:0;animation:chronoConfetti 1.9s cubic-bezier(.25,.6,.4,1) both}
  @keyframes chronoFadeIn{from{opacity:0;visibility:hidden}to{opacity:1;visibility:visible}}
  @keyframes chronoCardIn{0%{opacity:0;visibility:hidden;transform:translateY(40px) scale(.86)}100%{opacity:1;visibility:visible;transform:none}}
  @keyframes chronoKicker{0%{opacity:0;letter-spacing:.6em}100%{opacity:1;letter-spacing:.24em}}
  @keyframes chronoTitleIn{0%{opacity:0;transform:scale(.6)}100%{opacity:1;transform:none}}
  @keyframes chronoRise{0%{opacity:0;transform:translateY(12px)}100%{opacity:1;transform:none}}
  @keyframes chronoStar{0%{opacity:0;transform:scale(0) rotate(-120deg)}100%{opacity:1;transform:none}}
  @keyframes chronoConfetti{0%{opacity:1;transform:translate(0,0) rotate(0)}100%{opacity:0;transform:translate(var(--drift),380px) rotate(var(--spin))}}
  @media (prefers-reduced-motion:reduce){
    .chronoGame .chronoCard,.chronoGame .chronoCardTitle,.chronoGame .chronoRise,.chronoGame .chronoStarOn,.chronoGame .chronoStarOff,.chronoGame .chronoKicker{animation-name:chronoFadeIn}
    .chronoGame .chronoConfetti{display:none}
    .chronoGame .chronoBump{animation:none}
    .chronoGame .chronoPress:not(:disabled):hover,.chronoGame .chronoPress:not(:disabled):active{transform:none}
  }
`;
