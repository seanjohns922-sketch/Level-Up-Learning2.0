"use client";

import { useState, type ReactNode } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";

/** The shared frame for hands-on drag tasks: a badge, the question, then the task itself. */
export function DragTaskCard({ badge, prompt, children }: { badge: string; prompt: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-[#cdebe4] bg-white p-4 text-[#0f2f2a] sm:p-6">
      <div className="flex flex-col items-start gap-2">
        <div className="rounded-full bg-[#dcfce7] px-3 py-1 text-[13px] font-extrabold uppercase tracking-[0.12em] text-[#166534]">{badge}</div>
        <div className="flex items-start gap-2">
          <h2 className="font-[family-name:var(--font-display)] text-[1.6rem] font-black leading-tight sm:text-[1.85rem]">{prompt}</h2>
          <ReadAloudBtn text={prompt} />
        </div>
      </div>
      {children}
    </div>
  );
}

/** A soft bar under the task: what to do, and the buttons that act on the whole task. */
export function DragHintBar({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3">
      <div className="min-w-0 flex-1 text-lg font-bold text-[#3f5f59]">{children}</div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </div>
  );
}

export function DragSecondaryButton({ onClick, children, disabled = false }: { onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return <button type="button" onClick={onClick} disabled={disabled} className="min-h-[52px] rounded-xl border-2 border-[#cdebe4] bg-white px-5 text-[18px] font-extrabold text-[#0f2f2a] disabled:opacity-40">{children}</button>;
}

export function DragCheckButton({ onClick, disabled = false, label = "Check" }: { onClick: () => void; disabled?: boolean; label?: string }) {
  return <button type="button" onClick={onClick} disabled={disabled} className="min-h-[60px] rounded-xl bg-[#0f9f8f] px-8 text-[22px] font-extrabold text-white disabled:opacity-40">{label}</button>;
}

/**
 * The task's answer choices as big number buttons. They stay asleep (and say why) until the
 * hands-on part is done, so the model is built before an answer is picked.
 */
export function ChoiceRow({ options, ready, waitingNote, onChoose }: { options: string[]; ready: boolean; waitingNote: string; onChoose: (option: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {options.map((option, index) => (
          <button
            key={`${option}-${index}`}
            type="button"
            data-choice={option}
            disabled={!ready}
            onClick={() => onChoose(option)}
            className="min-h-[64px] rounded-xl border-2 border-b-[6px] border-[#99f6e4] bg-white px-4 font-[family-name:var(--font-display)] text-[30px] font-black text-[#134e4a] transition active:translate-y-[3px] disabled:text-[#94a3b8]"
          >
            {option}
          </button>
        ))}
      </div>
      {!ready ? <p className="m-0 text-center text-[15px] font-bold text-[#3f5f59]">{waitingNote}</p> : null}
    </div>
  );
}

/** A box that takes whole numbers only: anything that is not a digit never reaches the value. */
export function NumberBox({ value, onChange, label, disabled = false, onEnter, width = "w-24", maxLength = 3 }: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  disabled?: boolean;
  onEnter?: () => void;
  width?: string;
  /** The most digits the box takes. */
  maxLength?: number;
}) {
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      value={value}
      disabled={disabled}
      maxLength={maxLength}
      onChange={(event) => onChange(event.target.value.replace(/[^0-9]/g, ""))}
      onKeyDown={(event) => { if (event.key === "Enter" && onEnter) { event.preventDefault(); onEnter(); } }}
      className={`h-[70px] ${width} rounded-xl border-[2.5px] border-[#0f9f8f] bg-white text-center text-[38px] font-extrabold text-[#0f2f2a] outline-none focus:ring-4 focus:ring-[#2dd4bf]/40 disabled:border-dashed disabled:border-[#9fd9cf]`}
    />
  );
}

/**
 * One typed word (such as "odd") and a Check button. Like TypedAnswerRow, the box stays shut
 * (and says why) until the hands-on part is done.
 */
export function WordAnswerRow({ label, before, placeholder, ready, waitingNote, onSubmit }: {
  label: string;
  before?: ReactNode;
  placeholder?: string;
  ready: boolean;
  waitingNote: string;
  onSubmit: (answer: string) => void;
}) {
  const [value, setValue] = useState("");
  const submit = () => {
    if (ready && value.trim()) onSubmit(value.trim());
  };
  return (
    <div className="flex flex-col gap-2">
      <div className={`flex flex-wrap items-center justify-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-4 transition-opacity ${ready ? "" : "opacity-55"}`}>
        <span className="text-[22px] font-extrabold">{before ?? label}</span>
        <input
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-label={label}
          placeholder={placeholder}
          value={value}
          disabled={!ready}
          maxLength={12}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); submit(); } }}
          className="h-[70px] w-48 rounded-xl border-[2.5px] border-[#0f9f8f] bg-white px-3 text-center text-[32px] font-extrabold text-[#0f2f2a] outline-none placeholder:text-[20px] placeholder:font-bold placeholder:text-[#9fb8b3] focus:ring-4 focus:ring-[#2dd4bf]/40 disabled:border-dashed disabled:border-[#9fd9cf]"
        />
        <DragCheckButton onClick={submit} disabled={!ready || !value.trim()} />
      </div>
      {!ready ? <p className="m-0 text-center text-[15px] font-bold text-[#3f5f59]">{waitingNote}</p> : null}
    </div>
  );
}

