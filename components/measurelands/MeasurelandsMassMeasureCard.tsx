"use client";

import { useState } from "react";
import { Compass, Check, Scale } from "lucide-react";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { useEarlyHandsOn, useLessonLevel, useLevel1Look, useLevel1Pick } from "@/lib/level1-look";
import { useKeptQuizWork, useLevel2ScreenFit, useQuizPicks } from "@/lib/quiz-picks";
import { savedOrder } from "@/lib/sort-placement";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { ADD_UNIT_TARGET, AddUnitsStage } from "@/components/measurelands/MeasurelandsMeasureStage";
import { Level2TypedCount } from "@/components/measurelands/MeasureTypedNumber";
import { balanceTilt } from "@/lib/measurelands-ground-scenes";
import { addUnitsKind, orderEnds } from "@/lib/measurelands-level1-hands-on";
import { OrderPiece, OrderPodium } from "@/components/drag/OrderPodium";
import { introSpeaker } from "@/components/measurelands/introSpeaker";
import { useSvgIds } from "@/lib/svg-ids";
import { OrderUndo } from "@/components/drag/OrderUndo";

/** The intro helper's words when a lesson gives none of its own (task.introLines). */
const DEFAULT_INTRO_LINES = ["Now we can measure mass with balance cubes.", "Using the same cube each time keeps it fair. More cubes means greater mass."];

type MassTask = Extract<PracticeTask, { kind: "massMeasure" }>;

