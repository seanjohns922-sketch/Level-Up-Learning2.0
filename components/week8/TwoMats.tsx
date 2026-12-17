"use client";

import { ActOutStoryCard } from "@/components/level1/hands-on/ActOutCards";

/** A counters story on two mats: the ones taken away are dragged off, or the new ones dragged on. */
export default function TwoMats({ story, mode, a, b, answer, onCorrect, onWrong }: {
  story: string;
  mode: "add" | "subtract";
  a: number;
  b: number;
  options?: string[];
  answer: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const take = mode === "subtract";
  return <ActOutStoryCard prompt={story} mode={take ? "take" : "join"} start={a} change={b} item="counter" awayTitle={take ? "Taken away" : `${b} more`} answer={answer} onCorrect={onCorrect} onWrong={onWrong} />;
}
