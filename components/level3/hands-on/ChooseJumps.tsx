"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragSecondaryButton } from "@/components/drag/DragTaskKit";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import ResponseRow from "@/components/level3/hands-on/ResponseRow";
import { JUMP_SIZES, jumpLine, type JumpMode, type Level3HandsOn } from "@/lib/level3-hands-on";
import { speak } from "@/lib/speak";

const LINE = "jump-line";
/** Jumps back after rounding up (compensation): never more than the 5 a part is rounded by. */
const BACK_SIZES = [1, 2, 3, 4, 5] as const;

/** "20 − 1", "3 + 30": the jumps as a number sentence. */
const signedSum = (jumps: number[]) => jumps.map((size, index) => (index === 0 ? String(size) : `${size < 0 ? "−" : "+"} ${Math.abs(size)}`)).join(" ");
type Plan = Extract<Level3HandsOn, { kind: "jumps" }>;

/**
 * Choose your jumps (Level 3 Weeks 3-4): the child picks the jumps. In Week 4 Lesson 1 they first
 * decide to count back or count up (the lesson's real question); then they drag jumps of their own
 * choosing (+3 to the next ten, then +30 ...) onto an open number line, or tap a jump to make it.
 * Each landing is labelled and said aloud, and the jumps add up beside the line. Jumping on or back,
 * the last landing is the answer, so it shows "?" and is not said: the child works out the last jump.
 * (Counting up, the end is the target and the jumps add up to the answer.) A jump that would go too
 * far is refused with how many are left. In Week 3 Lesson 3 (compensation) the child may
 * instead round the part up to a friendly ten (+20 for 19) and then jump back the extra (−1).
 * The answer is then typed or chosen as the lesson has always asked; the question and its answer
 * are unchanged.
 */
