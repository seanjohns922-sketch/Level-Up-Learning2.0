"use client";

import { useEffect, useMemo, useState } from "react";
import { numberOrderCorrectOrder, type NumberOrderQuestion } from "@/data/activities/year2/lessonEngine";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import FractionNumberLineVisual from "@/components/activities/FractionNumberLineVisual";
import IntegerNumberLineVisual from "@/components/activities/IntegerNumberLineVisual";
import { FractionText, MathFormattedText } from "@/components/FractionText";

export default function NumberOrder({
  questionData,
  onCorrect,
  onWrong,
  renderMode = "lesson",
}: {
  questionData: NumberOrderQuestion;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
  renderMode?: "lesson" | "quiz";
}) {
  const isFractionOrder = Array.isArray(questionData.fractions) && questionData.fractions.length > 0;
  const isUnsupportedFractionOrder = isFractionOrder && !questionData.visual;
  const cards = isFractionOrder
    ? (questionData.fractions ?? [])
    : questionData.numbers.map((value) => String(value));

  const correctOrder = useMemo(() => numberOrderCorrectOrder(questionData), [questionData]);
  const [selected, setSelected] = useState<string[]>(() =>
    isUnsupportedFractionOrder ? Array.from({ length: correctOrder.length }, () => "") : []
  );
  const [hoveredValue, setHoveredValue] = useState<string | null>(null);
  const [successValue, setSuccessValue] = useState<string | null>(null);
  const [wrongValue, setWrongValue] = useState<string | null>(null);
  const [checkingComplete, setCheckingComplete] = useState(false);
  const [draggedValue, setDraggedValue] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submittedCorrect, setSubmittedCorrect] = useState<boolean | null>(null);
  // A weekly-quiz tap order is one answer: the child places every card (no card is marked as it is tapped),
  // then Check order records the whole order once.
  const quizTapOrder = renderMode === "quiz" && !isUnsupportedFractionOrder;

  useEffect(() => {
    if (!successValue) return;
    const timer = window.setTimeout(() => setSuccessValue(null), 550);
    return () => window.clearTimeout(timer);
  }, [successValue]);

  useEffect(() => {
    if (!wrongValue) return;
    const timer = window.setTimeout(() => setWrongValue(null), 420);
    return () => window.clearTimeout(timer);
  }, [wrongValue]);

  function selectValue(value: string) {
    if (selected.includes(value)) return;
    if (isUnsupportedFractionOrder) {
      const emptyIndex = selected.findIndex((entry) => entry === "");
      if (emptyIndex === -1) return;
      const next = [...selected];
      next[emptyIndex] = value;
      setSelected(next);
      setSubmitted(false);
      setSubmittedCorrect(null);
      return;
    }
    if (quizTapOrder) {
      if (selected.length >= correctOrder.length) return;
      setSelected([...selected, value]);
      setSubmitted(false);
      return;
    }
    const expected = correctOrder[selected.length];
    if (value !== expected) {
      setWrongValue(value);
      onWrong?.([...selected, value].join(" → "));
      return;
    }

    const next = [...selected, value];
    setSelected(next);
    setSuccessValue(value);

    if (next.length === correctOrder.length) {
      setCheckingComplete(true);
      window.setTimeout(() => {
        onCorrect?.();
      }, 260);
    }
  }

  function removeLast() {
    if (isUnsupportedFractionOrder) {
      const next = [...selected];
      for (let index = next.length - 1; index >= 0; index -= 1) {
        if (next[index]) {
          next[index] = "";
          break;
        }
      }
      setSelected(next);
      setSubmitted(false);
      setSubmittedCorrect(null);
      return;
    }
    setSubmitted(false);
    setSelected((current) => {
      if (current.length === 0) return current;
      setCheckingComplete(false);
      return current.slice(0, -1);
    });
  }

  function resetAll() {
    setSelected(isUnsupportedFractionOrder ? Array.from({ length: correctOrder.length }, () => "") : []);
    setCheckingComplete(false);
    setSubmitted(false);
    setSubmittedCorrect(null);
  }

  const placedMarksOnly = questionData.placedMarksOnly === true;
  // A weekly-quiz fraction order (only Level 6 quizzes have one) is not marked on the spot, and its cards are drawn large.
  const quizFractionOrder = renderMode === "quiz" && isUnsupportedFractionOrder;

  function renderValue(value: string) {
    return isFractionOrder ? <FractionText value={value} size={placedMarksOnly || quizFractionOrder ? "lg" : "md"} /> : value;
  }

  function cardTone(value: string) {
    if (wrongValue === value) {
      return "border-rose-300 bg-rose-50 text-rose-800";
    }
    if (selected.includes(value)) {
      return quizTapOrder ? "border-slate-200 bg-slate-100 text-slate-500" : "border-emerald-200 bg-emerald-50 text-emerald-700";
    }
    if (hoveredValue === value) {
      return "border-sky-300 bg-sky-50 text-sky-900";
    }
    return "border-gray-200 bg-white text-gray-900 hover:bg-emerald-50";
  }

  const availableCards = isUnsupportedFractionOrder
    ? cards.filter((value) => !selected.includes(value))
    : cards;

  function placeDraggedIntoSlot(slotIndex: number) {
    if (!draggedValue) return;
    const next = [...selected];
    const existingIndex = next.findIndex((value) => value === draggedValue);
    if (existingIndex >= 0) {
      next[existingIndex] = "";
    }
    const displaced = next[slotIndex];
    next[slotIndex] = draggedValue;
    if (displaced) {
      const firstEmpty = next.findIndex((value, index) => value === "" && index !== slotIndex);
      if (firstEmpty >= 0) {
        next[firstEmpty] = displaced;
      }
    }
    setSelected(next);
    setSubmitted(false);
    setSubmittedCorrect(null);
    setDraggedValue(null);
  }

  function submitQuizTapOrder() {
    setSubmitted(true);
    // A half-built order is not an answer: nothing is recorded until every card is placed.
    if (selected.length < correctOrder.length) return;
    const response = selected.join(" → ");
    if (selected.every((value, index) => value === correctOrder[index])) onCorrect?.(response);
    else onWrong?.(response);
  }

  function submitUnsupportedOrder() {
    if (!isUnsupportedFractionOrder) return;
    if (selected.some((value) => !value)) {
      setSubmitted(true);
      setSubmittedCorrect(false);
      // A quiz order is one answer, recorded once every card is placed: a half-built order is not it.
      if (!quizFractionOrder) onWrong?.(selected.filter(Boolean).join(" → "));
      return;
    }

    const isCorrect = selected.every((value, index) => value === correctOrder[index]);
    setSubmitted(true);
    setSubmittedCorrect(isCorrect);
    if (isCorrect) {
      onCorrect?.();
    } else {
      onWrong?.(selected.join(" → "));
    }
  }

  return (
    <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">
            {isFractionOrder ? "Fraction Order" : "Number Line Position"}
          </div>
          <div className="flex items-center gap-2 mt-2">
            <h2 className="text-2xl font-black text-gray-900">
              <MathFormattedText text={questionData.prompt} fractionSize="md" />
            </h2>
            <ReadAloudBtn text={questionData.prompt} />
          </div>
          {renderMode === "lesson" && questionData.helper ? (
            <p className="mt-2 text-[15px] text-slate-500 leading-relaxed">
              <MathFormattedText text={questionData.helper} fractionSize="sm" />
            </p>
          ) : null}
        </div>
        {/* A weekly-quiz fraction order (only Level 6 quizzes have one) keeps the Undo and Reset beside Check. */}
        {quizFractionOrder ? null : <div className="flex gap-2">
          <button
            type="button"
            onClick={removeLast}
            className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-bold text-gray-700 hover:bg-gray-50"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={resetAll}
            className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-bold text-gray-700 hover:bg-gray-50"
          >
            Reset
          </button>
        </div>}
      </div>

      {questionData.visual?.type === "integer_number_line" ? (
        <IntegerNumberLineVisual visual={questionData.visual} title="Number line" compact={renderMode === "quiz"} />
      ) : null}
      {questionData.visual?.type === "fraction_number_line" ? (
        <FractionNumberLineVisual
          visual={questionData.visual}
          interactive
          shownLabels={placedMarksOnly ? selected : undefined}
          previewLabel={placedMarksOnly ? null : hoveredValue}
          lockedLabels={selected}
          successLabel={successValue}
          wrongLabel={wrongValue}
        />
      ) : null}

      {isUnsupportedFractionOrder ? (
        <>
          <div className="mt-6 grid gap-3 md:grid-cols-3">
            {selected.map((value, index) => (
              <div
                key={`slot-${index}`}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => placeDraggedIntoSlot(index)}
                className={[
                  "flex min-h-[96px] items-center justify-center rounded-2xl border-2 border-dashed bg-slate-50 px-4 py-5 transition-all",
                  submitted && submittedCorrect === false && !quizFractionOrder
                    ? "animate-[pulse_0.28s_ease-in-out_1] border-rose-300"
                    : "border-slate-200",
                ].join(" ")}
              >
                {value ? (
                  <div
                    draggable
                    onDragStart={() => setDraggedValue(value)}
                    className={[
                      "flex w-full cursor-move items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 font-black text-slate-900 shadow-sm",
                      quizFractionOrder ? "py-2 text-3xl" : "py-4 text-2xl",
                    ].join(" ")}
                  >
                    {renderValue(value)}
                  </div>
                ) : (
                  <span className="text-sm font-bold uppercase tracking-[0.16em] text-slate-300">
                    Drop here
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {availableCards.map((value, idx) => (
              <button
                key={`${value}-${idx}`}
                type="button"
                draggable
                onDragStart={() => setDraggedValue(value)}
                onClick={() => selectValue(value)}
                className={[
                  "rounded-2xl border border-slate-200 bg-white font-black text-slate-900 shadow-sm transition-all duration-150 hover:-translate-y-[1px] hover:border-emerald-300 hover:bg-emerald-50",
                  quizFractionOrder ? "px-6 py-3 text-3xl" : "p-6 text-xl",
                ].join(" ")}
              >
                <div className="flex justify-center">{renderValue(value)}</div>
              </button>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={submitUnsupportedOrder}
              className="rounded-xl bg-teal-600 px-5 py-3 text-sm font-black text-white hover:bg-teal-500"
            >
              Check order
            </button>
            <button
              type="button"
              onClick={removeLast}
              className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-bold text-gray-700 hover:bg-gray-50"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={resetAll}
              className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-bold text-gray-700 hover:bg-gray-50"
            >
              Reset
            </button>
            {submitted && quizFractionOrder ? (
              <QuizOrderStatus text={selected.some((value) => !value) ? "Place every card, then check." : "✓ Order recorded."} />
            ) : null}
          </div>

          {submitted && !quizFractionOrder ? (
            <div
              className={[
                "mt-5 rounded-2xl border px-4 py-3 text-sm font-bold",
                submittedCorrect
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800",
              ].join(" ")}
            >
              {submittedCorrect
                ? "Ordered by size — smallest to largest."
                : "Compare how close each is to 1."}
            </div>
          ) : null}
        </>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((value, idx) => (
              <button
                key={`${value}-${idx}`}
                type="button"
                onClick={() => selectValue(value)}
                onMouseEnter={() => setHoveredValue(value)}
                onMouseLeave={() => setHoveredValue((current) => (current === value ? null : current))}
                onFocus={() => setHoveredValue(value)}
                onBlur={() => setHoveredValue((current) => (current === value ? null : current))}
                disabled={selected.includes(value)}
                className={[
                  "rounded-2xl border font-black transition-all duration-150",
                  placedMarksOnly ? "px-6 py-3 text-3xl" : "p-6 text-xl",
                  wrongValue === value ? "animate-[pulse_0.28s_ease-in-out_1]" : "",
                  selected.includes(value) ? "cursor-default opacity-70" : "",
                  cardTone(value),
                ].join(" ")}
              >
                <div className="flex flex-col items-center gap-2">
                  {renderValue(value)}
                </div>
              </button>
            ))}
          </div>

          <div className={`${quizTapOrder ? "mt-6" : "mt-8"} rounded-2xl border border-teal-100 bg-teal-50 p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold uppercase tracking-wide text-teal-700">
                Your order
              </h3>
              {checkingComplete ? (
                <div className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">
                  Checked left to right
                </div>
              ) : null}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {selected.length > 0 ? (
                selected.map((value, i) => (
                  <div
                    key={`${value}-${i}`}
                    className={[
                      "rounded-xl bg-white px-4 py-3 text-xl font-black text-teal-900 shadow-sm transition-all duration-150",
                      checkingComplete ? "ring-2 ring-emerald-200" : "",
                    ].join(" ")}
                  >
                    {renderValue(value)}
                  </div>
                ))
              ) : (
                <div className="text-sm font-bold text-teal-700">
                  {isFractionOrder ? "Place each fraction in order." : "Tap the cards in order."}
                </div>
              )}
              {/* A weekly quiz checks the order from this row: Check order and its one-line status sit beside the
                  child's order, not in rows of their own, so Next stays on an iPad screen (1180 x 820). */}
              {quizTapOrder ? (
                <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
                  {submitted ? (
                    <QuizOrderStatus text={selected.length < correctOrder.length ? "Place every card, then check." : "✓ Order recorded."} />
                  ) : selected.length === correctOrder.length ? (
                    // Next waits for Check order, so once every card is placed the card says so (LATER-092).
                    <QuizOrderStatus text="Every card is placed. Tap Check order to record your order." />
                  ) : null}
                  <button
                    type="button"
                    onClick={submitQuizTapOrder}
                    className="rounded-xl bg-teal-600 px-5 py-3 text-sm font-black text-white hover:bg-teal-500"
                  >
                    Check order
                  </button>
                </div>
              ) : null}
            </div>
            {checkingComplete && isFractionOrder ? (
              <div className="mt-4 text-sm font-bold text-emerald-700">
                Final order: {correctOrder.map((value, index) => (
                  <span key={`${value}-${index}`} className="mr-2 inline-flex items-center">
                    <FractionText value={value} size="sm" />
                    {index < correctOrder.length - 1 ? <span className="ml-2 text-slate-400">,</span> : null}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

/** A weekly-quiz order's one-line status ("✓ Order recorded."), drawn inside its Check order row. */
function QuizOrderStatus({ text }: { text: string }) {
  return (
    <p role="status" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700">
      {text}
    </p>
  );
}
