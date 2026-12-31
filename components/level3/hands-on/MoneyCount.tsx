"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragSecondaryButton } from "@/components/drag/DragTaskKit";
import ResponseRow from "@/components/level3/hands-on/ResponseRow";
import { ALL_MONEY, moneyPieceFor, realMoneyStyle, toCents } from "@/lib/money-pieces";
import type { Level3HandsOn } from "@/lib/level3-hands-on";
import { speak } from "@/lib/speak";

type Mark = { onCorrect?: (response?: string) => void; onWrong?: (studentAnswer?: string) => void };
const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** A real Australian note or coin, at its real relative size, with its value written under it. */
export function MoneyArt({ value }: { value: number }) {
  const piece = moneyPieceFor(value)!;
  return (
    <span className="flex flex-col items-center gap-1">
      <img src={piece.src} alt="" draggable={false} style={realMoneyStyle(piece)} className={piece.type === "note" ? "object-contain drop-shadow" : "object-contain mix-blend-multiply"} />
      <span className="rounded-full bg-white px-2.5 font-[family-name:var(--font-display)] text-[18px] font-black text-[#134e4a] shadow-sm">{piece.label}</span>
    </span>
  );
}

/**
 * Count the money in cents (Level 3 Week 9 Lesson 1): real notes and coins, big and labelled.
 * Touching them biggest first counts on in cents (200c, 300c, 320c), said aloud; a smaller one
 * touched too early is refused with a nudge. The answer then wakes up, chosen as before.
 */
