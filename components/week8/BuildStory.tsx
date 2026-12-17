"use client";

import { ActOutStoryCard } from "@/components/level1/hands-on/ActOutCards";

/** An apple story acted out on the mat: the apples eaten are dragged to Eaten, or the new ones join. */
export default function BuildStory({ story, mode, start, change, answer, onCorrect, onWrong }: {
  story: string;
  mode: "add" | "subtract";
  start: number;
  change: number;
  options?: string[];
  answer: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const take = mode === "subtract";
  return <ActOutStoryCard prompt={story} mode={take ? "take" : "join"} start={start} change={change} item="apple" awayTitle={take ? "Eaten" : `${change} more`} answer={answer} onCorrect={onCorrect} onWrong={onWrong} />;
}
