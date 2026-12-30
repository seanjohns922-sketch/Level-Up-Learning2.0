"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import DragPiece from "@/components/drag/DragPiece";

export type ShareCard = { id: string; label: string; face: ReactNode };
type Mark = { at: number; label: string; word?: string };

const TARGET = "chance-share-line";

/**
 * A 0 to 1 chance line (Chance Hollow Levels 4-6). Cards wait in a tray and are dragged onto the
 * line; a placed card slides along it and settles on the nearest place `settle` gives. A tap (or
 * Enter) on a tray card puts it in the middle; then a tap on the line sends it there, or it is dragged
 * or moved with the arrow keys, so no child is stuck if dragging is hard. Only a card that lands on a new place re-renders.
 *
 * - `marks`: the labelled places under the line (0, 1/2, 1 with their chance words, or the choices).
 * - `ticks`: unlabelled places drawn as small ticks (twelfths, tenths).
 * - `step`: how far one arrow press moves a card; `settle` snaps any share to a place.
 * - `right`: cards that sit on their place light green and lock.
 * - `where`: how a placed card's place is read aloud (default: hundredths along the line).
 */
export default function ChanceShareLine({ cards, placed, onPlace, settle, step, marks, ticks, right, locked, where = (share) => `${Math.round(share * 100)} hundredths` }: {
  cards: ShareCard[];
  placed: Record<string, number>;
  onPlace: (id: string, share: number) => void;
  settle: (share: number) => number;
  step: number;
  marks: Mark[];
  ticks: number[];
  right?: (id: string) => boolean;
  locked: boolean;
  where?: (share: number) => string;
}) {
  const lineRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; pointer: number; frame: number; x: number } | null>(null);
  const [active, setActive] = useState<string | null>(null);
  // The card last touched: a tap on the line sends it there, so moving a card never needs a drag.
  const [chosen, setChosen] = useState<string | null>(null);
  const tray = cards.filter((card) => placed[card.id] === undefined);

  const shareAt = (clientX: number) => {
    const box = lineRef.current?.getBoundingClientRect();
    if (!box?.width) return 0.5;
    return Math.max(0, Math.min(1, (clientX - box.left) / box.width));
  };
  const put = (id: string, share: number) => {
    const next = settle(share);
    if (placed[id] !== next) onPlace(id, next);
  };
  const isLocked = (id: string) => locked || !!right?.(id);

  const onChipDown = (id: string) => (event: PointerEvent<HTMLButtonElement>) => {
    if (isLocked(id) || drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id, pointer: event.pointerId, frame: 0, x: event.clientX };
    setActive(id);
    setChosen(id);
  };
  const onChipMove = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    current.x = event.clientX;
    if (current.frame) return;
    current.frame = requestAnimationFrame(() => {
      current.frame = 0;
      put(current.id, shareAt(current.x));
    });
  };
  const onChipEnd = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    cancelAnimationFrame(current.frame);
    put(current.id, shareAt(current.x));
    drag.current = null;
    setActive(null);
  };
  const onChipKey = (id: string) => (event: KeyboardEvent<HTMLButtonElement>) => {
    if (isLocked(id)) return;
    const delta = event.key === "ArrowRight" || event.key === "ArrowUp" ? step : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -step : 0;
    if (!delta) return;
    event.preventDefault();
    put(id, Math.max(0, Math.min(1, (placed[id] ?? 0.5) + delta)));
  };

  // Cards on the same place stack upward so both stay readable.
  const level = (id: string) => cards.filter((card) => card.id !== id && placed[card.id] !== undefined && Math.abs(placed[card.id] - placed[id]) < 0.08 && cards.indexOf(card) < cards.findIndex((c) => c.id === id)).length;
  const rows = Math.max(0, ...cards.map((card) => (placed[card.id] === undefined ? 0 : level(card.id) + 1)));

  return (
    <div className="space-y-3" data-chance-share-line>
      <div className="relative px-6 sm:px-8">
        <div className="relative" style={{ height: 12 + rows * 58 }}>
          {cards.filter((card) => placed[card.id] !== undefined).map((card) => {
            const ok = !!right?.(card.id);
            return (
              <button key={card.id} type="button" disabled={locked} aria-label={`${card.label}, at ${where(placed[card.id])}. Arrow keys move it.`}
                data-chance-chip={card.id} data-chance-chip-right={ok ? "" : undefined}
                onPointerDown={onChipDown(card.id)} onPointerMove={onChipMove} onPointerUp={onChipEnd} onPointerCancel={onChipEnd} onKeyDown={onChipKey(card.id)}
                className={`absolute flex -translate-x-1/2 touch-none select-none flex-col items-center ${ok ? "cursor-default" : "cursor-grab"} ${active === card.id ? "z-20" : "z-10"}`}
                style={{ left: `${placed[card.id] * 100}%`, bottom: level(card.id) * 58 }}>
                <span className={`rounded-xl border-[3px] bg-white px-2.5 py-1 shadow-[0_6px_14px_rgba(60,42,90,0.16)] ${ok ? "border-emerald-500" : active === card.id ? "border-[#7c3aed] ring-4 ring-[#7c3aed]/25" : "border-[#b9a4e0]"}`}>{card.face}</span>
                <span className={`h-4 w-[3px] ${ok ? "bg-emerald-500" : "bg-[#7c3aed]"}`} />
              </button>
            );
          })}
        </div>
        {/* A tall strip around the line takes drops and taps, so a finger need not hit the line itself. */}
        <div ref={lineRef} data-drop-target={TARGET} role="presentation" data-chance-line-strip
          onClick={(event) => { const id = chosen && placed[chosen] !== undefined && !isLocked(chosen) ? chosen : cards.find((c) => placed[c.id] !== undefined && !isLocked(c.id))?.id; if (id) put(id, shareAt(event.clientX)); }}
          className="group relative cursor-pointer py-3">
          <div className="relative h-4 rounded-full bg-[linear-gradient(90deg,#dc2626,#f59e0b_40%,#84cc16_70%,#16a34a)] group-data-[drag-over]:shadow-[0_0_0_6px_rgba(124,58,237,0.22)]">
          {ticks.map((at) => <span key={`t${at}`} className="absolute top-1/2 h-6 w-[2px] -translate-x-1/2 -translate-y-1/2 bg-[#2b1d4a]/45" style={{ left: `${at * 100}%` }} />)}
          {marks.map((mark) => <span key={`m${mark.at}`} className="absolute top-1/2 h-8 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded bg-[#2b1d4a]" style={{ left: `${mark.at * 100}%` }} />)}
          </div>
        </div>
        <div className="relative -mt-2 h-12">
          {marks.map((mark, i) => (
            <span key={`l${mark.at}`} className="absolute flex -translate-x-1/2 flex-col items-center leading-tight" style={{ left: `${mark.at * 100}%`, top: marks.length > 3 && i % 2 ? 22 : 6 }}>
              <span className="text-base font-black text-[#2b1d4a]">{mark.label}</span>
              {mark.word ? <span className="text-[12px] font-black uppercase tracking-[0.1em] text-[#6b5a92]">{mark.word}</span> : null}
            </span>
          ))}
        </div>
      </div>
      {tray.length ? (
        <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-[#d6c8ef] bg-white/70 p-2.5" data-chance-share-tray>
          <span className="hidden text-[11px] font-black uppercase tracking-[0.14em] text-[#7c6aa6] sm:block">Drag onto the line</span>
          {tray.map((card) => (
            <DragPiece key={card.id} label={`Put ${card.label} on the chance line`} disabled={locked} accepts={(target) => target === TARGET}
              onPlace={(target, at) => { setChosen(card.id); put(card.id, target && at ? shareAt(at.x) : 0.5); }}
              className="min-h-[56px] rounded-xl border-[3px] border-[#d6c8ef] bg-white px-3 py-1.5 shadow-[0_6px_14px_rgba(60,42,90,0.14)]">
              {card.face}
            </DragPiece>
          ))}
        </div>
      ) : null}
    </div>
  );
}
