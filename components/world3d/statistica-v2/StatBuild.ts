// Statistica's architecture, written into a Kit. Slender pale-stone columns,
// leaf-and-vine arches, swooping verdigris roofs with needle finials, warm timber, hanging lanterns.
// Original designs inspired by a hidden valley sanctuary; nothing here copies a film's buildings.
import * as THREE from "three";
import { hash01 } from "@/components/world3d/three-build-utils";
import type { CameraPost } from "@/lib/world3d/camera-obstacles";
import { AUTUMN, EVERGREEN, ST, type Kit } from "./StatKit";
import type { V3 } from "./StatLayout";

const STONE = ["#efe9dc", "#e8e1d2", "#f3eee4", "#e4ddcc"];
// Pale verdigris, sage and soft copper-gold: light elven roofs, never dark chalet slate.
const ROOF = ["#9cc2b0", "#b4cdbd", "#d2b47a", "#a9c4c6", "#c9a66b"];
const TRIM = "#d9b26a";

/** A roof profile that sweeps up from a flared eave to a needle tip (lathe). `sides` 4 gives a hall roof. */
export function sweptRoof(k: Kit, r: number, h: number, y: number, colour: string, sides = 16, stretch: [number, number] = [1, 1], ry = 0) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(r * 1.3, 0.35), new THREE.Vector2(r * 1.26, 0.18), new THREE.Vector2(r * 1.12, 0.02)];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(Math.max(0.03, r * Math.pow(1 - t, 2.3)), 0.05 + t * h)); }
  const g = new THREE.LatheGeometry(pts, sides);
  if (sides === 4) g.rotateY(Math.PI / 4).scale(Math.SQRT2, 1, Math.SQRT2);
  k.geo("roof", g, [0, y, 0], colour, [0, ry, 0], [stretch[0], 1, stretch[1]]);
}

/** Needle finial with a gold leaf bead. */
export function finial(k: Kit, y: number, h = 2.4) {
  k.cyl("metal", 0.02, 0.08, h, [0, y + h / 2, 0], ST.gold, 6);
  k.ball("metal", 0.16, [0, y + h * 0.35, 0], ST.gold, [1, 1.5, 1], 0);
}

/** A tall pointed-arch window facing +Z at the origin: stone frame, dark pane, warm glow when lit. */
export function archWindow(k: Kit, w: number, h: number, lit: boolean, simple = false) {
  if (simple) {
    // Seen from far below (cliff ledges): just the lit or dark opening and a pale frame.
    k.box(lit ? "glow" : "pane", [w, h + w * 0.5, 0.1], [0, w * 0.25, 0], lit ? "#ffcf7a" : "#36424a");
    k.box("stone", [w + 0.3, 0.12, 0.25], [0, -h / 2 - 0.06, 0.08], "#f6f1e6");
    return;
  }
  k.box("pane", [w, h, 0.1], [0, 0, 0], "#36424a");
  k.geo("pane", new THREE.CylinderGeometry(0, w / 2, w * 0.9, 4, 1).rotateY(Math.PI / 4).scale(Math.SQRT2 / 1, 1, 0.07), [0, h / 2 + w * 0.45, 0], "#36424a");
  if (lit) { k.box("glow", [w * 0.78, h * 0.92, 0.04], [0, 0, 0.05], "#ffcf7a"); k.geo("glow", new THREE.CylinderGeometry(0, w * 0.38, w * 0.7, 4, 1).rotateY(Math.PI / 4).scale(Math.SQRT2, 1, 0.04), [0, h / 2 + w * 0.35, 0.05], "#ffcf7a"); }
  // Thin mullion, frame and a leaf keystone.
  k.box("stone", [0.07, h, 0.14], [0, 0, 0.06], "#f6f1e6");
  [-1, 1].forEach((s) => { k.box("stone", [0.12, h + 0.1, 0.18], [s * (w / 2 + 0.04), 0, 0.03], "#f6f1e6"); k.beam("stone", [s * (w / 2 + 0.04), h / 2, 0.05], [0, h / 2 + w * 0.95, 0.05], 0.07, "#f6f1e6", 4); });
  k.box("stone", [w + 0.35, 0.12, 0.3], [0, -h / 2 - 0.06, 0.1], "#f6f1e6");
  k.ball("metal", 0.1, [0, h / 2 + w * 0.98, 0.1], ST.gold, [1, 1.6, 0.5], 0);
}

/** A leaf-and-vine arch between two columns (in the local XY plane, facing Z). */
export function leafArch(k: Kit, span: number, y: number, seed: number, colour = "#f3eee3", leaves = true) {
  // Two arcs meeting in a soft point.
  const r = span * 0.62, off = r - span / 2;
  [-1, 1].forEach((s) => k.geo("stone", new THREE.TorusGeometry(r, 0.09, 3, 6, Math.PI * 0.42), [-s * off, y, 0], colour, [0, s < 0 ? Math.PI : 0, 0]));
  if (!leaves) return;
  [-1, 1].forEach((s) => {
    for (let l = 1; l <= 4; l++) {
      const phi = Math.PI * 0.42 * (l / 4.6), lx = s * (-off + r * Math.cos(phi)), ly = y + r * Math.sin(phi);
      k.geo("metal", new THREE.OctahedronGeometry(0.15, 0), [lx, ly, 0.05], hash01(seed + l + s, 3) > 0.4 ? ST.gold : "#c98d3a", [0, 0, s * (phi + 0.6)], [0.5, 1.4, 0.3]);
    }
  });
}

