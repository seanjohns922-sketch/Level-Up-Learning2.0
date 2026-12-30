"use client";

import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import DataIcon from "@/components/statistica/DataIcon";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { useLessonLevel, useLevel1Look } from "@/lib/level1-look";
import { snapBar } from "@/lib/statistica-level3-hands-on";

export type PlotCat = { id: string; label: string; color: string; count: number };

type Props = {
  categories: PlotCat[];
  display: "objects" | "pictures" | "columns";
  // Override each column's height (e.g. build mode); defaults to its count.
  values?: number[];
  // When provided, each whole column is a big tap target.
  onColumnClick?: (id: string, index: number) => void;
  selectedIds?: string[];
  statusById?: Record<string, "correct" | "wrong">;
  // Rendered under each column label (e.g. +/- build controls).
  footer?: (cat: PlotCat, index: number) => ReactNode;
  // Override individual cells (e.g. tappable "extra" marks for the gap task).
  cell?: (cat: PlotCat, cellIndex: number, colIndex: number, cellSize: number) => ReactNode;
  labelReadAloud?: boolean;
  // Force the axis to at least this value so side-by-side plots (compare /
  // variation) share one scale and their bar heights are directly comparable.
  axisMax?: number;
  // Narrower columns/gaps so two plots fit side by side without overflowing.
  dense?: boolean;
  // Gridlines every this many (Level 4 builds in 5s draw a line every 5); defaults to the data's own step.
  axisStep?: number;
  // Level 3 build: drag each bar's top to its value (or tap the height, or use the arrow keys).
  dragBars?: { step: number; disabled: boolean; onChange: (index: number, value: number) => void };
  // The graph's heading ("Favourite Fruit"), so "children" and "days" say what was counted.
  title?: string;
};

