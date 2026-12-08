"use client";
// The realm quests' cards over a world: the tracker for the quest being played, the Fog's questions (typed on a
// number pad), a villager talking, and the Sealed Gate's rune puzzle. Kids' style: violet glass with the realm's
// own colour. Every word on them has read-aloud.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CloudFog, Compass, Delete, Play, RotateCcw, Sparkles, X } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { QUEST_ICONS } from "@/components/quests/RealmQuestParts";
import { GOLD, HEADING, LILAC } from "@/components/world3d/friends/FriendBits";
import { stopRealmQuest, type RealmQuestIcon } from "@/lib/realm-quests";
import { FOG_QUESTIONS, fogHelp, padAnswer, type FogQuestion } from "@/lib/realm-quest-questions";
import { runeWords, type GateRound, type Rune } from "@/lib/realm-quest-puzzles";

export const cardStyle: CSSProperties = {
  boxSizing: "border-box", borderRadius: 22, color: "#fff", fontFamily: "var(--font-sans),Barlow,sans-serif", pointerEvents: "auto",
  background: "radial-gradient(120% 70% at 50% 0%,rgba(201,77,242,.3),transparent 62%),linear-gradient(180deg,rgba(40,22,78,.95),rgba(18,11,38,.96))",
  border: "1.5px solid rgba(233,184,250,.42)", boxShadow: "0 22px 54px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.14)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)",
};
export const headingStyle: CSSProperties = { fontFamily: HEADING, fontWeight: 900, letterSpacing: ".07em", textTransform: "uppercase" };
const iconButton: CSSProperties = { width: 44, height: 44, flex: "none", display: "grid", placeItems: "center", border: 0, borderRadius: 12, background: "rgba(255,255,255,.1)", color: "#fff", cursor: "pointer" };
/** Cards that open beside the top bar sit just under it. */
const BELOW_TOP_BAR = "max(92px, calc(env(safe-area-inset-top) + 86px))";

/** The quest being played: its title, progress and a way to stop for now. Sits under the top bar on the left. */
export function QuestTracker({ title, icon, colour, children, speech, onStop = stopRealmQuest }: { title: string; icon: ReactNode; colour: string; children: ReactNode; speech: string; onStop?: () => void }) {
  return (
    <section aria-label={title} style={{ ...cardStyle, position: "absolute", zIndex: 30, top: BELOW_TOP_BAR, left: "max(16px, env(safe-area-inset-left))", padding: "10px 12px", width: "min(330px, calc(100vw - 32px))", display: "flex", flexDirection: "column", gap: 8, borderColor: `${colour}99` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span aria-hidden="true" style={{ color: colour, display: "grid" }}>{icon}</span>
        <strong style={{ ...headingStyle, flex: 1, fontSize: 14 }}>{title}</strong>
        <ReadAloudBtn text={speech} />
        <button type="button" onClick={onStop} aria-label="Stop this quest for now" title="Stop for now" style={iconButton}><X size={18} /></button>
      </div>
      {children}
    </section>
  );
}

/** The tracker's button: Hint (an arrow and a light to the nearest thing to find), Go! or Try again. */
export function HintButton({ colour, onClick, label = "Hint" }: { colour: string; onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 44, padding: "0 14px", borderRadius: 12, border: `1.5px solid ${colour}`, background: `color-mix(in srgb, ${colour} 16%, transparent)`, color: "#fff", cursor: "pointer", ...headingStyle, fontSize: 13, flex: "none" }}>
      {label === "Try again" ? <RotateCcw size={17} aria-hidden="true" /> : label === "Go!" ? <Play size={17} fill="currentColor" aria-hidden="true" /> : <Compass size={17} aria-hidden="true" />}{label}
    </button>
  );
}

/** What a question's line says aloud: "24, 12, 6, what number". */
const lineSpeech = (line: string) => line.replace(/\?/g, " what number ");

