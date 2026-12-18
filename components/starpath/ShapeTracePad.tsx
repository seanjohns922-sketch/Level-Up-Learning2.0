"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { getL2Shape } from "@/data/activities/starpath/level2/l2-shapes";
import {
  advanceTrace, closestOnSegment, nextStop, parallelSidePairs, pointAt, sideAt, sideLabelPoint, sidesMeetAt, sidesParallel, sidesTraced,
  tracedPoints, traceOutline, traceStatus, type Point, type Side, type TraceMode,
} from "@/lib/starpath-trace";


const TEAL = "#0d9488";
const ORANGE = "#f97316";
const VIOLET = "#7c3aed";
const RAIL = "#16a34a";
/** A press that travels further than this (in screen pixels) is a trace, not a tap. */
const TAP_SLOP_PX = 6;

const line = (points: readonly Point[]) => points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

function Rails({ a, b }: { a: Side; b: Side }) {
  // Sleepers run straight across from one rail to the other, so the pair reads as a train track.
  const foot = (p: Point) => closestOnSegment(b.from, b.to, p).point;
  const sleepers = [0.2, 0.4, 0.6, 0.8].map((t) => [a.from[0] + (a.to[0] - a.from[0]) * t, a.from[1] + (a.to[1] - a.from[1]) * t] as Point);
  return <g data-trace-rails>
    {sleepers.map((p, i) => <polyline key={i} points={line([p, foot(p)])} stroke={RAIL} strokeWidth={0.7} strokeDasharray="1.2 1" opacity={0.75} />)}
    {[a, b].map((side, i) => <polyline key={i} points={line([side.from, side.to])} stroke={RAIL} strokeWidth={2.2} strokeLinecap="round" />)}
  </g>;
}

function MeetLines({ a, b, at }: { a: Side; b: Side; at: Point }) {
  return <g data-trace-meet>
    {[a, b].map((side, i) => <polyline key={i} points={line([side.to, at, side.from])} stroke={ORANGE} strokeWidth={0.8} strokeDasharray="1.6 1.2" fill="none" />)}
    <circle cx={at[0]} cy={at[1]} r={1.8} fill={ORANGE} stroke="#fff" strokeWidth={0.6} />
  </g>;
}

/**
 * Trace the shape: a finger (or the mouse) goes round the outline from the star. Each straight side
 * lights up and numbers itself as it is finished, corners glow, and a curve glows orange. A tap or a
 * key traces on to the next corner, so no child is stuck. In parallel mode a finished shape takes two
 * taps on its sides: parallel sides get rails, other sides run on to where they would meet.
 * `finished` draws the whole trace at once, for a quiz review.
 */
