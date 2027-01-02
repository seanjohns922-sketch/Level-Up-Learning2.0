"use client";

import DragPiece from "@/components/drag/DragPiece";

export type CounterPart = "a" | "b";

const PART_STYLE: Record<CounterPart, { counter: string; pile: string; label: string; text: string }> = {
  a: { counter: "border-[#0f766e] bg-[radial-gradient(circle_at_35%_30%,#5eead4,#0d9488)]", pile: "border-[#99f6e4] bg-[#f0fdfa]", label: "text-[#0f766e]", text: "text-[#0d9488]" },
  b: { counter: "border-[#c2410c] bg-[radial-gradient(circle_at_35%_30%,#fdba74,#ea580c)]", pile: "border-[#fed7aa] bg-[#fff7ed]", label: "text-[#c2410c]", text: "text-[#ea580c]" },
};

export function Counter({ part, size }: { part: CounterPart; size: number }) {
  return <span aria-hidden className={`block rounded-full border-[3px] shadow-[inset_0_-4px_0_rgba(0,0,0,0.18)] ${PART_STYLE[part].counter}`} style={{ width: size, height: size }} />;
}

/**
 * Real counters dragged from a pile into a ten-frame (two frames for teen numbers). A tap on the
 * pile drops a counter in the next space; a tap on a placed counter takes it back off.
 * Split builds use two colours, one for each part, and say "6 and 3 make 9" as they grow.
 */
export default function TenFrameBuilder({ cells, parts, capacity, max, showTotal = true, onAdd, onRemove }: {
  /** The colour of each placed counter, in the order the spaces fill. */
  cells: CounterPart[];
  parts: CounterPart[];
  capacity: 10 | 20;
  /** No more counters go in once this many are placed. */
  max: number;
  /** Shows the total ("6 and 3 make 9"). Off when the child is to say the total. */
  showTotal?: boolean;
  onAdd: (part: CounterPart) => void;
  onRemove: (index: number) => void;
}) {
  const full = cells.length >= max;
  const split = parts.length === 2;
  const counts = parts.map((part) => cells.filter((cell) => cell === part).length);
  const frames = capacity === 20 ? [0, 10] : [0];
  const cell = capacity === 20 ? 58 : 70;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-stretch justify-center gap-4">
        <div className="flex w-full flex-row gap-3 sm:w-[220px] sm:flex-col">
          {parts.map((part, index) => (
            <div key={part} className={`flex flex-1 flex-col gap-2 rounded-2xl border-2 p-3 ${PART_STYLE[part].pile}`}>
              <div className={`text-sm font-extrabold uppercase tracking-[0.12em] ${PART_STYLE[part].label}`}>{split ? `Part ${index + 1}` : "Counters"}</div>
              <DragPiece
                label={`Drag a ${part === "a" ? "green" : "orange"} counter into the frame`}
                disabled={full}
                accepts={(target) => target.startsWith("frame-")}
                onPlace={() => onAdd(part)}
                className="flex min-h-16 items-center justify-center rounded-xl disabled:opacity-40"
              >
                <span className="relative block h-14 w-24" aria-hidden>
                  <span className="absolute left-0 top-2"><Counter part={part} size={44} /></span>
                  <span className="absolute left-6 top-0"><Counter part={part} size={44} /></span>
                  <span className="absolute left-12 top-3"><Counter part={part} size={44} /></span>
                </span>
              </DragPiece>
            </div>
          ))}
        </div>
        <div className="flex flex-col items-center gap-3">
          {frames.map((start) => (
            <div key={start} data-drop-target={`frame-${start / 10}`} data-ten-frame className="grid grid-cols-5 gap-2 rounded-2xl bg-[#0f766e] p-2.5 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300">
              {Array.from({ length: 10 }, (_, offset) => {
                const index = start + offset;
                const part = cells[index];
                const next = index === cells.length && !full;
                return (
                  <div key={index} style={{ width: cell, height: cell }} className={`grid place-items-center rounded-xl ${next ? "border-[3px] border-dashed border-[#f97316] bg-[#fff7ed]" : "bg-white"}`}>
                    {part ? (
                      <button type="button" aria-label="Take this counter off" onClick={() => onRemove(index)} className="grid h-full w-full place-items-center">
                        <Counter part={part} size={cell - 16} />
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {/* One kind of counter with no total (Level 2's friendly ten writes its own sum) leaves no empty box. */}
      {split || showTotal ? <div aria-live="polite" className="flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-[#f0fbf8] px-4 py-2 font-[family-name:var(--font-display)] text-[28px] font-black text-[#0f2f2a]">
        {split
          ? <span><span className={PART_STYLE.a.text}>{counts[0]}</span> and <span className={PART_STYLE.b.text}>{counts[1]}</span>{showTotal ? ` make ${cells.length}` : null}</span>
          : <span>{cells.length}</span>}
      </div> : null}
    </div>
  );
}