/** A hanging lantern on a chain from (x, y, z), its light hanging `drop` below. */
export function lantern(k: Kit, x: number, y: number, z: number, drop = 0.8, colour = "#ffd27a", size = 1) {
  k.beam("metal", [x, y, z], [x, y - drop, z], 0.02 * size, ST.iron, 4);
  k.cyl("metal", 0.05 * size, 0.2 * size, 0.18 * size, [x, y - drop - 0.06 * size, z], ST.iron, 6);
  k.geo("glow", new THREE.OctahedronGeometry(0.2 * size, 0), [x, y - drop - 0.32 * size, z], colour, [0, 0, 0], [1, 1.5, 1]);
  k.cyl("metal", 0.14 * size, 0.04 * size, 0.12 * size, [x, y - drop - 0.6 * size, z], ST.iron, 6);
}

/** A slender lamp post with a lantern hanging from a curled arm. */
export function lampPost(k: Kit, x: number, z: number, y0: number, ry = 0, h = 3.6) {
  k.at(x, y0, z, ry, () => {
    k.cyl("stone", 0.22, 0.3, 0.4, [0, 0.2, 0], "#efe9dc", 8);
    k.cyl("metal", 0.05, 0.08, h, [0, h / 2 + 0.3, 0], ST.iron, 6);
    k.geo("metal", new THREE.TorusGeometry(0.4, 0.035, 4, 10, Math.PI * 1.2), [0.4, h + 0.25, 0], ST.iron, [0, 0, -0.3]);
    lantern(k, 0.78, h + 0.38, 0, 0.18);
  });
}

/* ───────────── Pavilion: an open round pavilion of slender columns ───────────── */

export function pavilion(k: Kit, x: number, y: number, z: number, r: number, seed: number) {
  const cols = r > 2.7 ? 8 : 6, ch = 2.9 + r * 0.45, roof = ROOF[seed % ROOF.length];
  k.at(x, y, z, hash01(seed, 1) * Math.PI, () => {
    k.cyl("stone", r + 0.9, r + 1.1, 0.35, [0, 0.17, 0], "#e4ddcc", cols * 2);
    k.cyl("stone", r + 0.4, r + 0.55, 0.3, [0, 0.5, 0], "#f1ece2", cols * 2);
    k.geo("flag", new THREE.CircleGeometry(r + 0.38, cols * 2).rotateX(-Math.PI / 2), [0, 0.66, 0], "#ffffff");
    for (let c = 0; c < cols; c++) {
      const a = (c / cols) * Math.PI * 2, px = Math.sin(a) * r, pz = Math.cos(a) * r;
      k.cyl("stone", 0.11, 0.15, ch, [px, 0.65 + ch / 2, pz], "#f6f2ea", 6);
      k.cyl("stone", 0.24, 0.2, 0.2, [px, 0.75, pz], "#ebe4d6", 6);
      k.cyl("stone", 0.14, 0.26, 0.3, [px, 0.65 + ch, pz], "#f6f2ea", 6);
      // Leaf arch to the next column.
      const a2 = ((c + 1) / cols) * Math.PI * 2, mx = (Math.sin(a) + Math.sin(a2)) / 2 * r, mz = (Math.cos(a) + Math.cos(a2)) / 2 * r, span = 2 * r * Math.sin(Math.PI / cols);
      k.at(mx, 0, mz, Math.atan2(mx, mz), () => leafArch(k, span, 0.65 + ch - span * 0.62, seed + c));
      // Autumn vines on some columns.
      if ((c + seed) % 3 === 0) for (let v = 0; v < 4; v++) k.ball("leaf", 0.26, [px * 1.06, 1 + v * (ch / 4), pz * 1.06], AUTUMN[(v + c) % AUTUMN.length], [1, 1.3, 1], 0);
    }
    k.cyl("stone", r + 0.3, r + 0.2, 0.4, [0, 0.95 + ch, 0], "#f6f2ea", cols * 2);
    k.cyl("metal", r + 0.32, r + 0.32, 0.08, [0, 1.12 + ch, 0], TRIM, cols * 2);
    sweptRoof(k, r + 0.6, r * 1.9 + 1.6, 1.15 + ch, roof, cols * 2);
    finial(k, 1.15 + ch + r * 1.9 + 1.5, 1.8);
    lantern(k, 0, 1.0 + ch, 0, 0.7, "#ffd27a", 1.2);
    // A carved bench ring inside.
    for (let b = 0; b < cols; b += 2) { const a = ((b + 0.5) / cols) * Math.PI * 2; k.box("wood", [1.2, 0.12, 0.45], [Math.sin(a) * (r - 0.6), 1.1, Math.cos(a) * (r - 0.6)], "#9a6a44", a + Math.PI / 2); }
  });
}

/* ───────────── Spire: a tall thin tower with ring balconies ───────────── */

