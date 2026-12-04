// the maths behind Pattern Peaks' insides (no React), shared by PeaksDelve and PeaksKit.
// - Which spots are inside the mountain, and where their ceilings and floors are.
// - The roof caps' geometry.
// - The delve map texture the lit materials read (how deep inside, ceiling, floor, fire light).
import * as THREE from "three";
import { APPROACH, CARVES, CHASM, FORGE_HEART, carveAt, carveDistanceBound, heightAt, withinCarve, type Carve, type GateStyle, type Spec } from "./peaksLayout";

/** The ground plan the delve map covers (1 texel = 1 m). */
export const DELVE_BOUNDS = { minX: -112, minZ: -262, w: 224, d: 256 };

export const TIER: Record<GateStyle, number> = { mine: 0, carved: 1, grand: 2, kingdom: 3 };
/** Top of the Great Door's opening (the passage ceiling): the door grows taller every year. */
export const GATE_ROOF: Record<GateStyle, number> = { mine: 10.6, carved: 27, grand: 31, kingdom: 35 };
/** The front of the mountain face where the door is cut. */
export const FACE_Z = -13;

/* ───────────── Which spots are inside the mountain ───────────── */

const ROOFED = CARVES.filter((c) => c.roof);
const OPEN = CARVES.filter((c) => !c.roof);
const ceilingOf = (c: Carve, y: number, gate: GateStyle) => (c.id === "gate" ? GATE_ROOF[gate] : y + (c.roof ?? 0));
type Spot = { kind: "rock" | "open" | "roofed"; ceil: number; floor: number };
/** Classifies a spot: open air (a carve open to the sky), inside the mountain (within `margin` of a roofed
 *  carve), or solid rock. */
function spotAt(x: number, z: number, gate: GateStyle, margin: number): Spot {
  if (OPEN.some((c) => withinCarve(c, x, z, 0))) return { kind: "open", ceil: 0, floor: heightAt(x, z) };
  let best: Carve | null = null, bd = Infinity, by = 0;
  for (const c of ROOFED) {
    // A carve surely further than the margin can't be the one that counts (beyond the margin it is all rock).
    if (carveDistanceBound(c, x, z) > margin) continue;
    const r = carveAt(c, x, z); if (r.d < bd) { bd = r.d; best = c; by = r.y; }
  }
  if (!best || bd > margin) return { kind: "rock", ceil: 0, floor: 0 };
  const floor = best.id === "gate" ? APPROACH.top : heightAt(x, z);
  return { kind: "roofed", ceil: ceilingOf(best, by, gate), floor };
}

/* ───────────── Roof caps ───────────── */

/** Rock plugs closing the cuts the door passage and the cart tunnel make through the mountain face. */
const PLUG_BACK = -22;
const PLUGS = [{ id: "gate", x0: -10.2, x1: 10.2, base: 0 }, { id: "cart", x0: -27.8, x1: -20.2, base: 6.5 }];
/** Past this distance from a roofed space a cap's top sinks its full depth under the surface. */
const ROOF_BLEND = 1.6;
const CAP = { minX: -104, maxX: 104, minZ: -256, maxZ: -10, cell: 2, margin: 3.2 };
/** One mesh of rock ceilings: per 2 m cell a flat underside at the ceiling, a top that follows the mountain's
 *  surface, and walls wherever two ceilings meet or the cap ends. */
