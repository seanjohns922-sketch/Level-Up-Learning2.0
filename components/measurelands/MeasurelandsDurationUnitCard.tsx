"use client";

import { useState } from "react";
import { Compass, Clock, Sun, CalendarRange } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import SortHoops, { movePlacement } from "@/components/drag/SortHoops";
import { useLessonLevel } from "@/lib/level1-look";
import { savedPick, useKeptQuizWork, useLevelOneQuiz, useQuizCardWork, useQuizPicks } from "@/lib/quiz-picks";
import { savedOrder, savedPlacement } from "@/lib/sort-placement";
import { OrderPiece, OrderPodium } from "@/components/drag/OrderPodium";
import { orderEnds } from "@/lib/measurelands-level1-hands-on";
import { aboutDuration } from "@/data/activities/year1Measurelands/week4Lesson1";
import { introSpeaker } from "@/components/measurelands/introSpeaker";
import { OrderUndo } from "@/components/drag/OrderUndo";

/** The intro helper's words when a lesson gives none of its own (task.introLines). */
const DEFAULT_INTRO_LINES = ["Some things take about an hour, some a day, some a week.", "An hour is short, a day is longer, a week is longest of all."];

type DurationTask = Extract<PracticeTask, { kind: "durationUnit" }>;
type Unit = "hour" | "day" | "week";

const UNITS: readonly Unit[] = ["hour", "day", "week"];
const UNIT_LABEL: Record<Unit, string> = { hour: "Hour", day: "Day", week: "Week" };
/** A pick in the words the quiz review shows for the right answer ("About an hour"). */
const aboutLabel = (unit: Unit) => aboutDuration(unit).replace(/^a/, "A");

/* ── Gold/violet Meazurex shell (matches the other Measurelands cards) ── */
function Shell({
  badge,
  prompt,
  speakText,
  children,
}: {
  badge: string;
  prompt: string;
  speakText?: string;
  children: React.ReactNode;
}) {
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
          <ReadAloudBtn text={speakText ?? prompt} size="md" className="shrink-0" />
        </div>
      </div>
      {children}
    </div>
  );
}

/* ── An activity scene: image + activity name (never the duration unit) ── */
function ActivityScene({
  imageSrc,
  label,
  compact = false,
  tiny = false,
  showUnit,
}: {
  imageSrc?: string;
  label: string;
  compact?: boolean;
  tiny?: boolean;
  showUnit?: Unit;
}) {
  const h = tiny ? 52 : compact ? 96 : 132;
  return (
    <div className="flex flex-col items-center">
      {imageSrc ? (
        <img src={imageSrc} alt={label} className="object-contain drop-shadow-[0_8px_14px_rgba(76,40,10,0.18)]" style={{ height: h }} />
      ) : (
        <div className="flex items-center justify-center rounded-2xl bg-[rgba(214,184,108,0.12)] px-6 text-sm font-bold text-[#a98b52]" style={{ height: h, width: "100%" }}>
          {label}
        </div>
      )}
      <div className={`mt-1 text-center font-black uppercase tracking-[0.14em] text-[#7c4a12] ${tiny ? "text-[10px]" : "text-sm"}`}>
        {label}{showUnit ? ` · ${aboutDuration(showUnit)}` : ""}
      </div>
    </div>
  );
}

