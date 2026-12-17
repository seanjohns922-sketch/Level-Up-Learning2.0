"use client";

import ShareGroupBoard from "@/components/activities/ShareGroupBoard";
import { useShareGroup } from "@/lib/share-group";
import { DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";
import type { DivisionGroupsQuestion } from "@/data/activities/year2/lessonEngine";

/**
 * Division by moving real things. Sharing: deal strawberries onto each friend's plate, then say
 * how many each friend gets. Grouping: fill groups of a set size, then say how many groups.
 * Nothing is pre-filled, so the answer comes from the child's own sharing.
 */
export default function DivisionDragTask({ questionData, onCorrect, onWrong }: {
  questionData: DivisionGroupsQuestion;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const { total, groups, groupSize, mode, answer } = questionData;
  const sharing = mode === "sharing";
  const state = useShareGroup(sharing ? { mode: "sharing", total, groups } : { mode: "grouping", total, groupSize });
  const prompt = sharing
    ? `Share ${total} strawberries equally between ${groups} friends.`
    : `Put ${total} counters into groups of ${groupSize}. How many groups can you make?`;

  function submit(typed: number) {
    if (typed === answer) onCorrect?.();
    else onWrong?.(String(typed));
  }

  return (
    <DragTaskCard badge={sharing ? "Share it out" : "Make groups"} prompt={prompt}>
      <ShareGroupBoard state={state} />
      <TypedAnswerRow
        key={`${total}-${groups}-${mode}`}
        label={sharing ? "Each friend gets" : "Number of groups"}
        after={sharing ? "strawberries" : undefined}
        ready={state.ready}
        waitingNote={`The answer box opens once every ${sharing ? "strawberry is shared fairly" : "counter is in a group"}.`}
        onSubmit={submit}
      />
    </DragTaskCard>
  );
}
