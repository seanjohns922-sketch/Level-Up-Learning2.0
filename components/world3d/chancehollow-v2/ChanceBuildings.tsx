"use client";
// Chance Hollow's houses, built into a Baker. Level 3 is timber-framed
// cottages with mossy roofs; by Level 6 the same lanes hold gothic stone halls and towers with
// glowing arched windows (from the painted Level 5 and 6 citadel art).
import * as THREE from "three";
import { hash01 } from "@/components/world3d/three-build-utils";
import { trs, type Baker, type V3 } from "./ChanceKit";

export type HouseStyle = "cottage" | "stone" | "gothic" | "tower" | "ruin";
export type House = { x: number; z: number; ry: number; w: number; d: number; floors: number; style: HouseStyle; seed: number };

const PLASTERS = ["#efe3c8", "#f2d4d0", "#d8ead9", "#e3d8f0", "#f3e3b4", "#e8dcc9", "#d6e4ee"];
const PAINT = ["#b4344d", "#2f6f5e", "#2b4f8a", "#7a3e8f", "#c2771f", "#3d6b2a", "#8a2f2f"];
const ROOFS = ["#a3acc0", "#c9795a", "#9c7aa6", "#6fa3a0", "#8fae7a", "#b7a0a8", "#d08a62"];
const LIT = ["#ffc46b", "#ffb257", "#ffd890", "#ffcf7a"];
const GOTHIC_LIT = ["#e879f9", "#5eead4", "#ffc46b", "#c084fc", "#67e8f9"];
const FLOWERS = ["#ff7eb6", "#ffd23f", "#ff6b6b", "#c084fc", "#ffffff"];

const pick = <T,>(list: readonly T[], n: number, salt: number) => list[Math.floor(hash01(n, salt) * list.length) % list.length];

/** World position of a point in a house's local frame. */
export function housePoint(h: House, p: V3, base: number): V3 {
  const c = Math.cos(h.ry), s = Math.sin(h.ry);
  return [h.x + p[0] * c + p[2] * s, base + p[1], h.z - p[0] * s + p[2] * c];
}

/** One window: frame, glass (lit or dark), mullions, sill, and on cottages shutters and a flower box. */
export function windowAt(b: Baker, x: number, y: number, z: number, ww: number, wh: number, n: number, opt: { lit: string | null; cottage: boolean; arched?: boolean; frame?: string; side?: number }) {
  const side = opt.side ?? 0;
  const r: V3 = [0, side, 0];
  const at = (dx: number, dy: number, dz: number): V3 => {
    const c = Math.cos(side), s = Math.sin(side);
    return [x + dx * c + dz * s, y + dy, z - dx * s + dz * c];
  };
  const frame = opt.frame ?? "#3a2516";
  b.box("timber", [ww + 0.34, wh + 0.34, 0.16], at(0, 0, 0.04), { r, c: frame });
  if (opt.lit) b.plane("glow", ww, wh, at(0, 0, 0.13), { r, c: opt.lit });
  else b.plane("glass", ww, wh, at(0, 0, 0.13), { r, c: "#2b3550" });
  if (opt.arched) {
    b.box("timber", [ww * 0.74 + 0.3, ww * 0.74 + 0.3, 0.16], at(0, wh / 2, 0.03), { r: [0, side, Math.PI / 4], c: frame });
    if (opt.lit) b.plane("glow", ww * 0.72, ww * 0.72, at(0, wh / 2, 0.12), { r: [0, side, Math.PI / 4], c: opt.lit });
    else b.plane("glass", ww * 0.72, ww * 0.72, at(0, wh / 2, 0.12), { r: [0, side, Math.PI / 4], c: "#2b3550" });
  }
  b.box("timber", [0.08, wh, 0.06], at(0, 0, 0.16), { r, c: frame });
  b.box("timber", [ww, 0.08, 0.06], at(0, opt.arched ? 0 : wh * 0.12, 0.16), { r, c: frame });
  b.box("stone", [ww + 0.6, 0.14, 0.34], at(0, -wh / 2 - 0.2, 0.14), { r, c: "#b9b4ad", tile: 1 });
  if (opt.cottage) {
    const paint = pick(PAINT, n, 3.3);
    [-1, 1].forEach((s) => b.box("timber", [ww * 0.48, wh + 0.1, 0.08], at(s * (ww / 2 + ww * 0.3), 0, 0.1), { r, c: paint }));
    if (hash01(n, 5.5) > 0.4) {
      b.box("timber", [ww + 0.3, 0.32, 0.38], at(0, -wh / 2 - 0.42, 0.28), { r, c: "#5a3a22" });
      for (let k = 0; k < 5; k++) b.blob("moss", 0.2, at(-ww / 2 + 0.1 + (k / 4) * (ww - 0.2), -wh / 2 - 0.2, 0.32), { r, c: k % 2 ? "#3f8a4a" : pick(FLOWERS, n * 7 + k, 6.6), detail: 0 });
    }
  }
}

