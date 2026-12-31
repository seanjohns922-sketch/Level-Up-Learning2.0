"use client";

import type { PracticeTask } from "@/data/activities/year1/practice-task";

type SurveyorTask = Extract<PracticeTask, { kind: "perimeterCalc" }>;
type ParkStep = NonNullable<SurveyorTask["parkStep"]>;

const FENCE = "#7A5325";
const FENCE_HI = "#9E7038";
const INK = "#2c1c07";
const WORKING = "#5b21b6";
const FILL: Record<string, [string, string]> = {
  garden: ["#A7D98A", "#77B85C"],
  paddock: ["#CBE59A", "#A6C86A"],
  playground: ["#F3D9A6", "#E0B975"],
  park: ["#9FD98F", "#6FB35C"],
};
const ICON: Record<string, string> = {
  "dog park": "🐕",
  playground: "🛝",
  "community garden": "🥕",
  "goat pen": "🐐",
  "sheep pen": "🐑",
};

const VIEW_W = 540;
const VIEW_H = 270;
const PILL_H = 26;

/** A side length in a pill, the same look as the other surveyor pictures. */
function Pill({ x, y, label, tone = "side" }: { x: number; y: number; label: string; tone?: "side" | "gate" | "roll" | "working" }) {
  const width = Math.max(52, label.length * 8.6 + 18);
  const stroke = tone === "working" ? WORKING : tone === "side" ? "rgba(201,150,42,0.85)" : "#7A5325";
  const fill = tone === "working" ? "#f4efff" : tone === "side" ? "#fffdf8" : "#fff3d6";
  return (
    <g style={{ filter: "drop-shadow(0 1.5px 1.5px rgba(120,80,20,0.22))" }}>
      <rect x={x - width / 2} y={y - PILL_H / 2} width={width} height={PILL_H} rx={12} fill={fill} stroke={stroke} strokeWidth={tone === "side" ? 1.5 : 2} />
      <text x={x} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={900} fill={tone === "working" ? WORKING : INK}>{label}</text>
    </g>
  );
}

type Box = { x: number; y: number; w: number; h: number };

