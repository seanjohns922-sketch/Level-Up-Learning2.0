"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragCheckButton, DragTaskCard, NumberBox } from "@/components/drag/DragTaskKit";
import { MatColumn, OneCube, TenRod } from "@/components/placevalue/MabPieces";
import { tensAndOnes } from "@/data/activities/year1/number-words";

/**
 * Regrouping: the mat holds more than 9 ones. The child bundles 10 ones into a ten (drag the
 * bundle onto the Tens side, or press Trade), then types the new tens and ones.
 */
export default function MabTrade({ prompt, tens, ones, onCorrect, onWrong }: {
  prompt: string;
  tens: number;
  ones: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [traded, setTraded] = useState(false);
  const [typed, setTyped] = useState({ tens: "", ones: "" });
  const shown = traded ? { tens: tens + 1, ones: ones - 10 } : { tens, ones };

  function check() {
    if (!traded || !typed.tens || !typed.ones) return;
    if (Number(typed.tens) === tens + 1 && Number(typed.ones) === ones - 10) onCorrect?.();
    else onWrong?.(tensAndOnes(Number(typed.tens), Number(typed.ones)));
  }

  const bundle = (
    <div className="grid grid-cols-[repeat(5,26px)] gap-1.5 rounded-xl border-[3px] border-dashed border-[#0f9f8f] bg-[#2dd4bf]/10 p-1.5">
      {Array.from({ length: 10 }, (_, i) => <OneCube key={i} />)}
    </div>
  );

  return (
    <DragTaskCard badge="Trade" prompt={prompt}>
      <div className="flex flex-col gap-4 md:flex-row md:items-stretch">
        <div className="grid flex-1 grid-cols-2 gap-3.5">
          <MatColumn place="tens" target="tens">
            <div className="flex flex-wrap gap-2.5">{Array.from({ length: shown.tens }, (_, i) => <TenRod key={i} />)}</div>
          </MatColumn>
          <MatColumn place="ones">
            <div className="flex flex-col items-start gap-1.5">
              {traded ? null : (
                <DragPiece label="10 ones. Tap to trade them for a ten" onPlace={() => setTraded(true)} accepts={(id) => id === "tens"} className="rounded-xl">
                  {bundle}
                </DragPiece>
              )}
              <div className="grid grid-cols-[repeat(5,26px)] gap-1.5 px-1.5">{Array.from({ length: ones - 10 }, (_, i) => <OneCube key={i} />)}</div>
            </div>
          </MatColumn>
        </div>
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-[#fcd9a0] bg-[#fff7e6] p-4 text-center md:w-[250px]">
          {traded ? (
            <div className="text-[18px] font-extrabold text-[#92400e]">Traded! 10 ones became 1 ten.</div>
          ) : (
            <>
              <div className="text-[18px] font-extrabold text-[#92400e]">10 ones selected</div>
              <button type="button" onClick={() => setTraded(true)} className="min-h-[60px] rounded-xl bg-[#f59e0b] px-6 text-[22px] font-extrabold text-white">Trade for a ten</button>
              <div className="text-[15px] font-bold text-[#92400e]">Or drag the 10 ones onto the Tens side</div>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className={`flex flex-wrap items-center justify-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3.5 ${traded ? "" : "opacity-55"}`}>
          <span className="text-[22px] font-extrabold">After trading:</span>
          <NumberBox value={typed.tens} onChange={(value) => setTyped((current) => ({ ...current, tens: value }))} label="Tens after trading" disabled={!traded} width="w-20" />
          <span className="text-[22px] font-extrabold text-[#0e7490]">tens</span>
          <NumberBox value={typed.ones} onChange={(value) => setTyped((current) => ({ ...current, ones: value }))} label="Ones after trading" disabled={!traded} onEnter={check} width="w-20" />
          <span className="text-[22px] font-extrabold text-[#b45309]">ones</span>
          <DragCheckButton onClick={check} disabled={!traded || !typed.tens || !typed.ones} />
        </div>
        {!traded ? <p className="m-0 text-center text-[15px] font-bold text-[#3f5f59]">The answer boxes open once you trade.</p> : null}
      </div>
    </DragTaskCard>
  );
}
