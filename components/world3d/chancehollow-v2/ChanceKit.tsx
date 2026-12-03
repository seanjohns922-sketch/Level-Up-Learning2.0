"use client";
// the building kit for a from-scratch, fully 3D Chance Hollow.
// Canvas-painted materials, a geometry baker (one draw call per material), the twilight
// sky, fireflies, chimney smoke, floating glowing dice and the Fog of Forgetfulness.
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";

export type V3 = [number, number, number];

export const CH = {
  rose: "#fb7185",
  gold: "#fbbf24",
  magenta: "#e255f5",
  violet: "#a855f7",
  cyan: "#34e1f0",
  mint: "#7ff5cf",
  warm: "#ffc46b",
  plum: "#17111b",
  plumMid: "#3b1628",
  fog: "#8b5cf6",
  stone: "#8c93a6",
  grass: "#3c6b4a",
} as const;

/* ───────────── Painted textures (cached: shared by every mesh that uses them) ───────────── */

const TEX = new Map<string, THREE.Texture>();
function cached(name: string, make: () => THREE.Texture) {
  const hit = TEX.get(name);
  if (hit) return hit;
  const t = make();
  TEX.set(name, t);
  return t;
}
const rep = { repeat: [1, 1] as [number, number], anisotropy: 8 };

/** Blue-grey fieldstone with purple and teal glints (from the Chance Hollow floor art). */
export const stoneTexture = () => cached("stone", () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = "#3b3f4d"; g.fillRect(0, 0, w, h);
  const rows = 8;
  for (let r = 0; r < rows; r++) {
    const rh = h / rows;
    let x = -hash01(r, 2) * 60;
    let k = 0;
    while (x < w) {
      const bw = 50 + hash01(r * 37 + k, 3) * 70;
      const tint = hash01(r * 37 + k, 4);
      const v = 120 + Math.floor(hash01(r * 37 + k, 5) * 40);
      g.fillStyle = tint > 0.85 ? `rgb(${v - 10},${v - 22},${v + 20})` : tint > 0.72 ? `rgb(${v - 28},${v + 2},${v + 6})` : `rgb(${v - 8},${v - 2},${v + 12})`;
      g.beginPath(); g.roundRect(x + 3, r * rh + 3, bw - 6, rh - 6, 7); g.fill();
      // Soft top light and a darker lower lip on each stone.
      g.fillStyle = "rgba(255,255,255,0.07)"; g.fillRect(x + 6, r * rh + 5, bw - 12, 5);
      g.fillStyle = "rgba(0,0,0,0.16)"; g.fillRect(x + 5, r * rh + rh - 11, bw - 10, 5);
      x += bw; k++;
    }
  }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${hash01(i, 9) > 0.5 ? "255,255,255" : "0,0,0"},0.06)`; g.fillRect(hash01(i, 7) * w, hash01(i, 8) * h, 2, 2); }
  // Moss creeping in from the bottom.
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${70 + hash01(i, 11) * 40},${120 + hash01(i, 12) * 50},70,0.35)`; g.beginPath(); g.ellipse(hash01(i, 13) * w, h - Math.pow(hash01(i, 14), 2) * 120, 8 + hash01(i, 15) * 18, 4 + hash01(i, 16) * 8, 0, 0, Math.PI * 2); g.fill(); }
}, rep));

