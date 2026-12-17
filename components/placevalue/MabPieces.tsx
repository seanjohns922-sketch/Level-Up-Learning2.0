import type { ReactNode } from "react";

/** A ten rod: ten one-cubes joined in a column, so it can be counted as ten. */
export function TenRod({ height = 120, width = 26 }: { height?: number; width?: number }) {
  const cube = height / 10;
  return (
    <span
      aria-hidden
      className="block rounded-[4px] border-2 border-[#0e7490] bg-[#67e8f9]"
      style={{ width, height, backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${cube - 2}px, #0e7490 ${cube - 2}px ${cube}px)` }}
    />
  );
}

/** A hundred flat: ten ten-rods side by side, ruled into 100 small squares. */
export function HundredFlat({ size = 72 }: { size?: number }) {
  const cell = size / 10;
  const line = `#047857 ${cell - 1}px ${cell}px`;
  return (
    <span
      aria-hidden
      className="block rounded-[4px] border-2 border-[#047857] bg-[#6ee7b7]"
      style={{ width: size, height: size, backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${cell - 1}px, ${line}), repeating-linear-gradient(to right, transparent 0 ${cell - 1}px, ${line})` }}
    />
  );
}

export function OneCube() {
  return <span aria-hidden className="block h-[26px] w-[26px] rounded-[4px] border-2 border-[#b45309] bg-[#fcd34d]" />;
}

/** One side of a Tens | Ones mat. With a target id, pieces can be dropped on it. */
export function MatColumn({ place, target, children, empty }: { place: "tens" | "ones"; target?: string; children: ReactNode; empty?: string }) {
  return (
    <div data-drop-target={target} className="flex min-h-[220px] flex-col gap-2.5 rounded-xl border-[2.5px] border-[#cdebe4] bg-[#f8fdfc] px-4 py-3">
      <div className={`text-[18px] font-extrabold uppercase ${place === "tens" ? "text-[#0e7490]" : "text-[#b45309]"}`}>{place}</div>
      {children}
      {empty ? <div className="text-base font-semibold text-[#6b8f88]">{empty}</div> : null}
    </div>
  );
}
