"use client";
import { useId } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import type { Algebra8Visual, GraphLine } from "@/data/activities/level8/algebra-visual";
import { algebra8VisualSpeech } from "@/data/activities/level8/algebra-visual";
import { graphAxisTicks, inequalityLineTicks } from "@/lib/number-line-scale";
import { useSvgIds } from "@/lib/svg-ids";

// Level 8 Algebra diagrams. Each one supports the question without showing its answer.
const INK = "#3c2a63", MUTED = "#5b5078", GRID = "#ddd6f3", LINES = ["#7c3aed", "#c2410c", "#0f766e"], NEG = "#dc2626";
const minus = (n: number) => (n < 0 ? `−${-n}` : String(n));

function Graph({ v }: { v: Extract<Algebra8Visual, { kind: "graph" }> }) {
  const clip = useId().replace(/:/g, "");
  const W = 340, H = 310, L = 40, R = W - 14, T = 16, B = H - 34;
  const X = (x: number) => L + ((x - v.xMin) / (v.xMax - v.xMin)) * (R - L);
  const Y = (y: number) => B - ((y - v.yMin) / (v.yMax - v.yMin)) * (B - T);
  const { xs, ys } = graphAxisTicks(v);
  const ax = v.yMin <= 0 && v.yMax >= 0 ? Y(0) : B, ay = v.xMin <= 0 && v.xMax >= 0 ? X(0) : L;
  const ends = (l: GraphLine) =>
    "x" in l ? [X(l.x), Y(v.yMin), X(l.x), Y(v.yMax)] : [X(v.xMin), Y(l.m * v.xMin + l.c), X(v.xMax), Y(l.m * v.xMax + l.c)];
  const region = () => {
    if (!v.shade) return null;
    const l = v.lines[v.shade.line], s = v.shade.side;
    if ("x" in l) return s === "left" ? `${L},${T} ${X(l.x)},${T} ${X(l.x)},${B} ${L},${B}` : `${X(l.x)},${T} ${R},${T} ${R},${B} ${X(l.x)},${B}`;
    const [x1, y1, x2, y2] = ends(l), edge = s === "above" ? T - 400 : B + 400;
    return `${x1},${y1} ${x2},${y2} ${x2},${edge} ${x1},${edge}`;
  };
  // The origin's "0" is left out when the first negative y number would sit on top of it.
  const showOrigin = v.xMin <= 0 && v.yMin <= 0 && !ys.some((y) => y < 0 && Math.abs(Y(y) + 5 - (ax + 18)) < 16);
  const labels = placeLabels(v, { W, H, L, R, T, B, X, Y, xs, ys, ax, ay, showOrigin });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-md" role="img" aria-label={algebra8VisualSpeech(v)}>
      <defs><clipPath id={clip}><rect x={L} y={T} width={R - L} height={B - T} /></clipPath></defs>
      {xs.map((x) => <line key={`gx${x}`} x1={X(x)} x2={X(x)} y1={T} y2={B} stroke={GRID} />)}
      {ys.map((y) => <line key={`gy${y}`} x1={L} x2={R} y1={Y(y)} y2={Y(y)} stroke={GRID} />)}
      {v.shade && <polygon points={region()!} fill={LINES[0]} opacity={0.14} clipPath={`url(#${clip})`} />}
      <line x1={L} x2={R} y1={ax} y2={ax} stroke={INK} strokeWidth={2.2} />
      <line x1={ay} x2={ay} y1={T} y2={B} stroke={INK} strokeWidth={2.2} />
      <g clipPath={`url(#${clip})`}>
        {v.lines.map((l, i) => { const [x1, y1, x2, y2] = ends(l); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={LINES[i % 3]} strokeWidth={3.6} strokeDasharray={v.shade?.line === i && v.shade.strict ? "7 5" : undefined} />; })}
        {v.points?.filter((p) => p.guide).map((p, i) => (
          <g key={`g${i}`} stroke={MUTED} strokeDasharray="4 4" strokeWidth={1.4}>
            <line x1={X(p.x)} x2={X(p.x)} y1={Y(p.y)} y2={ax} />
            <line x1={X(p.x)} x2={ay} y1={Y(p.y)} y2={Y(p.y)} />
          </g>
        ))}
      </g>
      {/* Axis numbers and names sit above the lines, with a halo, so a line drawn through one never hides it. */}
      {xs.filter((x) => x !== 0).map((x) => <text key={`tx${x}`} x={X(x)} y={Math.min(ax + 18, H - 6)} textAnchor="middle" fontSize={15} fill={MUTED} stroke="#f6f3fb" strokeWidth={3} paintOrder="stroke">{minus(x)}</text>)}
      {ys.filter((y) => y !== 0).map((y) => <text key={`ty${y}`} x={ay - 5} y={Y(y) + 5} textAnchor="end" fontSize={15} fill={MUTED} stroke="#f6f3fb" strokeWidth={3} paintOrder="stroke">{minus(y)}</text>)}
      {showOrigin && <text x={ay - 5} y={ax + 18} textAnchor="end" fontSize={15} fill={MUTED} stroke="#f6f3fb" strokeWidth={3} paintOrder="stroke">0</text>}
      <text x={R} y={v.yMin >= 0 ? ax - 6 - 14 : ax - 6} textAnchor="end" fontSize={16} fontWeight={700} fill={INK} stroke="#fff" strokeWidth={4} paintOrder="stroke">{v.xLabel ?? "x"}</text>
      <text x={ay + 6} y={T + 10} fontSize={16} fontWeight={700} fill={INK} stroke="#fff" strokeWidth={4} paintOrder="stroke">{v.yLabel ?? "y"}</text>
      {v.points?.map((p, i) => <circle key={`p${i}`} cx={X(p.x)} cy={Y(p.y)} r={7.5} fill={INK} stroke="#fff" strokeWidth={2.5} />)}
      {labels.lines.map((at, i) => at && <text key={`l${i}`} x={at.x} y={at.y} textAnchor={at.anchor} fontSize={16} fontWeight={700} fill={LINES[i % 3]} stroke="#fff" strokeWidth={4} paintOrder="stroke">{v.lines[i].label}</text>)}
      {labels.points.map((at, i) => at && <text key={`pl${i}`} x={at.x} y={at.y} textAnchor={at.anchor} fontSize={16} fontWeight={700} fill={INK} stroke="#fff" strokeWidth={4} paintOrder="stroke">{v.points![i].label}</text>)}
    </svg>
  );
}

