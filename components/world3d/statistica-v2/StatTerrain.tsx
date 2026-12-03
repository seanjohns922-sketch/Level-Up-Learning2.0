"use client";
// The gorge itself. A heightfield for the valley floor, terraces and cliff tops,
// a craggy curtain of grey rock for the cliff faces (with ledges where moss and trees grow), the river,
// plunge pools, and ribbon waterfalls with mist. Grass and rock blend by slope in one shader.
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import { shrub, tree } from "./StatBuild";
import { AUTUMN, getMats, TIME, type Kit } from "./StatKit";
import {
  FALLS_POOL, GREAT_FALLS, HEAD_C, HEAD_R, HEAD_Z, RIVER_HALF, RIVER_START_Z, WATER_Y, cx, fallPool, halfW, landHeight, rimHeight, riverX, smooth, wallDist, wallPoint,
  ledgeWidth, type Fall, type Ledge, type Pool, type Spring, type Terrain,
} from "./StatLayout";

/* ───────────── Slope-blended land material (grass on the flat, rock on the steep) ───────────── */

let LAND: THREE.MeshStandardMaterial | null = null;
function landMaterial() {
  if (LAND) return LAND;
  const mats = getMats();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrass = { value: mats.tex.grass };
    s.uniforms.uRock = { value: mats.tex.rock };
    s.vertexShader = "attribute vec3 aTint;\nattribute float aVar;\nattribute float aMoss;\nvarying vec3 vTint;\nvarying float vVar;\nvarying float vMoss;\nvarying vec3 vWP;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vTint = aTint; vVar = aVar; vMoss = aMoss; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = "uniform sampler2D uGrass;\nuniform sampler2D uRock;\nvarying vec3 vTint;\nvarying float vVar;\nvarying float vMoss;\nvarying vec3 vWP;\n" + s.fragmentShader.replace("#include <map_fragment>", `
  vec3 fN = normalize(cross(dFdx(vWP), dFdy(vWP)));
  float up = abs(fN.y);
  vec3 bw = pow(abs(fN), vec3(3.0)); bw /= (bw.x + bw.y + bw.z + 1e-4);
  vec3 rk = texture2D(uRock, vWP.zy * 0.075).rgb * bw.x + texture2D(uRock, vWP.xz * 0.075).rgb * bw.y + texture2D(uRock, vWP.xy * 0.075).rgb * bw.z;
  rk *= vec3(1.03, 1.0, 0.95) * (0.78 + 0.42 * vVar) * (0.88 + 0.16 * sin(vWP.y * 0.55 + sin(vWP.x * 0.04 + vWP.z * 0.03) * 2.0));
  // Moss and lichen creeping over damp ledges and the rock beside the falls.
  float mossN = 0.5 + 0.5 * sin(vWP.x * 0.21 + vWP.y * 0.33) * sin(vWP.z * 0.19 - vWP.y * 0.27);
  rk = mix(rk, vec3(0.42, 0.53, 0.27) * (0.75 + 0.5 * vVar), clamp(vMoss * (0.55 + 0.6 * mossN), 0.0, 0.85));
  vec3 gr = texture2D(uGrass, vWP.xz / 6.0).rgb * vTint;
  float g = smoothstep(0.72, 0.9, up);
  diffuseColor.rgb *= mix(rk, gr, g);`);
  };
  LAND = m;
  return m;
}

const C = (hex: string) => new THREE.Color(hex);
const GRASS_A = C("#ffffff"), GRASS_GOLD = C("#f2d38a"), GRASS_DEEP = C("#b8d39a"), BANK = C("#c8b590"), MOSS = C("#9bb66f"), RIM = C("#7f9660"), LITTER = C("#b59a64");
const vnoise = (x: number, z: number) => 0.5 + 0.25 * Math.sin(x * 0.07 + Math.sin(z * 0.05) * 2) + 0.25 * Math.sin(z * 0.09 + Math.cos(x * 0.06) * 2);

/** The valley floor, terraces and cliff tops as one heightfield. */
function heightfield(t: Terrain) {
  // Fine 2 m cells over the walkable valley, coarse cells over the far uplands (iPad triangle budget).
  const axis = (a: number, b: number, fineA: number, fineB: number, fine: number, coarse: number) => {
    const v: number[] = [];
    for (let x = a; x < fineA; x += coarse) v.push(x);
    for (let x = fineA; x < fineB; x += fine) v.push(x);
    for (let x = fineB; x <= b; x += coarse) v.push(x);
    return v;
  };
  const xs = axis(-170, 170, -56, 56, 2.5, 7), zs = axis(-330, 300, -244, 92, 2.5, 6);
  const nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3), tint = new Float32Array(nx * nz * 3), vari = new Float32Array(nx * nz);
  const c = new THREE.Color();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i], z = zs[j], o = j * nx + i, e = wallDist(x, z);
    const y = landHeight(t, x, z);
    pos.set([x, y, z], o * 3);
    const n = vnoise(x, z);
    if (e < -6) c.copy(RIM).lerp(LITTER, smooth(0.35, 0.75, n) * 0.7);
    else {
      c.copy(GRASS_A).lerp(GRASS_GOLD, smooth(0.45, 0.85, n) * 0.85).lerp(GRASS_DEEP, smooth(0.5, 0.15, n) * 0.5);
      const rd = Math.abs(x - riverX(z));
      if (z > RIVER_START_Z - 6) c.lerp(BANK, 1 - smooth(RIVER_HALF + 0.5, RIVER_HALF + 3, rd));
    }
    tint.set([c.r, c.g, c.b], o * 3);
    vari[o] = hash01(i * 7 + j * 13, 3);
  }
  const idx: number[] = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, d = a + nx, e2 = d + 1; idx.push(a, d, b, b, d, e2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
  g.setAttribute("aVar", new THREE.BufferAttribute(vari, 1));
  g.setAttribute("aMoss", new THREE.BufferAttribute(new Float32Array(nx * nz), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/* ───────────── The cliff curtain: one long strip around the gorge ───────────── */

/** The cliff foot as a line: up the west wall, round the head, back down the east wall. */
export function cliffLine(): { x: number; z: number; nx: number; nz: number; side: number; s: number }[] {
  const pts: { x: number; z: number; side: number }[] = [];
  // 1.6 m columns along the valley, 4 m beyond the mouth where it is only seen from afar.
  const stepAt = (z: number) => (z > 92 ? 4 : 1.6);
  for (let z = 300; z > HEAD_Z; z -= stepAt(z)) pts.push({ x: cx(z) - halfW(z), z, side: -1 });
  const arc = Math.round((Math.PI * HEAD_R) / 1.6);
  for (let a = 0; a <= arc; a++) { const phi = -Math.PI / 2 + (a / arc) * Math.PI; pts.push({ x: HEAD_C[0] + HEAD_R * Math.sin(phi), z: HEAD_Z - HEAD_R * Math.cos(phi), side: 0 }); }
  for (let z = HEAD_Z + 1.6; z <= 300; z += stepAt(z)) pts.push({ x: cx(z) + halfW(z), z, side: 1 });
  let s = 0;
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
    if (i > 0) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    // Inward normal (toward the valley) is the tangent turned left for this walking direction.
    return { ...p, nx: tz / l, nz: -tx / l, s };
  });
}

/** How far the rock face sits back from the cliff foot at arc length `s` and height `y`. Bands of
 *  overhanging rock end in ledges (where moss and trees take hold); vertical cracks split the face. */
const BAND = (s: number) => 11 + 5 * hash01(Math.floor(s / 40), 5);
export function faceRecess(s: number, y: number, wet: number, jitter = 0) {
  const a = 0.8 + 6 * smooth(0, 30, y);
  const n = 0.5 + 0.3 * Math.sin(s * 0.09 + y * 0.05) + 0.2 * Math.sin(s * 0.31 + y * 0.17) + jitter;
  const bandH = BAND(s), band = (y / bandH + 0.3 * Math.sin(s * 0.02)) % 1;
  // Each band leans out as it rises (an overhang), then steps back at its top: a ledge.
  const lean = 3.2 * Math.pow(1 - band, 1.4) * smooth(3, 10, y);
  const flute = 0.9 * Math.abs(Math.sin(s * 0.55 + Math.sin(y * 0.05) * 1.5)) * smooth(4, 20, y);
  const cell = Math.floor(s / 9), dc = Math.abs(s - cell * 9 - (0.2 + hash01(cell, 7) * 0.6) * 9);
  const crack = hash01(cell, 8) > 0.4 ? 2.6 * (1 - smooth(0, 1.1, dc)) * smooth(2, 10, y) : 0;
  const recess = 0.5 + a * n + lean + flute + crack;
  return recess * (1 - wet * 0.8) + wet * 0.9;
}
/** Ledge heights on the face at arc length s (tops of the overhang bands), below `top`. */
export function ledgeHeights(s: number, top: number) {
  const bandH = BAND(s), off = 0.3 * Math.sin(s * 0.02), out: number[] = [];
  for (let k = 1; k * bandH < top; k++) { const y = (k - off) * bandH; if (y > 8 && y < top - 6) out.push(y - 0.15); }
  return out;
}
const wetMask = (falls: Fall[], p: { z: number; side: number }) => falls.reduce((m, f) => (f.side === p.side ? Math.max(m, 1 - smooth(f.width * 0.6, f.width * 0.6 + 4, Math.abs(p.z - f.z))) : m), 0);
const greatMaskAt = (p: { x: number; z: number; side: number }) => (p.side === 0 ? 1 - smooth(GREAT_FALLS.width * 0.6, GREAT_FALLS.width * 0.6 + 5, Math.hypot(p.x - GREAT_FALLS.x, p.z - GREAT_FALLS.z)) : 0);

function curtain(falls: Fall[], springs: Spring[]) {
  const line = cliffLine(), rows = 34;
  const pos: number[] = [], tint: number[] = [], vari: number[] = [], moss: number[] = [];
  line.forEach((p, i) => {
    const top = rimHeight(p.z, p.side), fm = wetMask(falls, p), sm = wetMask(springs, p) * 0.6, greatMask = greatMaskAt(p);
    const notch = Math.max(fm * 3, greatMask * 9), wet = Math.max(fm, sm, greatMask);
    for (let r = 0; r <= rows; r++) {
      const last = r === rows, y = last ? top - notch + 0.4 : -2 + (r / (rows - 1)) * (top - notch + 2);
      const recess = last ? 10 : faceRecess(p.s, y, wet, 0.15 * (hash01(i * 97 + r, 2) - 0.5));
      pos.push(p.x - p.nx * recess, y, p.z - p.nz * recess);
      tint.push(MOSS.r, MOSS.g, MOSS.b);
      vari.push(0.35 + 0.65 * (0.5 + 0.5 * Math.sin(y * 0.4 + p.s * 0.02)) * hash01(i + r * 3, 4));
      const band = (y / BAND(p.s) + 0.3 * Math.sin(p.s * 0.02)) % 1;
      moss.push(Math.min(1, 0.9 * smooth(0.82, 0.98, band) + wet * 0.8 + 0.45 * (1 - smooth(0, 7, y)) + 0.35 * smooth(0.6, 0.9, hash01(Math.floor(p.s / 6) * 31 + Math.floor(y / 5), 9))));
    }
  });
  const idx: number[] = [], R = rows + 1;
  for (let i = 0; i < line.length - 1; i++) for (let r = 0; r < rows; r++) { const a = i * R + r, b = a + 1, c2 = a + R, d = c2 + 1; idx.push(a, b, c2, b, d, c2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3));
  g.setAttribute("aVar", new THREE.Float32BufferAttribute(vari, 1));
  g.setAttribute("aMoss", new THREE.Float32BufferAttribute(moss, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Trees, ferns and hanging vines rooted on the cliff ledges (skipping the falls and the cliff buildings). */
export function cliffFlora(k: Kit, falls: Fall[], springs: Spring[], ledges: Ledge[], tier: number) {
  const line = cliffLine();
  line.forEach((p, i) => {
    if (i % 2 || p.z < -236 || p.z > 92) return;
    if (wetMask(falls, p) > 0.02 || wetMask(springs, p) > 0.02 || greatMaskAt(p) > 0.02) return;
    const top = rimHeight(p.z, p.side);
    ledgeHeights(p.s, top).forEach((y, li) => {
      const n = i * 13 + li * 7;
      if (hash01(n, 61) > 0.16 + tier * 0.015) return;
      if (ledges.some((l) => l.side === p.side && Math.abs(l.z - p.z) < ledgeWidth(l) / 2 + 3 && Math.abs(l.y - y) < 18)) return;
      // Stand on the ledge: just in front of the face where the band below tops out.
      const rec = faceRecess(p.s, y - 0.4, 0) - 0.6, x = p.x - p.nx * rec, z = p.z - p.nz * rec, ry = Math.atan2(p.nx, p.nz);
      const kind = hash01(n, 62);
      if (kind < 0.5) tree(k, x, y - 0.3, z, "pine", 0.45 + hash01(n, 63) * 0.4, n, 0, true);
      else if (kind < 0.72) tree(k, x, y - 0.3, z, hash01(n, 64) > 0.5 ? "autumn" : "birch", 0.4 + hash01(n, 63) * 0.3, n, 0, true);
      else shrub(k, x, y - 0.3, z, n);
      // Ivy trailing down the overhang below.
      if (hash01(n, 65) > 0.45) for (let v = 0; v < 6; v++) k.ball("leaf", 0.32 - v * 0.03, [x + p.nx * 0.2 + Math.sin(ry) * (hash01(n + v, 66) - 0.5), y - 0.6 - v * 0.75, z + p.nz * 0.2 + Math.cos(ry) * (hash01(n + v, 66) - 0.5)], hash01(n, 67) > 0.5 ? "#6f8f3f" : AUTUMN[n % AUTUMN.length], [0.8, 1.4, 0.6], 0);
    });
  });
}

export function Gorge({ terrain, falls, springs }: { terrain: Terrain; falls: Fall[]; springs: Spring[] }) {
  const land = useMemo(() => heightfield(terrain), [terrain]);
  const rock = useMemo(() => curtain(falls, springs), [falls, springs]);
  useEffect(() => () => { land.dispose(); rock.dispose(); }, [land, rock]);
  const mat = landMaterial();
  return (
    <>
      <mesh geometry={land} material={mat} receiveShadow />
      <mesh geometry={rock} material={mat} receiveShadow castShadow />
    </>
  );
}

/* ───────────── Water: the river ribbon and the pools ───────────── */

export function riverGeometry(pools: Pool[]) {
  const geos: THREE.BufferGeometry[] = [];
  const pos: number[] = [], idx: number[] = [];
  const w = RIVER_HALF + 1.2;
  let n = 0;
  for (let z = RIVER_START_Z; z <= 300; z += 2) { const x = riverX(z); pos.push(x - w, WATER_Y, z, x + w, WATER_Y, z); if (n > 0) { const a = (n - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } n++; }
  const river = new THREE.BufferGeometry(); river.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); river.setIndex(idx); river.computeVertexNormals();
  geos.push(river);
  pools.forEach((p) => geos.push(new THREE.CircleGeometry(p.r + 0.6, 32).rotateX(-Math.PI / 2).translate(p.x, WATER_Y + 0.01, p.z)));
  return geos;
}

/* ───────────── Waterfalls: every ribbon in one mesh, with shared flowing streaks ───────────── */

function streakTexture() {
  return canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = "#8a9aa0"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 420; k++) {
      const x = hash01(k, 31) * w, y = hash01(k, 32) * h, l = 30 + hash01(k, 33) * 140;
      g.strokeStyle = k % 3 ? "rgba(255,255,255,0.75)" : "rgba(60,80,90,0.5)"; g.lineWidth = 1 + hash01(k, 34) * 4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (hash01(k, 35) - 0.5) * 4, y + l); g.stroke();
      if (y + l > h) { g.beginPath(); g.moveTo(x, y - h); g.lineTo(x, y - h + l); g.stroke(); }
    }
  }, { repeat: [1, 1] });
}

type Ribbon = { pts: THREE.Vector3[]; width: number; tangent: THREE.Vector3 };
/** Where a fall pours from (rim lip) to where it lands (pool surface), following the cliff. */
export function fallRibbons(falls: Fall[], springs: Spring[]): Ribbon[] {
  const out: Ribbon[] = [];
  const make = (x: number, z: number, nx: number, nz: number, top: number, width: number, pool: Pool) => {
    const pts: THREE.Vector3[] = [];
    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, y = top + (WATER_Y - top) * t;
      // Leaves the lip with a slight arc, then drops straight; the last few metres spread toward the pool.
      const out0 = 0.9 + Math.sin(Math.min(1, t * 4) * Math.PI / 2) * 1.6, spread = smooth(0.85, 1, t);
      const px = x + nx * out0, pz = z + nz * out0;
      pts.push(new THREE.Vector3(px + (pool.x - px) * spread * 0.35, y, pz + (pool.z - pz) * spread * 0.35));
    }
    out.push({ pts, width, tangent: new THREE.Vector3(-nz, 0, nx) });
  };
  falls.forEach((f) => {
    const [x, z] = wallPoint(f.side, f.z, 0);
    make(x, z, -f.side, 0, rimHeight(f.z, f.side) - 3, f.width, fallPool(f));
  });
  // Springs: from a crack partway up the face down to the scree at the foot.
  springs.forEach((f) => {
    const [x, z] = wallPoint(f.side, f.z, 0), [fx, fz] = wallPoint(f.side, f.z, 2.5);
    make(x, z, -f.side, 0, rimHeight(f.z, f.side) * f.topFrac, f.width, { x: fx, z: fz, r: 1 });
  });
  // The Great Falls at the head of the valley, flanked by two slimmer falls into the same pool.
  const gx = GREAT_FALLS.x, gz = GREAT_FALLS.z, nx = HEAD_C[0] - gx, nz = HEAD_C[1] - gz, l = Math.hypot(nx, nz);
  make(gx, gz, nx / l, nz / l, rimHeight(gz, 0) - 9, GREAT_FALLS.width, FALLS_POOL);
  const phi0 = Math.atan2(gx - HEAD_C[0], HEAD_C[1] - gz);
  [-0.62, 0.6].forEach((dp, i) => {
    const phi = phi0 + dp, hx = HEAD_C[0] + HEAD_R * Math.sin(phi), hz = HEAD_C[1] - HEAD_R * Math.cos(phi);
    make(hx, hz, -Math.sin(phi), Math.cos(phi), rimHeight(hz, 0) - 4 - i * 6, 4.5, FALLS_POOL);
  });
  return out;
}

function fallsGeometry(ribbons: Ribbon[]) {
  const pos: number[] = [], uv: number[] = [], len: number[] = [], wid: number[] = [], idx: number[] = [];
  let base = 0;
  ribbons.forEach((r) => {
    let d = 0;
    const total = r.pts.reduce((a, p, i) => a + (i ? p.distanceTo(r.pts[i - 1]) : 0), 0);
    r.pts.forEach((p, i) => {
      if (i) d += p.distanceTo(r.pts[i - 1]);
      const spread = 1 + smooth(0.8, 1, d / total) * 0.6;
      [-1, 1].forEach((s) => { pos.push(p.x + r.tangent.x * s * r.width * 0.5 * spread, p.y, p.z + r.tangent.z * s * r.width * 0.5 * spread); uv.push((s + 1) / 2, d); len.push(d / total); wid.push(r.width / 4); });
      if (i) { const a = base + (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    });
    base += r.pts.length * 2;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aLen", new THREE.Float32BufferAttribute(len, 1));
  g.setAttribute("aW", new THREE.Float32BufferAttribute(wid, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

const FALL_VERT = `attribute float aLen;attribute float aW;varying vec2 vUv;varying float vLen;varying float vW;
#include <fog_pars_vertex>
void main(){vUv=uv;vLen=aLen;vW=aW;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const FALL_FRAG = `uniform sampler2D uTex;uniform float uTime;varying vec2 vUv;varying float vLen;varying float vW;
#include <fog_pars_fragment>
void main(){
 float u=vUv.x*vW;
 float a=texture2D(uTex,vec2(u,(vUv.y-uTime*9.0)/18.0)).r;
 float b=texture2D(uTex,vec2(u*1.7+.3,(vUv.y-uTime*13.0)/26.0)).r;
 float s=a*.6+b*.5;
 float edge=smoothstep(0.,.12,vUv.x)*smoothstep(1.,.88,vUv.x);
 vec3 col=mix(vec3(.74,.86,.9),vec3(1.),smoothstep(.3,.85,s));
 col=mix(col,vec3(1.),smoothstep(.82,1.,vLen)*.8);
 float alpha=(.68+.32*s)*smoothstep(0.,.04,vLen)*(.4+.6*edge);
 gl_FragColor=vec4(col,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
}`;

/** All the waterfalls (one draw call), plus their rising mist (one draw call). */
export function Waterfalls({ falls, springs }: { falls: Fall[]; springs: Spring[] }) {
  const ribbons = useMemo(() => fallRibbons(falls, springs), [falls, springs]);
  const geo = useMemo(() => fallsGeometry(ribbons), [ribbons]);
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTex: { value: null }, uTime: { value: 0 } }]), vertexShader: FALL_VERT, fragmentShader: FALL_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true }), []);
  const tex = useMemo(() => { const t = streakTexture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }, []);
  useEffect(() => { mat.uniforms.uTex.value = tex; }, [mat, tex]);
  // Mist: puffs rising and spreading from the foot of every fall.
  const mist = useMemo(() => {
    const per = 26, pos: number[] = [], seed: number[] = [], size: number[] = [];
    ribbons.forEach((r, ri) => {
      const foot = r.pts[r.pts.length - 1], big = r.width > 10, thin = r.width < 2;
      for (let k = 0; k < (big ? per * 1.2 : thin ? 8 : per); k++) { pos.push(foot.x + r.tangent.x * (hash01(ri * 100 + k, 41) - 0.5) * r.width, WATER_Y, foot.z + r.tangent.z * (hash01(ri * 100 + k, 41) - 0.5) * r.width); seed.push(hash01(ri * 100 + k, 42)); size.push((big ? 10 : 6) + r.width * (big ? 0.35 : 0.8)); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
    g.setAttribute("aSize", new THREE.Float32BufferAttribute(size, 1));
    g.computeBoundingSphere();
    return g;
  }, [ribbons]);
  const dot = useMemo(() => softDotTexture(), []);
  const mistMat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDot: { value: null }, uScale: { value: 400 } },
    vertexShader: `attribute float aSeed;attribute float aSize;uniform float uTime;uniform float uScale;varying float vA;
      void main(){float t=fract(uTime*.12+aSeed);vec3 p=position;p.y+=t*7.0;p.x+=sin(aSeed*40.+uTime*.3)*t*4.;p.z+=cos(aSeed*30.+uTime*.25)*t*4.;
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=aSize*(0.5+t)*uScale/-mv.z;vA=(1.-t)*smoothstep(0.,.15,t)*.34;}`,
    fragmentShader: `uniform sampler2D uDot;varying float vA;void main(){vec4 c=texture2D(uDot,gl_PointCoord);gl_FragColor=vec4(vec3(1.),c.a*vA);}`,
    transparent: true, depthWrite: false,
  }), []);
  useEffect(() => { mistMat.uniforms.uDot.value = dot; }, [mistMat, dot]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); tex.dispose(); mist.dispose(); dot.dispose(); mistMat.dispose(); }, [geo, mat, tex, mist, dot, mistMat]);
  useFrame(({ size }) => { mat.uniforms.uTime.value = TIME.value; mistMat.uniforms.uTime.value = TIME.value; mistMat.uniforms.uScale.value = size.height * 0.9; });
  return (
    <>
      <mesh geometry={geo} material={mat} renderOrder={2} frustumCulled={false} />
      <points geometry={mist} material={mistMat} renderOrder={3} frustumCulled={false} />
    </>
  );
}

