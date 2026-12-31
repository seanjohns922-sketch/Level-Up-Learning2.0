"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import type { NumberLineQuestion } from "@/data/activities/year2/lessonEngine";
import { decimalPlaces, fmt, numberLineDisplay, roundTo, type NumberLineDisplay } from "@/lib/number-line-scale";
import ReadAloudBtn from "@/components/ReadAloudBtn";

/**
 * One arrow-key step for the flag: the biggest 1-2-5 step whose half still lands inside the marking
 * tolerance, so every answer can be reached from the keyboard (0 to 100 moves by 1, 0 to 10,000 by 100).
 */
function getKeyboardStep(questionData: NumberLineQuestion, displayConfig: NumberLineDisplay) {
  const unit = displayConfig.snapStep < 1 ? displayConfig.snapStep : 1;
  const most = 2 * getNumberLineTolerance(questionData, displayConfig);
  let step = unit;
  for (let scale = unit; scale <= most; scale *= 10) for (const k of [1, 2, 5]) if (k * scale <= most + 1e-9) step = k * scale;
  return step;
}

function getNumberLineTolerance(
  questionData: NumberLineQuestion,
  displayConfig: NumberLineDisplay
) {
  const step = displayConfig.snapStep;
  const range = displayConfig.max - displayConfig.min || 1;

  if (questionData.mode === "estimate") {
    // Estimation should be forgiving: allow about one full snap interval, with a
    // small range-aware floor so larger lines do not feel pixel-sensitive.
    return Math.max(step, range * 0.015);
  }

  // Exact placement should still reflect the displayed interval structure, but
  // it should not require landing on the exact snapped value. Half a snap is a
  // fair "closest correct region", with a small floor for wider displayed
  // ranges.
  return Math.max(step / 2, range * 0.008);
}

