// Smart streets (mockup branch): the pure layout rules. Run with
// node --no-warnings --experimental-strip-types --experimental-loader ./scripts/typescript-alias-loader.mjs scripts/smart-streets-test.mjs
import assert from 'node:assert/strict';
const S = await import('../lib/world3d/smart-streets.ts');

const road = (cells) => cells.map(([gridX, gridZ]) => ({ gridX, gridZ, tileType: 'road' }));
const run = (axis, at, from, to) => { const out = []; for (let a = from; a <= to; a++) for (const o of [0, 1]) out.push(axis === 'x' ? [a, at + o] : [at + o, a]); return out; };

// A crossroads: one junction with four arms, crossings and stop lines on every arm, kerbs rounded.
const cross = S.planStreets(road([...run('x', 0, -12, 12), ...run('z', 0, -12, 12)]));
assert.equal(cross.junctions.length, 1);
assert.equal(cross.junctions[0].arms.length, 4);
const marks = S.streetMarkings(cross);
assert.equal(marks.filter((m) => m.kind === 'stop').length, 4, 'a stop line on each arm');
assert.ok(marks.filter((m) => m.kind === 'zebra').length >= 16, 'zebra stripes on each arm');
// The inside corner of the junction is filled with a curved kerb: road reaches a little past the square corner.
assert.ok(S.fieldAt(cross.field, 2.3, 2.3) < 0, 'inside corner filleted');
assert.ok(S.fieldAt(cross.field, 5, 5) > 0, 'but not the whole corner');
// Footpaths are the 2 m band outside the kerb.
assert.equal(S.cellClass(cross, 6, 2), 'footpath');
assert.equal(S.cellClass(cross, 6, 4), 'lot');

// A dead end in open land gets a turning circle; with something in the way it doesn't.
const dead = S.planStreets(road(run('x', 0, 0, 12)));
assert.equal(dead.culDeSacs.length, 2, 'both open ends get a circle');
const blocked = S.planStreets(road(run('x', 0, 0, 12)), { blocked: new Set(['16:0']) });
assert.equal(blocked.culDeSacs.length, 1);

// A building dropped beside a road turns to face it, front garden and all, and never sits on the footpath.
const street = S.planStreets(road(run('x', 0, -20, 20)));
const snap = S.snapToStreet(street, { width: 6, depth: 6, setback: 1 }, 2, 7, new Set());
assert.ok(snap);
assert.equal(snap.rotation, 180, 'south of an x road it faces -z, towards the road');
for (const c of S.footprintCells(snap.gridX, snap.gridZ, 6, 6, snap.rotation).cells) assert.equal(S.cellClass(street, c.gridX, c.gridZ), 'lot');
const north = S.snapToStreet(street, { width: 6, depth: 6, setback: 0 }, 0, -7, new Set());
assert.equal(north.rotation, 0);

// Finger drags.
const roads = new Set(run('x', 0, -20, 20).map(([x, z]) => `${x}:${z}`));
const diag = S.tidyRoadStroke([[-10, 2], [-4, 10], [3, 17], [10, 26]], roads, new Set(), new Set());
assert.equal(diag.joined.start, true, 'a drag starting on a road joins it');
assert.equal(diag.centreLine.length, 3, 'a diagonal becomes one bend');
assert.ok(diag.centreLine.every(([x, z]) => (((x - 1) % 4) + 4) % 4 === 0 && (((z - 1) % 4) + 4) % 4 === 0), 'centre lines sit between two squares');
const water = new Set(['0:8', '1:8', '0:9', '1:9']);
const wet = S.tidyRoadStroke([[1, 2], [1, 30]], roads, water, new Set());
assert.equal(wet.bridges.length, 4, 'water squares become bridge');
const wall = S.tidyRoadStroke([[1, 2], [1, 30]], roads, new Set(), new Set(['0:10']));
assert.ok(wall.blocked.length > 0 && wall.cells.every((c) => c.gridZ < 10), 'stops short of a building');
const short = S.tidyRoadStroke([[1, 30], [1, 6]], roads, new Set(), new Set());
assert.equal(short.joined.end, true, 'lifting a finger 5 m short still joins');
console.log('PASS smart streets');
