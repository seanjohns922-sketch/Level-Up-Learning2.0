"use client";

import { Volume2 } from "lucide-react";
import { useMemo, useState } from "react";
import AddDotsMatch from "@/components/week5/AddDotsMatch";
import PartPartWhole from "@/components/week5/PartPartWhole";
import MentalAdd from "@/components/week5/MentalAdd";
import SubtractTakeAway from "@/components/week6/SubtractTakeAway";
import SubtractMoveToTaken from "@/components/week6/SubtractMoveToTaken";
import SubtractMissingPart from "@/components/week6/SubtractMissingPart";
import DoubleIt from "@/components/week11/DoubleIt";
import NearDouble from "@/components/week11/NearDouble";
import DoubleDetective from "@/components/week11/DoubleDetective";
import ShareDrag from "@/components/week9/ShareDrag";
import ShareDeal from "@/components/week9/ShareDeal";
import ShareFair from "@/components/week9/ShareFair";
import TapGroupsSkipCount from "@/components/week10/TapGroupsSkipCount";
import BuildGroupsSkipCount from "@/components/week10/BuildGroupsSkipCount";
import ChooseSkipCount from "@/components/week10/ChooseSkipCount";
import { speak } from "@/lib/speak";
import { choiceSlot } from "@/lib/choice-order";
import { makeShareFairSplit } from "@/data/activities/year1/week9";

/** A whole number from 0 to count - 1. */
type Draw = (count: number) => number;

const randomDraw: Draw = (count) => Math.floor(Math.random() * count);

/** Draws fixed by `seed`, so a re-render (the Read button, a wrong answer) keeps the same question. */
function seededDraws(seed: string): Draw {
  let next = 0;
  return (count) => choiceSlot(`${seed}:${next++}`, count);
}

function randInt(draw: Draw, min: number, max: number) {
  return min + draw(max - min + 1);
}

type Area = "Addition" | "Subtraction" | "Doubles" | "Sharing" | "Grouping";

function buildOptions(answer: number, draw: Draw = randomDraw, max = 20) {
  const set = new Set<number>([answer]);
  while (set.size < 4) {
    const n = Math.max(0, Math.min(max, answer + randInt(draw, -3, 3)));
    set.add(n);
  }
  const options = Array.from(set);
  for (let index = options.length - 1; index > 0; index -= 1) {
    const swap = draw(index + 1);
    [options[index], options[swap]] = [options[swap]!, options[index]!];
  }
  return options;
}

function randEvenShare(draw: Draw, totalMin: number, totalMax: number, groupsMin: number, groupsMax: number) {
  const groups = randInt(draw, groupsMin, groupsMax);
  const each = randInt(draw, Math.ceil(totalMin / groups), Math.floor(totalMax / groups));
  return { total: groups * each, groups };
}

