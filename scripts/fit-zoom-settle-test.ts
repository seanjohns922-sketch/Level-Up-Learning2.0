// FitToScreen settles (31 Dec 2026). Some screens reflow with the zoom: a row wraps at full size and
// fits on one line zoomed out, so the old grow-back rule flipped the zoom several times a second on
// 20 Ground/Level 1 weekly quizzes. This replays those screens' two heights through lib/fit-zoom and
// checks the zoom stops moving within 2 s, and that screens which never looped reach the same zoom
// as before.
import assert from "node:assert/strict";
import { fitZoomFor, FIT_GROW_STEP, INITIAL_FIT_ZOOM, nextFitZoom, type FitZoomState } from "@/lib/fit-zoom";

const FRAME_MS = 16;
const TWO_SECONDS = 2000;

/** A screen whose unzoomed height depends on the zoom it is laid out at. */
type Layout = { available: number; natural: (zoom: number) => number };

/** The rule before 31 Dec, for comparison on screens that never looped. */
function oldRule(previous: number, next: number) {
  return next < previous || next - previous >= FIT_GROW_STEP || (next === 1 && previous !== 1) ? next : previous;
}

/** Measure once a frame, as the ResizeObserver does after each zoom change, for `ms`. */
function run(layout: Layout, ms: number, start: FitZoomState = INITIAL_FIT_ZOOM) {
  let state = start;
  const zooms: number[] = [];
  for (let now = 0; now <= ms; now += FRAME_MS) {
    const natural = layout.natural(state.zoom);
    state = nextFitZoom(state, { fit: fitZoomFor(layout.available, natural), natural, current: state.zoom, now });
    zooms.push(state.zoom);
  }
  return { state, zooms };
}

function runOld(layout: Layout, frames: number) {
  let zoom = 1;
  for (let index = 0; index < frames; index += 1) zoom = oldRule(zoom, fitZoomFor(layout.available, layout.natural(zoom)));
  return zoom;
}

/** A screen that is `tall` px when laid out at `wrapsAbove` or more, and `short` px below it. */
function wrapping(available: number, tall: number, short: number, wrapsAbove: number): Layout {
  return { available, natural: (zoom) => (zoom >= wrapsAbove ? tall : short) };
}

// The two zooms each looping quiz flipped between, from the 31 Dec check (summary.json).
const LOOPING: Record<string, [number, number]> = {
  "g-number-quiz-w01": [0.949925, 1],
  "g-number-quiz-w01 (2)": [0.998309, 1],
  "g-number-quiz-w02": [0.949925, 1],
  "g-number-quiz-w05": [0.963941, 1],
  "g-number-quiz-w08": [0.963941, 1],
  "g-number-quiz-w09": [0.954552, 1],
  "g-number-quiz-w11": [0.966317, 1],
  "g-measurement-quiz-w01": [0.951384, 1],
  "g-measurement-quiz-w06": [0.99382, 1],
  "g-measurement-quiz-w07": [0.995319, 1],
  "l1-number-quiz-w01": [0.955024, 1],
  "l1-number-quiz-w01 (2)": [0.991248, 1],
  "l1-number-quiz-w02": [0.955024, 1],
  "l1-number-quiz-w04": [0.955024, 1],
  "l1-number-quiz-w08": [0.955024, 1],
  "l1-number-quiz-w09": [0.839755, 0.872422],
  "l1-number-quiz-w10": [0.955024, 1],
  "l1-number-quiz-w11": [0.955024, 1],
  "l1-measurement-quiz-w01": [0.951384, 1],
  "l1-measurement-quiz-w02": [0.951384, 1],
  "l1-measurement-quiz-w03": [0.951384, 1],
  "l1-measurement-quiz-w07": [0.995319, 1],
};

