"use client";

import { useState } from "react";
import { DragHintBar, DragTaskCard } from "@/components/drag/DragTaskKit";
import HopTrack from "@/components/ground/hands-on/HopTrack";
import { ladderStones } from "@/lib/level1-hands-on";

/** Climb from one number to another: Numbot hops one stone at a time, and each hop is counted. */
export default function NumberLadder({ start, target, min, max, onComplete }: {
  start: number;
  target: number;
  min: number;
  max: number;
  onComplete?: () => void;
}) {
  const stones = ladderStones({ kind: "numberLadder", prompt: "", start, target, min, max });
  const [position, setPosition] = useState(stones.indexOf(start));
  const done = stones[position] === target;

  function hop(index: number) {
    if (done) return;
    setPosition(index);
    if (stones[index] === target) setTimeout(() => onComplete?.(), 600);
  }

  return (
    <DragTaskCard badge="Number ladder" prompt={`Climb from ${start} to ${target}.`}>
      <HopTrack stones={stones} startIndex={stones.indexOf(start)} position={position} flagIndex={stones.indexOf(target)} forward={target > start ? 1 : -1} onHop={hop} />
      <DragHintBar>{done ? `You made it to ${target}!` : "Drag Numbot one stone at a time, or tap the next stone. Stop on the flag."}</DragHintBar>
    </DragTaskCard>
  );
}
