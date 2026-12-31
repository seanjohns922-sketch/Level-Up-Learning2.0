"use client";

import NumbotArtwork from "@/components/legends/NumbotArtwork";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Flag } from "lucide-react";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import DragPiece from "@/components/drag/DragPiece";
import GroundObjectToken from "@/components/ground/GroundObjectToken";
import TenFrameBuilder, { type CounterPart } from "@/components/ground/hands-on/TenFrameBuilder";
import PairUpBoard from "@/components/ground/hands-on/PairUpBoard";
import HopTrack from "@/components/ground/hands-on/HopTrack";
import { hopTrackPlan, isHopTask, isPairUpTask } from "@/lib/ground-hands-on";
import { speak } from "@/lib/speak";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

type GroundCollectTask = Extract<PracticeTask, { kind: "groundCollect" }>;
type GroundBuildTask = Extract<PracticeTask, { kind: "groundBuild" }>;
type GroundCompareTask = Extract<PracticeTask, { kind: "groundCompare" }>;
type GroundFlashTask = Extract<PracticeTask, { kind: "groundFlash" }>;
type GroundHuntTask = Extract<PracticeTask, { kind: "groundHunt" }>;
type GroundSequenceTask = Extract<PracticeTask, { kind: "groundSequence" }>;
type GroundTapCountTask = Extract<PracticeTask, { kind: "groundTapCount" }>;
type GroundMoveCountTask = Extract<PracticeTask, { kind: "groundMoveCount" }>;
type GroundFeedTask = Extract<PracticeTask, { kind: "groundFeed" }>;
type GroundSoundCountTask = Extract<PracticeTask, { kind: "groundSoundCount" }>;
type GroundOrderTapTask = Extract<PracticeTask, { kind: "groundOrderTap" }>;
type GroundGrowingCountTask = Extract<PracticeTask, { kind: "groundGrowingCount" }>;
type GroundObjectType = GroundCollectTask["objectType"];

type GroundPatternLayout = GroundFlashTask["patternLayout"];
type BuildVisualStyle = GroundBuildTask["visualStyle"];
type CompareVisualStyle = GroundCompareTask["visualStyle"];

function getPatternGrid(layout: GroundPatternLayout, quantity: number) {
  if (layout === "ten_frame") {
    return { columns: 5, slots: quantity > 10 ? 20 : 10, filled: Array.from({ length: quantity }, (_, index) => index) };
  }
  if (layout === "finger") {
    return { columns: 5, slots: 5, filled: Array.from({ length: Math.min(quantity, 5) }, (_, index) => index) };
  }
  if (layout === "domino") {
    const patterns: Record<number, number[]> = {
      1: [1],
      2: [0, 2],
      3: [0, 1, 2],
      4: [0, 2, 3, 5],
      5: [0, 1, 2, 3, 5],
      6: [0, 1, 2, 3, 4, 5],
      7: [0, 1, 2, 3, 4, 5, 6],
      8: [0, 1, 2, 3, 4, 5, 6, 7],
      9: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      10: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    };
    return { columns: 2, slots: 10, filled: patterns[quantity] ?? Array.from({ length: Math.min(quantity, 10) }, (_, index) => index) };
  }
  if (layout === "symmetry") {
    const patterns: Record<number, number[]> = {
      1: [2],
      2: [1, 3],
      3: [1, 2, 3],
      4: [0, 1, 3, 4],
      5: [0, 1, 2, 3, 4],
      6: [0, 1, 3, 4, 6, 7],
      7: [0, 1, 2, 3, 4, 6, 7],
      8: [0, 1, 2, 3, 4, 5, 6, 7],
      9: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      10: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    };
    return { columns: 5, slots: 10, filled: patterns[quantity] ?? Array.from({ length: Math.min(quantity, 10) }, (_, index) => index) };
  }
  const dicePatterns: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  return { columns: 3, slots: 9, filled: dicePatterns[quantity] ?? Array.from({ length: Math.min(quantity, 9) }, (_, index) => index) };
}

function StructuredFrame({
  quantity,
  objectType,
  columns,
  slots,
  filled,
}: {
  quantity: number;
  objectType: GroundObjectType;
  columns: number;
  slots: number;
  filled: number[];
}) {
  return (
    <div className="mx-auto grid justify-center gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {Array.from({ length: slots }).map((_, index) => {
        const isFilled = filled.includes(index);
        return (
          isFilled
            ? <GroundObjectToken key={`${objectType}-${quantity}-${index}`} objectType={objectType} size="sm" />
            : <span key={`${objectType}-${quantity}-${index}`} className="h-9 w-9 rounded-lg border border-dashed border-slate-200 bg-white/60" />
        );
      })}
    </div>
  );
}

function StructuredReveal({ quantity, objectType, patternLayout }: { quantity: number; objectType: GroundObjectType; patternLayout?: GroundPatternLayout }) {
  if (patternLayout === "ten_frame" && quantity > 10) {
    return (
      <div className="mx-auto flex max-w-[260px] flex-col gap-3">
        <div className="rounded-lg border border-cyan-200 bg-white p-2 shadow-sm">
          <div className="mb-2 text-center text-[10px] font-black uppercase tracking-[0.16em] text-teal-700">Full 10</div>
          <StructuredFrame quantity={10} objectType={objectType} columns={5} slots={10} filled={Array.from({ length: 10 }, (_, index) => index)} />
        </div>
        <div className="rounded-lg border border-cyan-200 bg-white p-2 shadow-sm">
          <div className="mb-2 text-center text-[10px] font-black uppercase tracking-[0.16em] text-teal-700">Extras</div>
          <StructuredFrame quantity={quantity - 10} objectType={objectType} columns={5} slots={10} filled={Array.from({ length: quantity - 10 }, (_, index) => index)} />
        </div>
      </div>
    );
  }
  const grid = patternLayout ? getPatternGrid(patternLayout, quantity) : null;
  if (!grid) {
    return (
      <div className="flex flex-wrap justify-center gap-3">
        {Array.from({ length: quantity }).map((_, index) => (
          <GroundObjectToken key={`${objectType}-${index}`} objectType={objectType} size="md" />
        ))}
      </div>
    );
  }
  return <StructuredFrame quantity={quantity} objectType={objectType} columns={grid.columns} slots={grid.slots} filled={grid.filled} />;
}

function GroundMiniShell({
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
    <div className="space-y-4">
      {/* Badge beside the prompt: one line, so the game below stays on an iPad screen. */}
      <div className="rounded-lg border border-cyan-200/70 bg-slate-50 px-5 py-3 shadow-[0_6px_18px_rgba(13,148,136,0.08)]">
        <div className="flex items-center gap-3">
          <div className="inline-flex shrink-0 items-center gap-2 rounded-full bg-teal-100 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-teal-800">
            {badge}
          </div>
          <div className="flex-1 text-2xl font-black leading-tight text-slate-900 sm:text-3xl">
            {prompt}
          </div>
          <ReadAloudBtn text={speakText ?? prompt} size="md" className="shrink-0" />
        </div>
      </div>
      {children}
    </div>
  );
}

