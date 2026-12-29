"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Check } from "lucide-react";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { useLessonLevel } from "@/lib/level1-look";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { optionForTyped, plotLineTask, plotStep, typedGraphRead } from "@/lib/statistica-level4-6-hands-on";

type Task = Extract<PracticeTask, { kind: "statisticaLineGraph" }>;

// Statistica Level 5 — a premium line graph of change over time (AC9M5ST02):
// a grounded axis, dashed interval gridlines, a bright plotted line and marked
// data points, matching the column-graph plot's dark-glass styling.
type Plot = { values: number[]; step: number; focus: number; onFocus: (index: number) => void; onChange: (index: number, value: number) => void };

// minorStep adds faint unlabelled lines between the labelled ones, so an exact reading (12 on a
// 0, 5, 10, 15 scale) can be counted off the graph.
function LineChart({ points, unit, yLabel, color, plot, minorStep }: { points: Task["points"]; unit: string; yLabel: string; color: string; plot?: Plot; minorStep?: number }) {
  const W = 460, H = 300, padL = 50, padR = 18, padT = 16, padB = 44;
  const maxVal = Math.max(1, ...points.map((p) => p.value));
  const dataStep = maxVal <= 6 ? 1 : maxVal <= 12 ? 2 : maxVal <= 24 ? 5 : 10;
  // While plotting, a line on every step a point can stop on (when that stays readable).
  const step = plot && Math.ceil(maxVal / plot.step) <= 12 ? plot.step : dataStep;
  const top = Math.ceil(maxVal / step) * step;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const x = (i: number) => padL + (points.length === 1 ? plotW / 2 : (plotW * i) / (points.length - 1));
  const y = (v: number) => padT + plotH - (plotH * v) / top;
  const stops: number[] = [];
  for (let v = 0; v <= top; v += step) stops.push(v);
  const minorStops: number[] = [];
  if (!plot && minorStep && minorStep < step && top / minorStep <= 30) {
    for (let v = minorStep; v < top; v += minorStep) if (v % step !== 0) minorStops.push(v);
  }
  const shown = plot ? plot.values : points.map((p) => p.value);
  const linePath = shown.map((v, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; index: number; frame: number; next: number } | null>(null);
  const at = (event: { clientX: number; clientY: number }) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box || !box.width || !plot) return null;
    const px = ((event.clientX - box.left) / box.width) * W, py = ((event.clientY - box.top) / box.height) * H;
    const index = Math.max(0, Math.min(points.length - 1, Math.round(((px - padL) / plotW) * (points.length - 1))));
    const raw = ((padT + plotH - py) / plotH) * top;
    return { index, value: Math.max(0, Math.min(top, Math.round(raw / plot.step) * plot.step)) };
  };
  const push = (index: number, value: number) => {
    const d = drag.current;
    if (!d || !plot) return;
    d.next = value;
    if (!d.frame) d.frame = requestAnimationFrame(() => { d.frame = 0; plot.onChange(d.index, d.next); });
  };
  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!plot || drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    const hit = at(event);
    if (!hit) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, index: hit.index, frame: 0, next: hit.value };
    plot.onFocus(hit.index);
    push(hit.index, hit.value);
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => { const d = drag.current; if (d?.id === event.pointerId) { const hit = at(event); if (hit) push(d.index, hit.value); } };
  const onPointerEnd = (event: PointerEvent<SVGSVGElement>) => { const d = drag.current; if (!d || d.id !== event.pointerId || !plot) return; drag.current = null; if (d.frame) { cancelAnimationFrame(d.frame); plot.onChange(d.index, d.next); } };
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (!plot) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); plot.onFocus(Math.max(0, Math.min(points.length - 1, plot.focus + (event.key === "ArrowRight" ? 1 : -1)))); return; }
    const delta = event.key === "ArrowUp" ? plot.step : event.key === "ArrowDown" ? -plot.step : 0;
    if (!delta) return;
    event.preventDefault();
    plot.onChange(plot.focus, Math.max(0, Math.min(top, plot.values[plot.focus]! + delta)));
  };

  return (
    <div className="mx-auto w-full max-w-2xl overflow-x-auto rounded-2xl border border-[#f2bc45]/35 bg-gradient-to-b from-[#1c3226] to-[#101d15] p-4 pt-3 shadow-[inset_0_1px_0_rgba(255,240,199,0.14),0_12px_32px_rgba(0,0,0,0.32)]">
      <div className="mb-1 text-center text-[13px] font-black uppercase tracking-[0.16em] text-[#f2bc45]/70">{yLabel} ({unit})</div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: 640 }}
        {...(plot
          ? { role: "slider", tabIndex: 0, "aria-label": `Plot the line graph. Point ${points[plot.focus]?.label} is at ${plot.values[plot.focus]}. Left and right choose a point, up and down move it`, "aria-valuenow": plot.values[plot.focus], className: "cursor-ns-resize touch-none select-none outline-none focus-visible:ring-4 focus-visible:ring-[#f2bc45]/60", onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd, onKeyDown, "data-plot-line": shown.join(",") }
          : { role: "img", "aria-label": `Line graph of ${yLabel} in ${unit}` })}>
        {minorStops.map((v) => <line key={`minor-${v}`} x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="rgba(242,188,69,0.09)" />)}
        {stops.map((v) => (
          <g key={v}>
            <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="rgba(242,188,69,0.16)" strokeDasharray="4 4" />
            <text x={padL - 8} y={y(v) + 5} textAnchor="end" fontSize="14" fontWeight="800" fill="rgba(242,188,69,0.6)">{v}</text>
          </g>
        ))}
        <line x1={padL} x2={W - padR} y1={padT + plotH} y2={padT + plotH} stroke="rgba(242,188,69,0.45)" strokeWidth="2" strokeLinecap="round" />
        <path d={linePath} fill="none" stroke={color} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 6px ${color}88)` }} />
        {points.map((p, i) => (
          <g key={p.label}>
            <circle cx={x(i)} cy={y(shown[i]!)} r={plot ? 8 : 5.5} fill={plot && plot.values[i] === p.value ? color : "#101d15"} stroke={plot && plot.focus === i ? "#f2bc45" : color} strokeWidth="3" />
            <text x={x(i)} y={padT + plotH + 22} textAnchor="middle" fontSize="14" fontWeight="800" fill="rgba(255,255,255,0.9)">{p.label}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/** The table a line graph is plotted from; a row ticks once its point is on its value. */
function PlotTable({ points, values, unit }: { points: Task["points"]; values: number[]; unit: string }) {
  return (
    <div className="w-full overflow-hidden rounded-xl border-2 border-[#b9caaa] bg-[#fffaf0] text-[#244531]" data-plot-table>
      <div className="grid grid-cols-[1fr_auto_1.5rem] bg-[#e7f0e2] px-4 py-2 text-xs font-black uppercase tracking-[0.12em]"><span>Time</span><span>{unit}</span><span /></div>
      {points.map((p, i) => (
        <div key={p.label} className={`grid grid-cols-[1fr_auto_1.5rem] items-center gap-2 border-t border-[#d7dfd2] px-4 py-1.5 text-base font-bold ${values[i] === p.value ? "bg-emerald-50" : ""}`}>
          <span>{p.label}</span><span className="tabular-nums">{p.value}</span>{values[i] === p.value ? <Check className="h-5 w-5 text-emerald-600" aria-label="plotted" /> : <span />}
        </div>
      ))}
    </div>
  );
}

