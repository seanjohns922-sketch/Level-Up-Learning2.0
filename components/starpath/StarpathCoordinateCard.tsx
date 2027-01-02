"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Check, RotateCcw, Play } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import StarpathTypedChoice from "@/components/starpath/StarpathTypedChoice";
import { useLessonLevel } from "@/lib/level1-look";
import { typedPointTask } from "@/lib/starpath-level4-6-hands-on";
import { choiceWords, pointWords } from "@/lib/starpath-answer-words";
import { fewestMoves, runCommands, samePoint, type MoveDir, type Point } from "@/data/activities/starpath/level5/coordinates";

type Task = Extract<PracticeTask, { kind: "starpathCoordinate" }>;
const STEP = 38;
// Building the axes needs room for the typed labels: one box under each tick, one beside each tick, and a
// single 0 box at the origin, which numbers both axes.
const LABEL_BOX = { w: 34, h: 30 };

const ARROW: Record<MoveDir, typeof ArrowUp> = { up: ArrowUp, down: ArrowDown, left: ArrowLeft, right: ArrowRight };

function StarMark({ cx, cy, colour = "#fcd34d" }: { cx: number; cy: number; colour?: string }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? 9 : 3.8;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
  }).join(" ");
  return <polygon points={pts} fill={colour} stroke="#fff7d6" strokeWidth="1" style={{ filter: "drop-shadow(0 0 5px rgba(252,211,77,0.8))" }} />;
}

