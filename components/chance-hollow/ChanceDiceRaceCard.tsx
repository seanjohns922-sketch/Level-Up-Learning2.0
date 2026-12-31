"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Dices, Flag, Swords } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

type Task = Extract<PracticeTask, { kind: "chanceDiceRace" }>;

const DIFFERENCE_COUNTS = [6, 10, 8, 6, 4, 2];

function chanceCount(differences: number[]) {
  return differences.reduce((total, difference) => total + (DIFFERENCE_COUNTS[difference] ?? 0), 0);
}

/** The 36 ordered pairs of two dice, coloured by the racer each difference belongs to. */
function PairGrid({ player, chanzia }: { player: readonly number[]; chanzia: readonly number[] }) {
  return (
    <div className="grid grid-cols-6 gap-1" role="img" aria-label="All 36 ordered pairs of two dice, coloured by racer">
      {Array.from({ length: 36 }, (_, index) => {
        const a = Math.floor(index / 6) + 1;
        const b = (index % 6) + 1;
        const difference = Math.abs(a - b);
        const tone = player.includes(difference)
          ? "border-sky-400 bg-sky-100 text-sky-900"
          : chanzia.includes(difference) ? "border-fuchsia-400 bg-fuchsia-100 text-fuchsia-900" : "border-violet-200 bg-white text-violet-950";
        return <div key={`${a}-${b}`} className={`grid h-8 w-11 place-items-center rounded-md border text-xs font-black ${tone}`}>{a},{b}</div>;
      })}
    </div>
  );
}

const countBoxClass = "h-11 w-20 rounded-lg border-2 border-violet-200 bg-white px-2 text-center font-mono text-xl font-black text-violet-950 outline-none focus:border-fuchsia-500 disabled:opacity-60";

function rollDie() {
  const value = new Uint32Array(1);
  window.crypto.getRandomValues(value);
  return 1 + (value[0]! % 6);
}

function DieFace({ value, tone }: { value: number; tone: "cyan" | "pink" }) {
  return (
    <div className={`grid h-20 w-20 place-items-center rounded-lg border-4 bg-white font-mono text-4xl font-black shadow-lg ${tone === "cyan" ? "border-cyan-400 text-cyan-800" : "border-fuchsia-400 text-fuchsia-800"}`}>
      {value}
    </div>
  );
}

