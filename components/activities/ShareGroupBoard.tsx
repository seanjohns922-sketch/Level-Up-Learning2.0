"use client";

import DragPiece from "@/components/drag/DragPiece";
import { DragHintBar, DragSecondaryButton } from "@/components/drag/DragTaskKit";
import { Counter } from "@/components/week4/GroupPicture";
import type { ShareGroupState } from "@/lib/share-group";

const FRIENDS = ["Ava", "Noah", "Mia", "Leo", "Zoe", "Jack", "Ruby", "Max", "Isla", "Sam"];

export type ShareThing = "strawberry" | "counter";

function Strawberry({ size }: { size: number }) {
  return (
    <svg aria-hidden viewBox="0 0 40 40" width={size} height={size} className="block">
      <path d="M20 37C10 31 5 22 7 15c2-5 8-6 13-4 5-2 11-1 13 4 2 7-3 16-13 22z" fill="#ef4444" stroke="#b91c1c" strokeWidth="2" />
      <path d="M12 9l5 3 3-6 3 6 5-3-2 6H14z" fill="#22c55e" stroke="#15803d" strokeWidth="1.5" strokeLinejoin="round" />
      {[[14, 19], [20, 17], [26, 19], [16, 25], [24, 25], [20, 30]].map(([x, y]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="1.2" ry="1.8" fill="#fde68a" />)}
    </svg>
  );
}

const Thing = ({ thing, size }: { thing: ShareThing; size: number }) => (thing === "strawberry" ? <Strawberry size={size} /> : <Counter size={size} />);

/** Groups of up to 4 sit in two columns; bigger groups in five, so a group reads as a pattern. */
const groupColumns = (size: number) => (size <= 4 ? 2 : 5);


/**
 * Division by moving real things. Sharing: deal things onto each plate (a tap always deals fairly).
 * Grouping: fill groups of a set size, a new group opening as each fills. Nothing is pre-filled,
 * so the answer comes from the child's own sharing.
 */
export default function ShareGroupBoard({ state, thing = state.setup.mode === "sharing" ? "strawberry" : "counter", plateNames = "friends" }: {
  state: ShareGroupState;
  thing?: ShareThing;
  /** Sharing plates are named friends, or numbered groups or children. */
  plateNames?: "friends" | "groups" | "children";
}) {
  const { setup, counts, left, placed, fair, dealTo } = state;
  const sharing = setup.mode === "sharing";
  const word = thing === "strawberry" ? "strawberry" : "counter";
  const plateName = (plate: number) => (plateNames === "friends" ? FRIENDS[plate]! : `${plateNames === "groups" ? "Group" : "Child"} ${plate + 1}`);
  const plateWord = plateNames === "friends" ? "friend" : plateNames === "groups" ? "group" : "child";
  const open = counts.length - 1;
  const groupSize = setup.mode === "grouping" ? setup.groupSize : 0;
  const shareTarget = (target: string | null) => state.share(target === null ? dealTo : Number(target));

  return (
    <>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        <div className="flex flex-col gap-2 rounded-xl border-2 border-[#fcd9a0] bg-[#fff7e6] p-3 lg:w-[290px] lg:shrink-0">
          <div className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#92400e]">{word} pile</div>
          {left === 0 ? <div className="grid flex-1 place-items-center py-4 text-xl font-extrabold text-[#92400e]">All used!</div> : sharing && state.ready ? (
            <div className="flex flex-col gap-2">
              <div className="text-[17px] font-extrabold text-[#92400e]">Left over: not enough for every {plateWord}</div>
              <div className="flex flex-wrap gap-2">{Array.from({ length: left }, (_, i) => <Thing key={i} thing={thing} size={40} />)}</div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: left }, (_, i) => (
                <DragPiece
                  key={i}
                  label={sharing ? `${thing === "strawberry" ? "Strawberry" : "Counter"}. Tap to give it to ${plateName(dealTo)}` : "Counter. Tap to put it in the open group"}
                  onPlace={sharing ? shareTarget : (target) => { if (target === null || target === `group-${open}`) state.group(); }}
                  accepts={sharing ? (id) => /^\d+$/.test(id) : (id) => id === `group-${open}`}
                  className="rounded-full"
                >
                  <Thing thing={thing} size={40} />
                </DragPiece>
              ))}
            </div>
          )}
        </div>

        {sharing ? (
          <div className="grid flex-1 gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(counts.length, 5)}, minmax(0, 1fr))` }}>
            {counts.map((count, plate) => (
              <div key={plate} className="flex flex-col items-center gap-1">
                <div data-drop-target={plate} className="flex min-h-[132px] w-full flex-wrap content-center items-center justify-center gap-1 rounded-[50%] border-[2.5px] border-[#cdebe4] bg-[#f8fdfc] px-6 py-5">
                  {Array.from({ length: count }, (_, i) => (
                    <button key={i} type="button" aria-label={`Take a ${word} back from ${plateName(plate)}`} onClick={() => state.takeBack(plate)} className="rounded-full">
                      <Thing thing={thing} size={counts.length > 5 ? 26 : 32} />
                    </button>
                  ))}
                </div>
                <div className="text-[18px] font-extrabold">{plateName(plate)}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-1 flex-wrap content-start items-start justify-center gap-4">
            {counts.map((count, index) => {
              const full = count === groupSize;
              return (
                <div key={index} className="flex flex-col items-center gap-1">
                  <div data-drop-target={full ? undefined : `group-${index}`} className={`grid place-items-center gap-1 rounded-xl border-[2.5px] p-3 ${full ? "border-[#0f9f8f] bg-[#f0fbf8]" : "border-dashed border-[#9fd9cf] bg-white"}`} style={{ gridTemplateColumns: `repeat(${groupColumns(groupSize)}, 34px)`, minHeight: 96, minWidth: 110 }}>
                    {Array.from({ length: count }, (_, i) => <Counter key={i} size={32} />)}
                  </div>
                  <div className={`text-sm font-extrabold ${full ? "text-[#0f766e]" : "text-[#6b8f88]"}`}>{full ? `Full · ${groupSize}` : count ? `${count} of ${groupSize}` : "New group"}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <DragHintBar actions={<DragSecondaryButton onClick={state.startAgain} disabled={placed === 0}>Start again</DragSecondaryButton>}>
        {sharing
          ? left < counts.length && !fair
            ? `Some ${plateWord === "child" ? "children" : `${plateWord}s`} have more than others. Tap a ${word} on a plate to take it back, then share it fairly.`
            : `Drag one at a time, or tap a ${word} to deal it to the next ${plateWord}.`
          : "A new empty group appears each time one is full. Drag a counter, or tap one to put it in."}
      </DragHintBar>
    </>
  );
}
