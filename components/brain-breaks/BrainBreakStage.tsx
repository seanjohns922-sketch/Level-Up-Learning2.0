"use client";

import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties } from "react";
import { SkipForward, Volume2, type LucideIcon } from "lucide-react";
import { FinishKicker, FinishTitle } from "@/components/finish/FinishParts";
import { finishThemeVars } from "@/components/finish/finishTheme";
import finishStyles from "@/components/finish/finish.module.css";
import { awardBrainBreakXp } from "@/lib/brain-break-xp";
import { brainBreakXp, breakDef, isScored, type BrainBreakPick, type BreakId } from "@/lib/brain-breaks/catalogue";
import { speak, stopSpeaking, useAutoReadSetting, useSpeechInteractionReady } from "@/lib/speak";
import { getActiveStudentProfile } from "@/lib/studentIdentity";
import { useInBrowser } from "@/lib/use-in-browser";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import HowToPicture from "./HowToPicture";
import { BREAK_ICONS } from "./icons";
import { bbSfx } from "./sfx";
import { readBest, saveBest } from "./personal-best";
import { BB_CSS_VARS, breakTheme, realmArt } from "./theme";
import type { BreakTheme } from "./theme";
import type { BreakApi, BreakResult } from "./types";
import { useCountdown } from "./useCountdown";
import BrainBreakWinCard, { breakKicker, type PersonalBest } from "./BrainBreakWinCard";
import styles from "./stage.module.css";

type BreakProps = { api: BreakApi };
const load = (loader: () => Promise<{ default: ComponentType<BreakProps> }>) => dynamic(loader, { ssr: false, loading: () => null });

const BREAK_COMPONENTS: Record<BreakId, ComponentType<BreakProps>> = {
  "firefly-jar": load(() => import("./games/FireflyJar")),
  "misty-window": load(() => import("./games/MistyWindow")),
  "gem-tidy": load(() => import("./games/GemTidy")),
  "fog-guard": load(() => import("./games/FogGuard")),
  "beat-keeper": load(() => import("./games/BeatKeeper")),
  "comet-hop": load(() => import("./games/CometHop")),
  "glow-trail": load(() => import("./games/GlowTrail")),
  "fog-breaker": load(() => import("./games/FogBreaker")),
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
  const scored = isScored(def, band);
  const Icon = BREAK_ICONS[pick.id];
  const reduced = usePrefersReducedMotion();
  const theme = useMemo(() => breakTheme(realmId), [realmId]);
  const art = realmArt(theme.realmId);
  const studentId = useMemo(() => getActiveStudentProfile()?.studentId ?? null, []);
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
  const [best, setBest] = useState<PersonalBest>({ before: null, isNew: false });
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
    if (scored && typeof r.score === "number") {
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
  }, [scored, pick.id, sourceKey, studentId, xpPreview]);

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
  const listen = () => void speak(def.howTo[band], undefined, "manual");
  const vars = useMemo(() => ({ ...finishThemeVars(theme.accent), ...BB_CSS_VARS }) as CSSProperties, [theme]);
  const inBrowser = useInBrowser();

  const stage = (
    <div className={styles.stage} style={vars} role="dialog" aria-modal="true" aria-label={`Brain break: ${def.title}`} data-brain-break={pick.id} data-phase={phase}>
      {phase !== "howto" && (
        // Under the win card the break stays in view but steps back, so its last words don't compete with the card.
        <div className="absolute inset-0" style={{ opacity: phase === "win" ? 0.3 : 1, transition: "opacity 0.4s ease-out" }}>
          <Game api={api} />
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
          {phase === "play" && scored && score && (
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
        <HowToCard theme={theme} title={def.title} line={def.howTo[band]} icon={Icon} id={pick.id} onGo={() => setPhase("play")} />
      )}

      {phase === "win" && result && (
        <BrainBreakWinCard
          realmId={theme.realmId}
          realmName={theme.realmName}
          icon={Icon}
          band={band}
          result={result}
          scored={scored}
          best={best}
          paid={paid}
          autoContinueSeconds={holdWin ? null : AUTO_CONTINUE_SECONDS}
          onBack={leave}
        />
      )}
    </div>
  );
  // Portalled to <body>, like the finish stage, so the lesson's own styles and transforms can't reach the break.
  return inBrowser ? createPortal(stage, document.body) : stage;
}

function HowToCard({ theme, title, line, icon: Icon, id, onGo }: { theme: BreakTheme; title: string; line: string; icon: LucideIcon; id: BreakId; onGo: () => void }) {
  const left = useCountdown(HOWTO_SECONDS);
  const c = 2 * Math.PI * 26;
  return (
    <div className="absolute inset-0 z-20 grid place-items-center p-5" onPointerDown={(e) => { if (e.target === e.currentTarget) onGo(); }}>
      <div className={`${finishStyles.card} relative flex w-[min(560px,94vw)] flex-col items-center gap-3 rounded-[32px] px-7 pb-7 pt-7 text-center`}>
        <FinishKicker icon={Icon}>{breakKicker(theme.realmName)}</FinishKicker>
        <FinishTitle size="md">{title}</FinishTitle>
        <HowToPicture id={id} theme={theme} />
        <p className="max-w-[440px] text-xl font-extrabold leading-snug text-[var(--ink)] sm:text-2xl">{line}</p>
        <button type="button" onClick={onGo} className={`${finishStyles.primary} mt-2 inline-flex min-h-[64px] items-center gap-3 rounded-[22px] px-8 font-[family-name:var(--font-display)] text-2xl font-black`}>
          <svg width="40" height="40" viewBox="0 0 60 60" aria-hidden className="-ml-2">
            <circle cx="30" cy="30" r="26" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="6" />
            <circle cx="30" cy="30" r="26" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (left / HOWTO_SECONDS)} transform="rotate(-90 30 30)" style={{ transition: "stroke-dashoffset 1s linear" }} />
            <text x="30" y="38" textAnchor="middle" fill="currentColor" fontSize="24" fontWeight="900">{Math.max(1, left)}</text>
          </svg>
          Let&apos;s go!
        </button>
      </div>
    </div>
  );
}
