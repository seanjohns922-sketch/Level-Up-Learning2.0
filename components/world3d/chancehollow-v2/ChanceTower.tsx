"use client";
// The Chance Tower on the clifftop above the ledge, and the stair climb cut into the cliff below it.
// The tower is in view from the very first step at every level: dim and dark against the sky until
// Level 6, when its windows, lanterns and the great die on its crown light up and the climb opens.
// The stone, timber and glow are baked into the hollow's shared meshes (no new draw calls); only the
// slowly turning die, a ring of little dice and one light are drawn on their own.
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { hash01 } from "@/components/world3d/three-build-utils";
import { Baked, Baker, PIPS, type MatKey, type V3 } from "./ChanceKit";
import { buildCrystals, windowAt } from "./ChanceBuildings";
import { CLIMB, CLIMB_BACK, CLIMB_FLIGHTS, PLAZA_GAP, PLAZA_LOOKOUT, TOWER, flightBand, flightHeights } from "./chance-layout";

type Mats = Record<MatKey, THREE.Material>;

/** The tower's measurements (metres above the plaza): the drum, the shaft, the lantern gallery and the crowning die. */
export const TOWER_PARTS = { drum: 15, shaft: 15, gallery: 31.6, lantern: 5.2, die: 8 };
/** Height of the die's centre above the plaza (it stands on one corner in a gold cradle). */
export const TOWER_DIE_Y = TOWER_PARTS.gallery + 1 + TOWER_PARTS.lantern + 1.2 + (TOWER_PARTS.die * Math.sqrt(3)) / 2;
/** The very top of the tower (the die's upper corner). */
export const TOWER_TOP = TOWER_DIE_Y + (TOWER_PARTS.die * Math.sqrt(3)) / 2;

/** Tower colours: warm and bright at Level 6, cold and shadowed before (a silhouette on the clifftop). */
function towerPalette(lit: boolean) {
  return lit
    ? { wall: "#c9c2e0", trim: "#9f97be", slate: "#7b62b8", glow: "#ffd27a", glowB: "#f0abfc", rune: "#5eead4", window: "#ffc46b", banner: "#b4346d", pip: "#ffd36a" }
    : { wall: "#5f5a78", trim: "#4e4966", slate: "#3f3560", glow: "#3a3350", glowB: "#3a3350", rune: "#2f3a48", window: null, banner: "#3a2a4a", pip: "#5a4f70" };
}

/**
 * The Chance Tower, built into a baker with its base at the plaza's centre (`base` is the plaza height).
 * Front (+z) faces the hollow and the top of the climb.
 */
