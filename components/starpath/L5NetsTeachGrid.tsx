import OptionReadAloudButton from "@/components/OptionReadAloudButton";

// The six cube-face colours, matching the net engine's FACE_META.
const FACE = { top: "#f59e0b", bottom: "#7c3aed", back: "#f43f5e", front: "#06b6d4", right: "#10b981", left: "#3b82f6" };

// A little cross net: colours laid out so the folded cube's faces read correctly.
function CrossNet() {
  const cells: Record<string, string> = { "0:1": FACE.top, "1:0": FACE.left, "1:1": FACE.front, "1:2": FACE.right, "2:1": FACE.bottom, "3:1": FACE.back };
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(3, 26px)" }}>
      {Array.from({ length: 12 }, (_, index) => {
        const key = `${Math.floor(index / 3)}:${index % 3}`;
        const colour = cells[key];
        return <div key={index} className="h-[26px] w-[26px] rounded-[4px]" style={colour ? { background: colour, border: "2px solid rgba(255,255,255,0.7)" } : undefined} />;
      })}
    </div>
  );
}

// A small 2.5D cube built from three visible faces.
function MiniCube() {
  return (
    <div className="relative h-16 w-16" style={{ perspective: 260 }}>
      <div className="absolute inset-0" style={{ transformStyle: "preserve-3d", transform: "rotateX(-24deg) rotateY(-32deg)" }}>
        <div className="absolute inset-0 rounded-[4px]" style={{ background: FACE.front, border: "2px solid rgba(255,255,255,0.7)", transform: "translateZ(32px)" }} />
        <div className="absolute inset-0 rounded-[4px]" style={{ background: FACE.right, border: "2px solid rgba(255,255,255,0.7)", transform: "rotateY(90deg) translateZ(32px)" }} />
        <div className="absolute inset-0 rounded-[4px]" style={{ background: FACE.top, border: "2px solid rgba(255,255,255,0.7)", transform: "rotateX(90deg) translateZ(32px)" }} />
      </div>
    </div>
  );
}

function Card({ readAloud, title, tip, children }: { readAloud: string; title: string; tip: string; children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-52 flex-col items-center justify-center rounded-2xl border-2 border-white bg-white/90 p-3 text-center shadow-sm">
      <OptionReadAloudButton text={readAloud} className="absolute right-2 top-2" />
      <div className="flex flex-1 items-center justify-center gap-3">{children}</div>
      <div className="mt-2 text-base font-black text-indigo-950">{title}</div>
      <div className="mt-1 text-xs font-semibold leading-5 text-slate-600">{tip}</div>
    </div>
  );
}

const EDGE = "rgba(255,255,255,0.75)";
// A triangular prism's net: three rectangles side by side, an end triangle on the top and bottom of the middle one.
function PrismNet() {
  const w = 24, h = 44, t = Math.round((w * Math.sqrt(3)) / 2), x0 = 6, y0 = 6 + t;
  return (
    <svg viewBox={`0 0 ${3 * w + 12} ${h + 2 * t + 12}`} className="h-28 w-auto" aria-hidden="true">
      {[0, 1, 2].map((i) => <rect key={i} x={x0 + i * w} y={y0} width={w} height={h} fill={i === 1 ? FACE.front : FACE.right} stroke={EDGE} strokeWidth="1.5" />)}
      <polygon points={`${x0 + w},${y0} ${x0 + 2 * w},${y0} ${x0 + 1.5 * w},${y0 - t}`} fill={FACE.top} stroke={EDGE} strokeWidth="1.5" />
      <polygon points={`${x0 + w},${y0 + h} ${x0 + 2 * w},${y0 + h} ${x0 + 1.5 * w},${y0 + h + t}`} fill={FACE.top} stroke={EDGE} strokeWidth="1.5" />
    </svg>
  );
}

// A square-based pyramid's net: a square with a triangle on each edge.
function PyramidNet() {
  const b = 32, t = 28, c = 6 + t;
  return (
    <svg viewBox={`0 0 ${b + 2 * t + 12} ${b + 2 * t + 12}`} className="h-28 w-28" aria-hidden="true">
      <rect x={c} y={c} width={b} height={b} fill={FACE.left} stroke={EDGE} strokeWidth="1.5" />
      {[
        `${c},${c} ${c + b},${c} ${c + b / 2},${c - t}`,
        `${c},${c + b} ${c + b},${c + b} ${c + b / 2},${c + b + t}`,
        `${c},${c} ${c},${c + b} ${c - t},${c + b / 2}`,
        `${c + b},${c} ${c + b},${c + b} ${c + b + t},${c + b / 2}`,
      ].map((points) => <polygon key={points} points={points} fill={FACE.top} stroke={EDGE} strokeWidth="1.5" />)}
    </svg>
  );
}

/** Lessons about solids show a prism's and a pyramid's net; the other net lessons show the cube. */
export default function L5NetsTeachGrid({ focus }: { focus?: string }) {
  if (focus === "solids") return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
      <Card readAloud="A triangular prism's net has three rectangles and two triangles. A prism has two matching ends joined by rectangles." title="A prism: two matching ends" tip="3 rectangles and 2 triangles fold into a triangular prism.">
        <div className="rounded-xl bg-[#0b0a24] p-2"><PrismNet /></div>
      </Card>
      <Card readAloud="A square-based pyramid's net has one square and four triangles. The triangles fold up and meet at one point." title="A pyramid: triangles meet at a point" tip="1 square and 4 triangles fold into a square-based pyramid.">
        <div className="rounded-xl bg-[#0b0a24] p-2"><PyramidNet /></div>
      </Card>
    </div>
  );
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
      <Card readAloud="A net is a flat shape that folds into a solid. Unfold a cube and you get six squares joined edge to edge." title="A net unfolds a solid" tip="Unfold a cube and you get a flat net of six faces.">
        <div className="rounded-xl bg-[#0b0a24] p-2"><CrossNet /></div>
        <span className="text-2xl font-black text-cyan-500">&rarr;</span>
        <div className="rounded-xl bg-[#0b0a24] p-2"><MiniCube /></div>
      </Card>
      <Card readAloud="The six faces fold up edge to edge. It only works if no two faces land on the same spot." title="It folds with no overlaps" tip="Six faces must fold up without overlapping.">
        <div className="rounded-xl bg-[#0b0a24] p-2"><MiniCube /></div>
      </Card>
    </div>
  );
}
