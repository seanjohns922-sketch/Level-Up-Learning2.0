"use client";

import { useEffect, useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import GroundObjectToken from "@/components/ground/GroundObjectToken";
import { pairUnits, possiblePairs } from "@/lib/ground-hands-on";

type Group = { quantity: number; objectType: string; /** Shown in place of "Group A" / "Group B". */ name?: string };
type Unit = "ten" | "one";

/** One object, or a whole ten drawn as a small ten-frame of the same objects. */
function UnitArt({ unit, objectType }: { unit: Unit; objectType: string }) {
  if (unit === "one") return <GroundObjectToken objectType={objectType} size="md" />;
  return (
    <span aria-hidden className="grid grid-cols-5 gap-0.5 rounded-lg bg-white/70 p-1">
      {Array.from({ length: 10 }, (_, index) => <GroundObjectToken key={index} objectType={objectType} size="sm" className="!h-6 !w-6" />)}
    </span>
  );
}

const TO_PAIR = "Drag each Group A one to sit on a Group B partner.";
const PAIRED = "All paired! The glowing ones have no partner.";
const LEFTOVER = "rounded-xl bg-amber-100 shadow-[0_0_0_5px_#fde68a] animate-pulse motion-reduce:animate-none";

/**
 * Pair them up: each Group A object is dragged (or tapped) onto a partner in Group B. Once every
 * object that can have a partner has one, the ones left over glow and the answer can be given.
 */
export default function PairUpBoard({ groupA, groupB, startPaired = false, onReady }: { groupA: Group; groupB: Group; startPaired?: boolean; onReady: (ready: boolean) => void }) {
  const unitsA = pairUnits(groupA.quantity, groupB.quantity);
  const unitsB = pairUnits(groupB.quantity, groupA.quantity);
  // partnerOf[b] is the Group A unit paired with Group B unit b.
  const [partnerOf, setPartnerOf] = useState<Array<number | null>>(() => {
    if (!startPaired) return unitsB.map(() => null);
    const free = unitsA.map((unit, index) => ({ unit, index }));
    return unitsB.map((unit) => {
      const match = free.findIndex((a) => a.unit === unit);
      return match < 0 ? null : free.splice(match, 1)[0]!.index;
    });
  });
  const pairedA = new Set(partnerOf.filter((a): a is number => a !== null));
  const pairs = pairedA.size;
  const ready = pairs === possiblePairs(unitsA, unitsB);
  useEffect(() => onReady(ready), [ready, onReady]);

  function pair(a: number, b: number | null) {
    const slot = b ?? partnerOf.findIndex((partner, index) => partner === null && unitsB[index] === unitsA[a]);
    if (slot < 0 || partnerOf[slot] !== null || unitsB[slot] !== unitsA[a]) return;
    setPartnerOf(partnerOf.map((partner, index) => (index === slot ? a : partner)));
  }

  const toPair = groupA.name && groupB.name ? `Pair each of ${groupA.name}'s with one of ${groupB.name}'s.` : TO_PAIR;
  const waiting = unitsA.map((unit, index) => ({ unit, index })).filter(({ index }) => !pairedA.has(index));
  return (
    <div className="space-y-3 rounded-2xl border-2 border-[#cdebe4] bg-[#f8fdfc] p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full bg-violet-100 px-3 py-1 text-base font-extrabold text-violet-800">{groupA.name ?? "Group A"}</span>
        <div className="flex min-h-[64px] flex-1 flex-wrap items-center gap-2">
          {waiting.map(({ unit, index }) => (
            <DragPiece
              key={index}
              label={unit === "ten" ? "Pair this ten" : "Pair this one"}
              disabled={ready}
              accepts={(target) => target.startsWith("pair-")}
              onPlace={(target) => pair(index, target ? Number(target.slice(5)) : null)}
              className={`grid place-items-center p-1 ${ready ? LEFTOVER : "rounded-xl"}`}
            >
              <UnitArt unit={unit} objectType={groupA.objectType} />
            </DragPiece>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="inline-grid min-w-full justify-center gap-x-2 gap-y-1" style={{ gridTemplateColumns: `repeat(${unitsB.length}, auto)` }}>
          {unitsB.map((unit, b) => {
            const partner = partnerOf[b];
            return (
              <div key={`slot-${b}`} data-drop-target={partner === null ? `pair-${b}` : undefined} className={`grid min-h-[64px] min-w-[56px] place-items-center rounded-xl data-[drag-over]:bg-amber-50 ${partner !== null ? "" : "border-2 border-dashed border-[#cdebe4]"}`}>
                {partner !== null ? <UnitArt unit={unit} objectType={groupA.objectType} /> : null}
              </div>
            );
          })}
          {unitsB.map((_, b) => <span key={`link-${b}`} aria-hidden className={`mx-auto h-4 w-1 rounded ${partnerOf[b] !== null ? "bg-[#0f9f8f]" : "bg-transparent"}`} />)}
          {unitsB.map((unit, b) => (
            <div
              key={`b-${b}`}
              data-drop-target={partnerOf[b] === null ? `pair-${b}` : undefined}
              className={`grid min-h-[64px] place-items-center p-1 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 ${ready && partnerOf[b] === null ? LEFTOVER : "rounded-xl"}`}
            >
              <UnitArt unit={unit} objectType={groupB.objectType} />
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className="rounded-full bg-sky-100 px-3 py-1 text-base font-extrabold text-sky-800">{groupB.name ?? "Group B"}</span>
        <span className="text-base font-bold text-[#3f5f59]">{ready ? PAIRED : toPair}</span>
        <ReadAloudBtn text={ready ? PAIRED : toPair} size="sm" />
      </div>
    </div>
  );
}