function door(b: Baker, x: number, d: number, n: number, gothic: boolean) {
  const paint = pick(PAINT, n, 8.8);
  const h = gothic ? 3 : 2.3, w = gothic ? 1.6 : 1.25;
  b.box("stone", [w + 0.7, h + 0.4, 0.3], [x, h / 2 + 0.1, d / 2 + 0.06], { c: "#a8a3a0", tile: 1.2 });
  b.box("timber", [w, h, 0.16], [x, h / 2 + 0.05, d / 2 + 0.16], { c: paint, tile: 1 });
  if (gothic) b.box("timber", [w * 0.72, w * 0.72, 0.16], [x, h + 0.05, d / 2 + 0.16], { r: [0, 0, Math.PI / 4], c: paint });
  b.sphere("gold", 0.07, [x + w * 0.32, h * 0.45, d / 2 + 0.28]);
  b.box("stone", [w + 1, 0.2, 0.9], [x, 0.1, d / 2 + 0.45], { c: "#8f8c8a", tile: 1 });
  // A lantern beside the door.
  b.box("metal", [0.06, 0.5, 0.06], [x + w / 2 + 0.55, h - 0.1, d / 2 + 0.25], { c: "#2a2a30" });
  b.box("glow", [0.26, 0.36, 0.26], [x + w / 2 + 0.55, h - 0.55, d / 2 + 0.32], { c: "#ffcf7a" });
  b.cone("metal", 0.26, 0.24, 4, [x + w / 2 + 0.55, h - 0.24, d / 2 + 0.32], { r: [0, Math.PI / 4, 0], c: "#2a2a30" });
}

