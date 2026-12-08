// Chance Hollow's forest network and cliff climb, walked level by level on the real walking rules:
// every glade open at a level is reachable from the spawn along the trails, no glade or trail that
// opens later can be walked, and the Chance Tower is reachable only at Level 6 (up the climb).
// Solid props (houses, trunks, gate pillars) are not in this walk; they are small and walked round.
import assert from "node:assert/strict";

const net = await import("../components/world3d/chancehollow-v2/chance-forest-network.ts");
const lay = await import("../components/world3d/chancehollow-v2/chance-layout.ts");
const walk = await import("../components/world3d/chancehollow-v2/chance-walk.ts");

const CLIFF = { 3: 46, 4: 52, 5: 58, 6: 64 };
const STEP = 0.5, MAX_RISE = 0.7;
const X0 = -76, X1 = 90, Z0 = Math.floor(lay.TOWER.z - lay.TOWER.plaza - 2), Z1 = 46;
const NX = Math.round((X1 - X0) / STEP) + 1, NZ = Math.round((Z1 - Z0) / STEP) + 1;
const cell = (x, z) => [Math.round((x - X0) / STEP), Math.round((z - Z0) / STEP)];

/** Flood fill over standable ground from the spawn, stepping only where the ground rises or falls a little. */
function reachable(L) {
  const H = CLIFF[L], ok = new Uint8Array(NX * NZ), seen = new Uint8Array(NX * NZ), height = new Float32Array(NX * NZ);
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const x = X0 + i * STEP, z = Z0 + j * STEP, k = i * NZ + j;
    if (walk.walkableGround(L, x, z)) { ok[k] = 1; height[k] = walk.walkHeight(L, H, x, z); }
  }
  const [si, sj] = cell(lay.SPAWN[0], lay.SPAWN[2]), queue = [si * NZ + sj];
  assert.ok(ok[queue[0]], `Level ${L}: the spawn must be standable`);
  seen[queue[0]] = 1;
  while (queue.length) {
    const k = queue.pop(), i = Math.floor(k / NZ), j = k % NZ;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= NX || nj >= NZ) continue;
      const n = ni * NZ + nj;
      if (seen[n] || !ok[n] || Math.abs(height[n] - height[k]) > MAX_RISE) continue;
      seen[n] = 1; queue.push(n);
    }
  }
  return { at: (x, z) => { const [i, j] = cell(x, z); return i >= 0 && j >= 0 && i < NX && j < NZ && seen[i * NZ + j] === 1; }, height: (x, z) => { const [i, j] = cell(x, z); return height[i * NZ + j]; } };
}
const anyNear = (r, [x, z], radius) => { for (let a = 0; a < 16; a++) for (const d of [0, radius * 0.5, radius]) if (r.at(x + Math.sin(a) * d, z + Math.cos(a) * d)) return true; return false; };