export default function ShapeTracePad({ shapeId, colour, size, mode, finished = false, onTraced, caption }: {
  shapeId: string;
  colour?: string;
  size: number;
  mode: TraceMode;
  finished?: boolean;
  onTraced?: () => void;
  caption?: string;
}) {
  const outline = useMemo(() => traceOutline(shapeId), [shapeId]);
  const shape = getL2Shape(shapeId);
  const [traced, setTraced] = useState(finished ? outline.total : 0);
  const [picked, setPicked] = useState<number[]>([]);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean; frame: number; at: Point } | null>(null);
  const done = traced >= outline.total;
  const reportedRef = useRef(false);

  useEffect(() => {
    if (!done || finished || reportedRef.current) return;
    reportedRef.current = true;
    onTraced?.();
  }, [done, finished, onTraced]);

  const pair: [number, number] | null = finished
    ? (mode === "parallel" ? parallelSidePairs(outline)[0] ?? null : null)
    : picked.length === 2 ? [picked[0]!, picked[1]!] : null;
  const status = traceStatus(outline, mode, traced, pair);
  const testsSides = mode === "parallel" && done && !finished && !outline.curved;

  const toDrawing = (event: ReactPointerEvent<SVGSVGElement>): Point => {
    const matrix = svgRef.current?.getScreenCTM()?.inverse();
    if (!matrix) return [0, 0];
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return [p.x, p.y];
  };
  const pickSide = (at: Point) => {
    const side = sideAt(outline, at);
    if (side === null) return;
    // A finished test starts again with the next tap; before that, a second tap on a side lets it go.
    setPicked((current) => current.length >= 2 ? [side] : current.includes(side) ? current.filter((i) => i !== side) : [...current, side]);
  };
  const step = () => { if (!done) setTraced((t) => nextStop(outline, t)); };

  const head = pointAt(outline, traced);
  const trail = tracedPoints(outline, traced);
  const corners = outline.curved ? [] : outline.sides.filter((side) => side.start <= traced + 0.01).map((side) => side.from);
  const numbered = outline.curved ? [] : outline.sides.filter((side) => side.end <= traced + 0.01);

  return <div className="flex flex-col items-center gap-2" data-trace-pad={shapeId} data-trace-done={done ? "true" : "false"} data-trace-sides={sidesTraced(outline, traced)}>
    {caption ? <span className="text-xs font-black uppercase tracking-[0.16em] text-violet-700">{caption}</span> : null}
    <div className="relative rounded-[22px] bg-[#1e1640] p-1 shadow-[inset_0_0_0_2px_rgba(196,181,253,0.35)]" style={{ width: size, height: size }}>
      <svg ref={svgRef} viewBox="-6 -6 60 60" width="100%" height="100%" className={`block touch-none select-none rounded-[18px] outline-none focus-visible:ring-4 focus-visible:ring-violet-300 ${done && !testsSides ? "" : "cursor-pointer"}`}
        role="button" tabIndex={finished ? -1 : 0} aria-label={testsSides ? "Tap two sides to test them" : `Trace round the ${shape.label}. Tap to trace the next side.`}
        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); step(); } }}
        onPointerDown={(event) => {
          if (finished || drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, frame: 0, at: toDrawing(event) };
        }}
        onPointerMove={(event) => {
          const current = drag.current;
          if (!current || current.id !== event.pointerId) return;
          if (!current.moved && Math.hypot(event.clientX - current.x, event.clientY - current.y) > TAP_SLOP_PX) current.moved = true;
          current.at = toDrawing(event);
          if (current.moved && !done && !current.frame) current.frame = requestAnimationFrame(() => {
            current.frame = 0;
            setTraced((t) => advanceTrace(outline, t, current.at));
          });
        }}
        onPointerUp={(event) => {
          const current = drag.current;
          if (!current || current.id !== event.pointerId) return;
          cancelAnimationFrame(current.frame);
          drag.current = null;
          if (current.moved) return setTraced((t) => advanceTrace(outline, t, toDrawing(event)));
          if (testsSides) pickSide(toDrawing(event)); else step();
        }}
        onPointerCancel={() => { if (drag.current) cancelAnimationFrame(drag.current.frame); drag.current = null; }}>
        <polygon points={line(outline.points)} fill={colour ?? shape.colour} fillOpacity={0.28} stroke="#c4b5fd" strokeWidth={1.3} strokeLinejoin="round" />
        {traced > 0 ? <polyline data-trace-trail={outline.curved ? "curve" : "straight"} points={line(trail)} fill="none" stroke={outline.curved ? ORANGE : TEAL} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /> : null}
        {testsSides ? outline.sides.map((side, i) => <polyline key={i} points={line([side.from, side.to])} stroke={picked.includes(i) ? VIOLET : "transparent"} strokeWidth={2.4} strokeLinecap="round" />) : null}
        {pair ? (sidesParallel(outline.sides[pair[0]]!, outline.sides[pair[1]]!)
          ? <Rails a={outline.sides[pair[0]]!} b={outline.sides[pair[1]]!} />
          : <MeetLines a={outline.sides[pair[0]]!} b={outline.sides[pair[1]]!} at={sidesMeetAt(outline.sides[pair[0]]!, outline.sides[pair[1]]!)!} />) : null}
        {corners.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.5} fill={VIOLET} stroke="#fff" strokeWidth={0.6} />)}
        {numbered.map((side, i) => {
          const [x, y] = sideLabelPoint(side);
          return <g key={i} data-trace-side-number={i + 1}>
            <circle cx={x} cy={y} r={3.1} fill={TEAL} />
            <text x={x} y={y + 1.25} textAnchor="middle" fontSize={3.6} fontWeight={900} fill="#fff" style={{ fontFamily: "inherit" }}>{i + 1}</text>
          </g>;
        })}
        {!done ? <circle data-trace-head cx={head[0]} cy={head[1]} r={3.4} fill={VIOLET} stroke="#fff" strokeWidth={0.9} /> : null}
      </svg>
    </div>
    <div className="flex max-w-full items-center justify-center gap-2 text-center">
      <span className={`text-base font-black leading-tight ${outline.curved && traced > 0 ? "text-orange-700" : "text-indigo-950"}`} data-trace-status>{status}</span>
      <OptionReadAloudButton text={status} />
    </div>
  </div>;
}