/** Banish the Fog: three typed questions, a number pad, and help after a wrong answer (never stuck). */
export function FogCard({ questions, lessonLabel, cleared, onWin }: { questions: FogQuestion[]; lessonLabel: string; /** "The plaza is clear" */ cleared: string; onWin: () => void }) {
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState(0);
  const [right, setRight] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const won = index >= questions.length;
  const question = questions[Math.min(index, questions.length - 1)];
  useEffect(() => { if (!won) input.current?.focus({ preventScroll: true }); }, [index, won]);
  if (!question) return null;
  const fog = Math.round((1 - index / FOG_QUESTIONS) * 100);
  const blast = () => {
    if (right || won) return;
    const answer = padAnswer(typed);
    if (answer === null) return;
    if (answer === question.answer) {
      setRight(true);
      window.setTimeout(() => {
        setRight(false); setTyped(""); setWrong(0);
        setIndex(index + 1);
        if (index + 1 >= questions.length) onWin();
      }, 700);
    } else {
      setWrong((value) => value + 1);
      setTyped("");
    }
  };
  const press = (key: string) => { if (right || won) return; setTyped((value) => (key === "back" ? value.slice(0, -1) : value.length < 7 ? value + key : value)); };
  const help = wrong ? fogHelp(question, wrong) : null;
  const prompt = `${question.speech ?? question.prompt}${question.line ? ` ${lineSpeech(question.line)}` : ""}`;
  return (
    <section aria-label="Banish the fog" style={{ ...cardStyle, position: "absolute", zIndex: 30, right: "max(16px, env(safe-area-inset-right))", top: BELOW_TOP_BAR, width: "min(440px, calc(100vw - 32px))", maxHeight: "calc(100dvh - 210px)", overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      <header style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span aria-hidden="true" style={{ width: 44, height: 44, display: "grid", placeItems: "center", borderRadius: 14, background: "linear-gradient(160deg,#c084fc,#7c3aed)", boxShadow: "0 3px 0 rgba(0,0,0,.3)" }}><CloudFog size={24} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ ...headingStyle, display: "block", fontSize: 18 }}>{won ? "Fog banished!" : "Banish the fog!"}</strong>
          <small style={{ display: "block", fontSize: 13, fontWeight: 700, color: LILAC }}>{won ? cleared : `Question ${index + 1} of ${questions.length}`}</small>
        </span>
        <ReadAloudBtn text={won ? `Fog banished! ${cleared}.` : `Banish the fog! Question ${index + 1} of ${questions.length}. ${lessonLabel}.`} />
        <button type="button" onClick={stopRealmQuest} aria-label="Stop this quest for now" title="Stop for now" style={iconButton}><X size={18} /></button>
      </header>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }} aria-label={`Fog ${fog} percent`} role="img">
        <span style={{ ...headingStyle, fontSize: 11, color: LILAC }}>Fog</span>
        <span style={{ flex: 1, height: 10, borderRadius: 99, background: "rgba(255,255,255,.12)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${fog}%`, borderRadius: 99, background: "linear-gradient(90deg,#a855f7,#e9d5ff)", transition: "width .6s" }} /></span>
        <span style={{ ...headingStyle, fontSize: 12 }}>{fog}%</span>
      </div>
      <span style={{ alignSelf: "flex-start", padding: "4px 10px", borderRadius: 99, fontSize: 12, fontWeight: 700, background: "rgba(255,255,255,.08)", color: "rgba(255,255,255,.85)" }}>{lessonLabel}</span>
      {won ? null : (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 12px 12px 14px", borderRadius: 16, background: "rgba(255,255,255,.07)" }}>
            <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              <span style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.3 }}>{question.prompt}</span>
              {question.line ? <span style={{ alignSelf: "flex-start", padding: "6px 12px", borderRadius: 12, background: "rgba(0,0,0,.3)", border: "1px solid rgba(233,184,250,.3)", fontFamily: HEADING, fontSize: 22, fontWeight: 900, letterSpacing: ".02em", whiteSpace: "pre-wrap" }}>{question.line}</span> : null}
            </span>
            <ReadAloudBtn text={prompt} size="md" />
          </div>
          {help ? (
            <div role="status" style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 11px", borderRadius: 14, background: "rgba(255,170,80,.14)", border: "1px solid rgba(255,190,110,.5)", fontSize: 14.5, fontWeight: 700 }}>
              <span style={{ flex: 1 }}>{help}</span><ReadAloudBtn text={help} />
            </div>
          ) : null}
          <div style={{ display: "flex", gap: 8 }}>
            <input ref={input} value={typed} inputMode="none" aria-label="Your answer" autoComplete="off"
              onChange={(event) => { if (!right) setTyped(event.target.value.replace(/\D/g, "").slice(0, 7)); }}
              onKeyDown={(event) => { if (event.key === "Enter") blast(); }}
              style={{ flex: 1, minWidth: 0, height: 58, boxSizing: "border-box", padding: "0 14px", borderRadius: 16, border: `3px solid ${right ? "#7dff8a" : "#c084fc"}`, background: right ? "#e9ffe9" : "#fff", color: "#1d1240", fontSize: 28, fontWeight: 900, fontFamily: HEADING }} />
            <button type="button" onClick={blast} disabled={!typed || right} style={{ display: "flex", alignItems: "center", gap: 6, padding: "0 18px", minHeight: 58, borderRadius: 16, border: 0, cursor: "pointer", ...headingStyle, fontSize: 16, color: "#2a0b4a", background: "linear-gradient(180deg,#f0d4ff,#c084fc)", boxShadow: "0 4px 0 #7c3aed", opacity: !typed || right ? 0.6 : 1 }}>
              <Sparkles size={18} aria-hidden="true" />{right ? "Right!" : "Blast"}
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6 }}>
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((key) => (
              <button key={key} type="button" onClick={() => press(key)} style={{ minHeight: 48, borderRadius: 12, border: "1px solid rgba(255,255,255,.12)", background: "rgba(255,255,255,.09)", color: "#fff", fontSize: 20, fontWeight: 900, fontFamily: HEADING, cursor: "pointer" }}>{key}</button>
            ))}
            <button type="button" onClick={() => press("back")} aria-label="Delete" style={{ gridColumn: "span 2", minHeight: 48, borderRadius: 12, border: "1px solid rgba(255,255,255,.12)", background: "rgba(255,255,255,.09)", color: "#fff", display: "grid", placeItems: "center", cursor: "pointer" }}><Delete size={22} /></button>
          </div>
        </>
      )}
    </section>
  );
}

