"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useQuizPicks } from "@/lib/quiz-picks";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { MeasurelandsObjectArt } from "@/components/measurelands/MeasurelandsObjectArt";
import UnitSortHoops from "@/components/measurelands/UnitSortHoops";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { orderSoFarWords } from "@/lib/practice-task-answer";
import { useLessonLevel } from "@/lib/level1-look";
import { estimateLineUpTask, MEASURELANDS_HANDS_ON_LEVEL, rulerLineUpHint, rulerLineUpTask, rulerStartOffset, settleQuizRuler, settleRuler } from "@/lib/measurelands-level3-hands-on";
import { MEASURELANDS_L4_HANDS_ON_LEVEL, rulerTypedTask } from "@/lib/measurelands-level4-6-hands-on";
import { typedQuantityMatches, typedQuantityWords } from "@/lib/typed-answers";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { OrderUndo } from "@/components/drag/OrderUndo";

type RulerTask = Extract<PracticeTask, { kind: "rulerMeasure" }>;

/* ── The reusable Measurelands Ruler ──────────────────────────────────────────
 * Timber body + brass edge, a bold ZERO line, whole-centimetre marks, and any
 * object rendered in the SAME SVG coordinate space so its width maps exactly to
 * the scale and its left edge sits on the 0 mark. Reused Level 3 → Level 6.
 * Do NOT introduce a second ruler system — extend this one.
 * ───────────────────────────────────────────────────────────────────────────*/
// Fixed cm→px scale: ruler and object share it, so lengths read exactly and the
// object's left edge sits on the 0 mark by construction. SVG scales to fit.
const CM_PX = 30;
const PAD = 44; // timber before the 0 mark and after the last mark
const OBJ_H = 30;
const RULER_H = 60;

// Muted, material-like object tones (not candy colours). Emoji MATCHES the label.
const OBJECT_FILL: Record<string, [string, string]> = {
  "✏️": ["#E3B23C", "#C98A1A"],
  "🖍️": ["#C56B6B", "#A34747"],
  "🖊️": ["#5B6B9E", "#3F4E7E"],
  "🥄": ["#CBD0D8", "#9AA1AC"],
  "🚗": ["#6FA8C7", "#4E86A6"],
  "🔑": ["#C79A3C", "#A87C22"],
  "🍃": ["#7FB07A", "#5C8E57"],
  "🎀": ["#D08AB0", "#B0688F"],
  "🖌️": ["#9FB4D0", "#5F7CA8"],
  "🪥": ["#8FD0C4", "#4FA89A"],
  "✂️": ["#CBD0D8", "#9AA1AC"],
  "🪶": ["#A9C7D6", "#7BA2B5"],
  "🧽": ["#E7D57A", "#C9B24E"],
  "🪵": ["#C89A5B", "#9A6E38"],
  // Level 4's curved-edge string: the same orange as the dashed string round the leaf or pond.
  "🧶": ["#EA7A3C", "#C2410C"],
};

/* Real pictures of the objects, trimmed so the object's two tips are the image's
 * left and right edges: drawn at the object's exact length, the far tip lands on
 * the answer mark. aspect = width / height. Objects without art keep the bar. */
const RULER_OBJECT_ART: Record<string, { src: string; aspect: number }> = {
  feather: { src: "/images/measurelands/ruler-objects/feather.webp", aspect: 2.415 },
  leaf: { src: "/images/measurelands/ruler-objects/leaf.webp", aspect: 1.561 },
  spoon: { src: "/images/measurelands/ruler-objects/spoon.webp", aspect: 4.295 },
  pencil: { src: "/images/measurelands/ruler-objects/pencil.webp", aspect: 18.824 },
  crayon: { src: "/images/measurelands/ruler-objects/crayon.webp", aspect: 8.377 },
  "toy car": { src: "/images/measurelands/ruler-objects/toy-car.webp", aspect: 1.429 },
  stick: { src: "/images/measurelands/ruler-objects/stick.webp", aspect: 13.617 },
  // Hand-drawn to match until 3D versions are made; swap the file to upgrade.
  key: { src: "/images/measurelands/ruler-objects/key.svg", aspect: 592 / 220 },
  marker: { src: "/images/measurelands/ruler-objects/marker.svg", aspect: 794 / 100 },
  ribbon: { src: "/images/measurelands/ruler-objects/ribbon.svg", aspect: 800 / 110 },
  "glue stick": { src: "/images/measurelands/ruler-objects/glue-stick.svg", aspect: 600 / 140 },
  paintbrush: { src: "/images/measurelands/ruler-objects/paintbrush.svg", aspect: 898 / 90 },
  scissors: { src: "/images/measurelands/ruler-objects/scissors.svg", aspect: 700 / 250 },
  "pair of scissors": { src: "/images/measurelands/ruler-objects/scissors.svg", aspect: 700 / 250 },
  toothbrush: { src: "/images/measurelands/ruler-objects/toothbrush.svg", aspect: 876 / 110 },
};

const TIMBER = { top: "#EBCFA2", mid: "#DCB77C", bot: "#C79A57", edge: "#A67B3C" };
const MARK = "#3B2A14"; // engraved dark-brown markings
const BRASS = { lo: "#B8860B", hi: "#F0D888", mid: "#D9B25A" };
const GOLD = "rgba(226,178,58,0.55)"; // Measurelands interaction gold
const ZERO_RED = "#C81E1E"; // the "start at 0" hero colour

function xForCm(cm: number) {
  return PAD + cm * CM_PX;
}

const BODY_X = PAD - 26;
const bodyWidth = (rulerCm: number) => xForCm(rulerCm) + 16 - BODY_X;

