"use client";

import { useState } from "react";
import { DragHintBar, TypedAnswerRow } from "@/components/drag/DragTaskKit";
import { MatColumn, matColumns } from "@/components/level3/hands-on/PlaceMat";
import { placeCount, type ColumnPlace } from "@/lib/level3-hands-on";

const PLACES: ColumnPlace[] = ["hundreds", "tens", "ones"];

/**
 * Regroup 1 hundred (Level 3 Week 1 Lesson 2): the hundreds, tens and ones of the number sit on a
 * mat (the thousands stay as they are). A hundred dragged onto Tens (or tapped) breaks into 10 tens,
 * and the answer box opens: how many tens now? The question and its answer are the lesson's own.
 */
export default function RegroupTens({ number, answer, onCorrect, onWrong }: {
  number: number;
  answer: number;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [traded, setTraded] = useState(false);
  const digits = [Math.floor(number / 100) % 10, Math.floor(number / 10) % 10, number % 10];
  const mat = traded ? [digits[0]! - 1, digits[1]! + 10, digits[2]!] : digits;
  const thousands = Math.floor(number / 1000) * 1000;
  const caption = (index: number, place: ColumnPlace) => {
    if (!traded || index === 2) return placeCount(place, mat[index]!);
    return index === 0 ? `${digits[0]} − 1 = ${placeCount(place, mat[0]!)}` : `${digits[1]} + 10 = ? ${place}`;
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-[#0f766e] px-3 py-1 text-[15px] font-extrabold text-white">{number.toLocaleString("en-AU")}</span>
        {thousands ? <span className="rounded-full bg-white px-3 py-1 text-[15px] font-extrabold text-[#134e4a] shadow-sm">{thousands.toLocaleString("en-AU")} stays as it is</span> : null}
      </div>
      <div className="grid min-w-0 gap-2.5" style={{ gridTemplateColumns: matColumns(PLACES) }}>
        {PLACES.map((place, index) => (
          <MatColumn
            key={place}
            place={place}
            count={mat[index]!}
            caption={caption(index, place)}
            tone={index === 1 && traded ? "active" : "plain"}
            glowing={(at) => traded && index === 1 && at >= mat[1]! - 10}
            tradeInto={index === 0 && !traded ? "tens" : undefined}
            tradeLabel="A hundred. Drag it to Tens, or tap it, to trade it for 10 tens"
            onTrade={() => setTraded(true)}
          />
        ))}
      </div>
      <DragHintBar>{traded ? "1 hundred = 10 tens. Count the tens now." : "Drag a hundred onto Tens, or tap it, to trade it for 10 tens."}</DragHintBar>
      <TypedAnswerRow
        label="Tens now:"
        ready={traded}
        waitingNote="The answer box opens when you trade a hundred."
        onSubmit={(typed) => (typed === answer ? onCorrect?.(String(typed)) : onWrong?.(String(typed)))}
      />
    </>
  );
}
