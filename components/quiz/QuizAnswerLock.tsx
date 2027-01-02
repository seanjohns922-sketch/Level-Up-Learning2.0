"use client";

import { useEffect, useRef, type ReactNode, type SyntheticEvent } from "react";

const SPEAKER = "[data-read-aloud-button]";
const CONTROLS = "input, textarea, select, button";
const CHOICES = "button, [role=button], [role=radio], [role=option]";
// A button that sends a typed or built answer ("Check answer", "Check order") is not itself the answer.
const SUBMIT = /^check\b/i;

/** The element an event landed on, when it is one (a tap can land on text or the window). */
const targetElement = (event: SyntheticEvent) => {
  const target = event.target as Partial<Element> | null;
  return typeof target?.closest === "function" ? (target as Element) : null;
};
const onSpeaker = (event: SyntheticEvent) => targetElement(event)?.closest(SPEAKER) != null;

const choiceText = (element: Element) => (element.textContent ?? "").replace(/\s+/g, " ").trim();

/**
 * The answer choice a tap landed on; null for a Check button (the answer is what was typed or built, and
 * a key or piece tapped before it is not the answer); undefined for a speaker or a tap outside a choice.
 */
function tappedChoice(card: HTMLElement, event: SyntheticEvent): HTMLElement | null | undefined {
  const element = targetElement(event)?.closest<HTMLElement>(CHOICES);
  if (!element || !card.contains(element) || element.closest(SPEAKER)) return undefined;
  return SUBMIT.test(choiceText(element)) ? null : element;
}

/**
 * A weekly quiz takes one answer per question. Once the answer is recorded the card is locked: its
 * boxes, buttons and Check answer are disabled, taps and keys do nothing, and the card dims so the child
 * can see the answer is in. Its read-aloud buttons still work, so the card can be heard after Back.
 * The choice the child tapped keeps a plain outline (never right or wrong colours), so after Back and
 * Next they can still see which answer they gave.
 */
export default function QuizAnswerLock({ locked, children }: { locked: boolean; children: ReactNode }) {
  const ref = useRef<HTMLFieldSetElement>(null);
  // The last choice tapped while the card was open, by its place among the card's choices and its words,
  // so it is still found if the card draws that button afresh as it records the answer.
  const tapped = useRef<{ element: HTMLElement; index: number; text: string } | null>(null);

  useEffect(() => {
    const card = ref.current;
    if (!locked || !card || !tapped.current) return;
    const { element, index, text } = tapped.current;
    const redrawn = card.querySelectorAll<HTMLElement>(CHOICES)[index];
    const choice = element.isConnected && card.contains(element) ? element : redrawn && choiceText(redrawn) === text ? redrawn : null;
    if (!choice) return;
    choice.setAttribute("data-quiz-picked", "true");
    return () => choice.removeAttribute("data-quiz-picked");
  }, [locked]);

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
      onClickCapture={(event) => {
        const card = ref.current;
        const choice = !locked && card ? tappedChoice(card, event) : undefined;
        if (card && choice !== undefined) {
          tapped.current = choice && { element: choice, index: [...card.querySelectorAll(CHOICES)].indexOf(choice), text: choiceText(choice) };
        }
        guard(event);
      }}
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
