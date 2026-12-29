"use client";

import type { CSSProperties, ReactNode } from "react";
import DragPiece from "@/components/drag/DragPiece";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { podiumClimbs } from "@/lib/measurelands-level1-hands-on";

/** The only step that takes a piece: the next empty one, so the order is built left to right. */
export const PODIUM_NEXT = "podium-next";

/**
 * Podium ordering: steps that rise from the first place to the last (or fall, when the order runs from big to small). The child drags each card onto
 * the next step (or taps the card to send it there). The card that uses this keeps its own marking,
 * so a finished podium is checked exactly as the old tap-in-order strip was.
 */
export function OrderPodium({ count, placed, ends, slim = false }: { count: number; placed: string[]; ends: [string, string]; slim?: boolean }) {
  const climbs = podiumClimbs(ends);
  if (slim) return <SlimPodium count={count} placed={placed} ends={ends} climbs={climbs} />;
  return <div className="rounded-[22px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,248,232,0.75)] px-4 pb-3 pt-2" data-order-podium={placed.length}>
    <div className="mb-1 flex justify-between text-xs font-black uppercase tracking-[0.14em] text-[#7c4a12]"><span>{ends[0]}</span><span>{ends[1]}</span></div>
    <div className="flex items-end justify-center gap-2">
      {Array.from({ length: count }, (_, step) => {
        const label = placed[step];
        const next = step === placed.length;
        return <div key={step} data-drop-target={next ? PODIUM_NEXT : undefined} data-podium-step={step}
          className={`flex min-w-0 flex-1 flex-col items-center justify-start gap-1 rounded-t-xl border-2 px-1 pt-2 text-center data-[drag-over]:ring-4 data-[drag-over]:ring-[#7c3aed]/40 ${label ? "border-[#b45309] bg-gradient-to-b from-[#fde68a] to-[#f59e0b]" : next ? "border-dashed border-[#7c3aed] bg-[#f5f3ff]" : "border-[#e7c98a] bg-gradient-to-b from-[#fef3c7] to-[#fde68a]"}`}
          style={{ height: 64 + (climbs ? step : count - 1 - step) * (count > 3 ? 12 : 20) }}>
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-sm font-black text-[#2c1c07] shadow">{step + 1}</span>
          {label ? <span className="max-w-full text-sm font-black leading-tight text-[#2c1c07] [overflow-wrap:anywhere]">{label}</span> : null}
        </div>;
      })}
    </div>
  </div>;
}

/** Levels 5-6: the same podium as plain rising steps with thin rules, for older children. */
function SlimPodium({ count, placed, ends, climbs }: { count: number; placed: string[]; ends: [string, string]; climbs: boolean }) {
  return <div className="rounded-xl border-2 border-[#d7dfd2] bg-white px-4 pb-3 pt-2" data-order-podium={placed.length}>
    <div className="mb-1 flex justify-between text-xs font-black uppercase tracking-[0.14em] text-[#496253]"><span>{ends[0]}</span><span>{ends[1]}</span></div>
    <div className="flex items-end justify-center gap-2 border-b-2 border-[#244531]/60">
      {Array.from({ length: count }, (_, step) => {
        const label = placed[step];
        const next = step === placed.length;
        return <div key={step} data-drop-target={next ? PODIUM_NEXT : undefined} data-podium-step={step}
          className={`flex min-w-0 flex-1 flex-col items-center justify-start gap-1 rounded-t-lg border-2 border-b-0 px-1 pt-1.5 text-center data-[drag-over]:bg-[#f2bc45]/20 ${label ? "border-[#244531] bg-[#e7f0e2]" : next ? "border-dashed border-[#c74f4b] bg-[#fff5ef]" : "border-[#d7dfd2] bg-[#f7f5ee]"}`}
          style={{ height: 52 + (climbs ? step : count - 1 - step) * 16 }}>
          <span className="text-xs font-black tabular-nums text-[#496253]">{step + 1}</span>
          {label ? <span className="max-w-full text-sm font-black leading-tight text-[#244531] [overflow-wrap:anywhere]">{label}</span> : null}
        </div>;
      })}
    </div>
  </div>;
}

/**
 * A card for an ordering task. Hands-on, it goes onto the podium: dragged onto the next step, or
 * tapped (Enter or Space too). Otherwise it is the plain tap-in-order button it always was.
 * Its read-aloud button sits beside a draggable card rather than in it, so hearing a card never moves it.
 */
export function OrderPiece({ handsOn, label, disabled, onPick, className, style, speak, children }: {
  handsOn: boolean;
  label: string;
  disabled: boolean;
  onPick: () => void;
  className?: string;
  style?: CSSProperties;
  speak: { text: string; className: string };
  children: ReactNode;
}) {
  const reader = <span className={`absolute z-10 ${speak.className}`}><OptionReadAloudButton text={speak.text} /></span>;
  if (!handsOn) return <button type="button" onClick={onPick} disabled={disabled} className={className} style={style}>{reader}{children}</button>;
  return <div className="relative">
    <DragPiece label={label} disabled={disabled} accepts={(target) => target === PODIUM_NEXT} onPlace={() => onPick()} className={`w-full ${className ?? ""}`} style={style}>{children}</DragPiece>
    {reader}
  </div>;
}
