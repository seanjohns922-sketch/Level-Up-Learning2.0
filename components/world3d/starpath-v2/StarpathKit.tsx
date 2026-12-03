"use client";
// A from-scratch, fully 3D Starpath. Sky islands over a sea of clouds,
// joined by glass bridges with rose-gold rails; rose-stone observatories with glass domes,
// crystals, lanterns and constellations. Inspired by the Starpath level art, built in code.
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";

export type V3 = [number, number, number];
export const SP = {
  night: "#0b1030",
  navy: "#161c4e",
  lilac: "#c4b5fd",
  violet: "#8b5cf6",
  ice: "#a7e9ff",
  pink: "#f4b8df",
  gold: "#ffd98a",
  rose: "#e3a283",
  fog: "#7c4dff",
} as const;

/* ───────────── Baking: everything static goes into one mesh per material ───────────── */

export class Baker {
  private parts = new Map<string, THREE.BufferGeometry[]>();
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private static q = new THREE.Quaternion();
  private static e = new THREE.Euler();
  /** Local transform (yaw, then pitch, then roll) for the next adds. */
  push(p: V3, ry = 0, s = 1, rx = 0) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), Baker.q.setFromEuler(Baker.e.set(rx, ry, 0, "YXZ")), new THREE.Vector3(s, s, s));
    this.stack.push(this.top().clone().multiply(m));
  }
  pop() { if (this.stack.length > 1) this.stack.pop(); }
  private top() { return this.stack[this.stack.length - 1]; }
  add(key: string, geo: THREE.BufferGeometry, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) {
    const sc = typeof s === "number" ? [s, s, s] : s;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), Baker.q.setFromEuler(Baker.e.set(r[0], r[1], r[2], "YXZ")), new THREE.Vector3(sc[0], sc[1], sc[2]));
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    g.applyMatrix4(this.top().clone().multiply(m));
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key)!.push(g);
  }
  /** Merges each bucket. Keys in `planar` get world-space XZ texture coordinates (metres per tile). */
  build(planar: Record<string, number> = {}) {
    const out = new Map<string, THREE.BufferGeometry>();
    this.parts.forEach((list, key) => {
      if (planar[key]) list.forEach((g) => { const p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / planar[key], p.getZ(i) / planar[key]); });
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) out.set(key, merged);
    });
    this.parts.clear();
    return out;
  }
}

export function Baked({ geos, mats }: { geos: Map<string, THREE.BufferGeometry>; mats: Record<string, THREE.Material> }) {
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  return <>{[...geos.entries()].map(([key, g]) => (mats[key] ? <mesh key={key} geometry={g} material={mats[key]} renderOrder={key === "dome" || key === "glass" ? 2 : 0} /> : null))}</>;
}

/**
 * Many copies of one moving prop in a handful of draw calls: the prop is baked once (one geometry per
 * material) and drawn as instanced meshes. `place` positions copy k each frame; `tints` gives a colour
 * per copy for any material key that should vary (e.g. sails).
 */
export function InstancedProp({ build, count, place, tints }: { build: (b: Baker) => void; count: number; place: (k: number, o: THREE.Object3D, t: number) => void; tints?: Record<string, string[]> }) {
  const mats = starMaterials();
  const geos = useMemo(() => { const b = new Baker(); build(b); return [...b.build().entries()]; }, [build]);
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => () => geos.forEach(([, g]) => g.dispose()), [geos]);
  useEffect(() => {
    if (!tints) return;
    const c = new THREE.Color();
    geos.forEach(([key], i) => { const m = meshes.current[i], list = tints[key]; if (!m || !list) return; for (let k = 0; k < count; k++) m.setColorAt(k, c.set(list[k % list.length])); if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  }, [geos, tints, count]);
  useFrame(({ clock }) => {
    for (let k = 0; k < count; k++) {
      place(k, dummy, clock.elapsedTime);
      dummy.updateMatrix();
      meshes.current.forEach((m) => m?.setMatrixAt(k, dummy.matrix));
    }
    meshes.current.forEach((m) => { if (m) m.instanceMatrix.needsUpdate = true; });
  });
  return <>{geos.map(([key, g], i) => (mats[key] ? <instancedMesh key={key} ref={(m) => { meshes.current[i] = m; }} args={[g, mats[key], count]} frustumCulled={false} /> : null))}</>;
}

/** Box with texture coordinates scaled per face (one tile = `unit` metres). */
export function tiledBox(w: number, h: number, d: number, unit: [number, number] = [4, 4]) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, (uv.getX(i) * dims[f][0]) / unit[0], (uv.getY(i) * dims[f][1]) / unit[1]); }
  return g;
}
/** Cylinder with tiled texture coordinates around and up. */
export function tiledCylinder(rTop: number, rBottom: number, h: number, seg: number, unit: [number, number], open = false) {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, open);
  const uv = g.attributes.uv as THREE.BufferAttribute, circ = Math.PI * (rTop + rBottom);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * circ) / unit[0], (uv.getY(i) * h) / unit[1]);
  return g;
}

/* ───────────── Painted textures ───────────── */

function paveTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = "#8a83b4"; g.fillRect(0, 0, w, h);
    let y = 0, row = 0;
    while (y < h) {
      const rh = 72 + Math.floor(hash01(row, 2) * 3) * 16;
      let x = -Math.floor(hash01(row, 3) * 90);
      let k = 0;
      while (x < w) {
        const sw = 90 + Math.floor(hash01(row * 50 + k, 4) * 6) * 24;
        const tone = ["#d8d1ee", "#cbc3e5", "#dfd9f2", "#c3bbdd", "#d2cbe9"][Math.floor(hash01(row * 50 + k, 5) * 5)];
        const grad = g.createLinearGradient(x, y, x + sw, y + rh);
        grad.addColorStop(0, tone); grad.addColorStop(1, "#bab1d8");
        g.fillStyle = grad; g.beginPath(); g.roundRect(x + 3, y + 3, sw - 6, rh - 6, 6); g.fill();
        if (hash01(row * 50 + k, 6) > 0.86) { g.fillStyle = "#f6e2a6"; g.save(); g.translate(x + sw / 2, y + rh / 2); g.rotate(Math.PI / 4); g.fillRect(-7, -7, 14, 14); g.restore(); }
        x += sw; k++;
      }
      y += rh; row++;
    }
    for (let i = 0; i < 2600; i++) { g.fillStyle = hash01(i, 7) > 0.5 ? "rgba(255,255,255,0.18)" : "rgba(60,50,110,0.12)"; g.fillRect(hash01(i, 8) * w, hash01(i, 9) * h, 2, 2); }
  }, { repeat: [1, 1], anisotropy: 8 });
}

function rockTextures() {
  const veins: { pts: [number, number][]; c: string }[] = Array.from({ length: 22 }, (_, i) => {
    let x = hash01(i, 11) * 512, y = hash01(i, 12) * 512;
    const pts: [number, number][] = [[x, y]];
    for (let s = 0; s < 5; s++) { x += (hash01(i * 9 + s, 13) - 0.5) * 70; y += 20 + hash01(i * 9 + s, 14) * 40; pts.push([x, y]); }
    return { pts, c: hash01(i, 15) > 0.5 ? "#b9a2ff" : "#86e1ff" };
  });
  const drawVeins = (g: CanvasRenderingContext2D) => veins.forEach((v) => { g.strokeStyle = v.c; g.lineWidth = 2.5; g.shadowColor = v.c; g.shadowBlur = 8; g.beginPath(); v.pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.shadowBlur = 0; });
  const base = canvasTexture(512, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, "#4a4282"); grad.addColorStop(1, "#211c45");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${90 + hash01(i, 16) * 40},${80 + hash01(i, 17) * 30},${150 + hash01(i, 18) * 50},0.35)`; g.fillRect(0, hash01(i, 19) * h, w, 2 + hash01(i, 20) * 8); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(20,14,40,${0.2 + hash01(i, 21) * 0.4})`; g.beginPath(); g.arc(hash01(i, 22) * w, hash01(i, 23) * h, 2 + hash01(i, 24) * 7, 0, Math.PI * 2); g.fill(); }
    drawVeins(g);
  }, { repeat: [1, 1] });
  const glow = canvasTexture(512, 512, (g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); drawVeins(g); }, { repeat: [1, 1] });
  return { base, glow };
}

