"use client";

import { Check, Flag } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { tapLineTicks } from "@/lib/number-line-scale";

const fmt = (n: number) => n.toLocaleString();

export default function NumberLineTap({
  min,
  max,
  target,
  onComplete,
  onAttempt,
  onWrong,
  quiz = false,
}: {
  min: number;
  max: number;
  target: number;
  onComplete: () => void;
  onAttempt?: (value: number) => void;
  onWrong?: (studentAnswer?: string | number | null, correctAnswer?: string | null) => void;
  /**
   * Weekly quiz: the tap is only an answer, marked when the quiz is. The marker stays neutral, shows no
   * number and says nothing, and can be moved, so a child cannot tap about until it says "Correct".
   */
  quiz?: boolean;
}) {
  const [value, setValue] = useState<number | null>(null);
  const [correct, setCorrect] = useState(false);
  const lineRef = useRef<HTMLDivElement>(null);

  const range = max - min || 1;

  const { ticks, minorTicks } = useMemo(() => tapLineTicks(min, max), [min, max]);

  /** Where a tap or a dropped flag lands, snapped to the nearest whole number (with a little give near the target). */
  function placeAt(clientX: number, pointerType: string) {
    const line = lineRef.current;
    if (correct || !line) return;
    const rect = line.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const raw = min + pct * range;
    const snapped = Math.round(raw);
    const clamped = Math.max(min, Math.min(max, snapped));
    const hitRadiusPx = pointerType === "touch" ? 24 : pointerType === "pen" ? 20 : 16;
    const pixelTolerance = Math.ceil((range / Math.max(1, rect.width)) * hitRadiusPx);
    const hitTolerance = Math.max(1, Math.min(Math.ceil(range * 0.025), pixelTolerance));
    const acceptedValue = Math.abs(clamped - target) <= hitTolerance ? target : clamped;
    setValue(acceptedValue);
    onAttempt?.(acceptedValue);
    if (quiz) return;
    if (acceptedValue === target) {
      setCorrect(true);
      setTimeout(() => onComplete(), 600);
    } else {
      onWrong?.(acceptedValue, String(target));
    }
  }

  const markerPct = value === null ? null : ((value - min) / range) * 100;

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        {correct ? null : (
          <DragPiece
            label={`Flag for ${target}. Drag it onto the number line`}
            accepts={(id) => id === "number-line"}
            onPlace={(id, at) => { if (id && at) placeAt(at.x, "touch"); }}
            className="flex items-center gap-1.5 rounded-xl border-2 border-b-[5px] border-amber-400 bg-amber-50 px-3 py-2 text-xl font-black text-amber-900"
          >
            <Flag aria-hidden className="h-6 w-6 fill-amber-400 text-amber-700" />{target}
          </DragPiece>
        )}
        <span className="text-base font-bold text-muted-foreground">
          Drag the flag to where <span className="text-foreground">{target}</span> belongs, or tap the line.
        </span>
      </div>

      <div
        className="relative select-none rounded-lg border border-border bg-muted/30 px-6"
        style={{ height: 100 }}
      >
        {/* Base line */}
        <div
          className="absolute left-6 right-6 bg-primary/70 rounded-full"
          style={{ top: 36, height: 3 }}
        />
        {/* End caps */}
        <div
          className="absolute bg-primary/70 rounded-full"
          style={{ left: 24, top: 20, width: 3, height: 36 }}
        />
        <div
          className="absolute bg-primary/70 rounded-full"
          style={{ right: 24, top: 20, width: 3, height: 36 }}
        />

        {/* Inner container for ticks & markers, inset to match line */}
        <div
          ref={lineRef}
          data-drop-target="number-line"
          className="absolute left-6 right-6 top-0 bottom-0 cursor-pointer touch-none rounded-lg data-[drag-over]:bg-amber-100/60"
          onPointerDown={(e) => placeAt(e.clientX, e.pointerType)}
        >
          {/* Minor ticks */}
          {minorTicks.map((t) => {
            const pct = ((t - min) / range) * 100;
            return (
              <div
                key={`m-${t}`}
                className="absolute pointer-events-none"
                style={{ left: `${pct}%`, transform: "translateX(-50%)", top: 24 }}
              >
                <div
                  className="mx-auto bg-primary/30 rounded-full"
                  style={{ width: 2, height: 24 }}
                />
              </div>
            );
          })}

          {/* Major ticks */}
          {ticks.map((t) => {
            const pct = ((t - min) / range) * 100;
            return (
              <div
                key={t}
                className="absolute text-center pointer-events-none"
                style={{ left: `${pct}%`, transform: "translateX(-50%)", top: 16 }}
              >
                <div
                  className="mx-auto bg-primary/60 rounded-full"
                  style={{ width: 3, height: 40 }}
                />
                <div className="mt-1.5 text-sm font-bold text-foreground whitespace-nowrap">
                  {fmt(t)}
                </div>
              </div>
            );
          })}

          {/* Placed marker */}
          {markerPct !== null && (
            <div
              className="absolute flex flex-col items-center pointer-events-none"
              style={{ left: `${markerPct}%`, transform: "translateX(-50%)", top: 22 }}
            >
              <div
                className={[
                  "w-5 h-5 rounded-full border-2 shadow-lg transition-colors",
                  quiz
                    ? "bg-amber-500 border-white"
                    : correct
                    ? "bg-primary border-primary-foreground"
                    : value === target
                      ? "bg-primary border-primary-foreground"
                      : "bg-destructive border-destructive-foreground",
                ].join(" ")}
              />
              {quiz ? null : (
                <span
                  className={[
                    "mt-0.5 text-xs font-bold",
                    correct ? "text-primary" : "text-foreground",
                  ].join(" ")}
                >
                  {value !== null ? fmt(value) : value}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Feedback */}
      {!quiz && value !== null && !correct && value !== target && (
        <div className="mt-2 text-sm text-destructive font-bold text-center">
          Not quite — try again!
        </div>
      )}
      {correct && (
        <div className="mt-2 text-sm text-primary font-bold text-center">
          <Check className="inline-block h-4 w-4 align-[-3px]" /> Correct!
        </div>
      )}
    </div>
  );
}