/** A villager talking, with the one thing to do next. */
export function VillagerTalk({ name, line, icon, action, onAction }: { name: string; line: string; icon: RealmQuestIcon; action: string; onAction: () => void }) {
  const Icon = QUEST_ICONS[icon];
  return (
    <section aria-label={`${name} says`} style={{ ...cardStyle, position: "absolute", zIndex: 31, left: "50%", transform: "translateX(-50%)", bottom: "max(110px, calc(env(safe-area-inset-bottom) + 100px))", width: "min(520px, calc(100vw - 32px))", padding: 14, display: "flex", alignItems: "center", gap: 12, borderColor: "rgba(249,168,212,.6)" }}>
      <span aria-hidden="true" style={{ width: 52, height: 52, flex: "none", display: "grid", placeItems: "center", borderRadius: 16, background: "linear-gradient(160deg,#f9a8d4,#db2777)", boxShadow: "0 3px 0 rgba(0,0,0,.3)" }}><Icon size={28} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ ...headingStyle, display: "block", fontSize: 14, color: "#f9a8d4" }}>{name}</strong>
        <span style={{ display: "block", fontSize: 16, fontWeight: 700, lineHeight: 1.3 }}>{line}</span>
      </span>
      <ReadAloudBtn text={`${name} says: ${line}`} />
      <button type="button" onClick={onAction} style={{ minHeight: 52, padding: "0 16px", borderRadius: 14, border: 0, cursor: "pointer", ...headingStyle, fontSize: 14, color: "#3a2600", background: `linear-gradient(180deg,#ffe58a,${GOLD})`, boxShadow: "0 3px 0 #a8620b", whiteSpace: "nowrap" }}>{action}</button>
    </section>
  );
}

/* ───────────── The Sealed Gate's rune puzzle ───────────── */

const RUNE_LOOK: Record<Rune, { colour: string; path: ReactNode }> = {
  diamond: { colour: "#facc15", path: <polygon points="20,3 37,20 20,37 3,20" /> },
  circle: { colour: "#38bdf8", path: <circle cx="20" cy="20" r="16" /> },
  triangle: { colour: "#fb7185", path: <polygon points="20,4 37,35 3,35" /> },
  star: { colour: "#c084fc", path: <polygon points="20,2 25,14.5 38,15.5 28,24 31,37 20,30 9,37 12,24 2,15.5 15,14.5" /> },
  square: { colour: "#34d399", path: <rect x="5" y="5" width="30" height="30" rx="4" /> },
};
export function RuneStone({ rune, size = 40 }: { rune: Rune | null; size?: number }) {
  const look = rune ? RUNE_LOOK[rune] : null;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={{ flex: "none" }}>
      {look ? <g fill={look.colour} stroke="#fff" strokeOpacity=".5" strokeWidth="1.5">{look.path}</g> : <g><rect x="3" y="3" width="34" height="34" rx="9" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.55)" strokeWidth="2" strokeDasharray="4 3" /><text x="20" y="27" textAnchor="middle" fontSize="20" fontWeight="900" fill="#fff">?</text></g>}
    </svg>
  );
}