/** Rose stone with arched windows (4 x 4 per tile; one tile = 9.6 m wide, 12 m tall). */
function wallTextures() {
  const lit = Array.from({ length: 16 }, (_, i) => hash01(i, 31) < 0.6);
  const win = (g: CanvasRenderingContext2D, x: number, y: number, on: boolean, glowOnly: boolean) => {
    const path = () => { g.beginPath(); g.moveTo(x + 36, y + 112); g.lineTo(x + 36, y + 58); g.arc(x + 64, y + 58, 28, Math.PI, 0); g.lineTo(x + 92, y + 112); g.closePath(); };
    if (!glowOnly) { g.fillStyle = "#f2e2cc"; g.save(); g.translate(x + 64, y + 76); g.scale(1.2, 1.12); g.translate(-x - 64, -y - 76); path(); g.fill(); g.restore(); }
    if (on) { const gr = g.createLinearGradient(0, y + 30, 0, y + 112); gr.addColorStop(0, "#ffe7a8"); gr.addColorStop(1, "#ffab5e"); g.fillStyle = gr; } else g.fillStyle = glowOnly ? "#000" : "#2a2d66";
    path(); g.fill();
    if (!glowOnly) {
      g.strokeStyle = "#e9d3b6"; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 64, y + 32); g.lineTo(x + 64, y + 112); g.moveTo(x + 36, y + 76); g.lineTo(x + 92, y + 76); g.stroke();
      g.fillStyle = "#e9d3b6"; g.fillRect(x + 28, y + 112, 72, 7);
      if (!on) { g.fillStyle = "rgba(200,220,255,0.6)"; g.fillRect(x + 44, y + 50, 3, 3); g.fillRect(x + 78, y + 88, 2, 2); }
    }
  };
  const base = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#a86e60"; g.fillRect(0, 0, w, h);
    for (let r = 0; r < h / 16; r++) for (let c = -1; c < w / 40 + 1; c++) {
      const tone = ["#c88673", "#d39a86", "#bf7b69", "#cc8f7b"][Math.floor(hash01(r * 40 + c, 32) * 4)];
      g.fillStyle = tone; g.fillRect(c * 40 + (r % 2) * 20 + 1, r * 16 + 1, 38, 14);
    }
    for (let i = 0; i < 16; i++) win(g, (i % 4) * 128, Math.floor(i / 4) * 128, lit[i], false);
  });
  const glow = canvasTexture(512, 512, (g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) if (lit[i]) win(g, (i % 4) * 128, Math.floor(i / 4) * 128, true, true); });
  [base, glow].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
  return { base, glow };
}

/** Plain rose stone (no windows) for plinths, steps and walls. */
function stoneTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#b07a6c"; g.fillRect(0, 0, w, h);
    for (let r = 0; r < h / 16; r++) for (let c = -1; c < w / 40 + 1; c++) { g.fillStyle = ["#d6a291", "#dfae9c", "#cd9684", "#e5b8a6"][Math.floor(hash01(r * 40 + c, 41) * 4)]; g.fillRect(c * 40 + (r % 2) * 20 + 1, r * 16 + 1, 38, 14); }
  }, { repeat: [1, 1] });
}

function glassTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const grad = g.createRadialGradient(w * 0.4, h * 0.4, 20, w / 2, h / 2, w * 0.75);
    grad.addColorStop(0, "#b9d8ff"); grad.addColorStop(1, "#6f86d8");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { g.fillStyle = "rgba(255,255,255,0.10)"; g.beginPath(); g.arc(hash01(i, 51) * w, hash01(i, 52) * h, 30 + hash01(i, 53) * 60, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 160; i++) { g.fillStyle = "#ffffff"; const s = hash01(i, 54) > 0.9 ? 3 : 1.5; g.fillRect(hash01(i, 55) * w, hash01(i, 56) * h, s, s); }
    g.strokeStyle = "rgba(255,255,255,0.35)"; g.lineWidth = 1.5; g.beginPath();
    [[80, 90], [150, 60], [220, 120], [300, 100], [350, 170]].forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.strokeStyle = "#f0b493"; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = "#ffe2c6"; [[0, 0], [w, 0], [0, h], [w, h]].forEach(([x, y]) => { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-14, -14, 28, 28); g.restore(); });
  }, { repeat: [1, 1] });
}

function roofTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#3d3f8a"; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 9; r++) for (let c = -1; c < 9; c++) {
      const x = c * 32 + (r % 2) * 16, y = r * 30;
      const gr = g.createLinearGradient(0, y, 0, y + 30); gr.addColorStop(0, "#6c70c9"); gr.addColorStop(1, "#40428f");
      g.fillStyle = gr; g.beginPath(); g.arc(x + 16, y + 6, 16, 0, Math.PI); g.fill();
      g.strokeStyle = "#a9adf2"; g.lineWidth = 1.5; g.beginPath(); g.arc(x + 16, y + 6, 15, 0.2, Math.PI - 0.2); g.stroke();
    }
  }, { repeat: [1, 1] });
}

function bannerTexture() {
  return canvasTexture(128, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#2c2a86"; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w / 2, h - 34); g.lineTo(0, h); g.closePath(); g.fill();
    g.strokeStyle = "#ffd98a"; g.lineWidth = 6; g.stroke();
    g.fillStyle = "#ffd98a"; g.beginPath();
    for (let k = 0; k < 8; k++) { const r = k % 2 ? 12 : 38, a = (k / 8) * Math.PI * 2 - Math.PI / 2; g.lineTo(w / 2 + Math.cos(a) * r, 100 + Math.sin(a) * r); }
    g.closePath(); g.fill();
    g.fillStyle = "#a7e9ff"; [[30, 170], [96, 175], [64, 200]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); });
  });
}

/** A round floor mosaic: a compass star in rose, lilac and gold tiles. */
function mosaicTexture() {
  return canvasTexture(1024, 1024, (g, w) => {
    const c = w / 2;
    g.fillStyle = "#cfc6ea"; g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill();
    const rings = [[c, "#b8acdf"], [c * 0.93, "#e7dff7"], [c * 0.86, "#9d8fd6"], [c * 0.8, "#efe8fb"]] as const;
    rings.forEach(([r, col]) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill(); });
    // Tiny tesserae round the border.
    for (let k = 0; k < 120; k++) { const a = (k / 120) * Math.PI * 2; g.fillStyle = ["#f3b4c9", "#ffd98a", "#a7d8ff"][k % 3]; g.save(); g.translate(c + Math.cos(a) * c * 0.895, c + Math.sin(a) * c * 0.895); g.rotate(a); g.fillRect(-9, -9, 18, 18); g.restore(); }
    // The compass star: 8 long and 8 short points, split light/dark like cut stone.
    const star = (n: number, r: number, inner: number, a0: number, light: string, dark: string) => {
      for (let k = 0; k < n; k++) {
        const a = a0 + (k / n) * Math.PI * 2, da = Math.PI / n;
        g.fillStyle = light; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); g.lineTo(c + Math.cos(a + da) * inner, c + Math.sin(a + da) * inner); g.closePath(); g.fill();
        g.fillStyle = dark; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); g.lineTo(c + Math.cos(a - da) * inner, c + Math.sin(a - da) * inner); g.closePath(); g.fill();
      }
    };
    star(8, c * 0.74, c * 0.2, Math.PI / 8, "#f6c6d8", "#d98fae");
    star(4, c * 0.78, c * 0.16, 0, "#ffe3a3", "#e7b75c");
    g.strokeStyle = "#ffd98a"; g.lineWidth = 6; [0.8, 0.3].forEach((f) => { g.beginPath(); g.arc(c, c, c * f, 0, Math.PI * 2); g.stroke(); });
    g.fillStyle = "#8fe7ff"; g.beginPath(); g.arc(c, c, c * 0.1, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 900; k++) { g.fillStyle = "rgba(60,40,110,0.10)"; g.fillRect(hash01(k, 61) * w, hash01(k, 62) * w, 2, 2); }
  });
}

