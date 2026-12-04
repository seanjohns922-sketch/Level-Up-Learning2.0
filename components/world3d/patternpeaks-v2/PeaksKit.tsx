"use client";
// the building kit for Pattern Peaks, the stronghold in the mountain.
// - A baker that merges every small part into one geometry per material.
// - Painted canvas materials: rock strata, carved stone, patterned floor tiles, geometric friezes, doors,
//   lit windows, iron, molten metal and the district banners.
// - Rock that looks like rock: triplanar strata with moss on the ledges and snow up high, so cliffs never
//   streak.
// - The sky, the light and the landscape round the mountain.
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { canvasTexture, hash01, rememberBuilds } from "@/components/world3d/three-build-utils";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { DELVE_BOUNDS } from "./peaksDelveMap";
import { CHASM, HALL, PP, RIVER, RIVER_HALF, distToPolyline, fbm, heightAt, type SkyMood, type V3 } from "./peaksLayout";

/* ───────────── Baker: many small parts → one geometry per material ───────────── */

const KEEP = ["position", "normal", "uv", "color"];
export class Bake {
  buckets = new Map<string, THREE.BufferGeometry[]>();
  /** Keys starting with "c:" are vertex-coloured (pass a colour). */
  add(key: string, geo: THREE.BufferGeometry, m?: THREE.Matrix4, colour?: string) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    if (m) g.applyMatrix4(m);
    for (const name of Object.keys(g.attributes)) if (!KEEP.includes(name)) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (key.startsWith("c:")) {
      const c = new THREE.Color(colour ?? "#ffffff"), n = g.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
      g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    } else if (g.attributes.color) g.deleteAttribute("color");
    if (!this.buckets.has(key)) this.buckets.set(key, []);
    this.buckets.get(key)!.push(g);
  }
  build() {
    const out: Record<string, THREE.BufferGeometry> = {};
    this.buckets.forEach((list, key) => {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) { merged.computeBoundingSphere(); out[key] = merged; }
    });
    this.buckets.clear();
    return out;
  }
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
export const M4 = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s: [number, number, number] = [1, 1, 1]) =>
  new THREE.Matrix4().compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, "YXZ")), _s.set(...s));

/** A box whose UVs are in metres ÷ the texture's tile size, so textures keep their real-world scale. */
export function uvBox(w: number, h: number, d: number, tile: [number, number] = [4, 4], offset: [number, number] = [0, 0]) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * (dims[f][0] / tile[0]) + offset[0], uv.getY(i) * (dims[f][1] / tile[1]) + offset[1]); }
  return g;
}
export function scaleUV(g: THREE.BufferGeometry, su: number, sv: number, ou = 0, ov = 0) {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su + ou, uv.getY(i) * sv + ov);
  return g;
}
/** A flat plane (facing +z) whose UVs cover [0..1] once: for doors, windows, banners and panels. */
export const panel = (w: number, h: number) => new THREE.PlaneGeometry(w, h);

/* ───────────── Painted textures ───────────── */

const rnd = (i: number, s: number) => hash01(i, s);
function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, cols: string[], size = 2, seed = 1) {
  for (let k = 0; k < n; k++) { g.fillStyle = cols[k % cols.length]; g.globalAlpha = 0.18 + rnd(k, seed) * 0.4; g.fillRect(rnd(k, seed + 1) * w, rnd(k, seed + 2) * h, size, size); }
  g.globalAlpha = 1;
}
const REP = { repeat: [1, 1] as [number, number], anisotropy: 8 };

/** Natural rock with strata for cliffs (seen side-on the layers run level). Wavy layers, irregular facets,
 *  wandering cracks, lichen. Tiles seamlessly. One tile ≈ 13 m. */
function rockTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#77716a"; g.fillRect(0, 0, w, h);
    // Wavy layer boundaries (whole sine periods across the tile so it wraps).
    const bounds: number[][] = [];
    for (let y = 0, k = 0; y < h; k++) { const amp = 4 + rnd(k, 1) * 10, ph = rnd(k, 2) * 6.28, f = 1 + Math.floor(rnd(k, 3) * 3); bounds.push(Array.from({ length: 65 }, (_, i) => y + Math.sin((i / 64) * Math.PI * 2 * f + ph) * amp)); y += 26 + rnd(k, 4) * 60; }
    bounds.push(bounds[0].map((v) => v + h));
    for (let k = 0; k < bounds.length - 1; k++) {
      const tone = rnd(k, 5), r = 112 + tone * 46, gg = 106 + tone * 40, bb = 98 + tone * 34 + rnd(k, 6) * 14;
      g.fillStyle = `rgb(${r},${gg},${bb})`;
      g.beginPath(); bounds[k].forEach((v, i) => (i ? g.lineTo((i / 64) * w, v) : g.moveTo(0, v))); for (let i = 64; i >= 0; i--) g.lineTo((i / 64) * w, bounds[k + 1][i]); g.closePath(); g.fill();
      // Darker lip under each layer, light catch on top.
      g.strokeStyle = "rgba(30,26,24,0.55)"; g.lineWidth = 3; g.beginPath(); bounds[k + 1].forEach((v, i) => (i ? g.lineTo((i / 64) * w, v - 1) : g.moveTo(0, v - 1))); g.stroke();
      g.strokeStyle = "rgba(255,246,228,0.22)"; g.lineWidth = 2; g.beginPath(); bounds[k].forEach((v, i) => (i ? g.lineTo((i / 64) * w, v + 2) : g.moveTo(0, v + 2))); g.stroke();
    }
    // Irregular facets (soft blotches of lighter and darker stone).
    for (let i = 0; i < 260; i++) {
      const x = rnd(i, 21) * w, y = rnd(i, 22) * h, rx = 8 + rnd(i, 23) * 34, ry = 5 + rnd(i, 24) * 16, a = (rnd(i, 25) - 0.5) * 0.8;
      g.fillStyle = rnd(i, 26) > 0.5 ? `rgba(255,244,226,${0.05 + rnd(i, 27) * 0.08})` : `rgba(28,24,22,${0.06 + rnd(i, 27) * 0.1})`;
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, a, 0, Math.PI * 2); g.fill(); }
    }
    // Wandering cracks, mostly up and down.
    for (let i = 0; i < 46; i++) {
      let x = rnd(i, 31) * w, y = rnd(i, 32) * h; const len = 20 + rnd(i, 33) * 70;
      g.strokeStyle = "rgba(24,20,20,0.6)"; g.lineWidth = 1 + rnd(i, 34) * 2; g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < len; s += 6) { x += (rnd(i * 50 + s, 35) - 0.5) * 7; y += 5; g.lineTo(x, y); }
      g.stroke();
    }
    // Lichen and moss specks.
    for (let i = 0; i < 90; i++) { const x = rnd(i, 11) * w, y = rnd(i, 12) * h, rr = 2 + rnd(i, 13) * 7; g.fillStyle = rnd(i, 14) > 0.6 ? "rgba(206,182,96,0.4)" : "rgba(110,140,80,0.4)"; for (const ox of [-w, 0, w]) { g.beginPath(); g.ellipse(x + ox, y, rr, rr * 0.6, 0, 0, Math.PI * 2); g.fill(); } }
    speckle(g, w, h, 7000, ["#2a2624", "#d3cab9", "#6b625a", "#958d80"], 2, 15);
  }, REP);
}

/** Grass and moss detail (greyish; the terrain tints it per place). One tile ≈ 9 m. */
function grassTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#b9c4a4"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${rnd(k, 1) > 0.5 ? "90,120,60" : "200,210,160"},0.22)`; g.beginPath(); g.ellipse(rnd(k, 2) * w, rnd(k, 3) * h, 10 + rnd(k, 4) * 26, 8 + rnd(k, 5) * 18, 0, 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k < 5200; k++) { const v = 110 + Math.floor(rnd(k, 21) * 120); g.fillStyle = `rgb(${v - 20},${v},${v - 50})`; g.fillRect(rnd(k, 22) * w, rnd(k, 23) * h, 1.5, 3 + rnd(k, 24) * 3); }
  }, REP);
}

