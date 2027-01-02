"use client";

import { Undo2 } from "lucide-react";

/**
 * Undo on a weekly quiz "put in order" card: it takes back the last pick while the order is still being
 * built. Nothing is recorded until the last pick, so the first recorded order stays final; once the order is
 * recorded (or the card locks) Undo is off. A plain control: no hint and no right or wrong colours.
 */
export function OrderUndo({ count, locked, onUndo }: { count: number; locked: boolean; onUndo: () => void }) {
  return (
    <div className="flex justify-center" data-order-undo>
      <button type="button" onClick={onUndo} disabled={locked || count === 0}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 text-sm font-black text-slate-700 transition hover:bg-slate-50 disabled:opacity-40">
        <Undo2 className="h-4 w-4" aria-hidden="true" /> Undo
      </button>
    </div>
  );
}
