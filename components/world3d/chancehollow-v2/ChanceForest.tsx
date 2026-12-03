"use client";
// the enchanted forest that Chance Hollow sits in. One winding lantern path
// runs from the spawn bridge, through the village, past three forest clearings (one per district),
// over the moat river and up to the cliff where the castle stands. Everything repeated (trees,
// ferns, mushrooms, rocks, lily pads) is instanced so the whole forest costs a handful of draw calls.
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import { Baker, grassTexture, waterTex, type MatKey, type V3 } from "./ChanceKit";

export type V2 = [number, number];
type Mats = Record<MatKey, THREE.Material>;
const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;

/* ───────────── Layout: the moat river, the path, the clearings and the cliff ───────────── */

/** The river loops right round the hollow: an ellipse centred north of spawn. */
export const RIVER = { cz: -62, rx: 84, rz: 92, half: 6 };
/** Signed distance (roughly, measured along the radius) from the river's centre line: negative inside the hollow. */
export function riverDist(x: number, z: number) {
  const dx = x / RIVER.rx, dz = (z - RIVER.cz) / RIVER.rz, e = Math.max(1e-4, Math.hypot(dx, dz));
  return Math.hypot(x, z - RIVER.cz) * (1 - 1 / e);
}
/** The river's outer bank on the north side, at x. */
const riverNorthOuter = (x: number) => RIVER.cz - RIVER.rz * Math.sqrt(Math.max(0, 1 - (x / RIVER.rx) ** 2)) - RIVER.half - 2;

/** A point on the inside bank, `inset` metres in from the river's centre line, `a` radians round the loop (0 south, π/2 east, π north). */
export function bankPoint(a: number, inset: number): V2 {
  const cx = Math.sin(a) * RIVER.rx, cz = Math.cos(a) * RIVER.rz, f = 1 - inset / Math.hypot(cx, cz);
  return [cx * f, RIVER.cz + cz * f];
}

/**
 * The riverside trail: one path that follows the inside bank of the river up the east side of the
 * hollow, bends west round the top of the loop and crosses the north bridge to the ledge under the
 * cliff tower. The river is always on your right and the tower is always ahead.
 */
export const PATH: V2[] = [
  ...Array.from({ length: 22 }, (_, k) => bankPoint(Math.PI * (0.36 + (k / 21) * 0.5), 13)),
  [12, -137.5], [3.5, -140.5], [0, -145], [0, -166],
];
export const PATH_HALF = 3;
export const SPUR_HALF = 2.6;
export const NORTH_BRIDGE = { z0: -145, z1: -163 };
export const SOUTH_BRIDGE = { z0: 21, z1: 39 };
export const LEDGE = { x: 0, z: -171, r: 9 };

/** The path's direction at arc length s, and the unit normal pointing away from the river (into the hollow). */
function inward(s: number) {
  const { p, dir } = pointAt(PATH, s);
  const n: V2 = [dir[1], -dir[0]];
  return riverDist(p[0] + n[0], p[1] + n[1]) < riverDist(p[0] - n[0], p[1] - n[1]) ? { p, dir, n } : { p, dir, n: [-n[0], -n[1]] as V2 };
}
/** Arc length along the path where the explorer starts, and where the north bridge begins. */
export const SPAWN_S = 8;
export const BRIDGE_S = pathLength(PATH.slice(0, -1));
const spawnAt = pointAt(PATH, SPAWN_S).p;
export const SPAWN: V3 = [spawnAt[0], 0.75, spawnAt[1]];

/** The start green with the Lucky Tree and a small hamlet: just inland from the spawn, behind and left of the view up the river. */
export const VILLAGE = (() => { const { p, n } = inward(SPAWN_S - 4); return { x: p[0] + n[0] * 17, z: p[1] + n[1] * 17, r: 12 }; })();

/** The open riverside meadow: everything between the trail and the line from the spawn to the tower stays clear of trees. */
const VISTA_A: V2 = [SPAWN[0], SPAWN[2] + 6], VISTA_B: V2 = [0, -152];
export function inVista(x: number, z: number) {
  if (riverDist(x, z) > -RIVER.half - 2 || z > VISTA_A[1] + 4) return false;
  const dx = VISTA_B[0] - VISTA_A[0], dz = VISTA_B[1] - VISTA_A[1];
  return ((z - VISTA_A[1]) * dx - (x - VISTA_A[0]) * dz) / Math.hypot(dx, dz) > -12;
}

export type Clearing = { x: number; z: number; r: number; gate: V2; ry: number; junction: V2; seg: number };
/** The three week stops sit in path order, a quarter, a half and spread evenly up the trail to the bridge. */
const STOP_FRACTIONS = [0.27, 0.56, 0.85];

/** Nearest point on the path polyline (and which segment it lies on). */
export function nearestOnPath(x: number, z: number) {
  let best = { d: Infinity, p: [0, 0] as V2, seg: 0, t: 0 };
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], vx = bx - ax, vz = bz - az;
    const t = THREE.MathUtils.clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
    const px = ax + vx * t, pz = az + vz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { d, p: [px, pz], seg: i, t };
  }
  return best;
}
/**
 * Each week stop is a small walled plaza right beside the trail on the meadow side: its gate faces
 * the path a few steps off the edge, so you walk straight past it and never into it.
 */
export const CLEARINGS: Clearing[] = STOP_FRACTIONS.map((f) => {
  const { p, n } = inward(SPAWN_S + (BRIDGE_S - SPAWN_S) * f), r = 11, off = PATH_HALF + 5;
  const gate: V2 = [p[0] + n[0] * off, p[1] + n[1] * off];
  return { x: gate[0] + n[0] * r, z: gate[1] + n[1] * r, r, gate, ry: Math.atan2(-n[0], -n[1]), junction: p, seg: nearestOnPath(p[0], p[1]).seg };
});

/** Distance from the trail's centre line. */
export const pathDist = (x: number, z: number) => nearestOnPath(x, z).d;

function segDist(x: number, z: number, a: V2, b: V2) {
  const vx = b[0] - a[0], vz = b[1] - a[1];
  const t = THREE.MathUtils.clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
  return Math.hypot(x - (a[0] + vx * t), z - (a[1] + vz * t));
}
/** How far outside the walkable ground a point is (negative = inside): paths, spurs, village, clearings, ledge. */
export function walkDist(x: number, z: number) {
  let d = Math.hypot(x - VILLAGE.x, z - VILLAGE.z) - VILLAGE.r;
  d = Math.min(d, Math.hypot(x - LEDGE.x, z - LEDGE.z) - LEDGE.r);
  for (let i = 0; i < PATH.length - 1; i++) d = Math.min(d, segDist(x, z, PATH[i], PATH[i + 1]) - PATH_HALF);
  for (const c of CLEARINGS) { d = Math.min(d, Math.hypot(x - c.x, z - c.z) - c.r, segDist(x, z, c.junction, c.gate) - SPUR_HALF); }
  return d;
}

