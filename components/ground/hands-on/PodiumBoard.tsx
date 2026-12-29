"use client";

import DragPiece from "@/components/drag/DragPiece";

/**
 * Order numbers on a podium: each number in the tray is dragged onto a step (or tapped to fill the
 * next empty step), and a placed number is tapped to lift it off again. The steps rise or fall with
 * the order asked for, so the biggest number sits highest when ordering from most. Every podium
 * names its ends "Least" and "Most".
 */
export default function PodiumBoard({ tray, steps, descending, onPlace, onLift }: {
  /** The numbers to place, in the order they wait. */
  tray: number[];
  /** What sits on each step, first to last. */
  steps: Array<number | null>;
  descending: boolean;
  onPlace: (value: number, step: number) => void;
  onLift: (step: number) => void;
}) {
  const [first, last] = descending ? ["Most", "Least"] : ["Least", "Most"];
  const place = (value: number, step: number | null) => {
    const index = step ?? steps.indexOf(null);
    if (index >= 0 && steps[index] === null) onPlace(value, index);
  };
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-center gap-3">
        {steps.map((value, step) => (
          <div key={step} className="flex w-28 flex-col items-center gap-1">
            <div className="h-7 text-lg font-black text-teal-900">{step === 0 ? first : step === steps.length - 1 ? last : ""}</div>
            <div
              data-drop-target={value === null ? `step-${step}` : undefined}
              className="grid w-full place-items-center rounded-t-xl border-2 border-amber-500 bg-gradient-to-b from-amber-200 to-amber-400 data-[drag-over]:ring-4 data-[drag-over]:ring-teal-300"
              style={{ height: 64 + (descending ? steps.length - 1 - step : step) * 22 }}
            >
              {value === null ? <span className="text-base font-extrabold text-amber-900/70">{step + 1}{["st", "nd", "rd"][step] ?? "th"}</span> : (
                <button type="button" aria-label={`Take ${value} off`} onClick={() => onLift(step)} className="grid h-14 w-16 place-items-center rounded-xl bg-white text-3xl font-black text-teal-900 shadow">{value}</button>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-center gap-3">
        {tray.filter((value) => !steps.includes(value)).map((value) => (
          <DragPiece key={value} label={`Number ${value}`} accepts={(target) => target.startsWith("step-")} onPlace={(target) => place(value, target ? Number(target.slice(5)) : null)} className="grid h-20 w-20 place-items-center rounded-2xl border-2 border-b-[6px] border-teal-400 bg-white text-4xl font-black text-teal-900">
            {value}
          </DragPiece>
        ))}
      </div>
    </div>
  );
}