type Anchor = "start" | "middle" | "end";
type Spot = { x: number; y: number; anchor: Anchor };
type Box = { x1: number; y1: number; x2: number; y2: number };
type Frame = { W: number; H: number; L: number; R: number; T: number; B: number; X: (x: number) => number; Y: (y: number) => number; xs: number[]; ys: number[]; ax: number; ay: number; showOrigin: boolean };
/** The space a label takes up: bold text is roughly 0.6 em per character. */
const textBox = (s: Spot, text: string, size = 16): Box => {
  const w = text.length * size * 0.6, x1 = s.anchor === "start" ? s.x : s.anchor === "end" ? s.x - w : s.x - w / 2;
  return { x1, y1: s.y - size * 0.8, x2: x1 + w, y2: s.y + size * 0.25 };
};
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));
/**
 * Places every line and point label where it is easiest to read: off the tick numbers and axis names,
 * clear of the other labels and points, inside the grid, and not crossed by any drawn line.
 * Each label tries many spots along its line (or around its point) and keeps the least crowded one.
 */
function placeLabels(v: Extract<Algebra8Visual, { kind: "graph" }>, f: Frame) {
  const { W, H, L, R, T, B, X, Y } = f;
  const fixed: Box[] = [
    ...f.xs.filter((x) => x !== 0).map((x) => textBox({ x: X(x), y: Math.min(f.ax + 18, H - 6), anchor: "middle" }, minus(x), 15)),
    ...f.ys.filter((y) => y !== 0).map((y) => textBox({ x: f.ay - 5, y: Y(y) + 5, anchor: "end" }, minus(y), 15)),
    ...(f.showOrigin ? [textBox({ x: f.ay - 5, y: f.ax + 18, anchor: "end" }, "0", 15)] : []),
    textBox({ x: R, y: v.yMin >= 0 ? f.ax - 20 : f.ax - 6, anchor: "end" }, v.xLabel ?? "x"),
    textBox({ x: f.ay + 6, y: T + 10, anchor: "start" }, v.yLabel ?? "y"),
  ];
  const dots: Box[] = (v.points ?? []).map((p) => ({ x1: X(p.x) - 9, y1: Y(p.y) - 9, x2: X(p.x) + 9, y2: Y(p.y) + 9 }));
  // Points along each drawn line (and the axes), in screen units, to keep text off the lines.
  const trace: [number, number][] = [];
  for (const l of v.lines)
    for (let k = 0; k <= 240; k++) {
      const t = k / 240;
      const [px, py] = "x" in l ? [X(l.x), T + t * (B - T)] : [L + t * (R - L), Y(l.m * (v.xMin + t * (v.xMax - v.xMin)) + l.c)];
      if (py >= T && py <= B) trace.push([px, py]);
    }
  for (let k = 0; k <= 120; k++) trace.push([L + (k / 120) * (R - L), f.ax], [f.ay, T + (k / 120) * (B - T)]);
  const placed: Box[] = [];
  const score = (box: Box) => {
    if (box.x1 < 2 || box.x2 > W - 2 || box.y1 < 2 || box.y2 > H - 2) return Infinity;
    const outside = (box.x2 - box.x1) * (box.y2 - box.y1) - overlap(box, { x1: L, y1: T, x2: R, y2: B });
    const pad = { x1: box.x1 - 2, y1: box.y1 - 2, x2: box.x2 + 2, y2: box.y2 + 2 };
    const crossed = trace.filter(([x, y]) => x > pad.x1 && x < pad.x2 && y > pad.y1 && y < pad.y2).length;
    return placed.reduce((s, b) => s + 50 * overlap(pad, b), 0) + fixed.reduce((s, b) => s + 30 * overlap(pad, b), 0)
      + dots.reduce((s, b) => s + 30 * overlap(pad, b), 0) + 40 * crossed + 2 * outside;
  };
  const best = (text: string, spots: { spot: Spot; bias: number }[]) => {
    let pick: { spot: Spot; cost: number } | undefined;
    for (const { spot, bias } of spots) {
      const cost = score(textBox(spot, text)) + bias;
      if (!pick || cost < pick.cost) pick = { spot, cost };
    }
    if (!pick || !Number.isFinite(pick.cost)) return null;
    placed.push(textBox(pick.spot, text));
    return pick.spot;
  };
  const points = (v.points ?? []).map((p) => {
    if (!p.label) return null;
    const cx = X(p.x), cy = Y(p.y);
    return best(p.label, [
      { spot: { x: cx + 9, y: cy - 9, anchor: "start" }, bias: 0 },
      { spot: { x: cx - 9, y: cy - 9, anchor: "end" }, bias: 1 },
      { spot: { x: cx + 9, y: cy + 21, anchor: "start" }, bias: 2 },
      { spot: { x: cx - 9, y: cy + 21, anchor: "end" }, bias: 3 },
      { spot: { x: cx, y: cy - 13, anchor: "middle" }, bias: 4 },
      { spot: { x: cx, y: cy + 26, anchor: "middle" }, bias: 5 },
      { spot: { x: cx + 12, y: cy + 6, anchor: "start" }, bias: 6 },
      { spot: { x: cx - 12, y: cy + 6, anchor: "end" }, bias: 7 },
      { spot: { x: cx + 12, y: cy + 30, anchor: "start" }, bias: 8 },
      { spot: { x: cx - 12, y: cy - 20, anchor: "end" }, bias: 9 },
    ]);
  });
  const lines = v.lines.map((l, i) => {
    if (!l.label) return null;
    const spots: { spot: Spot; bias: number }[] = [];
    // Earlier lines prefer the right of the grid and later ones the left, so labels start apart.
    const prefer = i % 2 ? 0.15 : 0.85;
    for (let k = 1; k < 24; k++) {
      const t = k / 24, bias = 8 * Math.abs(t - prefer);
      if ("x" in l) {
        const px = X(l.x), py = B - t * (B - T);
        spots.push({ spot: { x: px + 6, y: py, anchor: "start" }, bias }, { spot: { x: px - 6, y: py, anchor: "end" }, bias });
        continue;
      }
      const x = v.xMin + t * (v.xMax - v.xMin), y = l.m * x + l.c;
      if (y < v.yMin || y > v.yMax) continue;
      const px = X(x), py = Y(y);
      spots.push(
        { spot: { x: px + 8, y: l.m > 0 ? py + 18 : py - 8, anchor: "start" }, bias },
        { spot: { x: px - 8, y: l.m > 0 ? py - 8 : py + 18, anchor: "end" }, bias },
        { spot: { x: px, y: py - 10, anchor: "middle" }, bias: bias + 1 },
        { spot: { x: px, y: py + 22, anchor: "middle" }, bias: bias + 1 },
      );
    }
    return best(l.label, spots.length ? spots : [{ spot: { x: R - 4, y: T + 14 + i * 18, anchor: "end" }, bias: 0 }]);
  });
  return { lines, points };
}

