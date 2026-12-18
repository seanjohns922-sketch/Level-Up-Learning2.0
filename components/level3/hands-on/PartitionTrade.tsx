"use client";

import { useState } from "react";
import { DragCheckButton, DragHintBar, DragSecondaryButton } from "@/components/drag/DragTaskKit";
import { MatColumn, matColumns, PLACE_TITLE } from "@/components/level3/hands-on/PlaceMat";
import { PLACE_VALUE, placeCount, partitionExpression, singularPlace, tradePartition, type Level3HandsOn } from "@/lib/level3-hands-on";

/**
 * Partition another way (Level 3 Week 1 Lesson 2, the Level 2 trade a block grown to thousands):
 * the number sits on a Thousands | Hundreds | Tens | Ones mat the usual way. Dragging a block onto
 * the next column (or tapping it) trades it for 10 of that place; the number never changes, but its
 * partition does. The partition is checked exactly as the four typed boxes always were.
 */
export default function PartitionTrade({ plan, onCorrect, onWrong }: {
  plan: Extract<Level3HandsOn, { kind: "partition" }>;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [history, setHistory] = useState<number[][]>([plan.standard]);
  const [note, setNote] = useState("");
  const counts = history[history.length - 1]!;
  const lastFrom = history.length > 1 ? history[history.length - 2]!.findIndex((count, index) => counts[index]! < count) : -1;
  const changed = counts.some((count, index) => count !== plan.standard[index]);
  const total = counts.reduce((sum, count, index) => sum + count * PLACE_VALUE[plan.places[index]!], 0);

  function trade(from: number) {
    const result = tradePartition(plan.places, counts, from);
    if (!result.ok) return setNote(result.reason);
    setNote(`1 ${singularPlace(plan.places[from]!)} = 10 ${plan.places[from + 1]}. Still ${plan.target.toLocaleString("en-AU")}.`);
    setHistory([...history, result.counts]);
  }

  function check() {
    const given = partitionExpression(plan.places, counts);
    if (changed && total === plan.target) onCorrect?.(given);
    else onWrong?.(given);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid min-w-0 gap-2.5" style={{ gridTemplateColumns: matColumns(plan.places) }}>
        {plan.places.map((place, index) => {
          const into = plan.places[index + 1];
          return (
            <MatColumn
              key={place}
              place={place}
              count={counts[index]!}
              caption={`${placeCount(place, counts[index]!)} = ${(counts[index]! * PLACE_VALUE[place]).toLocaleString("en-AU")}`}
              tone={lastFrom === index - 1 && lastFrom >= 0 ? "active" : "plain"}
              glowing={(at) => lastFrom === index - 1 && lastFrom >= 0 && at >= counts[index]! - 10}
              tradeInto={into && counts[index]! > 0 ? into : undefined}
              tradeLabel={into ? `A ${singularPlace(place)}. Drag it to ${PLACE_TITLE[into]}, or tap it, to trade it for 10 ${into}` : undefined}
              onTrade={() => trade(index)}
            />
          );
        })}
      </div>
      <DragHintBar actions={<>
        <DragSecondaryButton onClick={() => { setHistory(history.slice(0, -1)); setNote(""); }} disabled={history.length < 2}>Undo trade</DragSecondaryButton>
        <DragCheckButton onClick={check} />
      </>}>
        <span aria-live="polite" className="block font-[family-name:var(--font-display)] text-[20px] font-black text-[#0f2f2a]">
          {partitionExpression(plan.places, counts)} = {total.toLocaleString("en-AU")}
        </span>
        <span className="block text-[16px] font-bold text-[#3f5f59]">
          {note || (changed ? `Still ${plan.target.toLocaleString("en-AU")}: a new way to make it.` : "The usual way. Drag a block onto the next column, or tap it, to make it another way.")}
        </span>
      </DragHintBar>
    </div>
  );
}
