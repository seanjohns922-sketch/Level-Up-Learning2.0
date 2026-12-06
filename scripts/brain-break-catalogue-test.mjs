// The brain-break set: every break is a screen game, each band gets its own set, a lesson never
// repeats a break, and the XP asked for stays 5 to 10 (the server caps it).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { BREAKS, bandForLevel, brainBreakXp, breaksForBand, pickBrainBreak } from "../lib/brain-breaks/catalogue.ts";

const PER_BAND = 3;
for (const band of ["junior", "senior"]) {
  const set = breaksForBand(band);
  assert.equal(set.length, PER_BAND, `${band} gets ${PER_BAND} breaks`);
  for (const b of set) {
    assert(b.howTo[band].length <= 90, `${b.id} how-to fits a 3-second card`);
    assert(b.seconds >= 45 && b.seconds <= 90, `${b.id} is a 60–90 second rest`);
  }
}
assert(breaksForBand("senior").every((b) => b.scored), "senior games keep a score and a best");
assert(breaksForBand("junior").every((b) => !b.scored), "junior games have no score");
assert.equal(bandForLevel(0), "junior");
assert.equal(bandForLevel(2), "junior");
assert.equal(bandForLevel(3), "senior");

for (let level = 0; level <= 6; level++) {
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const first = pickBrainBreak(level);
    const second = pickBrainBreak(level, { after: first.id });
    assert.equal(first.band, bandForLevel(level));
    assert.notEqual(second.id, first.id, "never the same break twice in a lesson");
    seen.add(first.id);
  }
  assert.equal(seen.size, PER_BAND, `level ${level}: every break in the band comes up`);
}
assert.equal(pickBrainBreak(4, { random: () => 0.9999 }).band, "senior");

assert.equal(brainBreakXp(0), 5);
assert.equal(brainBreakXp(1), 10);
assert.equal(brainBreakXp(0.5), 8);
assert.equal(brainBreakXp(7), 10);
assert.equal(brainBreakXp(Number.NaN), 5);

for (const b of BREAKS) assert(existsSync(new URL("../components/brain-breaks/games", import.meta.url)), `${b.id} has a games folder`);
console.log("PASS: brain-break catalogue (bands, no repeats, XP 5–10)");
