"use client";

import { useRef, type KeyboardEvent } from "react";
import { ClockFace } from "@/components/measurelands/MeasurelandsAnalogClockCard";
import { fmtTime } from "@/components/measurelands/MeasurelandsTimeline";
import { useDialDrag } from "@/components/measurelands/useDialDrag";
import { angleStep, normalizeAngle } from "@/lib/measurelands-level2-hands-on";
import { ELAPSED_MAX_MIN, ELAPSED_STEP_MIN, elapsedWords, settleElapsed } from "@/lib/measurelands-level4-6-hands-on";

/**
 * A clock whose minute hand the child turns on from a start time (Level 4 elapsed time). The hand only
 * counts forward from the start, clicks onto every 5 minutes, carries the hour hand with it past the
 * hour, and shades the time that has passed. A tap on the face turns the hand to that spot; arrow keys
 * move it 5 minutes (Shift for 15). Moves are painted once a frame by useDialDrag, so old iPads keep up.
 */
export function ElapsedClock({ startMin, elapsed, size = 250, onChange }: {
  startMin: number;
  /** Minutes passed since the start, on a 5-minute stop. */
  elapsed: number;
  size?: number;
  onChange: (elapsed: number) => void;
}) {
  // The unsnapped turn in degrees, so a slow drag between stops still builds up.
  const sweep = useRef(elapsed * 6);
  const lastAngle = useRef(0);
  const nowMin = startMin + elapsed;
  const handAngle = (minutes: number) => normalizeAngle((startMin + minutes) * 6);
  const dial = useDialDrag({
    // The turn counts from where the hand is now, so a tap ahead turns the hand on to that spot.
    onGrab: () => { sweep.current = elapsed * 6; lastAngle.current = handAngle(elapsed); return true; },
    onTurn: ({ angle }) => {
      // Each step is the short way round from the last point, so the hand can pass 12 and keep counting.
      sweep.current = Math.max(0, Math.min(ELAPSED_MAX_MIN * 6, sweep.current + angleStep(lastAngle.current, angle)));
      lastAngle.current = angle;
      const next = settleElapsed(sweep.current / 6);
      if (next !== elapsed) onChange(next);
    },
    onRelease: () => { sweep.current = elapsed * 6; },
  });
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = (event.shiftKey ? 3 : 1) * ELAPSED_STEP_MIN;
    const delta = event.key === "ArrowRight" || event.key === "ArrowUp" ? step : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -step : 0;
    if (!delta) return;
    event.preventDefault();
    onChange(settleElapsed(elapsed + delta));
  };

  // The time passed, shaded on the face from the start mark round to the hand (a full ring past an hour).
  const c = size / 2;
  const r = size * 0.4;
  const at = (deg: number) => [c + r * Math.sin((deg * Math.PI) / 180), c - r * Math.cos((deg * Math.PI) / 180)] as const;
  const from = handAngle(0);
  const turn = Math.min(elapsed * 6, 359.9);
  const [x0, y0] = at(from);
  const [x1, y1] = at(from + turn);
  const shade = elapsed > 0 ? (
    <g aria-hidden="true">
      {elapsed >= 60 ? <circle cx={c} cy={c} r={r} fill="rgba(245,158,11,0.16)" /> : null}
      <path d={`M ${c} ${c} L ${x0} ${y0} A ${r} ${r} 0 ${turn > 180 ? 1 : 0} 1 ${x1} ${y1} Z`} fill="rgba(245,158,11,0.28)" />
      <line x1={c} y1={c} x2={x0} y2={y0} stroke="#16a34a" strokeWidth={3} strokeDasharray="5 4" />
    </g>
  ) : (
    <line x1={c} y1={c} x2={x0} y2={y0} stroke="#16a34a" strokeWidth={3} strokeDasharray="5 4" aria-hidden="true" />
  );

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={`Clock. Turn the minute hand on from the start time, ${fmtTime(startMin)}`}
      aria-valuemin={0}
      aria-valuemax={ELAPSED_MAX_MIN}
      aria-valuenow={elapsed}
      aria-valuetext={`${fmtTime(nowMin)}, ${elapsedWords(elapsed)} passed`}
      data-elapsed-clock={elapsed}
      className="relative mx-auto aspect-square w-full cursor-grab touch-none select-none rounded-full outline-none focus-visible:ring-4 focus-visible:ring-[rgba(214,184,108,0.55)] active:cursor-grabbing"
      style={{ maxWidth: size }}
      {...dial}
      onKeyDown={onKeyDown}
    >
      <ClockFace hour={Math.floor(nowMin / 60)} minute={nowMin % 60} size={size} underlay={shade} />
    </div>
  );
}