function NumberLineVisual({
  min,
  max,
  majorTicks,
  minorTicks,
  labelTicks,
  fractionDigits,
  placed,
  checked,
  isCorrect,
  expected,
  onClick,
  onDropAt,
  keyStep,
  disabled,
}: {
  min: number;
  max: number;
  majorTicks: number[];
  minorTicks: number[];
  labelTicks: number[];
  fractionDigits: number;
  placed: number | null;
  checked: boolean;
  isCorrect: boolean;
  expected: number;
  onClick: (e: React.MouseEvent<HTMLDivElement>) => void;
  /** With this, a flag is dragged onto the line (or the line tapped); it gets the share of the line where it landed. */
  onDropAt?: (share: number) => void;
  /** Arrow-key step for the flag (keyboard placement); Shift moves ten steps. */
  keyStep?: number;
  disabled?: boolean;
}) {
  const lineRef = useRef<HTMLDivElement>(null);
  const range = max - min || 1;
  // Keyboard: the line is a slider. Arrows move a flag preview, Enter or Space places the flag there.
  const [cursor, setCursor] = useState<number | null>(null);
  const keyboard = Boolean(onDropAt && keyStep && !disabled);
  const digits = Math.max(fractionDigits, decimalPlaces(keyStep ?? 1));
  const moveCursor = (by: number) => setCursor((current) => {
    const from = current ?? placed ?? min;
    return Math.max(min, Math.min(max, roundTo(Math.round((from + by - min) / (keyStep ?? 1)) * (keyStep ?? 1) + min, digits)));
  });
  const onLineKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!keyboard) return;
    const step = (keyStep ?? 1) * (event.shiftKey ? 10 : 1);
    if (event.key === "ArrowRight" || event.key === "ArrowUp") moveCursor(step);
    else if (event.key === "ArrowLeft" || event.key === "ArrowDown") moveCursor(-step);
    else if (event.key === "Home") setCursor(min);
    else if (event.key === "End") setCursor(max);
    else if (event.key === "Enter" || event.key === " ") {
      const value = cursor ?? placed;
      if (value != null) { onDropAt?.((value - min) / range); setCursor(null); }
    } else return;
    event.preventDefault();
  };
  const shown = cursor ?? placed;
  const dropAt = (at?: { x: number; y: number }) => {
    const rect = lineRef.current?.getBoundingClientRect();
    if (at && rect && onDropAt) onDropAt(Math.max(0, Math.min(1, (at.x - rect.left) / rect.width)));
  };
  const flag = (
    <svg aria-hidden width="34" height="48" viewBox="0 0 34 48"><path d="M5 2v44" stroke="#134e4a" strokeWidth="4" strokeLinecap="round" /><path d="M7 4h22l-6 8 6 8H7z" fill="#f97316" stroke="#c2410c" strokeWidth="2" strokeLinejoin="round" /></svg>
  );
  const markerPct = placed !== null ? ((placed - min) / range) * 100 : null;
  const correctPct = checked ? ((expected - min) / range) * 100 : null;

  return (
    <div
      className={[
        "rounded-2xl border border-border bg-muted/20 px-8 py-8 select-none",
        disabled ? "opacity-60" : "",
      ].join(" ")}
    >
      {onDropAt && !disabled && placed === null ? (
        <div className="mb-3 flex items-center justify-center gap-3">
          <DragPiece label="The flag. Drag it onto the number line to place your answer, or press Enter and use the arrow keys" accepts={(target) => target === "number-line"} onPlace={(_, at) => (at ? dropAt(at) : keyboard && lineRef.current?.focus())} className="rounded-xl bg-white px-3 py-1 shadow-sm">
            {flag}
          </DragPiece>
          <span className="text-[17px] font-bold text-[#3f5f59]">Drag the flag onto the line, or tap the line.</span>
        </div>
      ) : null}
      <div
        ref={lineRef}
        data-drop-target={onDropAt && !disabled ? "number-line" : undefined}
        data-number-line
        className={[
          "relative mx-auto max-w-4xl data-[drag-over]:rounded-xl data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 focus-visible:rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300",
          disabled ? "cursor-default" : "cursor-pointer",
        ].join(" ")}
        style={{ height: 84 }}
        onClick={disabled ? undefined : onClick}
        {...(keyboard ? {
          role: "slider", tabIndex: 0, "aria-label": "Number line flag. Arrow keys move it, Enter places it.",
          "aria-valuemin": min, "aria-valuemax": max, "aria-valuenow": shown ?? undefined,
          "aria-valuetext": shown == null ? "No flag yet" : `${fmt(shown, digits)}${cursor != null && cursor !== placed ? ", press Enter to place" : ""}`,
          onKeyDown: onLineKey, onBlur: () => setCursor(null),
        } : {})}
      >
        <div
          className="absolute left-0 right-0 rounded-full"
          style={{ top: 34, height: 2, background: "rgba(31,41,55,0.76)" }}
        />

        {minorTicks.map((tick) => {
          const left = ((tick - min) / range) * 100;
          return (
            <div
              key={`minor-${tick}`}
              className="absolute pointer-events-none"
              style={{ left: `${left}%`, transform: "translateX(-50%)", top: 26 }}
            >
              <div
                className="mx-auto rounded-full"
                style={{ width: 1.5, height: 16, background: "rgba(107,114,128,0.72)" }}
              />
            </div>
          );
        })}

        {majorTicks.map((tick) => {
          const left = ((tick - min) / range) * 100;
          const showLabel = labelTicks.some((value) => Math.abs(value - tick) < 1e-9);
          return (
            <div
              key={`major-${tick}`}
              className="absolute text-center pointer-events-none"
              style={{ left: `${left}%`, transform: "translateX(-50%)", top: 18 }}
            >
              <div
                className="mx-auto rounded-full"
                style={{ width: 2.5, height: 28, background: "rgba(17,24,39,0.95)" }}
              />
              {showLabel ? (
                <div className="mt-1.5 text-sm font-semibold text-foreground whitespace-nowrap">
                  {fmt(tick, fractionDigits)}
                </div>
              ) : null}
            </div>
          );
        })}

        {checked && correctPct !== null && !isCorrect ? (
          <div
            className="absolute flex flex-col items-center pointer-events-none"
            style={{ left: `${correctPct}%`, transform: "translateX(-50%)", top: 22 }}
          >
            <div className="h-3.5 w-3.5 rounded-full border-2 border-primary-foreground bg-primary shadow-md" />
            {/* Under the row of numbers, so it never covers one, and big enough to read when the feedback sheet shrinks the card. */}
            <span className="mt-10 rounded-md bg-white px-1.5 text-lg font-black leading-tight text-primary shadow-sm" data-number-line-answer>
              {fmt(expected, fractionDigits)}
            </span>
          </div>
        ) : null}

        {cursor !== null && cursor !== placed ? (
          <div className="pointer-events-none absolute flex flex-col items-center opacity-60" style={{ left: `${((cursor - min) / range) * 100}%`, transform: "translateX(-7px)", top: -14 }} data-flag-preview>
            {flag}
          </div>
        ) : null}

        {markerPct !== null && onDropAt ? (
          <div className="absolute" style={{ left: `${markerPct}%`, transform: "translateX(-7px)", top: -14 }} onClick={(event) => event.stopPropagation()}>
            {disabled ? flag : (
              <DragPiece label="Your flag. Drag it to move it" accepts={(target) => target === "number-line"} onPlace={(_, at) => dropAt(at)} className="rounded">
                {flag}
              </DragPiece>
            )}
          </div>
        ) : markerPct !== null ? (
          <div
            className="absolute flex flex-col items-center pointer-events-none"
            style={{ left: `${markerPct}%`, transform: "translateX(-50%)", top: 22 }}
          >
            <div
              className={[
                "h-3.5 w-3.5 rounded-full border-2 shadow-lg transition-colors",
                checked
                  ? isCorrect
                    ? "bg-primary border-primary-foreground"
                    : "bg-destructive border-destructive-foreground"
                  : "bg-accent-foreground border-accent",
              ].join(" ")}
            />
          </div>
        ) : null}
      </div>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        {disabled
          ? ""
          : placed === null
            ? onDropAt ? "" : "Tap on the number line to place your answer."
            : onDropAt ? "Drag the flag or tap the line to move it." : "Tap again to adjust."}
      </p>
    </div>
  );
}

