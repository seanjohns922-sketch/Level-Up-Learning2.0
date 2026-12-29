"use client";

import CountMoney from "@/components/level2/hands-on/CountMoney";
import QuizHandsOnSurface from "@/components/quiz/QuizHandsOnSurface";
import { quizMoneyValues } from "@/lib/level2-hands-on";
import type { Year2NumberNexusQuizQuestion } from "@/data/quizzes/year2NumberNexus";

/**
 * The hands-on form of a Level 2 Number weekly quiz question: W11 L1 "How much money is shown?"
 * counts the real notes and coins on, biggest first. The question and its typed answer are unchanged.
 */
export default function Level2NumberQuizHandsOn({ question }: { question: Year2NumberNexusQuizQuestion }) {
  const values = quizMoneyValues(question);
  if (!values) return null;
  return (
    <QuizHandsOnSurface hint="Touch each note and coin, biggest first, to count on. Then type the amount.">
      <CountMoney values={values} />
    </QuizHandsOnSurface>
  );
}
