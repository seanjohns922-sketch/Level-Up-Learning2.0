"use client";

import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { optionForTyped } from "@/lib/starpath-level4-6-hands-on";

/**
 * A Starpath grid reference ("C2"), coordinate (x, then y) or face count typed instead of picked. It
 * answers with the id of the choice it names, so it is marked as picking that choice was; anything else
 * is marked wrong with what was typed.
 */
const LABELS = { reference: "Type the grid reference (letter, then number)", point: "Type the coordinates: x (across), then y (up)", count: "Type the number of faces" } as const;
const UNITS = { reference: [""], point: [",", ""], count: ["faces"] } as const;

export default function StarpathTypedChoice({ kind, options, locked, onAnswer }: {
  kind: "reference" | "point" | "count";
  options: Array<{ id: string; label: string }>;
  locked: boolean;
  onAnswer: (optionId: string | null, typed: string) => void;
}) {
  return (
    <div className="mx-auto w-full max-w-sm" data-starpath-typed={kind}>
      <SlimTypedAnswer tone="starpath" label={LABELS[kind]} units={[...UNITS[kind]]} placeholder={kind === "point" ? "" : "Type it"} ready={!locked} waitingNote=""
        onSubmit={(typed) => onAnswer(optionForTyped(kind, typed, options), kind === "point" ? `(${typed[0] ?? ""}, ${typed[1] ?? ""})` : kind === "count" ? `${typed[0] ?? ""} faces` : typed[0] ?? "")} />
    </div>
  );
}