for (const L of [3, 4, 5, 6]) {
  const r = reachable(L);
  // Every glade open at this level is reachable; the ones still to come are not even standable.
  for (const g of net.GLADES) {
    if (g.level <= L) assert.ok(anyNear(r, g.at, g.r - 1), `Level ${L}: ${g.name} must be reachable from the path`);
    else for (let a = 0; a < 12; a++) for (const d of [0, g.r * 0.5, g.r - 0.5]) {
      const x = g.at[0] + Math.sin(a) * d, z = g.at[1] + Math.cos(a) * d;
      assert.ok(!walk.walkableGround(L, x, z), `Level ${L}: ${g.name} opens at Level ${g.level}, so it must not be walkable yet`);
    }
  }
  // Every open trail is walkable end to end; trails still to come are not walkable beyond the edge of open ground.
  for (const t of net.TRAILS) {
    const length = net.lineLength(t.path);
    for (let s = 0; s <= length; s += 1) {
      const { p: [x, z] } = net.alongLine(t.path, s);
      if (t.level <= L) assert.ok(r.at(x, z), `Level ${L}: trail ${t.from}-${t.to} must be walkable at ${s.toFixed(0)} m`);
      else if (net.forestDist(L, x, z) > walk.WALK_MARGIN + 0.6 && lay.walkParts(x, z).open > walk.WALK_MARGIN + 0.6) assert.ok(!walk.walkableGround(L, x, z), `Level ${L}: trail ${t.from}-${t.to} opens at Level ${t.level}, so it must not be walkable yet`);
    }
  }
  // Locked trails show an overgrown start from every end you can already reach (never invisible).
  for (const t of net.TRAILS.filter((tr) => tr.level > L)) {
    const reachableEnd = [t.from, t.to].some((e) => e === "path" || net.gladeById(e).level <= L);
    if (reachableEnd) assert.ok(net.lockedStubs(L).some((st) => st.trail === t), `Level ${L}: trail ${t.from}-${t.to} must show an overgrown, closed start`);
  }
  // The tower and the climb: reachable at Level 6 only, and the climb tops out level with the plaza.
  const door = lay.TOWER_DOOR;
  if (L >= 6) {
    assert.ok(r.at(door[0], door[1]), "Level 6: the Chance Tower's door must be reachable up the climb");
    assert.ok(Math.abs(r.height(door[0], door[1]) - CLIFF[6]) < 0.6, "Level 6: the climb must arrive at the clifftop plaza");
    // The wide plaza: a walk all the way round the tower, railed at its edge and along the lookout over the hollow.
    const { TOWER, PLAZA_LOOKOUT, PLAZA_GAP, PLAZA_RAIL_GAP } = lay;
    for (let a = 0; a < 24; a++) for (const d of [TOWER.r + 1.5, (TOWER.r + TOWER.plaza) / 2, TOWER.plaza - PLAZA_RAIL_GAP - 0.4]) {
      const x = TOWER.x + Math.sin((a / 24) * Math.PI * 2) * d, z = TOWER.z + Math.cos((a / 24) * Math.PI * 2) * d;
      if (z < PLAZA_LOOKOUT - PLAZA_RAIL_GAP - 0.3) assert.ok(r.at(x, z), `Level 6: the plaza must be walkable all round the tower (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
    for (let a = 0; a < 72; a++) {
      const x = TOWER.x + Math.sin((a / 72) * Math.PI * 2) * (TOWER.plaza + 0.3), z = TOWER.z + Math.cos((a / 72) * Math.PI * 2) * (TOWER.plaza + 0.3);
      if (z < PLAZA_LOOKOUT) assert.ok(!walk.walkableGround(6, x, z), `Level 6: the plaza railing must stop anyone walking off the clifftop (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
    for (let x = -TOWER.plaza; x <= TOWER.plaza; x += 0.5) {
      if (x > PLAZA_GAP[0] - 0.1 && x < PLAZA_GAP[1] + 0.1) continue;
      for (const z of [PLAZA_LOOKOUT, PLAZA_LOOKOUT + 0.4]) assert.ok(!walk.walkableGround(6, x, z) || lay.onClimb(x, z), `Level 6: the lookout railing must stop anyone walking over the cliff edge (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
    for (const [x, z] of [[TOWER.x, TOWER.z], [TOWER.x + TOWER.r - 0.5, TOWER.z]]) assert.ok(!walk.walkableGround(6, x, z), "Level 6: the tower itself is solid");
  } else {
    assert.ok(!r.at(door[0], door[1]), `Level ${L}: the Chance Tower must not be reachable before Level 6`);
    for (let x = -lay.CLIMB.half; x <= lay.CLIMB.half; x += 1) for (let z = lay.CLIMB.front - 0.5; z > lay.CLIMB_BACK; z -= 1) if (L >= 5) assert.ok(!walk.walkableGround(L, x, z), `Level ${L}: the cliff stair is closed until Level 6`);
  }
  // The seal on the ledge (Levels 3 to 5) and the week clearings' spurs stay reachable, and so does the jetty's end.
  assert.ok(r.at(lay.LEDGE.x, lay.LEDGE.z), `Level ${L}: the ledge must stay reachable`);
  for (const c of lay.CLEARINGS) { const dx = c.junction[0] - c.gate[0], dz = c.junction[1] - c.gate[1], l = Math.hypot(dx, dz); assert.ok(r.at(c.gate[0] + (dx / l) * 6, c.gate[1] + (dz / l) * 6), `Level ${L}: the return spot outside each week gate must stay reachable`); }
  assert.ok(r.at(net.JETTY.b[0] - 0.8, (net.JETTY.a[1] + net.JETTY.b[1]) / 2), `Level ${L}: the end of the fishing jetty must be reachable`);
  // Quest spots in the glades (hunts and named places) are all reachable at their level.
  for (const [x, z] of [...net.gladeQuestSpots(L), ...net.gladeQuestPlaces(L).map((q) => q.at)]) assert.ok(r.at(x, z), `Level ${L}: the glade quest spot at ${x.toFixed(1)}, ${z.toFixed(1)} must be reachable`);
  // Creeks: each crossing of an open trail has stepping stones or a footbridge, and no pool sits on a trail.
  for (const pool of net.openPools(L)) for (const t of net.openTrails(L)) for (let s = 0; s <= net.lineLength(t.path); s += 0.5) {
    const { p: [x, z] } = net.alongLine(t.path, s);
    assert.ok(Math.hypot(x - pool.at[0], z - pool.at[1]) > pool.r + net.TRAIL_HALF - 0.6, `Level ${L}: a pool must not sit on trail ${t.from}-${t.to}`);
  }
}

// The network's shape: all joined up, three trails back to the river path, creeks crossing trails.
assert.equal(net.GLADES.length, 10, "There are ten glades");
assert.ok(net.TRAILS.filter((t) => (t.from === "path" || t.to === "path") && t.to !== "D").length >= 3, "At least three trails lead back to the river path");
for (const g of net.GLADES) assert.ok(net.TRAILS.filter((t) => t.from === g.id || t.to === g.id).length >= (g.landmark === "jetty" ? 1 : 2), `${g.name} joins at least two trails (no dead ends)`);
assert.equal(net.openCreeks(3).length, 0, "Level 3 has no creeks");
assert.equal(net.openCreeks(4).length, 2, "Level 4 adds two creeks");
assert.equal(net.openCreeks(5).length, 3, "Level 5 adds a third creek");
assert.ok(net.creekCrossings(4).length >= 1 && net.creekCrossings(5).length >= 3, "Trails cross the creeks on stepping stones or a footbridge");

console.log("Chance Hollow forest network and climb audit passed (Levels 3-6).");
