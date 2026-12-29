"use client";

import ShareGroupBoard from "@/components/activities/ShareGroupBoard";
import { useShareGroup } from "@/lib/share-group";
import { DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";

/** Make groups of a size by dragging counters in, skip count the full groups, then type the total. */
export default function BuildGroupsSkipCount({ total, perGroup, answer, onCorrect, onWrong }: {
  total: number;
  perGroup: number;
  answer: string;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const state = useShareGroup({ mode: "grouping", total, groupSize: perGroup });
  const full = state.counts.filter((count) => count === perGroup).length;
  return (
    <DragTaskCard badge="Make groups" prompt={`Make groups of ${perGroup} using ${total} counters.`}>
      <ShareGroupBoard state={state} />
      <div aria-live="polite" className="rounded-xl bg-[#f0fbf8] px-4 py-2 text-center font-[family-name:var(--font-display)] text-[24px] font-black text-[#0f2f2a]">
        Skip count: {full ? Array.from({ length: full }, (_, i) => (i + 1) * perGroup).join(" → ") : "…"}
      </div>
      <TypedAnswerRow label="How many altogether?" ready={state.ready} waitingNote="The answer box opens once every counter is in a group." onSubmit={(n) => (String(n) === answer ? onCorrect?.() : onWrong?.(String(n)))} />
    </DragTaskCard>
  );
}
