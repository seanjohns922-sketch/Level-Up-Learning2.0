"use client";

import TwoPartBuild from "@/components/level1/hands-on/TwoPartBuild";

/** Show an addition with counters, one colour for each number, in a ten-frame; then say the total. */
export default function AddDotsMatch({ a, b, onCorrect, onWrong }: {
  a: number;
  b: number;
  maxDots?: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  return <TwoPartBuild badge="Add dots" prompt={`Make this addition: ${a} + ${b}`} a={a} b={b} askTotal onCorrect={onCorrect} onWrong={onWrong} />;
}