export function buildChanceTower(b: Baker, base: number, lit: boolean) {
  const p = towerPalette(lit), { drum, shaft, gallery, lantern } = TOWER_PARTS;
  b.at([TOWER.x, base, TOWER.z], 0, () => {
    buildPlaza(b, p.glow);
    // Octagonal plinth and steps up to the door.
    b.cyl("darkStone", TOWER.r + 1.6, TOWER.r + 2, 1.4, 8, [0, 0.7, 0], { r: [0, Math.PI / 8, 0], c: p.trim, tile: 2.6 });
    for (let s = 0; s < 3; s++) b.box("stone", [4.2 - s * 0.4, 0.45, 1], [0, 0.22 + s * 0.45, TOWER.r + 2.4 - s * 0.9], { c: "#a8a3b8", tile: 1.2 });
    // The drum and the shaft: eight-sided, banded with glowing runes.
    b.cyl("darkStone", TOWER.r - 0.2, TOWER.r, drum, 8, [0, 1.4 + drum / 2, 0], { r: [0, Math.PI / 8, 0], c: p.wall, tile: 2.6 });
    b.cyl("darkStone", TOWER.r - 1.1, TOWER.r - 0.4, shaft, 8, [0, 1.4 + drum + shaft / 2, 0], { r: [0, Math.PI / 8, 0], c: p.wall, tile: 2.6 });
    [1.4 + drum, 1.4 + drum * 0.5, 1.4 + drum + shaft * 0.5].forEach((y, k) => {
      const r = k === 2 ? TOWER.r - 0.65 : TOWER.r + 0.05;
      b.cyl("darkStone", r + 0.35, r + 0.35, 0.7, 8, [0, y, 0], { r: [0, Math.PI / 8, 0], c: p.trim });
      b.cyl("glow", r + 0.38, r + 0.38, 0.12, 8, [0, y + 0.5, 0], { r: [0, Math.PI / 8, 0], c: k === 1 ? p.glowB : p.rune });
      b.cyl("gold", r + 0.4, r + 0.4, 0.1, 8, [0, y - 0.4, 0], { r: [0, Math.PI / 8, 0] });
    });
    // Corner buttresses on the drum.
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; b.box("darkStone", [0.9, drum * 0.7, 0.9], [Math.sin(a) * (TOWER.r + 0.2), 1.4 + drum * 0.35, Math.cos(a) * (TOWER.r + 0.2)], { r: [0, a, 0], c: p.trim }); }
    // Arched windows up the tower, lit at Level 6, dark before.
    for (let f = 0; f < 5; f++) for (let q = 0; q < 4; q++) {
      const a = (q / 4) * Math.PI * 2 + Math.PI / 4 + (f % 2) * (Math.PI / 4), y = 5.5 + f * 5.4, r = y < 1.4 + drum ? TOWER.r - 0.1 : TOWER.r - 0.9;
      windowAt(b, Math.sin(a) * r, y, Math.cos(a) * r, 0.9, 1.9, 300 + f * 4 + q, { lit: p.window && (f + q) % 3 === 0 ? "#f0abfc" : p.window && (f + q) % 4 === 1 ? "#7ff5cf" : p.window, cottage: false, arched: true, side: a, frame: "#2a2838" });
    }
    // The great door (facing the hollow) under a gold arch, with a lantern each side.
    b.box("darkStone", [3.6, 5, 0.8], [0, 3.9, TOWER.r - 0.05], { c: p.trim });
    b.box("timber", [2.4, 3.6, 0.2], [0, 3.2, TOWER.r + 0.35], { c: lit ? "#7a3e8f" : "#2e2438" });
    b.box("timber", [1.7, 1.7, 0.2], [0, 5, TOWER.r + 0.35], { r: [0, 0, Math.PI / 4], c: lit ? "#7a3e8f" : "#2e2438" });
    b.torus("gold", 1.35, 0.14, [0, 5, TOWER.r + 0.45], { arc: Math.PI, seg: 16 });
    b.cyl("glow", 0.5, 0.5, 0.08, 16, [0, 5.4, TOWER.r + 0.47], { r: [Math.PI / 2, 0, 0], c: p.glow });
    [-1, 1].forEach((sx) => { b.box("metal", [0.08, 0.7, 0.08], [sx * 2.1, 4.6, TOWER.r + 0.7], { c: "#26262e" }); b.box("glow", [0.4, 0.55, 0.4], [sx * 2.1, 4.05, TOWER.r + 0.8], { c: p.glow }); b.cone("metal", 0.36, 0.3, 4, [sx * 2.1, 4.48, TOWER.r + 0.8], { r: [0, Math.PI / 4, 0], c: "#26262e" }); });
    // A spiral of little lanterns winding up the shaft.
    for (let k = 0; k < 46; k++) { const t = k / 46, a = t * Math.PI * 6, y = 2.6 + t * (drum + shaft - 2), r = (y < 1.4 + drum ? TOWER.r : TOWER.r - 0.75) + 0.35; b.box("glow", [0.22, 0.28, 0.22], [Math.sin(a) * r, y, Math.cos(a) * r], { c: k % 3 ? p.glow : p.glowB }); }
    // The lantern gallery on stepped corbels, with a balustrade and eight hanging lanterns.
    const gy = gallery;
    for (let q = 0; q < 3; q++) b.cyl("darkStone", TOWER.r - 0.9 + q * 0.75, TOWER.r - 1.3 + q * 0.75, 0.8, 8, [0, gy - 2.2 + q * 0.8, 0], { r: [0, Math.PI / 8, 0], c: q % 2 ? p.trim : p.wall });
    b.cyl("darkStone", TOWER.r + 1.4, TOWER.r + 1.1, 0.7, 16, [0, gy + 0.1, 0], { c: p.trim });
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; b.box("darkStone", [0.22, 1, 0.22], [Math.sin(a) * (TOWER.r + 1.15), gy + 0.95, Math.cos(a) * (TOWER.r + 1.15)], { c: p.trim }); }
    b.torus("darkStone", TOWER.r + 1.15, 0.14, [0, gy + 1.48, 0], { r: [Math.PI / 2, 0, 0], seg: 32, c: p.trim });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8, x = Math.sin(a) * (TOWER.r + 1.9), z = Math.cos(a) * (TOWER.r + 1.9);
      b.box("metal", [0.08, 0.08, 1.1], [Math.sin(a) * (TOWER.r + 1.4), gy - 0.1, Math.cos(a) * (TOWER.r + 1.4)], { r: [0, a, 0], c: "#26262e" });
      b.box("metal", [0.04, 0.6, 0.04], [x, gy - 0.45, z], { c: "#26262e" });
      b.box("glow", [0.5, 0.66, 0.5], [x, gy - 1.05, z], { c: k % 2 ? p.glow : p.glowB });
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => b.box("metal", [0.05, 0.72, 0.05], [x + sx * 0.27, gy - 1.05, z + sz * 0.27], { c: "#26262e" }));
      b.cone("metal", 0.46, 0.36, 4, [x, gy - 0.6, z], { r: [0, Math.PI / 4, 0], c: "#26262e" });
      // Long dice banners hang between the lanterns, a pip pattern down each.
      const ba = a + Math.PI / 8, bx = Math.sin(ba) * (TOWER.r - 0.3), bz = Math.cos(ba) * (TOWER.r - 0.3);
      if (k % 2 === 0) {
        b.plane("cloth", 1.6, 9, [bx, gy - 6.5, bz], { r: [0, ba, 0], c: p.banner });
        const face = PIPS[[6, 5, 4, 3][k / 2]];
        face.forEach(([u, v]) => b.cyl("glow", 0.16, 0.16, 0.05, 10, [bx + Math.sin(ba) * 0.05 + Math.cos(ba) * u * 0.42, gy - 4.5 + v * 0.42, bz + Math.cos(ba) * 0.05 - Math.sin(ba) * u * 0.42], { r: [Math.PI / 2, 0, -ba], c: p.pip }));
      }
    }
    // The lantern room: tall glass panes round a glowing core, under a ring of gold.
    const ly = gy + 0.5;
    b.cyl("glow", 2.6, 2.6, lantern - 0.6, 12, [0, ly + lantern / 2, 0], { c: lit ? "#ffe9b0" : "#2c2640" });
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; b.box("darkStone", [0.35, lantern, 0.35], [Math.sin(a) * 3.6, ly + lantern / 2, Math.cos(a) * 3.6], { c: p.trim }); b.plane("glass", 2.4, lantern - 0.5, [Math.sin(a + Math.PI / 8) * 3.35, ly + lantern / 2, Math.cos(a + Math.PI / 8) * 3.35], { r: [0, a + Math.PI / 8, 0] }); }
    b.cyl("darkStone", 4.3, 4.0, 0.6, 16, [0, ly + lantern + 0.3, 0], { c: p.trim });
    b.torus("gold", 4.2, 0.12, [0, ly + lantern + 0.66, 0], { r: [Math.PI / 2, 0, 0], seg: 32 });
    // The gold cradle that holds the die on its corner.
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; b.cyl("gold", 0.12, 0.18, 3.4, 6, [Math.sin(a) * 1.2, ly + lantern + 1.9, Math.cos(a) * 1.2], { r: [Math.cos(a) * -0.5, 0, Math.sin(a) * 0.5] }); }
  });
}

