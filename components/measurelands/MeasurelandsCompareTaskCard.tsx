"use client";

import { useRef, useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { Volume2, School, House, Sunrise, Sun, Sunset, Moon, Star, CalendarDays, ArrowLeft, ArrowRight, Sandwich } from "lucide-react";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { speak } from "@/lib/speak";
import { useKeptQuizWork, useQuizPicks } from "@/lib/quiz-picks";
import { savedOrder } from "@/lib/sort-placement";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { measureObjectWords } from "@/lib/practice-task-answer";
import { WEEK_DAYS, dayTrailOnOptions, usesDaysTrain, usesMeasureStage } from "@/lib/measurelands-ground-scenes";
import { DayBand } from "@/components/measurelands/DayCues";
import { DaysTrain } from "@/components/measurelands/MeasurelandsDaysTrain";
import { MeasureStage } from "@/components/measurelands/MeasurelandsMeasureStage";
import { introSpeaker } from "@/components/measurelands/introSpeaker";
import { ContainerWater } from "@/components/measurelands/ContainerWater";
import { POUR_SAME_ID, pourLevels, pourOutcome, pourSeen } from "@/data/activities/prepMeasurelands/pour";
import { OrderUndo } from "@/components/drag/OrderUndo";

type MeasurelandsCompareTask = Extract<PracticeTask, { kind: "measurementCompare" }>;
type MeasurelandsCompareObject = MeasurelandsCompareTask["objects"][number];
type TeachingMoment = NonNullable<MeasurelandsCompareTask["teachingMoments"]>[number];

function isDescendingTarget(mode?: MeasurelandsCompareTask["targetMode"]) {
  return mode === "longest" || mode === "heaviest";
}

const ACCENT_STYLES: Record<
  MeasurelandsCompareObject["accent"],
  {
    border: string;
    glow: string;
    fill: string;
    chip: string;
    text: string;
  }
> = {
  gold: {
    border: "rgba(214, 184, 108, 0.82)",
    glow: "0 16px 36px rgba(180, 120, 20, 0.22)",
    fill: "linear-gradient(135deg, rgba(254, 240, 138, 0.96), rgba(217, 119, 6, 0.9))",
    chip: "rgba(120, 53, 15, 0.9)",
    text: "#fff8e1",
  },
  teal: {
    border: "rgba(94, 234, 212, 0.78)",
    glow: "0 16px 36px rgba(13, 148, 136, 0.2)",
    fill: "linear-gradient(135deg, rgba(153, 246, 228, 0.96), rgba(13, 148, 136, 0.92))",
    chip: "rgba(4, 120, 87, 0.92)",
    text: "#ecfeff",
  },
  violet: {
    border: "rgba(196, 181, 253, 0.82)",
    glow: "0 16px 36px rgba(109, 40, 217, 0.22)",
    fill: "linear-gradient(135deg, rgba(221, 214, 254, 0.98), rgba(109, 40, 217, 0.92))",
    chip: "rgba(76, 29, 149, 0.92)",
    text: "#f5f3ff",
  },
  rose: {
    border: "rgba(253, 164, 175, 0.82)",
    glow: "0 16px 36px rgba(225, 29, 72, 0.18)",
    fill: "linear-gradient(135deg, rgba(254, 205, 211, 0.98), rgba(244, 63, 94, 0.9))",
    chip: "rgba(159, 18, 57, 0.92)",
    text: "#fff1f2",
  },
  sky: {
    border: "rgba(125, 211, 252, 0.82)",
    glow: "0 16px 36px rgba(2, 132, 199, 0.2)",
    fill: "linear-gradient(135deg, rgba(186, 230, 253, 0.96), rgba(2, 132, 199, 0.9))",
    chip: "rgba(3, 105, 161, 0.92)",
    text: "#f0f9ff",
  },
  leaf: {
    border: "rgba(134, 239, 172, 0.82)",
    glow: "0 16px 36px rgba(21, 128, 61, 0.18)",
    fill: "linear-gradient(135deg, rgba(220, 252, 231, 0.98), rgba(34, 197, 94, 0.9))",
    chip: "rgba(22, 101, 52, 0.92)",
    text: "#f0fdf4",
  },
};

function MeasurementShell({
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
          background:
            "linear-gradient(145deg, rgba(255,248,232,0.98) 0%, rgba(250,243,228,0.98) 52%, rgba(244,232,205,0.96) 100%)",
        }}
      >
        <div
          className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em]"
          style={{
            background: "rgba(91,33,182,0.08)",
            border: "1px solid rgba(167,139,250,0.34)",
            color: "#5b21b6",
          }}
        >
          {badge}
        </div>
        <div className="flex items-start gap-3">
          <div className="measurelands-prompt-text flex-1 text-2xl font-black leading-tight text-[#2c1c07] sm:text-3xl">
            {prompt}
          </div>
          <ReadAloudBtn text={speakText ?? prompt} size="md" className="shrink-0" />
        </div>
      </div>
      {children}
    </div>
  );
}

