"use client";

import { TakeAwayCard } from "@/components/level1/hands-on/ActOutCards";

/** "12 - 5", "Take away 5" or "Start with 12. Take away 5.": acted out by moving counters off the mat, then the child types how many are left. */
export default function SubtractTakeAway({ total, remove, mode, onCorrect, onWrong }: {
  total: number;
  remove: number;
  mode: "equation" | "takeAway" | "startWith";
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const prompt = mode === "takeAway" ? `${total} - ${remove}: take away ${remove}.` : mode === "startWith" ? `${total} - ${remove}: start with ${total}, take away ${remove}.` : `${total} - ${remove}`;
  return <TakeAwayCard prompt={prompt} total={total} remove={remove} askLeft onCorrect={onCorrect} onWrong={onWrong} />;
}
