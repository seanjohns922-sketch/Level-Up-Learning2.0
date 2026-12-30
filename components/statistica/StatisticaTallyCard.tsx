"use client";

import { useState } from "react";
import { Check, Minus, Plus, Undo2 } from "lucide-react";
import { useEarlyHandsOn, useLessonLevel } from "@/lib/level1-look";
import { STATISTICA_HANDS_ON_LEVEL } from "@/lib/statistica-level3-hands-on";
import { MAX_TALLY_MARKS, typedCountRead } from "@/lib/statistica-level1-hands-on";
import { optionForTyped } from "@/lib/statistica-level4-6-hands-on";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import DataIcon from "@/components/statistica/DataIcon";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

type Task = Extract<PracticeTask, { kind: "statisticaTally" }>;

function TallyGroup({ n, size = 36 }: { n: number; size?: number }) {
  // n is 1..5. Four uprights; the fifth is a diagonal across the bundle.
  return (
    <svg viewBox="0 0 34 34" width={size} height={size} aria-hidden="true">
      {Array.from({ length: Math.min(n, 4) }, (_, i) => (
        <line key={i} x1={5 + i * 7} y1={4} x2={5 + i * 7} y2={30} stroke="#f2bc45" strokeWidth={2.4} strokeLinecap="round" />
      ))}
      {n >= 5 ? <line x1={2} y1={30} x2={32} y2={4} stroke="#f06b64" strokeWidth={2.6} strokeLinecap="round" /> : null}
    </svg>
  );
}

function TallyMarks({ n, size }: { n: number; size?: number }) {
  const groups: number[] = [];
  let left = n;
  while (left > 0) { groups.push(Math.min(5, left)); left -= 5; }
  if (groups.length === 0) groups.push(0);
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {groups.map((g, i) => <TallyGroup key={i} n={g} size={size} />)}
    </div>
  );
}

type Props = { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string) => void };

/** Level 1 "Lists": the answers written one after another, numbered, and the child types how many said one of them. */
function ListCount({ task, onCorrect, onWrong }: Props) {
  const [settled, setSettled] = useState(false);
  const observations = task.observations ?? [];
  function submit(text: string) {
    if (settled || !text.trim()) return;
    setSettled(true);
    if (Number(text) === task.count) onCorrect(text); else onWrong(text);
  }
  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={`${task.prompt} ${observations.map((o) => o.label).join(", ")}.`} />
      <div className="mx-auto grid w-full max-w-3xl items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <ol className="grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-xl border-2 border-[#b9caaa] bg-[#fffaf0] px-5 py-4 sm:grid-cols-3" aria-label="The list of answers">
          {observations.map((observation, index) => (
            <li key={index} className="flex items-center gap-2 text-lg font-black text-[#244531]">
              <span className="w-6 text-right text-sm text-[#7a5d33]">{index + 1}.</span>
              <DataIcon name={observation.label} size={26} />
              {observation.label}
            </li>
          ))}
        </ol>
        <SlimTypedAnswer tone="statistica" label={task.prompt.replace(/^Here is a list of answers\. /, "")} units={[""]} ready={!settled} waitingNote="" onSubmit={([typed]) => submit(typed ?? "")} />
      </div>
    </div>
  );
}

export default function StatisticaTallyCard(props: Props) {
  return props.task.mode === "list" ? <ListCount {...props} /> : <TallyCard {...props} />;
}

