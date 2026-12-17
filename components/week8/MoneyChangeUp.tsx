"use client";

import CountUpChange from "@/components/activities/CountUpChange";

/** Change by counting up: drag coins from the price up to the money paid, then type the change. */
export default function MoneyChangeUp({ paid, cost, answer, onCorrect, onWrong }: {
  paid: number;
  cost: number;
  options?: string[];
  answer: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  return <CountUpChange prompt={`You pay $${paid} for a $${cost} toy. How much change do you get?`} answer={answer} countUp={{ item: "toy", cost, payment: paid }} onCorrect={onCorrect} onWrong={onWrong} />;
}