/** Three rows of runes; tap the rune that comes next in each. A wrong tap just shakes (try again). */
export function GateCard({ rounds, colour, onSolved }: { rounds: GateRound[]; colour: string; onSolved: () => void }) {
  const [index, setIndex] = useState(0);
  const [wrong, setWrong] = useState<Rune | null>(null);
  const [right, setRight] = useState(false);
  const solved = index >= rounds.length;
  const round = rounds[Math.min(index, rounds.length - 1)];
  if (!round) return null;
  const choose = (rune: Rune) => {
    if (right || solved) return;
    if (rune !== round.answer) { setWrong(rune); return; }
    setWrong(null); setRight(true);
    window.setTimeout(() => {
      setRight(false);
      setIndex(index + 1);
      if (index + 1 >= rounds.length) onSolved();
    }, 650);
  };
  const ask = `Pattern ${index + 1} of ${rounds.length}. ${runeWords(round.shown)}. What comes next?`;
  return (
    <section aria-label="The sealed gate" style={{ ...cardStyle, position: "absolute", zIndex: 30, right: "max(16px, env(safe-area-inset-right))", top: BELOW_TOP_BAR, width: "min(470px, calc(100vw - 32px))", padding: 14, display: "flex", flexDirection: "column", gap: 12, borderColor: `${colour}aa` }}>
      <header style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ ...headingStyle, display: "block", fontSize: 18 }}>{solved ? "The gate opens!" : "The sealed gate"}</strong>
          <small style={{ display: "block", fontSize: 13, fontWeight: 700, color: LILAC }}>{solved ? "You finished every pattern" : "Tap the rune that comes next"}</small>
        </span>
        <ReadAloudBtn text={solved ? "The gate opens! You finished every pattern." : `The sealed gate. Tap the rune that comes next. ${ask}`} />
        <button type="button" onClick={stopRealmQuest} aria-label="Stop this quest for now" title="Stop for now" style={iconButton}><X size={18} /></button>
      </header>
      <div style={{ display: "flex", gap: 6 }} role="img" aria-label={`${Math.min(index, rounds.length)} of ${rounds.length} patterns done`}>
        {rounds.map((_, k) => <span key={k} style={{ flex: 1, height: 8, borderRadius: 99, background: k < index ? colour : "rgba(255,255,255,.14)" }} />)}
      </div>
      {solved ? null : (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: 12, borderRadius: 16, background: "rgba(0,0,0,.28)", border: "1px solid rgba(255,255,255,.1)" }}>
            <span style={{ flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              {round.shown.map((rune, k) => <RuneStone key={k} rune={rune} size={36} />)}
              <RuneStone rune={right ? round.answer : null} size={40} />
            </span>
            <ReadAloudBtn text={ask} size="md" />
          </div>
          {wrong ? (
            <div role="status" style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 11px", borderRadius: 14, background: "rgba(255,170,80,.14)", border: "1px solid rgba(255,190,110,.5)", fontSize: 14.5, fontWeight: 700 }}>
              <span style={{ flex: 1 }}>Not that one. Find the part that repeats, then say the pattern out loud.</span><ReadAloudBtn text="Not that one. Find the part that repeats, then say the pattern out loud." />
            </div>
          ) : null}
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${round.options.length}, 1fr)`, gap: 10 }}>
            {round.options.map((rune) => (
              <button key={rune} type="button" onClick={() => choose(rune)} aria-label={rune}
                style={{ minHeight: 76, display: "grid", placeItems: "center", borderRadius: 16, cursor: "pointer", border: `2px solid ${right && rune === round.answer ? "#7dff8a" : wrong === rune ? "rgba(255,190,110,.8)" : "rgba(255,255,255,.18)"}`, background: "rgba(255,255,255,.08)", opacity: wrong === rune ? 0.55 : 1 }}>
                <RuneStone rune={rune} size={48} />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
