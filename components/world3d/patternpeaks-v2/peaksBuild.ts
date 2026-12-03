// builders for Pattern Peaks' carved stonework. Homes cut into the cliffs (a door,
// lit windows and a chimney venting from the hillside above), square pillars, stepped beams, lanterns,
// braziers, mine-cart rails, railings, stairs, bridges, crystal veins, scaffolds and battlements.
// Everything is added to a Bake, so a whole level merges into a few dozen draw calls.
import * as THREE from "three";
import { hash01 } from "@/components/world3d/three-build-utils";
import { Bake, M4, uvBox, scaleUV } from "./PeaksKit";
import { heightAt, type V2, type V3 } from "./peaksLayout";

/** Places parts in a local frame (x across, y up, z out of the rock towards you). */
export type Put = (key: string, geo: THREE.BufferGeometry, lx: number, ly: number, lz: number, lry?: number, lrx?: number, lrz?: number, colour?: string) => void;
export function framer(b: Bake, x: number, y: number, z: number, ry: number): Put {
  const c = Math.cos(ry), s = Math.sin(ry);
  return (key, geo, lx, ly, lz, lry = 0, lrx = 0, lrz = 0, colour) => b.add(key, geo, M4(x + lx * c + lz * s, y + ly, z - lx * s + lz * c, ry + lry, lrx, lrz), colour);
}

const BARREL = ["#6b4226", "#7a4b2a", "#5b3820"];
const FLOWERS = ["#ef4444", "#f472b6", "#fbbf24", "#a78bfa", "#ffffff"];

/* ───────────── Homes carved into the rock ───────────── */

export type Home = { x: number; y: number; z: number; ry: number; w: number; storeys: number; seed: number; forge: boolean; gold: boolean; chimney?: V3 };

/** A home cut into a cliff: a carved façade with a stepped door frame, square mullioned windows, a frieze,
 *  a lantern and things on the doorstep. Returns where its light and smoke come from. */