/** Warm lime plaster with smudges. */
export const plasterTexture = () => cached("plaster", () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = "#e6d8bb"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${150 + hash01(i, 2) * 60},${130 + hash01(i, 3) * 50},${100 + hash01(i, 4) * 40},0.12)`; g.beginPath(); g.ellipse(hash01(i, 5) * w, hash01(i, 6) * h, 6 + hash01(i, 7) * 24, 4 + hash01(i, 8) * 14, hash01(i, 9) * 3, 0, Math.PI * 2); g.fill(); }
  for (let i = 0; i < 1400; i++) { g.fillStyle = "rgba(90,70,50,0.08)"; g.fillRect(hash01(i, 10) * w, hash01(i, 11) * h, 1.5, 1.5); }
}, rep));

/** Oiled timber planks. */
export const woodTexture = () => cached("wood", () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = "#6a4528"; g.fillRect(0, 0, w, h);
  for (let p = 0; p < 8; p++) {
    const y = (p / 8) * h;
    g.fillStyle = `rgb(${96 + hash01(p, 2) * 30},${62 + hash01(p, 3) * 18},${36 + hash01(p, 4) * 12})`; g.fillRect(0, y + 1, w, h / 8 - 2);
    g.strokeStyle = "rgba(40,22,10,0.35)"; g.lineWidth = 1;
    for (let k = 0; k < 6; k++) { g.beginPath(); const yy = y + 4 + hash01(p * 9 + k, 5) * (h / 8 - 8); g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + 3, w * 0.6, yy - 3, w, yy + 1); g.stroke(); }
    g.fillStyle = "rgba(30,16,6,0.6)"; g.fillRect(0, y, w, 1.5);
  }
}, rep));

/** Slate shingles with moss (the mossy roofs of the hollow). */
export const roofTexture = () => cached("roof", () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = "#3c4048"; g.fillRect(0, 0, w, h);
  const rows = 10, rh = h / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < 9; c++) {
    const x = c * 30 + (r % 2) * 15 - 15, v = 135 + hash01(r * 11 + c, 2) * 50;
    g.fillStyle = `rgb(${v - 12},${v - 4},${v + 10})`;
    g.beginPath(); g.roundRect(x + 1.5, r * rh + 1, 27, rh + 4, [0, 0, 8, 8]); g.fill();
    g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(x + 1.5, r * rh + rh + 2, 27, 3);
  }
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${80 + hash01(i, 3) * 50},${130 + hash01(i, 4) * 60},${60 + hash01(i, 5) * 30},0.55)`; g.beginPath(); g.ellipse(hash01(i, 6) * w, hash01(i, 7) * h, 5 + hash01(i, 8) * 16, 3 + hash01(i, 9) * 8, 0, 0, Math.PI * 2); g.fill(); }
}, rep));

/** Rounded cobbles for the lanes. */
export const cobbleTexture = () => cached("cobble", () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = "#2b2c33"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) {
    const x = hash01(i, 2) * w, y = hash01(i, 3) * h, r = 7 + hash01(i, 4) * 7, v = 110 + hash01(i, 5) * 50;
    const tint = hash01(i, 6);
    g.fillStyle = tint > 0.85 ? `rgb(${v + 6},${v - 14},${v + 10})` : tint > 0.6 ? `rgb(${v + 14},${v + 2},${v - 14})` : `rgb(${v},${v - 4},${v - 2})`;
    g.beginPath(); g.ellipse(x, y, r, r * (0.7 + hash01(i, 7) * 0.3), hash01(i, 8) * 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,255,255,0.08)"; g.beginPath(); g.ellipse(x - r * 0.25, y - r * 0.3, r * 0.5, r * 0.3, 0, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 60; i++) { g.fillStyle = "rgba(80,140,80,0.25)"; g.fillRect(hash01(i, 9) * w, hash01(i, 10) * h, 6, 2); }
}, rep));

/** Big square flagstones for footpaths and plazas. */
export const flagTexture = () => cached("flag", () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = "#30323b"; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const v = 104 + hash01(r * 4 + c, 2) * 34;
    g.fillStyle = `rgb(${v - 4},${v},${v + 10})`; g.fillRect(c * 64 + 2, r * 64 + 2, 60, 60);
    g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(c * 64 + 2, r * 64 + 52, 60, 10);
  }
  for (let i = 0; i < 800; i++) { g.fillStyle = "rgba(0,0,0,0.07)"; g.fillRect(hash01(i, 5) * w, hash01(i, 6) * h, 2, 2); }
}, rep));

/** Twilight grass with blades and clover. */
export const grassTexture = () => cached("grass", () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = "#2f5a40"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${30 + hash01(i, 2) * 40},${80 + hash01(i, 3) * 50},${60 + hash01(i, 4) * 40},0.35)`; g.beginPath(); g.ellipse(hash01(i, 5) * w, hash01(i, 6) * h, 30 + hash01(i, 7) * 60, 20 + hash01(i, 8) * 40, 0, 0, Math.PI * 2); g.fill(); }
  g.lineWidth = 1.6;
  for (let i = 0; i < 5000; i++) {
    const x = hash01(i, 9) * w, y = hash01(i, 10) * h, l = 4 + hash01(i, 11) * 7, v = hash01(i, 12);
    g.strokeStyle = v > 0.8 ? "#6fb07a" : v > 0.45 ? "#4a8a5c" : "#264a35";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (hash01(i, 13) - 0.5) * 4, y - l); g.stroke();
  }
}, { repeat: [1, 1], anisotropy: 8 }));

/** Bark with vertical furrows. */
export const barkTexture = () => cached("bark", () => canvasTexture(128, 256, (g, w, h) => {
  g.fillStyle = "#6a4b3c"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(${20 + hash01(i, 2) * 30},${12 + hash01(i, 3) * 20},10,0.6)`; g.lineWidth = 2 + hash01(i, 4) * 4; g.beginPath(); const x = hash01(i, 5) * w; g.moveTo(x, 0); g.bezierCurveTo(x + 8, h * 0.3, x - 8, h * 0.7, x + 3, h); g.stroke(); }
  for (let i = 0; i < 30; i++) { g.fillStyle = "rgba(90,140,90,0.25)"; g.fillRect(hash01(i, 6) * w, hash01(i, 7) * h, 6, 10); }
}, rep));