/**
 * The plaza round the tower: a wide round floor of flagstones, cut straight along its front where it
 * meets the top of the stair, with a railing all the way round (lanterns on every few posts) and a
 * railed lookout along the front over the hollow, open only where the stair arrives. Local to the tower.
 */
function buildPlaza(b: Baker, glow: string) {
  const R = TOWER.plaza, front = PLAZA_LOOKOUT - TOWER.z, gap = PLAZA_GAP.map((x) => x - TOWER.x);
  const outline = Array.from({ length: 72 }, (_, k) => { const a = (k / 72) * Math.PI * 2; return new THREE.Vector2(Math.sin(a) * R, -Math.min(Math.cos(a) * R, front)); });
  const floor = new THREE.ShapeGeometry(new THREE.Shape(outline), 1).rotateX(-Math.PI / 2);
  const uv = floor.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.5, uv.getY(i) / 2.5);
  b.add("flag", floor, new THREE.Matrix4().makeTranslation(0, 0.08, 0));
  // Railing posts and the rail between them; every fourth post carries a lantern.
  const posts: [number, number][] = [];
  for (let k = 0; k < 44; k++) { const a = (k / 44) * Math.PI * 2, z = Math.cos(a) * R; if (z < front - 0.4) posts.push([Math.sin(a) * R, z]); }
  const half = Math.sqrt(R * R - front * front);
  const lookout: [number, number][] = [];
  for (let x = -half; x <= half + 0.01; x += (2 * half) / 12) lookout.push([x, front]);
  const post = ([x, z]: [number, number], k: number) => {
    b.box("stone", [0.42, 1.05, 0.42], [x, 0.6, z], { c: "#9a96ae" });
    if (k % 4 === 1) { b.box("metal", [0.07, 1, 0.07], [x, 1.6, z], { c: "#26262e" }); b.box("glow", [0.32, 0.42, 0.32], [x, 2.2, z], { c: glow }); b.cone("metal", 0.3, 0.26, 4, [x, 2.55, z], { r: [0, Math.PI / 4, 0], c: "#26262e" }); }
  };
  const rail = ([x0, z0]: [number, number], [x1, z1]: [number, number]) => {
    if (Math.min(x0, x1) < gap[1] && Math.max(x0, x1) > gap[0] && Math.abs(z0 - front) < 0.01 && Math.abs(z1 - front) < 0.01) return; // the stair's way in
    const l = Math.hypot(x1 - x0, z1 - z0);
    b.box("timber", [0.14, 0.14, l], [(x0 + x1) / 2, 1.05, (z0 + z1) / 2], { r: [0, Math.atan2(x1 - x0, z1 - z0), 0], c: "#6a4528" });
    b.box("timber", [0.08, 0.08, l], [(x0 + x1) / 2, 0.55, (z0 + z1) / 2], { r: [0, Math.atan2(x1 - x0, z1 - z0), 0], c: "#5a3a22" });
  };
  posts.forEach((q, k) => { post(q, k); if (k) rail(posts[k - 1], q); });
  lookout.filter(([x]) => x < gap[0] - 0.2 || x > gap[1] + 0.2).forEach((q, k) => post(q, k + 1));
  for (let k = 1; k < lookout.length; k++) rail(lookout[k - 1], lookout[k]);
  // Join the round railing to the lookout at both ends.
  rail(posts[0], lookout[lookout.length - 1]); rail(posts[posts.length - 1], lookout[0]);
}

