"use client";

import { useEffect, useRef, type ReactNode, type SyntheticEvent } from "react";

const SPEAKER = "[data-read-aloud-button]";
const CONTROLS = "input, textarea, select, button";

const onSpeaker = (event: SyntheticEvent) => {
  const target = event.target as Partial<Element> | null;
  return typeof target?.closest === "function" && target.closest(SPEAKER) !== null;
};

/**
 * A weekly quiz takes one answer per question. Once the answer is recorded the card is locked: its
 * boxes, buttons and Check answer are disabled, taps and keys do nothing, and the card dims so the child
 * can see the answer is in. Its read-aloud buttons still work, so the card can be heard after Back.
 */
export default function QuizAnswerLock({ locked, children }: { locked: boolean; children: ReactNode }) {
  const ref = useRef<HTMLFieldSetElement>(null);

  useEffect(() => {
    const card = ref.current;
    if (!locked || !card) return;
    // The Check answer button (or a box) still has focus when the answer is recorded; let it go.
    const active = document.activeElement;
    if (active instanceof HTMLElement && card.contains(active)) active.blur();
    // Disable the answer controls. A speaker stays on, and so does an answer option holding one: a
    // disabled button swallows its speaker's taps. The guards below stop that option answering.
    const controls = [...card.querySelectorAll<HTMLButtonElement | HTMLInputElement>(CONTROLS)].filter(
      (control) => !control.disabled && !control.closest(SPEAKER) && !control.querySelector(SPEAKER),
    );
    for (const control of controls) control.disabled = true;
    return () => {
      for (const control of controls) control.disabled = false;
    };
  }, [locked]);

  // Taps land only on speakers (pointer-events). Anything else that reaches the card is stopped before
  // the card sees it: a click made in code, a key (Tab still moves on), typing, pasting or a drop.
  const guard = (event: SyntheticEvent) => {
    if (!locked || onSpeaker(event)) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <fieldset
      ref={ref}
      aria-disabled={locked || undefined}
      data-quiz-answer-locked={locked ? "true" : undefined}
      onClickCapture={guard}
      onKeyDownCapture={(event) => {
        if (event.key !== "Tab") guard(event);
      }}
      onBeforeInputCapture={guard}
      onChangeCapture={guard}
      onPasteCapture={guard}
      onDragStartCapture={guard}
      onDropCapture={guard}
      className={
        locked
          ? "m-0 min-w-0 border-0 p-0 pointer-events-none select-none opacity-75 [&_[data-read-aloud-button]]:pointer-events-auto"
          : "m-0 min-w-0 border-0 p-0"
      }
    >
      {children}
    </fieldset>
  );
}
