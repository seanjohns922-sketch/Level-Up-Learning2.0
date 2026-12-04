"use client";

import { FullscreenToggle } from "@/components/FullscreenToggle";
import { WorldLoadingVeil, isWorldVisible } from "@/components/world3d/WorldLoadingVeil";
import { RELIQ_LETTERS_PATH, RELIQ_Q_PATH } from "@/lib/brand-reliq-logo-paths";
import { getReliqsColor } from "@/lib/reliqs-brand";

import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { ArrowLeft, Lock, Play, Sparkles, X } from "lucide-react";
import { ChronorokWorldScene, CHRONOROK_BOUNDS, CHRONOROK_PORTALS, CHRONOROK_ROAM, CHRONOROK_SPAWN, CHRONOROK_SPIRE, type ChronorokPortalId } from "@/components/world3d/ChronorokWorldScene";
import { EMPTY_WORLD_MOVE_INPUT, KeyboardWorldAction, SharedThirdPersonPlayer, type WorldMoveInput } from "@/components/world3d/SharedWorldPlayer";
import { WorldTouchControls } from "@/components/world3d/WorldTouchControls";
import { WorldKeyHints } from "@/components/world3d/WorldKeyHints";
import { WorldInteractionPrompt } from "@/components/world3d/WorldInteractionPrompt";
import { WorldVoiceButton } from "@/components/world3d/WorldVoiceButton";
import { WorldAdaptiveResolution } from "@/components/world3d/WorldRendering";
import { useRealmArrival } from "@/components/world3d/realm-v2/useRealmArrival";
import { ChronorokSoundButton } from "@/components/chronorok/ChronorokSoundButton";
import { chronorokSounds } from "@/lib/audio/chronorok-sfx";
import { useChronorokProgress } from "@/lib/useChronorokProgress";
import { CHRONOROK_VIDEOS } from "@/data/chronorok-artwork";
import Image from "next/image";
import { CHRONOROK_OPEN_DAYS, CRYSTALS_TO_AWAKEN, gradeName } from "@/lib/chronorok";
import { FriendsBoard } from "@/components/chronorok/FriendsBoard";
import type { ChronorokGame } from "@/lib/chronorok-cards";

/** Chronorok hub: a walkable golden-hour mesa with the Awakening Spire and four
 *  glowing portals leading to the four games. A short flyover plays on the first
 *  visit on a device; the games can be reached by walking, by tapping a portal's
 *  sign, or from the GAMES list. */