function Inequality({ v }: { v: Extract<Algebra8Visual, { kind: "inequality" }> }) {
  const svg = useSvgIds();
  const W = 360, L = 24, R = 336, X = (n: number) => L + ((n - v.min) / (v.max - v.min)) * (R - L), y = 52;
  const { ticks, labelled } = inequalityLineTicks(v), numbered = new Set(labelled);
  const a = v.from ? X(v.from.value) : L - 12, b = v.to ? X(v.to.value) : R + 12, colour = LINES[0];
  const dot = (e: { value: number; closed: boolean }) => <circle cx={X(e.value)} cy={y} r={7} fill={e.closed ? colour : "#fff"} stroke={colour} strokeWidth={3} />;
  return (
    <svg viewBox={`0 0 ${W} 96`} className="mx-auto w-full max-w-lg" role="img" aria-label={algebra8VisualSpeech(v)}>
      <defs><marker id={svg.id("arrow")} viewBox="0 0 10 10" refX="2" refY="5" markerWidth="16" markerHeight="16" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill={colour} /></marker></defs>
      <line x1={L - 14} x2={R + 14} y1={y} y2={y} stroke={INK} strokeWidth={2} />
      {ticks.map((n) => <g key={n}><line x1={X(n)} x2={X(n)} y1={y - 7} y2={y + 7} stroke={INK} strokeWidth={1.4} />{numbered.has(n) && <text x={X(n)} y={y + 30} textAnchor="middle" fontSize={20} fill={INK}>{minus(n)}</text>}</g>)}
      <line x1={a} x2={b} y1={y} y2={y} stroke={colour} strokeWidth={6} markerEnd={v.to ? undefined : svg.url("arrow")} markerStart={v.from ? undefined : svg.url("arrow")} />
      {v.from && dot(v.from)}
      {v.to && dot(v.to)}
    </svg>
  );
}

