"use client";

import { useState } from "react";
import SortHoops from "@/components/drag/SortHoops";
import { useQuizPicks } from "@/lib/quiz-picks";

type SortItem<U extends string> = { label: string; unit: U; emoji?: string; icon?: string; imageSrc?: string };
export type UnitBin<U extends string> = { unit: U; title: string; glyph: string; color: string };

const WRONG_FLASH_MS = 600;

/**
 * Level 3 Measurelands unit sorts as drag into the hoops (cm or m, g or kg, mL or L, seconds, minutes or
 * hours). Marking is exactly the tap version's: a card dropped in the wrong hoop counts as a wrong
 * answer, flashes and goes back; a right one stays with a tick; the last right card finishes the task.
 * A tap on a card and then a hoop still works, for a child who finds dragging hard.
 */
export default function UnitSortHoops<U extends string>({ items, bins, trayLabel, onCorrect, onWrong }: {
  items: SortItem<U>[];
  bins: UnitBin<U>[];
  trayLabel: string;
  onCorrect: () => void;
  /** The child's answer in words: the card and the hoop it was put in ("spoon in Kilograms"). */
  onWrong: (answer?: string) => void;
}) {
  const [placement, setPlacement] = useState<Record<string, string>>({});
  const [wrong, setWrong] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const cards = items.map((item) => ({ ...item, id: item.label }));
  // A weekly quiz takes the whole sort as one answer: every card stays where the child puts it (none is
  // marked), and the last card records the sort.
  const quiz = useQuizPicks();
  const hoopTitle = (unit: string) => bins.find((bin) => bin.unit === unit)?.title ?? unit;

  const place = (label: string, unit: string | null) => {
    if (done || unit === null || placement[label]) return;
    const item = items.find((candidate) => candidate.label === label);
    if (!item) return;
    if (quiz) {
      const next = { ...placement, [label]: unit };
      setPlacement(next);
      if (!items.every((candidate) => next[candidate.label])) return;
      setDone(true);
      if (items.every((candidate) => next[candidate.label] === candidate.unit)) onCorrect();
      else onWrong(items.map((candidate) => `${candidate.label} in ${hoopTitle(next[candidate.label]!)}`).join(", "));
      return;
    }
    if (item.unit !== unit) {
      setWrong(label);
      onWrong(`${label} in ${hoopTitle(unit)}`);
      window.setTimeout(() => setWrong((current) => (current === label ? null : current)), WRONG_FLASH_MS);
      return;
    }
    const next = { ...placement, [label]: unit };
    setPlacement(next);
    if (items.every((candidate) => next[candidate.label])) { setDone(true); onCorrect(); }
  };

  return (
    <div className="space-y-2">
      <SortHoops items={cards} placement={placement} onPlace={place} locked={done} trayLabel={trayLabel}
        hoops={bins.map((bin) => ({ id: bin.unit, label: bin.title, color: bin.color, icon: <span aria-hidden className="text-lg">{bin.glyph}</span> }))}
        statusOf={(card) => (quiz ? null : placement[card.id] ? "correct" : wrong === card.id ? "wrong" : null)}
        renderItem={(card) => <>
          {/* eslint-disable-next-line @next/next/no-img-element -- the card art is a small local picture, as in the tap sort */}
          {card.imageSrc ? <img src={card.imageSrc} alt="" className="h-11 w-11 object-contain" /> : <span aria-hidden className="text-3xl leading-none">{card.emoji ?? card.icon}</span>}
          <span className="text-[13px] font-black leading-tight text-[#2c1c07]">{card.label}</span>
        </>} />
      <p className="m-0 text-center text-sm font-bold text-[#7c4a12]">Drag each card into its hoop, or tap it and then a hoop.</p>
    </div>
  );
}
