"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragHintBar, DragSecondaryButton, DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";
import { COINS, moneyClass } from "@/lib/money-pieces";
import type { MixedWordProblemQuestion } from "@/data/activities/year2/lessonEngine";

function Arrow() {
  return (
    <svg aria-hidden width="34" height="20" viewBox="0 0 34 20" className="shrink-0">
      <path d="M2 10h26M22 4l7 6-7 6" fill="none" stroke="#0f9f8f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const coinFor = (value: number) => COINS.find((coin) => coin.value === value)!;

/**
 * Giving change by counting up: start at the price and drag coins until the running total reaches
 * the money paid, then type how much was added. Coins that would pass the payment are refused.
 */
export default function CountUpChange({ prompt, answer, countUp, answerLabel = "Your change", onCorrect, onWrong }: {
  prompt: string;
  /** What the counted-up amount is called: change given, or money still needed. */
  answerLabel?: string;
  answer: number;
  countUp: NonNullable<MixedWordProblemQuestion["countUp"]>;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const { item, cost, payment } = countUp;
  const [coins, setCoins] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const running = coins.reduce((sum, value) => sum + value, cost);
  const reached = running === payment;
  // The $1 and $2 coins always; the $5 note only when the gap is big enough for it.
  const offered = COINS.filter((coin) => coin.value <= 2 || (coin.value === 5 && payment - cost >= 5));
  const totals = coins.map((_, index) => coins.slice(0, index + 1).reduce((sum, value) => sum + value, cost));

  function add(value: number) {
    if (reached) return;
    if (running + value > payment) return setNote(`That would go past $${payment}. Try a smaller coin.`);
    setNote("");
    setCoins((current) => [...current, value]);
  }

  function submit(typed: number) {
    if (typed === answer) onCorrect?.();
    else onWrong?.(`$${typed}`);
  }

  return (
    <DragTaskCard badge="Count up" prompt={prompt}>
      <div data-drop-target="track" className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-[#cdebe4] bg-[#fbfefd] p-4">
        <div className="flex flex-col items-center gap-1.5">
          <div className="rounded-xl border-[2.5px] border-[#f59e0b] bg-[#fff7e6] px-5 py-4 text-[24px] font-extrabold capitalize text-[#92400e]">{item}</div>
          <div className="rounded-[10px] bg-[#f59e0b] px-3.5 py-1 text-[22px] font-extrabold text-white">${cost}</div>
        </div>
        {coins.map((value, index) => {
          const coin = coinFor(value);
          const last = index === coins.length - 1;
          return (
            <div key={index} className="flex items-center gap-2.5">
              <Arrow />
              <div className="flex flex-col items-center gap-1.5">
                <button type="button" disabled={!last} aria-label={last ? `Take the ${coin.label} back` : coin.label} onClick={() => { setNote(""); setCoins((current) => current.slice(0, -1)); }} className="grid h-24 w-28 place-items-center rounded-xl border-[2.5px] border-[#0f9f8f] bg-[#f0fbf8] disabled:opacity-100">
                  <img src={coin.src} alt="" draggable={false} className={moneyClass(coin)} />
                </button>
                <div className="rounded-[10px] bg-[#0d2b27] px-3.5 py-1 text-[22px] font-extrabold text-white">${totals[index]}</div>
              </div>
            </div>
          );
        })}
        {!reached ? (
          <div className="flex items-center gap-2.5">
            <Arrow />
            <div className="flex flex-col items-center gap-1.5">
              <div className="grid h-24 w-28 place-items-center rounded-xl border-[2.5px] border-dashed border-[#9fd9cf] bg-white text-center text-sm font-bold text-[#6b8f88]">Drop a coin</div>
              <div className="rounded-[10px] border-2 border-dashed border-[#9fd9cf] px-3.5 py-0.5 text-[22px] font-extrabold text-[#6b8f88]">${payment}</div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <div className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#3f5f59]">Coins to drag</div>
        {offered.map((coin) => (
          <DragPiece key={coin.value} label={`${coin.label}. Tap to count it on`} disabled={reached} onPlace={() => add(coin.value)} accepts={(id) => id === "track"} className="rounded-xl border-2 border-[#cdebe4] bg-white px-3.5 py-2 disabled:opacity-40">
            <img src={coin.src} alt="" draggable={false} className={moneyClass(coin)} />
          </DragPiece>
        ))}
      </div>

      <DragHintBar actions={<DragSecondaryButton onClick={() => { setCoins([]); setNote(""); }} disabled={coins.length === 0}>Start again</DragSecondaryButton>}>
        <span aria-live="polite">{note || (reached ? `You counted up to $${payment}. How much did you add?` : `Drag coins to count up from $${cost} to $${payment}. Tap the last coin to take it back.`)}</span>
      </DragHintBar>

      <TypedAnswerRow
        key={prompt}
        label={`${answerLabel} in dollars`}
        before={<>{answerLabel} <span className="ml-2 text-[34px]">$</span></>}
        ready={reached}
        waitingNote={`The answer box opens when you reach $${payment}.`}
        onSubmit={submit}
      />
    </DragTaskCard>
  );
}
