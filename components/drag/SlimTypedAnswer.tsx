"use client";

import { useState } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { useLessonLevel } from "@/lib/level1-look";
import { isSquareUnit, typedBoxText } from "@/lib/typed-answers";

/** Each realm's colours for the box: border, focus, button and text. */
const TONES = {
  measure: { card: "rounded-[20px] border border-[rgba(214,184,108,0.5)] bg-white", label: "text-[#7c4a12]", box: "border-[rgba(180,120,30,0.55)] bg-[#fffdf7] text-[#2c1c07] placeholder:text-[#b8a27a] focus:border-[#b4781e] focus:ring-[rgba(214,184,108,0.35)]", unit: "text-[#2c1c07]", button: "bg-[#8a6420]", note: "text-[#7a5d33]" },
  statistica: { card: "rounded-xl border-2 border-[#b9caaa] bg-[#fffaf0]", label: "text-[#244531]", box: "border-[#b9caaa] bg-white text-[#244531] placeholder:text-[#9fb39a] focus:border-[#f06b64] focus:ring-[#f2bc45]/55", unit: "text-[#244531]", button: "bg-[#c74f4b]", note: "text-[#496253]" },
  number: { card: "rounded-xl border border-[#cdebe4] bg-white", label: "text-[#0f766e]", box: "border-[#9fd9cf] bg-[#f8fdfc] text-[#0f2f2a] placeholder:text-[#8fb5ae] focus:border-[#0f766e] focus:ring-[#2dd4bf]/35", unit: "text-[#0f2f2a]", button: "bg-[#0f766e]", note: "text-[#3f5f59]" },
  pattern: { card: "rounded-xl border border-[#ddd6fe] bg-white", label: "text-[#5b21b6]", box: "border-[#c4b5fd] bg-[#faf8ff] text-[#1e1b3a] placeholder:text-[#a79bd0] focus:border-[#6d28d9] focus:ring-[#a78bfa]/35", unit: "text-[#1e1b3a]", button: "bg-[#6d28d9]", note: "text-[#4c3d7a]" },
  starpath: { card: "rounded-2xl border-2 border-[#c7d2fe] bg-white", label: "text-[#312e81]", box: "border-[#a5b4fc] bg-[#f8faff] text-[#1e1b4b] placeholder:text-[#a5aed6] focus:border-[#0891b2] focus:ring-[#67e8f9]/40", unit: "text-[#1e1b4b]", button: "bg-[#059669]", note: "text-[#4338ca]" },
  chance: { card: "rounded-xl border border-[#f6d3de] bg-white", label: "text-[#9d174d]", box: "border-[#f0a8c0] bg-[#fffafc] text-[#3a1022] placeholder:text-[#c99aaa] focus:border-[#be185d] focus:ring-[#f0849f]/35", unit: "text-[#3a1022]", button: "bg-[#be185d]", note: "text-[#6b2a44]" },
} as const;
export type SlimTone = keyof typeof TONES;

/**
 * The typed answer beside a Levels 4-6 hands-on scene: one slim box per unit ("[ ] cm",
 * "[ ] hour [ ] min"; a time is one "19:45" box) and a Check button, in the realm's colours. It stays
 * shut, and says why, until the hands-on step is done. The scene marks the answer; this only collects it.
 */
export function SlimTypedAnswer({
  tone,
  label,
  units,
  ready,
  waitingNote,
  placeholder = "Type it",
  someBlank = false,
  allowSlash = false,
  done = false,
  initialValues,
  onSubmit,
}: {
  tone: SlimTone;
  /** The question the box answers, shown above it and read aloud ("How long is the marker?"). */
  label: string;
  /** The unit after each box ("cm"); "" for none. One box per entry. */
  units: string[];
  ready: boolean;
  waitingNote: string;
  placeholder?: string;
  /** Boxes may be left empty (read as none, e.g. "0 hours") so long as one is filled. */
  someBlank?: boolean;
  /** The box keeps a "/" so a mixed number can be typed ("12 1/2"). */
  allowSlash?: boolean;
  /** The answer is in: the boxes keep what was typed, and neither they nor Check can be used again. */
  done?: boolean;
  /** What the boxes show when the card opens: an answer given earlier, shown again after Back. */
  initialValues?: readonly string[];
  onSubmit: (typed: string[]) => void;
}) {
  const [values, setValues] = useState<string[]>(() => units.map((_, index) => initialValues?.[index] ?? ""));
  const filled = someBlank ? values.some((value) => value.trim()) : values.every((value) => value.trim());
  const open = ready && !done;
  const submit = () => {
    if (open && filled) onSubmit(values.map((value) => value.trim()));
  };
  const t = TONES[tone];
  // An area box keeps a typed "²" and has room for "17 1/2 square cm"; every other box is as before.
  const squareUnit = units.some(isSquareUnit);
  // Level 6 labels keep their case: capitals would turn "mL" into "ML" (megalitres) and "t" into "T".
  const labelCase = useLessonLevel() === 6 ? "tracking-[0.04em]" : "uppercase tracking-[0.12em]";
  return (
    <div className={`flex flex-col gap-2 ${t.card} px-4 py-3 shadow-sm transition-opacity ${ready ? "" : "opacity-60"}`} data-typed-answer={done ? "done" : ready ? "ready" : "waiting"}>
      <div className="flex items-start gap-2">
        <span className={`flex-1 text-[13px] font-black ${labelCase} ${t.label}`}>{label}</span>
        <ReadAloudBtn text={label} size="sm" className="shrink-0" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {units.map((unit, index) => (
          <span key={index} className="flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              aria-label={unit ? `${label} (${unit})` : label}
              placeholder={placeholder}
              value={values[index]}
              disabled={!open}
              maxLength={squareUnit ? 20 : 12}
              onChange={(event) => {
                const next = typedBoxText(event.target.value, { allowSlash, squareUnit });
                setValues((current) => current.map((value, i) => (i === index ? next : value)));
              }}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); submit(); } }}
              className={`h-[52px] ${units.length > 1 ? "w-[84px]" : "w-[150px]"} rounded-[12px] border-2 px-3 text-center text-[24px] font-black tabular-nums outline-none placeholder:text-[15px] placeholder:font-bold focus:ring-4 disabled:border-dashed ${t.box}`}
            />
            {unit ? <span className={`text-[20px] font-black ${t.unit}`}>{unit}</span> : null}
          </span>
        ))}
      </div>
      <button
        type="button"
        onClick={submit}
        disabled={!open || !filled}
        className={`min-h-[48px] rounded-[12px] px-5 text-[18px] font-black text-white shadow-sm transition active:scale-[0.98] disabled:opacity-45 ${t.button}`}
      >
        Check
      </button>
      {!ready && !done && waitingNote ? <p className={`m-0 text-[14px] font-bold leading-snug ${t.note}`}>{waitingNote}</p> : null}
    </div>
  );
}
