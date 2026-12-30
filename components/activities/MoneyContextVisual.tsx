"use client";

/* eslint-disable @next/next/no-img-element */

import type { MoneyVisualData } from "@/data/activities/year2/lessonEngine";

function formatDollars(value: number) {
  return `$${value.toFixed(2)}`;
}

function sumMoneyPieces(
  pieces: Array<{
    value: number;
  }>,
) {
  return pieces.reduce((total, piece) => total + piece.value, 0);
}

function sumReceiptLines(
  lines: Array<{
    price: number;
    quantity?: number;
  }>,
) {
  return lines.reduce((total, line) => total + line.price * (line.quantity ?? 1), 0);
}

function MoneyPiece({
  label,
  kind,
  value,
}: {
  label: string;
  kind: "coin" | "note";
  value: number;
}) {
  const src =
    kind === "note"
      ? {
          5: "/coins/note-5.png",
          10: "/coins/note-10.png",
          20: "/coins/note-20.png",
          50: "/coins/note-50.png",
          100: "/coins/note-100.png",
        }[value]
      : (
          {
            2: "/coins/coin-2.png",
            1: "/coins/coin-1.png",
            0.5: "/coins/coin-50c.png",
            0.2: "/coins/coin-20c.png",
            0.1: "/coins/coin-10c.png",
            0.05: "/coins/coin-5c.png",
          } as Record<number, string>
        )[value];

  if (src) {
    return (
      <img
        src={src}
        alt={label}
        className={
          kind === "note"
            ? "h-16 w-auto rounded-lg object-contain shadow-sm"
            : "h-14 w-14 rounded-full object-contain shadow-sm"
        }
      />
    );
  }

  if (kind === "note") {
    return (
      <div className="flex h-16 w-28 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-100 text-lg font-black text-emerald-900 shadow-sm">
        {label}
      </div>
    );
  }

  return (
    <div className="flex h-16 w-16 items-center justify-center rounded-full border border-amber-300 bg-amber-100 text-base font-black text-amber-900 shadow-sm">
      {label}
    </div>
  );
}

