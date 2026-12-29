"use client";

import type { ReactNode } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { Counter } from "@/components/ground/hands-on/TenFrameBuilder";

export type ActOutItem = "apple" | "counter";

function Apple({ eaten = false }: { eaten?: boolean }) {
  if (eaten) {
    return (
      <svg aria-hidden viewBox="0 0 40 48" className="h-12 w-10">
        <path d="M20 4c1 3 1 5 0 8" stroke="#7c4a1e" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M14 12c-4 4 2 8-1 12s-4 8 1 12 2 8 6 8 6-4 6-8 5-4 1-12-3-8-1-12c-3-2-9-2-12 0z" fill="#fde68a" stroke="#b45309" strokeWidth="2" />
        <path d="M20 16v22" stroke="#b45309" strokeWidth="2" strokeDasharray="2 4" />
      </svg>
    );
  }
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="h-12 w-12">
      <path d="M24 12c-6-5-18-3-18 10 0 12 8 22 13 22 3 0 3-1 5-1s2 1 5 1c5 0 13-10 13-22 0-13-12-15-18-10z" fill="#ef4444" stroke="#991b1b" strokeWidth="2.5" />
      <path d="M24 12c0-4 1-7 3-9" stroke="#7c4a1e" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M27 7c4-4 9-3 11-1-3 3-8 4-11 1z" fill="#22c55e" stroke="#15803d" strokeWidth="1.5" />
      <ellipse cx="15" cy="20" rx="3.5" ry="5" fill="#fff" opacity=".45" />
    </svg>
  );
}

function ItemArt({ item, gone = false, joined = false }: { item: ActOutItem; gone?: boolean; joined?: boolean }) {
  if (item === "apple") return <Apple eaten={gone} />;
  return <span className={gone ? "opacity-45 grayscale" : ""}><Counter part={joined ? "b" : "a"} size={40} /></span>;
}

function Mat({ id, title, note, tone, children }: { id: string; title: string; note?: string; tone: "home" | "away" | "new"; children: ReactNode }) {
  const style = tone === "home" ? "border-[#facc15] bg-[#fef9c3]" : tone === "new" ? "border-[#fdba74] bg-[#fff7ed]" : "border-dashed border-[#94a3b8] bg-[#f1f5f9]";
  return (
    <div data-drop-target={id} className={`flex min-h-[200px] min-w-0 flex-1 flex-col gap-2 rounded-xl border-[3px] p-3 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 ${style}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[15px] font-extrabold uppercase tracking-[0.1em] text-[#713f12]">{title}</span>
        {note ? <span className="text-[15px] font-bold text-[#713f12]">{note}</span> : null}
      </div>
      <div className="flex flex-1 flex-wrap content-center items-center justify-center gap-2">{children}</div>
    </div>
  );
}

const Crossed = ({ children }: { children: ReactNode }) => (
  <span className="relative grid place-items-center">{children}<span aria-hidden className="absolute inset-0 grid place-items-center text-[34px] font-black leading-none text-[#e11d48]">×</span></span>
);

const Slot = () => <span aria-hidden className="h-12 w-12 rounded-full border-[3px] border-dashed border-[#f59e0b]/60" />;

/**
 * Act out the story. Taking away: the story's start amount is on the home mat and the ones that go
 * are dragged (or tapped) onto the away mat. Joining: the start amount is on the home mat and the
 * new ones are dragged across to join it. Either way a piece can be dragged back if the child
 * changes their mind, and empty spaces show how many the story moves when it says so.
 */
export default function ActOutMats({ mode, start, change, moved, onMove, item = "counter", homeTitle, awayTitle, showSlots = true, crossed = false, limit, assessmentMode = false }: {
  mode: "take" | "join";
  start: number;
  change: number;
  moved: number;
  onMove: (delta: 1 | -1) => void;
  item?: ActOutItem;
  homeTitle: string;
  awayTitle: string;
  /** Show the empty spaces still to fill, when the story gives the number that moves. */
  showSlots?: boolean;
  /** Taking away: the ones the story removes are crossed out, ready to be dragged away. */
  crossed?: boolean;
  /** The most that can be moved (taking away defaults to all of them). */
  limit?: number;
  /** A weekly quiz: the mats carry no counts ("started with 5", "2 to join"), so the counting is the child's. */
  assessmentMode?: boolean;
}) {
  const most = limit ?? (mode === "take" ? start : change);
  const count = (note: string) => (assessmentMode ? undefined : note);
  const piece = (key: string, label: string, accepts: string, delta: 1 | -1, art: ReactNode) => (
    <DragPiece key={key} label={label} disabled={delta === 1 && moved >= most} accepts={(target) => target === accepts} onPlace={() => onMove(delta)} className="grid place-items-center rounded-full">
      {art}
    </DragPiece>
  );
  const slots = (count: number) => (showSlots ? Array.from({ length: Math.max(0, count) }, (_, index) => <Slot key={`slot-${index}`} />) : null);

  if (mode === "take") {
    return (
      <div className="flex flex-col gap-3 sm:flex-row">
        <Mat id="home" title={homeTitle} note={count(`started with ${start}`)} tone="home">
          {Array.from({ length: start - moved }, (_, index) => piece(`home-${index}`, `Drag this one to ${awayTitle.toLowerCase()}, or tap it`, "away", 1, crossed && index >= start - change ? <Crossed><ItemArt item={item} /></Crossed> : <ItemArt item={item} />))}
          {slots(Math.min(moved, change))}
        </Mat>
        <Mat id="away" title={awayTitle} note={count(showSlots ? `${moved} of ${change}` : String(moved))} tone="away">
          {Array.from({ length: moved }, (_, index) => piece(`away-${index}`, "Drag this one back, or tap it", "home", -1, <ItemArt item={item} gone />))}
          {slots(change - moved)}
        </Mat>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Mat id="home" title={homeTitle} note={count(`started with ${start}`)} tone="home">
        {Array.from({ length: start }, (_, index) => <span key={`start-${index}`} className="grid place-items-center"><ItemArt item={item} /></span>)}
        {Array.from({ length: moved }, (_, index) => piece(`joined-${index}`, "Drag this one back, or tap it", "new", -1, <ItemArt item={item} joined />))}
      </Mat>
      <Mat id="new" title={awayTitle} note={count(`${change - moved} to join`)} tone="new">
        {Array.from({ length: change - moved }, (_, index) => piece(`new-${index}`, "Drag this one onto the mat, or tap it", "home", 1, <ItemArt item={item} joined />))}
        {change === moved ? <span className="text-[17px] font-bold text-[#9a3412]">All joined!</span> : null}
      </Mat>
    </div>
  );
}
