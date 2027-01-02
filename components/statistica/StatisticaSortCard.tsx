"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import DataIcon from "@/components/statistica/DataIcon";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import SortHoops from "@/components/drag/SortHoops";
import { movePlacement } from "@/lib/sort-placement";
import { useEarlyHandsOn, useLessonLevel } from "@/lib/level1-look";
import { useQuizPicks } from "@/lib/quiz-picks";
import { OrderPiece, OrderPodium } from "@/components/drag/OrderPodium";
import { placementFromOrder, podiumOrderTask, slimHoopSortTask } from "@/lib/statistica-level4-6-hands-on";

type Task = Extract<PracticeTask, { kind: "statisticaSort" }>;

type Props = { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string) => void };

export default function StatisticaSortCard(props: Props) {
  const early = useEarlyHandsOn();
  const level = useLessonLevel();
  if (early) return <HoopSort {...props} />;
  // Levels 5 and 6: the ordinal order goes on a slim podium; other data sorts into slim hoops.
  if (podiumOrderTask(level, props.task)) return <PodiumOrder {...props} />;
  if (slimHoopSortTask(level, props.task)) return <HoopSort {...props} slim />;
  return <BinSort {...props} />;
}

/**
 * Levels 5-6 "Put the categories in order": each card goes onto the next podium step, lowest first.
 * The finished podium is marked as the three bins always were: first step Lowest, then Middle, then Highest.
 */
function PodiumOrder({ task, ...callbacks }: Props) {
  const [order, setOrder] = useState<string[]>([]);
  const [settled, setSettled] = useState(false);
  const left = task.items.filter((it) => !order.includes(it.id));
  const done = left.length === 0;
  const label = (id: string) => task.items.find((it) => it.id === id)?.label ?? id;
  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />
      <div className="mx-auto grid max-w-2xl items-end gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
        <OrderPodium slim count={task.items.length} placed={order.map(label)} ends={["Lowest", "Highest"]} />
        <div className="flex flex-col gap-2">
          {left.map((it) => (
            <OrderPiece key={it.id} handsOn label={`Put ${it.label} on the next step`} disabled={settled} onPick={() => setOrder((current) => (current.includes(it.id) ? current : [...current, it.id]))}
              className="flex min-h-[44px] items-center rounded-lg border-2 border-[#b9caaa] bg-[#fffaf0] py-1.5 pl-3 pr-9 text-sm font-black text-[#244531] shadow-sm" speak={{ text: it.label, className: "right-1 top-1/2 -translate-y-1/2" }}>
              {it.label}
            </OrderPiece>
          ))}
          {done ? <p className="m-0 text-sm font-bold text-[#496253]">All on the podium. Check the order.</p> : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <span className="text-sm font-bold text-[#496253]">{done ? "" : "Drag each card onto the next step, lowest first, or tap it."}</span>
        <button type="button" onClick={() => setOrder([])} disabled={settled || order.length === 0} className="h-12 rounded-lg border-2 border-[#b9caaa] bg-white px-5 font-black text-[#244531] disabled:opacity-40">Start again</button>
        <button type="button" onClick={() => { if (settled || !done) return; setSettled(true); markSort(task, placementFromOrder(order), callbacks); }} disabled={settled || !done} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
      </div>
    </div>
  );
}

/**
 * Correct when every item sits in its own category. A mistake records where each item went, written
 * like the correct answer ("Land: Car, Bus. Water: Boat"; an empty group says "none") so the review can show them side by side.
 */
function markSort(task: Task, placement: Record<string, string>, { onCorrect, onWrong }: Omit<Props, "task">) {
  const ok = task.items.every((it) => placement[it.id] === it.category);
  if (ok) onCorrect(JSON.stringify(placement));
  else onWrong(task.categories.map((cat) => `${cat.label}: ${task.items.filter((it) => placement[it.id] === cat.id).map((it) => it.label).join(", ") || "none"}`).join(". "));
}

// Levels 1 and 2: drag each card into its labelled hoop (or tap the card, then the hoop), then Check.
// Levels 5 and 6 use the same hoops, slim: word cards in plain labelled columns.
function HoopSort({ task, slim = false, ...callbacks }: Props & { slim?: boolean }) {
  // A weekly quiz shows only where the child put each card, never ticks and crosses (L1-9), nor a live count
  // of each group (LATER-022).
  const quizPicks = useQuizPicks();
  // Level 2: cards in a hoop lie flat, so a full hoop keeps Check and Next on an iPad screen (L2-ST-J01).
  const compact = useLessonLevel() === 2 && !slim;
  const [placement, setPlacement] = useState<Record<string, string>>({});
  const [settled, setSettled] = useState(false);
  const left = task.items.length - Object.keys(placement).length;
  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />
      <SortHoops items={task.items} hoops={task.categories} placement={placement} locked={settled} slim={slim} compact={compact} showCounts={!quizPicks}
        onPlace={(id, hoop) => setPlacement((current) => movePlacement(current, id, hoop))}
        statusOf={(it) => (settled && !quizPicks ? (placement[it.id] === it.category ? "correct" : "wrong") : null)}
        renderItem={(it, inHoop) => slim
          ? <span className="text-sm font-black leading-tight text-[#244531]">{it.label}</span>
          : compact && inHoop
          ? <><DataIcon name={it.label} size={30} /><span className="text-base font-black leading-tight text-[#244531]">{it.label}</span></>
          : <><DataIcon name={it.label} size={40} /><span className="text-base font-black leading-tight text-[#244531]">{it.label}</span></>} />
      <div className="flex flex-wrap items-center justify-center gap-3">
        <span className="text-sm font-bold text-[#496253]">{left ? "Drag each card into its group, or tap a card and then a group." : "Every card has a group. Check your sorting."}</span>
        <button type="button" onClick={() => { if (settled || left) return; setSettled(true); markSort(task, placement, callbacks); }} disabled={settled || left > 0} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
      </div>
    </div>
  );
}

