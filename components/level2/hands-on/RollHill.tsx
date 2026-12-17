"use client";

import { useEffect, useRef, useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { rollPlan } from "@/lib/level2-hands-on";
import { speak } from "@/lib/speak";

const W = 1000;
const BASE = 236;
const PEAK = 170;
const LEFT = 70;
const RIGHT = W - 70;
const R = 30;
const ROLL_MS = 900;

/** A point on the hill for a number t of the way along the decade (0 to 10). */
const pointAt = (t: number) => ({ x: LEFT + ((RIGHT - LEFT) * t) / 10, y: BASE - PEAK * Math.sin((Math.PI * t) / 10) });

/**
 * Roll to the nearest ten: the decade is a hill with the two tens at the bottom and the 5 at the
 * top. The number is dropped (or tapped) onto the hill and rolls down to its nearest ten; a 5
 * sits on the top and rolls on to the next ten, which is the rule. Movement runs off a ref.
 */
export default function RollHill({ value, onReady }: { value: number; onReady?: (ready: boolean) => void }) {
  const { low, high, to } = rollPlan(value);
  const [stage, setStage] = useState<"waiting" | "rolling" | "rolled">("waiting");
  const ball = useRef<SVGGElement>(null);
  useEffect(() => onReady?.(stage === "rolled"), [stage, onReady]);

  useEffect(() => {
    if (stage !== "rolling") return;
    const from = value - low;
    const target = to - low;
    let frame = 0;
    let started = 0;
    const step = (now: number) => {
      started ||= now;
      // Ease in: slow off the top, faster as it rolls down.
      const k = Math.min(1, (now - started) / ROLL_MS);
      const t = from + (target - from) * k * k;
      const { x, y } = pointAt(t);
      ball.current?.setAttribute("transform", `translate(${x} ${y - R})`);
      if (k < 1) frame = requestAnimationFrame(step);
      else {
        setStage("rolled");
        void speak(`${value} rolls to ${to}`);
      }
    };
    // A short rest where it landed, so the child sees where it started.
    const pause = window.setTimeout(() => { frame = requestAnimationFrame(step); }, from === target ? 0 : 450);
    return () => { window.clearTimeout(pause); cancelAnimationFrame(frame); };
  }, [stage, value, low, to]);

  const outline = Array.from({ length: 51 }, (_, index) => pointAt(index / 5)).map(({ x, y }, index) => `${index ? "L" : "M"}${x} ${y}`).join(" ");
  const start = pointAt(value - low);
  const peak = pointAt(5);
  const toLow = value - low;
  return (
    <div className="flex flex-col gap-3">
      <div className="relative rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] p-3">
        {stage === "waiting" ? (
          <div className="absolute left-4 top-3 z-10 flex items-center gap-3">
            <DragPiece label={`${value}. Drag it onto the hill, or tap to drop it`} accepts={(id) => id === "hill"} onPlace={() => setStage("rolling")} className="grid h-[64px] w-[64px] place-items-center rounded-full border-[3px] border-[#c2410c] bg-[#fb923c] font-[family-name:var(--font-display)] text-[24px] font-black text-white shadow-md">
              {value}
            </DragPiece>
            <span className="rounded-full bg-white px-3 py-1 text-[15px] font-extrabold text-[#134e4a] shadow-sm">Drop {value} on the hill</span>
          </div>
        ) : null}
        <svg data-drop-target="hill" data-roll-hill viewBox={`0 -20 ${W} 300`} className="block h-[230px] w-full data-[drag-over]:drop-shadow-[0_0_10px_rgba(251,191,36,0.9)]" role="img" aria-label={`A hill from ${low} to ${high}, with ${low + 5} at the top`}>
          <path d={`${outline} L${RIGHT} ${BASE + 10} L${LEFT} ${BASE + 10} Z`} fill="#ccfbf1" />
          <path d={outline} fill="none" stroke="#0f766e" strokeWidth="5" strokeLinecap="round" />
          {Array.from({ length: 11 }, (_, t) => {
            const { x, y } = pointAt(t);
            const ten = t === 0 || t === 10;
            return (
              <g key={t}>
                <line x1={x} y1={y - 8} x2={x} y2={y + 8} stroke="#134e4a" strokeWidth={ten || t === 5 ? 4 : 2.5} />
                <text x={x} y={ten ? BASE + 38 : y + 30} textAnchor="middle" className="font-[family-name:var(--font-display)]" fontSize={ten ? 30 : 20} fontWeight={900} fill={ten ? "#0f766e" : "#3f5f59"}>{low + t}</text>
              </g>
            );
          })}
          <text x={peak.x} y={peak.y - 22} textAnchor="middle" fontSize={17} fontWeight={800} fill="#c2410c">top</text>
          {stage !== "waiting" ? (
            <g ref={ball} transform={`translate(${start.x} ${start.y - R})`}>
              <circle r={R} fill="#fb923c" stroke="#c2410c" strokeWidth={4} />
              <text y={9} textAnchor="middle" fontSize={24} fontWeight={900} fill="#fff" className="font-[family-name:var(--font-display)]">{value}</text>
            </g>
          ) : null}
        </svg>
      </div>
      <div aria-live="polite" className="flex flex-wrap items-center justify-center gap-x-3 rounded-xl bg-[#f0fbf8] px-4 py-2.5 text-center">
        <span className="font-[family-name:var(--font-display)] text-[22px] font-black text-[#0f2f2a]">
          {stage !== "rolled" ? `${low + 5} is the top: from ${low + 5} it rolls on to ${high}`
            : value === to ? `${value} is already a ten`
              : value === low + 5 ? `${value} is on the top, so it rolls on to ${high}`
                : `${value} rolls down to ${to}`}
        </span>
        {stage === "rolled" && value !== to && value !== low + 5 ? <span className="text-[17px] font-bold text-[#3f5f59]">· {high - value} {high - value === 1 ? "step" : "steps"} to {high}, {toLow} {toLow === 1 ? "step" : "steps"} back to {low}</span> : null}
      </div>
    </div>
  );
}
