"use client";
// Statistica's building kit. Pale stone, warm timber, slate roofs, grey cliffs,
// autumn gold and evergreen. Everything static is pushed into a Kit and merged into one mesh per material.
/* eslint-disable react-hooks/immutability */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import type { V3 } from "./StatLayout";

export type { V3 };
export const ST = {
  stone: "#ece6d8",
  gold: "#f2bc45",
  coral: "#e85d63",
  amber: "#e8a13a",
  teal: "#59c3d9",
  violet: "#b48cff",
  slate: "#566b74",
  timber: "#8a5a3a",
  iron: "#3a3a36",
  fog: "#8b5cf6",
} as const;
export const AUTUMN = ["#e8a13a", "#f2bc45", "#d9772b", "#c9562e", "#f0c75a", "#b8892e"];
export const EVERGREEN = ["#2f5b3c", "#365f3a", "#2a4f37", "#3d6b42"];

/* ───────────── Painted textures (canvas, neutral so vertex colours can tint them) ───────────── */

function noise(g: CanvasRenderingContext2D, w: number, h: number, n: number, colours: string[], size: [number, number], salt: number) {
  for (let k = 0; k < n; k++) { g.fillStyle = colours[k % colours.length]; const s = size[0] + hash01(k, salt) * (size[1] - size[0]); g.fillRect(hash01(k, salt + 1) * w, hash01(k, salt + 2) * h, s, s); }
}

/** Pale dressed stone: big ashlar blocks with soft weathering. */
function stoneTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#f2eee6"; g.fillRect(0, 0, w, h);
    const rows = 4;
    for (let r = 0; r < rows; r++) for (let c = 0; c < 3; c++) {
      const bw = w / 2.5, x = c * bw - (r % 2 ? bw / 2 : 0), y = r * (h / rows), v = 232 + Math.floor(hash01(r * 7 + c, 3) * 20);
      g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.fillRect(x + 2, y + 2, bw - 4, h / rows - 4);
    }
    g.globalAlpha = 0.1; noise(g, w, h, 3000, ["#cfc6b6", "#ffffff", "#ddd4c4"], [1, 5], 5); g.globalAlpha = 1;
    g.fillStyle = "rgba(120,110,95,0.35)";
    for (let r = 0; r <= rows; r++) g.fillRect(0, r * (h / rows) - 1, w, 2);
  }, { repeat: [1, 1], anisotropy: 8 });
}

/** Grey cliff rock: layered strata, cracks and lichen. */
function rockTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#8d8b86"; g.fillRect(0, 0, w, h);
    for (let b = 0; b < 26; b++) {
      const y = hash01(b, 11) * h, th = 6 + hash01(b, 12) * 30, v = 120 + Math.floor(hash01(b, 13) * 70);
      g.fillStyle = `rgba(${v},${v - 2},${v - 6},0.55)`; g.fillRect(0, y, w, th);
      if (y + th > h) g.fillRect(0, y - h, w, th);
    }
    g.globalAlpha = 0.25; noise(g, w, h, 5000, ["#5f5d58", "#b5b2aa", "#77746e", "#a39f96"], [1, 6], 14); g.globalAlpha = 1;
    // Vertical joints and cracks.
    for (let c = 0; c < 40; c++) {
      let x = hash01(c, 15) * w, y = hash01(c, 16) * h;
      g.strokeStyle = c % 3 ? "rgba(50,48,44,0.45)" : "rgba(230,226,218,0.35)"; g.lineWidth = 1 + hash01(c, 17) * 2;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 8; s++) { x += (hash01(c * 20 + s, 18) - 0.5) * 14; y += 8 + hash01(c * 20 + s, 19) * 14; g.lineTo(x, y); }
      g.stroke();
    }
    // Lichen spots.
    for (let k = 0; k < 90; k++) { g.fillStyle = ["rgba(170,170,90,0.35)", "rgba(220,200,120,0.3)", "rgba(120,140,80,0.3)"][k % 3]; g.beginPath(); g.arc(hash01(k, 20) * w, hash01(k, 21) * h, 2 + hash01(k, 22) * 7, 0, Math.PI * 2); g.fill(); }
  }, { repeat: [1, 1], anisotropy: 8 });
}