/** Distance outside the open ground (path, village, ledge) and, separately, outside the gated clearings and their spurs. */
export function walkParts(x: number, z: number) {
  let open = Math.min(Math.hypot(x - VILLAGE.x, z - VILLAGE.z) - VILLAGE.r, Math.hypot(x - LEDGE.x, z - LEDGE.z) - LEDGE.r);
  for (let i = 0; i < PATH.length - 1; i++) open = Math.min(open, segDist(x, z, PATH[i], PATH[i + 1]) - PATH_HALF);
  let gated = Infinity;
  for (const c of CLEARINGS) gated = Math.min(gated, Math.hypot(x - c.x, z - c.z) - c.r, segDist(x, z, c.junction, c.gate) - SPUR_HALF);
  return { open, gated };
}

/** The cliff face line: a deep alcove behind the ledge, hugging the river's far bank either side. */
export function cliffFace(x: number) {
  const a = Math.abs(x), side = Math.min(-150, riverNorthOuter(x));
  return lerp(-182, side, smooth(a, 13, 30)) + Math.sin(x * 0.31) * 1.4 + Math.sin(x * 0.83 + 1) * 0.7;
}

/** Ground height: gentle forest floor, the river channel, slopes rising beyond the moat, and the cliff. */
export function terrainHeight(H: number, x: number, z: number) {
  const d = riverDist(x, z);
  let h = (Math.sin(x * 0.07) + Math.cos(z * 0.06 + x * 0.02)) * 0.3 + Math.sin(x * 0.19 + z * 0.13) * 0.12;
  const bank = RIVER.half + 2.5, rd = Math.abs(d);
  if (rd < bank) h = lerp(-2.6, h, smooth(rd, RIVER.half - 1.5, bank));
  if (d > bank) {
    const ledge = z < -146 && z > -186 && Math.abs(x) < 24 ? 0 : 1;
    h += Math.min(34, Math.pow(d - bank, 1.3) * 0.28) * ledge + Math.sin(x * 0.11 + z * 0.07) * Math.min(3, (d - bank) * 0.1);
  }
  const f = cliffFace(x);
  if (z < f + 1.5) {
    const t = smooth(-z, -(f + 1.5), -(f - 3.5));
    h = Math.max(h, lerp(h, H + Math.sin(x * 0.13) * 1.5 + Math.cos(z * 0.1) * 1.2, t));
  }
  return h;
}

/** A point along the path polyline by arc length, and the total length. */
export function pathLength(pts: V2[]) { let s = 0; for (let i = 0; i < pts.length - 1; i++) s += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); return s; }
export function pointAt(pts: V2[], s: number): { p: V2; dir: V2 } {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
    if (s <= l || i === pts.length - 2) { const t = THREE.MathUtils.clamp(s / l, 0, 1); return { p: [ax + (bx - ax) * t, az + (bz - az) * t], dir: [(bx - ax) / l, (bz - az) / l] }; }
    s -= l;
  }
  return { p: pts[pts.length - 1], dir: [0, -1] };
}

/* ───────────── Textures ───────────── */

const TEX = new Map<string, THREE.Texture>();
const cached = (k: string, make: () => THREE.Texture) => { let t = TEX.get(k); if (!t) { t = make(); TEX.set(k, t); } return t; };

/** A worn earth path with pebbles and fallen leaves; soft edges blend into the moss. */
export const pathTexture = () => cached("path", () => canvasTexture(256, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, "rgba(120,96,70,0)"); grad.addColorStop(0.14, "rgba(160,128,92,0.97)"); grad.addColorStop(0.86, "rgba(160,128,92,0.97)"); grad.addColorStop(1, "rgba(120,96,70,0)");
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const x = w * (0.12 + hash01(i, 1) * 0.76), y = hash01(i, 2) * h, r = 1 + hash01(i, 3) * 4, v = hash01(i, 4);
    g.fillStyle = v > 0.85 ? "rgba(214,196,170,0.7)" : v > 0.6 ? "rgba(70,52,38,0.55)" : v > 0.5 ? "rgba(196,90,70,0.5)" : v > 0.42 ? "rgba(214,160,60,0.5)" : "rgba(150,120,90,0.4)";
    g.beginPath(); g.ellipse(x, y, r * (v > 0.42 && v < 0.6 ? 2 : 1), r, hash01(i, 5) * 3, 0, Math.PI * 2); g.fill();
  }
  // Flat stepping stones down the middle.
  for (let i = 0; i < 10; i++) { const y = (i + 0.5) * (h / 10), x = w / 2 + (hash01(i, 7) - 0.5) * 50; g.fillStyle = "rgba(190,180,186,0.9)"; g.beginPath(); g.ellipse(x, y, 34 + hash01(i, 8) * 14, 18 + hash01(i, 9) * 8, hash01(i, 10), 0, Math.PI * 2); g.fill(); g.strokeStyle = "rgba(60,50,50,0.5)"; g.lineWidth = 3; g.stroke(); }
}, { repeat: [1, 1], anisotropy: 8 }));

const BANNER_TEX = new Map<string, THREE.CanvasTexture>();
/** A big hanging week banner: "WEEKS 1–2", the district name and a state stripe. */
export function bannerTexture(top: string, name: string, colour: string, state: "locked" | "current" | "completed") {
  const k = `${top}|${name}|${colour}|${state}`;
  const hit = BANNER_TEX.get(k);
  if (hit) return hit;
  const t = canvasTexture(256, 512, (g, w, h) => {
    const body = state === "locked" ? "#3b3346" : state === "completed" ? "#1f6b52" : colour;
    g.fillStyle = body; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.86); g.lineTo(w / 2, h); g.lineTo(0, h * 0.86); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,0.14)"; g.fillRect(0, 0, w, 26);
    g.strokeStyle = "#f6d27a"; g.lineWidth = 8; g.stroke();
    g.textAlign = "center"; g.fillStyle = "#fff7e6"; g.font = "900 46px ui-rounded, system-ui, sans-serif";
    g.fillText(top.split(" ")[0], w / 2, 92);
    g.font = "900 108px ui-rounded, system-ui, sans-serif"; g.fillText(top.split(" ").slice(1).join(" "), w / 2, 200);
    g.font = "800 30px ui-rounded, system-ui, sans-serif";
    const words = name.split(" "); let line = "", y = 268;
    words.forEach((wd) => { if ((line + wd).length > 12) { g.fillText(line.trim(), w / 2, y); y += 36; line = ""; } line += wd + " "; });
    g.fillText(line.trim(), w / 2, y);
    g.font = "900 30px ui-rounded, system-ui, sans-serif"; g.fillStyle = state === "locked" ? "#c4b5fd" : "#fde68a";
    g.fillText(state === "locked" ? "🔒 FOGGED" : state === "completed" ? "★ RESTORED" : "▶ GO HERE", w / 2, h * 0.8);
  });
  BANNER_TEX.set(k, t);
  return t;
}

