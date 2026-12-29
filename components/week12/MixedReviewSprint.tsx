"use client";

/* eslint-disable @next/next/no-img-element */

import { Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { speak } from "@/lib/speak";
import { COINS, moneyClass } from "@/lib/money-pieces";
import { makeQuestion, sprintOptions, type SprintQ } from "@/data/activities/year1/week12-sprint";
import { patternTokenName } from "@/data/activities/year1/practice-task";
import { RepeatingPatternStrip, RepeatingPatternToken } from "@/components/number-nexus/RepeatingPatternVisual";

const TWO_DOLLAR = COINS.find((coin) => coin.value === 2)!;

export default function MixedReviewSprint({
  durationSeconds,
  onCorrect,
  onStepCorrect,
  onWrong,
}: {
  durationSeconds: number;
  onCorrect?: () => void;
  onStepCorrect?: () => void;
  onWrong?: (studentAnswer?: string | number | null, correctAnswer?: string | null) => void;
}) {
  const [timeLeft, setTimeLeft] = useState(durationSeconds);
  const [q, setQ] = useState<SprintQ>(() => makeQuestion());
  const [options, setOptions] = useState<number[]>(() => sprintOptions(q));
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (timeLeft <= 0 && !finished) {
      window.setTimeout(() => {
        setFinished(true);
        onCorrect?.();
      }, 0);
    }
  }, [timeLeft, finished, onCorrect]);

  function nextQ() {
    const nq = makeQuestion();
    setQ(nq);
    setOptions(sprintOptions(nq));
  }

  function choose(opt: number) {
    if (opt === q.answer) {
      setScore((s) => s + 1);
      onStepCorrect?.();
      nextQ();
    } else {
      onWrong?.(q.pattern ? patternTokenName(q.pattern.choices[opt]!) : opt, q.pattern ? patternTokenName(q.pattern.choices[q.answer]!) : String(q.answer));
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="text-sm font-bold text-slate-700">Time: {timeLeft}s</div>
        <button
          type="button"
          onClick={() => speak(q.speakText ?? q.prompt)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          <span className="inline-flex items-center gap-1.5"><Volume2 className="h-4 w-4" /> Read</span>
        </button>
      </div>

      <div className="text-2xl font-extrabold text-slate-900 mb-3 text-center">
        {q.prompt}
      </div>
      {q.twoDollarCoins ? (
        <div className="mb-3 flex flex-wrap items-center justify-center gap-2" aria-label={`${q.twoDollarCoins} two-dollar coins`}>
          {Array.from({ length: q.twoDollarCoins }, (_, i) => (
            <img key={i} src={TWO_DOLLAR.src} alt={TWO_DOLLAR.label} className={moneyClass(TWO_DOLLAR)} />
          ))}
        </div>
      ) : null}
      {q.pattern ? (
        <div className="mb-3 flex flex-wrap items-center justify-center gap-3">
          <RepeatingPatternStrip sequence={q.pattern.shown} compact />
          <span className="grid h-11 w-11 place-items-center rounded-lg border-2 border-dashed border-slate-400 text-xl font-black text-slate-500" aria-label="next">?</span>
        </div>
      ) : null}

      {q.pattern ? (
        <div className="flex flex-wrap justify-center gap-3">
          {options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => choose(opt)}
              aria-label={patternTokenName(q.pattern!.choices[opt]!)}
              className="rounded-xl border border-slate-200 p-2 hover:bg-slate-50"
            >
              <RepeatingPatternToken token={q.pattern!.choices[opt]!} />
            </button>
          ))}
        </div>
      ) : (
      <div className="grid gap-2">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => choose(opt)}
            className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold"
          >
            {opt}
          </button>
        ))}
      </div>
      )}

      <div className="mt-3 text-xs text-slate-500">Score: {score}</div>
    </div>
  );
}