let MATS: Record<string, THREE.Material> | null = null;
/** One shared set of materials for every Starpath scene (created once per page). */
export function starMaterials() {
  if (MATS) return MATS;
  const mosaic = mosaicTexture(), pave = paveTexture(), rock = rockTextures(), wall = wallTextures(), glass = glassTexture(), roof = roofTexture(), stone = stoneTexture(), banner = bannerTexture();
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const glow = (c: string, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), toneMapped: false });
  MATS = {
    mosaic: std({ map: mosaic, roughness: 0.45, metalness: 0.1, emissive: "#ffffff", emissiveMap: mosaic, emissiveIntensity: 0.18 }),
    sand: std({ map: pave, color: "#ffd7ae", roughness: 0.75, emissive: "#5a3420", emissiveIntensity: 0.3 }),
    pave: std({ map: pave, roughness: 0.5, metalness: 0.15, emissive: "#3a3170", emissiveIntensity: 0.35 }),
    rock: std({ map: rock.base, emissiveMap: rock.glow, emissive: "#ffffff", emissiveIntensity: 0.9, roughness: 0.9, flatShading: true }),
    wall: std({ map: wall.base, emissiveMap: wall.glow, emissive: "#ffffff", emissiveIntensity: 1.25, roughness: 0.75 }),
    stone: std({ map: stone, roughness: 0.8 }),
    plinth: std({ color: "#e8e1f5", roughness: 0.5, metalness: 0.1, emissive: "#4c3f8a", emissiveIntensity: 0.25 }),
    roof: std({ map: roof, roughness: 0.45, metalness: 0.4 }),
    copper: std({ color: "#e7a67f", metalness: 0.85, roughness: 0.3, emissive: "#5a2a18", emissiveIntensity: 0.35 }),
    gold: std({ color: "#ffd27a", metalness: 0.9, roughness: 0.25, emissive: "#6a4a10", emissiveIntensity: 0.5 }),
    dark: std({ color: "#2a2456", roughness: 0.6 }),
    wood: std({ color: "#8a5a40", roughness: 0.8 }),
    dome: new THREE.MeshStandardMaterial({ color: "#cfe9ff", transparent: true, opacity: 0.42, roughness: 0.05, metalness: 0.3, emissive: "#6d7fe0", emissiveIntensity: 0.45, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }),
    glass: new THREE.MeshStandardMaterial({ map: glass, emissiveMap: glass, emissive: "#ffffff", emissiveIntensity: 0.55, transparent: true, opacity: 0.86, roughness: 0.1, metalness: 0.2 }),
    crystal: std({ color: "#e4d8ff", emissive: "#a78bfa", emissiveIntensity: 1.5, flatShading: true, roughness: 0.2, toneMapped: false }),
    crystalIce: std({ color: "#dff8ff", emissive: "#55cfff", emissiveIntensity: 1.4, flatShading: true, roughness: 0.2, toneMapped: false }),
    crystalPink: std({ color: "#ffe1f3", emissive: "#f472b6", emissiveIntensity: 1.3, flatShading: true, roughness: 0.2, toneMapped: false }),
    spire: new THREE.MeshStandardMaterial({ color: "#d9ecff", emissive: "#7d8cff", emissiveIntensity: 0.7, transparent: true, opacity: 0.78, roughness: 0.08, metalness: 0.2, flatShading: true }),
    lamp: glow("#ffd88a", 1.6),
    lampIce: glow("#a7e9ff", 1.5),
    lampPink: glow("#ff9be0", 1.5),
    inlay: glow("#ffcf6e", 1.2),
    leafA: std({ color: "#3fae9c", roughness: 0.8, flatShading: true, emissive: "#0f5e57", emissiveIntensity: 0.45 }),
    leafB: std({ color: "#9b7fe6", roughness: 0.8, flatShading: true, emissive: "#4b2f9a", emissiveIntensity: 0.5 }),
    leafC: std({ color: "#e48fc8", roughness: 0.8, flatShading: true, emissive: "#7a2a63", emissiveIntensity: 0.45 }),
    trunk: std({ color: "#d9cfe6", roughness: 0.7 }),
    turf: std({ color: "#2f6d6a", roughness: 0.9, flatShading: true, emissive: "#103c40", emissiveIntensity: 0.5 }),
    mushroom: std({ color: "#ff8fe0", emissive: "#e040b0", emissiveIntensity: 1.3, toneMapped: false }),
    stem: std({ color: "#f6ecf2", emissive: "#6b4a7a", emissiveIntensity: 0.4 }),
    banner: new THREE.MeshStandardMaterial({ map: banner, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, forceSinglePass: true, emissive: "#ffffff", emissiveMap: banner, emissiveIntensity: 0.35, roughness: 0.8 }),
    fabricPink: std({ color: "#ff9fd6", emissive: "#d9468f", emissiveIntensity: 0.55, side: THREE.DoubleSide, roughness: 0.9 }),
    fabricIce: std({ color: "#f4fbff", emissive: "#7cc8ff", emissiveIntensity: 0.45, side: THREE.DoubleSide, roughness: 0.9 }),
    fabric: std({ color: "#f3ecff", emissive: "#a78bfa", emissiveIntensity: 0.5, side: THREE.DoubleSide, roughness: 0.9 }),
  };
  return MATS;
}
export const PLANAR = { pave: 10 };

/* ───────────── Sky: deep blue, lilac horizon, Milky Way, aurora (shader, no image) ───────────── */

const SKY_VERTEX = `varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const NOISE = `float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p*=2.03;a*=.5;}return v;}`;
const SKY_FRAGMENT = `uniform float uTime;uniform float uFog;uniform float uAurora;uniform vec3 uTop;uniform vec3 uMid;uniform vec3 uHorizon;uniform vec3 uFogTint;varying vec3 vDir;
${NOISE}
void main(){
 vec3 d=normalize(vDir);float y=d.y;
 vec3 c=mix(uHorizon,uMid,smoothstep(-.02,.28,y));c=mix(c,uTop,smoothstep(.28,.9,y));
 vec3 n=normalize(vec3(.42,.75,.5));float k=dot(d,n);
 float band=exp(-k*k*14.)*(.35+.9*fbm(d*5.+3.));
 float dust=fbm(d*11.);
 c+=mix(vec3(.45,.35,.8),vec3(.95,.75,.95),dust)*band*.42*smoothstep(-.02,.25,y);
 c-=vec3(.08,.07,.1)*band*smoothstep(.55,.75,fbm(d*9.+7.));
 float up=smoothstep(.0,.18,y);
 float s=hash(floor(d*560.));c+=vec3(step(.9972,s))*(.6+.4*sin(uTime*2.5+s*80.))*up;
 float s2=hash(floor(d*240.)+4.);c+=vec3(.85,.9,1.)*step(.9989,s2)*1.6*up;
 c+=vec3(1.,.85,.95)*step(.986,hash(floor(d*800.)+9.))*band*.7*up;
 float az=atan(d.x,d.z);
 float bnd=sin(az*2.2+uTime*.05+sin(az*5.+uTime*.1)*.8);
 float cur=smoothstep(.1,1.,bnd)*smoothstep(.05,.22,y)*(1.-smoothstep(.3,.62,y));
 float rays=.55+.45*sin(az*80.+uTime*.3+y*9.);
 c+=mix(vec3(.25,.95,.8),vec3(.95,.45,.9),smoothstep(.1,.45,y))*cur*rays*uAurora*.55*(1.-uFog*.8);
 c+=vec3(.95,.6,.85)*.22*exp(-abs(y)*10.);
 c=mix(c,uFogTint,uFog*.55*(1.-smoothstep(-.05,.65,y)));
 c+=uFogTint*uFog*.12;
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

export function StarSky({ fog = 0, aurora = 0 }: { fog?: number; aurora?: number }) {
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uFog: { value: fog }, uAurora: { value: aurora },
    uTop: { value: new THREE.Color("#050820") }, uMid: { value: new THREE.Color("#1a2263") }, uHorizon: { value: new THREE.Color("#7a64b8") }, uFogTint: { value: new THREE.Color("#5a2aa0") },
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, delta) => {
    uniforms.uTime.value += delta;
    uniforms.uFog.value = THREE.MathUtils.damp(uniforms.uFog.value, fog, 2, delta);
    uniforms.uAurora.value = THREE.MathUtils.damp(uniforms.uAurora.value, aurora, 2, delta);
  });
  return <mesh scale={900} renderOrder={-10}><sphereGeometry args={[1, 48, 24]} /><shaderMaterial uniforms={uniforms} vertexShader={SKY_VERTEX} fragmentShader={SKY_FRAGMENT} side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>;
}

/* ───────────── The sea of clouds below the islands ───────────── */

const SEA_VERTEX = `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const SEA_FRAGMENT = `uniform float uTime;uniform float uFog;uniform vec3 uHorizon;uniform vec3 uFogTint;varying vec3 vW;
${NOISE}
void main(){
 vec2 p=vW.xz;
 float n=fbm(vec3(p*.012+vec2(uTime*.006,uTime*.003),uTime*.015));
 float n2=fbm(vec3(p*.045+vec2(-uTime*.01,0.),2.));
 float h=smoothstep(.32,.78,n*.75+n2*.35);
 vec3 col=mix(vec3(.16,.15,.40),vec3(.62,.60,.88),h);
 col+=vec3(1.,.72,.92)*pow(h,5.)*.35;
 float dist=length(p-cameraPosition.xz);
 col=mix(col,uHorizon,smoothstep(150.,1400.,dist));
 col+=vec3(.95,.6,.85)*.16*smoothstep(600.,2600.,dist);
 col=mix(col,uFogTint,uFog*.5);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;

export function CloudSea({ y = -16, fog = 0 }: { y?: number; fog?: number }) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uFog: { value: fog }, uHorizon: { value: new THREE.Color("#6f5cae") }, uFogTint: { value: new THREE.Color("#4a2390") } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, d) => { uniforms.uTime.value += d; uniforms.uFog.value = THREE.MathUtils.damp(uniforms.uFog.value, fog, 2, d); });
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, -60]}><planeGeometry args={[9000, 9000]} /><shaderMaterial uniforms={uniforms} vertexShader={SEA_VERTEX} fragmentShader={SEA_FRAGMENT} fog={false} /></mesh>;
}

/** Soft cloud banks drifting just under the islands, for depth. */
export function CloudPuffs({ spots, seed = 1, opacity = 0.38 }: { spots: { x: number; z: number; r: number }[]; seed?: number; opacity?: number }) {
  const dot = useMemo(() => softDotTexture(), []);
  const geo = useMemo(() => {
    const pos: number[] = [];
    spots.forEach((s, i) => { for (let k = 0; k < 26; k++) { const a = hash01(i * 40 + k, seed) * Math.PI * 2, r = s.r * (0.5 + hash01(i * 40 + k, seed + 1) * 0.9); pos.push(s.x + Math.cos(a) * r, -9 - hash01(i * 40 + k, seed + 2) * 6, s.z + Math.sin(a) * r); } });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); return g;
  }, [spots, seed]);
  const ref = useRef<THREE.Points>(null);
  useFrame(({ clock }) => { if (ref.current) ref.current.position.x = Math.sin(clock.elapsedTime * 0.05) * 3; });
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  return <points ref={ref} geometry={geo}><pointsMaterial map={dot} size={26} color="#b7b0e8" transparent opacity={opacity} depthWrite={false} /></points>;
}

/* ───────────── Constellations, shooting stars, star motes ───────────── */