export function spire(k: Kit, x: number, y: number, z: number, h: number, r: number, seed: number, simple = false) {
  const roof = ROOF[(seed + 2) % ROOF.length];
  k.at(x, y, z, hash01(seed, 4) * Math.PI, () => {
    k.cyl("stone", r * 1.6, r * 1.9, 1, [0, 0.5, 0], "#e4ddcc", 10);
    k.cyl("stone", r * 0.78, r, h, [0, 1 + h / 2, 0], STONE[seed % STONE.length], 10);
    // Ring balconies and slit windows.
    const rings = Math.max(1, Math.floor(h / 8));
    for (let b = 1; b <= rings; b++) {
      const by = 1 + (b / (rings + 0.6)) * h, br = r * (1 - 0.22 * (by / h)) + 0.9;
      k.cyl("stone", br, br - 0.3, 0.25, [0, by, 0], "#f1ece2", 14);
      for (let p = 0; p < 10; p++) { const a = (p / 10) * Math.PI * 2; k.cyl("metal", 0.025, 0.025, 0.8, [Math.sin(a) * (br - 0.1), by + 0.5, Math.cos(a) * (br - 0.1)], ST.iron, 3); }
      k.geo("metal", new THREE.TorusGeometry(br - 0.1, 0.03, 3, 14), [0, by + 0.9, 0], ST.iron, [Math.PI / 2, 0, 0]);
      // Corbels under the balcony.
      for (let c = 0; c < 6; c++) { const a = (c / 6) * Math.PI * 2; k.geo("stone", new THREE.ConeGeometry(0.18, 0.7, 4), [Math.sin(a) * (br - 0.6), by - 0.45, Math.cos(a) * (br - 0.6)], "#e4ddcc", [Math.PI, 0, 0]); }
    }
    for (let w = 0; w < Math.floor(h / 3.4); w++) {
      const wy = 3 + w * 3.4, a = (w % 4) * (Math.PI / 2) + (w % 2) * 0.4, rr = r * (1 - 0.22 * (wy / h));
      k.at(Math.sin(a) * rr, 1 + wy, Math.cos(a) * rr, a, () => archWindow(k, 0.5, 1.1, hash01(seed + w, 5) > 0.45, simple));
    }
    const top = 1 + h;
    k.cyl("stone", r * 1.15, r * 0.85, 0.5, [0, top, 0], "#f6f2ea", 12);
    for (let c = 0; c < 6; c++) { const a = (c / 6) * Math.PI * 2; k.cyl("stone", 0.07, 0.07, 1.6, [Math.sin(a) * r * 0.95, top + 1, Math.cos(a) * r * 0.95], "#f6f2ea", 5); }
    sweptRoof(k, r * 1.3, r * 4.2 + 2, top + 1.8, roof, 12);
    finial(k, top + 1.8 + r * 4.2 + 1.9, 2.6);
  });
}

/* ───────────── Hall: a long stone-and-timber hall with a swept roof ───────────── */

