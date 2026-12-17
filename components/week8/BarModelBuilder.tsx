"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragHintBar, DragSecondaryButton, DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";

const CELL = 34;

function Block({ tone }: { tone: "known" | "added" }) {
  return <span aria-hidden className={`block h-[34px] rounded-md border-2 ${tone === "known" ? "border-[#0f766e] bg-[#5eead4]" : "border-[#c2410c] bg-[#fdba74]"}`} style={{ width: CELL }} />;
}

/**
 * Build the bar model: the whole bar sits on top and the known part below it. The child drags
 * blocks onto the end of the part bar until it is as long as the whole, then types how many blocks
 * the missing part needed. One answer form: the typed number.
 */
export default function BarModelBuilder({ total, part, answer, onCorrect, onWrong }: {
  total: number;
  part: number;
  missing?: number;
  options?: string[];
  answer: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [added, setAdded] = useState(0);
  const room = total - part;
  const matched = added === room;
  const width = total * (CELL + 4);

  return (
    <DragTaskCard badge="Build the bar model" prompt={`The whole is ${total}. One part is ${part}. Build the missing part.`}>
      <div className="overflow-x-auto rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] p-4">
        <div className="mx-auto flex flex-col gap-2" style={{ width }}>
          <div className="grid h-12 place-items-center rounded-xl border-2 border-[#b45309] bg-[#fcd34d] font-[family-name:var(--font-display)] text-[26px] font-black text-[#78350f]">{total}</div>
          <div data-drop-target={matched ? undefined : "bar"} className="flex min-h-[52px] items-center gap-1 rounded-xl p-1 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300">
            <span className="relative flex gap-1">
              {Array.from({ length: part }, (_, i) => <Block key={i} tone="known" />)}
              <span className="absolute inset-0 grid place-items-center font-[family-name:var(--font-display)] text-[24px] font-black text-[#134e4a]">{part}</span>
            </span>
            {Array.from({ length: added }, (_, i) => (
              <button key={i} type="button" aria-label="Take this block off" disabled={i !== added - 1} onClick={() => setAdded(added - 1)} className="disabled:cursor-default"><Block tone="added" /></button>
            ))}
            {!matched ? <span className="h-[34px] rounded-md border-2 border-dashed border-[#94a3b8]" style={{ width: CELL }} /> : null}
          </div>
        </div>
      </div>
      <DragHintBar actions={<>
        {!matched ? (
          <DragPiece label="A block. Drag it onto the end of the part bar, or tap to add it" accepts={(id) => id === "bar"} onPlace={() => setAdded(Math.min(room, added + 1))} className="rounded-md">
            <Block tone="added" />
          </DragPiece>
        ) : null}
        <DragSecondaryButton onClick={() => setAdded(0)} disabled={added === 0}>Start again</DragSecondaryButton>
      </>}>
        {matched ? "The bars match! Count the orange blocks." : "Drag blocks onto the part bar until it is as long as the whole."}
      </DragHintBar>
      <TypedAnswerRow
        label="The missing part"
        before={`${part} + `}
        after={`= ${total}`}
        ready={matched}
        waitingNote="The answer box opens when the part bar is as long as the whole."
        onSubmit={(typed) => (typed === answer ? onCorrect?.() : onWrong?.(String(typed)))}
      />
    </DragTaskCard>
  );
}
