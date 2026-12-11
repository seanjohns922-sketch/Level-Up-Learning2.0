"use client";
// Looking round on a ride: drag the screen (or push the stick) to turn the view, and it drifts back to
// straight ahead a moment after you let go. A tap, or the V key, changes to the ride's next camera view.
// On touch screens the left half belongs to the stick, so only a drag on the right half turns the view.
import { useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";

/** A touch or click that travels less than this (px) is a tap. */
const TAP_PX = 12;
/** Radians of turn per pixel dragged, and per second of full stick. */
const TURN_PER_PX = 0.006, STICK_TURN = 1.8;
const MAX_PITCH = 0.9;
/** Seconds left alone before the view drifts back, and how quickly it does. */
const SETTLE_AFTER = 1.4, SETTLE_RATE = 2.2;

/** Yaw (left +) and pitch (up +) away from the ride's own view, and which view is chosen. */
export type RideLook = { yaw: number; pitch: number; view: number };

export function useRideLook(views: number) {
  const canvas = useThree((three) => three.gl.domElement);
  const look = useRef<RideLook>({ yaw: 0, pitch: 0, view: 0 });
  const live = useRef({ active: false, dragging: false, idle: SETTLE_AFTER });

  useEffect(() => {
    let drag: { id: number; x: number; y: number; travel: number } | null = null;
    const nextView = () => { look.current.view = (look.current.view + 1) % views; look.current.yaw = look.current.pitch = 0; };
    const down = (event: PointerEvent) => {
      if (!live.current.active || drag) return;
      const bounds = canvas.getBoundingClientRect();
      if (event.pointerType === "touch" && event.clientX < bounds.left + bounds.width / 2) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, travel: 0 };
    };
    const move = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      drag.x = event.clientX; drag.y = event.clientY; drag.travel += Math.hypot(dx, dy);
      if (drag.travel < TAP_PX) return;
      live.current.dragging = true;
      live.current.idle = 0;
      look.current.yaw -= dx * TURN_PER_PX;
      look.current.pitch = THREE.MathUtils.clamp(look.current.pitch + dy * TURN_PER_PX, -MAX_PITCH, MAX_PITCH);
    };
    const up = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      if (drag.travel < TAP_PX && live.current.active) nextView();
      drag = null;
      live.current.dragging = false;
    };
    const key = (event: KeyboardEvent) => { if (event.code === "KeyV" && live.current.active && !event.repeat) nextView(); };
    canvas.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("keydown", key);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("keydown", key);
    };
  }, [canvas, views]);

  /**
   * Call every frame. `active` turns looking on (while riding) or off (and straight ahead again);
   * the stick turns the view too. Returns the look to apply.
   */
  return (delta: number, active: boolean, stick: { x: number; y: number }): RideLook => {
    const state = live.current, l = look.current;
    state.active = active;
    if (!active) { l.yaw = l.pitch = 0; return l; }
    if (Math.abs(stick.x) > 0.1 || Math.abs(stick.y) > 0.1) {
      state.idle = 0;
      l.yaw -= stick.x * STICK_TURN * delta;
      l.pitch = THREE.MathUtils.clamp(l.pitch + stick.y * STICK_TURN * 0.7 * delta, -MAX_PITCH, MAX_PITCH);
    }
    state.idle += delta;
    if (!state.dragging && state.idle > SETTLE_AFTER) {
      const k = 1 - Math.exp(-SETTLE_RATE * delta);
      // Back the short way round.
      l.yaw = Math.atan2(Math.sin(l.yaw), Math.cos(l.yaw)) * (1 - k);
      l.pitch *= 1 - k;
    }
    return l;
  };
}
