"use client";

import { Minus, Plus } from "lucide-react";
import type { PrepNumberNexusQuizVisual } from "@/data/quizzes/prepNumberNexus";
import GroundObjectToken from "@/components/ground/GroundObjectToken";

function Surface({ children }: { children: React.ReactNode }) {
  return <div className="mb-4 rounded-lg border border-cyan-900/15 bg-[#f8fbfc] p-4 text-slate-950 shadow-[0_8px_24px_rgba(15,23,42,0.08)] sm:p-5">{children}</div>;
}

function Token({ token = "crystal", muted = false }: { token?: string; muted?: boolean }) {
  return <GroundObjectToken objectType={token} size="sm" muted={muted} />;
}

const COLUMN_CLASSES: Record<number, string> = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-5" };

function Tokens({ count, structured = false, columns }: { count: number; structured?: boolean; columns?: number }) {
  const layout = (columns && COLUMN_CLASSES[columns]) ?? (structured ? "grid-cols-5" : "grid-cols-4 sm:grid-cols-5");
  return <div className={`grid w-fit justify-center gap-2 ${layout}`}>{Array.from({ length: count }, (_, index) => <Token key={index} />)}</div>;
}

/** Where the dots sit on a dice face (cells of a 3 by 3 grid, read left to right). */
const DICE_CELLS: Record<number, number[]> = { 0: [], 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function DiceFace({ count }: { count: number }) {
  const cells = DICE_CELLS[count] ?? [];
  return <div className="grid h-28 w-28 grid-cols-3 grid-rows-3 place-items-center rounded-2xl border-2 border-slate-300 bg-white p-2 shadow-sm">{Array.from({ length: 9 }, (_, index) => cells.includes(index) ? <Token key={index} /> : <span key={index} />)}</div>;
}

/** A domino: the amount split over two dice faces, larger half first. */
function Domino({ count }: { count: number }) {
  const left = Math.ceil(count / 2);
  return <div className="flex items-center gap-1 rounded-2xl border-2 border-slate-400 bg-slate-100 p-1"><DiceFace count={left} /><span className="h-24 w-0.5 bg-slate-400" /><DiceFace count={count - left} /></div>;
}

/** A compact ten-frame (rows of five); `filled` cells hold a counter. */
function TenFrame({ filled }: { filled: number }) {
  return <div className="grid w-fit grid-cols-5 gap-1 rounded-lg border-2 border-slate-500 bg-slate-500 p-1">{Array.from({ length: 10 }, (_, index) => <span key={index} className="grid h-12 w-12 place-items-center rounded bg-white">{index < filled ? <Token /> : null}</span>)}</div>;
}

function Collection({ count, structured, columns, layout }: { count: number; structured?: boolean; columns?: number; layout?: "dice" | "domino" | "ten_frame" }) {
  if (layout === "dice") return <DiceFace count={count} />;
  if (layout === "domino") return <Domino count={count} />;
  if (layout === "ten_frame") return <TenFrame filled={count} />;
  return <Tokens count={count} structured={structured} columns={columns} />;
}

function PatternToken({ token }: { token: string }) {
  if (token === "?") return <span className="grid h-12 w-12 place-items-center rounded-lg border-2 border-dashed border-slate-400 bg-white text-2xl font-black">?</span>;
  return <Token token={token} />;
}

export default function GroundNumberNexusQuizVisual({ visual }: { visual: PrepNumberNexusQuizVisual }) {
  if (visual.type === "ground_quiz_collection") {
    return <Surface><div className="flex flex-wrap items-start justify-center gap-5">{visual.groups.map((count, index) => <div key={index} className="flex min-w-32 flex-col items-center gap-3 rounded-lg border border-cyan-800/20 bg-white p-4">{visual.labels?.[index] ? <div className="text-sm font-black text-slate-700">{visual.labels[index]}</div> : null}<Collection count={count} structured={visual.structured} columns={visual.columns?.[index]} layout={visual.layout} /></div>)}</div></Surface>;
  }

  if (visual.type === "ground_quiz_sequence") {
    return <Surface><div className="flex flex-wrap items-center justify-center gap-3">{visual.values.map((value, index) => <span key={index} className={`grid h-16 min-w-16 place-items-center rounded-lg border px-3 text-3xl font-black ${value === null ? "border-dashed border-slate-400 bg-white text-slate-500" : "border-cyan-700/30 bg-cyan-50"}`}>{value ?? "?"}</span>)}</div></Surface>;
  }

  if (visual.type === "ground_quiz_part_whole") {
    // The quiz gives no help: the known part's counters only, in rows of five with no frame. A frame of
    // the whole would leave the missing part as empty cells to count.
    const known = visual.parts.find((part): part is number => part !== null);
    return <Surface><div className="flex flex-col items-center gap-4"><span className="grid h-16 min-w-20 place-items-center rounded-lg border border-emerald-700/30 bg-emerald-50 px-4 text-3xl font-black">{visual.whole}</span><div className="h-5 w-px bg-cyan-900/30" /><div className="flex gap-4">{visual.parts.map((part, index) => <span key={index} className={`grid h-16 min-w-20 place-items-center rounded-lg border px-4 text-3xl font-black ${part === null ? "border-dashed border-slate-400 bg-white text-slate-500" : "border-cyan-700/30 bg-cyan-50"}`}>{part ?? "?"}</span>)}</div>{known !== undefined && visual.whole <= 10 ? <Tokens count={known} structured /> : null}</div></Surface>;
  }

  if (visual.type === "ground_quiz_change") {
    const removing = visual.action === "remove";
    return <Surface><div className="flex flex-wrap items-center justify-center gap-5"><div className="rounded-lg border border-cyan-800/20 bg-white p-4"><Tokens count={visual.start} structured /></div><span className={`grid h-12 w-12 place-items-center rounded-full ${removing ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"}`}>{removing ? <Minus aria-hidden /> : <Plus aria-hidden />}</span><div className={`rounded-lg border p-4 ${removing ? "border-rose-700/25 bg-rose-50" : "border-emerald-700/25 bg-emerald-50"}`}><Tokens count={visual.change} structured /></div></div></Surface>;
  }

  if (visual.type === "ground_quiz_share") {
    // Sharing shows the empty groups to share into. Grouping shows one example group only:
    // drawing every finished group would show the answer.
    const trayCount = visual.groupSize ? 1 : visual.groups ?? 1;
    return <Surface><div className="space-y-5"><div className="flex justify-center"><Tokens count={visual.total} structured /></div><div className={trayCount > 1 ? "grid gap-3 sm:grid-cols-2 md:grid-cols-3" : "flex justify-center"}>{Array.from({ length: trayCount }, (_, index) => <div key={index} className="min-h-20 min-w-40 rounded-lg border-2 border-dashed border-cyan-800/25 bg-white p-3">{visual.groupSize ? <div className="flex justify-center"><Tokens count={visual.groupSize} /></div> : null}</div>)}</div></div></Surface>;
  }

  return <Surface><div className="space-y-4"><div className="flex flex-wrap justify-center gap-3">{visual.sequence.map((token, index) => <PatternToken key={index} token={token} />)}</div>{visual.choices ? <div className="grid gap-3 sm:grid-cols-3">{visual.choices.map((choice, choiceIndex) => <div key={choiceIndex} className="rounded-lg border border-cyan-800/20 bg-white p-3"><div className="mb-2 text-center text-sm font-black">Pattern {String.fromCharCode(65 + choiceIndex)}</div><div className="flex flex-wrap justify-center gap-2">{choice.map((token, index) => <PatternToken key={index} token={token} />)}</div></div>)}</div> : null}</div></Surface>;
}
