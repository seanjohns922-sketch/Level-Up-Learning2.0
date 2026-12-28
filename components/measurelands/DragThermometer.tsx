"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { MeasurelandsThermometer, THERMO_BOT_Y, THERMO_TOP_Y } from "@/components/measurelands/MeasurelandsThermometer";

/**
 * A thermometer the child sets: drag the orange grip on the liquid's top (it clicks onto each
 * degree), tap the tube to send it there, or use the arrow keys (Shift for 5 degrees). Moves are
 * painted once a frame, so old iPads keep up. The whole thermometer, bulb included, always fits:
 * it narrows to `maxHeight` rather than running off the screen.
 */
export function DragThermometer({ value, min, max, onChange, marker, size = 150, maxHeight, label }: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  marker?: { value: number; label: string };
  size?: number;
  maxHeight?: string;
  /** What the slider is for, read by screen readers ("Noon temperature"). */
  label: string;
}) {
  const drag = useRef<{ id: number; frame: number; next: number } | null>(null);
  const valueAt = (event: PointerEvent<HTMLDivElement>) => {
    const svg = event.currentTarget.querySelector("svg");
    const box = svg?.getBoundingClientRect();
    if (!box || !box.height) return value;
    const units = ((event.clientY - box.top) / box.height) * 320;
    const raw = min + ((THERMO_BOT_Y - units) / (THERMO_BOT_Y - THERMO_TOP_Y)) * (max - min);
    return Math.max(min, Math.min(max, Math.round(raw)));
  };
  const push = (next: number) => {
    const d = drag.current;
    if (!d) return;
    d.next = next;
    if (!d.frame) d.frame = requestAnimationFrame(() => { d.frame = 0; onChange(d.next); });
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, frame: 0, next: value };
    push(valueAt(event));
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => { if (drag.current?.id === event.pointerId) push(valueAt(event)); };
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    if (d.frame) { cancelAnimationFrame(d.frame); onChange(d.next); }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 5 : 1;
    const delta = event.key === "ArrowUp" || event.key === "ArrowRight" ? step : event.key === "ArrowDown" || event.key === "ArrowLeft" ? -step : 0;
    if (!delta) return;
    event.preventDefault();
    onChange(Math.max(min, Math.min(max, value + delta)));
  };
  const words = `${value < 0 ? "minus " : ""}${Math.abs(value)} degrees`;
  return (
    <div role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={words}
      data-drag-thermometer={value}
      className="mx-auto cursor-ns-resize touch-none select-none rounded-xl outline-none focus-visible:ring-4 focus-visible:ring-[rgba(214,184,108,0.55)]"
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onKeyDown={onKeyDown}>
      <MeasurelandsThermometer value={value} min={min} max={max} size={size} maxHeight={maxHeight} marker={marker} grip />
    </div>
  );
}
