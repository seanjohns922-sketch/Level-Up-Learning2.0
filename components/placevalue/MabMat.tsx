"use client";

import type { ReactNode } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { MatColumn, OneCube, TenRod } from "@/components/placevalue/MabPieces";
import { tensAndOnes } from "@/data/activities/year1/number-words";
import type { MabPlace } from "@/lib/mab-mat";

const SUPPLY = { tens: 2, ones: 6 };

/**
 * A Tens | Ones mat with a supply of ten rods and one cubes beside it. Pieces are dragged from the
 * supply onto their side of the mat and back again; a tap puts a supply piece on the mat or takes
 * a mat piece off.
 */
export default function MabMat({ mat, onAdd, onRemove }: {
  mat: Record<MabPlace, number>;
  onAdd: (place: MabPlace) => void;
  onRemove: (place: MabPlace) => void;
}) {
  const piece = (place: MabPlace, index: number, onMat: boolean) => (
    <DragPiece
      key={`${place}-${index}`}
      label={`${place === "tens" ? "Ten rod" : "One cube"}. ${onMat ? "Tap to take it off the mat" : "Tap to put it on the mat"}`}
      onPlace={() => (onMat ? onRemove(place) : onAdd(place))}
      accepts={(id) => id === (onMat ? "supply" : place)}
      className="rounded"
    >
      {place === "tens" ? <TenRod /> : <OneCube />}
    </DragPiece>
  );

  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-stretch">
      <div data-drop-target="supply" className="flex flex-row gap-3 md:flex-col">
        <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-[#cdebe4] bg-white px-5 py-3">
          <div className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#3f5f59]">Ten rods</div>
          <div className="flex gap-1.5">{Array.from({ length: SUPPLY.tens }, (_, i) => piece("tens", i, false))}</div>
        </div>
        <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-[#cdebe4] bg-white px-5 py-3">
          <div className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#3f5f59]">One cubes</div>
          <div className="grid grid-cols-3 gap-1.5">{Array.from({ length: SUPPLY.ones }, (_, i) => piece("ones", i, false))}</div>
        </div>
      </div>
      <div className="grid flex-1 grid-cols-2 gap-3.5">
        <MatColumn place="tens" target="tens" empty={mat.tens ? undefined : "Drop tens here"}>
          <div className="flex flex-wrap gap-2.5">{Array.from({ length: mat.tens }, (_, i) => piece("tens", i, true))}</div>
        </MatColumn>
        <MatColumn place="ones" target="ones" empty={mat.ones ? undefined : "Drop ones here"}>
          <div className="grid grid-cols-[repeat(5,26px)] gap-1.5">{Array.from({ length: mat.ones }, (_, i) => piece("ones", i, true))}</div>
        </MatColumn>
      </div>
    </div>
  );
}

/** What the mat shows, in words and as a number, with the task's button beside it. */
export function MabReadout({ mat, total, note, children }: { mat: { tens: number; ones: number }; total: number; note: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3">
      <div aria-live="polite">
        <div className="text-[24px] font-extrabold">{tensAndOnes(mat.tens, mat.ones)} make <span className="text-[#0f766e]">{total}</span></div>
        {note ? <div className="text-base font-bold text-[#b45309]">{note}</div> : null}
      </div>
      {children}
    </div>
  );
}
