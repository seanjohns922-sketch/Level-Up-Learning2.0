"use client";

import { useState } from "react";
import type { CartesianGridVisualData } from "@/data/activities/year2/lessonEngine";
import { integerTicks } from "@/lib/number-line-scale";
import { useSvgIds } from "@/lib/svg-ids";

const SIZE = 320;
const PADDING = 28;

function toSvgX(value: number, min: number, max: number) {
  return PADDING + ((value - min) / (max - min)) * (SIZE - PADDING * 2);
}

function toSvgY(value: number, min: number, max: number) {
  return SIZE - PADDING - ((value - min) / (max - min)) * (SIZE - PADDING * 2);
}

function fromSvgX(svgX: number, min: number, max: number) {
  const ratio = (svgX - PADDING) / (SIZE - PADDING * 2);
  return min + ratio * (max - min);
}

function fromSvgY(svgY: number, min: number, max: number) {
  const ratio = (SIZE - PADDING - svgY) / (SIZE - PADDING * 2);
  return min + ratio * (max - min);
}

export default function CartesianGridVisual({
  visual,
  interactive = false,
  selectedPoint = null,
  onPointSelect,
}: {
  visual: CartesianGridVisualData;
  interactive?: boolean;
  selectedPoint?: { x: number; y: number } | null;
  onPointSelect?: (point: { x: number; y: number }) => void;
}) {
  const svg = useSvgIds();
  // Keyboard plotting: the arrow keys move a ring from point to point, Enter or Space places it.
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const xTicks = integerTicks(visual.xMin, visual.xMax);
  const yTicks = integerTicks(visual.yMin, visual.yMax);
  const zeroX = toSvgX(0, visual.xMin, visual.xMax);
  const zeroY = toSvgY(0, visual.yMin, visual.yMax);

  const pathPoints = visual.points.map((point) => ({
    ...point,
    px: toSvgX(point.x, visual.xMin, visual.xMax),
    py: toSvgY(point.y, visual.yMin, visual.yMax),
  }));
  const selectedPointPosition = selectedPoint
    ? {
        ...selectedPoint,
        px: toSvgX(selectedPoint.x, visual.xMin, visual.xMax),
        py: toSvgY(selectedPoint.y, visual.yMin, visual.yMax),
      }
    : null;

  const polylinePoints = pathPoints.map((point) => `${point.px},${point.py}`).join(" ");
  const closedPolylinePoints =
    visual.closePath && pathPoints.length > 1
      ? `${polylinePoints} ${pathPoints[0]?.px},${pathPoints[0]?.py}`
      : polylinePoints;

  function handleGridPointerDown(event: React.PointerEvent<SVGRectElement>) {
    if (!interactive || !onPointSelect) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const plotSize = SIZE - PADDING * 2;
    const localPlotX = ((event.clientX - bounds.left) / bounds.width) * plotSize;
    const localPlotY = ((event.clientY - bounds.top) / bounds.height) * plotSize;
    const localX = PADDING + localPlotX;
    const localY = PADDING + localPlotY;

    const snappedX = Math.max(
      visual.xMin,
      Math.min(visual.xMax, Math.round(fromSvgX(localX, visual.xMin, visual.xMax)))
    );
    const snappedY = Math.max(
      visual.yMin,
      Math.min(visual.yMax, Math.round(fromSvgY(localY, visual.yMin, visual.yMax)))
    );

    onPointSelect({ x: snappedX, y: snappedY });
  }

  function handleGridKeyDown(event: React.KeyboardEvent<SVGSVGElement>) {
    if (!interactive || !onPointSelect) return;
    const from = cursor ?? selectedPoint ?? { x: 0, y: 0 };
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const move = step[event.key];
    if (move) {
      event.preventDefault();
      setCursor({
        x: Math.max(visual.xMin, Math.min(visual.xMax, from.x + move[0])),
        y: Math.max(visual.yMin, Math.min(visual.yMax, from.y + move[1])),
      });
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onPointSelect(from);
      setCursor(from);
    }
  }
  const cursorPosition = interactive && cursor
    ? { px: toSvgX(cursor.x, visual.xMin, visual.xMax), py: toSvgY(cursor.y, visual.yMin, visual.yMax) }
    : null;
  // Lettered points are named by their letters only, so a numbered badge does not label them twice.
  const lettered = visual.points.some((point) => Boolean(point.label));

  return (
    <div className={`rounded-2xl border border-cyan-100 bg-cyan-50 px-4 sm:px-5 ${interactive ? "mt-3 py-3" : "mt-5 py-5 sm:py-6"}`}>
      <div className={`flex flex-wrap items-start justify-between gap-3 ${interactive ? "" : "min-h-[3.75rem]"}`}>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-black uppercase tracking-[0.18em] text-cyan-800">
            {visual.title}
          </div>
          {visual.subtitle && !interactive ? (
            <div className="mt-1 pr-2 text-sm font-semibold leading-relaxed text-slate-600">
              {visual.subtitle}
            </div>
          ) : null}
        </div>
        {visual.targetCoordinate && !interactive ? (
          <div className="shrink-0 rounded-full border border-cyan-300 bg-slate-900 px-3 py-1 text-xs font-black tracking-[0.14em] text-cyan-200">
            {visual.targetCoordinate}
          </div>
        ) : null}
      </div>

      <div className={`${interactive ? "mt-2" : "mt-5"} flex justify-center`}>
        {/* A plotting grid is as big as the screen allows: wider than a picture grid on a tall iPad, and
            still short enough on a 1180x820 screen for the answer and Check to stay in view. */}
        <div className={`w-full min-w-0 ${interactive ? "" : "max-w-[25rem]"}`} style={interactive ? { maxWidth: "min(30rem, calc(100vh - 390px))" } : undefined}>
          <div className="rounded-[28px] border border-cyan-300 bg-slate-950 p-3 sm:p-4 shadow-[0_0_30px_rgba(34,211,238,0.12)]">
            <div className="aspect-square w-full">
              <svg
                viewBox={`0 0 ${SIZE} ${SIZE}`}
                className="block h-auto w-full overflow-visible rounded-[18px] focus:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
                preserveAspectRatio="xMidYMid meet"
                {...(interactive
                  ? {
                      tabIndex: 0,
                      role: "application",
                      "aria-label": "Coordinate grid. Use the arrow keys to move, then press Enter to place the point.",
                      onKeyDown: handleGridKeyDown,
                      onFocus: () => setCursor((current) => current ?? selectedPoint ?? { x: 0, y: 0 }),
                    }
                  : {})}
              >
            <defs>
              <pattern
                id={svg.id("grid")}
                width={(SIZE - PADDING * 2) / (visual.xMax - visual.xMin)}
                height={(SIZE - PADDING * 2) / (visual.yMax - visual.yMin)}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${(SIZE - PADDING * 2) / (visual.xMax - visual.xMin)} 0 L 0 0 0 ${(SIZE - PADDING * 2) / (visual.yMax - visual.yMin)}`}
                  fill="none"
                  stroke="rgba(186,230,253,0.36)"
                  strokeWidth="1.05"
                />
              </pattern>
              <marker
                id={svg.id("axis-arrow")}
                markerWidth="8"
                markerHeight="8"
                refX="6"
                refY="3"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <path d="M0,0 L0,6 L6,3 z" fill="rgba(103,232,249,0.58)" />
              </marker>
              <marker
                id={svg.id("move-arrow")}
                markerWidth="10"
                markerHeight="10"
                refX="8"
                refY="3"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <path d="M0,0 L0,6 L9,3 z" fill="rgba(34,211,238,0.95)" />
              </marker>
            </defs>

            <rect x={PADDING} y={PADDING} width={SIZE - PADDING * 2} height={SIZE - PADDING * 2} fill={svg.url("grid")} rx="18" />
            {interactive ? (
              <rect
                x={PADDING}
                y={PADDING}
                width={SIZE - PADDING * 2}
                height={SIZE - PADDING * 2}
                fill="transparent"
                rx="18"
                className="cursor-pointer"
                pointerEvents="all"
                onPointerDown={handleGridPointerDown}
              />
            ) : null}

            <line
              x1={PADDING}
              y1={zeroY}
              x2={SIZE - PADDING}
              y2={zeroY}
              stroke="rgba(103,232,249,0.96)"
              strokeWidth="3"
              markerEnd={svg.url("axis-arrow")}
            />
            <line
              x1={zeroX}
              y1={SIZE - PADDING}
              x2={zeroX}
              y2={PADDING}
              stroke="rgba(103,232,249,0.96)"
              strokeWidth="3"
              markerEnd={svg.url("axis-arrow")}
            />

            {xTicks.map((tick) => {
              const x = toSvgX(tick, visual.xMin, visual.xMax);
              const isMajor = tick !== 0 && tick % 5 === 0;
              return (
                <g key={`x-${tick}`} className="group">
                  <line
                    x1={x}
                    y1={PADDING}
                    x2={x}
                    y2={SIZE - PADDING}
                    stroke="rgba(34,211,238,0.12)"
                    strokeWidth="1.5"
                    opacity="0"
                    className="transition-opacity duration-150 group-hover:opacity-100"
                  />
                  <line
                    x1={x}
                    y1={zeroY - (isMajor ? 7 : 5)}
                    x2={x}
                    y2={zeroY + (isMajor ? 7 : 5)}
                    stroke={isMajor ? "rgba(226,232,240,0.96)" : "rgba(226,232,240,0.88)"}
                    strokeWidth={isMajor ? "2" : "1.6"}
                  />
                  <text
                    x={x}
                    y={zeroY + (tick === 0 ? 24 : 18)}
                    textAnchor="middle"
                    className="fill-slate-200 text-[10px] font-semibold transition-all duration-150 group-hover:fill-cyan-200 group-hover:[filter:drop-shadow(0_0_6px_rgba(34,211,238,0.55))]"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {yTicks.map((tick) => {
              const y = toSvgY(tick, visual.yMin, visual.yMax);
              const isMajor = tick !== 0 && tick % 5 === 0;
              return (
                <g key={`y-${tick}`}>
                  <line
                    x1={zeroX - (isMajor ? 7 : 5)}
                    y1={y}
                    x2={zeroX + (isMajor ? 7 : 5)}
                    y2={y}
                    stroke={isMajor ? "rgba(226,232,240,0.96)" : "rgba(226,232,240,0.88)"}
                    strokeWidth={isMajor ? "2" : "1.6"}
                  />
                  <text
                    x={zeroX - 10}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-200 text-[10px] font-semibold"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            <circle cx={zeroX} cy={zeroY} r="12" fill="rgba(34,211,238,0.08)">
              <animate
                attributeName="r"
                values="8;14;12"
                dur="0.5s"
                begin="0s"
                fill="freeze"
              />
              <animate
                attributeName="opacity"
                values="0.2;0.45;0.18"
                dur="0.5s"
                begin="0s"
                fill="freeze"
              />
            </circle>
            <circle cx={zeroX} cy={zeroY} r="7" fill="none" stroke="rgba(103,232,249,0.72)" strokeWidth="1.8" />
            <circle cx={zeroX} cy={zeroY} r="6" fill="rgba(34,211,238,0.98)" />
            <text x={zeroX + 10} y={zeroY - 10} className="fill-cyan-100 text-[10px] font-semibold">
              (0,0)
            </text>

            {visual.connectPoints && pathPoints.length > 1 ? (
              <>
                <polyline
                  points={closedPolylinePoints}
                  fill="none"
                  stroke="rgba(34,211,238,0.95)"
                  strokeWidth="4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  markerEnd={visual.movementArrow ? svg.url("move-arrow") : undefined}
                />
              </>
            ) : null}

            {pathPoints.map((point, index) => (
              <g key={`${point.x}-${point.y}-${index}`}>
                <circle cx={point.px} cy={point.py} r="8" fill="rgba(6,182,212,0.95)" />
                <circle cx={point.px} cy={point.py} r="16" fill="rgba(34,211,238,0.18)" />
                {lettered ? null : (
                  <text x={point.px} y={point.py + 3} textAnchor="middle" className="fill-slate-950 text-[10px] font-black">
                    {index + 1}
                  </text>
                )}
                {point.label ? (
                  <text x={point.px + 10} y={point.py - 10} className="fill-cyan-100 text-[10px] font-black">
                    {point.label}
                  </text>
                ) : null}
              </g>
            ))}

            {interactive
              ? xTicks.flatMap((xTick) =>
                  yTicks.map((yTick) => {
                    const px = toSvgX(xTick, visual.xMin, visual.xMax);
                    const py = toSvgY(yTick, visual.yMin, visual.yMax);
                    return (
                      <g key={`pick-${xTick}-${yTick}`} className="group">
                        <circle
                          cx={px}
                          cy={py}
                          r="12"
                          fill="rgba(34,211,238,0.001)"
                          pointerEvents="all"
                          className="cursor-pointer"
                          onPointerDown={(event) => {
                            event.stopPropagation();
                            onPointSelect?.({ x: xTick, y: yTick });
                          }}
                        />
                        <circle
                          cx={px}
                          cy={py}
                          r="4"
                          fill="rgba(148,163,184,0.14)"
                          className="pointer-events-none transition-all duration-150 group-hover:fill-[rgba(103,232,249,0.38)] group-hover:r-[5]"
                        />
                      </g>
                    );
                  })
                )
              : null}

            {selectedPointPosition ? (
              <g>
                <circle cx={selectedPointPosition.px} cy={selectedPointPosition.py} r="18" fill="rgba(34,211,238,0.16)" />
                <circle
                  cx={selectedPointPosition.px}
                  cy={selectedPointPosition.py}
                  r="9"
                  fill="rgba(34,211,238,0.98)"
                  stroke="rgba(207,250,254,0.95)"
                  strokeWidth="2"
                />
              </g>
            ) : null}

            {cursorPosition ? (
              <circle
                cx={cursorPosition.px}
                cy={cursorPosition.py}
                r="13"
                fill="none"
                stroke="rgba(250,204,21,0.95)"
                strokeWidth="2.5"
                strokeDasharray="4 3"
                pointerEvents="none"
              />
            ) : null}

                <text
                  x={SIZE - PADDING - 4}
                  y={zeroY - 10}
                  textAnchor="start"
                  className="fill-cyan-200/80 text-[11px] font-medium"
                >
                  x
                </text>
                <text
                  x={zeroX + 8}
                  y={PADDING - 10}
                  className="fill-cyan-200/80 text-[11px] font-medium"
                >
                  y
                </text>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
