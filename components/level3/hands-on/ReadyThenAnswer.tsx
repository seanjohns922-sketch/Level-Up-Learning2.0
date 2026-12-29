"use client";

import { useState, type ReactNode } from "react";
import ResponseRow from "@/components/level3/hands-on/ResponseRow";
import type { Level3Response } from "@/lib/level3-hands-on";

/**
 * A Level 2 hands-on board (the hill, the join) followed by the lesson's own answer, which wakes up
 * when the board says it is done. The board is given a setter for that, exactly as Level 2 uses it.
 */
export default function ReadyThenAnswer({ board, response, label, waitingNote, maxLength, onCorrect, onWrong }: {
  board: (onReady: (ready: boolean) => void) => ReactNode;
  response: Level3Response;
  label: string;
  waitingNote: string;
  maxLength?: number;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [ready, setReady] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      {board(setReady)}
      <ResponseRow response={response} label={label} ready={ready} waitingNote={waitingNote} maxLength={maxLength} onCorrect={onCorrect} onWrong={onWrong} />
    </div>
  );
}
