"use client";

import ShareGroupBoard from "@/components/activities/ShareGroupBoard";
import { useShareGroup } from "@/lib/share-group";
import { DragCheckButton, DragHintBar, DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";

type Wrong = (studentAnswer?: string) => void;

/**
 * Share counters between children by dragging (the Level 2 share board), then say whether the
 * share is fair. Right when the answer matches the share on the plates.
 */
export function ShareFairCard({ prompt, total, groups, judgeWhenDone = false, onCorrect, onWrong }: {
  prompt: string;
  total: number;
  groups: number;
  /** Only ask "fair?" once every counter is shared. */
  judgeWhenDone?: boolean;
  onCorrect?: () => void;
  onWrong?: Wrong;
}) {
  const state = useShareGroup({ mode: "sharing", total, groups });
  const even = state.left === 0 && state.fair;
  const judge = (fair: boolean) => (fair === even ? onCorrect?.() : onWrong?.(fair ? "This is fair" : "This isn’t fair"));
  return (
    <DragTaskCard badge="Share it out" prompt={prompt}>
      <ShareGroupBoard state={state} thing="counter" plateNames="children" />
      {!judgeWhenDone || state.left === 0 ? (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => judge(true)} className="min-h-[60px] rounded-xl bg-emerald-600 px-6 text-[22px] font-extrabold text-white">This is fair</button>
          <button type="button" onClick={() => judge(false)} className="min-h-[60px] rounded-xl bg-rose-600 px-6 text-[22px] font-extrabold text-white">This isn’t fair</button>
        </div>
      ) : null}
    </DragTaskCard>
  );
}

/**
 * Share into groups by dragging, leaving any that cannot go round. Typed: say how many are in each
 * group. Checked: right when every group has the same and only the leftovers are still in the pile.
 */
export function ShareGroupsCard({ prompt, total, groups, typed, onCorrect, onWrong }: { prompt: string; total: number; groups: number; typed: boolean; onCorrect?: () => void; onWrong?: Wrong }) {
  const state = useShareGroup({ mode: "sharing", total, groups });
  const each = Math.floor(total / groups);
  return (
    <DragTaskCard badge="Share into groups" prompt={prompt}>
      <ShareGroupBoard state={state} thing="counter" plateNames="groups" />
      {typed ? (
        <TypedAnswerRow key={prompt} label="In each group" ready={state.ready} waitingNote="The answer box opens once the counters are shared fairly." onSubmit={(n) => (n === each ? onCorrect?.() : onWrong?.(String(n)))} />
      ) : (
        <DragHintBar actions={<DragCheckButton onClick={() => (state.ready ? onCorrect?.() : onWrong?.(state.counts.join(", ")))} disabled={state.placed === 0} />}>
          Share them so every group has the same. Any that cannot go round stay in the pile.
        </DragHintBar>
      )}
    </DragTaskCard>
  );
}

/**
 * Put counters into groups of a set size by dragging (a new group opens as each fills). Checked:
 * right once every counter is in a full group. Typed: say how many groups were made.
 */
export function MakeGroupsCard({ prompt, total, size, typed, onCorrect, onWrong }: { prompt: string; total: number; size: number; typed: boolean; onCorrect?: () => void; onWrong?: Wrong }) {
  const state = useShareGroup({ mode: "grouping", total, groupSize: size });
  return (
    <DragTaskCard badge="Make groups" prompt={prompt}>
      <ShareGroupBoard state={state} />
      {typed ? (
        <TypedAnswerRow key={prompt} label="Number of groups" ready={state.ready} waitingNote="The answer box opens once every counter is in a group." onSubmit={(n) => (n === total / size ? onCorrect?.() : onWrong?.(String(n)))} />
      ) : (
        <DragHintBar actions={<DragCheckButton onClick={() => (state.ready ? onCorrect?.() : onWrong?.(`${state.left} not in a group`))} disabled={state.placed === 0} />}>
          Fill each group with {size}. Check when every counter is in a group.
        </DragHintBar>
      )}
    </DragTaskCard>
  );
}