/** Cut stone blocks in running bond. One tile = 4 m. */
function stoneTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#3a3634"; g.fillRect(0, 0, w, h);
    const rows = 8, bh = h / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * bh;
      for (let x = -(r % 2) * 44, c = 0; x < w; c++) {
        const bw = 70 + Math.floor(rnd(r * 31 + c, 3.1) * 64), v = 112 + Math.floor(rnd(r * 31 + c, 4.2) * 40);
        g.fillStyle = `rgb(${v + 6},${v},${v - 8})`; g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
        g.fillStyle = "rgba(255,245,225,0.14)"; g.fillRect(x + 3, y + 3, bw - 6, 5);
        g.fillStyle = "rgba(0,0,0,0.2)"; g.fillRect(x + 3, y + bh - 9, bw - 6, 6);
        x += bw;
      }
    }
    speckle(g, w, h, 3500, ["#2b2826", "#c4b8a6", "#6e6258"], 2, 7);
  }, REP);
}

/** Round cobbles for the valley streets. One tile = 4 m. */
function cobbleTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#3a3532"; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
      const x = c * 32 + (r % 2) * 16 + (rnd(r * 16 + c, 2) - 0.5) * 6, y = r * 32 + (rnd(r * 16 + c, 3) - 0.5) * 6;
      const v = 112 + Math.floor(rnd(r * 16 + c, 4) * 50);
      g.fillStyle = `rgb(${v + 4},${v - 2},${v - 12})`; g.beginPath(); g.ellipse(x + 16, y + 16, 13, 12, rnd(r, c) * 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(255,255,255,0.13)"; g.beginPath(); g.ellipse(x + 13, y + 12, 7, 5, 0, 0, Math.PI * 2); g.fill();
    }
    speckle(g, w, h, 2000, ["#262220", "#8f8780"], 2, 9);
  }, REP);
}

/** The hall floor: big slabs with inlaid geometric patterns (emerald lines glow). One tile = 8 m (2 × 2 slabs). */
function floorTextures() {
  const draw = (glow: boolean) => (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = glow ? "#000" : "#4a4440"; g.fillRect(0, 0, w, h);
    const s = w / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = i * s, y = j * s, k = i * 2 + j;
      if (!glow) {
        const v = 128 + rnd(k, 3) * 24; g.fillStyle = `rgb(${v + 8},${v},${v - 10})`; g.fillRect(x + 4, y + 4, s - 8, s - 8);
        speckle(g, w, h, 0, [], 1, 1);
        g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x + 4, y + s - 10, s - 8, 6); g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(x + 4, y + 4, s - 8, 4);
      }
      const cx = x + s / 2, cy = y + s / 2;
      g.strokeStyle = glow ? "#5fffc0" : "#2f7d62"; g.lineWidth = glow ? 5 : 7;
      // Stepped square frame, a diamond inside, and a small square at the centre: a pattern in every slab.
      g.strokeRect(x + 22, y + 22, s - 44, s - 44);
      g.beginPath(); g.moveTo(cx, y + 40); g.lineTo(x + s - 40, cy); g.lineTo(cx, y + s - 40); g.lineTo(x + 40, cy); g.closePath(); g.stroke();
      if (!glow) { g.fillStyle = "#8a6a2c"; } else g.fillStyle = "#ffd36a";
      g.fillRect(cx - 9, cy - 9, 18, 18);
      if (!glow) {
        g.fillStyle = "#6a625a";
        for (const [ax, ay] of [[x + 22, y + 22], [x + s - 22, y + 22], [x + 22, y + s - 22], [x + s - 22, y + s - 22]]) { g.beginPath(); g.moveTo(ax, ay - 12); g.lineTo(ax + 12, ay); g.lineTo(ax, ay + 12); g.lineTo(ax - 12, ay); g.closePath(); g.fill(); }
      }
    }
    if (!glow) speckle(g, w, h, 4000, ["#2b2826", "#cfc5b5"], 2, 31);
  };
  return { base: canvasTexture(512, 512, draw(false), REP), glow: canvasTexture(512, 512, draw(true), REP) };
}

/** A carved band of repeating shapes (triangles, squares, diamonds, steps) with glowing inlay. One tile = 12 m × 1.5 m. */
const FRIEZE = ["tri", "sq", "dia", "step", "tri", "sq", "dia", "hex"] as const;
function friezeTextures() {
  const draw = (glow: boolean) => (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = glow ? "#000" : "#4b4541"; g.fillRect(0, 0, w, h);
    if (!glow) { g.fillStyle = "#6a625b"; g.fillRect(0, 6, w, h - 12); g.fillStyle = "rgba(255,240,220,0.25)"; g.fillRect(0, 6, w, 4); g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, h - 10, w, 4); }
    const cell = w / FRIEZE.length;
    FRIEZE.forEach((kind, i) => {
      const cx = i * cell + cell / 2, cy = h / 2, r = h * 0.3;
      g.beginPath();
      if (kind === "tri") { g.moveTo(cx, cy - r); g.lineTo(cx + r * 1.1, cy + r); g.lineTo(cx - r * 1.1, cy + r); g.closePath(); }
      else if (kind === "sq") g.rect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7);
      else if (kind === "dia") { g.moveTo(cx, cy - r * 1.1); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r * 1.1); g.lineTo(cx - r, cy); g.closePath(); }
      else if (kind === "hex") { for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; if (k) g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); else g.moveTo(cx + r, cy); } g.closePath(); }
      else { g.moveTo(cx - r * 1.2, cy + r); g.lineTo(cx - r * 1.2, cy + r * 0.3); g.lineTo(cx - r * 0.4, cy + r * 0.3); g.lineTo(cx - r * 0.4, cy - r * 0.4); g.lineTo(cx + r * 0.4, cy - r * 0.4); g.lineTo(cx + r * 0.4, cy + r * 0.3); g.lineTo(cx + r * 1.2, cy + r * 0.3); g.lineTo(cx + r * 1.2, cy + r); g.closePath(); }
      if (glow) { g.strokeStyle = i % 2 ? "#5fffc0" : "#ffd36a"; g.lineWidth = 5; g.stroke(); }
      else { g.fillStyle = "#3a3431"; g.fill(); g.strokeStyle = i % 2 ? "#3fae86" : "#b08a3e"; g.lineWidth = 6; g.stroke(); }
      // Little dots between the shapes keep the rhythm going.
      g.fillStyle = glow ? "#000" : "#8a8178"; g.beginPath(); g.arc(i * cell, cy, 5, 0, Math.PI * 2); g.fill();
    });
  };
  return { base: canvasTexture(1024, 128, draw(false), REP), glow: canvasTexture(1024, 128, draw(true), REP) };
}

/** Dark carved panels with stepped corners (hall walls, plinths). One tile = 6 m. */
function carvedTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#57504a"; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 3000, ["#3b3531", "#8a8075"], 2, 41);
    const inset = (x: number, y: number, ww: number, hh: number, depth: number) => {
      g.fillStyle = "rgba(0,0,0,0.32)"; g.fillRect(x, y, ww, depth); g.fillRect(x, y, depth, hh);
      g.fillStyle = "rgba(255,240,220,0.18)"; g.fillRect(x, y + hh - depth, ww, depth); g.fillRect(x + ww - depth, y, depth, hh);
    };
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = i * 256, y = j * 256;
      inset(x + 16, y + 16, 224, 224, 8); inset(x + 40, y + 40, 176, 176, 6); inset(x + 72, y + 72, 112, 112, 6);
      g.fillStyle = "#4a433e"; g.beginPath(); g.moveTo(x + 128, y + 92); g.lineTo(x + 164, y + 128); g.lineTo(x + 128, y + 164); g.lineTo(x + 92, y + 128); g.closePath(); g.fill();
      g.strokeStyle = "rgba(255,240,220,0.2)"; g.lineWidth = 3; g.stroke();
    }
  }, REP);
}