export function addHome(b: Bake, h: Home, glow: V3[], smoke: V3[], sparks: V3[]) {
  const put = framer(b, h.x, h.y, h.z, h.ry);
  const W = h.w, H = 4.4 * h.storeys + 1.2, r = (k: number) => hash01(h.seed, k);
  // The carved face, set into the rock, with rough rock cheeks so it sits in the cliff.
  put("carved", uvBox(W, H, 2.4, [6, 6], [r(1), r(2)]), 0, H / 2 - 0.4, -1.0);
  put("roughRock", new THREE.DodecahedronGeometry(1.6, 0).scale(1, H / 2.6, 1.2), -W / 2 - 0.6, H / 2 - 0.6, -0.9, r(3));
  put("roughRock", new THREE.DodecahedronGeometry(1.6, 0).scale(1, H / 2.6, 1.2), W / 2 + 0.6, H / 2 - 0.6, -0.9, r(4));
  put("darkStone", uvBox(W + 0.6, 0.5, 0.7), 0, H - 0.3, 0.35);
  // Frieze band of repeating shapes under the cornice.
  put("frieze", scaleUV(new THREE.PlaneGeometry(W - 0.4, 0.62), (W - 0.4) / 12, 0.41, r(5)), 0, H - 0.95, 0.205);
  // Door: stepped jambs and lintel (three receding frames), a gold diamond keystone.
  const dw = 1.7, dh = 2.75;
  put("door", new THREE.PlaneGeometry(dw, dh), 0, dh / 2 + 0.2, 0.22);
  for (let k = 0; k < 3; k++) {
    const gw = dw + 0.5 + k * 0.5, gh = dh + 0.35 + k * 0.32, dz = 0.3 - k * 0.07;
    put(k === 1 ? "darkStone" : "stone", uvBox(0.26, gh, 0.3), -gw / 2, gh / 2 + 0.2, dz);
    put(k === 1 ? "darkStone" : "stone", uvBox(0.26, gh, 0.3), gw / 2, gh / 2 + 0.2, dz);
    put(k === 1 ? "darkStone" : "stone", uvBox(gw + 0.26, 0.28, 0.3), 0, gh + 0.2, dz);
  }
  put(h.gold ? "gold" : "brass", new THREE.OctahedronGeometry(0.32, 0).scale(1, 1.2, 0.5), 0, dh + 1.3, 0.42);
  // Doorstep and a lantern.
  put("stone", uvBox(W - 0.4, 0.22, 1.8), 0, 0.11, 1.0);
  put("stone", uvBox(dw + 1.4, 0.2, 1.0), 0, 0.31, 0.6);
  const side = r(6) > 0.5 ? 1 : -1;
  put("iron", uvBox(0.08, 0.08, 0.6), side * (dw / 2 + 0.85), dh + 0.1, 0.5);
  put("glowWarm", uvBox(0.3, 0.42, 0.3), side * (dw / 2 + 0.85), dh - 0.25, 0.75);
  put("iron", uvBox(0.4, 0.08, 0.4), side * (dw / 2 + 0.85), dh, 0.75);
  glow.push(localToWorld(h, side * (dw / 2 + 0.85), dh - 0.25, 1.0));
  // Windows either side (and above, for two storeys).
  const bays = W > 6.4 ? [-W / 2 + 1.25, W / 2 - 1.25] : [r(7) > 0.5 ? W / 2 - 1.2 : -W / 2 + 1.2];
  bays.forEach((bx, k) => {
    const forgeHere = h.forge && k === 0;
    const ww = forgeHere ? 1.5 : 1.05, wh = forgeHere ? 1.3 : 1.2, wy = forgeHere ? 1.3 : 1.85;
    put(forgeHere ? "glowForge" : "window", new THREE.PlaneGeometry(ww, wh), bx, wy, 0.21);
    put("stone", uvBox(ww + 0.4, 0.2, 0.42), bx, wy - wh / 2 - 0.1, 0.32);
    put("stone", uvBox(ww + 0.5, 0.28, 0.36), bx, wy + wh / 2 + 0.14, 0.3);
    put("darkStone", uvBox(0.16, wh, 0.3), bx - ww / 2 - 0.08, wy, 0.28); put("darkStone", uvBox(0.16, wh, 0.3), bx + ww / 2 + 0.08, wy, 0.28);
    if (forgeHere) { sparks.push(localToWorld(h, bx, wy, 0.8)); glow.push(localToWorld(h, bx, wy, 1.4)); }
    else if (r(8 + k) > 0.45) {
      // Window box with flowers.
      put("timber", uvBox(ww + 0.2, 0.26, 0.34), bx, wy - wh / 2 - 0.28, 0.5);
      for (let f = 0; f < 4; f++) put("c:paint", new THREE.IcosahedronGeometry(0.13, 0), bx - ww / 2 + 0.2 + f * (ww - 0.4) / 3, wy - wh / 2 - 0.08, 0.52, 0, 0, 0, FLOWERS[(h.seed + f + k) % FLOWERS.length]);
    }
  });
  for (let s = 1; s < h.storeys; s++) {
    const y = 4.4 * s + 1.7;
    [-W / 4, W / 4].forEach((bx) => {
      put("window", new THREE.PlaneGeometry(0.95, 1.1), bx, y, 0.21);
      put("stone", uvBox(1.3, 0.2, 0.4), bx, y - 0.65, 0.32); put("stone", uvBox(1.4, 0.26, 0.34), bx, y + 0.68, 0.3);
    });
    if (r(12) > 0.5) {
      // A little stone balcony with a railing.
      put("stone", uvBox(W * 0.7, 0.3, 1.3), 0, y - 0.85, 0.75);
      for (let k = 0; k <= 5; k++) put("darkStone", uvBox(0.16, 0.8, 0.16), -W * 0.33 + (k * W * 0.66) / 5, y - 0.3, 1.32);
      put("darkStone", uvBox(W * 0.7, 0.14, 0.24), 0, y + 0.12, 1.32);
    }
  }
  // Things on the doorstep: barrels, a crate, a pot of flowers, or an anvil by a forge.
  const sx = -side * (dw / 2 + 1.0);
  if (h.forge) {
    put("iron", uvBox(0.9, 0.4, 0.4), sx, 0.95, 1.6); put("iron", uvBox(0.4, 0.75, 0.3), sx, 0.38, 1.6); put("darkStone", uvBox(0.8, 0.3, 0.8), sx, 0.15, 1.6);
  } else if (r(13) > 0.4) {
    put("c:paint", new THREE.CylinderGeometry(0.36, 0.32, 0.9, 10), sx, 0.45, 1.3, 0, 0, 0, BARREL[h.seed % 3]);
    put("iron", new THREE.TorusGeometry(0.36, 0.03, 4, 12), sx, 0.68, 1.3, 0, Math.PI / 2);
    put("iron", new THREE.TorusGeometry(0.34, 0.03, 4, 12), sx, 0.22, 1.3, 0, Math.PI / 2);
    if (r(14) > 0.5) put("timber", uvBox(0.7, 0.6, 0.7, [2, 2]), sx - side * 0.85 * -1, 0.3, 1.5, r(15));
  } else {
    put("c:paint", new THREE.CylinderGeometry(0.34, 0.26, 0.5, 8), sx, 0.25, 1.3, 0, 0, 0, "#9a5a3a");
    for (let f = 0; f < 5; f++) put("c:paint", new THREE.IcosahedronGeometry(0.16, 0), sx + Math.sin(f * 1.3) * 0.18, 0.62 + (f % 2) * 0.1, 1.3 + Math.cos(f * 1.3) * 0.18, 0, 0, 0, f === 2 ? "#4d7c3a" : FLOWERS[(h.seed + f) % FLOWERS.length]);
  }
  // The chimney on the hillside above.
  if (h.chimney) {
    const [cx, cy, cz] = h.chimney;
    b.add("stone", uvBox(1.0, 3.2, 1.0, [4, 4]), M4(cx, cy + 0.9, cz, h.ry));
    b.add("darkStone", uvBox(1.35, 0.3, 1.35), M4(cx, cy + 2.55, cz, h.ry));
    b.add("darkStone", uvBox(0.25, 0.5, 0.25), M4(cx - 0.4, cy + 2.95, cz, h.ry)); b.add("darkStone", uvBox(0.25, 0.5, 0.25), M4(cx + 0.4, cy + 2.95, cz, h.ry));
    b.add("darkStone", uvBox(1.2, 0.2, 1.2), M4(cx, cy + 3.3, cz, h.ry));
    smoke.push([cx, cy + 3.4, cz]);
  }
}
/** Where a home's chimney comes out: the first spot behind its door where the hillside rises over the roof. */
export function chimneyBehind(x: number, y: number, z: number, ry: number, storeys: number): V3 | undefined {
  const H = 4.4 * storeys + 1.2, bx = -Math.sin(ry), bz = -Math.cos(ry);
  for (let d = 1; d < 30; d += 0.5) {
    const px = x + bx * d, pz = z + bz * d;
    if (heightAt(px, pz) > y + H + 0.6) { const ex = px + bx * 1.2, ez = pz + bz * 1.2; return [ex, heightAt(ex, ez) - 0.4, ez]; }
  }
  return undefined;
}
export function localToWorld(h: { x: number; y: number; z: number; ry: number }, lx: number, ly: number, lz: number): V3 {
  const c = Math.cos(h.ry), s = Math.sin(h.ry);
  return [h.x + lx * c + lz * s, h.y + ly, h.z - lx * s + lz * c];
}

