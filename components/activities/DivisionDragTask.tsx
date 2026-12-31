"use client";

import ShareGroupBoard from "@/components/activities/ShareGroupBoard";
import { useShareGroup } from "@/lib/share-group";
import { DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";
import type { DivisionGroupsQuestion } from "@/data/activities/year2/lessonEngine";

/** What the card asks, the answer box's words and its badge, for each kind of division task. */
function wording({ total, groups, groupSize, mode, story }: DivisionGroupsQuestion) {
  if (story === "half") return { badge: "Half of a group", prompt: `What is half of ${total}? Share ${total} strawberries equally between 2 friends.`, label: `Half of ${total} is`, after: undefined, unit: "strawberry is shared fairly" };
  if (story === "teams") return { badge: "Make teams", prompt: `${total} children make teams of ${groupSize}. Put the children into teams. How many teams are there?`, label: "Number of teams", after: undefined, unit: "child is in a team" };
  if (mode === "sharing") return { badge: "Share it out", prompt: `Share ${total} strawberries equally between ${groups} friends.`, label: "Each friend gets", after: "strawberries", unit: "strawberry is shared fairly" };
  // Level 2's inverse link (L2-NN-J02): the multiplication fact with its unknown, and loose counters to group.
  if (mode === "inverse_link") return { badge: "Link to multiplication", prompt: `? × ${groupSize} = ${total}. Put ${total} counters into groups of ${groupSize}. How many groups can you make?`, label: "Number of groups", after: undefined, unit: "counter is in a group" };
  return { badge: "Make groups", prompt: `Put ${total} counters into groups of ${groupSize}. How many groups can you make?`, label: "Number of groups", after: undefined, unit: "counter is in a group" };
}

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
  const { badge, prompt, label, after, unit } = wording(questionData);

  function submit(typed: number) {
    if (typed === answer) onCorrect?.();
    else onWrong?.(String(typed));
  }

  return (
    <DragTaskCard badge={badge} prompt={prompt}>
      <ShareGroupBoard state={state} />
      <TypedAnswerRow
        key={`${total}-${groups}-${mode}`}
        label={label}
        after={after}
        ready={state.ready}
        waitingNote={`The answer box opens once every ${unit}.`}
        onSubmit={submit}
      />
    </DragTaskCard>
  );
}