export default function StatisticaLineGraphCard({ task, onCorrect, onWrong }: { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string) => void }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  const level = useLessonLevel();
  const typed = typedGraphRead(level, task);
  // Level 5 plots the line from its table first; the question's answer opens once every point is on.
  const plotting = plotLineTask(level, task);
  const [values, setValues] = useState<number[]>(() => task.points.map(() => 0));
  const [focus, setFocus] = useState(0);
  const plotted = !plotting || values.every((v, i) => v === task.points[i]!.value);
  // A read question after plotting gets a line on every plotted step, so the value can be read
  // off the graph rather than remembered from the table.
  const minorStep = plotting && (task.mode === "read" || task.mode === "change") ? plotStep(task.points.map((p) => p.value)) : undefined;
  const plot = plotting && !plotted ? { values, step: plotStep(task.points.map((p) => p.value)), focus, onFocus: setFocus, onChange: (i: number, v: number) => setValues((current) => current.map((old, j) => (j === i ? v : old))) } : undefined;

  // Levels 4-6 graph reads that work out a number: typed, then marked as the matching choice.
  function submitTyped(text: string) {
    if (settled || !text.trim()) return;
    setSettled(true);
    const option = optionForTyped(text, task.options);
    if (option && (task.correctOptionIds ?? []).includes(option.id)) onCorrect(option.id); else onWrong(option?.id ?? text);
  }

  function submit() {
    if (settled || !chosen) return;
    setSettled(true);
    if (task.correctOptionIds.includes(chosen)) onCorrect(chosen); else onWrong(chosen);
  }

  return (
    <div className="space-y-4">
      {/* While plotting, the question stays hidden: the table beside the graph would answer a read question. */}
      {plot
        ? <TaskHeading prompt="First, plot the line from the table." speech="First, plot the line from the table. Then the question opens." />
        : <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />}

      {plot ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
          <LineChart points={task.points} unit={task.unit} yLabel={task.yLabel} color={task.color} plot={plot} />
          <div className="flex flex-col gap-2">
            <PlotTable points={task.points} values={values} unit={task.unit} />
            <p className="m-0 text-[14px] font-bold leading-snug text-[#496253]">Drag each point up to its value from the table. The answer opens once the line is plotted.</p>
          </div>
        </div>
      ) : null}
      {/* A reading off the graph is typed beside it. */}
      {plot ? null : typed ? (
        <div className="mx-auto grid w-full max-w-4xl items-center gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <LineChart points={task.points} unit={task.unit} yLabel={task.yLabel} color={task.color} minorStep={minorStep} />
          <SlimTypedAnswer tone="statistica" label={task.mode === "change" ? "Type the change" : "Type the reading"} units={[task.unit]} ready={!settled} waitingNote="" onSubmit={([typed]) => submitTyped(typed ?? "")} />
        </div>
      ) : <LineChart points={task.points} unit={task.unit} yLabel={task.yLabel} color={task.color} minorStep={minorStep} />}

      {typed || plot ? null : <>
      <div className="mx-auto grid max-w-lg gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(task.options.length, 3)}, minmax(0,1fr))` }}>
        {task.options.map((option) => (
          <div key={option.id} className="relative">
            <button type="button" onClick={() => !settled && setChosen(option.id)} className={["min-h-12 w-full rounded-lg border-2 px-2 py-2 pr-8 text-center text-sm font-black transition", chosen === option.id ? "border-[#f06b64] bg-[#fff0df] text-[#5b2e27] ring-2 ring-[#f2bc45]/55" : "border-[#b9caaa] bg-[#fffaf0] text-[#244531] hover:border-[#f06b64]"].join(" ")}>{option.label}</button>
            <OptionReadAloudButton text={option.label} className="absolute right-1 top-1/2 -translate-y-1/2 scale-90" />
          </div>
        ))}
      </div>

      <div className="flex justify-center">
        <button type="button" onClick={submit} disabled={settled || !chosen} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
      </div>
      </>}
    </div>
  );
}