for (const [quiz, [low, high]] of Object.entries(LOOPING)) {
  // Rebuild a layout that loops between these zooms: too tall to fit at `high`, short enough to grow at `low`.
  const available = 700;
  const tall = available / low;
  const short = high === 1 ? available * 0.98 : available / (high + 0.0001);
  const layout = wrapping(available, tall, short, (low + high) / 2);
  // The old rule really did loop on it.
  const old = new Set<number>();
  let zoom = 1;
  for (let index = 0; index < 40; index += 1) {
    zoom = oldRule(zoom, fitZoomFor(available, layout.natural(zoom)));
    if (index >= 20) old.add(zoom);
  }
  assert.ok(old.size > 1, `${quiz}: the replay should loop under the old rule`);
  // Now the zoom settles, and a zoom sampled several times over the next 2 s does not change.
  const { state } = run(layout, TWO_SECONDS);
  const after = run(layout, TWO_SECONDS, state).zooms.filter((_, index) => index % 12 === 0);
  assert.equal(new Set(after).size, 1, `${quiz}: zoom kept moving: ${[...new Set(after)].join(", ")}`);
  assert.ok(Math.abs(after[0]! - low) < 1e-9, `${quiz}: settles on the zoom that fits (${low}), got ${after[0]}`);
  // It settled within the first 2 s too.
  const first = run(layout, TWO_SECONDS).zooms;
  assert.equal(new Set(first.slice(Math.floor(first.length / 2))).size, 1, `${quiz}: took longer than 1 s to settle`);
}

// Screens that never looped reach the same zoom as before.
const STEADY: Record<string, Layout> = {
  "fits at full size": { available: 800, natural: () => 640 },
  "a little too tall": { available: 700, natural: () => 760 },
  "much too tall (floor at 0.75)": { available: 500, natural: () => 900 },
  "wraps only well below its fit": wrapping(700, 820, 700, 0.8),
  "taller when zoomed out (never grows back)": { available: 700, natural: (zoom) => (zoom < 0.9 ? 800 : 760) },
  "barely too tall": { available: 700, natural: () => 701 },
};
for (const [name, layout] of Object.entries(STEADY)) {
  const { zooms } = run(layout, TWO_SECONDS);
  const expected = runOld(layout, zooms.length);
  assert.equal(zooms.at(-1), expected, `${name}: steady zoom changed from ${expected} to ${zooms.at(-1)}`);
  assert.equal(new Set(zooms.slice(-60)).size, 1, `${name}: not steady`);
}

// Settling is not for ever: when the content changes, the zoom fits the new content.
{
  const looping = wrapping(700, 700 / 0.95, 690, 0.975);
  const settled = run(looping, TWO_SECONDS).state;
  assert.equal(settled.zoom, 0.95);
  const shorter = run({ available: 700, natural: () => 600 }, TWO_SECONDS, settled);
  assert.equal(shorter.state.zoom, 1, "a shorter next question grows back to full size");
  const taller = run({ available: 700, natural: () => 800 }, TWO_SECONDS, settled);
  assert.equal(taller.state.zoom, 0.875, "a taller next question shrinks to fit");
}

// A single grow-and-shrink (a question loading in) does not settle early.
{
  let state: FitZoomState = { ...INITIAL_FIT_ZOOM, zoom: 0.9 };
  state = nextFitZoom(state, { fit: 1, natural: 600, current: 0.9, now: 0 });
  state = nextFitZoom(state, { fit: 0.9, natural: 700 / 0.9, current: 1, now: 100 });
  assert.equal(state.ceiling, null, "one bounce is not a loop");
  state = nextFitZoom(state, { fit: 1, natural: 600, current: 0.9, now: 5000 });
  assert.equal(state.zoom, 1, "a later, real change still grows back");
}

// holdSmallest (Level 2 Number lessons) starts at the smallest zoom and never grows back.
{
  let state: FitZoomState = { ...INITIAL_FIT_ZOOM, zoom: 0.75 };
  for (let now = 0; now < TWO_SECONDS; now += FRAME_MS) state = nextFitZoom(state, { fit: 1, natural: 500, current: state.zoom, now, holdSmallest: true });
  assert.equal(state.zoom, 0.75, "holdSmallest keeps the smallest zoom");
}

console.log(`fit-zoom settle: ${Object.keys(LOOPING).length} looping quiz screens settle within 2 s; ${Object.keys(STEADY).length} steady screens unchanged.`);
