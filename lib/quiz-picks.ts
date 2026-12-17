"use client";

import { createContext, useContext } from "react";

/** True inside a weekly quiz: a card shows the child's pick as chosen, never as right or wrong. */
export const QuizPicksContext = createContext(false);
export const useQuizPicks = () => useContext(QuizPicksContext);
