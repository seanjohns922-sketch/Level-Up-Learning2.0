"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragHintBar, DragSecondaryButton, DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";
import { Counter } from "@/components/week4/GroupPicture";
import type { DivisionGroupsQuestion } from "@/data/activities/year2/lessonEngine";

const FRIENDS = ["Ava", "Noah", "Mia", "Leo", "Zoe", "Jack", "Ruby", "Max", "Isla", "Sam"];

function Strawberry({ size }: { size: number }) {
  return (
    <svg aria-hidden viewBox="0 0 40 40" width={size} height={size} className="block">
      <path d="M20 37C10 31 5 22 7 15c2-5 8-6 13-4 5-2 11-1 13 4 2 7-3 16-13 22z" fill="#ef4444" stroke="#b91c1c" strokeWidth="2" />
      <path d="M12 9l5 3 3-6 3 6 5-3-2 6H14z" fill="#22c55e" stroke="#15803d" strokeWidth="1.5" strokeLinejoin="round" />
      {[[14, 19], [20, 17], [26, 19], [16, 25], [24, 25], [20, 30]].map(([x, y]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="1.2" ry="1.8" fill="#fde68a" />)}
    </svg>
  );
}

/** A tap deals to the friend with the fewest, starting from the next in turn, so tapping is always fair. */
function nextFairPlate(counts: number[], from: number) {
  const fewest = Math.min(...counts);
  for (let step = 0; step < counts.length; step += 1) {
    const plate = (from + step) % counts.length;
    if (counts[plate] === fewest) return plate;
  }
  return from;
}

/** Groups of up to 4 sit in two columns; bigger groups in five, so a group reads as a pattern. */
const groupColumns = (size: number) => (size <= 4 ? 2 : 5);

/**
 * Division by moving real things. Sharing: deal strawberries onto each friend's plate, then say
 * how many each friend gets. Grouping: fill groups of a set size, then say how many groups.
 * Nothing is pre-filled, so the answer comes from the child's own sharing.
 */
export default function DivisionDragTask({ questionData, onCorrect, onWrong }: {
  questionData: DivisionGroupsQuestion;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const { total, groups, groupSize, mode, answer } = questionData;
  const sharing = mode === "sharing";
  // Sharing has one plate per friend from the start; grouping opens a new group as each one fills.
  const [counts, setCounts] = useState<number[]>(() => (sharing ? Array(groups).fill(0) : [0]));
  const [nextPlate, setNextPlate] = useState(0);
  const placed = counts.reduce((sum, n) => sum + n, 0);
  const left = total - placed;
  const fair = counts.every((n) => n === counts[0]);
  const ready = left === 0 && (!sharing || fair);
  const dealTo = nextFairPlate(counts, nextPlate);

  const thing = sharing ? "strawberry" : "counter";
  const things = sharing ? "strawberries" : "counters";
  const prompt = sharing
    ? `Share ${total} strawberries equally between ${groups} friends.`
    : `Put ${total} counters into groups of ${groupSize}. How many groups can you make?`;

  function share(target: string | null) {
    if (left === 0) return;
    const plate = target === null ? dealTo : Number(target);
    if (!Number.isInteger(plate) || plate < 0 || plate >= groups) return;
    setCounts((current) => current.map((n, i) => (i === plate ? n + 1 : n)));
    setNextPlate((plate + 1) % groups);
  }

  function group() {
    if (left === 0) return;
    setCounts((current) => {
      const next = [...current];
      next[next.length - 1] += 1;
      if (next[next.length - 1] === groupSize && left > 1) next.push(0);
      return next;
    });
  }

  function takeBack(plate: number) {
    setCounts((current) => current.map((n, i) => (i === plate ? Math.max(0, n - 1) : n)));
    setNextPlate(plate);
  }

  function startAgain() {
    setCounts(sharing ? Array(groups).fill(0) : [0]);
    setNextPlate(0);
  }

  function submit(typed: number) {
    if (typed === answer) onCorrect?.();
    else onWrong?.(String(typed));
  }

  const open = counts.length - 1;

  return (
    <DragTaskCard badge={sharing ? "Share it out" : "Make groups"} prompt={prompt}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        <div className="flex flex-col gap-2 rounded-xl border-2 border-[#fcd9a0] bg-[#fff7e6] p-3 lg:w-[290px] lg:shrink-0">
          <div className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#92400e]">{thing} pile</div>
          {left === 0 ? <div className="grid flex-1 place-items-center py-4 text-xl font-extrabold text-[#92400e]">All used!</div> : (
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: left }, (_, i) => (
                <DragPiece key={i} label={sharing ? `Strawberry. Tap to give it to ${FRIENDS[dealTo]}` : "Counter. Tap to put it in the open group"} onPlace={sharing ? share : (target) => { if (target === null || target === `group-${open}`) group(); }} accepts={sharing ? (id) => /^\d+$/.test(id) : (id) => id === `group-${open}`} className="rounded-full">
                  {sharing ? <Strawberry size={40} /> : <Counter size={40} />}
                </DragPiece>
              ))}
            </div>
          )}
        </div>

        {sharing ? (
          <div className="grid flex-1 gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(groups, 5)}, minmax(0, 1fr))` }}>
            {counts.map((count, plate) => (
              <div key={plate} className="flex flex-col items-center gap-1">
                <div data-drop-target={plate} className="flex min-h-[132px] w-full flex-wrap content-center items-center justify-center gap-1 rounded-[50%] border-[2.5px] border-[#cdebe4] bg-[#f8fdfc] px-6 py-5">
                  {Array.from({ length: count }, (_, i) => (
                    <button key={i} type="button" aria-label={`Take a strawberry back from ${FRIENDS[plate]}`} onClick={() => takeBack(plate)} className="rounded-full">
                      <Strawberry size={groups > 5 ? 26 : 32} />
                    </button>
                  ))}
                </div>
                <div className="text-[18px] font-extrabold">{FRIENDS[plate]}</div>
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

      <DragHintBar actions={<DragSecondaryButton onClick={startAgain} disabled={placed === 0}>Start again</DragSecondaryButton>}>
        {sharing
          ? left === 0 && !fair
            ? "Some friends have more than others. Tap a strawberry on a plate to take it back, then share it fairly."
            : "Drag one at a time, or tap a strawberry to deal it to the next friend."
          : "A new empty group appears each time one is full. Drag a counter, or tap one to put it in."}
      </DragHintBar>

      <TypedAnswerRow
        key={`${total}-${groups}-${mode}`}
        label={sharing ? "Each friend gets" : "Number of groups"}
        after={sharing ? things : undefined}
        ready={ready}
        waitingNote={`The answer box opens once every ${thing} is ${sharing ? "shared fairly" : "in a group"}.`}
        onSubmit={submit}
      />
    </DragTaskCard>
  );
}
