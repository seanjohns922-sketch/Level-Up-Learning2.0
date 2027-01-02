"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { DragCheckButton, DragSecondaryButton, NumberBox } from "@/components/drag/DragTaskKit";
import { matColumns, MatColumn, PLACE_TITLE } from "@/components/level3/hands-on/PlaceMat";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import {
  columnNeedsTrade,
  currentColumn,
  expectedDigit,
  placeCount,
  singularPlace,
  startColumn,
  tradeColumn,
  tradedFrom,
  writeDigit,
  type ColumnPlace,
  type ColumnPlan,
  type ColumnState,
} from "@/lib/level3-hands-on";

const LETTER: Record<ColumnPlace, string> = { thousands: "Th", hundreds: "H", tens: "T", ones: "O" };
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

type Note = { tone: "info" | "warn" | "good"; label: string; text: string };

/**
 * Trade across a zero (Level 3 Week 5): the long addition or subtraction is worked on a
 * place-value mat beside the written column, and the two move in step. A hundred dragged onto the
 * Tens column (or the Trade a hundred button) breaks into 10 tens and the written 5 is crossed to 4
 * and the 0 to 10, at the same moment. A column's answer box stays locked until the column has
 * enough to take away (or, adding, fewer than 10), so a child can never write 9 - 4 for 4 - 9.
 * Each digit is checked as it is typed; in Lesson 3 the answer is checked by adding back before
 * the score goes up. The question, its numbers and its answer are the lesson's own.
 */