const CONSTELLATIONS: { az: number; el: number; s: number; pts: [number, number][]; lines: [number, number][] }[] = [
  { az: -0.5, el: 0.55, s: 70, pts: [[0, 0], [1, 0.3], [2, 0.2], [3, 0.6], [3.6, 1.4], [4.6, 1.2], [4.4, 0.4]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
  { az: 0.45, el: 0.42, s: 60, pts: [[0, 0], [0.8, 0.9], [1.6, 0], [2.4, 0.9], [3.2, 0]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { az: 1.3, el: 0.6, s: 55, pts: [[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 1.8]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [3, 4]] },
  { az: -1.4, el: 0.35, s: 60, pts: [[0, 0], [1, 0.5], [2, 0], [1.5, -1], [0.5, -1]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] },
  { az: 0.05, el: 0.75, s: 65, pts: [[0, 0], [1.2, 0.2], [2.2, -0.3], [2.8, 0.6], [1.6, 1.2]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]] },
  { az: 2.6, el: 0.45, s: 60, pts: [[0, 0], [0.9, 0.5], [1.8, 0], [0.9, -0.5], [0.9, 1.4]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [1, 4]] },
];

export function Constellations({ fog = 0 }: { fog?: number }) {
  const { points, lines } = useMemo(() => {
    const R = 700, p: number[] = [], l: number[] = [];
    CONSTELLATIONS.forEach((c) => {
      const dir = new THREE.Vector3(Math.sin(c.az) * Math.cos(c.el), Math.sin(c.el), -Math.cos(c.az) * Math.cos(c.el));
      const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right).normalize();
      const at = (q: [number, number]) => dir.clone().multiplyScalar(R).addScaledVector(right, -q[0] * c.s).addScaledVector(up, q[1] * c.s);
      c.pts.forEach((q) => p.push(...at(q).toArray()));
      c.lines.forEach(([a, b]) => l.push(...at(c.pts[a]).toArray(), ...at(c.pts[b]).toArray()));
    });
    const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(l, 3));
    return { points: pg, lines: lg };
  }, []);
  const dot = useMemo(() => softDotTexture(), []);
  const lineMat = useRef<THREE.LineBasicMaterial>(null);
  useFrame(({ clock }) => { if (lineMat.current) lineMat.current.opacity = (0.32 + Math.sin(clock.elapsedTime * 0.8) * 0.08) * (1 - fog * 0.8); });
  useEffect(() => () => { points.dispose(); lines.dispose(); dot.dispose(); }, [points, lines, dot]);
  return (
    <group>
      <points geometry={points}><pointsMaterial map={dot} size={22} sizeAttenuation color="#eaf6ff" transparent depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} /></points>
      <lineSegments geometry={lines}><lineBasicMaterial ref={lineMat} color="#a7e9ff" transparent opacity={0.35} fog={false} toneMapped={false} /></lineSegments>
    </group>
  );
}

export function ShootingStars({ count = 3 }: { count?: number }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => refs.current.forEach((m, i) => {
    if (!m) return;
    const period = 5 + i * 2.3, t = (clock.elapsedTime + i * 3.1) % period, cycle = Math.floor((clock.elapsedTime + i * 3.1) / period);
    const live = t < 1.1;
    m.visible = live;
    if (!live) return;
    const az = (hash01(cycle * 7 + i, 81) - 0.5) * 2.6, el = 0.35 + hash01(cycle * 7 + i, 82) * 0.35;
    tmp.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(600);
    const dirX = hash01(cycle, 83) > 0.5 ? 1 : -1;
    m.position.set(tmp.x + dirX * t * 260, tmp.y - t * 120, tmp.z);
    m.rotation.set(0, 0, dirX > 0 ? -0.43 : 0.43 + Math.PI);
    m.lookAt(0, m.position.y, 0); m.rotateZ(dirX > 0 ? -0.43 : Math.PI + 0.43);
    (m.material as THREE.MeshBasicMaterial).opacity = Math.sin((t / 1.1) * Math.PI);
  }));
  return <>{Array.from({ length: count }, (_, i) => (
    <mesh key={i} ref={(m) => { refs.current[i] = m; }}><planeGeometry args={[60, 1.6]} /><meshBasicMaterial color="#fff6d8" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} toneMapped={false} /></mesh>
  ))}</>;
}

/** Drifting star motes (fireflies) around a set of spots. */
export function StarMotes({ spots, count = 160 }: { spots: { x: number; z: number; r: number; y?: number }[]; count?: number }) {
  const dot = useMemo(() => softDotTexture(), []);
  const { geo, base } = useMemo(() => {
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), base = new Float32Array(count * 3);
    const palette = [new THREE.Color("#ffd98a"), new THREE.Color("#a7e9ff"), new THREE.Color("#f4b8df")];
    for (let i = 0; i < count; i++) {
      const s = spots[i % spots.length], a = hash01(i, 91) * Math.PI * 2, r = Math.sqrt(hash01(i, 92)) * s.r;
      base.set([s.x + Math.cos(a) * r, (s.y ?? 0) + 0.6 + hash01(i, 93) * 5, s.z + Math.sin(a) * r], i * 3);
      palette[i % 3].toArray(col, i * 3);
    }
    pos.set(base);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return { geo: g, base };
  }, [spots, count]);
  useFrame(({ clock }) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array, t = clock.elapsedTime;
    for (let i = 0; i < count; i++) { p[i * 3] = base[i * 3] + Math.sin(t * 0.4 + i) * 0.8; p[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.7 + i * 1.7) * 0.6; p[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.35 + i * 0.6) * 0.8; }
    a.needsUpdate = true;
  });
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  return <points geometry={geo} frustumCulled={false}><pointsMaterial map={dot} size={0.55} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>;
}

/* ───────────── Floating rocks and crystals far out (instanced, slowly bobbing) ───────────── */

export function FloatingRocks({ count = 40, rMin = 90, rMax = 260, centreZ = -60 }: { count?: number; rMin?: number; rMax?: number; centreZ?: number }) {
  const mats = starMaterials();
  const rockRef = useRef<THREE.InstancedMesh>(null), gemRef = useRef<THREE.InstancedMesh>(null);
  const rockGeo = useMemo(() => {
    const g = new THREE.DodecahedronGeometry(1, 0); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 0.75 + hash01(Math.round(p.getX(i) * 31 + p.getY(i) * 17 + p.getZ(i) * 7), 101) * 0.5; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * (p.getY(i) < 0 ? 1.8 : 0.8), p.getZ(i) * k); }
    g.computeVertexNormals(); return g;
  }, []);
  const gemGeo = useMemo(() => new THREE.OctahedronGeometry(1, 0), []);
  const items = useMemo(() => Array.from({ length: count }, (_, i) => {
    const a = hash01(i, 102) * Math.PI * 2, r = rMin + hash01(i, 103) * (rMax - rMin);
    return { x: Math.sin(a) * r, z: centreZ - Math.cos(a) * r, y: -4 + hash01(i, 104) * 46, s: 0.9 + Math.pow(hash01(i, 105), 2) * 3.6, ph: hash01(i, 106) * 6, spin: (hash01(i, 107) - 0.5) * 0.2 };
  }), [count, rMin, rMax, centreZ]);
  const m = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), e = useMemo(() => new THREE.Euler(), []), v = useMemo(() => new THREE.Vector3(), []), sv = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    items.forEach((it, i) => {
      const y = it.y + Math.sin(t * 0.3 + it.ph) * 1.2;
      m.compose(v.set(it.x, y, it.z), q.setFromEuler(e.set(0, t * it.spin + it.ph, 0)), sv.setScalar(it.s)); rockRef.current?.setMatrixAt(i, m);
      m.compose(v.set(it.x, y + it.s * 0.9, it.z), q.setFromEuler(e.set(0, t * 0.5 + it.ph, 0)), sv.set(it.s * 0.22, it.s * 0.5, it.s * 0.22)); gemRef.current?.setMatrixAt(i, m);
    });
    if (rockRef.current) rockRef.current.instanceMatrix.needsUpdate = true;
    if (gemRef.current) gemRef.current.instanceMatrix.needsUpdate = true;
  });
  useEffect(() => () => { rockGeo.dispose(); gemGeo.dispose(); }, [rockGeo, gemGeo]);
  return (
    <>
      <instancedMesh ref={rockRef} args={[rockGeo, mats.rock, count]} frustumCulled={false} />
      <instancedMesh ref={gemRef} args={[gemGeo, mats.crystal, count]} frustumCulled={false} />
    </>
  );
}

/* ───────────── Sky skiffs: little sail boats drifting between the islands ───────────── */

const buildSkiff = (b: Baker) => bakeSkiff(b, [0, 0, 0], 0, 1);
const SAILS = { fabric: ["#f3ecff", "#ffd98a", "#f4b8df", "#a7e9ff"] };