/* ───────────── Pillars, beams and walls ───────────── */

export type PillarStyle = "timber" | "small" | "massive" | "giant";
/** A square pillar: stepped plinth, chevron shaft, a glowing band of shapes, a stepped capital. */
export function addPillar(b: Bake, x: number, y: number, z: number, style: PillarStyle, height: number, gold = false) {
  if (style === "timber") {
    b.add("timber", uvBox(0.7, height, 0.7, [2, 2]), M4(x, y + height / 2, z));
    b.add("timber", uvBox(3.6, 0.6, 0.8, [2, 2]), M4(x, y + height - 0.3, z));
    [-1, 1].forEach((s) => b.add("timber", uvBox(0.3, 2.4, 0.3, [2, 2]), M4(x + s * 0.9, y + height - 1.3, z, 0, 0, s * 0.7)));
    b.add("iron", uvBox(0.76, 0.12, 0.76), M4(x, y + 1, z)); b.add("iron", uvBox(0.76, 0.12, 0.76), M4(x, y + height - 1.2, z));
    return;
  }
  const s = style === "small" ? 2.6 : style === "massive" ? 4 : 5.2;
  b.add("darkStone", uvBox(s + 1.6, 0.7, s + 1.6), M4(x, y + 0.35, z));
  b.add("stone", uvBox(s + 0.9, 0.7, s + 0.9), M4(x, y + 1.05, z));
  const shaftH = height - 4.2;
  b.add("pillar", uvBox(s, shaftH, s, [4, 6]), M4(x, y + 1.4 + shaftH / 2, z));
  // A band of glowing shapes a third of the way up, and gold rings in the kingdom.
  const band = y + 1.4 + shaftH * 0.32;
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2, fx = Math.sin(a) * (s / 2 + 0.03), fz = Math.cos(a) * (s / 2 + 0.03);
    b.add("frieze", scaleUV(new THREE.PlaneGeometry(s, 0.9), s / 12, 0.6, k * 0.25), M4(x + fx, band, z + fz, a));
  }
  b.add(gold ? "gold" : "darkStone", uvBox(s + 0.24, 0.2, s + 0.24), M4(x, band + 0.55, z));
  b.add(gold ? "gold" : "darkStone", uvBox(s + 0.24, 0.2, s + 0.24), M4(x, band - 0.55, z));
  // Stepped capital.
  const top = y + 1.4 + shaftH;
  b.add("stone", uvBox(s + 0.6, 0.6, s + 0.6), M4(x, top + 0.3, z));
  b.add("darkStone", uvBox(s + 1.4, 0.8, s + 1.4), M4(x, top + 1.0, z));
  b.add("stone", uvBox(s + 2.4, 1.0, s + 2.4), M4(x, top + 1.9, z));
  if (gold) b.add("gold", uvBox(s + 2.5, 0.16, s + 2.5), M4(x, top + 2.4, z));
}

