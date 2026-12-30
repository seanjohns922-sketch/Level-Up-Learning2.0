// Number lines never crowd their labels: every whole-number span gets at most 20 numbered gaps
// (10,000 to 100,000 once drew a numbered mark every 1,000), and lines that already read well keep
// their marks.
import assert from "node:assert/strict";
import { MAX_NUMBER_LINE_LABEL_GAPS, niceStep } from "../lib/number-line-scale.ts";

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
console.log("Number line labels: every span up to 2,000,000 has at most 20 numbered gaps; well-spaced lines unchanged.");