export function SkySkiffs({ count, centre = [0, 0, -60], radius = 90 }: { count: number; centre?: V3; radius?: number }) {
  const paths = useMemo(() => Array.from({ length: count }, (_, i) => ({ r: radius * (0.55 + hash01(i, 111) * 0.6), y: 8 + hash01(i, 112) * 22, s: (0.05 + hash01(i, 113) * 0.05) * (i % 2 ? 1 : -1), p: hash01(i, 114) * 6.28 })), [count, radius]);
  const [cx, , cz] = centre;
  const place = useMemo(() => (i: number, o: THREE.Object3D, t: number) => {
    const p = paths[i], a = t * p.s + p.p;
    o.position.set(cx + Math.sin(a) * p.r, p.y + Math.sin(t * 0.8 + i) * 0.7, cz - Math.cos(a) * p.r * 0.8);
    o.rotation.set(Math.sin(t * 0.9 + i) * 0.05, -a + (p.s > 0 ? 0 : Math.PI), Math.sin(t * 0.7 + i) * 0.06);
  }, [paths, cx, cz]);
  return <InstancedProp build={buildSkiff} count={count} place={place} tints={SAILS} />;
}

/* ───────────── Builders (all bake into a Baker) ───────────── */

/** A floating island: paved top, grass rim, rocky underside with glowing crystal veins. */
export function bakeIsland(b: Baker, at: V3, r: number, seed: number, depth = 1.15) {
  const top = new THREE.CylinderGeometry(r, r * 0.98, 0.6, 56, 1);
  b.add("pave", top, [at[0], at[1] - 0.3, at[2]]);
  const under = new THREE.ConeGeometry(r * 0.99, r * depth, 28, 7, true);
  const p = under.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (r * depth / 2 - y) / (r * depth);
    if (t < 0.02) continue;
    const ang = Math.atan2(z, x), k = 1 + (hash01(Math.round(ang * 9) + Math.round(t * 7) * 31, seed) - 0.5) * 0.45 * Math.min(1, t * 3);
    p.setXYZ(i, x * k, y - (hash01(Math.round(ang * 5) + 7, seed + 1) - 0.5) * r * 0.2 * t, z * k);
  }
  under.computeVertexNormals();
  b.add("rock", under, [at[0], at[1] - 0.6 - (r * depth) / 2, at[2]], [Math.PI, 0, 0]);
  b.add("turf", new THREE.TorusGeometry(r - 0.1, 0.35, 4, 44), [at[0], at[1] - 0.25, at[2]], [Math.PI / 2, 0, 0], [1, 1, 0.7]);
  // Crystals poking out of the rock.
  for (let k = 0; k < Math.round(r * 0.6); k++) {
    const a = hash01(k, seed + 3) * Math.PI * 2, d = r * (0.55 + hash01(k, seed + 4) * 0.35), y = at[1] - 1.2 - hash01(k, seed + 5) * r * 0.5;
    b.add(k % 3 ? "crystal" : "crystalIce", new THREE.OctahedronGeometry(1, 0), [at[0] + Math.cos(a) * d, y, at[2] + Math.sin(a) * d], [Math.PI + (hash01(k, seed + 6) - 0.5), a, 0.4], [0.5, 1.6 + hash01(k, seed + 7) * 1.4, 0.5]);
  }
}

/** A lamp post with a glowing lantern. */
export function bakeLamp(b: Baker, at: V3, h = 3, key = "lamp") {
  b.add("copper", new THREE.CylinderGeometry(0.07, 0.11, h, 6), [at[0], at[1] + h / 2, at[2]]);
  b.add("copper", new THREE.CylinderGeometry(0.22, 0.28, 0.25, 6), [at[0], at[1] + 0.12, at[2]]);
  b.add("copper", new THREE.ConeGeometry(0.32, 0.35, 6), [at[0], at[1] + h + 0.62, at[2]]);
  b.add(key, new THREE.OctahedronGeometry(0.28, 0), [at[0], at[1] + h + 0.22, at[2]], [0, 0, 0], [1, 1.3, 1]);
}

/** Rail of posts + top rail along an arc of an island rim (angles in radians). */
export function bakeRailArc(b: Baker, at: V3, r: number, a0: number, a1: number) {
  const len = (a1 - a0) * r;
  if (len < 1) return;
  const n = Math.max(1, Math.round(len / 2.4));
  for (let k = 0; k <= n; k++) { const a = a0 + ((a1 - a0) * k) / n; b.add("copper", new THREE.BoxGeometry(0.08, 1.05, 0.08), [at[0] + Math.cos(a) * r, at[1] + 0.52, at[2] + Math.sin(a) * r], [0, -a, 0]); }
  const tor = new THREE.TorusGeometry(r, 0.045, 3, Math.max(4, Math.round(len / 1.5)), a1 - a0);
  b.add("copper", tor, [at[0], at[1] + 1.05, at[2]], [Math.PI / 2, 0, a0]);
  const tor2 = new THREE.TorusGeometry(r, 0.03, 3, Math.max(4, Math.round(len / 1.5)), a1 - a0);
  b.add("copper", tor2, [at[0], at[1] + 0.55, at[2]], [Math.PI / 2, 0, a0]);
}

/** A glass bridge with rose-gold rails and lanterns, from a to b (sloped if heights differ). */
export function bakeBridge(b: Baker, a: V3, c: V3, width = 4.2, lanternKey = "lampIce") {
  const dx = c[0] - a[0], dz = c[2] - a[2], dy = c[1] - a[1], flat = Math.hypot(dx, dz), len = Math.hypot(flat, dy);
  const yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, flat);
  b.push([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], yaw, 1, pitch);
  b.add("glass", tiledBox(width, 0.22, len, [width, width]), [0, -0.11, 0]);
  [-1, 1].forEach((s) => {
    b.add("copper", new THREE.BoxGeometry(0.22, 0.32, len), [s * (width / 2 + 0.05), -0.1, 0]);
    b.add("copper", new THREE.BoxGeometry(0.08, 0.08, len), [s * (width / 2), 1.05, 0]);
    b.add("copper", new THREE.BoxGeometry(0.05, 0.05, len), [s * (width / 2), 0.55, 0]);
    const n = Math.max(2, Math.round(len / 2.6));
    for (let k = 0; k <= n; k++) b.add("copper", new THREE.BoxGeometry(0.07, 1.05, 0.07), [s * (width / 2), 0.52, -len / 2 + (len * k) / n]);
    for (let z = -len / 2 + 4; z < len / 2 - 2; z += 9) bakeLamp(b, [s * (width / 2 + 0.3), 0, z + (s > 0 ? 4.5 : 0)], 2.4, lanternKey);
  });
  for (let z = -len / 2 + 1; z < len / 2; z += 3.3) b.add("copper", new THREE.BoxGeometry(width, 0.08, 0.12), [0, -0.26, z]);
  // Arbours of little lights over the walkway.
  for (let z = -len / 2 + 6; z < len / 2 - 3; z += 12) {
    const ar = width / 2 + 0.05;
    b.add("copper", new THREE.TorusGeometry(ar, 0.06, 4, 20, Math.PI), [0, 1.05, z]);
    for (let q = 1; q < 8; q++) { const a = (q / 8) * Math.PI; b.add(q % 2 ? "lamp" : "lampPink", new THREE.OctahedronGeometry(0.1, 0), [Math.cos(a) * ar, 1.05 + Math.sin(a) * ar - 0.12, z]); }
  }
  b.add(lanternKey, new THREE.BoxGeometry(0.12, 0.05, len), [0, -0.3, 0]);
  // A graceful arch under longer bridges.
  if (len > 18) { const arch = new THREE.TorusGeometry(len / 2, 0.22, 5, 40, Math.PI); b.add("copper", arch, [0, -0.3, 0], [Math.PI, Math.PI / 2, 0], [1, 0.22, 1]); }
  b.pop();
}

