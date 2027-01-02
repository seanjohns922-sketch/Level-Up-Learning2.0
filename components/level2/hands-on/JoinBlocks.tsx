"use client";

import { useEffect, useState, type ReactNode } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { MabArt } from "@/components/level2/hands-on/PlaceBlocks";
import { blocksLabel } from "@/lib/split-blocks";

type TwoPlace = "tens" | "ones";
type TwoBlocks = Record<TwoPlace, number>;
const split = (value: number): TwoBlocks => ({ tens: Math.floor(value / 10), ones: value % 10 });
const PLACE_TEXT: Record<TwoPlace, string> = { tens: "text-[#0e7490]", ones: "text-[#b45309]" };

function Pieces({ blocks, render }: { blocks: TwoBlocks; render: (place: TwoPlace, index: number) => ReactNode }) {
  return (
    <div className="flex min-h-[100px] flex-wrap items-end gap-3">
      {blocks.tens ? <div className="flex flex-wrap gap-1.5">{Array.from({ length: blocks.tens }, (_, index) => render("tens", index))}</div> : null}
      {blocks.ones ? <div className="grid grid-cols-[repeat(5,26px)] gap-1.5">{Array.from({ length: blocks.ones }, (_, index) => render("ones", index))}</div> : null}
    </div>
  );
}

const panel = "flex min-w-0 flex-col gap-2 rounded-xl border-2 px-3 py-2.5";

/**
 * Join the blocks (split strategy): both numbers are built in tens and ones. The child drags each
 * number's tens, then its ones, into the Total (or taps them across); the tens and ones sums
 * fill in as the blocks arrive. With wholeColumns, all of a number's tens (or all its ones) move
 * together in one drag or tap, for bigger numbers such as Level 3's doubles (94 + 94).
 */