function GroundToken({
  objectType,
  selected = false,
  onClick,
}: {
  objectType: GroundObjectType;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="inline-flex rounded-lg transition hover:-translate-y-0.5 active:scale-[0.98]"
    >
      <GroundObjectToken objectType={objectType} size="lg" selected={selected} />
    </button>
  );
}

export function GroundNumeralOption({
  numeral,
  onClick,
  speakText,
  disabled = false,
}: {
  numeral: number;
  onClick: () => void;
  speakText?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      data-ground-numeral
      onClick={onClick}
      disabled={disabled}
      className="relative flex min-h-[112px] items-center justify-center rounded-2xl border-2 border-cyan-200 bg-white text-5xl font-black text-teal-900 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-[0_0_18px_rgba(34,211,238,0.14)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
    >
      {speakText ? (
        <span className="absolute right-3 top-3 z-10">
          <OptionReadAloudButton text={speakText} />
        </span>
      ) : null}
      {numeral}
    </button>
  );
}

function getBuildVisualStyle(task: GroundBuildTask): NonNullable<BuildVisualStyle> {
  return task.visualStyle ?? (task.targetNumber > 10 ? "double_ten_frame" : "build_trays");
}

function getCompareVisualStyle(task: GroundCompareTask): NonNullable<CompareVisualStyle> {
  return task.visualStyle ?? (task.targetNumber > 10 ? "double_ten_frame" : "balance_panels");
}

function getBoardConfig(style: BuildVisualStyle | CompareVisualStyle | undefined) {
  switch (style) {
    case "crate_system":
      return { columns: 4, sectionSize: 4, panelClass: "rounded-lg border border-amber-200 bg-amber-50/60 p-3 shadow-sm", cellClass: "rounded-lg border-2 border-amber-200 bg-white" };
    case "collection_shelves":
      return { columns: 5, sectionSize: 5, panelClass: "rounded-lg border border-cyan-200 bg-slate-50/80 p-3 shadow-sm", cellClass: "rounded-lg border-2 border-cyan-200 bg-white" };
    case "reactor_cells":
      return { columns: 5, sectionSize: 10, panelClass: "rounded-lg border border-cyan-200 bg-slate-50 p-3 shadow-[0_0_20px_rgba(34,211,238,0.1)]", cellClass: "rounded-lg border-2 border-cyan-200 bg-slate-900/5" };
    case "stacked_groups":
      return { columns: 5, sectionSize: 5, panelClass: "rounded-lg border border-cyan-200 bg-white p-3 shadow-sm", cellClass: "rounded-full border-2 border-cyan-200 bg-cyan-50" };
    case "energy_cell_grid":
      return { columns: 5, sectionSize: 10, panelClass: "rounded-lg border border-cyan-200 bg-cyan-50/70 p-3 shadow-sm", cellClass: "rounded-lg border-2 border-cyan-200 bg-white" };
    case "double_ten_frame":
      return { columns: 5, sectionSize: 10, panelClass: "rounded-lg border border-cyan-200 bg-white p-3 shadow-sm", cellClass: "rounded-full border-2 border-cyan-200 bg-cyan-50" };
    default:
      return { columns: 5, sectionSize: 5, panelClass: "rounded-lg border border-cyan-200 bg-cyan-50/40 p-3 shadow-sm", cellClass: "rounded-lg border-2 border-dashed border-cyan-200 bg-white" };
  }
}

function GroundCountBadge({ count, target }: { count: number; target?: number }) {
  return (
    <div className="mb-3 flex items-center justify-between rounded-lg bg-cyan-50 px-4 py-2">
      <div className="text-sm font-black uppercase tracking-[0.16em] text-teal-800">Count</div>
      <div className="text-2xl font-black text-teal-900">
        {count}
        {typeof target === "number" ? ` / ${target}` : ""}
      </div>
    </div>
  );
}