/** Round observatory cottage: rose stone, cornice, glass dome with copper ribs, crystal finial. */
export function bakeCottage(b: Baker, at: V3, s: number, face: number, seed: number) {
  b.push(at, face, s);
  const r = 2.4, h = 3.6;
  b.add("stone", tiledCylinder(r + 0.25, r + 0.35, 0.5, 20, [4, 2]), [0, 0.25, 0]);
  b.add("wall", tiledCylinder(r, r, h, 20, [9.6, 12]), [0, 0.5 + h / 2, 0]);
  b.add("copper", new THREE.TorusGeometry(r + 0.05, 0.16, 4, 20), [0, 0.5 + h, 0], [Math.PI / 2, 0, 0]);
  b.add("dome", new THREE.SphereGeometry(r * 0.96, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), [0, 0.6 + h, 0]);
  for (let k = 0; k < 6; k++) b.add("copper", new THREE.TorusGeometry(r * 0.97, 0.05, 3, 10, Math.PI), [0, 0.6 + h, 0], [0, (k / 6) * Math.PI, 0]);
  b.add("copper", new THREE.CylinderGeometry(0.25, 0.35, 0.5, 8), [0, 0.6 + h + r * 0.96, 0]);
  b.add(seed % 2 ? "crystal" : "crystalIce", new THREE.OctahedronGeometry(0.45, 0), [0, 1.4 + h + r * 0.96, 0], [0, 0, 0], [1, 1.8, 1]);
  // Some domes have a telescope poking out of a slot, the rest a little balcony.
  if (seed % 2 === 0) {
    b.add("dark", new THREE.BoxGeometry(0.9, 0.08, r * 0.95), [0, 0.6 + h + r * 0.62, r * 0.32], [-0.75, 0, 0]);
    b.add("gold", new THREE.CylinderGeometry(0.22, 0.3, 2.6, 10), [0, 0.6 + h + r * 0.75, r * 0.45], [0.9, 0, 0]);
    b.add("lampIce", new THREE.CircleGeometry(0.22, 10), [0, 0.6 + h + r * 0.75 + 1.05, r * 0.45 + 0.82], [-0.67, 0, 0]);
  } else {
    b.add("stone", new THREE.BoxGeometry(1.8, 0.16, 0.8), [0, 3.3, r + 0.35]);
    b.add("copper", new THREE.BoxGeometry(1.8, 0.05, 0.05), [0, 3.9, r + 0.72]);
    for (let k = -3; k <= 3; k++) b.add("copper", new THREE.BoxGeometry(0.04, 0.6, 0.04), [k * 0.28, 3.6, r + 0.72]);
    [-0.6, 0, 0.6].forEach((x, k) => b.add(["lampPink", "leafA", "lamp"][k], new THREE.IcosahedronGeometry(0.16, 0), [x, 3.5, r + 0.5]));
  }
  // Door, step, porch lamps.
  b.add("dark", new THREE.BoxGeometry(1.2, 1.9, 0.3), [0, 1.45, r - 0.05]);
  b.add("copper", new THREE.TorusGeometry(0.62, 0.08, 4, 12, Math.PI), [0, 2.4, r + 0.05]);
  b.add("stone", new THREE.BoxGeometry(1.8, 0.25, 0.9), [0, 0.12, r + 0.5]);
  b.add("lamp", new THREE.OctahedronGeometry(0.16, 0), [-0.95, 2.4, r + 0.15]);
  b.add("lamp", new THREE.OctahedronGeometry(0.16, 0), [0.95, 2.4, r + 0.15]);
  // A little side turret on some cottages.
  if (seed % 3 === 0) {
    b.add("wall", tiledCylinder(0.9, 0.9, h + 2.4, 10, [9.6, 12]), [-r * 0.9, 0.5 + (h + 2.4) / 2, -0.4]);
    b.add("roof", tiledCylinder(0, 1.15, 2, 10, [3, 2]), [-r * 0.9, 0.5 + h + 2.4 + 1, -0.4]);
    b.add("crystalPink", new THREE.OctahedronGeometry(0.25, 0), [-r * 0.9, 0.5 + h + 2.4 + 2.3, -0.4]);
  }
  b.pop();
}

/** Tall octagonal tower with cornice bands, a balcony, a scaled roof and a crystal tip. */
export function bakeTower(b: Baker, at: V3, h: number, s: number, face: number, seed: number) {
  b.push(at, face, s);
  const r = 1.9;
  b.add("stone", tiledCylinder(r + 0.4, r + 0.5, 0.7, 8, [4, 2]), [0, 0.35, 0]);
  b.add("wall", tiledCylinder(r, r * 1.08, h, 8, [9.6, 12]), [0, 0.7 + h / 2, 0]);
  for (let y = 4; y < h - 1; y += 4) b.add("copper", tiledCylinder(r + 0.12, r + 0.12, 0.22, 8, [1, 1], true), [0, 0.7 + y, 0]);
  const top = 0.7 + h;
  b.add("stone", tiledCylinder(r + 0.7, r + 0.4, 0.4, 8, [4, 2]), [0, top + 0.2, 0]);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; b.add("copper", new THREE.BoxGeometry(0.06, 0.8, 0.06), [Math.cos(a) * (r + 0.6), top + 0.8, Math.sin(a) * (r + 0.6)]); }
  b.add("copper", new THREE.TorusGeometry(r + 0.6, 0.04, 3, 16), [0, top + 1.2, 0], [Math.PI / 2, 0, 0]);
  b.add("wall", tiledCylinder(r * 0.7, r * 0.7, 2.6, 8, [9.6, 12]), [0, top + 1.7, 0]);
  const rh = 3.2 + (seed % 3) * 0.8;
  b.add("roof", tiledCylinder(0, r * 0.95, rh, 8, [3, 2]), [0, top + 3 + rh / 2, 0]);
  b.add(seed % 2 ? "crystalIce" : "crystal", new THREE.OctahedronGeometry(0.5, 0), [0, top + 3 + rh + 0.7, 0], [0, 0, 0], [1, 2, 1]);
  b.add("dark", new THREE.BoxGeometry(1.2, 2, 0.4), [0, 1.7, r * 1.02]);
  b.add("lamp", new THREE.SphereGeometry(0.14, 8, 6), [0, 3, r * 1.08 + 0.1]);
  if (h > 9) { // a balcony half way up
    const y = 0.7 + Math.round(h * 0.55);
    b.add("stone", new THREE.BoxGeometry(2.2, 0.2, 1), [0, y, r + 0.45]);
    b.add("copper", new THREE.BoxGeometry(2.2, 0.06, 0.06), [0, y + 0.8, r + 0.92]);
    for (let k = -2; k <= 2; k++) b.add("copper", new THREE.BoxGeometry(0.05, 0.8, 0.05), [k * 0.5, y + 0.4, r + 0.92]);
  }
  b.pop();
}

/** Crystal spire (Level 4+): a tall faceted glass prism with gold rings. */
export function bakeCrystalSpire(b: Baker, at: V3, h: number, face: number) {
  b.push(at, face);
  b.add("plinth", new THREE.CylinderGeometry(2.4, 2.8, 0.8, 6), [0, 0.4, 0]);
  b.add("spire", new THREE.CylinderGeometry(1.1, 1.7, h, 6), [0, 0.8 + h / 2, 0]);
  b.add("spire", new THREE.ConeGeometry(1.1, h * 0.28, 6), [0, 0.8 + h + h * 0.14, 0]);
  for (let y = h * 0.25; y < h; y += h * 0.25) b.add("gold", new THREE.TorusGeometry(1.7 - (y / h) * 0.6 + 0.1, 0.09, 4, 6), [0, 0.8 + y, 0], [Math.PI / 2, 0, Math.PI / 6]);
  [0, 2, 4].forEach((k) => { const a = (k / 6) * Math.PI * 2; b.add("crystalIce", new THREE.CylinderGeometry(0.3, 0.6, h * 0.4, 6), [Math.cos(a) * 1.9, 0.8 + h * 0.2, Math.sin(a) * 1.9]); });
  b.pop();
}

/** A starlit tree: pale trunk and puffy glowing canopy with little star fruit. */
export function bakeTree(b: Baker, at: V3, s: number, seed: number) {
  const leaf = ["leafA", "leafB", "leafC"][seed % 3];
  b.add("trunk", new THREE.CylinderGeometry(0.16 * s, 0.28 * s, 2.6 * s, 6), [at[0], at[1] + 1.3 * s, at[2]], [0, 0, (hash01(seed, 121) - 0.5) * 0.2]);
  [[0, 3.1, 0, 1.3], [0.7, 2.7, 0.3, 0.9], [-0.6, 2.8, -0.3, 0.95], [0.1, 3.8, -0.2, 0.8]].forEach(([x, y, z, r], k) => b.add(leaf, new THREE.IcosahedronGeometry(r * s, 1), [at[0] + x * s, at[1] + y * s, at[2] + z * s], [0, seed + k, 0]));
  for (let k = 0; k < 3; k++) { const a = hash01(seed * 5 + k, 122) * Math.PI * 2; b.add(k % 2 ? "lampPink" : "lamp", new THREE.OctahedronGeometry(0.11 * s, 0), [at[0] + Math.cos(a) * 1.1 * s, at[1] + (2.6 + k * 0.4) * s, at[2] + Math.sin(a) * 1.1 * s]); }
}

/** A little market stall with a striped awning and glowing goods. */
export function bakeStall(b: Baker, at: V3, face: number, seed: number) {
  b.push(at, face);
  b.add("wood", tiledBox(2.6, 1, 1.1, [1, 1]), [0, 0.5, 0.2]);
  b.add("plinth", new THREE.BoxGeometry(2.8, 0.1, 1.3), [0, 1.05, 0.2]);
  [[-1.3, 0.75], [1.3, 0.75], [-1.3, -0.4], [1.3, -0.4]].forEach(([x, z]) => b.add("copper", new THREE.CylinderGeometry(0.05, 0.05, 2.7, 5), [x, 1.35, z]));
  for (let q = 0; q < 6; q++) b.add(q % 2 ? "fabricIce" : seed % 2 ? "fabricPink" : "leafB", new THREE.BoxGeometry(0.47, 0.06, 1.7), [-1.18 + q * 0.47, 2.62, 0.25], [0.25, 0, 0]);
  for (let q = 0; q < 6; q++) b.add(q % 2 ? "fabricIce" : "fabricPink", new THREE.ConeGeometry(0.235, 0.35, 3), [-1.18 + q * 0.47, 2.2, 1.12], [Math.PI, 0, 0]);
  for (let q = 0; q < 5; q++) b.add(["crystal", "crystalIce", "crystalPink", "lamp", "crystal"][(q + seed) % 5], new THREE.OctahedronGeometry(0.16, 0), [-0.9 + q * 0.45, 1.3, 0.35 + (q % 2) * 0.25], [0, 0, 0], [1, 1.5, 1]);
  b.add("lamp", new THREE.SphereGeometry(0.16, 8, 6), [0, 2.3, 0.9]);
  b.pop();
}

