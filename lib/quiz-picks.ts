"use client";

import { createContext, useContext } from "react";

/** True inside a weekly quiz: a card shows the child's pick as chosen, never as right or wrong. */
export const QuizPicksContext = createContext(false);
export const useQuizPicks = () => useContext(QuizPicksContext);

/**
 * The work a child has done on one weekly quiz question (a sort's placements), kept by the quiz so
 * the card shows it again when the child comes back with Back or Next. Null outside a weekly quiz.
 */
export type QuizCardWork = { saved: unknown; save: (work: unknown) => void };
export const QuizCardWorkContext = createContext<QuizCardWork | null>(null);
export const useQuizCardWork = () => useContext(QuizCardWorkContext);