/** Pillar shafts: stacked chevrons with deep shadows. One tile = 4 m wide × 6 m tall. */
function pillarTexture() {
  return canvasTexture(256, 384, (g, w, h) => {
    g.fillStyle = "#6a625b"; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2400, ["#433c37", "#9a9086"], 2, 51);
    for (let y = -40; y < h + 40; y += 48) {
      g.strokeStyle = "rgba(0,0,0,0.38)"; g.lineWidth = 10; g.beginPath(); g.moveTo(10, y + 34); g.lineTo(w / 2, y); g.lineTo(w - 10, y + 34); g.stroke();
      g.strokeStyle = "rgba(255,240,220,0.22)"; g.lineWidth = 4; g.beginPath(); g.moveTo(10, y + 28); g.lineTo(w / 2, y - 6); g.lineTo(w - 10, y + 28); g.stroke();
    }
    g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
  }, REP);
}

/** Planks (doors, scaffolds, bridges, carts). One tile = 2 m. */
function timberTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#3e2717"; g.fillRect(0, 0, w, h);
    for (let c = 0; c < 8; c++) {
      const v = rnd(c, 2) * 30;
      g.fillStyle = `rgb(${112 + v},${70 + v * 0.7},${40 + v * 0.4})`; g.fillRect(c * 32 + 2, 0, 28, h);
      g.strokeStyle = "rgba(60,35,20,0.4)"; g.lineWidth = 1;
      for (let k = 0; k < 7; k++) { g.beginPath(); const x = c * 32 + 4 + rnd(c * 7 + k, 3) * 24; g.moveTo(x, 0); g.bezierCurveTo(x + 3, h * 0.3, x - 3, h * 0.6, x + 1, h); g.stroke(); }
    }
    speckle(g, w, h, 600, ["#2b1a10", "#c08d5d"], 2, 4);
  }, REP);
}

/** A carved-home door: heavy planks, iron bands and studs, a diamond on the middle band. */
function doorTexture() {
  return canvasTexture(256, 384, (g, w, h) => {
    g.fillStyle = "#4a2c18"; g.fillRect(0, 0, w, h);
    for (let c = 0; c < 5; c++) { const v = rnd(c, 9) * 26; g.fillStyle = `rgb(${120 + v},${74 + v * 0.6},${42})`; g.fillRect(c * 51 + 3, 0, 46, h); }
    g.fillStyle = "#2a2a2e";
    for (const y of [50, 186, 322]) { g.fillRect(0, y, w, 22); for (let x = 12; x < w; x += 30) { g.fillStyle = "#77777f"; g.beginPath(); g.arc(x, y + 11, 4, 0, Math.PI * 2); g.fill(); g.fillStyle = "#2a2a2e"; } }
    g.fillStyle = "#c8a24a"; g.beginPath(); g.moveTo(w / 2, 168); g.lineTo(w / 2 + 26, 197); g.lineTo(w / 2, 226); g.lineTo(w / 2 - 26, 197); g.closePath(); g.fill();
    g.fillStyle = "#e9cf7f"; g.beginPath(); g.arc(w - 40, 260, 9, 0, Math.PI * 2); g.fill();
  });
}

/** Mullioned windows: dark frame and glass (base) and the warm light behind (glow). */
function windowTextures() {
  const draw = (glow: boolean) => (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = glow ? "#000" : "#2a2422"; g.fillRect(0, 0, w, h);
    const grd = g.createRadialGradient(w / 2, h * 0.6, 4, w / 2, h * 0.6, w * 0.7);
    grd.addColorStop(0, glow ? "#ffe0a0" : "#ffd27e"); grd.addColorStop(1, glow ? "#c86a1c" : "#c46a22");
    g.fillStyle = grd; g.fillRect(10, 10, w - 20, h - 20);
    g.fillStyle = glow ? "#000" : "#2a2422";
    g.fillRect(w / 2 - 4, 0, 8, h); g.fillRect(0, h / 2 - 4, w, 8);
    for (let k = 1; k < 4; k++) { g.fillRect(10, (h * k) / 4 - 1, w - 20, 2); g.fillRect((w * k) / 4 - 1, 10, 2, h - 20); }
  };
  return { base: canvasTexture(128, 128, draw(false)), glow: canvasTexture(128, 128, draw(true)) };
}

