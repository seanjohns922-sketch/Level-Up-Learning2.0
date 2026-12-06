"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties } from "react";
import { ArrowRight, SkipForward, Star, Trophy, Volume2, Zap, type LucideIcon } from "lucide-react";
import type { AvatarOutfit } from "@/components/avatar/StudentAvatar";
import { useCanonicalAvatarAppearance } from "@/lib/avatar-appearance";
import { awardBrainBreakXp } from "@/lib/brain-break-xp";
import { brainBreakXp, breakDef, type BrainBreakPick, type BreakId } from "@/lib/brain-breaks/catalogue";
import { speak, stopSpeaking, useAutoReadSetting, useSpeechInteractionReady } from "@/lib/speak";
import { getActiveStudentProfile } from "@/lib/studentIdentity";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import HowToPicture from "./HowToPicture";
import { BREAK_ICONS } from "./icons";
import { bbSfx } from "./sfx";
import { readBest, saveBest } from "./personal-best";
import { breakTheme, realmArt, themeVars } from "./theme";
import type { BreakApi, BreakResult } from "./types";
import type { BreakTheme } from "./theme";
import styles from "./stage.module.css";

type BreakProps = { api: BreakApi; id: BreakId; outfit?: AvatarOutfit };
const load = (loader: () => Promise<{ default: ComponentType<BreakProps> }>) => dynamic(loader, { ssr: false, loading: () => null });

const MoveBreak = load(() => import("./moves/MoveBreak"));
const Breathing = load(() => import("./calm/Breathing"));

const BREAK_COMPONENTS: Record<BreakId, ComponentType<BreakProps>> = {
  "firefly-jar": load(() => import("./games/FireflyJar")),
  "misty-window": load(() => import("./games/MistyWindow")),
  "gem-tidy": load(() => import("./games/GemTidy")),
  "fog-guard": load(() => import("./games/FogGuard")),
  "beat-keeper": load(() => import("./games/BeatKeeper")),
  "comet-hop": load(() => import("./games/CometHop")),
  "balloon-breathing": Breathing,
  "box-breathing": Breathing,
  "copy-the-explorer": MoveBreak,
  "power-moves": MoveBreak,
  "freeze-dance": MoveBreak,
};

const HOWTO_SECONDS = 3;
const AUTO_CONTINUE_SECONDS = 6;

type Phase = "howto" | "play" | "win";

/**
 * A mid-lesson brain break: a 3-second "how to play" with one picture, the
 * break itself, then a short win moment with a "Back to the lesson" button that
 * also carries on by itself. The host pauses the lesson clock while it's open.
 *
 * XP: a finished break asks the server for 5 to 10 XP (lib/xp-rules). The XP
 * chip only shows once the server says it was paid, so a replay, the daily limit
 * or a preview never claims XP it didn't give. Skipping pays nothing.
 */