/* ── The Level 1 mass unit: a brass/stone balance cube ── */
function BalanceCube({ size = 30 }: { size?: number }) {
  const svg = useSvgIds();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <defs>
        <linearGradient id={svg.id("cube-top")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f3dd9b" />
          <stop offset="100%" stopColor="#dcb863" />
        </linearGradient>
        <linearGradient id={svg.id("cube-left")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9c7a35" />
          <stop offset="100%" stopColor="#7c5f25" />
        </linearGradient>
        <linearGradient id={svg.id("cube-right")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c19a45" />
          <stop offset="100%" stopColor="#9c7a35" />
        </linearGradient>
      </defs>
      <path d="M24 6l16 9-16 9-16-9Z" fill={svg.url("cube-top")} stroke="#5f4715" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M8 15l16 9v16l-16-9Z" fill={svg.url("cube-left")} stroke="#5f4715" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M40 15l-16 9v16l16-9Z" fill={svg.url("cube-right")} stroke="#5f4715" strokeWidth="1.4" strokeLinejoin="round" />
      {/* rivet on the top face — reads as a weight */}
      <circle cx="24" cy="15" r="2.4" fill="#fff3cf" stroke="#8a6a22" strokeWidth="1" />
    </svg>
  );
}

/* ── Level 1 balance: a level brass beam, with both pans hanging from it ── */
function BrassBalance() {
  const pans = [118, 442];
  const svg = useSvgIds();
  return (
    <svg viewBox="0 0 560 330" className="block h-auto w-full" aria-hidden>
      <defs>
        <linearGradient id={svg.id("l1-brass")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f4d58d" /><stop offset="0.55" stopColor="#d9a441" /><stop offset="1" stopColor="#9c6d1f" /></linearGradient>
        <linearGradient id={svg.id("l1-wood")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9a6a3a" /><stop offset="1" stopColor="#5e3a1c" /></linearGradient>
      </defs>
      <path d="M176 306h208l18 20H158z" fill={svg.url("l1-wood")} />
      <rect x="150" y="322" width="260" height="8" rx="4" fill="#4a2c14" />
      <path d="M270 60h20l10 248h-40z" fill={svg.url("l1-brass")} />
      <rect x="110" y="56" width="340" height="16" rx="8" fill={svg.url("l1-brass")} />
      <circle cx="280" cy="62" r="20" fill={svg.url("l1-brass")} stroke="#8a6a35" strokeWidth="3" />
      <path d="M280 8l9 38h-18z" fill="#c0392b" />
      <circle cx="280" cy="62" r="6" fill="#6a4a16" />
      {pans.map((x) => (
        <g key={x}>
          <path d={`M${x} 66L${x - 66} 190M${x} 66L${x + 66} 190`} stroke="#8a6a35" strokeWidth="2.5" />
          <circle cx={x} cy="66" r="6" fill={svg.url("l1-brass")} />
          <path d={`M${x - 78} 190h156c-6 26-40 34-78 34s-72-8-78-34z`} fill={svg.url("l1-brass")} />
          <ellipse cx={x} cy="190" rx="78" ry="8" fill="#f6dc9c" />
        </g>
      ))}
    </svg>
  );
}

/* ── Gold/violet Meazurex shell (matches the other Measurelands cards) ── */
function Shell({
  badge,
  prompt,
  speakText,
  children,
}: {
  badge: string;
  prompt: string;
  speakText?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="measurelands-shell space-y-4">
      <div
        className="measurelands-prompt-card rounded-[30px] border px-5 py-5 shadow-[0_14px_42px_rgba(76,29,149,0.1)]"
        style={{
          borderColor: "rgba(214,184,108,0.38)",
          background: "linear-gradient(145deg, rgba(255,248,232,0.98) 0%, rgba(250,243,228,0.98) 52%, rgba(244,232,205,0.96) 100%)",
        }}
      >
        <div
          className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em]"
          style={{ background: "rgba(91,33,182,0.08)", border: "1px solid rgba(167,139,250,0.34)", color: "#5b21b6" }}
        >
          {badge}
        </div>
        <div className="flex items-start gap-3">
          <div className="measurelands-prompt-text flex-1 text-2xl font-black leading-tight text-[#2c1c07] sm:text-3xl">{prompt}</div>
          <ReadAloudBtn text={speakText ?? prompt} size="md" className="shrink-0" />
        </div>
      </div>
      {children}
    </div>
  );
}

const Pan = ({ children }: { children: React.ReactNode }) => (
    <div className="flex w-[44%] flex-col items-center">
      <div
        className="flex min-h-[72px] w-full flex-wrap items-end justify-center gap-1 rounded-b-[40px] rounded-t-[12px] border-2 px-2 pb-2 pt-3"
        style={{ borderColor: "rgba(214,184,108,0.6)", background: "rgba(255,255,255,0.94)", boxShadow: "inset 0 -6px 12px rgba(180,120,20,0.12)" }}
      >
        {children}
      </div>
      <div className="mt-1 h-5 w-px bg-[#b9914e]" />
    </div>
  );

/* ── A live balance scale: object on the left pan, N cubes on the right ──
 * Object mass == cube count, so the beam sits level (a fair measurement). */
function BalanceScale({
  imageSrc,
  label,
  cubes,
  showCount = false,
  compact = false,
  unitSizes,
}: {
  imageSrc?: string;
  label: string;
  cubes: number;
  showCount?: boolean;
  compact?: boolean;
  /** Mixed cube sizes (unfair when not all equal). Overrides `cubes`. */
  unitSizes?: number[];
}) {
  const objSize = compact ? 52 : 66;
  const cubeSize = compact ? 22 : 28;
  const sizes = unitSizes ?? Array.from({ length: cubes }, () => cubeSize);
  const level1 = useLevel1Look();

  if (level1) return (
    <div className="measurelands-balance-scale mx-auto w-full max-w-[460px]">
      <div className="relative">
        <BrassBalance />
        <div className="absolute bottom-[41%] left-[7%] flex w-[28%] items-end justify-center">
          {imageSrc ? <img src={imageSrc} alt={label} className="w-[78%] object-contain drop-shadow-[0_4px_4px_rgba(76,40,10,0.3)]" style={{ maxHeight: objSize * 1.5 }} /> : <span className="text-sm font-black text-[#5f4725]">{label}</span>}
        </div>
        <div className="absolute bottom-[41%] right-[7%] flex w-[28%] flex-wrap-reverse items-end justify-center">
          {sizes.map((s, i) => <BalanceCube key={i} size={s} />)}
        </div>
      </div>
      <div className="mt-2 text-center text-sm font-black uppercase tracking-[0.14em] text-[#7c4a12]">{label}{showCount ? ` · ${cubes} ${cubes === 1 ? "cube" : "cubes"}` : ""}</div>
    </div>
  );

  return (
    <div className="measurelands-balance-scale relative mx-auto max-w-[440px] rounded-[24px] border border-[rgba(214,184,108,0.4)] bg-white p-4 shadow-sm">
      {/* balance indicator: a centred, upright needle = the scale is level/balanced */}
      <div className="relative mx-auto mb-0.5 h-4 w-full">
        <div className="absolute bottom-0 left-1/2 h-3 w-px -translate-x-1/2 bg-[rgba(180,120,20,0.3)]" />
        <div className="absolute bottom-0 left-1/2 h-4 w-[3px] -translate-x-1/2 rounded-full bg-[#b45309]" />
        <div className="absolute bottom-[13px] left-1/2 h-2 w-2 -translate-x-1/2 rounded-full border border-[#8a5a16] bg-[#d6b86c]" />
      </div>
      {/* level beam (balanced) */}
      <div className="relative mx-auto h-3 w-[88%] rounded-full" style={{ background: "linear-gradient(90deg,#b45309,#d6b86c,#b45309)" }} />
      <div className="mt-1 flex items-start justify-between">
        <Pan>
          {imageSrc ? (
            <img src={imageSrc} alt={label} className="object-contain" style={{ width: objSize, height: objSize }} />
          ) : (
            <span className="px-2 pb-2 text-sm font-black text-[#5f4725]">{label}</span>
          )}
        </Pan>
        <Pan>
          {sizes.map((s, i) => (
            <BalanceCube key={i} size={s} />
          ))}
        </Pan>
      </div>
      {/* fulcrum */}
      <div className="mx-auto mt-1 h-0 w-0" style={{ borderLeft: "18px solid transparent", borderRight: "18px solid transparent", borderBottom: "26px solid #8a5a16" }} />
      <div className="mx-auto h-2 w-28 rounded-full bg-[#8a5a16]" />
      <div className="mt-2 text-center text-sm font-black uppercase tracking-[0.14em] text-[#7c4a12]">
        {label}{showCount ? ` · ${cubes} ${cubes === 1 ? "cube" : "cubes"}` : ""}
      </div>
    </div>
  );
}

/** What a scale's read-aloud says: its object, and its cube count only when the count is printed. */
const scaleSpeech = (item: { label: string; cubes: number }, withCount: boolean) => (withCount ? `${item.label}, ${item.cubes} cubes` : item.label);

/* ── Intro / teaching ── */
/**
 * The part of a teaching caption the scale does not already show. The scale prints "TEDDY BEAR · 3 CUBES", so a caption
 * "Teddy Bear = 3 cubes" would say it twice (and push Start Measuring off an iPad screen, Level 2 Week 2): only what
 * follows, such as "small but heavy", is kept.
 */
function captionBeyondCount(caption: string | undefined, label: string, cubes: number) {
  if (!caption) return null;
  const count = `${label} = ${cubes} cube`;
  if (!caption.toLowerCase().startsWith(count.toLowerCase())) return caption;
  const rest = caption.slice(count.length).replace(/^s\b/, "").trim().replace(/^\((.*)\)$/, "$1");
  return rest || null;
}

function IntroScene({ task, onCorrect }: { task: MassTask; onCorrect: () => void }) {
  // Level 2 sets the teaching scales side by side, so Start Measuring fits an iPad screen.
  const besideScales = useLessonLevel() === 2 && (task.teachingItems?.length ?? 0) > 1;
  return (
    <Shell badge={task.badgeLabel ?? "Meazurex Mission"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[30px] border border-[rgba(214,184,108,0.36)] bg-[rgba(255,248,232,0.98)] p-5 shadow-[0_18px_38px_rgba(180,120,20,0.08)]">
        <div className="mb-4 flex items-start gap-4 rounded-[26px] border border-[rgba(167,139,250,0.22)] bg-[rgba(109,40,217,0.08)] p-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#6d28d9,#4c1d95)] text-white shadow-[0_10px_24px_rgba(109,40,217,0.24)]">
            <Compass className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <div className="text-sm font-black uppercase tracking-[0.16em] text-[#5b21b6]">{introSpeaker(task.badgeLabel)}</div>
            {(task.introLines ?? DEFAULT_INTRO_LINES).map((line, index) => (
              <p key={line} className={`text-base font-semibold leading-relaxed ${index === 0 ? "text-[#2c1c07]" : "text-[#5f4725]"}`}>{line}</p>
            ))}
          </div>
        </div>

        <div className={besideScales ? "grid gap-4 sm:grid-cols-2" : "space-y-4"}>
          {(task.teachingItems ?? []).map((item, idx) => {
            const caption = captionBeyondCount(item.caption, item.label, item.cubes);
            return (
              <div key={idx} className="rounded-[26px] border border-[rgba(214,184,108,0.28)] bg-[rgba(255,252,245,0.92)] p-3">
                {besideScales ? (
                  <div className="mx-auto max-w-[280px]"><BalanceScale imageSrc={item.imageSrc} label={item.label} cubes={item.cubes} showCount compact /></div>
                ) : (
                  <BalanceScale imageSrc={item.imageSrc} label={item.label} cubes={item.cubes} showCount compact />
                )}
                {caption ? <div className="mt-2 text-center text-sm font-bold text-[#5f4725]">{caption}</div> : null}
              </div>
            );
          })}
        </div>

        <div data-intro-start className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={onCorrect}
            className="rounded-full px-6 py-3 text-lg font-black uppercase tracking-[0.12em] text-[#fff8e1] shadow-[0_16px_32px_rgba(180,120,20,0.22)] transition hover:-translate-y-0.5"
            style={{ background: "linear-gradient(135deg, rgba(120,53,15,0.96), rgba(180,120,20,0.96), rgba(214,184,108,0.92))" }}
          >
            Start Measuring
          </button>
        </div>
      </div>
    </Shell>
  );
}

/* ── Level 1 "Measure with Cubes": the beam tips toward the object until the cubes match it ── */
function CubeScale({ object, count, target }: { object: NonNullable<MassTask["object"]>; count: number; target: number }) {
  const angle = balanceTilt(target, count);
  const drop = (side: -1 | 1) => Math.sin((angle * Math.PI) / 180) * 150 * side;
  const pan = "-mt-1 h-3 w-[160px] rounded-b-[18px] bg-[#e0b45a] ring-[3px] ring-[#6a4a16]";
  const hang = (side: -1 | 1) => ({ left: side < 0 ? "23.2%" : "76.8%", transform: `translate(-50%, ${drop(side)}px)`, transition: "transform 600ms cubic-bezier(.3,1.4,.5,1)" });
  return <div className="relative mx-auto h-[250px] w-full max-w-[560px]" data-cube-scale data-tilt={Math.sign(angle)}>
    <svg viewBox="0 0 560 250" aria-hidden="true" className="absolute inset-0 h-full w-full">
      <path d="M280 70v160M210 236h140" stroke="#6a4a16" strokeWidth="10" strokeLinecap="round" />
      <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "280px 70px", transition: "transform 600ms cubic-bezier(.3,1.4,.5,1)" }}>
        <path d="M130 70h300" stroke="#b07a25" strokeWidth="10" strokeLinecap="round" />
      </g>
      <circle cx="280" cy="70" r="12" fill="#f5c542" stroke="#6a4a16" strokeWidth="4" />
    </svg>
    <div className="absolute top-[64px] flex w-[160px] flex-col items-center" style={hang(-1)}>
      <span className="h-6 w-[3px] bg-[#6a4a16]" />
      <div className="flex h-[112px] w-[150px] items-end justify-center pb-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {object.imageSrc ? <img src={object.imageSrc} alt={object.label} draggable={false} className="max-h-[104px] max-w-[140px] object-contain" /> : <span className="text-lg font-black text-[#5f4725]">{object.label}</span>}
      </div>
      <span className={pan} />
    </div>
    <div className="absolute top-[64px] flex w-[160px] flex-col items-center" style={hang(1)}>
      <span className="h-6 w-[3px] bg-[#6a4a16]" />
      <div data-drop-target={ADD_UNIT_TARGET} aria-label="Cube pan" className="flex h-[112px] w-[150px] flex-wrap-reverse content-start items-end justify-center gap-0.5 rounded-t-2xl pb-1 data-[drag-over]:bg-[#ede9fe]">
        {Array.from({ length: count }, (_, i) => <BalanceCube key={i} size={32} />)}
      </div>
      <span className={pan} />
    </div>
  </div>;
}

/* ── Activity A/B: count the balance cubes ── */
function CountScene({ task, onCorrect, onWrong }: { task: MassTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const pick = useLevel1Pick();
  const obj = task.object;
  const addCubes = addUnitsKind(task, useLessonLevel()) === "cube";
  if (addCubes && obj) {
    return (
      <Shell badge={task.badgeLabel ?? "Measure with Cubes"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
        <AddUnitsStage kind="cube" target={obj.cubes} objectLabel={obj.label} unitName="cube" unitArt={<BalanceCube size={52} />}
          renderScene={(count) => <CubeScale object={obj} count={count} target={obj.cubes} />}
          options={task.options} correctAnswer={task.correctAnswer} onCorrect={onCorrect} onWrong={onWrong} />
      </Shell>
    );
  }
  return (
    <Shell badge={task.badgeLabel ?? "Measure with Cubes"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[24px] border border-[rgba(214,184,108,0.4)] bg-white p-4 shadow-sm">
        {obj ? <BalanceScale imageSrc={obj.imageSrc} label={obj.label} cubes={obj.cubes} /> : null}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {(task.options ?? []).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => (value === task.correctAnswer ? onCorrect() : onWrong(pick(`${value} cubes`)))}
            className="relative flex min-h-[88px] items-center justify-center rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] text-5xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <span className="absolute right-3 top-3 z-10">
              <OptionReadAloudButton text={String(value)} />
            </span>
            {value}
          </button>
        ))}
      </div>
    </Shell>
  );
}

/* ── Activity C: which object has greater / less mass? ── */
function CompareScene({ task, onCorrect, onWrong, assessmentMode }: { task: MassTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean }) {
  const pick = useLevel1Pick();
  const items = task.items ?? [];
  const showCount = !task.hideCounts && !assessmentMode;
  // Level 1: three scales sit in one row, so the third one and Next stay on an iPad screen.
  const oneRow = useLessonLevel() === 1 && items.length === 3;
  return (
    <Shell badge={task.badgeLabel ?? "Who Has Greater Mass?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className={`grid gap-4 ${oneRow ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => (item.id === task.correctOptionId ? onCorrect() : onWrong(pick(item.label)))}
            className="relative rounded-[26px] border border-transparent text-left transition hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-[rgba(167,139,250,0.25)]"
          >
            <span className="absolute right-2 top-2 z-10">
              <OptionReadAloudButton text={scaleSpeech(item, showCount)} />
            </span>
            <BalanceScale imageSrc={item.imageSrc} label={item.label} cubes={item.cubes} showCount={showCount} compact />
          </button>
        ))}
      </div>
    </Shell>
  );
}

/* ── Order the measured masses (tap lightest→heaviest, mirrors length realm) ── */
function OrderScene({ task, onCorrect, onWrong, assessmentMode }: { task: MassTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean }) {
  const items = task.items ?? [];
  const showCount = !assessmentMode;
  const expected = task.orderedIds ?? [];
  // A weekly quiz keeps the child's order on the podium once it is recorded, and after Back or Next (Level 2
  // emptied it after the last pick, so the child could not see the order given).
  const keep = useQuizPicks();
  const [picked, setPicked] = useKeptQuizWork(keep, savedOrder, []);
  const [locked, setLocked] = useState(() => keep && expected.length > 0 && picked.length === expected.length);
  const handsOn = useEarlyHandsOn();
  const labelOf = (id: string) => items.find((c) => c.id === id)?.label ?? id;
  // A Level 2 lesson or weekly quiz: four scales sit in one row, so the fourth is not pushed below an iPad
  // screen, and three are drawn a little smaller, so Next stays on it too.
  const level2Fit = useLevel2ScreenFit(assessmentMode);
  const fourInRow = level2Fit && items.length === 4;

  function pick(id: string) {
    if (locked || picked.includes(id)) return;
    const next = [...picked, id];
    setPicked(next);
    if (next.length !== expected.length) return;
    const correct = expected.every((eid, i) => next[i] === eid);
    setLocked(true);
    window.setTimeout(() => {
      if (correct) return onCorrect();
      if (!keep) { setPicked([]); setLocked(false); }
      onWrong(next.map(labelOf).join(", "));
    }, 350);
  }

  return (
    <Shell badge={task.badgeLabel ?? "Order the Masses"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {handsOn ? <OrderPodium count={expected.length} placed={picked.map(labelOf)} ends={orderEnds(task.prompt)} /> : <div className="mb-3 flex min-h-[52px] flex-wrap items-center justify-center gap-2 rounded-[22px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,248,232,0.75)] px-4 py-3">
        {picked.length === 0 ? (
          <span className="text-sm font-bold text-[#a98b52]">Tap the scales from lightest to heaviest.</span>
        ) : (
          picked.map((id, idx) => {
            const it = items.find((c) => c.id === id);
            return (
              <div key={id} className="inline-flex items-center gap-2 rounded-full border border-[rgba(214,184,108,0.4)] bg-white px-3 py-2 text-sm font-black text-[#5f4725]">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#f5d791] text-[#2c1c07]">{idx + 1}</span>
                {it?.label}
              </div>
            );
          })
        )}
      </div>}
      <div className={`grid gap-3 sm:grid-cols-3 ${fourInRow ? "lg:grid-cols-4" : ""}`}>
        {items.map((item) => {
          const step = picked.indexOf(item.id);
          const chosen = step >= 0;
          return (
            <OrderPiece
              key={item.id}
              handsOn={handsOn}
              label={`Put ${item.label} on the podium`}
              onPick={() => pick(item.id)}
              disabled={locked || chosen}
              className="relative rounded-[26px] text-left transition hover:-translate-y-1 disabled:opacity-70"
              speak={{ text: scaleSpeech(item, showCount), className: "right-2 top-2" }}
            >
              {chosen ? (
                <div className="absolute right-2 top-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0f766e] text-sm font-black text-white">{step + 1}</div>
              ) : null}
              <div className={level2Fit ? "mx-auto max-w-[290px]" : undefined}>
                <BalanceScale imageSrc={item.imageSrc} label={item.label} cubes={item.cubes} showCount={showCount} compact />
              </div>
            </OrderPiece>
          );
        })}
      </div>
      {keep ? <OrderUndo count={picked.length} locked={locked} onUndo={() => setPicked(picked.slice(0, -1))} /> : null}
    </Shell>
  );
}

/* ── Find the object with the same mass as the target ── */
function EqualScene({ task, onCorrect, onWrong, assessmentMode }: { task: MassTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean }) {
  const pick = useLevel1Pick();
  const items = task.items ?? [];
  const showCount = !assessmentMode;
  // Level 1, and a Level 2 lesson or weekly quiz, on a wide screen: the scale to match sits beside the
  // choices, so all of them fit on an iPad.
  const level2Fit = useLevel2ScreenFit(assessmentMode);
  const beside = useLessonLevel() === 1 || level2Fit;
  const target = task.target ? (
    <div className="rounded-[24px] border border-[rgba(167,139,250,0.35)] bg-[rgba(109,40,217,0.06)] p-3">
      <div className="mb-1 text-center text-xs font-black uppercase tracking-[0.16em] text-[#5b21b6]">Match this mass</div>
      <BalanceScale imageSrc={task.target.imageSrc} label={task.target.label} cubes={task.target.cubes} showCount={showCount} compact />
    </div>
  ) : null;
  const choices = (
    <div className={`grid gap-3 sm:grid-cols-3 ${beside ? "lg:col-span-3" : ""}`}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => (item.id === task.correctOptionId ? onCorrect() : onWrong(pick(item.label)))}
          className="relative rounded-[26px] text-left transition hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-[rgba(167,139,250,0.25)]"
        >
          <span className="absolute right-2 top-2 z-10">
            <OptionReadAloudButton text={scaleSpeech(item, showCount)} />
          </span>
          <BalanceScale imageSrc={item.imageSrc} label={item.label} cubes={item.cubes} showCount={showCount} compact />
        </button>
      ))}
    </div>
  );
  return (
    <Shell badge={task.badgeLabel ?? "Find the Same Mass"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {beside ? <div className="grid gap-3 lg:grid-cols-4 lg:items-center">{target}{choices}</div> : <>{target}{choices}</>}
    </Shell>
  );
}

