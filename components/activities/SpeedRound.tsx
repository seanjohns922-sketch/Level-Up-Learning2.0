"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Zap, Flame } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import FinishCard from "@/components/finish/FinishCard";
import { FinishActions, FinishKicker, FinishStats, FinishTitle } from "@/components/finish/FinishParts";

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

type SpeedQ = { prompt: string; answer: number; options: number[] };

function buildOptions(answer: number) {
  const set = new Set<number>([answer]);
  while (set.size < 4) {
    set.add(Math.max(0, Math.min(20, answer + randInt(-3, 3))));
  }
  return Array.from(set).sort(() => Math.random() - 0.5);
}

function makeQuestion(): SpeedQ {
  const kind = randInt(0, 2);
  if (kind === 0) {
    const a = randInt(1, 14);
    const b = randInt(1, 20 - a);
    return { prompt: `${a} + ${b}`, answer: a + b, options: buildOptions(a + b) };
  }
  if (kind === 1) {
    const a = randInt(2, 20);
    const b = randInt(1, a);
    return { prompt: `${a} − ${b}`, answer: a - b, options: buildOptions(a - b) };
  }
  const answer = randInt(2, 18);
  const a = randInt(1, answer - 1);
  const b = answer - a;
  const sum = a + b;
  return { prompt: `${a} + __ = ${sum}`, answer: b, options: buildOptions(b) };
}

export type SpeedRoundQuestion = {
  kind: "speed_round";
  prompt: string;
  durationSeconds: number;
};

export default function SpeedRound({
  questionData,
  onCorrect,
  onWrong,
}: {
  questionData: SpeedRoundQuestion;
  onCorrect?: () => void;
  onWrong?: () => void;
}) {
  const duration = questionData.durationSeconds || 30;
  const [timeLeft, setTimeLeft] = useState(duration);
  const [q, setQ] = useState<SpeedQ>(() => makeQuestion());
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [flash, setFlash] = useState<"correct" | "wrong" | null>(null);
  const finishedRef = useRef(false);
  const finished = timeLeft <= 0;

  useEffect(() => {
    const t = setInterval(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (timeLeft <= 0 && !finishedRef.current) {
      finishedRef.current = true;
    }
  }, [timeLeft]);

  const choose = useCallback(
    (opt: number) => {
      if (finishedRef.current) return;
      if (opt === q.answer) {
        const newStreak = streak + 1;
        setScore((s) => s + 1);
        setStreak(newStreak);
        setBestStreak((b) => Math.max(b, newStreak));
        setFlash("correct");
      } else {
        setStreak(0);
        setFlash("wrong");
      }
      setTimeout(() => {
        setFlash(null);
        setQ(makeQuestion());
      }, 300);
    },
    [q.answer, streak]
  );

  function handleDone() {
    onCorrect?.();
  }

  if (finished) {
    return (
      <FinishCard inline>
        <FinishKicker icon={Zap}>SPEED ROUND</FinishKicker>
        <FinishTitle size="md">Speed Round complete!</FinishTitle>
        <ReadAloudBtn
          text={`Speed Round complete. You got ${score} questions correct. Your best streak was ${bestStreak}. Choose Continue to move on.`}
          label="Listen"
          className="!border-white/25 !bg-white/10 !text-white hover:!bg-white/20"
        />
        <div className="w-full">
          <FinishStats stats={[{ label: "Total correct", value: String(score), accent: true }, { label: "Best streak", value: String(bestStreak) }]} delay={0.4} />
        </div>
        <div className="w-full">
          <FinishActions primary={{ label: "Continue", onClick: handleDone }} delay={0.6} />
        </div>
      </FinishCard>
    );
  }

  const pct = Math.max(0, (timeLeft / duration) * 100);

  return (
    <div
      className={[
        "rounded-3xl border bg-white p-5 shadow-sm transition-all duration-150",
        flash === "correct"
          ? "border-emerald-300 bg-emerald-50/30"
          : flash === "wrong"
          ? "border-red-300 bg-red-50/30"
          : "border-gray-100",
      ].join(" ")}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Zap className="h-5 w-5 text-amber-500" fill="currentColor" />
          <span className="text-sm font-extrabold text-gray-700">Speed Round</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-500">
            <Flame className="h-4 w-4" /> {streak}
          </span>
          <span className="text-sm font-black tabular-nums text-gray-700">
            {timeLeft}s
          </span>
        </div>
      </div>

      {/* Timer bar */}
      <div className="h-2 rounded-full bg-gray-100 overflow-hidden mb-5">
        <div
          className="h-full rounded-full transition-all duration-1000 ease-linear"
          style={{
            width: `${pct}%`,
            background:
              pct > 50
                ? "hsl(145 65% 42%)"
                : pct > 20
                ? "hsl(42 95% 55%)"
                : "hsl(0 72% 51%)",
          }}
        />
      </div>

      {/* Question */}
      <div className="text-center mb-5">
        <div className="text-4xl font-black text-gray-900 tracking-tight">
          {q.prompt} = ?
        </div>
      </div>

      {/* Options grid */}
      <div className="grid grid-cols-2 gap-2">
        {q.options.map((opt, i) => (
          <button
            key={`${opt}-${i}`}
            type="button"
            onClick={() => choose(opt)}
            className="rounded-2xl border border-gray-200 bg-white px-4 py-4 text-2xl font-black text-gray-900 hover:bg-gray-50 active:scale-95 transition-all"
          >
            {opt}
          </button>
        ))}
      </div>

      {/* Score */}
      <div className="mt-3 text-center text-xs font-bold text-gray-400">
        Score: {score}
      </div>
    </div>
  );
}