/* ───────────── Instancing helpers ───────────── */

/** One instanced mesh per material, from a Baker-built model, placed by `matrices`. */
export function InstancedModel({ geos, mats, matrices, tints }: { geos: Map<MatKey, THREE.BufferGeometry>; mats: Mats; matrices: THREE.Matrix4[]; tints?: THREE.Color[] }) {
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  if (!matrices.length) return null;
  return <>{[...geos.entries()].map(([k, g]) => <InstancedSet key={k} geo={g} mat={mats[k]} matrices={matrices} tints={k === "leaf" || k === "cloth" ? tints : undefined} />)}</>;
}
function InstancedSet({ geo, mat, matrices, tints }: { geo: THREE.BufferGeometry; mat: THREE.Material; matrices: THREE.Matrix4[]; tints?: THREE.Color[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    matrices.forEach((x, i) => m.setMatrixAt(i, x));
    tints?.forEach((c, i) => m.setColorAt(i, c));
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [matrices, tints]);
  return <instancedMesh ref={ref} args={[geo, mat, matrices.length]} />;
}
const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
export const place = (x: number, y: number, z: number, ry: number, s: number, sy = s, tilt = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(tmpE.set(tilt, ry, tilt * 0.6)), new THREE.Vector3(s, sy, s));

/* ───────────── Tree models (built once, drawn hundreds of times) ───────────── */

/** An ancient giant: flared trunk, buttress roots, mossy shelves, glowing fungi, vines and a huge canopy. ~24 m tall at scale 1. */
function giantModel(seed: number) {
  const b = new Baker();
  const lean = (hash01(seed, 1) - 0.5) * 0.06;
  b.cyl("bark", 2.0, 3.4, 3, 10, [0, 1.5, 0], { c: "#b5a294" });
  b.cyl("bark", 1.15, 2.0, 17, 10, [0, 11.5, 0], { r: [lean, 0, lean], c: "#c7b6a8", tile: 3 });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + seed;
    b.cyl("bark", 0.25, 1.05, 5.2, 5, [Math.sin(a) * 2.6, 0.9, Math.cos(a) * 2.6], { r: [Math.cos(a) * 1.15, 0, -Math.sin(a) * 1.15], c: "#a89486" });
  }
  // Moss collars and bracket fungi (the glowing ones light the path at night).
  b.blob("moss", 2.3, [0, 0.6, 0], { c: "#3d7a43", detail: 0, s: [1.5, 0.35, 1.5] });
  for (let k = 0; k < 4; k++) { const a = k * 1.7 + seed, y = 3 + k * 2.6; b.blob("moss", 0.9, [Math.sin(a) * 1.7, y, Math.cos(a) * 1.7], { c: "#3f8a4a", detail: 0, s: [0.6, 1.6, 0.6] }); }
  for (let k = 0; k < 5; k++) { const a = k * 2.3 + seed * 3, y = 2 + k * 1.4; b.cyl("glow", 0.55, 0.55, 0.12, 7, [Math.sin(a) * 1.95, y, Math.cos(a) * 1.95], { c: k % 2 ? "#5eead4" : "#f9a8d4" }); }
  // Branches and the canopy.
  const clumps: V3[] = [[0, 26, 0]];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + seed * 0.7, y = 15.5 + (k % 3) * 2.2, r = 6.5 + hash01(seed * 5 + k, 2) * 2;
    b.cyl("bark", 0.3, 0.7, r + 1, 6, [Math.sin(a) * r * 0.45, y + 1.6, Math.cos(a) * r * 0.45], { r: [Math.cos(a) * 1.05, 0, -Math.sin(a) * 1.05], c: "#b8a698" });
    clumps.push([Math.sin(a) * r, y + 4.2, Math.cos(a) * r]);
  }
  clumps.forEach((p, k) => {
    b.blob("leaf", k === 0 ? 7 : 5.4 + hash01(seed * 9 + k, 3) * 1.4, p, { c: k % 2 ? "#ffffff" : "#e2efe6", detail: 1, s: [1, 0.66, 1] });
    if (k) b.blob("leaf", 3.4, [p[0] * 0.75, p[1] + 2.6, p[2] * 0.75], { c: "#f3fbf5", detail: 0, s: [1, 0.7, 1] });
  });
  // Hanging vines.
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + seed, r = 5.5 + (k % 3) * 1.2, len = 4 + hash01(seed + k, 6) * 6;
    b.box("cloth", [0.18, len, 0.02], [Math.sin(a) * r, 18 - len / 2, Math.cos(a) * r], { r: [0, a, 0], c: "#5d8f55" });
  }
  return b.build();
}

/** A forest tree: slimmer trunk, a few leaf clumps. Cheap enough to fill the whole hollow. */
function forestModel(seed: number) {
  const b = new Baker();
  b.cyl("bark", 0.32, 0.6, 9, 6, [0, 4.5, 0], { c: "#c4b2a4" });
  const n = 4;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + seed, r = 1.6 + hash01(seed * 3 + k, 1) * 1.2;
    b.blob("leaf", 2.4 + hash01(seed * 3 + k, 2) * 1, [Math.sin(a) * r, 8.4 + hash01(seed + k, 3) * 2.4, Math.cos(a) * r], { c: k % 2 ? "#ffffff" : "#e6f0e8", detail: 0 });
  }
  b.blob("leaf", 3, [0, 11.2, 0], { c: "#f4fbf6", detail: 0, s: [1, 0.9, 1] });
  return b.build();
}