export default function ChooseJumps({ plan, onCorrect, onWrong }: {
  plan: Plan;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [mode, setMode] = useState<JumpMode | null>(plan.decide ? null : plan.mode);
  /** Each jump made, signed: a jump back after rounding up is negative. */
  const [jumps, setJumps] = useState<number[]>([]);
  const [refusal, setRefusal] = useState("");

  const line = mode ? jumpLine(mode, plan.total, plan.part) : null;
  const jumped = jumps.reduce((sum, size) => sum + size, 0);
  const left = line ? line.goal - jumped : 0;
  const ready = line !== null && left === 0;
  const sign = line?.direction === -1 ? "−" : "+";
  // Jumping on or back, the end is the answer; counting up, it is the target and the jumps are the answer.
  const endIsAnswer = mode !== "up";

  function choose(next: JumpMode) {
    setMode(next);
    setJumps([]);
    setRefusal("");
  }

  function jump(size: number) {
    if (!line || ready) return;
    const isRoundUp = size === plan.roundUp && left > 0 && size - left <= 9;
    // Counting up, the gap is the answer, so no note says how much is left; jumping on or back,
    // the end is the answer, so no note names it.
    if (size > 0 && size > left && !isRoundUp) {
      setRefusal(left < 0 ? `You went too far. Jump back ${-left}.` : mode === "up" ? `Too far: that jumps past ${line.end}. Try a smaller jump.` : `Too far: only ${left} more to jump.`);
      return;
    }
    if (size < 0 && (left >= 0 || -size > -left)) {
      setRefusal(left >= 0 ? "Jump back only after you round up too far." : `Too far back: jump back ${-left}.`);
      return;
    }
    setRefusal("");
    const landing = line.start + line.direction * (jumped + size);
    setJumps([...jumps, size]);
    if (!(endIsAnswer && landing === line.end)) void speak(String(landing));
  }

  const decideNote = plan.decide && mode
    ? `${mode === plan.decide.quicker ? "Good choice." : "That works too."} ${plan.decide.reason}`
    : "";

  return (
    <div className="flex flex-col gap-3">
      {plan.decide ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">1 · Decide</span>
          {(["back", "up"] as const).map((option) => (
            <button
              key={option}
              type="button"
              data-decide={option}
              aria-pressed={mode === option}
              onClick={() => choose(option)}
              className={`min-h-[56px] rounded-xl border-2 border-b-[5px] px-6 font-[family-name:var(--font-display)] text-[22px] font-black ${mode === option ? "border-[#0f766e] bg-[#0f766e] text-white" : "border-[#0f766e] bg-white text-[#134e4a]"}`}
            >
              Count {option}
            </button>
          ))}
          {decideNote ? (
            <span className="flex min-w-[240px] flex-1 items-center gap-2 rounded-xl bg-[#f0fbf8] px-3 py-2 text-[17px] font-bold text-[#134e4a]">
              <span className="flex-1">{decideNote}</span>
              <ReadAloudBtn text={decideNote} />
            </span>
          ) : <span className="text-[17px] font-bold text-[#3f5f59]">Which way is quicker?</span>}
        </div>
      ) : null}

      {line ? <JumpTrack start={line.start} end={line.end} direction={line.direction} jumps={jumps} showEnd={!endIsAnswer} /> : (
        <div className="grid h-[150px] place-items-center rounded-xl border-2 border-dashed border-[#9fd9cf] bg-[#f8fdfc] text-[18px] font-bold text-[#3f5f59]">
          Decide first, then the number line opens.
        </div>
      )}

      {line ? (
        <div className="flex flex-col gap-2 rounded-xl bg-[#f0fbf8] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-[86px] text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">{plan.decide ? "2 · Jump" : "Jump"}</span>
            {[...JUMP_SIZES, ...(plan.roundUp && !JUMP_SIZES.includes(plan.roundUp as (typeof JUMP_SIZES)[number]) ? [plan.roundUp] : [])].map((size) => (
              <DragPiece
                key={size}
                label={`A jump of ${sign}${size}. Drag it onto the line, or tap to jump`}
                accepts={(target) => target === LINE}
                disabled={ready}
                onPlace={() => jump(size)}
                className={`grid h-[50px] place-items-center rounded-xl border-2 border-b-[5px] font-[family-name:var(--font-display)] text-[20px] font-black disabled:opacity-40 ${size >= 10 ? "w-[64px] border-[#0f766e] bg-[#14b8a6] text-white" : "w-[52px] border-[#99f6e4] bg-white text-[#134e4a]"}`}
              >
                {sign}{size}
              </DragPiece>
            ))}
          </div>
          {plan.roundUp ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-[86px] text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#c2410c]">Back</span>
              {BACK_SIZES.map((size) => (
                <DragPiece
                  key={size}
                  label={`A jump back of ${size}. Drag it onto the line, or tap to jump back`}
                  accepts={(target) => target === LINE}
                  disabled={ready || left >= 0}
                  onPlace={() => jump(-size)}
                  className="grid h-[50px] w-[52px] place-items-center rounded-xl border-2 border-b-[5px] border-[#fdba74] bg-white font-[family-name:var(--font-display)] text-[20px] font-black text-[#c2410c] disabled:opacity-40"
                >
                  −{size}
                </DragPiece>
              ))}
              <span className="text-[16px] font-bold text-[#3f5f59]">Rounded up past {line.end}? Jump back the extra.</span>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <span aria-live="polite" className="min-w-0 flex-1 font-[family-name:var(--font-display)] text-[22px] font-black text-[#0f2f2a]">
              {/* Counting up, the jumps add up to the answer, so the child adds them; the card never does. */}
              {jumps.length ? `${line.direction === -1 ? "Jumped back" : "Jumps"}: ${signedSum(jumps)}${mode === "up" ? "" : ` = ${jumped}`}` : "No jumps yet"}
              <span className={`ml-2 font-sans text-[17px] font-bold ${refusal ? "text-[#c2410c]" : "text-[#3f5f59]"}`}>
                {refusal || (ready ? (mode === "up" ? `· You reached ${line.end}. Add up your jumps.` : "· Your jumps are done.") : left < 0 ? `· ${-left} too far: jump back` : mode === "up" ? `· Keep jumping to reach ${line.end}` : `· ${left} more to jump`)}
              </span>
            </span>
            <DragSecondaryButton onClick={() => { setJumps(jumps.slice(0, -1)); setRefusal(""); }} disabled={!jumps.length}>Take back</DragSecondaryButton>
          </div>
        </div>
      ) : null}

      <ResponseRow
        response={plan.response}
        label={`${plan.total} ${plan.mode === "add" ? "+" : "−"} ${plan.part} =`}
        ready={ready}
        waitingNote={line ? "The answer opens when your jumps are done." : "Decide first, then jump."}
        onCorrect={onCorrect}
        onWrong={onWrong}
      />
    </div>
  );
}

/**
 * The open number line with every jump drawn as an arc, its size above and its landing below. When the end
 * is not shown (it is the answer), a landing on it reads "?".
 */
function JumpTrack({ start, end, direction, jumps, showEnd }: { start: number; end: number; direction: 1 | -1; jumps: number[]; showEnd: boolean }) {
  const path = jumps.reduce((landed, size) => [...landed, landed[landed.length - 1]! + direction * size], [start]);
  // A rounded-up jump can pass the end, so the line stretches to every landing.
  const lo = Math.min(start, end, ...path);
  const span = Math.max(1, Math.max(start, end, ...path) - lo);
  const x = (value: number) => 4 + ((value - lo) / span) * 92;
  // Landings closer than this share the line in two staggered rows so their numbers never overlap.
  const labelRow = path.reduce<number[]>((rows, value, index) => {
    const close = index > 0 && Math.abs(x(value) - x(path[index - 1]!)) < 7;
    return [...rows, close ? 1 - rows[index - 1]! : 0];
  }, []);
  return (
    <div data-drop-target={LINE} data-jump-line className="relative h-[200px] rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300">
      <div className="absolute left-3 top-2 flex flex-wrap gap-2">
        <span className="rounded-full bg-[#0f766e] px-3 py-1 text-[15px] font-extrabold text-white">Start at {start}</span>
        {showEnd ? <span className="rounded-full bg-[#fff7ed] px-3 py-1 text-[15px] font-extrabold text-[#c2410c]">Land on {end}</span> : null}
      </div>
      <svg aria-hidden className="absolute inset-x-0 top-0 h-[150px] w-full overflow-visible" viewBox="0 0 100 150" preserveAspectRatio="none">
        {path.slice(1).map((to, index) => {
          const from = path[index]!;
          const rise = Math.min(90, 34 + Math.abs(x(to) - x(from)) * 1.6);
          return <path key={index} d={`M${x(from)} 128 Q${(x(from) + x(to)) / 2} ${128 - rise} ${x(to)} 128`} fill="none" stroke={Math.abs(jumps[index]!) >= 10 ? "#0f9f8f" : "#f97316"} strokeWidth="3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
        })}
      </svg>
      {path.slice(1).map((to, index) => {
        const from = path[index]!;
        const rise = Math.min(90, 34 + Math.abs(x(to) - x(from)) * 1.6);
        return (
          <span key={`size-${index}`} className={`absolute -translate-x-1/2 -translate-y-full rounded-full px-2 font-[family-name:var(--font-display)] text-[15px] font-black text-white ${Math.abs(jumps[index]!) >= 10 ? "bg-[#0f9f8f]" : "bg-[#f97316]"}`} style={{ left: `${(x(from) + x(to)) / 2}%`, top: 128 - rise / 2 - 4 }}>
            {direction * jumps[index]! > 0 ? "+" : "−"}{Math.abs(jumps[index]!)}
          </span>
        );
      })}
      <div className="absolute inset-x-[2%] top-[126px] h-[5px] rounded-full bg-[#134e4a]" />
      {showEnd && path[path.length - 1] !== end ? (
        <div className="absolute top-[116px] flex -translate-x-1/2 flex-col items-center" style={{ left: `${x(end)}%` }}>
          <span className="h-[24px] w-[4px] rounded-full bg-[#c2410c]" />
          <span className="font-[family-name:var(--font-display)] text-[20px] font-black text-[#c2410c]">{end}</span>
        </div>
      ) : null}
      {path.map((value, index) => (
        <div key={`land-${index}`} className="absolute flex -translate-x-1/2 flex-col items-center" style={{ left: `${x(value)}%`, top: 118 }}>
          <span className={`h-[20px] w-[20px] rounded-full border-[3px] border-[#0f766e] ${index === 0 ? "bg-white" : "bg-[#ccfbf1]"}`} />
          <span className="font-[family-name:var(--font-display)] text-[19px] font-black leading-none text-[#134e4a]" style={{ marginTop: labelRow[index] ? 26 : 4 }}>{!showEnd && index > 0 && value === end ? "?" : value}</span>
        </div>
      ))}
    </div>
  );
}
