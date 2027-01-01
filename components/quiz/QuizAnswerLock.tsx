"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A weekly quiz takes one answer per question. Once the answer is recorded the card is locked: every
 * box, button and Check answer inside is disabled (a disabled fieldset, so the keyboard cannot reach
 * them either), taps do nothing, and the card dims so the child can see the answer is in.
 */
export default function QuizAnswerLock({ locked, children }: { locked: boolean; children: ReactNode }) {
  const ref = useRef<HTMLFieldSetElement>(null);

  // The Check answer button (or a box) still has focus when the answer is recorded; let it go.
  useEffect(() => {
    if (!locked) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && ref.current?.contains(active)) active.blur();
  }, [locked]);

  return (
    <fieldset
      ref={ref}
      disabled={locked}
      data-quiz-answer-locked={locked ? "true" : undefined}
      className={locked ? "m-0 min-w-0 border-0 p-0 pointer-events-none select-none opacity-75" : "m-0 min-w-0 border-0 p-0"}
    >
      {children}
    </fieldset>
  );
}