/** Worn flagstones for paths and stairs. */
function flagTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#6f6a60"; g.fillRect(0, 0, w, h);
    const cells: [number, number][] = [];
    for (let k = 0; k < 26; k++) cells.push([hash01(k, 31) * w, hash01(k, 32) * h]);
    const img = g.getImageData(0, 0, w, h);
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      let best = 1e9, second = 1e9, id = 0;
      cells.forEach(([cx, cy], i) => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const d = (x - cx - ox) ** 2 + (y - cy - oy) ** 2; if (d < best) { second = best; best = d; id = i; } else if (d < second) second = d; } });
      const edge = Math.sqrt(second) - Math.sqrt(best), v = edge < 3 ? 95 : 200 + Math.floor(hash01(id, 33) * 40);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = ((y + dy) * w + x + dx) * 4; img.data[o] = v; img.data[o + 1] = v - 4; img.data[o + 2] = v - 12; img.data[o + 3] = 255; }
    }
    g.putImageData(img, 0, 0);
    g.globalAlpha = 0.15; noise(g, w, h, 2500, ["#5e7a3a", "#ffffff", "#8a8070"], [1, 3], 34); g.globalAlpha = 1;
  }, { repeat: [1, 1], anisotropy: 8 });
}

function grassTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#7aa64e"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 60; k++) { g.fillStyle = ["rgba(150,190,90,0.25)", "rgba(80,120,50,0.25)", "rgba(200,180,90,0.2)"][k % 3]; g.beginPath(); g.arc(hash01(k, 41) * w, hash01(k, 42) * h, 20 + hash01(k, 43) * 50, 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k < 9000; k++) {
      const x = hash01(k, 44) * w, y = hash01(k, 45) * h, c = hash01(k, 46);
      g.strokeStyle = c < 0.3 ? "#557f36" : c < 0.6 ? "#8fbe5e" : c < 0.9 ? "#6a9842" : "#c8c070"; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (hash01(k, 47) - 0.5) * 3, y - 3 - hash01(k, 48) * 5); g.stroke();
    }
    // Fallen autumn leaves.
    for (let k = 0; k < 120; k++) { g.fillStyle = AUTUMN[k % AUTUMN.length]; g.beginPath(); g.ellipse(hash01(k, 49) * w, hash01(k, 50) * h, 3, 1.6, hash01(k, 51) * 3, 0, Math.PI * 2); g.fill(); }
  }, { repeat: [1, 1], anisotropy: 8 });
}

function leafTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#9a9a9a"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 700; k++) {
      const v = 120 + Math.floor(hash01(k, 61) * 135);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath(); g.ellipse(hash01(k, 62) * w, hash01(k, 63) * h, 3 + hash01(k, 64) * 4, 2 + hash01(k, 65) * 2, hash01(k, 66) * 3, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: [1, 1] });
}

/** Slate shingles in overlapping rows. */
function roofTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#9aa3a6"; g.fillRect(0, 0, w, h);
    const rows = 10, cols = 8, cw = w / cols, ch = h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) {
      const x = c * cw + (r % 2 ? cw / 2 : 0), y = r * ch, v = 200 + Math.floor(hash01(r * 17 + c, 71) * 55);
      g.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
      g.beginPath(); g.moveTo(x - cw / 2 + 1, y); g.lineTo(x - cw / 2 + 1, y + ch * 0.7); g.quadraticCurveTo(x, y + ch * 1.15, x + cw / 2 - 1, y + ch * 0.7); g.lineTo(x + cw / 2 - 1, y); g.fill();
      g.fillStyle = "rgba(0,0,0,0.16)"; g.fillRect(x - cw / 2, y + ch - 2, cw, 2);
    }
  }, { repeat: [1, 1] });
}

function woodTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#b3895e"; g.fillRect(0, 0, w, h);
    for (let p = 0; p < 8; p++) {
      const y = p * 32, v = 150 + Math.floor(hash01(p, 81) * 50);
      g.fillStyle = `rgb(${v},${Math.floor(v * 0.72)},${Math.floor(v * 0.48)})`; g.fillRect(0, y + 1, w, 30);
      g.strokeStyle = "rgba(90,55,30,0.35)"; g.lineWidth = 1;
      for (let l = 0; l < 6; l++) { g.beginPath(); g.moveTo(0, y + 4 + l * 5); g.bezierCurveTo(w * 0.3, y + 2 + l * 5 + hash01(p * 9 + l, 82) * 6, w * 0.7, y + 6 + l * 5, w, y + 4 + l * 5); g.stroke(); }
    }
  }, { repeat: [1, 1] });
}