/* ── Intro / teaching ── */
function IntroScene({ task, onCorrect }: { task: DurationTask; onCorrect: () => void }) {
  return (
    <Shell badge={task.badgeLabel ?? "Meazurex Mission"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[30px] border border-[rgba(214,184,108,0.36)] bg-[rgba(255,248,232,0.98)] p-5 shadow-[0_18px_38px_rgba(180,120,20,0.08)]">
        <div className="mb-4 flex items-start gap-4 rounded-[26px] border border-[rgba(167,139,250,0.22)] bg-[rgba(109,40,217,0.08)] p-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#6d28d9,#4c1d95)] text-white shadow-[0_10px_24px_rgba(109,40,217,0.24)]">
            <Compass className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <div className="text-sm font-black uppercase tracking-[0.16em] text-[#5b21b6]">{introSpeaker(task.badgeLabel)}</div>
            {(task.introLines ?? DEFAULT_INTRO_LINES).map((line, index) => (
              <p key={line} className={`text-base font-semibold leading-relaxed ${index === 0 ? "text-[#2c1c07]" : "text-[#5f4725]"}`}>{line}</p>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {(task.teachingItems ?? []).map((item, idx) => (
            <div key={idx} className="rounded-[26px] border border-[rgba(214,184,108,0.28)] bg-[rgba(255,252,245,0.92)] p-3">
              <ActivityScene imageSrc={item.imageSrc} label={item.label} compact showUnit={item.unit} />
              {item.caption ? <div className="mt-2 text-center text-sm font-bold text-[#5f4725]">{item.caption}</div> : null}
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

/* ── Activity A: hour, day or week? ── */
function ClassifyScene({ task, onCorrect, onWrong }: { task: DurationTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const a = task.activity;
  // A Level 1 weekly quiz keeps the tapped unit highlighted, without showing right or wrong,
  // and shows it again when the child comes back with Back or Next.
  const keep = useLevelOneQuiz();
  const [chosen, setChosen] = useKeptQuizWork<Unit | null>(keep, (saved) => savedPick(saved, UNITS), null);
  function choose(u: Unit) {
    if (keep) setChosen(u);
    if (u === a?.unit) onCorrect();
    else onWrong(aboutLabel(u));
  }
  return (
    <Shell badge={task.badgeLabel ?? "Hour, Day or Week?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[24px] border border-[rgba(214,184,108,0.4)] bg-white p-4 shadow-sm">
        {a ? <ActivityScene imageSrc={a.imageSrc} label={a.label} /> : null}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {UNITS.map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => choose(u)}
            aria-pressed={chosen === null ? undefined : chosen === u}
            className={`relative flex min-h-[76px] items-center justify-center rounded-[24px] border-2 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98] ${chosen === u ? "border-[#7c3aed] bg-[#ede9fe] ring-4 ring-[rgba(124,58,237,0.25)]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}
          >
            <span className="absolute right-2 top-2 z-10"><OptionReadAloudButton text={UNIT_LABEL[u]} /></span>
            {UNIT_LABEL[u]}
          </button>
        ))}
      </div>
    </Shell>
  );
}

/* ── Activity B / quiz: tap the matching activity (which lasts longer / which takes about a …) ── */
function CompareScene({ task, onCorrect, onWrong }: { task: DurationTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const items = task.items ?? [];
  // A Level 1 weekly quiz rings the tapped activity, without showing right or wrong, and keeps it after Back or Next.
  const keep = useLevelOneQuiz();
  const [chosen, setChosen] = useKeptQuizWork<string | null>(keep, (saved) => savedPick(saved, items.map((item) => item.id)), null);
  function choose(item: (typeof items)[number]) {
    if (keep) setChosen(item.id);
    if (item.id === task.correctOptionId) onCorrect();
    else onWrong(item.label);
  }
  return (
    <Shell badge={task.badgeLabel ?? "Which Lasts Longer?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => choose(item)}
            aria-pressed={chosen === null ? undefined : chosen === item.id}
            className={`relative rounded-[26px] border p-3 text-left transition hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-[rgba(167,139,250,0.25)] ${chosen === item.id ? "border-[#7c3aed] bg-[#ede9fe] ring-4 ring-[rgba(124,58,237,0.25)]" : "border-[rgba(214,184,108,0.3)] bg-[rgba(255,252,245,0.9)]"}`}
          >
            <span className="absolute right-2 top-2 z-10"><OptionReadAloudButton text={item.label} /></span>
            <ActivityScene imageSrc={item.imageSrc} label={item.label} compact />
          </button>
        ))}
      </div>
    </Shell>
  );
}

/* ── Activity C: order by duration (tap shortest→longest) ── */
function OrderScene({ task, onCorrect, onWrong }: { task: DurationTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const items = task.items ?? [];
  const expected = task.orderedIds ?? [];
  // A weekly quiz keeps the child's order on the podium once it is recorded, and after Back or Next (Level 2
  // emptied it after the last pick, so the child could not see the order given).
  const keep = useQuizPicks();
  const [picked, setPicked] = useKeptQuizWork(keep, savedOrder, []);
  const [locked, setLocked] = useState(() => keep && expected.length > 0 && picked.length === expected.length);
  const handsOn = useLessonLevel() === 1;
  const labelOf = (id: string) => items.find((c) => c.id === id)?.label ?? id;

  function pick(id: string) {
    if (locked || picked.includes(id)) return;
    const next = [...picked, id];
    setPicked(next);
    if (next.length !== expected.length) return;
    const correct = expected.every((eid, i) => next[i] === eid);
    setLocked(true);
    window.setTimeout(() => {
      if (correct) return onCorrect();
      if (!keep) { setPicked([]); setLocked(false); }
      onWrong(next.map(labelOf).join(", "));
    }, 350);
  }

  return (
    <Shell badge={task.badgeLabel ?? "Sort by Duration"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {handsOn ? <OrderPodium count={expected.length} placed={picked.map(labelOf)} ends={orderEnds(task.prompt)} /> : <div className="mb-3 flex min-h-[52px] flex-wrap items-center justify-center gap-2 rounded-[22px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,248,232,0.75)] px-4 py-3">
        {picked.length === 0 ? (
          <span className="text-sm font-bold text-[#a98b52]">Tap the scenes from shortest to longest.</span>
        ) : (
          picked.map((id, idx) => {
            const it = items.find((c) => c.id === id);
            return (
              <div key={id} className="inline-flex items-center gap-2 rounded-full border border-[rgba(214,184,108,0.4)] bg-white px-3 py-2 text-sm font-black text-[#5f4725]">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#f5d791] text-[#2c1c07]">{idx + 1}</span>
                {it?.label}
              </div>
            );
          })
        )}
      </div>}
      <div className="grid gap-3 sm:grid-cols-3">
        {items.map((item) => {
          const step = picked.indexOf(item.id);
          const chosen = step >= 0;
          return (
            <OrderPiece
              key={item.id}
              handsOn={handsOn}
              label={`Put ${item.label} on the podium`}
              onPick={() => pick(item.id)}
              disabled={locked || chosen}
              className="relative rounded-[26px] border border-[rgba(214,184,108,0.3)] bg-[rgba(255,252,245,0.9)] p-3 text-left transition hover:-translate-y-1 disabled:opacity-70"
              speak={{ text: item.label, className: "left-2 top-2" }}
            >
              {chosen ? (
                <div className="absolute right-2 top-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0f766e] text-sm font-black text-white">{step + 1}</div>
              ) : null}
              <ActivityScene imageSrc={item.imageSrc} label={item.label} compact />
            </OrderPiece>
          );
        })}
      </div>
      {keep ? <OrderUndo count={picked.length} locked={locked} onUndo={() => setPicked(picked.slice(0, -1))} /> : null}
    </Shell>
  );
}

/* ── Activity A: sort each activity into its Hour / Day / Week bin ── */
const BIN_ICON: Record<Unit, typeof Clock> = { hour: Clock, day: Sun, week: CalendarRange };

function SortScene({ task, onCorrect, onWrong }: { task: DurationTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const items = task.items ?? [];
  const [placement, setPlacement] = useState<Record<string, Unit | null>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);

  const tray = items.filter((it) => !placement[it.id]);

  function placeInto(unit: Unit) {
    if (locked || !selected) return;
    const next = { ...placement, [selected]: unit };
    setSelected(null);
    setPlacement(next);
    if (items.some((it) => !next[it.id])) return;
    const allCorrect = items.every((it) => next[it.id] === it.unit);
    setLocked(true);
    window.setTimeout(() => {
      if (allCorrect) onCorrect();
      else { setPlacement({}); setLocked(false); onWrong(items.map((it) => `${it.label}: ${UNIT_LABEL[next[it.id] as Unit]}`).join(", ")); }
    }, 400);
  }

  function unplace(id: string) {
    if (locked) return;
    setPlacement((p) => ({ ...p, [id]: null }));
  }

  return (
    <Shell badge={task.badgeLabel ?? "Sort the Activities"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {/* tray of activities to sort */}
      <div className="flex min-h-[96px] flex-wrap items-center justify-center gap-2 rounded-[22px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,248,232,0.75)] p-3">
        {tray.length === 0 ? (
          <span className="text-sm font-bold text-[#a98b52]">All sorted!</span>
        ) : (
          tray.map((it) => (
            <button
              key={it.id}
              type="button"
              onClick={() => setSelected(it.id)}
              className="relative rounded-[18px] border-2 bg-white p-2 transition hover:-translate-y-0.5"
              style={{ borderColor: selected === it.id ? "rgba(94,234,212,0.9)" : "rgba(214,184,108,0.4)" }}
            >
              <span className="absolute right-1 top-1 z-10"><OptionReadAloudButton text={it.label} /></span>
              <ActivityScene imageSrc={it.imageSrc} label={it.label} tiny />
            </button>
          ))
        )}
      </div>

      {/* the three duration bins */}
      <div className="grid grid-cols-3 gap-3">
        {(["hour", "day", "week"] as Unit[]).map((u) => {
          const Icon = BIN_ICON[u];
          const placed = items.filter((it) => placement[it.id] === u);
          return (
            <button
              key={u}
              type="button"
              onClick={() => placeInto(u)}
              disabled={locked || !selected}
              className="flex min-h-[120px] flex-col items-center gap-1 rounded-[22px] border-2 border-dashed bg-[rgba(255,252,245,0.9)] p-2 transition disabled:opacity-90"
              style={{ borderColor: selected ? "rgba(94,234,212,0.7)" : "rgba(214,184,108,0.5)" }}
            >
              <span className="inline-flex items-center gap-1.5 text-sm font-black uppercase tracking-[0.12em] text-[#5b21b6]">
                <Icon className="h-5 w-5" /> {UNIT_LABEL[u]}
                <OptionReadAloudButton text={UNIT_LABEL[u]} />
              </span>
              <div className="flex flex-wrap items-center justify-center gap-1">
                {placed.map((it) => (
                  <span
                    key={it.id}
                    role="button"
                    onClick={(e) => { e.stopPropagation(); unplace(it.id); }}
                    className="rounded-[14px] border border-[rgba(214,184,108,0.4)] bg-white p-1"
                    title="Tap to take back"
                  >
                    <ActivityScene imageSrc={it.imageSrc} label={it.label} tiny />
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </Shell>
  );
}

const HOOP_COLOUR: Record<Unit, string> = { hour: "#7c3aed", day: "#c2410c", week: "#0f766e" };

/* ── Level 1: drag each activity into the Hour, Day or Week hoop ── */
function HoopSortScene({ task, onCorrect, onWrong }: { task: DurationTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const items = task.items ?? [];
  // A weekly quiz keeps the child's sort, on screen and when they come back with Back or Next.
  const quiz = useQuizPicks();
  const work = useQuizCardWork();
  const [placement, setPlacement] = useState<Record<string, string>>(() => (quiz ? savedPlacement(work?.saved) : {}));
  const [locked, setLocked] = useState(() => items.length > 0 && items.every((it) => placement[it.id]));

  // Same marking as the tap version: once every activity has a hoop, all right moves on;
  // otherwise the answer given is recorded and a lesson's hoops empty for another go.
  function place(id: string, hoop: string | null) {
    if (locked) return;
    const next = movePlacement(placement, id, hoop);
    setPlacement(next);
    if (quiz) work?.save(next);
    if (items.some((it) => !next[it.id])) return;
    setLocked(true);
    const allCorrect = items.every((it) => next[it.id] === it.unit);
    window.setTimeout(() => {
      if (allCorrect) return onCorrect();
      if (!quiz) {
        setPlacement({});
        setLocked(false);
      }
      onWrong(items.map((it) => `${it.label}: ${UNIT_LABEL[next[it.id] as Unit]}`).join(", "));
    }, 400);
  }

  return (
    <Shell badge={task.badgeLabel ?? "Sort the Activities"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <SortHoops items={items} placement={placement} onPlace={place} locked={locked} trayLabel="Activities"
        hoops={(["hour", "day", "week"] as Unit[]).map((u) => { const Icon = BIN_ICON[u]; return { id: u, label: UNIT_LABEL[u], color: HOOP_COLOUR[u], icon: <Icon className="h-5 w-5" /> }; })}
        renderItem={(it) => <ActivityScene imageSrc={it.imageSrc} label={it.label} tiny />} />
      <p className="text-center text-sm font-bold text-[#7c4a12]">Drag each activity into its hoop, or tap it and then a hoop.</p>
    </Shell>
  );
}

export function MeasurelandsDurationUnitCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: DurationTask;
  onCorrect: () => void;
  onWrong: (answer?: string) => void;
}) {
  const lessonLevel = useLessonLevel();
  if (task.scene === "intro") return <IntroScene task={task} onCorrect={onCorrect} />;
  if (task.scene === "classify") return <ClassifyScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "order") return <OrderScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "sort") return lessonLevel === 1 ? <HoopSortScene task={task} onCorrect={onCorrect} onWrong={onWrong} /> : <SortScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  return <CompareScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
}
