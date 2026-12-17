"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { COINS, moneyClass } from "@/lib/money-pieces";
import { moneyInCountOrder, runningTotals } from "@/lib/level2-hands-on";
import { speak } from "@/lib/speak";

const pieceFor = (value: number) => COINS.find((coin) => coin.value === value)!;
const dollars = (value: number) => `${value} ${value === 1 ? "dollar" : "dollars"}`;

/**
 * Count the money: real Australian notes and coins, biggest first. Touching the next one counts
 * it on: a badge shows the running total ($10, $15, $17) and it is said aloud. Touching a smaller
 * one too early is refused with a nudge, so the child always counts on from the biggest.
 */
export default function CountMoney({ values, onReady }: { values: number[]; onReady?: (ready: boolean) => void }) {
  const pieces = moneyInCountOrder(values);
  const totals = runningTotals(pieces);
  // The pieces in the order they were touched; the next one must be one of the biggest left.
  const [order, setOrder] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const counted = order.length;
  const ready = counted === pieces.length;
  useEffect(() => onReady?.(ready), [ready, onReady]);

  function touch(index: number) {
    const turn = order.indexOf(index);
    if (turn >= 0) return void speak(dollars(totals[turn]!));
    const biggest = pieces[counted]!;
    if (pieces[index] !== biggest) return setNote(`Start with the biggest. Touch the ${pieceFor(biggest).label} ${pieceFor(biggest).type} next.`);
    setNote("");
    setOrder([...order, index]);
    void speak(dollars(totals[counted]!));
  }

  const left = pieces.length - counted;
  return (
    <div className="flex flex-col gap-3">
      <div data-count-money className="relative flex flex-wrap items-center justify-center gap-x-8 gap-y-6 rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] px-4 pb-5 pt-10">
        <span className="absolute left-3 top-2.5 rounded-full bg-white px-3 py-1 text-[15px] font-extrabold text-[#134e4a] shadow-sm">Start with the biggest. Count on.</span>
        {pieces.map((value, index) => {
          const piece = pieceFor(value);
          const turn = order.indexOf(index);
          const done = turn >= 0;
          return (
            <button
              key={index}
              type="button"
              data-money-piece={value}
              data-counted={done ? "yes" : "no"}
              aria-label={done ? `${piece.label} ${piece.type}, counted: ${totals[turn]} dollars` : `${piece.label} ${piece.type}. Touch to count it on`}
              onClick={() => touch(index)}
              className={`relative grid min-h-[96px] place-items-center rounded-2xl p-2 transition active:scale-95 ${done ? "bg-[#ecfdf5] shadow-[0_0_0_4px_#5eead4]" : value === pieces[counted] ? "bg-white shadow-[0_0_0_4px_rgba(249,115,22,0.35)]" : "bg-white"}`}
            >
              <img src={piece.src} alt="" draggable={false} className={moneyClass(piece)} />
              {done ? (
                <span className={`absolute -right-3 -top-4 rounded-full border-[3px] border-white px-3 font-[family-name:var(--font-display)] text-[20px] font-black leading-8 text-white ${turn === counted - 1 ? "bg-[#f97316]" : "bg-[#0f766e]"}`}>${totals[turn]}</span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl bg-[#f0fbf8] px-4 py-2.5 text-center">
        <span className="font-[family-name:var(--font-display)] text-[26px] font-black text-[#0f2f2a]">
          {counted === 0 ? "Touch the biggest one first" : totals.slice(0, counted).map((total, index) => (
            <span key={index}>{index ? " → " : ""}<span className={index === counted - 1 ? "text-[#c2410c]" : ""}>${total}</span></span>
          ))}
          {counted > 0 && !ready ? " → ?" : ""}
        </span>
        {note ? <span className="basis-full text-[17px] font-bold text-[#b45309]">{note}</span>
          : !ready ? <span className="text-[18px] font-bold text-[#3f5f59]">· {left} left to touch</span> : null}
      </div>
    </div>
  );
}
