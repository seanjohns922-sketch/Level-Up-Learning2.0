"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragHintBar } from "@/components/drag/DragTaskKit";
import { HundredFlat, OneCube, TenRod } from "@/components/placevalue/MabPieces";
import { MatColumn, matColumns, PLACE_TITLE } from "@/components/level3/hands-on/PlaceMat";
import ResponseRow from "@/components/level3/hands-on/ResponseRow";
import { placeCount, type ColumnPlace, type Level3HandsOn } from "@/lib/level3-hands-on";

const VALUE: Record<ColumnPlace, number> = { hundreds: 100, tens: 10, ones: 1 };
const digit = (n: number, place: ColumnPlace) => Math.floor(n / VALUE[place]) % 10;

/** A small bundle of one place's blocks, as it waits to be joined. */
function Bundle({ place, count }: { place: ColumnPlace; count: number }) {
  const piece = place === "hundreds" ? <HundredFlat size={26} /> : place === "tens" ? <TenRod height={46} width={8} /> : <span className="block scale-[0.55]"><OneCube /></span>;
  return (
    <span className="flex flex-col items-center gap-1 rounded-xl border-2 border-[#99f6e4] bg-white px-2 py-1.5">
      <span className={`flex max-w-[120px] flex-wrap items-end justify-center ${place === "ones" ? "gap-0" : "gap-[3px]"}`}>{Array.from({ length: count }, (_, index) => <span key={index}>{piece}</span>)}</span>
      <span className="text-[14px] font-extrabold text-[#134e4a]">{placeCount(place, count)}</span>
    </span>
  );
}

/**
 * Join the blocks (Level 3 Week 3 Lesson 1, the Level 2 idea): both numbers of a double or near
 * double sit as bundles of hundreds, tens and ones. Dragging each bundle onto its column of the
 * total (or tapping it) joins them, and each column says what it makes ("9 tens + 9 tens = 18
 * tens"). The answer then wakes up, typed or chosen as the lesson always asked.
 */
export default function JoinDoubles({ plan, onCorrect, onWrong }: {
  plan: Extract<Level3HandsOn, { kind: "join" }>;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const places: ColumnPlace[] = Math.max(plan.a, plan.b) >= 100 ? ["hundreds", "tens", "ones"] : ["tens", "ones"];
  const addends = [plan.a, plan.b];
  const bundles = addends.flatMap((n, which) => places.filter((place) => digit(n, place) > 0).map((place) => `${which}-${place}`));
  const [joined, setJoined] = useState<string[]>([]);
  const ready = joined.length === bundles.length;
  const count = (place: ColumnPlace) => addends.reduce((sum, n, which) => sum + (joined.includes(`${which}-${place}`) ? digit(n, place) : 0), 0);
  const caption = (place: ColumnPlace) => {
    const both = addends.every((n, which) => digit(n, place) === 0 || joined.includes(`${which}-${place}`));
    return both ? `${addends.map((n) => digit(n, place)).join(" + ")} = ${placeCount(place, count(place))}` : placeCount(place, count(place));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-2">
        {addends.map((n, which) => (
          <div key={which} className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] p-3">
            <span className="font-[family-name:var(--font-display)] text-[30px] font-black text-[#0f2f2a]">{n}</span>
            {places.map((place) => {
              const id = `${which}-${place}`;
              if (!digit(n, place)) return null;
              if (joined.includes(id)) return <span key={place} className="rounded-xl border-2 border-dashed border-[#cdebe4] px-3 py-4 text-[14px] font-bold text-[#6b8f88]">{PLACE_TITLE[place]} joined</span>;
              return (
                <DragPiece key={place} label={`${placeCount(place, digit(n, place))} from ${n}. Drag them onto the ${place} of the total, or tap to join them`} accepts={(target) => target === `col-${place}`} onPlace={() => setJoined([...joined, id])} className="rounded-xl">
                  <Bundle place={place} count={digit(n, place)} />
                </DragPiece>
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">The total</span>
        <div className="grid min-w-0 gap-2.5" style={{ gridTemplateColumns: matColumns(places) }}>
          {places.map((place) => <MatColumn key={place} place={place} count={count(place)} caption={caption(place)} tone={count(place) ? "active" : "plain"} />)}
        </div>
      </div>
      <DragHintBar>{ready ? `Now add the parts: ${places.map((place) => count(place) * VALUE[place]).filter(Boolean).join(" + ")}.` : "Join the tens, then the ones: drag each bundle onto its column of the total, or tap it."}</DragHintBar>
      <ResponseRow response={plan.response} label={`${plan.a} + ${plan.b} =`} ready={ready} waitingNote="The answer wakes up when every bundle is joined." onCorrect={onCorrect} onWrong={onWrong} />
    </div>
  );
}
