// The brain-break set: every break is a screen game, each band gets its own set, a lesson never
// repeats a break, and the XP asked for stays 5 to 10 (the server caps it).
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { BREAKS, bandForLevel, brainBreakVoiceLines, brainBreakXp, breaksForBand, isScored, pickBrainBreak } from "../lib/brain-breaks/catalogue.ts";

const PER_BAND = 5;
for (const band of ["junior", "senior"]) {
  const set = breaksForBand(band);
  assert.equal(set.length, PER_BAND, `${band} gets ${PER_BAND} breaks`);
  for (const b of set) {
    assert(b.howTo[band].length <= 90, `${b.id} how-to fits a 3-second card`);
    assert(b.seconds >= 45 && b.seconds <= 90, `${b.id} is a 60–90 second rest`);
  }
}
assert(breaksForBand("senior").every((b) => isScored(b, "senior")), "senior games keep a score and a best");
assert(breaksForBand("junior").every((b) => !isScored(b, "junior")), "junior games have no score");
for (const id of ["glow-trail", "fog-breaker"]) {
  assert(breaksForBand("junior").some((b) => b.id === id) && breaksForBand("senior").some((b) => b.id === id), `${id} is in both bands`);
}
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

// Every break has its game component, and every win headline it can show is in the voice lines.
const stage = readFileSync(new URL("../components/brain-breaks/BrainBreakStage.tsx", import.meta.url), "utf8");
const voice = new Set(brainBreakVoiceLines());
for (const b of BREAKS) {
  const file = stage.match(new RegExp(`"${b.id}": load\\(\\(\\) => import\\("\\./games/(\\w+)"\\)\\)`))?.[1];
  assert(file, `${b.id} is wired into the stage`);
  const url = new URL(`../components/brain-breaks/games/${file}.tsx`, import.meta.url);
  assert(existsSync(url), `${b.id} has its component`);
  const titles = [...readFileSync(url, "utf8").matchAll(/title: ([^\n]*?),\s*(?:line|\n)/g)].flatMap((m) => [...m[1].matchAll(/"([^"]+)"/g)].map((q) => q[1]));
  assert(titles.length, `${b.id} sets a win headline`);
  for (const title of titles) assert(b.winLines.includes(title), `${b.id}: "${title}" is listed in winLines (so it gets recorded)`);
  for (const band of b.band === "both" ? ["junior", "senior"] : [b.band]) assert(voice.has(b.howTo[band]), `${b.id} ${band} how-to is recorded`);
}
console.log("PASS: brain-break catalogue (5 games a band, no repeats, XP 5–10, components, voice lines)");