export default function StarpathCoordinateCard({ task, onCorrect, onWrong, assessmentMode = false, assessmentAnswer }: { task: Task; assessmentMode?: boolean; onCorrect: (response?: string) => void; onWrong: (answer?: string) => void; assessmentAnswer?: string }) {
  const { bounds } = task;
  // Typed axis labels need room on every side: a box sits half past the last tick on each axis.
  const PAD_L = task.buildAxes ? 44 : 30, PAD_B = task.buildAxes ? 40 : 28, PAD_T = task.buildAxes ? 18 : 14, PAD_R = task.buildAxes ? 22 : 14;
  const W = PAD_L + bounds.x * STEP + PAD_R;
  const H = PAD_T + bounds.y * STEP + PAD_B;
  const cx = (x: number) => PAD_L + x * STEP;
  const cy = (y: number) => PAD_T + (bounds.y - y) * STEP;

  // Level 5: a point's coordinates are typed, x then y, not picked.
  const level = useLessonLevel();
  const typedPoint = typedPointTask(level, task);
  // Level 5 weekly quiz: no target number of moves (the lesson shows one as a help).
  const showMoveTarget = !(assessmentMode && level === 5);
  const [axisLabels, setAxisLabels] = useState<Record<string,string>>({});
  const [selected, setSelected] = useState<Point | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [commands, setCommands] = useState<MoveDir[]>([]);
  const [rover, setRover] = useState<Point | null>(task.start ?? null);
  const [running, setRunning] = useState(false);
  const [settled, setSettled] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const points = task.points ?? [];

  function submitTap() {
    if (task.buildAxes) {
      if (settled) return;
      setSettled(true);
      // The one origin box (x0) numbers both axes.
      const label = (axis: "x" | "y", n: number) => axisLabels[n === 0 ? "x0" : axis + n]?.trim();
      const correct = (["x", "y"] as const).every((axis) => Array.from({ length: bounds[axis] + 1 }, (_, n) => n).every((n) => label(axis, n) === String(n)));
      if (correct) onCorrect(JSON.stringify(axisLabels)); else onWrong(JSON.stringify(axisLabels));
      return;
    }
    if (settled || !selected) return;
    setSettled(true);
    if (task.answer && samePoint(selected, task.answer)) onCorrect(JSON.stringify(selected)); else onWrong(selected ? pointWords(selected) : "");
  }
  function submitOption() {
    if (settled || !chosen) return;
    setSettled(true);
    if ((task.correctOptionIds ?? []).includes(chosen)) onCorrect(chosen); else onWrong(choiceWords(task, chosen));
  }
  function runRoute() {
    if (settled || running || !task.start || !commands.length) return;
    setRunning(true);
    const { path, onGrid, hitBlock } = runCommands(task.start, commands, bounds, task.blocked ?? []);
    path.forEach((p, index) => {
      const t = setTimeout(() => {
        setRover(p);
        if (index === path.length - 1) {
          setRunning(false);
          setSettled(true);
          const reached = task.goal ? samePoint(p, task.goal) : false;
          const efficient = task.maxSteps === undefined || commands.length <= task.maxSteps;
          if (reached && onGrid && !hitBlock && efficient) onCorrect(JSON.stringify(commands)); else onWrong(commands.map((move) => move.charAt(0).toUpperCase() + move.slice(1)).join(", "));
        }
      }, index * 240);
      timers.current.push(t);
    });
  }

  const isTap = task.render === "tap";
  const isCommands = task.render === "commands";

  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      {task.givenCommands?.length ? (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {task.givenCommands.map((command, index) => {
            const Icon = ARROW[command];
            return <span key={index} className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-950 text-cyan-200"><Icon className="h-4 w-4" strokeWidth={3} /></span>;
          })}
        </div>
      ) : null}

      <div className="mx-auto w-fit rounded-2xl border border-cyan-300/25 bg-slate-950 p-3 shadow-[0_16px_40px_-20px_rgba(8,145,178,0.5)]">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-[min(24rem,78vw)]" role="img">
          {/* grid */}
          {Array.from({ length: bounds.x + 1 }, (_, x) => (
            <line key={`vx${x}`} x1={cx(x)} y1={cy(0)} x2={cx(x)} y2={cy(bounds.y)} stroke="rgba(103,232,249,0.14)" strokeWidth="1" />
          ))}
          {Array.from({ length: bounds.y + 1 }, (_, y) => (
            <line key={`hz${y}`} x1={cx(0)} y1={cy(y)} x2={cx(bounds.x)} y2={cy(y)} stroke="rgba(103,232,249,0.14)" strokeWidth="1" />
          ))}
          {/* axes */}
          <line x1={cx(0)} y1={cy(0)} x2={cx(bounds.x)} y2={cy(0)} stroke="#67e8f9" strokeWidth="2" />
          <line x1={cx(0)} y1={cy(0)} x2={cx(0)} y2={cy(bounds.y)} stroke="#67e8f9" strokeWidth="2" />
          {/* axis numbers */}
          {Array.from({ length: bounds.x + 1 }, (_, x) => (
            task.buildAxes ? (
              <foreignObject key={`xl${x}`} x={x === 0 ? cx(0) - LABEL_BOX.w : cx(x) - LABEL_BOX.w / 2} y={cy(0) + 4} width={LABEL_BOX.w} height={LABEL_BOX.h}>
                <AxisInput label={x === 0 ? "The origin, 0 on both axes" : `Horizontal tick ${x + 1} from the left`} value={axisLabels["x" + x] ?? ""} onChange={(value) => setAxisLabels({ ...axisLabels, ["x" + x]: value })} />
              </foreignObject>
            ) : <text key={`xl${x}`} x={cx(x)} y={cy(0) + 18} textAnchor="middle" fontSize="13" fontWeight="700" fill="#a5f3fc">{x}</text>
          ))}
          {Array.from({ length: bounds.y + 1 }, (_, y) => (
            task.buildAxes ? (y === 0 ? null : (
              <foreignObject key={`yl${y}`} x={cx(0) - LABEL_BOX.w - 6} y={cy(y) - LABEL_BOX.h / 2} width={LABEL_BOX.w} height={LABEL_BOX.h}>
                <AxisInput label={`Vertical tick ${y + 1} from the bottom`} value={axisLabels["y" + y] ?? ""} onChange={(value) => setAxisLabels({ ...axisLabels, ["y" + y]: value })} />
              </foreignObject>
            )) : <text key={`yl${y}`} x={cx(0) - 12} y={cy(y) + 4.5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#a5f3fc">{y}</text>
          ))}
          {/* blocked sectors */}
          {(task.blocked ?? []).map((cell, index) => (
            <rect key={`b${index}`} x={cx(cell.x) - 12} y={cy(cell.y) - 12} width="24" height="24" rx="4" fill="rgba(244,63,94,0.5)" stroke="#fda4af" strokeWidth="2" />
          ))}
          {/* goal */}
          {task.goal ? <StarMark cx={cx(task.goal.x)} cy={cy(task.goal.y)} /> : null}
          {/* static points */}
          {points.map((p) => {
            if (p.kind === "star" || p.kind === "goal") return <StarMark key={p.id} cx={cx(p.x)} cy={cy(p.y)} />;
            if (p.kind === "dot") return <circle key={p.id} cx={cx(p.x)} cy={cy(p.y)} r="6" fill="#a78bfa" stroke="#ede9fe" strokeWidth="1.5" />;
            return null;
          })}
          {/* rover */}
          {rover ? <circle cx={cx(rover.x)} cy={cy(rover.y)} r="7" fill="#22d3ee" stroke="#ecfeff" strokeWidth="2" style={{ filter: "drop-shadow(0 0 5px rgba(34,211,238,0.8))" }} /> : null}
          {/* tap targets + selection */}
          {isTap && !task.buildAxes
            ? Array.from({ length: (bounds.x + 1) * (bounds.y + 1) }, (_, index) => {
                const x = index % (bounds.x + 1);
                const y = Math.floor(index / (bounds.x + 1));
                const sel = selected && selected.x === x && selected.y === y;
                return (
                  <g key={`t${index}`}>
                    {sel ? <circle cx={cx(x)} cy={cy(y)} r="10" fill="none" stroke="#22d3ee" strokeWidth="2.5" /> : null}
                    <circle cx={cx(x)} cy={cy(y)} r={STEP / 2 - 2} fill="transparent" style={{ cursor: settled ? "default" : "pointer" }}
                      role="button" tabIndex={settled ? -1 : 0} aria-label={`Point ${x}, ${y}`} aria-pressed={!!sel} className="outline-none focus-visible:stroke-amber-300 focus-visible:[stroke-width:3]"
                      onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (!settled) setSelected({ x, y }); } }}
                      onClick={() => !settled && setSelected({ x, y })} />
                  </g>
                );
              })
            : null}
        </svg>
      </div>

      {typedPoint ? (
        <StarpathTypedChoice kind="point" options={task.options ?? []} locked={settled} saved={assessmentAnswer}
          onAnswer={(id, typed) => { setSettled(true); if (id && (task.correctOptionIds ?? []).includes(id)) onCorrect(id); else onWrong(id ? choiceWords(task, id) : typed); }} />
      ) : task.render === "options" ? (
        <>
          <div className="mx-auto grid max-w-md gap-2 sm:grid-cols-3">
            {task.options?.map((option) => (
              <button key={option.id} type="button" onClick={() => !settled && setChosen(option.id)} className={["rounded-2xl border-2 p-3 text-center text-base font-black transition", chosen === option.id ? "border-cyan-500 bg-cyan-50 text-indigo-950 ring-2 ring-cyan-300" : "border-violet-200 bg-white text-indigo-900 hover:border-cyan-400"].join(" ")}>{option.label}</button>
            ))}
          </div>
          <div className="flex justify-center"><SubmitButton disabled={settled || !chosen} onClick={submitOption} /></div>
        </>
      ) : null}

      {task.buildAxes&&<ReadAloudBtn text={task.speakText} label="Read axis instructions"/>}
      {isTap ? (
        <div className="flex justify-center"><SubmitButton disabled={settled || (task.buildAxes ? Object.keys(axisLabels).filter((k) => axisLabels[k]!.trim()).length < bounds.x + bounds.y + 1 : !selected)} onClick={submitTap} /></div>
      ) : null}

      {isCommands ? (
        <div className="space-y-3">
          <div className="mx-auto flex min-h-9 max-w-sm flex-wrap items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-2">
            {commands.length ? commands.map((command, index) => {
              const Icon = ARROW[command];
              return <span key={index} className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-950 text-cyan-200"><Icon className="h-4 w-4" strokeWidth={3} /></span>;
            }) : <span className="text-xs font-bold text-slate-400">Add moves to build a route{task.maxSteps && showMoveTarget ? ` (aim for ${fewestMoves(task.start!, task.goal!, bounds, task.blocked ?? [])} moves)` : ""}</span>}
          </div>
          <div className="flex justify-center gap-2">
            {(["left", "up", "down", "right"] as MoveDir[]).map((dir) => {
              const Icon = ARROW[dir];
              return <button key={dir} type="button" disabled={settled || running} onClick={() => setCommands((c) => [...c, dir])} aria-label={dir} className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-violet-200 bg-white text-indigo-900 transition hover:border-cyan-400 disabled:opacity-40"><Icon className="h-5 w-5" strokeWidth={3} /></button>;
            })}
          </div>
          <div className="flex justify-center gap-2.5">
            <button type="button" onClick={() => { setCommands([]); setRover(task.start ?? null); }} disabled={settled || running} title="Clear" aria-label="Clear" className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-slate-200 bg-white text-slate-600 disabled:opacity-40"><RotateCcw className="h-5 w-5" /></button>
            <button type="button" onClick={runRoute} disabled={settled || running || !commands.length} className="flex h-12 items-center gap-2 rounded-2xl bg-emerald-600 px-7 font-black text-white shadow-md transition hover:bg-emerald-700 active:scale-95 disabled:opacity-40"><Play className="h-5 w-5" /> Run</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SubmitButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return <button type="button" onClick={onClick} disabled={disabled} className="flex h-12 items-center gap-2 rounded-2xl bg-emerald-600 px-7 font-black text-white shadow-md transition hover:bg-emerald-700 active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>;
}

function AxisInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <input aria-label={label} inputMode="numeric" maxLength={1} value={value} onChange={(event) => onChange(event.target.value)}
      style={{ width: LABEL_BOX.w, height: LABEL_BOX.h, color: "#30204c", background: "white", border: "1.5px solid #a78bfa", borderRadius: 5, textAlign: "center", fontSize: 16, fontWeight: 700 }} />
  );
}