function CompareVisual({
  item,
  compact = false,
  showWater = false,
  animateFill = false,
  dayTrail = false,
  hideTitle = false,
}: {
  item: MeasurelandsCompareObject | TeachingMoment["left"] | TeachingMoment["right"];
  compact?: boolean;
  /** Only capacity fill-state tasks (and the intro demo) should show liquid.
   *  Capacity compare/order tasks leave the container EMPTY so size = capacity. */
  showWater?: boolean;
  /** Intro demo only: water pours up to the brim to model "how much it can hold". */
  animateFill?: boolean;
  /** Day cards: light the day's own dot on the week trail. Off wherever the lit dot would be the answer. */
  dayTrail?: boolean;
  /** Leave the printed name off (the picture and read-aloud stay), where the name is the answer. */
  hideTitle?: boolean;
}) {
  const accent = ACCENT_STYLES[item.accent];
  const axis = item.axis;
  const trackSize = compact ? 152 : 188;
  const fillLength = Math.round((item.compareValue / 10) * trackSize);
  const fillHeight = Math.round((item.compareValue / 10) * (compact ? 122 : 150));
  const capacityWidth = Math.round((compact ? 62 : 74) + (item.compareValue / 10) * (compact ? 34 : 44));
  const capacityHeight = Math.round((compact ? 88 : 108) + (item.compareValue / 10) * (compact ? 38 : 52));
  const waterLevel = typeof item.waterLevel === "number" ? item.waterLevel : 0;
  const waterHeight = Math.round(capacityHeight * Math.max(0, Math.min(1, waterLevel)));
  // Liquid is only drawn for fill-state tasks or the intro demo; compare/order
  // capacity cards stay empty so the container's SIZE is the only capacity cue.
  const renderWater = axis === "capacity" && (animateFill || (showWater && waterLevel > 0));
  const massTrackSize = compact ? 118 : 146;
  const massFillLength = Math.max(
    Math.round((item.compareValue / 10) * massTrackSize),
    compact ? 12 : 16,
  );
  const massPanDrop = Math.round((item.compareValue / 10) * (compact ? 12 : 16));

  const axisLabel =
    axis === "mass"
      ? "Weight"
      : axis === "length"
        ? "Length"
        : axis === "capacity"
          ? "Capacity"
          : axis === "duration"
            ? "Time"
            : axis === "day"
              ? "Day"
              : axis === "timeofday"
                ? "Time of Day"
                : axis === "calendar"
                  ? "Calendar"
                  : "Height";

  // ── Real image path ──────────────────────────────────────────────────────
  // For size attributes (length, height, capacity) the image itself scales with
  // compareValue so the SIZE carries the answer (the longest pencil looks
  // longest, the bucket looks bigger than the cup). Recognition attributes
  // (duration / day / time of day) stay a fixed size — the scene, not the
  // artwork scaling, carries the meaning.
  const sizeScaled = axis === "capacity" || axis === "length" || axis === "height";
  const imageBox = sizeScaled
    ? Math.round((compact ? 52 : 64) + (item.compareValue / 10) * (compact ? 48 : 80))
    : compact
      ? 96
      : 120;
  const isDayAxis = axis === "day";
  const capacityGaugeWidth = compact ? 80 : 96;
  const capacityGaugeHeight = compact ? 106 : 126;

  // Fill-state tasks (scene "sort", or any task flagged `fillState`): show the
  // fixed fillable gauge with water — one consistent container so the LEVEL is
  // the only variable. Works with or without an imageSrc (the gauge is drawn).
  if (item.imageSrc || (axis === "capacity" && showWater)) {
    if (axis === "capacity" && showWater) {
      const gaugeWaterHeight = Math.round(capacityGaugeHeight * Math.max(0, Math.min(1, waterLevel)));
      return (
        <div
          className="measurelands-compare-visual rounded-[26px] border px-4 py-4 text-center"
          style={{
            borderColor: accent.border,
            background: "linear-gradient(180deg, rgba(255,255,255,0.96), rgba(255,248,232,0.96))",
            boxShadow: accent.glow,
          }}
        >
          <div className="mb-3 text-sm font-black uppercase tracking-[0.14em] text-[#5f4725]">
            {item.label}
          </div>
          <div className="measurelands-visual-stage flex h-[160px] items-end justify-center">
            <div
              className="relative flex items-end justify-center overflow-hidden rounded-[24px] border-[3px] border-[#ead6a8] bg-[#fffaf0] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]"
              style={{
                width: capacityGaugeWidth,
                height: capacityGaugeHeight,
              }}
            >
              <div
                className="absolute inset-x-0 top-[7px] border-t border-dashed"
                style={{ borderColor: "rgba(120,53,15,0.28)" }}
              />
              {renderWater ? (
                <div
                  className="absolute inset-x-0 bottom-0 rounded-b-[18px]"
                  style={{
                    height: gaugeWaterHeight,
                    background:
                      "linear-gradient(180deg, rgba(125,211,252,0.88) 0%, rgba(45,212,191,0.92) 100%)",
                    boxShadow: animateFill ? "0 -8px 18px rgba(45,212,191,0.26)" : "none",
                    transition: animateFill ? "height 0.7s ease" : undefined,
                  }}
                />
              ) : null}
            </div>
          </div>
          <div
            className="mt-3 inline-flex rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.16em]"
            style={{ background: accent.chip, color: accent.text }}
          >
            {axisLabel}
          </div>
        </div>
      );
    }

    // Compare (A) / order (B) / sequence / intro: ONLY the flat container image.
    // A day card wears its day's colour (border, band and chip) so every screen shows a day the same way.
    const day = isDayAxis ? WEEK_DAYS[item.compareValue] : undefined;
    return (
      <div
        className={`measurelands-compare-visual rounded-[26px] text-center ${day ? "border-[3px] px-3 py-3" : "border px-4 py-4"}`}
        style={{
          borderColor: day?.colour ?? accent.border,
          background: "linear-gradient(180deg, rgba(255,255,255,0.96), rgba(255,248,232,0.96))",
          boxShadow: day ? "0 12px 28px rgba(60,42,99,0.16)" : accent.glow,
        }}
      >
        {day ? (
          <div className="mb-3"><DayBand dayIndex={item.compareValue} label={item.label} trail={dayTrail} /></div>
        ) : (
          <div className="mb-3 min-h-5 text-sm font-black uppercase tracking-[0.14em] text-[#5f4725]">{hideTitle ? null : item.label}</div>
        )}
        <div className="measurelands-visual-stage flex h-[160px] items-end justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.imageSrc}
            alt={hideTitle ? "" : item.label}
            draggable={false}
            style={{ width: imageBox, height: imageBox, objectFit: "contain" }}
          />
        </div>
        <div className="mt-3 flex items-center justify-center gap-2">
          <div
            className="inline-flex rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.16em]"
            style={{ background: day?.colour ?? accent.chip, color: day?.ink ?? accent.text }}
          >
            {axisLabel}
          </div>
          {/* Read-aloud support for non-readers (Foundation): the scene does the
              work, the speaker + label are support. A span (not a button) so it
              can live inside the parent answer button; stopPropagation keeps a
              speaker tap from selecting the answer. */}
          {(axis === "duration" || axis === "day" || axis === "timeofday" || axis === "calendar") && (
            <span
              role="button"
              tabIndex={0}
              aria-label={`Hear: ${item.label}`}
              onClick={(e) => { e.stopPropagation(); void speak(item.label, undefined, "manual"); }}
              onPointerDown={(e) => e.stopPropagation()}
              className="inline-flex items-center justify-center rounded-full border border-[#ead6a8] bg-white/80 p-1.5 text-[#5f4725] transition hover:bg-white"
            >
              <Volume2 className="h-4 w-4" />
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="measurelands-compare-visual rounded-[26px] border px-4 py-4 text-center"
      style={{
        borderColor: accent.border,
        background: "linear-gradient(180deg, rgba(255,255,255,0.96), rgba(255,248,232,0.96))",
        boxShadow: accent.glow,
      }}
    >
      {axis === "mass" ? (
        // For mass, use the bar and pan position as a gentle clue:
        // heavier objects get a longer weight bar and sit slightly lower.
        <div className="measurelands-visual-stage flex h-[160px] flex-col items-center justify-end">
          <div
            className={compact ? "text-6xl" : "text-7xl sm:text-8xl"}
            style={{ transform: `translateY(${massPanDrop}px)` }}
          >
            {item.icon}
          </div>
          <div className="mb-3 mt-2 text-sm font-black uppercase tracking-[0.14em] text-[#5f4725]">
            {item.label}
          </div>
          <div className="flex w-full max-w-[180px] flex-col items-center gap-2">
            <div
              className="mx-auto h-3 rounded-full bg-[rgba(120,53,15,0.1)]"
              style={{ width: compact ? 118 : 146 }}
            >
              <div
                className="h-3 rounded-full"
                style={{
                  width: massFillLength,
                  background: accent.fill,
                  boxShadow: accent.glow,
                }}
              />
            </div>
            <div
              className="rounded-b-[14px] rounded-t-[6px] transition-all"
              style={{
                width: compact ? 78 : 96,
                height: 10,
                background: "linear-gradient(180deg, rgba(120,53,15,0.16), rgba(120,53,15,0.28))",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.28)",
                transform: `translateY(${Math.round(massPanDrop * 0.3)}px)`,
              }}
            />
          </div>
        </div>
      ) : axis === "capacity" ? (
        <>
          <div className="mb-2 text-4xl sm:text-5xl">{item.icon}</div>
          <div className="mb-3 text-sm font-black uppercase tracking-[0.14em] text-[#5f4725]">
            {item.label}
          </div>
          <div className="measurelands-visual-stage flex h-[160px] items-end justify-center">
            <div
              className="relative flex items-end justify-center overflow-hidden rounded-[24px] border-[3px] border-[#ead6a8] bg-[#fffaf0] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]"
              style={{
                width: capacityWidth,
                height: capacityHeight,
                minWidth: compact ? 78 : 96,
              }}
            >
              {/* Brim / "full" line — marks how much the container can hold. */}
              <div
                className="absolute inset-x-0 top-[7px] border-t border-dashed"
                style={{ borderColor: "rgba(120,53,15,0.28)" }}
              />
              {/* Liquid: only for fill-state tasks (static) or the intro demo (animated). */}
              {renderWater ? (
                <div
                  className="absolute inset-x-0 bottom-0 transition-all"
                  style={{
                    height: animateFill ? capacityHeight - 7 : waterHeight,
                    background: accent.fill,
                    boxShadow: accent.glow,
                    transformOrigin: "bottom",
                    animation: animateFill ? "mzFillToBrim 3.2s ease-in-out infinite" : undefined,
                  }}
                />
              ) : null}
              <div className="pointer-events-none absolute inset-0 rounded-[20px] bg-[linear-gradient(180deg,rgba(255,255,255,0.35),transparent_45%)]" />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="mb-2 text-4xl sm:text-5xl">{item.icon}</div>
          <div className="mb-3 text-sm font-black uppercase tracking-[0.14em] text-[#5f4725]">
            {item.label}
          </div>
          {axis === "length" ? (
            <div className="mx-auto flex h-16 w-full max-w-[210px] items-center justify-start rounded-full border border-[#ead6a8] bg-[#fffaf0] px-2">
              <div
                className="rounded-full"
                style={{
                  width: fillLength,
                  minWidth: 34,
                  height: compact ? 22 : 26,
                  background: accent.fill,
                }}
              />
            </div>
          ) : (
            <div className="measurelands-visual-stage flex h-[160px] items-end justify-center">
              <div className="relative flex h-[150px] w-20 items-end justify-center rounded-[22px] border border-[#ead6a8] bg-[#fffaf0] pb-2">
                <div
                  className="rounded-t-[20px] rounded-b-[10px]"
                  style={{
                    width: compact ? 34 : 40,
                    height: fillHeight,
                    minHeight: 34,
                    background: accent.fill,
                  }}
                />
              </div>
            </div>
          )}
        </>
      )}
      <div
        className="mt-3 inline-flex rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.16em]"
        style={{ background: accent.chip, color: accent.text }}
      >
        {axisLabel}
      </div>
    </div>
  );
}

function TeachingMomentRow({ moment }: { moment: TeachingMoment }) {
  const trioObjects = moment.objects;
  const shouldShowTeachingWater = (item: TeachingMoment["left"] | TeachingMoment["right"]) =>
    item.axis === "capacity" && typeof item.waterLevel === "number" && item.waterLevel > 0;
  return (
    <div className="rounded-[28px] border border-[rgba(214,184,108,0.28)] bg-[rgba(255,252,245,0.92)] p-4 shadow-[0_10px_30px_rgba(91,33,182,0.06)]">
      <div className="mb-3 text-center text-xs font-black uppercase tracking-[0.18em] text-[#7c3aed]">
        {moment.title}
      </div>
      {trioObjects && trioObjects.length > 0 ? (
        <div
          className={`grid gap-3 ${trioObjects.length === 4 ? "grid-cols-2 lg:grid-cols-4" : trioObjects.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}
        >
          {trioObjects.map((item, index) => (
            <CompareVisual
              key={`${moment.id}-${item.label}-${index}`}
              item={{ ...item, id: `${moment.id}-${index}` }}
              compact
              showWater={shouldShowTeachingWater(item)}
              animateFill={shouldShowTeachingWater(item)}
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          <CompareVisual
            item={moment.left}
            compact
            showWater={shouldShowTeachingWater(moment.left)}
            animateFill={shouldShowTeachingWater(moment.left)}
          />
          <CompareVisual
            item={moment.right}
            compact
            showWater={shouldShowTeachingWater(moment.right)}
            animateFill={shouldShowTeachingWater(moment.right)}
          />
        </div>
      )}
      <div className="mt-3 text-center text-sm font-semibold text-[#5f4725]">
        {moment.narration}
      </div>
    </div>
  );
}

/* Short time / long time bins: a short bar and a long bar on the same track, the way the
   duration race shows how long something takes. */
function TimeBarGlyph({ long }: { long: boolean }) {
  return (
    <div className="h-5 w-28 overflow-hidden rounded-full border-[3px] border-[#cbb078] bg-[#fffaf0]" aria-hidden>
      <div className="h-full rounded-full bg-[#b45309]" style={{ width: long ? "92%" : "26%" }} />
    </div>
  );
}

/* Mini container glyph for fill-state bins — a small jar filled to `fill` (0..1)
   so the option visually matches the container the student is reading. */
function FillGlyph({ fill }: { fill: number }) {
  const level = Math.max(0, Math.min(1, fill));
  const waterFill = "linear-gradient(135deg, rgba(186,230,253,0.98), rgba(2,132,199,0.92))";
  return (
    <div
      className="relative overflow-hidden rounded-[14px] rounded-t-[8px] border-[3px] border-[#cbb078] bg-[#fffaf0] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]"
      style={{ width: 52, height: 64 }}
      aria-hidden
    >
      {/* brim / full line */}
      <div
        className="absolute inset-x-0 top-[5px] border-t border-dashed"
        style={{ borderColor: "rgba(120,53,15,0.3)" }}
      />
      {level > 0 ? (
        <div
          className="absolute inset-x-0 bottom-0"
          style={{
            height: level >= 1 ? "100%" : `${Math.round(level * 100)}%`,
            background: waterFill,
          }}
        />
      ) : null}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.4),transparent_45%)]" />
    </div>
  );
}

/* ── Activity C: sort one object into the HEAVY or LIGHT basket ── */
function SortScene({
  task,
  onCorrect,
  onWrong,
}: {
  task: MeasurelandsCompareTask;
  onCorrect: () => void;
  onWrong: (studentAnswer?: string) => void;
}) {
  const item = task.objects[0];
  const bins = task.bins ?? [
    { id: "heavy", label: "Heavy", icon: "🪨" },
    { id: "light", label: "Light", icon: "🪶" },
  ];
  return (
    <MeasurementShell
      badge={task.badgeLabel ?? "Heavy or Light Sort"}
      prompt={task.prompt}
      speakText={task.speakText ?? task.prompt}
    >
      {item ? (
        <div className="mx-auto max-w-[260px]">
          <DragPiece
            label={`Drag ${item.label} to a basket`}
            className="w-full rounded-[28px]"
            onPlace={(target) => { if (!target) return; if (target === task.correctOptionId) onCorrect(); else onWrong(bins.find((bin) => bin.id === target)?.label); }}
          >
            <CompareVisual item={item} showWater />
          </DragPiece>
        </div>
      ) : null}
      {bins.every((bin) => Object.hasOwn(SUN_PARTS, bin.icon)) ? <SunSlider bins={bins} onChoose={(id) => (id === task.correctOptionId ? onCorrect() : onWrong(bins.find((bin) => bin.id === id)?.label))} /> : <div className={`mt-4 grid gap-4 ${bins.length >= 4 ? "grid-cols-2 md:grid-cols-4" : "grid-cols-2"}`}>
        {bins.map((bin) => (
          <div key={bin.id} className="relative" data-drop-target={bin.id}>
            <button
              type="button"
              onClick={() => (bin.id === task.correctOptionId ? onCorrect() : onWrong(bin.label))}
              className="flex min-h-[120px] w-full flex-col items-center justify-center gap-2 rounded-[26px] border-2 transition hover:-translate-y-1 active:scale-[0.98]"
              style={{
                borderColor: "rgba(214,184,108,0.6)",
                background: "linear-gradient(180deg, rgba(255,255,255,0.96), rgba(255,248,232,0.96))",
              }}
            >
              {typeof bin.fill === "number" ? (
                <FillGlyph fill={bin.fill} />
              ) : bin.icon === "short-time" || bin.icon === "long-time" ? (
                <TimeBarGlyph long={bin.icon === "long-time"} />
              ) : bin.icon === "weekday" ? (
                <School className="h-12 w-12 text-[#5f4725]" />
              ) : bin.icon === "weekend" ? (
                <House className="h-12 w-12 text-[#5f4725]" />
              ) : bin.icon === "morning" ? (
                <Sunrise className="h-12 w-12 text-[#5f4725]" />
              ) : bin.icon === "afternoon" ? (
                <Sun className="h-12 w-12 text-[#5f4725]" />
              ) : bin.icon === "evening" ? (
                <Sunset className="h-12 w-12 text-[#5f4725]" />
              ) : bin.icon === "night" ? (
                <Moon className="h-12 w-12 text-[#5f4725]" />
              ) : bin.icon === "today" ? (
                <Star className="h-12 w-12 text-[#f6b93b]" fill="#f6b93b" />
              ) : bin.icon === "another-day" ? (
                <CalendarDays className="h-12 w-12 text-[#5f4725]" />
              ) : bin.icon === "yesterday" ? (
                <ArrowLeft className="h-12 w-12 text-[#7c8794]" />
              ) : bin.icon === "tomorrow" ? (
                <ArrowRight className="h-12 w-12 text-[#34616f]" />
              ) : (
                <span className="text-5xl sm:text-6xl">{bin.icon}</span>
              )}
              <span className="text-base font-black uppercase tracking-[0.14em] text-[#5f4725]">{bin.label}</span>
            </button>
            <OptionReadAloudButton text={bin.label} className="absolute right-3 top-3 z-10" />
          </div>
        ))}
      </div>}
    </MeasurementShell>
  );
}

/* ── Activity A & B: tap objects into the correct order (Prep-friendly drag) ── */
function OrderScene({
  task,
  onCorrect,
  onWrong,
}: {
  task: MeasurelandsCompareTask;
  onCorrect: () => void;
  onWrong: (studentAnswer?: string) => void;
}) {
  const orderedIds = task.orderedIds ?? task.objects.map((o) => o.id);
  const slotCount = orderedIds.length;
  const descending = isDescendingTarget(task.targetMode);
  const axis = task.objects[0]?.axis;
  const isMass = axis === "mass";
  const isCapacity = axis === "capacity";
  // Ordering by fill level (Lesson 3) uses fullness labels, not size labels.
  const isFill = Boolean(task.fillState);
  // Ordering days / times of day uses positional labels (First → Last).
  const isDay = axis === "day" || axis === "timeofday";
  const slotLabels = task.orderLabels && task.orderLabels.length === slotCount
    ? task.orderLabels
    : isDay
    ? orderedIds.map((_, i) => (i === 0 ? "First" : i === slotCount - 1 ? "Last" : "Next"))
    : isFill
    ? slotCount === 3
      ? ["Empty", "Middle", "Full"]
      : ["Empty", "Next", "Next", "Full"]
    : slotCount === 3
      ? isMass
        ? descending
          ? ["Heaviest", "Middle", "Lightest"]
          : ["Lightest", "Middle", "Heaviest"]
        : isCapacity
          ? descending
            ? ["Holds More", "Middle", "Holds Less"]
            : ["Holds Less", "Middle", "Holds More"]
          : descending
          ? ["Longest", "Middle", "Shortest"]
          : ["Shortest", "Middle", "Longest"]
      : isMass
        ? descending
          ? ["Heaviest", "Next", "Next", "Lightest"]
          : ["Lightest", "Next", "Next", "Heaviest"]
        : isCapacity
          ? descending
            ? ["Largest Capacity", "Next", "Next", "Smallest Capacity"]
            : ["Smallest Capacity", "Next", "Next", "Largest Capacity"]
          : orderedIds.map((_, i) => `#${i + 1}`);

  // A weekly quiz keeps the child's order in its slots once it is recorded, and after Back or Next.
  const keep = useQuizPicks();
  const [placed, setPlaced] = useKeptQuizWork(keep, savedOrder, []);
  const [locked, setLocked] = useState(() => keep && slotCount > 0 && placed.length === slotCount);
  const [shake, setShake] = useState(false);

  const byId = (id: string) => task.objects.find((o) => o.id === id)!;
  const bank = task.objects.filter((o) => !placed.includes(o.id));

  function placeObject(id: string) {
    if (locked || placed.includes(id) || placed.length >= slotCount) return;
    const next = [...placed, id];
    setPlaced(next);
    if (next.length === slotCount) {
      const correct = next.every((pid, i) => pid === orderedIds[i]);
      setLocked(true);
      if (correct) {
        window.setTimeout(() => onCorrect(), 450);
      } else {
        if (!keep) setShake(true);
        window.setTimeout(() => onWrong(next.map((pid) => measureObjectWords(task.objects, pid) ?? pid).join(", ")), 700);
      }
    }
  }

  function removeFromSlot(index: number) {
    if (locked) return;
    setPlaced(placed.filter((_, i) => i !== index));
  }

  const allCorrect = locked && placed.every((pid, i) => pid === orderedIds[i]);

  return (
    <MeasurementShell
      badge={task.badgeLabel ?? "Meazurex's Sorting Machine"}
      prompt={task.prompt}
      speakText={task.speakText ?? task.prompt}
    >
      {/* Ordered slots */}
      <div
        data-drop-target="order-slots"
        data-day-train={isDay ? "true" : undefined}
        className={`measurelands-order-slots grid gap-3 ${slotCount === 4 ? "md:grid-cols-4" : "md:grid-cols-3"} ${shake ? "animate-[shake_0.4s_ease-in-out]" : ""}`}
      >
        {Array.from({ length: slotCount }).map((_, index) => {
          const id = placed[index];
          const item = id ? byId(id) : null;
          // A weekly quiz never shows which slots are right or wrong.
          const slotState =
            locked && id && !keep ? (id === orderedIds[index] ? "right" : "wrong") : "idle";
          return (
            <div key={index} className="text-center">
              <div className="mb-1.5 text-[11px] font-black uppercase tracking-[0.16em] text-[#7c3aed]">
                {slotLabels[index]}
              </div>
              <button
                type="button"
                onClick={() => id && removeFromSlot(index)}
                className="measurelands-order-slot w-full rounded-[26px] border-2 border-dashed p-1 transition"
                style={{
                  borderColor:
                    slotState === "right"
                      ? "rgba(34,197,94,0.8)"
                      : slotState === "wrong"
                      ? "rgba(244,63,94,0.8)"
                      : "rgba(167,139,250,0.5)",
                  background: id ? "transparent" : "rgba(167,139,250,0.06)",
                  minHeight: "var(--measurelands-order-slot-height, 210px)",
                }}
              >
                {item ? (
                  <CompareVisual item={item} compact showWater={isFill} dayTrail={allCorrect && !keep} />
                ) : (
                  <div className="measurelands-empty-slot flex h-[200px] items-center justify-center text-5xl text-[#c4b5fd]">
                    {index + 1}
                  </div>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Object bank. A weekly quiz's finished order is final: the empty bank goes, with its verdict and undo. */}
      {bank.length === 0 && keep ? null : <div className="measurelands-option-bank mt-4 rounded-[26px] border border-[rgba(214,184,108,0.34)] bg-[rgba(255,252,245,0.92)] p-3">
        <div className="mb-2 text-center text-[11px] font-black uppercase tracking-[0.16em] text-[#5f4725]">
          {bank.length > 0 ? "Drag each one into place" : allCorrect ? "Perfect order!" : "Tap a slot to undo"}
        </div>
        <div className={`grid gap-3 ${slotCount === 4 ? "md:grid-cols-4" : "md:grid-cols-3"}`}>
          {bank.map((item) => (
            <div key={item.id} className="relative">
              <DragPiece
                label={`Place ${item.label}`}
                disabled={locked}
                onPlace={(target) => { if (target === "order-slots" || target === null) placeObject(item.id); }}
                className="w-full rounded-[28px] border border-transparent transition focus:outline-none focus:ring-4"
              >
                <CompareVisual item={item} compact showWater={isFill} />
              </DragPiece>
              <OptionReadAloudButton text={item.label} className="absolute right-3 top-3 z-10" />
            </div>
          ))}
          {bank.length === 0 && !allCorrect ? (
            <div className="col-span-full text-center text-sm font-semibold text-[#9f1239]">
              Not quite — let&apos;s try again.
            </div>
          ) : null}
        </div>
      </div>}
      {keep ? <OrderUndo count={placed.length} locked={locked} onUndo={() => setPlaced(placed.slice(0, -1))} /> : null}
    </MeasurementShell>
  );
}

/* ── Activity C: which object continues the length sequence? ── */
function SequenceScene({
  task,
  onCorrect,
  onWrong,
}: {
  task: MeasurelandsCompareTask;
  onCorrect: () => void;
  onWrong: (studentAnswer?: string) => void;
}) {
  const prefix = task.sequencePrefix ?? [];
  const axis = (prefix[0] ?? task.objects[0])?.axis;
  const isFill = Boolean(task.fillState);
  const sequenceHint =
    axis === "mass"
      ? "Look at the pattern. They are getting heavier. Which object comes next?"
      : "Look at the pattern. They are getting bigger. Which object comes next?";
  return (
    <MeasurementShell
      badge={task.badgeLabel ?? "Which Comes Next?"}
      prompt={task.prompt}
      speakText={task.speakText ?? sequenceHint}
    >
      {/* The growing sequence with a mystery slot */}
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.34)] bg-[rgba(255,252,245,0.92)] p-3">
        <div className="grid items-center gap-3" style={{ gridTemplateColumns: `repeat(${prefix.length + 1}, minmax(0, 1fr))` }}>
          {prefix.map((item) => (
            <CompareVisual key={item.id} item={item} compact showWater={isFill} />
          ))}
          <div
            className="measurelands-sequence-slot flex h-[220px] items-center justify-center rounded-[26px] border-2 border-dashed text-6xl font-black text-[#c4b5fd]"
            style={{ borderColor: "rgba(167,139,250,0.5)", background: "rgba(167,139,250,0.06)" }}
          >
            ?
          </div>
        </div>
      </div>

      {/* Options */}
      <div className="measurelands-option-bank mt-4 grid gap-4 md:grid-cols-3">
        {task.objects.map((item) => (
          <div key={item.id} className="relative">
            <button
              type="button"
              onClick={() => (item.id === task.correctOptionId ? onCorrect() : onWrong(measureObjectWords(task.objects, item.id) ?? item.label))}
              className="w-full rounded-[28px] border border-transparent transition hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-[rgba(167,139,250,0.25)]"
            >
              <CompareVisual item={item} compact showWater={isFill} />
            </button>
            <OptionReadAloudButton text={item.label} className="absolute right-3 top-3 z-10" />
          </div>
        ))}
      </div>
    </MeasurementShell>
  );
}

/** Ground times of day in pairs: the child carries the answer to the stage. Measurable pairs use MeasureStage. */
function PairStage() {
  return <div data-drop-target="pair-stage" className="relative mb-4 flex min-h-[116px] items-center justify-center overflow-hidden rounded-[26px] border-4 border-dashed border-[#d6b86c] bg-[#fff5dc]">
    <span className="text-lg font-black text-[#5f4725]">Bring it here</span>
  </div>;
}

/** A fresh key for each task object, so a hands-on scene never carries its state into the next question. */
const sceneKeys = new WeakMap<object, number>();
let nextSceneKey = 0;
function sceneKey(task: object): number {
  if (!sceneKeys.has(task)) sceneKeys.set(task, (nextSceneKey += 1));
  return sceneKeys.get(task)!;
}

const SUN_HINT = "Drag the sun to when we do this.";
/**
 * The parts of the day the sun slider knows: the icon under each part, the sky colour, and how high
 * the sun (or moon) sits. A sort uses the slider only when every bin is one of these, so any other
 * sort keeps its basket buttons.
 */
const SUN_PARTS: Record<string, { icon: typeof Sun; sky: string; top: number; moon?: boolean }> = {
  morning: { icon: Sunrise, sky: "#ffd9a8", top: 49 },
  lunchtime: { icon: Sandwich, sky: "#b8e4ff", top: 16 },
  afternoon: { icon: Sun, sky: "#8fd3ff", top: 27 },
  evening: { icon: Sunset, sky: "#ff9d6e", top: 49 },
  night: { icon: Moon, sky: "#1e2a5a", top: 49, moon: true },
};

/** Ground times of day: the sun moves across the sky and the child stops it at the right part of the day. */
function SunSlider({ bins, onChoose }: { bins: NonNullable<MeasurelandsCompareTask["bins"]>; onChoose: (id: string) => void }) {
  const [spot, setSpot] = useState(0);
  const sky = useRef<HTMLDivElement>(null);
  const move = (x: number) => { const r = sky.current?.getBoundingClientRect(); if (r) setSpot(Math.max(0, Math.min(bins.length - 1, Math.floor(((x - r.left) / r.width) * bins.length)))); };
  const part = SUN_PARTS[String(bins[spot]?.icon)] ?? SUN_PARTS.morning!;
  return <div className="mt-4">
    <div className="mb-3 flex items-center justify-center gap-3"><span className="text-xl font-black text-[#3c2a63]">{SUN_HINT}</span><ReadAloudBtn text={SUN_HINT} /></div>
    <div ref={sky} data-sun-sky role="slider" tabIndex={0} aria-label="Time of day" aria-valuemin={1} aria-valuemax={bins.length} aria-valuenow={spot + 1} aria-valuetext={bins[spot]?.label}
      onKeyDown={(e) => { if (e.key === "ArrowRight") setSpot((v) => Math.min(bins.length - 1, v + 1)); if (e.key === "ArrowLeft") setSpot((v) => Math.max(0, v - 1)); }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e.clientX); }} onPointerMove={(e) => { if (e.buttons || e.pointerType === "touch") move(e.clientX); }}
      className="relative h-36 cursor-grab touch-none select-none overflow-hidden rounded-[26px] transition-colors duration-300" style={{ background: part.sky }}>
      <span className="absolute h-20 w-20 -translate-x-1/2 rounded-full shadow-lg transition-all duration-200" style={{ left: `${((spot + .5) / bins.length) * 100}%`, top: `${part.top}px`, background: part.moon ? "#e5e7eb" : "radial-gradient(circle at 35% 30%,#fff3a0,#ffc62e 65%,#f08c00)" }} />
    </div>
    {/* A small sky picture under each part of the day, so the band reads without words. */}
    <div className="mt-2 grid" style={{ gridTemplateColumns: `repeat(${bins.length}, minmax(0, 1fr))` }} aria-hidden="true">
      {bins.map((bin, index) => {
        const Icon = SUN_PARTS[String(bin.icon)]?.icon ?? Sun;
        return <span key={bin.id} className={`flex justify-center ${index === spot ? "text-[#3c2a63]" : "text-[#3c2a63]/40"}`}><Icon className="h-8 w-8" /></span>;
      })}
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-center gap-4"><span className="text-3xl font-black text-[#3c2a63]">{bins[spot]?.label}</span>
      <button type="button" onClick={() => onChoose(bins[spot]!.id)} className="min-h-16 rounded-2xl px-10 text-xl font-black text-[#fff8e1]" style={{ background: "linear-gradient(135deg, rgba(120,53,15,0.96), rgba(180,120,20,0.96))" }}>This one</button></div>
  </div>;
}

/** Ground Filling the Springs: the child makes the water level instead of only spotting it. */
const FILL_MARKS = [0, 0.18, 0.5, 0.82, 1];
function FillDragScene({ task, onCorrect, onWrong }: { task: MeasurelandsCompareTask; onCorrect: () => void; onWrong: () => void }) {
  const target = task.objects.find((o) => o.id === task.correctOptionId)?.waterLevel ?? 0.5;
  const word = target === 0 ? "empty" : target < 0.3 ? "nearly empty" : target < 0.7 ? "half full" : target < 1 ? "nearly full" : "full";
  const prompt = `Drag the water until the spring is ${word}.`;
  const [level, setLevel] = useState(target < 0.3 ? 1 : 0);
  const track = useRef<HTMLDivElement>(null);
  const setFrom = (y: number) => { const r = track.current?.getBoundingClientRect(); if (r) setLevel(Math.max(0, Math.min(1, (r.bottom - y) / r.height))); };
  const nearest = FILL_MARKS.reduce((a, b) => (Math.abs(b - level) < Math.abs(a - level) ? b : a));
  return <MeasurementShell badge={task.badgeLabel ?? "Fill the Spring"} prompt={prompt} speakText={prompt}>
    <div className="flex flex-wrap items-center justify-center gap-6 rounded-[26px] bg-[#e8f7ff] p-4">
      <div className="relative h-64 w-44 overflow-hidden rounded-b-[34px] border-[6px] border-t-0 border-[#3c2a63] bg-white/70"><div className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-sky-300 to-blue-600" style={{ height: `${level * 100}%` }} /></div>
      <div ref={track} data-fill-track role="slider" tabIndex={0} aria-label="Water level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}
        onKeyDown={(e) => { if (e.key === "ArrowUp") setLevel((v) => Math.min(1, v + 0.05)); if (e.key === "ArrowDown") setLevel((v) => Math.max(0, v - 0.05)); }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setFrom(e.clientY); }}
        onPointerMove={(e) => { if (e.buttons || e.pointerType === "touch") setFrom(e.clientY); }}
        className="relative h-64 w-20 cursor-grab touch-none select-none">
        <div className="absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 rounded-full bg-[#caa55c]" />
        <div className="absolute left-1/2 h-20 w-20 -translate-x-1/2 translate-y-1/2 rounded-full shadow-lg" style={{ bottom: `${level * 100}%`, background: "radial-gradient(circle at 35% 30%,#ffe29c,#ffb12e 60%,#c76f00)" }} />
      </div>
      <button type="button" onClick={() => (nearest === target ? onCorrect() : onWrong())} className="min-h-20 rounded-2xl px-10 text-2xl font-black text-[#fff8e1]" style={{ background: "linear-gradient(135deg, rgba(120,53,15,0.96), rgba(180,120,20,0.96))" }}>Check</button>
    </div>
  </MeasurementShell>;
}

/** One teaching moment at a time, so young students never have to scroll to reach the button. */
function IntroMoments({ moments, onDone, header }: { moments: NonNullable<MeasurelandsCompareTask["teachingMoments"]>; onDone: () => void; header: React.ReactNode }) {
  const [page, setPage] = useState(0);
  const moment = moments[page];
  const last = page >= moments.length - 1;
  return (
    <>
      {page === 0 ? header : null}
      {moment ? <TeachingMomentRow key={moment.id} moment={moment} /> : null}
      <div className="mt-5 flex items-center justify-center gap-4">
        {moments.length > 1 ? <span className="flex gap-2" aria-label={`Example ${page + 1} of ${moments.length}`}>{moments.map((m, i) => <span key={m.id} className={`h-3 w-3 rounded-full ${i === page ? "bg-[#78350f]" : "bg-[#e5d3a8]"}`} />)}</span> : null}
        <button
          type="button"
          onClick={() => (last ? onDone() : setPage((value) => value + 1))}
          className="min-h-16 rounded-full px-8 py-3 text-xl font-black uppercase tracking-[0.1em] text-[#fff8e1] shadow-[0_16px_32px_rgba(180,120,20,0.22)] transition hover:brightness-110"
          style={{ background: "linear-gradient(135deg, rgba(120,53,15,0.96), rgba(180,120,20,0.96), rgba(214,184,108,0.92))" }}
        >
          {last ? "Start Exploring" : "Next"}
        </button>
      </div>
    </>
  );
}

/** How long the water takes to pour. */
const POUR_MS = 1400;
/** Container pictures grow with how much they hold, as on the other capacity cards. */
const pourHeight = (capacity: number) => 96 + capacity * 12;

/**
 * Ground Pour and Compare: the child drags (or taps, or presses Enter on) the full container to tip it
 * into the empty one. The water drains from one and rises in the other; the second one spills over,
 * still has room, or is just full. Then the child says which holds more, or that they hold the same.
 */
function PourScene({ task, onCorrect, onWrong }: { task: MeasurelandsCompareTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const [from, into] = task.objects as [MeasurelandsCompareTask["objects"][number], MeasurelandsCompareTask["objects"][number]];
  const [stage, setStage] = useState<"ready" | "pouring" | "poured">("ready");
  const [ms, setMs] = useState(POUR_MS);
  const levels = pourLevels(from.compareValue, into.compareValue);
  const outcome = pourOutcome(from.compareValue, into.compareValue);
  const poured = stage !== "ready";

  function pour() {
    if (poured) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : POUR_MS;
    setMs(still);
    setStage("pouring");
    window.setTimeout(() => setStage("poured"), still);
  }

  const choices = [
    { id: from.id, label: from.label, imageSrc: from.imageSrc },
    { id: into.id, label: into.label, imageSrc: into.imageSrc },
    { id: POUR_SAME_ID, label: "They hold the same", imageSrc: undefined },
  ];
  return <MeasurementShell badge={task.badgeLabel ?? "Pour and Compare"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
    <div className="rounded-[26px] bg-[#e8f7ff] p-4 pt-12" data-pour-compare={outcome}>
      <div className="flex flex-wrap items-end justify-center gap-6 sm:gap-12">
        <div className="flex flex-col items-center gap-2">
          <div className="transition-transform ease-in-out" style={{ transitionDuration: `${Math.min(ms, 500)}ms`, transform: poured ? "translateX(28%) rotate(38deg)" : undefined, transformOrigin: "85% 20%" }}>
            <DragPiece label={`Pour the ${from.label.toLowerCase()}`} disabled={poured} accepts={(target) => target === "pour-into"} onPlace={pour}
              className="rounded-[22px] p-2 disabled:cursor-default">
              <ContainerWater src={from.imageSrc ?? ""} label={from.label} share={poured ? levels.from : 1} heightPx={pourHeight(from.compareValue)} transitionMs={ms} />
            </DragPiece>
          </div>
          <span className="text-sm font-black uppercase tracking-[0.14em] text-[#5f4725]">{from.label}</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div data-drop-target="pour-into" aria-label={`Pour into the ${into.label.toLowerCase()}`} className="relative rounded-[22px] p-2 transition data-[drag-over]:bg-[#ede9fe]">
            {stage === "pouring" && ms > 0 ? <span className="pour-stream absolute left-1/2 top-[-36px] z-10 h-[70%] w-3 -translate-x-1/2 rounded-full bg-gradient-to-b from-sky-300 to-blue-500" aria-hidden="true" /> : null}
            {outcome === "overflow" && poured ? <span className="pour-spill pointer-events-none absolute inset-x-[-14px] top-[8%] z-10" aria-hidden="true"><span /><span /></span> : null}
            <ContainerWater src={into.imageSrc ?? ""} label={into.label} share={poured ? levels.into : 0} heightPx={pourHeight(into.compareValue)} transitionMs={ms} />
            {outcome === "overflow" && stage === "poured" ? <span className="absolute bottom-0 left-1/2 h-3 w-[110%] -translate-x-1/2 rounded-[50%] bg-sky-400/50" aria-hidden="true" /> : null}
          </div>
          <span className="text-sm font-black uppercase tracking-[0.14em] text-[#5f4725]">{into.label}</span>
        </div>
      </div>
      {stage === "poured" ? (
        <>
          <p className="mt-4 text-center text-lg font-black text-[#2c1c07]" data-pour-seen>{pourSeen(from.label, into.label, outcome)}</p>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {choices.map((choice) => (
              <button key={choice.id} type="button" onClick={() => (choice.id === task.correctOptionId ? onCorrect() : onWrong(choice.label))}
                className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[#ead6a8] bg-white p-2 text-base font-black text-[#2c1c07] shadow-sm transition hover:border-[#b47814] active:scale-[0.98]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {choice.imageSrc ? <img src={choice.imageSrc} alt="" className="h-14 w-14 object-contain" /> : <span className="text-5xl font-black leading-none text-[#b47814]" aria-hidden="true">=</span>}
                {choice.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="mt-4 text-center text-base font-bold text-[#5f4725]">{stage === "ready" ? `Drag the ${from.label.toLowerCase()} onto the ${into.label.toLowerCase()}, or tap it.` : "Pouring…"}</p>
      )}
    </div>
    <style>{`
      .pour-stream { transform-origin: top; animation: pour-stream ${POUR_MS}ms ease-in-out; }
      @keyframes pour-stream { 0% { transform: translateX(-50%) scaleY(0); } 15%, 85% { transform: translateX(-50%) scaleY(1); } 100% { transform: translateX(-50%) scaleY(0); opacity: 0; } }
      .pour-spill > span { position: absolute; top: 0; width: 12px; height: 16px; border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%; background: #38bdf8; animation: pour-drip 900ms ease-in 3 both; }
      .pour-spill > span:first-child { left: 0; }
      .pour-spill > span:last-child { right: 0; animation-delay: 300ms; }
      @keyframes pour-drip { from { transform: translateY(0); opacity: 1; } to { transform: translateY(120px); opacity: 0; } }
      @media (prefers-reduced-motion: reduce) { .pour-stream, .pour-spill > span { animation: none; } }
    `}</style>
  </MeasurementShell>;
}

export function MeasurelandsCompareTaskCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: MeasurelandsCompareTask;
  onCorrect: () => void;
  onWrong: (answer?: string) => void;
}) {
  if (task.scene === "pour") {
    return <PourScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  }
  if (task.scene === "trio" && task.fillState) {
    return <FillDragScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  }
  if (task.scene === "sort") {
    return <SortScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  }
  if (task.scene === "order") {
    return <OrderScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  }
  if (task.scene === "sequence") {
    return <SequenceScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  }
  if (task.scene === "intro") {
    return (
      <MeasurementShell
        badge={task.badgeLabel ?? "Meazurex Mission"}
        prompt={task.prompt}
        speakText={task.speakText ?? task.prompt}
      >
        <div className="rounded-[30px] border border-[rgba(214,184,108,0.36)] bg-[rgba(255,248,232,0.98)] p-3 shadow-[0_18px_38px_rgba(180,120,20,0.08)]">
          <IntroMoments moments={task.teachingMoments ?? []} onDone={onCorrect} header={
          <div className="mb-3 flex items-start gap-3 rounded-[26px] border border-[rgba(167,139,250,0.22)] bg-[rgba(109,40,217,0.08)] p-3">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#6d28d9,#4c1d95)] text-3xl shadow-[0_10px_24px_rgba(109,40,217,0.24)]">
              {task.introIcon ?? "⏳"}
            </div>
            <div className="space-y-1">
              <div className="text-sm font-black uppercase tracking-[0.16em] text-[#5b21b6]">
                {introSpeaker(task.badgeLabel)}
              </div>
              {(task.introBody ?? [
                "The Fog of Forgetfulness has mixed up all the lengths in Length Lands.",
                "Some things are longer. Some things are shorter. Some things are taller.",
                "Let's become Length Explorers and compare carefully.",
              ]).map((line, i) => (
                <p
                  key={i}
                  className={`text-base font-semibold leading-snug ${i === 0 ? "text-[#2c1c07]" : "text-[#5f4725]"}`}
                >
                  {line}
                </p>
              ))}
            </div>
          </div>
          } />
        </div>
      </MeasurementShell>
    );
  }

  const promptVerb = task.targetMode === "taller" ? "Which is taller?" : task.prompt;
  const Scene = usesMeasureStage(task) ? MeasureStage : usesDaysTrain(task) ? DaysTrain : null;
  if (Scene) {
    return (
      <MeasurementShell badge={task.badgeLabel ?? "Length Explorer"} prompt={promptVerb} speakText={task.speakText ?? promptVerb}>
        <Scene key={sceneKey(task)} task={task} onCorrect={onCorrect} onWrong={onWrong} />
      </MeasurementShell>
    );
  }
  const playable = task.scene === "pair";
  const dayTrail = dayTrailOnOptions(task);
  // "Which is Morning?" must be judged from the picture, so a time-of-day pair does not print its names.
  const hideTitle = playable && ["timeofday", "day"].includes(task.objects[0]?.axis ?? "");
  const pick = (id: string) => {
    if (id !== task.correctOptionId) return onWrong(measureObjectWords(task.objects, id) ?? undefined);
    onCorrect();
  };

  return (
    <MeasurementShell
      badge={task.badgeLabel ?? "Length Explorer"}
      prompt={promptVerb}
      speakText={task.speakText ?? promptVerb}
    >
      {playable ? <PairStage /> : null}
      <div
        className={`grid gap-4 ${task.scene === "trio" ? "md:grid-cols-3" : "md:grid-cols-2"}`}
      >
        {task.objects.map((item) => (
          <div key={item.id} className="relative">
            {playable ? <DragPiece
              label={`Choose ${item.label}`}
              className="w-full rounded-[28px]"
              onPlace={(target) => { if (target === "pair-stage" || target === null) pick(item.id); }}
            >
              <CompareVisual item={item} showWater={Boolean(task.fillState)} dayTrail={dayTrail} hideTitle={hideTitle} />
            </DragPiece> : <button
              type="button"
              onClick={() => pick(item.id)}
              className="group w-full rounded-[28px] border border-transparent text-left transition hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-[rgba(124,58,237,0.3)]"
            >
              <CompareVisual item={item} showWater={Boolean(task.fillState)} dayTrail={dayTrail} />
            </button>}
            <OptionReadAloudButton text={item.label} className="absolute right-3 top-3 z-10" />
          </div>
        ))}
      </div>
    </MeasurementShell>
  );
}