/** The die on the tower's crown, standing on one corner: white with glowing pips at Level 6, shadowed before. */
function dieGeometry(lit: boolean) {
  const b = new Baker(), s = TOWER_PARTS.die, p = towerPalette(lit);
  b.box("white", [s, s, s], [0, 0, 0], { c: lit ? "#fff4e6" : "#5b5670" });
  // Rounded edges: a thin bevel strip along each edge.
  const faces: [V3, V3, V3, number][] = [[[1, 0, 0], [0, 0, -1], [0, 1, 0], 2], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 5], [[0, 1, 0], [1, 0, 0], [0, 0, -1], 3], [[0, -1, 0], [1, 0, 0], [0, 0, 1], 4], [[0, 0, 1], [1, 0, 0], [0, 1, 0], 1], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], 6]];
  faces.forEach(([n, u, v, value]) => PIPS[value].forEach(([a, c]) => {
    const at: V3 = [n[0] * (s / 2 + 0.03) + (u[0] * a + v[0] * c) * s * 0.27, n[1] * (s / 2 + 0.03) + (u[1] * a + v[1] * c) * s * 0.27, n[2] * (s / 2 + 0.03) + (u[2] * a + v[2] * c) * s * 0.27];
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n));
    b.add("glow", new THREE.CylinderGeometry(s * 0.09, s * 0.09, 0.06, 18), new THREE.Matrix4().compose(new THREE.Vector3(...at), q, new THREE.Vector3(1, 1, 1)), p.pip);
  }));
  return b.build();
}