export function GroundCollectTaskCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: GroundCollectTask;
  onCorrect: () => void;
  onWrong: () => void;
}) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  function toggle(id: number) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id]
    );
  }

  function check() {
    if (selectedIds.length === task.targetNumber) onCorrect();
    else onWrong();
  }

  return (
    <GroundMiniShell badge="Collect Game" prompt={task.prompt} speakText={task.speakText}>
      <div className="rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between rounded-lg bg-cyan-50 px-4 py-2">
          <div className="text-sm font-black uppercase tracking-[0.16em] text-teal-800">Collected</div>
          <div className="text-2xl font-black text-teal-900">
            {selectedIds.length} / {task.targetNumber}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {Array.from({ length: task.totalObjects }).map((_, index) => (
            <GroundToken
              key={`${task.objectType}-${index}`}
              objectType={task.objectType}
              selected={selectedIds.includes(index)}
              onClick={() => toggle(index)}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setSelectedIds([])}
          className="rounded-lg border-2 border-cyan-200 bg-white px-4 py-4 text-base font-black text-slate-700 transition hover:border-cyan-300 hover:bg-cyan-50"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={check}
          className="min-h-20 rounded-xl bg-teal-700 px-4 text-2xl font-black text-white shadow-[0_10px_24px_rgba(13,148,136,0.18)] transition hover:brightness-110"
        >
          Done
        </button>
      </div>
    </GroundMiniShell>
  );
}

function ExampleBuildRow({
  parts,
}: {
  parts: number[];
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-black text-teal-900">
      <span className="uppercase tracking-[0.14em] text-teal-700">One way</span>
      <span>{parts[0] ?? 0}</span>
      <span className="text-cyan-500">+</span>
      <span>{parts[1] ?? 0}</span>
      <span className="text-cyan-500">=</span>
      <span>{(parts[0] ?? 0) + (parts[1] ?? 0)}</span>
    </div>
  );
}

export function GroundBuildTaskCard({
  task,
  onCorrect,
  onWrong,
  onInteract,
}: {
  task: GroundBuildTask;
  onCorrect: () => void;
  onWrong: (given?: string) => void;
  onInteract?: () => void;
}) {
  const split = (task.buildMode ?? "single") === "split";
  const compareMode = task.compareMode ?? "exact";
  const compareBase = task.compareBase ?? task.targetNumber;
  const visualStyle = getBuildVisualStyle(task);
  const traySize = Math.max(5, Math.min(20, task.maxBuild ?? task.targetNumber ?? compareBase));
  // Counters fill a ten-frame (two for teen numbers). A split build stops at the whole it is making.
  const capacity = (split ? task.targetNumber : traySize) > 10 ? 20 : 10;
  const max = split ? task.targetNumber : capacity;
  const startingCells = () => Array<CounterPart>(split ? 0 : task.startingBuilt ?? 0).fill("a");
  const [cells, setCells] = useState<CounterPart[]>(startingCells);
  const built = cells.length;
  const leftBuilt = cells.filter((cell) => cell === "a").length;
  const rightBuilt = built - leftBuilt;
  const exampleKey = (task.exampleParts ?? []).join("+");
  const builtKey = `${leftBuilt}+${rightBuilt}`;
  const splitHitsTarget = built === task.targetNumber;
  const splitHasTwoParts = leftBuilt > 0 && rightBuilt > 0;
  const splitDifferentFromExample = !task.requireDifferentFromExample || builtKey !== exampleKey;
  const splitValid = splitHitsTarget && splitHasTwoParts && splitDifferentFromExample;
  const hasInteractedRef = useRef(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  function markInteracted() {
    if (!hasInteractedRef.current) {
      hasInteractedRef.current = true;
      setHasInteracted(true);
      onInteract?.();
    }
  }

  function add(part: CounterPart) {
    if (built >= max) return;
    markInteracted();
    setCells([...cells, part]);
    void speak(String(built + 1));
  }

  function remove(index: number) {
    markInteracted();
    setCells(cells.filter((_, cell) => cell !== index));
  }

  function check() {
    if (split) {
      if (splitValid) onCorrect();
      else onWrong(`${leftBuilt} and ${rightBuilt}`);
      return;
    }
    const correct =
      compareMode === "more_than"
        ? built > compareBase
        : compareMode === "less_than"
          ? built < compareBase
          : built === task.targetNumber;
    if (correct) onCorrect();
    else onWrong(String(built));
  }

  const controls = (
    <>
      <TenFrameBuilder cells={cells} parts={split ? ["a", "b"] : ["a"]} capacity={capacity} max={max} onAdd={add} onRemove={remove} />
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setCells(startingCells())}
          className="min-h-16 rounded-xl border-2 border-cyan-200 bg-white px-6 text-lg font-black text-slate-700 transition hover:border-cyan-300 hover:bg-cyan-50"
        >
          Start again
        </button>
        <button
          type="button"
          onClick={check}
          disabled={split && !hasInteracted}
          className="min-h-16 rounded-xl bg-teal-700 px-10 text-xl font-black text-white shadow-[0_10px_24px_rgba(13,148,136,0.18)] transition enabled:hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
        >
          Done
        </button>
      </div>
    </>
  );

  if (split) {
    return (
      <GroundMiniShell badge="Build Game" prompt={task.prompt} speakText={task.speakText}>
        <div className="rounded-lg border border-cyan-200 bg-slate-50 p-4 shadow-sm">
          {/* The number to make beside the frame, so the frame and Done stay on an iPad screen. */}
          <div className="grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
            <div className="space-y-4">
              <div data-ground-reference className="flex flex-wrap items-center justify-center gap-6 rounded-lg border border-cyan-200 bg-white px-4 py-2">
                <div className="flex items-baseline gap-3">
                  <div className="text-sm font-black uppercase tracking-[0.16em] text-teal-700">Make</div>
                  <div className={`text-5xl font-black transition ${splitValid ? "scale-105 text-emerald-700" : "text-teal-900"}`}>{task.targetNumber}</div>
                </div>
                <div className={`rounded-lg border-2 px-3 py-2 transition ${splitValid ? "border-emerald-300 bg-emerald-50 shadow-[0_0_20px_rgba(16,185,129,0.18)]" : "border-teal-300 bg-white shadow-[0_0_16px_rgba(45,212,191,0.12)]"}`}>
                  <StructuredReveal
                    quantity={task.targetNumber}
                    objectType={task.referenceGroup?.objectType ?? task.objectType}
                    patternLayout={task.targetNumber > 10 ? "ten_frame" : task.referenceGroup?.patternLayout ?? "ten_frame"}
                  />
                </div>
              </div>

              {task.showExample !== false && task.exampleParts && task.exampleParts.length === 2 ? (
                <div className="rounded-lg border border-cyan-200 bg-white px-3 py-2 shadow-sm">
                  <ExampleBuildRow parts={task.exampleParts} />
                </div>
              ) : null}
            </div>

            <div className="space-y-4">{controls}</div>
          </div>
        </div>
      </GroundMiniShell>
    );
  }

  return (
    <GroundMiniShell badge="Build Game" prompt={task.prompt} speakText={task.speakText}>
      {/* The group to match beside the frame, so the frame and Done stay on an iPad screen. */}
      <div className={`grid items-center gap-4 rounded-lg border border-cyan-200 bg-white p-4 shadow-sm ${task.referenceGroup ? "md:grid-cols-[minmax(0,1fr)_auto]" : ""}`}>
        {task.referenceGroup ? (
          <div data-ground-reference className={`rounded-lg border-2 border-cyan-200 bg-cyan-50 p-2 ${task.referenceRole === "givenPart" ? "mx-auto w-full max-w-sm" : "w-full"}`}>
            <div className="mb-1 text-center text-sm font-black text-teal-800">{task.referenceRole === "givenPart" ? "Already here" : "Match this group"}</div>
            <CompareGroupCard
              quantity={task.referenceGroup.quantity}
              objectType={task.referenceGroup.objectType}
              patternLayout={task.referenceGroup.patternLayout}
              visualStyle={visualStyle as CompareVisualStyle}
            />
          </div>
        ) : null}
        <div className="space-y-4">
          {compareMode !== "exact" ? (
            <div className="text-center text-sm font-black uppercase tracking-[0.16em] text-teal-800">
              {compareMode === "more_than" ? `Make more than ${compareBase}` : `Make less than ${compareBase}`}
            </div>
          ) : null}
          {controls}
        </div>
      </div>
    </GroundMiniShell>
  );
}
function CompareGroupCard(
{
  quantity,
  objectType,
  patternLayout,
  emphasized = false,
  orderIndex,
  visualStyle,
}: {
  quantity: number;
  objectType: GroundObjectType;
  patternLayout?: GroundPatternLayout;
  emphasized?: boolean;
  orderIndex?: number;
  visualStyle?: CompareVisualStyle;
}) {
  const config = getBoardConfig(visualStyle);
  const cardTone = visualStyle === "balance_panels"
    ? emphasized ? "border-teal-300 bg-teal-50" : "border-cyan-200 bg-cyan-50/60"
    : visualStyle === "reactor_cells"
      ? emphasized ? "border-teal-300 bg-teal-50 shadow-[0_0_18px_rgba(45,212,191,0.12)]" : "border-cyan-200 bg-slate-50"
      : visualStyle === "collection_shelves"
        ? emphasized ? "border-teal-300 bg-teal-50" : "border-cyan-200 bg-slate-50"
        : visualStyle === "crate_system"
          ? emphasized ? "border-amber-300 bg-amber-50" : "border-amber-200 bg-white"
          : emphasized ? "border-teal-300 bg-teal-50" : "border-cyan-200 bg-white";
  return (
    <div className={`relative rounded-lg border-2 px-3 py-3 shadow-sm transition ${cardTone}`}>
      {typeof orderIndex === "number" ? (
        <div className="absolute left-3 top-3 flex h-10 w-10 items-center justify-center rounded-full border-2 border-teal-300 bg-white text-xl font-black text-teal-800 shadow-sm">
          {orderIndex + 1}
        </div>
      ) : null}
      <div className={config.panelClass}><StructuredReveal quantity={quantity} objectType={objectType} patternLayout={patternLayout} /></div>
    </div>
  );
}

// ── Memory Challenge (student-controlled reveal) ─────────────────────────────
// Lower-level memory activities used to flash a quantity for 2–3 seconds and
// auto-hide it, so a distracted student could miss the reveal entirely. Instead
// the student now controls the timing: press Reveal → study for as long as they
// like → press "I've Seen It" → the quantity hides → they answer. This measures
// number recognition / subitising / memory, not reaction speed.
export type MemoryPhase = "ready" | "revealed" | "hidden";

export function MemoryChallengeBox({
  phase,
  onReveal,
  onHide,
  studyLabel,
  hiddenLabel,
  children,
  hiddenPlaceholder,
}: {
  phase: MemoryPhase;
  onReveal: () => void;
  onHide: () => void;
  studyLabel: string;
  hiddenLabel: string;
  children: React.ReactNode;
  hiddenPlaceholder: React.ReactNode;
}) {
  if (phase === "ready") {
    return (
      <div className="rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg bg-cyan-50 px-4 py-6 text-center">
          <div className="text-5xl" aria-hidden>👀</div>
          <div className="text-lg font-black uppercase tracking-[0.16em] text-teal-800">Memory Challenge</div>
          <div className="text-sm font-bold text-slate-500">Press when ready.</div>
          <button
            type="button"
            onClick={onReveal}
            className="mt-1 rounded-full bg-teal-700 px-8 py-3 text-lg font-black uppercase tracking-[0.12em] text-white shadow-[0_10px_24px_rgba(13,148,136,0.22)] transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            Reveal
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
      <div className="mb-3 text-center text-sm font-black uppercase tracking-[0.16em] text-teal-800">
        {phase === "revealed" ? studyLabel : hiddenLabel}
      </div>
      <div className="flex min-h-[108px] items-center justify-center rounded-lg bg-cyan-50 px-4 py-4">
        {phase === "revealed" ? children : hiddenPlaceholder}
      </div>
      {phase === "revealed" ? (
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={onHide}
            className="rounded-full bg-teal-700 px-8 py-3 text-base font-black uppercase tracking-[0.12em] text-white shadow-[0_10px_24px_rgba(13,148,136,0.22)] transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            I&apos;ve Seen It
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function GroundCompareTaskCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: GroundCompareTask;
  onCorrect: () => void;
  onWrong: (given?: string) => void;
}) {
  const pairUp = isPairUpTask(task);
  const [paired, setPaired] = useState(false);
  const [orderProgress, setOrderProgress] = useState<string[]>([]);
  const [memoryPhase, setMemoryPhase] = useState<MemoryPhase>(task.referenceGroup ? "ready" : "hidden");
  const sortedOrder = useMemo(() => {
    if (task.correctOrderIds?.length) return task.correctOrderIds;
    const direction = task.orderDirection ?? "ASC";
    return [...task.groups]
      .sort((a, b) => (direction === "DESC" ? b.quantity - a.quantity : a.quantity - b.quantity))
      .map((group) => group.id);
  }, [task.correctOrderIds, task.groups, task.orderDirection]);

  // When a reference group must be memorised, the student controls the reveal
  // and hide timing (no auto-timeout); answers stay locked until they've hidden
  // it, so a delayed glance never costs accuracy.
  const [tug, setTug] = useState(0);
  const hasReferenceMemory = Boolean(task.referenceGroup);
  const answersEnabled = (!hasReferenceMemory || memoryPhase === "hidden") && (!pairUp || paired);
  
  function tapGroup(groupId: string) {
    if (task.comparisonType === "order") {
      if (orderProgress.includes(groupId)) return;
      const expectedId = sortedOrder[orderProgress.length];
      if (groupId !== expectedId) {
        setOrderProgress([]);
        onWrong();
        return;
      }
      const next = [...orderProgress, groupId];
      if (next.length === sortedOrder.length) {
        onCorrect();
        return;
      }
      setOrderProgress(next);
      return;
    }

    if (groupId !== task.correctGroupId) return onWrong(`the group of ${task.groups.find((group) => group.id === groupId)?.quantity}`);
    // The rope pulls towards the right group before the question moves on.
    if ((task.comparisonType === "more" || task.comparisonType === "less") && task.groups.length === 2) {
      setTug(groupId === task.groups[0]?.id ? -1 : 1);
      window.setTimeout(onCorrect, 750);
      return;
    }
    onCorrect();
  }

  function answerYesNo(answer: boolean) {
    const left = task.groups[0]?.quantity ?? 0;
    const right = task.groups[1]?.quantity ?? 0;
    const isTrue =
      task.comparisonType === "equal"
        ? left === right
        : task.statementRelation === "less"
          ? left < right
          : task.statementRelation === "equal"
            ? left === right
            : left > right;
    if (answer === isTrue) onCorrect();
    else onWrong(answer ? "yes" : "no");
  }

  const badge =
    task.helperVariant === "numbot"
      ? "Numbot Compare"
      : task.helperVariant === "battle"
        ? "Group Battle"
        : task.helperVariant === "flash"
          ? "Quick Eyes"
          : task.helperVariant === "ten_frame"
            ? "Ten Frame Compare"
            : "Compare Game";

  return (
    <GroundMiniShell badge={badge} prompt={task.prompt} speakText={task.speakText}>
      <div className="rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
        {task.referenceGroup ? (
          <div className="mb-4">
            <MemoryChallengeBox
              phase={memoryPhase}
              onReveal={() => setMemoryPhase("revealed")}
              onHide={() => setMemoryPhase("hidden")}
              studyLabel="Remember this group"
              hiddenLabel={task.comparisonType === "different" ? "Find the different group" : "Match this group"}
              hiddenPlaceholder={
                <div className="text-center text-sm font-black uppercase tracking-[0.16em] text-teal-700">
                  Which group matched?
                </div>
              }
            >
              <CompareGroupCard
                quantity={task.referenceGroup.quantity}
                objectType={task.referenceGroup.objectType}
                patternLayout={task.referenceGroup.patternLayout}
                visualStyle={getCompareVisualStyle(task)}
              />
            </MemoryChallengeBox>
          </div>
        ) : null}
        {task.comparisonType === "order" ? (
          <div className="mb-4 flex flex-wrap items-stretch justify-center gap-3 rounded-2xl bg-cyan-50 p-3">
            {sortedOrder.map((_, index) => {
              const chosen = task.groups.find((group) => group.id === orderProgress[index]);
              const label = index === 0 ? (task.orderDirection === "DESC" ? "Most" : "Least") : index === sortedOrder.length - 1 ? (task.orderDirection === "DESC" ? "Least" : "Most") : "";
              return <div key={index} className="flex min-w-[150px] flex-1 flex-col items-center gap-1">
                <div className="flex h-9 items-center gap-1 text-xl font-black text-teal-900">{label}{label ? <OptionReadAloudButton text={label} /> : null}</div>
                <div data-drop-target={`order-${index}`} className={`flex min-h-24 w-full flex-wrap items-center justify-center gap-1 rounded-xl border-4 p-2 ${chosen ? "border-teal-400 bg-white" : index === orderProgress.length ? "border-dashed border-amber-400 bg-amber-50" : "border-dashed border-cyan-200 bg-white/70"}`}>
                  {chosen ? <StructuredReveal quantity={chosen.quantity} objectType={chosen.objectType} /> : null}
                </div>
              </div>;
            })}
          </div>
        ) : null}
        {(task.comparisonType === "more" || task.comparisonType === "less") && task.groups.length === 2 ? <div aria-hidden="true" className="relative mb-3 h-10 overflow-hidden rounded-full bg-amber-100">
          <div className="absolute inset-x-[-10%] top-1/2 h-3 -translate-y-1/2 rounded bg-[#a16207] transition-transform duration-500" style={{ transform: `translate(${tug * 34}%,-50%)` }}><span className="absolute left-1/2 top-1/2 h-8 w-4 -translate-x-1/2 -translate-y-1/2 rounded bg-red-500" /></div>
        </div> : null}
        {pairUp ? (
          <div className="space-y-3">
            <PairUpBoard groupA={task.groups[0]!} groupB={task.groups[1]!} onReady={setPaired} />
            {task.comparisonType === "more" || task.comparisonType === "less" ? (
              <div className="grid grid-cols-2 gap-3">
                {task.groups.map((group, index) => (
                  <div key={group.id} className="relative">
                    <button type="button" data-pair-answer={group.id} onClick={() => tapGroup(group.id)} disabled={!answersEnabled} className={`flex min-h-24 w-full items-center justify-center gap-3 rounded-2xl border-2 border-b-[7px] bg-white text-3xl font-black disabled:opacity-40 ${index === 0 ? "border-violet-300 text-violet-900" : "border-sky-300 text-sky-900"}`}>
                      <GroundObjectToken objectType={group.objectType} size="md" />{index === 0 ? "Group A" : "Group B"}
                    </button>
                    <span className="absolute right-3 top-3"><OptionReadAloudButton text={index === 0 ? "Group A" : "Group B"} /></span>
                  </div>
                ))}
              </div>
            ) : null}
            {!paired ? <p className="m-0 text-center text-base font-bold text-[#3f5f59]">Pair them all up first, then choose.</p> : null}
          </div>
        ) : <div
          className={`grid gap-3 ${task.groups.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"} ${
            answersEnabled ? "" : "pointer-events-none opacity-40"
          }`}
        >
          {task.comparisonType === "order" ? task.groups.filter((group) => !orderProgress.includes(group.id)).map((group) => (
            <DragPiece key={group.id} label={`Group of ${group.quantity}`} disabled={!answersEnabled} onPlace={(target) => { if (target === null || target === `order-${orderProgress.length}`) tapGroup(group.id); }} className="flex min-h-24 w-full items-center justify-center rounded-2xl border-2 border-b-[6px] border-teal-300 bg-white p-3">
              <StructuredReveal quantity={group.quantity} objectType={group.objectType} />
            </DragPiece>
          )) : task.groups.map((group) => (
            <button
              key={group.id}
              type="button"
              onClick={() => tapGroup(group.id)}
              disabled={task.comparisonType === "equal" || task.comparisonType === "statement" || !answersEnabled}
              className="text-left disabled:cursor-default"
            >
              <CompareGroupCard
                quantity={group.quantity}
                objectType={group.objectType}
                patternLayout={group.patternLayout}
                visualStyle={getCompareVisualStyle(task)}
              />
            </button>
          ))}
        </div>}
      </div>

      {task.comparisonType === "equal" || task.comparisonType === "statement" ? (
        <div className="grid grid-cols-2 gap-3">
          {[true, false].map((value) => <div key={String(value)} className="relative">
            <button type="button" onClick={() => answerYesNo(value)} disabled={!answersEnabled} aria-label={value ? "Yes" : "No"} className={`flex min-h-24 w-full items-center justify-center gap-3 rounded-2xl border-2 border-b-[7px] text-3xl font-black ${value ? "border-emerald-400 bg-emerald-50 text-emerald-800" : "border-rose-400 bg-rose-50 text-rose-800"}`}>
              <span aria-hidden="true" className="text-5xl">{value ? "✓" : "✗"}</span>{value ? "Yes" : "No"}
            </button>
            <span className="absolute right-3 top-3"><OptionReadAloudButton text={value ? "Yes" : "No"} /></span>
          </div>)}
        </div>
      ) : null}
    </GroundMiniShell>
  );
}

export function GroundFlashTaskCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: GroundFlashTask;
  onCorrect: () => void;
  onWrong: () => void;
}) {
  // Student-controlled reveal: starts on the "ready" screen, the student decides
  // when to reveal and when to hide. No automatic timeout.
  const [phase, setPhase] = useState<MemoryPhase>("ready");
  const answerEnabled = phase === "hidden";

  return (
    <GroundMiniShell badge="Flash Game" prompt={task.prompt} speakText={task.speakText}>
      <MemoryChallengeBox
        phase={phase}
        onReveal={() => setPhase("revealed")}
        onHide={() => setPhase("hidden")}
        studyLabel="Look carefully"
        hiddenLabel="Now tap the number"
        hiddenPlaceholder={
          <div className="text-lg font-black text-slate-500">{task.promptAfterReveal ?? "What did you see?"}</div>
        }
      >
        {task.revealType === "numeral" ? (
          <div className="text-7xl font-black text-teal-900 sm:text-8xl">{task.displayNumber ?? task.targetNumber}</div>
        ) : (
          <StructuredReveal quantity={task.displayNumber ?? task.targetNumber} objectType={task.objectType} patternLayout={task.patternLayout} />
        )}
      </MemoryChallengeBox>

      <div className={task.options.length === 4 ? "grid grid-cols-2 gap-3 sm:grid-cols-4" : "grid grid-cols-3 gap-3"}>
        {task.options.map((option) => (
          <button
            key={option.id}
            type="button"
            disabled={!answerEnabled}
            onClick={() => (option.id === task.correctOptionId ? onCorrect() : onWrong())}
            className="relative flex min-h-[112px] items-center justify-center rounded-lg border-2 border-cyan-200 bg-white text-5xl font-black text-teal-900 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-[0_0_18px_rgba(34,211,238,0.14)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:border-cyan-200 disabled:hover:shadow-sm"
          >
            <span className="absolute right-3 top-3 z-10">
              <OptionReadAloudButton text={String(option.numeral ?? "")} />
            </span>
            {option.numeral}
          </button>
        ))}
      </div>
    </GroundMiniShell>
  );
}

export function GroundHuntTaskCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: GroundHuntTask;
  onCorrect: () => void;
  onWrong: () => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  function tapTile(id: string, isTarget: boolean) {
    if (selectedIds.includes(id)) return;
    if (!isTarget) {
      onWrong();
      setSelectedIds([]);
      return;
    }

    const nextSelected = [...selectedIds, id];
    setSelectedIds(nextSelected);
    const totalTargets = task.tiles.filter((tile) => tile.isTarget).length;
    if (nextSelected.length === totalTargets) {
      onCorrect();
    }
  }

  return (
    <GroundMiniShell badge="Number Hunt" prompt={task.prompt} speakText={task.speakText}>
      <div className="rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
        <GroundCountBadge count={selectedIds.length} target={task.tiles.filter((tile) => tile.isTarget).length} />
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {task.tiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={() => tapTile(tile.id, tile.isTarget)}
              className={`flex min-h-[88px] items-center justify-center rounded-lg border-2 text-4xl font-black shadow-sm transition ${
                selectedIds.includes(tile.id)
                  ? "border-teal-400 bg-teal-100 text-teal-900"
                  : "border-cyan-200 bg-white text-teal-900 hover:border-cyan-300 hover:bg-cyan-50"
              }`}
            >
              {tile.numeral}
            </button>
          ))}
        </div>
      </div>
    </GroundMiniShell>
  );
}