/** A moored sky skiff (static). */
export function bakeSkiff(b: Baker, at: V3, face: number, scale = 1.3) {
  b.push(at, face, scale);
  b.add("wood", new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), [0, 0, 0], [0, 0, 0], [1, 0.55, 2.4]);
  b.add("gold", new THREE.TorusGeometry(1, 0.06, 4, 24), [0, 0.02, 0], [Math.PI / 2, 0, 0], [1, 2.4, 1]);
  b.add("copper", new THREE.CylinderGeometry(0.06, 0.08, 4, 6), [0, 2, 0]);
  const sail = new THREE.Shape(); sail.moveTo(-1.2, -1.6); sail.lineTo(1.3, -1.6); sail.lineTo(-1, 1.8); sail.closePath();
  b.add("fabric", new THREE.ShapeGeometry(sail), [0.05, 2.2, 0.2], [0, Math.PI / 2, 0]);
  b.add("lamp", new THREE.SphereGeometry(0.18, 8, 6), [0, 0.5, 2.1]);
  b.add("lampIce", new THREE.SphereGeometry(1, 10, 6), [0, -0.55, 0], [0, 0, 0], [0.6, 0.1, 1.6]);
  b.pop();
}

export function bakeBench(b: Baker, at: V3, face: number) {
  b.push(at, face);
  b.add("wood", new THREE.BoxGeometry(2, 0.12, 0.6), [0, 0.5, 0]);
  b.add("wood", new THREE.BoxGeometry(2, 0.5, 0.1), [0, 0.85, -0.28], [-0.15, 0, 0]);
  [-0.85, 0.85].forEach((x) => b.add("copper", new THREE.BoxGeometry(0.08, 0.5, 0.55), [x, 0.25, 0]));
  b.pop();
}

export function bakePlanter(b: Baker, at: V3, face: number, seed: number) {
  b.push(at, face);
  b.add("stone", tiledBox(2.4, 0.7, 1, [2, 1]), [0, 0.35, 0]);
  b.add("turf", new THREE.BoxGeometry(2.2, 0.1, 0.8), [0, 0.72, 0]);
  for (let k = 0; k < 7; k++) {
    const x = -0.9 + k * 0.3, z = (hash01(seed * 9 + k, 131) - 0.5) * 0.5;
    b.add("leafA", new THREE.IcosahedronGeometry(0.22, 0), [x, 0.85, z]);
    b.add(["lampPink", "lamp", "lampIce"][(seed + k) % 3], new THREE.SphereGeometry(0.09, 6, 4), [x, 1.05 + hash01(k, 132) * 0.2, z]);
  }
  b.pop();
}

export function bakeMushrooms(b: Baker, at: V3, seed: number) {
  for (let k = 0; k < 3; k++) {
    const x = at[0] + (hash01(seed * 3 + k, 141) - 0.5) * 1.4, z = at[2] + (hash01(seed * 3 + k, 142) - 0.5) * 1.4, s = 0.4 + hash01(seed * 3 + k, 143) * 0.6;
    b.add("stem", new THREE.CylinderGeometry(0.1 * s, 0.16 * s, 0.8 * s, 6), [x, at[1] + 0.4 * s, z]);
    b.add("mushroom", new THREE.SphereGeometry(0.45 * s, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), [x, at[1] + 0.75 * s, z], [0, 0, 0], [1, 0.7, 1]);
  }
}

export function bakeCrystalCluster(b: Baker, at: V3, s: number, seed: number) {
  const key = ["crystal", "crystalIce", "crystalPink"][seed % 3];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + seed, tilt = k === 0 ? 0 : 0.45;
    b.add(key, new THREE.OctahedronGeometry(1, 0), [at[0] + (k ? Math.cos(a) * 0.5 * s : 0), at[1] + (k ? 0.5 : 0.9) * s, at[2] + (k ? Math.sin(a) * 0.5 * s : 0)], [Math.sin(a) * tilt, 0, Math.cos(a) * tilt], [0.32 * s, (k ? 0.9 : 1.6) * s, 0.32 * s]);
  }
}

export function bakeTelescope(b: Baker, at: V3, face: number) {
  b.push(at, face);
  [0, 2.1, 4.2].forEach((a) => b.add("copper", new THREE.CylinderGeometry(0.05, 0.05, 1.7, 4), [Math.sin(a) * 0.35, 0.8, Math.cos(a) * 0.35], [Math.cos(a) * 0.22, 0, -Math.sin(a) * 0.22]));
  b.add("gold", new THREE.CylinderGeometry(0.16, 0.24, 2, 10), [0, 1.9, 0.2], [0.9, 0, 0]);
  b.add("lampIce", new THREE.CircleGeometry(0.2, 10), [0, 2.55, 1.0], [-0.67, 0, 0]);
  b.pop();
}

export function bakeBanner(b: Baker, at: V3, face: number, h = 4.4) {
  b.push(at, face);
  b.add("copper", new THREE.CylinderGeometry(0.06, 0.08, h, 6), [0, h / 2, 0]);
  b.add("copper", new THREE.BoxGeometry(1.3, 0.06, 0.06), [0, h - 0.1, 0]);
  b.add("gold", new THREE.OctahedronGeometry(0.16, 0), [0, h + 0.15, 0]);
  b.add("banner", new THREE.PlaneGeometry(1.2, 2.4), [0, h - 1.35, 0.05]);
  b.pop();
}

/** Inlaid golden star (compass) lines on a floor. */
export function bakeStarInlay(b: Baker, at: V3, r: number, points = 8) {
  for (let k = 0; k < points; k++) {
    const a = (k / points) * Math.PI * 2, long = k % 2 === 0 ? r : r * 0.55;
    b.add("inlay", new THREE.BoxGeometry(0.12, 0.03, long), [at[0] + Math.sin(a) * long / 2, at[1] + 0.02, at[2] + Math.cos(a) * long / 2], [0, a, 0]);
  }
  [r, r * 0.62].forEach((rr) => b.add("inlay", new THREE.TorusGeometry(rr, 0.06, 3, 64), [at[0], at[1] + 0.02, at[2]], [Math.PI / 2, 0, 0], [1, 1, 0.3]));
}

/* ───────────── District gate: a rose-gold arch with a crystal keystone ───────────── */

export type GateLook = "locked" | "current" | "completed";

/** The gate's stone and rose-gold frame (baked with the level). */
export function bakeGateFrame(b: Baker, at: V3, ry: number) {
  b.push(at, ry);
  b.add("plinth", new THREE.BoxGeometry(9, 0.24, 3.4), [0, 0.12, 0]);
  [-1, 1].forEach((s) => {
    b.add("stone", new THREE.BoxGeometry(1.6, 1, 1.6), [s * 3.3, 0.5, 0]);
    b.add("plinth", new THREE.CylinderGeometry(0.55, 0.65, 5, 8), [s * 3.3, 3.4, 0]);
    b.add("copper", new THREE.TorusGeometry(0.66, 0.08, 4, 16), [s * 3.3, 1.2, 0]);
    b.add("copper", new THREE.CylinderGeometry(0.07, 0.07, 1.2, 6), [s * 3.2, 9.1, 0]);
  });
  b.add("copper", new THREE.TorusGeometry(3.3, 0.22, 6, 40, Math.PI), [0, 5.9, 0]);
  b.pop();
}

/** The gate's living parts: crystals, keystone and the shimmering field (the frame is baked). */
export function StarGate({ colour, state }: { colour: string; state: GateLook }) {
  const field = useRef<THREE.MeshBasicMaterial>(null), key = useRef<THREE.Mesh>(null);
  const on = state !== "locked";
  const c = state === "completed" ? "#6ee7b7" : state === "current" ? colour : "#4b4670";
  const pillarCrystals = useMemo(() => { const g = [-1, 1].map((s) => new THREE.OctahedronGeometry(1, 0).scale(0.5, 1.1, 0.5).translate(s * 3.3, 6.2, 0)); return mergeGeometries(g.map((x) => x.toNonIndexed()), false)!; }, []);
  const bars = useMemo(() => mergeGeometries([1.6, 3, 4.4].map((y) => new THREE.BoxGeometry(6, 0.22, 0.22).rotateZ(y === 3 ? 0.12 : -0.1).translate(0, y, 0.2).toNonIndexed()), false)!, []);
  useEffect(() => () => { pillarCrystals.dispose(); bars.dispose(); }, [pillarCrystals, bars]);
  useFrame(({ clock }) => {
    if (field.current) field.current.opacity = state === "current" ? 0.3 + Math.sin(clock.elapsedTime * 2.2) * 0.08 : state === "completed" ? 0.08 : 0.05;
    if (key.current) { key.current.rotation.y = clock.elapsedTime * (on ? 1.2 : 0.2); key.current.position.y = 8.2 + Math.sin(clock.elapsedTime * 1.6) * 0.15; }
  });
  return (
    <group>
      <mesh geometry={pillarCrystals}><meshStandardMaterial color="#efe7ff" emissive={c} emissiveIntensity={on ? 1.6 : 0.2} flatShading toneMapped={!on} /></mesh>
      <mesh position={[0, 5.9, 0]}><torusGeometry args={[2.9, 0.07, 4, 40, Math.PI]} /><meshBasicMaterial color={c} toneMapped={false} /></mesh>
      <mesh ref={key} position={[0, 8.2, 0]} scale={[0.6, 1, 0.6]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#fff" emissive={c} emissiveIntensity={on ? 2.2 : 0.2} flatShading toneMapped={!on} /></mesh>
      <mesh position={[0, 3.6, 0]}><planeGeometry args={[5.6, 7.2]} /><meshBasicMaterial ref={field} color={c} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} forceSinglePass toneMapped={false} /></mesh>
      {!on ? <mesh geometry={bars}><meshStandardMaterial color="#6d28d9" emissive="#6d28d9" emissiveIntensity={0.6} /></mesh> : null}
    </group>
  );
}

