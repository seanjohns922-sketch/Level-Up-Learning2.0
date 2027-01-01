"use client";

import { Compass } from "lucide-react";
import { useState } from "react";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { ADD_UNIT_TARGET, AddUnitsStage } from "@/components/measurelands/MeasurelandsMeasureStage";
import { Level2TypedCount } from "@/components/measurelands/MeasureTypedNumber";
import { useEarlyHandsOn, useLessonLevel, useLevel1Pick } from "@/lib/level1-look";
import { useKeptQuizWork, useLevel2ScreenFit, useLevelOneQuiz } from "@/lib/quiz-picks";
import { savedOrder } from "@/lib/sort-placement";
import { addUnitsKind, hasContainerWater, orderEnds } from "@/lib/measurelands-level1-hands-on";
import { ContainerWater } from "@/components/measurelands/ContainerWater";
import { OrderPiece, OrderPodium } from "@/components/drag/OrderPodium";
import { introSpeaker } from "@/components/measurelands/introSpeaker";
import { useSvgIds } from "@/lib/svg-ids";

/** The intro helper's words when a lesson gives none of its own (task.introLines). */
const DEFAULT_INTRO_LINES = ["Now we can measure how much a container holds.", "Fill it with the same cup each time, then count the cups. More cups means it holds more."];

type CapacityTask = Extract<PracticeTask, { kind: "capacityMeasure" }>;
type CapacityUnit = NonNullable<CapacityTask["sensibleUnits"]>[number]["unit"];
const SPOON_IMAGE_SRC = "/images/measurelands/week2-3d/spoon.png";
const MEASURING_JUG_IMAGE_SRC = "/images/measurelands/containers-3d/measuring-jug.png";
const BUCKET_IMAGE_SRC = "/images/measurelands/containers-3d/bucket.png";

