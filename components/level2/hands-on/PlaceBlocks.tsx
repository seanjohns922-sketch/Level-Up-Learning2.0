"use client";

import type { ReactNode } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { HundredFlat, OneCube, TenRod } from "@/components/placevalue/MabPieces";
import { PLACES, PLACE_VALUE, type Blocks, type Place } from "@/lib/level2-hands-on";

/** The most of one block a mat column shows: a usual 9, plus 10 from one trade. */
export const COLUMN_MAX = 19;

const COLUMN: Record<Place, { title: string; text: string; grid: string }> = {
  hundreds: { title: "Hundreds", text: "text-[#047857]", grid: "grid-cols-[repeat(3,72px)]" },
  tens: { title: "Tens", text: "text-[#0e7490]", grid: "" },
  ones: { title: "Ones", text: "text-[#b45309]", grid: "grid-cols-[repeat(5,26px)]" },
};

const singular = (place: Place) => place.slice(0, -1);
export const countLabel = (place: Place, count: number) => `${count} ${count === 1 ? singular(place) : place}`;

/** A flat is 10 rods wide, so its side is a rod's length (L2-NN-J01): a hundred never looks smaller than a ten. */
const ROD_LENGTH = 72;
export function MabArt({ place }: { place: Place }) {
  if (place === "hundreds") return <HundredFlat size={ROD_LENGTH} />;
  if (place === "tens") return <TenRod height={ROD_LENGTH} />;
  return <OneCube />;
}

/** Ten rods sit side by side in rows of ten, so 16 tens read as a full row of ten and 6 more. */
function TensRows({ pieces }: { pieces: ReactNode[] }) {
  const rows = [pieces.slice(0, 10), pieces.slice(10)].filter((row) => row.length);
  return <div className="flex flex-col gap-2">{rows.map((row, index) => <div key={index} className="flex gap-1.5">{row}</div>)}</div>;
}

/**
 * A Hundreds | Tens | Ones mat. The card decides what each piece does (drag it, tap it, or just
 * look at it) and what each column says underneath; the mat only lays the blocks out.
 */
export function PlaceMat({ blocks, renderPiece, caption, targets = [], missing }: {
  blocks: Blocks;
  renderPiece?: (place: Place, index: number) => ReactNode;
  caption: (place: Place) => ReactNode;
  /** Columns a dragged piece can be dropped on. */
  targets?: Place[];
  /** A column still waiting for its blocks: drawn dashed. */
  missing?: Place;
}) {
  return (
    <div className="grid min-w-0 flex-1 grid-cols-[1.15fr_1.35fr_1fr] gap-3">
      {PLACES.map((place) => {
        const pieces = Array.from({ length: blocks[place] }, (_, index) => renderPiece ? renderPiece(place, index) : <MabArt key={index} place={place} />);
        return (
          <div
            key={place}
            data-drop-target={targets.includes(place) ? place : undefined}
            data-mat-column={place}
            className={`flex min-h-[230px] min-w-0 flex-col gap-2 rounded-xl border-[2.5px] px-3 py-2.5 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 ${place === missing ? "border-dashed border-[#f97316] bg-[#fff7ed]" : "border-[#cdebe4] bg-[#f8fdfc]"}`}
          >
            <div className={`text-[16px] font-extrabold uppercase tracking-[0.08em] ${COLUMN[place].text}`}>{COLUMN[place].title}</div>
            <div className="flex flex-1 items-start justify-center">
              {place === "tens" ? <TensRows pieces={pieces} /> : <div className={`grid gap-1.5 ${COLUMN[place].grid}`}>{pieces}</div>}
            </div>
            <div className={`text-center text-[16px] font-extrabold ${COLUMN[place].text}`}>{caption(place)}</div>
          </div>
        );
      })}
    </div>
  );
}

/** "2 hundreds = 200". */
export const valueCaption = (blocks: Blocks) => (place: Place) => `${countLabel(place, blocks[place])} = ${blocks[place] * PLACE_VALUE[place]}`;