/* ── Lesson 3: which measurement is FAIR? (all cubes the same size) ── */
function FairChooseScene({ task, onCorrect, onWrong }: { task: MassTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const pick = useLevel1Pick();
  const arrangements = task.fairArrangements ?? [];
  return (
    <Shell badge={task.badgeLabel ?? "Which Is Fair?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-3 sm:grid-cols-3">
        {arrangements.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => (a.id === task.correctOptionId ? onCorrect() : onWrong(pick(a.label)))}
            className="relative rounded-[26px] text-left transition hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-[rgba(167,139,250,0.25)]"
          >
            <span className="absolute right-2 top-2 z-10">
              <OptionReadAloudButton text={`${a.label}, ${a.units.length} cubes`} />
            </span>
            <BalanceScale imageSrc={a.imageSrc} label={a.label} cubes={a.units.length} unitSizes={a.units} compact />
          </button>
        ))}
      </div>
    </Shell>
  );
}

/* ── Lesson 3: is this one measurement fair or not? ── */
function FairJudgeScene({ task, onCorrect, onWrong }: { task: MassTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const pick = useLevel1Pick();
  const obj = task.object;
  return (
    <Shell badge={task.badgeLabel ?? "Fair or Unfair?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[24px] border border-[rgba(214,184,108,0.4)] bg-white p-4 shadow-sm">
        <BalanceScale imageSrc={obj?.imageSrc} label={obj?.label ?? ""} cubes={(task.fairUnits ?? []).length} unitSizes={task.fairUnits} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[true, false].map((opt) => (
          <button
            key={String(opt)}
            type="button"
            onClick={() => (opt === !!task.fair ? onCorrect() : onWrong(pick(opt ? "Fair" : "Not fair")))}
            className="relative flex min-h-[72px] items-center justify-center rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <span className="absolute right-3 top-3 z-10">
              <OptionReadAloudButton text={opt ? "Fair" : "Not fair"} />
            </span>
            {opt ? "Fair" : "Not fair"}
          </button>
        ))}
      </div>
    </Shell>
  );
}

/* ── Lesson 3: fix an unfair measurement → use the same cubes ── */
function FairFixScene({ task, onCorrect }: { task: MassTask; onCorrect: () => void }) {
  const obj = task.object;
  const units = task.fairUnits ?? [];
  const [fixed, setFixed] = useState(false);
  function fix() {
    if (fixed) return;
    setFixed(true);
    window.setTimeout(() => onCorrect(), 550);
  }
  return (
    <Shell badge={task.badgeLabel ?? "Fix the Measurement"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[24px] border border-[rgba(214,184,108,0.4)] bg-white p-4 shadow-sm">
        <BalanceScale
          imageSrc={obj?.imageSrc}
          label={obj?.label ?? ""}
          cubes={units.length}
          unitSizes={fixed ? undefined : units}
        />
      </div>
      <button
        type="button"
        onClick={fix}
        disabled={fixed}
        className="flex min-h-[72px] w-full items-center justify-center gap-2 rounded-[22px] border-2 border-[rgba(214,184,108,0.6)] bg-[#fffaf0] text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60"
      >
        {fixed ? <Check className="h-6 w-6 text-emerald-600" /> : <Scale className="h-6 w-6" />}
        {fixed ? "Fair now!" : "Use the same cubes"}
      </button>
    </Shell>
  );
}

/**
 * assessmentMode (weekly quizzes and tests): measured scales print no cube count, so the child counts
 * the cubes on the pan.
 */
export function MeasurelandsMassMeasureCard({
  task,
  onCorrect,
  onWrong,
  assessmentMode = false,
}: {
  task: MassTask;
  onCorrect: () => void;
  onWrong: (answer?: string) => void;
  assessmentMode?: boolean;
}) {
  if (task.scene === "intro") return <IntroScene task={task} onCorrect={onCorrect} />;
  if (task.scene === "compare") return <CompareScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
  if (task.scene === "order") return <OrderScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
  if (task.scene === "equal") return <EqualScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
  if (task.scene === "fairChoose") return <FairChooseScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "fairJudge") return <FairJudgeScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "fairFix") return <FairFixScene task={task} onCorrect={onCorrect} />;
  if (task.scene === "difference") return <DifferenceScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
  if (task.scene === "reason") return <ReasonScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
  return <CountScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
}