/** Builds one house into the baker at its plot. Returns chimney tops (world space) for smoke. */
export function buildHouse(b: Baker, h: House, base: number, level: number): V3[] {
  const smoke: V3[] = [];
  const n = h.seed;
  b.at([h.x, base, h.z], h.ry, () => {
    const { w, d, floors } = h;
    if (h.style === "ruin") {
      // Broken walls with moss: the hollow before it was rebuilt.
      [[0, d / 2, w, 0], [0, -d / 2, w, 0], [w / 2, 0, d, Math.PI / 2], [-w / 2, 0, d, Math.PI / 2]].forEach(([x, z, len, r], k) => {
        const hh = 1 + hash01(n * 4 + k, 1) * 3;
        b.box("stone", [len, hh, 0.6], [x, hh / 2, z], { r: [0, r, 0], c: "#9aa0a4" });
        b.box("moss", [len * 0.6, 0.2, 0.7], [x, hh, z], { r: [0, r, 0], c: "#4c8a4f" });
      });
      b.box("glow", [0.3, 0.3, 0.3], [0, 0.4, 0], { c: "#e879f9" });
      return;
    }
    if (h.style === "tower") {
      const th = floors * 3.6 + 4;
      b.box("stone", [w, th, d], [0, th / 2, 0], { c: hash01(n, 2) > 0.5 ? "#9fa3b8" : "#8f8aa8", tile: 2.6 });
      b.box("stone", [w + 0.6, 0.5, d + 0.6], [0, th, 0], { c: "#7c7a92" });
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; b.box("stone", [0.8, 0.9, 0.8], [Math.sin(a) * w * 0.55, th + 0.7, Math.cos(a) * d * 0.55], { c: "#7c7a92" }); }
      const lit = pick(GOTHIC_LIT, n, 4);
      for (let f = 0; f < floors; f++) [0, Math.PI / 2, -Math.PI / 2].forEach((side, k) => {
        const off = side === 0 ? [0, d / 2] : [Math.sign(side) * w / 2, 0];
        windowAt(b, off[0], 3 + f * 3.6, off[1], 1, 1.8, n * 13 + f * 3 + k, { lit: hash01(n * 7 + f + k, 9) > 0.25 ? lit : null, cottage: false, arched: true, side, frame: "#2c2a3a" });
      });
      const rh = w * 1.8;
      b.cone("roof", w * 0.8, rh, 8, [0, th + 1.2 + rh / 2, 0], { c: pick(ROOFS, n, 5), tile: 2 });
      b.cyl("gold", 0.08, 0.08, 2, 6, [0, th + 1.2 + rh + 0.9, 0]);
      b.sphere("glow", 0.32, [0, th + 1.2 + rh + 2, 0], { c: level >= 5 ? "#e879f9" : "#ffcf7a" });
      door(b, 0, d, n, true);
      return;
    }
    const cottage = h.style === "cottage", gothic = h.style === "gothic";
    const fh = gothic ? 3.6 : 3;
    const wallKey = cottage ? "plaster" : "stone";
    const wallColour = cottage ? pick(PLASTERS, n, 1) : gothic ? (hash01(n, 2) > 0.5 ? "#a4a6bc" : "#9a95b2") : (hash01(n, 2) > 0.5 ? "#c2bdb4" : "#b0b6c0");
    const roofColour = pick(ROOFS, n, 6);
    // Ground floor is always stone; cottages get a jettied plaster storey above.
    b.box("stone", [w, fh, d], [0, fh / 2, 0], { c: cottage ? "#b8b2aa" : wallColour, tile: 2.2 });
    b.box("stone", [w + 0.25, 0.45, d + 0.25], [0, 0.22, 0], { c: "#7f7c80", tile: 1.5 });
    if (hash01(n, 27) > 0.55) {
      // Ivy climbing one front corner.
      const sx = hash01(n, 28) > 0.5 ? 1 : -1;
      for (let k = 0; k < 9; k++) b.blob("moss", 0.35 + hash01(n * 9 + k, 29) * 0.25, [sx * (w / 2 - 0.2 - hash01(n * 9 + k, 30) * 1.2), 0.4 + k * 0.42, d / 2 + 0.08], { c: k % 3 ? "#2f6e3e" : "#3f8a4a", detail: 0, s: [1, 1, 0.45] });
    }
    const jetty = cottage ? 0.35 : 0;
    const upper = floors - 1;
    if (upper > 0) b.box(wallKey, [w + jetty, upper * fh, d + jetty], [0, fh + (upper * fh) / 2, 0], { c: wallColour, tile: 2.4 });
    const top = floors * fh;
    if (cottage && upper > 0) {
      const tw = w + jetty, td = d + jetty, beam = "#3d2716";
      for (let f = 0; f <= upper; f++) {
        const y = fh + f * fh - (f === 0 ? 0 : 0.1);
        b.box("timber", [tw + 0.12, 0.26, 0.12], [0, y, td / 2 + 0.02], { c: beam });
        [-1, 1].forEach((s) => b.box("timber", [0.12, 0.26, td + 0.12], [s * (tw / 2 + 0.02), y, 0], { c: beam }));
      }
      [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => b.box("timber", [0.24, upper * fh, 0.24], [sx * tw / 2, fh + (upper * fh) / 2, sz * td / 2], { c: beam })));
      for (let f = 0; f < upper; f++) [-1, 1].forEach((s) => {
        const len = Math.hypot(fh, 1.3);
        b.box("timber", [0.16, len, 0.1], [s * (tw / 2 - 0.7), fh + f * fh + fh / 2, td / 2 + 0.04], { r: [0, 0, s * Math.atan(1.3 / fh)], c: beam });
      });
      for (let x = -tw / 2 + 1.6; x < tw / 2 - 1.2; x += 1.9) b.box("timber", [0.14, upper * fh, 0.1], [x, fh + (upper * fh) / 2, td / 2 + 0.03], { c: beam });
    }
    if (gothic) {
      // Buttresses and a string course.
      const nb = Math.max(2, Math.round(w / 3.4));
      for (let k = 0; k < nb; k++) {
        const x = -w / 2 + (k / (nb - 1)) * w;
        b.box("stone", [0.7, top * 0.9, 0.9], [x, (top * 0.9) / 2, d / 2 + 0.3], { c: "#8a86a2" });
        b.box("stone", [0.7, 1.2, 0.9], [x, top * 0.9 + 0.4, d / 2 + 0.05], { r: [-0.5, 0, 0], c: "#8a86a2" });
        b.cone("stone", 0.42, 1.6, 4, [x, top + 0.9, d / 2 + 0.1], { c: "#7c7a92", r: [0, Math.PI / 4, 0] });
      }
      for (let f = 1; f < floors; f++) b.box("stone", [w + 0.3, 0.22, d + 0.3], [0, f * fh, 0], { c: "#7c7a92" });
    }
    // Windows on the front and both sides, a door on the street.
    const tw = w + jetty, td = d + jetty;
    const doorX = (hash01(n, 7) - 0.5) * (w - 3);
    const litC = gothic ? pick(GOTHIC_LIT, n, 11) : pick(LIT, n, 11);
    const ww = gothic ? 1.1 : 1.05, wh = gothic ? 2 : 1.3;
    for (let f = 0; f < floors; f++) {
      const y = f * fh + fh * 0.55, front = f === 0 ? d : td;
      const cols = Math.max(1, Math.floor((f === 0 ? w : tw) / (gothic ? 2.6 : 2.5)));
      for (let c = 0; c < cols; c++) {
        const x = -((cols - 1) / 2) * (gothic ? 2.6 : 2.5) + c * (gothic ? 2.6 : 2.5);
        if (f === 0 && Math.abs(x - doorX) < 1.8) continue;
        const k = n * 31 + f * 7 + c;
        windowAt(b, x, y, front / 2, ww, wh, k, { lit: hash01(k, 12) > (gothic ? 0.2 : 0.3) ? litC : null, cottage: cottage && f > 0, arched: gothic || (h.style === "stone" && f === floors - 1) });
      }
      if (d > 6) [-1, 1].forEach((s) => {
        const k = n * 17 + f * 5 + (s > 0 ? 1 : 0);
        windowAt(b, s * ((f === 0 ? w : tw) / 2), y, 0, ww, wh, k, { lit: hash01(k, 13) > 0.4 ? litC : null, cottage: false, arched: gothic, side: s * Math.PI / 2 });
      });
    }
    door(b, doorX, d, n, gothic);
    // Balcony on the first floor of some taller houses (Level 4 up).
    if (level >= 4 && floors >= 3 && hash01(n, 14) > 0.5) {
      const bx = doorX > 0 ? -w / 4 : w / 4;
      b.box("timber", [3, 0.2, 1.2], [bx, fh + 0.1, td / 2 + 0.6], { c: "#5a3a22" });
      b.box("timber", [3, 0.08, 0.08], [bx, fh + 1.05, td / 2 + 1.15], { c: "#3d2716" });
      for (let k = 0; k <= 6; k++) b.box("timber", [0.07, 0.95, 0.07], [bx - 1.5 + k * 0.5, fh + 0.6, td / 2 + 1.15], { c: "#3d2716" });
      [-1.2, 1.2].forEach((x) => b.box("timber", [0.14, 0.14, 1.3], [bx + x, fh - 0.25, td / 2 + 0.5], { r: [0.7, 0, 0], c: "#3d2716" }));
    }
    // A hanging shop sign on some cottages.
    if (cottage && hash01(n, 15) > 0.55) {
      const sx = doorX > 0 ? doorX - 1.6 : doorX + 1.6;
      b.box("metal", [0.06, 0.06, 1.1], [sx, fh - 0.2, d / 2 + 0.55], { c: "#2a2a30" });
      b.box("timber", [0.08, 0.7, 0.9], [sx, fh - 0.75, d / 2 + 0.75], { r: [0, Math.PI / 2, 0], c: pick(PAINT, n, 16) });
      b.box("white", [0.1, 0.36, 0.36], [sx, fh - 0.75, d / 2 + 0.75], { r: [0.3, Math.PI / 2, 0.4], c: "#fff4e6" });
    }
    // Roof.
    const pitch = gothic ? 0.95 : cottage ? 0.72 : 0.62;
    const rise = b.roof(tw, td, top, pitch, roofColour, wallKey, wallColour, cottage ? 0.55 : 0.4);
    if (cottage && hash01(n, 18) > 0.35) {
      // A dormer window poking out of the front slope.
      const dz = td / 4 + 0.2, dy = top + rise * 0.42;
      b.box("plaster", [1.8, 1.5, 1.6], [0, dy + 0.4, dz], { c: wallColour });
      b.roof(1.8, 1.6, dy + 1.15, 0.7, roofColour, "plaster", wallColour, 0.25);
      windowAt(b, 0, dy + 0.4, dz + 0.8, 0.8, 0.9, n * 3 + 1, { lit: hash01(n, 19) > 0.3 ? litC : null, cottage: false });
    }
    if (gothic) {
      [-1, 1].forEach((s) => { b.cone("roof", 0.7, 3.4, 8, [s * (tw / 2 - 0.3), top + 1.7, td / 2 - 0.3], { c: roofColour }); b.sphere("glow", 0.18, [s * (tw / 2 - 0.3), top + 3.5, td / 2 - 0.3], { c: "#e879f9" }); });
      b.torus("glow", 0.9, 0.09, [0, top + rise * 0.4, 0], { r: [0, Math.PI / 2, 0], c: "#e879f9", seg: 20 });
      b.box("gold", [tw * 0.8, 0.12, 0.12], [0, top + rise + 0.32, 0]);
      if (floors >= 4 && hash01(n, 22) > 0.4) {
        // A bell tower rising from the ridge, with a needle spire.
        const bx = (hash01(n, 23) - 0.5) * (tw - 4), bh = 3 + hash01(n, 24) * 5;
        b.box("stone", [2.6, bh + rise, 2.6], [bx, top + (bh + rise) / 2, 0], { c: wallColour, tile: 2 });
        [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((side, q) => windowAt(b, bx + Math.sin(side) * 1.3, top + rise + bh - 1.6, Math.cos(side) * 1.3, 0.7, 1.3, n * 5 + q, { lit: pick(GOTHIC_LIT, n + q, 25), cottage: false, arched: true, side, frame: "#2c2a3a" }));
        b.cone("roof", 2.1, 6 + hash01(n, 26) * 4, 4, [bx, top + rise + bh + 3.5, 0], { r: [0, Math.PI / 4, 0], c: roofColour });
        b.sphere("glow", 0.25, [bx, top + rise + bh + 7.5 + hash01(n, 26) * 2, 0], { c: "#5eead4" });
      }
    }
    // Chimney (cottages and stone houses) with smoke.
    if (!gothic && hash01(n, 20) > 0.25) {
      const cx = (hash01(n, 21) > 0.5 ? 1 : -1) * (tw / 2 - 1.1), cz = -td / 6, ch = rise + 1.6;
      b.box("stone", [0.95, ch, 0.95], [cx, top + ch / 2, cz], { c: "#9b8f88", tile: 1.2 });
      b.box("stone", [1.2, 0.25, 1.2], [cx, top + ch, cz], { c: "#6f6a6a" });
      smoke.push(housePoint(h, [cx, top + ch + 0.3, cz], base));
    }
  });
  return smoke;
}

