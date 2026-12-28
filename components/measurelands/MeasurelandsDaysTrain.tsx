"use client";

import { useState } from "react";
import { Flag, House, School, Star } from "lucide-react";
import DragPiece from "@/components/drag/DragPiece";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { speak } from "@/lib/speak";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { DayDots } from "@/components/measurelands/DayCues";
import { CALENDAR_SPOTS, WEEK_DAYS as DAYS, dayTrailOnOptions, daysTrainHint, daysTrainStop } from "@/lib/measurelands-ground-scenes";

type CompareTask = Extract<PracticeTask, { kind: "measurementCompare" }>;
type CompareObject = CompareTask["objects"][number];

const DROP_GAP = "train-gap";
const DROP_STOP = "train-stop";
const FLAG_HELD_HINT = "Now tap a carriage.";

export function Wheels() {
  return <span className="absolute -bottom-3 left-0 right-0 flex justify-around" aria-hidden="true">
    <span className="h-6 w-6 rounded-full border-4 border-[#3c2a63] bg-[#cbd5e1]" /><span className="h-6 w-6 rounded-full border-4 border-[#3c2a63] bg-[#cbd5e1]" />
  </span>;
}

function Carriage({ index, gap, blank = false, filledWith }: { index: number; gap: boolean; blank?: boolean; filledWith: string | null }) {
  const day = DAYS[index]!;
  const shown = !gap || filledWith !== null;
  if (blank) {
    return <div data-train-blank className="relative flex h-[96px] min-w-0 flex-1 rounded-2xl border-4 border-[#3c2a63] bg-white" aria-hidden="true"><Wheels /></div>;
  }
  const shownDay = gap && filledWith ? DAYS.find((d) => d.name === filledWith) ?? day : day;
  if (!shown) {
    return <div data-drop-target={DROP_GAP} data-train-gap={day.name}
      className="relative flex h-[96px] min-w-0 flex-1 items-center justify-center rounded-2xl border-4 border-dashed border-[#3c2a63] bg-white/80 text-4xl font-black text-[#3c2a63] data-[drag-over]:bg-[#ede9fe]">
      ?<Wheels />
    </div>;
  }
  return <button type="button" onClick={() => void speak(shownDay.name, undefined, "manual")} aria-label={shownDay.name} data-train-day={shownDay.name}
    className="relative flex h-[96px] min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-2xl border-4 border-[#3c2a63] px-1"
    style={{ background: shownDay.colour, color: shownDay.ink }}>
    <span className="max-w-full truncate text-[15px] font-black leading-none">{shownDay.name}</span>
    <DayDots index={DAYS.indexOf(shownDay)} size={7} />
    <Wheels />
  </button>;
}

export function Engine() {
  return <div className="relative flex h-[96px] w-[64px] shrink-0 items-end" aria-hidden="true">
    <span className="absolute left-2 top-1 h-6 w-4 rounded-t-md bg-[#3c2a63]" />
    <span className="h-[72px] w-full rounded-l-[28px] rounded-r-xl border-4 border-[#3c2a63] bg-[#f5c542]" />
    <Wheels />
  </div>;
}

/** A day card waiting by the train. Its dot is lit only when that can't give the answer away (dayTrailOnOptions). */
function DayCard({ item, trail, onPlace }: { item: CompareObject; trail: boolean; onPlace: (target: string | null) => void }) {
  const day = DAYS[item.compareValue] ?? DAYS[0];
  return <div className="relative">
    <DragPiece label={`Put ${item.label} on the train`} onPlace={onPlace}
      className="block h-[104px] w-full overflow-hidden rounded-2xl border-4 border-[#3c2a63] shadow-[0_10px_22px_rgba(60,42,99,0.2)]">
      <span className="flex h-full w-full flex-col items-center justify-center gap-2" style={{ background: day.colour }}>
        <span className="text-2xl font-black" style={{ color: day.ink }}>{item.label}</span>
        <DayDots index={trail ? item.compareValue : -1} size={9} />
      </span>
    </DragPiece>
    <OptionReadAloudButton text={item.label} className="absolute right-2 top-2 z-10" />
  </div>;
}

/**
 * Ground days of the week: a seven-carriage train, Monday first. The answer's carriage is empty
 * and the child drags a day card into it. A school or weekend question drops at a stop instead.
 */