/** A stepped stone beam spanning a hall (open to the sky between beams). */
export function addBeam(b: Bake, x0: number, x1: number, z: number, y: number, depth: number, gold = false) {
  const len = x1 - x0, cx = (x0 + x1) / 2;
  b.add("stone", uvBox(len, 2.6, depth, [4, 4]), M4(cx, y + 1.3, z));
  b.add("darkStone", uvBox(len, 0.8, depth + 0.8), M4(cx, y + 2.9, z));
  b.add("frieze", scaleUV(new THREE.PlaneGeometry(len, 1.2), len / 12, 0.8), M4(cx, y + 1.3, z + depth / 2 + 0.02));
  b.add("frieze", scaleUV(new THREE.PlaneGeometry(len, 1.2), len / 12, 0.8), M4(cx, y + 1.3, z - depth / 2 - 0.02, Math.PI));
  // Stepped corbels where it meets the walls.
  [[x0, 1], [x1, -1]].forEach(([ex, dir]) => {
    for (let k = 0; k < 4; k++) b.add("stone", uvBox(4 - k * 0.9, 1.1, depth + 0.4), M4(ex + dir * (2 - k * 0.45), y - 0.55 - k * 1.1, z));
  });
  if (gold) b.add("gold", uvBox(len, 0.18, depth + 0.2), M4(cx, y + 0.05, z));
}

/** A carved wall dressing along a hall wall: panels, pilasters, frieze bands and stepped niches. */
export function addHallWall(b: Bake, x: number, face: 1 | -1, z0: number, z1: number, height: number, pitch: number) {
  const len = z1 - z0, cz = (z0 + z1) / 2, ry = face > 0 ? Math.PI / 2 : -Math.PI / 2;
  b.add("carved", uvBox(1.6, height, len, [6, 6]), M4(x - face * 0.8, height / 2, cz));
  b.add("darkStone", uvBox(2.4, 1.0, len), M4(x, height + 0.5, cz));
  b.add("frieze", scaleUV(new THREE.PlaneGeometry(len, 1.3), len / 12, 0.87), M4(x + face * 0.02, height * 0.62, cz, ry));
  b.add("frieze", scaleUV(new THREE.PlaneGeometry(len, 0.9), len / 12, 0.6, 0.37), M4(x + face * 0.02, 1.6, cz, ry));
  for (let z = z0 + pitch / 2; z < z1; z += pitch) {
    b.add("stone", uvBox(1.6, height, 2.4, [4, 4]), M4(x + face * 0.4, height / 2, z));
    b.add("darkStone", uvBox(2.4, 1.2, 3.2), M4(x + face * 0.6, height - 0.6, z));
    b.add("darkStone", uvBox(2.4, 1.2, 3.2), M4(x + face * 0.6, 0.6, z));
  }
}

