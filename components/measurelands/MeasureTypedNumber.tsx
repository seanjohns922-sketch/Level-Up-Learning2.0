"use client";

import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { typedQuantityMatches } from "@/lib/typed-answers";

/**
 * A measured number typed instead of picked from three (Levels 4-6 "typed, not picked"): "52",
 * "52 m" and "52 metres" are all the answer the choices marked as right; anything else is wrong.
 * The typed text goes to the card as the child's answer, as a tapped choice did.
 */
export function MeasureTypedNumber({ label, unit, answer, ready = true, waitingNote = "", onCorrect, onWrong }: {
  label: string;
  /** The unit after the box ("m", "cm²", "°"), as the choices showed it. */
  unit: string;
  answer: number;
  ready?: boolean;
  waitingNote?: string;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  return (
    <SlimTypedAnswer tone="measure" label={label} units={[unit]} ready={ready} waitingNote={waitingNote}
      onSubmit={([typed]) => { if (!ready) return; const text = typed ?? ""; if (typedQuantityMatches(text, answer, unit)) onCorrect(text); else onWrong(text); }} />
  );
}

/**
 * A reading in two units typed in two boxes ("1 m 60 cm", "1 h 15 min"). Either box may be left
 * empty (read as none), and the total is marked against the answer in the small unit, so "1 m 60 cm"
 * and "0 m 160 cm" are the same length. The typed text goes to the card as the child's answer.
 */
export function MeasureTypedMixed({ label, units, ratio, answerSmall, onCorrect, onWrong }: {
  label: string;
  /** The big and small unit after the two boxes ("m", "cm"). */
  units: [string, string];
  /** Small units in one big unit (100 cm in a metre, 60 minutes in an hour). */
  ratio: number;
  answerSmall: number;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  return (
    <SlimTypedAnswer tone="measure" label={label} units={units} someBlank ready waitingNote=""
      onSubmit={(typed) => {
        const [big, small] = typed.map((value, i) => (value.trim() ? (typedQuantityMatches(value, Number(value.replace(/[^\d.]/g, "")), units[i]) ? Number(value.replace(/[^\d.]/g, "")) : NaN) : 0));
        const text = typed.map((value, i) => (value.trim() ? `${value.replace(/\s*[a-zA-Z]+$/, "")} ${units[i]}` : "")).filter(Boolean).join(" ");
        if (Number.isFinite(big) && Number.isFinite(small) && big! * ratio + small! === answerSmall) onCorrect(text); else onWrong(text);
      }} />
  );
}