/** A garden plot where a house isn't built: fence, a bench, flowers and a gnarled tree. */
export function buildGarden(b: Baker, x: number, z: number, ry: number, w: number, d: number, base: number, n: number) {
  b.at([x, base, z], ry, () => {
    b.box("moss", [w, 0.12, d], [0, 0.06, 0], { c: "#3e7a49" });
    for (let k = 0; k <= Math.floor(w / 1.1); k++) b.box("timber", [0.12, 0.9, 0.12], [-w / 2 + k * 1.1, 0.45, d / 2], { c: "#7a5a3a" });
    [0.35, 0.75].forEach((y) => b.box("timber", [w, 0.1, 0.06], [0, y, d / 2], { c: "#7a5a3a" }));
    for (let k = 0; k < 9; k++) b.blob("moss", 0.22 + hash01(n * 9 + k, 1) * 0.2, [-w / 2 + 0.6 + hash01(n * 9 + k, 2) * (w - 1.2), 0.25, d / 2 - 0.7 - hash01(n * 9 + k, 3) * 1.2], { c: k % 3 ? pick(FLOWERS, n * 9 + k, 4) : "#4a9a55", detail: 0 });
    b.box("timber", [1.8, 0.1, 0.5], [w / 4, 0.5, -d / 4], { c: "#8a6a48" });
    b.box("timber", [1.8, 0.5, 0.1], [w / 4, 0.8, -d / 4 - 0.25], { c: "#8a6a48" });
    [-0.75, 0.75].forEach((s) => b.box("metal", [0.1, 0.5, 0.45], [w / 4 + s, 0.25, -d / 4], { c: "#2a2a30" }));
  });
}