/* ───────────── Lights and fire ───────────── */

/** An iron lamp post with a square lantern. */
export function addLamp(b: Bake, x: number, y: number, z: number, h = 3.6) {
  b.add("darkStone", uvBox(0.7, 0.4, 0.7), M4(x, y + 0.2, z));
  b.add("iron", uvBox(0.16, h, 0.16), M4(x, y + h / 2, z));
  b.add("iron", uvBox(0.6, 0.12, 0.6), M4(x, y + h + 0.04, z));
  b.add("glowWarm", uvBox(0.42, 0.55, 0.42), M4(x, y + h + 0.38, z));
  b.add("iron", new THREE.ConeGeometry(0.42, 0.4, 4), M4(x, y + h + 0.86, z, Math.PI / 4));
}
/** A lantern hanging on a chain from a beam or bracket. */
export function addHangingLantern(b: Bake, x: number, y: number, z: number, drop = 2) {
  b.add("iron", uvBox(0.05, drop, 0.05), M4(x, y - drop / 2, z));
  b.add("iron", uvBox(0.5, 0.1, 0.5), M4(x, y - drop, z));
  b.add("glowWarm", uvBox(0.36, 0.5, 0.36), M4(x, y - drop - 0.3, z));
  b.add("iron", uvBox(0.5, 0.1, 0.5), M4(x, y - drop - 0.6, z));
}
/** A stone brazier with glowing coals. Returns the flame point. */
export function addBrazier(b: Bake, x: number, y: number, z: number, big = false): V3 {
  const s = big ? 1.6 : 1;
  b.add("darkStone", uvBox(0.9 * s, 0.4 * s, 0.9 * s), M4(x, y + 0.2 * s, z));
  b.add("stone", uvBox(0.5 * s, 1.0 * s, 0.5 * s), M4(x, y + 0.9 * s, z));
  b.add("iron", new THREE.CylinderGeometry(0.75 * s, 0.4 * s, 0.6 * s, 8, 1, true), M4(x, y + 1.7 * s, z));
  b.add("glowForge", new THREE.CylinderGeometry(0.66 * s, 0.66 * s, 0.1, 8), M4(x, y + 1.9 * s, z));
  return [x, y + 2.0 * s, z];
}

/* ───────────── Rails, railings, stairs and bridges ───────────── */

