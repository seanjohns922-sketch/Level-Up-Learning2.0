// Race Kit racing: the kart drives at full speed only on tarmac, boost pads and jumps work,
// tyre walls stop it, gates sit round the painted track, laps only count going forwards across the
// line after passing every gate, medal times grow with the track, and ghost laps and records keep.
import assert from "node:assert/strict";
import {
  buildRaceCourse, formatLapTime, KART_BOOST_SPEED, KART_OFF_TRACK_SPEED, KART_TOP_SPEED, LAP_ARM_DISTANCE,
  newKart, newLaps, planRace, raceExitPosition, raceGridPosition, raceMedal, raceMedalTimes, raceStartLine, stepKart, updateLaps,
} from "../lib/world3d/race-driving.ts";
import { decodeGhost, encodeGhost, ghostPoseAt, ghostRecorder, raceTrackHash, readRaceRecords, saveRaceRecord } from "../lib/world3d/race-ghost.ts";

const open = { canDriveAt: () => true };
const tiles = (cells) => cells.map(([gridX, gridZ]) => ({ gridX, gridZ, tileType: "track" }));
const straight = tiles(Array.from({ length: 200 }, (_, i) => [0, i - 30]));
const drive = (kart, course, seconds, input = { throttle: 1, steer: 0 }, world = open) => {
  for (let t = 0; t < seconds; t += 1 / 60) kart = stepKart(kart, input, course, world, 1 / 60);
  return kart;
};

// Full speed on tarmac, slow on grass, the same at any frame rate.
{
  const tarmac = drive(newKart(0, -40, 0), buildRaceCourse([], straight), 3);
  assert.ok(Math.abs(tarmac.speed - KART_TOP_SPEED) < 0.01, `tarmac top speed ${tarmac.speed}`);
  const grass = drive(newKart(20, 0, 0), buildRaceCourse([], straight), 3);
  assert.ok(Math.abs(grass.speed - KART_OFF_TRACK_SPEED) < 0.01, `grass top speed ${grass.speed}`);
  let slow = newKart(0, -40, 0);
  for (let i = 0; i < 90; i++) slow = stepKart(slow, { throttle: 1, steer: 0 }, buildRaceCourse([], straight), open, 1 / 30);
  assert.ok(Math.abs(slow.z - tarmac.z) < 0.5, "frame rate changes distance");
}

// Steering: +1 turns right (towards -x when heading +z), and a parked kart can't spin on the spot.
{
  const course = buildRaceCourse([], straight);
  const turned = drive({ ...newKart(0, 0, 0), speed: 10 }, course, 0.3, { throttle: 1, steer: 1 });
  assert.ok(turned.heading < 0 && turned.x < 0, "right steer turns right");
  const parked = drive(newKart(0, 0, 0), course, 1, { throttle: 0, steer: 1 });
  assert.equal(parked.heading, 0);
}

// Boost pads push past top speed; it wears off.
{
  const course = buildRaceCourse([{ assetKey: "race_boost", gridX: 0, gridZ: 0, rotation: 0 }], straight);
  let kart = drive(newKart(0, -12, 0), course, 2.5);
  assert.ok(kart.speed > KART_TOP_SPEED + 3 && kart.speed <= KART_BOOST_SPEED, `boost speed ${kart.speed}`);
  kart = drive(kart, course, 3);
  assert.ok(Math.abs(kart.speed - KART_TOP_SPEED) < 0.5, "boost wears off");
}

// Jump ramps launch the kart and it lands; rolling over one slowly does nothing.
{
  const course = buildRaceCourse([{ assetKey: "race_jump", gridX: 0, gridZ: 0, rotation: 0 }], straight);
  let kart = { ...newKart(0, -6, 0), speed: KART_TOP_SPEED }, peak = 0;
  for (let i = 0; i < 180; i++) { kart = stepKart(kart, { throttle: 1, steer: 0 }, course, open, 1 / 60); peak = Math.max(peak, kart.y); }
  assert.ok(peak > 1.2, `jump height ${peak}`);
  assert.equal(kart.airborne, false);
  assert.equal(kart.y, 0);
  const crawl = drive({ ...newKart(0, -2, 0), speed: 2 }, course, 1, { throttle: 0.1, steer: 0 });
  assert.equal(crawl.y, 0);
}

// The bridge lifts the kart over and counts as tarmac.
{
  const course = buildRaceCourse([{ assetKey: "race_bridge", gridX: 20, gridZ: 0, rotation: 0 }], []);
  let kart = { ...newKart(40, -8, 0), speed: KART_TOP_SPEED }, peak = 0;
  for (let i = 0; i < 60; i++) { kart = stepKart(kart, { throttle: 1, steer: 0 }, course, open, 1 / 60); peak = Math.max(peak, kart.y); }
  assert.ok(peak > 1.6, `bridge height ${peak}`);
  assert.ok(kart.speed > KART_OFF_TRACK_SPEED + 4, "bridge counts as track");
}

