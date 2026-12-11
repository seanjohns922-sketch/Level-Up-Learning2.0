"use client";

import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Group } from "three";
import {
  advanceSpin, advanceWorldJump, boostWorldJump, createWorldJump, isWorldJumpGrounded, jumpPeak, jumpTimeLeft, MAX_PERFECT_CHAIN,
  noteTrampolineLanding, readTrampolineBest, resetWorldJump, saveTrampolineBest, startWorldJump, trampolinePower, trampolinePress,
  trickLength, trickName, TRICK_MIN_AIR, type Spin, type TrampolineBest, type TrampolineTrick,
} from "@/lib/world3d/avatar-jump";
import { playSfx } from "@/lib/audio/play-sfx";

/** Flips and spins turn about the middle of the explorer, not their feet (the avatar's feet sit 0.73 below the origin). */
const SPIN_PIVOT = 0.25;
/** Moving sideways faster than this (metres a second, across the camera's view) while bouncing starts a spin. */
const TWIST_SPEED = 2;

/** What the callout above the explorer shows. */
type Callout = { title: string; tone: "perfect" | "trick"; combo: number; best: TrampolineBest; newBest: boolean; id: number };

/** One stint of bouncing on a trampoline: from the first bounce until the explorer lands off it. */
type Session = {
  active: boolean;
  /** The trampoline's own bounce power under the explorer at the latest landing. */
  base: number;
  /** Perfect bounces in a row (each one bounces higher, up to a cap). */
  chain: number;
  /** Perfects and tricks in a row; a plain bounce ends the combo. */
  combo: number;
  perfectQueued: boolean;
  boostedThisAir: boolean;
  scoredThisAir: boolean;
  tricks: TrampolineTrick[];
  flip: Spin | null;
  twist: Spin | null;
  /** "New best!" is said once a stint, not on every bounce that keeps climbing. */
  bestAnnounced: boolean;
};
const newSession = (): Session => ({ active: false, base: 0, chain: 0, combo: 0, perfectQueued: false, boostedThisAir: false, scoredThisAir: false, tricks: [], flip: null, twist: null, bestAnnounced: false });

/**
 * Animate only the avatar: the parent, camera, terrain and progression stay grounded.
 * On a trampoline (`bounce` above 0) the explorer bounces on their own. A jump press just before landing
 * (or just after take-off) is a Perfect bounce, and Perfects in a row climb higher. A press with plenty of
 * air left is a front flip, and moving sideways in the air is a spin. Nothing ever fails: a mistimed press
 * just gives a normal bounce.
 */