function barkTexture() {
  return canvasTexture(128, 256, (g, w, h) => {
    g.fillStyle = "#6b5444"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 80; k++) { g.strokeStyle = k % 2 ? "rgba(40,28,20,0.5)" : "rgba(170,150,130,0.4)"; g.lineWidth = 2 + hash01(k, 91) * 3; const x = hash01(k, 92) * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.6, x + 3, h); g.stroke(); }
  }, { repeat: [1, 1] });
}

function rippleTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#6fb8c4"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 300; k++) {
      const x = hash01(k, 101) * w, y = hash01(k, 102) * h, l = 6 + hash01(k, 103) * 22;
      g.strokeStyle = k % 4 === 0 ? "rgba(255,255,255,0.8)" : k % 4 === 1 ? "rgba(200,245,250,0.55)" : "rgba(30,100,120,0.35)"; g.lineWidth = 1 + hash01(k, 104) * 1.6;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 2, y + l / 2, x, y + l); g.stroke();
      if (y + l > h) { g.beginPath(); g.moveTo(x, y - h); g.quadraticCurveTo(x + 2, y - h + l / 2, x, y - h + l); g.stroke(); }
    }
  }, { repeat: [1, 1], anisotropy: 8 });
}

/* ───────────── Shared materials (one set for the whole world) ───────────── */

export const TIME = { value: 0 };
export type Bucket = "rock" | "stone" | "flag" | "grass" | "roof" | "wood" | "bark" | "leaf" | "needle" | "paint" | "metal" | "flower" | "pane" | "crystal" | "glow" | "water";
type Mats = Record<Bucket, THREE.Material> & { tex: Record<string, THREE.Texture> };
let MATS: Mats | null = null;

/** Standard material whose emissive glow follows the vertex colours (crystals, flowers). */
function vertexGlow(params: THREE.MeshStandardMaterialParameters, glow: number) {
  const m = new THREE.MeshStandardMaterial({ ...params, vertexColors: true });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * ${glow.toFixed(2)};`); };
  return m;
}
/** Leaves sway in the wind (vertex shader; trunks stay put). */
function windy(m: THREE.MeshStandardMaterial, amp: number) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = TIME;
    s.vertexShader = "uniform float uTime;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n vec4 wpw = modelMatrix * vec4(position, 1.0);\n float sway = ${amp.toFixed(3)} * (0.6 + 0.4 * sin(wpw.y * 0.3));\n transformed.x += sin(uTime * 1.3 + wpw.x * 0.21 + wpw.z * 0.13) * sway;\n transformed.z += cos(uTime * 1.05 + wpw.x * 0.17) * sway * 0.7;`);
  };
  return m;
}

export function getMats(): Mats {
  if (MATS) return MATS;
  const tex = { stone: stoneTexture(), rock: rockTexture(), flag: flagTexture(), grass: grassTexture(), leaf: leafTexture(), roof: roofTexture(), wood: woodTexture(), bark: barkTexture(), ripple: rippleTexture() };
  Object.values(tex).forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
  MATS = {
    tex,
    stone: new THREE.MeshStandardMaterial({ map: tex.stone, vertexColors: true, roughness: 0.62, metalness: 0.02 }),
    rock: new THREE.MeshStandardMaterial({ map: tex.rock, vertexColors: true, roughness: 0.95, flatShading: true }),
    flag: new THREE.MeshStandardMaterial({ map: tex.flag, vertexColors: true, roughness: 0.85 }),
    grass: new THREE.MeshStandardMaterial({ map: tex.grass, vertexColors: true, roughness: 0.95 }),
    roof: new THREE.MeshStandardMaterial({ map: tex.roof, vertexColors: true, roughness: 0.55, metalness: 0.1 }),
    wood: new THREE.MeshStandardMaterial({ map: tex.wood, vertexColors: true, roughness: 0.75 }),
    bark: new THREE.MeshStandardMaterial({ map: tex.bark, vertexColors: true, roughness: 0.9 }),
    leaf: windy(new THREE.MeshStandardMaterial({ map: tex.leaf, vertexColors: true, roughness: 0.8, flatShading: true }), 0.06),
    needle: windy(new THREE.MeshStandardMaterial({ map: tex.leaf, vertexColors: true, roughness: 0.9, flatShading: true }), 0.025),
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.85 }),
    flower: vertexGlow({ roughness: 0.6 }, 0.18),
    pane: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.6, envMapIntensity: 1.4 }),
    crystal: vertexGlow({ roughness: 0.12, metalness: 0.15, flatShading: true, transparent: true, opacity: 0.9 }, 0.55),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    water: new THREE.MeshStandardMaterial({ map: tex.ripple, color: "#7cc9d4", roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.88, envMapIntensity: 1.6 }),
  };
  return MATS;
}

