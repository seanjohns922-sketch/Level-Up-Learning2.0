"use client";

import { useState } from "react";

export default function ArrayVisual({
  rows,
  cols,
  highlightedRows,
  title = "Grouped set model",
  rotatable = false,
  splitAfterColumns,
  leftOver = 0,
  coveredColumns = false,
  noHelp = false,
  hideCount = false,
  compact = false,
}: {
  rows: number;
  cols: number;
  highlightedRows?: number[];
  title?: string;
  rotatable?: boolean;
  splitAfterColumns?: number;
  /** Extra items that do not fill a whole row, shown as a short last row. */
  leftOver?: number;
  /** Shows every row but covers what is in it, so the number of columns is worked out, not counted. */
  coveredColumns?: boolean;
  /**
   * A no-help quiz: no count under the array, smaller dots so a tall array fits, and a split array
   * arrives whole, with no part products or equation; the child taps between two columns to cut it.
   */
  noHelp?: boolean;
  /** No "rows of" count under the array (the count would answer the question). */
  hideCount?: boolean;
  /** Tighter rows, so a tall array (up to 8 rows and a left-over row) sits beside the answer choices with nothing to scroll at 1180x820. */
  compact?: boolean;
}) {
  const [turned, setTurned] = useState(false);
  const [cutAfter, setCutAfter] = useState<number | null>(null);
  const [selectedPart, setSelectedPart] = useState<"left" | "right" | null>(null);
  const highlighted = new Set(highlightedRows ?? []);
  const displayRows = turned ? cols : rows;
  const displayCols = turned ? rows : cols;
  const hasSplit = !noHelp && !turned
    && splitAfterColumns != null
    && splitAfterColumns > 0
    && splitAfterColumns < displayCols;
  const rightColumns = hasSplit ? displayCols - splitAfterColumns : 0;

  function partition(part: "left" | "right", columns: number) {
    const selected = selectedPart === part;
    const dimmed = selectedPart != null && !selected;
    const colour = part === "left" ? "bg-teal-600" : "bg-violet-500";
    return (
      <button
        type="button"
        onClick={() => setSelectedPart((current) => current === part ? null : part)}
        aria-pressed={selected}
        aria-label={`Select the ${part === "left" ? "teal" : "violet"} ${displayRows} by ${columns} section`}
        className={[
          "rounded-2xl border-2 bg-white p-3 shadow-sm transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200",
          selected ? "scale-[1.02] border-violet-400 shadow-md" : "border-transparent hover:border-teal-200",
          dimmed ? "opacity-45" : "opacity-100",
        ].join(" ")}
      >
        <span className="flex flex-col gap-2">
          {Array.from({ length: displayRows }).map((_, r) => (
            <span key={r} className="flex gap-2 rounded-lg bg-slate-50 px-2 py-1">
              {Array.from({ length: columns }).map((__, c) => (
                <span key={`${r}-${c}`} className={`h-5 w-5 rounded-full ${colour}`} />
              ))}
            </span>
          ))}
        </span>
        <span className={`mt-3 block text-sm font-black ${part === "left" ? "text-teal-800" : "text-violet-800"}`}>
          {displayRows} × {columns}
        </span>
      </button>
    );
  }

  return (
    <div className="mt-4 max-w-full overflow-x-auto rounded-2xl border border-teal-100 bg-teal-50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-bold uppercase tracking-wide text-teal-700">
          {title}
        </div>
        {rotatable ? (
          <button
            type="button"
            onClick={() => setTurned((current) => !current)}
            aria-pressed={turned}
            className="rounded-xl border border-teal-300 bg-white px-4 py-2 text-sm font-black text-teal-800 shadow-sm transition hover:-translate-y-0.5 hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-200"
          >
            ↻ Turn array
          </button>
        ) : null}
      </div>
      {coveredColumns ? (
        <div className="inline-flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm" aria-label={`${rows} rows, with what is in each row covered`}>
          {Array.from({ length: rows }).map((_, r) => (
            <div key={r} className="flex items-center gap-2 rounded-xl bg-slate-50 px-2 py-1">
              <div className="h-5 w-5 rounded-full bg-teal-600" />
              <div className="flex h-5 w-44 items-center justify-center rounded-full border-2 border-dashed border-amber-400 bg-amber-50 text-xs font-black text-amber-700">?</div>
            </div>
          ))}
        </div>
      ) : hasSplit ? (
        <div className="flex flex-wrap items-stretch gap-4" aria-label={`${displayRows} by ${displayCols} array split after 10 columns`}>
          {partition("left", splitAfterColumns)}
          {partition("right", rightColumns)}
        </div>
      ) : noHelp ? (
        <CuttableGrid rows={displayRows} cols={displayCols} cuttable={splitAfterColumns != null && !turned} cutAfter={cutAfter} onCut={setCutAfter} />
      ) : (
        <div
          key={`${displayRows}-${displayCols}`}
          data-array-grid
          className={`inline-flex flex-col rounded-2xl bg-white shadow-sm transition-all duration-300 ${compact ? "gap-1 p-2" : "gap-3 p-4"}`}
        >
          {Array.from({ length: displayRows }).map((_, r) => {
            const isHighlighted = highlighted.has(r);
            return (
              <div
                key={r}
                className={[
                  compact ? "flex gap-2 rounded-xl px-2 transition" : "flex gap-2 rounded-xl px-2 py-1 transition",
                  isHighlighted ? "bg-amber-100 ring-2 ring-amber-300" : "bg-slate-50",
                ].join(" ")}
              >
                {Array.from({ length: displayCols }).map((__, c) => (
                  <div
                    key={`${r}-${c}`}
                    className={[
                      "h-5 w-5 rounded-full",
                      isHighlighted ? "bg-amber-500" : "bg-teal-600",
                    ].join(" ")}
                  />
                ))}
              </div>
            );
          })}
          {leftOver > 0 && !turned ? (
            <div className={`flex gap-2 rounded-xl border-2 border-dashed border-amber-300 px-2 ${compact ? "py-px" : "py-1"}`} aria-label={`${leftOver} left over`}>
              {Array.from({ length: leftOver }).map((__, c) => <div key={`left-${c}`} className="h-5 w-5 rounded-full bg-amber-500" />)}
            </div>
          ) : null}
        </div>
      )}
      {noHelp || hideCount ? null : <div className="mt-3 text-sm font-bold text-teal-800" aria-live="polite">
        {coveredColumns ? `${rows} rows · ? in each row` : `${displayRows} rows of ${displayCols}`}{leftOver > 0 && !turned ? ` and ${leftOver} more` : ""}
        {rotatable ? (turned ? " — turned" : " — original") : null}
      </div>}
      {hasSplit ? (
        <div className="mt-3">
          <div className="inline-flex flex-wrap items-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-base font-black text-white">
            <span>{displayRows} × {displayCols}</span>
            <span className="text-cyan-300">=</span>
            <span className="text-teal-300">({displayRows} × {splitAfterColumns})</span>
            <span className="text-cyan-300">+</span>
            <span className="text-violet-300">({displayRows} × {rightColumns})</span>
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-600" aria-live="polite">
            {selectedPart === "left"
              ? `Teal section selected: ${displayRows} rows × ${splitAfterColumns} columns.`
              : selectedPart === "right"
                ? `Violet section selected: ${displayRows} rows × ${rightColumns} columns.`
                : "Tap either coloured section to isolate that partial product."}
          </p>
        </div>
      ) : null}
    </div>
  );
}