export const TREE_LEAVES = ["#2f7a52", "#3a8f5c", "#2c6b55", "#467f3c", "#2a7068", "#3f9a6a"];

/** A gnarled hollow tree: twisting trunk, branches and clumps of leaves. Lucky trees carry glowing baubles. */
export function buildTree(b: Baker, x: number, z: number, s: number, n: number, base = 0, lucky = false, detail = 1) {
  b.at([x, base, z], hash01(n, 1) * 6, () => {
    const h = 5 + hash01(n, 2) * 3;
    b.cyl("bark", 0.38, 0.75, h, 7, [0, h / 2, 0], { r: [0, 0, (hash01(n, 3) - 0.5) * 0.15], c: "#d8c8c0", tile: 2 });
    // Roots.
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + n; b.cyl("bark", 0.12, 0.32, 1.6, 5, [Math.sin(a) * 0.7, 0.25, Math.cos(a) * 0.7], { r: [Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2], c: "#cbb8ae" }); }
    const clumps = 4 + Math.floor(hash01(n, 4) * 3);
    for (let k = 0; k < clumps; k++) {
      const a = (k / clumps) * Math.PI * 2 + hash01(n, 5) * 3, r = 1.4 + hash01(n * 7 + k, 6) * 1.6, y = h - 0.5 + hash01(n * 7 + k, 7) * 2.2;
      if (k < 3) b.cyl("bark", 0.1, 0.24, r + 0.8, 5, [Math.sin(a) * r * 0.45, y - 1, Math.cos(a) * r * 0.45], { r: [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9], c: "#cbb8ae" });
      b.blob("leaf", 1.8 + hash01(n * 7 + k, 8) * 1.2, [Math.sin(a) * r, y, Math.cos(a) * r], { c: pick(TREE_LEAVES, n * 7 + k, 9), detail, s: [1, 0.78, 1] });
    }
    b.blob("leaf", 2.4 + hash01(n, 10), [0, h + 1.6, 0], { c: pick(TREE_LEAVES, n, 11), detail, s: [1, 0.85, 1] });
    if (lucky) for (let k = 0; k < 14; k++) {
      const a = k * 2.4, r = 1.6 + (k % 3) * 1.1, y = h - 0.4 + (k % 4) * 0.9;
      b.sphere("glow", 0.24, [Math.sin(a) * r, y, Math.cos(a) * r], { c: ["#ff7eb6", "#ffd23f", "#5eead4", "#c084fc", "#fb923c"][k % 5] });
    }
  }, s);
}