/** A festoon of little bulbs sagging between two points. */
export function bakeFestoon(b: Baker, a: V3, c: V3, sag = 1.2, n = 12) {
  for (let q = 1; q < n; q++) {
    const t = q / n, y = a[1] + (c[1] - a[1]) * t - Math.sin(t * Math.PI) * sag;
    b.add(["lamp", "lampPink", "lampIce"][q % 3], new THREE.OctahedronGeometry(0.11, 0), [a[0] + (c[0] - a[0]) * t, y, a[2] + (c[2] - a[2]) * t]);
  }
}

/** Paper sky lanterns drifting up from the islands. */
export function SkyLanterns({ spots, count = 40 }: { spots: { x: number; z: number; r: number; y?: number }[]; count?: number }) {
  const dot = useMemo(() => softDotTexture(), []);
  const { geo, base, speed } = useMemo(() => {
    const pos = new Float32Array(count * 3), base = new Float32Array(count * 3), speed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const s = spots[i % spots.length], a = hash01(i, 301) * Math.PI * 2, r = s.r * (0.6 + hash01(i, 302) * 0.6);
      base.set([s.x + Math.cos(a) * r, (s.y ?? 0) + 2, s.z + Math.sin(a) * r], i * 3);
      speed[i] = 0.6 + hash01(i, 303) * 0.8;
    }
    pos.set(base);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo: g, base, speed };
  }, [spots, count]);
  useFrame(({ clock }) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array, t = clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const h = ((t * speed[i] + hash01(i, 304) * 60) % 60);
      p[i * 3] = base[i * 3] + Math.sin(t * 0.3 + i) * 1.5 + h * 0.15; p[i * 3 + 1] = base[i * 3 + 1] + h; p[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.25 + i) * 1.5;
    }
    a.needsUpdate = true;
  });
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  return <points geometry={geo} frustumCulled={false}><pointsMaterial map={dot} size={1.5} color="#ffb85c" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>;
}

/** Stardust trickling off the island edges into the clouds. */
export function StarFalls({ spots, count = 260 }: { spots: { x: number; z: number; r: number; y?: number }[]; count?: number }) {
  const dot = useMemo(() => softDotTexture(), []);
  const { geo, base, speed } = useMemo(() => {
    const pos = new Float32Array(count * 3), base = new Float32Array(count * 3), speed = new Float32Array(count), col = new Float32Array(count * 3);
    const cs = [new THREE.Color("#a7e9ff"), new THREE.Color("#c4b5fd"), new THREE.Color("#ffe6a8")];
    for (let i = 0; i < count; i++) {
      const s = spots[Math.floor(hash01(i, 311) * spots.length)], fall = Math.floor(hash01(i, 312) * 5), a = hash01(fall + Math.round(s.x), 313) * Math.PI * 2;
      base.set([s.x + Math.cos(a) * s.r * 0.9, (s.y ?? 0) - 2, s.z + Math.sin(a) * s.r * 0.9], i * 3);
      speed[i] = 1.5 + hash01(i, 314) * 2;
      cs[i % 3].toArray(col, i * 3);
    }
    pos.set(base);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return { geo: g, base, speed };
  }, [spots, count]);
  useFrame(({ clock }) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array, t = clock.elapsedTime;
    for (let i = 0; i < count; i++) { const h = (t * speed[i] + hash01(i, 315) * 14) % 14; p[i * 3] = base[i * 3] + Math.sin(i) * 0.6; p[i * 3 + 1] = base[i * 3 + 1] - h; p[i * 3 + 2] = base[i * 3 + 2] + Math.cos(i) * 0.6; }
    a.needsUpdate = true;
  });
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  return <points geometry={geo} frustumCulled={false}><pointsMaterial map={dot} size={0.7} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>;
}

/** A ringed planet and two moons hanging in the sky. */
export function Planets() {
  const ring = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (ring.current) ring.current.rotation.y = clock.elapsedTime * 0.01; });
  return (
    <group ref={ring}>
      <group position={[-420, 210, -560]}>
        <mesh><sphereGeometry args={[70, 40, 24]} /><meshStandardMaterial color="#b9a6f0" emissive="#5b3fa8" emissiveIntensity={0.55} roughness={0.9} fog={false} /></mesh>
        <mesh rotation={[1.25, 0.2, 0.3]}><ringGeometry args={[95, 140, 96]} /><meshBasicMaterial color="#f0c9e8" transparent opacity={0.45} side={THREE.DoubleSide} forceSinglePass fog={false} depthWrite={false} /></mesh>
      </group>
      <mesh position={[380, 260, -620]}><sphereGeometry args={[26, 28, 18]} /><meshStandardMaterial color="#ffe9c4" emissive="#d4a861" emissiveIntensity={0.9} fog={false} /></mesh>
      <mesh position={[520, 160, -300]}><sphereGeometry args={[12, 20, 14]} /><meshStandardMaterial color="#a7e9ff" emissive="#3c8fc0" emissiveIntensity={0.8} fog={false} /></mesh>
    </group>
  );
}

/** A cable car line between two pylons (baked with the level); the cabins are `SkyTramCabins`. */
export function bakeTramLine(b: Baker, a: V3, c: V3, height = 14) {
  [a, c].forEach((p) => {
    b.add("plinth", new THREE.CylinderGeometry(0.9, 1.1, 0.8, 8), [p[0], p[1] + 0.4, p[2]]);
    b.add("copper", new THREE.CylinderGeometry(0.22, 0.38, height, 8), [p[0], p[1] + height / 2, p[2]]);
    b.add("gold", new THREE.BoxGeometry(1.6, 0.5, 0.8), [p[0], p[1] + height + 0.3, p[2]]);
    b.add("lampIce", new THREE.OctahedronGeometry(0.35, 0), [p[0], p[1] + height + 0.9, p[2]]);
  });
  const ta: V3 = [a[0], a[1] + height, a[2]], tb: V3 = [c[0], c[1] + height, c[2]];
  const len = Math.hypot(tb[0] - ta[0], tb[1] - ta[1], tb[2] - ta[2]), yaw = Math.atan2(tb[0] - ta[0], tb[2] - ta[2]), pitch = Math.atan2(tb[1] - ta[1], Math.hypot(tb[0] - ta[0], tb[2] - ta[2]));
  b.push([(ta[0] + tb[0]) / 2, (ta[1] + tb[1]) / 2, (ta[2] + tb[2]) / 2], yaw);
  b.add("dark", new THREE.CylinderGeometry(0.05, 0.05, len, 4), [0, 0, 0], [Math.PI / 2 - pitch, 0, 0]);
  b.pop();
}

function buildCabin(b: Baker) {
  b.add("copper", new THREE.BoxGeometry(0.08, 1.2, 0.08), [0, -0.6, 0]);
  b.add("gold", new THREE.BoxGeometry(1.7, 0.18, 2.1), [0, -1.25, 0]);
  b.add("dome", new THREE.BoxGeometry(1.5, 1.5, 1.9), [0, -2.1, 0]);
  b.add("fabricIce", new THREE.BoxGeometry(1.6, 0.25, 2), [0, -2.95, 0]);
  b.add("lamp", new THREE.OctahedronGeometry(0.25, 0), [0, -2.1, 0]);
}
const CABIN_TINTS = { fabricIce: ["#ffffff", "#ffb3dd"] };

/** Every cable car cabin in the level (two per line) in a few draw calls, gliding back and forth. */
export function SkyTramCabins({ lines, height = 14 }: { lines: [V3, V3][]; height?: number }) {
  const place = useMemo(() => (i: number, o: THREE.Object3D, t: number) => {
    const line = Math.floor(i / 2), k = i % 2, [a, c] = lines[line];
    const ta: V3 = [a[0], a[1] + height, a[2]], tb: V3 = [c[0], c[1] + height, c[2]];
    const u = ((t * 0.05 + k * 0.5 + line * 0.13) % 1), f = u < 0.5 ? u * 2 : 2 - u * 2, e = f * f * (3 - 2 * f);
    o.position.set(ta[0] + (tb[0] - ta[0]) * e, ta[1] + (tb[1] - ta[1]) * e - Math.sin(e * Math.PI) * 1.2, ta[2] + (tb[2] - ta[2]) * e);
    o.rotation.set(0, Math.atan2(tb[0] - ta[0], tb[2] - ta[2]), Math.sin(t * 1.3 + i) * 0.04);
  }, [lines, height]);
  if (!lines.length) return null;
  return <InstancedProp build={buildCabin} count={lines.length * 2} place={place} tints={CABIN_TINTS} />;
}
