"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragCheckButton, DragSecondaryButton, DragTaskCard } from "@/components/drag/DragTaskKit";
import { COINS, moneyClass, type MoneyPiece } from "@/lib/money-pieces";

/** Enough room for $20 in $1 coins; past that the purse is just being filled for fun. */
const PURSE_LIMIT = 20;

export function MoneyPicture({ piece }: { piece: MoneyPiece }) {
  return <img src={piece.src} alt="" draggable={false} className={moneyClass(piece)} />;
}

/**
 * Make an amount with real Australian money: drag notes and coins from the tray into the purse,
 * and drag them back out (or tap them) to take them away. The running total shows as they go.
 * In a weekly quiz the total and Check are hidden, and the purse is marked as it stands.
 */
export default function MoneyMakeAmount({
  target,
  allowTen = false,
  hideCheck = false,
  hideTotal = false,
  onAttempt,
  onCorrect,
  onWrong,
}: {
  target: number;
  allowTen?: boolean;
  hideCheck?: boolean;
  hideTotal?: boolean;
  onAttempt?: () => void;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [purse, setPurse] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const total = purse.reduce((sum, value) => sum + value, 0);
  const tray = COINS.filter((coin) => coin.value <= (allowTen ? 10 : 5));
  const prompt = `Put $${target} in the purse.`;

  // A quiz has no Check button, so every change to the purse is the child's current answer.
  const touched = useRef(false);
  useEffect(() => {
    if (!hideCheck || !touched.current) return;
    if (total === target) onCorrect?.();
    else onWrong?.(`$${total}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hideCheck, total, target]);

  function change(next: (current: number[]) => number[]) {
    touched.current = true;
    onAttempt?.();
    setNote("");
    setPurse(next);
  }

  function add(value: number) {
    if (purse.length >= PURSE_LIMIT) return setNote("The purse is full. Take some money out first.");
    change((current) => [...current, value]);
  }

  function check() {
    if (total === target) onCorrect?.();
    else onWrong?.(`$${total}`);
  }

  return (
    <DragTaskCard badge="Make the amount" prompt={prompt}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-stretch">
        <div data-drop-target="tray" className="flex flex-1 flex-col gap-3 rounded-xl">
          <div className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#3f5f59]">Money tray · drag as many as you need</div>
          <div className="flex flex-wrap gap-3">
            {tray.map((coin) => (
              <DragPiece key={coin.value} label={`${coin.label} ${coin.type}. Tap to put it in the purse`} onPlace={() => add(coin.value)} accepts={(id) => id === "purse"} className="flex min-w-[110px] flex-col items-center gap-1 rounded-xl border-2 border-[#cdebe4] bg-white px-4 py-3">
                <MoneyPicture piece={coin} />
                <span className="text-[18px] font-extrabold">{coin.label}</span>
              </DragPiece>
            ))}
          </div>
        </div>

        <div data-drop-target="purse" className="flex flex-col items-center gap-3 rounded-xl border-[3px] border-dashed border-[#0f9f8f] bg-[#e6fbf6] p-4 lg:w-[420px] lg:shrink-0">
          <div className="text-[15px] font-extrabold uppercase tracking-[0.12em] text-[#0f766e]">Purse</div>
          <div className="flex min-h-[110px] w-full flex-wrap content-center items-center justify-center gap-2">
            {purse.length === 0 ? <span className="text-base font-bold text-[#6b8f88]">Drop money here</span> : purse.map((value, index) => {
              const coin = COINS.find((c) => c.value === value)!;
              return (
                <DragPiece key={index} label={`${coin.label} in the purse. Tap to take it out`} onPlace={() => change((current) => current.filter((_, i) => i !== index))} accepts={(id) => id === "tray"} className="rounded-lg">
                  <MoneyPicture piece={coin} />
                </DragPiece>
              );
            })}
          </div>
          {!hideTotal ? <div className="rounded-xl bg-[#0d2b27] px-5 py-2 text-[24px] font-extrabold text-white">Total: ${total}</div> : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3">
        <div className="text-lg font-bold text-[#3f5f59]" aria-live="polite">{note || "Drag money out of the purse, or tap it, to take it back."}</div>
        <div className="flex gap-3">
          <DragSecondaryButton onClick={() => change(() => [])} disabled={purse.length === 0}>Empty purse</DragSecondaryButton>
          {!hideCheck ? <DragCheckButton onClick={check} disabled={purse.length === 0} /> : null}
        </div>
      </div>
    </DragTaskCard>
  );
}
