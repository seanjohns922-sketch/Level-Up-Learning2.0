// Smart streets (review branch): lamps and street trees planted as real items, once per road square.
// npm run qa:street-planting
import assert from 'node:assert/strict';
const P = await import('../lib/world3d/street-planting.ts');
const L = await import('../lib/world3d/central-world-layout.ts');
const { CENTRAL_WORLD_STARTER_SCENERY } = await import('../lib/world3d/central-world-editor-catalog.ts');

const itemsById = new Map(CENTRAL_WORLD_STARTER_SCENERY.map((item) => [item.item_key, item]));
assert.ok(itemsById.has(P.STREET_LAMP_KEY) && itemsById.has(P.STREET_TREE_KEY), 'lamp and street tree are build items');
let n = 0;
const newId = (itemId) => `${itemId}-${++n}`;
// A two-square-wide road along x from `from` to `to`.
const road = (from, to) => { const out = []; for (let x = from; x <= to; x++) for (const z of [0, 1]) out.push({ gridX: x, gridZ: z, tileType: 'road' }); return out; };
const key = (p) => `${p.gridX}:${p.gridZ}`;

// A new road gets lamps and trees on both sides, off the road, each nudged to the kerb; its squares are marked planted.
const first = P.plantNewStreets({ tiles: road(-20, 20), placements: [], itemsById, newId });
const roadSquares = new Set(road(-20, 20).map(key));
assert.ok(first.changed && first.planted > 0, 'something planted');
const lamps = first.placements.filter((p) => p.itemId === P.STREET_LAMP_KEY), trees = first.placements.filter((p) => p.itemId === P.STREET_TREE_KEY);
assert.ok(lamps.length >= 2 && trees.length >= 2, `lamps ${lamps.length}, trees ${trees.length}`);
assert.ok(first.placements.every((p) => !roadSquares.has(key(p))), 'nothing stands on the road');
assert.ok(first.placements.every((p) => p.nudge && Math.abs(p.nudge.x) <= 1 && Math.abs(p.nudge.z) <= 1), 'each stands at the kerb, within its square');
assert.ok(first.placements.some((p) => p.gridZ < 0) && first.placements.some((p) => p.gridZ > 1), 'both sides of the road');
assert.equal(new Set(first.placements.map(key)).size, first.placements.length, 'one per square');
assert.ok(first.tiles.every((t) => t.dressed), 'road squares marked planted');

// Doing it again adds nothing.
const again = P.plantNewStreets({ tiles: first.tiles, placements: first.placements, itemsById, newId });
assert.equal(again.changed, false);
assert.equal(again.placements.length, first.placements.length);

// A lamp the kid removed stays gone, and only the new stretch of road gets more.
const removed = lamps[0];
const kept = first.placements.filter((p) => p !== removed);
const longer = [...first.tiles, ...road(21, 40)];
const extended = P.plantNewStreets({ tiles: longer, placements: kept, itemsById, newId });
assert.ok(extended.changed && extended.planted > 0, 'the new stretch is planted');
assert.ok(!extended.placements.some((p) => p.itemId === removed.itemId && key(p) === key(removed)), 'the removed lamp is not put back');
const added = extended.placements.slice(kept.length);
assert.ok(added.every((p) => p.gridX * 2 + p.nudge.x >= 21 * 2 - 3), 'only along the new stretch');

// Nothing lands on a square already built on.
const house = { placementId: 'house', itemId: P.STREET_LAMP_KEY, gridX: lamps[1].gridX, gridZ: lamps[1].gridZ, rotation: 0 };
const blocked = P.plantNewStreets({ tiles: road(-20, 20), placements: [house], itemsById, newId });
assert.equal(blocked.placements.filter((p) => key(p) === key(house)).length, 1, 'a built square stays as it is');

// Moved, the nudge goes; put back on the same square, it stays.
const lamp = lamps[1];
assert.deepEqual(L.settledPlacement({ ...lamp, rotation: 90 }, lamp).nudge, lamp.nudge, 'turned in place keeps its kerb spot');
assert.equal(L.settledPlacement({ ...lamp, gridX: lamp.gridX + 3 }, lamp).nudge, undefined, 'moved snaps to its new square');
assert.equal(L.settledPlacement({ ...lamp, placementId: 'copy' }, undefined).nudge, undefined, 'a copy snaps to its square');
const [cx, , cz] = L.placementCentre(lamp, itemsById.get(P.STREET_LAMP_KEY));
assert.ok(Math.abs(cx - (lamp.gridX * 2 + lamp.nudge.x)) < 1e-9 && Math.abs(cz - (lamp.gridZ * 2 + lamp.nudge.z)) < 1e-9, 'drawn at its kerb spot');

// A lamp a learner already put by the road: planting never stands another lamp or tree right beside it.
const spot = (p) => [p.gridX * 2 + (p.nudge?.x ?? 0), p.gridZ * 2 + (p.nudge?.z ?? 0)];
const planted = first.placements.filter((p) => p.itemId === P.STREET_LAMP_KEY);
const ownLamps = planted.map((p, i) => ({ placementId: `own-${i}`, itemId: P.STREET_LAMP_KEY, gridX: p.gridX + 1, gridZ: p.gridZ, rotation: 0 }));
const beside = P.plantNewStreets({ tiles: road(-20, 20), placements: ownLamps, itemsById, newId }).placements;
for (const [i, a] of beside.entries()) for (const b of beside.slice(i + 1)) assert.ok(Math.hypot(spot(a)[0] - spot(b)[0], spot(a)[1] - spot(b)[1]) >= 4 - 1e-9, `${key(a)} and ${key(b)} stand side by side`);
assert.ok(beside.length > ownLamps.length, 'the rest of the road is still planted');
console.log(`PASS street planting: ${lamps.length} lamps and ${trees.length} trees on a 41-square road, planted once, removed ones stay gone, only new roads get more, none right beside a lamp already there, moved items snap to their square`);
