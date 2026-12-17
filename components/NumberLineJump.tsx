"use client";

import { useState } from "react";
import { DragHintBar, DragSecondaryButton, DragTaskCard } from "@/components/drag/DragTaskKit";
import JumpLine from "@/components/ground/hands-on/JumpLine";
import { lineJumpPlan } from "@/lib/level1-hands-on";

/** Jump along the line by a set size: each landing must be one whole jump away, until the target. */
export default function NumberLineJump({ min, max, start, target, steps, onComplete, onMove }: {
  min: number;
  max: number;
  start: number;
  target: number;
  steps: number[];
  onComplete: () => void;
  onMove?: (value: number) => void;
}) {
  const { lo, hi, step, tick } = lineJumpPlan({ kind: "numberLineJump", prompt: "", min, max, start, target, steps });
  const [path, setPath] = useState([start]);
  const position = path[path.length - 1]!;
  const done = position === target;

  function land(value: number) {
    if (done) return;
    setPath([...path, value]);
    onMove?.(value);
    if (value === target) setTimeout(() => onComplete(), 500);
  }

  return (
    <DragTaskCard badge="Jump along the line" prompt={`Start at ${start}. Jump ${step}s to land exactly on ${target}.`}>
      <JumpLine lo={lo} hi={hi} tick={tick} path={path} labels={[start, target]} canLand={(value) => !done && Math.abs(value - position) === step} onLand={land} />
      <DragHintBar actions={<DragSecondaryButton onClick={() => setPath([start])} disabled={path.length === 1 || done}>Start again</DragSecondaryButton>}>
        {done ? `You landed on ${target}!` : `Drag Numbot one jump of ${step}, or tap where he lands.`}
      </DragHintBar>
    </DragTaskCard>
  );
}