// Tyre walls and blocked ground stop the kart.
{
  const course = buildRaceCourse([{ assetKey: "race_tyres", gridX: 0, gridZ: 0, rotation: 0 }], straight);
  const kart = drive(newKart(0, -10, 0), course, 3);
  assert.ok(kart.z < 0, `drove through tyres to ${kart.z}`);
  const walled = drive(newKart(0, -10, 0), buildRaceCourse([], straight), 3, undefined, { canDriveAt: (_x, z) => z < 0 });
  assert.ok(walled.z < 0);
}

// Laps with no painted tarmac: start lights face the grid; the first crossing from the grid doesn't count,
// going far round then crossing does, and crossing backwards never does.
{
  const start = raceStartLine({ assetKey: "race_start", gridX: 0, gridZ: 0, rotation: 90 });
  const grid = raceGridPosition(start);
  // Rotated 90°: the grid sits on +x, facing -x.
  assert.ok(grid.x > 2 && Math.abs(grid.z) < 1e-9, `grid at ${grid.x},${grid.z}`);
  assert.ok(Math.abs(Math.sin(grid.heading) + 1) < 1e-9, "faces the lights");
  assert.deepEqual(planRace(buildRaceCourse([], []), start).gates, [], "no tarmac, no gates");
  let laps = newLaps(0);
  laps = updateLaps(laps, start, [], { x: 3, z: 0 }, { x: -0.5, z: 0 }, 0.5);
  assert.equal(laps.laps, 0, "the start doesn't count");
  laps = updateLaps(laps, start, [], { x: -10, z: 0 }, { x: -10, z: LAP_ARM_DISTANCE + 5 }, 8);
  assert.equal(laps.armed, true);
  const backwards = updateLaps(laps, start, [], { x: -0.5, z: 0 }, { x: 0.5, z: 0 }, 19);
  assert.equal(backwards.laps, 0, "backwards doesn't count");
  laps = updateLaps(laps, start, [], { x: 0.5, z: 0 }, { x: -0.5, z: 0 }, 20);
  assert.deepEqual([laps.laps, laps.lastLap, laps.bestLap, laps.armed], [1, 20, 20, false]);
  laps = updateLaps(laps, start, [], { x: -10, z: 0 }, { x: -10, z: 30 }, 25);
  laps = updateLaps(laps, start, [], { x: 0.5, z: 0 }, { x: -0.5, z: 0 }, 38);
  assert.deepEqual([laps.laps, laps.lastLap, laps.bestLap], [2, 18, 18]);
  // Crossing beside the gantry, not through it, doesn't count.
  const armed = { ...laps, armed: true };
  assert.equal(updateLaps(armed, start, [], { x: 0.5, z: 9 }, { x: -0.5, z: 9 }, 50).laps, 2);
}

// Gates on a painted loop: spread round it, a tight loop round the gantry never counts, a real lap does.
{
  // A rectangular loop two squares wide, 24 by 14 squares, with the start line on its bottom straight.
  const loop = [];
  for (let x = -12; x < 12; x++) for (let z = 0; z < 14; z++) if (x < -10 || x >= 10 || z < 2 || z >= 12) loop.push([x, z]);
  const course = buildRaceCourse([], tiles(loop));
  const start = raceStartLine({ assetKey: "race_start", gridX: 0, gridZ: 0.5, rotation: 90 });
  const plan = planRace(course, start);
  assert.ok(plan.gates.length >= 3, `${plan.gates.length} gates`);
  for (const gate of plan.gates) assert.ok(Math.hypot(gate.x - start.x, gate.z - start.z) >= 10, "gates sit away from the line");
  assert.ok(plan.lapLength > 100 && plan.lapLength < 150, `lap length ${plan.lapLength}`);
  // Round and round the gantry: never armed, never a lap.
  let laps = newLaps(0);
  for (let i = 0; i < 40; i++) {
    const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2;
    laps = updateLaps(laps, start, plan.gates, { x: start.x + Math.cos(a) * 6, z: start.z + Math.sin(a) * 6 }, { x: start.x + Math.cos(b) * 6, z: start.z + Math.sin(b) * 6 }, i);
  }
  assert.equal(laps.laps, 0, "a tight loop round the gantry doesn't count");
  // Visiting every gate, in any order, then crossing forwards does.
  for (const gate of [...plan.gates].reverse()) laps = updateLaps(laps, start, plan.gates, gate, gate, 41);
  assert.equal(laps.armed, true);
  laps = updateLaps(laps, start, plan.gates, { x: 0.5, z: start.z }, { x: -0.5, z: start.z }, 60);
  assert.deepEqual([laps.laps, laps.gates, laps.armed], [1, 0, false]);
  // Tarmac away from the start line isn't this track.
  assert.deepEqual(planRace(course, raceStartLine({ assetKey: "race_start", gridX: 60, gridZ: 60, rotation: 0 })).gates, []);
}

