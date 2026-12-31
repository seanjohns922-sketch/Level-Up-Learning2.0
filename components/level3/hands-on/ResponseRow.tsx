"use client";

import { ChoiceRow, MoneyAnswerRow, TypedAnswerRow, typedMoneyText } from "@/components/drag/DragTaskKit";
import type { Level3Response } from "@/lib/level3-hands-on";
import { prefixedOption } from "@/lib/money-pieces";

/**
 * The answer to a hands-on task, given the way the lesson has always asked for it: one of its own
 * choices, or a typed number. It stays asleep (and says why) until the hands-on part is done.
 */
export default function ResponseRow({ response, label, ready, waitingNote, cents = false, maxLength, onCorrect, onWrong }: {
  response: Level3Response;
  label: string;
  ready: boolean;
  waitingNote: string;
  /** Money choices read with two decimal places. */
  cents?: boolean;
  /** The most digits a typed answer takes (3 unless the task needs more). */
  maxLength?: number;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  if (response.type === "choice") {
    // Options show with their prefix ("$2.50"); the mark compares the lesson's own value.
    const shown = response.options.map((option) => prefixedOption(option, response.prefix, cents));
    return <ChoiceRow options={shown} ready={ready} waitingNote={waitingNote} onChoose={(option) => {
      const value = response.options[shown.indexOf(option)]!;
      return value === String(response.answer) ? onCorrect?.(option) : onWrong?.(option);
    }} />;
  }
  if (response.type === "money") {
    return <MoneyAnswerRow label={label} ready={ready} waitingNote={waitingNote} onSubmit={(cents) => {
      const typed = typedMoneyText(cents);
      return cents === Math.round(response.answer * 100) ? onCorrect?.(typed) : onWrong?.(typed);
    }} />;
  }
  const answer = String(response.answer);
  return <TypedAnswerRow label={label} ready={ready} waitingNote={waitingNote} onSubmit={(typed) => (String(typed) === answer ? onCorrect?.(String(typed)) : onWrong?.(String(typed)))} maxLength={maxLength} />;
}