export function GroundSequenceTaskCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: GroundSequenceTask;
  onCorrect: () => void;
  onWrong: () => void;
}) {
  const choose = (id: string) => (id === task.correctOptionId ? onCorrect() : onWrong());
  return (
    <GroundMiniShell badge="Number Train" prompt={task.prompt} speakText={task.speakText}>
      <div className="overflow-x-auto rounded-2xl bg-gradient-to-b from-sky-200 to-sky-50 px-3 pb-3 pt-5">
        <div className="flex min-w-max items-end justify-center gap-1.5">
          <svg viewBox="0 0 90 80" aria-hidden="true" className="h-20 w-[90px] shrink-0"><path d="M6 66V30h40V12h30v54z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="3" strokeLinejoin="round" /><rect x="52" y="20" width="18" height="16" rx="3" fill="#bae6fd" /><rect x="14" y="8" width="14" height="22" fill="#334155" /><circle cx="26" cy="68" r="9" fill="#1e293b" /><circle cx="62" cy="68" r="9" fill="#1e293b" /></svg>
          {task.sequence.map((value, index) => (
            <div
              key={`${task.targetNumber}-seq-${index}`}
              data-drop-target={value === "__" ? "gap" : undefined}
              className={`relative flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border-4 text-4xl font-black shadow-md ${
                value === "__" ? "border-dashed border-amber-500 bg-amber-50 text-amber-600" : "border-[#4a249f] bg-gradient-to-b from-[#a98bf5] to-[#6d3bd1] text-white"
              }`}
            >
              {value === "__" ? "?" : value}
            </div>
          ))}
        </div>
        <div className="mt-1 h-2 rounded bg-slate-500" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {task.options.map((option) => {
          const label = Array.isArray(option.numerals) ? option.numerals.join(", ") : String(option.numeral ?? "");
          return (
            <div key={option.id} className="relative">
              <DragPiece label={`Number ${label}`} onPlace={(target) => { if (target === "gap" || target === null) choose(option.id); }} className="flex min-h-[112px] w-full items-center justify-center rounded-2xl border-2 border-b-[7px] border-[#4a249f] bg-gradient-to-b from-[#a98bf5] to-[#6d3bd1] px-3 text-4xl font-black text-white">
                {label}
              </DragPiece>
              <span className="absolute right-3 top-3 z-10"><OptionReadAloudButton text={label} /></span>
            </div>
          );
        })}
      </div>
    </GroundMiniShell>
  );
}

