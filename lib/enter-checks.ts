import type { KeyboardEvent } from "react";

/*
 * Enter in an answer box presses the card's Check button, as a form would, so a child who types an answer
 * and presses Enter (or Go on an iPad keyboard) is marked the same as one who taps Check. A box that already
 * handles Enter itself stops the key first, and nothing happens twice.
 */

const NOT_TYPED = new Set(["checkbox", "radio", "range", "button", "submit", "reset", "file", "color"]);
const CHECK = /^check\b/i;

export function enterPressesCheck(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "Enter" || event.defaultPrevented || event.nativeEvent.isComposing) return;
  const box = event.target as Partial<HTMLInputElement>;
  if (box.tagName !== "INPUT" || NOT_TYPED.has(String(box.type ?? "text").toLowerCase())) return;
  const checks = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button")].filter(
    (button) => !button.disabled && !button.closest("[hidden]") && CHECK.test((button.textContent ?? "").trim()),
  );
  // The Check after the box (a card with two parts has one per part), else the last one on the card.
  const check = checks.find((button) => ((box as Node).compareDocumentPosition(button) & 4) !== 0) ?? checks.at(-1);
  if (!check) return;
  event.preventDefault();
  check.click();
}
