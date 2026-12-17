"use client";

import { useState, type ReactNode } from "react";
import ShareGroupBoard from "@/components/activities/ShareGroupBoard";
import { useShareGroup } from "@/lib/share-group";
import { DragSecondaryButton } from "@/components/drag/DragTaskKit";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import JumpLine from "@/components/ground/hands-on/JumpLine";
import ActOutMats from "@/components/level1/hands-on/ActOutMats";
import ArrayRows, { sayRowTotal } from "@/components/level1/hands-on/ArrayRows";
import SplitBlocksBoard from "@/components/placevalue/SplitBlocksBoard";
import { startSplit } from "@/lib/split-blocks";
import { level1QuizHandsOn, quizRows, skipQuizPlan, splitQuizTarget } from "@/lib/level1-hands-on";
import type { Year1NumberNexusQuizQuestion } from "@/data/quizzes/year1NumberNexus";

function Surface({ children, hint, action }: { children: ReactNode; hint?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 space-y-3 rounded-lg border border-cyan-900/15 bg-[#f8fbfc] p-4 text-slate-950 shadow-[0_8px_24px_rgba(15,23,42,0.08)] sm:p-5">
      {children}
      {hint || action ? (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {hint ? <p className="m-0 flex items-center gap-2 text-center text-base font-bold text-[#3f5f59]">{hint}<ReadAloudBtn text={hint} size="sm" /></p> : null}
          {action}
        </div>
      ) : null}
    </div>
  );
}

function Split({ target }: { target: number }) {
  const [state, setState] = useState(() => startSplit(target));
  return (
    <Surface hint="Drag tens and ones into the two parts. Tap a ten to break it into 10 ones." action={<DragSecondaryButton onClick={() => setState(startSplit(target))}>Start again</DragSecondaryButton>}>
      <SplitBlocksBoard target={target} state={state} onChange={setState} />
    </Surface>
  );
}

function Jump({ prompt }: { prompt: string }) {
  const plan = skipQuizPlan(prompt)!;
  const [path, setPath] = useState([plan.start]);
  return (
    <Surface hint={`Drag Numbot one jump of ${plan.step}, or tap the mark he lands on.`} action={path.length > 1 ? <DragSecondaryButton onClick={() => setPath([plan.start])}>Start again</DragSecondaryButton> : null}>
      <JumpLine lo={plan.lo} hi={plan.hi} tick={plan.tick} path={path} labels={plan.labels} canLand={() => true} onLand={(value) => setPath([...path, value])} />
    </Surface>
  );
}

function Change({ mode, start, change }: { mode: "join" | "take"; start: number; change: number }) {
  const [moved, setMoved] = useState(0);
  const done = moved === change;
  return (
    <Surface hint={mode === "join" ? (done ? "Now count them all." : "Drag the new group onto the mat.") : done ? "Now count the ones left." : "Drag the crossed ones off the mat."}>
      <ActOutMats mode={mode} start={start} change={change} moved={moved} onMove={(delta) => setMoved(moved + delta)} homeTitle="The mat" awayTitle={mode === "join" ? "New group" : "Taken away"} crossed={mode === "take"} limit={change} />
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
  const size = Array<number>(groups).fill(each);
  const [placed, setPlaced] = useState(0);
  const filled = size.map((_, row) => Math.min(each, Math.max(0, placed - row * each)));
  const counted = filled.map((count, row) => (count === each ? row + 1 : 0));
  function add() {
    if (placed >= groups * each) return;
    const next = placed + 1;
    setPlaced(next);
    if (next % each === 0) sayRowTotal(size, size.map((_, row) => ((row + 1) * each <= next ? row + 1 : 0)), next / each - 1);
  }
  return (
    <Surface hint="Drag a counter into the next row, or tap the pile.">
      <ArrayRows size={size} filled={filled} counted={counted} pile={groups * each - placed} onAdd={add} onTake={() => setPlaced(Math.max(0, placed - 1))} />
    </Surface>
  );
}

/**
 * The hands-on form of a Level 1 Number weekly quiz question. The question, its options and its
 * correct answer are unchanged, and the usual answer box or choices stay: the child works it out
 * here first, then answers.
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