/** A tall dark fir at the forest edge. */
export function buildPine(b: Baker, x: number, z: number, s: number, n: number, base = 0) {
  b.at([x, base - 0.3, z], 0, () => {
    b.cyl("bark", 0.25, 0.45, 3, 6, [0, 1.5, 0], { c: "#b8a89c" });
    for (let k = 0; k < 4; k++) b.cone("leaf", 3.2 - k * 0.65, 3.4, 7, [0, 3 + k * 2.1, 0], { c: k % 2 ? "#1f5a48" : "#24654f" });
  }, s * (0.8 + hash01(n, 3) * 0.6));
}

/** A cluster of glowing crystals (magenta, the hollow's signature). */
export function buildCrystals(b: Baker, x: number, z: number, s: number, n: number, colour = "#e255f5", base = 0) {
  b.at([x, base, z], hash01(n, 1) * 6, () => {
    b.blob("stone", 0.9, [0, 0.2, 0], { c: "#6a6a80", detail: 0, s: [1.3, 0.6, 1.1] });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2, h = 1 + hash01(n * 5 + k, 2) * 1.6;
      b.add("glow", new THREE.OctahedronGeometry(0.4, 0), new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(a) * 0.5, h * 0.5, Math.cos(a) * 0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4)), new THREE.Vector3(0.6, h, 0.6)), k === 0 ? "#ffd6ff" : colour);
    }
  }, s);
}