/**
 * A no-help array: small dots in rows, and (for a split question) a thin gap between every two columns
 * that the child taps to cut the array there. The cut is the child's own working: it is never marked,
 * and no part is labelled or counted for them.
 */
function CuttableGrid({ rows, cols, cuttable, cutAfter, onCut }: { rows: number; cols: number; cuttable: boolean; cutAfter: number | null; onCut: (after: number | null) => void }) {
  return (
    <div className="inline-flex flex-col gap-1 rounded-2xl bg-white p-3 shadow-sm" data-array-grid aria-label={cuttable ? "An array of dots. Tap between two columns to cut it." : "An array of dots"}>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center rounded-lg bg-slate-50 px-1.5">
          {Array.from({ length: cols }).map((__, c) => (
            <span key={c} className="flex items-center">
              <span className={`h-3.5 w-3.5 rounded-full ${cutAfter !== null && c >= cutAfter ? "bg-violet-500" : "bg-teal-600"}`} />
              {c < cols - 1 ? (
                cuttable ? (
                  <button type="button" tabIndex={r === 0 ? 0 : -1} aria-hidden={r > 0 || undefined} aria-label={`Cut after ${c + 1} columns`} aria-pressed={cutAfter === c + 1}
                    onClick={() => onCut(cutAfter === c + 1 ? null : c + 1)}
                    className="flex h-[18px] w-3 items-center justify-center focus-visible:outline-none">
                    <span className={`h-[18px] rounded-full ${cutAfter === c + 1 ? "w-1 bg-slate-900" : "w-px bg-transparent hover:bg-slate-300"}`} />
                  </button>
                ) : <span className="w-2" />
              ) : null}
            </span>
          ))}
        </div>
      ))}
      {cuttable ? <p className="mt-1 text-xs font-bold text-slate-600">{cutAfter === null ? "Tap between two columns to cut the array." : "Tap the cut again to remove it, or tap somewhere else to move it."}</p> : null}
    </div>
  );
}
