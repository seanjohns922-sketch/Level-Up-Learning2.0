"use client";

import { useState } from "react";
import { RotateCcw, Volume2 } from "lucide-react";
import GroundObjectToken from "@/components/ground/GroundObjectToken";
import { numberWord } from "@/lib/ground-hands-on";
import { speak } from "@/lib/speak";

/**
 * Touch to count: each object can be touched once. It lights up, takes the next number and the
 * count is said aloud, so the child counts one-to-one before choosing the numeral.
 */
export function useTouchCount() {
  const [order, setOrder] = useState<number[]>([]);
  return {
    count: order.length,
    tagOf: (index: number) => order.indexOf(index) + 1,
    touch(index: number) {
      if (order.includes(index)) return;
      setOrder([...order, index]);
      void speak(String(order.length + 1));
    },
    reset: () => setOrder([]),
  };
}

export type TouchCounter = ReturnType<typeof useTouchCount>;

export function TouchCountToken({ objectType, index, counter, size = "md" }: { objectType: string; index: number; counter: TouchCounter; size?: "sm" | "md" | "lg" }) {
  const tag = counter.tagOf(index);
  return (
    <button
      type="button"
      data-touch-count={tag ? "counted" : "ready"}
      aria-label={tag ? `Counted ${tag}` : "Touch to count"}
      onClick={() => counter.touch(index)}
      className={`relative inline-grid place-items-center rounded-full p-1 transition active:scale-95 ${tag ? "bg-amber-100 shadow-[0_0_0_5px_#fde68a]" : "hover:bg-teal-50"}`}
    >
      <GroundObjectToken objectType={objectType} size={size} />
      {tag ? <span className="absolute -bottom-2 left-1/2 min-w-7 -translate-x-1/2 rounded-full bg-[#0f766e] px-2 text-center text-base font-black leading-6 text-white">{tag}</span> : null}
    </button>
  );
}

/** The last number said, with a replay and a way to count again. */
export function TouchCountChip({ counter }: { counter: TouchCounter }) {
  if (!counter.count) return null;
  return (
    <div className="flex items-center gap-1 rounded-full border-2 border-amber-200 bg-white py-1 pl-2 pr-1 text-lg font-extrabold text-amber-800">
      <button type="button" aria-label={`Say ${counter.count} again`} onClick={() => void speak(String(counter.count))} className="inline-flex items-center gap-1.5 px-1">
        <Volume2 className="h-5 w-5" aria-hidden />“{numberWord(counter.count)}”
      </button>
      <button type="button" aria-label="Count again" onClick={counter.reset} className="grid h-8 w-8 place-items-center rounded-full text-amber-700 hover:bg-amber-50">
        <RotateCcw className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
