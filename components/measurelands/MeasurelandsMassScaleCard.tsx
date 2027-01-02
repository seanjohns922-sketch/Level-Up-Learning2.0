"use client";

import { useState } from "react";
import { useKeptQuizWork, useQuizPicks } from "@/lib/quiz-picks";
import { savedOrder } from "@/lib/sort-placement";
import { MEASURELANDS_HANDS_ON_LEVEL } from "@/lib/measurelands-level3-hands-on";
import { useLessonLevel } from "@/lib/level1-look";
import { OrderPiece, OrderPodium } from "@/components/drag/OrderPodium";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { orderSoFarWords } from "@/lib/practice-task-answer";
import { MeasurelandsScale } from "@/components/measurelands/MeasurelandsScale";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import DragPiece from "@/components/drag/DragPiece";
import { MEASURELANDS_L4_HANDS_ON_LEVEL, readingOf, weighTypedTask } from "@/lib/measurelands-level4-6-hands-on";
import { typedQuantityMatches, typedQuantityWords } from "@/lib/typed-answers";
import { massScaleConfig, massScaleDisplay, readsToMinorMarks } from "@/lib/measuring-scales";
import { MeasureTypedNumber } from "@/components/measurelands/MeasureTypedNumber";
import { OrderUndo } from "@/components/drag/OrderUndo";

type MassScaleTask = Extract<PracticeTask, { kind: "massScale" }>;
type MassItem = NonNullable<MassScaleTask["object"]>;

function massLabel(item: Pick<MassItem, "mass" | "unit">) {
  return `${item.mass} ${item.unit}`;
}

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
          background:
            "linear-gradient(145deg, rgba(255,248,232,0.98) 0%, rgba(250,243,228,0.98) 52%, rgba(244,232,205,0.96) 100%)",
        }}
      >
        <div
          className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em]"
          style={{ background: "rgba(91,33,182,0.08)", border: "1px solid rgba(167,139,250,0.34)", color: "#5b21b6" }}
        >
          {badge}
        </div>
        <div className="flex items-start gap-3">
          <div className="measurelands-prompt-text flex-1 text-2xl font-black leading-tight text-[#2c1c07] sm:text-3xl">
            {prompt}
          </div>
          <ReadAloudBtn text={speakText ?? prompt} size="md" className="shrink-0" />
        </div>
      </div>
      {children}
    </div>
  );
}

function ObjectBadge({ item, showMass = false }: { item: MassItem; showMass?: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[26px] border border-[rgba(214,184,108,0.48)] bg-white px-4 py-3 shadow-sm">
      <div className="grid h-24 w-24 place-items-center rounded-[24px] border-2 border-[rgba(214,184,108,0.42)] bg-[#fff7df] text-5xl shadow-sm">
        {item.emoji}
      </div>
      <div className="mt-2 text-center text-lg font-black text-[#2c1c07]">{item.label}</div>
      {showMass ? <div className="text-sm font-black uppercase tracking-[0.12em] text-[#7c4a12]">{massLabel(item)}</div> : null}
    </div>
  );
}

function ScaleView({
  item,
  size = 230,
  precision,
  display,
  empty = false,
  weighing = false,
  dialMass,
  frame,
  dial,
}: {
  item: MassItem;
  size?: number;
  /** Level 4 W2: the task's own dial (20 g, 0.25 kg marks); otherwise the precision default. */
  dial?: { max: number; majorStep: number; minorStep: number };
  precision?: boolean;
  display?: "dial" | "digital";
  /** Choose the dial for this mass instead of the item's own, so scales side by side share one dial. */
  dialMass?: number;
  /** Nothing on the pan yet: the needle rests on 0 and swings to the reading once the object goes on. */
  empty?: boolean;
  /** A Level 4 weighing: the needle swings to the reading. */
  weighing?: boolean;
  frame?: "whole" | "face";
}) {
  const config = dial ?? massScaleConfig(item.unit, dialMass ?? item.mass, precision);
  // The 0-20 kg dial is read to its 1 kg marks (17, 18 or 19 kg): bigger, with clear minor marks.
  const readToTheKilogram = readsToMinorMarks(item.unit, config.max, precision);
  // Level 4 reads the analog dial by default (the interpreting skill); a digital
  // readout is used only as an explicit cross-check.
  const resolvedDisplay = massScaleDisplay(item.unit, precision, display);
  return (
    <MeasurelandsScale
      value={empty ? 0 : item.mass}
      unit={item.unit}
      max={config.max}
      majorStep={config.majorStep}
      minorStep={config.minorStep}
      display={resolvedDisplay}
      object={empty ? undefined : { label: item.label, emoji: item.emoji }}
      size={readToTheKilogram ? Math.max(size, 240) : size}
      swing={weighing}
      clearMinorTicks={readToTheKilogram}
      frame={frame}
    />
  );
}

