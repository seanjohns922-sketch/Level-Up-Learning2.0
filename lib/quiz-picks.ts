"use client";

import { createContext, useContext, useState } from "react";
import { useLessonLevel } from "@/lib/level1-look";

/** True inside a weekly quiz: a card shows the child's pick as chosen, never as right or wrong. */
export const QuizPicksContext = createContext(false);
export const useQuizPicks = () => useContext(QuizPicksContext);

/** True inside a Level 1 weekly quiz, where a card keeps the child's pick or order on screen. */
export function useLevelOneQuiz(): boolean {
  const quiz = useQuizPicks();
  return useLessonLevel() === 1 && quiz;
}

/**
 * True in a Level 2 lesson or weekly quiz: the mass and capacity cards set their scales and containers in
 * one row, and the typed box or reasons beside them, so every choice and Next fit an iPad screen.
 * Pre-tests and post-tests keep their layout.
 */
export function useLevel2ScreenFit(assessmentMode: boolean): boolean {
  const quiz = useQuizPicks();
  return useLessonLevel() === 2 && (!assessmentMode || quiz);
}

/** True inside a Ground weekly quiz (Ground sets no lesson level), where a card keeps the child's order. */
export function useGroundQuiz(): boolean {
  const quiz = useQuizPicks();
  return useLessonLevel() === null && quiz;
}

/**
 * The work a child has done on one weekly quiz question (a sort's placements), kept by the quiz so
 * the card shows it again when the child comes back with Back or Next. Null outside a weekly quiz.
 */
export type QuizCardWork = { saved: unknown; save: (work: unknown) => void };
export const QuizCardWorkContext = createContext<QuizCardWork | null>(null);
export const useQuizCardWork = () => useContext(QuizCardWorkContext);

/**
 * A card's answer state (a pick, an order) that the weekly quiz keeps when `keep` is on, so the
 * card shows it again after Back or Next. With `keep` off it is plain local state, as in a lesson.
 * `read` turns the saved work back into the state, or into `empty` when nothing usable was saved.
 */
export function useKeptQuizWork<T>(keep: boolean, read: (saved: unknown) => T, empty: T): readonly [T, (next: T) => void] {
  const work = useQuizCardWork();
  const [value, setValue] = useState<T>(() => (keep && work ? read(work.saved) : empty));
  function set(next: T) {
    setValue(next);
    if (keep) work?.save(next);
  }
  return [value, set];
}

/** The saved pick when it is still one of the card's options, otherwise null. */
export function savedPick<T extends string | number>(saved: unknown, options: readonly T[]): T | null {
  return options.find((option) => option === saved) ?? null;
}

/** A saved tapped date when it is still a date of the card's month (1 to `days`), otherwise null. */
export function savedDate(saved: unknown, days: number): number | null {
  return typeof saved === "number" && Number.isInteger(saved) && saved >= 1 && saved <= days ? saved : null;
}

/** A tapped date's violet ring (as chosen, never right or wrong), drawn around a calendar cell. */
export const PICKED_DATE_RING = "0 0 0 4px rgba(124,58,237,0.3)";
