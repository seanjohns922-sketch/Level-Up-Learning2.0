"use client";

import { useState } from "react";
import { ChoiceRow, DragTaskCard } from "@/components/drag/DragTaskKit";
import PairUpBoard from "@/components/ground/hands-on/PairUpBoard";

/** "How many more does Tom have?": pair each of Mia's stickers with one of Tom's, then count the extras. */
export default function CompareBars({ story, a, b, options, answer, onCorrect, onWrong }: {
  story: string;
  a: number;
  b: number;
  options: string[];
  answer: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [paired, setPaired] = useState(false);
  const [first, second] = story.match(/\b[A-Z][a-z]+\b/g) ?? [];
  return (
    <DragTaskCard badge="Pair them up" prompt={story}>
      <PairUpBoard groupA={{ quantity: b, objectType: "stars", name: second }} groupB={{ quantity: a, objectType: "stars", name: first }} onReady={setPaired} />
      <ChoiceRow options={options} ready={paired} waitingNote="Pair them all up first. The glowing ones have no partner." onChoose={(option) => (Number(option) === answer ? onCorrect?.() : onWrong?.(option))} />
    </DragTaskCard>
  );
}
