"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { ArrowRight, Library } from "lucide-react";
import LegendCardArtwork from "@/components/legends/LegendCardArtwork";
import ReliqsWordmark from "@/components/brand/ReliqsWordmark";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { finishButton, hexToRgb, rgbTriple } from "@/components/finish/finishTheme";
import type { Legend } from "@/data/legends";
import { markLegendUnlockVideoSeen } from "@/lib/legend-video-state";
import { getReliqsColor } from "@/lib/reliqs-brand";
import { tryCanonicalRealmId, REALM_REGISTRY } from "@/lib/realms/realm-registry";
import { formatStudentLevelLabel } from "@/lib/studentLevelLabel";
import styles from "./LegendUnlockReveal.module.css";

/** Where a RELIQ comes from, as kids see it everywhere else: "Starpath · Level 4", not "Space · Year 4". */
function legendPlaceLabel(legend: Legend) {
  const realmId = tryCanonicalRealmId(legend.realmId);
  return `${realmId ? REALM_REGISTRY[realmId].name : legend.strand} · ${formatStudentLevelLabel(legend.yearLabel)}`;
}

/* ── animation stages ── */
type Stage =
  | "intro"   // realm RELIQS wordmark + header title
  | "seal"    // sealed card rises in, castle Q draws on
  | "charge"  // card charges up, particles converge
  | "flip"    // flash, shockwave, card flips to its front
  | "info"    // name + score + message
  | "ready";  // buttons visible

const ORDER: Stage[] = ["intro", "seal", "charge", "flip", "info", "ready"];

const TIMINGS: Record<Stage, number> = {
  intro: 2100,
  seal: 1500,
  charge: 1000,
  flip: 1000,
  info: 600,
  ready: 0,
};

/* ── particles ── */
type Particle = { i: number; x: number; y: number; size: number; delay: number; dur: number; color: string };

function makeParticles(count: number, minRadius: number, maxRadius: number, maxDelay: number, colors: string[]): Particle[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = Math.random() * Math.PI * 2;
    const radius = minRadius + Math.random() * (maxRadius - minRadius);
    return {
      i,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      size: 2 + Math.random() * 5,
      delay: Math.random() * maxDelay,
      dur: 0.7 + Math.random() * 0.8,
      color: colors[i % colors.length],
    };
  });
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function ParticleField({ particles, className }: { particles: Particle[]; className: string }) {
  return (
    <div className={styles.particles} aria-hidden>
      {particles.map((p) => (
        <span
          key={p.i}
          className={`${styles.particle} ${className}`}
          style={{
            width: p.size,
            height: p.size,
            ["--p-x" as string]: `${p.x}px`,
            ["--p-y" as string]: `${p.y}px`,
            ["--p-delay" as string]: `${p.delay}s`,
            ["--p-dur" as string]: `${p.dur}s`,
            ["--p-color" as string]: p.color,
          }}
        />
      ))}
    </div>
  );
}