/** A broad old oak: thick short trunk, wide dense rounded crown. */
function oakModel(seed: number) {
  const b = new Baker();
  b.cyl("bark", 0.7, 1.2, 6, 8, [0, 3, 0], { c: "#b09e90" });
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + seed; b.cyl("bark", 0.22, 0.5, 4.4, 5, [Math.sin(a) * 1.4, 6.6, Math.cos(a) * 1.4], { r: [Math.cos(a) * 0.8, 0, -Math.sin(a) * 0.8], c: "#b09e90" }); }
  b.blob("leaf", 5.2, [0, 10, 0], { c: "#ffffff", detail: 0, s: [1.25, 0.75, 1.25] });
  b.blob("leaf", 3.6, [0, 12.6, 0.6], { c: "#f3f8f4", detail: 0 });
  b.blob("leaf", 3.4, [2.6, 8.6, 1.2], { c: "#e6f0e8", detail: 0 });
  b.blob("leaf", 3.2, [-2.4, 8.8, -1.6], { c: "#eef6f0", detail: 0 });
  return b.build();
}

/** A pale birch: thin white trunk with dark marks and a light airy crown. */
function birchModel() {
  const b = new Baker();
  b.cyl("bark", 0.18, 0.3, 11, 6, [0, 5.5, 0], { c: "#f4efe6" });
  for (let k = 0; k < 6; k++) b.box("metal", [0.32, 0.08, 0.32], [0, 1.2 + k * 1.6, 0], { r: [0, k, 0], c: "#2a2a30" });
  [[0, 11, 0, 2.4], [1.2, 9.2, 0.4, 1.9], [-1, 8.6, -0.6, 1.8], [0.3, 7.2, 1, 1.5]].forEach(([x, y, z, r]) => b.blob("leaf", r, [x, y, z], { c: "#ffffff", detail: 0, s: [1, 1.2, 1] }));
  return b.build();
}

/** A tall fir for the slopes and the cliff top. */
function pineModel() {
  const b = new Baker();
  b.cyl("bark", 0.25, 0.45, 3, 5, [0, 1.5, 0], { c: "#b8a89c" });
  for (let k = 0; k < 4; k++) b.cone("leaf", 3.3 - k * 0.7, 3.6, 7, [0, 3.2 + k * 2.2, 0], { c: k % 2 ? "#cfe0d8" : "#e3efe8" });
  return b.build();
}

/** A fern: eight arching fronds. */
function fernModel() {
  const b = new Baker();
  const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.quadraticCurveTo(0.32, 0.8, 0, 1.9); leaf.quadraticCurveTo(-0.32, 0.8, 0, 0);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + (k % 2) * 0.2, tilt = 0.75 + (k % 3) * 0.18;
    const g = new THREE.ShapeGeometry(leaf, 2);
    b.add("cloth", g, new THREE.Matrix4().compose(new THREE.Vector3(0, 0.05, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + tilt, a, 0, "YXZ")), new THREE.Vector3(1, 1, 1)), k % 2 ? "#4f9a55" : "#3b8048");
  }
  return b.build();
}

/** A ring of glowing toadstools. */
function mushroomModel() {
  const b = new Baker();
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7, r = 0.4 + (k % 2) * 0.5, h = 0.35 + (k % 3) * 0.3;
    b.cyl("white", 0.06, 0.09, h, 5, [Math.sin(a) * r, h / 2, Math.cos(a) * r], { c: "#efe6d8" });
    b.add("glow", new THREE.SphereGeometry(0.26 + h * 0.25, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().makeTranslation(Math.sin(a) * r, h, Math.cos(a) * r), "#ffffff");
  }
  return b.build();
}

/** A mossy boulder. */
function rockModel() {
  const b = new Baker();
  b.blob("stone", 1, [0, 0.25, 0], { c: "#7d8090", detail: 0, s: [1.25, 0.75, 1] });
  b.blob("moss", 0.75, [0, 0.62, 0], { c: "#4f8f55", detail: 0, s: [1.3, 0.35, 1.1] });
  return b.build();
}