export default function NumberLineActivity({
  questionData,
  onCorrect,
  onWrong,
  dragFlag = false,
}: {
  questionData: NumberLineQuestion;
  /** Place the answer by dragging a flag onto the line (the line can still be tapped). */
  dragFlag?: boolean;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const isRounding = questionData.mode === "rounding";
  const [roundingStep, setRoundingStep] = useState<"type" | "place" | "done">("type");
  const [typedAnswer, setTypedAnswer] = useState("");
  const [typedCorrect, setTypedCorrect] = useState<boolean | null>(null);
  const [placed, setPlaced] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [typedMisses, setTypedMisses] = useState(0);
  const [isCorrect, setIsCorrect] = useState(false);

  const displayConfig = useMemo(() => numberLineDisplay(questionData), [questionData]);
  const displayRange = displayConfig.max - displayConfig.min || 1;
  const keyStep = useMemo(() => getKeyboardStep(questionData, displayConfig), [questionData, displayConfig]);

  const placeAt = useCallback(
    (pct: number) => {
      if (checked) return;
      const raw = displayConfig.min + pct * displayRange;
      const step = displayConfig.snapStep;
      const digits = decimalPlaces(step);
      // Decimal lines, and Level 3-4 rounding windows (a mark at every rounding unit), snap to their marks.
      const snapped =
        step < 1 || questionData.roundingWindow
          ? roundTo(
              Math.round((raw - displayConfig.min) / step) * step + displayConfig.min,
              digits
            )
          : Math.round(raw);
      setPlaced(Math.max(displayConfig.min, Math.min(displayConfig.max, snapped)));
    },
    [checked, displayConfig, displayRange, questionData.roundingWindow]
  );
  const handleLineClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      placeAt(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
    },
    [placeAt]
  );

  function checkTypedAnswer() {
    const parsed = parseInt(typedAnswer.replace(/,/g, ""), 10);
    if (isNaN(parsed)) return;
    if (parsed === questionData.expected) {
      setTypedCorrect(true);
      setTimeout(() => setRoundingStep("place"), 800);
    } else {
      setTypedCorrect(false);
      setTypedMisses((count) => count + 1);
    }
  }

  function checkPlacement() {
    if (placed === null) return;
    setChecked(true);

    const difference = Math.abs(placed - questionData.expected);
    const allowed = getNumberLineTolerance(questionData, displayConfig);

    if (difference <= allowed) {
      setIsCorrect(true);
      if (isRounding) setRoundingStep("done");
      onCorrect?.();
    } else {
      setIsCorrect(false);
      onWrong?.(String(placed));
    }
  }

  const originalValue = questionData.prompt.match(/\d[\d,]*/)?.[0] ?? "";

  return (
    <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
      <div>
        <div className="text-xs font-bold uppercase tracking-wide text-primary">Number Line</div>
        <div className="mt-2 flex items-center gap-2">
          <h2 className="text-2xl font-black text-foreground">{questionData.prompt}</h2>
          <ReadAloudBtn text={`${questionData.prompt}. ${displayConfig.helper}`} />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{displayConfig.helper}</p>
      </div>

      {isRounding && roundingStep === "type" ? (
        <div className="mt-6">
          <div className="rounded-2xl border border-border bg-muted/30 p-6">
            <p className="mb-1 text-sm font-bold text-foreground">Step 1: Type your answer</p>
            <p className="mb-4 text-xs text-muted-foreground">
              What does {originalValue} round to?
            </p>
            <div className="flex items-center justify-center gap-3">
              <input
                type="text"
                inputMode="numeric"
                value={typedAnswer}
                onChange={(e) => {
                  setTypedAnswer(e.target.value);
                  setTypedCorrect(null);
                }}
                onKeyDown={(e) => e.key === "Enter" && checkTypedAnswer()}
                placeholder="Type the rounded number"
                className="w-72 max-w-full rounded-xl border border-border bg-background px-4 py-3 text-center text-xl font-black placeholder:text-base placeholder:font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="button"
                onClick={checkTypedAnswer}
                disabled={!typedAnswer.trim()}
                className="rounded-2xl bg-primary px-6 py-3 font-black text-primary-foreground transition hover:opacity-90 active:scale-[0.98] disabled:opacity-40"
              >
                Check
              </button>
            </div>
            {typedCorrect === false ? (
              <p className="mt-3 text-center text-sm font-bold text-destructive">
                {typedMisses >= 2 ? `Not quite. The answer is ${fmt(questionData.expected, displayConfig.fractionDigits)}. Type it to carry on.` : "Not quite. Try again."}
              </p>
            ) : null}
            {typedCorrect === true ? (
              <p className="mt-3 text-center text-sm font-bold text-primary">
                Correct. Now place it on the number line.
              </p>
            ) : null}
          </div>

          <div className="mt-6 opacity-50 pointer-events-none">
            <NumberLineVisual
              min={displayConfig.min}
              max={displayConfig.max}
              majorTicks={displayConfig.majorTicks}
              minorTicks={displayConfig.minorTicks}
              labelTicks={displayConfig.labelTicks}
              fractionDigits={displayConfig.fractionDigits}
              placed={null}
              checked={false}
              isCorrect={false}
              expected={questionData.expected}
              onClick={() => {}}
              disabled
            />
          </div>
        </div>
      ) : null}

      {isRounding && (roundingStep === "place" || roundingStep === "done") ? (
        <div className="mt-6">
          <div className="mb-4 inline-flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-2">
            <span className="text-sm font-bold text-primary">
              {fmt(questionData.expected, displayConfig.fractionDigits)}
            </span>
            <span className="text-xs text-muted-foreground">Now place it on the number line.</span>
          </div>

          <NumberLineVisual
            min={displayConfig.min}
            max={displayConfig.max}
            majorTicks={displayConfig.majorTicks}
            minorTicks={displayConfig.minorTicks}
            labelTicks={displayConfig.labelTicks}
            fractionDigits={displayConfig.fractionDigits}
            placed={placed}
            checked={checked}
            isCorrect={isCorrect}
            expected={questionData.expected}
            onClick={handleLineClick}
            onDropAt={dragFlag ? placeAt : undefined}
            keyStep={keyStep}
            disabled={checked}
          />

          <div className="mt-6 flex justify-center">
            {!checked ? (
              <button
                type="button"
                onClick={checkPlacement}
                disabled={placed === null}
                className="rounded-2xl bg-primary px-8 py-3 font-black text-primary-foreground transition hover:opacity-90 active:scale-[0.98] disabled:opacity-40"
              >
                Check placement
              </button>
            ) : (
              <div
                className={[
                  "rounded-2xl px-8 py-3 text-center font-black",
                  isCorrect ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive",
                ].join(" ")}
              >
                {isCorrect
                  ? "Correct."
                  : `Not quite. ${fmt(questionData.expected, displayConfig.fractionDigits)} goes here.`}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {!isRounding ? (
        <>
          <div className="mt-8">
            <NumberLineVisual
              min={displayConfig.min}
              max={displayConfig.max}
              majorTicks={displayConfig.majorTicks}
              minorTicks={displayConfig.minorTicks}
              labelTicks={displayConfig.labelTicks}
              fractionDigits={displayConfig.fractionDigits}
              placed={placed}
              checked={checked}
              isCorrect={isCorrect}
              expected={questionData.expected}
              onClick={handleLineClick}
              onDropAt={dragFlag ? placeAt : undefined}
              keyStep={keyStep}
              disabled={checked}
            />
          </div>

          <div className="mt-6 flex justify-center">
            {!checked ? (
              <button
                type="button"
                onClick={checkPlacement}
                disabled={placed === null}
                className="rounded-2xl bg-primary px-8 py-3 font-black text-primary-foreground transition hover:opacity-90 active:scale-[0.98] disabled:opacity-40"
              >
                Check answer
              </button>
            ) : (
              <div
                className={[
                  "rounded-2xl px-8 py-3 text-center font-black",
                  isCorrect ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive",
                ].join(" ")}
              >
                {isCorrect
                  ? "Correct."
                  : `The answer was ${fmt(questionData.expected, displayConfig.fractionDigits)}.`}
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
