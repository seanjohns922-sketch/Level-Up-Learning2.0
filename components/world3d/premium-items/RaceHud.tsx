"use client";
// The race overlay: 3-2-1-GO, the lap counter and race time, gates passed, last and best laps, buttons to
// restart or leave, and at the finish a banner with the medal, confetti and RACE AGAIN.
import { Flag, Medal, RotateCcw, Timer, Trophy, Wrench, X } from "lucide-react";
import { useEffect, useState } from "react";
import { formatLapTime, type RaceMedal } from "@/lib/world3d/race-driving";
import type { RaceFinish, RaceHud as RaceHudState } from "./RaceKartDriver";

const NEON = "#3fd0ff", PINK = "#ff4fd8";
const panel: React.CSSProperties = { background: "rgba(14,16,30,.88)", border: `2px solid ${NEON}`, borderRadius: 14, color: "#fff", boxShadow: "0 10px 30px rgba(0,0,0,.35)" };
/** One top bar: lap panels in the middle, buttons on the right; on phones the buttons sit above, icon only. */
const RACE_HUD_CSS = `
.raceHudTop{position:absolute;top:max(14px,env(safe-area-inset-top));left:14px;right:14px;display:grid;grid-template-columns:1fr auto 1fr;align-items:start;gap:10px}
.raceHudPanels{grid-column:2;pointer-events:auto}
.raceHudButtons{grid-column:3;justify-self:end;pointer-events:auto}
@media (max-width:700px){.raceHudTop{grid-template-columns:1fr}.raceHudPanels,.raceHudButtons{grid-column:1;justify-self:center}.raceHudButtons{grid-row:1;justify-self:end}.raceHudLabel{display:none}}
.raceConfetti{position:absolute;top:-4vh;width:10px;height:16px;border-radius:2px;animation:raceConfettiFall 2.8s cubic-bezier(.3,.6,.5,1) both}
@keyframes raceConfettiFall{to{transform:translate3d(var(--drift),110vh,0) rotate(var(--spin))}}
@keyframes raceBannerIn{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}
@media (prefers-reduced-motion:reduce){.raceConfetti{display:none}.raceBanner{animation:none!important}}
`;
const MEDALS: Record<RaceMedal, { label: string; colour: string }> = {
  gold: { label: "GOLD", colour: "#ffd34d" },
  silver: { label: "SILVER", colour: "#d9e2ef" },
  bronze: { label: "BRONZE", colour: "#e39a5b" },
};
const CONFETTI_COLOURS = ["#ffd34d", NEON, PINK, "#3dff6a", "#ffffff"];
const button: React.CSSProperties = { ...panel, display: "inline-flex", alignItems: "center", gap: 8, minHeight: 46, padding: "0 16px", fontWeight: 900, fontSize: 15, letterSpacing: ".06em", cursor: "pointer" };