/** Rune and dice glyphs for glowing path tiles (Level 4 up). */
export const runeTexture = () => cached("rune", () => canvasTexture(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.strokeStyle = "#ffffff"; g.lineWidth = 6; g.shadowColor = "#ffffff"; g.shadowBlur = 10;
  g.beginPath(); g.arc(w / 2, h / 2, 96, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h / 2, 80, 0, Math.PI * 2); g.stroke();
  // A die face (five) in the middle, and four spinner ticks.
  g.strokeRect(w / 2 - 36, h / 2 - 36, 72, 72);
  g.fillStyle = "#fff";
  [[-18, -18], [18, -18], [0, 0], [-18, 18], [18, 18]].forEach(([x, y]) => { g.beginPath(); g.arc(w / 2 + x, h / 2 + y, 6, 0, Math.PI * 2); g.fill(); });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 84, h / 2 + Math.sin(a) * 84); g.lineTo(w / 2 + Math.cos(a) * 94, h / 2 + Math.sin(a) * 94); g.stroke(); }
}, { anisotropy: 8 }));

/** Soft round glow, for lamp light pools on the ground. */
export const poolTexture = () => cached("pool", () => canvasTexture(128, 128, (g, w, h) => {
  const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, "rgba(255,255,255,0.9)"); r.addColorStop(0.4, "rgba(255,255,255,0.35)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, w, h);
}));

/** A word painted on a sign or the ground (Likely, Unlikely, Certain...). */
const WORDS = new Map<string, THREE.CanvasTexture>();
export function wordTexture(text: string, colour = "#f5d0fe", glow = "#d946ef") {
  const k = `${text}|${colour}|${glow}`;
  const hit = WORDS.get(k);
  if (hit) return hit;
  const t = canvasTexture(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = "900 72px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = glow; g.shadowBlur = 22; g.fillStyle = colour; g.fillText(text, w / 2, h / 2 + 4);
    g.shadowBlur = 0; g.fillText(text, w / 2, h / 2 + 4);
  }, { anisotropy: 8 });
  WORDS.set(k, t);
  return t;
}

/* ───────────── The baker: build in code, draw in a handful of calls ───────────── */

export type MatKey = "stone" | "darkStone" | "plaster" | "timber" | "roof" | "cobble" | "flag" | "bark" | "leaf" | "glow" | "glass" | "metal" | "cloth" | "gold" | "moss" | "white";
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
export function trs(p: V3, r: V3 = [0, 0, 0], s: V3 = [1, 1, 1]) {
  return new THREE.Matrix4().compose(tmpV.set(...p), tmpQ.setFromEuler(tmpE.set(r[0], r[1], r[2])), tmpS.set(...s));
}
type Opt = { r?: V3; c?: THREE.ColorRepresentation; tile?: number; s?: V3 };

export class Baker {
  private buckets = new Map<MatKey, THREE.BufferGeometry[]>();
  frame = new THREE.Matrix4();
  private colour = new THREE.Color();

  /** Runs `fn` with an extra transform pushed on the frame. */
  at(p: V3, ry: number, fn: () => void, s = 1) {
    const saved = this.frame.clone();
    this.frame.multiply(trs(p, [0, ry, 0], [s, s, s]));
    fn();
    this.frame.copy(saved);
  }