export function capGeometry(gate: GateStyle) {
  const { minX, minZ, cell } = CAP, nx = Math.round((CAP.maxX - minX) / cell), nz = Math.round((CAP.maxZ - minZ) / cell);
  const spots: Spot[] = [];
  // Where the passages cut through the steep mountain face, plugs of rock (below) close the cut instead.
  const inPlug = (x: number, z: number) => z > PLUG_BACK && PLUGS.some((p) => x > p.x0 - 0.5 && x < p.x1 + 0.5);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = minX + (i + 0.5) * cell, z = minZ + (j + 0.5) * cell;
    spots.push(inPlug(x, z) ? { kind: "open", ceil: 0, floor: 0 } : spotAt(x, z, gate, CAP.margin));
  }
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= nx || j >= nz ? null : spots[j * nx + i]);
  // The top follows the mountain's surface; where the real terrain already covers it (beyond the walls) it
  // sinks well under, so the two never fight.
  const surf = new Map<string, number>();
  const top = (x: number, z: number, min: number) => {
    const k = `${x}|${z}`; let h = surf.get(k);
    if (h === undefined) {
      // Only how near the nearest roofed space is within ROOF_BLEND matters (further, the top sinks fully).
      const d = Math.min(ROOF_BLEND, ...ROOFED.filter((c) => carveDistanceBound(c, x, z) < ROOF_BLEND).map((c) => carveAt(c, x, z).d));
      h = heightAt(x, z, "roofed") - 0.3 - 2.4 * Math.min(1, Math.max(0, (d - 0.4) / 1.2));
      surf.set(k, h);
    }
    return Math.max(h, min);
  };
  const pos: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  const tops = (i: number, j: number) => {
    const s = at(i, j)!, x0 = minX + i * cell, x1 = x0 + cell, z0 = minZ + j * cell, z1 = z0 + cell, lo = s.ceil + 3;
    return [top(x0, z0, lo), top(x1, z0, lo), top(x1, z1, lo), top(x0, z1, lo)];
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const s = at(i, j)!; if (s.kind !== "roofed") continue;
    const x0 = minX + i * cell, x1 = x0 + cell, z0 = minZ + j * cell, z1 = z0 + cell, base = s.ceil;
    const [t00, t10, t11, t01] = tops(i, j);
    quad([x0, t00, z0], [x0, t01, z1], [x1, t11, z1], [x1, t10, z0]);
    quad([x0, base, z0], [x1, base, z0], [x1, base, z1], [x0, base, z1]);
    // Walls on each side: down to the neighbour's ceiling, or a skirt into the rock where the cap ends.
    const sides: [number, number, number[], number[], number, number][] = [
      [i - 1, j, [x0, z0], [x0, z1], t00, t01], [i + 1, j, [x1, z0], [x1, z1], t10, t11],
      [i, j - 1, [x0, z0], [x1, z0], t00, t10], [i, j + 1, [x0, z1], [x1, z1], t01, t11],
    ];
    sides.forEach(([ni, nj, [ax, az], [bx, bz], ta, tb]) => {
      const n = at(ni, nj);
      if (n?.kind === "roofed") {
        if (n.ceil < base) quad([ax, n.ceil, az], [bx, n.ceil, bz], [bx, base, bz], [ax, base, az]);
        // Close any seam where the two tops were lifted differently over their ceilings.
        const nt = tops(ni, nj), na = ni < i ? [nt[1], nt[2]] : ni > i ? [nt[0], nt[3]] : nj < j ? [nt[3], nt[2]] : [nt[0], nt[1]];
        if (na[0] < ta - 0.01 || na[1] < tb - 0.01) quad([ax, Math.min(na[0], ta), az], [bx, Math.min(na[1], tb), bz], [bx, tb, bz], [ax, ta, az]);
        return;
      }
      const from = n?.kind === "open" ? base : base - 14;
      quad([ax, from, az], [bx, from, bz], [bx, tb, bz], [ax, ta, az]);
    });
  }
  // The plugs: blocks of rock over each passage, their fronts leaning back like the cliff face.
  PLUGS.forEach((p) => {
    // The front sits a hair behind the cliff face, so it only shows where the passage cut the cliff away.
    const base = p.id === "gate" ? GATE_ROOF[gate] : p.base, topY = heightAt((p.x0 + p.x1) / 2, PLUG_BACK, "roofed") - 0.6, fz = (y: number) => -14.3 - y / 14;
    const xs = [p.x0, p.x1], n = 6;
    for (let k = 0; k < n; k++) {
      const ya = base + ((topY - base) * k) / n, yb = base + ((topY - base) * (k + 1)) / n;
      quad([xs[0], ya, fz(ya)], [xs[1], ya, fz(ya)], [xs[1], yb, fz(yb)], [xs[0], yb, fz(yb)]);
      xs.forEach((x, s) => (s ? quad([x, ya, fz(ya)], [x, ya, PLUG_BACK], [x, yb, PLUG_BACK], [x, yb, fz(yb)]) : quad([x, ya, PLUG_BACK], [x, ya, fz(ya)], [x, yb, fz(yb)], [x, yb, PLUG_BACK])));
    }
    quad([xs[0], base, fz(base)], [xs[0], base, PLUG_BACK], [xs[1], base, PLUG_BACK], [xs[1], base, fz(base)]);
    quad([xs[0], topY, fz(topY)], [xs[1], topY, fz(topY)], [xs[1], topY, PLUG_BACK], [xs[0], topY, PLUG_BACK]);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0.72), 3));
  g.computeVertexNormals();
  return g;
}

