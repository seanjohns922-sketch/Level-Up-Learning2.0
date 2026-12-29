"use client";

import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { dialAngle } from "@/lib/measurelands-level2-hands-on";

type DialPoint = { angle: number; radiusShare: number };

/**
 * Pointer handling for a dial a child turns with a finger or a mouse: every point is read as an angle
 * (clockwise from 12) and how far out from the centre it is (0 centre, 1 rim). A press that `onGrab`
 * turns down is left alone. Moves are painted once a frame, so old iPads keep up.
 */
export function useDialDrag({ onGrab, onTurn, onRelease }: {
  onGrab: (point: DialPoint) => boolean;
  onTurn: (point: DialPoint) => void;
  onRelease: (point: DialPoint) => void;
}) {
  const drag = useRef<{ pointerId: number; frame: number; last: DialPoint } | null>(null);
  const pointOf = (event: ReactPointerEvent<HTMLElement>): DialPoint => {
    const box = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - (box.left + box.width / 2);
    const dy = event.clientY - (box.top + box.height / 2);
    return { angle: dialAngle(dx, dy), radiusShare: Math.hypot(dx, dy) / (box.width / 2) };
  };
  const end = (event: ReactPointerEvent<HTMLElement>, cancelled: boolean) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    cancelAnimationFrame(current.frame);
    drag.current = null;
    onRelease(cancelled ? current.last : pointOf(event));
  };
  return {
    onPointerDown(event: ReactPointerEvent<HTMLElement>) {
      if (drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
      const point = pointOf(event);
      if (!onGrab(point)) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { pointerId: event.pointerId, frame: 0, last: point };
      onTurn(point);
    },
    onPointerMove(event: ReactPointerEvent<HTMLElement>) {
      const current = drag.current;
      if (!current || current.pointerId !== event.pointerId) return;
      current.last = pointOf(event);
      if (!current.frame) current.frame = requestAnimationFrame(() => {
        if (drag.current !== current) return;
        current.frame = 0;
        onTurn(current.last);
      });
    },
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => end(event, false),
    onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => end(event, true),
  };
}