/** Dressed stone cut straight from the mountain: big smooth slabs with fine joints and wear. One tile = 8 m. */
function dressedTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#6f6860"; g.fillRect(0, 0, w, h);
    // Soft mottling, then long vertical streaks of wear.
    for (let i = 0; i < 180; i++) {
      const x = rnd(i, 81) * w, y = rnd(i, 82) * h, r = 20 + rnd(i, 83) * 70;
      g.fillStyle = rnd(i, 84) > 0.5 ? `rgba(255,244,226,${0.03 + rnd(i, 85) * 0.05})` : `rgba(20,16,14,${0.04 + rnd(i, 85) * 0.06})`;
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.7, 0, 0, Math.PI * 2); g.fill(); }
    }
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(30,24,20,${0.05 + rnd(i, 86) * 0.08})`; g.fillRect(rnd(i, 87) * w, 0, 1 + rnd(i, 88) * 3, h); }
    // Slab joints: two courses per tile, staggered.
    g.fillStyle = "rgba(18,14,12,0.55)";
    for (const y of [0, h / 2]) g.fillRect(0, y, w, 3);
    for (const [x, y] of [[0, 0], [w / 2, 0], [w / 4, h / 2], [(3 * w) / 4, h / 2]]) g.fillRect(x, y, 3, h / 2);
    g.fillStyle = "rgba(255,240,220,0.12)";
    for (const y of [3, h / 2 + 3]) g.fillRect(0, y, w, 2);
    speckle(g, w, h, 4000, ["#2b2826", "#b7ad9e", "#5f5850"], 2, 89);
  }, REP);
}

/** Number patterns carved down a panel, with glowing inlay: triangle numbers, square numbers, doubling and
 *  odd-number steps, as rows of dots. One tile = the whole panel (4 figures stacked). */
function runeTextures() {
  const figs: [number, number][][] = [];
  // Triangle numbers 1, 3, 6, 10 as dot triangles.
  figs.push(Array.from({ length: 4 }, (_, r) => Array.from({ length: r + 1 }, (_, c) => [c - r / 2, r] as [number, number])).flat());
  // Square numbers: a 4 × 4 grid with its nested 1, 2, 3 squares.
  figs.push(Array.from({ length: 16 }, (_, k) => [(k % 4) - 1.5, Math.floor(k / 4)] as [number, number]));
  // Doubling: 1, 2, 4, 8 in rows.
  figs.push([1, 2, 4, 8].flatMap((n, r) => Array.from({ length: n }, (_, c) => [(c - (n - 1) / 2) * 0.55, r] as [number, number])));
  // Odd steps: a staircase of 1, 3, 5, 7.
  figs.push([1, 3, 5, 7].flatMap((n, r) => Array.from({ length: n }, (_, c) => [(c - 3) * 0.55, r] as [number, number])));
  const draw = (glow: boolean) => (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = glow ? "#000" : "#5d5750"; g.fillRect(0, 0, w, h);
    if (!glow) speckle(g, w, h, 3000, ["#3a3531", "#8f867b"], 2, 91);
    const cell = h / 4;
    figs.forEach((dots, k) => {
      const y0 = k * cell;
      if (!glow) {
        g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(18, y0 + 16, w - 36, 8); g.fillRect(18, y0 + 16, 8, cell - 32);
        g.fillStyle = "rgba(255,240,220,0.16)"; g.fillRect(18, y0 + cell - 24, w - 36, 8); g.fillRect(w - 26, y0 + 16, 8, cell - 32);
      }
      g.strokeStyle = glow ? (k % 2 ? "#ffd36a" : "#5fffc0") : k % 2 ? "#b08a3e" : "#3fae86"; g.lineWidth = glow ? 5 : 7;
      g.strokeRect(34, y0 + 32, w - 68, cell - 64);
      const step = 34;
      dots.forEach(([dx, dy]) => {
        const cx = w / 2 + dx * step, cy = y0 + 62 + dy * 40;
        g.beginPath(); g.arc(cx, cy, glow ? 8 : 11, 0, Math.PI * 2);
        if (glow) { g.fillStyle = k % 2 ? "#ffd36a" : "#5fffc0"; g.fill(); } else { g.fillStyle = "#2f2a27"; g.fill(); g.strokeStyle = "rgba(255,240,220,0.2)"; g.lineWidth = 2; g.stroke(); }
      });
    });
  };
  return { base: canvasTexture(256, 1024, draw(false), REP), glow: canvasTexture(256, 1024, draw(true), REP) };
}

/** A tessellation carved in relief: hexagons, each split into six triangles, with glowing inlay. One tile = 6 m. */
function tessTextures() {
  const draw = (glow: boolean) => (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = glow ? "#000" : "#5a534c"; g.fillRect(0, 0, w, h);
    if (!glow) speckle(g, w, h, 3000, ["#36312d", "#93897d"], 2, 93);
    // A hexagon grid that tiles: 2 columns × 2 rows of hexagons per tile (pointy side up).
    const R = w / (2 * Math.sqrt(3)), dy = R * 1.5;
    const hex = (cx: number, cy: number, r: number) => { g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); };
    for (let row = -1; row <= Math.ceil(h / dy) + 1; row++) for (let col = -1; col <= 3; col++) {
      const cx = col * R * Math.sqrt(3) + (row % 2 ? (R * Math.sqrt(3)) / 2 : 0), cy = row * dy;
      if (!glow) { hex(cx, cy, R - 4); g.fillStyle = (row + col) % 3 === 0 ? "#4b4540" : "#635b53"; g.fill(); }
      hex(cx, cy, R - 6); g.strokeStyle = glow ? "#5fffc0" : "#2c2724"; g.lineWidth = glow ? 4 : 8; g.stroke();
      // Six triangles inside each hexagon.
      g.beginPath(); for (let k = 0; k < 3; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; g.moveTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6)); g.lineTo(cx - Math.cos(a) * (R - 6), cy - Math.sin(a) * (R - 6)); }
      g.strokeStyle = glow ? "#ffd36a" : "#3a3430"; g.lineWidth = glow ? 2.5 : 4; g.stroke();
      hex(cx, cy, R * 0.22); g.fillStyle = glow ? "#ffd36a" : "#8a6a2c"; g.fill();
    }
  };
  return { base: canvasTexture(512, 512, draw(false), REP), glow: canvasTexture(512, 512, draw(true), REP) };
}

/** Riveted iron plate. One tile = 2 m. */
function ironTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#3a3c42"; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 3000, ["#26282c", "#5d6068", "#4a3a30"], 2, 61);
    g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.fillStyle = "#8a8d96"; for (let x = 12; x < w; x += 24) for (const y of [10, h / 2 - 8, h / 2 + 8, h - 10]) { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); }
  }, REP);
}

/** Molten metal / lava: bright cracks in a dark crust, flowing. */
function lavaTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, "#ff6a10"); grd.addColorStop(0.5, "#ffb020"); grd.addColorStop(1, "#ff5a08");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 46; k++) { const x = rnd(k, 71) * w, y = rnd(k, 72) * h, r = 10 + rnd(k, 73) * 26; g.fillStyle = `rgba(${90 + rnd(k, 74) * 60},24,8,0.75)`; for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.7, rnd(k, 75) * 3, 0, Math.PI * 2); g.fill(); } }
    for (let k = 0; k < 300; k++) { g.fillStyle = "rgba(255,240,170,0.7)"; g.fillRect(rnd(k, 76) * w, rnd(k, 77) * h, 2, 2); }
  }, REP);
}

/** An iron grate (alpha holes) for the forge-light channels in the hall floor. */
function grateTexture() {
  const t = canvasTexture(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = "#2c2d31";
    for (let k = 0; k <= 8; k++) { g.fillRect(k * 16 - 2, 0, 5, h); }
    g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6); g.fillRect(0, h / 2 - 3, w, 6);
  }, REP);
  return t;
}

/** Banners for the district entrances: name and weeks, big enough to read across the valley. */
const BANNERS = new Map<string, THREE.CanvasTexture>();
export function bannerTexture(name: string, sub: string, colour: string, dim = false) {
  const key = `${name}|${sub}|${colour}|${dim}`;
  const hit = BANNERS.get(key); if (hit) return hit;
  const t = canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = dim ? "#2a2240" : "#1a1410"; g.fillRect(0, 0, w, h);
    g.fillStyle = dim ? "#4b3d70" : colour; g.fillRect(10, 0, w - 20, h - 60);
    g.beginPath(); g.moveTo(10, h - 60); g.lineTo(w / 2, h - 8); g.lineTo(w - 10, h - 60); g.closePath(); g.fill();
    g.strokeStyle = dim ? "#8f7cc4" : "#fff6d6"; g.lineWidth = 6; g.strokeRect(22, 14, w - 44, h - 90);
    // A row of shapes along the top and bottom (the realm's patterns).
    g.fillStyle = dim ? "#8f7cc4" : "#fff6d6";
    for (let k = 0; k < 5; k++) { const x = 44 + k * 42, y = 40; if (k % 2) g.fillRect(x - 8, y - 8, 16, 16); else { g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 10, y + 8); g.lineTo(x - 10, y + 8); g.closePath(); g.fill(); } }
    g.fillStyle = dim ? "#d7ccff" : "#10201a"; g.textAlign = "center";
    g.font = "900 34px ui-rounded, system-ui, sans-serif"; g.fillText("WEEKS", w / 2, 120);
    g.font = "900 96px ui-rounded, system-ui, sans-serif"; g.fillText(sub, w / 2, 220);
    g.font = "900 30px ui-rounded, system-ui, sans-serif";
    const words = name.split(" ");
    words.forEach((word, i) => g.fillText(word.toUpperCase(), w / 2, 300 + i * 38));
    g.fillStyle = dim ? "#8f7cc4" : "#fff6d6";
    for (let k = 0; k < 5; k++) { const x = 44 + k * 42, y = h - 110; g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 10, y); g.lineTo(x, y + 10); g.lineTo(x - 10, y); g.closePath(); g.fill(); }
  });
  BANNERS.set(key, t);
  return t;
}

/** Moving water. */
function waterTexture() {
  return canvasTexture(128, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, "#2d6f86"); grd.addColorStop(0.5, "#3f9fb5"); grd.addColorStop(1, "#2d6f86");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 140; k++) { g.fillStyle = `rgba(235,250,255,${0.15 + rnd(k, 41) * 0.5})`; g.fillRect(rnd(k, 42) * w, rnd(k, 43) * h, 1 + rnd(k, 44) * 3, 10 + rnd(k, 45) * 50); }
  }, { repeat: [1, 1] });
}

/** Soft cloud tiles for the sea of mist. */
function cloudTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let k = 0; k < 160; k++) {
      const x = rnd(k, 51) * w, y = rnd(k, 52) * h, r = 30 + rnd(k, 53) * 70;
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        grd.addColorStop(0, "rgba(255,255,255,0.32)"); grd.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = grd; g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 2); g.fill();
      }
    }
  }, { repeat: [1, 1] });
}

/** A soft vertical beam (sunlight shafts falling into the halls). */
function shaftTexture() {
  return canvasTexture(64, 256, (g, w, h) => {
    const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, "rgba(255,255,255,0)"); gx.addColorStop(0.5, "rgba(255,255,255,1)"); gx.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gx; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "destination-in";
    const gy = g.createLinearGradient(0, 0, 0, h); gy.addColorStop(0, "rgba(0,0,0,0.9)"); gy.addColorStop(0.7, "rgba(0,0,0,0.45)"); gy.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gy; g.fillRect(0, 0, w, h);
  });
}

/* ───────────── Shared materials (one set per page) ───────────── */

export type PeaksMats = ReturnType<typeof makeMaterials>;
function makeMaterials() {
  const stoneT = stoneTexture(), cobble = cobbleTexture(), timber = timberTexture(), carved = carvedTexture(), pillar = pillarTexture();
  const floor = floorTextures(), frieze = friezeTextures(), win = windowTextures(), door = doorTexture(), iron = ironTexture(), lava = lavaTexture(), grate = grateTexture();
  const rock = rockTexture(), grass = grassTexture(), water = waterTexture(), falls = waterTexture(), cloud = cloudTexture(), dot = softDotTexture(), shaft = shaftTexture();
  const dressed = dressedTexture(), runes = runeTextures(), tess = tessTextures();
  const glow = (c: string) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  const mats = {
    tex: { stoneT, cobble, timber, carved, pillar, floor, frieze, win, door, iron, lava, grate, rock, grass, water, falls, cloud, dot, shaft, dressed, runes, tess },
    dressed: new THREE.MeshStandardMaterial({ map: dressed, roughness: 0.82, color: "#efe6da" }),
    runes: new THREE.MeshStandardMaterial({ map: runes.base, emissiveMap: runes.glow, emissive: "#ffffff", emissiveIntensity: 1.25, roughness: 0.8 }),
    tess: new THREE.MeshStandardMaterial({ map: tess.base, emissiveMap: tess.glow, emissive: "#ffffff", emissiveIntensity: 1.0, roughness: 0.8 }),
    stone: new THREE.MeshStandardMaterial({ map: stoneT, roughness: 0.92, color: "#e6dccd" }),
    darkStone: new THREE.MeshStandardMaterial({ map: stoneT, roughness: 0.9, color: "#9a9088" }),
    roughRock: new THREE.MeshStandardMaterial({ map: rock, roughness: 0.95, color: "#d8cfc2", flatShading: true }),
    carved: new THREE.MeshStandardMaterial({ map: carved, roughness: 0.88, color: "#ece2d4" }),
    pillar: new THREE.MeshStandardMaterial({ map: pillar, roughness: 0.86, color: "#ece2d4" }),
    floorTile: new THREE.MeshStandardMaterial({ map: floor.base, emissiveMap: floor.glow, emissive: "#ffffff", emissiveIntensity: 0.55, roughness: 0.6, metalness: 0.05 }),
    frieze: new THREE.MeshStandardMaterial({ map: frieze.base, emissiveMap: frieze.glow, emissive: "#ffffff", emissiveIntensity: 1.1, roughness: 0.75 }),
    cobble: new THREE.MeshStandardMaterial({ map: cobble, roughness: 0.85, color: "#fff4e4" }),
    timber: new THREE.MeshStandardMaterial({ map: timber, roughness: 0.85 }),
    door: new THREE.MeshStandardMaterial({ map: door, roughness: 0.75 }),
    window: new THREE.MeshStandardMaterial({ map: win.base, emissiveMap: win.glow, emissive: "#ffffff", emissiveIntensity: 1.7, roughness: 0.4 }),
    iron: new THREE.MeshStandardMaterial({ map: iron, roughness: 0.55, metalness: 0.6, color: "#c9ccd4" }),
    brass: new THREE.MeshStandardMaterial({ color: "#c9a04a", roughness: 0.32, metalness: 0.85 }),
    gold: new THREE.MeshStandardMaterial({ color: "#f3c443", roughness: 0.25, metalness: 0.9, emissive: "#5a3a00", emissiveIntensity: 0.4 }),
    lava: new THREE.MeshBasicMaterial({ map: lava, color: "#ffffff", toneMapped: false }),
    grate: new THREE.MeshStandardMaterial({ map: grate, alphaTest: 0.5, roughness: 0.6, metalness: 0.6, side: THREE.DoubleSide }),
    rope: new THREE.MeshStandardMaterial({ color: "#8a6a3e", roughness: 0.95 }),
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    shiny: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.6 }),
    glowEmerald: glow("#5fffc0"), glowWarm: glow("#ffcf7a"), glowViolet: glow("#b98cff"), glowGold: glow("#ffd36a"), glowForge: glow("#ff9a3a"),
    crystal: new THREE.MeshStandardMaterial({ color: "#7dffcf", emissive: "#19c98a", emissiveIntensity: 1.8, roughness: 0.15, metalness: 0.1, flatShading: true, toneMapped: false }),
    crystalViolet: new THREE.MeshStandardMaterial({ color: "#d8c2ff", emissive: "#8b5cf6", emissiveIntensity: 1.8, roughness: 0.15, flatShading: true, toneMapped: false }),
    pool: new THREE.MeshBasicMaterial({ map: dot, color: "#ffb866", transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    shaft: new THREE.MeshBasicMaterial({ map: shaft, color: "#ffe9b8", transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    water: new THREE.MeshStandardMaterial({ map: water, color: "#bfe9f5", roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.9, emissive: "#0d3a48", emissiveIntensity: 0.6 }),
    falls: new THREE.MeshStandardMaterial({ map: falls, color: "#e8fbff", roughness: 0.2, transparent: true, opacity: 0.88, emissive: "#2a6f86", emissiveIntensity: 0.7, side: THREE.DoubleSide, depthWrite: false }),
  };
  // Everything lit goes dark and forge-lit inside the mountain.
  Object.values(mats).forEach((v) => { if (v instanceof THREE.MeshStandardMaterial) delveMaterial(v); });
  return mats;
}

/* ───────────── Inside the mountain: darkness, forge glow and deep haze ───────────── */

/** The "delve map" (built per level by PeaksDelve): for each metre of the ground plan, how deep inside the
 *  mountain it is (r), the ceiling height (g × 0.4 m), the floor height (b × 0.5 − 100 m) and how much forge
 *  light pools there (a). Lit materials read it in their shader, so the halls stay dark wherever you look from,
 *  lit only by baked pools of fire light (no point lights), and fade into black haze with distance. */
export const DELVE_U = {
  tDelve: { value: null as THREE.Texture | null },
  uDelveForge: { value: new THREE.Color("#ff8a3a") },
  uDelveAmb: { value: new THREE.Color("#343b50") },
  uDelveFog: { value: new THREE.Color("#0b0807") },
};
const DELVE_VERT_HEAD = `#include <common>
varying vec3 vDelveW;`;
const DELVE_VERT_BODY = `#include <project_vertex>
vec4 dW = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
dW = instanceMatrix * dW;
#endif
vDelveW = (modelMatrix * dW).xyz;`;
const DELVE_FRAG_HEAD = `#include <common>
uniform sampler2D tDelve; uniform vec3 uDelveForge; uniform vec3 uDelveAmb; uniform vec3 uDelveFog; varying vec3 vDelveW;`;
const DELVE_FRAG_BODY = `#include <aomap_fragment>
vec2 dUv = (vDelveW.xz - vec2(${DELVE_BOUNDS.minX.toFixed(1)}, ${DELVE_BOUNDS.minZ.toFixed(1)})) / vec2(${DELVE_BOUNDS.w.toFixed(1)}, ${DELVE_BOUNDS.d.toFixed(1)});
vec4 dT = texture2D(tDelve, dUv);
float dIn = dT.r * step(0.0, dUv.x) * step(dUv.x, 1.0) * step(0.0, dUv.y) * step(dUv.y, 1.0);
dIn *= 1.0 - smoothstep(dT.g * 102.0 + 0.5, dT.g * 102.0 + 2.5, vDelveW.y);
float dUp = max(vDelveW.y - (dT.b * 127.5 - 100.0), 0.0);
vec3 dLight = uDelveAmb * (0.2 + 0.8 * exp(-dUp / 16.0)) + uDelveForge * dT.a * (exp(-dUp / 8.0) * 1.55 + 0.05);
reflectedLight.directDiffuse *= 1.0 - dIn * 0.96;
reflectedLight.directSpecular *= 1.0 - dIn * 0.9;
reflectedLight.indirectSpecular *= 1.0 - dIn * 0.75;
reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, diffuseColor.rgb * dLight, dIn);`;
const DELVE_FOG = `#ifdef USE_FOG
float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor * (1.0 - dIn));
gl_FragColor.rgb = mix(gl_FragColor.rgb, uDelveFog, smoothstep(8.0, 95.0, vFogDepth) * dIn * 0.97);
#endif`;
/** Adds the inside-the-mountain lighting to a shader (call from onBeforeCompile). */
export function delveShader(sh: THREE.WebGLProgramParametersWithUniforms) {
  Object.assign(sh.uniforms, DELVE_U);
  sh.vertexShader = sh.vertexShader.replace("#include <common>", DELVE_VERT_HEAD).replace("#include <project_vertex>", DELVE_VERT_BODY);
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", DELVE_FRAG_HEAD).replace("#include <aomap_fragment>", DELVE_FRAG_BODY).replace("#include <fog_fragment>", DELVE_FOG);
}
export function delveMaterial<T extends THREE.MeshStandardMaterial>(mat: T): T {
  mat.onBeforeCompile = delveShader;
  mat.customProgramCacheKey = () => "peaks-delve";
  return mat;
}
let MATS: PeaksMats | null = null;
export function usePeaksMats() { return useMemo(() => (MATS ??= makeMaterials()), []); }
/** Animates the shared flowing textures (water, falls, molten metal). Mount once. */
export function useFlowingTextures() {
  const m = usePeaksMats();
  useFrame((_, d) => { m.tex.water.offset.y -= d * 0.35; m.tex.falls.offset.y += d * 1.4; m.tex.lava.offset.x += d * 0.05; m.tex.lava.offset.y += d * 0.02; });
}

