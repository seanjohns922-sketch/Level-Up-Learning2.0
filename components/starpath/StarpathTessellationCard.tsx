"use client";

import { useRef, useState } from "react";
import { Check } from "lucide-react";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { getTile } from "@/data/activities/starpath/level6/tessellation";
import DragPiece from "@/components/drag/DragPiece";
import { useLessonLevel } from "@/lib/level1-look";
import { PATCH_MIN_TILES, patchTask, STARPATH_TESSELLATION_LEVEL } from "@/lib/starpath-level5-6-hands-on";
import { useSvgIds } from "@/lib/svg-ids";

type Task = Extract<PracticeTask, { kind: "starpathTessellation" }>;
type P = [number, number];
const VW = 320, VH = 190;
const PAL = ["#38bdf8", "#a78bfa", "#fbbf24", "#34d399", "#fb7185"];

type Node = { pts?: P[]; cx?: number; cy?: number; r?: number; fill: string };
const ptsStr = (a: P[]) => a.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

// Tiling generators, ported from the approved prototype.
export function tileNodes(id: string): Node[] {
  const out: Node[] = [];
  const push = (pts: P[], i: number) => out.push({ pts, fill: PAL[i % 3]! });
  if (id === "square") {
    const s = 34; let i = 0;
    for (let y = -2; y < VH + s; y += s) for (let x = -2; x < VW + s; x += s) push([[x, y], [x + s, y], [x + s, y + s], [x, y + s]], i++);
  } else if (id === "rectangle") {
    const w = 48, h = 28; let i = 0;
    for (let y = -2; y < VH + h; y += h) for (let x = -2; x < VW + w; x += w) push([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], i++);
  } else if (id === "parallelogram") {
    const w = 40, h = 30, sk = h / Math.sqrt(3); let i = 0;
    for (let y = -2; y < VH + h; y += h) for (let x = -60; x < VW + w; x += w) { const o = -(Math.round((y + 2) / h) * sk) % w; push([[x + o, y], [x + w + o, y], [x + w - sk + o, y + h], [x - sk + o, y + h]], i++); }
  } else if (id === "triangle") {
    const a = 42, rh = a * Math.sqrt(3) / 2;
    for (let y = -rh; y < VH + rh; y += rh) { let i = 0; for (let x = -a; x < VW + a; x += a) { push([[x, y + rh], [x + a, y + rh], [x + a / 2, y]], i % 2); push([[x + a / 2, y], [x + 3 * a / 2, y], [x + a, y + rh]], (i + 1) % 2); i++; } }
  } else if (id === "hexagon") {
    const R = 22, hx = 1.5 * R, vy = Math.sqrt(3) * R; let i = 0;
    for (let c = -1; c * hx < VW + R; c += 1) for (let r = -1; r * vy < VH + R; r += 1) { const cx = c * hx, cy = r * vy + (c % 2 ? vy / 2 : 0); const pts: P[] = []; for (let k = 0; k < 6; k += 1) { const ang = (Math.PI / 3) * k; pts.push([cx + R * Math.cos(ang), cy + R * Math.sin(ang)]); } push(pts, i++); }
  } else if (id === "lshape") {
    // L-trominoes pair into 2x3 blocks that tile by translation.
    const u = 20; let i = 0;
    for (let y = -2; y < VH + 3 * u; y += 3 * u) for (let x = -2; x < VW + 2 * u; x += 2 * u) {
      push([[x, y], [x + 2 * u, y], [x + 2 * u, y + u], [x + u, y + u], [x + u, y + 2 * u], [x, y + 2 * u]], i++);
      push([[x + u, y + u], [x + 2 * u, y + u], [x + 2 * u, y + 3 * u], [x, y + 3 * u], [x, y + 2 * u], [x + u, y + 2 * u]], i++);
    }
  } else if (id === "pentagon") {
    const R = 28; let i = 0;
    for (let y = R; y < VH + R; y += R * 1.9) for (let x = R; x < VW + R; x += R * 1.9) { const pts: P[] = []; for (let k = 0; k < 5; k += 1) { const ang = -Math.PI / 2 + (2 * Math.PI / 5) * k; pts.push([x + R * Math.cos(ang), y + R * Math.sin(ang)]); } push(pts, i++); }
  } else {
    // circle
    const r = 20; let i = 0;
    for (let y = r; y < VH + r; y += r * 2) for (let x = r; x < VW + r; x += r * 2) out.push({ cx: x, cy: y, r, fill: PAL[(i++) % 3]! });
  }
  return out;
}

