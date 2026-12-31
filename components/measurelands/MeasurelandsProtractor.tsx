"use client";

import { useRef } from "react";
import { angleFromKey } from "@/lib/measurelands-level4-6-hands-on";

// The permanent Measurelands protractor (Levels 5-6). Dual-scale (inner + outer),
// premium styling, optional scale/baseline highlighting, and an optional
// draggable arm for constructing angles. All whole degrees, 0-180.

const W = 480, H = 300;
const VX = 240, VY = 236, R = 196;

function pt(deg: number, len: number): [number, number] {
  const r = (deg * Math.PI) / 180;
  return [VX + len * Math.cos(r), VY - len * Math.sin(r)];
}

export function MeasurelandsProtractor({
  angle = 60,
  baselineSide = "right",
  guidance = "none",
  interactive = false,
  targetDeg,
  currentDeg,
  onDeg,
  highlightCentre = false,
  showReading = false,
  showInteractiveReading = true,
  size = 460,
  labelSize = 11.5,
}: {
  angle?: number;
  baselineSide?: "left" | "right";
  guidance?: "full" | "baseline" | "none";
  interactive?: boolean;
  targetDeg?: number;
  currentDeg?: number;
  onDeg?: (deg: number) => void;
  highlightCentre?: boolean;
  showReading?: boolean;
  showInteractiveReading?: boolean;
  size?: number;
  /** Scale numbers' size in viewBox units: larger where the protractor is drawn small (Level 5 weekly quiz). */
  labelSize?: number;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragging = useRef(false);

  // Direction (deg CCW from +x) of the two arms.
  const baselineDeg = baselineSide === "right" ? 0 : 180;
  const shownAngle = interactive ? currentDeg ?? 0 : angle;
  const armDeg = interactive ? currentDeg ?? 0 : baselineSide === "right" ? angle : 180 - angle;
  const correctScale: "outer" | "inner" = baselineSide === "right" ? "outer" : "inner";

  const degFromEvent = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return 0;
    const rect = svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const py = ((e.clientY - rect.top) / rect.height) * H;
    let deg = (Math.atan2(VY - py, px - VX) * 180) / Math.PI;
    deg = Math.max(0, Math.min(180, deg));
    if (targetDeg != null && Math.abs(deg - targetDeg) <= 4) return targetDeg; // magnetic snap
    return Math.round(deg);
  };
  const move = (e: React.PointerEvent) => { if (dragging.current && onDeg) onDeg(degFromEvent(e)); };

  const ticks: React.ReactNode[] = [];
  for (let t = 0; t <= 180; t += 1) {
    const major = t % 10 === 0;
    const [x1, y1] = pt(t, R);
    const [x2, y2] = pt(t, R - (major ? 16 : t % 5 === 0 ? 9 : 5));
    ticks.push(<line key={`t${t}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#6d5b2a" strokeWidth={major ? 1.8 : t % 5 === 0 ? 1 : 0.6} />);
  }
  const num = (scale: "outer" | "inner") => {
    const active = guidance === "full" ? correctScale === scale : true;
    const faded = guidance === "full" && correctScale !== scale;
    // Bigger numbers sit a little further inside the ticks, so the inner scale never touches them.
    const rad = scale === "outer" ? R + 15 + (labelSize - 11.5) / 2 : R - 24 - (labelSize - 11.5) / 2;
    const out: React.ReactNode[] = [];
    for (let t = 0; t <= 180; t += 10) {
      const val = scale === "outer" ? t : 180 - t;
      const [x, y] = pt(t, rad);
      out.push(<text key={`${scale}${t}`} x={x} y={y + (t === 0 || t === 180 ? 18 : 4)} textAnchor="middle" stroke="#fffaf0" strokeWidth={2} paintOrder="stroke" fontSize={labelSize} fontWeight={active && guidance === "full" ? 900 : 700} fill={faded ? "rgba(120,90,40,0.32)" : active && guidance === "full" ? "#b45309" : "#5a4423"}>{val}</text>);
    }
    return out;
  };

  const [bx, by] = pt(baselineDeg, R);
  const [ax, ay] = pt(armDeg, R);
  // Keep the drag handle well inside both numbered scales.
  const [hx, hy] = pt(armDeg, R - 65);
  const baseGlow = guidance === "full" || guidance === "baseline";
  const atTarget = interactive && targetDeg != null && currentDeg === targetDeg;

  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: size, touchAction: "none" }}
      // A protractor the child turns is a slider: arrow keys turn the arm by 1°, Shift and an arrow by 10° (ML5-25).
      {...(interactive && onDeg ? {
        role: "slider", tabIndex: 0, "aria-valuemin": 0, "aria-valuemax": 180, "aria-valuenow": currentDeg ?? 0,
        "aria-label": "Protractor arm. Arrow keys turn it by 1 degree, Shift and an arrow by 10",
        className: "outline-none focus-visible:ring-4 focus-visible:ring-[#7c3aed]/50",
        onKeyDown: (event: React.KeyboardEvent) => { const next = angleFromKey(event, currentDeg ?? 0); if (next !== null) { event.preventDefault(); onDeg(next); } },
      } : { role: "img", "aria-label": "protractor" })}
      onPointerMove={interactive ? move : undefined}
      onPointerUp={interactive ? () => { dragging.current = false; } : undefined}
      onPointerLeave={interactive ? () => { dragging.current = false; } : undefined}
    >
      <style>{"@keyframes mlGlowArc{0%,100%{opacity:.5}50%{opacity:1}}@keyframes mlRing{0%{r:10;opacity:1}100%{r:26;opacity:0}}"}</style>
      {/* protractor body */}
      <path d={`M ${VX - R} ${VY} A ${R} ${R} 0 0 1 ${VX + R} ${VY} Z`} fill="rgba(124,58,237,0.07)" stroke="#c9962a" strokeWidth={3} />
      <line x1={VX - R} y1={VY} x2={VX + R} y2={VY} stroke="#c9962a" strokeWidth={3} />
      {ticks}
      {/* active-scale glowing band */}
      {guidance === "full" ? (
        <path d={`M ${pt(0, correctScale === "outer" ? R + 2 : R - 12)[0]} ${pt(0, correctScale === "outer" ? R + 2 : R - 12)[1]} A ${correctScale === "outer" ? R + 2 : R - 12} ${correctScale === "outer" ? R + 2 : R - 12} 0 0 1 ${pt(180, correctScale === "outer" ? R + 2 : R - 12)[0]} ${pt(180, correctScale === "outer" ? R + 2 : R - 12)[1]}`} fill="none" stroke="rgba(245,158,11,0.4)" strokeWidth={8} strokeLinecap="round" style={{ animation: "mlGlowArc 1.6s ease infinite" }} />
      ) : null}
      {/* baseline arm */}
      {baseGlow ? <line x1={VX} y1={VY} x2={bx} y2={by} stroke="#f59e0b" strokeWidth={11} strokeLinecap="round" opacity={0.5} style={{ filter: "drop-shadow(0 0 3px rgba(245,158,11,0.9))" }} /> : null}
      <line x1={VX} y1={VY} x2={bx} y2={by} stroke="#2c1c07" strokeWidth={5} strokeLinecap="round" />
      {/* angle wedge arc */}
      <path d={`M ${pt(baselineDeg, 46)[0]} ${pt(baselineDeg, 46)[1]} A 46 46 0 0 ${baselineDeg === 0 ? 0 : 1} ${pt(armDeg, 46)[0]} ${pt(armDeg, 46)[1]}`} fill="none" stroke="#5b21b6" strokeWidth={3} />
      {/* measured arm */}
      <line x1={VX} y1={VY} x2={ax} y2={ay} stroke={atTarget ? "#16a34a" : "#7c3aed"} strokeWidth={2} strokeLinecap="round" style={atTarget ? { filter: "drop-shadow(0 0 5px rgba(22,163,74,0.8))" } : undefined} />
      {interactive ? (
        <circle cx={hx} cy={hy} r={14} fill={atTarget ? "#16a34a" : "#7c3aed"} stroke="#fff" strokeWidth={3} style={{ cursor: "grab" }}
          onPointerDown={(e) => { dragging.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); }} />
      ) : null}
      {num("outer")}
      {num("inner")}
      {/* vertex + live value */}
      {highlightCentre ? <circle cx={VX} cy={VY} r={10} fill="none" stroke="#16a34a" strokeWidth={3} style={{ animation: "mlRing 1.1s ease-out infinite" }} /> : null}
      <circle cx={VX} cy={VY} r={7} fill={highlightCentre ? "#16a34a" : "#5b21b6"} stroke="#fff" strokeWidth={2} />
      {showReading ? (
        <g>
          <rect x={pt(armDeg, R - 44)[0] - 30} y={pt(armDeg, R - 44)[1] - 17} width={60} height={30} rx={9} fill="#b45309" />
          <text x={pt(armDeg, R - 44)[0]} y={pt(armDeg, R - 44)[1] + 4} textAnchor="middle" fontSize={17} fontWeight={900} fill="#fff">{shownAngle}°</text>
        </g>
      ) : null}
      {interactive && showInteractiveReading ? (
        <g>
          <rect x={VX - 44} y={VY + 14} width={88} height={34} rx={10} fill={atTarget ? "#16a34a" : "#5b21b6"} />
          <text x={VX} y={VY + 37} textAnchor="middle" fontSize={22} fontWeight={900} fill="#fff">{shownAngle}°{atTarget ? " ✓" : ""}</text>
        </g>
      ) : null}
    </svg>
  );
}
