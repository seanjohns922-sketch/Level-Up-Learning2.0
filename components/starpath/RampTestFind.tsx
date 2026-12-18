"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { benchResult, benchSentence, type BenchTest } from "@/lib/starpath-level3-hands-on";
import type { StarpathObjectSceneItem } from "@/data/activities/year1/practice-task";

const BENCH_STYLE = (
  <style>{`
    @keyframes sp-bench-roll { 0%{transform:translate(0,0) rotate(0)} 100%{transform:translate(150%,58%) rotate(300deg)} }
    @keyframes sp-bench-stay { 0%,100%{transform:rotate(0)} 30%{transform:rotate(-4deg)} 60%{transform:rotate(3deg)} }
    @keyframes sp-bench-stack { 0%{transform:translateY(-120%);opacity:0} 60%{transform:translateY(0);opacity:1} 100%{transform:translateY(0)} }
    @keyframes sp-bench-topple { 0%{transform:translateY(-120%);opacity:0} 45%{transform:translateY(0);opacity:1} 100%{transform:translate(90%,70%) rotate(80deg);opacity:0} }
    .sp-bench-roll{animation:sp-bench-roll .9s ease-in forwards}
    .sp-bench-stay{animation:sp-bench-stay .6s ease-in-out}
    .sp-bench-stack{animation:sp-bench-stack .6s ease-out forwards}
    .sp-bench-topple{animation:sp-bench-topple .9s ease-in forwards}
    @media (prefers-reduced-motion: reduce){.sp-bench-roll,.sp-bench-stay,.sp-bench-stack,.sp-bench-topple{animation:none}}
  `}</style>
);

type Results = Record<string, Partial<Record<BenchTest, boolean>>>;
type Run = { id: string; test: BenchTest; result: boolean; nonce: number };

function Art({ svg, className }: { svg: string; className: string }) {
  return <span className={`${className} [&>svg]:h-full [&>svg]:w-full`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}

function Tick({ label, value }: { label: string; value: boolean | undefined }) {
  return (
    <span className="flex items-center justify-between gap-2 rounded-md bg-violet-50 px-2 py-0.5 text-[12px] font-black">
      <span className="text-slate-600">{label}</span>
      <span className={value === undefined ? "text-slate-400" : value ? "text-emerald-700" : "text-rose-700"}>{value === undefined ? "test it" : value ? "yes" : "no"}</span>
    </span>
  );
}

/**
 * Test it on the ramp (Starpath Level 3 "which object is best?" for jobs about rolling or stacking):
 * drag any object onto the ramp (does it roll?) or the pad (does another stack on it?). The result
 * plays out, ticks on that object's card and is said in words. Then the child taps the best object,
 * exactly as before: a tap on a card (or Enter) still chooses it. Testing is optional.
 */
export default function RampTestFind({ scene, wrongId, onChoose }: { scene: StarpathObjectSceneItem[]; wrongId: string | null; onChoose: (id: string) => void }) {
  const [results, setResults] = useState<Results>({});
  const [run, setRun] = useState<Run | null>(null);
  const nameOf = (item: StarpathObjectSceneItem) => item.spaceName ?? item.label;

  const test = (item: StarpathObjectSceneItem, bench: BenchTest) => {
    const result = benchResult(item.id, bench);
    setResults((current) => ({ ...current, [item.id]: { ...current[item.id], [bench]: result } }));
    setRun((current) => ({ id: item.id, test: bench, result, nonce: (current?.nonce ?? 0) + 1 }));
  };
  const runItem = run ? scene.find((item) => item.id === run.id) ?? null : null;
  const sentence = run && runItem ? benchSentence(nameOf(runItem), run.test, run.result) : null;

  const station = (bench: BenchTest) => {
    const active = run?.test === bench && runItem;
    return (
      <div data-drop-target={`bench-${bench}`} data-bench={bench}
        className="relative h-[150px] overflow-hidden rounded-2xl border-2 border-dashed border-violet-300 bg-[linear-gradient(#f5f3ff,#ede9fe)] transition data-[drag-over]:border-solid data-[drag-over]:border-violet-600 data-[drag-over]:shadow-[0_0_0_5px_rgba(124,58,237,0.18)]">
        <span className="absolute left-3 top-2 text-[12px] font-black uppercase tracking-[0.12em] text-violet-700">{bench === "roll" ? "Ramp: does it roll?" : "Pad: does it stack?"}</span>
        {bench === "roll"
          ? <svg viewBox="0 0 300 150" className="absolute inset-0 h-full w-full" aria-hidden><path d="M 20 70 L 280 140 L 20 140 Z" fill="#c4b5fd" stroke="#7c3aed" strokeWidth={3} /></svg>
          : <div className="absolute bottom-3 left-1/2 h-3 w-40 -translate-x-1/2 rounded-full bg-violet-400" />}
        {active ? (
          bench === "roll" ? (
            <Art key={run.nonce} svg={runItem.svg} className={`absolute left-[8%] top-[22%] block h-14 w-14 ${run.result ? "sp-bench-roll" : "sp-bench-stay"}`} />
          ) : (
            <div key={run.nonce} className="absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col-reverse items-center">
              <Art svg={runItem.svg} className="block h-14 w-14" />
              <Art svg={runItem.svg} className={`-mb-5 block h-14 w-14 ${run.result ? "sp-bench-stack" : "sp-bench-topple"}`} />
            </div>
          )
        ) : null}
      </div>
    );
  };

  return (
    <div className="space-y-4" data-ramp-test>
      <div className="mx-auto grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-3">
        {scene.map((item) => (
          <div key={item.id} className="relative">
            <DragPiece label={`${nameOf(item)}. Drag it to the ramp or the pad to test it, or tap to choose it`}
              accepts={(target) => target.startsWith("bench-")}
              onPlace={(target) => (target === null ? onChoose(item.id) : test(item, target.slice("bench-".length) as BenchTest))}
              className={`flex min-h-32 w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg ${wrongId === item.id ? "sp-obj-shake border-rose-400 bg-rose-50" : "border-violet-200 bg-white"}`}>
              <Art svg={item.svg} className="block h-20 w-20 sm:h-24 sm:w-24" />
              <span className="text-[13px] font-black text-indigo-950">{nameOf(item)}</span>
              <span className="mt-1 flex w-full flex-col gap-1">
                <Tick label="Rolls" value={results[item.id]?.roll} />
                <Tick label="Stacks" value={results[item.id]?.stack} />
              </span>
            </DragPiece>
            <OptionReadAloudButton text={nameOf(item)} className="absolute right-1.5 top-1.5" />
          </div>
        ))}
      </div>
      <div className="mx-auto grid max-w-3xl grid-cols-2 gap-4">
        {station("roll")}
        {station("stack")}
      </div>
      {sentence ? <p className="m-0 text-center text-base font-black text-violet-800" aria-live="polite">{sentence}</p> : null}
      <p className="m-0 text-center text-sm font-semibold text-slate-600">Drag an object onto the ramp or the pad to test it. Then tap the best one.</p>
      {BENCH_STYLE}
    </div>
  );
}