export const PILLAR_X = [-17, 17];
export const PILLAR_Z = [-46, -61, -76, -118, -134];
export const BRAZIER_Z = [-44, -60, -114, -136];
export const LANTERN_X = [-27, -10, 10, 27];
export const BEAM_Y = 46;
/** Fire bowls along the foot of the hall walls. */
export const WALL_FIRE_Z = [-38, -53, -68, -110, -124, -138];
export const pillarSize = (style: Spec["pillars"]) => (style === "timber" ? 0.9 : style === "small" ? 4.6 : style === "massive" ? 6.2 : 7.6);

/* ───────────── The delve map ───────────── */

/** Where fire light pools inside the mountain: [x, z, strength, radius]. */
function fireLights(spec: Spec): [number, number, number, number][] {
  const L: [number, number, number, number][] = [];
  if (spec.channels) for (const x of [-7, 7]) for (let z = -40; z > -150; z -= 3) if (z > CHASM.maxZ || z < CHASM.minZ) L.push([x, z, 0.32, 7]);
  for (const z of BRAZIER_Z) for (const x of [-4.2, 4.2]) L.push([x, z, 0.55, 8]);
  for (const x of [-36, -24, -12, 0, 12, 24, 36]) L.push([x, (CHASM.minZ + CHASM.maxZ) / 2, 0.9, 9]);
  for (const x of [-6.2, 6.2]) for (const z of [CHASM.maxZ + 1.5, CHASM.minZ - 1.5]) L.push([x, z, 0.6, 7]);
  for (const x of [-9.6, 9.6]) L.push([x, -10.6, 0.5, 7]);
  for (const x of [-5, 5]) L.push([x, -27, 0.45, 8]);
  for (const z of PILLAR_Z) for (const x of LANTERN_X) L.push([x, z, 0.08, 9]);
  // Fire bowls along the hall walls.
  for (const z of WALL_FIRE_Z) for (const x of [-31, 31]) L.push([x, z, 0.6, 7]);
  // A fire bowl at the foot of every stone pillar.
  if (spec.pillars !== "timber") for (const z of PILLAR_Z) for (const x of PILLAR_X) L.push([x - Math.sign(x) * (pillarSize(spec.pillars) / 2 + 1.4), z, 0.85, 7]);
  // Galleries: a lantern every 8 m.
  for (let t = 0; t <= 36; t += 8) L.push([36 + t, -146, 0.3, 6]);
  for (let t = 0; t <= 35; t += 8) L.push([76, -151 - t, 0.3, 6]);
  for (let t = 0; t <= 22; t += 8) L.push([-34 - t * 0.6, -151 - t * 0.8, 0.3, 6]);
  // The Great Forge: the hearth, its molten channels and the braziers round it.
  const [fx, , fz] = FORGE_HEART, hz = fz - 12, fs = spec.finale === "oldForge" ? 0.62 : spec.finale === "gateForge" ? 0.82 : spec.finale === "deepForge" ? 1 : 1.3;
  L.push([fx, hz, 2.6, 22 * fs + 6]);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1]]) for (let t = 7 * fs; t < 29 * fs; t += 3) L.push([fx + dx * t, hz + dz * t, 0.45, 6]);
  for (const [x, z] of [[-40, -186], [-76, -186], [-36, -224], [-82, -222]]) L.push([x, z, 0.6, 9]);
  return L;
}

