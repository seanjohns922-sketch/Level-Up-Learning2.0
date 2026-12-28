"use client";

import { useState } from "react";
import { DragCheckButton, DragHintBar, DragSecondaryButton, DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";
import TenFrameBuilder, { type CounterPart } from "@/components/ground/hands-on/TenFrameBuilder";

/**
 * Build two parts in a ten-frame with two colours of counter (the Ground ten-frame builder): green
 * counters for the first part, orange for the second. Right when each colour matches its part.
 * With askTotal, the total is not shown while building; once the build is right the child types it.
 */
export default function TwoPartBuild({ badge, prompt, a, b, askTotal = false, onCorrect, onWrong }: {
  badge: string;
  prompt: string;
  a: number;
  b: number;
  askTotal?: boolean;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [cells, setCells] = useState<CounterPart[]>([]);
  const [built, setBuilt] = useState(false);
  const greens = cells.filter((cell) => cell === "a").length;
  const oranges = cells.length - greens;
  const counters = (n: number) => `${n} ${n === 1 ? "counter" : "counters"}`;

  function check() {
    if (greens !== a || oranges !== b) onWrong?.(`${greens} and ${oranges}`);
    else if (askTotal) setBuilt(true);
    else onCorrect?.();
  }

  return (
    <DragTaskCard badge={badge} prompt={prompt}>
      <TenFrameBuilder
        cells={cells}
        parts={["a", "b"]}
        capacity={a + b > 10 ? 20 : 10}
        max={a + b}
        showTotal={!askTotal}
        onAdd={(part) => { if (!built) setCells([...cells, part]); }}
        onRemove={(index) => { if (!built) setCells(cells.filter((_, i) => i !== index)); }}
      />
      {built ? (
        <TypedAnswerRow label="How many altogether?" ready waitingNote="" onSubmit={(n) => (n === a + b ? onCorrect?.() : onWrong?.(String(n)))} />
      ) : (
        <DragHintBar actions={<>
          <DragSecondaryButton onClick={() => setCells([])} disabled={!cells.length}>Start again</DragSecondaryButton>
          <DragCheckButton onClick={check} disabled={!cells.length} />
        </>}>
          Drag {counters(a)} in green and {counters(b)} in orange into the frame, or tap a pile.
        </DragHintBar>
      )}
    </DragTaskCard>
  );
}