export default function TargetedRevision({
  onCorrect,
  onWrong,
}: {
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string | number | null, correctAnswer?: string | null) => void;
}) {
  const areas: Area[] = ["Addition", "Subtraction", "Doubles", "Sharing", "Grouping"];
  const [area, setArea] = useState<Area | null>(null);
  const [step, setStep] = useState<"select" | "booster" | "fix" | "missing">("select");
  const [boosterIdx, setBoosterIdx] = useState(0);
  const [boosterSeed, setBoosterSeed] = useState(0);
  const [sessionSeed] = useState(() => String(Math.random()));
  const boosterCount = 6;

  const fixPrompt = "12 − 8 = 6";
  const fixIsCorrect = false;
  const [fixStage, setFixStage] = useState<"check" | "solve">("check");
  const fixAnswer = 4;
  const fixOptions = useMemo(() => buildOptions(fixAnswer), []);

  const missPrompt = "15 − 7";
  const missOptions = [5, 7, 3, 4];
  const missAnswer = 5;

  function advanceBooster() {
    if (boosterIdx + 1 >= boosterCount) setStep("fix");
    else {
      setBoosterIdx((i) => i + 1);
      setBoosterSeed((s) => s + 1);
    }
  }

  function chooseFix(choice: "correct" | "incorrect") {
    if ((choice === "correct") === fixIsCorrect) {
      if (fixIsCorrect) setStep("missing");
      else setFixStage("solve");
    } else {
      onWrong?.(choice === "correct" ? "Correct" : "Not correct", "Not correct");
    }
  }

  function chooseFixSolve(opt: number) {
    if (opt === fixAnswer) setStep("missing");
    else onWrong?.(opt, String(fixAnswer));
  }

  function chooseMissing(opt: number) {
    if (opt === missAnswer) onCorrect?.();
    else onWrong?.(opt, String(missAnswer));
  }

  function renderBooster() {
    if (!area) return null;
    const draw = seededDraws(`${sessionSeed}:${area}:${boosterSeed}`);

    if (area === "Addition") {
      const mode = boosterSeed % 3;
      if (mode === 0) {
        const a = randInt(draw, 3, 10);
        const b = randInt(draw, 2, 9);
        return (
          <AddDotsMatch
            key={`booster-add-${boosterSeed}`}
            a={a}
            b={b}
            maxDots={20}
            onCorrect={advanceBooster}
            onWrong={() => onWrong?.(null, `${a} dots and ${b} dots`)}
          />
        );
      }
      if (mode === 1) {
        const a = randInt(draw, 3, 9);
        const b = randInt(draw, 3, 9);
        const whole = a + b;
        return (
          <PartPartWhole
            key={`booster-ppw-${boosterSeed}`}
            mode="missingWhole"
            a={a}
            b={b}
            whole={whole}
            onCorrect={advanceBooster}
            onWrong={() => onWrong?.(null, String(whole))}
          />
        );
      }
      const a = randInt(draw, 6, 10);
      const b = randInt(draw, 3, 9);
      const answer = a + b;
      return (
        <MentalAdd
          key={`booster-mental-${boosterSeed}`}
          prompt="Use a strategy to add"
          equation={`${a} + ${b}`}
          strategy="make10"
          a={a}
          b={b}
          options={buildOptions(answer, draw)}
          answer={answer}
          onCorrect={advanceBooster}
          onWrong={() => onWrong?.(null, String(answer))}
        />
      );
    }

    if (area === "Subtraction") {
      const mode = boosterSeed % 3;
      if (mode === 0) {
        const total = randInt(draw, 8, 20);
        const remove = randInt(draw, 2, 9);
        return (
          <SubtractTakeAway
            key={`booster-sub-take-${boosterSeed}`}
            total={total}
            remove={remove}
            mode="takeAway"
            onCorrect={advanceBooster}
            onWrong={() => onWrong?.(null, String(total - remove))}
          />
        );
      }
      if (mode === 1) {
        const total = randInt(draw, 8, 20);
        const remove = randInt(draw, 2, 9);
        return (
          <SubtractMoveToTaken
            key={`booster-sub-move-${boosterSeed}`}
            total={total}
            remove={remove}
            onCorrect={advanceBooster}
            onWrong={() => onWrong?.(null, String(total - remove))}
          />
        );
      }
      const total = randInt(draw, 8, 20);
      const part = randInt(draw, 2, 9);
      const options = buildOptions(total - part, draw).map(String);
      return (
        <SubtractMissingPart
          key={`booster-sub-miss-${boosterSeed}`}
          total={total}
          part={part}
          options={options}
          onCorrect={advanceBooster}
          onWrong={() => onWrong?.(null, String(total - part))}
        />
      );
    }

    if (area === "Doubles") {
      const mode = boosterSeed % 3;
      if (mode === 0) {
        return <DoubleIt key={`booster-double-${boosterSeed}`} onCorrect={advanceBooster} onWrong={onWrong} />;
      }
      if (mode === 1) {
        return <NearDouble key={`booster-near-${boosterSeed}`} onCorrect={advanceBooster} onWrong={onWrong} />;
      }
      return <DoubleDetective key={`booster-detect-${boosterSeed}`} onCorrect={advanceBooster} onWrong={onWrong} />;
    }

    if (area === "Sharing") {
      const mode = boosterSeed % 3;
      if (mode === 0) {
        const { total, groups } = randEvenShare(draw, 6, 20, 2, 5);
        return (
          <ShareDrag
            key={`booster-share-drag-${boosterSeed}`}
            total={total}
            groups={groups}
            onCorrect={advanceBooster}
            onWrong={() => onWrong?.(null, `${total / groups} in each group`)}
          />
        );
      }
      if (mode === 1) {
        const { total, groups } = randEvenShare(draw, 6, 20, 2, 5);
        return (
          <ShareDeal
            key={`booster-share-deal-${boosterSeed}`}
            total={total}
            groups={groups}
            onCorrect={advanceBooster}
            onWrong={() => onWrong?.(null, `${total / groups} in each group`)}
          />
        );
      }
      const { total, groups, distribution, isFair } = makeShareFairSplit(randInt(draw, 2, 4), randInt(draw, 2, 4), draw(2) === 0, draw);
      return (
        <ShareFair
          key={`booster-share-fair-${boosterSeed}`}
          total={total}
          groups={groups}
          distribution={distribution}
          isFair={isFair}
          onCorrect={advanceBooster}
          onWrong={() => onWrong?.(null, isFair ? "Yes" : "No")}
        />
      );
    }

    const mode = boosterSeed % 3;
    if (mode === 0) {
      const groups = randInt(draw, 2, 4);
      const perGroup = randInt(draw, 2, 5);
      const answer = groups * perGroup;
      return (
        <TapGroupsSkipCount
          key={`booster-group-tap-${boosterSeed}`}
          groups={groups}
          perGroup={perGroup}
          options={buildOptions(answer, draw).map(String)}
          answer={String(answer)}
          onCorrect={advanceBooster}
          onWrong={() => onWrong?.(null, String(answer))}
        />
      );
    }
    if (mode === 1) {
      const groups = randInt(draw, 2, 4);
      const perGroup = randInt(draw, 2, 5);
      const total = groups * perGroup;
      return (
        <BuildGroupsSkipCount
          key={`booster-group-build-${boosterSeed}`}
          total={total}
          perGroup={perGroup}
          options={buildOptions(total, draw).map(String)}
          answer={String(total)}
          onCorrect={advanceBooster}
          onWrong={() => onWrong?.(null, String(total))}
        />
      );
    }
    const perGroup = [2, 5, 10][draw(3)];
    const groups = perGroup === 10 ? 2 : randInt(draw, 2, 4);
    const options = ["Count by 2s", "Count by 5s", "Count by 10s"];
    const answer =
      perGroup === 2 ? "Count by 2s" : perGroup === 5 ? "Count by 5s" : "Count by 10s";
    return (
      <ChooseSkipCount
        key={`booster-group-choose-${boosterSeed}`}
        groups={groups}
        perGroup={perGroup}
        options={options}
        answer={answer}
        onCorrect={advanceBooster}
        onWrong={() => onWrong?.(null, answer)}
      />
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      {step === "select" && (
        <>
          <div className="text-lg font-extrabold text-slate-900 mb-2">
            Choose your Practice Area
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {areas.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => {
                  setArea(a);
                  setStep("booster");
                }}
                className="px-4 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold"
              >
                {a}
              </button>
            ))}
          </div>
        </>
      )}

      {step === "booster" && area && (
        <>
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="text-lg font-extrabold text-slate-900">
              Weak Spot Booster • {area}
            </div>
            <button
              type="button"
              onClick={() => speak(`Practise ${area}`)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              <span className="inline-flex items-center gap-1.5"><Volume2 className="h-4 w-4" /> Read</span>
            </button>
          </div>
          <div className="text-sm text-slate-600 mb-2">
            Question {boosterIdx + 1} of {boosterCount}
          </div>
          {renderBooster()}
        </>
      )}

      {step === "fix" && (
        <>
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="text-lg font-extrabold text-slate-900">Fix the Mistake</div>
            <button
              type="button"
              onClick={() => speak(`Is this correct? ${fixPrompt}`)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              <span className="inline-flex items-center gap-1.5"><Volume2 className="h-4 w-4" /> Read</span>
            </button>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mb-3 text-center">
            {fixPrompt}
          </div>

          {fixStage === "check" ? (
            <div className="grid md:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => chooseFix("correct")}
                className="px-4 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold"
              >
                Correct
              </button>
              <button
                type="button"
                onClick={() => chooseFix("incorrect")}
                className="px-4 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold"
              >
                Not correct
              </button>
            </div>
          ) : (
            <>
              <div className="text-sm text-slate-600 mb-2">Solve it:</div>
              <div className="grid gap-2">
                {fixOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => chooseFixSolve(opt)}
                    className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {step === "missing" && (
        <>
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="text-lg font-extrabold text-slate-900">Missing Step</div>
            <button
              type="button"
              onClick={() => speak(`For ${missPrompt}, jump back to 10. What was the first jump?`)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              <span className="inline-flex items-center gap-1.5"><Volume2 className="h-4 w-4" /> Read</span>
            </button>
          </div>
          <div className="text-sm text-slate-600 mb-2">Problem:</div>
          <div className="text-2xl font-extrabold text-slate-900 mb-2 text-center">
            {missPrompt}
          </div>
          <div className="text-sm text-slate-600 mb-3 text-center">
            Jump back to 10, then −2
          </div>
          <div className="text-sm font-bold text-slate-700 mb-2">What was the first jump?</div>
          <div className="grid gap-2">
            {missOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => chooseMissing(opt)}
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
