"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";

type Point = { x: number; y: number };
type Bounds = { xMin: number; xMax: number; yMin: number; yMax: number };

const SIZE = 420, PAD = 34;

/**
 * A four-quadrant coordinate plane with one point the child moves (Number Nexus and Starpath
 * Level 6). Drag the point (it clicks onto whole-number grid points), tap anywhere to send it
 * there, or tab to it and use the arrow keys. The start stays as a faint ring with a trail to the
 * point, so the move can be checked by eye. Only a point that lands somewhere new re-renders.
 */
export function CoordinatePlane({ bounds, start, point, onMove, locked = false, tone = "#0f766e", label }: {
  bounds: Bounds;
  start: Point;
  point: Point;
  onMove: (point: Point) => void;
  locked?: boolean;
  tone?: string;
  /** What the point is, read by screen readers ("The point that starts at (3, −2)"). */
  label: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; frame: number; next: Point } | null>(null);
  const span = { x: bounds.xMax - bounds.xMin, y: bounds.yMax - bounds.yMin };
  const step = (SIZE - PAD * 2) / Math.max(span.x, span.y);
  const px = (x: number) => PAD + (x - bounds.xMin) * step;
  const py = (y: number) => SIZE - PAD - (y - bounds.yMin) * step;
  const clamp = (p: Point): Point => ({ x: Math.max(bounds.xMin, Math.min(bounds.xMax, p.x)), y: Math.max(bounds.yMin, Math.min(bounds.yMax, p.y)) });
  const move = (next: Point) => { const p = clamp(next); if (!locked && (p.x !== point.x || p.y !== point.y)) onMove(p); };
  const pointAt = (event: PointerEvent<SVGSVGElement>): Point => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box?.width) return point;
    const sx = ((event.clientX - box.left) / box.width) * SIZE;
    const sy = ((event.clientY - box.top) / box.height) * SIZE;
    return clamp({ x: Math.round(bounds.xMin + (sx - PAD) / step), y: Math.round(bounds.yMin + (SIZE - PAD - sy) / step) });
  };
  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (locked || drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, frame: 0, next: pointAt(event) };
    move(drag.current.next);
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    d.next = pointAt(event);
    if (!d.frame) d.frame = requestAnimationFrame(() => { d.frame = 0; move(d.next); });
  };
  const onPointerEnd = (event: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    cancelAnimationFrame(d.frame);
    drag.current = null;
    move(pointAt(event));
  };
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    const delta = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: 1 }, ArrowDown: { x: 0, y: -1 } }[event.key];
    if (!delta) return;
    event.preventDefault();
    move({ x: point.x + delta.x, y: point.y + delta.y });
  };
  const xs = Array.from({ length: span.x + 1 }, (_, i) => bounds.xMin + i);
  const ys = Array.from({ length: span.y + 1 }, (_, i) => bounds.yMin + i);
  const moved = point.x !== start.x || point.y !== start.y;
  const minus = (n: number) => (n < 0 ? `−${-n}` : String(n));
  return (
    <svg ref={svgRef} viewBox={`0 0 ${SIZE} ${SIZE}`} width="100%" className="mx-auto block max-w-[440px] touch-none select-none" data-coordinate-plane={`${point.x},${point.y}`}
      role="img" aria-label={`Coordinate plane from ${minus(bounds.xMin)} to ${minus(bounds.xMax)}`}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
      <rect x={PAD} y={PAD} width={span.x * step} height={span.y * step} rx={6} fill="#ffffff" stroke="#cdebe4" />
      {xs.map((x) => <line key={`gx${x}`} x1={px(x)} x2={px(x)} y1={py(bounds.yMin)} y2={py(bounds.yMax)} stroke="#dcefea" strokeWidth={1} />)}
      {ys.map((y) => <line key={`gy${y}`} y1={py(y)} y2={py(y)} x1={px(bounds.xMin)} x2={px(bounds.xMax)} stroke="#dcefea" strokeWidth={1} />)}
      <line x1={px(bounds.xMin)} x2={px(bounds.xMax)} y1={py(0)} y2={py(0)} stroke="#0f2f2a" strokeWidth={2.5} />
      <line y1={py(bounds.yMin)} y2={py(bounds.yMax)} x1={px(0)} x2={px(0)} stroke="#0f2f2a" strokeWidth={2.5} />
      {xs.filter((x) => x !== 0).map((x) => <text key={`lx${x}`} x={px(x)} y={py(0) + 17} textAnchor="middle" fontSize={13} fontWeight={800} fill="#3f5f59">{minus(x)}</text>)}
      {ys.filter((y) => y !== 0).map((y) => <text key={`ly${y}`} x={px(0) - 8} y={py(y) + 4.5} textAnchor="end" fontSize={13} fontWeight={800} fill="#3f5f59">{minus(y)}</text>)}
      <text x={px(0) - 7} y={py(0) + 16} textAnchor="end" fontSize={13} fontWeight={800} fill="#3f5f59">0</text>
      <text x={px(bounds.xMax) + 4} y={py(0) - 6} fontSize={14} fontWeight={900} fill="#0f2f2a">x</text>
      <text x={px(0) + 7} y={py(bounds.yMax) + 4} fontSize={14} fontWeight={900} fill="#0f2f2a">y</text>
      {moved ? (
        <>
          <polyline points={`${px(start.x)},${py(start.y)} ${px(point.x)},${py(start.y)} ${px(point.x)},${py(point.y)}`} fill="none" stroke={tone} strokeWidth={3} strokeDasharray="7 6" opacity={0.55} />
          <circle cx={px(start.x)} cy={py(start.y)} r={9} fill="none" stroke={tone} strokeWidth={3} opacity={0.5} />
        </>
      ) : null}
      <g role="slider" tabIndex={locked ? -1 : 0} aria-label={`${label}. Arrow keys move it one square.`} aria-valuetext={`x ${minus(point.x)}, y ${minus(point.y)}`} onKeyDown={onKeyDown} className="cursor-grab outline-none">
        <circle cx={px(point.x)} cy={py(point.y)} r={20} fill={tone} opacity={0.14} />
        <circle cx={px(point.x)} cy={py(point.y)} r={11} fill="#f97316" stroke="#ffffff" strokeWidth={3} />
      </g>
    </svg>
  );
}
