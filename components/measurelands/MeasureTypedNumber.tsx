"use client";

import { useState, type ReactNode } from "react";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { useLessonLevel } from "@/lib/level1-look";
import { halvesAsDecimal, typedQuantityMatches, typedQuantityWords } from "@/lib/typed-answers";

/**
 * Once an answer is checked, right or wrong, the box and Check show as done: the card has taken its answer
 * and Next Question is the way on (a lesson gives no second go, and a test or quiz draws the card afresh to
 * change it). Keyed by the question, so a card that asks a second question in the same box opens again.
 */
function useAnswered(question: string) {
  const [answered, setAnswered] = useState<string | null>(null);
  return { is: answered === question, mark: () => setAnswered(question) };
}

/**
 * A measured number typed instead of picked from three (Levels 4-6 "typed, not picked"): "52",
 * "52 m" and "52 metres" are all the answer the choices marked as right; anything else is wrong.
 * The typed text goes to the card as the child's answer, as a tapped choice did; a wrong one carries its
 * unit ("3 cm"), so the sheet and the quiz review read it as a length.
 */
export function MeasureTypedNumber({ label, unit, answer, ready = true, waitingNote = "", halves = false, onCorrect, onWrong }: {
  label: string;
  /** The unit after the box ("m", "cm²", "°"), as the choices showed it. */
  unit: string;
  answer: number;
  ready?: boolean;
  waitingNote?: string;
  /** Level 4 part units: a half may be typed as a mixed number ("12 1/2" is 12.5). */
  halves?: boolean;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  const done = useAnswered(`${label}|${unit}|${answer}`);
  return (
    <SlimTypedAnswer tone="measure" label={label} units={[unit]} ready={ready} done={done.is} waitingNote={waitingNote} allowSlash={halves}
      onSubmit={([typed]) => {
        if (!ready || done.is) return;
        const text = typed ?? "";
        done.mark();
        if (!typedQuantityMatches(halves ? halvesAsDecimal(text) : text, answer, unit)) { onWrong(typedQuantityWords(text, unit)); return; }
        onCorrect(text);
      }} />
  );
}

/**
 * A Level 2 count or difference ("How many more cubes?") is typed, not picked from three (L2-ML-J03).
 * Every other level keeps its number choices, passed in as children.
 */
export function Level2TypedCount({ label, unit, answer, onCorrect, onWrong, children }: {
  label: string;
  unit: string;
  answer: number;
  onCorrect: () => void;
  onWrong: (response?: string) => void;
  children: ReactNode;
}) {
  if (useLessonLevel() !== 2) return <>{children}</>;
  return <div className="mx-auto w-full max-w-[420px]" data-level2-typed-count><MeasureTypedNumber label={label} unit={unit} answer={answer} onCorrect={() => onCorrect()} onWrong={onWrong} /></div>;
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
  const done = useAnswered(`${label}|${units.join(" ")}|${answerSmall}`);
  return (
    <SlimTypedAnswer tone="measure" label={label} units={units} someBlank ready done={done.is} waitingNote=""
      onSubmit={(typed) => {
        if (done.is) return;
        done.mark();
        // A blank box is none of that unit; anything that is not a number (in the box's own unit) is wrong.
        const amount = (value: string, unit: string) => {
          if (!value.trim()) return 0;
          const number = Number(value.replace(/[^\d.]/g, ""));
          return typedQuantityMatches(value, number, unit) ? number : NaN;
        };
        const total = amount(typed[0] ?? "", units[0]) * ratio + amount(typed[1] ?? "", units[1]);
        const text = typed.map((value, i) => (value.trim() ? `${value.replace(/\s*[a-zA-Z]+$/, "")} ${units[i]}` : "")).filter(Boolean).join(" ");
        // Compared within a tiny tolerance: 1.15 m is 114.99999999999999 cm in floating point.
        if (Math.abs(total - answerSmall) < 1e-9 * Math.max(1, answerSmall)) onCorrect(text); else onWrong(text);
      }} />
  );
}