/** A fallen mossy log. */
function logModel() {
  const b = new Baker();
  b.cyl("bark", 0.55, 0.65, 7, 8, [0, 0.5, 0], { r: [0, 0, Math.PI / 2], c: "#a08c7c" });
  b.blob("moss", 0.8, [0.8, 0.95, 0], { c: "#4a8f4f", detail: 0, s: [2.6, 0.4, 0.9] });
  b.add("glow", new THREE.SphereGeometry(0.22, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().makeTranslation(-1.6, 1.05, 0.2), "#5eead4");
  b.add("glow", new THREE.SphereGeometry(0.16, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().makeTranslation(-1.2, 1.1, -0.25), "#f9a8d4");
  return b.build();
}

/** Lily pads with a few glowing flowers. */
function lilyModel() {
  const b = new Baker();
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1, r = k ? 0.9 : 0;
    b.add("moss", new THREE.CircleGeometry(0.7 - k * 0.1, 9, 0.3, Math.PI * 2 - 0.4).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(Math.sin(a) * r, 0, Math.cos(a) * r), "#3f9a55");
  }
  b.add("glow", new THREE.ConeGeometry(0.22, 0.3, 5), new THREE.Matrix4().makeTranslation(0, 0.15, 0), "#ffb3d9");
  return b.build();
}

/** A clump of reeds with cattails. */
function reedModel() {
  const b = new Baker();
  for (let k = 0; k < 6; k++) {
    const a = k * 1.1, h = 1.6 + (k % 3) * 0.5;
    b.box("cloth", [0.08, h, 0.02], [Math.sin(a) * 0.35, h / 2, Math.cos(a) * 0.35], { r: [Math.cos(a) * 0.15, a, 0], c: "#6f9a4a" });
    if (k % 2 === 0) b.cyl("timber", 0.07, 0.07, 0.4, 5, [Math.sin(a) * 0.35, h + 0.1, Math.cos(a) * 0.35], { c: "#5a3a22" });
  }
  return b.build();
}

const CANOPY = ["#2f7a52", "#3a8f5c", "#2c6b55", "#467f3c", "#2a7068", "#3f9a6a", "#2f7a52", "#3a8f5c"];
const MAGIC = ["#c4648f", "#c98a55", "#8f72c4", "#4f9e96"];
const tint = (n: number, magic = 0.09) => new THREE.Color(hash01(n, 51) < magic ? MAGIC[Math.floor(hash01(n, 52) * MAGIC.length)] : CANOPY[Math.floor(hash01(n, 53) * CANOPY.length)]).multiplyScalar(0.85 + hash01(n, 54) * 0.3);

export type Giant = { x: number; z: number; s: number; ry: number; n: number; house?: boolean };

/** All the instanced forest: giants by the path, forest trees everywhere, pines on the slopes and cliff, and the undergrowth. */
export function Forest({ H, giants, mats, blocked, growth }: { H: number; giants: Giant[]; mats: Mats; blocked: (x: number, z: number, r: number) => boolean; growth: number }) {
  const models = useMemo(() => ({ giantA: giantModel(1), giantB: giantModel(4), tree: [forestModel(2), oakModel(3), birchModel()], pine: pineModel(), fern: fernModel(), mush: mushroomModel(), rock: rockModel(), log: logModel(), lily: lilyModel(), reed: reedModel() }), []);
  const sets = useMemo(() => {
    const g: THREE.Matrix4[][] = [[], []], gt: THREE.Color[][] = [[], []];
    giants.forEach((t) => { g[t.n % 2].push(place(t.x, terrainHeight(H, t.x, t.z) - 0.3, t.z, t.ry, t.s)); gt[t.n % 2].push(tint(t.n, 0.14)); });
    const tree: THREE.Matrix4[][] = [[], [], []], tt: THREE.Color[][] = [[], [], []], pine: THREE.Matrix4[] = [], pt: THREE.Color[] = [];
    const ferns: THREE.Matrix4[] = [], ft: THREE.Color[] = [], mush: THREE.Matrix4[] = [], mt: THREE.Color[] = [], rocks: THREE.Matrix4[] = [], logs: THREE.Matrix4[] = [];
    // Fill the hollow and the slopes beyond on a jittered grid, thinning far away.
    let n = 0;
    for (let gx = -250; gx <= 250; gx += 10.5) for (let gz = -320; gz <= 140; gz += 10.5) {
      n++;
      const x = gx + (hash01(n, 1) - 0.5) * 8, z = gz + (hash01(n, 2) - 0.5) * 8;
      const far = Math.max(Math.abs(x) - 100, z - 60, -240 - z, 0);
      if (far > 0 && hash01(n, 3) < Math.min(0.85, far / 90)) continue;
      const wd = walkDist(x, z), rd = riverDist(x, z);
      // Inside the hollow the trees stand well back from the trail, behind the open riverside meadow.
      if (wd < 5 || Math.abs(rd) < RIVER.half + 3 || blocked(x, z, 4) || inVista(x, z) || pathDist(x, z) < (rd < 0 ? 20 : 17)) continue;
      if (z < -176 && z > -250 && Math.abs(x) < 40) continue; // castle grounds
      const y = terrainHeight(H, x, z);
      const onCliff = y > H - 4 && z < -150, slope = rd > 22;
      const s = 0.85 + hash01(n, 4) * 0.55;
      if (onCliff || (slope && hash01(n, 5) < 0.45)) { pine.push(place(x, y - 0.2, z, hash01(n, 6) * 6, s * 1.25)); pt.push(new THREE.Color(hash01(n, 7) < 0.1 ? "#7d5fb0" : "#24654f").multiplyScalar(0.8 + hash01(n, 8) * 0.4)); }
      else { const kind = hash01(n, 9) < 0.42 ? 0 : hash01(n, 9) < 0.78 ? 1 : 2; tree[kind].push(place(x, y - 0.2, z, hash01(n, 6) * 6, s * (1.1 + growth * 0.15), s * (1.2 + growth * 0.2))); tt[kind].push(kind === 2 ? new THREE.Color(hash01(n, 10) < 0.3 ? "#e8b04a" : "#8fc46a").multiplyScalar(0.8 + hash01(n, 11) * 0.3) : tint(n)); }
    }
    // Undergrowth at the foot of the forest wall and round the start green; the meadow and the trail edges stay clean.
    for (let k = 0; k < 2400; k++) {
      const x = -95 + hash01(k, 11) * 190, z = -190 + hash01(k, 12) * 235, wd = walkDist(x, z), rd = riverDist(x, z);
      if (wd < 2.5 || wd > 14 || Math.abs(rd) < RIVER.half + 1.5 || blocked(x, z, 1.2) || inVista(x, z) || pathDist(x, z) < 9) continue;
      const y = terrainHeight(H, x, z), r = hash01(k, 13);
      if (r < 0.5) { ferns.push(place(x, y, z, hash01(k, 14) * 6, 0.8 + hash01(k, 15) * 0.9)); ft.push(new THREE.Color(hash01(k, 16) < 0.12 ? "#c084fc" : "#ffffff").multiplyScalar(0.75 + hash01(k, 17) * 0.4)); }
      else if (r < 0.78) { mush.push(place(x, y, z, hash01(k, 14) * 6, 0.8 + hash01(k, 15) * 0.8)); mt.push(new THREE.Color(["#ff6fb5", "#55e6d9", "#ffd36a", "#c084fc"][k % 4])); }
      else if (r < 0.96) rocks.push(place(x, y - 0.15, z, hash01(k, 14) * 6, 0.6 + hash01(k, 15) * 1.2));
      else logs.push(place(x, y, z, hash01(k, 14) * 6, 0.8 + hash01(k, 15) * 0.4));
    }
    // Low stone edging along both sides of the trail (flat, never in the way).
    for (let s2 = 0; s2 < BRIDGE_S; s2 += 2.6) [-1, 1].forEach((side) => {
      const { p, dir } = pointAt(PATH, s2), off = PATH_HALF + 0.45, x = p[0] - dir[1] * off * side, z = p[1] + dir[0] * off * side;
      if (Math.abs(riverDist(x, z)) < RIVER.half + 2 || walkDist(x, z) < -0.8 || CLEARINGS.some((c) => Math.hypot(x - c.gate[0], z - c.gate[1]) < 4.5)) return;
      rocks.push(place(x, terrainHeight(H, x, z) - 0.25, z, s2 * 3 + side, 0.42 + hash01(s2 * 7 + side, 2) * 0.12, 0.3));
    });
    return { g, gt, tree, tt, pine, pt, ferns, ft, mush, mt, rocks, logs };
  }, [H, giants, blocked, growth]);
  // Along the water: lily pads on the river and reeds on its banks.
  const water = useMemo(() => {
    const lilies: THREE.Matrix4[] = [], reeds: THREE.Matrix4[] = [];
    for (let k = 0; k < 360; k++) {
      const a = (k / 360) * Math.PI * 2 + hash01(k, 1) * 0.02, side = hash01(k, 2) < 0.5 ? -1 : 1, off = side * (RIVER.half - 1 - hash01(k, 3) * 2.4);
      const cx = Math.sin(a) * RIVER.rx, cz = RIVER.cz + Math.cos(a) * RIVER.rz, l = Math.hypot(cx, cz - RIVER.cz);
      const x = cx + (cx / l) * off, z = cz + ((cz - RIVER.cz) / l) * off;
      if (Math.abs(x) < 13 && (z < -138 || z > 14)) continue; // keep the bridges clear
      if (k % 3 === 0) { const ro = side * (RIVER.half + 0.8); reeds.push(place(cx + (cx / l) * ro, terrainHeight(0, cx + (cx / l) * ro, cz + ((cz - RIVER.cz) / l) * ro) - 0.2, cz + ((cz - RIVER.cz) / l) * ro, k, 0.9 + hash01(k, 4) * 0.5)); }
      else if (k % 3 === 1) lilies.push(place(x, -0.86, z, k, 0.8 + hash01(k, 5) * 0.6));
    }
    return { lilies, reeds };
  }, []);
  return (
    <>
      <InstancedModel geos={models.giantA} mats={mats} matrices={sets.g[0]} tints={sets.gt[0]} />
      <InstancedModel geos={models.giantB} mats={mats} matrices={sets.g[1]} tints={sets.gt[1]} />
      <InstancedModel geos={models.tree[0]} mats={mats} matrices={sets.tree[0]} tints={sets.tt[0]} />
      <InstancedModel geos={models.tree[1]} mats={mats} matrices={sets.tree[1]} tints={sets.tt[1]} />
      <InstancedModel geos={models.tree[2]} mats={mats} matrices={sets.tree[2]} tints={sets.tt[2]} />
      <InstancedModel geos={models.pine} mats={mats} matrices={sets.pine} tints={sets.pt} />
      <InstancedModel geos={models.fern} mats={mats} matrices={sets.ferns} tints={sets.ft} />
      <InstancedModel geos={models.mush} mats={mats} matrices={sets.mush} tints={sets.mt} />
      <InstancedModel geos={models.rock} mats={mats} matrices={sets.rocks} />
      <InstancedModel geos={models.log} mats={mats} matrices={sets.logs} />
      <InstancedModel geos={models.lily} mats={mats} matrices={water.lilies} />
      <InstancedModel geos={models.reed} mats={mats} matrices={water.reeds} />
    </>
  );
}

/* ───────────── Ground: one heightfield with painted vertex colours, plus the lantern path ───────────── */

export function Terrain({ H }: { H: number }) {
  const grass = useMemo(() => grassTexture(), []);
  const geo = useMemo(() => {
    const W = 620, D = 560, g = new THREE.PlaneGeometry(W, D, 168, 152);
    g.rotateX(-Math.PI / 2); g.translate(0, 0, -80);
    const pos = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3), c = new THREE.Color();
    const moss = new THREE.Color("#3f6b47"), floor = new THREE.Color("#2b4a35"), lawn = new THREE.Color("#6f9a5c"), rock = new THREE.Color("#7c7a8c"), bed = new THREE.Color("#30443f"), top = new THREE.Color("#4f7550");
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), y = terrainHeight(H, x, z);
      pos.setY(i, y);
      uv.setXY(i, x / 8, z / 8);
      const wd = walkDist(x, z), rd = Math.abs(riverDist(x, z));
      const steep = Math.abs(terrainHeight(H, x, z - 2) - y) + Math.abs(terrainHeight(H, x + 2, z) - y);
      c.copy(floor).lerp(moss, hash01(Math.round(x * 3) * 7 + Math.round(z * 3), 1) * 0.5).lerp(lawn, Math.max(1 - smooth(wd, -2, 6), inVista(x, z) ? 0.6 : 0));
      if (rd < RIVER.half + 2.5) c.lerp(bed, 1 - smooth(rd, RIVER.half - 1, RIVER.half + 2.5));
      if (y > H - 6 && z < -146) c.lerp(top, 0.6);
      c.lerp(rock, smooth(steep, 1.6, 4));
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, [H]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo}><meshStandardMaterial map={grass} vertexColors roughness={0.95} /></mesh>;
}