function WeekTrain({ task, onCorrect, onWrong }: { task: CompareTask; onCorrect: () => void; onWrong: (answer: string) => void }) {
  const [placed, setPlaced] = useState<string | null>(null);
  const answer = task.objects.find((o) => o.id === task.correctOptionId)!;
  const stop = daysTrainStop(task.prompt);
  const hint = daysTrainHint(task);
  const trail = dayTrailOnOptions(task);
  // With a gap to fill, only Monday and the day the question names are written on the train:
  // a full train would leave the answer as the only day missing.
  const named = new Set([0, ...DAYS.flatMap((day, index) => (new RegExp(`\\b${day.name}\\b`).test(task.prompt) ? [index] : []))]);
  const choose = (item: CompareObject, target: string | null) => {
    if (placed) return;
    if (target !== null && target !== (stop ? DROP_STOP : DROP_GAP)) return;
    if (item.id !== task.correctOptionId) return onWrong(item.label);
    setPlaced(item.label);
    window.setTimeout(onCorrect, 750);
  };
  return <div data-days-train="week">
    <div className="rounded-[26px] border-4 border-[#d6b86c] bg-[#e8f7ff] px-3 pb-6 pt-4">
      <div className="flex items-end gap-2">
        <Engine />
        {DAYS.map((day, index) => {
          const gap = !stop && index === answer.compareValue;
          return <Carriage key={day.name} index={index} gap={gap} blank={!stop && !gap && !named.has(index)} filledWith={placed} />;
        })}
      </div>
      <div className="mt-4 h-2 rounded-full bg-[#3c2a63]" aria-hidden="true" />
      {stop ? <div data-drop-target={DROP_STOP} data-train-stop={stop}
        className="mx-auto mt-4 flex min-h-[84px] max-w-[360px] items-center justify-center gap-3 rounded-2xl border-4 border-dashed border-[#3c2a63] bg-white text-2xl font-black text-[#3c2a63] data-[drag-over]:bg-[#ede9fe]">
        {stop === "school" ? <School className="h-9 w-9" /> : <House className="h-9 w-9" />}
        {placed ?? (stop === "school" ? "School day" : "Weekend")}
      </div> : null}
    </div>
    <div className="mt-3 flex items-center justify-center gap-3">
      <span className="text-xl font-black text-[#3c2a63]">{hint}</span><ReadAloudBtn text={hint} />
    </div>
    <div className="mt-3 grid grid-cols-3 gap-4">
      {task.objects.map((item) => placed === item.label
        ? <div key={item.id} className="h-[104px] rounded-2xl border-4 border-dashed border-[#ead6a8]" aria-hidden="true" />
        : <DayCard key={item.id} item={item} trail={trail} onPlace={(target) => choose(item, target)} />)}
    </div>
  </div>;
}

/**
 * Ground yesterday / today / tomorrow: five carriages with today's star in the middle. The child
 * drags the flag (or taps a carriage) to the day asked for. Only the three middle carriages count.
 */
function CalendarTrain({ task, onCorrect, onWrong }: { task: CompareTask; onCorrect: () => void; onWrong: (answer: string) => void }) {
  const [flagAt, setFlagAt] = useState<string | null>(null);
  // A tap or Enter on the flag picks it up; the child then taps a carriage. The flag is never
  // dealt to the right carriage by itself, which would give the answer away.
  const [flagHeld, setFlagHeld] = useState(false);
  const hint = flagHeld ? FLAG_HELD_HINT : daysTrainHint(task);
  const choose = (label: string) => {
    if (flagAt) return;
    const item = task.objects.find((o) => o.label === label);
    if (!item || item.id !== task.correctOptionId) return onWrong(label);
    setFlagAt(label);
    window.setTimeout(onCorrect, 750);
  };
  return <div data-days-train="calendar">
    <div className="rounded-[26px] border-4 border-[#d6b86c] bg-[#e8f7ff] px-3 pb-6 pt-4">
      <div className="flex items-end gap-2">
        <Engine />
        {[null, ...CALENDAR_SPOTS, null].map((label, index) => {
          const today = label === "Today";
          const body = <>
            {today ? <span className="flex items-center gap-1 text-lg font-black text-[#3c2a63]"><Star className="h-7 w-7 fill-[#f5c542] text-[#b45309]" />Today</span> : null}
            {flagAt === label && label ? <Flag className="h-10 w-10 fill-[#ef4444] text-[#3c2a63]" data-flag-on={label} /> : null}
            <Wheels />
          </>;
          const look = `relative flex h-[96px] min-w-0 flex-1 flex-col items-center justify-center rounded-2xl border-4 border-[#3c2a63] ${today ? "bg-[#fff3c4]" : "bg-white"}`;
          return label
            ? <button key={index} type="button" data-drop-target={`train-day-${label}`} data-train-spot={label} aria-label={today ? "Today" : `Carriage ${index}`} onClick={() => choose(label)} className={`${look} data-[drag-over]:bg-[#ede9fe]`}>{body}</button>
            : <div key={index} className={`${look} opacity-60`} aria-hidden="true"><Wheels /></div>;
        })}
      </div>
      <div className="mt-4 h-2 rounded-full bg-[#3c2a63]" aria-hidden="true" />
    </div>
    <div className="mt-3 flex items-center justify-center gap-3">
      <span className="text-xl font-black text-[#3c2a63]">{hint}</span><ReadAloudBtn text={hint} />
    </div>
    {!flagAt ? <div className="mt-3 flex justify-center">
      <DragPiece label="Drag the flag" accepts={(target) => target.startsWith("train-day-")} onPlace={(target) => {
        if (target) return choose(target.slice("train-day-".length));
        setFlagHeld(true);
        void speak(FLAG_HELD_HINT, undefined, "manual");
      }}
        className={`flex h-[96px] w-[96px] items-center justify-center rounded-2xl border-4 border-[#3c2a63] bg-white shadow-[0_10px_22px_rgba(60,42,99,0.2)] ${flagHeld ? "ring-4 ring-[#f5c542] ring-offset-2" : ""}`}>
        <Flag className="h-12 w-12 fill-[#ef4444] text-[#3c2a63]" />
      </DragPiece>
    </div> : null}
  </div>;
}

export function DaysTrain(props: { task: CompareTask; onCorrect: () => void; onWrong: (answer: string) => void }) {
  return props.task.objects[0]?.axis === "calendar" ? <CalendarTrain {...props} /> : <WeekTrain {...props} />;
}