function ChoiceGrid({
  options,
  correct,
  onCorrect,
  onWrong,
}: {
  options: string[];
  correct?: string;
  onCorrect: () => void;
  onWrong: (answer?: string) => void;
}) {
  const [wrong, setWrong] = useState<string | null>(null);
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {options.map((option) => {
        const isWrong = wrong === option;
        return (
          <button
            key={option}
            type="button"
            onClick={() => {
              if (option === correct) onCorrect();
              else {
                setWrong(option);
                onWrong(option);
                window.setTimeout(() => setWrong(null), 650);
              }
            }}
            className={`relative min-h-[78px] rounded-[24px] border-2 px-4 py-3 text-xl font-black text-[#2c1c07] shadow-sm transition ${
              isWrong ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.58)] bg-white hover:-translate-y-0.5"
            }`}
          >
            <span>{option}</span>
            <OptionReadAloudButton text={option} className="absolute right-2 top-2" />
          </button>
        );
      })}
    </div>
  );
}

const digitKey = "rounded-[18px] border-2 border-[rgba(214,184,108,0.58)] bg-[#fff7df] text-2xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5";
const wordKey = "rounded-[18px] border-2 border-[rgba(214,184,108,0.58)] bg-white text-sm font-black uppercase tracking-[0.08em] text-[#7c4a12] shadow-sm transition hover:-translate-y-0.5";

function DifferenceNumberPad({
  task,
  onCorrect,
  onWrong,
}: {
  task: MassScaleTask;
  onCorrect: () => void;
  onWrong: (answer?: string) => void;
}) {
  const [typed, setTyped] = useState("");
  const [status, setStatus] = useState<"idle" | "wrong">("idle");
  const unit = task.answerUnit ?? task.items?.[0]?.unit ?? "kg";
  // Half-kilogram readings (3.5 kg − 1 kg) need a decimal point; whole-number pairs keep the plain pad.
  const decimal = [...(task.items ?? []).map((item) => item.mass), task.answerValue ?? 0].some((n) => !Number.isInteger(n));
  // Level 4 tightens the pad so Next Question, shown under it after a right answer, fits a 1180x820 screen.
  const compact = useLessonLevel() === MEASURELANDS_L4_HANDS_ON_LEVEL;
  const gap = compact ? "mb-2" : "mb-3";
  const digitClass = `${digitKey} ${compact ? "py-1.5" : "py-3"}`;
  const wordClass = `${wordKey} ${compact ? "py-1.5" : "py-3"}`;

  const addDigit = (digit: string) => {
    setStatus("idle");
    setTyped((current) => {
      if (digit === ".") return current.includes(".") || current.length >= 3 ? current : `${current || "0"}.`;
      if (current === "0") return digit;
      if (current.length >= 3) return current;
      return `${current}${digit}`;
    });
  };

  const clear = () => {
    setStatus("idle");
    setTyped("");
  };

  const backspace = () => {
    setStatus("idle");
    setTyped((current) => current.slice(0, -1));
  };

  const check = () => {
    if (!typed) return;
    if (Number(typed) === task.answerValue) {
      onCorrect();
      return;
    }
    setStatus("wrong");
    onWrong(typedQuantityWords(typed, unit));
  };

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid gap-3 sm:grid-cols-2">
        {task.items?.map((item) => (
          <ObjectBadge key={item.label} item={item} showMass />
        ))}
      </div>

      <div className={`rounded-[28px] border-2 border-[rgba(214,184,108,0.52)] bg-white ${compact ? "p-3" : "p-4"} shadow-sm`}>
        <div className={`${gap} text-center text-xs font-black uppercase tracking-[0.18em] text-[#7c4a12]`}>
          Type the difference
        </div>
        <div
          className={`${gap} flex items-center justify-center gap-3 rounded-[24px] border-2 px-4 ${compact ? "py-2" : "py-3"} ${
            status === "wrong"
              ? "border-[#C0564E] bg-[#FCE0E0]"
              : "border-[rgba(214,184,108,0.58)] bg-[#fffaf0]"
          }`}
        >
          <div className="min-w-[90px] text-center text-4xl font-black tabular-nums text-[#2c1c07]">
            {typed || "?"}
          </div>
          <div className="text-2xl font-black uppercase tracking-[0.12em] text-[#7c4a12]">{unit}</div>
        </div>
        {status === "wrong" ? (
          <div className={`${gap} text-center text-sm font-black text-[#9f3128]`}>Try the subtraction again.</div>
        ) : (
          <div className={`${gap} text-center text-sm font-bold text-[#6b4d23]`}>Subtract the smaller mass from the larger mass.</div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => addDigit(digit)}
              className={digitClass}
            >
              {digit}
            </button>
          ))}
          {decimal ? (
            <button type="button" onClick={() => addDigit(".")} aria-label="Decimal point" className={digitClass}>
              .
            </button>
          ) : (
            <button type="button" onClick={clear} className={wordClass}>
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => addDigit("0")}
            className={digitClass}
          >
            0
          </button>
          <button
            type="button"
            onClick={backspace}
            className={wordClass}
          >
            Delete
          </button>
        </div>
        <div className={`${compact ? "mt-2" : "mt-3"} grid gap-2 ${decimal ? "grid-cols-3" : ""}`}>
          {decimal ? (
            <button type="button" onClick={clear} className={wordClass}>
              Clear
            </button>
          ) : null}
          <button
            type="button"
            onClick={check}
            disabled={!typed}
            className={`w-full rounded-[20px] border-2 border-[#b4781e] bg-[#fff7df] px-4 ${compact ? "py-2" : "py-3"} text-lg font-black uppercase tracking-[0.12em] text-[#7c4a12] shadow-sm transition enabled:hover:-translate-y-0.5 disabled:opacity-45 ${decimal ? "col-span-2" : ""}`}
          >
            Check
          </button>
        </div>
      </div>
    </div>
  );
}

