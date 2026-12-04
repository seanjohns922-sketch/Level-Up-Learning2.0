"use client";

import { useEffect, useState } from "react";

const SEEN_KEY = "reliq:world-key-hints:v1";
/** The hint shows on a student's first few world visits on a device, then stays away. */
export const KEY_HINT_VISITS = 3;
/** Once the explorer starts moving, the hint stays this long (ms) and then fades. */
const AFTER_MOVING_MS = 4000;
/** It fades by itself after this long (ms) even if the student never moves. */
const LONGEST_MS = 15000;
const FADE_MS = 600;
/** Space (px) between the strip and the bottom action bar, or the screen edge where there is no bar. */
const GAP = 12;
const MOVE_KEYS = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"]);

const HINTS: { keys: string[]; label: string }[] = [
  { keys: ["W", "A", "S", "D"], label: "Walk" },
  { keys: ["W", "W"], label: "Tap twice to run" },
  { keys: ["Space"], label: "Jump" },
  { keys: ["Drag"], label: "Look around" },
];

/** How far up from the bottom the strip sits: just above the HUD's bottom action bar when there is one. */
function stripBottom() {
  const bar = document.querySelector(".worldHudActions");
  if (!bar) return GAP + 10;
  return Math.max(GAP, window.innerHeight - bar.getBoundingClientRect().top + GAP);
}

function readVisits() {
  try { return Number(window.localStorage.getItem(SEEN_KEY)) || 0; } catch { return KEY_HINT_VISITS; }
}

/**
 * The keyboard and mouse controls, shown in a slim strip just above the bottom action bar on laptops and
 * desktops (never on touch screens, which have their own controls). Shows on the first few
 * visits to a world, then fades a few seconds after the explorer starts moving.
 */
export function WorldKeyHints() {
  const [phase, setPhase] = useState<"hidden" | "shown" | "fading">("hidden");
  const [bottom, setBottom] = useState(GAP);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const visits = readVisits();
    if (visits >= KEY_HINT_VISITS) return;
    try { window.localStorage.setItem(SEEN_KEY, String(visits + 1)); } catch { /* storage blocked: it may show again */ }

    const timers: number[] = [];
    const fade = () => {
      window.removeEventListener("keydown", onKey);
      setPhase("fading");
      timers.push(window.setTimeout(() => setPhase("hidden"), FADE_MS));
    };
    const onKey = (event: KeyboardEvent) => {
      if (!MOVE_KEYS.has(event.key.toLowerCase())) return;
      window.removeEventListener("keydown", onKey);
      timers.push(window.setTimeout(fade, AFTER_MOVING_MS));
    };
    const place = () => setBottom(stripBottom());
    const show = window.requestAnimationFrame(() => { place(); setPhase("shown"); });
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    timers.push(window.setTimeout(fade, LONGEST_MS));
    return () => {
      window.cancelAnimationFrame(show);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  if (phase === "hidden") return null;
  return (
    <div className="worldKeyHints" data-world-key-hints role="note" aria-label="Controls: W A S D to walk, tap W twice to run, Space to jump, drag to look around." data-fading={phase === "fading" ? "true" : undefined} style={{ bottom }}>
      {HINTS.map(({ keys, label }) => (
        <span key={label} className="worldKeyHint">
          <span aria-hidden="true" className="worldKeyCaps">{keys.map((key, index) => <kbd key={index}>{key}</kbd>)}</span>
          <span aria-hidden="true">{label}</span>
        </span>
      ))}
      <style>{`
        .worldKeyHints{position:absolute;left:50%;transform:translateX(-50%);z-index:19;display:flex;align-items:center;gap:16px;padding:9px 14px;border:1px solid rgba(255,255,255,.16);border-radius:12px;background:rgba(16,14,22,.72);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#f6f1ff;font-family:var(--font-sans);font-size:12px;font-weight:700;pointer-events:none;box-shadow:0 10px 28px rgba(0,0,0,.28);opacity:1;transition:opacity ${FADE_MS}ms ease}
        .worldKeyHints[data-fading]{opacity:0}
        .worldKeyHint{display:inline-flex;align-items:center;gap:7px;white-space:nowrap}
        .worldKeyCaps{display:inline-flex;gap:3px}
        .worldKeyHints kbd{min-width:22px;height:22px;display:inline-grid;place-items:center;padding:0 6px;border:1px solid rgba(255,255,255,.35);border-bottom-width:2px;border-radius:5px;background:rgba(255,255,255,.12);color:#fff;font-family:var(--font-display);font-size:10px;font-weight:900;letter-spacing:.04em}
        @media (prefers-reduced-motion:reduce){.worldKeyHints{transition:none}}
      `}</style>
    </div>
  );
}