export default function ChanceDiceRaceCard({ task, onCorrect, onWrong, assessmentMode = false, onAssessmentAnswer }: { task: Task; onCorrect: () => void; onWrong: (answer?: string, correctAnswer?: string) => void; assessmentMode?: boolean; onAssessmentAnswer?: (correct: boolean, response: string) => void }) {
  const [phase, setPhase] = useState<"repair" | "race" | "finished">("repair");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dice, setDice] = useState<[number, number]>([1, 1]);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [rolling, setRolling] = useState(false);
  const [message, setMessage] = useState("Repair the rules before the race begins.");
  const [playerTyped, setPlayerTyped] = useState("");
  const [chanziaTyped, setChanziaTyped] = useState("");
  const [unfairChecked, setUnfairChecked] = useState<string[]>([]);
  const countMode = Boolean(task.countPairs) && !assessmentMode;
  const timerRef = useRef<number | null>(null);
  const selected = task.choices.find((choice) => choice.id === selectedId) ?? null;

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  function choose(id: string) {
    if (phase !== "repair") return;
    setSelectedId(id);
    if (assessmentMode && onAssessmentAnswer) {
      onAssessmentAnswer(id === task.answerId, JSON.stringify({ selectedRuleId: id }));
      return;
    }
    if (countMode) {
      setPlayerTyped("");
      setChanziaTyped("");
      setMessage("Count the coloured pairs for each racer.");
      return;
    }
    if (id !== task.answerId) {
      onWrong(task.choices.find((choice) => choice.id === id)?.label ?? id);
      return;
    }
    setMessage("Fair rules locked in. First to the finish wins.");
    setPhase("race");
  }

  // Count mode: the typed counts are the task. A miscount is wrong; a right count on unfair
  // rules shows the counts are unequal and the child picks other rules.
  function checkCounts() {
    if (phase !== "repair" || !selected) return;
    const player = chanceCount(selected.playerDifferences);
    const chanzia = chanceCount(selected.chanziaDifferences);
    const typedPlayer = Number(playerTyped.trim());
    const typedChanzia = Number(chanziaTyped.trim());
    if (typedPlayer !== player || typedChanzia !== chanzia) {
      onWrong(`You: ${playerTyped.trim() || "?"} pairs · ${task.opponentName}: ${chanziaTyped.trim() || "?"} pairs`, `You: ${player} pairs · ${task.opponentName}: ${chanzia} pairs`);
      return;
    }
    if (player !== chanzia) {
      setUnfairChecked((ids) => [...ids, selected.id]);
      setSelectedId(null);
      setMessage(`Right count: ${player} and ${chanzia} are not equal, so those rules are not fair. Pick other rules.`);
      return;
    }
    setMessage(`${player} and ${chanzia}: fair rules locked in. First to the finish wins.`);
    setPhase("race");
  }

  function roll() {
    if (phase !== "race" || rolling || !selected) return;
    setRolling(true);
    setMessage("Rolling both dice...");
    const left = rollDie();
    const right = rollDie();
    const difference = Math.abs(left - right);
    setDice([left, right]);
    timerRef.current = window.setTimeout(() => {
      const playerWon = selected.playerDifferences.includes(difference);
      const next: [number, number] = [score[0] + (playerWon ? 1 : 0), score[1] + (playerWon ? 0 : 1)];
      setScore(next);
      setMessage(`The difference is ${difference}. ${playerWon ? "You win" : `${task.opponentName} wins`} this roll.`);
      setRolling(false);
      if (next[0] >= task.winningScore || next[1] >= task.winningScore) {
        setPhase("finished");
        window.setTimeout(onCorrect, 350);
      }
    }, 650);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2">
        <h2 className="text-xl font-extrabold leading-tight text-foreground md:text-2xl">{task.prompt}</h2>
        <ReadAloudBtn text={task.prompt} />
      </div>

      {phase === "repair" && countMode ? (
        <div className="grid items-start gap-4 md:grid-cols-[1fr_auto]">
          <div className="space-y-3 rounded-lg border border-violet-200 bg-[linear-gradient(135deg,#f8f5ff,#e8fbff)] p-4">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-fuchsia-700"><Swords className="h-4 w-4" /> Repair {task.opponentName}&apos;s race</div>
            <p className="font-bold text-violet-950">Pick rules, then count each racer&apos;s dice pairs. Fair rules give both racers the same number.</p>
            <div className="grid gap-2">
              {task.choices.map((choice) => {
                const checked = unfairChecked.includes(choice.id);
                const active = choice.id === selectedId;
                const detail = checked ? `Not fair: ${chanceCount(choice.playerDifferences)} and ${chanceCount(choice.chanziaDifferences)} pairs` : null;
                return (
                  <button key={choice.id} type="button" disabled={checked} onClick={() => choose(choice.id)} className={`grid gap-1 rounded-lg border-2 px-4 py-2.5 text-left font-bold text-violet-950 transition disabled:opacity-55 ${active ? "border-fuchsia-500 bg-fuchsia-50" : "border-violet-200 bg-white hover:border-fuchsia-400 hover:bg-fuchsia-50"}`}>
                    <span className="flex items-center justify-between gap-3"><span>{choice.label}</span><OptionReadAloudButton text={detail ? `${choice.label}. ${detail}` : choice.label} /></span>
                    {detail ? <span className="font-mono text-xs text-violet-500">{detail}</span> : null}
                  </button>
                );
              })}
            </div>
            {selected ? (
              <form className="flex flex-wrap items-end gap-3 rounded-lg border border-violet-200 bg-white p-3" onSubmit={(event) => { event.preventDefault(); checkCounts(); }}>
                <label className="grid gap-1 text-sm font-black text-sky-900">Your pairs<input value={playerTyped} onChange={(event) => setPlayerTyped(event.target.value)} inputMode="numeric" autoComplete="off" aria-label="Your number of dice pairs" className={countBoxClass} /></label>
                <label className="grid gap-1 text-sm font-black text-fuchsia-900">{task.opponentName}&apos;s pairs<input value={chanziaTyped} onChange={(event) => setChanziaTyped(event.target.value)} inputMode="numeric" autoComplete="off" aria-label={`${task.opponentName}'s number of dice pairs`} className={countBoxClass} /></label>
                <button type="submit" disabled={!playerTyped.trim() || !chanziaTyped.trim()} className="h-11 rounded-lg bg-gradient-to-r from-fuchsia-600 to-cyan-500 px-6 font-black text-white shadow-md transition hover:brightness-110 active:scale-95 disabled:opacity-40">Check</button>
              </form>
            ) : null}
            <p className="min-h-5 text-sm font-black text-violet-800" role="status">{message}</p>
          </div>
          <div className="space-y-2 rounded-lg border border-violet-200 bg-white p-3">
            <div className="flex items-center justify-between gap-2 text-xs font-black uppercase tracking-[0.12em] text-violet-700">
              <span>36 dice pairs</span>
              <span className="flex gap-2"><span className="text-sky-700">■ You</span><span className="text-fuchsia-700">■ {task.opponentName}</span></span>
            </div>
            <PairGrid player={selected?.playerDifferences ?? []} chanzia={selected?.chanziaDifferences ?? []} />
          </div>
        </div>
      ) : phase === "repair" ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
          <div className="rounded-lg border border-violet-200 bg-[linear-gradient(135deg,#f8f5ff,#e8fbff)] p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-fuchsia-700"><Swords className="h-4 w-4" /> Repair {task.opponentName}&apos;s race</div>
            <p className="mb-4 font-bold text-violet-950">{assessmentMode ? "Two fair six-sided dice are rolled. The difference is the larger number minus the smaller number. Which rules give both racers an equal chance of winning?" : "Choose rules that give each racer 18 of the 36 possible dice pairs."}</p>
            <div className="grid gap-2">
              {task.choices.map((choice, index) => {
                const playerCount = chanceCount(choice.playerDifferences);
                const chanziaCount = chanceCount(choice.chanziaDifferences);
                const label = assessmentMode ? `Rule ${index + 1}` : choice.label;
                const detail = assessmentMode ? `You win on differences ${choice.playerDifferences.join(", ")}. ${task.opponentName} wins on differences ${choice.chanziaDifferences.join(", ")}.` : `You have ${playerCount} possible pairs. ${task.opponentName} has ${chanziaCount} possible pairs.`;
                return (
                  <button key={choice.id} type="button" onClick={() => choose(choice.id)} className="grid gap-1 rounded-lg border-2 border-violet-200 bg-white px-4 py-3 text-left font-bold text-violet-950 transition hover:border-fuchsia-400 hover:bg-fuchsia-50">
                    <span className="flex items-center justify-between gap-3"><span>{label}</span><OptionReadAloudButton text={`${label}. ${detail}`} /></span>
                    <span className="font-mono text-xs text-violet-500">{detail}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex min-h-72 flex-col items-center justify-end rounded-lg border border-fuchsia-300 bg-violet-950/95 px-4 pt-4 text-center text-white">
            <Image src={task.opponentImage} alt={`${task.opponentName}, Chance Hollow challenger`} width={250} height={300} className="max-h-56 w-auto object-contain drop-shadow-[0_12px_18px_rgba(34,211,238,0.35)]" />
            <div className="py-3 text-lg font-black">{task.opponentName} is waiting</div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-violet-200 bg-[linear-gradient(135deg,#f8f5ff,#e8fbff)] p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-fuchsia-700"><Flag className="h-4 w-4" /> Fair race · first to {task.winningScore}</div>
            <div className="rounded-lg bg-violet-950 px-4 py-2 font-mono text-xl font-black text-white">YOU {score[0]} · {score[1]} {task.opponentName.toUpperCase()}</div>
          </div>
          <div className="grid items-center gap-5 md:grid-cols-[1fr_auto_1fr]">
            <div className="rounded-lg border-2 border-cyan-400 bg-cyan-50 p-4 text-center">
              <div className="text-lg font-black text-cyan-950">You move on differences</div>
              <div className="mt-2 font-mono text-2xl font-black text-cyan-700">{selected?.playerDifferences.join(", ")}</div>
            </div>
            <div className="flex flex-col items-center gap-3">
              <div className="flex gap-3"><DieFace value={dice[0]} tone="cyan" /><DieFace value={dice[1]} tone="pink" /></div>
              <p className="min-h-6 text-center text-sm font-black text-violet-800" role="status">{message}</p>
              {phase === "race" ? (
                <button type="button" onClick={roll} disabled={rolling} className="flex h-12 items-center gap-2 rounded-lg bg-gradient-to-r from-fuchsia-600 to-cyan-500 px-7 font-black text-white shadow-lg transition hover:brightness-110 active:scale-95 disabled:opacity-60"><Dices className="h-5 w-5" />{rolling ? "Rolling..." : "Roll both dice"}</button>
              ) : (
                <div className="rounded-lg bg-violet-950 px-5 py-3 text-center font-black text-white">{score[0] > score[1] ? "You won the fair race!" : `${task.opponentName} won, but your rules were fair.`}</div>
              )}
            </div>
            <div className="rounded-lg border-2 border-fuchsia-400 bg-fuchsia-50 p-4 text-center">
              <div className="text-lg font-black text-fuchsia-950">{task.opponentName} moves on</div>
              <div className="mt-2 font-mono text-2xl font-black text-fuchsia-700">{selected?.chanziaDifferences.join(", ")}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
