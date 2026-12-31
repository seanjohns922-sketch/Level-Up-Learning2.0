"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import { getL2Shape, l2ShapeVertices } from "@/data/activities/starpath/level2/l2-shapes";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

type Task = Extract<PracticeTask, { kind: "starpathOppositeSide" }>;

const SIZE = 340;
const PAD = 6;
const MARKED = "#f97316";
const PICKED = "#7c3aed";

/**
 * Level 2 "Opposite Sides" (L2-SP-01): the shape is drawn big with one side orange. The child taps
 * the side straight across from it (each side has a wide touch band), then Check. A wrong Check
 * records the side tapped in words ("the left side").
 */
export default function StarpathOppositeSideCard({ task, onCorrect, onWrong }: { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [settled, setSettled] = useState(false);
  const shape = getL2Shape(task.shapeId);
  const corners = l2ShapeVertices(shape) ?? [];
  const scale = (SIZE - PAD * 2) / 48;
  const at = ([x, y]: [number, number]) => [PAD + x * scale, PAD + y * scale] as const;
  const sides = corners.map((corner, i) => [at(corner), at(corners[(i + 1) % corners.length]!)] as const);

  function check() {
    if (picked === null || settled) return;
    setSettled(true);
    if (picked === task.oppositeSide) onCorrect(`the ${task.sideNames[picked]} side`);
    else onWrong(`the ${task.sideNames[picked]} side`);
  }

  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-5 lg:flex-row lg:justify-center">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} className="max-w-full touch-manipulation select-none rounded-3xl border-2 border-violet-200 bg-white shadow-sm" data-opposite-shape={task.shapeId}>
          <polygon points={sides.map(([from]) => from.join(",")).join(" ")} fill={shape.colour} stroke="#312e81" strokeWidth={3} strokeLinejoin="round" />
          {sides.map(([from, to], i) => {
            const marked = i === task.markedSide;
            const chosen = i === picked;
            return (
              <g key={i}>
                {marked || chosen ? <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke={marked ? MARKED : PICKED} strokeWidth={14} strokeLinecap="round" /> : null}
                {marked ? null : (
                  <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke="transparent" strokeWidth={46} strokeLinecap="round" role="button" tabIndex={0}
                    aria-label={`The ${task.sideNames[i]} side`} aria-pressed={chosen} data-opposite-side={i}
                    className="cursor-pointer outline-none"
                    onClick={() => !settled && setPicked(i)}
                    onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (!settled) setPicked(i); } }} />
                )}
              </g>
            );
          })}
        </svg>
        <div className="flex w-full max-w-sm flex-col gap-3">
          <div className="flex items-center gap-3 rounded-2xl border-2 border-orange-200 bg-orange-50 px-4 py-3 text-lg font-black text-[#7c2d12]">
            <span className="h-3 w-10 shrink-0 rounded-full" style={{ background: MARKED }} /> The {task.sideNames[task.markedSide]} side
          </div>
          <p className="m-0 text-base font-bold text-[#4338ca]">{picked === null ? "Tap the side straight across from the orange side." : `You picked the ${task.sideNames[picked]} side. Tap another side to change it.`}</p>
          <button type="button" onClick={check} disabled={picked === null || settled} data-opposite-check
            className="flex h-14 items-center justify-center gap-2 rounded-xl bg-[#059669] px-7 text-lg font-black text-white shadow-md disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
        </div>
      </div>
    </div>
  );
}
