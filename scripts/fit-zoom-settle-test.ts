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

/** Zoom writes (changes) in a run, as a MutationObserver on style.zoom would count them. */
function changes(zooms: number[]) {
  return zooms.filter((zoom, index) => index > 0 && zoom !== zooms[index - 1]).length;
}

/** A screen whose fit depends on the zoom it was laid out at: `fitAt(zoom)` (the browser's own reflow). */
function reflowing(available: number, fitAt: (zoom: number) => number): Layout {
  return { available, natural: (zoom) => available / fitAt(zoom) };
}

// Level 5 Defend the Verdict, die step 3 on a close chart (1 Jan 2027): the shrink comes in two steps,
// 0.8688 -> 0.8410 -> 0.8405, then the page fits at 0.8688 again. The checker logged 309 zoom writes in
// 9.5 s under the 31 Dec rule, because the second, tiny shrink reset the bounce count.
const VERDICT_FITS = [0.8688, 0.841, 0.8405] as const;
{
  const verdict = reflowing(700, (zoom) => (zoom >= 0.855 ? VERDICT_FITS[1] : zoom >= 0.84075 ? VERDICT_FITS[2] : VERDICT_FITS[0]));
  const { zooms } = run(verdict, 1000);
  const after = run(verdict, 8000, run(verdict, 1000).state).zooms;
  assert.equal(new Set(after).size, 1, `Defend the Verdict: zoom kept moving over 8 s: ${[...new Set(after)].join(", ")}`);
  assert.ok(after[0]! <= VERDICT_FITS[2] + 1e-9, `Defend the Verdict: settles on the smaller zoom, got ${after[0]}`);
  assert.ok(changes(zooms) <= 12, `Defend the Verdict: ${changes(zooms)} zoom writes in the first second`);
  // The same three fits fed straight in, as the checker replayed them: the count reaches a settle.
  let state: FitZoomState = INITIAL_FIT_ZOOM;
  let settled = false;
  for (let index = 0; index < 30; index += 1) {
    const fit = VERDICT_FITS[index % 3]!;
    state = nextFitZoom(state, { fit, natural: 700 / fit, current: state.zoom, now: index * 33 });
    settled ||= state.ceiling !== null;
  }
  assert.ok(settled, "Defend the Verdict: [0.8688, 0.8410, 0.8405] repeated never settles");
}

/** A small seeded random number generator, so a failure can be replayed. */
function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fuzz: a screen whose fit cycles through 2 or 3 zooms (each layout's fit is the next zoom's) always
// settles within 1 s, stays put, and the zoom it stays on fits its own layout.
const FUZZ_SEED = Number(process.env.FIT_ZOOM_SEED ?? 20270101);
const FUZZ_CASES = 3000;
{
  const random = seeded(FUZZ_SEED);
  for (let index = 0; index < FUZZ_CASES; index += 1) {
    const count = 2 + Math.floor(random() * 2);
    const values = Array.from({ length: count }, () => (random() < 0.15 ? 1 : Math.round((0.75 + random() * 0.25) * 1e4) / 1e4));
    const fitAt = (zoom: number) => {
      let nearest = 0;
      for (let value = 1; value < count; value += 1) if (Math.abs(values[value]! - zoom) < Math.abs(values[nearest]! - zoom)) nearest = value;
      return values[(nearest + 1) % count]!;
    };
    const layout = reflowing(700, fitAt);
    const label = `fuzz case ${index} (seed ${FUZZ_SEED}): fits ${values.join(" -> ")}`;
    const first = run(layout, 1000);
    const later = run(layout, 8000, first.state).zooms;
    assert.equal(new Set(later).size, 1, `${label}: zoom kept moving after 1 s: ${[...new Set(later)].slice(0, 6).join(", ")}`);
    assert.equal(later[0], first.state.zoom, `${label}: zoom moved after 1 s`);
    assert.ok(fitZoomFor(700, layout.natural(later[0]!)) >= later[0]! - 1e-9, `${label}: settled at ${later[0]}, which does not fit its own layout`);
  }
}

// Fuzz: screens that never reflow with the zoom (one height per question, questions changing every few
// hundred ms) reach exactly the zoom the old rule gave, frame by frame.
{
  const random = seeded(FUZZ_SEED + 1);
  for (let index = 0; index < 500; index += 1) {
    const available = 500 + Math.floor(random() * 300);
    const heights = Array.from({ length: 2 + Math.floor(random() * 6) }, () => Math.round(available * (0.6 + random() * 0.8)));
    const span = 100 + Math.floor(random() * 900);
    let state = INITIAL_FIT_ZOOM;
    let old = 1;
    for (let now = 0; now <= heights.length * span; now += FRAME_MS) {
      const natural = heights[Math.min(heights.length - 1, Math.floor(now / span))]!;
      const fit = fitZoomFor(available, natural);
      state = nextFitZoom(state, { fit, natural, current: state.zoom, now });
      old = oldRule(old, fit);
      assert.equal(state.zoom, old, `steady fuzz case ${index} (seed ${FUZZ_SEED + 1}) at ${now} ms: ${state.zoom} vs ${old} before`);
    }
  }
}

// maxZoom (Level 5 Chance Hollow lessons stop at 0.9; FitToScreen caps every fit first): a lesson bar that
// wraps above 0.93 stays one row at 0.9 and never moves, and a short page still sits at the cap.
{
  const capRun = (layout: Layout, maxZoom: number, ms: number) => {
    let state: FitZoomState = { ...INITIAL_FIT_ZOOM, zoom: maxZoom };
    const zooms: number[] = [];
    for (let now = 0; now <= ms; now += FRAME_MS) {
      const natural = layout.natural(state.zoom);
      state = nextFitZoom(state, { fit: Math.min(maxZoom, fitZoomFor(layout.available, natural)), natural, current: state.zoom, now });
      zooms.push(state.zoom);
    }
    return zooms;
  };
  const bar = wrapping(700, 760, 640, 0.93);
  assert.deepEqual([...new Set(capRun(bar, 0.9, 8000))], [0.9], "maxZoom 0.9: the wrapping bar stays at 0.9");
  assert.deepEqual([...new Set(capRun({ available: 800, natural: () => 500 }, 0.9, 2000))], [0.9], "maxZoom 0.9: a short page sits at the cap");
  const tall = capRun({ available: 700, natural: () => 800 }, 0.9, 2000);
  assert.equal(tall.at(-1), 0.875, "maxZoom 0.9: a tall page still shrinks to fit");
}

console.log(`fit-zoom settle: ${Object.keys(LOOPING).length} looping quiz screens settle within 2 s; ${Object.keys(STEADY).length} steady screens unchanged; Defend the Verdict's two-step shrink settles; ${FUZZ_CASES} fuzzed 2-3 zoom loops settle within 1 s; 500 fuzzed steady screens match the old rule frame by frame; maxZoom holds.`);