/* ───────────── The Kit: push geometry by bucket, merge once ───────────── */

/** Texture density for world-projected UVs (metres per texture repeat). */
const TILE: Partial<Record<Bucket, number>> = { rock: 12, stone: 3.2, flag: 3.4, grass: 6, roof: 2.2, wood: 2, bark: 1.5, leaf: 2.2, needle: 1.6, water: 10 };
const COLOR_CACHE = new Map<string, THREE.Color>();
const col = (c: string) => { let v = COLOR_CACHE.get(c); if (!v) { v = new THREE.Color(c); COLOR_CACHE.set(c, v); } return v; };

export class Kit {
  lists = new Map<Bucket, THREE.BufferGeometry[]>();
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private tmp = new THREE.Matrix4();
  private euler = new THREE.Euler();
  private quat = new THREE.Quaternion();
  /** Builds children in a local frame (translated, turned about Y, scaled). */
  at(x: number, y: number, z: number, ry: number, fn: () => void, scale = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(scale, scale, scale));
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn();
    this.stack.pop();
  }
  geo(bucket: Bucket, g: THREE.BufferGeometry, p: V3, colour = "#ffffff", r: V3 = [0, 0, 0], s: V3 = [1, 1, 1]) {
    const geom = g.index ? g.toNonIndexed() : g;
    if (geom !== g) g.dispose();
    this.quat.setFromEuler(this.euler.set(r[0], r[1], r[2]));
    this.tmp.compose(new THREE.Vector3(...p), this.quat, new THREE.Vector3(...s)).premultiply(this.stack[this.stack.length - 1]);
    geom.applyMatrix4(this.tmp);
    const c = col(colour), n = geom.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    geom.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    if (!geom.attributes.uv) geom.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (!geom.attributes.normal) geom.computeVertexNormals();
    let list = this.lists.get(bucket);
    if (!list) { list = []; this.lists.set(bucket, list); }
    list.push(geom);
  }
  box(bucket: Bucket, size: V3, p: V3, colour?: string, ry = 0) { this.geo(bucket, new THREE.BoxGeometry(...size), p, colour, [0, ry, 0]); }
  /** Thin rods get fewer sides and no end caps (they are never seen end-on): a large share of the triangle budget. */
  cyl(bucket: Bucket, rt: number, rb: number, h: number, p: V3, colour?: string, seg = 12, r: V3 = [0, 0, 0]) {
    const thin = Math.max(rt, rb) < 0.2;
    this.geo(bucket, new THREE.CylinderGeometry(rt, rb, h, thin ? Math.min(seg, 5) : seg, 1, thin), p, colour, r);
  }
  ball(bucket: Bucket, rad: number, p: V3, colour?: string, s: V3 = [1, 1, 1], detail = 1) { this.geo(bucket, new THREE.IcosahedronGeometry(rad, rad < 0.3 ? 0 : detail), p, colour, [0, 0, 0], s); }
  /** A thin beam between two points (rails, chains, struts). */
  beam(bucket: Bucket, a: V3, b: V3, r: number, colour?: string, seg = 5) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
    if (len < 1e-3) return;
    const g = new THREE.CylinderGeometry(r, r, len, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    this.geo(bucket, g, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], colour);
  }
  /** Merges each bucket and gives it world-projected UVs so textures tile evenly at any size. */
  finish() {
    const out = new Map<Bucket, THREE.BufferGeometry>();
    this.lists.forEach((list, bucket) => {
      const g = mergeGeometries(list, false);
      list.forEach((x) => x.dispose());
      if (!g) return;
      const tile = TILE[bucket];
      if (tile) {
        const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) {
          const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
          if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
          else if (ax >= az) uv.setXY(i, p.getZ(i) / tile, p.getY(i) / tile);
          else uv.setXY(i, p.getX(i) / tile, p.getY(i) / tile);
        }
      }
      g.computeBoundingSphere();
      out.set(bucket, g);
    });
    this.lists.clear();
    return out;
  }
}

