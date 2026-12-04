import assert from "node:assert/strict";
import { RIDER_STEP, RIDER_TRACKS, advanceRide, newBike, newRideClock, trackSegments, bikeAngle } from "../lib/chronorok/relic-rider.ts";

// An autopilot rides each track: full throttle, leaning to keep the bike level.
// Every track must be finishable, and the bike must behave (no explosions).
function ride(track) {
  const segments = trackSegments(track);
  const bike = newBike();
  const clock = newRideClock();
  while (clock.steps * RIDER_STEP < 90 && !bike.crashed && !bike.finished) {
    const angle = bikeAngle(bike);
    const target = bike.grounded ? 0.05 : 0.1;
    const controls = { throttle: true, brake: false, leanBack: angle < target - 0.18, leanForward: angle > target + 0.18 };
    advanceRide(bike, track, segments, controls, clock, RIDER_STEP);
    const speed = Math.hypot(bike.rear.p.x - bike.rear.prev.x, bike.rear.p.y - bike.rear.prev.y) * 60 * 6;
    if (!Number.isFinite(bike.rear.p.x) || speed > 400) throw new Error(`${track.name}: physics blew up`);
  }
  const t = clock.steps * RIDER_STEP;
  return { t: Math.round(t * 10) / 10, crashed: bike.crashed, finished: bike.finished, x: Math.round(bike.rear.p.x), finishX: Math.round(track.finishX) };
}

const results = RIDER_TRACKS.map((track, i) => ({ n: i + 1, name: track.name, par: track.par, ...ride(track) }));
for (const r of results) console.log(`${String(r.n).padStart(2)} ${r.name.padEnd(20)} ${r.finished ? "FINISHED" : r.crashed ? "CRASHED " : "STUCK   "} t=${r.t}s x=${r.x}/${r.finishX} par=${r.par}`);
assert.ok(results.every((r) => r.finished), "every track can be finished by the autopilot");

// Fairness: the same inputs give the same ride on every device. Hold the throttle down the first track
// on a 30 Hz, 60 Hz and 120 Hz screen and on one whose frames stutter: the time and where the bike ends
// up must match exactly, because the ride only ever moves in fixed steps.
function heldThrottle(frames) {
  const track = RIDER_TRACKS[0];
  const segments = trackSegments(track);
  const bike = newBike();
  const clock = newRideClock();
  const controls = { throttle: true, brake: false, leanBack: false, leanForward: false };
  for (let i = 0; clock.steps * RIDER_STEP < 60 && !bike.crashed && !bike.finished; i += 1) advanceRide(bike, track, segments, controls, clock, frames(i));
  return { steps: clock.steps, finished: bike.finished, crashed: bike.crashed, x: bike.rear.p.x, y: bike.rear.p.y };
}
let seed = 7;
const jitter = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rides = {
  "60 Hz": heldThrottle(() => 1 / 60),
  "30 Hz": heldThrottle(() => 1 / 30),
  "120 Hz": heldThrottle(() => 1 / 120),
  "stuttering": heldThrottle(() => 1 / 144 + jitter() * (1 / 20)),
};
for (const [name, r] of Object.entries(rides)) console.log(`   ${name.padEnd(11)} ${r.finished ? "FINISHED" : r.crashed ? "CRASHED " : "STUCK   "} in ${r.steps} steps (${(r.steps * RIDER_STEP).toFixed(2)} s) at x=${r.x.toFixed(4)}`);
for (const r of Object.values(rides)) assert.deepEqual(r, rides["60 Hz"], "a ride is the same at any frame rate");
console.log("PASS Relic Rider: every track finishable; physics stable; the same ride at any frame rate.");
