"use client";

import { useState, type ReactNode } from "react";
import DragPiece from "@/components/drag/DragPiece";
import SortHoops, { movePlacement } from "@/components/drag/SortHoops";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { cannotHappenAnswer, CHANCE_LINE_STOPS, chanceLineHint, type ChanceCard, type ChanceLinePlan, type ChanceStopKey } from "@/lib/chance-level3-hands-on";

const ZONE = "chance-";

/**
 * Place it on the chance line: event cards wait in a tray and are dragged onto the Impossible to
 * Certain line; the word under a placed card lights. A tap (or Enter) picks a card up and a tap on
 * the line puts it down, so no child is stuck if dragging is hard; a placed card taps back off.
 * "place" boards wake the question's answers once every card is on. "pile" boards take one card into
 * the asked pile, and that card is the answer.
 */
export default function ChanceLineBoard({ plan, icons, aside, locked, onReady, onPile }: {
  plan: Exclude<ChanceLinePlan, { mode: "possible" }>;
  icons?: Record<string, string>;
  /** The question's own picture (spinner, bag, die, coin), drawn beside the line so the answers stay on screen. */
  aside?: ReactNode;
  locked: boolean;
  onReady: () => void;
  onPile: (label: string) => void;
}) {
  const [placement, setPlacement] = useState<Record<string, ChanceStopKey>>({});
  const [held, setHeld] = useState<string | null>(null);
  const tray = plan.cards.filter((card) => !placement[card.id]);
  const isOpen = (key: ChanceStopKey) => plan.mode === "place" || key === plan.pile;

  const put = (card: ChanceCard, key: ChanceStopKey) => {
    if (locked || !isOpen(key)) return;
    setHeld(null);
    if (plan.mode === "pile") return onPile(card.label);
    const next = { ...placement, [card.id]: key };
    setPlacement(next);
    if (plan.cards.every((c) => next[c.id])) onReady();
  };
  const takeOff = (card: ChanceCard) => {
    if (locked) return;
    setPlacement((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== card.id)) as Record<string, ChanceStopKey>);
  };
  const tapZone = (key: ChanceStopKey) => {
    const card = plan.cards.find((c) => c.id === held);
    if (card) put(card, key);
  };

  const cardFace = (card: ChanceCard, small: boolean) => (
    <span className="flex items-center gap-2 text-left">
      {icons?.[card.label] ? <span aria-hidden className={small ? "text-xl" : "text-3xl"}>{icons[card.label]}</span> : null}
      <span className={`${small ? "text-[13px]" : "text-base"} font-black leading-tight text-[#2b1d4a]`}>{card.label}</span>
    </span>
  );

  const board = (
    <div className="min-w-0 flex-1 space-y-3">
      <div className="grid grid-cols-5 gap-1.5">
        {CHANCE_LINE_STOPS.map((stop) => {
          const open = isOpen(stop.key);
          const here = plan.cards.filter((card) => placement[card.id] === stop.key);
          const lit = here.length > 0 || (plan.mode === "pile" && open);
          return (
            <div key={stop.key} role="button" tabIndex={held && open ? 0 : -1} aria-label={`Put on ${stop.label}`}
              data-drop-target={open ? `${ZONE}${stop.key}` : undefined} data-chance-stop={stop.key}
              onClick={() => tapZone(stop.key)}
              onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); tapZone(stop.key); } }}
              className={`flex ${plan.cards.length > 1 ? "min-h-[132px]" : "min-h-[96px]"} flex-col items-stretch justify-end gap-1.5 rounded-xl border-2 p-1.5 transition data-[drag-over]:border-solid data-[drag-over]:shadow-[0_0_0_5px_rgba(124,58,237,0.2)] ${open ? "border-dashed" : "border-transparent opacity-45"} ${held && open ? "cursor-pointer" : ""}`}
              style={{ borderColor: open ? `${stop.colour}99` : undefined, background: lit ? `${stop.colour}14` : undefined }}>
              {plan.mode === "pile" && open ? <span className="text-center text-[11px] font-black uppercase tracking-[0.12em]" style={{ color: stop.colour }}>{stop.label} pile</span> : null}
              {here.map((card) => (
                <button key={card.id} type="button" disabled={locked} aria-label={`Take ${card.label} off the line`}
                  onClick={(event) => { event.stopPropagation(); takeOff(card); }} data-chance-placed={card.id}
                  className="rounded-lg border-2 bg-white px-2 py-1.5 shadow-sm" style={{ borderColor: stop.colour }}>
                  {cardFace(card, true)}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      {/* The line itself: a red-to-green bar with a dot and word for each stop; a word lights once a card sits on it. */}
      <div className="relative">
        <div className="absolute inset-x-[10%] top-1/2 h-3.5 -translate-y-1/2 rounded-full bg-[linear-gradient(90deg,#dc2626,#f59e0b_40%,#84cc16_70%,#16a34a)]" />
        <div className="relative grid grid-cols-5 gap-1.5">
          {CHANCE_LINE_STOPS.map((stop) => <span key={stop.key} className="mx-auto h-5 w-5 rounded-full border-[3px] bg-white" style={{ borderColor: stop.colour }} />)}
        </div>
      </div>
      <div className="grid grid-cols-5 gap-1.5 text-center">
        {CHANCE_LINE_STOPS.map((stop) => {
          const lit = plan.cards.some((card) => placement[card.id] === stop.key);
          return <span key={stop.key} data-chance-word={lit ? "lit" : undefined} className={`rounded-full px-1 py-0.5 text-[13px] font-black sm:text-sm ${lit ? "text-white" : "text-[#6b6280]"}`} style={{ background: lit ? stop.colour : undefined }}>{stop.label}</span>;
        })}
      </div>
      {tray.length ? (
        <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-[#d6c8ef] bg-white/70 p-2.5" data-chance-tray>
          <span className="hidden text-[11px] font-black uppercase tracking-[0.14em] text-[#7c6aa6] sm:block">Still to place</span>
          {tray.map((card) => (
            <div key={card.id} className="relative">
              <DragPiece label={`Place ${card.label}`} disabled={locked} accepts={(target) => target.startsWith(ZONE)}
                onPlace={(target) => (target === null ? setHeld((current) => (current === card.id ? null : card.id)) : put(card, target.slice(ZONE.length) as ChanceStopKey))}
                className={`min-h-[64px] max-w-[260px] rounded-xl border-[3px] bg-white px-3 py-2 pr-9 shadow-[0_6px_14px_rgba(60,42,90,0.14)] ${held === card.id ? "border-[#7c3aed] ring-4 ring-[#7c3aed]/25" : "border-[#d6c8ef]"}`}>
                {cardFace(card, false)}
              </DragPiece>
              <OptionReadAloudButton text={card.label} className="absolute right-1 top-1/2 z-10 -translate-y-1/2 scale-75" />
            </div>
          ))}
        </div>
      ) : null}
      <p className="m-0 text-center text-[15px] font-bold text-[#4c3d75]" aria-live="polite">{chanceLineHint(plan, plan.cards.length - tray.length)}</p>
    </div>
  );
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[#e4d8f5] bg-[#faf7ff] p-3 sm:flex-nowrap sm:p-4" data-chance-line={plan.mode}>
      {aside ? <div className="mx-auto shrink-0 [&_.chance-visual]:mb-0 [&_.chance-visual]:border-0 [&_.chance-visual]:bg-transparent [&_.chance-visual]:p-0">{aside}</div> : null}
      {board}
    </div>
  );
}

/**
 * Can it happen? (Chance Hollow Week 3 "which result is NOT possible?"): each outcome card is dragged
 * into Can happen or Cannot happen (or tapped, then a hoop). Once all are sorted, Check gives the card
 * in Cannot happen as the answer, marked exactly as tapping that choice was.
 */
export function ChanceOutcomeHoops({ plan, icons, locked, onAnswer }: {
  plan: ChanceLinePlan;
  icons?: Record<string, string>;
  locked: boolean;
  onAnswer: (answer: string) => void;
}) {
  const [placement, setPlacement] = useState<Record<string, string>>({});
  const sorted = plan.cards.every((card) => placement[card.id]);
  const check = () => {
    const cannot = plan.cards.filter((card) => placement[card.id] === "cannot").map((card) => card.label);
    onAnswer(cannotHappenAnswer(plan, placement) ?? (cannot.join(", ") || "none"));
  };
  return (
    <div className="mb-4 space-y-3" data-chance-line="possible">
      <SortHoops items={plan.cards} placement={placement} locked={locked} trayLabel="Outcomes"
        onPlace={(id, hoop) => setPlacement((current) => movePlacement(current, id, hoop))}
        hoops={[{ id: "can", label: "Can happen", color: "#16a34a" }, { id: "cannot", label: "Cannot happen", color: "#dc2626" }]}
        renderItem={(card) => <>
          {icons?.[card.label] ? <span aria-hidden className="text-2xl">{icons[card.label]}</span> : null}
          <span className="text-[13px] font-black leading-tight text-[#2b1d4a]">{card.label}</span>
        </>} />
      <div className="flex flex-wrap items-center justify-center gap-3">
        <p className="m-0 text-[15px] font-bold text-[#4c3d75]" aria-live="polite">{chanceLineHint(plan, Object.keys(placement).length)}</p>
        <button type="button" onClick={check} disabled={!sorted || locked} className="min-h-[52px] rounded-xl bg-[#6d28d9] px-7 text-lg font-black text-white disabled:opacity-40">Check</button>
      </div>
    </div>
  );
}