/** Mine-cart rails along a path, with timber trestles wherever the ground drops away. */
export function addRails(b: Bake, pts: V2[], ground: (x: number, z: number) => number, deck: (x: number, z: number) => number) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(len / 0.9));
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
      const y0 = deck(x0, z0), y1 = deck(x1, z1), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, my = (y0 + y1) / 2, seg = Math.hypot(x1 - x0, z1 - z0), pitch = -Math.atan2(y1 - y0, seg);
      b.add("timber", uvBox(1.9, 0.14, 0.32, [2, 2]), M4(mx, my + 0.07, mz, ry));
      [-0.55, 0.55].forEach((o) => b.add("iron", uvBox(0.1, 0.12, seg + 0.02), M4(mx + Math.cos(ry) * o, my + 0.2, mz - Math.sin(ry) * o, ry, pitch)));
      const g = ground(mx, mz);
      if (my - g > 0.8 && k % 3 === 0) {
        const h = Math.min(my - g, 70);
        [-0.9, 0.9].forEach((o) => b.add("timber", uvBox(0.3, h, 0.3, [2, 2]), M4(mx + Math.cos(ry) * o, my - h / 2, mz - Math.sin(ry) * o, ry)));
        if (k % 6 === 0) for (let yy = my - 3; yy > my - h; yy -= 4) b.add("timber", uvBox(2.2, 0.22, 0.22, [2, 2]), M4(mx, yy, mz, ry, 0, 0.5));
      }
    }
  }
}
/** A railing along a line: stone posts with a top rail, or iron posts with a sagging chain. */
export function addRailing(b: Bake, a: V2, c: V2, y: (x: number, z: number) => number, style: "stone" | "chain" | "timber" = "stone", every = 2.2) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(len / every)), ry = Math.atan2(c[0] - a[0], c[1] - a[1]);
  for (let k = 0; k <= n; k++) {
    const x = a[0] + ((c[0] - a[0]) * k) / n, z = a[1] + ((c[1] - a[1]) * k) / n, yy = y(x, z);
    if (style === "stone") { b.add("stone", uvBox(0.45, 1.1, 0.45), M4(x, yy + 0.55, z, ry)); b.add("darkStone", uvBox(0.6, 0.18, 0.6), M4(x, yy + 1.18, z, ry)); }
    else if (style === "chain") { b.add("iron", uvBox(0.18, 1.3, 0.18), M4(x, yy + 0.65, z, ry)); b.add("brass", new THREE.OctahedronGeometry(0.2, 0), M4(x, yy + 1.38, z)); }
    else b.add("timber", uvBox(0.22, 1.2, 0.22, [2, 2]), M4(x, yy + 0.6, z, ry));
    if (k === n) break;
    const x2 = a[0] + ((c[0] - a[0]) * (k + 1)) / n, z2 = a[1] + ((c[1] - a[1]) * (k + 1)) / n, y2 = y(x2, z2), seg = Math.hypot(x2 - x, z2 - z), pitch = -Math.atan2(y2 - yy, seg);
    if (style === "stone") b.add("stone", uvBox(0.3, 0.22, seg), M4((x + x2) / 2, (yy + y2) / 2 + 1.0, (z + z2) / 2, ry, pitch));
    else if (style === "chain") for (let j = 0; j < 4; j++) { const t = (j + 0.5) / 4, sag = Math.sin(t * Math.PI) * 0.35; b.add("iron", uvBox(0.07, 0.07, seg / 4 + 0.02), M4(x + (x2 - x) * t, yy + (y2 - yy) * t + 1.2 - sag, z + (z2 - z) * t, ry, pitch + (0.5 - t) * 0.7)); }
    else b.add("timber", uvBox(0.14, 0.14, seg, [2, 2]), M4((x + x2) / 2, (yy + y2) / 2 + 1.05, (z + z2) / 2, ry, pitch));
  }
}
/** Stone steps along a stair carve, each a block filling down to the step below. */
export function addSteps(b: Bake, a: V2, c: V2, half: number, y: (x: number, z: number) => number, rise = 0.5) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ry = Math.atan2(c[0] - a[0], c[1] - a[1]);
  const y0 = y(a[0], a[1]), y1 = y(c[0], c[1]), n = Math.max(1, Math.round(Math.abs(y1 - y0) / rise)), run = len / n;
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n, x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t, top = y0 + ((y1 - y0) * (k + 1)) / n;
    const h = Math.max(0.3, top - Math.min(y0, y1) + 0.4);
    b.add(k % 2 ? "stone" : "darkStone", uvBox(half * 2, h, run + 0.02, [4, 4]), M4(x, top - h / 2, z, ry));
  }
}
/** An arched stone bridge over a stream or the chasm, with parapets. */
export function addStoneBridge(b: Bake, a: V2, c: V2, half: number, y: (t: number) => number, chain = false) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ry = Math.atan2(c[0] - a[0], c[1] - a[1]), n = Math.max(4, Math.ceil(len / 1.2));
  const cs = Math.cos(ry), sn = Math.sin(ry);
  for (let k = 0; k < n; k++) {
    const t0 = k / n, t1 = (k + 1) / n, tm = (t0 + t1) / 2, x = a[0] + (c[0] - a[0]) * tm, z = a[1] + (c[1] - a[1]) * tm;
    const ya = y(t0), yb = y(t1), seg = len / n, pitch = -Math.atan2(yb - ya, seg), ym = (ya + yb) / 2;
    b.add("stone", uvBox(half * 2, 0.9, seg + 0.04, [4, 4]), M4(x, ym - 0.45, z, ry, pitch));
    [-1, 1].forEach((s) => {
      if (!chain) b.add("darkStone", uvBox(0.5, 0.9, seg + 0.04), M4(x + cs * s * (half - 0.25), ym + 0.45, z - sn * s * (half - 0.25), ry, pitch));
    });
  }
  // Supporting arch blocks underneath the middle.
  b.add("darkStone", uvBox(half * 2 - 0.4, 1.4, len * 0.5), M4((a[0] + c[0]) / 2, y(0.5) - 1.6, (a[1] + c[1]) / 2, ry));
  if (chain) [-1, 1].forEach((s) => addRailing(b, [a[0] + cs * s * (half - 0.3), a[1] - sn * s * (half - 0.3)], [c[0] + cs * s * (half - 0.3), c[1] - sn * s * (half - 0.3)], (xx, zz) => {
    const t = Math.min(1, Math.max(0, ((xx - a[0]) * (c[0] - a[0]) + (zz - a[1]) * (c[1] - a[1])) / (len * len))); return y(t);
  }, "chain", 2.4));
}

