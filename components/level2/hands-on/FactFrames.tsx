/**
 * A W4 L3 addition fact on a double ten-frame (L2-NN-03): the first number in green on the top row,
 * the second in orange underneath. Equal rows show a double, one counter more shows a near double,
 * and the empty cells on the top row show how many make ten. Nothing to move: the sum is typed.
 */
const CELLS = 10;

function FrameRow({ count, fill, edge, label }: { count: number; fill: string; edge: string; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-10 text-right font-[family-name:var(--font-display)] text-[28px] font-black text-[#0f2f2a]">{count}</span>
      <div role="img" aria-label={label} className="grid grid-cols-10 gap-1.5 rounded-xl border-[2.5px] border-[#cdebe4] bg-white p-2">
        {Array.from({ length: CELLS }, (_, index) => (
          <span key={index} className={`grid h-12 w-12 place-items-center rounded-lg border-2 ${index === 4 ? "mr-2" : ""} border-[#dbeee9] bg-[#f8fdfc]`}>
            {index < count ? <span className="block h-9 w-9 rounded-full shadow-[inset_0_-3px_0_rgba(0,0,0,0.15)]" style={{ background: fill, border: `2px solid ${edge}` }} /> : null}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function FactFrames({ a, b }: { a: number; b: number }) {
  return (
    <div data-fact-frames className="flex flex-col items-center gap-2">
      <FrameRow count={a} fill="#2dd4bf" edge="#0f766e" label={`${a} green counters`} />
      <FrameRow count={b} fill="#fdba74" edge="#ea580c" label={`${b} orange counters`} />
    </div>
  );
}