  add(key: MatKey, src: THREE.BufferGeometry, local: THREE.Matrix4, colour: THREE.ColorRepresentation = "#ffffff") {
    const geo = src.index ? src.toNonIndexed() : src;
    if (geo !== src) src.dispose();
    for (const name of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(name)) geo.deleteAttribute(name);
    const n = geo.attributes.position.count;
    if (!geo.attributes.uv) geo.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.clearGroups();
    geo.applyMatrix4(tmpM.multiplyMatrices(this.frame, local));
    // Foliage is faceted: per-face normals baked in (shader flat-shading turns tiny faces into NaN glare).
    if (key === "leaf") geo.computeVertexNormals();
    this.colour.set(colour);
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = this.colour.r; c[i * 3 + 1] = this.colour.g; c[i * 3 + 2] = this.colour.b; }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
    if (!this.buckets.has(key)) this.buckets.set(key, []);
    this.buckets.get(key)!.push(geo);
  }

  /** A box whose texture tiles at `tile` metres on every face. */
  box(key: MatKey, size: V3, p: V3, o: Opt = {}) {
    const [w, h, d] = size, t = o.tile ?? 2;
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * (dims[f][0] / t), uv.getY(i) * (dims[f][1] / t)); }
    this.add(key, g, trs(p, o.r, o.s), o.c);
  }
  cyl(key: MatKey, rt: number, rb: number, h: number, seg: number, p: V3, o: Opt = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    const t = o.tile ?? 2, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ((Math.PI * 2 * Math.max(rt, rb)) / t), uv.getY(i) * (h / t));
    this.add(key, g, trs(p, o.r, o.s), o.c);
  }
  cone(key: MatKey, r: number, h: number, seg: number, p: V3, o: Opt = {}) { this.cyl(key, 0, r, h, seg, p, o); }
  blob(key: MatKey, r: number, p: V3, o: Opt & { detail?: number } = {}) { this.add(key, new THREE.IcosahedronGeometry(r, o.detail ?? 1), trs(p, o.r, o.s), o.c); }
  sphere(key: MatKey, r: number, p: V3, o: Opt = {}) { this.add(key, new THREE.SphereGeometry(r, 10, 8), trs(p, o.r, o.s), o.c); }
  plane(key: MatKey, w: number, h: number, p: V3, o: Opt = {}) { this.add(key, new THREE.PlaneGeometry(w, h), trs(p, o.r, o.s), o.c); }
  torus(key: MatKey, r: number, tube: number, p: V3, o: Opt & { arc?: number; seg?: number } = {}) { this.add(key, new THREE.TorusGeometry(r, tube, 6, o.seg ?? 24, o.arc ?? Math.PI * 2), trs(p, o.r, o.s), o.c); }
  /** A triangular prism along x: a gable end or a roof ridge. */
  gable(key: MatKey, base: number, height: number, length: number, p: V3, o: Opt = {}) {
    const s = new THREE.Shape(); s.moveTo(-base / 2, 0); s.lineTo(base / 2, 0); s.lineTo(0, height); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
    g.translate(0, 0, -length / 2).rotateY(Math.PI / 2);
    const t = o.tile ?? 2, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / t, uv.getY(i) / t);
    this.add(key, g, trs(p, o.r, o.s), o.c);
  }
  /** A pitched roof over a w × d footprint, ridge along x. */
  roof(w: number, d: number, y: number, pitch: number, colour: THREE.ColorRepresentation, wall: MatKey, wallColour: THREE.ColorRepresentation, over = 0.5) {
    const rise = Math.tan(pitch) * (d / 2), slope = (d / 2 + over) / Math.cos(pitch);
    const cy = y + (rise - over * Math.tan(pitch)) / 2 + 0.14 / Math.cos(pitch);
    [-1, 1].forEach((s) => this.box("roof", [w + over * 2, 0.28, slope], [0, cy, s * (d / 2 + over) / 2], { r: [s * pitch, 0, 0], c: colour, tile: 2.4 }));
    this.gable(wall, d, rise, w - 0.05, [0, y, 0], { c: wallColour, tile: 2.5 });
    this.box("timber", [w + over * 2 + 0.1, 0.32, 0.4], [0, y + rise + 0.12, 0], { c: "#3a2516" });
    return rise;
  }

  build() {
    const out = new Map<MatKey, THREE.BufferGeometry>();
    this.buckets.forEach((list, key) => {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) return;
      // Degenerate pieces can produce NaN normals, which bloom smears into a white blob: repair them.
      (["position", "normal", "uv"] as const).forEach((name) => {
        const arr = merged.attributes[name].array as Float32Array;
        for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) arr[i] = name === "normal" && i % 3 === 1 ? 1 : 0;
      });
      merged.computeBoundingSphere();
      out.set(key, merged);
    });
    this.buckets.clear();
    return out;
  }
}