export default function LegendUnlockReveal({
  legend,
  scorePercent,
  headerTitle = "LEVEL COMPLETE!",
  scoreLabel = "Well done",
  onContinue,
  onViewLegends,
  continueDetail,
}: {
  legend: Legend;
  scorePercent?: number;
  headerTitle?: string;
  scoreLabel?: string;
  onContinue: () => void;
  onViewLegends: () => void;
  /** Where Continue (the big button) takes the child, e.g. "Week 1 · Lesson 1". The collection is the quiet choice. */
  continueDetail?: string;
}) {
  const [stage, setStage] = useState<Stage>("intro");
  const [videoComplete, setVideoComplete] = useState(!legend.unlockVideoUrl);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const unlockVideoUrl = legend.unlockVideoUrl;

  const realmColor = getReliqsColor(legend.realmId);
  const realmRgbValue = hexToRgb(realmColor);
  const realmRgb = rgbTriple(realmRgbValue);
  // Continue is lit in the realm's colour with whichever ink reads at AA (white on Starpath's violet).
  const continueButton = finishButton(realmRgbValue);
  const themeVars = {
    ["--realm" as string]: realmColor,
    ["--realm-rgb" as string]: realmRgb,
    ["--continue-face" as string]: rgbTriple(continueButton.face),
    ["--continue-ink" as string]: rgbTriple(continueButton.ink),
  } as CSSProperties;

  const converge = useMemo(
    () => makeParticles(46, 150, 320, 0.5, ["rgb(var(--realm-rgb))", "#ffffff", "rgb(var(--realm-rgb))"]),
    [],
  );
  const burst = useMemo(
    () => makeParticles(70, 180, 420, 0.12, ["rgb(var(--realm-rgb))", "#ffffff", "#ffe7a3", "rgb(var(--realm-rgb))"]),
    [],
  );
  const ambient = useMemo(
    () => makeParticles(18, 150, 260, 3, ["rgb(var(--realm-rgb))", "#ffffff"]).map((p) => ({ ...p, dur: 3 + p.dur * 2 })),
    [],
  );

  useEffect(() => {
    if (stage === "ready") return;
    // Reduced motion goes straight to the revealed card.
    const reduced = prefersReducedMotion();
    const timeout = setTimeout(
      () => setStage(reduced ? "ready" : ORDER[ORDER.indexOf(stage) + 1]),
      reduced ? 0 : TIMINGS[stage],
    );
    return () => clearTimeout(timeout);
  }, [stage]);

  const past = (target: Stage) => ORDER.indexOf(stage) >= ORDER.indexOf(target);

  const showIntro = stage === "intro" || stage === "seal";
  const showCard = past("seal");
  const flipped = past("flip");
  const showInfo = past("info");
  const showButtons = past("ready");
  const hasUnlockVideo = Boolean(unlockVideoUrl);
  const placeLabel = legendPlaceLabel(legend);
  const revealSpeech = [
    `${headerTitle}. RELIQ card unlocked.`,
    `You unlocked ${legend.name}.`,
    `${placeLabel.replace(" · ", ", ")}.`,
    scorePercent !== undefined ? `Your score was ${scorePercent} percent. ${scoreLabel}.` : "",
    legend.description,
    hasUnlockVideo ? "A RELIQ cinematic is available." : "",
    `Press Continue${continueDetail ? ` to go to ${continueDetail}` : ""}. You can also look at your RELIQS.`,
  ].filter(Boolean).join(" ");

  useEffect(() => {
    if (!hasUnlockVideo || !showInfo || videoComplete || videoFailed || !videoRef.current) return;
    const playback = videoRef.current.play();
    if (playback && typeof playback.catch === "function") {
      playback.catch(() => {
        // Browser autoplay restrictions should not break the reward flow.
      });
    }
  }, [hasUnlockVideo, showInfo, videoComplete, videoFailed]);

  function finishUnlockVideo() {
    markLegendUnlockVideoSeen(legend.id);
    setVideoComplete(true);
  }

  function skipIntro() {
    if (!showInfo) setStage("info");
  }

  /* Holographic tilt once the card is revealed: the card follows the pointer and the foil catches the light. */
  function handleTilt(event: PointerEvent<HTMLDivElement>) {
    const el = tiltRef.current;
    if (!el || !showInfo || prefersReducedMotion()) return;
    const rect = el.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    el.style.transform = `rotateY(${(px - 0.5) * 22}deg) rotateX(${(0.5 - py) * 22}deg) scale(1.03)`;
    el.style.setProperty("--mx", `${px * 100}%`);
    el.style.setProperty("--my", `${py * 100}%`);
    el.style.setProperty("--fx", `${px * 100}%`);
    el.style.setProperty("--fy", `${py * 100}%`);
    el.style.setProperty("--foil-opacity", "0.7");
  }

  function resetTilt() {
    const el = tiltRef.current;
    if (!el) return;
    el.style.transform = "";
    el.style.removeProperty("--foil-opacity");
  }

  return (
    <div className="fixed inset-0 z-[9999] overflow-y-auto overflow-x-hidden" style={themeVars} onClick={skipIntro}>
      <div className={`${styles.backdrop} ${stage === "intro" ? styles.backdropDim : ""}`} />
      <div className={styles.vignette} />

      {/* ── Intro: RELIQS wordmark in the realm's colour ── */}
      {showIntro && (
        <div className={`${styles.intro} ${stage === "seal" ? styles.introOut : ""}`}>
          <div className={styles.wordmark}>
            <ReliqsWordmark color={realmColor} />
          </div>
          <p className={styles.introTitle}>{headerTitle}</p>
        </div>
      )}

      {flipped && stage === "flip" && <div className={styles.flash} aria-hidden />}

      <div className="relative flex min-h-full w-full items-center justify-center overflow-hidden px-4 py-8">
        <div className="relative z-10 flex w-full max-w-[480px] flex-col items-center lg:max-w-[1120px]">
          <div className={`flex w-full flex-col items-center ${showInfo ? "lg:grid lg:grid-cols-[400px_minmax(0,1fr)] lg:items-center lg:gap-14" : ""}`}>
            {/* ── Card: sealed, then flipped to the front ── */}
            {showCard && (
              <div
                className={`${styles.cardStage} flex items-center justify-center lg:flex-shrink-0`}
                onPointerMove={handleTilt}
                onPointerLeave={resetTilt}
              >
                <div className={styles.rays} aria-hidden />
                {stage === "charge" && <ParticleField particles={converge} className={styles.converge} />}
                {flipped && stage !== "ready" && <ParticleField particles={burst} className={styles.burst} />}
                {showInfo && <ParticleField particles={ambient} className={styles.drift} />}
                {flipped && stage === "flip" && <div className={styles.shockwave} aria-hidden />}

                <div className={`${styles.cardWrap} ${stage === "seal" ? styles.cardEnter : stage === "charge" ? styles.cardCharging : ""}`}>
                  <div className={styles.cardHalo} aria-hidden />
                  <div ref={tiltRef} className={styles.tilt}>
                    <div className={`${styles.flipper} aspect-[63/88] ${flipped ? styles.flipped : ""}`}>
                      <div className={`${styles.face} ${styles.faceSealed}`} aria-hidden>
                        <LegendCardArtwork src={legend.images.cardBack} alt="" className="h-full w-full" />
                        <div className={styles.foil} />
                      </div>
                      <div className={`${styles.face} ${styles.faceFront}`}>
                        <LegendCardArtwork src={legend.images.cardFront} alt={legend.name} className="h-full w-full" />
                        <div className={styles.foil} aria-hidden />
                        {flipped && <div className={styles.sweep} aria-hidden />}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── Details + cinematic + actions ── */}
            {showInfo && (
              <div className="relative z-10 mt-8 flex w-full flex-col items-center lg:mt-0 lg:items-stretch">
                <div className={`text-center lg:text-left ${styles.rise}`}>
                  <p className={styles.unlockedTag}>RELIQ UNLOCKED</p>
                  <h2 className="mt-3 font-[family-name:var(--font-display)] text-4xl font-black leading-none tracking-normal text-white sm:text-6xl">{legend.name}</h2>
                  <p
                    className="mt-3 inline-flex rounded-full border px-3.5 py-1.5 font-[family-name:var(--font-display)] text-sm font-extrabold text-white"
                    style={{ background: `rgb(${realmRgb} / 0.18)`, borderColor: `rgb(${realmRgb} / 0.45)` }}
                  >
                    {placeLabel}
                  </p>

                  {scorePercent !== undefined && (
                    <div
                      className="ml-2 mt-3 flex items-center gap-3 rounded-3xl p-2 pr-4 align-middle sm:inline-flex"
                      style={{ background: `rgb(${realmRgb} / 0.1)`, border: `1px solid rgb(${realmRgb} / 0.4)` }}
                    >
                      <span
                        className="grid h-14 w-14 shrink-0 place-items-center rounded-full"
                        style={{ background: `conic-gradient(${realmColor} 0 ${scorePercent}%, rgb(255 255 255 / 0.12) ${scorePercent}% 100%)` }}
                      >
                        <span className="grid h-11 w-11 place-items-center rounded-full bg-[#0b0d14] font-[family-name:var(--font-display)] text-base font-black" style={{ color: realmColor }}>
                          {scorePercent}%
                        </span>
                      </span>
                      <span className="font-[family-name:var(--font-display)] text-xl font-black text-white">{scoreLabel}</span>
                    </div>
                  )}

                  <p className="mx-auto mt-3 max-w-lg text-base font-semibold leading-relaxed text-white/80 lg:mx-0">{legend.description}</p>

                  <ReadAloudBtn
                    text={revealSpeech}
                    speechKey={`legend-unlock-results-${legend.id}`}
                    label="Read results"
                    className="mt-3 border-white/20 bg-white/10 text-white hover:bg-white/15"
                  />

                  {hasUnlockVideo ? (
                    <div className="mx-auto mt-5 w-fit max-w-full rounded-3xl border-2 bg-black/35 p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.5)] lg:mx-0" style={{ borderColor: `rgb(${realmRgb} / 0.5)` }}>
                      <div className="mb-2 px-1.5 font-[family-name:var(--font-display)] text-xs font-black tracking-[0.18em]" style={{ color: realmColor }}>
                        RELIQ CINEMATIC
                      </div>
                      <div className="overflow-hidden rounded-2xl bg-black shadow-2xl">
                        {/* Capped so the buttons below always fit on an iPad (1180×820) and a laptop (1440×900). */}
                        <div className="aspect-video h-[min(28vh,250px)] max-w-full">
                          {videoFailed ? (
                            <div className="flex h-full items-center justify-center px-5 text-center text-sm text-white/75">
                              Video unavailable right now. You can still continue and view your RELIQ.
                            </div>
                          ) : (
                            <video
                              ref={videoRef}
                              src={unlockVideoUrl}
                              controls
                              autoPlay
                              playsInline
                              className="h-full w-full"
                              onEnded={finishUnlockVideo}
                              onError={() => {
                                setVideoFailed(true);
                                finishUnlockVideo();
                              }}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div
                  className="mt-6 flex w-full flex-col items-stretch gap-3 transition-all duration-500 sm:flex-row sm:items-center"
                  style={{ opacity: showButtons ? 1 : 0, transform: showButtons ? "translateY(0)" : "translateY(16px)" }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (hasUnlockVideo) finishUnlockVideo();
                      onContinue();
                    }}
                    className={`${styles.continuePrimary} group relative flex min-h-[76px] flex-1 items-center justify-between gap-4 overflow-hidden rounded-[22px] py-3 pl-6 pr-3 text-left transition-transform duration-150 active:translate-y-1`}
                  >
                    <span className="min-w-0">
                      <span className="block font-[family-name:var(--font-display)] text-[26px] font-black leading-none">Continue</span>
                      {continueDetail ? (
                        <span className="mt-1.5 block truncate text-[15px] font-extrabold leading-tight opacity-75">{continueDetail}</span>
                      ) : null}
                    </span>
                    <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${continueButton.darkInk ? "bg-black/15" : "bg-white/20"}`}>
                      <ArrowRight className="h-8 w-8" strokeWidth={3} aria-hidden />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (hasUnlockVideo) finishUnlockVideo();
                      onViewLegends();
                    }}
                    className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-white/20 bg-white/[0.06] px-5 font-[family-name:var(--font-display)] text-base font-extrabold text-white/85 transition-colors duration-150 hover:bg-white/10 active:translate-y-0.5 sm:min-h-[76px]"
                  >
                    <Library className="h-5 w-5" aria-hidden />
                    My RELIQS
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {!showInfo && (
        <button type="button" className={styles.skipHint} onClick={skipIntro}>
          Tap to skip
        </button>
      )}
    </div>
  );
}
