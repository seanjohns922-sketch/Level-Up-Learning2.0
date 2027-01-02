"use client";

import { useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import DragPiece from "@/components/drag/DragPiece";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";

export type HoopItem = { id: string; label: string };
export type Hoop = { id: string; label: string; color: string; icon?: ReactNode };
export type HoopStatus = "correct" | "wrong";

const HOOP_PREFIX = "hoop-";

// Kept in lib so cards (and their marking tests) share it without the component; re-exported here as before.
export { movePlacement } from "@/lib/sort-placement";

/**
 * Drag into the groups: cards wait in a tray and are dragged into labelled hoops. A tap (or Enter)
 * picks a card up, then a tap on a hoop drops it there, so no child is stuck if dragging is hard.
 * A card already in a hoop goes back to the tray when tapped, unless a card is held: then the tap drops
 * the held card in that hoop. The tray disappears once it is empty.
 * Marking stays with the card that uses this: it decides when to check and what a mistake means.
 */
export default function SortHoops<T extends HoopItem>({ items, hoops, placement, onPlace, renderItem, statusOf, locked = false, trayLabel = "To sort", slim = false, compact = false, showCounts = true }: {
  items: T[];
  hoops: Hoop[];
  placement: Record<string, string>;
  onPlace: (itemId: string, hoopId: string | null) => void;
  renderItem: (item: T, inHoop?: boolean) => ReactNode;
  statusOf?: (item: T) => HoopStatus | null;
  locked?: boolean;
  trayLabel?: string;
  /** Levels 5-6: slim word cards in plain labelled columns, for older children. */
  slim?: boolean;
  /**
   * A card already in a hoop lies flat (picture beside its name), so a full hoop stays short enough
   * for the page to fit (Statistica Level 2, L2-ST-J01). renderItem is told when the card is in a hoop.
   */
  compact?: boolean;
  /** Each hoop shows how many cards it holds. A weekly quiz turns this off: counting the groups is the child's job. */
  showCounts?: boolean;
}) {
  const [held, setHeld] = useState<string | null>(null);
  const tray = items.filter((item) => !placement[item.id]);
  const holding = held !== null && !locked && tray.some((item) => item.id === held);

  const drop = (itemId: string, target: string | null) => {
    if (locked) return;
    if (target === null) return setHeld((current) => (current === itemId ? null : itemId));
    setHeld(null);
    onPlace(itemId, target.slice(HOOP_PREFIX.length));
  };
  const tapHoop = (hoopId: string) => {
    if (!holding) return;
    setHeld(null);
    onPlace(held!, hoopId);
  };

  const card = (item: T, inHoop: boolean) => {
    const status = statusOf?.(item) ?? null;
    const ring = status === "correct" ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-400"
      : status === "wrong" ? "border-red-500 bg-red-50 ring-2 ring-red-400"
        : held === item.id ? "border-[#7c3aed] bg-[#f5f3ff] ring-4 ring-[#7c3aed]/25"
          : "border-[#e7dcc4] bg-white";
    const look = slim
      ? `flex min-h-[44px] items-center rounded-lg border-2 py-1.5 pl-3 pr-8 text-left shadow-sm ${inHoop ? "w-full justify-start" : "justify-center"} ${ring}`
      : compact && inHoop
      ? `flex min-h-[64px] items-center gap-2 rounded-2xl border-[3px] py-1.5 pl-2 pr-7 text-left shadow-[0_4px_10px_rgba(60,42,20,0.1)] ${ring}`
      : `flex min-h-[92px] w-[112px] flex-col items-center justify-center gap-1 rounded-2xl border-[3px] px-1.5 py-2 text-center shadow-[0_6px_14px_rgba(60,42,20,0.12)] ${ring}`;
    return <div key={item.id} className="relative" data-hoop-card={item.id} data-hoop-status={status ?? undefined}>
      {inHoop
        ? <button type="button" disabled={locked} aria-label={`Take ${item.label} out`} onClick={(event) => {
            event.stopPropagation();
            // While a card is held, a tap on a card already in a hoop drops the held card in that hoop.
            if (holding) tapHoop(placement[item.id]!);
            else onPlace(item.id, null);
          }} className={look}>{renderItem(item, true)}</button>
        : <DragPiece label={`Sort ${item.label}`} disabled={locked} accepts={(target) => target.startsWith(HOOP_PREFIX)} onPlace={(target) => drop(item.id, target)} className={look}>{renderItem(item)}</DragPiece>}
      {status ? <span className={`absolute -right-2 -top-2 z-10 grid h-8 w-8 place-items-center rounded-full text-white shadow ${status === "correct" ? "bg-emerald-500" : "bg-red-500"}`} aria-label={status === "correct" ? "Right group" : "Wrong group"}>
        {status === "correct" ? <Check className="h-5 w-5" strokeWidth={3} /> : <X className="h-5 w-5" strokeWidth={3} />}
      </span> : <OptionReadAloudButton text={item.label} className={slim ? "absolute right-1 top-1/2 z-10 -translate-y-1/2 scale-75" : "absolute -right-1 -top-1 z-10 origin-top-right scale-75"} />}
    </div>;
  };

  return <div className="space-y-3" data-sort-hoops>
    {tray.length ? <div className={slim ? "flex items-center gap-3 rounded-xl border-2 border-dashed border-[#cfd8c8] bg-[#f7f5ee] px-3 py-2.5" : "flex items-center gap-3 rounded-[22px] border-[3px] border-dashed border-[#e2d3b3] bg-[#f8f1e3] px-3 py-3"}>
      <span className="hidden shrink-0 text-xs font-black uppercase tracking-[0.14em] text-[#7a5d33] sm:block">{trayLabel}</span>
      <div className={`flex flex-1 flex-wrap justify-center ${slim ? "gap-2" : "gap-2.5"}`}>{tray.map((item) => card(item, false))}</div>
    </div> : null}
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${hoops.length === 4 ? 2 : Math.min(hoops.length, 3)}, minmax(0, 1fr))` }}>
      {hoops.map((hoop) => {
        const inside = items.filter((item) => placement[item.id] === hoop.id);
        return <div key={hoop.id} role="button" tabIndex={holding ? 0 : -1} aria-label={`Put in ${hoop.label}`}
          data-drop-target={`${HOOP_PREFIX}${hoop.id}`} data-hoop={hoop.id}
          onClick={() => tapHoop(hoop.id)}
          onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); tapHoop(hoop.id); } }}
          className={slim
            ? `relative min-h-[136px] rounded-xl border-2 border-t-[5px] bg-white px-2.5 pb-8 pt-2.5 transition data-[drag-over]:bg-[#f7f5ee] data-[drag-over]:shadow-[0_0_0_4px_rgba(36,69,49,0.15)] ${holding ? "cursor-pointer" : ""}`
            : `relative ${compact ? "min-h-[96px]" : "min-h-[176px]"} rounded-[26px] border-[3px] p-3 transition data-[drag-over]:border-dashed data-[drag-over]:shadow-[0_0_0_6px_rgba(124,58,237,0.18)] ${holding ? "cursor-pointer" : ""}`}
          style={slim
            ? { borderColor: "#d7dfd2", borderTopColor: hoop.color, boxShadow: holding ? `0 0 0 3px ${hoop.color}40` : undefined }
            : { borderColor: hoop.color, background: `${hoop.color}14`, boxShadow: holding ? `0 0 0 4px ${hoop.color}40` : undefined }}>
          <div className="mb-2 flex items-center justify-between gap-2 pr-8">
            <span className="flex items-center gap-1.5 text-sm font-black uppercase tracking-[0.12em]" style={{ color: hoop.color }}>{hoop.icon}{hoop.label}</span>
            {showCounts ? <span className="text-base font-black tabular-nums" style={{ color: hoop.color }} aria-label={`${inside.length} in ${hoop.label}`}>{inside.length}</span> : null}
          </div>
          <span onClick={(event) => event.stopPropagation()}><OptionReadAloudButton text={hoop.label} className="absolute right-1.5 top-1.5 origin-top-right scale-75" /></span>
          <div className={slim ? "flex flex-col items-stretch gap-1.5" : "flex flex-wrap justify-center gap-2"}>{inside.map((item) => card(item, true))}</div>
        </div>;
      })}
    </div>
  </div>;
}