export default function ColumnTrade({ plan, onCorrect, onWrong }: {
  plan: ColumnPlan;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [state, setState] = useState<ColumnState>(() => startColumn(plan));
  const [note, setNote] = useState<Note | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const [glow, setGlow] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [wrongColumn, setWrongColumn] = useState<number | null>(null);
  const [checkTyped, setCheckTyped] = useState("");
  const [checkState, setCheckState] = useState<"open" | "wrong" | "right">("open");
  const [locked, setLocked] = useState(false);

  const { places, operation, top, bottom } = plan;
  const sign = operation === "-" ? "−" : "+";
  const column = currentColumn(state);
  const here = places[column];
  const needsTrade = columnNeedsTrade(plan, state);
  const finished = column < 0;
  const topValue = Number(top.join(""));
  const bottomValue = Number(bottom.join(""));
  const sum = `${topValue} ${sign} ${bottomValue}`;
  const subtracting = operation === "-";

  function trade(from: number) {
    if (locked || finished) return;
    const result = tradeColumn(plan, state, from);
    if (!result.ok) {
      setGlow(result.glow ?? null);
      setNote({ tone: "warn", label: here ? PLACE_TITLE[here] : "", text: result.reason });
      return;
    }
    const next = result.state;
    const into = subtracting ? from + 1 : from - 1;
    setState(next);
    setFresh(into);
    setGlow(null);
    setWrongColumn(null);
    const nowEnough = !columnNeedsTrade(plan, next);
    const fromPlace = places[from]!;
    const intoPlace = places[into]!;
    const said = subtracting
      ? `1 ${singularPlace(fromPlace)} = 10 ${intoPlace}.`
      : `10 ${fromPlace} = 1 ${singularPlace(intoPlace)}.`;
    setNote({
      tone: "info",
      label: PLACE_TITLE[here!],
      text: nowEnough
        ? subtracting
          ? `${said} Now ${placeCount(here!, next.mat[column]!)}. Enough to take away ${bottom[column]}.`
          : `${said} ${placeCount(here!, next.mat[column]!)} left in the ${here} column.`
        : `${said} Now trade a ${singularPlace(places[column - 1]!)}.`,
    });
  }

  function tapLocked(index: number) {
    if (index !== column || !needsTrade) return;
    setGlow(index);
    setNote({
      tone: "warn",
      label: PLACE_TITLE[here!],
      text: subtracting
        ? `Not yet. ${state.mat[index]} − ${bottom[index]} needs more ${here}. Trade first.`
        : `Not yet. ${state.mat[index]} ${here} is 10 or more. Trade 10 ${here} first.`,
    });
  }

  function write(value: string) {
    setTyped(value);
    if (!value || locked || finished || needsTrade) return;
    const digit = Number(value);
    const result = writeDigit(plan, state, digit);
    if (!result.right) {
      // A wrong digit is the task's wrong answer, as it always was; the mat recounts the column.
      setWrongColumn(column);
      setLocked(true);
      const expected = expectedDigit(plan, state, column);
      setNote({
        tone: "warn",
        label: PLACE_TITLE[here!],
        text: subtracting
          ? `Count the ${here} again: ${state.mat[column]} − ${bottom[column]} = ${expected}.`
          : `Count the ${here} again: there are ${state.mat[column]} ${here} on the mat.`,
      });
      onWrong?.(`${digit} in the ${here} column`);
      return;
    }
    const next = result.state;
    setState(next);
    setTyped("");
    setFresh(null);
    setGlow(null);
    setWrongColumn(null);
    const nextColumn = currentColumn(next);
    const did = subtracting
      ? `${state.mat[column]} − ${bottom[column]} = ${digit}. ${capital(placeCount(here!, bottom[column]!))} taken away, ${digit} left.`
      : `${digit} ${here} written.`;
    if (nextColumn >= 0) {
      const nextPlace = places[nextColumn]!;
      const nextNeeds = columnNeedsTrade(plan, next, nextColumn);
      setNote({
        tone: "good",
        label: `${PLACE_TITLE[here!]} ✓`,
        text: `${did} Now the ${nextPlace}${nextNeeds ? (subtracting ? `: ${next.mat[nextColumn]} − ${bottom[nextColumn]}? Not enough ${nextPlace}.` : `: ${next.mat[nextColumn]} ${nextPlace} is 10 or more. Trade first.`) : "."}`,
      });
      return;
    }
    const answer = plan.answer;
    if (plan.check) {
      setNote({ tone: "good", label: "Done", text: `${sum} = ${answer}. Now check it: add ${answer} and ${bottomValue}.` });
      return;
    }
    setNote({ tone: "good", label: "Done", text: `${sum} = ${answer}. The mat shows ${answer} too.` });
    setLocked(true);
    onCorrect?.(String(answer));
  }

  function check() {
    if (!checkTyped || checkState === "right") return;
    if (Number(checkTyped) === topValue) {
      setCheckState("right");
      setLocked(true);
      setNote({ tone: "good", label: "Done", text: `${sum} = ${plan.answer}. The mat shows ${plan.answer} too.` });
      onCorrect?.(String(plan.answer));
      return;
    }
    // The subtraction is already right; a slip in the check is shown, never marked.
    setCheckState("wrong");
    setNote({ tone: "warn", label: "Check", text: `Not quite. Add ${plan.answer} + ${bottomValue} again, ones first. It should make the number you started with.` });
  }

  const start = note ?? {
    tone: "info" as const,
    label: here ? PLACE_TITLE[here] : "",
    text: needsTrade
      ? subtracting
        ? `Start with the ${here}. ${state.mat[column]} − ${bottom[column]}? Not enough ${here}.`
        : `Start with the ${here}. ${top[column]} + ${bottom[column]} = ${state.mat[column]} ${here}: that is 10 or more.`
      : subtracting
        ? `Start with the ${here}. ${state.mat[column]} − ${bottom[column]}: type it in the ${here} box.`
        : `Start with the ${here}. ${top[column]} + ${bottom[column]} = ${state.mat[column]}: type it in the ${here} box.`,
  };

  // Subtraction: the newest value of each crossed digit sits above it, older ones crossed too.
  const above = (index: number) => {
    if (subtracting) {
      const values = state.history[index]!;
      return values.slice(1).map((value, at, list) => (
        <span key={at} className={at < list.length - 1 ? "text-[#c2410c]/70 line-through decoration-2" : "text-[#c2410c]"}>{value}</span>
      ));
    }
    return state.carries[index] ? <span className="text-[#c2410c]">{state.carries[index]}</span> : null;
  };

  const tradeButtons: Array<{ from: number; label: string }> = subtracting
    ? places.slice(0, -1).map((place, from) => ({ from, label: `Trade a ${singularPlace(place)}` }))
    : places.slice(1).map((place, index) => ({ from: index + 1, label: `Trade 10 ${place}` }));
  const traded = (from: number) => (subtracting ? tradedFrom(state, from) : state.carries[from - 1]! > 0);

  const caption = (index: number, place: ColumnPlace) => {
    const count = state.mat[index]!;
    if (subtracting && state.written[index] !== null) return `${count} − ${bottom[index]} = ${placeCount(place, state.written[index]!)} left`;
    if (subtracting && state.history[index]!.length > 1) {
      const values = state.history[index]!;
      const was = values[values.length - 2]!;
      return count > was ? `${was} + 10 = ${placeCount(place, count)}` : `${was} − 1 = ${placeCount(place, count)}`;
    }
    if (!subtracting && state.written[index] === null && index === column) {
      const total = top[index]! + bottom[index]! + state.carries[index]!;
      const added = `${top[index]} + ${bottom[index]}${state.carries[index] ? ` + ${state.carries[index]}` : ""} = ${total}`;
      return total === count ? `${added} ${place}` : `${added}. Traded 10: ${placeCount(place, count)}`;
    }
    return placeCount(place, count);
  };

  const tone = start.tone === "warn" ? "bg-[#fff7ed] text-[#9a3412]" : "bg-[#f0fbf8] text-[#0f2f2a]";

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="grid min-w-0 gap-2.5" style={{ gridTemplateColumns: matColumns(places) }}>
          {places.map((place, index) => {
            const count = state.mat[index]!;
            const into = subtracting ? places[index + 1] : places[index - 1];
            const canTrade = !locked && !finished && (subtracting ? index < column : index === column) && count > 0;
            const warn = glow === index || wrongColumn === index;
            return (
              <MatColumn
                key={place}
                place={place}
                count={count}
                caption={caption(index, place)}
                tone={warn ? "warn" : index === column ? "active" : state.written[index] !== null ? "done" : "plain"}
                faded={subtracting && state.written[index] !== null ? bottom[index]! : 0}
                glowing={(at) => fresh === index && (subtracting ? at >= count - 10 : at === count - 1)}
                tradeInto={canTrade ? into : undefined}
                tradeLabel={into ? (subtracting
                  ? `A ${singularPlace(place)}. Drag it to ${PLACE_TITLE[into]}, or tap it, to trade it for 10 ${into}`
                  : `A ${singularPlace(place)}. Drag it to ${PLACE_TITLE[into]}, or tap it, to trade 10 ${place} for 1 ${singularPlace(into)}`) : undefined}
                onTrade={() => trade(index)}
                emptyNote={glow === index ? `No ${place} to trade` : "empty"}
              />
            );
          })}
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl border-[2.5px] border-[#cdebe4] bg-white px-4 py-3" data-written-column>
          <div className="grid gap-x-2 font-[family-name:var(--font-display)] font-black text-[#0f2f2a]" style={{ gridTemplateColumns: `40px repeat(${places.length}, 54px)` }}>
            <span />
            {places.map((place) => <span key={place} className="text-center text-[13px] text-[#3f5f59]">{LETTER[place]}</span>)}
            <span />
            {places.map((place, index) => <span key={place} className="flex h-[26px] items-end justify-center gap-1 text-[18px] leading-none">{above(index)}</span>)}
            <span />
            {places.map((place, index) => {
              const crossed = subtracting && state.history[index]!.length > 1;
              const blank = top.slice(0, index + 1).every((digit) => digit === 0) && index < places.length - 1;
              return (
                <span key={place} className={`grid h-[52px] place-items-center rounded-lg text-[38px] ${crossed ? "text-[#94a3b8] line-through decoration-[#c2410c] decoration-[3px]" : ""} ${glow === index ? "ring-[3px] ring-[#f59e0b]" : ""}`}>
                  {blank ? "" : top[index]}
                </span>
              );
            })}
            <span className="grid h-[52px] place-items-center text-[38px]">{sign}</span>
            {places.map((place, index) => {
              const blank = bottom.slice(0, index + 1).every((digit) => digit === 0) && index < places.length - 1;
              return <span key={place} className="grid h-[52px] place-items-center text-[38px]">{blank ? "" : bottom[index]}</span>;
            })}
            <span className="col-span-full my-1 h-[4px] rounded-full bg-[#9fd9cf]" />
            <span />
            {places.map((place, index) => {
              const done = state.written[index];
              if (done !== null) {
                return <span key={place} className="grid h-[70px] w-[54px] place-items-center rounded-xl border-[2.5px] border-[#16a34a] bg-[#dcfce7] text-[30px] text-[#14532d]">{done}</span>;
              }
              if (index === column && !needsTrade && !finished) {
                return (
                  <span key={place} className={`rounded-xl ${wrongColumn === index ? "[&_input]:border-[#ea580c] [&_input]:bg-[#fff7ed]" : ""}`}>
                    <NumberBox value={typed} onChange={(value) => write(value.slice(-1))} label={`${PLACE_TITLE[place]} answer`} disabled={locked} width="w-[54px]" />
                  </span>
                );
              }
              return (
                <button
                  key={place}
                  type="button"
                  aria-label={`${PLACE_TITLE[place]} answer box, locked`}
                  onClick={() => tapLocked(index)}
                  className={`grid h-[70px] w-[54px] place-items-center rounded-xl border-2 border-[#cdebe4] bg-[#f1f5f4] text-[#6b8f88] ${glow === index && index === column ? "animate-[lul_wrong_shake_0.35s_ease-in-out] border-[#ea580c]" : ""}`}
                >
                  <Lock className="h-5 w-5" aria-hidden />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className={`flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 ${tone}`}>
        <span className="w-[90px] text-[13px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">{start.label}</span>
        <span aria-live="polite" className="min-w-[220px] flex-1 text-[18px] font-bold">{start.text}</span>
        <ReadAloudBtn text={start.text} />
        {!finished ? tradeButtons.map(({ from, label }) => (
          <DragSecondaryButton key={from} onClick={() => trade(from)} disabled={locked}>{label}{traded(from) ? " ✓" : ""}</DragSecondaryButton>
        )) : null}
      </div>

      {finished && plan.check ? (
        <div className="flex flex-wrap items-center gap-3 px-1">
          <span className="font-[family-name:var(--font-display)] text-[26px] font-black text-[#0f2f2a]">Check: {plan.answer} + {bottomValue} =</span>
          <span className={checkState === "wrong" ? "rounded-xl [&_input]:border-[#ea580c] [&_input]:bg-[#fff7ed]" : checkState === "right" ? "rounded-xl [&_input]:border-[#16a34a] [&_input]:bg-[#dcfce7]" : ""}>
            <NumberBox value={checkTyped} onChange={(value) => { setCheckTyped(value); if (checkState === "wrong") setCheckState("open"); }} label="Check by adding back" disabled={checkState === "right"} onEnter={check} width="w-[130px]" />
          </span>
          {checkState !== "right" ? <DragCheckButton onClick={check} disabled={!checkTyped} /> : <span className="text-[17px] font-bold text-[#166534]">Adding back gives {topValue}. It checks out.</span>}
        </div>
      ) : null}
    </div>
  );
}
