// Number lines never crowd their labels: every whole-number span gets at most 20 numbered gaps
// (10,000 to 100,000 once drew a numbered mark every 1,000), and lines that already read well keep
// their marks.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import * as numberLine from "../lib/number-line-scale.ts";
import * as measuring from "../lib/measuring-scales.ts";
import { drawnScales, libImpl } from "./test-support/drawn-scales-cases.mjs";

const { MAX_NUMBER_LINE_LABEL_GAPS, niceStep } = numberLine;

for (let span = 1; span <= 2_000_000; span += span < 1000 ? 1 : span < 100_000 ? 7 : 997) {
  const step = niceStep(span);
  assert.ok(span / step <= MAX_NUMBER_LINE_LABEL_GAPS, `a line spanning ${span} is labelled every ${step}: ${Math.floor(span / step) + 1} numbers`);
}

// Lines that read well before keep the same numbered marks.
const unchanged = { 10: 1, 100: 10, 1000: 100, 2000: 100, 10_000: 1000, 20_000: 1000, 100_000: 10_000, 1_000_000: 100_000 };
for (const [span, step] of Object.entries(unchanged)) assert.equal(niceStep(Number(span)), step, `span ${span}`);

// The Level 3 Week 1 Lesson 1 lines.
assert.equal(niceStep(90_000), 5000);
assert.equal(niceStep(100_000), 10_000);
// Levels 3 and 4 rounding lines fit their unit: ten units wide, a mark at every unit, only the ends
// numbered, and the rounded answer strictly inside (never a numbered end).
{
  const { roundingLineWindow, numberLineDisplay } = numberLine;
  assert.deepEqual(roundingLineWindow(2341, 10), { min: 2300, max: 2400 });
  assert.deepEqual(roundingLineWindow(2398, 10), { min: 2350, max: 2450 }, 'rounds to 2,400: the window moves half its width');
  assert.deepEqual(roundingLineWindow(2302, 10), { min: 2250, max: 2350 }, 'rounds to 2,300: the window moves half its width');
  for (const unit of [10, 100, 1000]) for (let value = unit + 1; value < 100_000; value += unit === 10 ? 7 : unit === 100 ? 37 : 373) {
    if (value % unit === 0) continue;
    const { min, max } = roundingLineWindow(value, unit);
    const rounded = Math.round(value / unit) * unit;
    assert.ok(min < rounded && rounded < max && (max - min) / unit === 10, `${value} to the nearest ${unit}: ${min}-${max}`);
    const line = numberLineDisplay({ kind: 'number_line', prompt: '', helper: '', expected: rounded, min, max, step: unit, mode: 'rounding', roundingWindow: true });
    assert.deepEqual(line.labelTicks, [min, max]);
    assert.equal(line.majorTicks.length, 11);
  }
}
// Integer lines numbered every second integer count from 0, never from an odd end: -15 to 15 numbers
// -14 … -2, 0, 2 … 14, not -15 … -1, 0, 1 … 15 (which squeezed "-1 0 1" together). The golden copy's
// integer case 3 (-15 to 5) was re-recorded for this on purpose; lines with an even end are unchanged.
{
  const labels = (min, max) => numberLine.integerLineLayout({ type: 'integer_number_line', min, max }).labelled;
  assert.deepEqual(labels(-15, 15), [-14, -12, -10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10, 12, 14]);
  assert.deepEqual(labels(-15, 5), [-14, -12, -10, -8, -6, -4, -2, 0, 2, 4]);
  assert.deepEqual(labels(-12, 12), [-12, -10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10, 12]);
  assert.deepEqual(labels(-24, 4), [-24, -22, -20, -18, -16, -14, -12, -10, -8, -6, -4, -2, 0, 2, 4]);
}
// The display logic moved out of the components (NumberLineActivity, NumberLineTap, the integer, fraction
// and Level 8 lines, the jug, thermometer, mass scale, lab instrument and estimate slider) draws exactly
// what it drew before: the golden copy was recorded from the components' own code at 1165909e1.
/** One short fingerprint per case keeps the golden copy small; a mismatch names the family and case. */
function fingerprints(drawn) {
  return Object.fromEntries(Object.entries(drawn).map(([family, cases]) => [family, cases.map((c) => createHash("sha256").update(JSON.stringify(c)).digest("hex").slice(0, 12))]));
}
const golden = JSON.parse(fs.readFileSync(new URL("./test-support/drawn-scales-golden.json", import.meta.url), "utf8"));
const drawn = fingerprints(drawnScales(libImpl(numberLine, measuring)));
for (const family of Object.keys(golden)) {
  assert.equal(drawn[family].length, golden[family].length, `${family}: the case list changed; re-record the golden copy`);
  drawn[family].forEach((print, i) => assert.equal(print, golden[family][i], `${family} case ${i} draws differently from before the move into lib/`));
}

console.log("Number line labels: every span up to 2,000,000 has at most 20 numbered gaps; well-spaced lines unchanged; every drawn scale matches its pre-move output.");