export default function WorldAvatarJump({ children, request = 0, enabled = true, resetKey = 0, bounce }: {
  children: ReactNode;
  request?: number;
  enabled?: boolean;
  resetKey?: number;
  /** Bounce power under the player right now (0 when not on a trampoline). */
  bounce?: () => number;
}) {
  const group = useRef<Group>(null);
  const spinGroup = useRef<Group>(null);
  const motion = useRef(createWorldJump());
  const session = useRef(newSession());
  const previousRequest = useRef(request);
  const bounceRef = useRef(bounce);
  const callout = useRef<((next: Callout) => void) | null>(null);
  const best = useRef<TrampolineBest | null>(null);
  /** The explorer's last spot, to tell how fast they move sideways. */
  const lastSpot = useRef<{ x: number; z: number } | null>(null);
  useEffect(() => { bounceRef.current = bounce; }, [bounce]);

  const show = (title: string, tone: Callout["tone"], newBest = false) => {
    const s = session.current;
    callout.current?.({ title, tone, combo: s.combo, best: best.current ?? { height: 0, combo: 0 }, newBest, id: performance.now() });
  };
  /** Records a new best height or combo on this device; true the first time this stint that an earlier record is beaten. */
  const recordBest = (height: number) => {
    const saved = best.current ??= readTrampolineBest();
    const next = { height: Math.max(saved.height, Math.round(height * 10) / 10), combo: Math.max(saved.combo, session.current.combo) };
    if (next.height === saved.height && next.combo === saved.combo) return false;
    best.current = next;
    saveTrampolineBest(next);
    // A first ever bounce sets the record quietly; only beating one is news, once a stint.
    if (saved.height === 0 || session.current.bestAnnounced) return false;
    session.current.bestAnnounced = true;
    return true;
  };
  const startTrick = (trick: TrampolineTrick, direction: 1 | -1 = 1) => {
    const s = session.current;
    const spin: Spin = { elapsed: 0, length: trickLength(jumpTimeLeft(motion.current)), direction };
    if (trick === "flip") s.flip = spin; else s.twist = spin;
    s.tricks.push(trick);
    s.combo += 1;
    s.scoredThisAir = true;
    playSfx.whoosh();
    show(trickName(s.tricks), "trick", recordBest(0));
  };
  const perfect = () => {
    const s = session.current;
    s.combo += 1;
    s.scoredThisAir = true;
    playSfx.perfect(s.chain);
    return recordBest(jumpPeak(motion.current.power));
  };

  // A jump press starts a hop on the ground; while bouncing it times a Perfect or starts a flip.
  const pressJump = () => {
    const state = motion.current, s = session.current;
    if (isWorldJumpGrounded(state)) {
      // Standing on a trampoline, the bounce starts this frame: a press right now is perfectly timed.
      if ((bounceRef.current?.() ?? 0) > 0) s.perfectQueued = true;
      else startWorldJump(state);
      return;
    }
    if (!s.active) return;
    const press = trampolinePress(state, s.flip !== null);
    if (press === "perfect-now" && !s.boostedThisAir) {
      s.boostedThisAir = true;
      s.chain = Math.min(MAX_PERFECT_CHAIN, s.chain + 1);
      boostWorldJump(state, trampolinePower(s.base, s.chain));
      const beaten = perfect();
      show(s.chain > 1 ? `Perfect x${s.chain}!` : "Perfect!", "perfect", beaten);
    } else if (press === "perfect-next") s.perfectQueued = true;
    else if (press === "flip") startTrick("flip");
  };

  // The key and request handlers below always call the latest pressJump.
  const pressRef = useRef(pressJump);
  useEffect(() => { pressRef.current = pressJump; });

  const clearSpins = () => {
    const s = session.current;
    s.flip = s.twist = null;
    spinGroup.current?.rotation.set(0, 0, 0);
  };

  // A trampoline catches the explorer: the next bounce, perhaps a Perfect one.
  const land = (power: number, x: number, z: number) => {
    const state = motion.current, s = session.current;
    const landedFrom = s.active ? jumpPeak(state.power) : 0.6;
    const isPerfect = s.perfectQueued;
    if (s.active && !s.scoredThisAir && !isPerfect) s.combo = 0;
    s.chain = isPerfect ? Math.min(MAX_PERFECT_CHAIN, s.chain + 1) : 0;
    s.base = power;
    Object.assign(s, { active: true, perfectQueued: false, boostedThisAir: false, scoredThisAir: false, tricks: [] });
    clearSpins();
    startWorldJump(state, trampolinePower(power, s.chain));
    noteTrampolineLanding(x, z, landedFrom / 4);
    playSfx.boing(jumpPeak(state.power));
    if (isPerfect) {
      const beaten = perfect();
      show(s.chain > 1 ? `Perfect x${s.chain}!` : "Perfect!", "perfect", beaten);
    } else recordBest(jumpPeak(state.power));
  };

  useEffect(() => {
    const reset = () => {
      resetWorldJump(motion.current);
      session.current = newSession();
      lastSpot.current = null;
      if (group.current) group.current.position.y = 0;
      spinGroup.current?.rotation.set(0, 0, 0);
    };
    reset();
    const down = (event: KeyboardEvent) => {
      if (!enabled || event.code !== "Space" || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target instanceof HTMLElement && event.target.closest('button,a,input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="dialog"],[role="button"],[role="textbox"]')) return;
      if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return;
      event.preventDefault();
      if (!event.repeat) pressRef.current();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [enabled, resetKey]);

  useEffect(() => {
    if (request !== previousRequest.current && enabled) pressRef.current();
    previousRequest.current = request;
  }, [request, enabled]);

  useFrame((frame, delta) => {
    const lift = group.current, state = motion.current, s = session.current;
    if (!enabled) {
      if (lift) lift.position.y = 0;
      if (s.active) { session.current = newSession(); spinGroup.current?.rotation.set(0, 0, 0); }
      return;
    }
    // Sideways speed across the camera's view: holding the stick left or right while bouncing spins.
    const player = lift?.parent;
    let sideways = 0;
    if (player) {
      const { x, z } = player.position, last = lastSpot.current;
      const view = frame?.camera.matrixWorld.elements;
      if (last && view && delta > 0) {
        const rightLength = Math.hypot(view[0], view[2]) || 1;
        sideways = ((x - last.x) * view[0] + (z - last.z) * view[2]) / rightLength / delta;
      }
      lastSpot.current = { x, z };
    }
    if (isWorldJumpGrounded(state)) {
      const power = bounceRef.current?.() ?? 0;
      if (power > 0) land(power, player?.position.x ?? 0, player?.position.z ?? 0);
      else if (s.active) { session.current = newSession(); clearSpins(); }
    } else if (s.active && !s.twist && Math.abs(sideways) > TWIST_SPEED && jumpTimeLeft(state) >= TRICK_MIN_AIR) {
      startTrick("twist", sideways > 0 ? -1 : 1);
    }
    if (lift) lift.position.y = advanceWorldJump(state, delta);
    const spin = spinGroup.current;
    if (spin && (s.flip || s.twist)) {
      const flip = s.flip ? advanceSpin(s.flip, delta) : null;
      const twist = s.twist ? advanceSpin(s.twist, delta) : null;
      if (flip === null) s.flip = null;
      if (twist === null) s.twist = null;
      spin.rotation.set(flip ?? 0, twist ?? 0, 0);
    }
  });

  return (
    <group ref={group}>
      <group ref={spinGroup} position={[0, SPIN_PIVOT, 0]}>
        <group position={[0, -SPIN_PIVOT, 0]}>{children}</group>
      </group>
      <TrickCallout linkRef={callout} />
    </group>
  );
}

const CALLOUT_MS = 1600;

/** The trick name, combo and bests above the explorer. Re-renders only when something happens, never per frame. */
function TrickCallout({ linkRef }: { linkRef: MutableRefObject<((next: Callout) => void) | null> }) {
  const [shown, setShown] = useState<Callout | null>(null);
  useEffect(() => {
    linkRef.current = setShown;
    return () => { linkRef.current = null; };
  }, [linkRef]);
  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(() => setShown(null), CALLOUT_MS);
    return () => window.clearTimeout(timer);
  }, [shown]);
  if (!shown) return null;
  const { title, tone, combo, best, newBest, id } = shown;
  return (
    <Html position={[0, 1.85, 0]} center zIndexRange={[30, 0]} style={{ pointerEvents: "none", userSelect: "none" }}>
      <div key={id} className="reliq-trick-callout" style={{ display: "grid", justifyItems: "center", gap: 2, whiteSpace: "nowrap", fontFamily: "inherit", animation: "reliq-trick-pop 0.28s ease-out" }}>
        <style>{"@keyframes reliq-trick-pop{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.12);opacity:1}100%{transform:scale(1)}}"}</style>
        <span style={{ fontSize: 24, fontWeight: 900, letterSpacing: 0.3, color: tone === "perfect" ? "#ffd84a" : "#ffffff", textShadow: "0 2px 0 #4b1fa8, 0 0 10px rgba(75,31,168,.85), 2px 0 0 #4b1fa8, -2px 0 0 #4b1fa8, 0 -2px 0 #4b1fa8" }}>{title}</span>
        {combo > 1 || newBest ? (
          <span style={{ fontSize: 15, fontWeight: 800, color: "#fff", background: "rgba(75,31,168,.88)", borderRadius: 999, padding: "2px 10px" }}>
            {combo > 1 ? `Combo x${combo}` : ""}{combo > 1 && newBest ? " · " : ""}{newBest ? "New best!" : ""}
          </span>
        ) : null}
        <span style={{ fontSize: 12, fontWeight: 700, color: "#fff", background: "rgba(20,12,40,.6)", borderRadius: 999, padding: "1px 8px" }}>
          Best {best.height.toFixed(1)} m · Best combo {best.combo}
        </span>
      </div>
    </Html>
  );
}