type PortalKey = ChronorokPortalId;
const PORTAL_ORDER: PortalKey[] = ["arena", "rift", "cave", "rune"];
const PORTAL_TARGETS = PORTAL_ORDER.map((id) => ({ id, position: CHRONOROK_PORTALS[id].position, distance: 9 }));
const INTERACTION_TARGETS = [...PORTAL_TARGETS, { id: "spire", position: CHRONOROK_SPIRE, distance: 10 }];
/** What the hub adds to each portal (its game, place and colour live with the portal in the scene). */
const PORTALS: Record<PortalKey, { blurb: string; art: string; href: string; board: ChronorokGame; chime: number }> = {
  arena: { blurb: "Stunt bikes through the castle tracks. Flip in the air to save time.", art: "/images/chronorok/arena-gate.webp", href: "/world/chronorok/relic-rider", board: "relic-rider", chime: 660 },
  rift: { blurb: "Run the time tunnels. Turn onto the walls and leap the gaps.", art: "/images/chronorok/rift-portal.webp", href: "/world/chronorok/chrono-run", board: "chrono-run", chime: 880 },
  cave: { blurb: "Race the time orb down the stream. It only gets faster.", art: "/images/chronorok/ember-cave.webp", href: "/world/chronorok/time-slope", board: "time-slope", chime: 587 },
  rune: { blurb: "Roll the rune stone into the portal. Forty puzzles to beat.", art: "/images/chronorok/rune-gate.webp", href: "/world/chronorok/rune-blocks", board: "rune-blocks", chime: 784 },
};
/** How long the rush through a portal plays before the game opens (ms). */
const PORTAL_RUSH_MS = 520;
const prefersLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The 3D hall, mounted once the student's progress is known (a sealed hall gets no flyover). */
function HallWorld({ open, paused, moveInput, onNearest, onSelectPortal, onFlyingChange }: {
  open: boolean;
  paused: boolean;
  moveInput: WorldMoveInput;
  onNearest: (id: string | null) => void;
  onSelectPortal: (id: PortalKey) => void;
  onFlyingChange: (flying: boolean) => void;
}) {
  const arrival = useRealmArrival({ enabled: open, realmId: "chronorok", level: "hall", spawn: CHRONOROK_SPAWN, landmark: CHRONOROK_SPIRE, bounds: CHRONOROK_BOUNDS });
  const flying = arrival.playing;
  useEffect(() => { onFlyingChange(flying); }, [flying, onFlyingChange]);

  // The swell plays as the hall appears from under the loading veil.
  useEffect(() => {
    if (!flying) return;
    const wait = window.setInterval(() => {
      if (!isWorldVisible()) return;
      window.clearInterval(wait);
      chronorokSounds.arrival();
    }, 150);
    return () => window.clearInterval(wait);
  }, [flying]);

  return (
    <>
      <WorldLoadingVeil label="Entering Chronorok" />
      <Canvas shadows camera={{ position: [0, 6, 26], fov: 55, near: 0.1, far: 900 }} dpr={[1, 1.5]} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }} style={{ filter: open ? undefined : "blur(6px) brightness(.7)" }}>
        <WorldAdaptiveResolution />
        <ChronorokWorldScene onSelectPortal={open && !flying ? onSelectPortal : undefined} />
        <SharedThirdPersonPlayer
          initialPosition={CHRONOROK_SPAWN}
          moveInput={paused || !open ? EMPTY_WORLD_MOVE_INPUT : moveInput}
          touchLookRightHalf
          bounds={CHRONOROK_BOUNDS}
          roamEllipse={CHRONOROK_ROAM}
          interactionTargets={INTERACTION_TARGETS}
          onNearestTargetId={onNearest}
          initialYaw={0}
          initialPitch={-0.12}
          movementEnabled={open && !paused && !flying}
          cameraIntroRef={arrival.cameraIntroRef}
          speed={6}
        />
      </Canvas>
      {flying ? (
        <div className="chronoArrival pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/60 via-black/25 to-transparent pb-[12svh] pt-24 text-center" aria-hidden="true">
          <p className="chronoTitle text-5xl sm:text-6xl">CHRONOROK</p>
          <p className="mt-1 font-display text-sm font-black tracking-[0.4em] text-[#fff4dc]">THE REALM OF TIME</p>
          <p className="mt-4 text-xs font-bold tracking-[0.2em] text-white/70">TAP TO SKIP</p>
        </div>
      ) : null}
    </>
  );
}

