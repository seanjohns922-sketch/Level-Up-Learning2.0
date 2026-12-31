"use client";

import { useEffect, useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragSecondaryButton } from "@/components/drag/DragTaskKit";
import { MoneyPicture } from "@/components/week7/MoneyMakeAmount";
import { COINS } from "@/lib/money-pieces";
import { speak } from "@/lib/speak";

const coinFor = (value: number) => COINS.find((coin) => coin.value === value)!;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/**
 * Pay into the purse (the Level 1 purse, with real Australian money): each price gets its own
 * pocket, filled in turn by dragging notes and coins from the tray (or tapping them). A pocket
 * takes no more than its price, and the purse total counts on as each one is paid. The final
 * total is the answer, so once every price is paid it shows as "$?" and is not said (L2-NN-02).
 */
export default function PricePurse({ prices, onReady }: { prices: Array<{ item: string; price: number }>; onReady: (ready: boolean) => void }) {
  const [paid, setPaid] = useState<number[][]>(() => prices.map(() => []));
  const [note, setNote] = useState("");
  const active = paid.findIndex((coins, index) => sum(coins) < prices[index]!.price);
  const ready = active < 0;
  const total = sum(paid.flat());
  useEffect(() => onReady(ready), [ready, onReady]);
  const tray = COINS.filter((coin) => coin.value <= Math.max(5, ...prices.map((entry) => entry.price)));

  function pay(value: number) {
    if (ready) return;
    const { item, price } = prices[active]!;
    if (sum(paid[active]!) + value > price) return setNote(`That is more than $${price} for the ${item}. Try a smaller coin.`);
    setNote("");
    const next = paid.map((coins, index) => (index === active ? [...coins, value] : coins));
    setPaid(next);
    const allPaid = next.every((coins, index) => sum(coins) === prices[index]!.price);
    if (sum(next[active]!) === price && !allPaid) void speak(`${sum(next.flat())} dollars`);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        {/* Wide enough for every note and coin on one line, so the tray is no taller than the purse. */}
        <div className="flex flex-col gap-2 lg:w-[380px] lg:shrink-0">
          <div className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#3f5f59]">Money tray · drag or tap</div>
          <div className="flex flex-wrap gap-2.5">
            {tray.map((coin) => (
              <DragPiece key={coin.value} label={`${coin.label} ${coin.type}. Tap to pay it in`} disabled={ready} onPlace={() => pay(coin.value)} accepts={(id) => id === "purse"} className="flex min-w-[90px] flex-col items-center gap-1 rounded-xl border-2 border-[#cdebe4] bg-white px-3 py-2 disabled:opacity-40">
                <MoneyPicture piece={coin} />
                <span className="text-[16px] font-extrabold">{coin.label}</span>
              </DragPiece>
            ))}
          </div>
        </div>
        <div data-drop-target="purse" data-price-purse className="flex flex-1 flex-col gap-2 rounded-xl border-[3px] border-dashed border-[#0f9f8f] bg-[#e6fbf6] p-3 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300">
          {/* The purse total sits on the purse's own top line, so the board is short enough for the choices to fit. */}
          <div className="flex items-center justify-between gap-3">
            <div className="text-[15px] font-extrabold uppercase tracking-[0.12em] text-[#0f766e]">Purse</div>
            <div className="rounded-xl bg-[#0d2b27] px-4 py-1 text-[22px] font-extrabold text-white">Purse: ${ready ? "?" : total}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            {prices.map(({ item, price }, index) => {
              const coins = paid[index]!;
              const done = sum(coins) === price;
              return (
                <div key={index} data-pocket={done ? "paid" : index === active ? "open" : "waiting"} className={`flex min-w-[150px] flex-1 flex-col gap-1.5 rounded-xl border-2 bg-white p-2 ${done ? "border-[#5eead4]" : index === active ? "border-[#f97316]" : "border-[#cdebe4] opacity-70"}`}>
                  <div className="flex items-center justify-between gap-2 text-[15px] font-extrabold capitalize text-[#134e4a]"><span>{item}</span><span className="rounded-lg bg-[#f59e0b] px-2 text-white">${price}</span></div>
                  <div className="flex min-h-[52px] flex-wrap items-center gap-1">
                    {coins.map((value, coinIndex) => {
                      const last = index === active && coinIndex === coins.length - 1;
                      return (
                        <button key={coinIndex} type="button" disabled={!last} aria-label={last ? `Take the ${coinFor(value).label} back` : coinFor(value).label} onClick={() => setPaid(paid.map((list, i) => (i === index ? list.slice(0, -1) : list)))} className="disabled:opacity-100">
                          {/* zoom (not a scale transform) so a paid coin takes up only its drawn size and the pocket stays short */}
                          <span className="block" style={{ zoom: 0.6 }}><MoneyPicture piece={coinFor(value)} /></span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-[14px] font-bold text-[#3f5f59]">{done ? "Paid!" : index === active ? `$${sum(coins)} of $${price}` : "Next"}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f0fbf8] px-4 py-2.5">
        <span aria-live="polite" className="text-[17px] font-bold text-[#3f5f59]">{note || (ready ? "Every price is paid. How much altogether?" : `Pay $${prices[active]!.price} for the ${prices[active]!.item}.`)}</span>
        <DragSecondaryButton onClick={() => { setPaid(prices.map(() => [])); setNote(""); }} disabled={!total}>Empty purse</DragSecondaryButton>
      </div>
    </div>
  );
}