/** The shared materials, all using vertex colours so one material covers many tints. */
export function useChanceMaterials() {
  const mats = useMemo(() => {
    const stone = stoneTexture(), plaster = plasterTexture(), wood = woodTexture(), roof = roofTexture(), cobble = cobbleTexture(), flag = flagTexture(), bark = barkTexture();
    const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, ...p });
    const m: Record<MatKey, THREE.Material> = {
      stone: std({ map: stone, bumpMap: stone, bumpScale: 1.4 }),
      darkStone: std({ map: stone, bumpMap: stone, bumpScale: 1.4, color: "#7d7f99" }),
      plaster: std({ map: plaster, bumpMap: plaster, bumpScale: 0.6 }),
      timber: std({ map: wood, roughness: 0.8 }),
      roof: std({ map: roof, bumpMap: roof, bumpScale: 1.6, roughness: 0.75 }),
      cobble: std({ map: cobble, bumpMap: cobble, bumpScale: 2.2, roughness: 0.7 }),
      flag: std({ map: flag, bumpMap: flag, bumpScale: 1.2 }),
      bark: std({ map: bark, bumpMap: bark, bumpScale: 1.5 }),
      leaf: std({ roughness: 0.8 }),
      moss: std({ roughness: 1 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      glass: std({ color: "#ffffff", roughness: 0.15, metalness: 0.6 }),
      metal: std({ roughness: 0.4, metalness: 0.75 }),
      cloth: std({ roughness: 0.95, side: THREE.DoubleSide }),
      gold: std({ roughness: 0.28, metalness: 0.95, emissive: "#3a2400", emissiveIntensity: 0.6 }),
      white: std({ roughness: 0.5 }),
    };
    return m;
  }, []);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return mats;
}

/** Draws a baked map with the shared materials. */
export function Baked({ geos, mats, skip = [] }: { geos: Map<MatKey, THREE.BufferGeometry>; mats: Record<MatKey, THREE.Material>; skip?: string[] }) {
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  return <>{[...geos.entries()].map(([k, g]) => (skip.includes(`b:${k}`) ? null : <mesh key={k} geometry={g} material={mats[k]} />))}</>;
}

/* ───────────── Sky: twilight hollow, stars, a crescent moon and (Level 6) aurora ───────────── */