/** The ruler's gradients, clip and soft glow. `children` adds a caller's own gradients in between. */
function RulerDefs({ uid, rulerCm, rulerTop, children }: { uid: string; rulerCm: number; rulerTop: number; children?: React.ReactNode }) {
  return (
    <defs>
      <linearGradient id={`timber-${uid}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={TIMBER.top} />
        <stop offset="0.45" stopColor={TIMBER.mid} />
        <stop offset="1" stopColor={TIMBER.bot} />
      </linearGradient>
      <linearGradient id={`brass-${uid}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={BRASS.hi} />
        <stop offset="0.5" stopColor={BRASS.mid} />
        <stop offset="1" stopColor={BRASS.lo} />
      </linearGradient>
      {children}
      <clipPath id={`body-${uid}`}>
        <rect x={BODY_X} y={rulerTop - 4} width={bodyWidth(rulerCm)} height={RULER_H} rx={8} />
      </clipPath>
      <filter id={`soft-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="2.2" />
      </filter>
    </defs>
  );
}

/**
 * The timber body, its engraved marks and the red zero: everything of the ruler but the object. Needs RulerDefs
 * in the same SVG. `numberScale` enlarges the engraved numbers, for a ruler drawn smaller than usual on screen.
 * `plainZero` engraves the 0 like every other mark, with no red marker: for a weekly quiz that asks where to start.
 */
function RulerFace({ uid, rulerCm, rulerTop, precision, zeroGlow, numberScale = 1, plainZero = false }: { uid: string; rulerCm: number; rulerTop: number; precision?: boolean; zeroGlow?: boolean; numberScale?: number; plainZero?: boolean }) {
  const bodyX = BODY_X;
  const bodyW = bodyWidth(rulerCm);
  // Engraved centimetre marks. Majors (every 5) are longer/bolder; every cm is
  // numbered for readability. The 0 is handled separately as a brass marker.
  const marks = [];
  for (let i = 0; i <= rulerCm; i += 1) {
    const x = xForCm(i);
    const major = i % 5 === 0;
    marks.push(
      <g key={i}>
        <line
          x1={x}
          x2={x}
          y1={rulerTop + 1}
          y2={rulerTop + (major ? 20 : 12)}
          stroke={MARK}
          strokeWidth={major ? 1.8 : 1.1}
          strokeLinecap="round"
          opacity={i === 0 && !plainZero ? 0 : 0.92}
        />
        <text
          x={x}
          y={rulerTop + 40}
          textAnchor="middle"
          fontSize={(major ? 13 : 11) * numberScale}
          fontWeight={major ? 800 : 600}
          fill={MARK}
          opacity={i === 0 && !plainZero ? 0 : 0.95}
        >
          {i}
        </text>
      </g>,
    );
  }

  // ── Level 4 millimetre graduations: 9 fine ticks between each cm, with a
  // longer mark at the 5 mm midpoint so half-centimetre readings are legible. ──
  const minorMarks = [];
  if (precision) {
    for (let cm = 0; cm < rulerCm; cm += 1) {
      for (let k = 1; k <= 9; k += 1) {
        if (k === 5) continue; // the 5 mm mark is drawn longer, below
        const x = xForCm(cm + k / 10);
        minorMarks.push(
          <line
            key={`mm-${cm}-${k}`}
            x1={x}
            x2={x}
            y1={rulerTop + 1}
            y2={rulerTop + 6}
            stroke={MARK}
            strokeWidth={0.7}
            strokeLinecap="round"
            opacity={0.6}
          />,
        );
      }
      // the longer 5 mm (half-centimetre) mark
      const xh = xForCm(cm + 0.5);
      minorMarks.push(
        <line
          key={`half-${cm}`}
          x1={xh}
          x2={xh}
          y1={rulerTop + 1}
          y2={rulerTop + 10}
          stroke={MARK}
          strokeWidth={1}
          strokeLinecap="round"
          opacity={0.8}
        />,
      );
    }
  }

  const x0 = xForCm(0);
  return (
    <>
      {/* ── Timber body with fine grain + bevelled edge ── */}
      <g>
        <rect x={bodyX} y={rulerTop - 4} width={bodyW} height={RULER_H} rx={8} fill={`url(#timber-${uid})`} stroke={TIMBER.edge} strokeWidth={1.4} />
        <g clipPath={`url(#body-${uid})`} opacity={0.5}>
          {[0.24, 0.42, 0.6, 0.78].map((f, gi) => {
            const gy = rulerTop - 4 + RULER_H * f;
            return (
              <path
                key={gi}
                d={`M ${bodyX} ${gy} C ${bodyX + bodyW * 0.3} ${gy - 3}, ${bodyX + bodyW * 0.7} ${gy + 3}, ${bodyX + bodyW} ${gy}`}
                fill="none"
                stroke="rgba(90,58,20,0.16)"
                strokeWidth={1}
              />
            );
          })}
        </g>
        {/* bevel: light top edge, soft bottom shadow */}
        <rect x={bodyX + 1.5} y={rulerTop - 3} width={bodyW - 3} height={3} rx={2} fill="#FFFFFF" opacity={0.35} />
        <rect x={bodyX + 1.5} y={rulerTop - 4 + RULER_H - 4} width={bodyW - 3} height={3} rx={2} fill="#5A3A14" opacity={0.14} />
      </g>

      {minorMarks}
      {marks}

      {/* ── ZERO marker — red so the "start at 0" hero stands out ── */}
      {plainZero ? null : <g>
        <rect x={x0 - 2} y={rulerTop} width={4} height={24} rx={2} fill={ZERO_RED} stroke="#8E1111" strokeWidth={0.5} />
        <path d={`M ${x0 - 5} ${rulerTop - 1} L ${x0 + 5} ${rulerTop - 1} L ${x0} ${rulerTop + 6} Z`} fill={ZERO_RED} />
        <text x={x0} y={rulerTop + 40} textAnchor="middle" fontSize={13 * numberScale} fontWeight={900} fill={ZERO_RED}>
          0
        </text>
        {/* zero glows gold when its tap target is hovered */}
        {zeroGlow ? <rect x={x0 - 4} y={rulerTop - 3} width={8} height={28} rx={4} fill={GOLD} filter={`url(#soft-${uid})`} /> : null}
      </g>}
    </>
  );
}

type ObjModel = { label: string; icon: string; lengthCm: number; startCm?: number };
type Taps = {
  marks: number[];
  includeEdge?: boolean;
  wrongValue: number | "edge" | null;
  onPick: (v: number | "edge") => void;
};

/** The object lying on the ruler: its real picture, or a tinted bar with its emoji. Needs RulerDefs (and the obj gradient for a bar). */
function ObjectOnRuler({ uid, object, art, objectShape, x, top, width, height }: {
  uid: string;
  object: ObjModel;
  art: { src: string; aspect: number } | undefined;
  objectShape?: "pencil";
  x: number;
  top: number;
  width: number;
  height: number;
}) {
  return (
    <>
      <ellipse cx={x + width / 2} cy={top + height + 1} rx={width / 2} ry={4} fill="#3A2712" opacity={0.14} filter={`url(#soft-${uid})`} />
      {art ? (
        <image href={art.src} x={x} y={top} width={width} height={height} preserveAspectRatio="none" />
      ) : objectShape === "pencil" ? <>
        <rect x={x} y={top} width={width - 25} height={OBJ_H} fill="#e4b345" stroke="#82561b" />
        <path d={`M${x+width-25} ${top}L${x+width} ${top+OBJ_H/2}L${x+width-25} ${top+OBJ_H}Z`} fill="#eed1a0" stroke="#82561b" />
        <path d={`M${x+width-8} ${top+10}L${x+width} ${top+OBJ_H/2}L${x+width-8} ${top+20}Z`} fill="#333" />
        <path d={`M${x+3} ${top+7}H${x+width-28}`} stroke="#ffe59b" strokeWidth="4" />
      </> : <>
      <rect x={x} y={top} width={width} height={OBJ_H} rx={8} fill={`url(#obj-${uid})`} stroke="rgba(0,0,0,0.16)" strokeWidth={1} />
      <rect x={x + 1.5} y={top + 2} width={width - 3} height={5} rx={3} fill="#FFFFFF" opacity={0.32} />
      <text x={x + Math.min(width / 2, 18)} y={top + OBJ_H / 2 + 6} textAnchor="middle" fontSize={17}>
        {object.icon}
      </text>
      </>}
    </>
  );
}

/**
 * The drawing's size in SVG units. A real picture keeps its true shape, so its height follows its length,
 * up to `maxPictureH` (a taller picture is drawn that tall, its length unchanged).
 */
function rulerDrawingSize(rulerCm: number, object: ObjModel | undefined, opts: { flat?: boolean; withTaps?: boolean; maxPictureH?: number }) {
  const objTop = 8;
  const tapGap = opts.withTaps ? 40 : 0;
  const art = object && !opts.flat ? RULER_OBJECT_ART[object.label.toLowerCase()] : undefined;
  const objW = object ? object.lengthCm * CM_PX : 0;
  const objH = art ? Math.min(objW / art.aspect, opts.maxPictureH ?? Infinity) : OBJ_H;
  // The picture rests on the ruler's top edge.
  const rulerTop = objTop + objH + tapGap - (art && !opts.withTaps ? 3 : 0);
  return { objTop, art, objW, objH, rulerTop, svgH: rulerTop + RULER_H + 6, w: xForCm(rulerCm) + PAD };
}

/** The usual on-screen width: 1.5× the drawing's units, at most 800 px. */
const rulerDisplayWidth = (w: number) => Math.min(w * 1.5, 800);

/**
 * The smallest ruler number (CSS px) on a fitted ruler: an 11-unit number drawn at [scale] is enlarged to
 * at least this. The lesson page zooms to fit an iPad screen (FitToScreen, about 0.86 on 1180x820), so
 * 17.5 still shows at least 15 px.
 */
const RULER_NUMBER_MIN_PX = 17.5;
const fitNumberScale = (scale: number) => Math.max(1, RULER_NUMBER_MIN_PX / (11 * scale));

/** A fit that draws the ruler and its picture (true shape kept) at most [maxPx] CSS px tall. */
function fitToHeight(rulerCm: number, object: ObjModel | undefined, maxPx: number): { scale: number; maxPictureH: number } {
  const size = rulerDrawingSize(rulerCm, object, {});
  return { scale: Math.min(1.5, 800 / size.w, maxPx / size.svgH), maxPictureH: Infinity };
}

/**
 * The tallest (CSS px) a Level 3 lesson ruler with a tall true-shape picture (toy car, feather, scissors)
 * is drawn, so its answers and Next Question stay on a 1180 x 820 screen.
 */
const LEVEL3_RULER_MAX_PX = 180;

/**
 * Level 3 lessons, "Where do we start?" and Measurement Detective: a picture that would draw the ruler taller
 * than LEVEL3_RULER_MAX_PX is drawn shorter (its length unchanged) at the ruler's usual scale. Any other
 * picture gets no fit, so it draws as it always did. [withTaps]: the ruler has the start-mark taps above it.
 */
function level3TallPictureFit(rulerCm: number, object: ObjModel | undefined, withTaps = true): { scale: number; maxPictureH: number } | undefined {
  const size = rulerDrawingSize(rulerCm, object, { withTaps });
  const scale = rulerDisplayWidth(size.w) / size.w;
  if (!size.art || size.svgH * scale <= LEVEL3_RULER_MAX_PX) return undefined;
  return { scale, maxPictureH: Math.max(OBJ_H, LEVEL3_RULER_MAX_PX / scale - (size.svgH - size.objH)) };
}

/**
 * The one reusable Measurelands Ruler (Level 3–6). A handcrafted timber rule with
 * fine grain, a bevelled edge, engraved cm marks + numbers, and an elegant brass
 * zero marker. Objects rest naturally on the ruler, aligned to the 0 mark. When a
 * "Where do we start?" question is asked, small glowing tap targets float ABOVE
 * the ruler — the ruler face itself stays clean and never gets covered.
 */
export function RulerWithObject({
  rulerCm,
  object,
  showZeroHero,
  taps,
  precision,
  objectShape,
  flat,
  fit,
  plainZero,
}: {
  rulerCm: number;
  objectShape?: "pencil";
  object?: ObjModel;
  showZeroHero?: boolean;
  taps?: Taps;
  /** Level 4: draw millimetre graduations with a longer 5 mm mark. */
  precision?: boolean;
  /** Draw the object as a slim tinted bar, not its picture, so several rulers stack in little height. */
  flat?: boolean;
  /**
   * Draw at `scale` px per unit (not the usual 1.5×) with the picture at most `maxPictureH` units tall,
   * the numbers enlarged to stay readable. Rulers given the same fit and rulerCm share one scale.
   */
  fit?: { scale: number; maxPictureH: number };
  /** Engrave the 0 like the other marks, with no red marker or glow (a weekly quiz asking where to start). */
  plainZero?: boolean;
}) {
  const [uid] = useState(() => Math.random().toString(36).slice(2, 9));
  const [hover, setHover] = useState<number | "edge" | null>(null);

  const withTaps = !!taps;
  const { objTop, art, objW, objH, rulerTop, svgH, w } = rulerDrawingSize(rulerCm, object, { flat, withTaps, maxPictureH: fit?.maxPictureH });
  const tapCy = rulerTop - 20;

  const bodyX = BODY_X;

  const objX = xForCm(object?.startCm ?? 0);
  const [oc1, oc2] = object ? OBJECT_FILL[object.icon] ?? ["#B9A6D6", "#8B76B4"] : ["", ""];

  // Drawn 1.5× larger than its coordinates so objects and numbers read clearly on a tablet.
  return (
    <div className="mx-auto w-full" style={{ maxWidth: fit ? w * fit.scale : rulerDisplayWidth(w) }}>
      <svg viewBox={`0 0 ${w} ${svgH}`} width="100%" role="img" aria-label={object ? `${object.label} on a ruler` : "A ruler"}>
        <RulerDefs uid={uid} rulerCm={rulerCm} rulerTop={rulerTop}>
          {object ? (
            <linearGradient id={`obj-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={oc1} />
              <stop offset="1" stopColor={oc2} />
            </linearGradient>
          ) : null}
        </RulerDefs>

        <RulerFace uid={uid} rulerCm={rulerCm} rulerTop={rulerTop} precision={precision} zeroGlow={!plainZero && hover === 0} numberScale={fit ? fitNumberScale(fit.scale) : 1} plainZero={plainZero} />

        {/* ── Object resting on the ruler, left edge on the selected start mark ── */}
        {object ? (
          <g>
            <ObjectOnRuler uid={uid} object={object} art={art} objectShape={objectShape} x={objX} top={objTop} width={objW} height={objH} />
            {showZeroHero ? <line x1={objX} x2={objX} y1={objTop + objH} y2={rulerTop} stroke={BRASS.lo} strokeWidth={1.2} opacity={0.6} /> : null}
          </g>
        ) : null}

        {/* ── Tap targets ABOVE the clean ruler (Start-at-Zero interaction) ── */}
        {taps ? (
          <g>
            {taps.includeEdge ? (
              <g
                style={{ cursor: "pointer" }}
                onClick={() => taps.onPick("edge")}
                onMouseEnter={() => setHover("edge")}
                onMouseLeave={() => setHover(null)}
              >
                {/* the physical left END of the ruler — a common wrong start */}
                <rect
                  x={bodyX - 5}
                  y={rulerTop + 8}
                  width={13}
                  height={RULER_H - 22}
                  rx={4}
                  fill={taps.wrongValue === "edge" ? "#FCE0E0" : hover === "edge" ? GOLD : "rgba(184,134,11,0.16)"}
                  stroke={taps.wrongValue === "edge" ? "#C0564E" : hover === "edge" ? BRASS.lo : "#C7A15A"}
                  strokeWidth={hover === "edge" ? 2.2 : 1.4}
                />
                <text x={bodyX + 1.5} y={rulerTop + RULER_H / 2 + 2} textAnchor="middle" fontSize={12} fontWeight={800} fill={taps.wrongValue === "edge" ? "#C0564E" : "#8A6A2E"}>
                  ↤
                </text>
              </g>
            ) : null}
            {taps.marks.map((cm) => (
              <TapDot
                key={cm}
                cx={xForCm(cm)}
                cy={tapCy}
                label={String(cm)}
                value={cm}
                wrong={taps.wrongValue === cm}
                hovered={hover === cm}
                onHover={setHover}
                onPick={taps.onPick}
                rulerTop={rulerTop}
                uid={uid}
              />
            ))}
          </g>
        ) : null}
      </svg>
    </div>
  );
}

/* ── Level 3: line up the ruler ───────────────────────────────────────────────
 * The object lies still; the child drags the ruler under it until the red 0 meets
 * the object's end. The answers stay asleep until it is lined up. A tap (or Enter)
 * slides it into place for a child who finds dragging hard; arrow keys nudge it.
 * In a weekly quiz (`plain`) lining up is the skill being checked, so the ruler gives no help: no line,
 * no red 0, no dashed start mark, no tap that slides it home and no click onto 0. It settles on the
 * nearest half centimetre wherever it is let go, and the answers never wait for it.
 * The drag moves a ref'd transform each frame, never React state, for old iPads.
 * ───────────────────────────────────────────────────────────────────────────*/
const LINE_UP_SLACK_CM = 2.5; // room to slide either way
const LINE_UP_MIN_CM = -LINE_UP_SLACK_CM;
const TAP_PX = 8;
/** Units above and below a line-up picture: its top margin, the gap to the ruler, the ruler and its shadow. */
const LINE_UP_FRAME_H = 8 + 10 + RULER_H + 6;
/**
 * The smallest scale (CSS px per unit) a height-capped line-up ruler is drawn at, if its column allows: about
 * 33 px per cm on a 1180x820 iPad screen, where the lesson page zooms to about 0.85.
 */
const LINE_UP_MIN_SCALE = 1.33;

/**
 * The line-up drawing's scale and picture height. With no cap it is the fixed ruler's scale and the picture's
 * true shape. Under [maxHeightPx] the ruler keeps at least LINE_UP_MIN_SCALE and a tall picture is drawn
 * shorter instead (its length unchanged), so the mm marks stay far enough apart to count.
 */
function lineUpFit(rulerCm: number, trueObjH: number, maxHeightPx?: number): { scale: number; objH: number } {
  const widthScale = Math.min(1.5, 800 / (xForCm(rulerCm) + PAD));
  if (!maxHeightPx) return { scale: widthScale, objH: trueObjH };
  const scale = Math.min(widthScale, Math.max(LINE_UP_MIN_SCALE, maxHeightPx / (trueObjH + LINE_UP_FRAME_H)));
  return { scale, objH: Math.min(trueObjH, Math.max(OBJ_H, maxHeightPx / scale - LINE_UP_FRAME_H)) };
}

/** Whether a line-up ruler and its picture, at the usual scale and true shape, are taller than [maxPx] CSS px. */
function lineUpTooTall(rulerCm: number, object: ObjModel | undefined, maxPx: number): boolean {
  const art = object ? RULER_OBJECT_ART[object.label.toLowerCase()] : undefined;
  if (!object || !art) return false;
  const fit = lineUpFit(rulerCm, (object.lengthCm * CM_PX) / art.aspect);
  return (fit.objH + LINE_UP_FRAME_H) * fit.scale > maxPx;
}

export function RulerLineUp({ rulerCm, object, precision, quiet = false, plain = false, maxHeightPx, onSettle }: {
  rulerCm: number;
  object: ObjModel;
  precision?: boolean;
  /**
   * Draw the ruler and a tall picture at most this many CSS px high: the picture is drawn shorter before the
   * ruler shrinks, and the numbers grow to stay readable (the usual scale and numbers otherwise).
   */
  maxHeightPx?: number;
  /** A quiz: the ruler still has to be lined up, but no line tells the child where 0 is or which way to slide. */
  quiet?: boolean;
  /** A weekly quiz where lining up is the skill: no line, no red 0 or start mark, nothing slides or clicks it onto 0. */
  plain?: boolean;
  onSettle: (linedUp: boolean) => void;
}) {
  const [uid] = useState(() => Math.random().toString(36).slice(2, 9));
  const [offset, setOffset] = useState(() => rulerStartOffset(object.lengthCm));
  const [dragging, setDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const rulerRef = useRef<SVGGElement>(null);
  const drag = useRef<{ id: number; startX: number; from: number; live: number; moved: boolean; frame: number } | null>(null);

  const slack = LINE_UP_SLACK_CM * CM_PX;
  const art = RULER_OBJECT_ART[object.label.toLowerCase()];
  const objW = object.lengthCm * CM_PX;
  const fit = lineUpFit(rulerCm, art ? objW / art.aspect : OBJ_H, maxHeightPx);
  const objH = fit.objH;
  const objTop = 8;
  const rulerTop = objTop + objH + 10;
  const svgH = objH + LINE_UP_FRAME_H;
  const w = slack * 2 + xForCm(rulerCm) + PAD;
  // A capped ruler's numbers follow the scale it is really drawn at, which its column can narrow further.
  const [drawnScale, setDrawnScale] = useState<number | null>(null);
  useEffect(() => {
    const box = boxRef.current;
    if (!maxHeightPx || !box) return;
    const measure = () => setDrawnScale(box.clientWidth ? box.clientWidth / w : null);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [maxHeightPx, w]);
  const numberScale = maxHeightPx ? fitNumberScale(Math.min(fit.scale, drawnScale ?? fit.scale)) : 1;
  const objX = slack + xForCm(0);
  const [oc1, oc2] = OBJECT_FILL[object.icon] ?? ["#B9A6D6", "#8B76B4"];
  const linedUp = offset === 0;
  const shift = (cm: number) => `translateX(${slack + cm * CM_PX}px)`;

  const settle = (next: number) => {
    const settled = (plain ? settleQuizRuler : settleRuler)(next, LINE_UP_SLACK_CM);
    setOffset(settled);
    onSettle(settled === 0);
  };
  const unitsPerPx = () => {
    const rect = svgRef.current?.getBoundingClientRect();
    return rect && rect.width ? w / rect.width : 1;
  };

  const onPointerDown = (event: PointerEvent<SVGGElement>) => {
    if (drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, startX: event.clientX, from: offset, live: offset, moved: false, frame: 0 };
  };
  const onPointerMove = (event: PointerEvent<SVGGElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > TAP_PX) { d.moved = true; setDragging(true); }
    if (!d.moved) return;
    d.live = Math.max(-LINE_UP_SLACK_CM, Math.min(LINE_UP_SLACK_CM, d.from + (dx * unitsPerPx()) / CM_PX));
    if (!d.frame) d.frame = requestAnimationFrame(() => {
      d.frame = 0;
      if (rulerRef.current) rulerRef.current.style.transform = shift(d.live);
    });
  };
  const onPointerEnd = (event: PointerEvent<SVGGElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    cancelAnimationFrame(d.frame);
    drag.current = null;
    setDragging(false);
    // A plain tap slides the ruler home, so no child is stuck if dragging is hard. A cancelled drag goes back.
    // In a weekly quiz a tap leaves it where it is.
    if (event.type === "pointercancel" || (plain && !d.moved)) settle(d.from);
    else settle(d.moved ? d.live : 0);
  };
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    const step = event.key === "ArrowLeft" ? -0.5 : event.key === "ArrowRight" ? 0.5 : null;
    if (step !== null) { event.preventDefault(); settle(offset + step); }
    else if (!plain && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); settle(0); }
  };

  return (
    <div className="space-y-2" data-ruler-line-up={linedUp ? "lined" : String(offset)}>
      {quiet || plain ? null : (
        <div className="flex justify-center">
          <span className={`rounded-full px-4 py-1.5 text-center text-base font-black ${linedUp ? "bg-[rgba(15,118,110,0.12)] text-[#0f766e]" : "bg-[rgba(91,33,182,0.08)] text-[#5b21b6]"}`} aria-live="polite">
            {rulerLineUpHint(offset, object.label)}
          </span>
        </div>
      )}
      {/* The same scale as the fixed ruler, so the object is drawn the size it always was. */}
      <div ref={boxRef} className="mx-auto w-full" style={{ maxWidth: w * fit.scale }}>
        <svg ref={svgRef} viewBox={`0 0 ${w} ${svgH}`} width="100%" role="img" aria-label={`${object.label} above a ruler`} className="touch-none overflow-visible">
          <RulerDefs uid={uid} rulerCm={rulerCm} rulerTop={rulerTop}>
            <linearGradient id={`obj-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={oc1} />
              <stop offset="1" stopColor={oc2} />
            </linearGradient>
          </RulerDefs>
          {/* Where 0 has to go: the object's end, dashed red until the ruler meets it. */}
          {plain ? null : <line x1={objX} x2={objX} y1={objTop - 4} y2={rulerTop + 26} stroke={linedUp ? "#0f766e" : ZERO_RED} strokeWidth={2} strokeDasharray={linedUp ? undefined : "5 4"} opacity={0.75} />}
          <g
            ref={rulerRef}
            role="slider"
            tabIndex={0}
            aria-label={plain ? `Ruler. Slide it to measure the ${object.label}` : `Ruler. Slide it so 0 meets the end of the ${object.label}`}
            aria-valuemin={LINE_UP_MIN_CM}
            aria-valuemax={LINE_UP_SLACK_CM}
            aria-valuenow={offset}
            aria-valuetext={plain ? "Ruler" : quiet ? (linedUp ? "Lined up" : "Not lined up") : rulerLineUpHint(offset, object.label)}
            className="cursor-grab touch-none outline-none active:cursor-grabbing"
            style={{ transform: shift(offset), transition: dragging ? "none" : "transform 200ms ease-out" }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onKeyDown={onKeyDown}
            data-ruler-handle
          >
            <RulerFace uid={uid} rulerCm={rulerCm} rulerTop={rulerTop} precision={precision} zeroGlow={!plain && linedUp} numberScale={numberScale} plainZero={plain} />
            <rect x={BODY_X} y={rulerTop - 4} width={bodyWidth(rulerCm)} height={RULER_H} rx={8} fill="transparent" />
          </g>
          <ObjectOnRuler uid={uid} object={object} art={art} x={objX} top={objTop} width={objW} height={objH} />
        </svg>
      </div>
    </div>
  );
}

/** A small glowing tap target that floats above the ruler with a fine stem to a mark. */
function TapDot({
  cx,
  cy,
  label,
  value,
  small,
  wrong,
  hovered,
  onHover,
  onPick,
  rulerTop,
  uid,
}: {
  cx: number;
  cy: number;
  label: string;
  value: number | "edge";
  small?: boolean;
  wrong: boolean;
  hovered: boolean;
  onHover: (v: number | "edge" | null) => void;
  onPick: (v: number | "edge") => void;
  rulerTop: number;
  uid: string;
}) {
  const r = small ? 11 : 13;
  return (
    <g
      style={{ cursor: "pointer" }}
      onClick={() => onPick(value)}
      onMouseEnter={() => onHover(value)}
      onMouseLeave={() => onHover(null)}
    >
      {/* fine stem from dot down to the mark */}
      <line x1={cx} x2={cx} y1={cy + r} y2={rulerTop} stroke={BRASS.lo} strokeWidth={1} opacity={hovered ? 0.7 : 0.32} />
      {/* soft gold halo, gently pulsing */}
      <circle cx={cx} cy={cy} r={r + (hovered ? 8 : 5)} fill={GOLD} filter={`url(#soft-${uid})`} opacity={hovered ? 0.9 : 0.5}>
        <animate attributeName="opacity" values={hovered ? "0.7;1;0.7" : "0.35;0.6;0.35"} dur="1.8s" repeatCount="indefinite" />
      </circle>
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={wrong ? "#FCE0E0" : "#FFFDF7"}
        stroke={wrong ? "#C0564E" : hovered ? BRASS.lo : "#C7A15A"}
        strokeWidth={hovered ? 2.4 : 1.8}
      />
      <text x={cx} y={cy + 4} textAnchor="middle" fontSize={small ? 11 : 12} fontWeight={800} fill={wrong ? "#C0564E" : MARK}>
        {label}
      </text>
    </g>
  );
}

/* ── Gold/violet Meazurex shell (matches the other Measurelands cards) ── */
function Shell({ badge, prompt, speakText, children }: { badge: string; prompt: string; speakText?: string; children: React.ReactNode }) {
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

/* ── Teaching intro: Professor Gauge unveils the ruler ── */
function IntroScene({ task, onCorrect }: { task: RulerTask; onCorrect: () => void }) {
  const steps: Array<{ n: string; text: React.ReactNode }> = task.precision
    ? [
        { n: "1", text: <>Line your object up with the <span className="font-black text-[#C81E1E]">red 0</span> mark, just like before.</> },
        { n: "2", text: <>The tiny marks are <span className="font-black text-[#5b21b6]">millimetres</span> — <span className="font-black">10 make 1&nbsp;cm</span>. The longer one in the middle is the <span className="font-black">half</span>.</> },
        { n: "3", text: <>If the end lands on that middle mark, read it as a <span className="font-black">.5</span> — like <span className="font-black">7.5&nbsp;cm</span>.</> },
      ]
    : [
        { n: "1", text: <>Line your object up with the <span className="font-black text-[#C81E1E]">red 0</span> mark.</> },
        { n: "2", text: <>Count the centimetres along to the other end of the object.</> },
        { n: "3", text: <>The last number you reach is how many centimetres long it is.</> },
      ];
  return (
    <Shell badge={task.badgeLabel ?? "Meazurex Mission"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-4">
        <RulerWithObject rulerCm={task.rulerCm} object={task.object} showZeroHero precision={task.precision} />
      </div>
      <div className="rounded-[24px] border border-[rgba(214,184,108,0.45)] bg-[rgba(255,250,240,0.96)] p-4">
        <div className="mb-3 flex items-center gap-2">
          <span className="text-[12px] font-black uppercase tracking-[0.16em] text-[#a98b52]">{task.precision ? "Read between the marks" : "How to use your ruler"}</span>
          <span className="rounded-full bg-[rgba(200,30,30,0.1)] px-2 py-0.5 text-[11px] font-black text-[#C81E1E]">Always start at 0</span>
        </div>
        <ul className="space-y-2.5">
          {steps.map((s) => (
            <li key={s.n} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#C81E1E] text-sm font-black text-white shadow-sm">
                {s.n}
              </span>
              <span className="text-[17px] font-bold leading-snug text-[#2c1c07]">{s.text}</span>
            </li>
          ))}
        </ul>
      </div>
      <button
        type="button"
        onClick={onCorrect}
        className="mx-auto flex min-h-[60px] items-center justify-center gap-2 rounded-[24px] border-2 border-[rgba(180,120,20,0.55)] bg-[#fffaf0] px-8 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]"
      >
        Let&apos;s measure! →
      </button>
    </Shell>
  );
}

/* ── Activity A — Start at Zero: tap the mark we start measuring from ──
 * In a weekly quiz the question is the skill itself, so the card gives no help: no "Start at Zero" badge and
 * no red 0 on the ruler. Lessons and the pre-test and post-test keep both. */
function StartZeroScene({ task, onCorrect, onWrong, weeklyQuiz = false, lesson = false }: { task: RulerTask; onCorrect: () => void; onWrong: (answer?: string) => void; weeklyQuiz?: boolean; lesson?: boolean }) {
  const [wrongValue, setWrongValue] = useState<number | "edge" | null>(null);
  const level3Lesson = useLessonLevel() === MEASURELANDS_HANDS_ON_LEVEL && lesson;
  const marks = task.tickOptions ?? [0, 1, 2];
  const handle = (value: number | "edge") => {
    if (value === task.correctTick) {
      onCorrect();
    } else {
      setWrongValue(value);
      onWrong(value === "edge" ? "The end of the ruler" : `The ${value} mark`);
    }
  };
  return (
    <Shell badge={weeklyQuiz ? "Ruler Check" : task.badgeLabel ?? "Start at Zero"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-4">
        <RulerWithObject
          rulerCm={task.rulerCm}
          object={task.object}
          taps={{ marks, includeEdge: task.includeEdgeOption, wrongValue, onPick: handle }}
          plainZero={weeklyQuiz}
          fit={level3Lesson ? level3TallPictureFit(task.rulerCm, task.object) : undefined}
        />
        <p className="mt-2 text-center text-[12px] font-bold uppercase tracking-[0.14em] text-[#a98b52]">Tap where we start measuring</p>
      </div>
    </Shell>
  );
}

/* ── Level 4: line the millimetre ruler up yourself, then type the length ──
 * The Level 3 line-up, read to the millimetre. The typed length is marked against the same
 * answer the choices were; a length is right written bare or with its unit ("13.5", "13.5 cm").
 * An object that starts on a later mark ("Not at Zero") lies on a fixed ruler instead: reading
 * both ends is the skill, so there is nothing to line up.
 * In a quiz (assessmentMode) the ruler still has to be lined up, but the coaching lines are gone.
 * ───────────────────────────────────────────────────────────────────────────*/
/** Level 4 W4 L1: the curved edge with the string laid around it (dashed), before it is straightened on the ruler. */
function CurvedEdge({ shape, name }: { shape: "leaf" | "pond"; name: string }) {
  const outline = shape === "leaf"
    ? "M30 60 C 70 10, 170 10, 230 60 C 170 110, 70 110, 30 60 Z"
    : "M60 30 C 120 5, 210 20, 225 60 C 238 100, 170 112, 120 100 C 70 112, 18 92, 30 60 C 36 44, 44 36, 60 30 Z";
  return (
    <div className="mb-2 flex items-center justify-center gap-3" data-curved-edge={shape}>
      <svg viewBox="0 0 260 120" width={182} height={84} className="shrink-0" role="img" aria-label={`The ${name} with string laid around its edge`}>
        <path d={outline} fill={shape === "leaf" ? "#86c06c" : "#8fd0ea"} stroke={shape === "leaf" ? "#3f7a2c" : "#2f7ea1"} strokeWidth={2} />
        {shape === "leaf" ? <path d="M30 60 L 230 60" stroke="#3f7a2c" strokeWidth={2} /> : null}
        <path d={outline} fill="none" stroke="#EA7A3C" strokeWidth={4} strokeDasharray="10 6" strokeLinecap="round" />
      </svg>
      <p className="m-0 max-w-[220px] text-[15px] font-bold text-[#7a5d33]">The orange string went all the way around. Now it lies straight on the ruler.</p>
    </div>
  );
}

function TypedRulerScene({ task, onCorrect, onWrong, assessmentMode, fitScreen }: { task: RulerTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean; fitScreen: boolean }) {
  const fixedStart = (task.object?.startCm ?? 0) > 0;
  const [linedUp, setLinedUp] = useState(fixedStart);
  if (!rulerTypedTask(task)) return null;
  const label = task.object.label;
  const check = ([typed]: string[]) => {
    if (!linedUp) return;
    if (typedQuantityMatches(typed ?? "", task.correctAnswer, "cm")) onCorrect();
    else onWrong(typedQuantityWords(typed ?? "", "cm"));
  };
  return (
    <Shell badge={task.badgeLabel ?? "Measure the Object"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-center">
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-4">
          {task.boundary ? <CurvedEdge shape={task.boundary.shape} name={task.boundary.name} /> : null}
          {fixedStart
            ? <RulerWithObject rulerCm={task.rulerCm} object={task.object} precision={task.precision} fit={fitScreen ? fitToHeight(task.rulerCm, task.object, LEVEL4_RULER_MAX_PX) : undefined} />
            : <RulerLineUp rulerCm={task.rulerCm} object={task.object} precision={task.precision} quiet={assessmentMode} maxHeightPx={fitScreen ? LEVEL4_RULER_MAX_PX : undefined} onSettle={setLinedUp} />}
          {assessmentMode || fixedStart ? null : (
            <p className="mt-2 text-center text-[14px] font-bold text-[#7a5d33]">Drag the ruler so 0 meets the end. Then count the small mm marks past the last centimetre.</p>
          )}
        </div>
        <SlimTypedAnswer
          tone="measure"
          label={label === "scissors" ? "How long are the scissors?" : `How long is the ${label}?`}
          units={["cm"]}
          ready={linedUp}
          waitingNote="Line up 0 first. The box opens once the ruler is in place."
          onSubmit={check}
        />
      </div>
    </Shell>
  );
}

/** The tallest (CSS px) a Level 4 "How long is it?" or "Is Professor Gauge correct?" ruler and picture are drawn. */
const LEVEL4_RULER_MAX_PX = 260;

/* ── Activity B — Measure the Object: read the length in whole cm ──
 * In a weekly quiz the Level 3 line-up ruler is plain (lining up is the skill), the answers never wait
 * for it, and the reading the child picks is marked as it is: one read off a ruler not on 0 is wrong. */
function MeasureScene({ task, onCorrect, onWrong, assessmentMode, weeklyQuiz = false }: { task: RulerTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean; weeklyQuiz?: boolean }) {
  const detectiveOptions = task.detectiveOptions ?? [];
  const isDetective = detectiveOptions.length > 0;
  const level = useLessonLevel();
  const lineUp = level === MEASURELANDS_HANDS_ON_LEVEL && rulerLineUpTask(task);
  const [linedUp, setLinedUp] = useState(false);
  // Level 4 lessons and weekly quizzes (not a pre-test or post-test): a tall picture (the toy car, the leaf) is
  // drawn at most 260 px high with its ruler, so the answers and Next stay on an iPad screen.
  const fitScreen = level === MEASURELANDS_L4_HANDS_ON_LEVEL && (!assessmentMode || weeklyQuiz);
  if (level === MEASURELANDS_L4_HANDS_ON_LEVEL && rulerTypedTask(task)) return <TypedRulerScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} fitScreen={fitScreen} />;
  const asleep = lineUp && !weeklyQuiz && !linedUp;
  const level4Fit = fitScreen ? fitToHeight(task.rulerCm, task.object, LEVEL4_RULER_MAX_PX) : undefined;
  // Level 3 lessons: a tall picture on the line-up ruler is drawn shorter, as Level 4's is, so the answers
  // and Next stay on an iPad screen. A picture that already fits gets no cap and draws as it always did.
  const level3MaxPx = lineUp && !assessmentMode && lineUpTooTall(task.rulerCm, task.object, LEVEL3_RULER_MAX_PX) ? LEVEL3_RULER_MAX_PX : undefined;
  // The same in a Level 3 lesson's ruler without lining up (Measurement Detective): a tall picture is drawn shorter.
  const level3Fit = level === MEASURELANDS_HANDS_ON_LEVEL && !lineUp && !assessmentMode ? level3TallPictureFit(task.rulerCm, task.object, false) : undefined;
  return (
    <Shell badge={task.badgeLabel ?? "Measure the Object"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-4">
        {lineUp
          ? <RulerLineUp rulerCm={task.rulerCm} object={task.object} plain={weeklyQuiz} maxHeightPx={level3MaxPx} onSettle={setLinedUp} />
          : <RulerWithObject rulerCm={task.rulerCm} object={task.object} showZeroHero precision={task.precision} fit={level4Fit ?? level3Fit} />}
        {typeof task.displayedMeasurement === "number" ? (
          <div className="mt-3 rounded-[18px] border border-[rgba(192,86,78,0.28)] bg-[rgba(252,224,224,0.5)] px-4 py-2 text-center text-lg font-black text-[#7c2d12]">
            Professor Gauge wrote: {task.displayedMeasurement} cm
          </div>
        ) : null}
      </div>
      <div className={`grid gap-3 ${isDetective ? (detectiveOptions.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3") : "grid-cols-3"}`}>
        {isDetective
          ? detectiveOptions.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => (option === task.correctDetectiveAnswer ? onCorrect() : onWrong(option))}
                className="relative flex min-h-[76px] items-center justify-center rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] px-4 text-center text-lg font-black leading-tight text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <span className="absolute right-2 top-2 z-10">
                  <OptionReadAloudButton text={option} />
                </span>
                {option}
              </button>
            ))
          : null}
        {(task.options ?? []).map((value) => (
          <button
            key={value}
            type="button"
            disabled={asleep}
            onClick={() => (value === task.correctAnswer ? onCorrect() : onWrong(`${value} cm`))}
            className="relative flex min-h-[76px] items-center justify-center rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] text-2xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98] disabled:translate-y-0 disabled:opacity-45 sm:text-3xl"
          >
            <span className="absolute right-2 top-2 z-10">
              <OptionReadAloudButton text={`${value} centimetres`} />
            </span>
            {value} cm
          </button>
        ))}
      </div>
      {asleep ? <p className="text-center text-[15px] font-bold text-[#7a5d33]">The answers wake up once 0 is lined up.</p> : null}
    </Shell>
  );
}

/* ── Activity C — Which Is Longer?: compare two measured objects ── */
/** The height (CSS px) both Level 4 "Which is longer?" rulers share, so both cards fit an iPad screen. */
const COMPARE_RULERS_PX = 290;
/** The tallest a picture on those rulers is drawn (units); the objects asked are long and thin, so few reach it. */
const COMPARE_PICTURE_MAX_H = 70;
/** The height (CSS px) both Level 3 lesson rulers share ("Which is longer?", "How many centimetres longer?"). */
const LEVEL3_COMPARE_RULERS_PX = 240;
/** The Level 4 "How much longer?" bars' scale (the usual is 1.5, at most 800 px wide). */
const DIFFERENCE_RULER_FIT = { scale: 1, maxPictureH: OBJ_H };
function CompareScene({ task, onCorrect, onWrong, lesson = false }: { task: RulerTask; onCorrect: () => void; onWrong: (answer?: string) => void; lesson?: boolean }) {
  const objects = task.compareObjects ?? [];
  const differenceOptions = task.differenceOptions ?? [];
  const isDifferenceQuestion = differenceOptions.length > 0;
  const level3Lesson = useLessonLevel() === MEASURELANDS_HANDS_ON_LEVEL && lesson;
  // Level 4 "Which is longer?", and both Level 3 lesson questions, keep the real pictures on two rulers. Both
  // share one scale, as large as the usual 1.5× (at most 800 px wide) allows while the two drawings stay within
  // [maxPx] tall; the ruler numbers grow to stay readable when that scale is smaller.
  const sharedFit = (maxPx: number) => {
    const sizes = objects.map((obj) => rulerDrawingSize(task.rulerCm, obj, { maxPictureH: COMPARE_PICTURE_MAX_H }));
    const totalH = sizes.reduce((sum, size) => sum + size.svgH, 0);
    const scale = Math.min(1.5, 800 / sizes[0]!.w, maxPx / totalH);
    return { scale, maxPictureH: COMPARE_PICTURE_MAX_H };
  };
  const fit = (() => {
    if (!objects.length) return undefined;
    if (task.precision) {
      // "How much longer?" gives both lengths on slim bars; a smaller scale keeps its answers and Next on screen.
      if (isDifferenceQuestion) return DIFFERENCE_RULER_FIT;
      return sharedFit(COMPARE_RULERS_PX);
    }
    return level3Lesson ? sharedFit(LEVEL3_COMPARE_RULERS_PX) : undefined;
  })();
  const nameInCorner = !!fit && !(isDifferenceQuestion && task.precision);
  return (
    <Shell badge={task.badgeLabel ?? "Which Is Longer?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid grid-cols-1 gap-3">
        {objects.map((obj) => (
          <div
            key={obj.label}
            role={isDifferenceQuestion ? undefined : "button"}
            tabIndex={isDifferenceQuestion ? undefined : 0}
            onClick={() => {
              if (!isDifferenceQuestion) {
                if (obj.label === task.correctLabel) onCorrect();
                else onWrong(obj.label);
              }
            }}
            onKeyDown={(event) => {
              if (!isDifferenceQuestion && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault();
                if (obj.label === task.correctLabel) onCorrect();
                else onWrong(obj.label);
              }
            }}
            className={`relative rounded-[26px] border-2 border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)] text-left ${nameInCorner ? "p-2" : "p-3"} ${
              isDifferenceQuestion ? "" : "cursor-pointer transition hover:-translate-y-0.5 active:scale-[0.99]"
            }`}
          >
            {/* Beside fitted rulers the name sits in the card's corner, so the rulers keep the height. */}
            <div className={nameInCorner ? "absolute left-4 top-3 flex items-center gap-2" : "mb-1 flex items-center justify-between px-2"}>
              <span className="text-lg font-black text-[#2c1c07]">
                {obj.icon} {obj.label}
              </span>
              {/* "Which is longer?" is answered by reading the rulers, so the lengths stay hidden. */}
              {isDifferenceQuestion ? (
                <span className="rounded-full bg-[rgba(91,33,182,0.1)] px-4 py-1 text-2xl font-black text-[#5b21b6]">{obj.lengthCm} cm</span>
              ) : null}
            </div>
            {/* The Level 4 (precision) difference question gives both lengths, so slim bars keep the answer buttons on screen. */}
            <RulerWithObject
              rulerCm={task.rulerCm}
              object={obj}
              precision={task.precision}
              flat={isDifferenceQuestion && task.precision}
              fit={fit}
            />
          </div>
        ))}
      </div>
      {isDifferenceQuestion ? (
        <div className="grid grid-cols-3 gap-3">
          {differenceOptions.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => (value === task.correctDifference ? onCorrect() : onWrong(`${value} cm`))}
              className="relative flex min-h-[76px] items-center justify-center rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] text-2xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98] sm:text-3xl"
            >
              <span className="absolute right-2 top-2 z-10">
                <OptionReadAloudButton text={`${value} centimetres`} />
              </span>
              {value} cm
            </button>
          ))}
        </div>
      ) : null}
    </Shell>
  );
}

/* ── L4 W1 L2 — Which Ruler Is Correct?: the same object on several rulers ── */
/**
 * "Which ruler" draws its three rulers at this scale (the usual is 1.5), their numbers enlarged to stay
 * readable, so all three and the quiz's Next fit an iPad screen however long the rulers are.
 */
const WHICH_RULER_FIT = { scale: 0.85, maxPictureH: OBJ_H };
/** A ruler the child tapped, named as the sheet names the right one: "The ruler that reads 7.5 cm". */
const rulerWords = (claim: number) => `The ruler that reads ${claim} cm`;

function WhichRulerScene({ task, onCorrect, onWrong }: { task: RulerTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const options = task.rulerOptions ?? [];
  const [wrongId, setWrongId] = useState<string | null>(null);
  const object = task.object;
  return (
    <Shell badge={task.badgeLabel ?? "Which Ruler Is Correct?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {/* The instruction sits above the rulers, so it is on screen before the child taps one. */}
      <p className="-mt-2 text-center text-[13px] font-bold uppercase tracking-[0.14em] text-[#8a6a2e]">Tap the ruler that is measured correctly</p>
      <div className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-2">
        {options.map((opt) => {
          const picked = wrongId === opt.id;
          return (
            <div
              key={opt.id}
              role="button"
              tabIndex={0}
              onClick={() => (opt.correct ? onCorrect() : (setWrongId(opt.id), onWrong(rulerWords(opt.claim))))}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (opt.correct) {
                    onCorrect();
                  } else {
                    setWrongId(opt.id);
                    onWrong(rulerWords(opt.claim));
                  }
                }
              }}
              className={`cursor-pointer rounded-[22px] border-2 px-2.5 py-1.5 transition hover:-translate-y-0.5 active:scale-[0.99] ${
                picked ? "border-[#c0564e] bg-[rgba(252,224,224,0.6)]" : "border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)]"
              }`}
            >
              {/* The reading sits beside its ruler, large, and the object is a slim bar, so all three rulers fit on an iPad screen. */}
              <div className="flex items-center gap-3">
                <div className="flex w-28 shrink-0 flex-col items-center gap-1">
                  <span className="text-sm font-black uppercase tracking-[0.12em] text-[#a98b52]">Reads</span>
                  <span className="rounded-full bg-[rgba(91,33,182,0.1)] px-3 py-1 text-2xl font-black text-[#5b21b6]">{opt.claim} cm</span>
                </div>
                <div className="min-w-0 flex-1">
                  <RulerWithObject
                    rulerCm={task.rulerCm}
                    object={object ? { ...object, startCm: opt.startCm } : undefined}
                    precision={task.precision}
                    flat
                    fit={WHICH_RULER_FIT}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Shell>
  );
}

/* ── L4 W1 L3 — Order the Measurements: tap shortest → longest ── */
function OrderScene({ task, onCorrect, onWrong }: { task: RulerTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const objects = task.orderObjects ?? [];
  const target = [...objects].sort((a, b) => a.lengthCm - b.lengthCm).map((o) => o.label);
  const [picked, setPicked] = useState<string[]>([]);
  const [bad, setBad] = useState(false);
  // A weekly quiz takes the whole order as one answer: no tap is marked, the last tap records it.
  const quiz = useQuizPicks();

  const handle = (label: string) => {
    if (picked.includes(label)) return;
    const next = [...picked, label];
    if (quiz) {
      setPicked(next);
      if (next.length === objects.length) {
        if (next.every((value, index) => value === target[index])) onCorrect();
        else onWrong(next.join(", "));
      }
      return;
    }
    const idx = next.length - 1;
    if (target[idx] !== label) {
      setBad(true);
      onWrong(orderSoFarWords(next));
      setTimeout(() => { setPicked([]); setBad(false); }, 700);
      return;
    }
    setPicked(next);
    if (next.length === objects.length) onCorrect();
  };

  return (
    <Shell badge={task.badgeLabel ?? "Order the Measurements"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="flex items-center justify-between px-1 text-[12px] font-black uppercase tracking-[0.14em] text-[#a98b52]">
        <span>◄ Shortest</span>
        <span>Longest ►</span>
      </div>
      <div className="grid grid-cols-1 gap-2.5">
        {objects.map((obj) => {
          const order = picked.indexOf(obj.label);
          const done = order >= 0;
          return (
            <button
              key={obj.label}
              type="button"
              onClick={() => handle(obj.label)}
              className={`relative flex items-center justify-between rounded-[22px] border-2 px-4 py-3 text-left transition active:scale-[0.99] ${
                done
                  ? "border-[#5b21b6] bg-[rgba(91,33,182,0.08)]"
                  : bad
                  ? "border-[#c0564e] bg-[rgba(252,224,224,0.4)]"
                  : "border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)] hover:-translate-y-0.5"
              }`}
            >
              <span className="flex items-center gap-2 text-xl font-black text-[#2c1c07]">
                <span className="text-2xl">{obj.icon}</span> {obj.label}
              </span>
              <span className="flex items-center gap-2">
                <span className="rounded-full bg-[rgba(91,33,182,0.1)] px-3 py-0.5 text-base font-black text-[#5b21b6]">{obj.lengthCm} cm</span>
                {done ? (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#5b21b6] text-sm font-black text-white">{order + 1}</span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-center text-[12px] font-bold uppercase tracking-[0.14em] text-[#a98b52]">Use the measurements — tap from shortest to longest</p>
      {quiz ? <OrderUndo count={picked.length} locked={picked.length >= objects.length} onUndo={() => setPicked(picked.slice(0, -1))} /> : null}
    </Shell>
  );
}

/* ── L4 W1 L3 — Measurement Detective: tap the reading that is wrong ── */
/**
 * Measurement Detective (Level 4 only) draws its three rulers at this scale (the usual is 1.5), the objects as
 * slim bars and the numbers enlarged to stay readable, so all three rulers and Next fit an iPad screen.
 */
const SPOT_WRONG_FIT = { scale: 0.9, maxPictureH: OBJ_H };
function SpotWrongScene({ task, onCorrect, onWrong }: { task: RulerTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const objects = task.claimObjects ?? [];
  const [wrongPick, setWrongPick] = useState<string | null>(null);
  return (
    <Shell badge={task.badgeLabel ?? "Measurement Detective"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid grid-cols-1 gap-2.5">
        {objects.map((obj) => {
          const picked = wrongPick === obj.label;
          return (
            <div
              key={obj.label}
              role="button"
              tabIndex={0}
              onClick={() => (obj.isWrong ? onCorrect() : (setWrongPick(obj.label), onWrong(`The ${obj.label}`)))}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (obj.isWrong) {
                    onCorrect();
                  } else {
                    setWrongPick(obj.label);
                    onWrong(`The ${obj.label}`);
                  }
                }
              }}
              className={`cursor-pointer rounded-[22px] border-2 px-2.5 py-1.5 transition hover:-translate-y-0.5 active:scale-[0.99] ${
                picked ? "border-[#c0564e] bg-[rgba(252,224,224,0.6)]" : "border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)]"
              }`}
            >
              {/* The name and Gauge's reading sit beside a slim bar on its ruler. */}
              <div className="flex items-center gap-3">
                <div className="flex w-32 shrink-0 flex-col items-center gap-1 text-center">
                  <span className="text-lg font-black leading-tight text-[#2c1c07]">{obj.icon} {obj.label}</span>
                  <span className="rounded-full bg-[rgba(200,30,30,0.1)] px-3 py-0.5 text-sm font-black text-[#7c2d12]">Gauge: {obj.claim} cm</span>
                </div>
                <div className="min-w-0 flex-1">
                  <RulerWithObject rulerCm={task.rulerCm} object={{ label: obj.label, icon: obj.icon, lengthCm: obj.lengthCm }} precision={task.precision} flat fit={SPOT_WRONG_FIT} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-center text-[12px] font-bold uppercase tracking-[0.14em] text-[#a98b52]">Tap the measurement that doesn&apos;t match its ruler</p>
    </Shell>
  );
}

export function MeasurelandsRulerCard({ task, onCorrect, onWrong, assessmentMode = false, weeklyQuiz = false }: { task: RulerTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode?: boolean; weeklyQuiz?: boolean }) {
  if (task.scene === "intro") return <IntroScene task={task} onCorrect={onCorrect} />;
  if (task.scene === "startZero") return <StartZeroScene task={task} onCorrect={onCorrect} onWrong={onWrong} weeklyQuiz={assessmentMode && weeklyQuiz} lesson={!assessmentMode} />;
  if (task.scene === "compare") return <CompareScene task={task} onCorrect={onCorrect} onWrong={onWrong} lesson={!assessmentMode} />;
  if (task.scene === "whichRuler") return <WhichRulerScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "order") return <OrderScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "spotWrong") return <SpotWrongScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  return <MeasureScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} weeklyQuiz={assessmentMode && weeklyQuiz} />;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Measurelands METRE STICK (Week 2 "Metre Mountain") — an extension of the ruler
 * visual language (same timber, brass, engraved marks), NOT a second system.
 * A metre stick with brass end caps; in full mode it shows 0–100 with "1 metre".
 * ═══════════════════════════════════════════════════════════════════════════ */
type UnitTask = Extract<PracticeTask, { kind: "unitChoice" }>;

function MetreStick({ full }: { full?: boolean }) {
  const [uid] = useState(() => Math.random().toString(36).slice(2, 9));
  const W = 600;
  const capW = 15;
  const bodyX = capW + 4;
  const bodyR = W - capW - 4;
  const bodyW = bodyR - bodyX;
  const topY = full ? 30 : 16;
  const bodyH = 34;
  const H = topY + bodyH + (full ? 26 : 12);

  const marks = [];
  if (full) {
    for (let i = 0; i <= 10; i += 1) {
      const x = bodyX + (i / 10) * bodyW;
      const isZero = i === 0;
      const major = i % 5 === 0;
      marks.push(
        <g key={i}>
          <line x1={x} x2={x} y1={topY + 1} y2={topY + (major ? 18 : 11)} stroke={isZero ? ZERO_RED : MARK} strokeWidth={major ? 1.8 : 1.1} strokeLinecap="round" />
          <text x={x} y={topY + bodyH + 14} textAnchor="middle" fontSize={11} fontWeight={isZero ? 900 : major ? 800 : 600} fill={isZero ? ZERO_RED : MARK}>
            {i * 10}
          </text>
        </g>,
      );
    }
  }

  return (
    <div className="mx-auto w-full" style={{ maxWidth: full ? 560 : 420 }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="A one metre stick">
        <defs>
          <linearGradient id={`ms-timber-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={TIMBER.top} />
            <stop offset="0.45" stopColor={TIMBER.mid} />
            <stop offset="1" stopColor={TIMBER.bot} />
          </linearGradient>
          <linearGradient id={`ms-brass-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={BRASS.hi} />
            <stop offset="0.5" stopColor={BRASS.mid} />
            <stop offset="1" stopColor={BRASS.lo} />
          </linearGradient>
        </defs>
        {/* timber body */}
        <rect x={bodyX} y={topY} width={bodyW} height={bodyH} fill={`url(#ms-timber-${uid})`} stroke={TIMBER.edge} strokeWidth={1.2} rx={3} />
        <rect x={bodyX + 1.5} y={topY + 1.5} width={bodyW - 3} height={3} rx={2} fill="#FFFFFF" opacity={0.32} />
        {/* brass end caps */}
        <rect x={4} y={topY - 3} width={capW} height={bodyH + 6} rx={4} fill={`url(#ms-brass-${uid})`} stroke={BRASS.lo} strokeWidth={0.6} />
        <rect x={W - capW - 4} y={topY - 3} width={capW} height={bodyH + 6} rx={4} fill={`url(#ms-brass-${uid})`} stroke={BRASS.lo} strokeWidth={0.6} />
        {marks}
        {/* centre plaque */}
        <g>
          <rect x={W / 2 - 52} y={full ? 4 : topY + 9} width={104} height={full ? 20 : 16} rx={8} fill={`url(#ms-brass-${uid})`} stroke={BRASS.lo} strokeWidth={0.6} />
          <text x={W / 2} y={full ? 18 : topY + 20} textAnchor="middle" fontSize={full ? 13 : 11} fontWeight={900} fill="#4A3208">
            1 metre
          </text>
        </g>
      </svg>
    </div>
  );
}

/* The big familiar object being judged. */
function ObjectHero({ object }: { object: { label: string; icon: string } }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] px-6 py-5">
      <div className="flex h-[124px] w-[124px] items-center justify-center rounded-full bg-[rgba(214,184,108,0.16)] ring-1 ring-[rgba(214,184,108,0.45)] shadow-[inset_0_2px_10px_rgba(180,120,20,0.08)]">
        <MeasurelandsObjectArt name={object.label} emoji={object.icon} size={88} />
      </div>
      <span className="rounded-full bg-[rgba(91,33,182,0.08)] px-4 py-1.5 text-xl font-black text-[#2c1c07]">{object.label}</span>
    </div>
  );
}

function toolGlyph(option: string) {
  // Test cm first — "Centimetres" also contains the substring "metre".
  if (/centi|\bcm\b|ruler/i.test(option)) return "📏";
  if (/metre|\bm\b/i.test(option)) return "📐";
  return null;
}

function UnitChoices({
  options,
  correct,
  cols,
  withTool,
  onCorrect,
  onWrong,
}: {
  options: string[];
  correct?: string;
  cols: string;
  withTool?: boolean;
  onCorrect: () => void;
  onWrong: (answer?: string) => void;
}) {
  return (
    <div className={`grid gap-3 ${cols}`}>
      {options.map((option) => {
        const glyph = withTool ? toolGlyph(option) : null;
        return (
          <button
            key={option}
            type="button"
            onClick={() => (option === correct ? onCorrect() : onWrong(option))}
            className="relative flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] px-4 text-center text-lg font-black leading-tight text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <span className="absolute right-2 top-2 z-10">
              <OptionReadAloudButton text={option} />
            </span>
            {glyph ? <span className="text-3xl leading-none" aria-hidden>{glyph}</span> : null}
            <span>{option}</span>
          </button>
        );
      })}
    </div>
  );
}

function MetreIntroScene({ task, onCorrect }: { task: UnitTask; onCorrect: () => void }) {
  return (
    <Shell badge={task.badgeLabel ?? "Meazurex Mission"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-4">
        <MetreStick full />
        <p className="mt-2 text-center text-lg font-black text-[#2c1c07]">
          100 centimetres <span className="text-[#a98b52]">=</span> <span className="text-[#C81E1E]">1 metre</span>
        </p>
      </div>
      <div className="rounded-[24px] border border-[rgba(214,184,108,0.45)] bg-[rgba(255,250,240,0.96)] p-4">
        <div className="mb-2 text-[12px] font-black uppercase tracking-[0.16em] text-[#a98b52]">Which unit do I use?</div>
        <ul className="space-y-2.5">
          <li className="flex items-start gap-3">
            <span className="text-2xl leading-none" aria-hidden>📏</span>
            <span className="text-[17px] font-bold leading-snug text-[#2c1c07]">Use <b>centimetres</b> for shorter things — a pencil, a book.</span>
          </li>
          <li className="flex items-start gap-3">
            <span className="text-2xl leading-none" aria-hidden>📐</span>
            <span className="text-[17px] font-bold leading-snug text-[#2c1c07]">Use <b>metres</b> for longer things — a door, a whiteboard.</span>
          </li>
        </ul>
      </div>
      <button
        type="button"
        onClick={onCorrect}
        className="mx-auto flex min-h-[60px] items-center justify-center gap-2 rounded-[24px] border-2 border-[rgba(180,120,20,0.55)] bg-[#fffaf0] px-8 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]"
      >
        Let&apos;s choose! →
      </button>
    </Shell>
  );
}

/* ── W2 L2 Activity B — Sort objects into the cm / m bins (tap-to-sort) ── */
function UnitSortScene({ task, onCorrect, onWrong }: { task: UnitTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const items = task.items ?? [];
  const dragSort = useLessonLevel() === MEASURELANDS_HANDS_ON_LEVEL;
  const [placed, setPlaced] = useState<Record<string, "cm" | "m">>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const unplaced = items.filter((it) => !(it.label in placed));
  if (dragSort) return (
    <Shell badge={task.badgeLabel ?? "Sort the Objects"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <UnitSortHoops items={items} trayLabel="Objects" onCorrect={onCorrect} onWrong={onWrong}
        bins={[{ unit: "cm", title: "Centimetres", glyph: "📏", color: "#7c3aed" }, { unit: "m", title: "Metres", glyph: "📐", color: "#0f766e" }]} />
    </Shell>
  );

  const pickBin = (bin: "cm" | "m") => {
    if (!selected) return;
    const item = items.find((i) => i.label === selected);
    if (!item) return;
    if (item.unit === bin) {
      const next = { ...placed, [selected]: bin };
      setPlaced(next);
      setSelected(null);
      setWrong(null);
      if (Object.keys(next).length === items.length) onCorrect();
    } else {
      setWrong(selected);
      setSelected(null);
      onWrong(`${selected} in ${bin === "cm" ? "centimetres" : "metres"}`);
      window.setTimeout(() => setWrong(null), 600);
    }
  };

  const renderBin = ({ bin, glyph, title }: { bin: "cm" | "m"; glyph: string; title: string }) => {
    const chips = items.filter((it) => placed[it.label] === bin);
    return (
      <button
        type="button"
        onClick={() => pickBin(bin)}
        className={`flex min-h-[150px] flex-col gap-2 rounded-[24px] border-2 p-3 text-left transition ${
          selected ? "border-[#b4781e] bg-[rgba(214,184,108,0.14)]" : "border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)]"
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="text-2xl" aria-hidden>{glyph}</span>
          <span className="text-sm font-black uppercase tracking-[0.12em] text-[#5b21b6]">{title}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {chips.map((it) => (
            <span key={it.label} className="flex items-center gap-1 rounded-full border border-[rgba(15,118,110,0.4)] bg-[rgba(15,118,110,0.12)] px-3 py-1 text-sm font-black text-[#0f766e]">
              <span aria-hidden>{it.icon}</span> {it.label}
            </span>
          ))}
        </div>
      </button>
    );
  };

  return (
    <Shell badge={task.badgeLabel ?? "Sort the Objects"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid grid-cols-2 gap-3">
        {renderBin({ bin: "cm", glyph: "📏", title: "Centimetres" })}
        {renderBin({ bin: "m", glyph: "📐", title: "Metres" })}
      </div>
      <div className="rounded-[22px] border border-[rgba(214,184,108,0.45)] bg-[rgba(255,250,240,0.96)] p-3">
        <p className="mb-2 text-center text-[12px] font-bold uppercase tracking-[0.14em] text-[#a98b52]">
          {unplaced.length ? "Tap an object, then tap its bin" : "All sorted!"}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {unplaced.map((it) => (
            <button
              key={it.label}
              type="button"
              onClick={() => setSelected((cur) => (cur === it.label ? null : it.label))}
              className={`flex items-center gap-1.5 rounded-full border-2 px-4 py-2 text-base font-black text-[#2c1c07] transition ${
                wrong === it.label
                  ? "border-[#C0564E] bg-[#FCE0E0]"
                  : selected === it.label
                    ? "-translate-y-0.5 border-[#b4781e] bg-[rgba(214,184,108,0.3)] shadow"
                    : "border-[rgba(214,184,108,0.6)] bg-[#fffaf0]"
              }`}
            >
              <span className="text-xl" aria-hidden>{it.icon}</span> {it.label}
            </button>
          ))}
        </div>
      </div>
    </Shell>
  );
}

/* ── W2 L2 Activity C — Spot Professor Gauge's wrong unit ── */
function SpotMistakeScene({ task, onCorrect, onWrong }: { task: UnitTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  return (
    <Shell badge={task.badgeLabel ?? "Professor Gauge's Mistake"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {task.object ? <ObjectHero object={task.object} /> : null}
      <div className="flex items-start gap-3 rounded-[24px] border-2 border-[rgba(214,184,108,0.58)] bg-[#fffaf0] px-5 py-4 shadow-sm">
        <span className="text-3xl leading-none" aria-hidden>🧑‍🏫</span>
        <p className="text-xl font-black italic leading-snug text-[#2c1c07]">&ldquo;{task.statement}&rdquo;</p>
      </div>
      <UnitChoices
        options={task.options ?? []}
        correct={task.correctOption}
        cols="grid-cols-1 sm:grid-cols-2"
        onCorrect={onCorrect}
        onWrong={onWrong}
      />
    </Shell>
  );
}

export function MeasurelandsMetreCard({ task, onCorrect, onWrong }: { task: UnitTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  if (task.scene === "intro") return <MetreIntroScene task={task} onCorrect={onCorrect} />;
  if (task.scene === "sort") return <UnitSortScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "spotMistake") return <SpotMistakeScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  const options = task.options ?? [];
  const withGlyph = task.scene === "whichTool" || task.scene === "whichUnit";
  const showReference = task.scene === "aboutMetre" || task.scene === "compareMetre";
  const cols = task.scene === "compareMetre" || task.scene === "bestEstimate" ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2";
  return (
    <Shell badge={task.badgeLabel ?? "Metre Mountain"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {task.object ? <ObjectHero object={task.object} /> : null}
      {showReference ? (
        <div className="rounded-[22px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] px-4 py-3">
          <MetreStick />
          <p className="mt-1 text-center text-[12px] font-bold uppercase tracking-[0.14em] text-[#a98b52]">One metre to compare against</p>
        </div>
      ) : null}
      <UnitChoices options={options} correct={task.correctOption} cols={cols} withTool={withGlyph} onCorrect={onCorrect} onWrong={onWrong} />
    </Shell>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
 * W2 L3 "Estimate then Measure" — the full cycle. Estimation is rewarded by
 * CLOSENESS, not right/wrong: reuses the ruler / metre stick for the reveal.
 * ═══════════════════════════════════════════════════════════════════════════ */
type EstimateTask = Extract<PracticeTask, { kind: "estimateMeasure" }>;

function estimateMedal(diff: number, unit: "cm" | "m") {
  if (diff === 0) return { emoji: "🎯", title: "Exact!", sub: "Spot on — you nailed it!" };
  if (diff === 1) return { emoji: "👏", title: "Very close!", sub: `Only 1 ${unit} away!` };
  if (diff <= (unit === "cm" ? 3 : 2)) return { emoji: "👍", title: "Close!", sub: `Just ${diff} ${unit} away.` };
  return { emoji: "🙂", title: "Good estimate!", sub: `${diff} ${unit} away — picture it next time.` };
}

function EstimateIntroScene({ task, onCorrect }: { task: EstimateTask; onCorrect: () => void }) {
  const steps = [
    { icon: "🧐", text: "Look at the object." },
    { icon: "💭", text: "Estimate — a sensible guess, not a random one." },
    { icon: "📏", text: "Measure with the ruler or metre stick." },
    { icon: "✅", text: "Compare — how close were you?" },
  ];
  return (
    <Shell badge={task.badgeLabel ?? "Meazurex Mission"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[24px] border border-[rgba(214,184,108,0.45)] bg-[rgba(255,250,240,0.96)] p-4">
        <div className="mb-2 text-[12px] font-black uppercase tracking-[0.16em] text-[#a98b52]">Estimate first, measure second</div>
        <ul className="space-y-2.5">
          {steps.map((s, i) => (
            <li key={i} className="flex items-center gap-3">
              <span className="text-2xl leading-none" aria-hidden>{s.icon}</span>
              <span className="text-[17px] font-bold leading-snug text-[#2c1c07]">{s.text}</span>
            </li>
          ))}
        </ul>
      </div>
      <button
        type="button"
        onClick={onCorrect}
        className="mx-auto flex min-h-[60px] items-center justify-center gap-2 rounded-[24px] border-2 border-[rgba(180,120,20,0.55)] bg-[#fffaf0] px-8 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]"
      >
        Start estimating! →
      </button>
    </Shell>
  );
}

function EstimateFlowScene({ task, onCorrect, onWrong }: { task: EstimateTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const unit = task.unit ?? "cm";
  const object = task.object ?? { label: "object", icon: "📦", length: 10 };
  const unitWord = unit === "cm" ? "Centimetres" : "Metres";
  const [phase, setPhase] = useState<"unit" | "estimate" | "reveal">(task.chooseUnitFirst ? "unit" : "estimate");
  const [estimate, setEstimate] = useState<number | null>(null);
  const lineUp = useLessonLevel() === MEASURELANDS_HANDS_ON_LEVEL && estimateLineUpTask(task);
  const [linedUp, setLinedUp] = useState(false);

  const diff = estimate === null ? 0 : Math.abs(estimate - object.length);
  const medal = estimateMedal(diff, unit);

  return (
    <Shell badge={task.badgeLabel ?? "Estimate then Measure"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <ObjectHero object={{ label: object.label, icon: object.icon }} />

      {phase === "unit" ? (
        <>
          <p className="text-center text-base font-black text-[#5b21b6]">Step 1 — which unit would you use?</p>
          <UnitChoices
            options={["Centimetres", "Metres"]}
            correct={unitWord}
            cols="grid-cols-2"
            withTool
            onCorrect={() => setPhase("estimate")}
            onWrong={onWrong}
          />
        </>
      ) : null}

      {phase === "estimate" ? (
        <>
          <p className="text-center text-base font-black text-[#5b21b6]">How long do you think it is?</p>
          <div className="grid grid-cols-3 gap-3">
            {(task.estimateOptions ?? []).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setEstimate(value);
                  setPhase("reveal");
                }}
                className="flex min-h-[76px] items-center justify-center rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] text-2xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98] sm:text-3xl"
              >
                {value} {unit}
              </button>
            ))}
          </div>
        </>
      ) : null}

      {phase === "reveal" ? (
        <>
          <div className="rounded-[24px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-4">
            {lineUp ? (
              <RulerLineUp rulerCm={Math.min(20, object.length + 3)} object={{ label: object.label, icon: object.icon, lengthCm: object.length }} onSettle={setLinedUp} />
            ) : unit === "cm" ? (
              <RulerWithObject rulerCm={Math.min(20, object.length + 3)} object={{ label: object.label, icon: object.icon, lengthCm: object.length }} showZeroHero />
            ) : (
              <MetreStick full />
            )}
          </div>
          {lineUp && !linedUp ? <p className="text-center text-base font-black text-[#5b21b6]">Line the ruler up to see how close you were.</p> : <>
            <div className="flex flex-col items-center gap-1 rounded-[24px] border-2 border-[rgba(15,118,110,0.35)] bg-[rgba(15,118,110,0.08)] px-5 py-4 text-center">
              <div className="text-4xl leading-none" aria-hidden>{medal.emoji}</div>
              <div className="text-xl font-black text-[#0f766e]">{medal.title}</div>
              <div className="text-base font-bold text-[#2c1c07]">
                You guessed <b>{estimate} {unit}</b> — it&apos;s actually <b>{object.length} {unit}</b>. {medal.sub}
              </div>
            </div>
            <button
              type="button"
              onClick={onCorrect}
              className="mx-auto flex min-h-[56px] items-center justify-center gap-2 rounded-[24px] border-2 border-[rgba(180,120,20,0.55)] bg-[#fffaf0] px-8 text-lg font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]"
            >
              Next →
            </button>
          </>}
        </>
      ) : null}
    </Shell>
  );
}

export function MeasurelandsEstimateCard({ task, onCorrect, onWrong }: { task: EstimateTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  if (task.scene === "intro") return <EstimateIntroScene task={task} onCorrect={onCorrect} />;
  return <EstimateFlowScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
}