/** Where a node sits: its middle, for ordering the patch outwards from the centre. */
const centreOf = (n: Node): P => (n.pts ? [n.pts.reduce((s, p) => s + p[0], 0) / n.pts.length, n.pts.reduce((s, p) => s + p[1], 0) / n.pts.length] : [n.cx!, n.cy!]);
const distance = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** The places a patch fills, nearest the middle first: the first is laid for the child, the rest are dragged in. */
const PATCH_SLOTS = 12;
function patchSlots(nodes: Node[]): number[] {
  const middle: P = [VW / 2, VH / 2];
  return nodes.map((n, i) => ({ i, d: distance(centreOf(n), middle) })).sort((a, b) => a.d - b.d).slice(0, PATCH_SLOTS).map((x) => x.i);
}

/** A node moved so its middle is at 0,0: the tile on the piece the child drags. */
function centred(n: Node): Node {
  const [mx, my] = centreOf(n);
  return n.pts ? { ...n, pts: n.pts.map((p) => [p[0] - mx, p[1] - my] as P) } : { ...n, cx: 0, cy: 0 };
}

function TileShape({ n, faint = false }: { n: Node; faint?: boolean }) {
  const look = faint
    ? { fill: "none", stroke: "rgba(148,163,255,0.35)", strokeDasharray: "4 3", strokeWidth: 1 }
    : { fill: n.fill, fillOpacity: 0.82, stroke: "rgba(11,10,36,0.55)", strokeWidth: 1.1 };
  return n.pts ? <polygon points={ptsStr(n.pts)} strokeLinejoin="round" {...look} /> : <circle cx={n.cx} cy={n.cy} r={n.r} {...look} />;
}

