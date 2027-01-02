"use client";

import { useState } from "react";
import { Compass, ArrowRight, Flag } from "lucide-react";
import DragPiece from "@/components/drag/DragPiece";
import { OrderPiece, PODIUM_NEXT } from "@/components/drag/OrderPodium";
import { Engine, Wheels } from "@/components/measurelands/MeasurelandsDaysTrain";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { MeasurelandsEventBadge } from "@/components/measurelands/MeasurelandsEventBadge";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import SortHoops from "@/components/drag/SortHoops";
import { introSpeaker } from "@/components/measurelands/introSpeaker";
import { savedPick, useKeptQuizWork, useQuizCardWork, useQuizPicks } from "@/lib/quiz-picks";
import { movePlacement, savedOrder, savedPlacement } from "@/lib/sort-placement";
import { OrderUndo } from "@/components/drag/OrderUndo";

// Level 1 Week 7 (yesterday, today, tomorrow). The days train shows day names, never the time words,
// and the question names today, so the child works out which day is yesterday or tomorrow.

type TimeTask = Extract<PracticeTask, { kind: "timeSequence" }>;
type When = "yesterday" | "today" | "tomorrow";
type TrainEvent = { label: string; icon: string };
/** One carriage behind the engine: its day name (null on an unnamed empty carriage) and its event. */
type Car = { key: string; day: string | null; event?: TrainEvent };

const WHEN_LABEL: Record<When, string> = { yesterday: "Yesterday", today: "Today", tomorrow: "Tomorrow" };
const WHEN_COLOUR: Record<When, string> = { yesterday: "#a16207", today: "#7c3aed", tomorrow: "#0f766e" };