export default function BrainBreakStage({
  pick,
  sourceKey,
  onComplete,
  xpPreview,
  holdWin = false,
  realmId,
}: {
  pick: BrainBreakPick;
  /** The realm the lesson is in: its colour is the accent and its art and name are used. */
  realmId?: string | null;
  onComplete: () => void;
  /** Stable per-lesson-break key so the XP is paid once (no farming). */
  sourceKey?: string;
  /** Previews only: show the XP chip as if the server paid (true) or didn't (false). Nothing is sent. */
  xpPreview?: boolean;
  /** Previews only: keep the win card up instead of carrying on by itself (for screenshots). */
  holdWin?: boolean;
}) {
  const def = breakDef(pick.id);
  const band = pick.band;
  const Icon = BREAK_ICONS[pick.id];
  const reduced = usePrefersReducedMotion();
  const theme = useMemo(() => breakTheme(realmId), [realmId]);
  const art = realmArt(theme.realmId);
  const studentId = useMemo(() => getActiveStudentProfile()?.studentId ?? null, []);
  const outfit = useCanonicalAvatarAppearance(studentId) ?? undefined;
  const { autoReadEnabled } = useAutoReadSetting();
  const speechReady = useSpeechInteractionReady();
  // Juniors always hear the voice (they may not read yet); seniors follow the read-aloud setting.
  const talk = band === "junior" || autoReadEnabled;
  const talkRef = useRef(talk && speechReady);
  useEffect(() => { talkRef.current = talk && speechReady; }, [talk, speechReady]);

  const [phase, setPhase] = useState<Phase>("howto");
  const [result, setResult] = useState<BreakResult | null>(null);
  const [paid, setPaid] = useState<number | null>(null);
  const [score, setScore] = useState<{ points: number; combo: number } | null>(null);
  const [best, setBest] = useState<{ before: number | null; isNew: boolean }>({ before: null, isNew: false });
  const barRef = useRef<HTMLDivElement | null>(null);
  const finishedRef = useRef(false);
  const leftRef = useRef(false);

  const leave = useCallback(() => {
    if (leftRef.current) return;
    leftRef.current = true;
    stopSpeaking();
    onComplete();
  }, [onComplete]);

  const say = useCallback((line: string) => {
    if (talkRef.current) void speak(line, undefined, "auto");
  }, []);

  const finish = useCallback((r: BreakResult) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const xp = brainBreakXp(r.effort);
    if (def.scored && typeof r.score === "number") {
      const before = readBest(studentId, pick.id);
      const isNew = r.score > 0 && (before === null || r.score > before);
      if (isNew) saveBest(studentId, pick.id, r.score);
      setBest({ before, isNew });
    }
    setResult(r);
    setPhase("win");
    bbSfx.win();
    if (talkRef.current) void speak(r.title, undefined, "auto");
    if (xpPreview !== undefined) setPaid(xpPreview ? xp : 0);
    else if (sourceKey) void awardBrainBreakXp({ xp, sourceKey }).then(setPaid, () => setPaid(0));
    else setPaid(0);
  }, [def.scored, pick.id, sourceKey, studentId, xpPreview]);

  const api: BreakApi = useMemo(() => ({
    band,
    theme,
    reduced,
    progress: (f) => { if (barRef.current) barRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, f))})`; },
    score: (points, combo = 0) => setScore({ points, combo }),
    finish,
    say,
  }), [band, theme, reduced, finish, say]);

  // How to play: read it aloud, then start after 3 seconds (or straight away on a tap).
  useEffect(() => {
    if (phase !== "howto") return;
    say(def.howTo[band]);
    const t = window.setTimeout(() => setPhase("play"), HOWTO_SECONDS * 1000);
    return () => window.clearTimeout(t);
  }, [phase, def, band, say]);

  useEffect(() => { if (phase === "play") bbSfx.start(); }, [phase]);

  // Moving breaks load the 3D explorer: start fetching it while the how-to card is up.
  useEffect(() => { if (def.kind === "move") void import("./moves/MoveBreak"); }, [def.kind]);

  // Safety: a break never holds the lesson longer than its length plus half a minute.
  useEffect(() => {
    if (phase !== "play") return;
    const t = window.setTimeout(() => finish({ effort: 0.6, title: "Brain break done!", line: "Time to get back to it." }), (def.seconds + 30) * 1000);
    return () => window.clearTimeout(t);
  }, [phase, def.seconds, finish]);

  // The win moment carries on by itself.
  useEffect(() => {
    if (phase !== "win" || holdWin) return;
    const t = window.setTimeout(leave, AUTO_CONTINUE_SECONDS * 1000);
    return () => window.clearTimeout(t);
  }, [phase, leave, holdWin]);

  useEffect(() => () => stopSpeaking(), []);

  const Game = BREAK_COMPONENTS[pick.id];
  const listen = () => void speak(phase === "win" && result ? result.title : def.howTo[band], undefined, "manual");

  return (
    <div className={styles.stage} style={themeVars(theme) as CSSProperties} role="dialog" aria-modal="true" aria-label={`Brain break: ${def.title}`} data-brain-break={pick.id} data-phase={phase}>
      {phase !== "howto" && (
        // Under the win card the break stays in view but steps back, so its last words don't compete with the card.
        <div className="absolute inset-0" style={{ opacity: phase === "win" ? 0.3 : 1, transition: "opacity 0.4s ease-out" }}>
          <Game api={api} id={pick.id} outfit={outfit} />
        </div>
      )}

      {/* ── Top bar: what this is, progress, Listen and Skip ── */}
      {phase !== "win" && (
        <div className={`${styles.hud} absolute inset-x-0 top-0 z-10 flex items-center gap-3 px-4 pt-4 sm:px-6`}>
          <span className={`${styles.chip} pointer-events-none`} style={{ paddingLeft: 12 }}>
            <Icon className="h-4 w-4 text-[var(--bb-gold)]" strokeWidth={2.6} aria-hidden />
            <span className="hidden sm:inline">{def.title}</span>
          </span>
          <div className="min-w-0 flex-1">
            {phase === "play" && (
              <div className={styles.bar} role="presentation"><div ref={barRef} className={styles.barFill} /></div>
            )}
          </div>
          {phase === "play" && def.scored && score && (
            <div key={score.points} className={`${styles.scorePop} flex items-baseline gap-2 rounded-full px-3 py-1 font-black tabular-nums`} aria-live="polite">
              <span className="text-[28px] leading-none text-white">{score.points.toLocaleString("en-AU")}</span>
              {score.combo > 1 && <span className="text-sm text-[var(--bb-gold)]">x{score.combo}</span>}
            </div>
          )}
          <button type="button" className={styles.chip} onClick={listen} aria-label="Listen">
            <Volume2 className="h-5 w-5" aria-hidden /> <span className="hidden sm:inline">Listen</span>
          </button>
          <button type="button" className={styles.chip} onClick={leave} aria-label="Skip the brain break">
            Skip <SkipForward className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}

      {phase !== "play" && art && <div className={styles.backdrop} style={{ backgroundImage: `url(${art[0]})` }} aria-hidden />}

      {phase === "howto" && (
        <HowToCard theme={theme} title={def.title} line={def.howTo[band]} icon={Icon} id={pick.id} outfit={outfit} onGo={() => setPhase("play")} kind={def.kind} />
      )}

      {phase === "win" && result && (
        <WinCard
          realmName={theme.realmName}
          result={result}
          junior={band === "junior"}
          paid={paid}
          scored={def.scored}
          best={best}
          reduced={reduced}
          onBack={leave}
          onListen={listen}
        />
      )}
    </div>
  );
}

function HowToCard({ theme, title, line, icon: Icon, id, outfit, onGo, kind }: { theme: BreakTheme; title: string; line: string; icon: LucideIcon; id: BreakId; outfit?: AvatarOutfit; onGo: () => void; kind: string }) {
  const [left, setLeft] = useState(HOWTO_SECONDS);
  useEffect(() => {
    const t = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(t);
  }, []);
  const c = 2 * Math.PI * 26;
  return (
    <div className="absolute inset-0 z-20 grid place-items-center p-5" onPointerDown={(e) => { if (e.target === e.currentTarget) onGo(); }}>
      <div className={`${styles.glass} ${styles.howto} relative w-[min(560px,94vw)] rounded-[32px] px-7 pb-7 pt-6 text-center`}>
        <span className={styles.kicker}><Icon className="h-4 w-4" strokeWidth={3} aria-hidden /> {kind === "game" ? "Brain break" : kind === "move" ? "Stand up and move" : "Calm break"}{theme.realmName ? ` · ${theme.realmName}` : ""}</span>
        <h2 className={`${styles.title} mt-3 text-[40px] sm:text-[48px]`}>{title}</h2>
        <div className="my-3"><HowToPicture id={id} outfit={outfit} theme={theme} /></div>
        <p className="mx-auto max-w-[440px] text-xl font-extrabold leading-snug text-[var(--bb-ink)] sm:text-2xl">{line}</p>
        <button type="button" onClick={onGo} className={`${styles.primary} mt-5 inline-flex min-h-[64px] items-center gap-3 rounded-[22px] px-8 text-2xl font-black`}>
          <svg width="40" height="40" viewBox="0 0 60 60" aria-hidden className="-ml-2">
            <circle cx="30" cy="30" r="26" fill="none" stroke="rgb(255 255 255 / 0.25)" strokeWidth="6" />
            <circle cx="30" cy="30" r="26" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (left / HOWTO_SECONDS)} transform="rotate(-90 30 30)" className={styles.countRing} style={{ transition: "stroke-dashoffset 1s linear" }} />
            <text x="30" y="38" textAnchor="middle" fill="#fff" fontSize="24" fontWeight="900">{Math.max(1, left)}</text>
          </svg>
          Let&apos;s go!
        </button>
      </div>
    </div>
  );
}

const CONFETTI = ["#ffd76a", "var(--bb-accent-glow)", "#ffffff", "var(--bb-accent)", "#fff3c4"];

function WinCard({ realmName, result, junior, paid, scored, best, reduced, onBack, onListen }: {
  realmName: string | null; result: BreakResult; junior: boolean; paid: number | null; scored: boolean; best: { before: number | null; isNew: boolean }; reduced: boolean; onBack: () => void; onListen: () => void;
}) {
  const stars = junior ? 3 : Math.max(1, Math.min(3, result.stars ?? 3));
  return (
    <div className="absolute inset-0 z-20 grid place-items-center bg-[rgb(10_11_13/0.72)] p-5">
      <div className={`${styles.glass} ${styles.win} relative w-[min(560px,94vw)] overflow-hidden rounded-[32px] px-8 pb-8 pt-8 text-center`}>
        {!reduced && <div className={styles.rays} aria-hidden />}
        {!reduced && Array.from({ length: 22 }, (_, i) => (
          <i key={i} className={styles.confetti} aria-hidden style={{ left: `${(i * 37) % 100}%`, background: CONFETTI[i % CONFETTI.length], ["--delay" as string]: `${0.2 + ((i * 53) % 600) / 1000}s`, ["--x" as string]: `${((i * 29) % 60) - 30}px`, ["--spin" as string]: `${(i % 2 ? 1 : -1) * (240 + i * 20)}deg` } as CSSProperties} />
        ))}
        <div className="relative flex flex-col items-center gap-3">
          <span className={styles.kicker}>Brain break{realmName ? ` · ${realmName}` : ""}</span>
          <div className="flex items-end justify-center gap-2" role="img" aria-label={`${stars} of 3 stars`}>
            {[0, 1, 2].map((n) => {
              const on = n < stars, s = (junior ? 74 : 60) * (n === 1 ? 1.22 : 1);
              return <Star key={n} className={on ? styles.star : styles.starOff} style={{ width: s, height: s, animationDelay: `${0.15 + n * 0.2}s`, marginBottom: n === 1 ? s * 0.15 : 0 }} fill={on ? "url(#bb-star-gold)" : "rgb(255 255 255 / 0.06)"} color={on ? "#ffe9a6" : "rgb(255 255 255 / 0.28)"} strokeWidth={1.4} />;
            })}
            <svg width="0" height="0" className="absolute" aria-hidden>
              <defs><linearGradient id="bb-star-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#fff3c4" /><stop offset="45%" stopColor="#ffd76a" /><stop offset="100%" stopColor="#f59e0b" /></linearGradient></defs>
            </svg>
          </div>
          <h2 className={`${styles.title} ${junior ? "text-[44px] sm:text-[54px]" : "text-[38px] sm:text-[46px]"}`}>{result.title}</h2>
          <p className="text-lg font-bold text-[var(--bb-ink)] sm:text-xl">{result.line}</p>
          {scored && typeof result.score === "number" && (
            <div className="flex items-center gap-3">
              <span className="rounded-2xl bg-white/[0.07] px-4 py-2 text-left ring-1 ring-white/15">
                <span className="block text-[11px] font-black uppercase tracking-[0.16em] text-[var(--bb-ink-dim)]">Score</span>
                <span className="text-[28px] font-black leading-tight tabular-nums text-white">{result.score.toLocaleString("en-AU")}</span>
              </span>
              {best.isNew ? (
                <span className={`${styles.best} inline-flex items-center gap-2 rounded-2xl bg-[rgb(255_215_106/0.14)] px-4 py-3 text-lg font-black text-[var(--bb-gold)] ring-1 ring-[rgb(255_215_106/0.45)]`}><Trophy className="h-5 w-5" aria-hidden /> New best!</span>
              ) : best.before !== null ? (
                <span className="rounded-2xl bg-white/[0.07] px-4 py-2 text-left ring-1 ring-white/15">
                  <span className="block text-[11px] font-black uppercase tracking-[0.16em] text-[var(--bb-ink-dim)]">Your best</span>
                  <span className="text-[28px] font-black leading-tight tabular-nums text-[var(--bb-gold)]">{best.before.toLocaleString("en-AU")}</span>
                </span>
              ) : null}
            </div>
          )}
          <div className="flex min-h-[52px] items-center">
            {paid !== null && paid > 0 && (
              <span className={`${styles.reward} ${junior ? "text-3xl" : "text-xl"}`}>
                <span className={`grid place-items-center rounded-full bg-[var(--bb-gold-ink)] text-[var(--bb-gold)] ${junior ? "h-12 w-12" : "h-9 w-9"}`}><Zap className={junior ? "h-7 w-7" : "h-5 w-5"} fill="currentColor" aria-hidden /></span>
                +{paid} XP
              </span>
            )}
          </div>
          <div className="mt-1 flex w-full items-center gap-3">
            <button type="button" onClick={onBack} className={`${styles.primary} relative flex flex-1 items-center justify-center gap-3 overflow-hidden rounded-[22px] font-black ${junior ? "min-h-[84px] text-[28px]" : "min-h-[68px] text-2xl"}`}>
              Back to the lesson <ArrowRight className="h-7 w-7" strokeWidth={3} aria-hidden />
              <span className={styles.autofill} style={{ animationDuration: `${AUTO_CONTINUE_SECONDS}s` }} aria-hidden />
            </button>
            <button type="button" onClick={onListen} className={`${styles.chip} !h-[60px] !w-[60px] !p-0`} aria-label="Listen"><Volume2 className="h-6 w-6" aria-hidden /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
