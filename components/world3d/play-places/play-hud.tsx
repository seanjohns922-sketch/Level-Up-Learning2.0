"use client";
// The screen while playing a play place: what to do now (from the Play scene), the score, the one big
// action button (Space on a laptop) and EXIT. Shared by the hub and the preview.
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { PlayHud } from "./play-kit";

export const IDLE_HUD: PlayHud = { line: "", action: null };

/** The big button's presses and hold, and the screen text, shared by the Play scene and the HUD while `active`. */
export function usePlayInput(active: boolean) {
  const actionRef = useRef(0);
  const actionHeldRef = useRef(false);
  const hudRef = useRef<PlayHud>(IDLE_HUD);

  useEffect(() => {
    if (!active) return;
    hudRef.current = IDLE_HUD;
    actionHeldRef.current = false;
    return () => { actionHeldRef.current = false; };
  }, [active]);
  // Space is the big button on a laptop.
  useEffect(() => {
    if (!active) return;
    const down = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      event.preventDefault();
      if (!event.repeat) actionRef.current += 1;
      actionHeldRef.current = true;
    };
    const up = (event: KeyboardEvent) => { if (event.code === "Space") actionHeldRef.current = false; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [active]);

  return { actionRef, actionHeldRef, hudRef };
}

/**
 * The place's name and level, the line from the Play scene, the score, the big button and EXIT. The scene
 * writes its text into `hudRef` every frame; this shows it a few times a second (re-rendering only itself).
 */
export function PlayHudPanel({ title, subtitle, hudRef, actionRef, actionHeldRef, onExit, top = 12 }: {
  title: string;
  subtitle: string;
  hudRef: MutableRefObject<PlayHud>;
  actionRef: MutableRefObject<number>;
  actionHeldRef: MutableRefObject<boolean>;
  onExit: () => void;
  /** Distance from the top of the screen to the name card (the preview has its tabs above it). */
  top?: number;
}) {
  const [hud, setHud] = useState<PlayHud>(IDLE_HUD);
  useEffect(() => {
    const id = window.setInterval(() => setHud((shown) => {
      const now = hudRef.current;
      return shown.line === now.line && shown.action === now.action && shown.score === now.score ? shown : { ...now };
    }), 150);
    return () => window.clearInterval(id);
  }, [hudRef]);
  const release = () => { actionHeldRef.current = false; };
  return (
    <>
      <div style={{ position: "absolute", left: 12, top, maxWidth: 520, background: "rgba(13,13,13,.78)", color: "#fff", borderRadius: 12, padding: "8px 12px", zIndex: 30, fontFamily: "Montserrat, system-ui, sans-serif", pointerEvents: "none" }}>
        <div style={{ fontWeight: 900, fontSize: 18 }}>{title} <span style={{ fontWeight: 600, fontSize: 13, opacity: 0.8 }}>· {subtitle}</span></div>
        {hud.line ? <div style={{ fontSize: 13, marginTop: 2 }}>{hud.line}</div> : null}
      </div>
      {hud.score ? <div style={{ position: "absolute", right: 16, top, background: "rgba(13,13,13,.78)", color: "#83E300", borderRadius: 12, padding: "8px 14px", fontWeight: 900, fontSize: 20, zIndex: 30, fontFamily: "Montserrat, system-ui, sans-serif", pointerEvents: "none" }}>{hud.score}</div> : null}
      <div style={{ position: "absolute", right: 20, bottom: 24, display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-end", zIndex: 31, fontFamily: "Montserrat, system-ui, sans-serif" }}>
        {hud.action ? (
          <button type="button" aria-label={hud.action}
            onPointerDown={(event) => { event.preventDefault(); actionRef.current += 1; actionHeldRef.current = true; }}
            onPointerUp={release} onPointerLeave={release} onPointerCancel={release}
            style={{ width: 112, height: 112, borderRadius: "50%", border: "4px solid #fff", background: "#83E300", color: "#111", fontWeight: 900, fontSize: 18, boxShadow: "0 6px 18px rgba(0,0,0,.35)", touchAction: "none", cursor: "pointer" }}>{hud.action}</button>
        ) : null}
        <button type="button" onClick={onExit} style={{ border: "none", borderRadius: 999, padding: "14px 26px", fontWeight: 800, fontSize: 18, cursor: "pointer", background: "rgba(13,13,13,.78)", color: "#fff" }}>EXIT</button>
      </div>
    </>
  );
}
