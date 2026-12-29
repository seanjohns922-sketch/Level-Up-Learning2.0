"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import DataIcon from "@/components/statistica/DataIcon";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import type { Vote, VoteColumn as Column } from "@/lib/statistica-level1-hands-on";

type VoteColumn = Column & { color: string };

const COLUMN_PREFIX = "vote-";
const VISIBLE_VOTES = 4;
const GRAPH_HEIGHT = 230;

/**
 * Votes onto the picture graph (Level 1): each vote card is dragged up into a column, or tapped to
 * send it to its own column, and becomes one picture there. The count under each column grows as
 * the votes go on, so collecting and graphing are one move. Only the next few votes show, so a big
 * survey never fills the screen, and the votes panel goes once it is empty.
 *
 * `strict` columns only take their own votes (collecting); otherwise any column takes any vote, a
 * picture tapped in a column goes back to the votes (`onRemove`), and the card that uses this checks
 * the finished graph (building).
 *
 * `pickThenDrop` (Level 1 building): a tap picks a vote up and a tap on a column drops it there, as
 * in sorting, so a tap is never placed for the child; the column counts stay hidden until it is checked.
 */
export default function StatisticaVoteGraph({ title, votes, columns, placement, onPlace, onRemove, display = "pictures", strict, locked = false, pickThenDrop = false }: {
  title: string;
  votes: Vote[];
  columns: VoteColumn[];
  placement: Record<string, string>;
  onPlace: (voteId: string, columnId: string) => void;
  onRemove?: (voteId: string) => void;
  display?: "objects" | "pictures";
  strict: boolean;
  locked?: boolean;
  pickThenDrop?: boolean;
}) {
  const [held, setHeld] = useState<string | null>(null);
  const waiting = votes.filter((vote) => !placement[vote.id]);
  const inColumn = (columnId: string) => votes.filter((vote) => placement[vote.id] === columnId);
  const colourOf = new Map(columns.map((column) => [column.id, column.color]));
  const tallest = Math.max(1, ...columns.map((column) => inColumn(column.id).length), ...columns.map((column) => votes.filter((vote) => vote.category === column.id).length));
  const unit = Math.min(48, Math.floor(GRAPH_HEIGHT / tallest));

  const send = (vote: Vote, target: string | null) => {
    if (locked) return;
    if (target === null && pickThenDrop) return setHeld((current) => (current === vote.id ? null : vote.id));
    setHeld(null);
    onPlace(vote.id, target === null ? vote.category : target.slice(COLUMN_PREFIX.length));
  };
  const holding = pickThenDrop && !locked && held !== null && waiting.some((vote) => vote.id === held);
  const dropHeld = (columnId: string) => {
    if (!holding) return;
    setHeld(null);
    onPlace(held!, columnId);
  };

  return <div className={`grid gap-4 ${waiting.length ? "md:grid-cols-[minmax(200px,240px)_1fr]" : ""}`} data-vote-graph data-vote-strict={strict ? "true" : "false"}>
    {waiting.length ? <div className="flex flex-col gap-2 rounded-[22px] border-[3px] border-dashed border-[#e2d3b3] bg-[#f8f1e3] p-3">
      <div className="flex items-center justify-between text-xs font-black uppercase tracking-[0.14em] text-[#7a5d33]">
        <span>Votes</span><span data-votes-left={waiting.length}>{waiting.length} left</span>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-1">
        {waiting.slice(0, VISIBLE_VOTES).map((vote) => <div key={vote.id} className="relative">
          <DragPiece label={`Vote for ${vote.label}`} disabled={locked}
            accepts={(target) => target.startsWith(COLUMN_PREFIX) && (!strict || target === `${COLUMN_PREFIX}${vote.category}`)}
            onPlace={(target) => send(vote, target)}
            className={`flex min-h-[60px] w-full items-center gap-3 rounded-2xl border-[3px] px-3 text-left text-lg font-black text-[#2c1c07] shadow-[0_6px_14px_rgba(60,42,20,0.12)] ${held === vote.id ? "border-[#7c3aed] bg-[#f5f3ff] ring-4 ring-[#7c3aed]/25" : "border-[#e7dcc4] bg-white"}`}>
            <DataIcon name={vote.label} color={colourOf.get(vote.category) ?? "#496253"} size={34} />{vote.label}
          </DragPiece>
          <OptionReadAloudButton text={vote.label} className="absolute right-1 top-1/2 z-10 -translate-y-1/2 scale-75" />
        </div>)}
      </div>
    </div> : null}
    <div className="rounded-[22px] border-[3px] border-[#e7dcc4] bg-white px-4 pb-3 pt-3">
      <div className="mb-2 text-center text-xs font-black uppercase tracking-[0.16em] text-[#7a5d33]">{title}</div>
      <div className="flex items-end justify-center gap-4 border-b-[4px] border-[#2c1c07]" style={{ minHeight: GRAPH_HEIGHT + 12 }}>
        {columns.map((column) => <div key={column.id} data-drop-target={`${COLUMN_PREFIX}${column.id}`} data-vote-column={column.id}
          role={pickThenDrop ? "button" : undefined} tabIndex={holding ? 0 : undefined} aria-label={pickThenDrop ? `Put the vote in ${column.label}` : undefined}
          onClick={() => dropHeld(column.id)}
          onKeyDown={(event) => { if (holding && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); dropHeld(column.id); } }}
          className={`flex w-[96px] flex-col-reverse items-center gap-1 rounded-t-2xl px-1 pb-1.5 pt-3 data-[drag-over]:bg-[#ede9fe] data-[drag-over]:shadow-[inset_0_0_0_3px_#7c3aed] ${holding ? "cursor-pointer bg-[#f5f3ff] shadow-[inset_0_0_0_3px_#7c3aed55]" : ""}`}
          style={{ minHeight: GRAPH_HEIGHT + 12 }}>
          {inColumn(column.id).map((vote) => {
            const colour = colourOf.get(vote.category) ?? column.color;
            const cell = display === "objects"
              ? <span data-vote-cell={vote.category} className="block rounded-md" style={{ height: unit - 4, width: unit - 4, background: colour, boxShadow: "inset 0 -3px 0 rgba(0,0,0,0.18)" }} />
              : <span data-vote-cell={vote.category} className="grid place-items-center rounded-lg" style={{ height: unit - 4, width: Math.max(unit + 6, 44), background: `${colour}22`, boxShadow: `inset 0 0 0 2px ${colour}88` }}>
                <DataIcon name={vote.label} color={colour} size={Math.round((unit - 4) * 0.78)} />
              </span>;
            return onRemove && !locked
              ? <button key={vote.id} type="button" aria-label={`Take ${vote.label} off`} onClick={(event) => { if (holding) return; event.stopPropagation(); onRemove(vote.id); }}>{cell}</button>
              : <span key={vote.id}>{cell}</span>;
          })}
        </div>)}
      </div>
      <div className="mt-2 flex justify-center gap-4">
        {columns.map((column) => <div key={column.id} className="flex w-[96px] flex-col items-center text-center">
          <span className="text-base font-black leading-tight text-[#2c1c07] [overflow-wrap:anywhere]">{column.label}</span>
          {pickThenDrop && !locked ? null : <span className="text-2xl font-black tabular-nums" style={{ color: column.color }} data-vote-count={column.id}>{inColumn(column.id).length}</span>}
        </div>)}
      </div>
    </div>
  </div>;
}