const SKY_VERTEX = `varying vec3 vDir;void main(){vDir=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;}`;
const SKY_FRAGMENT = `uniform float uTime;uniform float uFog;uniform float uAurora;uniform vec3 uTop;uniform vec3 uHorizon;uniform vec3 uBottom;uniform vec3 uFogTint;uniform vec3 uMoon;varying vec3 vDir;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){
 float y=vDir.y;
 vec3 c=mix(uHorizon,uTop,smoothstep(-.02,.6,y));
 c=mix(uBottom,c,smoothstep(-.15,.02,y));
 float s=hash(floor(vDir*380.));
 c+=vec3(step(.9965,s)*smoothstep(.08,.4,y))*(.5+.5*sin(uTime*1.7+s*90.))*(1.-uFog*.6);
 // Crescent moon with a soft halo.
 float dm=distance(vDir,uMoon);
 float disc=smoothstep(.052,.046,dm)*(1.-smoothstep(.05,.044,distance(vDir,uMoon+vec3(.022,.014,0.))));
 c+=vec3(1.,.96,.85)*disc*1.6+vec3(.55,.8,.85)*smoothstep(.34,0.,dm)*.22;
 // Aurora ribbons (Level 6).
 float az=atan(vDir.x,vDir.z);
 float band=sin(az*2.2+uTime*.05+sin(az*5.+uTime*.08)*.8);
 float curtain=smoothstep(.2,1.,band)*smoothstep(.1,.3,y)*(1.-smoothstep(.36,.7,y));
 float rays=.55+.45*sin(az*64.+uTime*.3+y*9.);
 c+=mix(vec3(.15,.95,.85),vec3(.85,.3,1.),smoothstep(.15,.5,y))*curtain*rays*uAurora*(1.-uFog*.6)*.75;
 // Wisps of cloud low on the horizon.
 float cl=smoothstep(.55,.9,sin(az*7.+y*30.+uTime*.02)*.5+.5)*smoothstep(.02,.1,y)*(1.-smoothstep(.12,.22,y));
 c=mix(c,uHorizon*1.25,cl*.35);
 c=mix(c,uFogTint,uFog*.6*smoothstep(-.1,.6,1.-y));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

export function ChanceSky({ fog = 0, aurora = 0, top = "#0a1f2e", horizon = "#2f7f7a" }: { fog?: number; aurora?: number; top?: string; horizon?: string }) {
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uFog: { value: fog }, uAurora: { value: aurora },
    uTop: { value: new THREE.Color(top) }, uHorizon: { value: new THREE.Color(horizon) }, uBottom: { value: new THREE.Color("#07141a") },
    uFogTint: { value: new THREE.Color("#4b2a86") }, uMoon: { value: new THREE.Vector3(0.35, 0.42, -0.84).normalize() },
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, delta) => {
    uniforms.uTime.value += delta;
    uniforms.uFog.value = THREE.MathUtils.damp(uniforms.uFog.value, fog, 2, delta);
    uniforms.uAurora.value = aurora;
    uniforms.uTop.value.set(top); uniforms.uHorizon.value.set(horizon);
  });
  return <mesh scale={900} renderOrder={-10}><sphereGeometry args={[1, 48, 24]} /><shaderMaterial uniforms={uniforms} vertexShader={SKY_VERTEX} fragmentShader={SKY_FRAGMENT} side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>;
}

/** Moonlight and lantern light, with the distance haze turning Fog-purple while the hollow is lost. */
export function HollowLights({ cleared, near = 60, far = 420, haze = "#1d4a4a" }: { cleared: number; near?: number; far?: number; haze?: string }) {
  const fogColour = useMemo(() => new THREE.Color(), []);
  const shown = useRef(cleared);
  useFrame(({ scene }, delta) => {
    shown.current = THREE.MathUtils.damp(shown.current, cleared, 2, delta);
    fogColour.set("#332056").lerp(new THREE.Color(haze), shown.current);
    if (scene.fog instanceof THREE.Fog) { scene.fog.color.copy(fogColour); scene.fog.near = near; scene.fog.far = far * (0.8 + shown.current * 0.3); }
  });
  return (
    <>
      <fog attach="fog" args={[haze, near, far]} />
      <hemisphereLight args={["#a8ecdd", "#3a2a50", 1.4]} />
      <ambientLight intensity={0.25} color="#c9b8ff" />
      <directionalLight position={[60, 90, -80]} intensity={1.3} color="#d6e8ff" />
      <directionalLight position={[-40, 50, 70]} intensity={0.6} color="#9fd8ff" />
      <directionalLight position={[-50, 30, 60]} intensity={0.45} color="#ffb27a" />
    </>
  );
}

/* ───────────── Fireflies and magic motes (one draw call, animated on the GPU) ───────────── */

const FLY_VERTEX = `attribute float aPhase;attribute vec3 color;uniform float uTime;uniform float uSize;varying vec3 vColor;varying float vA;
void main(){vec3 p=position;p.x+=sin(uTime*.5+aPhase*6.)*1.6;p.y+=sin(uTime*.8+aPhase*11.)*.7;p.z+=cos(uTime*.45+aPhase*7.)*1.6;
vec4 mv=modelViewMatrix*vec4(p,1.);vA=.35+.65*max(0.,sin(uTime*2.2+aPhase*20.));gl_PointSize=mv.z<-.5?min(40.,uSize*(260./-mv.z)*(.6+.4*vA)):0.;gl_Position=projectionMatrix*mv;vColor=color;}`;
const FLY_FRAGMENT = `varying vec3 vColor;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d);a=a*a;gl_FragColor=vec4(vColor*(1.4+2.*smoothstep(.18,0.,d)),a*vA);}`;

export function Fireflies({ count, box, seed = 1, size = 1.2, colours = ["#ffe58a", "#9bffd9", "#ff9ad5"] }: { count: number; box: [number, number, number, number, number, number]; seed?: number; size?: number; colours?: string[] }) {
  const geo = useMemo(() => {
    const [x0, x1, y0, y1, z0, z1] = box;
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), ph = new Float32Array(count);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      pos[i * 3] = x0 + hash01(i, seed * 3.1) * (x1 - x0); pos[i * 3 + 1] = y0 + Math.pow(hash01(i, seed * 4.7), 1.5) * (y1 - y0); pos[i * 3 + 2] = z0 + hash01(i, seed * 5.3) * (z1 - z0);
      c.set(colours[Math.floor(hash01(i, seed * 6.1) * colours.length)]); col.set([c.r, c.g, c.b], i * 3); ph[i] = hash01(i, seed * 7.9);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("aPhase", new THREE.BufferAttribute(ph, 1));
    return g;
  }, [count, box, seed, colours]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uSize: { value: size } }), [size]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, d) => { uniforms.uTime.value += d; });
  return <points geometry={geo} frustumCulled={false}><shaderMaterial uniforms={uniforms} vertexShader={FLY_VERTEX} fragmentShader={FLY_FRAGMENT} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>;
}

/* ───────────── Chimney smoke ───────────── */

const SMOKE_VERTEX = `attribute float aSeed;uniform float uTime;varying float vA;
void main(){float t=fract(uTime*.12+aSeed);vec3 p=position;p.y+=t*7.;p.x+=sin(t*3.+aSeed*9.)*.8+t*1.6;p.z+=cos(t*2.+aSeed*5.)*.5;
vec4 mv=modelViewMatrix*vec4(p,1.);vA=smoothstep(0.,.15,t)*(1.-t);gl_PointSize=mv.z<-.5?min(48.,(2.+t*5.)*(260./-mv.z)):0.;gl_Position=projectionMatrix*mv;}`;
const SMOKE_FRAGMENT = `uniform sampler2D uDot;varying float vA;void main(){vec4 d=texture2D(uDot,gl_PointCoord);gl_FragColor=vec4(vec3(.62,.6,.72),d.a*vA*.38);}`;

export function ChimneySmoke({ spots }: { spots: V3[] }) {
  const dot = useMemo(() => softDotTexture(), []);
  const geo = useMemo(() => {
    const per = 7, pos = new Float32Array(spots.length * per * 3), seed = new Float32Array(spots.length * per);
    spots.forEach((s, i) => { for (let k = 0; k < per; k++) { pos.set(s, (i * per + k) * 3); seed[i * per + k] = k / per + hash01(i, 3) * 0.1; } });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    return g;
  }, [spots]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uDot: { value: dot } }), [dot]);
  useEffect(() => () => { geo.dispose(); dot.dispose(); }, [geo, dot]);
  useFrame((_, d) => { uniforms.uTime.value += d; });
  return spots.length ? <points geometry={geo} frustumCulled={false}><shaderMaterial uniforms={uniforms} vertexShader={SMOKE_VERTEX} fragmentShader={SMOKE_FRAGMENT} transparent depthWrite={false} /></points> : null;
}

/* ───────────── Glowing dice: floating in the trees like the painted hollow ───────────── */

/** Pip layout on a face, in thirds. */
export const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
/** Box face order is +x, -x, +y, -y, +z, -z; opposite faces sum to 7. */
const FACE_VALUES = [2, 5, 3, 4, 1, 6];

function dieFace(value: number, body: string, pip: string, glowOnly: boolean) {
  return canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = glowOnly ? "#000" : body; g.fillRect(0, 0, w, h);
    if (!glowOnly) { const r = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 90); r.addColorStop(0, "rgba(255,255,255,0.15)"); r.addColorStop(1, "rgba(0,0,0,0.12)"); g.fillStyle = r; g.fillRect(0, 0, w, h); }
    g.fillStyle = pip;
    PIPS[value].forEach(([a, b]) => { g.beginPath(); g.arc(w / 2 + a * 32, h / 2 + b * 32, 12, 0, Math.PI * 2); g.fill(); });
  });
}

const DIE_MATS = new Map<string, THREE.MeshStandardMaterial[]>();
export function dieMaterials(body = "#fff4e6", pip = "#ff9a3c") {
  const k = `${body}${pip}`;
  const hit = DIE_MATS.get(k);
  if (hit) return hit;
  const mats = FACE_VALUES.map((v) => new THREE.MeshStandardMaterial({ map: dieFace(v, body, pip, false), emissiveMap: dieFace(v, body, pip, true), emissive: "#ffffff", emissiveIntensity: 2.2, roughness: 0.35 }));
  DIE_MATS.set(k, mats);
  return mats;
}

export function FloatingDice({ spots, size = 1.6, body, pip }: { spots: V3[]; size?: number; body?: string; pip?: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const mats = useMemo(() => dieMaterials(body, pip), [body, pip]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }) => {
    const m = ref.current; if (!m) return;
    const t = clock.elapsedTime;
    spots.forEach((p, i) => {
      dummy.position.set(p[0], p[1] + Math.sin(t * 0.7 + i * 1.7) * 0.6, p[2]);
      dummy.rotation.set(t * 0.21 + i, t * 0.33 + i * 2, t * 0.17 + i * 0.5);
      dummy.scale.setScalar(size * (0.7 + hash01(i, 5) * 0.6));
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mats, spots.length]} frustumCulled={false} />;
}

/* ───────────── Fog of Forgetfulness ───────────── */

/** A drifting bank of Fog, built as point sprites. `density` 0 hides it. */
export function FogPuffs({ centre, size, density, count = 120, height = 14, seed = 1, puff = 26, colours = ["#7c3aed", "#a78bfa"] }: { centre: V3; size: [number, number]; density: number; count?: number; height?: number; seed?: number; puff?: number; colours?: [string, string] }) {
  const dot = useMemo(() => softDotTexture(), []);
  const geos = useMemo(() => colours.map((_, c) => {
    const n = Math.round(count / 2), pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      const i = k * 2 + c;
      pos[k * 3] = (hash01(i, seed * 1.7) - 0.5) * size[0];
      pos[k * 3 + 1] = 0.5 + Math.pow(hash01(i, seed * 2.3), 1.7) * height;
      pos[k * 3 + 2] = (hash01(i, seed * 3.1) - 0.5) * size[1];
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); return g;
  }), [count, size, height, seed, colours]);
  const group = useRef<THREE.Group>(null);
  const mats = useRef<(THREE.PointsMaterial | null)[]>([]);
  const shown = useRef(density);
  useEffect(() => () => { dot.dispose(); geos.forEach((g) => g.dispose()); }, [dot, geos]);
  useFrame(({ clock }, delta) => {
    shown.current = THREE.MathUtils.damp(shown.current, density, 1.6, delta);
    mats.current.forEach((m) => { if (m) m.opacity = shown.current * 0.42; });
    if (group.current) { group.current.visible = shown.current > 0.01; group.current.position.x = centre[0] + Math.sin(clock.elapsedTime * 0.07 + seed) * 3; }
  });
  return (
    <group ref={group} position={centre}>
      {geos.map((g, k) => <points key={k} geometry={g}><pointsMaterial ref={(m) => { mats.current[k] = m; }} map={dot} size={puff} sizeAttenuation color={colours[k]} transparent opacity={0} depthWrite={false} /></points>)}
    </group>
  );
}

/* ───────────── Water ───────────── */

export function waterTex(vertical: boolean) {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = vertical ? "#5fd8e0" : "#0f4a55"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < (vertical ? 90 : 140); i++) {
      g.strokeStyle = vertical ? `rgba(255,255,255,${0.25 + hash01(i, 2) * 0.5})` : `rgba(140,250,240,${0.12 + hash01(i, 2) * 0.3})`;
      g.lineWidth = vertical ? 2 + hash01(i, 3) * 4 : 1.5;
      const x = hash01(i, 4) * w, y = hash01(i, 5) * h, l = vertical ? 30 + hash01(i, 6) * 80 : 10 + hash01(i, 6) * 30;
      g.beginPath();
      if (vertical) { g.moveTo(x, y); g.lineTo(x + (hash01(i, 7) - 0.5) * 4, y + l); } else { g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); }
      g.stroke();
    }
  }, { repeat: [1, 1], anisotropy: 4 });
}

/** A water surface (flowing along x) or a falling sheet (vertical). */
export function Water({ at, size, vertical = false, rotationY = 0, speed = 0.06, glow = 0.55, opacity = 0.9 }: { at: V3; size: [number, number]; vertical?: boolean; rotationY?: number; speed?: number; glow?: number; opacity?: number }) {
  const tex = useMemo(() => { const t = waterTex(vertical); t.repeat.set(size[0] / (vertical ? 6 : 14), size[1] / (vertical ? 10 : 14)); return t; }, [vertical, size]);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame((_, d) => { if (vertical) tex.offset.y += d * speed * 6; else tex.offset.x += d * speed; });
  return (
    <mesh position={at} rotation={vertical ? [0, rotationY, 0] : [-Math.PI / 2, 0, rotationY]}>
      <planeGeometry args={size} />
      <meshStandardMaterial map={tex} emissiveMap={tex} emissive={vertical ? "#bff8ff" : "#2fc6c9"} emissiveIntensity={glow} roughness={0.08} metalness={0.35} transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={!vertical} />
    </mesh>
  );
}