function Tiles({ v }: { v: Extract<Algebra8Visual, { kind: "tiles" }> }) {
  const tile = (neg: boolean, long: boolean, key: string) => (
    <span key={key} className={`inline-flex items-center justify-center rounded border-2 text-sm font-bold ${long ? "h-14 w-7" : "h-7 w-7"}`} style={{ borderColor: neg ? NEG : LINES[0], background: neg ? "#fee2e2" : "#ede9fe", color: neg ? NEG : LINES[0] }}>
      {long ? (neg ? "−x" : "x") : neg ? "−1" : "1"}
    </span>
  );
  return (
    <div className="flex flex-wrap items-end justify-center gap-3 py-2" role="img" aria-label={algebra8VisualSpeech(v)}>
      {v.groups.map((g, i) => (
        <div key={i} className="flex items-end gap-3">
          {i > 0 && <span className="pb-1 text-xl font-bold" style={{ color: MUTED }}>{v.joiner ?? "+"}</span>}
          <div className="flex max-w-[11rem] flex-wrap items-end gap-1 rounded-lg border border-dashed border-slate-300 p-2">
            {Array.from({ length: Math.abs(g.x) }, (_, k) => tile(g.x < 0, true, `x${k}`))}
            {Array.from({ length: Math.abs(g.units) }, (_, k) => tile(g.units < 0, false, `u${k}`))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Area({ v }: { v: Extract<Algebra8Visual, { kind: "area" }> }) {
  return (
    <div className="mx-auto w-fit py-2" role="img" aria-label={algebra8VisualSpeech(v)}>
      <div className="grid items-center gap-1" style={{ gridTemplateColumns: `auto repeat(${v.parts.length}, minmax(4.5rem, 1fr))` }}>
        <span />
        {v.parts.map((p, i) => <span key={i} className="text-center text-lg font-bold" style={{ color: LINES[0] }}>{p}</span>)}
        <span className="pr-2 text-lg font-bold" style={{ color: LINES[1] }}>{v.outer}</span>
        {v.cells.map((c, i) => (
          <span key={i} className="flex h-16 items-center justify-center border-2 text-lg font-bold" style={{ borderColor: INK, background: c === "?" ? "#fff7ed" : "#f5f3ff", color: INK }}>{c}</span>
        ))}
      </div>
    </div>
  );
}

function Steps({ v }: { v: Extract<Algebra8Visual, { kind: "steps" }> }) {
  return (
    <ol className="mx-auto grid max-w-md gap-1.5 py-1" role="img" aria-label={algebra8VisualSpeech(v)}>
      {v.rows.map((r, i) => (
        <li key={i} className="grid grid-cols-[3.5rem_1fr_auto_1fr] items-center gap-2 rounded-lg bg-slate-50 px-2 py-1.5 text-lg">
          <span className="text-xs font-bold uppercase" style={{ color: MUTED }}>Line {i + 1}</span>
          <span className="text-right font-semibold">{r.left}</span>
          <span>=</span>
          <span className="font-semibold">{r.right}{r.note && <span className="ml-2 text-sm font-normal" style={{ color: MUTED }}>{r.note}</span>}</span>
        </li>
      ))}
    </ol>
  );
}

function Geometry({v}:{v:Extract<Algebra8Visual,{kind:"geometry"}>}) {
  const pts=v.shape==='triangle'?[[45,155],[315,155],[180,35]]:[[65,55],[295,55],[295,155],[65,155]];
  const theta=(v.angle??60)*Math.PI/180, dx=130*Math.cos(theta),dy=130*Math.sin(theta);
  return <><svg viewBox="0 0 360 210" role="img" aria-label={algebra8VisualSpeech(v)} className="mx-auto w-full max-w-xl">
    {v.shape==='crossedLines'?<><path d={`M30 105 H330 M${180-dx} ${105+dy} L${180+dx} ${105-dy}`} fill="none" stroke={LINES[0]} strokeWidth="3"/><text x={180+80*Math.cos(theta/2)} y={105-80*Math.sin(theta/2)} textAnchor="middle" fontSize="15" fill={INK} stroke="white" strokeWidth={4} paintOrder="stroke">{v.labels[0]}</text><text x={180-80*Math.cos(theta/2)} y={105+80*Math.sin(theta/2)+5} textAnchor="middle" fontSize="15" fill={INK} stroke="white" strokeWidth={4} paintOrder="stroke">{v.labels[1]}</text></>:<><polygon points={pts.map(p=>p.join(',')).join(' ')} fill="#ede9fe" stroke={LINES[0]} strokeWidth="2"/>{v.labels.map((label,i)=>{const a=pts[i],b=pts[(i+1)%pts.length],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;return <text key={i} x={x+(x-180)*.36} y={y+(y-105)*.5+5} textAnchor="middle" fontSize="15" fill={INK} stroke="white" strokeWidth={4} paintOrder="stroke">{label}</text>;})}</>}
  </svg><p className="mt-2 text-sm">{v.caption}</p></>;
}

export default function AlgebraVisual({ visual }: { visual: Algebra8Visual }) {
  return (
    <div className="rounded-2xl bg-[#f6f3fb] p-3 text-slate-900 sm:p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="font-bold">{visual.title}</p>
        <ReadAloudBtn text={algebra8VisualSpeech(visual)} label="Read diagram" />
      </div>
      {visual.kind === "geometry" && <Geometry v={visual} />}
      {visual.kind === "graph" && <Graph v={visual} />}
      {visual.kind === "inequality" && <Inequality v={visual} />}
      {visual.kind === "tiles" && <Tiles v={visual} />}
      {visual.kind === "area" && <Area v={visual} />}
      {visual.kind === "steps" && <Steps v={visual} />}
    </div>
  );
}
