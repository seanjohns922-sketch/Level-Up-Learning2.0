"use client";

import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { optionForTyped } from "@/lib/starpath-level4-6-hands-on";

/**
 * A Starpath grid reference ("C2") or coordinate (x, then y) typed instead of picked. It answers
 * with the id of the choice it names, so it is marked as picking that choice was; anything else is
 * marked wrong with what was typed.
 */
export default function StarpathTypedChoice({ kind, options, locked, onAnswer }: {
  kind: "reference" | "point";
  options: Array<{ id: string; label: string }>;
  locked: boolean;
  onAnswer: (optionId: string | null, typed: string) => void;
}) {
  return (
    <div className="mx-auto w-full max-w-sm" data-starpath-typed={kind}>
      <SlimTypedAnswer tone="starpath" label={kind === "reference" ? "Type the grid reference (letter, then number)" : "Type the coordinates: x (across), then y (up)"}
        units={kind === "reference" ? [""] : [",", ""]} placeholder={kind === "reference" ? "Type it" : ""} ready={!locked} waitingNote=""
        onSubmit={(typed) => onAnswer(optionForTyped(kind, typed, options), kind === "reference" ? typed[0] ?? "" : `(${typed[0] ?? ""}, ${typed[1] ?? ""})`)} />
    </div>
  );
}
