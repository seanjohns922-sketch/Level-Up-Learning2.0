"use client";

import { useRef, useState } from "react";
import { Moon, Sun, Sunrise } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import DragPiece from "@/components/drag/DragPiece";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { fmt12, fmt24, typed12Matches, typed24Matches } from "@/lib/time-notation";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { useLessonLevel } from "@/lib/level1-look";
import { time24TypedTask, TYPED_24_HOUR_LEVELS } from "@/lib/measurelands-level4-6-hands-on";
import { typed24HourMatches } from "@/lib/typed-answers";

type Time24Task = Extract<PracticeTask, { kind: "time24" }>;
// A wrong answer can carry what the child gave and the right answer, for the "Not quite" sheet.
type WrongCallback = (studentAnswer?: string, correctAnswer?: string) => void;

function Shell({ badge, prompt, speakText, children }: { badge: string; prompt: string; speakText?: string; children: React.ReactNode }) {
  return (
    <div className="measurelands-shell space-y-4">
      <div className="measurelands-prompt-card rounded-[30px] border px-5 py-5 shadow-[0_14px_42px_rgba(76,29,149,0.1)]" style={{ borderColor: "rgba(214,184,108,0.38)", background: "linear-gradient(145deg, rgba(255,248,232,0.98) 0%, rgba(250,243,228,0.98) 52%, rgba(244,232,205,0.96) 100%)" }}>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em]" style={{ background: "rgba(91,33,182,0.08)", border: "1px solid rgba(167,139,250,0.34)", color: "#5b21b6" }}>{badge}</div>
        <div className="flex items-start gap-3">
          <div className="measurelands-prompt-text flex-1 text-2xl font-black leading-tight text-[#2c1c07] sm:text-3xl">{prompt}</div>
          <ReadAloudBtn text={speakText ?? prompt} size="md" className="shrink-0" />
        </div>
      </div>
      {children}
    </div>
  );
}

function AnalogClock({ minutes, size = 168 }: { minutes: number; size?: number }) {
  const h24 = Math.floor(minutes / 60), m = minutes % 60;
  const minAngle = m * 6;
  const hourAngle = ((h24 % 12) + m / 60) * 30;
  const hand = (deg: number, len: number, w: number, color: string) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return <line x1="100" y1="100" x2={100 + len * Math.cos(rad)} y2={100 + len * Math.sin(rad)} stroke={color} strokeWidth={w} strokeLinecap="round" />;
  };
  const pmTint = h24 >= 12;
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="clock">
      <circle cx="100" cy="100" r="92" fill={pmTint ? "#ede7fb" : "#fff9ee"} stroke="#5b21b6" strokeWidth="5" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = ((i * 30 - 90) * Math.PI) / 180;
        return <line key={i} x1={100 + 82 * Math.cos(a)} y1={100 + 82 * Math.sin(a)} x2={100 + 90 * Math.cos(a)} y2={100 + 90 * Math.sin(a)} stroke="#5b21b6" strokeWidth={i % 3 === 0 ? 4 : 2} />;
      })}
      {[12, 3, 6, 9].map((n, i) => {
        const a = ((i * 90 - 90) * Math.PI) / 180;
        return <text key={n} x={100 + 68 * Math.cos(a)} y={100 + 68 * Math.sin(a) + 6} textAnchor="middle" fontSize="18" fontWeight="900" fill="#2c1c07">{n}</text>;
      })}
      {hand(hourAngle, 48, 6, "#2c1c07")}
      {hand(minAngle, 70, 4, "#7c3aed")}
      <circle cx="100" cy="100" r="5" fill="#5b21b6" />
    </svg>
  );
}

function Digital({ text, tint }: { text: string; tint?: "am" | "pm" | "24" }) {
  const bg = tint === "24" ? "rgba(91,33,182,0.1)" : "rgba(245,158,11,0.12)";
  const col = tint === "24" ? "#5b21b6" : "#b45309";
  return <div className="rounded-[18px] border-2 px-5 py-3 text-4xl font-black tabular-nums shadow-sm" style={{ background: bg, borderColor: col, color: col }}>{text}</div>;
}