/** A ribbon laid on the ground along a polyline (path, spurs, the glowing trail). */
export function ribbon(H: number, pts: V2[], width: number, lift: number, step = 1) {
  const total = pathLength(pts), n = Math.max(2, Math.ceil(total / step) + 1);
  const pos = new Float32Array(n * 2 * 3), uv = new Float32Array(n * 2 * 2), idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const s = (i / (n - 1)) * total, { p, dir } = pointAt(pts, s), nx = -dir[1], nz = dir[0];
    [-1, 1].forEach((side, k) => {
      const x = p[0] + nx * side * width / 2, z = p[1] + nz * side * width / 2;
      const onBridge = Math.abs(x) < 4 && ((z < NORTH_BRIDGE.z0 && z > NORTH_BRIDGE.z1) || (z > SOUTH_BRIDGE.z0 && z < SOUTH_BRIDGE.z1));
      pos.set([x, (onBridge ? bridgeHeight(z) : terrainHeight(H, x, z)) + lift, z], (i * 2 + k) * 3);
      uv.set([k, s / width], (i * 2 + k) * 2);
    });
    // Wound counter-clockwise seen from above, so the ribbon faces up (front side) and takes the light.
    if (i < n - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** The arched wooden bridges' walking height. */
export function bridgeHeight(z: number) {
  const [a, b] = z < 0 ? [NORTH_BRIDGE.z1, NORTH_BRIDGE.z0] : [SOUTH_BRIDGE.z0, SOUTH_BRIDGE.z1];
  const t = THREE.MathUtils.clamp((z - a) / (b - a), 0, 1);
  return 0.2 + Math.sin(t * Math.PI) * 1.8;
}

export function Paths({ H }: { H: number }) {
  const tex = useMemo(() => pathTexture(), []);
  const geo = useMemo(() => {
    const parts = [ribbon(H, PATH, PATH_HALF * 2 + 1.2, 0.06), ...CLEARINGS.map((c) => ribbon(H, [c.junction, c.gate, [c.x, c.z]], SPUR_HALF * 2 + 1, 0.07))];
    const merged = mergeIndexed(parts);
    parts.forEach((p) => p.dispose());
    return merged;
  }, [H]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo}><meshStandardMaterial map={tex} transparent depthWrite={false} roughness={0.9} polygonOffset polygonOffsetFactor={-2} /></mesh>;
}
function mergeIndexed(list: THREE.BufferGeometry[]) {
  const out = new THREE.BufferGeometry();
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  list.forEach((g) => {
    const base = pos.length / 3;
    pos.push(...(g.attributes.position.array as Float32Array)); uv.push(...(g.attributes.uv.array as Float32Array)); nor.push(...(g.attributes.normal.array as Float32Array));
    Array.from(g.index ? g.index.array : []).forEach((i) => idx.push(i + base));
  });
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); out.setIndex(idx);
  return out;
}

/* ───────────── The glowing trail: animated arrows from spawn to this week's place ───────────── */

const TRAIL_VERTEX = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const TRAIL_FRAGMENT = `uniform float uTime;uniform vec3 uColour;varying vec2 vUv;
void main(){float x=abs(vUv.x-.5)*2.;float s=fract(vUv.y*.5-uTime*.55);float chev=smoothstep(.16,.02,abs(s-.5-x*.22));float edge=smoothstep(1.,.7,x);
float a=(chev*.85+.18*edge)*edge;gl_FragColor=vec4(uColour*(1.3+chev*1.8),a);}`;
export function GlowTrail({ H, pts, colour }: { H: number; pts: V2[]; colour: string }) {
  const geo = useMemo(() => ribbon(H, pts, 1.6, 0.14, 0.8), [H, pts]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uColour: { value: new THREE.Color(colour) } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { uniforms.uColour.value.set(colour); }, [colour, uniforms]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, d) => { uniforms.uTime.value += d; });
  return <mesh geometry={geo} renderOrder={2}><shaderMaterial uniforms={uniforms} vertexShader={TRAIL_VERTEX} fragmentShader={TRAIL_FRAGMENT} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>;
}

