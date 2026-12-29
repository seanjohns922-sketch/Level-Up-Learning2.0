"use client";

import { useState } from "react";
import ShareGroupBoard from "@/components/activities/ShareGroupBoard";
import { useShareGroup } from "@/lib/share-group";
import { DragSecondaryButton } from "@/components/drag/DragTaskKit";
import Surface from "@/components/quiz/QuizHandsOnSurface";
import JumpLine from "@/components/ground/hands-on/JumpLine";
import ActOutMats from "@/components/level1/hands-on/ActOutMats";
import ArrayRows, { useArrayBuild } from "@/components/level1/hands-on/ArrayRows";
import SplitBlocksBoard from "@/components/placevalue/SplitBlocksBoard";
import { startSplit } from "@/lib/split-blocks";
import { level1QuizHandsOn, quizRows, skipQuizPlan, splitQuizTarget } from "@/lib/level1-hands-on";
import type { Year1NumberNexusQuizQuestion } from "@/data/quizzes/year1NumberNexus";

function Split({ target }: { target: number }) {
  const [state, setState] = useState(() => startSplit(target));
  return (
    <Surface hint="Drag tens and ones into the two parts. Tap a ten to break it into 10 ones." action={<DragSecondaryButton onClick={() => setState(startSplit(target))}>Start again</DragSecondaryButton>}>
      <SplitBlocksBoard target={target} state={state} onChange={setState} assessmentMode />
    </Surface>
  );
}

function Jump({ prompt }: { prompt: string }) {
  const plan = skipQuizPlan(prompt)!;
  const [path, setPath] = useState([plan.start]);
  return (
    <Surface hint="Drag Numbot along the line, or tap the mark he lands on." action={path.length > 1 ? <DragSecondaryButton onClick={() => setPath([plan.start])}>Start again</DragSecondaryButton> : null}>
      <JumpLine lo={plan.lo} hi={plan.hi} tick={plan.tick} path={path} labels={plan.labels} canLand={() => true} onLand={(value) => setPath([...path, value])} assessmentMode />
    </Surface>
  );
}

function Change({ mode, start, change }: { mode: "join" | "take"; start: number; change: number }) {
  const [moved, setMoved] = useState(0);
  const done = moved === change;
  return (
    <Surface hint={done ? undefined : mode === "join" ? "Drag the new group onto the mat." : "Drag the crossed ones off the mat."}>
      <ActOutMats mode={mode} start={start} change={change} moved={moved} onMove={(delta) => setMoved(moved + delta)} homeTitle="The mat" awayTitle={mode === "join" ? "New group" : "Taken away"} crossed={mode === "take"} limit={change} assessmentMode />
    </Surface>
  );
}

function Share({ groups, total }: { groups: number; total: number }) {
  const state = useShareGroup({ mode: "sharing", total, groups });
  return <Surface><ShareGroupBoard state={state} thing="counter" plateNames="groups" /></Surface>;
}

function Group({ total, groupSize }: { total: number; groupSize: number }) {
  const state = useShareGroup({ mode: "grouping", total, groupSize });
  return <Surface><ShareGroupBoard state={state} /></Surface>;
}

function BuildArray({ groups, each }: { groups: number; each: number }) {
  const array = useArrayBuild(groups, each, true);
  return (
    <Surface hint="Drag a counter into the next row, or tap the pile.">
      <ArrayRows {...array.rows} assessmentMode />
    </Surface>
  );
}

/**
 * The hands-on form of a Level 1 Number weekly quiz question. The question, its options and its
 * correct answer are unchanged, and the usual answer box or choices stay: the child works it out
 * here first, then answers. The boards give no help (Sean, 29 Dec): no running totals, counts on the
 * mats, step size or "Now count…" lines.
 */
export default function Level1NumberQuizHandsOn({ question }: { question: Year1NumberNexusQuizQuestion }) {
  const kind = level1QuizHandsOn(question);
  const visual = question.visual;
  const rows = quizRows(question);
  if (kind === "split") return <Split target={splitQuizTarget(question.prompt)!} />;
  if (kind === "jump") return <Jump prompt={question.prompt} />;
  if ((kind === "join" || kind === "takeAway") && visual?.type === "collection_change") return <Change mode={kind === "join" ? "join" : "take"} start={visual.start} change={visual.change} />;
  if (kind === "share" && rows) return <Share groups={rows.groups} total={rows.total} />;
  if (kind === "group" && rows) return <Group total={rows.total} groupSize={rows.each} />;
  if (kind === "array" && rows) return <BuildArray groups={rows.groups} each={rows.each} />;
  return null;
}