export function hall(k: Kit, x: number, y: number, z: number, ry: number, w: number, d: number, storeys: number, seed: number, opts: { balcony?: boolean; tower?: boolean; lite?: boolean } = {}) {
  const wall = STONE[seed % STONE.length], roof = ROOF[seed % ROOF.length], fh = 3.6, H = storeys * fh;
  k.at(x, y, z, ry, () => {
    // Stepped plinth and body: stone below, timber-framed upper storeys with deep eaves.
    k.box("stone", [w + 1.2, 0.5, d + 1.2], [0, 0.25, 0], "#e0d8c8");
    k.box("stone", [w, fh, d], [0, 0.5 + fh / 2, 0], wall);
    if (storeys > 1) {
      // Upper storeys: a slimmer pale-stone body wrapped in an open colonnade of slender columns.
      k.box("stone", [w - 1.4, H - fh, d - 1.4], [0, 0.5 + fh + (H - fh) / 2, 0], "#f3eee4");
      for (let s = 1; s < storeys; s++) {
        const sy = 0.5 + s * fh, n = Math.round(w / 1.6);
        k.box("stone", [w + 0.1, 0.22, d + 0.1], [0, sy, 0], "#f6f1e6");
        k.box("metal", [w + 0.14, 0.06, d + 0.14], [0, sy + 0.12, 0], TRIM);
        for (let p = 0; p <= n; p++) {
          const px = -w / 2 + 0.1 + p * ((w - 0.2) / n);
          [-1, 1].forEach((f) => { k.cyl("stone", 0.07, 0.1, fh - 0.3, [px, sy + fh / 2, f * (d / 2 - 0.1)], "#faf6ee", 5); if (p < n && f > 0 && !opts.lite && s === storeys - 1) k.at(px + (w - 0.2) / n / 2, sy, f * (d / 2 - 0.1), 0, () => leafArch(k, (w - 0.2) / n, fh - 0.3 - (w - 0.2) / n * 0.62, seed + p, "#faf6ee", false)); });
        }
      }
    }
    k.box("stone", [w + 0.5, 0.3, d + 0.5], [0, 0.5 + fh, 0], "#f6f1e6");
    // Carved brackets under the eaves.
    for (let b = 0; b <= Math.round(w / 1.6); b++) { const bx = -w / 2 + b * (w / Math.round(w / 1.6)); [-1, 1].forEach((s) => k.geo("stone", new THREE.BoxGeometry(0.16, 0.16, 1.1), [bx, 0.5 + H - 0.2, s * (d / 2 + 0.4)], "#e8e1d2", [s * 0.6, 0, 0])); }
    // Swept roof over the hall, ridge crest and finials.
    sweptRoof(k, Math.min(w, d) / 2 + 0.6, Math.min(w, d) * 0.75 + 1.4, 0.5 + H, roof, 4, [w / Math.min(w, d), d / Math.min(w, d)]);
    finial(k, 0.5 + H + Math.min(w, d) * 0.75 + 1.3, 1.8);
    // Front: a porch of slender columns and leaf arches, tall door, windows on every floor.
    const front = d / 2, porch = Math.min(w - 2, 7);
    k.box("stone", [porch + 1, 0.3, 2.4], [0, 0.65, front + 1.2], "#efe9dc");
    const pc = Math.max(3, Math.round(porch / 2.2) + 1);
    for (let p = 0; p < pc; p++) { const px = -porch / 2 + p * (porch / (pc - 1)); k.cyl("stone", 0.11, 0.15, fh - 0.4, [px, 0.8 + (fh - 0.4) / 2, front + 2.1], "#f6f2ea", 8); }
    for (let p = 0; p < pc - 1; p++) { const px = -porch / 2 + (p + 0.5) * (porch / (pc - 1)); k.at(px, 0, front + 2.1, 0, () => leafArch(k, porch / (pc - 1), fh - 0.9, seed + p)); }
    k.box("stone", [porch + 0.6, 0.3, 2.6], [0, fh + 0.5, front + 1.2], "#f6f1e6");
    sweptRoof(k, 1.2, 1.2, fh + 0.65, roof, 4, [porch / 2.2, 1.1]);
    k.box("wood", [1.5, 2.7, 0.14], [0, 0.5 + 1.35, front + 0.03], "#6b4528");
    k.geo("wood", new THREE.CylinderGeometry(0, 0.75, 0.7, 4, 1).rotateY(Math.PI / 4).scale(Math.SQRT2, 1, 0.1), [0, 0.5 + 2.7 + 0.35, front + 0.03], "#6b4528");
    lantern(k, porch / 2 - 0.4, fh + 0.3, front + 2.1, 0.6);
    lantern(k, -porch / 2 + 0.4, fh + 0.3, front + 2.1, 0.6);
    const cols = Math.max(2, Math.floor((w - 1.6) / 2.3));
    for (let s = 0; s < storeys; s++) {
      const wy = 0.5 + s * fh + fh * 0.48;
      for (let c = 0; c < cols; c++) {
        const wx = -w / 2 + 0.8 + (c + 0.5) * ((w - 1.6) / cols);
        if (s === 0 && Math.abs(wx) < 1.4) continue;
        k.at(wx, wy, front + 0.02, 0, () => archWindow(k, 0.85, 1.7, hash01(seed * 13 + s * 7 + c, 6) > 0.45, opts.lite));
        if (!opts.lite) k.at(wx, wy, -front - 0.02, Math.PI, () => archWindow(k, 0.85, 1.7, hash01(seed * 17 + s * 5 + c, 7) > 0.6, true));
      }
      const sc = Math.max(1, Math.floor((d - 1.6) / 2.6));
      [-1, 1].forEach((side) => { for (let c = 0; c < sc; c++) k.at(side * (w / 2 + 0.02), wy, -d / 2 + 0.8 + (c + 0.5) * ((d - 1.6) / sc), side * Math.PI / 2, () => archWindow(k, 0.75, 1.5, hash01(seed * 19 + s + c + side, 8) > 0.55, true)); });
    }
    // A balcony on the upper floor along one side, on carved corbels, with a lantern and flower boxes.
    if (opts.balcony && storeys > 1) {
      const by = 0.5 + fh, bw = d - 1, bx = w / 2 + 1.1;
      k.box("stone", [2.2, 0.2, bw], [bx, by, 0], "#efe9dc");
      for (let c = 0; c < 4; c++) k.geo("stone", new THREE.BoxGeometry(0.3, 0.3, 1.8), [w / 2 + 0.7, by - 0.6, -bw / 2 + 0.4 + c * (bw - 0.8) / 3], "#e4ddcc", [0, Math.PI / 2, -0.7]);
      k.box("metal", [0.08, 0.08, bw], [bx + 1.05, by + 1.05, 0], TRIM);
      for (let p = 0; p <= Math.round(bw / 0.35); p++) k.cyl("stone", 0.04, 0.06, 1, [bx + 1.05, by + 0.55, -bw / 2 + p * 0.35], "#faf6ee", 4);
      [-1, 1].forEach((s) => k.box("metal", [2.2, 0.08, 0.08], [bx, by + 1.05, s * bw / 2], TRIM));
      for (let f = 0; f < 8; f++) k.ball("flower", 0.16, [bx + 1.15, by + 1.1, -bw / 2 + 0.4 + f * (bw - 0.8) / 7], AUTUMN[(seed + f) % AUTUMN.length], [1, 1, 1], 0);
      lantern(k, bx + 0.8, by + fh - 0.4, 0, 0.7);
    }
    // A round corner tower with its own swept roof.
    if (opts.tower) {
      const tx = -w / 2, tz = d / 2, th = H + 4.5, tr = 1.7;
      k.cyl("stone", tr, tr + 0.2, th, [tx, 0.5 + th / 2, tz], wall, 12);
      k.cyl("stone", tr + 0.3, tr, 0.4, [tx, 0.5 + th, tz], "#f6f1e6", 12);
      for (let w2 = 0; w2 < 3; w2++) k.at(tx + Math.sin(Math.PI / 4) * tr, 3 + w2 * 3.4, tz + Math.cos(Math.PI / 4) * tr, Math.PI / 4, () => archWindow(k, 0.5, 1.1, w2 !== 1));
      k.at(tx, 0, tz, 0, () => { sweptRoof(k, tr + 0.5, tr * 3.4 + 1.5, 0.9 + th, roof, 12); finial(k, 0.9 + th + tr * 3.4 + 1.4, 2.2); });
    }
    // Autumn ivy up one corner.
    if (!opts.lite) for (let v = 0; v < storeys * 5; v++) k.ball("leaf", 0.35 + hash01(seed + v, 9) * 0.25, [w / 2 + 0.05 - hash01(seed + v, 10) * 0.4, 0.8 + v * 0.7, -d / 2 + hash01(seed + v, 11) * 1.2], AUTUMN[(v + seed) % AUTUMN.length], [0.6, 1.2, 1], 0);
  });
}