export function delveTexture(spec: Spec) {
  const { minX, minZ, w, d } = DELVE_BOUNDS;
  const n = w * d, kind = new Uint8Array(n), ceil = new Float32Array(n), floor = new Float32Array(n);
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
    const x = minX + i + 0.5, z = minZ + j + 0.5, s = spotAt(x, z, spec.gate, 0.6), k = j * w + i;
    kind[k] = s.kind === "open" ? 1 : s.kind === "roofed" ? 2 : 0; ceil[k] = s.ceil; floor[k] = s.floor;
  }
  // How far light from the open air reaches in: a walk from every open spot through the roofed ones.
  const dist = new Float32Array(n).fill(1e9), queue: number[] = [];
  for (let k = 0; k < n; k++) if (kind[k] === 1) { dist[k] = 0; queue.push(k); }
  for (let q = 0; q < queue.length; q++) {
    const k = queue[q], i = k % w, j = (k - i) / w;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= w || nj >= d) continue;
      const nk = nj * w + ni; if (kind[nk] !== 2 || dist[nk] <= dist[k] + 1) continue;
      dist[nk] = dist[k] + 1; queue.push(nk);
    }
  }
  const lab = CARVES.find((c) => c.id === "lab")!;
  const data = new Uint8Array(n * 4), inside = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    if (kind[k] === 2) inside[k] = 0.45 + 0.55 * Math.min(1, Math.max(0, (dist[k] - 1) / 9));
    else if (kind[k] === 1) { const x = minX + (k % w) + 0.5, z = minZ + Math.floor(k / w) + 0.5; inside[k] = carveAt(lab, x, z).d < 0 ? 0.35 : 0; }
  }
  // Rock spots take the values of the space they face (so the walls are lit like the room).
  for (let pass = 0; pass < 4; pass++) {
    for (let k = 0; k < n; k++) {
    if (kind[k] !== 0) continue;
    const i = k % w, j = (k - i) / w;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= w || nj >= d) continue;
      const nk = nj * w + ni; if (kind[nk] !== 2) continue;
      inside[k] = inside[nk]; ceil[k] = ceil[nk]; floor[k] = floor[nk]; kind[k] = 3; break;
    }
      if (kind[k] === 3) kind[k] = 4;
    }
    for (let k = 0; k < n; k++) if (kind[k] === 4) kind[k] = 2;
  }
  // Fire light.
  const glow = new Float32Array(n);
  fireLights(spec).forEach(([lx, lz, s, r]) => {
    const i0 = Math.max(0, Math.floor(lx - minX - r * 2.5)), i1 = Math.min(w - 1, Math.ceil(lx - minX + r * 2.5));
    const j0 = Math.max(0, Math.floor(lz - minZ - r * 2.5)), j1 = Math.min(d - 1, Math.ceil(lz - minZ + r * 2.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = minX + i + 0.5 - lx, dz = minZ + j + 0.5 - lz, q = (dx * dx + dz * dz) / (r * r);
      glow[j * w + i] += s * Math.exp(-q);
    }
  });
  for (let k = 0; k < n; k++) {
    const lab01 = kind[k] === 1 && inside[k] > 0;
    data[k * 4] = Math.round(inside[k] * 255);
    data[k * 4 + 1] = lab01 ? 255 : Math.round(Math.min(255, Math.max(0, ceil[k] / 0.4)));
    // The chasm's "floor" is raised so its walls glow from the lava far below.
    data[k * 4 + 2] = Math.round(Math.min(255, Math.max(0, (Math.max(floor[k], -84) + 100) / 0.5)));
    data[k * 4 + 3] = Math.round((1 - Math.exp(-glow[k])) * 255);
  }
  const t = new THREE.DataTexture(data, w, d, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.flipY = false;
  t.needsUpdate = true;
  return t;
}

/** Physics for the door's stonework (Level 4 up) and the stair cheeks (every level). */
export function doorObstacles(style: GateStyle) {
  const A = APPROACH, F = FACE_Z;
  const rects: [number, number, number, number][] = [[-A.half - 1.7, -A.half - 0.05, A.z1 - 1, A.z0], [A.half + 0.05, A.half + 1.7, A.z1 - 1, A.z0], [-A.hallHalf - 1.5, -A.hallHalf - 0.05, A.hallEnd, A.inner], [A.hallHalf + 0.05, A.hallHalf + 1.5, A.hallEnd, A.inner]];
  const circles: [number, number, number][] = [];
  if (style === "mine") return { rects, circles };
  rects.push([-38, -27.2, F - 2, F + 3.6], [-20.8, -11, F - 2, F + 3.6], [11, 38, F - 2, F + 3.6]);
  rects.push([-20.5, -10.5, F - 2, F + 6.6], [10.5, 20.5, F - 2, F + 6.6]);
  if (TIER[style] >= 2) rects.push([-37.5, -29.5, F - 2, F + 5.4], [29.5, 37.5, F - 2, F + 5.4]);
  rects.push([-8.6, -6.8, A.inner - 1, F - 1.5], [6.8, 8.6, A.inner - 1, F - 1.5], [-12.2, -7.9, F - 1, F + 2.1], [7.9, 12.2, F - 1, F + 2.1]);
  [-1, 1].forEach((s) => { circles.push([s * 14.2, 12.5, 2.8], [s * 9.6, -10.6, 1.3], [s * 28.6, F + 2.4, 0.9]); });
  return { rects, circles };
}