/** Soft golden mist lying in the gorge: low over the river and pooled at the cliff feet (one draw call). */
export function GorgeMist() {
  const geo = useMemo(() => {
    const pos: number[] = [], seed: number[] = [], size: number[] = [];
    for (let i = 0; i < 150; i++) {
      // Kept off the Great Falls pool so the Great Hall stays crisp.
      const z = -192 + hash01(i, 51) * 264, onRiver = i % 3 !== 0, side = hash01(i, 52) > 0.5 ? 1 : -1;
      const x = onRiver ? riverX(z) + (hash01(i, 53) - 0.5) * 22 : wallPoint(side as -1 | 1, z, 4 + hash01(i, 53) * 6)[0];
      pos.push(x, 0.6 + hash01(i, 54) * (onRiver ? 4 : 14), z); seed.push(hash01(i, 55)); size.push(22 + hash01(i, 56) * 26);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
    g.setAttribute("aSize", new THREE.Float32BufferAttribute(size, 1));
    g.computeBoundingSphere();
    return g;
  }, []);
  const dot = useMemo(() => softDotTexture(), []);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDot: { value: null }, uScale: { value: 400 } },
    vertexShader: `attribute float aSeed;attribute float aSize;uniform float uTime;uniform float uScale;varying float vA;
      void main(){vec3 p=position;p.x+=sin(uTime*.04+aSeed*30.)*5.;p.z+=cos(uTime*.03+aSeed*20.)*4.;p.y+=sin(uTime*.12+aSeed*9.)*.5;
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(aSize*uScale/-mv.z,700.);vA=.09*smoothstep(8.,30.,-mv.z);}`,
    fragmentShader: `uniform sampler2D uDot;varying float vA;void main(){vec4 c=texture2D(uDot,gl_PointCoord);gl_FragColor=vec4(1.,.95,.86,c.a*vA);}`,
    transparent: true, depthWrite: false,
  }), []);
  useEffect(() => { mat.uniforms.uDot.value = dot; }, [mat, dot]);
  useEffect(() => () => { geo.dispose(); dot.dispose(); mat.dispose(); }, [geo, dot, mat]);
  useFrame(({ size }) => { mat.uniforms.uTime.value = TIME.value; mat.uniforms.uScale.value = size.height * 0.9; });
  return <points geometry={geo} material={mat} renderOrder={3} frustumCulled={false} />;
}