export function JoinBlocks({ a, b, onReady, wholeColumns = false }: { a: number; b: number; onReady: (ready: boolean) => void; wholeColumns?: boolean }) {
  const [moved, setMoved] = useState<Record<"a" | "b", TwoBlocks>>({ a: { tens: 0, ones: 0 }, b: { tens: 0, ones: 0 } });
  const start = { a: split(a), b: split(b) };
  const left = (part: "a" | "b") => ({ tens: start[part].tens - moved[part].tens, ones: start[part].ones - moved[part].ones });
  const total = { tens: moved.a.tens + moved.b.tens, ones: moved.a.ones + moved.b.ones };
  const tensDone = total.tens === start.a.tens + start.b.tens;
  const onesDone = total.ones === start.a.ones + start.b.ones;
  const ready = tensDone && onesDone;
  useEffect(() => onReady(ready), [ready, onReady]);

  const move = (part: "a" | "b", place: TwoPlace) => setMoved((current) => ({ ...current, [part]: { ...current[part], [place]: wholeColumns ? start[part][place] : current[part][place] + 1 } }));

  const source = (part: "a" | "b", value: number) => {
    const blocks = left(part);
    return (
      <div className={`${panel} border-[#cdebe4] bg-[#f8fdfc]`}>
        <div className="font-[family-name:var(--font-display)] text-[22px] font-black text-[#0f766e]">{value}</div>
        {wholeColumns ? (
          <div className="flex min-h-[100px] flex-wrap items-end gap-3">
            {(["tens", "ones"] as const).map((place) => blocks[place] ? (
              <DragPiece key={place} label={`All ${blocksLabel({ tens: 0, ones: 0, [place]: blocks[place] })} from ${value}. Drag them to the total, or tap to move them`} accepts={(id) => id === `total-${place}`} onPlace={() => move(part, place)} className="rounded-lg p-1 ring-2 ring-[#99f6e4]">
                <span className={place === "tens" ? "flex flex-wrap gap-1.5" : "grid grid-cols-[repeat(5,26px)] gap-1.5"}>
                  {Array.from({ length: blocks[place] }, (_, index) => <MabArt key={index} place={place} />)}
                </span>
              </DragPiece>
            ) : null)}
          </div>
        ) : (
          <Pieces blocks={blocks} render={(place, index) => (
            <DragPiece key={`${place}-${index}`} label={`One ${place === "tens" ? "ten" : "one"} from ${value}. Drag it to the total, or tap to move it`} accepts={(id) => id === `total-${place}`} onPlace={() => move(part, place)} className="rounded">
              <MabArt place={place} />
            </DragPiece>
          )} />
        )}
        <div className="text-[16px] font-extrabold text-[#134e4a]">{blocks.tens || blocks.ones ? `Left: ${blocksLabel(blocks)}` : "All moved!"}</div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[1fr_1fr_1.6fr]">
        {source("a", a)}
        {source("b", b)}
        <div className={`${panel} border-[#0d9488] bg-[#f0fdfa]`}>
          <div className="text-[15px] font-extrabold uppercase tracking-[0.12em] text-[#0f766e]">Total</div>
          <div className="grid flex-1 grid-cols-[1.4fr_1fr] gap-3">
            {(["tens", "ones"] as const).map((place) => (
              <div key={place} data-drop-target={`total-${place}`} className="flex min-h-[150px] flex-col gap-1.5 rounded-lg border-2 border-dashed border-[#99f6e4] bg-white p-2 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300">
                <div className={`text-[13px] font-extrabold uppercase ${PLACE_TEXT[place]}`}>{place}</div>
                <div className={place === "tens" ? "flex flex-wrap gap-1.5" : "grid grid-cols-[repeat(5,26px)] gap-1.5"}>
                  {Array.from({ length: total[place] }, (_, index) => <MabArt key={index} place={place} />)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div aria-live="polite" className="flex flex-wrap items-center justify-center gap-x-4 rounded-xl bg-[#f0fbf8] px-4 py-2.5 font-[family-name:var(--font-display)] text-[24px] font-black text-[#0f2f2a]">
        <span>Tens: {start.a.tens * 10} + {start.b.tens * 10} = <span className={PLACE_TEXT.tens}>{tensDone ? total.tens * 10 : "?"}</span></span>
        <span>· Ones: {start.a.ones} + {start.b.ones} = <span className={PLACE_TEXT.ones}>{onesDone ? total.ones : "?"}</span></span>
      </div>
    </div>
  );
}

/**
 * Take away the blocks (split strategy): the number is built in tens and ones. The child drags the
 * tens being taken away off, then the ones (or taps them). When there are not enough ones, tapping
 * a ten trades it for 10 ones first.
 */
export function TakeAwayBlocks({ total, remove, onReady }: { total: number; remove: number; onReady: (ready: boolean) => void }) {
  const need = split(remove);
  const [blocks, setBlocks] = useState<TwoBlocks>(split(total));
  const [taken, setTaken] = useState<TwoBlocks>({ tens: 0, ones: 0 });
  const [note, setNote] = useState("");
  const ready = taken.tens === need.tens && taken.ones === need.ones;
  useEffect(() => onReady(ready), [ready, onReady]);

  function take(place: TwoPlace) {
    if (taken[place] < need[place]) {
      setNote("");
      setBlocks({ ...blocks, [place]: blocks[place] - 1 });
      return setTaken({ ...taken, [place]: taken[place] + 1 });
    }
    // Tens are all taken but the ones run short: this ten is traded for 10 ones.
    if (place === "tens" && need.ones - taken.ones > blocks.ones) {
      setNote("You traded a ten for 10 ones.");
      return setBlocks({ tens: blocks.tens - 1, ones: blocks.ones + 10 });
    }
    setNote(`You only take away ${place === "tens" ? `${need.tens} ${need.tens === 1 ? "ten" : "tens"}` : `${need.ones} ${need.ones === 1 ? "one" : "ones"}`}.`);
  }

  const shortOfOnes = taken.tens === need.tens && need.ones - taken.ones > blocks.ones;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-[1.5fr_1fr]">
        <div className={`${panel} border-[#cdebe4] bg-[#f8fdfc]`}>
          <div className="font-[family-name:var(--font-display)] text-[22px] font-black text-[#0f766e]">{total}</div>
          <Pieces blocks={blocks} render={(place, index) => (
            <DragPiece key={`${place}-${index}`} label={place === "tens" ? (shortOfOnes ? "A ten. Tap to trade it for 10 ones" : "A ten. Drag it to Take away, or tap it") : "A one. Drag it to Take away, or tap it"} accepts={(id) => id === "take-away"} onPlace={() => take(place)} className={`rounded ${place === "tens" && shortOfOnes ? "shadow-[0_0_0_4px_#fde68a]" : ""}`}>
              <MabArt place={place} />
            </DragPiece>
          )} />
          {/* Once every block is taken away the child reads what is left from the blocks, so the board stops naming it. */}
          <div className="text-[16px] font-extrabold text-[#134e4a]">{ready ? "What is left?" : `Left: ${blocksLabel(blocks) || "nothing"}`}</div>
        </div>
        <div data-drop-target="take-away" className={`${panel} border-dashed border-[#fdba74] bg-[#fff7ed] data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300`}>
          <div className="text-[15px] font-extrabold uppercase tracking-[0.12em] text-[#c2410c]">Take away {remove}</div>
          <div className="opacity-60"><Pieces blocks={taken} render={(place, index) => <MabArt key={`${place}-${index}`} place={place} />} /></div>
          <div className="text-[16px] font-extrabold text-[#c2410c]">{taken.tens || taken.ones ? `Taken: ${blocksLabel(taken)}` : "Drop blocks here"}</div>
        </div>
      </div>
      <div aria-live="polite" className="flex flex-wrap items-center justify-center gap-x-3 rounded-xl bg-[#f0fbf8] px-4 py-2.5 text-center">
        <span className="font-[family-name:var(--font-display)] text-[22px] font-black text-[#0f2f2a]">Take away {blocksLabel(need)}</span>
        <span className="text-[17px] font-bold text-[#3f5f59]">{note || (shortOfOnes ? "· Not enough ones: tap a ten to trade it for 10 ones" : ready ? "· Done! Now read what is left." : "· Tens first, then ones")}</span>
      </div>
    </div>
  );
}