export default function StarpathTessellationCard({ task, onCorrect, onWrong, weeklyQuiz = false }: { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string) => void; weeklyQuiz?: boolean }) {
  const svg = useSvgIds();
  const tile = getTile(task.tileId);
  const [chosen, setChosen] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  const nodes = tileNodes(tile.id);
  // Level 6: copies of the tile are dragged into a patch first; the question wakes once the patch is built.
  const patch = useLessonLevel() === STARPATH_TESSELLATION_LEVEL && patchTask(task);
  const slots = patchSlots(nodes);
  const [placed, setPlaced] = useState<number[]>(() => slots.slice(0, 1));
  const asleep = patch && placed.length < PATCH_MIN_TILES;
  const svgRef = useRef<SVGSVGElement>(null);
  /** A copy goes in the empty place nearest where it was let go (or, tapped, nearest the patch's middle). */
  function placeCopy(at?: { x: number; y: number }) {
    if (settled) return;
    const open = slots.filter((i) => !placed.includes(i));
    if (!open.length) return;
    let point: P | null = null;
    const box = svgRef.current?.getBoundingClientRect();
    if (at && box && box.width) point = [((at.x - box.left) / box.width) * VW, ((at.y - box.top) / box.height) * VH];
    const next = point ? open.reduce((best, i) => (distance(centreOf(nodes[i]!), point!) < distance(centreOf(nodes[best]!), point!) ? i : best), open[0]!) : open[0]!;
    setPlaced((current) => [...current, next]);
  }
  const lift = (i: number) => { if (!settled && placed.length > 1) setPlaced((current) => current.filter((x) => x !== i)); };

  function submit() {
    if (settled || !chosen || asleep) return;
    setSettled(true);
    if (task.correctOptionIds.includes(chosen)) onCorrect(chosen); else onWrong(chosen);
  }

  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      {patch ? (
        <div className="mx-auto grid max-w-3xl items-center gap-4 md:grid-cols-[minmax(0,1fr)_210px]">
          <div className="mx-auto w-fit rounded-2xl border border-cyan-300/25 bg-slate-950 p-2 shadow-[0_16px_40px_-20px_rgba(8,145,178,0.5)]">
            <svg ref={svgRef} viewBox={`0 0 ${VW} ${VH}`} className="h-auto w-[min(24rem,82vw)]" role="img" aria-label={`A patch of ${placed.length} ${tile.name} tiles`} data-drop-target="tess-patch" data-tess-patch={placed.length}>
              <clipPath id={svg.id("clip")}><rect x="0" y="0" width={VW} height={VH} rx="10" /></clipPath>
              <g clipPath={svg.url("clip")}>
                {/* The dashed places show the whole tiling (and its gaps) before a tile is laid, so a weekly quiz's "will it tessellate?"
                    leaves them out: copies still snap to the nearest place. A rule or reason question keeps them: the pattern is its question. */}
                {weeklyQuiz && task.mode === "will" ? null : slots.filter((i) => !placed.includes(i)).map((i) => <TileShape key={`o${i}`} n={nodes[i]!} faint />)}
                {placed.map((i) => (
                  <g key={`t${i}`} role="button" tabIndex={0} aria-label={`Lift this ${tile.name} off`} className="cursor-pointer outline-none"
                    onClick={() => lift(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); lift(i); } }}>
                    <TileShape n={nodes[i]!} />
                  </g>
                ))}
              </g>
            </svg>
          </div>
          <div className="flex flex-col gap-2">
            <DragPiece label={`A ${tile.name} tile. Drag it into the patch, or tap to add it`} disabled={settled || placed.length >= slots.length}
              accepts={(target) => target === "tess-patch"} onPlace={(_target, at) => placeCopy(at)}
              className="flex min-h-[64px] items-center justify-center gap-2 rounded-xl border-2 border-violet-200 bg-white px-3 text-[15px] font-black text-indigo-950 shadow-sm">
              <svg viewBox="-32 -32 64 64" width="44" height="44" aria-hidden="true"><TileShape n={centred(nodes[slots[0]!]!)} /></svg>
              {tile.name}
            </DragPiece>
            <p className="m-0 text-[14px] font-bold leading-snug text-indigo-950" aria-live="polite">
              {asleep ? `Drag copies into the patch. ${placed.length} of ${PATCH_MIN_TILES} placed. Tap a tile to lift it off.` : `${placed.length} tiles in the patch. Look at the gaps and the corners, then answer.`}
            </p>
          </div>
        </div>
      ) : (
      <div className="mx-auto w-fit rounded-2xl border border-cyan-300/25 bg-slate-950 p-2 shadow-[0_16px_40px_-20px_rgba(8,145,178,0.5)]">
        <svg viewBox={`0 0 ${VW} ${VH}`} className="h-auto w-[min(21rem,82vw)]" role="img" aria-label={`${tile.name} tiling`}>
          <clipPath id={svg.id("clip")}><rect x="0" y="0" width={VW} height={VH} rx="10" /></clipPath>
          <g clipPath={svg.url("clip")}>
            {nodes.map((n, i) => n.pts
              ? <polygon key={i} points={ptsStr(n.pts)} fill={n.fill} fillOpacity={0.82} stroke="rgba(11,10,36,0.55)" strokeWidth={1.1} strokeLinejoin="round" />
              : <circle key={i} cx={n.cx} cy={n.cy} r={n.r} fill={n.fill} fillOpacity={0.82} stroke="rgba(11,10,36,0.5)" strokeWidth={1.1} />)}
          </g>
        </svg>
      </div>
      )}
      {asleep ? <p className="text-center text-[14px] font-bold text-indigo-900">The answers wake up once the patch has {PATCH_MIN_TILES} tiles.</p> : null}
      <div className="mx-auto grid max-w-md gap-2 sm:grid-cols-2">
        {task.options.map((option) => (
          <button key={option.id} type="button" disabled={asleep} onClick={() => !settled && !asleep && setChosen(option.id)} className={["rounded-2xl border-2 p-3 text-center text-sm font-black transition disabled:opacity-45", chosen === option.id ? "border-cyan-500 bg-cyan-50 text-indigo-950 ring-2 ring-cyan-300" : "border-violet-200 bg-white text-indigo-900 hover:border-cyan-400"].join(" ")}>{option.label}</button>
        ))}
      </div>
      <div className="flex justify-center">
        <button type="button" onClick={submit} disabled={settled || !chosen} className="flex h-12 items-center gap-2 rounded-2xl bg-emerald-600 px-7 font-black text-white shadow-md transition hover:bg-emerald-700 active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
      </div>
    </div>
  );
}
