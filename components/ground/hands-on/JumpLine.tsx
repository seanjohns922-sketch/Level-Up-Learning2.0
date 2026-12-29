"use client";

import DragPiece from "@/components/drag/DragPiece";
import NumbotArtwork from "@/components/legends/NumbotArtwork";
import { speak } from "@/lib/speak";

/**
 * Jump along a number line: Numbot is dragged from where he stands onto a mark (or the mark is
 * tapped). Every jump so far is drawn as an arc, and the number he lands on is said aloud, so a
 * count by 5s is a row of equal jumps. Ground's hop track, grown to longer lines and bigger jumps.
 */
export default function JumpLine({ lo, hi, path, labels, canLand, onLand, tick = 1, level = 1, assessmentMode = false }: {
  lo: number;
  hi: number;
  /** Where Numbot started, then every mark he has landed on; the last one is where he stands. */
  path: number[];
  /** Numbers printed under the line. Marks he has landed on are always labelled. */
  labels: number[];
  /** The marks he may land on from where he stands. */
  canLand: (value: number) => boolean;
  onLand: (value: number) => void;
  /** The gap between marks drawn on the line. */
  tick?: number;
  level?: number;
  /** A weekly quiz: a mark he lands on is neither labelled nor said aloud, so the number is the child's to find. */
  assessmentMode?: boolean;
}) {
  const position = path[path.length - 1]!;
  const span = Math.max(1, hi - lo);
  const x = (value: number) => ((value - lo) / span) * 100;
  const marks = Array.from({ length: Math.floor(span / tick) + 1 }, (_, index) => lo + index * tick);
  const shown = new Set(assessmentMode ? labels : [...labels, ...path]);
  // Marks sit this far apart on the line, so each one is a strip a finger can land in.
  const strip = 100 / (marks.length - 1 || 1);

  function land(value: number) {
    if (!canLand(value) || value === position) return;
    onLand(value);
    if (!assessmentMode) void speak(String(value));
  }

  return (
    <div className="relative mx-auto h-[210px] w-full max-w-[980px] select-none px-8">
      <div className="relative h-full">
        <svg aria-hidden className="absolute inset-x-0 top-0 h-[150px] w-full overflow-visible" viewBox="0 0 100 150" preserveAspectRatio="none">
          {path.slice(1).map((to, index) => {
            const from = path[index]!;
            const rise = Math.min(120, 40 + Math.abs(x(to) - x(from)) * 3);
            return <path key={index} d={`M${x(from)} 132 Q${(x(from) + x(to)) / 2} ${132 - rise} ${x(to)} 132`} fill="none" stroke="#0f9f8f" strokeWidth="4" strokeDasharray="10 7" strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        <div className="absolute inset-x-0 top-[130px] h-[5px] rounded-full bg-[#134e4a]" />
        {marks.map((value) => {
          const major = value % 10 === 0 || value === lo || value === hi;
          const landable = value !== position && canLand(value);
          const label = shown.has(value);
          return (
            <button
              key={value}
              type="button"
              tabIndex={landable ? 0 : -1}
              disabled={!landable}
              data-drop-target={landable ? `mark-${value}` : undefined}
              data-jump-mark={value}
              aria-label={`Land on ${label ? value : "this mark"}`}
              onClick={() => land(value)}
              className="group absolute top-[96px] flex h-[104px] -translate-x-1/2 flex-col items-center disabled:cursor-default"
              style={{ left: `${x(value)}%`, width: `max(22px, ${strip}%)` }}
            >
              <span className={`mt-[22px] w-[3px] rounded-full bg-[#134e4a] ${major ? "h-[30px]" : "mt-[28px] h-[18px]"}`} />
              <span className="absolute top-[22px] hidden h-9 w-9 rounded-full border-[3px] border-dashed border-[#f97316] bg-[#fff7ed]/70 group-data-[drag-over]:block" />
              <span className={`mt-1 font-[family-name:var(--font-display)] text-[22px] font-black leading-none ${value === path[0] ? "text-[#0f766e]" : "text-[#134e4a]"} ${label ? "" : "invisible"}`}>{value}</span>
            </button>
          );
        })}
        {path.slice(0, -1).map((value, index) => (
          <span key={index} aria-hidden className="absolute top-[113px] h-9 w-9 -translate-x-1/2 rounded-full border-[3px] border-[#0f766e] bg-[#ccfbf1]" style={{ left: `${x(value)}%` }} />
        ))}
        <div className="absolute top-[38px] -translate-x-1/2 transition-[left] duration-300 ease-out motion-reduce:transition-none" style={{ left: `${x(position)}%` }}>
          <DragPiece
            label={`Numbot, on ${position}. Drag him to where he lands, or tap a mark.`}
            accepts={(target) => target.startsWith("mark-")}
            onPlace={(target) => { if (target) land(Number(target.slice(5))); }}
            className="grid h-[76px] w-[76px] place-items-center rounded-full"
          >
            <NumbotArtwork level={level} className="h-[72px] w-[72px]" />
          </DragPiece>
        </div>
      </div>
    </div>
  );
}
