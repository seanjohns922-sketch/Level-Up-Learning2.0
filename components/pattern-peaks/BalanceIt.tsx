"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragHintBar, TypedAnswerRow } from "@/components/drag/DragTaskKit";
import { BALANCE_MAX_TILES, BALANCE_TILES, balanceHint, balanceTilt, type PatternHandsOn } from "@/lib/pattern-level3-hands-on";

type Plan = Extract<PatternHandsOn, { kind: "balance" }>;

const ARM = 190; // px from the post to each pan's hook
const STAGE_WIDTH = 600; // room for both 200px pans at full tilt
const PAN = "pan-right";
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** A weight on a pan: a block whose width grows a little with its number, so 22 looks heavier than 5. */
function Weight({ value, tone }: { value: number; tone: "fixed" | "tile" }) {
  const width = Math.min(96, 40 + value * 1.6);
  return (
    <span className={`grid h-[46px] place-items-center rounded-lg border-2 border-b-[5px] font-[family-name:var(--font-display)] text-[22px] font-black ${tone === "fixed" ? "border-[#4c1d95] bg-[#7c3aed] text-white" : "border-[#b45309] bg-[#fbbf24] text-[#3b2304]"}`} style={{ width }}>
      {value}
    </span>
  );
}

/** One pan hanging from the beam: the weights sit on a dish; the right pan also takes tiles. */
function Pan({ side, drop, lift, children }: { side: "left" | "right"; drop: number; lift: number; children: React.ReactNode }) {
  return (
    <div className="absolute top-[54px] flex w-[200px] flex-col items-center transition-transform duration-300 ease-out"
      style={{ left: `calc(50% ${side === "left" ? "-" : "+"} ${ARM}px)`, transform: `translate(-50%, ${lift}px)` }}>
      <div className="h-[34px] w-[2px] bg-[#6b4f2a]" />
      <div data-drop-target={drop ? PAN : undefined} data-balance-pan={side}
        className="flex min-h-[64px] w-full flex-wrap-reverse content-start items-end justify-center gap-1.5 rounded-b-[40px] border-b-[6px] border-[#8a6a3a] bg-[#fdf6e3] px-2 pb-2 pt-1 data-[drag-over]:bg-[#fef3c7] data-[drag-over]:ring-4 data-[drag-over]:ring-[#f59e0b]/40">
        {children}
      </div>
    </div>
  );
}

/**
 * Balance it (Pattern Peaks Week 5, Week 8 Lesson 3): both sides of "22 + 5 = 4 + ?" sit on a balance
 * as weights. The child drags 10, 5 and 1 tiles onto the right pan (a tap adds one too; a tap on a
 * tile in the pan takes it off) and the beam tips to the heavier side until it is level. Then the
 * missing part is typed, exactly as the lesson always asked.
 */
export default function BalanceIt({ plan, onCorrect, onWrong }: { plan: Plan; onCorrect?: (response?: string) => void; onWrong?: (answer?: string) => void }) {
  const [tiles, setTiles] = useState<number[]>([]);
  const left = sum(plan.left);
  const right = plan.known + sum(tiles);
  const tilt = balanceTilt(left, right);
  const level = left === right;
  const lift = Math.sin((tilt * Math.PI) / 180) * ARM;
  // Level 4 brings its own tiles (with a 50) for bigger numbers; Level 3 keeps 10, 5 and 1.
  const tileValues = plan.tiles ?? BALANCE_TILES;
  const full = tiles.length >= (plan.maxTiles ?? BALANCE_MAX_TILES);
  const add = (value: number) => { if (!full) setTiles((current) => [...current, value].sort((a, b) => b - a)); };
  const remove = (index: number) => setTiles((current) => current.filter((_, i) => i !== index));

  return (
    <div className="flex flex-col gap-3" data-balance={level ? "level" : tilt > 0 ? "left" : "right"}>
      <div className="relative mx-auto h-[250px] max-w-full overflow-hidden rounded-2xl border-2 border-[#e9dcc0] bg-[linear-gradient(#fffdf7,#fbf3e2)]" style={{ width: STAGE_WIDTH }}>
        {/* post and base */}
        <div className="absolute bottom-[14px] left-1/2 h-[178px] w-[14px] -translate-x-1/2 rounded-t-md bg-[#8a6a3a]" />
        <div className="absolute bottom-[8px] left-1/2 h-[14px] w-[150px] -translate-x-1/2 rounded-full bg-[#6b4f2a]" />
        {/* beam */}
        <div className="absolute left-1/2 top-[48px] h-[12px] rounded-full bg-[#6b4f2a] transition-transform duration-300 ease-out"
          style={{ width: ARM * 2 + 24, transform: `translateX(-50%) rotate(${-tilt}deg)` }} />
        <div className={`absolute left-1/2 top-[40px] h-[28px] w-[28px] -translate-x-1/2 rounded-full border-4 ${level ? "border-[#16a34a] bg-[#dcfce7]" : "border-[#6b4f2a] bg-[#fde68a]"}`} />
        <Pan side="left" drop={0} lift={lift}>
          {plan.left.map((value, index) => <Weight key={index} value={value} tone="fixed" />)}
        </Pan>
        <Pan side="right" drop={1} lift={-lift}>
          <Weight value={plan.known} tone="fixed" />
          {tiles.map((value, index) => (
            <button key={`${index}-${value}`} type="button" aria-label={`Take the ${value} tile off`} onClick={() => remove(index)} data-balance-tile={value}>
              <Weight value={value} tone="tile" />
            </button>
          ))}
        </Pan>
      </div>

      <div className="mx-auto grid max-w-full grid-cols-2 gap-3 text-center font-[family-name:var(--font-display)] text-[20px] font-black text-[#2a1c0c]" style={{ width: STAGE_WIDTH }}>
        <span className="rounded-xl bg-[#f5f3ff] px-3 py-2">{plan.left.join(" + ")} = {left}</span>
        <span className="rounded-xl bg-[#f5f3ff] px-3 py-2">{[plan.known, ...tiles].join(" + ")} = {right}</span>
      </div>

      <DragHintBar actions={
        <div className="flex items-center gap-2">
          <span className="text-xs font-black uppercase tracking-[0.12em] text-[#7a5d33]">Tiles</span>
          {tileValues.map((value) => (
            <DragPiece key={value} label={`A ${value} tile. Drag it onto the right pan, or tap to add it`} disabled={full}
              accepts={(target) => target === PAN} onPlace={() => add(value)} className="rounded-lg disabled:opacity-40">
              <Weight value={value} tone="tile" />
            </DragPiece>
          ))}
        </div>
      }>
        <span aria-live="polite">{balanceHint(left, right)}</span>
      </DragHintBar>

      <TypedAnswerRow label={`${plan.left[0]} + ${plan.left[1]} = ${plan.known} +`} ready={level}
        waitingNote="When the beam is level, both sides are equal."
        onSubmit={(typed) => { if (!level) return; if (typed === plan.answer) onCorrect?.(String(typed)); else onWrong?.(String(typed)); }} />
    </div>
  );
}
