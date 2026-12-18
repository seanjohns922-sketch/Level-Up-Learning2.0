"use client";

import type { ReactNode } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { HundredFlat, OneCube, TenRod } from "@/components/placevalue/MabPieces";
import { singularPlace, type ColumnPlace } from "@/lib/level3-hands-on";

export const PLACE_TITLE: Record<ColumnPlace, string> = { thousands: "Thousands", hundreds: "Hundreds", tens: "Tens", ones: "Ones" };

/** A thousand cube: ten hundred flats stacked, drawn as a flat with its stack showing behind it. */
function ThousandCube() {
  return (
    <span className="relative block h-[50px] w-[50px]">
      <span className="absolute left-[6px] top-0 block"><HundredFlat size={44} /></span>
      <span className="absolute left-[3px] top-[3px] block"><HundredFlat size={44} /></span>
      <span className="absolute left-0 top-[6px] block"><HundredFlat size={44} /></span>
    </span>
  );
}

/** A column shows at most this many thousand cubes; the rest are a count beside them. */
const THOUSANDS_SHOWN = 4;

/** One block of a column, as it is drawn on the mat. */
function Block({ place, slim }: { place: ColumnPlace; slim: boolean }) {
  if (place === "thousands") return <ThousandCube />;
  if (place === "hundreds") return <HundredFlat size={44} />;
  if (place === "tens") return <TenRod height={slim ? 86 : 118} width={14} />;
  return <span className="block scale-[0.85]"><OneCube /></span>;
}

/** The blocks of one column: hundreds three to a row, tens side by side in rows of ten, ones five to a row. */
function ColumnBlocks({ place, pieces }: { place: ColumnPlace; pieces: ReactNode[] }) {
  if (place === "tens") {
    const rows = [pieces.slice(0, 10), pieces.slice(10)].filter((row) => row.length);
    return <div className="flex flex-col gap-1.5">{rows.map((row, index) => <div key={index} className="flex gap-[4px]">{row}</div>)}</div>;
  }
  if (place === "thousands" && pieces.length > THOUSANDS_SHOWN) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {pieces.slice(-THOUSANDS_SHOWN)}
        <span className="rounded-full bg-[#ecfdf5] px-2.5 py-1 text-[15px] font-extrabold text-[#047857]">+{pieces.length - THOUSANDS_SHOWN} more</span>
      </div>
    );
  }
  return <div className={`grid gap-1.5 ${place === "hundreds" ? "grid-cols-[repeat(3,44px)]" : place === "thousands" ? "grid-cols-[repeat(2,50px)]" : "grid-cols-[repeat(5,24px)]"}`}>{pieces}</div>;
}

const TONE = {
  plain: "border-[#cdebe4]",
  active: "border-[#0f9f8f]",
  done: "border-[#86efac]",
  warn: "border-[#f59e0b] bg-[#fff7ed]",
} as const;

/**
 * One column of a Hundreds | Tens | Ones mat. Its blocks can be traded into a neighbouring column:
 * a block dragged onto that column's panel (or tapped) calls onTrade. The newest blocks glow and
 * blocks already taken away stay faintly in place, so the count can always be checked.
 */
export function MatColumn({ place, count, caption, tone = "plain", faded = 0, glowing = () => false, tradeInto, tradeLabel, onTrade, emptyNote = "empty" }: {
  place: ColumnPlace;
  count: number;
  caption: ReactNode;
  tone?: keyof typeof TONE;
  /** How many blocks at the end of the column have been taken away. */
  faded?: number;
  glowing?: (index: number) => boolean;
  /** The column this column's blocks trade into, when a trade is on offer. */
  tradeInto?: ColumnPlace;
  tradeLabel?: string;
  onTrade?: () => void;
  emptyNote?: string;
}) {
  const pieces = Array.from({ length: count }, (_, index) => {
    const art = (
      <span className={`block rounded-[4px] transition-opacity ${index >= count - faded ? "opacity-25" : ""} ${glowing(index) ? "shadow-[0_0_0_3px_#fde68a]" : ""}`}>
        <Block place={place} slim={count > 10} />
      </span>
    );
    if (!tradeInto || !onTrade) return <span key={index}>{art}</span>;
    return (
      <DragPiece
        key={index}
        label={tradeLabel ?? `A ${singularPlace(place)}. Drag it to ${PLACE_TITLE[tradeInto]}, or tap it, to trade it`}
        accepts={(target) => target === `col-${tradeInto}`}
        onPlace={onTrade}
        className="rounded-[4px]"
      >
        {art}
      </DragPiece>
    );
  });
  const warn = tone === "warn";
  return (
    <div
      data-drop-target={`col-${place}`}
      data-mat-column={place}
      className={`flex min-h-[250px] min-w-0 flex-col gap-2 rounded-xl border-[2.5px] bg-[#f8fdfc] px-3 py-2.5 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 ${TONE[tone]}`}
    >
      <div className="text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">{PLACE_TITLE[place]}</div>
      <div className="flex flex-1 items-start">
        {count ? <ColumnBlocks place={place} pieces={pieces} /> : (
          <div className={`grid h-[110px] w-full place-items-center rounded-lg border-2 border-dashed text-center text-[16px] font-bold ${warn ? "border-[#f59e0b] text-[#9a3412]" : "border-[#9fd9cf] text-[#3f5f59]"}`}>
            {emptyNote}
          </div>
        )}
      </div>
      <div className={`text-[15px] font-extrabold ${warn ? "text-[#9a3412]" : "text-[#134e4a]"}`}>{caption}</div>
    </div>
  );
}

/** The column widths of a mat: tens get a little more room for a row of ten rods. */
export const matColumns = (places: ColumnPlace[]) => places.map((place) => (place === "tens" ? "1.25fr" : "1fr")).join(" ");
