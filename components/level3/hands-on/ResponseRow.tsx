"use client";

import { ChoiceRow, TypedAnswerRow } from "@/components/drag/DragTaskKit";
import type { Level3Response } from "@/lib/level3-hands-on";

/**
 * The answer to a hands-on task, given the way the lesson has always asked for it: one of its own
 * choices, or a typed number. It stays asleep (and says why) until the hands-on part is done.
 */
export default function ResponseRow({ response, label, ready, waitingNote, onCorrect, onWrong }: {
  response: Level3Response;
  label: string;
  ready: boolean;
  waitingNote: string;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const mark = (given: string) => (given === String(response.answer) ? onCorrect?.(given) : onWrong?.(given));
  if (response.type === "choice") {
    return <ChoiceRow options={response.options} ready={ready} waitingNote={waitingNote} onChoose={mark} />;
  }
  return <TypedAnswerRow label={label} ready={ready} waitingNote={waitingNote} onSubmit={(typed) => mark(String(typed))} />;
}
