import type { SyntheticEvent } from "react";

/*
 * The answer choice a child tapped on a card, found from the tap itself. The weekly quiz lock outlines it,
 * and lessons and quizzes use its words as "Your answer" when a card reports a wrong answer without saying
 * what was picked.
 */

export const SPEAKER = "[data-read-aloud-button]";
export const CHOICES = "button, [role=button], [role=radio], [role=option]";
// A button that sends or takes back an answer ("Check answer", "Check order", "Undo") is not itself the answer.
const SUBMIT = /^(?:check|undo)\b/i;
// Longer than this is a whole scene or sentence, not the words of one choice.
const MAX_WORDS_LENGTH = 60;

/** The element an event landed on, when it is one (a tap can land on text or the window). */
export function eventElement(event: SyntheticEvent): Element | null {
  const target = event.target as Partial<Element> | null;
  return typeof target?.closest === "function" ? (target as Element) : null;
}

export const choiceText = (element: Element) => (element.textContent ?? "").replace(/\s+/g, " ").trim();

/**
 * The answer choice a tap landed on; null for a Check or Undo button (the answer is what was typed or built,
 * and a key or piece tapped before it is not the answer); undefined for a speaker or a tap outside a choice.
 */
export function tappedChoice(card: Element, event: SyntheticEvent): HTMLElement | null | undefined {
  const element = eventElement(event)?.closest<HTMLElement>(CHOICES);
  if (!element || !card.contains(element) || element.closest(SPEAKER)) return undefined;
  return SUBMIT.test(choiceText(element)) ? null : element;
}

/** What a choice says, for "Your answer": its words, or its label when it is a picture. Null when it says nothing usable. */
export function choiceWords(choice: Element | null | undefined): string | null {
  if (!choice) return null;
  // A picture emoji beside the words ("🖍️ crayon") is decoration, not the answer.
  const text = choiceText(choice).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim();
  const words = text || (choice.getAttribute("aria-label") ?? "").trim();
  return words && words.length <= MAX_WORDS_LENGTH ? words : null;
}

/**
 * A card's own report of the child's answer wins; the tapped choice's words fill in when it reported
 * nothing. An empty report ("") is kept: it is a typed box being cleared, not a missing answer.
 */
export function reportedOrTapped<T>(reported: T | null | undefined, tapped: string | null): T | string | null | undefined {
  return reported == null ? tapped ?? reported : reported;
}