function SpoonUnit({ size = 30 }: { size?: number }) {
  const svg = useSvgIds();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <defs>
        <linearGradient id={svg.id("spoon-bowl")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff7db" />
          <stop offset="100%" stopColor="#d4b06b" />
        </linearGradient>
      </defs>
      <ellipse cx="16" cy="16" rx="10" ry="8" fill={svg.url("spoon-bowl")} stroke="#8a6121" strokeWidth="2" />
      <path d="M22 18 L39 35" stroke="#8a6121" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/* ── The Level 1 capacity unit: a measuring cup with water ── */
function CupUnit({ size = 30 }: { size?: number }) {
  const svg = useSvgIds();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <defs>
        <linearGradient id={svg.id("cup-water")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7fd3f2" />
          <stop offset="100%" stopColor="#3f93bd" />
        </linearGradient>
      </defs>
      {/* cup body (tapered) */}
      <path d="M13 14 H35 L32 40 a2 2 0 0 1 -2 2 H18 a2 2 0 0 1 -2 -2 Z" fill="#fffaf0" stroke="#2c6a8c" strokeWidth="2" strokeLinejoin="round" />
      {/* water */}
      <path d="M14.4 19 H33.6 L31.6 36 a2 2 0 0 1 -2 1.8 H18.4 a2 2 0 0 1 -2 -1.8 Z" fill={svg.url("cup-water")} />
      {/* rim */}
      <rect x="11" y="11" width="26" height="5" rx="2.5" fill="#e7d6a6" stroke="#2c6a8c" strokeWidth="2" />
      {/* handle */}
      <path d="M35 20 a7 7 0 0 1 0 12" fill="none" stroke="#2c6a8c" strokeWidth="2.4" />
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

/* ── A measured container: the container image above a countable row of cups ── */
function CapacityMeasure({
  imageSrc,
  label,
  cups,
  showCount = false,
  compact = false,
  narrow = false,
}: {
  imageSrc?: string;
  label: string;
  cups: number;
  showCount?: boolean;
  compact?: boolean;
  /** A Level 2 lesson order card: a smaller picture and cups, so 40 cups still fit in a few rows. */
  narrow?: boolean;
}) {
  const objH = narrow ? 48 : compact ? 64 : 88;
  const cupSize = narrow ? 16 : compact ? 24 : 30;
  return (
    <div className="measurelands-capacity-measure flex flex-col items-center">
      {imageSrc ? (
        <img src={imageSrc} alt={label} className="object-contain drop-shadow-[0_8px_14px_rgba(76,40,10,0.18)]" style={{ height: objH }} />
      ) : null}
      <div
        className="mt-2 flex w-full flex-wrap items-center justify-center gap-1 rounded-[18px] border-2 px-2 py-2"
        style={{ borderColor: "rgba(214,184,108,0.55)", background: "linear-gradient(180deg, rgba(255,255,255,0.96), rgba(236,248,255,0.9))" }}
      >
        {Array.from({ length: cups }).map((_, i) => (
          <CupUnit key={i} size={cupSize} />
        ))}
      </div>
      <div className="mt-1 text-center text-sm font-black uppercase tracking-[0.14em] text-[#7c4a12]">
        {label}{showCount ? ` · ${cups} cups` : ""}
      </div>
    </div>
  );
}

/** What a container's read-aloud says: its name, and its cup count only when the count is printed. */
const containerSpeech = (item: { label: string; cups: number }, withCount: boolean) => (withCount ? `${item.label}, ${item.cups} cups` : item.label);

function unitLabel(unit: CapacityUnit) {
  if (unit === "measuringJug") return "measuring jugs";
  if (unit === "bucket") return "bucket units";
  return unit === "cup" ? "cups" : "spoons";
}

function UnitVisual({ unit, size = 46 }: { unit: CapacityUnit; size?: number }) {
  if (unit === "cup") return <CupUnit size={size} />;
  if (unit === "spoon") {
    return (
      <img
        src={SPOON_IMAGE_SRC}
        alt=""
        aria-hidden
        className="object-contain drop-shadow-[0_8px_14px_rgba(76,40,10,0.18)]"
        style={{ height: size, width: size }}
      />
    );
  }
  return (
    <img
      src={unit === "measuringJug" ? MEASURING_JUG_IMAGE_SRC : BUCKET_IMAGE_SRC}
      alt=""
      aria-hidden
      className="object-contain drop-shadow-[0_8px_14px_rgba(76,40,10,0.18)]"
      style={{ height: size, width: size }}
    />
  );
}

function CapacityUnitRow({
  unit,
  count,
  compact = false,
}: {
  unit: CapacityUnit;
  count: number;
  compact?: boolean;
}) {
  const size = compact ? 22 : 26;
  const displayCount = Math.min(count, unit === "spoon" ? 24 : 18);
  return (
    <div
      className="mt-2 flex w-full flex-wrap items-center justify-center gap-1 rounded-[18px] border-2 px-2 py-2"
      style={{ borderColor: "rgba(214,184,108,0.55)", background: "linear-gradient(180deg, rgba(255,255,255,0.96), rgba(236,248,255,0.9))" }}
    >
      {Array.from({ length: displayCount }).map((_, i) => <UnitVisual key={`${unit}-${i}`} unit={unit} size={size} />)}
      {count > displayCount ? <span className="px-1 text-sm font-black text-[#7c4a12]">+{count - displayCount}</span> : null}
    </div>
  );
}

function FairComparisonCard({
  comparison,
  compact = false,
}: {
  comparison: NonNullable<CapacityTask["fairComparison"]> | NonNullable<CapacityTask["fairComparisons"]>[number];
  compact?: boolean;
}) {
  const objH = compact ? 56 : 78;
  return (
    <div className="measurelands-capacity-fair-card rounded-[24px] border border-[rgba(214,184,108,0.35)] bg-[rgba(255,252,245,0.94)] p-3">
      {comparison.containerImageSrc ? (
        <div className="mb-2 flex justify-center">
          <img
            src={comparison.containerImageSrc}
            alt={comparison.label}
            className="object-contain drop-shadow-[0_8px_14px_rgba(76,40,10,0.18)]"
            style={{ height: objH }}
          />
        </div>
      ) : null}
      <div className="mb-2 text-center text-sm font-black uppercase tracking-[0.14em] text-[#7c4a12]">{comparison.label}</div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-[18px] border border-[rgba(167,139,250,0.28)] bg-white p-2">
          <div className="text-center text-[11px] font-black uppercase tracking-[0.14em] text-[#5b21b6]">Explorer A</div>
          <CapacityUnitRow unit={comparison.left.unit} count={comparison.left.count} compact={compact} />
          <div className="mt-1 text-center text-xs font-bold text-[#5f4725]">
            {comparison.left.count} {unitLabel(comparison.left.unit)}
          </div>
        </div>
        <div className="rounded-[18px] border border-[rgba(167,139,250,0.28)] bg-white p-2">
          <div className="text-center text-[11px] font-black uppercase tracking-[0.14em] text-[#5b21b6]">Explorer B</div>
          <CapacityUnitRow unit={comparison.right.unit} count={comparison.right.count} compact={compact} />
          <div className="mt-1 text-center text-xs font-bold text-[#5f4725]">
            {comparison.right.count} {unitLabel(comparison.right.unit)}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Intro / teaching ── */
function IntroScene({ task, onCorrect }: { task: CapacityTask; onCorrect: () => void }) {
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

        {task.fairComparison ? (
          <div className="space-y-3">
            <FairComparisonCard comparison={task.fairComparison} />
            <div className="text-center text-sm font-bold text-[#5f4725]">
              Same container. Different measuring tools. Different results.
            </div>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {(task.teachingItems ?? []).map((item, idx) => (
              <div key={idx} className="rounded-[26px] border border-[rgba(214,184,108,0.28)] bg-[rgba(255,252,245,0.92)] p-3">
                <CapacityMeasure imageSrc={item.imageSrc} label={item.label} cups={item.cups} showCount compact />
                {item.caption ? <div className="mt-2 text-center text-sm font-bold text-[#5f4725]">{item.caption}</div> : null}
              </div>
            ))}
          </div>
        )}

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

/* ── Activity A/B: count the cups ── */
/* ── "Fill with Cups" (Level 1) and "Count the Cups" (Level 2): each cup poured raises the water until the container is full ── */
function PourScene({ container, count }: { container: NonNullable<CapacityTask["container"]>; count: number }) {
  const rowsOfTen = container.cups > 10;
  return <div className="flex flex-col items-center gap-3" data-pour-scene>
    <div data-drop-target={ADD_UNIT_TARGET} aria-label={`Pour into the ${container.label}`} className="relative rounded-[22px] p-2 data-[drag-over]:bg-[#ede9fe]">
      <ContainerWater src={container.imageSrc ?? ""} label={container.label} share={count / container.cups} heightPx={210} />
    </div>
    {/* Past ten, the poured cups stack in rows of ten so a big count reads as tens and ones. */}
    <div className={`min-h-[44px] items-center justify-center gap-1 rounded-[18px] border-2 border-[rgba(214,184,108,0.55)] bg-white/90 px-3 py-1 ${rowsOfTen ? "grid grid-cols-10" : "flex flex-wrap"}`} aria-label={`${count} cups poured`} data-cup-rows={rowsOfTen ? Math.ceil(count / 10) : undefined}>
      {count ? Array.from({ length: count }, (_, i) => <CupUnit key={i} size={rowsOfTen ? 28 : 36} />) : <span className={`text-sm font-bold text-[#a98b52] ${rowsOfTen ? "col-span-10 text-center" : ""}`}>Cups poured go here</span>}
    </div>
  </div>;
}

function CountScene({ task, onCorrect, onWrong }: { task: CapacityTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const pick = useLevel1Pick();
  const c = task.container;
  const pourCups = addUnitsKind(task, useLessonLevel()) === "cup" && Boolean(c?.imageSrc && hasContainerWater(c.imageSrc));
  if (pourCups && c) {
    return (
      <Shell badge={task.badgeLabel ?? "Fill with Cups"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
        <AddUnitsStage kind="cup" target={c.cups} objectLabel={c.label} unitName="cup" unitArt={<CupUnit size={56} />} bulk={c.cups > 10 ? 10 : undefined}
          renderScene={(count) => <PourScene container={c} count={count} />}
          options={task.options} correctAnswer={task.correctAnswer} onCorrect={onCorrect} onWrong={onWrong} />
      </Shell>
    );
  }
  return (
    <Shell badge={task.badgeLabel ?? "Fill with Cups"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[24px] border border-[rgba(214,184,108,0.4)] bg-white p-4 shadow-sm">
        {c ? <CapacityMeasure imageSrc={c.imageSrc} label={c.label} cups={c.cups} /> : null}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {(task.options ?? []).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => (value === task.correctAnswer ? onCorrect() : onWrong(pick(`${value} cups`)))}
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

/* ── Activity C: which holds more / less? ── */
function CompareScene({ task, onCorrect, onWrong, assessmentMode }: { task: CapacityTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean }) {
  const pick = useLevel1Pick();
  const items = task.items ?? [];
  const showCount = !task.hideCounts && !assessmentMode;
  return (
    <Shell badge={task.badgeLabel ?? "Which Holds More?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => (item.id === task.correctOptionId ? onCorrect() : onWrong(pick(item.label)))}
            className="relative rounded-[26px] border border-[rgba(214,184,108,0.3)] bg-[rgba(255,252,245,0.9)] p-3 text-left transition hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-[rgba(167,139,250,0.25)]"
          >
            <span className="absolute right-3 top-3 z-10">
              <OptionReadAloudButton text={containerSpeech(item, showCount)} />
            </span>
            <CapacityMeasure imageSrc={item.imageSrc} label={item.label} cups={item.cups} showCount={showCount} compact />
          </button>
        ))}
      </div>
    </Shell>
  );
}

function OrderScene({ task, onCorrect, onWrong, assessmentMode }: { task: CapacityTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean }) {
  const items = task.items ?? [];
  const showCount = !assessmentMode;
  const expected = task.orderedIds ?? [];
  // A Level 1 weekly quiz keeps the child's order on the podium once it is recorded, and after Back or Next.
  const keep = useLevelOneQuiz();
  const [picked, setPicked] = useKeptQuizWork(keep, savedOrder, []);
  const [locked, setLocked] = useState(() => keep && expected.length > 0 && picked.length === expected.length);
  const handsOn = useEarlyHandsOn();
  const labelOf = (id: string) => items.find((c) => c.id === id)?.label ?? id;
  // A Level 2 lesson or weekly quiz draws its containers narrow (smaller pictures and cups), and four or five
  // sit in one row, so a bathtub's 40 cups or the last container are not pushed below an iPad screen.
  const narrow = useLevel2ScreenFit(assessmentMode);
  const rowClass = !narrow ? "" : items.length === 4 ? "lg:grid-cols-4" : items.length === 5 ? "lg:grid-cols-5" : "";
  const orderHint = task.prompt.toLowerCase().includes("greatest to least")
    ? "Tap the containers from greatest to least capacity."
    : "Tap the containers from least to greatest capacity.";

  function pick(id: string) {
    if (locked || picked.includes(id)) return;
    const next = [...picked, id];
    setPicked(next);
    if (next.length !== expected.length) return;
    const correct = expected.every((eid, i) => next[i] === eid);
    setLocked(true);
    window.setTimeout(() => {
      if (correct) return onCorrect();
      if (!keep) {
        setPicked([]);
        setLocked(false);
      }
      onWrong(next.map(labelOf).join(", "));
    }, 350);
  }

  return (
    <Shell badge={task.badgeLabel ?? "Order the Capacities"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {handsOn ? <OrderPodium count={expected.length} placed={picked.map(labelOf)} ends={orderEnds(task.prompt)} /> : <div className="mb-3 flex min-h-[52px] flex-wrap items-center justify-center gap-2 rounded-[22px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,248,232,0.75)] px-4 py-3">
        {picked.length === 0 ? (
          <span className="text-sm font-bold text-[#a98b52]">{orderHint}</span>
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
      <div className={`grid gap-3 sm:grid-cols-3 ${rowClass}`}>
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
              className="relative rounded-[26px] border border-[rgba(214,184,108,0.3)] bg-[rgba(255,252,245,0.9)] p-3 text-left transition hover:-translate-y-1 disabled:opacity-70"
              speak={{ text: containerSpeech(item, showCount), className: "right-3 top-3" }}
            >
              {chosen ? (
                <div className="absolute right-2 top-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0f766e] text-sm font-black text-white">{step + 1}</div>
              ) : null}
              <CapacityMeasure imageSrc={item.imageSrc} label={item.label} cups={item.cups} showCount={showCount} compact narrow={narrow} />
            </OrderPiece>
          );
        })}
      </div>
    </Shell>
  );
}

function EqualScene({ task, onCorrect, onWrong, assessmentMode }: { task: CapacityTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean }) {
  const pick = useLevel1Pick();
  const items = task.items ?? [];
  const showCount = !assessmentMode;
  return (
    <Shell badge={task.badgeLabel ?? "Find the Same Capacity"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {task.target ? (
        <div className="rounded-[24px] border border-[rgba(167,139,250,0.35)] bg-[rgba(109,40,217,0.06)] p-3">
          <div className="mb-1 text-center text-xs font-black uppercase tracking-[0.16em] text-[#5b21b6]">Match this capacity</div>
          <CapacityMeasure imageSrc={task.target.imageSrc} label={task.target.label} cups={task.target.cups} showCount={showCount} compact />
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-3">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => (item.id === task.correctOptionId ? onCorrect() : onWrong(pick(item.label)))}
            className="relative rounded-[26px] border border-[rgba(214,184,108,0.3)] bg-[rgba(255,252,245,0.9)] p-3 text-left transition hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-[rgba(167,139,250,0.25)]"
          >
            <span className="absolute right-3 top-3 z-10">
              <OptionReadAloudButton text={containerSpeech(item, showCount)} />
            </span>
            <CapacityMeasure imageSrc={item.imageSrc} label={item.label} cups={item.cups} showCount={showCount} compact />
          </button>
        ))}
      </div>
    </Shell>
  );
}

function DifferenceScene({ task, onCorrect, onWrong }: { task: CapacityTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const pick = useLevel1Pick();
  const items = task.items ?? [];
  return (
    <Shell badge={task.badgeLabel ?? "How Many More Cups?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.id} className="rounded-[26px] border border-[rgba(214,184,108,0.3)] bg-[rgba(255,252,245,0.9)] p-3">
            <CapacityMeasure imageSrc={item.imageSrc} label={item.label} cups={item.cups} showCount compact />
          </div>
        ))}
      </div>
      <Level2TypedCount label="How many more cups?" unit="cups" answer={task.correctAnswer ?? 0} onCorrect={onCorrect} onWrong={onWrong}>
      <div className="grid grid-cols-3 gap-3">
        {(task.options ?? []).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => (value === task.correctAnswer ? onCorrect() : onWrong(pick(`${value} cups`)))}
            className="relative flex min-h-[88px] items-center justify-center rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] text-5xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <span className="absolute right-3 top-3 z-10">
              <OptionReadAloudButton text={String(value)} />
            </span>
            {value}
          </button>
        ))}
      </div>
      </Level2TypedCount>
    </Shell>
  );
}

function FairChooseScene({ task, onCorrect, onWrong }: { task: CapacityTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const pick = useLevel1Pick();
  return (
    <Shell badge={task.badgeLabel ?? "Which Measurement Is Fair?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-3 sm:grid-cols-2">
        {(task.fairComparisons ?? []).map((comparison) => (
          <div key={comparison.id} className="relative">
            <button
              type="button"
              onClick={() => (comparison.id === task.correctOptionId ? onCorrect() : onWrong(pick(comparison.label)))}
              className="w-full rounded-[26px] text-left transition hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-[rgba(167,139,250,0.25)]"
            >
              <FairComparisonCard comparison={comparison} compact />
            </button>
            <span className="absolute right-3 top-3 z-10">
              <OptionReadAloudButton text={`${comparison.label}. Explorer A used ${comparison.left.count} ${unitLabel(comparison.left.unit)}. Explorer B used ${comparison.right.count} ${unitLabel(comparison.right.unit)}.`} />
            </span>
          </div>
        ))}
      </div>
    </Shell>
  );
}

function FairJudgeScene({ task, onCorrect, onWrong }: { task: CapacityTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const pick = useLevel1Pick();
  const comparison = task.fairComparison;
  const problemOptions = task.problemOptions ?? [task.fair ? "Fair" : "Not fair", task.fair ? "Not fair" : "Fair"];
  return (
    <Shell badge={task.badgeLabel ?? "Find the Problem"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {comparison ? <FairComparisonCard comparison={comparison} /> : null}
      <div className="grid gap-3 sm:grid-cols-3">
        {problemOptions.map((option) => {
          const correct = task.correctProblem ? option === task.correctProblem : (task.fair ? option === "Fair" : option === "Not fair");
          return (
            <div key={option} className="relative">
              <button
                type="button"
                onClick={() => (correct ? onCorrect() : onWrong(pick(option)))}
                className="w-full rounded-[22px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] px-4 py-5 text-lg font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5"
              >
                {option}
              </button>
              <span className="absolute right-3 top-3 z-10">
                <OptionReadAloudButton text={option} />
              </span>
            </div>
          );
        })}
      </div>
    </Shell>
  );
}

function BetterUnitScene({ task, onCorrect, onWrong }: { task: CapacityTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const pick = useLevel1Pick();
  return (
    <Shell badge={task.badgeLabel ?? "Choose the Better Unit"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {task.fairComparison ? (
        <FairComparisonCard comparison={task.fairComparison} />
      ) : task.target ? (
        <div className="rounded-[24px] border border-[rgba(167,139,250,0.35)] bg-[rgba(109,40,217,0.06)] p-3">
          <CapacityMeasure imageSrc={task.target.imageSrc} label={task.target.label} cups={task.target.cups} compact />
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {(task.sensibleUnits ?? []).map((option) => (
          <div key={option.id} className="relative">
            <button
              type="button"
              onClick={() => (option.id === task.correctOptionId ? onCorrect() : onWrong(pick(option.label)))}
              className="flex min-h-[140px] w-full flex-col items-center justify-center gap-3 rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] px-4 py-5 text-lg font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5"
            >
              <UnitVisual unit={option.unit} size={54} />
              <span>{option.label}</span>
            </button>
            <span className="absolute right-3 top-3 z-10">
              <OptionReadAloudButton text={option.label} />
            </span>
          </div>
        ))}
      </div>
    </Shell>
  );
}

/**
 * assessmentMode (weekly quizzes and tests): measured containers print no cup count, so the child
 * counts the cups under each one.
 */
export function MeasurelandsCapacityMeasureCard({
  task,
  onCorrect,
  onWrong,
  assessmentMode = false,
}: {
  task: CapacityTask;
  onCorrect: () => void;
  onWrong: (answer?: string) => void;
  assessmentMode?: boolean;
}) {
  if (task.scene === "intro") return <IntroScene task={task} onCorrect={onCorrect} />;
  if (task.scene === "compare") return <CompareScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
  if (task.scene === "order") return <OrderScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
  if (task.scene === "equal") return <EqualScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
  if (task.scene === "difference") return <DifferenceScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "fairChoose") return <FairChooseScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "fairJudge") return <FairJudgeScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "betterUnit") return <BetterUnitScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  return <CountScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
}