/* ───────────── Beacon: a column of light over the place to go next ───────────── */

const BEAM_VERTEX = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const BEAM_FRAGMENT = `uniform float uTime;uniform vec3 uColour;uniform float uStrength;varying vec2 vUv;
void main(){float y=vUv.y;float a=(1.-y)*(.55+.45*sin(y*40.-uTime*4.))*smoothstep(0.,.04,y);float rim=pow(abs(sin(vUv.x*3.14159)),2.);gl_FragColor=vec4(uColour*1.6,a*rim*uStrength);}`;
export function Beacon({ at, colour, height = 140, radius = 2.4, strength = 0.6 }: { at: V3; colour: string; height?: number; radius?: number; strength?: number }) {
  const ring = useRef<THREE.Mesh>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uColour: { value: new THREE.Color(colour) }, uStrength: { value: strength } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { uniforms.uColour.value.set(colour); uniforms.uStrength.value = strength; }, [colour, strength, uniforms]);
  useFrame(({ clock }, d) => {
    uniforms.uTime.value += d;
    if (ring.current) { const t = (clock.elapsedTime * 0.5) % 1; ring.current.scale.setScalar(1 + t * 3); (ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.7; }
  });
  return (
    <group position={at}>
      <mesh position={[0, height / 2, 0]}><cylinderGeometry args={[radius * 0.6, radius, height, 24, 1, true]} /><shaderMaterial uniforms={uniforms} vertexShader={BEAM_VERTEX} fragmentShader={BEAM_FRAGMENT} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      <mesh ref={ring} position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[radius * 0.9, radius * 1.15, 40]} /><meshBasicMaterial color={colour} transparent depthWrite={false} toneMapped={false} /></mesh>
    </group>
  );
}

/* ───────────── Moonbeams through the canopy ───────────── */

const SHAFT_FRAGMENT = `uniform float uTime;varying vec2 vUv;void main(){float y=vUv.y;float a=smoothstep(0.,.35,y)*smoothstep(1.,.75,y)*(.75+.25*sin(uTime*.6+vUv.x*20.));float rim=pow(sin(vUv.x*3.14159),3.);gl_FragColor=vec4(vec3(.75,.95,1.)*.5,a*rim*.1);}`;
export function LightShafts({ spots }: { spots: V3[] }) {
  const geo = useMemo(() => {
    const parts = spots.map((p) => new THREE.CylinderGeometry(1.4, 3, 24, 14, 1, true).translate(0, 12, 0).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.32, 0, 0.18)), new THREE.Vector3(1, 1, 1))));
    const merged = mergeIndexed(parts);
    parts.forEach((g) => g.dispose());
    return merged;
  }, [spots]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, d) => { uniforms.uTime.value += d; });
  return <mesh geometry={geo}><shaderMaterial uniforms={uniforms} vertexShader={BEAM_VERTEX} fragmentShader={SHAFT_FRAGMENT} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} /></mesh>;
}

/* ───────────── The river: a ring of flowing water round the hollow ───────────── */

export function RiverRing() {
  const tex = useMemo(() => { const t = waterTex(false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }, []);
  const geo = useMemo(() => {
    const N = 320, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    let s = 0, prev: V2 | null = null;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, cx = Math.sin(a) * RIVER.rx, cz = RIVER.cz + Math.cos(a) * RIVER.rz, l = Math.hypot(cx, cz - RIVER.cz);
      if (prev) s += Math.hypot(cx - prev[0], cz - prev[1]);
      prev = [cx, cz];
      [-1, 1].forEach((side) => { const o = side * (RIVER.half + 0.8); pos.push(cx + (cx / l) * o, -0.9, cz + ((cz - RIVER.cz) / l) * o); uv.push(s / 14, side > 0 ? 1 : 0); });
      if (i < N) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => { geo.dispose(); tex.dispose(); }, [geo, tex]);
  useFrame((_, d) => { tex.offset.x -= d * 0.05; });
  return <mesh geometry={geo}><meshStandardMaterial map={tex} emissiveMap={tex} emissive="#2fc6c9" emissiveIntensity={0.5} roughness={0.08} metalness={0.35} transparent opacity={0.92} side={THREE.DoubleSide} /></mesh>;
}

/** Little lantern boats drifting round the moat. */
export function EllipseBoat({ speed, phase, colour, lane }: { speed: number; phase: number; colour: string; lane: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current; if (!g) return;
    const t = clock.elapsedTime, a = phase + t * speed;
    const cx = Math.sin(a) * RIVER.rx, cz = RIVER.cz + Math.cos(a) * RIVER.rz, l = Math.hypot(cx, cz - RIVER.cz);
    g.position.set(cx + (cx / l) * lane, -0.72 + Math.sin(t * 1.6 + phase) * 0.06, cz + ((cz - RIVER.cz) / l) * lane);
    const tx = Math.cos(a) * RIVER.rx * Math.sign(speed), tz = -Math.sin(a) * RIVER.rz * Math.sign(speed);
    g.rotation.set(Math.sin(t * 1.3 + phase) * 0.05, Math.atan2(tx, tz), Math.sin(t * 1.1 + phase) * 0.06);
  });
  return (
    <group ref={ref}>
      <mesh scale={[1, 0.5, 2.6]}><sphereGeometry args={[1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color={colour} roughness={0.8} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.02, 0]} scale={[0.92, 1, 2.45]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1, 20]} /><meshStandardMaterial color="#6a4528" roughness={0.9} /></mesh>
      <mesh position={[0, 0.25, 0]}><boxGeometry args={[1.8, 0.1, 0.4]} /><meshStandardMaterial color="#8a5a32" /></mesh>
      <mesh position={[0, 0.9, 2]}><cylinderGeometry args={[0.03, 0.03, 1.6, 4]} /><meshStandardMaterial color="#2a2a30" /></mesh>
      <mesh position={[0, 1.55, 2]}><boxGeometry args={[0.3, 0.38, 0.3]} /><meshBasicMaterial color="#ffc96e" toneMapped={false} /></mesh>
    </group>
  );
}