/** A slender round tower-house: pale stone drum, a ring balcony, tall arched windows and a swooping needle roof. */
export function cottage(k: Kit, x: number, y: number, z: number, ry: number, w: number, d: number, seed: number) {
  const roof = ROOF[(seed + 1) % ROOF.length], r = Math.min(w, d) * 0.42, h = 5.2 + hash01(seed, 12) * 2;
  k.at(x, y, z, ry, () => {
    k.cyl("stone", r + 0.7, r + 0.9, 0.4, [0, 0.2, 0], "#e0d8c8", 16);
    k.cyl("stone", r * 0.92, r, h, [0, 0.4 + h / 2, 0], STONE[seed % STONE.length], 16);
    k.cyl("stone", r + 0.9, r + 0.6, 0.22, [0, 0.4 + h * 0.55, 0], "#f6f1e6", 18);
    for (let p = 0; p < 16; p++) { const a = (p / 16) * Math.PI * 2; k.cyl("stone", 0.04, 0.05, 0.8, [Math.sin(a) * (r + 0.75), 0.4 + h * 0.55 + 0.5, Math.cos(a) * (r + 0.75)], "#faf6ee", 4); }
    k.geo("metal", new THREE.TorusGeometry(r + 0.75, 0.03, 4, 24), [0, 0.4 + h * 0.55 + 0.9, 0], TRIM, [Math.PI / 2, 0, 0]);
    for (let c = 0; c < 6; c++) { const a = (c / 6) * Math.PI * 2; k.geo("stone", new THREE.ConeGeometry(0.16, 0.6, 4), [Math.sin(a) * (r + 0.3), 0.4 + h * 0.55 - 0.4, Math.cos(a) * (r + 0.3)], "#e4ddcc", [Math.PI, 0, 0]); }
    for (let wi = 0; wi < 4; wi++) { const a = wi * (Math.PI / 2) + 0.3; k.at(Math.sin(a) * r * 0.97, 0.4 + (wi % 2 ? h * 0.78 : h * 0.3), Math.cos(a) * r * 0.97, a, () => archWindow(k, 0.55, 1.3, hash01(seed + wi, 12) > 0.35)); }
    k.box("wood", [1, 2, 0.12], [0, 1.4, r * 0.98], "#6b4528");
    k.cyl("stone", r + 0.25, r * 0.95, 0.35, [0, 0.4 + h, 0], "#f6f1e6", 16);
    sweptRoof(k, r + 0.3, r * 2.6 + 2.4, 0.55 + h, roof, 16);
    finial(k, 0.55 + h + r * 2.6 + 2.3, 1.8);
    lantern(k, 0, 0.4 + h * 0.55 - 0.1, r + 0.9, 0.6);
    for (let f = 0; f < 6; f++) { const a = (f / 6) * Math.PI * 2 + 0.4; k.ball("flower", 0.15, [Math.sin(a) * (r + 0.55), 0.5, Math.cos(a) * (r + 0.55)], AUTUMN[(f + seed) % AUTUMN.length], [1, 1, 1], 0); }
  });
}

/* ───────────── Bridges ───────────── */

/** A graceful arched stone bridge crossing along X at z, deck following `deck(x)`. */
export function archBridge(k: Kit, x0: number, x1: number, z: number, half: number, deck: (x: number) => number, seed: number) {
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, ya = deck(a), yb = deck(b), len = Math.hypot(b - a, yb - ya), ang = Math.atan2(yb - ya, b - a);
    k.geo("flag", new THREE.BoxGeometry(len + 0.06, 0.4, half * 2), [(a + b) / 2, (ya + yb) / 2 - 0.2, z], "#ffffff", [0, 0, ang]);
    [-1, 1].forEach((s) => {
      k.geo("stone", new THREE.BoxGeometry(len + 0.06, 0.14, 0.3), [(a + b) / 2, (ya + yb) / 2 + 0.95, z + s * (half + 0.05)], "#f4efe5", [0, 0, ang]);
      k.geo("stone", new THREE.BoxGeometry(len + 0.06, 0.25, 0.32), [(a + b) / 2, (ya + yb) / 2 + 0.05, z + s * (half + 0.05)], "#e8e1d2", [0, 0, ang]);
      k.cyl("stone", 0.05, 0.05, 0.8, [a, ya + 0.5, z + s * (half + 0.05)], "#f4efe5", 5);
      // Curling leaf rail ornaments every other bay.
      if (i % 2 === 0) k.geo("metal", new THREE.TorusGeometry(0.22, 0.03, 3, 6, Math.PI * 1.5), [(a + b) / 2, (ya + yb) / 2 + 0.55, z + s * (half + 0.05)], ST.gold, [0, 0, seed + i]);
    });
  }
  // The arch ring below the deck on each face, and spandrel stones.
  const span = x1 - x0, mid = (x0 + x1) / 2, top = deck(mid);
  [-1, 1].forEach((s) => {
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, ax = x0 + 1.2 + t * (span - 2.4), ay = -0.8 + Math.sin(t * Math.PI) * (top - 0.6);
      k.box("stone", [span / 16 + 0.1, 0.55, 0.5], [ax, ay, z + s * (half - 0.2)], "#e8e1d2", 0);
    }
  });
  // Piers with lanterns at both ends.
  [x0, x1].forEach((px) => [-1, 1].forEach((s) => {
    k.cyl("stone", 0.38, 0.45, 1.6, [px, deck(px) + 0.8, z + s * (half + 0.1)], "#f1ece2", 8);
    k.geo("stone", new THREE.ConeGeometry(0.32, 0.6, 8), [px, deck(px) + 1.9, z + s * (half + 0.1)], "#f1ece2");
    lantern(k, px, deck(px) + 3.3, z + s * (half + 0.1), 0.2);
    k.cyl("metal", 0.04, 0.04, 1.4, [px, deck(px) + 2.6, z + s * (half + 0.1)], ST.iron, 4);
  }));
}