// Medals: longer tracks give longer times; gold beats silver beats bronze.
{
  const short = raceMedalTimes(60), long = raceMedalTimes(180);
  assert.ok(short.gold < short.silver && short.silver < short.bronze);
  assert.ok(long.gold > short.gold * 2);
  assert.equal(raceMedal(short.gold, short), "gold");
  assert.equal(raceMedal(short.gold + 0.1, short), "silver");
  assert.equal(raceMedal(short.bronze, short), "bronze");
  assert.equal(raceMedal(short.bronze + 0.1, short), null);
}

// Ghost laps: recorded ten times a second, kept as a short string, replayed with blending.
{
  const recorder = ghostRecorder();
  for (let t = 0; t <= 4; t += 1 / 60) recorder.sample(t, { x: t * 10, z: -t * 5, y: 0, heading: Math.PI - 0.01 + t * 0.002 });
  const ghost = recorder.finish(4);
  assert.ok(ghost && ghost.frames.length / 4 >= 40 && ghost.frames.length / 4 <= 42, "ten poses a second");
  const text = encodeGhost(ghost);
  assert.ok(text.length < 600, `ghost is ${text.length} characters`);
  const back = decodeGhost(text);
  const pose = { x: 0, z: 0, y: 0, heading: 0 };
  assert.equal(ghostPoseAt(back, 2.05, pose), true);
  assert.ok(Math.abs(pose.x - 20.5) < 0.3 && Math.abs(pose.z + 10.25) < 0.3, `ghost at ${pose.x},${pose.z}`);
  // Heading blends the short way round across ±π.
  assert.ok(Math.abs(Math.abs(pose.heading) - Math.PI) < 0.05, `heading ${pose.heading}`);
  assert.equal(ghostPoseAt(back, 4.5, pose), false, "the ghost stops after its lap");
  assert.equal(decodeGhost("junk"), null);
  assert.equal(decodeGhost("g1|2|1,2,3"), null);
  const empty = ghostRecorder();
  assert.equal(empty.finish(1), null);
}

// Track fingerprints change with the track, not with the order things were placed.
{
  const start = { assetKey: "race_start", gridX: 0, gridZ: 0, rotation: 0 };
  const boost = { assetKey: "race_boost", gridX: 3, gridZ: 4, rotation: 90 };
  const ground = [{ gridX: 1, gridZ: 1, tileType: "track" }, { gridX: 1, gridZ: 2, tileType: "track" }, { gridX: 9, gridZ: 9, tileType: "path" }];
  const hash = raceTrackHash(start, [start, boost], ground);
  assert.equal(hash, raceTrackHash(start, [boost, start], [...ground].reverse()));
  assert.equal(hash, raceTrackHash(start, [start, boost], ground.slice(0, 2)), "other ground doesn't matter");
  assert.notEqual(hash, raceTrackHash(start, [start, { ...boost, rotation: 180 }], ground));
  assert.notEqual(hash, raceTrackHash(start, [start, boost], ground.slice(1)));
  assert.ok(hash.length <= 7);
}

// Records keep on this device per track, only when they beat what's kept; one ghost per explorer.
{
  const store = new Map();
  globalThis.window = { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } };
  const ghost = { frames: Float32Array.from([0, 0, 0, 0, 1, 1, 0, 0.5]), seconds: 0.1 };
  assert.deepEqual(readRaceRecords("me", "abc"), { track: "abc", bestLap: null, bestRace: null, ghost: null });
  assert.equal(saveRaceRecord("me", { track: "abc", kind: "lap", seconds: 20, ghost }), true);
  assert.equal(saveRaceRecord("me", { track: "abc", kind: "lap", seconds: 21, ghost }), false, "slower laps aren't kept");
  assert.equal(saveRaceRecord("me", { track: "abc", kind: "race", seconds: 62 }), true);
  const kept = readRaceRecords("me", "abc");
  assert.deepEqual([kept.bestLap, kept.bestRace, kept.ghost?.frames.length], [20, 62, 8]);
  assert.deepEqual(readRaceRecords("me", "other"), { track: "other", bestLap: null, bestRace: null, ghost: null }, "another track starts fresh");
  assert.equal(readRaceRecords("you", "abc").bestLap, null, "another explorer starts fresh");
  delete globalThis.window;
}

// After a race the explorer steps out beside the gantry, near enough for the Race button (6 m).
{
  const start = raceStartLine({ assetKey: "race_start", gridX: 3, gridZ: -2, rotation: 180 });
  const out = raceExitPosition(start);
  const d = Math.hypot(out.x - 6, out.z + 4);
  assert.ok(d > start.halfWidth && d < 6, `exit ${d} m from the line`);
}

assert.equal(formatLapTime(null), "--:--.--");
assert.equal(formatLapTime(65.432), "1:05.43");
assert.equal(formatLapTime(9.5), "0:09.50");
console.log("PASS race driving: tarmac speed, steering, boost, jumps, bridge, tyre walls, gates, laps, medals, ghosts, records");
