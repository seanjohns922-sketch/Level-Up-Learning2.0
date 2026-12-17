"use client";

import { Flag } from "lucide-react";
import DragPiece from "@/components/drag/DragPiece";
import NumbotArtwork from "@/components/legends/NumbotArtwork";
import { speak } from "@/lib/speak";

const STONE = 62;
const GAP = 10;
const centre = (index: number) => index * (STONE + GAP) + STONE / 2;

/**
 * Hop along the track: Numbot is dragged one stone at a time (or the next stone is tapped). Each hop
 * draws an arc and the hop count is said aloud, so a move of 3 is three counted hops.
 */
export default function HopTrack({ stones, startIndex, position, flagIndex = null, forward = 1, onHop }: {
  /** The number on each stone; null shows a "?" stone. */
  stones: Array<number | null>;
  startIndex: number;
  position: number;
  /** Marks the stone to stop on when the question gives no number to move by. */
  flagIndex?: number | null;
  /** Which way a plain tap on Numbot hops. */
  forward?: 1 | -1;
  onHop: (index: number) => void;
}) {
  const hops = Math.abs(position - startIndex);
  const step = position >= startIndex ? 1 : -1;
  const width = stones.length * (STONE + GAP) - GAP;
  function hop(index: number) {
    if (index < 0 || index >= stones.length || Math.abs(index - position) !== 1) return;
    onHop(index);
    const count = Math.abs(index - startIndex);
    if (count) void speak(String(count));
  }
  return (
    <div className="overflow-x-auto pb-1">
      <div className="relative mx-auto" style={{ width, height: 200 }}>
        <svg aria-hidden className="absolute left-0 top-0" width={width} height={150}>
          {Array.from({ length: hops }, (_, k) => {
            const from = centre(startIndex + k * step);
            const to = centre(startIndex + (k + 1) * step);
            const mid = (from + to) / 2;
            return (
              <g key={k}>
                <path d={`M${from} 146 Q${mid} 10 ${to} 146`} fill="none" stroke="#0f9f8f" strokeWidth="5" strokeLinecap="round" />
                <circle cx={mid} cy={60} r={16} fill="#0f766e" />
                <text x={mid} y={67} textAnchor="middle" fontWeight={900} fontSize={20} fill="#fff">{k + 1}</text>
              </g>
            );
          })}
        </svg>
        <div className="absolute transition-[left] duration-300 ease-out motion-reduce:transition-none" style={{ left: centre(position) - 34, top: 78 }}>
          <DragPiece
            label="Numbot. Drag him one stone, or tap to hop."
            accepts={(target) => target === `stone-${position - 1}` || target === `stone-${position + 1}`}
            onPlace={(target) => hop(target ? Number(target.slice(6)) : position + forward)}
            className="grid h-[68px] w-[68px] place-items-center rounded-full"
          >
            <NumbotArtwork className="h-16 w-16" />
          </DragPiece>
        </div>
        {stones.map((value, index) => {
          const near = Math.abs(index - position) === 1;
          const visited = index !== position && (index - startIndex) * step > 0 && (index - startIndex) * step <= hops;
          return (
            <button
              key={index}
              type="button"
              data-drop-target={`stone-${index}`}
              data-hop-stone={value ?? "?"}
              aria-label={value === null ? "Unknown stone" : `Stone ${value}`}
              disabled={!near}
              onClick={() => hop(index)}
              className={`absolute grid place-items-center rounded-[50%] border-[3px] text-2xl font-black text-[#134e4a] shadow-[0_5px_0_#99f6e4] data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 disabled:cursor-default ${
                index === position ? "border-[#0f766e] bg-[#99f6e4]" : index === startIndex ? "border-[#0f766e] bg-white" : visited ? "border-[#5eead4] bg-[#ccfbf1]" : value === null ? "border-dashed border-[#f97316] bg-[#fff7ed]" : "border-[#99f6e4] bg-white"
              }`}
              style={{ left: index * (STONE + GAP), top: 144, width: STONE, height: 52 }}
            >
              {value ?? "?"}
              {index === flagIndex ? <Flag aria-hidden className="absolute -right-1 -top-4 h-6 w-6 fill-amber-400 text-amber-700" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