/**
 * One typed number and a Check button. The box stays shut (and says why) until the hands-on part
 * is done, so the model is built before the answer is given.
 */
export function TypedAnswerRow({ label, before, after, ready, waitingNote, onSubmit, maxLength }: {
  label: string;
  before?: ReactNode;
  after?: ReactNode;
  ready: boolean;
  waitingNote: string;
  onSubmit: (answer: number) => void;
  maxLength?: number;
}) {
  const [value, setValue] = useState("");
  const submit = () => {
    if (ready && value) onSubmit(Number(value));
  };
  return (
    <div className="flex flex-col gap-2">
      <div className={`flex flex-wrap items-center justify-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-4 transition-opacity ${ready ? "" : "opacity-55"}`}>
        <span className="text-[22px] font-extrabold">{before ?? label}</span>
        <NumberBox value={value} onChange={setValue} label={label} disabled={!ready} onEnter={submit} maxLength={maxLength} width={maxLength && maxLength > 3 ? "w-40" : undefined} />
        {after ? <span className="text-[22px] font-extrabold">{after}</span> : null}
        <DragCheckButton onClick={submit} disabled={!ready || !value} />
      </div>
      {!ready ? <p className="m-0 text-center text-[15px] font-bold text-[#3f5f59]">{waitingNote}</p> : null}
    </div>
  );
}

/** Cents as the child typed them in the money boxes: 350 -> "$3.50". */
export const typedMoneyText = (cents: number) => `$${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;

/** "$ [3] . [50]": dollars and two-digit cents in their own boxes, so a money answer is typed, not picked. */
export function MoneyAnswerRow({ label, ready, waitingNote, onSubmit }: { label: string; ready: boolean; waitingNote: string; onSubmit: (cents: number) => void }) {
  const [dollars, setDollars] = useState("");
  const [cents, setCents] = useState("");
  const complete = ready && dollars !== "" && cents.length === 2;
  const submit = () => {
    if (complete) onSubmit(Number(dollars) * 100 + Number(cents));
  };
  return (
    <div className="flex flex-col gap-2">
      <div className={`flex flex-wrap items-center justify-center gap-2 rounded-xl bg-[#f0fbf8] px-4 py-4 transition-opacity ${ready ? "" : "opacity-55"}`}>
        <span className="mr-1 text-[22px] font-extrabold">{label}</span>
        <span className="text-[34px] font-extrabold text-[#0f2f2a]">$</span>
        <NumberBox value={dollars} onChange={setDollars} label={`${label} dollars`} disabled={!ready} onEnter={submit} maxLength={3} />
        <span className="text-[34px] font-extrabold text-[#0f2f2a]">.</span>
        <NumberBox value={cents} onChange={setCents} label={`${label} cents, two digits`} disabled={!ready} onEnter={submit} maxLength={2} width="w-20" />
        <DragCheckButton onClick={submit} disabled={!complete} />
      </div>
      <p className="m-0 text-center text-[15px] font-bold text-[#3f5f59]">{ready ? "Dollars in the first box, cents in the second." : waitingNote}</p>
    </div>
  );
}
