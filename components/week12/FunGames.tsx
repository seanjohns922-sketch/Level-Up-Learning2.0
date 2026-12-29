"use client";

import { Volume2 } from "lucide-react";
import { useMemo, useState } from "react";
import { speak } from "@/lib/speak";
import { shuffled } from "@/data/activities/year1/shuffle";

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

type Eq = { a: number; b: number; op: "+" | "-"; answer: number };

type BossQ = { prompt: string; answer: number; options: number[] };

function buildOptions(answer: number) {
  const set = new Set<number>([answer]);
  while (set.size < 4) {
    const n = Math.max(0, Math.min(20, answer + (Math.floor(Math.random() * 7) - 3)));
    set.add(n);
  }
  return shuffled(Array.from(set));
}

function makeEq(): Eq {
  const op = Math.random() < 0.5 ? "+" : "-";
  if (op === "+") {
    const a = randInt(3, 12);
    const b = randInt(2, 8);
    if (a + b > 20) return makeEq();
    return { a, b, op, answer: a + b };
  }
  const a = randInt(6, 20);
  const b = randInt(2, 10);
  if (a - b < 0) return makeEq();
  return { a, b, op, answer: a - b };
}

/** 15 different numbers from 0 to 20, including the answer, in shuffled order. */
function makeGrid(answer: number): number[] {
  const set = new Set<number>([answer]);
  while (set.size < 15) set.add(randInt(0, 20));
  const cells = Array.from(set);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return cells;
}

function makeBossQuestion(): BossQ {
  const kind = randInt(0, 3);
  if (kind === 0) {
    const total = randInt(8, 20);
    const groups = randInt(2, 5);
    if (total % groups !== 0) return makeBossQuestion();
    const answer = total / groups;
    return {
      prompt: `Share ${total} biscuits between ${groups} children. How many does each child get?`,
      answer,
      options: buildOptions(answer),
    };
  }
  if (kind === 1) {
    const total = randInt(8, 20);
    const per = randInt(2, 5);
    if (total % per !== 0) return makeBossQuestion();
    const answer = total / per;
    return {
      prompt: `Make groups of ${per} from ${total}. How many groups?`,
      answer,
      options: buildOptions(answer),
    };
  }
  if (kind === 2) {
    const a = randInt(3, 12);
    const b = randInt(2, 8);
    if (a + b > 20) return makeBossQuestion();
    const answer = a + b;
    return {
      prompt: `You buy a toy for $${a} and a snack for $${b}. How much altogether?`,
      answer,
      options: buildOptions(answer),
    };
  }
  const a = randInt(6, 20);
  const b = randInt(2, 10);
  if (a - b < 0) return makeBossQuestion();
  const answer = a - b;
  return {
    prompt: `You have $${a}. You spend $${b}. How much left?`,
    answer,
    options: buildOptions(answer),
  };
}

export default function FunGames({
  onCorrect,
  onWrong,
}: {
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string | number | null, correctAnswer?: string | null) => void;
}) {
  const [stage, setStage] = useState<"tournament" | "grid" | "boss">("tournament");

  // Tournament
  const [tCount, setTCount] = useState(0);
  const [tScore, setTScore] = useState(0);
  const [tEq, setTEq] = useState<Eq>(() => makeEq());
  const tOptions = useMemo(() => buildOptions(tEq.answer), [tEq]);
  const totalTournament = 10;

  function nextTournament() {
    setTEq(makeEq());
  }

  function chooseTournament(opt: number) {
    if (opt === tEq.answer) {
      const nextCount = tCount + 1;
      setTScore((s) => s + 1);
      if (nextCount >= totalTournament) setStage("grid");
      else {
        setTCount(nextCount);
        nextTournament();
      }
    } else {
      onWrong?.(opt, String(tEq.answer));
    }
  }

  // Grid Challenge
  const [gEq, setGEq] = useState<Eq>(() => makeEq());
  const [grid, setGrid] = useState<number[]>(() => makeGrid(gEq.answer));
  const [cleared, setCleared] = useState<Set<number>>(new Set());

  function nextGrid() {
    const ne = makeEq();
    setGEq(ne);
    setGrid(makeGrid(ne.answer));
  }

  function chooseGrid(n: number, idx: number) {
    if (n === gEq.answer) {
      const next = new Set(cleared);
      next.add(idx);
      setCleared(next);
      if (next.size >= 5) setStage("boss");
      else nextGrid();
    } else {
      onWrong?.(n, String(gEq.answer));
    }
  }

  // Boss Level
  const [bossIdx, setBossIdx] = useState(0);
  const bossQ = useMemo(() => {
    void bossIdx;
    return makeBossQuestion();
  }, [bossIdx]);

  function chooseBoss(opt: number) {
    if (opt === bossQ.answer) {
      if (bossIdx + 1 >= 3) onCorrect?.();
      else setBossIdx((v) => v + 1);
    } else {
      onWrong?.(opt, String(bossQ.answer));
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      {stage === "tournament" && (
        <>
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <div className="text-lg font-extrabold text-slate-900">Fluency Tournament</div>
              <div className="text-sm text-slate-600">Question {tCount + 1} of {totalTournament}</div>
            </div>
            <button
              type="button"
              onClick={() => speak(`${tEq.a} ${tEq.op} ${tEq.b} = ?`)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              <span className="inline-flex items-center gap-1.5"><Volume2 className="h-4 w-4" /> Read</span>
            </button>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mb-3 text-center">
            {tEq.a} {tEq.op} {tEq.b} = ?
          </div>
          <div className="grid gap-2">
            {tOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => chooseTournament(opt)}
                className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold"
              >
                {opt}
              </button>
            ))}
          </div>
          <div className="mt-3 text-xs text-slate-500">Points: {tScore}</div>
        </>
      )}

      {stage === "grid" && (
        <>
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <div className="text-lg font-extrabold text-slate-900">Grid Challenge</div>
              <div className="text-sm text-slate-600">Clear 5 tiles</div>
            </div>
            <button
              type="button"
              onClick={() => speak(`${gEq.a} ${gEq.op} ${gEq.b} = ?`)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              <span className="inline-flex items-center gap-1.5"><Volume2 className="h-4 w-4" /> Read</span>
            </button>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mb-3 text-center">
            {gEq.a} {gEq.op} {gEq.b} = ?
          </div>
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: "repeat(5, minmax(0, 1fr))" }}
          >
            {grid.map((n, i) => (
              <button
                key={`${n}-${i}`}
                type="button"
                onClick={() => chooseGrid(n, i)}
                className={[
                  "px-2 py-3 rounded-xl border font-bold",
                  cleared.has(i)
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 hover:bg-slate-50",
                ].join(" ")}
                disabled={cleared.has(i)}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-3 text-xs text-slate-500">Cleared: {cleared.size} / 5</div>
        </>
      )}

      {stage === "boss" && (
        <>
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <div className="text-lg font-extrabold text-slate-900">Boss Level</div>
              <div className="text-sm text-slate-600">Question {bossIdx + 1} of 3</div>
            </div>
            <button
              type="button"
              onClick={() => speak(bossQ.prompt)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              <span className="inline-flex items-center gap-1.5"><Volume2 className="h-4 w-4" /> Read</span>
            </button>
          </div>
          <div className="text-lg font-extrabold text-slate-900 mb-3">{bossQ.prompt}</div>
          <div className="grid gap-2">
            {bossQ.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => chooseBoss(opt)}
                className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold"
              >
                {opt}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