function OptionRow({ task, onCorrect, onWrong }: { task: Time24Task; onCorrect: () => void; onWrong: WrongCallback }) {
  const [wrong, setWrong] = useState<string | null>(null);
  // Levels 5 and 6 type the 24-hour time ("19:45", "1945" or "19.45") instead of picking it.
  const level = useLessonLevel();
  if (level !== null && TYPED_24_HOUR_LEVELS.includes(level) && time24TypedTask(task)) {
    const answer = task.correctOption;
    return (
      <div className="mx-auto w-full max-w-[420px]">
        <SlimTypedAnswer tone="measure" label="Type the 24-hour time" units={[""]} placeholder="e.g. 19:45" ready waitingNote=""
          onSubmit={([typed]) => (typed24HourMatches(typed ?? "", answer) ? onCorrect() : onWrong(typed, answer))} />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-3">
      {(task.options ?? []).map((o) => (
        <button key={o} type="button" onClick={() => (o === task.correctOption ? onCorrect() : (setWrong(o), onWrong(o), window.setTimeout(() => setWrong(null), 600)))} className={`relative flex min-h-[68px] items-center justify-center rounded-[22px] border-2 px-3 text-2xl font-black tabular-nums text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 ${wrong === o ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>
          <span className="absolute right-2 top-2 z-10"><OptionReadAloudButton text={o} /></span>{o}
        </button>
      ))}
    </div>
  );
}

function ConvertScene({ task, onCorrect, onWrong }: { task: Time24Task; onCorrect: () => void; onWrong: WrongCallback }) {
  const min = task.minutes ?? 0;
  const to24 = (task.direction ?? "to24") === "to24";
  return (
    <Shell badge={task.badgeLabel ?? "Convert the Time"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="flex flex-col items-center gap-3 rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-4">
        {task.showClock ? <AnalogClock minutes={min} /> : null}
        <div className="flex items-center gap-3">
          <Digital text={to24 ? fmt12(min) : fmt24(min)} tint={to24 ? (min < 720 ? "am" : "pm") : "24"} />
          <span className="text-3xl font-black text-[#a98b52]">→</span>
          <span className="rounded-[18px] border-2 border-dashed border-[#5b21b6] px-5 py-3 text-3xl font-black text-[#5b21b6]">?</span>
        </div>
      </div>
      <OptionRow task={task} onCorrect={onCorrect} onWrong={onWrong} />
    </Shell>
  );
}

function MatchScene({ task, onCorrect, onWrong }: { task: Time24Task; onCorrect: () => void; onWrong: WrongCallback }) {
  const min = task.minutes ?? 0;
  return (
    <Shell badge={task.badgeLabel ?? "Match the Time"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="flex flex-wrap items-center justify-center gap-4 rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-4">
        <AnalogClock minutes={min} />
        <Digital text={fmt12(min)} tint={min < 720 ? "am" : "pm"} />
      </div>
      <p className="text-center text-[13px] font-black uppercase tracking-[0.14em] text-[#a98b52]">Which is the same time in 24-hour?</p>
      <OptionRow task={task} onCorrect={onCorrect} onWrong={onWrong} />
    </Shell>
  );
}

function MistakeScene({ task, onCorrect, onWrong }: { task: Time24Task; onCorrect: () => void; onWrong: WrongCallback }) {
  const min = task.minutes ?? 0;
  return (
    <Shell badge={task.badgeLabel ?? "Professor Gauge's Mistake"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="flex flex-col items-center gap-3 rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-4">
        <AnalogClock minutes={min} />
        <Digital text={fmt12(min)} tint={min < 720 ? "am" : "pm"} />
        {task.statement ? <div className="rounded-full border-2 border-[rgba(192,86,78,0.5)] bg-[rgba(252,224,224,0.5)] px-4 py-1.5 text-lg font-black text-[#8a2b24]">{task.statement}</div> : null}
      </div>
      <p className="text-center text-[13px] font-black uppercase tracking-[0.14em] text-[#a98b52]">What is the correct 24-hour time?</p>
      <OptionRow task={task} onCorrect={onCorrect} onWrong={onWrong} />
    </Shell>
  );
}

function IntroScene({ task, onCorrect }: { task: Time24Task; onCorrect: () => void }) {
  const rows: Array<[number]> = [[450], [855], [1245]]; // 07:30, 14:15, 20:45
  return (
    <Shell badge={task.badgeLabel ?? "Meazurex Mission"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[24px] border border-[rgba(214,184,108,0.45)] bg-[rgba(255,250,240,0.96)] p-4">
        <p className="text-[16px] font-bold leading-snug text-[#2c1c07]">Many timetables don&apos;t use am and pm — they use <span className="font-black text-[#5b21b6]">24-hour time</span>. After midday, keep counting: 1 pm is 13:00, 2 pm is 14:00.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {rows.map(([m]) => (
            <div key={m} className="flex items-center justify-center gap-2 rounded-[16px] border border-[rgba(214,184,108,0.5)] bg-white px-3 py-2">
              <span className="text-lg font-black text-[#b45309]">{fmt12(m)}</span>
              <span className="text-[#a98b52]">→</span>
              <span className="text-lg font-black text-[#5b21b6]">{fmt24(m)}</span>
            </div>
          ))}
        </div>
      </div>
      <button type="button" onClick={onCorrect} className="mx-auto flex min-h-[60px] items-center justify-center rounded-[24px] border-2 border-[rgba(180,120,20,0.55)] bg-[#fffaf0] px-8 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]">Let&apos;s convert! →</button>
    </Shell>
  );
}

/* ── Lessons 2 and 3: compare time systems and time conversion problems ── */
const PANEL = "rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-4";
const ANSWER_BAR = "flex flex-wrap items-center justify-center gap-3 rounded-[24px] bg-[rgba(237,233,254,0.75)] px-4 py-4";
const CHECK_BUTTON = "min-h-[60px] rounded-[16px] bg-[#5b21b6] px-8 text-xl font-black text-white shadow-sm transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45";

function StationClock({ minutes, label = "Station clock" }: { minutes: number; label?: string }) {
  return (
    <div className="rounded-[18px] bg-[#1f2a44] px-6 py-3 text-center shadow-sm">
      <div className="text-[11px] font-black uppercase tracking-[0.18em] text-[#9fb3d9]">{label}</div>
      <div className="text-5xl font-black tabular-nums text-[#fcd34d]">{fmt24(minutes)}</div>
    </div>
  );
}

function TimeBox({ value, onChange, label, inputRef, onFilled, onEnter, disabled }: { value: string; onChange: (value: string) => void; label: string; inputRef?: React.RefObject<HTMLInputElement | null>; onFilled?: () => void; onEnter: () => void; disabled: boolean }) {
  return (
    <input
      ref={inputRef}
      aria-label={label}
      inputMode="numeric"
      autoComplete="off"
      maxLength={2}
      value={value}
      disabled={disabled}
      onChange={(event) => {
        const digits = event.target.value.replace(/\D/g, "").slice(0, 2);
        onChange(digits);
        if (digits.length === 2) onFilled?.();
      }}
      onKeyDown={(event) => { if (event.key === "Enter") onEnter(); }}
      className={`h-[72px] w-[88px] rounded-[16px] border-2 bg-white text-center text-4xl font-black tabular-nums text-[#2c1c07] outline-none focus:ring-4 focus:ring-[rgba(124,58,237,0.25)] ${value ? "border-solid border-[#5b21b6]" : "border-dashed border-[#a78bfa]"}`}
    />
  );
}

/** Hours and minutes boxes; `extra` sits between the minutes and Check (am/pm). */
function TimeEntry({ label, ready, onCheck, hours, minutes, setHours, setMinutes, locked, extra }: { label: string; ready: boolean; onCheck: () => void; hours: string; minutes: string; setHours: (value: string) => void; setMinutes: (value: string) => void; locked: boolean; extra?: React.ReactNode }) {
  const minutesRef = useRef<HTMLInputElement>(null);
  const submit = () => { if (ready && !locked) onCheck(); };
  return (
    <div className={ANSWER_BAR}>
      <span className="mr-2 text-lg font-black text-[#5b21b6]">{label}</span>
      <TimeBox label="Hours" value={hours} onChange={setHours} onFilled={() => minutesRef.current?.focus()} onEnter={submit} disabled={locked} />
      <span className="text-4xl font-black text-[#2c1c07]">:</span>
      <TimeBox label="Minutes" inputRef={minutesRef} value={minutes} onChange={setMinutes} onEnter={submit} disabled={locked} />
      {extra}
      <button type="button" disabled={!ready || locked} onClick={submit} className={`${CHECK_BUTTON} ml-4`}>Check</button>
    </div>
  );
}

const DAY_PART_ICON = { Morning: Sunrise, Afternoon: Sun, Evening: Moon, Night: Moon } as const;

function SameScene({ task, onCorrect, onWrong }: { task: Time24Task; onCorrect: () => void; onWrong: WrongCallback }) {
  const [picked, setPicked] = useState<string | null>(null);
  const min = task.minutes ?? 0;
  return (
    <Shell badge={task.badgeLabel ?? "Same or different?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className={`${PANEL} flex flex-wrap items-center justify-center gap-6`}>
        <AnalogClock minutes={min} size={124} />
        <Digital text={fmt12(min)} />
        <span className="text-lg font-black uppercase tracking-[0.12em] text-[#a98b52]">and</span>
        <StationClock minutes={task.compareMinutes ?? min} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {(task.options ?? []).map((option) => {
          const wrong = picked === option && option !== task.correctOption;
          return (
            <button
              key={option}
              type="button"
              disabled={picked !== null}
              onClick={() => { setPicked(option); if (option === task.correctOption) onCorrect(); else onWrong(option, task.correctOption); }}
              className={`min-h-[62px] rounded-[22px] border-2 px-4 text-2xl font-black shadow-sm transition enabled:hover:-translate-y-0.5 ${wrong ? "border-[#e8a3a0] bg-[#fdecec] text-[#9b2c22]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0] text-[#2c1c07]"}`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </Shell>
  );
}

const ORDINALS = ["1st", "2nd", "3rd", "4th", "5th"];

function OrderScene({ task, onCorrect, onWrong }: { task: Time24Task; onCorrect: () => void; onWrong: WrongCallback }) {
  const times = task.orderTimes ?? [];
  const [slots, setSlots] = useState<Array<string | null>>(() => times.map(() => null));
  const [checked, setChecked] = useState(false);
  const byId = new Map(times.map((time) => [time.id, time]));

  // A tap moves a time to the first empty slot (or back to the tray); a drag drops it on a slot or the tray.
  const place = (id: string, target: string | null) => {
    if (checked) return;
    setSlots((current) => {
      const from = current.indexOf(id);
      const next = [...current];
      if (target === null) {
        if (from >= 0) next[from] = null;
        else { const empty = next.indexOf(null); if (empty >= 0) next[empty] = id; }
        return next;
      }
      if (target === "tray") { if (from >= 0) next[from] = null; return next; }
      const to = Number(target.replace("slot-", ""));
      if (!Number.isInteger(to) || to === from) return current;
      const occupant = next[to] ?? null;
      next[to] = id;
      if (from >= 0) next[from] = occupant;
      return next;
    });
  };

  const check = () => {
    const placed = slots.map((id) => byId.get(id ?? ""));
    if (placed.some((time) => !time)) return;
    setChecked(true);
    const inOrder = placed.every((time, index) => index === 0 || placed[index - 1]!.minutes < time!.minutes);
    if (inOrder) onCorrect();
    else onWrong(placed.map((time) => time!.label).join(", "), task.correctOption);
  };

  const piece = (id: string) => (
    <DragPiece key={id} label={byId.get(id)?.label ?? ""} onPlace={(target) => place(id, target)} disabled={checked} className="flex h-[64px] min-w-[128px] items-center justify-center gap-2 rounded-[18px] border-2 border-[#5b21b6] bg-white px-4 text-3xl font-black tabular-nums text-[#2c1c07] shadow-[0_3px_0_rgba(91,33,182,0.35)]">
      <span aria-hidden className="grid grid-cols-2 gap-[3px]">{Array.from({ length: 6 }, (_, dot) => <span key={dot} className="h-[4px] w-[4px] rounded-full bg-[#a78bfa]" />)}</span>
      {byId.get(id)?.label}
    </DragPiece>
  );

  return (
    <Shell badge={task.badgeLabel ?? "Order the Day"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div data-drop-target="tray" className={`${PANEL} text-center`}>
        <div className="mb-3 text-[13px] font-black uppercase tracking-[0.16em] text-[#a98b52]">Drag from here</div>
        <div className="flex flex-wrap justify-center gap-3">
          {times.map((time) => (slots.includes(time.id)
            ? <div key={time.id} className="h-[64px] min-w-[128px] rounded-[18px] border-2 border-dashed border-[rgba(214,184,108,0.7)] bg-[rgba(244,232,205,0.6)]" />
            : piece(time.id)))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 rounded-[24px] bg-[rgba(237,233,254,0.75)] px-4 py-4">
        <span className="text-lg font-black uppercase text-[#5b21b6]">Earliest</span>
        {slots.map((id, index) => (
          <div key={index} className="flex flex-col items-center gap-1">
            <span className="text-[13px] font-black text-[#5b21b6]">{ORDINALS[index]}</span>
            <div data-drop-target={`slot-${index}`} className={`flex h-[68px] min-w-[132px] items-center justify-center rounded-[18px] ${id ? "" : "border-2 border-dashed border-[#a78bfa] bg-white/70"}`}>
              {id ? piece(id) : null}
            </div>
          </div>
        ))}
        <span className="text-lg font-black uppercase text-[#5b21b6]">Latest</span>
      </div>
      <div className="flex justify-end">
        <button type="button" disabled={slots.includes(null) || checked} onClick={check} className={CHECK_BUTTON}>Check</button>
      </div>
    </Shell>
  );
}

/** `askedOnly`: a quiz shows only the asked card, as the other card's 24-hour time is a worked example. */
function MiddayMidnightCards({ asked, askedOnly = false }: { asked: "midday" | "midnight"; askedOnly?: boolean }) {
  const card = (which: "midday" | "midnight") => {
    const midday = which === "midday";
    const Icon = midday ? Sun : Moon;
    return (
      <div className={`flex flex-col items-center gap-2 rounded-[22px] px-6 py-4 ${midday ? "bg-[rgba(253,236,214,0.85)]" : "bg-[rgba(221,214,254,0.75)]"}`}>
        <div className={`flex items-center gap-2 text-xl font-black ${midday ? "text-[#b45309]" : "text-[#5b21b6]"}`}><Icon className="h-6 w-6" aria-hidden />12 {which}</div>
        <AnalogClock minutes={midday ? 720 : 0} size={108} />
        {asked === which
          ? <div className="flex h-[52px] w-[120px] items-center justify-center rounded-[14px] border-2 border-dashed border-[#a78bfa] text-3xl font-black text-[#5b21b6]">?</div>
          : <div className="text-4xl font-black tabular-nums text-[#2c1c07]">{midday ? "12:00" : "00:00"}</div>}
      </div>
    );
  };
  return <div className={`${PANEL} flex flex-wrap items-center justify-center gap-6`}>{askedOnly ? card(asked) : <>{card("midday")}{card("midnight")}</>}</div>;
}

function Type24Scene({ task, onCorrect, onWrong, assessmentMode }: { task: Time24Task; onCorrect: () => void; onWrong: WrongCallback; assessmentMode: boolean }) {
  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const [locked, setLocked] = useState(false);
  const min = task.minutes ?? 0;
  const DayIcon = DAY_PART_ICON[task.dayPart ?? "Morning"];
  const check = () => {
    setLocked(true);
    if (typed24Matches(hours, minutes, min)) onCorrect();
    else onWrong(`${hours.padStart(2, "0")}:${minutes.padStart(2, "0")}`, fmt24(min));
  };
  return (
    <Shell badge={task.badgeLabel ?? "Write it in 24-hour time"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {task.scene === "midnight" ? (
        <MiddayMidnightCards asked={task.midnightCard ?? "midnight"} askedOnly={assessmentMode} />
      ) : (
        <div className={`${PANEL} flex flex-wrap items-center justify-center gap-6`}>
          <AnalogClock minutes={min} size={124} />
          <Digital text={fmt12(min)} />
          {task.dayPart ? <span className="flex items-center gap-2 rounded-full bg-[rgba(221,214,254,0.8)] px-4 py-2 text-lg font-black text-[#5b21b6]"><DayIcon className="h-5 w-5" aria-hidden />{task.dayPart}</span> : null}
        </div>
      )}
      <TimeEntry label="24-hour time" hours={hours} minutes={minutes} setHours={setHours} setMinutes={setMinutes} ready={hours.length > 0 && minutes.length > 0} onCheck={check} locked={locked} />
      <p className="text-center text-sm font-bold text-[#7a6a4f]">Type the hours, then the minutes.</p>
    </Shell>
  );
}

function DepartureScene({ task, onCorrect, onWrong, assessmentMode }: { task: Time24Task; onCorrect: () => void; onWrong: WrongCallback; assessmentMode: boolean }) {
  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const [period, setPeriod] = useState<"am" | "pm" | null>(null);
  const [locked, setLocked] = useState(false);
  const min = task.minutes ?? 0;
  const check = () => {
    setLocked(true);
    if (typed12Matches(hours, minutes, period, min)) onCorrect();
    else onWrong(`${hours}:${minutes.padStart(2, "0")} ${period}`, fmt12(min));
  };
  const periodButton = (value: "am" | "pm") => (
    <button key={value} type="button" disabled={locked} aria-pressed={period === value} onClick={() => setPeriod(value)} className={`h-[64px] w-[76px] rounded-[16px] border-2 border-[#5b21b6] text-2xl font-black transition ${period === value ? "bg-[#5b21b6] text-white" : "bg-white text-[#5b21b6]"}`}>{value}</button>
  );
  return (
    <Shell badge={task.badgeLabel ?? "Read the Timetable"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className={`${PANEL} flex justify-center`}>
        <div className="w-full max-w-[488px] rounded-[20px] bg-[#1f2a44] px-4 py-4 text-white shadow-sm">
          <div className="flex justify-between px-4 pb-2 text-[12px] font-black uppercase tracking-[0.16em] text-[#9fb3d9]"><span>To</span><span>Departs</span></div>
          {(task.board ?? []).map((row) => (
            <div key={row.dest} className={`flex items-center justify-between rounded-[12px] px-4 py-2 text-2xl font-black ${row.dest === task.boardDest && !assessmentMode ? "bg-[#33476b]" : ""}`}>
              <span>{row.dest}</span>
              <span className="tabular-nums text-[#fcd34d]">{fmt24(row.minutes)}</span>
            </div>
          ))}
        </div>
      </div>
      <TimeEntry
        label="12-hour time"
        hours={hours}
        minutes={minutes}
        setHours={setHours}
        setMinutes={setMinutes}
        ready={hours.length > 0 && minutes.length > 0 && period !== null}
        onCheck={check}
        locked={locked}
        extra={<span className="ml-2 flex gap-2">{periodButton("am")}{periodButton("pm")}</span>}
      />
    </Shell>
  );
}

function OpenScene({ task, onCorrect, onWrong }: { task: Time24Task; onCorrect: () => void; onWrong: WrongCallback }) {
  const [picked, setPicked] = useState<string | null>(null);
  const venue = task.venue;
  const min = task.minutes ?? 0;
  return (
    <Shell badge={task.badgeLabel ?? "Is it open?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className={`${PANEL} flex flex-wrap items-center justify-center gap-8`}>
        {venue ? (
          <div className="rounded-[20px] border-[7px] border-[#c9a24a] bg-[#1f5f4a] px-10 py-4 text-center text-white shadow-sm">
            <div className="text-sm font-black uppercase tracking-[0.18em] text-[#e7f5ee]">{venue.name}</div>
            <div className="text-5xl font-black tabular-nums">{fmt24(venue.opensMin)} – {fmt24(venue.closesMin)}</div>
            <div className="mt-1 text-sm font-bold text-[#cfe9dc]">{venue.note}</div>
          </div>
        ) : null}
        <div className="flex flex-col items-center gap-2">
          <span className="text-sm font-black uppercase tracking-[0.16em] text-[#a98b52]">{task.visitor ?? "Visitor"} arrives</span>
          <Digital text={fmt12(min)} />
        </div>
      </div>
      <div className="grid gap-2">
        {(task.options ?? []).map((option) => {
          const wrong = picked === option && option !== task.correctOption;
          return (
            <button
              key={option}
              type="button"
              disabled={picked !== null}
              onClick={() => { setPicked(option); if (option === task.correctOption) onCorrect(); else onWrong(option, task.correctOption); }}
              className={`min-h-[56px] rounded-[18px] border-2 px-5 text-left text-xl font-black shadow-sm transition enabled:hover:-translate-y-0.5 ${wrong ? "border-[#e8a3a0] bg-[#fdecec] text-[#9b2c22]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0] text-[#2c1c07]"}`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </Shell>
  );
}

export function MeasurelandsTime24Card({ task, onCorrect, onWrong, assessmentMode = false }: { task: Time24Task; onCorrect: () => void; onWrong: WrongCallback; assessmentMode?: boolean }) {
  switch (task.scene) {
    case "intro": return <IntroScene task={task} onCorrect={onCorrect} />;
    case "match": return <MatchScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "mistake": return <MistakeScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "same": return <SameScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "order": return <OrderScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "type24": case "midnight": return <Type24Scene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
    case "departure": return <DepartureScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
    case "open": return <OpenScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    default: return <ConvertScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  }
}
