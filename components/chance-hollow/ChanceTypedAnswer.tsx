"use client";

import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { chanceTypedResponse, type ChanceTypedKind } from "@/lib/chance-level4-6-hands-on";

/**
 * A Chance Hollow Levels 4-5 count or fraction typed instead of picked: one number box, or a
 * "[ ] / [ ]" fraction. It answers with the matching choice, so it is marked as tapping it was.
 */
export default function ChanceTypedAnswer({ kind, options, locked, onAnswer }: {
  kind: ChanceTypedKind;
  options: string[];
  locked: boolean;
  onAnswer: (response: string) => void;
}) {
  return (
    <div className="mx-auto mb-2 w-full max-w-md" data-chance-typed={kind}>
      <SlimTypedAnswer tone="chance" label={kind === "fraction" ? "Type the fraction: times it happened / trials" : "Type the number"}
        units={kind === "fraction" ? ["/", ""] : [""]} ready={!locked} waitingNote="" placeholder={kind === "fraction" ? "" : "Type it"}
        onSubmit={(typed) => onAnswer(chanceTypedResponse(kind, typed, options))} />
    </div>
  );
}