export default function ChronorokHub() {
  const router = useRouter();
  const { preview, progress, grade: yearLevel, chronorok: next, loading, error, signedIn } = useChronorokProgress();
  const [portal, setPortal] = useState<PortalKey | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [rush, setRush] = useState<PortalKey | null>(null);
  const [flying, setFlying] = useState(false);
  const [intro, setIntro] = useState(false);
  const [moveInput, setMoveInput] = useState<WorldMoveInput>(EMPTY_WORLD_MOVE_INPUT);
  const [nearest, setNearest] = useState<string | null>(null);
  const nearPortal = nearest && nearest in CHRONOROK_PORTALS ? (nearest as PortalKey) : null;

  useEffect(() => {
    if (!loading && !signedIn && !preview) router.replace("/login");
  }, [loading, signedIn, preview, router]);

  // The arrival video plays once per visit session.
  useEffect(() => {
    if (!CHRONOROK_VIDEOS.arrival) return;
    try {
      if (sessionStorage.getItem("lul:chronorok:intro") !== "1") {
        sessionStorage.setItem("lul:chronorok:intro", "1");
        queueMicrotask(() => setIntro(true));
      }
    } catch { /* intro is optional */ }
  }, []);

  // A portal hums as the explorer comes near it.
  useEffect(() => { if (nearPortal) chronorokSounds.portalNear(PORTALS[nearPortal].chime); }, [nearPortal]);

  const back = () => router.push(preview ? "/world/tower?teacher_preview=1" : "/world/tower");
  const cards = () => router.push(preview ? "/legends/chronorok?teacher_preview=1" : "/legends/chronorok");
  const open = progress?.open ?? false;
  const active = portal ? { ...CHRONOROK_PORTALS[portal], ...PORTALS[portal] } : null;
  const choose = (id: PortalKey) => { chronorokSounds.tap(); setChoosing(false); setPortal(id); };

  /** Through the portal: a rush of its colour, then the game. Straight there for students who ask for less motion. */
  const enter = (id: PortalKey) => {
    if (rush) return;
    const href = preview ? `${PORTALS[id].href}?teacher_preview=1` : PORTALS[id].href;
    chronorokSounds.portalEnter();
    if (prefersLessMotion()) { router.push(href); return; }
    setRush(id);
    window.setTimeout(() => router.push(href), PORTAL_RUSH_MS);
  };

  const gamesSpeech = PORTAL_ORDER.map((id) => `${CHRONOROK_PORTALS[id].game}. ${PORTALS[id].blurb}`).join(" ");

  return (
    <main
      className={`chronorok fixed inset-0 overflow-hidden bg-[#2a1c30] font-sans text-white ${flying || choosing || active ? "hideTags" : ""}`}
      style={{ touchAction: "none" }}
    >
      {progress ? (
        <HallWorld open={open} paused={Boolean(active) || choosing} moveInput={moveInput} onNearest={setNearest} onSelectPortal={choose} onFlyingChange={setFlying} />
      ) : null}

      <header className={`pointer-events-none absolute inset-x-5 top-4 z-10 flex items-start justify-between gap-3 transition-opacity duration-700 ${flying ? "opacity-0" : "opacity-100"}`}>
        <div className="pointer-events-auto grid gap-2">
          {/* Real RELIQ logo; the Q takes Chronorok's gold. */}
          <svg viewBox="0 0 279 79" className="h-auto w-[118px] drop-shadow-[0_3px_10px_rgba(0,0,0,.45)]" role="img" aria-label="RELIQ"><path fill="#fff" d={RELIQ_LETTERS_PATH} /><path fill={getReliqsColor("chronorok")} d={RELIQ_Q_PATH} /></svg>
          <div className="flex items-start gap-3">
            <button type="button" onClick={back} className="chronoGlass flex h-12 items-center gap-2 rounded-full px-5 font-display text-[13px] font-black tracking-[0.05em]"><ArrowLeft className="h-4 w-4" />THE TOWER</button>
            <FullscreenToggle icon className="chronoGlass h-12 w-12 rounded-full text-white" />
            <ChronorokSoundButton className="chronoGlass" />
            <div className="chronoGlass hidden rounded-2xl px-5 py-2.5 lg:block">
              <p className="chronoTitle">CHRONOROK</p>
              <p className="font-display text-[11px] font-black tracking-[0.32em] text-[#f6d79a]">PAST · PRESENT · FUTURE</p>
            </div>
          </div>
          {open ? (
            <button type="button" onClick={() => { chronorokSounds.tap(); setChoosing(true); }} className="chronoGamesButton flex h-14 w-fit items-center gap-3 rounded-full pl-3 pr-6 font-display text-[15px] font-black tracking-[0.08em]" aria-label="Choose one of the four Chronorok games">
              <span className="chronoGamesDots" aria-hidden="true">{PORTAL_ORDER.map((id) => <i key={id} style={{ background: CHRONOROK_PORTALS[id].color }} />)}</span>
              PLAY A GAME
            </button>
          ) : null}
        </div>
        {progress ? (
          <div className="chronoGlass pointer-events-auto w-[min(340px,60vw)] rounded-2xl px-4 py-3">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-[11px] font-black tracking-[0.14em] text-[#ffd9a0]">CHRONO CRYSTALS{yearLevel ? ` · ${gradeName(yearLevel).toUpperCase()}` : ""}</span>
              <span className="font-display text-2xl font-black text-[#ffd76a]">{progress.crystals}<span className="text-sm text-[#f6e7c8]"> / {CRYSTALS_TO_AWAKEN}</span></span>
            </div>
            <div className="chronoMeter my-2 h-2.5 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-r from-[#ffb347] to-[#ffe08a]" style={{ width: `${(progress.crystals / CRYSTALS_TO_AWAKEN) * 100}%` }} /></div>
            <button type="button" onClick={cards} className="flex min-h-16 w-full items-center gap-3 text-left" aria-label={`View ${next.name} and the Chronorok cards`}>
              <Image src={next.images.avatar} alt={next.name} width={64} height={64} className="h-16 w-16 shrink-0 object-contain" />
              <span className="font-bold text-amber-100">{next.name} · View cards →</span>
            </button>
            <p className="text-[13px] font-bold">One crystal for every day you learn. At {CRYSTALS_TO_AWAKEN}, <b className="text-[#ffd76a]">{next.name}</b> awakens.</p>
          </div>
        ) : null}
      </header>

      {loading || error ? <div className="absolute inset-0 z-20 grid place-items-center"><p role="status" className="chronoGlass rounded-2xl p-6">{error ?? "Loading Chronorok…"}</p></div> : null}

      {progress && !open ? (
        <div className="absolute inset-0 z-20 grid place-items-center p-6">
          <div className="chronoGlass max-w-md rounded-3xl p-7 text-center">
            <Lock className="mx-auto h-9 w-9 text-[#ffd76a]" aria-hidden="true" />
            <h1 className="chronoTitle mt-3 text-3xl">Chronorok is sealed</h1>
            <p className="mt-2 font-bold text-[#f3ead9]">Learn on {CHRONOROK_OPEN_DAYS} different days to open it. A learning day is any day you finish a lesson or quiz.</p>
            <div className="mt-4 flex justify-center gap-2" aria-label={`${progress.learningDays} of ${CHRONOROK_OPEN_DAYS} learning days`}>
              {Array.from({ length: CHRONOROK_OPEN_DAYS }).map((_, index) => (
                <span key={index} className={`h-4 w-10 rounded-full ${index < progress.learningDays ? "bg-gradient-to-r from-[#ffb347] to-[#ffe08a]" : "bg-white/20"}`} />
              ))}
            </div>
            <p className="mt-2 text-sm font-bold text-[#ffd9a0]">{progress.learningDays} of {CHRONOROK_OPEN_DAYS} learning days</p>
            <button type="button" onClick={back} className="mt-5 h-12 rounded-full bg-white px-6 font-display text-sm font-black text-[#16121f]">BACK TO THE TOWER</button>
          </div>
        </div>
      ) : null}

      {open && !active && !choosing && !flying ? (
        <>
          <WorldTouchControls input={moveInput} onChange={setMoveInput} />
          <WorldKeyHints />
          {nearest === "spire" ? <WorldInteractionPrompt location="AWAKENING SPIRE" status={`${next.name} · Chronorok RELIQS`} actionLabel="VIEW CARDS" onAction={cards} /> : nearPortal ? (
            <WorldInteractionPrompt location={CHRONOROK_PORTALS[nearPortal].place.toUpperCase()} status={CHRONOROK_PORTALS[nearPortal].game} actionLabel="ENTER" onAction={() => setPortal(nearPortal)} />
          ) : (
            <p className="chronoGlass pointer-events-none absolute bottom-5 left-1/2 z-10 -translate-x-1/2 rounded-full px-5 py-3 text-center text-sm font-bold">Follow a glowing road to a portal</p>
          )}
          <KeyboardWorldAction enabled={Boolean(nearPortal) || nearest === "spire"} onAction={() => { if (nearest === "spire") cards(); else if (nearPortal) setPortal(nearPortal); }} />
        </>
      ) : null}

      {choosing ? (
        <div className="chronoChooser absolute inset-0 z-30 grid place-items-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-label="The four Chronorok games">
          <div className="w-[min(880px,96vw)]">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="font-display text-xs font-black tracking-[0.24em] text-[#ffd9a0]">FOUR PORTALS · FOUR GAMES</p>
                <h2 className="chronoTitle text-3xl">Choose a game</h2>
              </div>
              <div className="flex items-center gap-2">
                <WorldVoiceButton text={`Choose a game. ${gamesSpeech}`} label="Read the games" />
                <button type="button" onClick={() => setChoosing(false)} className="chronoGlass grid h-12 w-12 place-items-center rounded-full" aria-label="Close the games list"><X className="h-5 w-5" /></button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {PORTAL_ORDER.map((id, index) => (
                <button key={id} type="button" onClick={() => choose(id)} className="chronoGameCard group relative overflow-hidden rounded-2xl text-left" style={{ ["--game" as string]: CHRONOROK_PORTALS[id].color, animationDelay: `${index * 60}ms` }}>
                  <Image src={PORTALS[id].art} alt="" fill sizes="(min-width: 1024px) 220px, 46vw" className="object-cover transition-transform duration-500 group-hover:scale-110" />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                  <span className="relative flex h-full flex-col justify-end p-4">
                    <span className="font-display text-[11px] font-black tracking-[0.16em]" style={{ color: CHRONOROK_PORTALS[id].color }}>{CHRONOROK_PORTALS[id].place.toUpperCase()}</span>
                    <span className="font-display text-xl font-black leading-tight">{CHRONOROK_PORTALS[id].game}</span>
                    <span className="mt-1 text-[13px] font-bold leading-snug text-[#f3ead9]">{PORTALS[id].blurb}</span>
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-center text-sm font-bold text-[#f3ead9]">Or walk the glowing roads to a portal.</p>
          </div>
        </div>
      ) : null}

      {active && portal ? (
        <div className="chronoScene absolute inset-0 z-30" style={{ backgroundImage: `url(${active.art})`, ["--game" as string]: active.color }} role="dialog" aria-label={`${active.game}, ${active.place}`}>
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/70" />
          <button type="button" onClick={() => setPortal(null)} className="chronoGlass absolute left-5 top-4 flex h-12 items-center gap-2 rounded-full px-5 font-display text-[13px] font-black tracking-[0.05em]"><ArrowLeft className="h-4 w-4" />BACK TO THE PLAZA</button>
          <div className="chronoGlass absolute bottom-8 left-1/2 w-[min(640px,92vw)] -translate-x-1/2 rounded-3xl px-6 py-5 text-center">
            <p className="font-display text-xs font-black tracking-[0.2em]" style={{ color: active.color }}>{active.place.toUpperCase()}</p>
            <h2 className="chronoTitle mt-1 text-4xl">{active.game}</h2>
            <p className="mt-1 font-bold text-[#f3ead9]">{active.blurb}</p>
            <FriendsBoard key={portal} game={active.board} colour={active.color} />
            <button type="button" onClick={() => enter(portal)} className="chronoEnter mt-4 inline-flex h-14 items-center gap-2 rounded-full bg-white px-8 font-display text-[15px] font-black text-[#16121f]">
              <Play className="h-4 w-4" />ENTER<Sparkles className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      {rush ? <div className="chronoRush absolute inset-0 z-50" style={{ ["--game" as string]: CHRONOROK_PORTALS[rush].color }} aria-hidden="true" /> : null}

      {intro && CHRONOROK_VIDEOS.arrival ? (
        <div className="absolute inset-0 z-40 bg-black">
          <video src={CHRONOROK_VIDEOS.arrival} autoPlay muted playsInline onEnded={() => setIntro(false)} onError={() => setIntro(false)} className="h-full w-full object-cover" />
          <div className="absolute inset-x-0 bottom-16 text-center">
            <p className="chronoTitle text-5xl sm:text-6xl">CHRONOROK</p>
            <p className="mt-1 font-display text-sm font-black tracking-[0.4em] text-[#fff4dc]">THE REALM OF TIME</p>
          </div>
          <button type="button" onClick={() => setIntro(false)} className="chronoGlass absolute right-5 top-4 flex h-11 items-center gap-1.5 rounded-full px-4 font-display text-xs font-black"><X className="h-4 w-4" />SKIP</button>
        </div>
      ) : null}

      <style>{`
        .chronorok .chronoGlass{background:rgba(22,14,8,.52);border:1px solid rgba(255,230,180,.28);box-shadow:0 10px 30px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.12);backdrop-filter:blur(12px)}
        .chronorok .chronoTitle{font-family:var(--font-display);font-weight:900;letter-spacing:.12em;color:#ffe2a0;text-shadow:0 2px 14px rgba(245,180,50,.6)}
        .chronoTag{display:block;white-space:nowrap;text-align:center;padding:7px 13px;border-radius:14px;border:1px solid;background:rgba(22,14,8,.6);backdrop-filter:blur(10px);color:#fff;cursor:pointer;font-family:var(--font-sans);box-shadow:0 0 18px color-mix(in srgb,var(--tag) 45%,transparent),inset 0 1px 0 rgba(255,255,255,.14);transition:transform .2s ease}
        .chronoTag:disabled{cursor:default}
        .hideTags .chronoTag{visibility:hidden}
        .chronoTag b{display:block;font:900 15px var(--font-display)}.chronoTag small{display:block;font-weight:700;font-size:12px;color:#f3ead9}
        .chronoTag:not(:disabled):hover{transform:scale(1.06)}
        .chronoGamesButton{color:#1b1206;background:linear-gradient(180deg,#ffe9b0,#ffc357);border:1px solid rgba(255,248,220,.9);box-shadow:0 10px 28px rgba(0,0,0,.35),0 0 26px rgba(255,190,80,.45);animation:chronoBeckon 2.8s ease-in-out infinite}
        .chronoGamesDots{display:grid;grid-template-columns:repeat(2,12px);gap:4px;padding:6px;border-radius:999px;background:rgba(27,18,6,.82)}
        .chronoGamesDots i{display:block;width:12px;height:12px;border-radius:50%;box-shadow:0 0 8px currentColor}
        .chronoGameCard{height:clamp(190px,32svh,290px);border:2px solid color-mix(in srgb,var(--game) 70%,transparent);box-shadow:0 12px 30px rgba(0,0,0,.45),0 0 24px color-mix(in srgb,var(--game) 35%,transparent);animation:chronoRise .45s cubic-bezier(.2,1.2,.4,1) both}
        .chronoGameCard:hover,.chronoGameCard:focus-visible{border-color:var(--game);box-shadow:0 14px 34px rgba(0,0,0,.5),0 0 38px color-mix(in srgb,var(--game) 60%,transparent)}
        .chronoEnter{box-shadow:0 0 0 0 color-mix(in srgb,var(--game) 70%,transparent);animation:chronoPulse 1.8s ease-out infinite}
        .chronoScene{background-size:cover;background-position:center;animation:chronoZoom .6s ease-out}
        .chronoRush{background:radial-gradient(circle at 50% 55%,#fff 0,var(--game) 18%,color-mix(in srgb,var(--game) 40%,#000) 55%,#000 100%);animation:chronoRush ${PORTAL_RUSH_MS}ms cubic-bezier(.5,0,.8,.4) forwards}
        .chronoArrival{animation:chronoTitleIn 1.4s ease-out both}
        @keyframes chronoZoom{from{transform:scale(1.15);opacity:0}to{transform:scale(1);opacity:1}}
        @keyframes chronoRush{from{opacity:0;transform:scale(.2);border-radius:50%}60%{opacity:1}to{opacity:1;transform:scale(2.2);border-radius:0}}
        @keyframes chronoTitleIn{from{opacity:0;transform:translateY(18px);letter-spacing:.3em}to{opacity:1;transform:none}}
        @keyframes chronoRise{from{opacity:0;transform:translateY(22px) scale(.94)}to{opacity:1;transform:none}}
        @keyframes chronoPulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--game) 70%,transparent)}100%{box-shadow:0 0 0 18px transparent}}
        @keyframes chronoBeckon{0%,100%{box-shadow:0 10px 28px rgba(0,0,0,.35),0 0 18px rgba(255,190,80,.35)}50%{box-shadow:0 10px 28px rgba(0,0,0,.35),0 0 34px rgba(255,200,90,.75)}}
        @media (prefers-reduced-motion:reduce){.chronoScene,.chronoGameCard,.chronoEnter,.chronoGamesButton,.chronoArrival,.chronoRush{animation:none}}
      `}</style>
    </main>
  );
}