/** The land inside a fence, drawn as one path so a gate can leave a gap in it. */
function FencedLand({ box, theme, icon, uid, gap }: { box: Box; theme: string; icon: string; uid: string; gap?: { from: number; to: number } }) {
  const [hi, lo] = FILL[theme] ?? FILL.park!;
  const { x, y, w, h } = box;
  const bottom = y + h;
  // The fence runs from the gate (in the top side, so a wrong-answer sheet never hides it) all the way
  // round and back, leaving the gap open.
  const fence = gap
    ? `M ${x + gap.to} ${y} L ${x + w} ${y} L ${x + w} ${bottom} L ${x} ${bottom} L ${x} ${y} L ${x + gap.from} ${y}`
    : `M ${x} ${y} L ${x + w} ${y} L ${x + w} ${bottom} L ${x} ${bottom} Z`;
  return (
    <g>
      <defs>
        <linearGradient id={`park-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={hi} />
          <stop offset="1" stopColor={lo} />
        </linearGradient>
      </defs>
      <rect x={x} y={y} width={w} height={h} fill={`url(#park-fill-${uid})`} />
      <path d={fence} fill="none" stroke={FENCE} strokeWidth={8} strokeLinejoin="round" strokeLinecap="butt" />
      <path d={fence} fill="none" stroke={FENCE_HI} strokeWidth={2.2} strokeLinejoin="round" opacity={0.7} />
      {[[x, y], [x + w, y], [x, bottom], [x + w, bottom]].map(([px, py], i) => <circle key={i} cx={px} cy={py} r={5} fill={FENCE} />)}
      <text x={x + w / 2} y={y + h / 2 + 9} textAnchor="middle" fontSize={26} opacity={0.9}>{icon}</text>
    </g>
  );
}

/** Fit a w × h metre rectangle inside `area`, centred, as large as it goes. */
function fit(wM: number, hM: number, area: Box): Box & { scale: number } {
  const scale = Math.min(area.w / wM, area.h / hM);
  const w = wM * scale, h = hM * scale;
  return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h, scale };
}

/** Labels on the sides named, set just outside the fence. */
function SideLabels({ box, wM, hM, sides }: { box: Box; wM: number; hM: number; sides: Array<"top" | "bottom" | "left" | "right"> }) {
  return (
    <>
      {sides.includes("top") ? <Pill x={box.x + box.w / 2} y={box.y - 20} label={`${wM} m`} /> : null}
      {sides.includes("bottom") ? <Pill x={box.x + box.w / 2} y={box.y + box.h + 20} label={`${wM} m`} /> : null}
      {sides.includes("left") ? <Pill x={box.x - 34} y={box.y + box.h / 2} label={`${hM} m`} /> : null}
      {sides.includes("right") ? <Pill x={box.x + box.w + 34} y={box.y + box.h / 2} label={`${hM} m`} /> : null}
    </>
  );
}

/** A roll of wire fencing standing on its end, with how much it holds. */
function FenceRoll({ cx, cy, metres, left }: { cx: number; cy: number; metres: number; left?: number }) {
  const rx = 34, ry = 12, height = 92;
  const top = cy - height / 2, bottom = cy + height / 2;
  return (
    <g aria-hidden="true">
      <path d={`M ${cx - rx} ${top} L ${cx - rx} ${bottom} A ${rx} ${ry} 0 0 0 ${cx + rx} ${bottom} L ${cx + rx} ${top}`} fill="#C9CDD2" stroke="#6B7280" strokeWidth={2} />
      {[-22, -11, 0, 11, 22].map((dx) => <line key={dx} x1={cx + dx} y1={top + ry * 0.6} x2={cx + dx} y2={bottom + ry * 0.6} stroke="#8B9097" strokeWidth={1.2} />)}
      {[0.25, 0.5, 0.75].map((f) => <path key={f} d={`M ${cx - rx} ${top + height * f} A ${rx} ${ry} 0 0 0 ${cx + rx} ${top + height * f}`} fill="none" stroke="#8B9097" strokeWidth={1.2} />)}
      <ellipse cx={cx} cy={top} rx={rx} ry={ry} fill="#E5E7EB" stroke="#6B7280" strokeWidth={2} />
      <ellipse cx={cx} cy={top} rx={10} ry={4} fill="#9CA3AF" />
      {/* the loose end runs off towards the fence */}
      <path d={`M ${cx - rx} ${bottom - 8} q -18 6 -30 2`} fill="none" stroke="#8B9097" strokeWidth={2} />
      <Pill x={cx} y={bottom + 32} label={`Roll: ${metres} m`} tone="roll" />
      {left !== undefined ? <Pill x={cx} y={top - 30} label={`${left} m left`} tone="working" /> : null}
    </g>
  );
}

/**
 * The Level 5 Week 8 park mission, drawn as its words say: the fence with a gap for the gate,
 * the fence beside the roll it comes from, or two pens the same size with space between them.
 * With `working` (after a wrong answer) the same picture carries the two steps of the working.
 */
export function ParkMissionPicture({ task, park, working = false }: { task: SurveyorTask; park: ParkStep; working?: boolean }) {
  const [wM, hM] = [task.sideLabels[0] ?? 0, task.sideLabels[1] ?? 0];
  const perimeter = task.perimeter ?? 2 * (wM + hM);
  const theme = task.theme ?? "park";
  const icon = (task.shapeName && ICON[task.shapeName]) ?? "🌳";
  const sumLine = `${task.sideLabels.join(" + ")} = ${perimeter} m`;

  let picture: React.ReactNode;
  let steps: [string, string];
  let label: string;
  if (park.step === "twoPens") {
    // Two pens side by side with a clear space between: each carries its own lengths on the outside.
    const area = (x: number): Box => ({ x, y: 40, w: 170, h: 190 });
    const left = fit(wM, hM, area(60));
    const right = fit(wM, hM, area(VIEW_W - 60 - 170));
    picture = (
      <>
        <FencedLand box={left} theme={theme} icon={icon} uid="pen-a" />
        <FencedLand box={right} theme={theme} icon={icon} uid="pen-b" />
        <SideLabels box={left} wM={wM} hM={hM} sides={["top", "bottom", "left"]} />
        <SideLabels box={right} wM={wM} hM={hM} sides={["top", "bottom", "right"]} />
        {working ? (
          <>
            <Pill x={left.x + left.w / 2} y={left.y + left.h / 2 + 34} label={`${perimeter} m`} tone="working" />
            <Pill x={right.x + right.w / 2} y={right.y + right.h / 2 + 34} label={`${perimeter} m`} tone="working" />
          </>
        ) : null}
      </>
    );
    steps = [`One pen: ${sumLine}`, `Two pens: ${perimeter} × 2 = ${perimeter * 2} m`];
    label = `Two ${task.shapeName ?? "pen"}s the same size, apart, each ${wM} m by ${hM} m`;
  } else if (park.step === "roll") {
    const box = fit(wM, hM, { x: 60, y: 40, w: 300, h: 190 });
    picture = (
      <>
        <FencedLand box={box} theme={theme} icon={icon} uid="roll" />
        <SideLabels box={box} wM={wM} hM={hM} sides={["top", "bottom", "left", "right"]} />
        <FenceRoll cx={460} cy={124} metres={park.roll} left={working ? park.roll - perimeter : undefined} />
      </>
    );
    steps = [`All the way round: ${sumLine}`, `Left on the roll: ${park.roll} − ${perimeter} = ${park.roll - perimeter} m`];
    label = `${task.shapeName ?? "Park"} ${wM} m by ${hM} m beside a roll of ${park.roll} m of fencing`;
  } else {
    const box = fit(wM, hM, { x: 70, y: 40, w: 400, h: 190 });
    // The gap is drawn to scale, but never narrower than a child can see; it sits right of the top label.
    const gapW = Math.max(park.gate * box.scale, 30);
    const from = Math.min(box.w * 0.66, box.w - gapW - 14);
    const gap = { from, to: from + gapW };
    const gapX = box.x + from + gapW / 2;
    const top = box.y;
    picture = (
      <>
        <FencedLand box={box} theme={theme} icon={icon} uid="gate" gap={gap} />
        {/* gate posts and the gate swung open into the park */}
        <rect x={box.x + gap.from - 4} y={top - 6} width={8} height={18} rx={2} fill={FENCE} />
        <rect x={box.x + gap.to - 4} y={top - 6} width={8} height={18} rx={2} fill={FENCE} />
        <line x1={box.x + gap.from} y1={top} x2={box.x + gap.from + gapW * 0.35} y2={top + gapW * 0.9} stroke={FENCE_HI} strokeWidth={4} strokeLinecap="round" strokeDasharray="5 3" />
        <SideLabels box={box} wM={wM} hM={hM} sides={["top", "bottom", "left", "right"]} />
        <Pill x={Math.min(gapX, box.x + box.w - 44)} y={top + gapW * 0.9 + 22} label={`Gate: ${park.gate} m`} tone={working ? "working" : "gate"} />
      </>
    );
    steps = [`All the way round: ${sumLine}`, `Leave out the gate: ${perimeter} − ${park.gate} = ${perimeter - park.gate} m`];
    label = `${task.shapeName ?? "Park"} ${wM} m by ${hM} m with a ${park.gate} m gap in the fence for the gate`;
  }

  return (
    <div>
      {working ? (
        <div className="mx-auto mb-1 flex max-w-[560px] flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-[16px] border-2 border-[#5b21b6]/40 bg-[#f4efff] px-3 py-1.5 text-center text-base font-black text-[#5b21b6] shadow-sm">
          <span>1. {steps[0]}</span>
          <span>2. {steps[1]}</span>
        </div>
      ) : null}
      <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} width="100%" className="mx-auto block max-h-[270px] max-w-[560px]" role="img" aria-label={label}>
        {picture}
      </svg>
    </div>
  );
}