const SHADOW_CASTERS = new Set<Bucket>(["rock", "stone", "roof", "wood", "bark", "leaf", "needle", "paint", "metal", "crystal"]);
/** Builds a Kit once on mount and draws it in one call per material (remount with a `key` to rebuild). */
export function KitMeshes({ build, shadows = true, name = "kit" }: { build: (k: Kit) => void; shadows?: boolean; name?: string }) {
  const [built] = useState(() => { const k = new Kit(); build(k); return k.finish(); });
  useEffect(() => () => built.forEach((g) => g.dispose()), [built]);
  const mats = getMats();
  return <>{[...built.entries()].map(([b, g]) => <mesh key={b} name={`${name}:${b}`} geometry={g} material={mats[b]} castShadow={shadows && SHADOW_CASTERS.has(b)} receiveShadow={b !== "glow"} />)}</>;
}

/** The valley never moves, so the sun's shadow map is drawn for the first frames (and again when the
 *  landmarks change) instead of every frame: the whole shadow pass drops out of the per-frame cost. */
export function BakedShadows({ version }: { version: string }) {
  const gl = useThree((s) => s.gl);
  const left = useRef(12);
  useEffect(() => { left.current = 12; }, [version]);
  useEffect(() => { gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; return () => { gl.shadowMap.autoUpdate = true; }; }, [gl]);
  useFrame(() => { if (left.current > 0) { left.current--; gl.shadowMap.needsUpdate = true; } });
  return null;
}

/** Ticks the shared wind clock and scrolls the water. Mount once. */
export function KitClock() {
  useFrame((_, delta) => {
    TIME.value += delta;
    const m = getMats();
    m.tex.ripple.offset.y -= delta * 0.07;
    m.tex.ripple.offset.x = Math.sin(TIME.value * 0.3) * 0.02;
  });
  return null;
}

/* ───────────── Sky: soft golden hour, tinted lilac by the Fog (never a solid purple) ───────────── */