/** Draws every bucket a Bake produced with the matching shared material. */
export function Baked({ geos }: { geos: Record<string, THREE.BufferGeometry> }) {
  const m = usePeaksMats();
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  const pick = (k: string): THREE.Material => {
    const name = k.startsWith("c:") ? k.slice(2) : k;
    return (m as unknown as Record<string, THREE.Material>)[name] ?? m.paint;
  };
  return <>{Object.entries(geos).map(([k, g]) => <mesh key={k} geometry={g} material={pick(k)} />)}</>;
}

/* ───────────── Sky per level mood, tinted purple by the Fog ───────────── */

const SKY_V = `varying vec3 vDir;void main(){vDir=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;}`;
const SKY_F = `uniform float uTime;uniform float uFog;uniform float uClouds;uniform float uStars;uniform float uSwirl;uniform float uFlash;uniform float uAurora;
uniform vec3 uTop;uniform vec3 uHorizon;uniform vec3 uBottom;uniform vec3 uCloud;uniform vec3 uCloudLit;uniform vec3 uSun;uniform vec3 uSunDir;uniform vec3 uFogTint;varying vec3 vDir;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n2(p);p*=2.03;a*=.5;}return s;}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){
 vec3 d=normalize(vDir);float y=d.y;
 vec3 c=mix(uHorizon,uTop,smoothstep(0.,.6,y));
 c=mix(uBottom,c,smoothstep(-.15,.02,y));
 float sd=max(dot(d,normalize(uSunDir)),0.);
 c+=uSun*(pow(sd,600.)*4.+pow(sd,12.)*.35+pow(sd,3.)*.12)*(1.-uFog*.6);
 float s=h3(floor(d*500.));
 c+=vec3(step(.9975,s)*smoothstep(.04,.3,y))*(.6+.4*sin(uTime*1.7+s*80.))*uStars*1.4;
 float band=exp(-pow((d.x*.8+d.z*.6-y*.3)*3.,2.));
 c+=vec3(.42,.36,.7)*band*fbm(d.xz*9.)*uStars*.35*smoothstep(0.,.3,y);
 float az=atan(d.x,d.z);
 float cur=smoothstep(.2,1.,sin(az*2.2+uTime*.03+sin(az*5.+uTime*.07)*.8))*smoothstep(.08,.25,y)*(1.-smoothstep(.3,.6,y));
 c+=mix(vec3(.18,.9,.6),vec3(.45,.35,1.),smoothstep(.1,.5,y))*cur*(.55+.45*sin(az*60.+uTime*.2))*uAurora*.55;
 if(y>-.05){
  vec2 uv=d.xz/(y+.18);
  float r=length(uv);float a=atan(uv.y,uv.x)+uSwirl*(1.6/(r+.6))+uTime*.012*uSwirl;
  vec2 sw=mix(uv,vec2(cos(a),sin(a))*r,uSwirl);
  float cl=fbm(sw*.9+vec2(uTime*.01,0.));
  float k=smoothstep(.62-uClouds*.4,.98-uClouds*.25,cl)*smoothstep(-.05,.12,y);
  vec3 cc=mix(uCloud,uCloudLit,smoothstep(.5,.95,cl)+pow(sd,4.)*.6);
  cc+=vec3(.7,.6,1.)*uFlash*smoothstep(.55,.9,cl);
  c=mix(c,cc,k*.92);
 }
 c=mix(c,uFogTint,uFog*.42*(1.-smoothstep(.0,.6,y))+uFog*.1);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

type Mood = { top: string; horizon: string; bottom: string; cloud: string; cloudLit: string; sun: string; sunDir: V3; clouds: number; stars: number; swirl: number; aurora: number; lightning: number;
  fog: string; hemiSky: string; hemiGround: string; hemi: number; sunLight: string; sunI: number; amb: number; exposure: number; snowLine: number };
export const MOODS: Record<SkyMood, Mood> = {
  day: { top: "#4f78b0", horizon: "#e6d2b8", bottom: "#5d6b78", cloud: "#8d97a8", cloudLit: "#fff2df", sun: "#ffd9a0", sunDir: [-0.5, 0.42, 0.75], clouds: 0.5, stars: 0, swirl: 0, aurora: 0, lightning: 0,
    fog: "#b7c3d6", hemiSky: "#dbe6ff", hemiGround: "#5a4a3a", hemi: 1.1, sunLight: "#ffe2b8", sunI: 2.3, amb: 0.35, exposure: 1.0, snowLine: 78 },
  storm: { top: "#2b2150", horizon: "#a68fb8", bottom: "#2a2840", cloud: "#3a3060", cloudLit: "#b9a6e6", sun: "#ffc890", sunDir: [-0.6, 0.32, 0.7], clouds: 0.85, stars: 0, swirl: 0.55, aurora: 0, lightning: 0.6,
    fog: "#6d6390", hemiSky: "#c0b0ea", hemiGround: "#4a3c36", hemi: 1.05, sunLight: "#ffcf9a", sunI: 1.7, amb: 0.38, exposure: 1.05, snowLine: 70 },
  darkStorm: { top: "#140f2c", horizon: "#6a4f8c", bottom: "#1d1a30", cloud: "#262046", cloudLit: "#8e7cc8", sun: "#ffb070", sunDir: [-0.7, 0.3, 0.4], clouds: 0.95, stars: 0, swirl: 0.85, aurora: 0, lightning: 1,
    fog: "#463c6c", hemiSky: "#a898e0", hemiGround: "#3a302c", hemi: 0.95, sunLight: "#ffb88a", sunI: 1.3, amb: 0.34, exposure: 1.12, snowLine: 62 },
  stars: { top: "#050a1e", horizon: "#3a4f7e", bottom: "#0d1428", cloud: "#1b2446", cloudLit: "#6f7fb8", sun: "#bcd2ff", sunDir: [0.5, 0.5, 0.6], clouds: 0.22, stars: 1, swirl: 0, aurora: 1, lightning: 0,
    fog: "#2b3a60", hemiSky: "#9ab8ff", hemiGround: "#2a2420", hemi: 0.85, sunLight: "#b4ccff", sunI: 1.1, amb: 0.32, exposure: 1.2, snowLine: 58 },
};

export function PeaksSky({ mood, fog }: { mood: SkyMood; fog: number }) {
  const md = MOODS[mood];
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uFog: { value: fog }, uClouds: { value: md.clouds }, uStars: { value: md.stars }, uSwirl: { value: md.swirl }, uFlash: { value: 0 }, uAurora: { value: md.aurora },
    uTop: { value: new THREE.Color(md.top) }, uHorizon: { value: new THREE.Color(md.horizon) }, uBottom: { value: new THREE.Color(md.bottom) }, uCloud: { value: new THREE.Color(md.cloud) }, uCloudLit: { value: new THREE.Color(md.cloudLit) },
    uSun: { value: new THREE.Color(md.sun) }, uSunDir: { value: new THREE.Vector3(...md.sunDir) }, uFogTint: { value: new THREE.Color("#5b3a9a") },
  }), [md]); // eslint-disable-line react-hooks/exhaustive-deps
  const flashT = useRef(3);
  useFrame((_, delta) => {
    uniforms.uTime.value += delta;
    uniforms.uFog.value = THREE.MathUtils.damp(uniforms.uFog.value, fog, 2, delta);
    if (md.lightning > 0) {
      flashT.current -= delta;
      if (flashT.current < 0) flashT.current = 3 + Math.random() * 6 / md.lightning;
      uniforms.uFlash.value = flashT.current < 0.25 ? (Math.sin(flashT.current * 60) > 0 ? 1 : 0.3) * md.lightning : 0;
    }
  });
  return <mesh scale={1400} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[1, 48, 24]} /><shaderMaterial uniforms={uniforms} vertexShader={SKY_V} fragmentShader={SKY_F} side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>;
}

/** Lighting and distance haze for the mood; the haze turns Fog-purple while the mountain is lost. */
export function PeaksLights({ mood, cleared }: { mood: SkyMood; cleared: number }) {
  const md = MOODS[mood];
  const shown = useRef(cleared);
  const c = useMemo(() => new THREE.Color(), []);
  const fogTint = useMemo(() => new THREE.Color(md.fog), [md]);
  useFrame(({ scene, gl }, delta) => {
    shown.current = THREE.MathUtils.damp(shown.current, cleared, 2, delta);
    c.set("#4a2f7e").lerp(fogTint, 0.3 + shown.current * 0.7);
    if (scene.fog instanceof THREE.Fog) { scene.fog.color.copy(c); scene.fog.near = 100 + shown.current * 120; scene.fog.far = 620 + shown.current * 800; }
    gl.toneMappingExposure = md.exposure;
  });
  const sun = md.sunDir;
  return (
    <>
      <fog attach="fog" args={[md.fog, 90, 700]} />
      <hemisphereLight args={[md.hemiSky, md.hemiGround, md.hemi]} />
      <ambientLight intensity={md.amb} />
      <directionalLight position={[sun[0] * 200, Math.max(60, sun[1] * 300), sun[2] * 200]} intensity={md.sunI} color={md.sunLight} />
      <directionalLight position={[80, 60, -120]} intensity={0.4} color="#b4c8ff" />
    </>
  );
}

/* ───────────── Terrain: real rock (triplanar strata, moss on ledges, snow up high) ───────────── */

const C_GRASS = new THREE.Color("#7fa05a"), C_GRASS2 = new THREE.Color("#9caf62"), C_MEADOW = new THREE.Color("#5f8a4c"), C_DIRT = new THREE.Color("#a08566"), C_HALL = new THREE.Color("#9a9086"), C_ASH = new THREE.Color("#6e625a"), C_ALPINE = new THREE.Color("#8fae72");

export function groundTint(x: number, z: number, y: number, c: THREE.Color) {
  const v = fbm(x / 18, z / 18, 3), v2 = fbm(x / 5 + 40, z / 5, 2);
  c.copy(C_GRASS).lerp(C_GRASS2, v * 0.9).lerp(C_MEADOW, Math.max(0, v2 - 0.5) * 1.4);
  const inHall = x > HALL.minX - 2 && x < HALL.maxX + 2 && z < -12 && z > HALL.minZ - 2;
  if (inHall || (z < -140 && y < 4)) c.copy(C_HALL).lerp(C_ASH, v * 0.6);
  if (x < -20 && z < -150 && y < 4) c.copy(C_ASH).lerp(C_DIRT, v2 * 0.5);
  if (y > 20 && y < 40 && z < -180) c.copy(C_ALPINE).lerp(C_GRASS2, v);
  if (distToPolyline(x, z, RIVER) < RIVER_HALF + 2.5 && z > -12) c.lerp(C_DIRT, 0.55);
  if (z < CHASM.maxZ && z > CHASM.minZ && y < -6) c.set("#3a2e2a");
  return c;
}

function terrainGeometry(w: number, d: number, cx: number, cz: number, sx: number, sz: number, sink?: { minX: number; maxX: number; minZ: number; maxZ: number }) {
  const g = new THREE.PlaneGeometry(w, d, sx, sz).rotateX(-Math.PI / 2).translate(cx, 0, cz);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    let y = heightAt(x, z);
    // Under the detailed core the far terrain sinks out of sight (deeper away from the edge, so its coarse
    // triangles never cut in front of the tall cliffs).
    if (sink && x > sink.minX && x < sink.maxX && z > sink.minZ && z < sink.maxZ) {
      const m = Math.min(x - sink.minX, sink.maxX - x, z - sink.minZ, sink.maxZ - z);
      y -= 4 + 90 * Math.min(1, Math.max(0, (m - 14) / 16));
    }
    p.setY(i, y);
  }
  g.computeVertexNormals();
  const col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { groundTint(p.getX(i), p.getZ(i), p.getY(i), c); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

const TERRAIN_VERT_HEAD = `#include <common>
varying vec3 vWPos; varying vec3 vWN;`;
const TERRAIN_VERT_BODY = `#include <fog_vertex>
vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);`;
const TERRAIN_FRAG_HEAD = `#include <common>
uniform sampler2D tRock; uniform sampler2D tGrass; uniform float uSnowLine; varying vec3 vWPos; varying vec3 vWN;`;
const TERRAIN_FRAG_BODY = `
vec3 tn = normalize(vWN);
vec3 bw = pow(abs(tn), vec3(5.0)); bw /= (bw.x + bw.y + bw.z);
float sc = 0.078;
vec3 rx = texture2D(tRock, vec2(vWPos.z, vWPos.y) * sc).rgb;
vec3 rz = texture2D(tRock, vec2(vWPos.x, vWPos.y) * sc).rgb;
vec3 ry = texture2D(tRock, vWPos.xz * sc * 0.6).rgb;
vec3 rock = rx * bw.x + ry * bw.y + rz * bw.z;
float wob = sin(vWPos.x * 0.045 + vWPos.z * 0.038) * 2.6 + sin(vWPos.x * 0.13 - vWPos.z * 0.11) * 0.8;
float band = fract((vWPos.y + wob) / 6.5);
float layer = floor((vWPos.y + wob) / 6.5);
float lt = fract(sin(layer * 91.7) * 4375.5);
rock *= mix(vec3(1.06, 0.99, 0.9), vec3(0.9, 0.93, 0.98), lt) * (0.88 + 0.12 * smoothstep(0.0, 0.1, band));
float flatness = smoothstep(0.6, 0.86, tn.y);
float moss = smoothstep(0.28, 0.58, tn.y) * (1.0 - flatness) * smoothstep(0.3, 0.6, ry.g + 0.15);
rock = mix(rock, vec3(0.32, 0.42, 0.2) * (0.7 + ry.g * 0.6), moss * 0.8);
vec3 grass = texture2D(tGrass, vWPos.xz * 0.11).rgb * vColor.rgb * 1.25;
vec3 tcol = mix(rock, grass, flatness);
float snow = smoothstep(uSnowLine, uSnowLine + 14.0, vWPos.y + (ry.r - 0.5) * 16.0) * smoothstep(0.42, 0.72, tn.y);
tcol = mix(tcol, vec3(0.95, 0.97, 1.0), snow);
diffuseColor.rgb *= tcol;`;

export function makeTerrainMaterial(m: PeaksMats, snowLine: number) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tRock = { value: m.tex.rock }; sh.uniforms.tGrass = { value: m.tex.grass }; sh.uniforms.uSnowLine = { value: snowLine };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", TERRAIN_VERT_HEAD).replace("#include <fog_vertex>", TERRAIN_VERT_BODY);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", TERRAIN_FRAG_HEAD).replace("#include <color_fragment>", TERRAIN_FRAG_BODY);
    delveShader(sh);
  };
  mat.customProgramCacheKey = () => `peaks-terrain-delve-${snowLine}`;
  return mat;
}

/** The landscape is the same every year: a detailed core and the coarse ranges round it, each built once. */
const terrainPatch = rememberBuilds((patch: "core" | "outer") => (patch === "core"
  ? terrainGeometry(210, 384, -2, -64, 175, 320)
  : terrainGeometry(1500, 1500, 0, -60, 110, 110, { minX: -105, maxX: 101, minZ: -254, maxZ: 126 })));

export function PeaksTerrain({ mood }: { mood: SkyMood }) {
  const m = usePeaksMats();
  const geos = useMemo(() => ({ core: terrainPatch("core"), outer: terrainPatch("outer") }), []);
  useEffect(() => () => { geos.core.dispose(); geos.outer.dispose(); }, [geos]);
  const mat = useMemo(() => makeTerrainMaterial(m, MOODS[mood].snowLine), [m, mood]);
  useEffect(() => () => mat.dispose(), [mat]);
  return <><mesh geometry={geos.core} material={mat} /><mesh geometry={geos.outer} material={mat} /></>;
}

/** Far ranges all around: jagged snow-capped peaks, merged into one mesh. */
export function DistantPeaks({ tint = "#c3cbd9" }: { tint?: string }) {
  const geo = useMemo(() => {
    const list: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + hash01(i, 1) * 0.15, r = 760 + hash01(i, 2) * 320;
      const h = 240 + Math.pow(hash01(i, 3), 1.4) * 380, rad = 120 + hash01(i, 4) * 140;
      const g = new THREE.ConeGeometry(rad, h, 10, 8).toNonIndexed();
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k), t = (y + h / 2) / h, nz = fbm(x / 40 + i * 3, z / 40 + y / 60, 3);
        const s = 1 + (nz - 0.5) * 0.7 * (1 - t * 0.3);
        p.setXYZ(k, x * s, y + (nz - 0.5) * 30 * (1 - t), z * s);
      }
      g.computeVertexNormals();
      const col = new Float32Array(p.count * 3), c = new THREE.Color();
      for (let k = 0; k < p.count; k++) {
        const t = (p.getY(k) + h / 2) / h;
        c.set("#6b6058").lerp(new THREE.Color("#4a4440"), hash01(k, 7) * 0.4).lerp(new THREE.Color("#f1f5fa"), THREE.MathUtils.smoothstep(t + hash01(k, 8) * 0.08, 0.55, 0.7));
        col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      g.deleteAttribute("uv");
      g.translate(Math.sin(a) * r, h / 2 - 140, -60 - Math.cos(a) * r);
      list.push(g);
    }
    const merged = mergeGeometries(list, false)!; list.forEach((g) => g.dispose());
    return merged;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo}><meshStandardMaterial vertexColors color={tint} roughness={0.95} flatShading fog={false} /></mesh>;
}

/** The sea of mist below the valley mouth, drifting slowly. */
export function MistSea({ tint = "#ffffff" }: { tint?: string }) {
  const m = usePeaksMats();
  const t1 = useMemo(() => { const t = m.tex.cloud.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.needsUpdate = true; return t; }, [m]);
  const t2 = useMemo(() => { const t = m.tex.cloud.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); t.needsUpdate = true; return t; }, [m]);
  useEffect(() => () => { t1.dispose(); t2.dispose(); }, [t1, t2]);
  useFrame((_, d) => { t1.offset.x += d * 0.004; t2.offset.y += d * 0.003; t2.offset.x -= d * 0.002; });
  return (
    <group>
      <mesh position={[0, -56, 600]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2600, 1000]} /><meshBasicMaterial color={tint} map={t1} transparent opacity={0.95} depthWrite={false} /></mesh>
      <mesh position={[0, -40, 600]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2600, 1000]} /><meshBasicMaterial color={tint} map={t2} transparent opacity={0.7} depthWrite={false} /></mesh>
      <mesh position={[0, -70, 600]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2600, 1000]} /><meshBasicMaterial color={tint} transparent opacity={0.55} depthWrite={false} /></mesh>
    </group>
  );
}

/** Gentle snowfall round the player's part of the mountain. */
export function Snowfall({ count = 1400, colour = "#ffffff" }: { count?: number; colour?: string }) {
  const m = usePeaksMats();
  const { geo, speed } = useMemo(() => {
    const pos = new Float32Array(count * 3), speed = new Float32Array(count);
    for (let i = 0; i < count; i++) { pos[i * 3] = (hash01(i, 61) - 0.5) * 220; pos[i * 3 + 1] = hash01(i, 62) * 90; pos[i * 3 + 2] = -60 + (hash01(i, 63) - 0.5) * 360; speed[i] = 1 + hash01(i, 64) * 1.6; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo, speed };
  }, [count]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }, delta) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array, dt = Math.min(delta, 0.05);
    for (let i = 0; i < count; i++) { p[i * 3 + 1] -= speed[i] * dt; p[i * 3] += Math.sin(clock.elapsedTime * 0.7 + i) * dt * 0.4; if (p[i * 3 + 1] < -2) p[i * 3 + 1] = 90; }
    a.needsUpdate = true;
  });
  return <points geometry={geo} frustumCulled={false}><pointsMaterial map={m.tex.dot} color={colour} size={0.5} sizeAttenuation transparent opacity={0.8} depthWrite={false} /></points>;
}

/** Birds circling over the valley, flapping. */
export function Birds({ count = 9 }: { count?: number }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const birds = useMemo(() => Array.from({ length: count }, (_, i) => ({ r: 30 + hash01(i, 71) * 60, y: 52 + hash01(i, 72) * 40, cx: (hash01(i, 73) - 0.5) * 80, cz: 40 + (hash01(i, 74) - 0.3) * 120, s: (0.12 + hash01(i, 75) * 0.1) * (i % 3 ? 1 : -1), p: hash01(i, 76) * 6.28 })), [count]);
  useFrame(({ clock }) => refs.current.forEach((g, i) => {
    if (!g) return; const b = birds[i], a = clock.elapsedTime * b.s + b.p;
    g.position.set(b.cx + Math.sin(a) * b.r, b.y + Math.sin(clock.elapsedTime * 0.6 + i) * 3, b.cz + Math.cos(a) * b.r);
    g.rotation.y = a + (b.s > 0 ? Math.PI / 2 : -Math.PI / 2);
    const flap = Math.sin(clock.elapsedTime * 7 + i * 1.3) * 0.6;
    (g.children[0] as THREE.Object3D).rotation.z = flap; (g.children[1] as THREE.Object3D).rotation.z = -flap;
  }));
  return <>{birds.map((_, i) => (
    <group key={i} ref={(g) => { refs.current[i] = g; }} scale={1.6}>
      <mesh position={[0.5, 0, 0]}><boxGeometry args={[1, 0.05, 0.35]} /><meshStandardMaterial color="#1f2430" /></mesh>
      <mesh position={[-0.5, 0, 0]}><boxGeometry args={[1, 0.05, 0.35]} /><meshStandardMaterial color="#1f2430" /></mesh>
    </group>
  ))}</>;
}

/** A flat strip along a path of points (rivers, falls). UV v runs along the strip in metres ÷ 10. */
export function ribbon(points: V3[], width: number, lift = 0.05) {
  const pos: number[] = [], uv: number[] = [];
  let dist = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz) || 1, nx = -dz / len * width / 2, nz = dx / len * width / 2;
    const seg = Math.hypot(dx, b[1] - a[1], dz);
    const q = [[a[0] - nx, a[1] + lift, a[2] - nz, 0, dist], [a[0] + nx, a[1] + lift, a[2] + nz, 1, dist], [b[0] + nx, b[1] + lift, b[2] + nz, 1, dist + seg], [b[0] - nx, b[1] + lift, b[2] - nz, 0, dist + seg]];
    [0, 1, 2, 0, 2, 3].forEach((k) => { pos.push(q[k][0], q[k][1], q[k][2]); uv.push(q[k][3], q[k][4] / 10); });
    dist += seg;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** White spray puffs rising at the foot of a waterfall. */
export function Spray({ at, count = 36, spread = 4, size = 2.2, colour = "#ffffff", rise = 3.2 }: { at: V3; count?: number; spread?: number; size?: number; colour?: string; rise?: number }) {
  const m = usePeaksMats();
  const geo = useMemo(() => { const p = new Float32Array(count * 3); for (let i = 0; i < count; i++) { p[i * 3] = (hash01(i, 81) - 0.5) * spread * 2; p[i * 3 + 1] = hash01(i, 82) * rise; p[i * 3 + 2] = (hash01(i, 83) - 0.5) * spread; } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); return g; }, [count, spread, rise]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, delta) => { const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array; for (let i = 0; i < count; i++) { p[i * 3 + 1] += delta * (0.8 + hash01(i, 84)); if (p[i * 3 + 1] > rise) p[i * 3 + 1] = 0; } a.needsUpdate = true; });
  return <points geometry={geo} position={at}><pointsMaterial map={m.tex.dot} color={colour} size={size} transparent opacity={0.55} depthWrite={false} /></points>;
}

export { PP };
