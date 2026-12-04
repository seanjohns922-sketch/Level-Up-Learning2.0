"use client";

import { useProgress } from "@react-three/drei";
import { useEffect, useState, useSyncExternalStore } from "react";
import { RELIQ_LETTERS_PATH, RELIQ_Q_PATH } from "@/lib/brand-reliq-logo-paths";

const STUDENT_VIOLET = "#C94DF2";
// Long enough for the first textures to arrive; never longer, so a slow asset can't trap a student.
const MIN_MS = 600;
const MAX_MS = 9000;
/**
 * Once loaded, the veil waits for this many smooth frames in a row before it lifts, so the first
 * draws (and anything still being built) stall behind it rather than in front of the student.
 * A frame counts as smooth when it follows the last within SMOOTH_FRAME_MS.
 */
const SETTLED_FRAMES = 5;
const SMOOTH_FRAME_MS = 200;

// Whether the world can be seen yet, for moments that should start when it shows (the arrival flyover).
let veilUp = false;
/** False while a loading veil still covers the world. */
export const isWorldVisible = () => !veilUp;

// Work a world still has to finish before it can be shown (such as warming its shaders).
let holds = 0;
const holdListeners = new Set<() => void>();
const setHolds = (next: number) => { holds = next; holdListeners.forEach((listener) => listener()); };
const subscribeHolds = (listener: () => void) => { holdListeners.add(listener); return () => { holdListeners.delete(listener); }; };
const readHolds = () => holds;
/** Keeps any loading veil up until the returned release is called (calling it again does nothing). */
export function holdWorldVeil() {
  setHolds(holds + 1);
  let held = true;
  return () => { if (held) { held = false; setHolds(holds - 1); } };
}

/** Calls onSettled once `count` animation frames in a row have each arrived within SMOOTH_FRAME_MS of the last. */
function afterSmoothFrames(count: number, onSettled: () => void) {
  let smooth = 0, last = performance.now(), frame = 0;
  const tick = (now: number) => {
    smooth = now - last <= SMOOTH_FRAME_MS ? smooth + 1 : 0;
    last = now;
    if (smooth >= count) onSettled(); else frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

/** Covers a 3D world until its textures and models have loaded and its first frames run smoothly, so students never see it half-built. */
export function WorldLoadingVeil({ label = "Loading your world" }: { label?: string }) {
  const { active, progress } = useProgress();
  const held = useSyncExternalStore(subscribeHolds, readHolds, () => 0) > 0;
  const [start] = useState(() => Date.now());
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (done) return;
    const elapsed = Date.now() - start;
    const loaded = !active && progress >= 100 && !held;
    // The cap applies to everything, so a slow asset or a stuck world can never trap a student.
    const cap = window.setTimeout(() => setDone(true), Math.max(0, MAX_MS - elapsed));
    if (!loaded) return () => window.clearTimeout(cap);
    let stopFrames = () => {};
    const settle = window.setTimeout(() => { stopFrames = afterSmoothFrames(SETTLED_FRAMES, () => setDone(true)); }, Math.max(0, MIN_MS - elapsed));
    return () => { window.clearTimeout(cap); window.clearTimeout(settle); stopFrames(); };
  }, [active, progress, held, done, start]);

  useEffect(() => {
    veilUp = !done;
    return () => { veilUp = false; };
  }, [done]);

  useEffect(() => {
    if (!done) return;
    const hide = window.setTimeout(() => setGone(true), 450);
    return () => window.clearTimeout(hide);
  }, [done]);

  if (gone) return null;
  const shown = Math.round(Math.min(100, Math.max(progress, 4)));
  return (
    <div className="worldLoadingVeil" data-done={done ? "true" : undefined} role="status" aria-live="polite" aria-label={done ? "World ready" : `${label}, ${shown} percent`}>
      <svg viewBox="0 0 279 79" className="worldLoadingLogo" aria-hidden="true"><path fill="#fff" d={RELIQ_LETTERS_PATH} /><path fill={STUDENT_VIOLET} d={RELIQ_Q_PATH} /></svg>
      <p>{label}</p>
      <div className="worldLoadingBar" aria-hidden="true"><i style={{ width: `${shown}%` }} /></div>
      {/* The bar's sweep animates transform only, so the compositor keeps it moving while a world is being built. */}
      <style>{`
        .worldLoadingVeil{position:fixed;inset:0;z-index:2147483000;display:grid;place-content:center;justify-items:center;gap:14px;background:radial-gradient(120% 90% at 50% 40%,#2a1d3d 0%,#141019 60%,#0b0910 100%);color:#efe7fb;font-weight:800;letter-spacing:.04em;transition:opacity .45s ease;pointer-events:auto}
        .worldLoadingVeil[data-done]{opacity:0;pointer-events:none}
        .worldLoadingLogo{width:min(200px,46vw);height:auto;filter:drop-shadow(0 6px 22px rgba(201,77,242,.35))}
        .worldLoadingVeil p{margin:0;font-size:15px;color:#cfc3e3}
        .worldLoadingBar{position:relative;width:min(240px,60vw);height:6px;border-radius:9px;background:rgba(255,255,255,.12);overflow:hidden}
        .worldLoadingBar i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#8C2EAC,#D86BF7);transition:width .25s ease}
        .worldLoadingBar::after{content:"";position:absolute;inset:0;width:40%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent);transform:translateX(-100%);animation:worldLoadingSweep 1.6s ease-in-out infinite;will-change:transform}
        @keyframes worldLoadingSweep{to{transform:translateX(250%)}}
        @media (prefers-reduced-motion: reduce){.worldLoadingVeil,.worldLoadingBar i{transition:none}.worldLoadingBar::after{animation:none;opacity:0}}
      `}</style>
    </div>
  );
}