export function GroundTapCountTaskCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: GroundTapCountTask;
  onCorrect: () => void;
  onWrong: () => void;
}) {
  const [tappedIds, setTappedIds] = useState<number[]>([]);

  function tapObject(id: number) {
    setTappedIds((current) => (current.includes(id) ? current : [...current, id]));
  }

  const allTapped = tappedIds.length === task.targetNumber;

  return (
    <GroundMiniShell badge="Tap Count" prompt={task.prompt} speakText={task.speakText}>
      <div className="rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
        <GroundCountBadge count={tappedIds.length} />
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {Array.from({ length: task.targetNumber }).map((_, index) => {
            const popped = tappedIds.includes(index);
            return (
              <button
                key={`${task.objectType}-${index}`}
                type="button"
                data-ground-bubble={popped ? "popped" : "ready"}
                aria-label={popped ? `${index + 1} counted` : "Pop bubble"}
                disabled={popped}
                onClick={() => tapObject(index)}
                style={{ animationDelay: `${index * 0.25}s` }}
                className="mx-auto grid h-24 w-24 place-items-center rounded-full"
              >
                {popped ? <span className="text-4xl font-black text-teal-700">{tappedIds.indexOf(index) + 1}</span> : <GroundObjectToken objectType={task.objectType} size="md" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
        <div className="mb-3 text-center text-sm font-black uppercase tracking-[0.16em] text-teal-800">
          {allTapped ? "How many?" : "Pop every bubble"}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {task.options.map((option) => (
            <GroundNumeralOption
              key={option.id}
              numeral={option.numeral}
              speakText={String(option.numeral)}
              disabled={!allTapped}
              onClick={() => (option.id === task.correctOptionId ? onCorrect() : onWrong())}
            />
          ))}
        </div>
      </div>
    </GroundMiniShell>
  );
}

export function GroundMoveCountTaskCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: GroundMoveCountTask;
  onCorrect: () => void;
  onWrong: () => void;
}) {
  const [movedIds, setMovedIds] = useState<number[]>([]);

  function moveObject(id: number) {
    setMovedIds((current) => (current.includes(id) ? current : [...current, id]));
  }

  const allMoved = movedIds.length === task.targetNumber;

  return (
    <GroundMiniShell badge="Move To Count" prompt={task.prompt} speakText={task.speakText}>
      <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
        <div className="rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
          <GroundCountBadge count={movedIds.length} />
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {Array.from({ length: task.targetNumber }).map((_, index) => (
              <GroundToken
                key={`${task.objectType}-${index}`}
                objectType={task.objectType}
                selected={movedIds.includes(index)}
                onClick={() => moveObject(index)}
              />
            ))}
          </div>
        </div>
        <div className="rounded-lg border-2 border-dashed border-cyan-300 bg-cyan-50/70 p-4 shadow-sm">
          <div className="mb-3 text-center text-sm font-black uppercase tracking-[0.16em] text-teal-800">
            Counting Zone
          </div>
          <div className="grid min-h-[140px] grid-cols-2 gap-2">
            {Array.from({ length: movedIds.length }).map((_, index) => (
              <span
                key={`moved-${index}`}
                className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-2xl text-teal-700 shadow-sm"
              >
                <GroundObjectToken objectType={task.objectType} size="md" />
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
        <div className="mb-3 text-center text-sm font-black uppercase tracking-[0.16em] text-teal-800">
          {allMoved ? "How many?" : "Move each one first"}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {task.options.map((option) => (
            <GroundNumeralOption
              key={option.id}
              numeral={option.numeral}
              speakText={String(option.numeral)}
              disabled={!allMoved}
              onClick={() => (option.id === task.correctOptionId ? onCorrect() : onWrong())}
            />
          ))}
        </div>
      </div>
    </GroundMiniShell>
  );
}

export function GroundFeedTaskCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: GroundFeedTask;
  onCorrect: () => void;
  onWrong: () => void;
}) {
  const [fedIds, setFedIds] = useState<number[]>([]);

  function feedObject(id: number) {
    setFedIds((current) => (current.includes(id) ? current : [...current, id]));
  }

  function check() {
    if (fedIds.length === task.targetNumber) onCorrect();
    else onWrong();
  }

  return (
    <GroundMiniShell badge="Feed Numbot" prompt={task.prompt} speakText={task.speakText}>
      <div className="grid gap-4 sm:grid-cols-[1fr_240px]">
        <div className="flex flex-wrap content-center items-center justify-center gap-3 rounded-2xl bg-gradient-to-b from-[#22104f] to-[#6d3bd1] p-4">
          {Array.from({ length: task.totalObjects }).map((_, index) => fedIds.includes(index) ? null : (
            <DragPiece key={index} label="Feed Numbot" onPlace={(target) => { if (target === "numbot" || target === null) feedObject(index); }}>
              <GroundObjectToken objectType={task.objectType} size="lg" />
            </DragPiece>
          ))}
        </div>
        <div data-drop-target="numbot" className="relative rounded-2xl bg-gradient-to-b from-[#22104f] to-[#6d3bd1] p-3 text-center">
          <NumbotArtwork key={fedIds.length} aria-hidden="true" data-ground-numbot={fedIds.length === task.targetNumber ? "dance" : "chomp"} className="mx-auto h-44 w-44" />
          <div className="text-4xl font-black text-white">{fedIds.length}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setFedIds([])}
          className="rounded-lg border-2 border-cyan-200 bg-white px-4 py-4 text-base font-black text-slate-700 transition hover:border-cyan-300 hover:bg-cyan-50"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={check}
          className="rounded-lg bg-teal-700 px-4 py-4 text-base font-black text-white shadow-[0_10px_24px_rgba(13,148,136,0.18)] transition hover:brightness-110"
        >
          Feed
        </button>
      </div>
    </GroundMiniShell>
  );
}

export function GroundSoundCountTaskCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: GroundSoundCountTask;
  onCorrect: () => void;
  onWrong: () => void;
}) {
  const [activePulse, setActivePulse] = useState(-1);

  function replayPulses() {
    setActivePulse(-1);
    for (let index = 0; index < task.targetNumber; index += 1) {
      window.setTimeout(() => setActivePulse(index), index * 500);
    }
    window.setTimeout(() => setActivePulse(-1), task.targetNumber * 500);
  }

  useEffect(() => {
    replayPulses();
    // The number is spoken, not shown — auto-play it so a pre-reader can start.
    void speak(task.speakText ?? task.prompt, undefined, "auto");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task]);

  return (
    <GroundMiniShell badge="Sound Count" prompt={task.prompt} speakText={task.speakText}>
      <div className="rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
        <div className="mb-4 text-center text-sm font-black uppercase tracking-[0.16em] text-teal-800">
          Listen and watch
        </div>
        <div className="mb-4 flex justify-center gap-3">
          {Array.from({ length: task.targetNumber }).map((_, index) => (
            <span
              key={`pulse-${index}`}
              className={`inline-flex h-14 w-14 items-center justify-center rounded-full border-2 text-2xl transition ${
                activePulse === index
                  ? "border-teal-400 bg-teal-100 text-teal-800 shadow-[0_0_18px_rgba(45,212,191,0.25)]"
                  : "border-cyan-200 bg-cyan-50 text-cyan-500"
              }`}
            >
              〰
            </span>
          ))}
        </div>
        <div className="flex justify-center">
          <button
            type="button"
            onClick={replayPulses}
            className="rounded-lg border-2 border-cyan-200 bg-white px-5 py-3 text-base font-black text-slate-700 transition hover:border-cyan-300 hover:bg-cyan-50"
          >
            Replay
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {task.options.map((option) => (
          <GroundNumeralOption
            key={option.id}
            numeral={option.numeral}
            speakText={String(option.numeral)}
            onClick={() => (option.id === task.correctOptionId ? onCorrect() : onWrong())}
          />
        ))}
      </div>
    </GroundMiniShell>
  );
}


/** Hop along the track: Numbot moves from the start number one counted hop at a time, then Done. */
function GroundHopTaskCard({ task, onCorrect, onWrong }: { task: GroundOrderTapTask; onCorrect: () => void; onWrong: (given?: string) => void }) {
  const plan = hopTrackPlan(task);
  const [position, setPosition] = useState(plan.startIndex);
  const landed = plan.stones[position]!;
  return (
    <GroundMiniShell badge={task.badgeLabel ?? "Number Path"} prompt={task.prompt} speakText={task.speakText}>
      <div className="space-y-3 rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
        <div className="rounded-2xl bg-gradient-to-b from-sky-100 to-teal-100 px-3 pt-2">
          <HopTrack stones={plan.stones} startIndex={plan.startIndex} position={position} flagIndex={plan.flagIndex} forward={task.direction === "DESC" ? -1 : 1} onHop={setPosition} />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3">
          <span className="font-[family-name:var(--font-display)] text-[26px] font-black text-[#0f2f2a]">{Math.abs(position - plan.startIndex)} {Math.abs(position - plan.startIndex) === 1 ? "hop" : "hops"}</span>
          <button type="button" onClick={() => setPosition(plan.startIndex)} className="min-h-14 rounded-xl border-2 border-cyan-200 bg-white px-5 text-lg font-black text-slate-700">Start again</button>
          <button type="button" disabled={position === plan.startIndex} onClick={() => (landed === plan.target ? onCorrect() : onWrong(String(landed)))} className="min-h-14 rounded-xl bg-teal-700 px-10 text-xl font-black text-white disabled:opacity-45">Done</button>
        </div>
      </div>
    </GroundMiniShell>
  );
}

export function GroundOrderTapTaskCard(props: { task: GroundOrderTapTask; onCorrect: () => void; onWrong: (given?: string) => void }) {
  return isHopTask(props.task) ? <GroundHopTaskCard {...props} /> : <GroundOrderTapCard {...props} />;
}

function GroundOrderTapCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: GroundOrderTapTask;
  onCorrect: () => void;
  onWrong: (given?: string) => void;
}) {
  const [progressIndex, setProgressIndex] = useState(0);
  const [launched, setLaunched] = useState(false);
  const direction = task.direction ?? "ASC";
  const isOrderMode = task.uiMode === "order";
  const isCountdown = direction === "DESC" && !isOrderMode;
  const orderedNumerals = (task.pathNumerals?.length ? [...task.pathNumerals] : [...task.tiles].map((tile) => tile.numeral))
    .sort((a, b) => (direction === "DESC" ? b - a : a - b));
  const expectedNumeral = orderedNumerals[progressIndex] ?? orderedNumerals[orderedNumerals.length - 1] ?? task.targetNumber;
  const currentNumeral =
    progressIndex === 0
      ? task.startNumber ?? orderedNumerals[0] ?? task.targetNumber
      : orderedNumerals[Math.max(0, progressIndex - 1)] ?? task.targetNumber;

  function tapTile(numeral: number) {
    if (numeral !== expectedNumeral) {
      setProgressIndex(0);
      onWrong(String(numeral));
      return;
    }
    // On the path, Numbot hops onto the stone and the number is said as he lands.
    if (!isOrderMode) void speak(String(numeral));

    const nextIndex = progressIndex + 1;
    if (nextIndex >= orderedNumerals.length) {
      if (isCountdown) {
        setProgressIndex(nextIndex);
        setLaunched(true);
        window.setTimeout(onCorrect, 1300);
        return;
      }
      onCorrect();
      return;
    }
    setProgressIndex(nextIndex);
  }

  return (
    <GroundMiniShell badge={task.badgeLabel ?? (isOrderMode ? "Number Order" : "Number Path")} prompt={task.prompt} speakText={task.speakText}>
      <div className="rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
        <GroundCountBadge count={progressIndex} target={orderedNumerals.length} />
        {isCountdown ? <div className="relative mb-4 h-40 overflow-hidden rounded-2xl bg-gradient-to-b from-[#22104f] to-[#6d3bd1]"><div data-ground-rocket={launched ? "go" : "ready"} className="absolute bottom-1 left-1/2 -ml-16"><GroundObjectToken objectType="rockets" size="lg" className="!h-32 !w-32" /></div></div> : <div className="mb-4 rounded-lg border border-cyan-200 bg-cyan-50 px-4 py-3 text-center shadow-sm">
          <div className="text-[11px] font-black uppercase tracking-[0.18em] text-teal-700">{isOrderMode ? "Sorting Tray" : "Numbot Trail"}</div>
          <div className="mt-2 flex items-center justify-center gap-3 text-base font-black text-teal-900 sm:text-lg">
            <span className="grid h-11 w-11 place-items-center rounded-lg border-2 border-teal-300 bg-white text-teal-800 shadow-sm">{isOrderMode ? <Flag className="h-6 w-6" /> : <NumbotArtwork className="h-10 w-10" />}</span>
            <span>{isOrderMode ? `Placed ${progressIndex}` : `On ${currentNumeral}`}</span>
            <span className="text-cyan-400">→</span>
            <span className="rounded-full bg-white px-4 py-2 text-cyan-700 shadow-sm">{isOrderMode ? "Keep sorting" : "Keep moving"}</span>
          </div>
        </div>}
        {!isOrderMode ? <div className="relative mb-3 flex items-end justify-center gap-1.5 overflow-x-auto rounded-2xl bg-gradient-to-b from-sky-200 to-teal-300 px-3 pb-4 pt-16">
          {[null, ...orderedNumerals].map((numeral, index) => <div key={index} data-drop-target={index === progressIndex + 1 ? "path-next" : undefined} className={`relative grid h-12 w-16 shrink-0 place-items-center rounded-[50%] text-2xl font-black text-stone-800 shadow-md data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 ${index === progressIndex + 1 ? "border-[3px] border-dashed border-orange-500 bg-orange-50" : "bg-gradient-to-b from-stone-200 to-stone-400"}`}>
            {numeral === null ? <Flag aria-label="Start" className="h-6 w-6" /> : index <= progressIndex ? numeral : "?"}
            {index === progressIndex ? <span data-ground-hop key={progressIndex} className="absolute -top-14"><NumbotArtwork className="h-14 w-14" /></span> : null}
          </div>)}
        </div> : null}
        {isOrderMode ? <div className="mb-1 flex items-center justify-center gap-3 text-xl font-black text-teal-900"><span>{direction === "DESC" ? "Biggest" : "Smallest"}</span><span aria-hidden="true">→</span><span>{direction === "DESC" ? "Smallest" : "Biggest"}</span><OptionReadAloudButton text={direction === "DESC" ? "Biggest to smallest" : "Smallest to biggest"} /></div> : null}
        {isOrderMode ? <div className="mb-3 flex items-end justify-center gap-2">
          {orderedNumerals.map((numeral, index) => <div key={numeral} data-drop-target={`podium-${index}`} className="grid w-24 place-items-center rounded-t-xl border-2 border-amber-500 bg-gradient-to-b from-amber-200 to-amber-400 text-3xl font-black text-amber-950" style={{ height: 56 + (direction === "DESC" ? orderedNumerals.length - 1 - index : index) * 16 }}>{index < progressIndex ? numeral : ""}</div>)}
        </div> : null}
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {task.tiles.map((tile) => {
            const completedIndex = orderedNumerals.indexOf(tile.numeral);
            const isCompleted = completedIndex >= 0 && completedIndex < progressIndex;
            if (isOrderMode && !isCompleted) return <DragPiece key={tile.id} label={`Number ${tile.numeral}`} onPlace={(target) => { if (target === null || target === `podium-${progressIndex}`) tapTile(tile.numeral); else if (target) onWrong(); }} className="flex min-h-[88px] items-center justify-center rounded-2xl border-2 border-b-[6px] border-teal-400 bg-white text-4xl font-black text-teal-900">{tile.numeral}</DragPiece>;
            if (isOrderMode || isCompleted) return null;
            return <DragPiece key={tile.id} label={`Number ${tile.numeral}`} accepts={(target) => target === "path-next"} onPlace={() => tapTile(tile.numeral)} className="flex min-h-[88px] items-center justify-center rounded-2xl border-2 border-b-[6px] border-teal-300 bg-white text-4xl font-black text-teal-900">{tile.numeral}</DragPiece>;
          })}
        </div>
      </div>
    </GroundMiniShell>
  );
}

export function GroundGrowingCountTaskCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: GroundGrowingCountTask;
  onCorrect: () => void;
  onWrong: () => void;
}) {
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    const timeouts: number[] = [];
    for (let index = 0; index < task.targetNumber; index += 1) {
      timeouts.push(window.setTimeout(() => setVisibleCount(index + 1), index * 420));
    }
    return () => {
      timeouts.forEach((timeout) => window.clearTimeout(timeout));
    };
  }, [task]);

  return (
    <GroundMiniShell badge="Rocket Count" prompt={task.prompt} speakText={task.speakText}>
      <div className="rounded-lg border border-cyan-200 bg-white p-4 shadow-sm">
        <div className="mb-3 text-center text-sm font-black uppercase tracking-[0.16em] text-teal-800">
          Count as they appear
        </div>
        <div className="flex min-h-[120px] flex-wrap justify-center gap-3 rounded-lg bg-cyan-50 px-4 py-4">
          {Array.from({ length: visibleCount }).map((_, index) => (
            <span
              key={`${task.objectType}-${index}`}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-3xl text-teal-700 shadow-sm"
            >
              <GroundObjectToken objectType={task.objectType} size="md" />
            </span>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {task.options.map((option) => (
          <GroundNumeralOption
            key={option.id}
            numeral={option.numeral}
            speakText={String(option.numeral)}
            onClick={() => (option.id === task.correctOptionId ? onCorrect() : onWrong())}
          />
        ))}
      </div>
    </GroundMiniShell>
  );
}
