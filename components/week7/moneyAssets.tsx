"use client";

/* eslint-disable @next/next/no-img-element */

import { COINS, moneyClass } from "@/lib/money-pieces";

export function renderCoins(amount: number) {
  let remaining = amount;
  const picks: Array<{
    value: number;
    src: string;
    label: string;
    type: "coin" | "note";
  }> = [];
  for (const coin of COINS) {
    while (remaining >= coin.value) {
      picks.push(coin);
      remaining -= coin.value;
    }
  }
  if (picks.length === 0) return <div className="text-sm text-slate-500">$0</div>;

  return (
    <div className="flex flex-wrap items-center gap-3">
      {picks.map((coin, i) => (
        <img
          key={`${coin.value}-${i}`}
          src={coin.src}
          alt={coin.label}
          className={moneyClass(coin)}
        />
      ))}
    </div>
  );
}
