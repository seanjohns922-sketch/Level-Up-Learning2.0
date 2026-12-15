"use client";

import { useState } from "react";

/**
 * Small, dependency-free charts for the platform owner console (colours in chart-colours.ts). Every
 * chart has a hover read-out and a screen-reader table.
 */

export type ChartSeries = { name: string; colour: string };
export type ChartColumn = { key: string; label: string; values: number[]; note?: string };

const niceMax = (value: number) => {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((candidate) => candidate * magnitude >= value) ?? 10;
  return step * magnitude;
};

/** Columns stacked from a shared baseline, one stack per column. A single series gets no legend. */
export function ColumnChart({
  title,
  columns,
  series,
  unit,
  height = 168,
  formatValue = (value) => `${Math.round(value)}`,
}: {
  title: string;
  columns: ReadonlyArray<ChartColumn>;
  series: ReadonlyArray<ChartSeries>;
  unit: string;
  height?: number;
  formatValue?: (value: number) => string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const totals = columns.map((column) => column.values.reduce((sum, value) => sum + value, 0));
  const max = niceMax(Math.max(0, ...totals));
  const ticks = [0, max / 2, max];
  const active = hovered === null ? null : columns[hovered];

  return (
    <figure className="m-0">
      {series.length > 1 ? (
        <figcaption className="mb-3 flex flex-wrap gap-4 text-xs text-[#5A5E63]">
          {series.map((item) => (
            <span key={item.name} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: item.colour }} aria-hidden="true" />
              {item.name}
            </span>
          ))}
        </figcaption>
      ) : null}
      <div className="relative grid grid-cols-[36px_1fr] gap-2">
        <div className="relative text-right text-[10px] tabular-nums text-[#858585]" style={{ height }} aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - (tick / max) * 100}%` }}>{formatValue(tick)}</span>
          ))}
        </div>
        <div className="relative" style={{ height }} onMouseLeave={() => setHovered(null)}>
          {ticks.map((tick) => (
            <span key={tick} className="absolute inset-x-0 border-t border-[#ECEDE9]" style={{ top: `${100 - (tick / max) * 100}%` }} aria-hidden="true" />
          ))}
          <div className="absolute inset-0 flex items-end" aria-hidden="true">
            {columns.map((column, index) => (
              <div
                key={column.key}
                className={`flex h-full flex-1 cursor-default flex-col items-center justify-end ${hovered === index ? "bg-[#F4F5F1]" : ""}`}
                onMouseEnter={() => setHovered(index)}
                onFocus={() => setHovered(index)}
              >
                <div className="flex w-full max-w-6 flex-col-reverse gap-[2px]" style={{ height: `${(totals[index] / max) * 100}%` }}>
                  {column.values.map((value, seriesIndex) => (value > 0 ? (
                    <span
                      key={series[seriesIndex].name}
                      className={`block w-full ${seriesIndex === column.values.findLastIndex((v) => v > 0) ? "rounded-t-[4px]" : ""}`}
                      style={{ flexGrow: value, flexBasis: 0, background: series[seriesIndex].colour, opacity: column.note ? 0.55 : 1 }}
                    />
                  ) : null))}
                </div>
              </div>
            ))}
          </div>
          {active && hovered !== null ? (
            <div
              className="pointer-events-none absolute -top-2 z-10 min-w-36 -translate-x-1/2 -translate-y-full rounded-xl bg-[#121314] px-3 py-2 text-xs text-white shadow-lg"
              style={{ left: `${((hovered + 0.5) / columns.length) * 100}%` }}
            >
              <p className="font-bold">{active.label}{active.note ? ` · ${active.note}` : ""}</p>
              {series.map((item, seriesIndex) => (
                <p key={item.name} className="mt-0.5 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: item.colour }} />{item.name}</span>
                  <b className="tabular-nums">{formatValue(active.values[seriesIndex])} {unit}</b>
                </p>
              ))}
            </div>
          ) : null}
        </div>
        <span aria-hidden="true" />
        <div className="flex text-[10px] text-[#858585]" aria-hidden="true">
          {columns.map((column, index) => (
            <span key={column.key} className={`flex-1 truncate text-center ${index % 2 === 1 && columns.length > 8 ? "max-sm:invisible" : ""}`}>{column.label}</span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead><tr><th scope="col">Period</th>{series.map((item) => <th key={item.name} scope="col">{item.name} ({unit})</th>)}</tr></thead>
        <tbody>
          {columns.map((column) => (
            <tr key={column.key}><th scope="row">{column.label}{column.note ? ` (${column.note})` : ""}</th>{column.values.map((value, index) => <td key={series[index].name}>{formatValue(value)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Retention by joining week: one row per cohort, darker green for a larger share still learning. */
export function CohortGrid({ rows, weeks }: { rows: ReadonlyArray<{ label: string; families: number; retention: ReadonlyArray<number | null> }>; weeks: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-[2px] text-xs">
        <thead>
          <tr className="text-[10px] font-black uppercase tracking-[0.12em] text-[#858585]">
            <th scope="col" className="px-2 py-1 text-left">Joined week of</th>
            <th scope="col" className="px-2 py-1 text-right">Families</th>
            {Array.from({ length: weeks }, (_, week) => <th key={week} scope="col" className="px-1 py-1 text-center">Wk {week}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="whitespace-nowrap px-2 py-1 text-left font-bold text-[#121314]">{row.label}</th>
              <td className="px-2 py-1 text-right tabular-nums text-[#5A5E63]">{row.families}</td>
              {row.retention.map((value, week) => (
                <td
                  key={week}
                  title={value === null ? "Not reached yet" : `${value}% active in week ${week}`}
                  className="h-8 min-w-10 rounded-[4px] text-center font-bold tabular-nums"
                  style={value === null ? { background: "transparent" } : { background: `rgba(61, 122, 0, ${0.08 + (value / 100) * 0.92})`, color: value >= 55 ? "#FFFFFF" : "#121314" }}
                >
                  {value === null ? "" : `${value}%`}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
