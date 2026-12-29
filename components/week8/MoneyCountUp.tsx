"use client";

import CountUpChange from "@/components/activities/CountUpChange";

/** How much more: drag coins from the money you have up to the cost, then type how much more is needed. */
export default function MoneyCountUp({ have, cost, answer, onCorrect, onWrong }: {
  have: number;
  cost: number;
  options?: string[];
  answer: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  return <CountUpChange prompt={`You have $${have}. It costs $${cost}. How much more do you need?`} answer={answer} countUp={{ item: "you have", cost: have, payment: cost }} answerLabel="You need" onCorrect={onCorrect} onWrong={onWrong} />;
}