function TallyCard({ task, onCorrect, onWrong }: Props) {
  const isRecord = task.mode === "record";
  // Levels 1 to 3 draw each tally mark with a tap.
  const level = useLessonLevel();
  const level3 = level === STATISTICA_HANDS_ON_LEVEL;
  const tapToDraw = (useEarlyHandsOn() || level3) && isRecord;
  const typedRead = typedCountRead(level, task);
  const [built, setBuilt] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);

  function submitRecord() {
    if (settled) return;
    setSettled(true);
    if (built === task.count) onCorrect(JSON.stringify(built)); else onWrong(String(built));
  }
  // Levels 1 to 3: the count is typed, then marked as the matching choice.
  function submitTyped(text: string) {
    if (settled || !text.trim()) return;
    setSettled(true);
    const option = optionForTyped(text, task.options ?? []);
    if (option && (task.correctOptionIds ?? []).includes(option.id)) onCorrect(option.id); else onWrong(option?.id ?? text);
  }
  function submitRead() {
    if (settled || !chosen) return;
    setSettled(true);
    if ((task.correctOptionIds ?? []).includes(chosen)) onCorrect(chosen); else onWrong(chosen);
  }

  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />

      {task.observations ? (
        // Level 1: the data to record, one picture per answer.
        <div className="mx-auto flex max-w-2xl flex-wrap justify-center gap-2 rounded-xl border-2 border-[#b9caaa] bg-[#fffaf0] p-3" aria-label={`The data: ${task.observations.map((o) => o.label).join(", ")}`}>
          {task.observations.map((observation, index) => (
            <span key={index} className="flex w-14 flex-col items-center gap-0.5 rounded-lg bg-white px-1 py-1 text-[11px] font-black text-[#244531] shadow-sm">
              <DataIcon name={observation.label} color={observation.color} size={26} />
              {observation.label}
            </span>
          ))}
        </div>
      ) : null}

      {tapToDraw ? null : <div className="mx-auto flex min-h-[96px] max-w-md items-center justify-center rounded-lg border border-[#f2bc45]/45 bg-[#17281f] p-4">
        <TallyMarks n={isRecord ? built : task.count} />
      </div>}

      {tapToDraw ? (
        <>
          {/* Levels 1 to 3: the tally box is the pencil. Each tap draws one mark; the fifth crosses the four. */}
          <button type="button" data-tally-box={built} onClick={() => !settled && setBuilt((v) => Math.min(MAX_TALLY_MARKS, v + 1))} disabled={settled} aria-label={`Draw a tally mark for ${task.label}`}
            className="mx-auto flex min-h-[150px] w-full max-w-xl flex-col items-center justify-center gap-2 rounded-2xl border-[3px] border-dashed border-[#f2bc45] bg-[#17281f] p-4 transition active:scale-[0.99] disabled:border-solid">
            {built ? <TallyMarks n={built} size={58} /> : null}
            <span className="text-base font-black text-[#7a5d33]">{built ? "Tap to draw the next mark" : "Tap here to draw a mark"}</span>
          </button>
          <div className="flex items-center justify-center gap-3">
            <button type="button" onClick={() => !settled && setBuilt((v) => Math.max(0, v - 1))} disabled={settled || built === 0} className="flex h-12 items-center gap-2 rounded-lg border-2 border-[#b9caaa] bg-[#fffaf0] px-4 font-black text-[#244531] disabled:opacity-40"><Undo2 className="h-5 w-5" /> Rub one out</button>
            {/* With data to tally, or at Level 2 (L2-ST-02), the child counts the marks; a running number would do it for them. */}
            {task.observations || level === 2 ? null : <div className="min-w-[3ch] text-center font-mono text-2xl font-black text-[#c74f4b] tabular-nums" aria-label={`${built} marks`}>{built}</div>}
            <SubmitButton disabled={settled} onClick={submitRecord} />
          </div>
        </>
      ) : isRecord ? (
        <>
          <div className="flex items-center justify-center gap-3">
            <button type="button" onClick={() => !settled && setBuilt((v) => Math.max(0, v - 1))} disabled={settled} aria-label="remove a tally" className="grid h-11 w-11 place-items-center rounded-lg border-2 border-[#b9caaa] bg-[#fffaf0] text-[#244531] disabled:opacity-40"><Minus className="h-5 w-5" /></button>
            {task.observations ? null : <div className="min-w-[3ch] text-center font-mono text-2xl font-black text-[#c74f4b] tabular-nums">{built}</div>}
            <button type="button" onClick={() => !settled && setBuilt((v) => Math.min(MAX_TALLY_MARKS, v + 1))} disabled={settled} aria-label={`add a tally for ${task.label}`} className="grid h-11 w-14 place-items-center rounded-lg border-2 border-[#f2bc45] bg-[#fff0df] text-[#5b2e27] disabled:opacity-40"><Plus className="h-5 w-5" /></button>
          </div>
          <div className="flex justify-center"><SubmitButton disabled={settled} onClick={submitRecord} /></div>
        </>
      ) : typedRead ? (
        <div className="mx-auto max-w-sm">
          <SlimTypedAnswer tone="statistica" label="How many?" units={[""]} ready={!settled} waitingNote="" onSubmit={([typed]) => submitTyped(typed ?? "")} />
        </div>
      ) : (
        <>
          <div className="mx-auto grid max-w-xs grid-cols-3 gap-2">
            {task.options?.map((option) => (
              <div key={option.id} className="relative">
                <button type="button" onClick={() => !settled && setChosen(option.id)} className={["min-h-14 w-full rounded-lg border-2 p-3 pr-11 text-center text-lg font-black transition", chosen === option.id ? "border-[#f06b64] bg-[#fff0df] text-[#5b2e27] ring-2 ring-[#f2bc45]/55" : "border-[#b9caaa] bg-[#fffaf0] text-[#244531] hover:border-[#f06b64]"].join(" ")}>{option.label}</button>
                <OptionReadAloudButton text={option.label} className="absolute right-1 top-1/2 -translate-y-1/2" />
              </div>
            ))}
          </div>
          <div className="flex justify-center"><SubmitButton disabled={settled || !chosen} onClick={submitRead} /></div>
        </>
      )}
    </div>
  );
}

function SubmitButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return <button type="button" onClick={onClick} disabled={disabled} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>;
}