export default function MoneyContextVisual({
  visual,
}: {
  visual: MoneyVisualData;
}) {
  if (visual.type === "shopping_list") {
    // Only show the type column when it tells items apart.
    const showType = visual.items.some((item) => item.detail && item.detail !== "Standard");
    // A long shop price board (Level 4 Week 8) splits into two columns, so the question and answer stay on screen.
    const half = Math.ceil(visual.items.length / 2);
    const long = Boolean(visual.boardLabel) && visual.items.length > 6;
    const budgetChip = visual.budget ? (
      <div className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-sm font-black text-amber-900">
        Budget: {formatDollars(visual.budget)}
      </div>
    ) : null;
    const columns = long ? [visual.items.slice(0, half), visual.items.slice(half)] : [visual.items];
    // The long board is drawn compact, and its two halves sit side by side only when its own box is
    // wide enough: beside the money workspace it is one tidy column.
    return (
      <div className={long ? "@container rounded-2xl border border-teal-100 bg-teal-50 p-3" : "mt-4 rounded-2xl border border-teal-100 bg-teal-50 p-4"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wide text-teal-700">
            {visual.boardLabel ? `${visual.title} Price Board` : visual.title}
          </div>
          {long && visual.budget ? budgetChip : null}
        </div>
        <div className={long ? "mt-2 rounded-2xl bg-white p-2 shadow-sm" : "mt-3 rounded-2xl bg-white p-4 shadow-sm"}>
          {!long && visual.budget ? <div className="mb-3">{budgetChip}</div> : null}
          <div className={`grid ${long ? "@2xl:grid-cols-2 @2xl:gap-2" : "gap-3"}`}>
            {columns.map((items, column) => (
              <div key={column} className="overflow-hidden rounded-xl border border-slate-100">
                {/* One column reads as one table: the second half's heading shows only when the halves sit side by side. */}
                <div className={`${long && column > 0 ? "hidden @2xl:grid" : "grid"} ${showType ? "grid-cols-[1.4fr_1fr_88px]" : "grid-cols-[1fr_88px]"} bg-slate-50 px-3 ${long ? "py-1" : "py-2"} text-xs font-black uppercase tracking-wide text-slate-500`}>
                  <div>Item</div>
                  {showType ? <div>Type</div> : null}
                  <div className="text-right">Price</div>
                </div>
                {items.map((item) => (
                  <div
                    key={`${item.label}-${item.price}-${item.quantity ?? 1}`}
                    className={`grid ${showType ? "grid-cols-[1.4fr_1fr_88px]" : "grid-cols-[1fr_88px]"} items-center border-t border-slate-100 px-3 ${long ? "py-0.5" : "py-3"}`}
                  >
                    <div className="text-base font-black text-slate-900">{item.label}</div>
                    {showType ? <div className="text-sm text-slate-500">{item.detail ?? "Standard"}</div> : null}
                    <div className="text-right text-sm font-black text-slate-700">
                      {formatDollars(item.price)}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (visual.type === "australian_money") {
    const showItem = Boolean(visual.itemLabel);
    // A total-cost question hands over no money, so it shows only the item.
    const showMoney = visual.pieces.length > 0;
    return (
      <div className="mt-4 rounded-2xl border border-teal-100 bg-teal-50 p-4">
        <div className="text-xs font-bold uppercase tracking-wide text-teal-700">
          {visual.boardLabel ? `${visual.title} Shop Board` : visual.title}
        </div>
        <div className={`mt-3 grid gap-4 ${showItem && showMoney ? "md:grid-cols-[1.2fr_0.9fr]" : ""}`}>
          {showItem ? (
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="text-sm font-bold text-slate-600">Shop item</div>
              <div className="mt-2 text-xl font-black text-slate-900">{visual.itemLabel}</div>
              <div className="mt-1 text-sm text-slate-500">
                {visual.itemDetail ? `${visual.itemDetail} • ` : ""}
                {visual.quantity ? `${visual.quantity} × ${formatDollars(visual.itemPrice ?? 0)}` : formatDollars(visual.itemPrice ?? 0)}
              </div>
            </div>
          ) : null}
          {showMoney ? <div className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="text-sm font-bold text-slate-600">Money shown</div>
            <div className="mt-3 flex flex-wrap gap-3">
              {visual.pieces.map((piece, index) => (
                <MoneyPiece
                  key={`${piece.label}-${index}`}
                  label={piece.label}
                  kind={piece.kind}
                  value={piece.value}
                />
              ))}
            </div>
            {visual.hideTotal ? null : (
              <div className="mt-3 text-sm font-semibold text-slate-500">
                Total shown: {formatDollars(sumMoneyPieces(visual.pieces))}
              </div>
            )}
          </div> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-2xl border border-teal-100 bg-teal-50 p-4">
      <div className="text-xs font-bold uppercase tracking-wide text-teal-700">
        {visual.boardLabel ? `${visual.title} Receipt` : visual.title}
      </div>
      <div className="mt-3 rounded-2xl bg-white p-4 shadow-sm">
        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <div className="grid min-w-[340px] grid-cols-[1.25fr_52px_72px_88px] bg-slate-50 px-3 py-2 text-xs font-black uppercase tracking-wide text-slate-500">
            <div>Item</div>
            <div>Qty</div>
            <div className="text-right">Unit</div>
            <div className="text-right">Total</div>
          </div>
          {visual.lines.map((line) => (
            <div
              key={`${line.label}-${line.price}-${line.quantity ?? 1}`}
              className="grid min-w-[340px] grid-cols-[1.25fr_52px_72px_88px] items-center border-t border-slate-100 px-3 py-3"
            >
              <div>
                <div className="text-base font-black text-slate-900">{line.label}</div>
                <div className="text-xs text-slate-500">{line.detail ?? ""}</div>
              </div>
              <div className="text-sm font-bold text-slate-600">{line.quantity ?? 1}</div>
              <div className="text-right text-sm font-bold text-slate-500">
                {formatDollars(line.price)}
              </div>
              <div className="text-right text-sm font-black text-slate-700">
                {visual.hideComputedTotals ? "____" : formatDollars(line.price * (line.quantity ?? 1))}
              </div>
            </div>
          ))}
          <div className="grid min-w-[340px] grid-cols-[1.25fr_52px_72px_88px] items-center border-t border-slate-200 bg-slate-50/70 px-3 py-3">
            <div className="text-sm font-black uppercase tracking-wide text-slate-700">
              Total Cost
            </div>
            <div />
            <div />
            <div className="text-right text-base font-black text-slate-900">
              {visual.hideComputedTotals ? "____" : formatDollars(sumReceiptLines(visual.lines))}
            </div>
          </div>
        </div>
        {visual.payment ? (
          <div className="mt-4 inline-flex rounded-full bg-amber-100 px-3 py-1 text-sm font-black text-amber-900">
            Payment: {formatDollars(visual.payment)}
          </div>
        ) : null}
      </div>
    </div>
  );
}
