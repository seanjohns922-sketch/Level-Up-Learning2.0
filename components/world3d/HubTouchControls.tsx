"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { WorldMoveInput } from "./SharedWorldPlayer";

/** How far (px) the thumb travels from where it landed to reach full speed. */
const STICK_TRAVEL = 52;
const DEAD_ZONE = 0.12;
/** Past this much of the stick the explorer runs, so no Run button is needed. */
const RUN_AT = 0.85;
/** Two taps on the right half this close together (ms, px) make a jump. */
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_PX = 40;
/** A touch that moves less than this (px) counts as a tap, not a drag. */
const TAP_TRAVEL_PX = 12;

type Stick = { id: number; originX: number; originY: number; knobX: number; knobY: number };

/**
 * Touch controls for the hub, with nothing drawn at rest. A thumb anywhere on the left half
 * brings up a move stick under it (pushed far, the explorer runs); the right half turns the
 * camera by dragging (handled by the player) and jumps on a double tap.
 */
export function HubTouchControls({ input, onChange }: { input: WorldMoveInput; onChange: (input: WorldMoveInput) => void }) {
  // Build on the last input sent, not the last rendered: the hub keeps the stick's direction out of state.
  const latest = useRef(input);
  useEffect(() => { latest.current = input; }, [input]);
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  const change = useCallback((patch: Partial<WorldMoveInput>) => {
    latest.current = { ...latest.current, ...patch };
    onChangeRef.current(latest.current);
  }, []);
  const [stick, setStick] = useState<Stick | null>(null);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-world3d-root]");
    if (!root) return;
    let active: Stick | null = null;
    const rightTouches = new Map<number, { x: number; y: number; travel: number }>();
    let lastRightTap: { at: number; x: number; y: number } | null = null;

    const stop = () => {
      active = null;
      setStick(null);
      change({ up: false, down: false, left: false, right: false, analogX: 0, analogY: 0, magnitude: 0, sprint: false });
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || !(event.target instanceof HTMLCanvasElement)) return;
      const bounds = event.target.getBoundingClientRect();
      if (event.clientX < bounds.left + bounds.width / 2) {
        if (active) return;
        active = { id: event.pointerId, originX: event.clientX, originY: event.clientY, knobX: 0, knobY: 0 };
        setStick(active);
      } else {
        rightTouches.set(event.pointerId, { x: event.clientX, y: event.clientY, travel: 0 });
      }
    };
    const onMove = (event: PointerEvent) => {
      const right = rightTouches.get(event.pointerId);
      if (right) right.travel = Math.max(right.travel, Math.hypot(event.clientX - right.x, event.clientY - right.y));
      if (!active || event.pointerId !== active.id) return;
      const rawX = event.clientX - active.originX;
      const rawY = event.clientY - active.originY;
      const distance = Math.hypot(rawX, rawY);
      const scale = distance > STICK_TRAVEL ? STICK_TRAVEL / distance : 1;
      active = { ...active, knobX: rawX * scale, knobY: rawY * scale };
      setStick(active);
      const reach = Math.min(1, distance / STICK_TRAVEL);
      const magnitude = reach <= DEAD_ZONE ? 0 : (reach - DEAD_ZONE) / (1 - DEAD_ZONE);
      change({
        up: false, down: false, left: false, right: false,
        analogX: magnitude ? active.knobX / STICK_TRAVEL : 0,
        analogY: magnitude ? -active.knobY / STICK_TRAVEL : 0,
        magnitude,
        sprint: reach >= RUN_AT,
      });
    };
    const onUp = (event: PointerEvent) => {
      if (active && event.pointerId === active.id) { stop(); return; }
      const right = rightTouches.get(event.pointerId);
      if (!right) return;
      rightTouches.delete(event.pointerId);
      if (event.type !== "pointerup" || right.travel > TAP_TRAVEL_PX) return;
      const now = performance.now();
      if (lastRightTap && now - lastRightTap.at <= DOUBLE_TAP_MS && Math.hypot(event.clientX - lastRightTap.x, event.clientY - lastRightTap.y) <= DOUBLE_TAP_PX) {
        lastRightTap = null;
        change({ jumpRequest: (latest.current.jumpRequest ?? 0) + 1 });
        return;
      }
      lastRightTap = { at: now, x: event.clientX, y: event.clientY };
    };
    const onHidden = () => { if (active) stop(); rightTouches.clear(); };

    root.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("blur", onHidden);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      root.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onHidden);
      document.removeEventListener("visibilitychange", onHidden);
      if (active) stop();
    };
  }, [change]);

  if (!stick) return null;
  const running = Math.hypot(stick.knobX, stick.knobY) / STICK_TRAVEL >= RUN_AT;
  return (
    <div aria-hidden="true" data-world-joystick="move" data-active="true" style={{ position: "absolute", left: stick.originX, top: stick.originY, zIndex: 32, width: STICK_TRAVEL * 2 + 24, height: STICK_TRAVEL * 2 + 24, transform: "translate(-50%, -50%)", borderRadius: "50%", border: `2px solid ${running ? "rgba(250,204,21,.75)" : "rgba(255,255,255,.45)"}`, background: "rgba(15,23,42,.22)", pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: "50%", top: "50%", width: 48, height: 48, borderRadius: "50%", background: running ? "#facc15" : "rgba(255,255,255,.9)", boxShadow: "0 6px 16px rgba(0,0,0,.3)", transform: `translate(calc(-50% + ${stick.knobX}px), calc(-50% + ${stick.knobY}px))` }} />
    </div>
  );
}