/** Little dice circling the crown at Level 6: one instanced mesh. */
function OrbitingDice({ at, count }: { at: V3; count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.BoxGeometry(1.2, 1.2, 1.2), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) m.setColorAt(i, c.set(["#ffd36a", "#f0abfc", "#5eead4", "#fff4e6"][i % 4]));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [count]);
  useFrame(({ clock }) => {
    const m = ref.current; if (!m) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const a = t * 0.35 + (i / count) * Math.PI * 2, r = 10 + Math.sin(t * 0.6 + i) * 0.8;
      dummy.position.set(at[0] + Math.sin(a) * r, at[1] + Math.sin(t * 0.9 + i * 1.3) * 1.6, at[2] + Math.cos(a) * r);
      dummy.rotation.set(t * 0.8 + i, t * 0.6 + i * 2, 0);
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, undefined, count]} frustumCulled={false}><meshBasicMaterial toneMapped={false} /></instancedMesh>;
}

/**
 * What moves on the tower: the crowning die turning slowly on its corner, the ring of little dice
 * (Level 6) and its one light (always there, so the scene's lighting never recompiles; dim before Level 6).
 */
export function ChanceTowerLife({ base, lit, mats }: { base: number; lit: boolean; mats: Mats }) {
  const die = useRef<THREE.Group>(null);
  const geos = useMemo(() => dieGeometry(lit), [lit]);
  // Stand the die on a corner: its (1,1,1) diagonal points straight up.
  const corner = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(0, 1, 0)), []);
  useFrame((_, d) => { if (die.current) die.current.rotation.y += d * (lit ? 0.22 : 0.05); });
  const top: V3 = [TOWER.x, base + TOWER_DIE_Y, TOWER.z];
  return (
    <>
      <group ref={die} position={top}><group quaternion={corner}><Baked geos={geos} mats={mats} /></group></group>
      {lit ? <OrbitingDice at={top} count={12} /> : null}
      <pointLight position={[TOWER.x, base + 16, TOWER.z + TOWER.r + 9]} color={lit ? "#ffd27a" : "#6d5aa0"} intensity={lit ? 170 : 18} distance={75} decay={1.3} />
    </>
  );
}

/* ───────────── The climb ───────────── */

const STEP_RUN = 0.55;

/**
 * The switchback stair cut into the cliff (Levels 5 and 6): stone flights with a parapet on the
 * drop side, landings at the turns, rock walls either side and lanterns on the landings. At Level 5
 * it is closed (unlit, with a locked gate at the foot); at Level 6 it is open and lit.
 * Rock goes into `rock` (the cliff's own material), trim and lights into `b`.
 */