function IntroScene({ task, onCorrect }: { task: MassScaleTask; onCorrect: () => void }) {
  return (
    <Shell badge={task.badgeLabel ?? "Mass Works"} prompt={task.prompt} speakText={task.speakText}>
      <div className="grid gap-4 lg:grid-cols-3">
        {[
          { label: "kitchen scale", emoji: "🍎", mass: 250, unit: "g" as const },
          { label: "bag scale", emoji: "🎒", mass: 5, unit: "kg" as const },
          { label: "luggage scale", emoji: "🧳", mass: 12, unit: "kg" as const },
        ].map((item) => (
          <div key={item.label} className="rounded-[28px] border border-[rgba(214,184,108,0.45)] bg-white p-4 shadow-sm">
            <ScaleView item={item} size={210} precision={task.precision} display={task.scaleType} />
            <div className="mt-1 text-center text-lg font-black text-[#2c1c07]">{item.label}</div>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onCorrect}
        className="w-full rounded-[24px] border-2 border-[#b4781e] bg-[#fff7df] px-5 py-4 text-xl font-black uppercase tracking-[0.12em] text-[#7c4a12] shadow-sm transition hover:-translate-y-0.5"
      >
        Start
      </button>
    </Shell>
  );
}

/* ── Level 4: weigh it, then type the reading ──
 * The scale starts empty. The child puts the object on the pan (drag it, tap it, or Enter), the needle
 * swings to its mass, and the child types the reading off the dial. Typed "150", "150 g" and
 * "150 grams" are all the reading the choices marked as right; anything else is wrong.
 * ───────────────────────────────────────────────────────────────────────────*/
function TypedWeighScene({ task, onCorrect, onWrong }: { task: MassScaleTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const [onPan, setOnPan] = useState(false);
  if (!weighTypedTask(task)) return null;
  const item = task.object;
  const reading = readingOf(task.correctOption)!;
  const check = ([typed]: string[]) => {
    if (!onPan) return;
    if (typedQuantityMatches(typed ?? "", reading.value, reading.unit)) onCorrect();
    else onWrong(typedQuantityWords(typed ?? "", reading.unit));
  };
  return (
    <Shell badge={task.badgeLabel ?? "Read the Scale"} prompt={task.prompt} speakText={task.speakText}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-center">
        <div className="grid items-center gap-3 rounded-[28px] border border-[rgba(214,184,108,0.45)] bg-white p-4 shadow-sm sm:grid-cols-[150px_minmax(0,1fr)]">
          <div className="flex flex-col items-center gap-2">
            {onPan ? (
              <p className="m-0 text-center text-[14px] font-bold text-[#7a5d33]">On the scale. Read where the needle stops.</p>
            ) : (
              <DragPiece label={`Put the ${item.label} on the scale`} onPlace={() => setOnPan(true)} className="cursor-grab touch-none rounded-[22px] outline-none focus-visible:ring-4 focus-visible:ring-[rgba(214,184,108,0.55)]">
                <div className="grid h-24 w-24 place-items-center rounded-[22px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fff7df] text-5xl shadow-sm">{item.emoji}</div>
                <div className="mt-1 text-center text-[15px] font-black text-[#2c1c07]">{item.label}</div>
              </DragPiece>
            )}
          </div>
          <div data-drop-target="scale-pan" className="rounded-[22px] data-[drag-over]:bg-[rgba(214,184,108,0.18)]">
            <ScaleView item={item} precision={task.precision} dial={task.dial} display={task.scaleType} empty={!onPan} weighing size={270} />
          </div>
        </div>
        <div className="flex flex-col gap-3">
          {task.statement ? (
            <div className="rounded-[18px] border border-[rgba(192,86,78,0.28)] bg-[rgba(252,224,224,0.5)] px-4 py-2 text-center text-lg font-black text-[#7c2d12]">{task.statement}</div>
          ) : null}
          <SlimTypedAnswer
            tone="measure"
            label={task.statement ? "What does the scale really read?" : `How much does the ${item.label} weigh?`}
            units={[reading.unit]}
            ready={onPan}
            waitingNote={`Drag the ${item.label} onto the scale first.`}
            onSubmit={check}
          />
        </div>
      </div>
    </Shell>
  );
}

/* ── Level 3: read the dial, then type the reading ──
 * The needle often sits between two numbers, so the child counts on along the marks. "350", "350 g"
 * and "350 grams" are all right; a wrong reading is reported with its unit ("300 g").
 * ───────────────────────────────────────────────────────────────────────────*/
function TypedReadScene({ task, onCorrect, onWrong }: { task: MassScaleTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const item = task.object;
  if (!item) return null;
  const check = ([typed]: string[]) => {
    if (typedQuantityMatches(typed ?? "", item.mass, item.unit)) onCorrect();
    else onWrong(typedQuantityWords(typed ?? "", item.unit));
  };
  return (
    <Shell badge={task.badgeLabel ?? "Read the Scale"} prompt={task.prompt} speakText={task.speakText}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-center">
        <div className="rounded-[28px] border border-[rgba(214,184,108,0.45)] bg-white p-3 shadow-sm">
          <ScaleView item={item} display={task.scaleType} dialMass={task.dialMass} size={260} />
        </div>
        <SlimTypedAnswer tone="measure" label={`How much does the ${item.label} weigh?`} units={[item.unit]} ready waitingNote="" onSubmit={check} />
      </div>
    </Shell>
  );
}

function ReadScene({ task, onCorrect, onWrong }: { task: MassScaleTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const level = useLessonLevel();
  const typed = level === MEASURELANDS_L4_HANDS_ON_LEVEL && weighTypedTask(task);
  const item = task.object;
  if (typed) return <TypedWeighScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (level === MEASURELANDS_HANDS_ON_LEVEL) return <TypedReadScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (!item) return null;
  return (
    <Shell badge={task.badgeLabel ?? "Read the Scale"} prompt={task.prompt} speakText={task.speakText}>
      <div className="rounded-[28px] border border-[rgba(214,184,108,0.45)] bg-white p-4 shadow-sm">
        <ScaleView item={item} precision={task.precision} dial={task.dial} display={task.scaleType} />
      </div>
      {task.statement ? (
        <div className="rounded-[18px] border border-[rgba(192,86,78,0.28)] bg-[rgba(252,224,224,0.5)] px-4 py-2 text-center text-lg font-black text-[#7c2d12]">
          {task.statement}
        </div>
      ) : null}
      <ChoiceGrid options={task.options ?? []} correct={task.correctOption} onCorrect={onCorrect} onWrong={onWrong} />
    </Shell>
  );
}

function MatchScene({ task, onCorrect, onWrong }: { task: MassScaleTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const item = task.object;
  const scales = task.scales ?? [];
  const [wrong, setWrong] = useState<string | null>(null);
  if (!item) return null;
  // Level 3 reads three dials side by side: each is framed to its face with big numbers, and the object
  // sits once beside them, so all three scales and their letters fit an iPad screen without scrolling.
  // Level 4 (precision) names the object and mass in the prompt, so its room goes to whole scales with
  // dials big enough to read.
  const faces = !task.precision;
  const scaleButtons = (
    <div className="grid gap-3 sm:grid-cols-3">
      {scales.map((scale, index) => {
        const candidate = { label: item.label, emoji: item.emoji, mass: scale.mass, unit: scale.unit };
        // Named by letter: printing each reading would answer the question for the child.
        const label = `Scale ${String.fromCharCode(65 + index)}`;
        return (
          <button
            key={scale.id}
            type="button"
            onClick={() => {
              if (scale.id === task.correctOptionId) onCorrect();
              else {
                setWrong(scale.id);
                onWrong(`${label} (${massLabel(candidate)})`);
                window.setTimeout(() => setWrong(null), 650);
              }
            }}
            className={`relative rounded-[24px] border-2 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 ${
              wrong === scale.id ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.58)]"
            }`}
          >
            {/* Every scale uses the object's dial: a 10 kg candidate on its own 0-10 dial would sit on top of 0. */}
            <ScaleView
              item={candidate}
              size={260}
              precision={task.precision}
              dial={task.dial}
              display={scale.scaleType}
              dialMass={task.dialMass ?? item.mass}
              frame={faces ? "face" : "whole"}
            />
            <div className="text-center text-lg font-black text-[#2c1c07]">{label}</div>
            <OptionReadAloudButton text={label} className="absolute right-2 top-2" />
          </button>
        );
      })}
    </div>
  );
  return (
    <Shell badge={task.badgeLabel ?? "Match the Scale"} prompt={task.prompt} speakText={task.speakText}>
      {faces ? (
        <div className="grid items-center gap-3 lg:grid-cols-[150px_minmax(0,1fr)]">
          <ObjectBadge item={item} showMass />
          {scaleButtons}
        </div>
      ) : (
        scaleButtons
      )}
    </Shell>
  );
}

/** Level 4 W2: "What is each small mark worth?" on the dial with the object on it, typed with its unit. */
function MarkWorthScene({ task, onCorrect, onWrong }: { task: MassScaleTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const item = task.object;
  if (!item || typeof task.answerValue !== "number") return null;
  return (
    <Shell badge={task.badgeLabel ?? "What Is Each Mark Worth?"} prompt={task.prompt} speakText={task.speakText}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-center">
        <div className="rounded-[28px] border border-[rgba(214,184,108,0.45)] bg-white p-4 shadow-sm">
          <ScaleView item={item} precision={task.precision} dial={task.dial} display="dial" size={270} />
        </div>
        <MeasureTypedNumber label="Each small mark is worth" unit={task.answerUnit ?? item.unit} answer={task.answerValue} onCorrect={() => onCorrect()} onWrong={onWrong} />
      </div>
    </Shell>
  );
}

function MultiObjectScene({ task, onCorrect, onWrong }: { task: MassScaleTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  if (task.scene === "order") return <OrderScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "difference" && typeof task.answerValue === "number") {
    return (
      <Shell badge={task.badgeLabel ?? "How Much Heavier?"} prompt={task.prompt} speakText={task.speakText}>
        <DifferenceNumberPad task={task} onCorrect={onCorrect} onWrong={onWrong} />
      </Shell>
    );
  }
  return (
    <Shell badge={task.badgeLabel ?? "Compare Mass"} prompt={task.prompt} speakText={task.speakText}>
      {task.items?.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {task.items.map((item) => (
            <ObjectBadge key={item.label} item={item} showMass />
          ))}
        </div>
      ) : task.object ? (
        <ObjectBadge item={task.object} />
      ) : null}
      {task.statement ? (
        <div className="rounded-[24px] border-2 border-[rgba(251,146,60,0.34)] bg-[#fff7ed] px-4 py-4 text-center text-xl font-black text-[#7c2d12] shadow-sm">
          {task.statement}
        </div>
      ) : null}
      <ChoiceGrid options={task.options ?? []} correct={task.correctOption} onCorrect={onCorrect} onWrong={onWrong} />
    </Shell>
  );
}

function OrderScene({ task, onCorrect, onWrong }: { task: MassScaleTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const items = task.items ?? [];
  const ordered = task.orderedLabels ?? [];
  const [position, setPosition] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null);
  // A weekly quiz takes the whole order as one answer: every tap is placed (none is marked wrong), and
  // the last one records it.
  const quiz = useQuizPicks();
  // Kept by the quiz, so a half-built order is still there after Back or Next (LATER-090).
  const [quizOrder, setQuizOrder] = useKeptQuizWork(quiz, savedOrder, []);
  const placed = quiz ? quizOrder : ordered.slice(0, position);
  const remaining = items.filter((item) => !placed.includes(item.label));
  const podium = useLessonLevel() === MEASURELANDS_HANDS_ON_LEVEL;
  const pick = (label: string) => {
    if (quiz) {
      if (placed.includes(label) || placed.length >= ordered.length) return;
      const next = [...placed, label];
      setQuizOrder(next);
      if (next.length === ordered.length) {
        if (next.every((value, index) => value === ordered[index])) onCorrect();
        else onWrong(next.join(", "));
      }
      return;
    }
    if (label === ordered[position]) {
      const next = position + 1;
      setPosition(next);
      if (next === ordered.length) onCorrect();
      return;
    }
    setWrong(label);
    onWrong(orderSoFarWords([...placed, label]));
    window.setTimeout(() => setWrong(null), 650);
  };

  return (
    <Shell badge={task.badgeLabel ?? "Order the Masses"} prompt={task.prompt} speakText={task.speakText}>
      {podium ? <OrderPodium count={ordered.length} placed={placed} ends={["Lightest", "Heaviest"]} /> : <div className="rounded-[24px] border border-[rgba(214,184,108,0.45)] bg-white p-3">
        <div className="mb-2 text-center text-xs font-black uppercase tracking-[0.16em] text-[#a98b52]">Lightest to Heaviest</div>
        <div className="flex min-h-[58px] flex-wrap justify-center gap-2">
          {placed.map((label) => (
            <span key={label} className="rounded-full border border-[rgba(15,118,110,0.32)] bg-[rgba(15,118,110,0.1)] px-4 py-2 text-sm font-black text-[#0f766e]">
              {label}
            </span>
          ))}
        </div>
      </div>}
      <div className="grid gap-3 sm:grid-cols-3">
        {remaining.map((item) => {
          const look = `rounded-[26px] border-2 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 ${
            wrong === item.label ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)]"
          }`;
          return podium ? (
            <OrderPiece key={item.label} handsOn label={`Put ${item.label} on the podium`} disabled={false} onPick={() => pick(item.label)} className={look}
              speak={{ text: item.label, className: "right-2 top-2" }}>
              <ObjectBadge item={item} showMass />
            </OrderPiece>
          ) : (
            <button key={item.label} type="button" onClick={() => pick(item.label)} className={look}>
              <ObjectBadge item={item} showMass />
            </button>
          );
        })}
      </div>
      {quiz ? <OrderUndo count={quizOrder.length} locked={quizOrder.length >= ordered.length} onUndo={() => setQuizOrder(quizOrder.slice(0, -1))} /> : null}
    </Shell>
  );
}

export function MeasurelandsMassScaleCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: MassScaleTask;
  onCorrect: () => void;
  onWrong: (answer?: string) => void;
}) {
  if (task.scene === "intro") return <IntroScene task={task} onCorrect={onCorrect} />;
  if (task.scene === "markWorth") return <MarkWorthScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "read") return <ReadScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "match") return <MatchScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  return <MultiObjectScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
}
