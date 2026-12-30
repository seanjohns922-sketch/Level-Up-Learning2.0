"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Check, RotateCcw, RotateCw } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { samePoint, type Point } from "@/data/activities/starpath/level5/coordinates";
import { useLessonLevel } from "@/lib/level1-look";
import { choiceWords, pointsWords, pointWords } from "@/lib/starpath-answer-words";
import { copyIsRight, flipCopy, markIndex, moveCopyPrompt, moveCopyTask, offGridWords, onGrid, slideCopy, STARPATH_TRANSFORM_LEVEL, turnCopy, turnCopyBack } from "@/lib/starpath-level5-6-hands-on";

type Task = Extract<PracticeTask, { kind: "starpathTransform" }>;
const STEP = 38, PAD_L = 26, PAD_T = 14, PAD_R = 14, PAD_B = 26;
const TILE = STEP - 9;

type Props = { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string) => void };

export default function StarpathTransformCard(props: Props) {
  // Level 5 slides, flips and turns: the child moves a copy of the shape instead of tapping a point.
  return useLessonLevel() === STARPATH_TRANSFORM_LEVEL && moveCopyTask(props.task) ? <MoveCopyBoard {...props} /> : <TapBoard {...props} />;
}

/**
 * Level 5: a purple copy sits on the shape. The child drags it to slide it (it clicks onto the grid),
 * flips it over the mirror line or turns it a quarter turn either way about the centre with the buttons, or
 * taps a grid point to move the marked corner there. Arrow keys slide the copy; F flips, T turns clockwise
 * and Shift+T turns back (anticlockwise). Check marks the copy
 * as the tapped point always was: its marked corner on the answer (or, for a whole triangle, every
 * vertex on the image). The drag paints only when the copy crosses a grid step, so old iPads keep up.
 */