export function CountCents({ plan, onCorrect, onWrong }: { plan: Extract<Level3HandsOn, { kind: "money" }> } & Mark) {
  const pieces = [...plan.pieces].sort((a, b) => b - a);
  const [counted, setCounted] = useState(0);
  const [note, setNote] = useState("");
  const totals = pieces.map((_, index) => pieces.slice(0, index + 1).reduce((sum, value) => sum + toCents(value), 0));
  const ready = counted === pieces.length;
  // The last total is the answer the child types, so the card never prints or says it.
  const last = pieces.length - 1;

  function touch(index: number) {
    if (index < counted) return index === last ? undefined : void speak(`${totals[index]} cents`);
    if (toCents(pieces[index]!) !== toCents(pieces[counted]!)) {
      setNote(`Start with the biggest. Touch the ${moneyPieceFor(pieces[counted]!)!.label} next.`);
      return;
    }
    // Equal pieces are interchangeable: the next one counted is always the next in the row.
    setNote("");
    setCounted(counted + 1);
    if (counted !== last) void speak(`${totals[counted]} cents`);
  }

  return (
    <div className="flex flex-col gap-3">
      <div data-count-cents className="relative flex flex-wrap items-end justify-center gap-x-7 gap-y-5 rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] px-4 pb-4 pt-11">
        <span className="absolute left-3 top-2.5 rounded-full bg-white px-3 py-1 text-[15px] font-extrabold text-[#134e4a] shadow-sm">100 cents = 1 dollar. Start with the biggest.</span>
        {pieces.map((value, index) => {
          const done = index < counted;
          return (
            <button
              key={index}
              type="button"
              data-money-piece={value}
              data-counted={done ? "yes" : "no"}
              aria-label={done ? `${moneyPieceFor(value)!.label}, counted${index === last ? "" : `: ${totals[index]} cents`}` : `${moneyPieceFor(value)!.label}. Touch to count it on`}
              onClick={() => touch(index)}
              className={`relative rounded-2xl p-2 transition active:scale-95 ${done ? "bg-[#ecfdf5] shadow-[0_0_0_4px_#5eead4]" : index === counted ? "bg-white shadow-[0_0_0_4px_rgba(249,115,22,0.35)]" : "bg-white"}`}
            >
              <MoneyArt value={value} />
              {done ? <span className={`absolute -right-3 -top-4 rounded-full border-[3px] border-white px-2.5 font-[family-name:var(--font-display)] text-[18px] font-black leading-7 text-white ${index === counted - 1 ? "bg-[#f97316]" : "bg-[#0f766e]"}`}>{index === last ? "?" : `${totals[index]}c`}</span> : null}
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="flex flex-wrap items-center justify-center gap-x-3 rounded-xl bg-[#f0fbf8] px-4 py-2.5 text-center">
        <span className="font-[family-name:var(--font-display)] text-[24px] font-black text-[#0f2f2a]">
          {counted ? totals.slice(0, Math.min(counted, last)).map((total, index) => `${index ? " → " : ""}${total}c`).join("") : "Touch the biggest one first"}
          {counted ? `${counted > 1 || ready ? " → " : ""}?` : ""}
        </span>
        {note ? <span className="basis-full text-[17px] font-bold text-[#b45309]">{note}</span> : null}
      </div>
      <ResponseRow response={plan.response} label="Cents:" ready={ready} waitingNote="The answers wake up when every note and coin is counted." onCorrect={onCorrect} onWrong={onWrong} />
    </div>
  );
}

/**
 * Count up the change (Level 3 Week 9): pick the number sentence as before, then start at the
 * price and drag coins (5c to $2, and a note when the gap is big) until the running total reaches
 * the money paid. A coin that would go past it is refused. The change is then chosen as before.
 */
export function CountUpCents({ plan, onCorrect, onWrong }: { plan: Extract<Level3HandsOn, { kind: "change" }> } & Mark) {
  const [operation, setOperation] = useState<"+" | "-" | null>(null);
  const [coins, setCoins] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const cost = toCents(plan.cost);
  const paid = toCents(plan.paid);
  const running = coins.reduce((sum, value) => sum + toCents(value), cost);
  const reached = running === paid;
  const offered = ALL_MONEY.filter((piece) => piece.value <= 2 || (piece.value <= 10 && toCents(piece.value) <= paid - cost));

  function add(value: number) {
    if (reached || operation !== "-") return;
    if (running + toCents(value) > paid) return setNote(`That goes past ${dollars(paid)}. Try a smaller coin.`);
    setNote("");
    setCoins([...coins, value]);
    void speak(dollars(running + toCents(value)));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">1 · Number sentence</span>
        {(["+", "-"] as const).map((sign) => (
          <button key={sign} type="button" data-operation={sign} aria-pressed={operation === sign} onClick={() => { setOperation(sign); setNote(sign === "-" ? "" : "Try again. Change is what is left after paying: is that combining or taking away?"); }}
            className={`min-h-[56px] rounded-xl border-2 border-b-[5px] px-5 font-[family-name:var(--font-display)] text-[22px] font-black ${operation === sign ? "border-[#0f766e] bg-[#0f766e] text-white" : "border-[#0f766e] bg-white text-[#134e4a]"}`}>
            {dollars(paid)} {sign === "+" ? "+" : "−"} {dollars(cost)}
          </button>
        ))}
      </div>
      <div data-drop-target={operation === "-" && !reached ? "change-track" : undefined} data-change-track className={`flex flex-wrap items-center justify-center gap-3 rounded-xl border-2 border-[#cdebe4] bg-[#fbfefd] p-4 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 ${operation === "-" ? "" : "opacity-55"}`}>
        <div className="flex flex-col items-center gap-1.5">
          <div className="rounded-xl border-[2.5px] border-[#f59e0b] bg-[#fff7e6] px-5 py-3 text-[22px] font-extrabold capitalize text-[#92400e]">{plan.item}</div>
          <div className="rounded-[10px] bg-[#f59e0b] px-3 py-0.5 text-[20px] font-extrabold text-white">{dollars(cost)}</div>
        </div>
        {coins.map((value, index) => (
          <div key={index} className="flex flex-col items-center gap-1">
            <button type="button" disabled={index !== coins.length - 1} aria-label={`Take the ${moneyPieceFor(value)!.label} back`} onClick={() => { setNote(""); setCoins(coins.slice(0, -1)); }} className="rounded-xl disabled:cursor-default">
              <MoneyArt value={value} />
            </button>
            <span className="rounded-[10px] bg-[#0d2b27] px-2.5 py-0.5 text-[18px] font-extrabold text-white">{dollars(coins.slice(0, index + 1).reduce((sum, coin) => sum + toCents(coin), cost))}</span>
          </div>
        ))}
        <div className="flex flex-col items-center gap-1.5">
          <div className={`grid h-[74px] min-w-[110px] place-items-center rounded-xl border-[2.5px] px-3 text-center text-[17px] font-bold ${reached ? "border-[#16a34a] bg-[#f0fdf4] text-[#166534]" : "border-dashed border-[#9fd9cf] bg-white text-[#6b8f88]"}`}>{reached ? "Paid!" : "Drop a coin"}</div>
          <span className="rounded-[10px] bg-[#0f766e] px-2.5 py-0.5 text-[18px] font-extrabold text-white">Paid {dollars(paid)}</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3">
        <span className="text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">2 · Count up</span>
        {offered.map((piece) => (
          <DragPiece key={piece.value} label={`A ${piece.label} ${piece.type}. Drag it onto the line, or tap to add it`} accepts={(target) => target === "change-track"} disabled={operation !== "-" || reached} onPlace={() => add(piece.value)} className="rounded-xl disabled:opacity-40">
            <MoneyArt value={piece.value} />
          </DragPiece>
        ))}
        <span aria-live="polite" className={`min-w-[200px] flex-1 text-[17px] font-bold ${note ? "text-[#b45309]" : "text-[#3f5f59]"}`}>
          {note || (operation !== "-" ? "Choose the number sentence first." : reached ? `Counted up from ${dollars(cost)} to ${dollars(paid)}. The coins you added are the change.` : `Start at ${dollars(cost)} and add coins until you reach ${dollars(paid)}.`)}
        </span>
        <DragSecondaryButton onClick={() => { setCoins([]); setNote(""); }} disabled={!coins.length}>Start again</DragSecondaryButton>
      </div>
      <ResponseRow response={plan.response} label="Change:" cents ready={reached} waitingNote="The answers wake up when you have counted up to the money paid." onCorrect={onCorrect} onWrong={onWrong} />
    </div>
  );
}