// Sort each item into its category bin: tap an item to pick it up, tap a bin to
// drop it in. Correct when every item sits in its own category.
function BinSort({ task, onCorrect, onWrong }: Props) {
  const [placement, setPlacement] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);

  const tray = task.items.filter((it) => !placement[it.id]);

  function pickBin(catId: string) {
    if (settled || !selected) return;
    setPlacement((p) => ({ ...p, [selected]: catId }));
    setSelected(null);
  }
  function returnItem(id: string) {
    if (settled) return;
    setPlacement((p) => { const n = { ...p }; delete n[id]; return n; });
  }
  function submit() {
    if (settled) return;
    if (Object.keys(placement).length !== task.items.length) return;
    setSettled(true);
    markSort(task, placement, { onCorrect, onWrong });
  }

  // After checking, mark each placed card right (green) or wrong (red).
  const statusOf = (it: { id: string; category: string }): "correct" | "wrong" | null =>
    settled && placement[it.id] ? (placement[it.id] === it.category ? "correct" : "wrong") : null;

  const chip = (it: { id: string; label: string; category: string }, inBin: boolean) => {
    const status = statusOf(it);
    const stateCls = status === "correct"
      ? "border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-400"
      : status === "wrong"
        ? "border-red-500 bg-red-50 text-red-900 ring-2 ring-red-400"
        : selected === it.id
          ? "border-[#f06b64] bg-[#fff0df] text-[#5b2e27] ring-2 ring-[#f2bc45]/55"
          : "border-[#b9caaa] bg-[#fffaf0] text-[#244531] hover:border-[#f06b64]";
    return (
      <div key={it.id} className="relative">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); if (inBin) returnItem(it.id); else setSelected((s) => (s === it.id ? null : it.id)); }}
          disabled={settled}
          className={["flex min-h-11 items-center gap-1.5 rounded-lg border-2 py-1.5 pl-2.5 pr-11 text-sm font-black transition disabled:opacity-100", stateCls].join(" ")}
        >
          {status === "correct" ? <Check className="h-5 w-5 text-emerald-600" /> : status === "wrong" ? <X className="h-5 w-5 text-red-600" /> : <DataIcon name={it.label} size={20} />}
          {it.label}
        </button>
        {!settled ? <OptionReadAloudButton text={it.label} className="absolute right-1 top-1/2 -translate-y-1/2" /> : null}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />

      {/* tray of items to sort */}
      <div className="mx-auto flex min-h-[52px] max-w-md flex-wrap items-center justify-center gap-2 rounded-lg border border-dashed border-[#f2bc45]/45 bg-[#17281f] p-3">
        {tray.length ? tray.map((it) => chip(it, false)) : <span className="text-xs font-bold text-white/40">All sorted — tap Check!</span>}
      </div>

      {/* category bins */}
      <div className="mx-auto grid max-w-md gap-3" style={{ gridTemplateColumns: `repeat(${task.categories.length === 4 ? 2 : Math.min(task.categories.length, 3)}, minmax(0,1fr))` }}>
        {task.categories.map((cat) => {
          const inThis = task.items.filter((it) => placement[it.id] === cat.id);
          const armed = Boolean(selected) && !settled;
          return (
            <div
              key={cat.id}
              role="button"
              tabIndex={armed ? 0 : -1}
              aria-label={`Put in ${cat.label}`}
              onClick={() => pickBin(cat.id)}
              onKeyDown={(e) => { if (armed && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pickBin(cat.id); } }}
              className={["relative min-h-[92px] rounded-lg border-2 p-2 text-left transition", armed ? "cursor-pointer hover:brightness-110" : "cursor-default"].join(" ")}
              style={{ borderColor: cat.color, background: `${cat.color}14`, boxShadow: armed ? `0 0 0 3px ${cat.color}55` : "none" }}
            >
              <div className="mb-1.5 min-h-9 pr-9 text-center text-xs font-black uppercase tracking-wide" style={{ color: cat.color }}>{cat.label}</div>
              <span onClick={(e) => e.stopPropagation()}><OptionReadAloudButton text={cat.label} className="absolute right-1 top-1" /></span>
              <div className="flex flex-wrap justify-center gap-1.5">{inThis.map((it) => chip(it, true))}</div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-center">
        <button type="button" onClick={submit} disabled={settled || tray.length > 0} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
      </div>
    </div>
  );
}
