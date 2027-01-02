"use client";

import { useEffect, useState } from "react";
import TenFrameBuilder, { type CounterPart } from "@/components/ground/hands-on/TenFrameBuilder";

/**
 * Make a friendly ten: the first number's ones sit in a ten-frame (green). Orange counters from the
 * second number are dragged in (or the pile tapped) until the frame is full, making the next ten;
 * the rest of the second number is what is still to add.
 */
export default function FriendlyTen({ a, b, fill, onReady }: { a: number; b: number; fill: number; onReady: (ready: boolean) => void }) {
  const start = 10 - fill;
  const [moved, setMoved] = useState(0);
  const ready = moved === fill;
  useEffect(() => onReady(ready), [ready, onReady]);
  const cells: CounterPart[] = [...Array<CounterPart>(start).fill("a"), ...Array<CounterPart>(moved).fill("b")];
  return (
    <div className="flex flex-col gap-3">
      {/* The sum line below names every number, so the frame shows no unlabelled count ("5", then "10"). */}
      <TenFrameBuilder cells={cells} parts={["b"]} capacity={10} max={10} showTotal={false} onAdd={() => setMoved(Math.min(fill, moved + 1))} onRemove={(index) => { if (index >= start) setMoved(moved - 1); }} />
      <div aria-live="polite" className="flex flex-wrap items-center justify-center gap-x-3 rounded-xl bg-[#f0fbf8] px-4 py-2.5 text-center">
        <span className="font-[family-name:var(--font-display)] text-[24px] font-black text-[#0f2f2a]">
          {a} + <span className="text-[#ea580c]">{moved}</span> = {a + moved}
        </span>
        <span className="text-[17px] font-bold text-[#3f5f59]">
          {ready ? `· A friendly ten! Now add the rest: ${b - fill} more.` : `· Move ${fill - moved} more of the ${b} to fill the frame.`}
        </span>
      </div>
    </div>
  );
}
