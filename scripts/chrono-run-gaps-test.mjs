import assert from "node:assert/strict";
import { COYOTE, MAX_SPEED, ROW, SIDES, START_SPEED, advanceRun, newRun } from "../lib/chronorok/chrono-run.ts";

// A straight tunnel, every tile present except the given holes (row index -> faces missing).
function tunnel(holes) {
  return (index) => Array.from({ length: SIDES }, (_, face) => !(holes[index] ?? []).includes(face));
}

let seed = 11;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const FRAME_RATES = {
  "30 Hz": () => 1 / 30,
  "60 Hz": () => 1 / 60,
  "120 Hz": () => 1 / 120,
  stuttering: () => 1 / 144 + random() * (1 / 25),
};

/** Runs straight down the bottom face from just before row `from`, at `speed` (held there), with
 *  `jumpAt` (metres) for one press, until the run ends or passes row `to`. */
function runOver(level, { speed, frames, from = 40, to = 60, jumpAt = null }) {
  const run = newRun();
  run.z = from * ROW - 30;
  run.speed = speed;
  const input = { left: false, right: false, jump: false };
  let jumped = false;
  for (let i = 0; i < 20000 && !run.over && run.z < to * ROW; i += 1) {
    if (jumpAt !== null && !jumped && run.z >= jumpAt) { input.jump = true; jumped = true; }
    advanceRun(run, level, input, frames());
    run.speed = speed; // hold the speed the test is about
  }
  return run;
}

const SPEEDS = [START_SPEED, (START_SPEED + MAX_SPEED) / 2, MAX_SPEED];
const ONE_ROW = tunnel({ 50: [0] });
const FULL_ROW = tunnel({ 50: [0, 1, 2, 3, 4, 5, 6, 7] });

// Running over a gap without jumping always falls: any speed, any frame rate, wherever the frames land.
for (const [name, frames] of Object.entries(FRAME_RATES)) {
  for (const speed of SPEEDS) {
    for (const [label, level] of [["one missing tile", ONE_ROW], ["a missing row", FULL_ROW]]) {
      for (let offset = 0; offset < 12; offset += 1) {
        const run = runOver(level, { speed, frames, from: 40 + offset * 0.083 });
        assert.ok(run.over, `${name}, ${speed} m/s, ${label}: ran over the gap without falling`);
      }
    }
  }
}
console.log(`   running over a gap without jumping falls at ${SPEEDS.join(", ")} m/s, at 30/60/120 Hz and stuttering`);

// A tile coming back under you doesn't undo the fall: the hole is one row, and at top speed it's
// crossed in under a tenth of a second.
assert.ok(ROW / MAX_SPEED < COYOTE, "the check below needs a hole crossed faster than the grace");
assert.ok(runOver(ONE_ROW, { speed: MAX_SPEED, frames: FRAME_RATES["120 Hz"] }).over, "a tile coming back saved the runner");

// Jumping clears it, at every speed and frame rate (press about 0.2 s before the hole).
for (const [name, frames] of Object.entries(FRAME_RATES)) {
  for (const speed of SPEEDS) {
    const run = runOver(FULL_ROW, { speed, frames, jumpAt: 50 * ROW - ROW / 2 - speed * 0.2 });
    assert.ok(!run.over && !run.falling, `${name}, ${speed} m/s: a jump over the gap still fell`);
  }
}
console.log("   a jump clears the same gaps");

// The same run at any frame rate: from the start, holding right, the runner turns, speeds up and
// falls into the same hole at the same fixed step, at 30, 60 or 120 Hz or stuttering.
const course = tunnel({ 70: [0, 1, 2, 3, 4, 5, 6, 7] });
const results = Object.entries(FRAME_RATES).map(([name, frames]) => {
  const run = newRun();
  const input = { left: false, right: true, jump: false };
  for (let i = 0; i < 40000 && !run.over; i += 1) advanceRun(run, course, input, frames());
  return { name, steps: run.steps, z: run.z, angle: run.angle };
});
for (const r of results) console.log(`   ${r.name.padEnd(11)} fell at step ${r.steps}, ${r.z.toFixed(4)} m, turned ${r.angle.toFixed(4)} rad`);
for (const r of results.slice(1)) assert.deepEqual({ ...r, name: "" }, { ...results[0], name: "" }, `${r.name}: a different run at a different frame rate`);
console.log("PASS Chrono Run: no gap can be skipped at any speed or frame rate; jumps clear them.");