/** A plank footbridge with rope rails. */
export function plankBridge(k: Kit, x0: number, x1: number, z: number, half: number, y: number) {
  for (let x = x0; x < x1; x += 0.42) k.box("wood", [0.36, 0.1, half * 2 + 0.2], [x + 0.2, y, z], hash01(Math.round(x * 10), 13) > 0.5 ? "#9a6a44" : "#8a5c3a");
  [-1, 1].forEach((s) => {
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 4) k.box("wood", [0.12, 1.1, 0.12], [x, y + 0.5, z + s * (half + 0.05)], ST.timber);
    k.beam("wood", [x0, y + 1, z + s * (half + 0.05)], [x1, y + 1, z + s * (half + 0.05)], 0.04, "#c9a56b", 4);
  });
}

/** A high stone bridge spanning the gorge between two cliff faces. */
export function skyBridge(k: Kit, xa: number, xb: number, z: number, y: number) {
  const span = xb - xa, n = 30;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, a = xa + span * t0, b = xa + span * t1, ya = y + Math.sin(t0 * Math.PI) * 3, yb = y + Math.sin(t1 * Math.PI) * 3;
    k.geo("stone", new THREE.BoxGeometry(Math.hypot(b - a, yb - ya) + 0.05, 0.8, 3.2), [(a + b) / 2, (ya + yb) / 2, z], "#ece6d8", [0, 0, Math.atan2(yb - ya, b - a)]);
    [-1, 1].forEach((s) => { k.cyl("stone", 0.05, 0.05, 0.9, [a, ya + 0.85, z + s * 1.5], "#f4efe5", 4); k.geo("stone", new THREE.BoxGeometry(Math.hypot(b - a, yb - ya) + 0.05, 0.12, 0.2), [(a + b) / 2, (ya + yb) / 2 + 1.3, z + s * 1.5], "#f4efe5", [0, 0, Math.atan2(yb - ya, b - a)]); });
    // A slender under-arch hanging below, like a leaf vein.
    const ua = y - 2.5 - (1 - Math.sin(t0 * Math.PI)) * 9, ub = y - 2.5 - (1 - Math.sin(t1 * Math.PI)) * 9;
    k.geo("stone", new THREE.BoxGeometry(Math.hypot(b - a, ub - ua) + 0.05, 0.5, 1.2), [(a + b) / 2, (ua + ub) / 2, z], "#e4ddcc", [0, 0, Math.atan2(ub - ua, b - a)]);
    if (i % 3 === 0) k.beam("stone", [a, ya - 0.4, z], [a, ua, z], 0.15, "#e4ddcc", 5);
    if (i % 5 === 2) lantern(k, (a + b) / 2, ya - 0.4, z + 1.7, 1.2);
  }
}

/* ───────────── Cliff ledges, stairs and walls ───────────── */

/** A stone platform jutting from a cliff face (local +Z points out into the valley), carried on corbels. */
export function ledgePlatform(k: Kit, w: number, d: number) {
  k.box("stone", [w, 0.7, d], [0, -0.35, d / 2 - 1], "#e8e1d2");
  k.box("flag", [w - 0.4, 0.06, d - 0.4], [0, 0.02, d / 2 - 1], "#ffffff");
  for (let c = 0; c < Math.max(2, Math.round(w / 3)); c++) {
    const cxp = -w / 2 + 1 + c * ((w - 2) / Math.max(1, Math.round(w / 3) - 1));
    k.geo("stone", new THREE.ConeGeometry(0.7, d * 0.9, 4).rotateX(-Math.PI / 2 - 0.9), [cxp, -1.6, d * 0.22 - 1], "#ddd5c4");
  }
  // Rail along the open edges.
  for (let p = 0; p <= Math.round(w / 0.5); p++) k.cyl("stone", 0.05, 0.06, 0.9, [-w / 2 + p * (w / Math.round(w / 0.5)), 0.45, d - 1.15], "#f4efe5", 5);
  k.box("stone", [w, 0.1, 0.2], [0, 0.92, d - 1.15], "#f4efe5");
}

/** Stone steps up a ramp from (x, zA, hA) to (x, zB, hB) with low side walls and lamp posts. */
export function stairway(k: Kit, pts: (t: number) => { x: number; z: number; y: number }, len: number, width: number, seed: number) {
  const steps = Math.max(4, Math.round(len / 0.55));
  for (let s = 0; s < steps; s++) {
    const a = pts(s / steps), b = pts((s + 1) / steps), ry = Math.atan2(b.x - a.x, b.z - a.z);
    const y = b.y, cx0 = (a.x + b.x) / 2, cz0 = (a.z + b.z) / 2;
    k.geo("flag", new THREE.BoxGeometry(width + 0.9, 0.3, Math.hypot(b.x - a.x, b.z - a.z) + 0.04), [cx0, y - 0.15, cz0], s % 2 ? "#ffffff" : "#f2eee6", [0, ry, 0]);
    // The stair body below: rough rock so it reads as carved from the cliff.
    if (y > 0.6) k.geo("rock", new THREE.BoxGeometry(width + 0.8, y, Math.hypot(b.x - a.x, b.z - a.z) + 0.05), [cx0, y / 2 - 0.3, cz0], "#b9b3a8", [0, ry, 0]);
    [-1, 1].forEach((side) => {
      const ox = Math.cos(ry) * side * (width / 2 + 0.22), oz = -Math.sin(ry) * side * (width / 2 + 0.22);
      k.geo("stone", new THREE.BoxGeometry(0.32, 1.1, Math.hypot(b.x - a.x, b.z - a.z) + 0.05), [cx0 + ox, y + 0.35, cz0 + oz], "#efe9dc", [0, ry, 0]);
      if (s % 36 === 18) { k.cyl("stone", 0.25, 0.3, 0.5, [cx0 + ox, y + 1.1, cz0 + oz], "#f1ece2", 8); lampPost(k, cx0 + ox * 1.05, cz0 + oz * 1.05, y + 1.1, ry, 2.4); }
    });
    // A leaf arch over the stair every 24 steps.
    if (s % 24 === 12) k.at(cx0, y, cz0, ry, () => { [-1, 1].forEach((side) => k.cyl("stone", 0.13, 0.17, 3.4, [side * (width / 2 + 0.25), 1.9, 0], "#f6f2ea", 8)); leafArch(k, width + 0.5, 3.4, seed + s); });
  }
}

