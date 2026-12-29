"use client";

import { useMemo, useState } from "react";
import { DragCheckButton, DragSecondaryButton, DragTaskCard } from "@/components/drag/DragTaskKit";
import MabMat, { MabReadout } from "@/components/placevalue/MabMat";
import { useMabMat } from "@/lib/mab-mat";
import { tensAndOnes } from "@/data/activities/year1/number-words";

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function dicePips(n: number) {
  const maps: Record<number, number[]> = {
    0: [],
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
    7: [0, 2, 3, 4, 5, 6, 8],
    8: [0, 1, 2, 3, 5, 6, 7, 8],
    9: [0, 1, 2, 3, 4, 5, 6, 7, 8],
  };
  return maps[n] ?? [];
}

function DiceFace({ value, label }: { value: number; label: string }) {
  const pips = dicePips(value);
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="text-[13px] font-extrabold uppercase tracking-[0.1em] text-[#3f5f59]">{label}</div>
      <div className="grid h-16 w-16 grid-cols-3 grid-rows-3 rounded-xl border-[2.5px] border-[#94a3b8] bg-white p-2 shadow-[0_3px_0_#cbd5e1]">
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className="flex items-center justify-center">
            <div className={`h-3 w-3 rounded-full ${pips.includes(i) ? "bg-slate-800" : "bg-transparent"}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Roll two dice (a tens die and a ones die) and build the number they make on the Tens | Ones mat
 * with ten rods and one cubes.
 */
export default function PlaceValueDiceMat({
  onCorrect,
  onWrong,
}: {
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string | number | null, correctAnswer?: string | null) => void;
}) {
  const [seed, setSeed] = useState(0);
  const roll = useMemo(() => {
    void seed;
    const tens = randInt(1, 9);
    const ones = randInt(0, 9);
    return { tens, ones, target: tens * 10 + ones };
  }, [seed]);
  const { mat, note, total, add, remove, clear } = useMabMat();

  function reroll() {
    clear();
    setSeed((s) => s + 1);
  }

  function check() {
    const ok = mat.tens === roll.tens && mat.ones === roll.ones;
    if (ok) {
      onCorrect?.();
      setTimeout(reroll, 600);
    } else {
      onWrong?.(tensAndOnes(mat.tens, mat.ones), tensAndOnes(roll.tens, roll.ones));
    }
  }

  return (
    <DragTaskCard badge="Dice place value" prompt={`Build ${roll.target} on the mat.`}>
      <div className="flex flex-wrap items-center justify-center gap-5 rounded-xl bg-[#f8fafc] px-4 py-3">
        <DiceFace value={roll.tens} label="Tens die" />
        <DiceFace value={roll.ones} label="Ones die" />
        <div className="font-[family-name:var(--font-display)] text-[34px] font-black text-[#0f2f2a]">makes {roll.target}</div>
        <DragSecondaryButton onClick={reroll}>Roll again</DragSecondaryButton>
      </div>
      <MabMat mat={mat} onAdd={add} onRemove={remove} />
      <MabReadout mat={mat} total={total} note={note}>
        <DragCheckButton onClick={check} disabled={total === 0} />
      </MabReadout>
    </DragTaskCard>
  );
}
