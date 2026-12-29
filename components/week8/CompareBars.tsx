"use client";

import { useState } from "react";
import { DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";
import PairUpBoard from "@/components/ground/hands-on/PairUpBoard";

/** "How many more does Tom have?": pair each of Mia's stickers with one of Tom's, then count the extras. */
export default function CompareBars({ story, a, b, answer, onCorrect, onWrong }: {
  story: string;
  a: number;
  b: number;
  answer: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [paired, setPaired] = useState(false);
  const [first, second] = story.match(/\b[A-Z][a-z]+\b/g) ?? [];
  return (
    <DragTaskCard badge="Pair them up" prompt={story}>
      <PairUpBoard groupA={{ quantity: b, objectType: "stars", name: second }} groupB={{ quantity: a, objectType: "stars", name: first }} onReady={setPaired} />
      <TypedAnswerRow label="How many more?" ready={paired} waitingNote="Pair them all up first. The glowing ones have no partner." onSubmit={(n) => (n === answer ? onCorrect?.() : onWrong?.(String(n)))} />
    </DragTaskCard>
  );
}