/* ───────────── Crystals, rubble, scaffolds and walls ───────────── */

/** A zig-zag vein of glowing crystal across a rock face. */
export function addCrystalVein(b: Bake, at: V3, ry: number, len: number, seed: number, violet = false) {
  let x = 0, y = 0;
  for (let k = 0; k < 7; k++) {
    const nx = x + len / 7, ny = y + (hash01(seed + k, 3) - 0.5) * 2.4, seg = Math.hypot(nx - x, ny - y), a = Math.atan2(ny - y, nx - x);
    const c = Math.cos(ry), s = Math.sin(ry), mx = (x + nx) / 2;
    b.add(violet ? "crystalViolet" : "crystal", new THREE.BoxGeometry(seg + 0.1, 0.22, 0.22), M4(at[0] + mx * c, at[1] + (y + ny) / 2, at[2] - mx * s, ry, 0, a));
    if (hash01(seed + k, 5) > 0.55) b.add(violet ? "crystalViolet" : "crystal", new THREE.OctahedronGeometry(0.35, 0).scale(0.6, 1.6, 0.6), M4(at[0] + nx * c, at[1] + ny + 0.3, at[2] - nx * s, 0, 0, hash01(seed + k, 6) - 0.5));
    x = nx; y = ny;
  }
}
/** A cluster of crystals on the ground. */
export function addCrystalCluster(b: Bake, x: number, y: number, z: number, size: number, seed: number, violet = false) {
  for (let k = 0; k < 5; k++) {
    const a = hash01(seed + k, 1) * Math.PI * 2, r = hash01(seed + k, 2) * size * 0.6, s = size * (0.4 + hash01(seed + k, 3) * 0.6);
    b.add(violet || k % 3 === 2 ? "crystalViolet" : "crystal", new THREE.OctahedronGeometry(0.5, 0).scale(s * 0.6, s * 2, s * 0.6), M4(x + Math.cos(a) * r, y + s * 0.7, z + Math.sin(a) * r, a, (hash01(seed + k, 4) - 0.5) * 0.7, (hash01(seed + k, 5) - 0.5) * 0.7));
  }
}
/** Fallen rock. */
export function addRubble(b: Bake, x: number, y: number, z: number, r: number, seed: number) {
  for (let k = 0; k < 6; k++) {
    const a = hash01(seed + k, 1) * Math.PI * 2, d = hash01(seed + k, 2) * r, s = 0.4 + hash01(seed + k, 3) * r * 0.45;
    b.add("roughRock", new THREE.DodecahedronGeometry(s, 0), M4(x + Math.cos(a) * d, y + s * 0.5, z + Math.sin(a) * d, a, hash01(seed + k, 4)));
  }
}
/** Timber scaffolding against a rock face (the young mine). */
export function addScaffold(b: Bake, x: number, y: number, z: number, ry: number, w: number, h: number) {
  const put = framer(b, x, y, z, ry);
  for (let lx = -w / 2; lx <= w / 2 + 0.01; lx += w / 3) { put("timber", uvBox(0.25, h, 0.25, [2, 2]), lx, h / 2, 1.6); put("timber", uvBox(0.25, h, 0.25, [2, 2]), lx, h / 2, 0.3); }
  for (let ly = 2.6; ly < h; ly += 2.6) {
    put("timber", uvBox(w + 0.4, 0.12, 1.6, [2, 2]), 0, ly, 0.95);
    put("timber", uvBox(w + 0.3, 0.16, 0.16, [2, 2]), 0, ly + 1.0, 1.65);
  }
  put("timber", uvBox(0.16, Math.hypot(w, h) * 0.9, 0.16, [2, 2]), 0, h / 2, 1.7, 0, 0, Math.atan2(w, h));
}
/** Battlements along a ledge edge (strongholds). */
export function addBattlement(b: Bake, a: V2, c: V2, y: (x: number, z: number) => number) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ry = Math.atan2(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.floor(len / 1.6));
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n, x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t, yy = y(x, z);
    b.add("stone", uvBox(0.8, 1.1, len / n + 0.02, [4, 4]), M4(x, yy + 0.55, z, ry));
    if (k % 2 === 0) b.add("darkStone", uvBox(0.9, 0.8, len / n * 0.9), M4(x, yy + 1.5, z, ry));
  }
}
/** A tower carved up a cliff face: a column of windows under a stepped crown with a flag. */
export function addCliffTower(b: Bake, x: number, y: number, z: number, ry: number, h: number, flags: V3[], gold = false) {
  const put = framer(b, x, y, z, ry);
  put("carved", uvBox(6, h, 3, [6, 6]), 0, h / 2, -0.6);
  put("stone", uvBox(1, h, 1.2), -3.1, h / 2, 0.4); put("stone", uvBox(1, h, 1.2), 3.1, h / 2, 0.4);
  for (let yy = 4; yy < h - 3; yy += 4.4) { put("window", new THREE.PlaneGeometry(1.2, 1.6), 0, yy, 0.92); put("stone", uvBox(1.8, 0.24, 0.5), 0, yy - 0.95, 1.0); put("stone", uvBox(1.9, 0.3, 0.5), 0, yy + 0.98, 1.0); }
  put("frieze", scaleUV(new THREE.PlaneGeometry(6.6, 1), 0.55, 0.66), 0, h - 1.6, 1.12);
  for (let k = 0; k < 3; k++) put(k === 1 && gold ? "gold" : "darkStone", uvBox(7.4 - k * 1.8, 1, 4 - k * 0.8), 0, h + 0.5 + k, -0.2);
  put("iron", uvBox(0.14, 4, 0.14), 0, h + 5, -0.2);
  flags.push(localToWorld({ x, y, z, ry }, 0, h + 6.4, -0.2));
}
/** A tall obelisk patterned with shapes (the kingdom's processional way). */
export function addObelisk(b: Bake, x: number, y: number, z: number, h: number, gold: boolean) {
  b.add("darkStone", uvBox(2.4, 0.8, 2.4), M4(x, y + 0.4, z));
  b.add("pillar", new THREE.CylinderGeometry(0.7, 1.05, h, 4, 1).rotateY(Math.PI / 4), M4(x, y + 0.8 + h / 2, z));
  b.add(gold ? "gold" : "brass", new THREE.ConeGeometry(0.72, 1.4, 4).rotateY(Math.PI / 4), M4(x, y + 0.8 + h + 0.7, z));
  b.add("glowEmerald", uvBox(1.7, 0.18, 1.7), M4(x, y + 0.8 + h * 0.3, z));
}
/** A wooden crate stack and barrels (market, mine and forge clutter). */
export function addClutter(b: Bake, x: number, y: number, z: number, seed: number) {
  const r = (k: number) => hash01(seed, k);
  b.add("timber", uvBox(0.9, 0.9, 0.9, [2, 2]), M4(x, y + 0.45, z, r(1)));
  if (r(2) > 0.4) b.add("timber", uvBox(0.7, 0.7, 0.7, [2, 2]), M4(x + 0.1, y + 1.25, z, r(3)));
  b.add("c:paint", new THREE.CylinderGeometry(0.36, 0.32, 0.9, 10), M4(x + 1.0, y + 0.45, z + 0.2), BARREL[seed % 3]);
  if (r(4) > 0.5) b.add("c:paint", new THREE.CylinderGeometry(0.36, 0.32, 0.9, 10), M4(x + 0.9, y + 0.45, z - 0.8), BARREL[(seed + 1) % 3]);
  if (r(5) > 0.5) b.add("c:paint", new THREE.SphereGeometry(0.5, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2), M4(x - 0.9, y, z + 0.3), "#6b625a");
}
