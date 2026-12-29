"use client";

import { useState } from "react";
import { DragCheckButton, DragHintBar, DragSecondaryButton, DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";
import ActOutMats, { type ActOutItem } from "@/components/level1/hands-on/ActOutMats";

type Wrong = (studentAnswer?: string) => void;

/** "Mia has 9 apples..." gives "Mia's mat"; a story with no name gets "The mat". */
export function storyMatTitle(story: string) {
  const name = /^([A-Z][a-z]+) has\b/.exec(story)?.[1];
  return name ? `${name}'s mat` : "The mat";
}

/**
 * Act out a story, then say the answer. The start amount is already on the mat; the ones that go
 * are dragged away (or the new ones dragged on), and the answer box opens once the story is acted
 * out. The typed number is the answer.
 */
export function ActOutStoryCard({ prompt, mode, start, change, item, awayTitle, answer, onCorrect, onWrong }: {
  prompt: string;
  mode: "take" | "join";
  start: number;
  change: number;
  item: ActOutItem;
  awayTitle: string;
  answer: number;
  onCorrect?: () => void;
  onWrong?: Wrong;
}) {
  const [moved, setMoved] = useState(0);
  const things = item === "apple" ? "apples" : "counters";
  return (
    <DragTaskCard badge="Act it out" prompt={prompt}>
      <ActOutMats mode={mode} start={start} change={change} moved={moved} onMove={(delta) => setMoved(moved + delta)} item={item} homeTitle={storyMatTitle(prompt)} awayTitle={awayTitle} limit={change} />
      <TypedAnswerRow
        key={prompt}
        label={mode === "take" ? "How many left" : "How many now"}
        before={mode === "take" ? `${start} take away ${change} is` : `${start} and ${change} more is`}
        ready={moved === change}
        waitingNote={mode === "take" ? `Drag ${change} ${things} across, or tap them. The box opens when ${change} are gone.` : `Drag the ${change} new ${things} onto the mat, or tap them. The box opens when they have all joined.`}
        onSubmit={(typed) => (typed === answer ? onCorrect?.() : onWrong?.(String(typed)))}
      />
    </DragTaskCard>
  );
}

/**
 * Take away by moving: counters are dragged (or tapped) from the mat onto the Taken away mat, then
 * checked. Right when exactly the number to take has moved; a wrong check records how many were left.
 */
export function TakeAwayCard({ prompt, total, remove, askLeft = false, onCorrect, onWrong }: {
  prompt: string;
  total: number;
  remove: number;
  /** Hide the count left while acting out; once right, the child types how many are left. */
  askLeft?: boolean;
  onCorrect?: () => void;
  onWrong?: Wrong;
}) {
  const [moved, setMoved] = useState(0);
  const [done, setDone] = useState(false);
  const check = () => {
    if (moved !== remove) onWrong?.(String(total - moved));
    else if (askLeft) setDone(true);
    else onCorrect?.();
  };
  return (
    <DragTaskCard badge="Take away" prompt={prompt}>
      <ActOutMats mode="take" start={total} change={remove} moved={moved} onMove={(delta) => { if (!done) setMoved(moved + delta); }} homeTitle="Counters" awayTitle="Taken away" />
      {done ? (
        <TypedAnswerRow label="How many are left?" ready waitingNote="" onSubmit={(n) => (n === total - remove ? onCorrect?.() : onWrong?.(String(n)))} />
      ) : (
        <DragHintBar actions={<>
          <DragSecondaryButton onClick={() => setMoved(0)} disabled={moved === 0}>Start again</DragSecondaryButton>
          <DragCheckButton onClick={check} disabled={moved === 0} />
        </>}>
          {askLeft ? null : <span aria-live="polite">{total - moved} left on the mat</span>}
          <span className="block text-[16px]">Drag counters onto Taken away, or tap them. Changed your mind? Drag one back.</span>
        </DragHintBar>
      )}
    </DragTaskCard>
  );
}