export function buildClimb(b: Baker, rock: Baker, H: number, open: boolean, ground: (x: number, z: number) => number) {
  const flights = flightHeights(H), stone = "#a29db8", edge = "#8f8aa4", lamp = open ? "#ffc46b" : "#3a3350";
  const column = (x0: number, x1: number, z0: number, z1: number, top: number, c = stone) => rock.box("darkStone", [Math.abs(x1 - x0), top + 1.2, Math.abs(z1 - z0)], [(x0 + x1) / 2, (top - 1.2) / 2, (z0 + z1) / 2], { c, tile: 2.4 });
  const lantern = (x: number, y: number, z: number) => {
    b.box("timber", [0.18, 1.8, 0.18], [x, y + 0.9, z], { c: "#5a3a22" });
    b.box("glow", [0.34, 0.44, 0.34], [x, y + 2.05, z], { c: lamp });
    b.cone("metal", 0.32, 0.28, 4, [x, y + 2.42, z], { r: [0, Math.PI / 4, 0], c: "#26262e" });
  };
  // Parapet stones along the drop, each topped with a thin glowing rail so the zigzag reads from the whole hollow at Level 6.
  const parapet = (xa: number, xb: number, top: number, zf: number) => {
    rock.box("darkStone", [Math.abs(xb - xa) + 0.05, 0.85, 0.42], [(xa + xb) / 2, top + 0.42, zf - 0.22], { c: edge, tile: 1.2 });
    b.box("glow", [Math.abs(xb - xa) + 0.06, 0.08, 0.14], [(xa + xb) / 2, top + 0.88, zf - 0.22], { c: open ? "#ffcf7a" : "#2c2838" });
  };
  flights.forEach(({ x0, x1, h0, h1 }, k) => {
    const { zf, zb } = flightBand(k), n = Math.max(2, Math.round(Math.abs(x1 - x0) / STEP_RUN)), last = k === flights.length - 1;
    // The steps, each a stone block down to the ledge, with parapet stones along the drop.
    for (let i = 0; i < n; i++) {
      const xa = x0 + ((x1 - x0) * i) / n, xb = x0 + ((x1 - x0) * (i + 1)) / n, top = h0 + ((h1 - h0) * (i + 0.5)) / n + 0.1;
      column(xa, xb, zf, zb, top, i % 2 ? stone : "#9a95b0");
      rock.box("darkStone", [Math.abs(xb - xa) + 0.04, 0.1, CLIMB.band - 0.5], [(xa + xb) / 2, top + 0.05, (zf + zb) / 2 - 0.2], { c: "#c9c5da", tile: 1 });
      parapet(xa, xb, top, zf);
      // Moss and ivy hanging down the rock face below the parapet.
      if (i % 5 === 2) b.blob("moss", 0.7 + hash01(k * 50 + i, 1) * 0.5, [(xa + xb) / 2, top - 1.2 - hash01(k * 50 + i, 2) * 2.5, zf + 0.15], { c: hash01(k * 50 + i, 3) < 0.2 ? "#b45a8c" : "#3f7a49", detail: 0, s: [1.1, 2.2, 0.45] });
    }
    // Beyond each end: a landing level with it (with a lantern and, at the high end, a parapet over the drop), or rock.
    const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
    const fill = (xa: number, xb: number, h: number) => { if (xb - xa > 0.05) column(xa, xb, zf, zb, h, "#8d88a2"); };
    [[-CLIMB.half, lo], [hi, CLIMB.half]].forEach(([xa, xb]) => {
      const end = xa < lo ? lo : hi, high = end === x1, endH = high ? h1 : h0, side = Math.sign(end) || 1;
      if (Math.abs(end) >= CLIMB.landing) {
        fill(xa, xb, endH + 0.1);
        if (high) { parapet(xa, xb, endH + 0.1, zf); if (!last) lantern(side * (CLIMB.half - 0.4), endH + 0.1, zf - 0.35); }
      } else if (k === 0 && !high) {
        // The foot of the first flight: a flat stone apron off the ledge, then rock.
        fill(xa, x0 + 2.5, 0.1);
        for (let x = x0 + 2.5; x < xb - 0.01; x += 1) fill(x, Math.min(xb, x + 1), ground(x + 0.5, zb - 1.5));
      } else fill(xa, xb, last ? H - 0.05 : ground((xa + xb) / 2, zb - 1.5));
    });
  });
  // The foot of the stair on the ledge: two braziers, and the plaza's edge at the top.
  const f0 = flights[0];
  [[f0.x0 - 0.6, 0], [f0.x0 + 3.1, 0]].forEach(([x, y]) => { rock.box("darkStone", [0.9, 1.2, 0.9], [x, y + 0.5, CLIMB.front + 0.6], { c: edge }); b.box("glow", [0.55, 0.3, 0.55], [x, y + 1.25, CLIMB.front + 0.6], { c: open ? "#ffb347" : "#3a3350" }); });
  // A cap of rock behind the top flight, up to the plaza.
  column(-CLIMB.half, CLIMB.half, CLIMB_BACK, CLIMB_BACK - 5, H - 0.05, "#8d88a2");
  // The rock walls either side of the cut, ragged at the top and hung with moss.
  [-1, 1].forEach((side) => {
    for (let s = 0; s < 5; s++) {
      const z0 = CLIMB.front + 0.8 - s * 4.3, z1 = z0 - 4.4, top = H + 0.5 + hash01(s * 7 + side, 1) * 2.4;
      column(side * CLIMB.half, side * CLIMB.walls, z0, z1, top, s % 2 ? "#8a86a0" : "#7f7b96");
      if (s % 2 === 0) buildCrystals(b, side * (CLIMB.half + 0.2), z0 - 2.2, 1.1, 900 + s * 3 + side, open ? (side > 0 ? "#e255f5" : "#3fe0d0") : "#3a3350", H * (0.3 + s * 0.12));
      for (let m = 0; m < 3; m++) b.blob("moss", 1 + hash01(s * 9 + m, 2) * 0.8, [side * (CLIMB.half + 0.3), top - 2 - m * 9 - hash01(s + m, 3) * 4, z0 - 2], { c: "#3f7a49", detail: 0, s: [0.5, 1.8, 1.2] });
    }
  });
}

