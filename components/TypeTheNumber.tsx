"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { numberWord } from "@/data/activities/year1/number-words";

function normalizeWord(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z]/g, "");
}

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export default function TypeTheNumber({
  min = 0,
  max = 30,
  rounds = 8,
  answer,
  mode = "word",
  onComplete,
  onWrong,
}: {
  min?: number;
  max?: number;
  rounds?: number;
  answer?: number;
  mode?: "word" | "number";
  onComplete?: () => void;
  onWrong?: (studentAnswer?: string | number | null, correctAnswer?: string | null) => void;
}) {
  const [round, setRound] = useState(1);
  const fixedAnswer = typeof answer === "number" ? answer : null;
  const [currentAnswer, setCurrentAnswer] = useState(
    fixedAnswer ?? randInt(min, max)
  );
  const [typed, setTyped] = useState("");
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");

  function nextRound() {
    if (round >= rounds) {
      onComplete?.();
      return;
    }
    setRound((r) => r + 1);
    setCurrentAnswer(fixedAnswer ?? randInt(min, max));
    setTyped("");
    setStatus("idle");
  }

  function check() {
    if (!typed.trim() || status !== "idle") return;
    const correctWord = numberWord(currentAnswer);
    const ok =
      mode === "word"
        ? normalizeWord(typed) === normalizeWord(correctWord)
        : Number(typed) === currentAnswer;

    if (ok) {
      setStatus("correct");
      setTimeout(nextRound, 500);
    } else {
      setStatus("wrong");
      onWrong?.(typed, mode === "word" ? correctWord : String(currentAnswer));
      setTimeout(() => setStatus("idle"), 500);
    }
  }

  return (
    <div>
      <div className="mb-4 text-sm text-slate-600">
        Type the Number • Round {round}/{rounds}
      </div>

      <div className="text-3xl font-extrabold mb-4">
        {mode === "word" ? "Type the word:" : "Type the numeral:"}
      </div>

      <div className="text-6xl font-black text-teal-600 mb-6">
        {mode === "word" ? currentAnswer : numberWord(currentAnswer)}
      </div>

      <input
        value={typed}
        onChange={(e) =>
          setTyped(
            mode === "word"
              ? e.target.value.replace(/[^a-zA-Z- ]/g, "")
              : e.target.value.replace(/\D/g, "")
          )
        }
        inputMode={mode === "word" ? "text" : "numeric"}
        className="w-full px-4 py-4 text-2xl font-bold border rounded-xl mb-4"
        placeholder={mode === "word" ? "Type the word" : "Type here"}
      />

      <button
        onClick={check}
        disabled={!typed.trim() || status !== "idle"}
        className="w-full py-4 bg-teal-600 text-white font-extrabold rounded-xl disabled:opacity-50"
      >
        Check
      </button>

      {status === "correct" && (
        <div className="mt-2 text-green-600 font-bold"><Check className="inline-block h-4 w-4 align-[-3px]" /> Correct</div>
      )}
      {status === "wrong" && (
        <div className="mt-2 text-red-600 font-bold"><X className="inline-block h-4 w-4 align-[-3px]" /> Try again</div>
      )}
    </div>
  );
}
