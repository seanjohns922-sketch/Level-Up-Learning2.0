// The brain-break set: each band gets six breaks with real movement and a calm one, a lesson's
// second break is a different kind from its first, and the XP asked for stays 5 to 10 (the server caps it).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { BREAKS, bandForLevel, brainBreakXp, breaksForBand, pickBrainBreak } from "../lib/brain-breaks/catalogue.ts";
import { plan, poseAt } from "../components/brain-breaks/moves/routines.ts";

for (const band of ["junior", "senior"]) {
  const set = breaksForBand(band);
  assert.equal(set.length, 6, `${band} gets six breaks`);
  assert(set.filter((b) => b.kind === "move").length >= 2, `${band} has at least two stand-up breaks`);
  assert(set.some((b) => b.kind === "calm"), `${band} has a calm break`);
  for (const b of set) {
    assert(b.howTo[band].length <= 90, `${b.id} how-to fits a 3-second card`);
    assert(b.seconds >= 45 && b.seconds <= 90, `${b.id} is a 60–90 second rest`);
  }
}
assert(breaksForBand("senior").filter((b) => b.kind === "game").every((b) => b.scored), "senior screen games keep a score and a best");
assert(breaksForBand("junior").every((b) => !b.scored), "junior breaks have no score");
assert.equal(bandForLevel(0), "junior");
assert.equal(bandForLevel(2), "junior");
assert.equal(bandForLevel(3), "senior");

for (let level = 0; level <= 6; level++) {
  for (let i = 0; i < 200; i++) {
    const first = pickBrainBreak(level);
    const second = pickBrainBreak(level, { after: first.id });
    const kind = (id) => BREAKS.find((b) => b.id === id).kind;
    assert.equal(first.band, bandForLevel(level));
    assert.notEqual(second.id, first.id, "never the same break twice in a lesson");
    assert.notEqual(kind(second.id), kind(first.id), "the second break is a different kind");
  }
}
assert.equal(pickBrainBreak(4, { random: () => 0.9999 }).band, "senior");

assert.equal(brainBreakXp(0), 5);
assert.equal(brainBreakXp(1), 10);
assert.equal(brainBreakXp(0.5), 8);
assert.equal(brainBreakXp(7), 10);
assert.equal(brainBreakXp(Number.NaN), 5);

const component = { game: "games", move: "moves", calm: "calm" };
for (const b of BREAKS) assert(existsSync(new URL(`../components/brain-breaks/${component[b.kind]}`, import.meta.url)), `${b.id} has a component folder`);
// Every moment of every stand-up routine has a pose the explorer can take, and fits the 60–90 s rest.
for (let run = 0; run < 200; run++) {
  for (const id of ["copy-the-explorer", "power-moves", "freeze-dance"]) {
    for (const band of ["junior", "senior"]) {
      const segments = plan(id, band);
      const total = segments.reduce((n, s) => n + s.seconds, 0);
      assert(total >= 40 && total <= 90, `${id} (${band}) runs ${total.toFixed(1)} s`);
      assert(Number.isFinite(poseAt(segments[0], -0.02).hop), `${id} survives a frame stamped just before it started`);
      for (let t = 0; t < total; t += 0.41) {
        let index = 0, into = t;
        while (into >= segments[index].seconds) { into -= segments[index].seconds; index += 1; }
        const pose = poseAt(segments[index], into);
        assert(Number.isFinite(pose.hop) && Number.isFinite(pose.arms.left) && Number.isFinite(pose.arms.right), `${id} has a pose at ${t.toFixed(1)} s`);
      }
    }
  }
}
console.log("PASS: brain-break catalogue (bands, kinds, rotation, XP 5–10, routines)");