/* ── Gold/violet Meazurex shell (matches the Calendar Quest cards) ── */
function Shell({ badge, prompt, speakText, story, children }: {
  badge: string;
  prompt: string;
  speakText?: string;
  /** The lines that say which day each event is on. */
  story?: string[];
  children: React.ReactNode;
}) {
  const storyText = story?.length ? ` ${story.join(" ")}` : "";
  return (
    <div className="measurelands-shell space-y-4">
      <div
        className="measurelands-prompt-card rounded-[30px] border px-5 py-5 shadow-[0_14px_42px_rgba(76,29,149,0.1)]"
        style={{
          borderColor: "rgba(214,184,108,0.38)",
          background: "linear-gradient(145deg, rgba(255,248,232,0.98) 0%, rgba(250,243,228,0.98) 52%, rgba(244,232,205,0.96) 100%)",
        }}
      >
        <div
          className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em]"
          style={{ background: "rgba(91,33,182,0.08)", border: "1px solid rgba(167,139,250,0.34)", color: "#5b21b6" }}
        >
          {badge}
        </div>
        <div className="flex items-start gap-3">
          <div className="measurelands-prompt-text flex-1 text-2xl font-black leading-tight text-[#2c1c07] sm:text-3xl">{prompt}</div>
          <ReadAloudBtn text={`${speakText ?? prompt}${storyText}`} size="md" className="shrink-0" />
        </div>
        {story?.length ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {story.map((line) => (
              <li key={line} className="rounded-full border border-[rgba(167,139,250,0.34)] bg-white/80 px-3 py-1 text-base font-black text-[#5b21b6]">
                {line}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {children}
    </div>
  );
}

/* ── Intro / teaching: the lesson's own words and days (Tuesday -> Wednesday on the Yesterday lesson) ── */
function IntroScene({ task, onCorrect }: { task: TimeTask; onCorrect: () => void }) {
  const days = task.introDays ?? [];
  return (
    <Shell badge={task.badgeLabel ?? "Meazurex Mission"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[30px] border border-[rgba(214,184,108,0.36)] bg-[rgba(255,248,232,0.98)] p-5 shadow-[0_18px_38px_rgba(180,120,20,0.08)]">
        <div className="mb-4 flex items-start gap-4 rounded-[26px] border border-[rgba(167,139,250,0.22)] bg-[rgba(109,40,217,0.08)] p-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#6d28d9,#4c1d95)] text-white shadow-[0_10px_24px_rgba(109,40,217,0.24)]">
            <Compass className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <div className="text-sm font-black uppercase tracking-[0.16em] text-[#5b21b6]">{introSpeaker(task.badgeLabel)}</div>
            {(task.introLines ?? []).map((line, index) => (
              <p key={line} className={`text-base font-semibold leading-relaxed ${index === 0 ? "text-[#2c1c07]" : "text-[#5f4725]"}`}>{line}</p>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-[24px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-5">
          {days.map((d, i) => (
            <div key={d.day} className="flex items-center gap-3">
              <div
                className="flex min-w-[130px] flex-col items-center gap-1 rounded-[20px] border-2 px-3 py-4 text-center"
                style={{
                  borderColor: d.when === "today" ? "rgba(91,33,182,0.7)" : "rgba(214,184,108,0.55)",
                  background: d.when === "today" ? "rgba(124,58,237,0.1)" : "rgba(255,255,255,0.92)",
                }}
              >
                <span className="text-[11px] font-black uppercase tracking-[0.14em]" style={{ color: WHEN_COLOUR[d.when] }}>{WHEN_LABEL[d.when]}</span>
                <span className="whitespace-nowrap text-xl font-black text-[#2c1c07]">{d.day}</span>
              </div>
              {i < days.length - 1 ? <ArrowRight className="h-7 w-7 text-[#b4781e]" strokeWidth={3} /> : null}
            </div>
          ))}
        </div>
        <div data-intro-start className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={onCorrect}
            className="rounded-full px-6 py-3 text-lg font-black uppercase tracking-[0.12em] text-[#fff8e1] shadow-[0_16px_32px_rgba(180,120,20,0.22)] transition hover:-translate-y-0.5"
            style={{ background: "linear-gradient(135deg, rgba(120,53,15,0.96), rgba(180,120,20,0.96), rgba(214,184,108,0.92))" }}
          >
            Start
          </button>
        </div>
      </div>
    </Shell>
  );
}

/* ── Words only: "What does yesterday mean?" and "Today is Wednesday. Swimming was on Tuesday. When was swimming?" ── */
function TextChoiceScene({ task, onCorrect, onWrong }: { task: TimeTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  // A weekly quiz shows the child's pick as chosen, right or wrong, without marking it, and shows
  // it again when the child comes back with Back or Next.
  const quiz = useQuizPicks();
  const [chosen, setChosen] = useKeptQuizWork<string | null>(quiz, (saved) => savedPick(saved, task.textOptions ?? []), null);
  function choose(value: string) {
    if (quiz) {
      if (chosen) return;
      setChosen(value);
    }
    return value === task.correctTextOption ? onCorrect() : onWrong(value);
  }
  return (
    <Shell badge={task.badgeLabel ?? "What Does It Mean?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {task.eventIcon ? <div className="flex justify-center"><MeasurelandsEventBadge iconKey={task.eventIcon} label={task.prompt} size="lg" /></div> : null}
      <div className={`grid grid-cols-1 gap-3 ${task.scene === "when" ? "sm:grid-cols-3" : ""}`}>
        {(task.textOptions ?? []).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => choose(value)}
            aria-pressed={quiz ? chosen === value : undefined}
            className={`relative flex min-h-[64px] items-center justify-center rounded-[24px] border-2 px-4 text-center text-lg font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98] ${chosen === value ? "border-[#7c3aed] bg-[#ede9fe] ring-4 ring-[rgba(124,58,237,0.25)]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}
          >
            <span className="absolute right-2 top-2 z-10"><OptionReadAloudButton text={value} /></span>
            {value}
          </button>
        ))}
      </div>
    </Shell>
  );
}

/**
 * The days train: carriages behind the engine, each named for its day. `flag` carriages holding an
 * event take the flag (drag or tap); `gap` is the one empty carriage that takes a dragged card.
 */
function DayTrain({ cars, flag, gap, onFlag }: { cars: Car[]; flag?: string | null; gap?: string | null; onFlag?: (key: string) => void }) {
  return <div className="rounded-[26px] border-4 border-[#d6b86c] bg-[#e8f7ff] px-3 pb-6 pt-4" data-when-train>
    <div className="flex items-end gap-2">
      <Engine />
      {cars.map((car) => {
        const body = <>
          <span className="text-[11px] font-black uppercase tracking-[0.12em] text-[#3c2a63]">{car.day ?? " "}</span>
          {car.event ? <><MeasurelandsEventBadge iconKey={car.event.icon} label={car.event.label} size="md" /><span className="text-xs font-black leading-tight text-[#2c1c07]">{car.event.label}</span></> : <span className="text-3xl font-black text-[#3c2a63]">{gap === car.key ? "?" : ""}</span>}
          {flag === car.key ? <Flag className="absolute -top-5 right-2 h-9 w-9 fill-[#ef4444] text-[#3c2a63]" data-flag-on={car.key} /> : null}
          <Wheels />
        </>;
        const look = "relative flex h-[136px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl border-4 border-[#3c2a63] bg-white px-1 text-center";
        if (onFlag && car.event) return <button key={car.key} type="button" data-drop-target={`train-day-${car.key}`} data-train-spot={car.key} aria-label={`${car.day}: ${car.event.label}`} onClick={() => onFlag(car.key)} className={`${look} data-[drag-over]:bg-[#ede9fe]`}>{body}</button>;
        return <div key={car.key} data-drop-target={gap === car.key ? PODIUM_NEXT : undefined} data-train-spot={car.key} className={`${look} ${gap === car.key ? "border-dashed data-[drag-over]:bg-[#ede9fe]" : car.event ? "" : "opacity-50"}`}>{body}</div>;
      })}
    </div>
    <div className="mt-4 h-2 rounded-full bg-[#3c2a63]" aria-hidden="true" />
  </div>;
}

const slotCars = (task: TimeTask): Car[] =>
  [...(task.slots ?? [])].sort((a, b) => a.offset - b.offset).map((slot) => ({ key: String(slot.offset), day: slot.day, event: { label: slot.label, icon: slot.icon } }));

/** Which event happened yesterday (or first, today, tomorrow)? Drag the flag to its carriage, or tap the carriage. */
function FlagTrainScene({ task, onCorrect, onWrong }: { task: TimeTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const cars = slotCars(task);
  // A weekly quiz puts the flag wherever the child puts it, right or wrong, and keeps it after Back
  // or Next. A lesson takes only the right carriage.
  const quiz = useQuizPicks();
  const [flag, setFlag] = useKeptQuizWork<string | null>(quiz, (saved) => savedPick(saved, cars.map((car) => car.key)), null);
  function choose(key: string) {
    const event = cars.find((car) => car.key === key)?.event;
    if (flag || !event) return;
    if (quiz) {
      setFlag(key);
      return event.label === task.correctTextOption ? onCorrect() : onWrong(event.label);
    }
    if (event.label !== task.correctTextOption) return onWrong(event.label);
    setFlag(key);
    window.setTimeout(onCorrect, 750);
  }
  return (
    <Shell badge={task.badgeLabel ?? "Time Journey"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <DayTrain cars={cars} flag={flag} onFlag={choose} />
      {flag ? null : <div className="flex flex-wrap items-center justify-center gap-4">
        <DragPiece label="Drag the flag" accepts={(target) => target.startsWith("train-day-")} onPlace={(target) => { if (target) choose(target.slice("train-day-".length)); }}
          className="flex h-[88px] w-[88px] items-center justify-center rounded-2xl border-4 border-[#3c2a63] bg-white shadow-[0_10px_22px_rgba(60,42,99,0.2)]">
          <Flag className="h-11 w-11 fill-[#ef4444] text-[#3c2a63]" />
        </DragPiece>
        <span className="text-lg font-black text-[#3c2a63]">Drag the flag onto the carriage, or tap the carriage.</span>
      </div>}
    </Shell>
  );
}

/** Build the timeline: drag each event onto the next day's carriage (yesterday first), or tap it. Each card is checked as it goes on. */
function BuildTrainScene({ task, onCorrect, onWrong }: { task: TimeTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const items = task.buildItems ?? [];
  const expected = task.orderedWhen ?? [];
  // A weekly quiz puts the child's card on the train even when it is the wrong day (the first card
  // off its day is the answer), and keeps the train after Back or Next.
  const quiz = useQuizPicks();
  const [placed, setPlaced] = useKeptQuizWork(quiz, savedOrder, []);
  const byLabel = (label: string) => items.find((it) => it.label === label);
  const offDay = (cards: readonly string[]) => cards.some((label, i) => byLabel(label)?.when !== expected[i]);
  const [locked, setLocked] = useState(() => quiz && placed.length > 0 && (placed.length === expected.length || offDay(placed)));
  const dayOf = (when: When) => items.find((it) => it.when === when)?.day ?? null;
  function pick(label: string) {
    if (locked || placed.includes(label)) return;
    const item = byLabel(label);
    if (!item) return;
    const next = expected[placed.length]!;
    if (item.when !== next) {
      if (quiz) {
        setPlaced([...placed, label]);
        setLocked(true);
      }
      return onWrong(`${label}: ${dayOf(next)}`);
    }
    const nowPlaced = [...placed, label];
    setPlaced(nowPlaced);
    if (nowPlaced.length === expected.length) {
      setLocked(true);
      window.setTimeout(onCorrect, 450);
    }
  }
  const cars: Car[] = expected.map((when, i) => ({ key: when, day: dayOf(when), event: placed[i] ? byLabel(placed[i]!) : undefined }));
  return (
    <Shell badge={task.badgeLabel ?? "Build the Timeline"} story={task.story} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <DayTrain cars={cars} gap={locked ? null : expected[placed.length]} />
      <div className="grid grid-cols-3 gap-3">
        {items.filter((it) => !placed.includes(it.label)).map((it) => (
          <OrderPiece key={it.label} handsOn label={`Put ${it.label} on the train`} onPick={() => pick(it.label)} disabled={locked}
            className="flex min-h-[88px] w-full flex-col items-center justify-center gap-1 rounded-[22px] border-2 border-[rgba(214,184,108,0.55)] bg-white px-2 py-2 text-center"
            speak={{ text: it.label, className: "right-1 top-1" }}>
            <MeasurelandsEventBadge iconKey={it.icon} label={it.label} size="md" />
            <span className="text-xs font-black leading-tight text-[#2c1c07]">{it.label}</span>
          </OrderPiece>
        ))}
      </div>
      {quiz ? <OrderUndo count={placed.length} locked={locked} onUndo={() => setPlaced(placed.slice(0, -1))} /> : null}
    </Shell>
  );
}

/** What happens tomorrow? Tomorrow's carriage is empty and unnamed; drag an event card into it, or tap the card. */
function NextTrainScene({ task, onCorrect, onWrong }: { task: TimeTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  // A weekly quiz puts the child's card in tomorrow's carriage, right or wrong, and keeps it after
  // Back or Next. A lesson takes only the right card.
  const quiz = useQuizPicks();
  const [placed, setPlaced] = useKeptQuizWork<string | null>(quiz, (saved) => savedPick(saved, task.textOptions ?? []), null);
  const icons = task.optionIcons ?? {};
  const cars: Car[] = [...slotCars(task), { key: "next", day: null, event: placed ? { label: placed, icon: icons[placed] ?? "" } : undefined }];
  function choose(value: string) {
    if (placed) return;
    if (quiz) {
      setPlaced(value);
      return value === task.correctTextOption ? onCorrect() : onWrong(value);
    }
    if (value !== task.correctTextOption) return onWrong(value);
    setPlaced(value);
    window.setTimeout(onCorrect, 750);
  }
  return (
    <Shell badge={task.badgeLabel ?? "What Comes Next?"} story={task.story} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <DayTrain cars={cars} gap={placed ? null : "next"} />
      {placed ? null : <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(task.textOptions ?? []).map((value) => (
          <div key={value} className="relative">
            <DragPiece label={`Put ${value} on tomorrow's carriage`} accepts={(target) => target === PODIUM_NEXT} onPlace={() => choose(value)}
              className="flex min-h-[80px] w-full items-center justify-center gap-2 rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] px-3 text-center text-lg font-black text-[#2c1c07] shadow-sm">
              {icons[value] ? <MeasurelandsEventBadge iconKey={icons[value]!} label={value} size="md" /> : null}{value}
            </DragPiece>
            <OptionReadAloudButton text={value} className="absolute right-2 top-2 z-10" />
          </div>
        ))}
      </div>}
    </Shell>
  );
}

/* ── Drag each event into the Yesterday, Today or Tomorrow hoop; the story gives each event's day ── */
function HoopSortScene({ task, onCorrect, onWrong }: { task: TimeTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const items = (task.buildItems ?? []).map((it) => ({ ...it, id: it.label }));
  const columns = task.orderedWhen ?? ["yesterday", "today", "tomorrow"];
  // A weekly quiz marks the whole sort, never one drop, and keeps it when the child goes Back or Next.
  const quiz = useQuizPicks();
  const work = useQuizCardWork();
  const [placement, setPlacement] = useState<Record<string, string>>(() => (quiz ? savedPlacement(work?.saved) : {}));
  // A finished quiz sort comes back as it was left: every card in its chosen day, nothing to drag.
  const [locked, setLocked] = useState(() => items.length > 0 && items.every((it) => placement[it.label]));

  // Lesson: a card dropped on the wrong day stays out and the try is recorded.
  function place(label: string, hoop: string | null) {
    if (locked || !hoop) return;
    const item = items.find((it) => it.label === label);
    if (!item) return;
    if (item.when !== hoop) return onWrong(`${label}: ${WHEN_LABEL[hoop as When]}`);
    const next = { ...placement, [label]: hoop };
    setPlacement(next);
    if (Object.keys(next).length === items.length) {
      setLocked(true);
      window.setTimeout(onCorrect, 450);
    }
  }

  // Quiz: cards go anywhere (and can move) until every card has a day; then the sort is the answer,
  // written like the correct answer ("Yesterday: Soccer, Today: School, Tomorrow: Celebration").
  function placeInQuiz(label: string, hoop: string | null) {
    if (locked) return;
    const next = movePlacement(placement, label, hoop);
    setPlacement(next);
    work?.save(next);
    if (items.some((it) => !next[it.label])) return;
    setLocked(true);
    if (items.every((it) => next[it.label] === it.when)) return onCorrect();
    onWrong(columns.map((when) => `${WHEN_LABEL[when]}: ${items.filter((it) => next[it.label] === when).map((it) => it.label).join(" and ") || "none"}`).join(", "));
  }

  return (
    <Shell badge={task.badgeLabel ?? "Sort the Events"} story={task.story} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <SortHoops items={items} placement={placement} onPlace={quiz ? placeInQuiz : place} locked={locked} trayLabel="Events"
        hoops={columns.map((when) => ({ id: when, label: WHEN_LABEL[when], color: WHEN_COLOUR[when] }))}
        renderItem={(it) => <><MeasurelandsEventBadge iconKey={it.icon} label={it.label} size="md" /><span className="text-xs font-black leading-tight text-[#2c1c07]">{it.label}</span></>} />
      <p className="text-center text-sm font-bold text-[#a98b52]">Drag each event into its day, or tap it and then a day.</p>
    </Shell>
  );
}

export function MeasurelandsTimeSequenceCard({ task, onCorrect, onWrong }: { task: TimeTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  switch (task.scene) {
    case "intro": return <IntroScene task={task} onCorrect={onCorrect} />;
    case "meaning": case "when": return <TextChoiceScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "build": return <BuildTrainScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "sort": return <HoopSortScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "next": return <NextTrainScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    default: return <FlagTrainScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  }
}
