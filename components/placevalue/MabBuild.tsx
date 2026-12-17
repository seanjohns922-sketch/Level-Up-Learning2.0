"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragCheckButton, DragTaskCard } from "@/components/drag/DragTaskKit";
import { MatColumn, OneCube, TenRod } from "@/components/placevalue/MabPieces";
import { tensAndOnes } from "@/data/activities/year1/number-words";

const MAX_MAB_TENS = 9;
const MAX_MAB_ONES = 9;
const SUPPLY = { tens: 2, ones: 6 };

type Place = "tens" | "ones";

/**
 * Build a 2-digit number on a Tens | Ones mat: drag ten rods and one cubes from the supply, drag
 * them back (or tap them) to take them off. A live line says what the mat shows.
 */
export default function MabBuild({
  target,
  maxTens = MAX_MAB_TENS,
  maxOnes = MAX_MAB_ONES,
  onCorrect,
  onWrong,
}: {
  target: number;
  maxTens?: number;
  maxOnes?: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const limit: Record<Place, number> = { tens: Math.min(MAX_MAB_TENS, Math.max(0, maxTens)), ones: Math.min(MAX_MAB_ONES, Math.max(0, maxOnes)) };
  const [mat, setMat] = useState<Record<Place, number>>({ tens: 0, ones: 0 });
  const [note, setNote] = useState("");
  const total = mat.tens * 10 + mat.ones;

  function add(place: Place) {
    if (mat[place] >= limit[place]) {
      return setNote(place === "ones" ? "10 ones make a ten. Use a ten rod instead." : "That is as many tens as this mat holds.");
    }
    setNote("");
    setMat((current) => ({ ...current, [place]: current[place] + 1 }));
  }

  function remove(place: Place) {
    setNote("");
    setMat((current) => ({ ...current, [place]: Math.max(0, current[place] - 1) }));
  }

  function check() {
    if (total === target) onCorrect?.();
    else onWrong?.(String(total));
  }

  const piece = (place: Place, index: number, onMat: boolean) => (
    <DragPiece
      key={`${place}-${index}`}
      label={`${place === "tens" ? "Ten rod" : "One cube"}. ${onMat ? "Tap to take it off the mat" : "Tap to put it on the mat"}`}
      onPlace={() => (onMat ? remove(place) : add(place))}
      accepts={(id) => id === (onMat ? "supply" : place)}
      className="rounded"
    >
      {place === "tens" ? <TenRod /> : <OneCube />}
    </DragPiece>
  );

  return (
    <DragTaskCard badge="Build the number" prompt={`Build ${target} on the mat.`}>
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

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3">
        <div aria-live="polite">
          <div className="text-[24px] font-extrabold">{tensAndOnes(mat.tens, mat.ones)} make <span className="text-[#0f766e]">{total}</span></div>
          {note ? <div className="text-base font-bold text-[#b45309]">{note}</div> : null}
        </div>
        <DragCheckButton onClick={check} disabled={total === 0} />
      </div>
    </DragTaskCard>
  );
}