/**
 * Build on the mat: blocks are dragged from the supply onto their column (or the supply is
 * tapped), and a block on the mat goes back when it is dragged off or tapped. Only the places
 * given can change; the rest of the mat stays as drawn.
 */
export function BuildBlocks({ blocks, editable, onAdd, onRemove, caption, missing }: {
  blocks: Blocks;
  editable: Place[];
  onAdd: (place: Place) => void;
  onRemove: (place: Place) => void;
  caption: (place: Place) => ReactNode;
  missing?: Place;
}) {
  const piece = (place: Place, index: number, onMat: boolean) => (
    <DragPiece
      key={`${place}-${index}`}
      label={`A ${singular(place)} block. ${onMat ? "Drag it off, or tap to take it back" : "Drag it onto the mat, or tap to put it on"}`}
      disabled={!onMat && blocks[place] >= 9}
      onPlace={() => (onMat ? onRemove(place) : onAdd(place))}
      accepts={(id) => id === (onMat ? "supply" : place)}
      // A supply block keeps its true size but gets a finger-sized touch area (60px, about 45px on an iPad screen).
      className={onMat ? "rounded disabled:opacity-40" : "inline-flex min-h-[60px] min-w-[60px] items-center justify-center rounded disabled:opacity-40"}
    >
      <MabArt place={place} />
    </DragPiece>
  );
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-stretch">
      {/* The hundred and the ten sit side by side, so the full-size flat keeps the board short enough to fit. */}
      <div data-drop-target="supply" className="flex flex-row flex-wrap content-center items-end justify-center gap-3 rounded-xl border-2 border-[#cdebe4] bg-white p-3 md:w-[210px]">
        <div className="basis-full text-center text-sm font-extrabold uppercase tracking-[0.12em] text-[#3f5f59]">Blocks</div>
        {editable.map((place) => <div key={place} className="flex flex-col items-center gap-1">{piece(place, -1, false)}<span className={`text-[13px] font-extrabold uppercase ${COLUMN[place].text}`}>{singular(place)}</span></div>)}
      </div>
      <PlaceMat blocks={blocks} targets={editable} missing={missing} caption={caption} renderPiece={(place, index) => (editable.includes(place) ? piece(place, index, true) : <MabArt key={index} place={place} />)} />
    </div>
  );
}

/**
 * Trade on the mat: a hundred dragged onto the Tens column (or tapped) becomes 10 tens, and a ten
 * dragged onto the Ones column (or tapped) becomes 10 ones. The newest traded blocks glow.
 */
export function TradeBlocks({ blocks, tradeable, fresh, onTrade, caption }: {
  blocks: Blocks;
  /** The places whose blocks can be traded down right now. */
  tradeable: Array<"hundreds" | "tens">;
  /** How many of each column's blocks arrived in the latest trade. */
  fresh?: Partial<Blocks>;
  onTrade: (place: "hundreds" | "tens") => void;
  caption: (place: Place) => ReactNode;
}) {
  const glow = (place: Place, index: number) => index >= blocks[place] - (fresh?.[place] ?? 0);
  return (
    <PlaceMat
      blocks={blocks}
      targets={tradeable.map((place) => (place === "hundreds" ? "tens" : "ones"))}
      caption={caption}
      renderPiece={(place, index) => {
        const art = <span className={`block rounded ${glow(place, index) ? "shadow-[0_0_0_4px_#fde68a]" : ""}`}><MabArt place={place} /></span>;
        if (place === "ones" || !tradeable.includes(place)) return <span key={index}>{art}</span>;
        const into = place === "hundreds" ? "tens" : "ones";
        return (
          <DragPiece key={index} label={`A ${singular(place)}. Tap it, or drag it to ${COLUMN[into].title}, to trade it for 10 ${into}`} accepts={(id) => id === into} onPlace={() => onTrade(place)} className="rounded">
            {art}
          </DragPiece>
        );
      }}
    />
  );
}
