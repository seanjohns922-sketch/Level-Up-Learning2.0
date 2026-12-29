"use client";

import { DragCheckButton, DragTaskCard } from "@/components/drag/DragTaskKit";
import MabMat, { MabReadout } from "@/components/placevalue/MabMat";
import { useMabMat } from "@/lib/mab-mat";

/**
 * Build a 2-digit number on a Tens | Ones mat: drag ten rods and one cubes from the supply, drag
 * them back (or tap them) to take them off. A live line says what the mat shows.
 */
export default function MabBuild({
  target,
  maxTens,
  maxOnes,
  onCorrect,
  onWrong,
}: {
  target: number;
  maxTens?: number;
  maxOnes?: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const { mat, note, total, add, remove } = useMabMat(maxTens, maxOnes);

  function check() {
    if (total === target) onCorrect?.();
    else onWrong?.(String(total));
  }

  return (
    <DragTaskCard badge="Build the number" prompt={`Build ${target} on the mat.`}>
      <MabMat mat={mat} onAdd={add} onRemove={remove} />
      <MabReadout mat={mat} total={total} note={note}>
        <DragCheckButton onClick={check} disabled={total === 0} />
      </MabReadout>
    </DragTaskCard>
  );
}