const SKY_VERTEX = `varying vec3 vDir;void main(){vDir=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;}`;
const SKY_FRAGMENT = `uniform float uTime;uniform float uFog;uniform vec3 uSun;varying vec3 vDir;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
void main(){
 float y=vDir.y;
 vec3 top=vec3(.36,.58,.86),mid=vec3(.68,.8,.92),hor=vec3(1.,.83,.6),low=vec3(.9,.8,.66);
 vec3 c=mix(hor,mid,smoothstep(0.,.22,y));c=mix(c,top,smoothstep(.22,.75,y));c=mix(low,c,smoothstep(-.08,.02,y));
 float sd=max(dot(vDir,normalize(uSun)),0.);
 c+=vec3(1.,.78,.45)*pow(sd,6.)*.6+vec3(1.,.95,.8)*pow(sd,500.)*3.;
 vec2 uv=vDir.xz/(y+.12)*1.4+vec2(uTime*.005,0.);
 float cl=smoothstep(.5,.86,fbm(uv))*smoothstep(.02,.22,y);
 vec3 cloudCol=mix(vec3(1.,.95,.88),vec3(1.,.76,.55),pow(sd,2.)+.25*(1.-y));
 c=mix(c,cloudCol,cl*.75);
 vec3 lilac=mix(vec3(.62,.52,.82),vec3(.78,.7,.9),smoothstep(-.05,.5,1.-y));
 float swirl=fbm(vDir.xz*2.4+vec2(uTime*.015,-uTime*.01));
 lilac+=vec3(.12,.05,.16)*smoothstep(.5,.9,swirl);
 c=mix(c,lilac,uFog*.42);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

/** Points toward the sun: low in the south-west, so light pours up the valley onto the falls. */
export const SUN_DIR: V3 = [-0.42, 0.5, 0.76];
export function StatSky({ fog }: { fog: number }) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uFog: { value: fog }, uSun: { value: new THREE.Vector3(...SUN_DIR) } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, delta) => { uniforms.uTime.value += delta; uniforms.uFog.value = THREE.MathUtils.damp(uniforms.uFog.value, fog, 2, delta); });
  return <mesh scale={1400} renderOrder={-10}><sphereGeometry args={[1, 48, 24]} /><shaderMaterial uniforms={uniforms} vertexShader={SKY_VERTEX} fragmentShader={SKY_FRAGMENT} side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>;
}

/** Golden-hour light: one shadowed sun shining up the valley, sky fill, and a haze that leans lilac in the Fog. */
export function StatLights({ fog, focus = [0, 0, -80] }: { fog: number; focus?: V3 }) {
  const shown = useRef(fog);
  const sun = useRef<THREE.DirectionalLight>(null);
  const haze = useMemo(() => ({ clear: new THREE.Color("#efcf9f"), lost: new THREE.Color("#b7a6d6"), tmp: new THREE.Color() }), []);
  useFrame(({ scene }, delta) => {
    shown.current = THREE.MathUtils.damp(shown.current, fog, 2, delta);
    if (scene.fog instanceof THREE.Fog) { scene.fog.color.copy(haze.tmp.copy(haze.clear).lerp(haze.lost, shown.current * 0.7)); scene.fog.near = 90 - shown.current * 30; scene.fog.far = 760 - shown.current * 300; }
    if (sun.current) sun.current.intensity = 2.9 - shown.current * 0.9;
  });
  const target = useMemo(() => { const o = new THREE.Object3D(); o.position.set(...focus); return o; }, [focus]);
  const d = 230;
  return (
    <>
      <fog attach="fog" args={["#efcf9f", 90, 760]} />
      <hemisphereLight args={["#f2e2c6", "#86683f", 0.95]} />
      <ambientLight intensity={0.26} color="#ffe0b0" />
      <primitive object={target} />
      <directionalLight ref={sun} position={[focus[0] + SUN_DIR[0] * 260, focus[1] + SUN_DIR[1] * 260, focus[2] + SUN_DIR[2] * 260]} target={target} intensity={2.9} color="#ffc985" castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.05}
        shadow-camera-left={-d * 0.55} shadow-camera-right={d * 0.55} shadow-camera-top={d} shadow-camera-bottom={-d} shadow-camera-near={20} shadow-camera-far={620} />
      <directionalLight position={[80, 40, -120]} intensity={0.35} color="#bcd0ff" />
    </>
  );
}

/* ───────────── Ambient life: butterflies, birds, motes, banners ───────────── */

/** Butterflies flutter in loose loops around given spots (two instanced wings each). */
export function Butterflies({ spots, count = 28 }: { spots: V3[]; count?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const flies = useMemo(() => Array.from({ length: count }, (_, i) => ({ home: spots[i % spots.length], r: 1.5 + hash01(i, 1) * 3, speed: 0.4 + hash01(i, 2) * 0.6, phase: hash01(i, 3) * 6.28, h: 1 + hash01(i, 4) * 2.2, colour: ["#ffd166", "#ff8fab", "#7dd3fc", "#c4b5fd", "#ffffff", "#fb923c"][i % 6] })), [spots, count]);
  const geo = useMemo(() => new THREE.PlaneGeometry(0.34, 0.26).translate(0.17, 0, 0), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    const m = mesh.current; if (!m) return;
    flies.forEach((f, i) => { const c = new THREE.Color(f.colour); m.setColorAt(i * 2, c); m.setColorAt(i * 2 + 1, c); });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [flies]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }) => {
    const m = mesh.current; if (!m) return;
    const t = clock.elapsedTime;
    flies.forEach((f, i) => {
      const a = t * f.speed + f.phase, x = f.home[0] + Math.cos(a) * f.r + Math.sin(a * 2.3) * 0.6, z = f.home[2] + Math.sin(a * 1.3) * f.r, y = f.home[1] + f.h + Math.sin(a * 3.1) * 0.5;
      const flap = Math.sin(t * 18 + i) * 1.1;
      [1, -1].forEach((side, w) => {
        dummy.position.set(x, y, z); dummy.rotation.set(0, -a + (side < 0 ? Math.PI : 0), 0); dummy.rotateX(-Math.PI / 2); dummy.rotateY(side * flap);
        dummy.updateMatrix(); m.setMatrixAt(i * 2 + w, dummy.matrix);
      });
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[geo, undefined, count * 2]} frustumCulled={false}><meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} /></instancedMesh>;
}

/** Birds wheeling in the gorge, each flock facing the way it flies. */
export function Birds({ count = 14, centre = [0, 0, -80] as V3, radius = 70, height = 45 }: { count?: number; centre?: V3; radius?: number; height?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0.3, -0.9, 0.25, -0.1, 0, 0, -0.2, 0, 0, 0.3, 0.9, 0.25, -0.1, 0, 0, -0.2]), 3)); g.computeVertexNormals(); return g; }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }) => {
    const m = mesh.current; if (!m) return;
    for (let i = 0; i < count; i++) {
      const a = clock.elapsedTime * 0.1 + (i % 7) * 0.12 + Math.floor(i / 7) * 3, r = radius * (0.5 + 0.08 * (i % 7));
      dummy.position.set(centre[0] + Math.cos(a) * r * 0.45, height + (i % 3) * 2 + Math.sin(clock.elapsedTime + i) * 0.6, centre[2] + Math.sin(a) * r);
      // Velocity of (cos a * rx, sin a * rz) is (-sin a * rx, cos a * rz): face along it.
      dummy.rotation.set(0, Math.atan2(-Math.sin(a) * 0.45, Math.cos(a)), 0);
      const flap = 1 + Math.sin(clock.elapsedTime * 7 + i) * 0.5;
      dummy.scale.set(1.3, 1.3 * flap, 1.3);
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[geo, undefined, count]} frustumCulled={false}><meshBasicMaterial color="#3a3040" side={THREE.DoubleSide} /></instancedMesh>;
}

/** Drifting golden motes (pollen by day, fireflies in shade). One draw call. */
export function Sparkles({ area, count = 160, colour = "#ffe08a", size = 0.35, height = 5, base = 0.5 }: { area: [number, number, number, number]; count?: number; colour?: string; size?: number; height?: number; base?: number }) {
  const { geo, start } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { pos[i * 3] = area[0] + hash01(i, 111) * (area[1] - area[0]); pos[i * 3 + 1] = base + hash01(i, 112) * height; pos[i * 3 + 2] = area[2] + hash01(i, 113) * (area[3] - area[2]); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo: g, start: pos.slice() };
  }, [area, count, height, base]);
  const dot = useMemo(() => softDotTexture(), []);
  useEffect(() => () => { geo.dispose(); dot.dispose(); }, [geo, dot]);
  useFrame(({ clock }) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array, t = clock.elapsedTime;
    for (let i = 0; i < count; i++) { p[i * 3] = start[i * 3] + Math.sin(t * 0.4 + i) * 0.8; p[i * 3 + 1] = start[i * 3 + 1] + Math.sin(t * 0.7 + i * 1.7) * 0.5; p[i * 3 + 2] = start[i * 3 + 2] + Math.cos(t * 0.35 + i) * 0.8; }
    a.needsUpdate = true;
  });
  return <points geometry={geo} frustumCulled={false}><pointsMaterial map={dot} color={colour} size={size} sizeAttenuation transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>;
}

/** A long pennant banner on a slender pole that ripples (vertex wave). */
export function Pennant({ at, colour, height = 7, size = 1.2 }: { at: V3; colour: string; height?: number; size?: number }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size * 3, size, 16, 2).translate(size * 1.5, 0, 0);
    // Taper to a swallowtail point.
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (size * 3); p.setY(i, p.getY(i) * (1 - x * 0.75)); }
    return g;
  }, [size]);
  const base = useMemo(() => (geo.attributes.position.array as Float32Array).slice(), [geo]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array, t = clock.elapsedTime;
    for (let i = 0; i < a.count; i++) { const x = base[i * 3]; p[i * 3 + 2] = Math.sin(x * 1.6 - t * 4 + at[0]) * 0.22 * (x / size); p[i * 3 + 1] = base[i * 3 + 1] - x * 0.08; }
    a.needsUpdate = true; geo.computeVertexNormals();
  });
  return (
    <group position={at}>
      <mesh position={[0, height / 2, 0]} castShadow><cylinderGeometry args={[0.06, 0.09, height, 6]} /><meshStandardMaterial color="#efe9dc" roughness={0.4} /></mesh>
      <mesh position={[0, height + 0.2, 0]}><coneGeometry args={[0.14, 0.5, 6]} /><meshStandardMaterial color={ST.gold} metalness={0.9} roughness={0.25} /></mesh>
      <mesh geometry={geo} position={[0.05, height - size * 0.7, 0]}><meshStandardMaterial color={colour} side={THREE.DoubleSide} roughness={0.7} /></mesh>
    </group>
  );
}