/** A masonry retaining wall with blind arches along a shelf front (from a to b, height h, facing +normal). */
export function terraceWall(k: Kit, a: [number, number], b: [number, number], h: number, seed: number) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx);
  k.at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, ry, () => {
    k.box("stone", [len, h, 1.2], [0, h / 2 - 0.6, 0], "#e6dfcf");
    k.box("stone", [len + 0.3, 0.3, 1.5], [0, h, 0], "#f4efe5");
    for (let x = -len / 2 + 1.6; x < len / 2 - 1; x += 3.2) {
      k.box("pane", [1.5, Math.min(2.4, h - 1), 0.06], [x, Math.min(2.4, h - 1) / 2 + 0.2, 0.61], "#5a5a50");
      k.geo("stone", new THREE.TorusGeometry(0.78, 0.1, 4, 10, Math.PI), [x, Math.min(2.4, h - 1) + 0.2, 0.62], "#f4efe5");
      if (hash01(Math.round(x * 3) + seed, 14) > 0.5) for (let v = 0; v < 4; v++) k.ball("leaf", 0.3, [x + 1.3, 0.4 + v * 0.6, 0.7], AUTUMN[(v + seed) % AUTUMN.length], [0.7, 1.3, 0.5], 0);
    }
    // Balustrade on top.
    for (let x = -len / 2 + 0.3; x < len / 2; x += 0.45) k.cyl("stone", 0.06, 0.09, 0.8, [x, h + 0.55, 0.3], "#f4efe5", 5);
    k.box("stone", [len, 0.12, 0.3], [0, h + 1, 0.3], "#f4efe5");
  });
}

/* ───────────── Nature ───────────── */

export type TreeKind = "autumn" | "maple" | "pine" | "birch" | "willow" | "cypress";
/** `far` trees (cliff tops, cliff ledges) use lighter crowns and skip the fallen leaves. */
export function tree(k: Kit, x: number, y: number, z: number, kind: TreeKind, size: number, seed: number, lanterns = 0, far = false) {
  const s = size;
  if (kind === "pine") {
    k.cyl("bark", 0.18 * s, 0.32 * s, 3 * s, [x, y + 1.5 * s, z], "#ffffff", far ? 4 : 6);
    // Far pines: three taller tiers instead of five (same silhouette, about half the triangles).
    const tiers = far ? 3 : 5, gap = far ? 2.3 : 1.45, shrink = far ? 0.6 : 0.38;
    for (let t = 0; t < tiers; t++) { const r = (2.4 - t * shrink) * s, ty = y + (1.8 + t * gap) * s; k.geo("needle", new THREE.ConeGeometry(r, (far ? 3.4 : 2.6) * s, far ? 6 : 7, 1, far), [x, ty, z], EVERGREEN[(seed + t) % EVERGREEN.length], [0, hash01(seed + t, 21) * 3, 0]); }
    return;
  }
  if (kind === "cypress") {
    k.cyl("bark", 0.14 * s, 0.2 * s, 1.4 * s, [x, y + 0.7 * s, z], "#ffffff", 6);
    k.geo("needle", new THREE.IcosahedronGeometry(1, 1), [x, y + 3.6 * s, z], EVERGREEN[seed % EVERGREEN.length], [0, hash01(seed, 22) * 3, 0], [0.9 * s, 3.4 * s, 0.9 * s]);
    return;
  }
  const trunkH = (kind === "willow" ? 2.6 : kind === "birch" ? 3.6 : 3) * s;
  k.cyl("bark", 0.18 * s, 0.32 * s, trunkH, [x, y + trunkH / 2, z], kind === "birch" ? "#f2efe6" : "#ffffff", far ? 4 : 7);
  if (!far) [-1, 1].forEach((b) => k.cyl("bark", 0.07 * s, 0.13 * s, 1.6 * s, [x + b * 0.4 * s, y + trunkH + 0.2 * s, z], kind === "birch" ? "#f2efe6" : "#ffffff", 5, [0, 0, -b * 0.6]));
  const palette = kind === "maple" ? ["#c9452c", "#d9612f", "#b8352a", "#e07a33"] : kind === "willow" ? ["#c8b860", "#a9b04f", "#d4c56a"] : kind === "birch" ? ["#f2c94c", "#e8b23a", "#f6d860"] : AUTUMN;
  const blobs = far ? 4 : kind === "birch" ? 5 : 7;
  for (let b = 0; b < blobs; b++) {
    const a = b * 2.4 + seed, r = (b === 0 ? 0 : 1.2 + hash01(seed + b, 23) * 0.7) * s, by = trunkH + (kind === "willow" ? 0.8 : 1.3) * s + (b === 0 ? 0.9 * s : hash01(seed + b, 24) * 1.1 * s);
    const rad = (b === 0 ? 1.8 : 1.15 + hash01(seed + b, 25) * 0.55) * s * (kind === "birch" ? 0.75 : 1);
    k.geo("leaf", new THREE.IcosahedronGeometry(far ? rad * 1.15 : rad, far ? 0 : 1), [x + Math.cos(a) * r, y + by, z + Math.sin(a) * r], palette[(b + seed) % palette.length], [0, a, 0], kind === "willow" ? [1, 1.3, 1] : [1, 0.86, 1]);
  }
  if (kind === "willow") for (let f = 0; f < 14; f++) { const a = f * 0.45 + seed; k.geo("leaf", new THREE.CylinderGeometry(0.22 * s, 0.05 * s, 2.8 * s, 5), [x + Math.cos(a) * 2.3 * s, y + trunkH + 0.2 * s, z + Math.sin(a) * 2.3 * s], "#c2b75c", [Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15]); }
  if (far) return;
  // Fallen leaves on the ground around the trunk.
  for (let f = 0; f < 8; f++) k.geo("flower", new THREE.CircleGeometry(0.16 * s, 5).rotateX(-Math.PI / 2), [x + (hash01(seed + f, 26) - 0.5) * 4 * s, y + 0.05, z + (hash01(seed + f, 27) - 0.5) * 4 * s], palette[f % palette.length]);
  // Lanterns hanging from the lower branches.
  for (let l = 0; l < lanterns; l++) { const a = seed + l * 2.1, r = 1.6 * s; lantern(k, x + Math.cos(a) * r, y + trunkH + 0.5 * s, z + Math.sin(a) * r, 0.9 + hash01(seed + l, 28) * 0.6); }
}