export function RaceHud({ hud, onRestart, onGarage, onExit }: { hud: React.MutableRefObject<RaceHudState>; onRestart: () => void; onGarage?: () => void; onExit: () => void }) {
  const [view, setView] = useState<RaceHudState>(() => ({ ...hud.current }));
  const [newBest, setNewBest] = useState(false);

  useEffect(() => {
    let frame = 0, last = 0, best = hud.current.bestLap, flash = 0;
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      if (time - last < 66) return;
      last = time;
      const next = hud.current;
      if (next.bestLap !== null && next.bestLap !== best) {
        best = next.bestLap;
        setNewBest(true);
        window.clearTimeout(flash);
        flash = window.setTimeout(() => setNewBest(false), 2600);
      }
      setView({ ...next });
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(flash); };
  }, [hud]);

  const count = Math.ceil(view.countdown);
  const go = view.countdown === 0 && view.lap === 1 && view.lapTime < 1;
  const finished = view.finish;
  return (
    <section aria-label="Race" data-race-hud style={{ position: "absolute", inset: 0, zIndex: 40, pointerEvents: "none" }}>
      <style>{RACE_HUD_CSS}</style>
      <div className="raceHudTop">
        <div className="raceHudPanels" style={{ display: "flex", gap: 10 }}>
          <div style={{ ...panel, padding: "8px 16px", display: "grid", justifyItems: "center", minWidth: 150 }}>
            <span data-race-lap style={{ fontSize: 11, fontWeight: 900, letterSpacing: ".18em", color: NEON }}><Flag size={12} style={{ verticalAlign: -1 }} aria-hidden="true" /> {finished ? "FREE DRIVE" : `LAP ${view.lap}/${view.laps}`}</span>
            <span data-race-time style={{ fontSize: 30, fontWeight: 950, fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }}>{formatLapTime(finished ? view.lapTime : view.raceTime)}</span>
            <span style={{ fontSize: 12, fontWeight: 800, fontVariantNumeric: "tabular-nums", color: "#b9c3ff" }}>{Math.round(view.speed * 3.6)} km/h</span>
          </div>
          <div style={{ ...panel, padding: "8px 14px", display: "grid", gap: 2, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", fontSize: 14, fontWeight: 800 }}>
            <span><Timer size={13} style={{ verticalAlign: -2, color: NEON }} aria-hidden="true" /> Last {formatLapTime(view.lastLap)}</span>
            <span><Trophy size={13} style={{ verticalAlign: -2, color: "#ffd34d" }} aria-hidden="true" /> Best {formatLapTime(view.bestLap)}</span>
            {view.gates ? <span data-race-gates style={{ color: view.gatesPassed === view.gates ? "#3dff6a" : "#b9c3ff" }}>Gates {view.gatesPassed}/{view.gates}{view.gatesPassed === view.gates ? " - to the line!" : ""}</span> : null}
          </div>
        </div>
        <div className="raceHudButtons" style={{ display: "flex", gap: 8 }}>
          {onGarage ? <button type="button" onClick={onGarage} style={{ ...button, borderColor: "#ffd34d" }} aria-label="Open the kart garage"><Wrench size={18} aria-hidden="true" /><span className="raceHudLabel">Garage</span></button> : null}
          <button type="button" onClick={onRestart} style={button} aria-label="Restart the race"><RotateCcw size={18} aria-hidden="true" /><span className="raceHudLabel">Restart</span></button>
          <button type="button" onClick={onExit} style={{ ...button, borderColor: PINK }} aria-label="Leave the race"><X size={18} aria-hidden="true" /><span className="raceHudLabel">Exit</span></button>
        </div>
      </div>

      {count > 0 || go ? (
        <div aria-live="assertive" style={{ position: "absolute", top: "34%", left: 0, right: 0, textAlign: "center", fontSize: "min(28vw, 160px)", fontWeight: 950, color: count > 0 ? "#fff" : "#3dff6a", textShadow: `0 0 30px ${count > 0 ? PINK : "#3dff6a"}, 0 6px 0 rgba(0,0,0,.35)` }}>{count > 0 ? count : "GO!"}</div>
      ) : null}
      {newBest && !finished && count === 0 ? <div role="status" style={{ position: "absolute", top: "22%", left: 0, right: 0, textAlign: "center", fontSize: 34, fontWeight: 950, color: "#ffd34d", textShadow: "0 0 24px #ff9d00, 0 4px 0 rgba(0,0,0,.35)" }}>NEW BEST LAP!</div> : null}
      {view.boosting && !finished ? <div style={{ position: "absolute", bottom: "26%", left: 0, right: 0, textAlign: "center", fontSize: 26, fontWeight: 950, color: NEON, textShadow: `0 0 20px ${NEON}` }}>BOOST!</div> : null}
      {finished ? <FinishBanner key={finished.seconds} finish={finished} medals={view.medals} onRaceAgain={onRestart} onExit={onExit} /> : null}
    </section>
  );
}

/** The finish: time, medal, the medal times to aim for, confetti, and RACE AGAIN, keep driving or leave. */
function FinishBanner({ finish, medals, onRaceAgain, onExit }: { finish: RaceFinish; medals: RaceHudState["medals"]; onRaceAgain: () => void; onExit: () => void }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const won = finish.medal ? MEDALS[finish.medal] : null;
  const accent = won?.colour ?? NEON;
  return (
    <>
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
        {Array.from({ length: 36 }, (_, i) => (
          <span key={i} className="raceConfetti" style={{
            left: `${(i * 37) % 100}%`, background: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length], animationDelay: `${(i % 9) * 0.12}s`,
            ["--drift" as string]: `${((i * 53) % 21) - 10}vw`, ["--spin" as string]: `${(i % 2 ? 1 : -1) * (360 + i * 25)}deg`,
          }} />
        ))}
      </div>
      <div role="dialog" aria-label="Race finished" data-race-finish className="raceBanner" style={{ ...panel, borderColor: accent, position: "absolute", top: "50%", left: "50%", translate: "-50% -50%", width: "min(440px, 90vw)", padding: "18px 22px 20px", textAlign: "center", pointerEvents: "auto", animation: "raceBannerIn .35s cubic-bezier(.2,1.4,.4,1) both" }}>
        <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: ".24em", color: NEON }}>FINISH!</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 6 }}>
          {won ? <Medal size={44} color={won.colour} strokeWidth={2.4} aria-hidden="true" /> : null}
          <div style={{ fontSize: 30, fontWeight: 950, color: accent, textShadow: `0 0 18px ${accent}` }}>{won ? `${won.label} MEDAL` : "YOU FINISHED!"}</div>
        </div>
        <div style={{ fontSize: 40, fontWeight: 950, fontVariantNumeric: "tabular-nums", lineHeight: 1.15 }}>{formatLapTime(finish.seconds)}</div>
        {finish.newBest
          ? <div role="status" style={{ fontSize: 22, fontWeight: 950, color: "#ffd34d", textShadow: "0 0 16px #ff9d00" }}>NEW BEST!</div>
          : <div style={{ fontSize: 14, fontWeight: 800, color: "#b9c3ff" }}>Best race {formatLapTime(finish.bestRace)}</div>}
        {medals ? (
          <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 10, fontVariantNumeric: "tabular-nums", fontSize: 13, fontWeight: 800 }}>
            {(Object.keys(MEDALS) as RaceMedal[]).map((medal) => (
              <span key={medal} style={{ padding: "4px 9px", borderRadius: 999, border: `2px solid ${MEDALS[medal].colour}`, color: MEDALS[medal].colour, opacity: finish.medal === medal ? 1 : 0.75 }}>{MEDALS[medal].label} {formatLapTime(medals[medal])}</span>
            ))}
          </div>
        ) : null}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 16 }}>
          <button type="button" onClick={onRaceAgain} style={{ ...button, borderColor: "#3dff6a", background: "#1f7a35" }}><RotateCcw size={18} aria-hidden="true" />RACE AGAIN</button>
          <button type="button" onClick={() => setOpen(false)} style={button}><Flag size={18} aria-hidden="true" />KEEP DRIVING</button>
          <button type="button" onClick={onExit} style={{ ...button, borderColor: PINK }}><X size={18} aria-hidden="true" />LEAVE</button>
        </div>
      </div>
    </>
  );
}