// The shared premium data-plot used by every Statistica graph card: column
// tracks, a grounded baseline, interval gridlines and adaptive cell sizing so
// small data gets big icons and tall columns still fit.
export default function StatisticaPlot({ categories, display, values, onColumnClick, selectedIds = [], statusById = {}, footer, cell, labelReadAloud = true, axisMax, dense = false, axisStep, dragBars, title }: Props) {
  const bright = useLevel1Look();
  const lessonLevel = useLessonLevel();
  // Level 1 displays are one-to-one: the pictures are counted, so the axis has no numbers to read (L1-13).
  const levelOne = lessonLevel === 1;
  // Level 3-6 graphs fit iPad screens by being shorter, not by shrinking: wide columns and big labels stay readable.
  const largePlot = lessonLevel !== null && lessonLevel >= 3 && lessonLevel <= 6;
  // Level 2 graphs count to 12, numbered in ones so every count sits on a line (L2-ST-J02), and stay short enough for Check on an iPad (L2-ST-J04).
  const levelTwo = lessonLevel === 2;
  const heights = categories.map((c, i) => values?.[i] ?? c.count);
  const maxVal = Math.max(1, axisMax ?? 0, ...categories.map((c) => c.count), ...heights);
  // Round the axis top up to a whole number of steps so the scale is always
  // consistent (…5, 10, 15) instead of snapping the top gridline to the data's
  // max value (which produced odd labels like 13).
  const step = axisStep ?? (maxVal <= 6 || (levelTwo && maxVal <= 12) ? 1 : maxVal <= 12 ? 2 : maxVal <= 24 ? 5 : 10);
  const rows = Math.ceil(maxVal / step) * step;
  // Columns can pack tighter than object/picture icons, so a tall by-10s scale
  // (rows up to ~40) still renders at the same ~360px height as a small graph.
  const minUnit = display === "columns" ? 9 : 14;
  // Level 1 graphs (10 or fewer per column) stay short enough that Check fits on an iPad.
  const unit = Math.max(minUnit, Math.min(bright ? 46 : 34, Math.floor((largePlot ? 300 : levelOne ? 340 : levelTwo ? 320 : bright ? 420 : 360) / rows)));
  const cellGap = bright ? 0 : Math.max(2, Math.min(6, Math.round(unit * 0.16)));
  const cellSize = unit - cellGap;
  const plotH = rows * unit;
  const isColumns = display === "columns";
  // Levels 4-6 columns widen to fill the card (up to 120px); Level 3 keeps its 84px columns.
  const wideColumns = largePlot && !dense && (lessonLevel ?? 0) >= 4 ? Math.max(84, Math.min(120, Math.floor(620 / Math.max(1, categories.length)) - 20)) : 84;
  const colWidth = isColumns ? (largePlot ? (dense ? 52 : wideColumns) : Math.min(dense ? 38 : 64, cellSize + (dense ? 22 : 40))) : bright ? Math.max(84, cellSize + 22) : cellSize + 22;
  const AXIS = 24;
  const COL_GAP = dense ? 10 : 20; // spacing between columns, so every graph matches
  const stops: number[] = [];
  for (let v = step; v <= rows; v += step) stops.push(v);
  const cellShape = display === "pictures" ? "rounded-full" : "rounded-[3px]";

  // Bright graphs fill each space between two lines with one picture tile, so the top tile reads off the scale.
  const defaultCell = (cat: PlotCat, key: number) =>
    bright && display === "pictures" ? (
      <div key={key} className="grid place-items-center rounded-md" style={{ height: unit - 2, width: "88%", margin: "1px 0", background: `${cat.color}22`, boxShadow: `inset 0 0 0 1.5px ${cat.color}77` }}><DataIcon name={cat.label} color={cat.color} size={Math.round(unit * 0.72)} /></div>
    ) : display === "pictures" ? (
      <div key={key} className="grid place-items-center drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]" style={{ height: cellSize, width: cellSize }}><DataIcon name={cat.label} color={cat.color} size={cellSize} /></div>
    ) : (
      <div key={key} className={`${cellShape} shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]`} style={{ height: cellSize, width: cellSize, background: cat.color }} />
    );

  return (
    <div data-statistica-plot={bright ? "bright" : undefined} data-statistica-plot-size={largePlot ? "large" : undefined} className={`mx-auto ${dense ? (largePlot ? "max-w-[380px]" : "max-w-[300px]") : largePlot ? "max-w-2xl" : "max-w-lg"} rounded-2xl border border-[#f2bc45]/35 bg-gradient-to-b from-[#1c3226] to-[#101d15] ${dense ? "p-3 pt-2" : "p-4 pt-3"} shadow-[inset_0_1px_0_rgba(255,240,199,0.14),0_12px_32px_rgba(0,0,0,0.32)]`}>
      {title ? <div className="mb-2 text-center text-sm font-black uppercase tracking-[0.12em] text-[#fff0c7]" data-plot-title>{title}</div> : null}
      <div className="relative mx-auto" style={{ height: plotH }}>
        {stops.map((v) => (
          <div key={v} className="pointer-events-none absolute right-0 flex items-center" style={{ left: AXIS, bottom: v * unit }}>
            {levelOne ? null : <span className="absolute -translate-x-full -translate-y-1/2 pr-1.5 text-right text-[9px] font-black tabular-nums text-[#f2bc45]/60" style={{ left: 0 }}>{v}</span>}
            <div className="h-px w-full" style={{ borderTop: bright ? "1.5px solid #dbe7d3" : "1px dashed rgba(242,188,69,0.16)" }} />
          </div>
        ))}
        <div className="absolute bottom-0 h-[2px] rounded-full bg-[#f2bc45]/40" style={{ left: AXIS - 4, right: 0 }} />

        <div className="absolute bottom-0 flex items-end justify-center" style={{ left: AXIS, right: 0, height: plotH, gap: COL_GAP }}>
          {categories.map((cat, i) => {
            const value = heights[i]!;
            const status = statusById[cat.id];
            const selected = selectedIds.includes(cat.id);
            const shadow = status === "correct" ? "0 0 0 3px #34d399" : status === "wrong" ? "0 0 0 3px #f87171" : selected ? `0 0 0 3px ${cat.color}` : `inset 0 -3px 0 ${cat.color}66`;
            const track = (
              <div className={`relative flex h-full w-full flex-col-reverse items-center overflow-hidden rounded-t-lg ${isColumns || bright ? "" : "pt-1"}`} style={{ gap: isColumns ? 0 : cellGap, background: bright ? "transparent" : `${cat.color}14` }}>
                {isColumns ? (
                  <div className="w-full rounded-t-md shadow-[inset_0_2px_0_rgba(255,255,255,0.28)]" style={{ height: value * unit, background: `linear-gradient(to top, ${cat.color}, ${cat.color}cc)` }} />
                ) : (
                  Array.from({ length: value }, (_, r) => (cell ? cell(cat, r, i, cellSize) : defaultCell(cat, r)))
                )}
              </div>
            );
            if (dragBars) return (
              <DragBar key={cat.id} label={cat.label} color={cat.color} value={value} max={rows} unit={unit} height={plotH} width={colWidth} shadow={shadow}
                step={dragBars.step} disabled={dragBars.disabled} onChange={(next) => dragBars.onChange(i, next)}>{track}</DragBar>
            );
            return onColumnClick ? (
              <button key={cat.id} type="button" onClick={() => onColumnClick(cat.id, i)} aria-pressed={selected} className="rounded-t-lg transition active:scale-[0.98]" style={{ height: plotH, width: colWidth, boxShadow: shadow }}>{track}</button>
            ) : (
              <div key={cat.id} className="rounded-t-lg" style={{ height: plotH, width: colWidth, boxShadow: shadow }}>{track}</div>
            );
          })}
        </div>
      </div>

      <div className="flex justify-center" style={{ paddingLeft: AXIS, gap: COL_GAP }}>
        {categories.map((cat, i) => (
          <div key={cat.id} className="flex min-w-0 flex-col items-center" style={{ width: colWidth }}>
            <div className="mt-2 flex min-h-[68px] w-full flex-col items-center text-center text-[11px] font-bold leading-tight text-white/90">
              <span className="min-h-[28px] w-full [overflow-wrap:anywhere]">{cat.label}</span>
              {labelReadAloud ? <OptionReadAloudButton text={cat.label} className="mt-1 origin-top scale-75" /> : null}
            </div>
            {footer ? footer(cat, i) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * One column whose top the child drags. Pressing anywhere on the column sets the bar to that height,
 * so a tap works as well as a drag; it then follows the finger and clicks onto whole steps. The value
 * rides on the bar's top. Only the moving bar re-renders, once a frame at most, for old iPads.
 */
function DragBar({ label, color, value, max, unit, height, width, shadow, step, disabled, onChange, children }: {
  label: string; color: string; value: number; max: number; unit: number; height: number; width: number; shadow: string;
  step: number; disabled: boolean; onChange: (value: number) => void; children: ReactNode;
}) {
  // Measured on screen, so a zoomed graph (short iPad screens) still maps the finger to the right value.
  const drag = useRef<{ id: number; bottom: number; perUnit: number; frame: number; next: number } | null>(null);
  const valueAt = (clientY: number, d: { bottom: number; perUnit: number }) => snapBar((d.bottom - clientY) / d.perUnit, step, max);
  const push = (next: number) => {
    const d = drag.current;
    if (!d) return;
    d.next = next;
    if (!d.frame) d.frame = requestAnimationFrame(() => { d.frame = 0; onChange(d.next); });
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const box = event.currentTarget.getBoundingClientRect();
    const d = { id: event.pointerId, bottom: box.bottom, perUnit: box.height / max, frame: 0, next: value };
    drag.current = d;
    push(valueAt(event.clientY, d));
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d && d.id === event.pointerId) push(valueAt(event.clientY, d));
  };
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    if (d.frame) { cancelAnimationFrame(d.frame); onChange(d.next); }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const delta = event.key === "ArrowUp" || event.key === "ArrowRight" ? step : event.key === "ArrowDown" || event.key === "ArrowLeft" ? -step : 0;
    if (!delta) return;
    event.preventDefault();
    onChange(snapBar(value + delta, step, max));
  };
  return (
    <div role="slider" tabIndex={disabled ? -1 : 0} aria-label={`${label} bar`} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-disabled={disabled}
      data-drag-bar={label} className={`relative rounded-t-lg outline-none focus-visible:ring-4 focus-visible:ring-[#f2bc45]/60 ${disabled ? "" : "cursor-ns-resize touch-none"}`}
      style={{ height, width, boxShadow: shadow }}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onKeyDown={onKeyDown}>
      {children}
      <div className="pointer-events-none absolute left-1/2 grid -translate-x-1/2 place-items-center" style={{ bottom: Math.max(0, value * unit - 13) }}>
        <span className="grid h-[26px] min-w-[38px] place-items-center rounded-full border-2 bg-white px-2 text-base font-black tabular-nums text-[#1c3226] shadow-md" style={{ borderColor: color }}>{value}</span>
      </div>
    </div>
  );
}