/**
 * The follow camera's stand-ins for a tree built by `tree`: upright posts a little inside its
 * silhouette (the trunk, and the crown), so the camera stops in front of the leaves, not in them.
 */
export function treeCameraPosts(x: number, y: number, z: number, kind: TreeKind, size: number): CameraPost[] {
  const s = size, post = (r: number, bottom: number, top: number): CameraPost => ({ x, z, r: r * s, bottom: y + bottom * s, top: y + top * s });
  // Pines and cypresses are one tall cone or spindle from near the ground.
  if (kind === "pine") return [post(1.5, 0, 8)];
  if (kind === "cypress") return [post(0.8, 0, 7)];
  const trunkH = kind === "willow" ? 2.6 : kind === "birch" ? 3.6 : 3;
  const crown = kind === "willow" ? post(2.4, trunkH - 1.2, trunkH + 3.6) : post(kind === "birch" ? 1.7 : 2.2, trunkH - 0.2, trunkH + 3.8);
  return [post(0.35, 0, trunkH), crown];
}

/** A craggy boulder (flat-shaded rock). */
export function boulder(k: Kit, x: number, y: number, z: number, size: number, seed: number, moss = true) {
  k.geo("rock", new THREE.DodecahedronGeometry(size, 0), [x, y + size * 0.3, z], ["#9b9890", "#8e8b84", "#a8a59c"][seed % 3], [hash01(seed, 31) * 3, hash01(seed, 32) * 3, hash01(seed, 33)], [1, 0.62 + hash01(seed, 34) * 0.4, 1 + hash01(seed, 35) * 0.4]);
  if (moss && size > 0.8) k.geo("leaf", new THREE.IcosahedronGeometry(size * 0.55, 0), [x, y + size * 0.85, z], "#7d9a4a", [0, seed, 0], [1.3, 0.25, 1.1]);
}

/** A clump of reeds and cat-tails by the water. */
export function reeds(k: Kit, x: number, y: number, z: number, seed: number) {
  for (let r = 0; r < 5; r++) {
    const rx = x + (hash01(seed + r, 41) - 0.5) * 1.4, rz = z + (hash01(seed + r, 42) - 0.5) * 1.4, h = 1 + hash01(seed + r, 43) * 1;
    k.geo("leaf", new THREE.ConeGeometry(0.05, h, 3), [rx, y + h / 2, rz], r % 2 ? "#8a9a46" : "#a7a35a", [hash01(seed + r, 44) * 0.3 - 0.15, 0, hash01(seed + r, 45) * 0.3 - 0.15]);
    if (r % 3 === 0) k.cyl("bark", 0.06, 0.06, 0.3, [rx, y + h + 0.05, rz], "#6b4528", 5);
  }
}

/** Ferns and autumn shrubs. */
export function shrub(k: Kit, x: number, y: number, z: number, seed: number) {
  const c = hash01(seed, 51) > 0.5 ? AUTUMN[seed % AUTUMN.length] : "#6f8f3f";
  for (let b = 0; b < 3; b++) k.ball("leaf", 0.45 + hash01(seed + b, 52) * 0.3, [x + (hash01(seed + b, 53) - 0.5) * 0.9, y + 0.35, z + (hash01(seed + b, 54) - 0.5) * 0.9], c, [1, 0.7, 1], 0);
}

/** A carved stone urn with autumn flowers. */
export function urn(k: Kit, x: number, y: number, z: number, seed: number) {
  k.cyl("stone", 0.25, 0.35, 0.3, [x, y + 0.15, z], "#efe9dc", 10);
  k.geo("stone", new THREE.SphereGeometry(0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), [x, y + 0.75, z], "#efe9dc", [Math.PI, 0, 0]);
  for (let f = 0; f < 6; f++) k.ball("flower", 0.15, [x + Math.cos(f) * 0.25, y + 0.95 + (f % 2) * 0.12, z + Math.sin(f) * 0.25], AUTUMN[(seed + f) % AUTUMN.length], [1, 1, 1], 0);
}

export const pointOn = (pts: [number, number][], t: number): [number, number] => {
  const segs = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1])), total = segs.reduce((a, b) => a + b, 0);
  let d = t * total;
  for (let i = 0; i < segs.length; i++) { if (d <= segs[i] || i === segs.length - 1) { const u = Math.min(1, d / (segs[i] || 1)); return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]; } d -= segs[i]; }
  return pts[pts.length - 1];
};
export const polyLength = (pts: [number, number][]) => pts.slice(1).reduce((a, b, i) => a + Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]), 0);
export type { V3 };