/** A turning waterwheel for the mill (Level 4 up). */
export function Waterwheel({ at, ry }: { at: V3; ry: number }) {
  const wheel = useRef<THREE.Group>(null);
  useFrame((_, d) => { if (wheel.current) wheel.current.rotation.x -= d * 0.6; });
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <group ref={wheel} position={[0, 2.6, 0]}>
        {[-0.7, 0.7].map((x) => <mesh key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[3, 0.16, 6, 28]} /><meshStandardMaterial color="#6a4528" roughness={0.85} /></mesh>)}
        {Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * Math.PI * 2; return <mesh key={k} position={[0, Math.sin(a) * 2.9, Math.cos(a) * 2.9]} rotation={[a, 0, 0]}><boxGeometry args={[1.7, 0.1, 0.9]} /><meshStandardMaterial color="#8a5a32" roughness={0.85} /></mesh>; })}
        {Array.from({ length: 6 }, (_, k) => <mesh key={k} rotation={[(k / 6) * Math.PI, 0, 0]}><boxGeometry args={[0.16, 6, 0.16]} /><meshStandardMaterial color="#5a3a22" /></mesh>)}
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.3, 0.3, 2.2, 10]} /><meshStandardMaterial color="#3a2a20" metalness={0.4} /></mesh>
      </group>
    </group>
  );
}

/* ───────────── The cliff: one sculpted rock wall with strata, ledges and moss ───────────── */

/** Weathered rock: mottled, cracked and layered (no brick lines). */
export const rockTexture = () => cached("rock", () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = "#8c8a96"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const v = hash01(i, 1); g.fillStyle = `rgba(${v > 0.5 ? 255 : 30},${v > 0.5 ? 250 : 28},${v > 0.5 ? 255 : 40},${0.05 + hash01(i, 2) * 0.08})`; g.beginPath(); g.ellipse(hash01(i, 3) * w, hash01(i, 4) * h, 10 + hash01(i, 5) * 50, 6 + hash01(i, 6) * 20, hash01(i, 7) * 0.6 - 0.3, 0, Math.PI * 2); g.fill(); }
  for (let k = 0; k < 9; k++) { g.strokeStyle = "rgba(40,36,50,0.35)"; g.lineWidth = 2 + hash01(k, 8) * 3; g.beginPath(); let y = (k / 9) * h + hash01(k, 9) * 20; g.moveTo(0, y); for (let x = 0; x <= w; x += 32) { y += (hash01(k * 40 + x, 10) - 0.5) * 12; g.lineTo(x, y); } g.stroke(); }
  for (let k = 0; k < 40; k++) { g.strokeStyle = "rgba(30,28,40,0.45)"; g.lineWidth = 1.5; g.beginPath(); let x = hash01(k, 11) * w, y = hash01(k, 12) * h; g.moveTo(x, y); for (let q = 0; q < 5; q++) { x += (hash01(k * 9 + q, 13) - 0.5) * 30; y += 8 + hash01(k * 9 + q, 14) * 16; g.lineTo(x, y); } g.stroke(); }
}, { repeat: [1, 1], anisotropy: 8 }));

export function useRockMaterial() {
  const mat = useMemo(() => { const t = rockTexture(); return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2.5, vertexColors: true, roughness: 0.92 }); }, []);
  useEffect(() => () => mat.dispose(), [mat]);
  return mat;
}

export function CliffWall({ H }: { H: number }) {
  const mat = useRockMaterial();
  const geo = useMemo(() => {
    const cols = 190, rows = 16, pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
    const c = new THREE.Color(), a = new THREE.Color("#8a86a0"), b2 = new THREE.Color("#6e6a86"), warm = new THREE.Color("#9a8a8e"), moss = new THREE.Color("#4a7a4c"), dark = new THREE.Color("#4a4860");
    for (let i = 0; i <= cols; i++) {
      const x = -150 + (i / cols) * 300, f = cliffFace(x);
      for (let j = 0; j <= rows; j++) {
        const t = j / rows, y = -3 + t * (H + 4);
        const strata = Math.sin(y * 0.85 + Math.sin(x * 0.07) * 2);
        const ledge = Math.max(0, Math.sin(y * 0.42 + x * 0.02)) ** 6 * 1.4;
        const bulge = 0.9 + Math.sin(x * 0.45 + y * 0.31) * 0.7 + Math.sin(x * 1.63 - y * 0.87) * 0.35 + ledge + hash01(i * 31 + j, 1) * 0.35;
        const z = j === rows ? f - 3.6 : f + 1.4 + bulge;
        const yy = j === rows ? terrainHeight(H, x, f - 3.6) + 0.2 : y;
        pos.push(x, yy, z);
        c.copy(a).multiplyScalar(1.25).lerp(b2, strata * 0.5 + 0.5).lerp(warm, hash01(i, j + 3) * 0.25).lerp(dark, 1 - smooth(y, -3, 4));
        if (ledge > 0.8 || j >= rows - 1) c.lerp(moss, j >= rows - 1 ? 0.85 : 0.55);
        col.push(c.r, c.g, c.b); uv.push(x / 9, y / 9);
        if (i < cols && j < rows) { const k = i * (rows + 1) + j, n = k + rows + 1; idx.push(k, n, k + 1, k + 1, n, n + 1); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }, [H]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={mat} />;
}