/** Glowing mushrooms in a ring. */
export function buildMushrooms(b: Baker, x: number, z: number, n: number, base = 0) {
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3 + n, r = 0.6 + hash01(n * 5 + k, 1) * 0.9, h = 0.4 + hash01(n * 5 + k, 2) * 0.6;
    const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
    b.cyl("white", 0.06, 0.09, h, 5, [px, base + h / 2, pz], { c: "#efe6d8" });
    b.add("glow", new THREE.SphereGeometry(0.28 + h * 0.2, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().makeTranslation(px, base + h, pz), k % 2 ? "#ff6fb5" : "#55e6d9");
  }
}

/** A mossy boulder. */
export function buildRock(b: Baker, x: number, z: number, s: number, n: number, base = 0) {
  b.blob("stone", s, [x, base + s * 0.3, z], { c: "#7d8090", detail: 0, s: [1.2, 0.7, 1], r: [0, hash01(n, 1) * 6, 0] });
  b.blob("moss", s * 0.7, [x, base + s * 0.62, z], { c: "#4f8f55", detail: 0, s: [1.3, 0.35, 1.1] });
}

/** A street lamp: iron post, curled arm and a warm lantern. */
export function buildLamp(b: Baker, x: number, z: number, base: number, ry = 0, colour = "#ffc96e", tall = 4.6) {
  b.at([x, base, z], ry, () => {
    b.cyl("metal", 0.18, 0.26, 0.5, 8, [0, 0.25, 0], { c: "#26262e" });
    b.cyl("metal", 0.08, 0.1, tall, 6, [0, tall / 2, 0], { c: "#26262e" });
    b.torus("metal", 0.4, 0.05, [0.4, tall - 0.1, 0], { c: "#26262e", arc: Math.PI, seg: 10 });
    b.box("metal", [0.06, 0.4, 0.06], [0.8, tall - 0.3, 0], { c: "#26262e" });
    b.box("glow", [0.42, 0.55, 0.42], [0.8, tall - 0.78, 0], { c: colour });
    b.cone("metal", 0.42, 0.35, 4, [0.8, tall - 0.34, 0], { r: [0, Math.PI / 4, 0], c: "#26262e" });
    b.box("metal", [0.5, 0.06, 0.5], [0.8, tall - 1.08, 0], { c: "#26262e" });
    const n = Math.abs(Math.round(x * 13 + z * 7));
    if (n % 3 === 0) {
      // A hanging flower basket.
      b.box("metal", [0.03, 0.5, 0.03], [-0.05, tall - 1.5, 0.45], { c: "#26262e" });
      b.add("timber", new THREE.SphereGeometry(0.4, 8, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), trs([-0.05, tall - 1.7, 0.45]), "#6a4528");
      for (let k = 0; k < 6; k++) b.blob("moss", 0.16, [-0.05 + Math.sin(k) * 0.3, tall - 1.65, 0.45 + Math.cos(k) * 0.3], { c: k % 2 ? "#3f8a4a" : FLOWERS[(n + k) % FLOWERS.length], detail: 0 });
    } else if (n % 3 === 1) {
      // A pennant banner in the hollow's colours.
      b.box("metal", [0.04, 0.04, 0.9], [0, tall - 1.2, 0.45], { c: "#26262e" });
      b.box("cloth", [0.04, 1.3, 0.75], [0, tall - 1.9, 0.5], { c: ["#e8417a", "#22b8c9", "#f5a524", "#8b3fd1"][n % 4] });
      b.add("cloth", new THREE.ConeGeometry(0.38, 0.5, 3), trs([0, tall - 2.8, 0.5], [Math.PI, 0, 0], [1, 1, 0.1]), ["#e8417a", "#22b8c9", "#f5a524", "#8b3fd1"][n % 4]);
    }
  });
}