/** The closed gate at the foot of the stair (Level 5): stone posts, oak boards and a chain. */
export function buildClimbGate(b: Baker) {
  const x0 = CLIMB_FLIGHTS[0][0] - 0.3, x1 = CLIMB_FLIGHTS[0][0] + 2.8, z = CLIMB.front + 0.35, mid = (x0 + x1) / 2;
  [x0, x1].forEach((x) => { b.box("stone", [0.6, 2.8, 0.6], [x, 1.4, z], { c: "#9a96ae" }); b.sphere("stone", 0.38, [x, 2.95, z], { c: "#b4b0c8" }); });
  for (let k = 0; k < 6; k++) b.box("timber", [0.42, 1.9, 0.12], [x0 + 0.55 + k * ((x1 - x0 - 1.1) / 5), 1.15, z], { c: k % 2 ? "#6a4528" : "#7a4e2c" });
  [0.6, 1.75].forEach((y) => b.box("timber", [x1 - x0 - 0.5, 0.18, 0.16], [mid, y, z + 0.1], { c: "#5a3a22" }));
  b.box("timber", [0.16, 2.3, 0.14], [mid, 1.2, z + 0.12], { r: [0, 0, 0.9], c: "#5a3a22" });
  for (let k = 0; k < 9; k++) b.torus("metal", 0.12, 0.035, [x0 + 0.4 + k * ((x1 - x0 - 0.8) / 8), 1.25 - Math.sin((k / 8) * Math.PI) * 0.25, z + 0.24], { seg: 8, r: [0, k % 2 ? Math.PI / 2 : 0, 0], c: "#3a3a44" });
  b.box("metal", [0.32, 0.4, 0.14], [mid, 1.05, z + 0.3], { c: "#c9a227" });
}