/** The two measured scales a "Prove it" or "how many more cubes" card compares (no counts printed). */
function ScalePair({ items }: { items: NonNullable<MassTask["items"]> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.id} className="rounded-[26px] border border-[rgba(214,184,108,0.3)] bg-[rgba(255,252,245,0.9)] p-2">
          <BalanceScale imageSrc={item.imageSrc} label={item.label} cubes={item.cubes} compact />
        </div>
      ))}
    </div>
  );
}

/* ── Year 2: prove it — why does one object have greater mass? (text MCQ) ── */
function ReasonScene({ task, onCorrect, onWrong, assessmentMode }: { task: MassTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean }) {
  const pick = useLevel1Pick();
  const items = task.items ?? [];
  // A Level 2 lesson or weekly quiz: the reasons sit beside the two scales, so the last reason and Next stay
  // on an iPad screen.
  const reasonsBeside = useLevel2ScreenFit(assessmentMode);
  const scales = <ScalePair items={items} />;
  const reasons = (
    <div className="grid grid-cols-1 gap-3">
      {(task.textOptions ?? []).map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => (value === task.correctTextOption ? onCorrect() : onWrong(pick(value)))}
          className="relative flex min-h-[64px] items-center justify-center rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] px-4 text-center text-lg font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]"
        >
          <span className="absolute right-2 top-2 z-10"><OptionReadAloudButton text={value} /></span>
          {value}
        </button>
      ))}
    </div>
  );
  return (
    <Shell badge={task.badgeLabel ?? "Prove It"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {reasonsBeside ? <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">{scales}{reasons}</div> : <>{scales}{reasons}</>}
    </Shell>
  );
}

/* ── Year 2: how many MORE cubes? (two measured masses + number MCQ) ── */
function DifferenceScene({ task, onCorrect, onWrong, assessmentMode }: { task: MassTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean }) {
  const pick = useLevel1Pick();
  const items = task.items ?? [];
  // A Level 2 lesson or weekly quiz: the typed box sits beside the two scales, so its Check and Next stay on
  // an iPad screen.
  const typedBeside = useLevel2ScreenFit(assessmentMode);
  const scales = <ScalePair items={items} />;
  const answer = (
    <Level2TypedCount label="How many more cubes?" unit="cubes" answer={task.correctAnswer ?? 0} onCorrect={onCorrect} onWrong={onWrong}>
      <div className="grid grid-cols-3 gap-3">
        {(task.options ?? []).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => (value === task.correctAnswer ? onCorrect() : onWrong(pick(`${value} cubes`)))}
            className="relative flex min-h-[88px] items-center justify-center rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] text-5xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <span className="absolute right-3 top-3 z-10"><OptionReadAloudButton text={String(value)} /></span>
            {value}
          </button>
        ))}
      </div>
    </Level2TypedCount>
  );
  return (
    <Shell badge={task.badgeLabel ?? "How Many More?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {typedBeside ? <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">{scales}{answer}</div> : <>{scales}{answer}</>}
    </Shell>
  );
}