function MoveCopyBoard({ task, onCorrect, onWrong }: Props) {
  const { bounds } = task;
  const W = PAD_L + bounds.x * STEP + PAD_R;
  const H = PAD_T + bounds.y * STEP + PAD_B;
  const cx = (x: number) => PAD_L + x * STEP;
  const cy = (y: number) => PAD_T + (bounds.y - y) * STEP;
  const [copy, setCopy] = useState<Point[]>(task.shape);
  const [moved, setMoved] = useState(false);
  const [settled, setSettled] = useState(false);
  // Said when a flip or turn would take the copy off the grid, so a press is never silently ignored.
  const [offGridNote, setOffGridNote] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; from: Point[]; moved: boolean } | null>(null);
  const mark = markIndex(task);
  const whole = !!task.expectedShape;
  const change = (next: Point[], blockedNote?: string) => {
    if (settled) return;
    if (!onGrid(next, bounds)) { if (blockedNote) setOffGridNote(blockedNote); return; }
    setCopy(next); setMoved(true); setOffGridNote(null);
  };
  const flip = () => change(flipCopy(copy, task.line), offGridWords(task, "flip"));
  const turn = () => change(turnCopy(copy, task.centre), offGridWords(task, "turn"));
  const turnBack = () => change(turnCopyBack(copy, task.centre), offGridWords(task, "turnBack"));
  const perStep = () => { const r = svgRef.current?.getBoundingClientRect(); return r && r.width ? (STEP * r.width) / W : STEP; };

  const onPointerDown = (event: PointerEvent<SVGGElement>) => {
    if (settled || drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, from: copy, moved: false };
  };
  const onPointerMove = (event: PointerEvent<SVGGElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const step = perStep();
    const dx = Math.round((event.clientX - d.x) / step);
    const dy = -Math.round((event.clientY - d.y) / step);
    const next = slideCopy(d.from, dx, dy, bounds);
    // Only a new grid position re-renders.
    if (next.some((p, i) => p.x !== copy[i]!.x || p.y !== copy[i]!.y)) { d.moved = true; change(next); }
  };
  const onPointerEnd = (event: PointerEvent<SVGGElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    if (event.type === "pointercancel") setCopy(d.from);
  };
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    const keys: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const step = keys[event.key];
    if (step) { event.preventDefault(); change(slideCopy(copy, step[0], step[1], bounds)); }
    else if (event.key === "f" || event.key === "F") { event.preventDefault(); flip(); }
    else if (event.key === "t" || event.key === "T") { event.preventDefault(); (event.shiftKey ? turnBack : turn)(); }
  };
  // A tap on a grid point moves the copy there by its marked corner.
  const tapPoint = (x: number, y: number) => change(slideCopy(copy, x - copy[mark]!.x, y - copy[mark]!.y, bounds));
  function check() {
    if (settled || !moved) return;
    setSettled(true);
    const right = copyIsRight(task, copy);
    const given = whole ? JSON.stringify(copy) : JSON.stringify(copy[mark]);
    if (right) onCorrect(given); else onWrong(pointsWords(copy));
  }
  const tile = (p: Point, fill: string, ring: boolean, key: string) => (
    <rect key={key} x={cx(p.x) - TILE / 2} y={cy(p.y) - TILE / 2} width={TILE} height={TILE} rx="4" fill={fill}
      stroke={ring ? "#ffffff" : "rgba(255,255,255,0.35)"} strokeWidth={ring ? 2.5 : 1} />
  );
  const button = "min-h-[44px] rounded-xl border-2 border-violet-200 bg-white px-4 text-[15px] font-black text-indigo-950 transition hover:border-cyan-400 disabled:opacity-40";
  const turnButton = `${button} inline-flex items-center justify-center gap-2`;
  return (
    <div className="space-y-4">
      <TaskHeading prompt={moveCopyPrompt(task.prompt)} speech={moveCopyPrompt(task.prompt)} />
      <div className="mx-auto grid max-w-3xl items-center gap-4 md:grid-cols-[minmax(0,1fr)_230px]">
        <div className="mx-auto w-fit rounded-2xl border border-cyan-300/25 bg-slate-950 p-3 shadow-[0_16px_40px_-20px_rgba(8,145,178,0.5)]">
          <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="h-auto w-[min(24rem,78vw)] touch-none" role="img" aria-label="Grid with the shape and its copy">
            {Array.from({ length: (bounds.x + 1) * (bounds.y + 1) }, (_, index) => {
              const x = index % (bounds.x + 1);
              const y = Math.floor(index / (bounds.x + 1));
              return <circle key={`d${index}`} cx={cx(x)} cy={cy(y)} r={STEP / 2 - 2} fill="transparent" onClick={() => tapPoint(x, y)} />;
            })}
            {Array.from({ length: (bounds.x + 1) * (bounds.y + 1) }, (_, index) => (
              <circle key={`p${index}`} cx={cx(index % (bounds.x + 1))} cy={cy(Math.floor(index / (bounds.x + 1)))} r="1.4" fill="rgba(148,163,255,0.38)" pointerEvents="none" />
            ))}
            {task.line ? (task.line.axis === "vertical"
              ? <line x1={cx(task.line.at)} y1={cy(0)} x2={cx(task.line.at)} y2={cy(bounds.y)} stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" pointerEvents="none" />
              : <line x1={cx(0)} y1={cy(task.line.at)} x2={cx(bounds.x)} y2={cy(task.line.at)} stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" pointerEvents="none" />) : null}
            {/* the shape, where it stays */}
            <g pointerEvents="none">
              {whole
                ? <polygon points={task.shape.map((p) => `${cx(p.x)},${cy(p.y)}`).join(" ")} fill="#22d3ee55" stroke="#22d3ee" strokeWidth="2" />
                : task.shape.map((p, i) => tile(p, "#22d3ee", i === mark, `sh${i}`))}
            </g>
            {task.centre ? <circle cx={cx(task.centre.x)} cy={cy(task.centre.y)} r="4.5" fill="#0b0a24" stroke="#fcd34d" strokeWidth="2.5" pointerEvents="none" /> : null}
            {/* the copy the child moves */}
            <g role="slider" tabIndex={0} aria-label={`Copy of the shape. Its marked corner is at ${copy[mark]!.x}, ${copy[mark]!.y}. Arrow keys slide it, F flips, T turns, Shift and T turns back`}
              aria-valuenow={copy[mark]!.x} aria-valuetext={`${copy[mark]!.x}, ${copy[mark]!.y}`} data-move-copy={`${copy[mark]!.x},${copy[mark]!.y}`}
              className={`outline-none ${settled ? "" : "cursor-grab active:cursor-grabbing"}`}
              onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onKeyDown={onKeyDown}>
              {whole
                ? <polygon points={copy.map((p) => `${cx(p.x)},${cy(p.y)}`).join(" ")} fill="rgba(167,139,250,0.55)" stroke="#c4b5fd" strokeWidth="2.5" />
                : copy.map((p, i) => tile(p, "rgba(167,139,250,0.78)", i === mark, `cp${i}`))}
              {whole ? copy.map((p, i) => <circle key={`v${i}`} cx={cx(p.x)} cy={cy(p.y)} r="5" fill="#c4b5fd" />) : null}
            </g>
          </svg>
        </div>
        <div className="flex flex-col gap-2">
          <p className="m-0 text-[14px] font-bold leading-snug text-indigo-950">Drag the purple copy to slide it. Flip or turn it with the buttons. A slide or a turn alone will not always fit: try it.</p>
          <button type="button" onClick={flip} disabled={settled} className={button}>Flip</button>
          <button type="button" onClick={turn} disabled={settled} className={turnButton}><RotateCw className="h-4 w-4 shrink-0" aria-hidden />Turn ¼</button>
          <button type="button" onClick={turnBack} disabled={settled} className={turnButton}><RotateCcw className="h-4 w-4 shrink-0" aria-hidden />Turn ¼ back</button>
          <p role="status" aria-live="polite" data-off-grid-note className={offGridNote ? "m-0 rounded-xl border-2 border-amber-300 bg-amber-50 px-3 py-2 text-[14px] font-bold leading-snug text-amber-950" : "sr-only"}>{offGridNote ?? ""}</p>
          <button type="button" onClick={() => { if (!settled) { setCopy(task.shape); setMoved(false); setOffGridNote(null); } }} disabled={settled || !moved} className={button}>Start again</button>
          <div className="flex justify-center pt-1"><SubmitButton disabled={settled || !moved} onClick={check} /></div>
        </div>
      </div>
    </div>
  );
}

function TapBoard({ task, onCorrect, onWrong }: Props) {
  const { bounds } = task;
  const W = PAD_L + bounds.x * STEP + PAD_R;
  const H = PAD_T + bounds.y * STEP + PAD_B;
  const cx = (x: number) => PAD_L + x * STEP;
  const cy = (y: number) => PAD_T + (bounds.y - y) * STEP;

  const [vertices, setVertices] = useState<Point[]>([]);
  const [selected, setSelected] = useState<Point | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  const markKey = task.markStart ? `${task.markStart.x}:${task.markStart.y}` : null;

  function submitTap() {
    if(task.expectedShape){
      if(settled || vertices.length!==task.expectedShape.length)return;
      setSettled(true);
      if(task.expectedShape.every(p=>vertices.some(v=>samePoint(p,v))))onCorrect(JSON.stringify(vertices));else onWrong(pointsWords(vertices));
      return;
    }
    if (settled || !selected) return;
    setSettled(true);
    if (task.answer && samePoint(selected, task.answer)) onCorrect(JSON.stringify(selected)); else onWrong(selected ? pointWords(selected) : "");
  }
  function submitOption() {
    if (settled || !chosen) return;
    setSettled(true);
    if ((task.correctOptionIds ?? []).includes(chosen)) onCorrect(chosen); else onWrong(choiceWords(task, chosen));
  }

  const tile = (p: Point, fill: string, ring = false, key?: string) => (
    <rect
      key={key ?? `${p.x}:${p.y}`}
      x={cx(p.x) - TILE / 2} y={cy(p.y) - TILE / 2} width={TILE} height={TILE} rx="4"
      fill={fill}
      stroke={ring ? "#ffffff" : "rgba(255,255,255,0.35)"} strokeWidth={ring ? 2.5 : 1}
      style={ring ? { filter: "drop-shadow(0 0 5px rgba(255,255,255,0.8))" } : undefined}
    />
  );

  const isTap = task.render === "tap";

  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="mx-auto w-fit rounded-2xl border border-cyan-300/25 bg-slate-950 p-3 shadow-[0_16px_40px_-20px_rgba(8,145,178,0.5)]">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-[min(20rem,78vw)]" role="img">
          {/* faint reference dots instead of a full grid */}
          {Array.from({ length: (bounds.x + 1) * (bounds.y + 1) }, (_, index) => {
            const x = index % (bounds.x + 1);
            const y = Math.floor(index / (bounds.x + 1));
            return <circle key={`d${index}`} cx={cx(x)} cy={cy(y)} r="1.4" fill="rgba(148,163,255,0.38)" />;
          })}

          {/* mirror line */}
          {task.line ? (
            task.line.axis === "vertical"
              ? <line x1={cx(task.line.at)} y1={cy(0)} x2={cx(task.line.at)} y2={cy(bounds.y)} stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" style={{ filter: "drop-shadow(0 0 5px rgba(245,158,11,0.8))" }} />
              : <line x1={cx(0)} y1={cy(task.line.at)} x2={cx(bounds.x)} y2={cy(task.line.at)} stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" style={{ filter: "drop-shadow(0 0 5px rgba(245,158,11,0.8))" }} />
          ) : null}

          {/* image tiles */}
          {(task.image ?? []).map((p) => tile(p, "rgba(167,139,250,0.85)", false, `img${p.x}:${p.y}`))}
          {/* shape tiles */}
          {task.expectedShape ? <><polygon points={task.shape.map(p=>`${cx(p.x)},${cy(p.y)}`).join(' ')} fill="#22d3ee55" stroke="#22d3ee" strokeWidth="2"/>{vertices.length>0&&<polygon points={vertices.map(p=>`${cx(p.x)},${cy(p.y)}`).join(' ')} fill="#a78bfa44" stroke="#a78bfa" strokeWidth="2"/>}</> : task.shape.map((p) => tile(p, "#22d3ee", markKey === `${p.x}:${p.y}`, `sh${p.x}:${p.y}`))}
          {/* rotation centre */}
          {task.centre ? <circle cx={cx(task.centre.x)} cy={cy(task.centre.y)} r="4.5" fill="#0b0a24" stroke="#fcd34d" strokeWidth="2.5" style={{ filter: "drop-shadow(0 0 5px rgba(252,211,77,0.9))" }} /> : null}

          {/* tap targets */}
          {isTap
            ? Array.from({ length: (bounds.x + 1) * (bounds.y + 1) }, (_, index) => {
                const x = index % (bounds.x + 1);
                const y = Math.floor(index / (bounds.x + 1));
                const sel = task.expectedShape ? vertices.some(p=>p.x===x&&p.y===y) : selected && selected.x === x && selected.y === y;
                return (
                  <g key={`t${index}`}>
                    {sel ? <circle cx={cx(x)} cy={cy(y)} r="10" fill="none" stroke="#34d399" strokeWidth="3" /> : null}
                    <circle cx={cx(x)} cy={cy(y)} r={STEP / 2 - 2} fill="transparent" style={{ cursor: settled ? "default" : "pointer" }} role="button" tabIndex={0} aria-label={`Point ${x}, ${y}`} aria-pressed={!!sel} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.currentTarget.dispatchEvent(new MouseEvent('click',{bubbles:true}));}}} onClick={() => {if(settled)return;if(task.expectedShape)setVertices(v=>sel?v.filter(p=>p.x!==x||p.y!==y):v.length<task.expectedShape!.length?[...v,{x,y}]:v);else setSelected({x,y});}} />
                  </g>
                );
              })
            : null}
        </svg>
      </div>

      {task.expectedShape&&<div className="text-center"><p>{vertices.length}/3 vertices selected. Blue: original. Purple: your image.</p><ReadAloudBtn text={`${task.speakText} Blue is the original triangle. Purple is your image. ${vertices.length} of three vertices selected.`} label="Read diagram and controls"/></div>}
      {task.render === "options" ? (
        <>
          <div className="mx-auto grid max-w-md gap-2 sm:grid-cols-3">
            {task.options?.map((option) => (
              <button key={option.id} type="button" onClick={() => !settled && setChosen(option.id)} className={["rounded-2xl border-2 p-3 text-center text-sm font-black transition", chosen === option.id ? "border-cyan-500 bg-cyan-50 text-indigo-950 ring-2 ring-cyan-300" : "border-violet-200 bg-white text-indigo-900 hover:border-cyan-400"].join(" ")}>{option.label}</button>
            ))}
          </div>
          <div className="flex justify-center"><SubmitButton disabled={settled || !chosen} onClick={submitOption} /></div>
        </>
      ) : (
        <div className="flex justify-center"><SubmitButton disabled={settled || (task.expectedShape?vertices.length!==task.expectedShape.length:!selected)} onClick={submitTap} /></div>
      )}
    </div>
  );
}

function SubmitButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return <button type="button" onClick={onClick} disabled={disabled} className="flex h-12 items-center gap-2 rounded-2xl bg-emerald-600 px-7 font-black text-white shadow-md transition hover:bg-emerald-700 active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>;
}
