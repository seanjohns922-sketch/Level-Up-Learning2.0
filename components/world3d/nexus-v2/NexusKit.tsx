"use client";
// The building kit for the fully 3D Number Nexus. No panoramas: the sky, skyline,
// circuit streets, number screens and landmarks are all built here, inspired by the painted
// level backgrounds (Ground/L1 circuit halls, L3 aurora skyline, L4 skyways, L5 core, L6 spire).
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";

export type V3 = [number, number, number];
export const NX = {
  teal: "#22d3c5",
  pale: "#99f6e4",
  cyan: "#38bdf8",
  amber: "#f6c453",
  warm: "#ffcf7a",
  dark: "#0a1a1f",
  metal: "#12292f",
  plaza: "#1b3337",
  fogPurple: "#8b5cf6",
} as const;

/* ───────────── Sky: night gradient, stars and moving aurora (shader, no image) ───────────── */

const SKY_VERTEX = `varying vec3 vDir;void main(){vDir=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;}`;
const SKY_FRAGMENT = `uniform float uTime;uniform float uFog;uniform vec3 uTop;uniform vec3 uHorizon;uniform vec3 uBottom;uniform vec3 uA1;uniform vec3 uA2;uniform vec3 uFogTint;varying vec3 vDir;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){
 float y=vDir.y;
 vec3 c=mix(uHorizon,uTop,smoothstep(0.,.55,y));
 c=mix(uBottom,c,smoothstep(-.12,.03,y));
 float s=hash(floor(vDir*420.));
 c+=vec3(step(.9972,s)*smoothstep(.06,.35,y))*(.6+.4*sin(uTime*2.+s*90.));
 float az=atan(vDir.x,vDir.z);
 float band=sin(az*2.6+uTime*.04+sin(az*6.+uTime*.09)*.7);
 float curtain=smoothstep(.15,1.,band)*smoothstep(.06,.26,y)*(1.-smoothstep(.32,.68,y));
 float rays=.55+.45*sin(az*70.+uTime*.25+y*8.);
 c+=mix(uA1,uA2,smoothstep(.1,.5,y))*curtain*rays*(1.-uFog*.7)*.7;
 c=mix(c,uFogTint,uFog*.55*smoothstep(-.1,.5,1.-y));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

export function NexusSky({ fog = 0, warm = false }: { fog?: number; warm?: boolean }) {
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uFog: { value: fog },
    uTop: { value: new THREE.Color("#020b12") }, uHorizon: { value: new THREE.Color(warm ? "#16484a" : "#0c3438") }, uBottom: { value: new THREE.Color("#02080b") },
    uA1: { value: new THREE.Color("#2ee6a8") }, uA2: { value: new THREE.Color("#2b8cff") }, uFogTint: { value: new THREE.Color("#4a2a86") },
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, delta) => {
    uniforms.uTime.value += delta;
    uniforms.uFog.value = THREE.MathUtils.damp(uniforms.uFog.value, fog, 2, delta);
  });
  return <mesh scale={600} renderOrder={-10}><sphereGeometry args={[1, 48, 24]} /><shaderMaterial uniforms={uniforms} vertexShader={SKY_VERTEX} fragmentShader={SKY_FRAGMENT} side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>;
}

/* ───────────── Circuit streets ───────────── */

export function circuitTexture(repeat: [number, number] = [16, 16]) {
  return canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = "#061317"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#0d262b"; g.lineWidth = 2;
    for (let i = 0; i <= w; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    g.lineCap = "round"; g.lineJoin = "round";
    for (let t = 0; t < 46; t++) {
      let x = Math.round(hash01(t, 3) * 32) * 32, y = Math.round(hash01(t, 7) * 32) * 32;
      const bright = hash01(t, 11) > 0.55;
      g.strokeStyle = bright ? "#3ff2df" : "#178a84"; g.lineWidth = bright ? 4 : 3;
      g.shadowColor = "#22d3c5"; g.shadowBlur = bright ? 10 : 0;
      g.beginPath(); g.moveTo(x, y);
      let dir = Math.floor(hash01(t, 13) * 8);
      for (let s = 0; s < 6; s++) {
        const len = (2 + Math.floor(hash01(t * 7 + s, 17) * 5)) * 32;
        const ang = (dir * Math.PI) / 4;
        x += Math.round(Math.cos(ang)) * len; y += Math.round(Math.sin(ang)) * len;
        g.lineTo(x, y);
        dir = (dir + (hash01(t + s, 19) > 0.5 ? 1 : 7)) % 8;
      }
      g.stroke();
      g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(x, y, bright ? 9 : 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#061317"; g.beginPath(); g.arc(x, y, bright ? 4 : 3, 0, Math.PI * 2); g.fill();
    }
    g.shadowBlur = 0;
  }, { repeat, anisotropy: 8 });
}

/* ───────────── Towers: many building types and window styles (baked into a few draw calls) ───────────── */

export type TowerKind = "box" | "setback" | "cyl" | "glass" | "lshape" | "apart" | "podium";
export type Tower = { x: number; z: number; w: number; d: number; h: number; ry?: number; spire?: boolean; accent?: 0 | 1 | 2; panel?: number; faceCentre?: boolean; kind?: TowerKind; win?: number };

/** Window styles: 0 warm grid · 1 ribbon strips · 2 vertical fins · 3 glass curtain wall · 4 neon · 5 homes · 6 sleepy office · 7 shop fronts. u/v = metres per texture tile. */
const WIN_STYLES = [
  { u: 11, v: 20, cols: 16, rows: 24 }, { u: 14, v: 20, cols: 16, rows: 14 }, { u: 10, v: 20, cols: 10, rows: 20 }, { u: 12, v: 20, cols: 12, rows: 20 },
  { u: 11, v: 20, cols: 16, rows: 24 }, { u: 10, v: 24, cols: 8, rows: 10 }, { u: 11, v: 20, cols: 16, rows: 24 }, { u: 12, v: 5, cols: 4, rows: 1 },
] as const;

type Cell = [number, number, number, number, string, number?];
const recolour = (c: Cell, colour: string): Cell => [c[0], c[1], c[2], c[3], colour];
function styleTextures(style: number) {
  const { cols, rows } = WIN_STYLES[style];
  const W = 256, H = style === 7 ? 128 : 512, cw = W / cols, ch = H / rows;
  const unlit: Cell[] = [], lit: Cell[] = [];
  let facade = "#0b1b21", glass = "#11272e";
  let pre: ((g: CanvasRenderingContext2D) => void) | null = null, post: ((g: CanvasRenderingContext2D, glow: boolean) => void) | null = null;
  const h = (k: number, s: number) => hash01(k + style * 7919, s);
  const pick = <T,>(k: number, list: readonly T[]) => list[Math.floor(h(k, 7.7) * list.length)];
  const grid = (insetX: number, insetY: number, chance: (r: number, c: number) => boolean, colours: readonly string[]) => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cell: Cell = [c * cw + insetX, r * ch + insetY, cw - insetX * 2, ch - insetY * 2, ""];
      if (chance(r, c)) lit.push(recolour(cell, pick(r * cols + c, colours))); else unlit.push(cell);
    }
  };
  switch (style) {
    case 0: grid(3.5, 4, (r, c) => h(r * cols + c, 5.1) < 0.14 + h(Math.floor(r / 3) * 31 + Math.floor(c / 4), 8.3) * 0.32, ["#ffd27e", "#ffb85c", "#ffd27e", "#7cf3e6"]); break;
    case 1: {
      facade = "#26363c"; glass = "#0f2128";
      for (let r = 0; r < rows; r++) {
        const y = r * ch + ch * 0.22, bh = ch * 0.56;
        unlit.push([0, y, W, bh, ""]);
        for (let c = 0; c < cols;) { const len = 1 + Math.floor(h(r * 97 + c, 2.2) * 5); if (h(r * 89 + c, 3.3) < 0.42) lit.push([c * cw, y, len * cw, bh, pick(r * 7 + c, ["#e6f4ff", "#fff1c9", "#e6f4ff"])]); c += len; }
      }
      post = (g) => { g.fillStyle = "#0b171b"; for (let c = 0; c <= cols; c++) g.fillRect(c * cw - 1, 0, 2, H); };
      break;
    }
    case 2: facade = "#0c2026"; glass = "#0f2d35"; grid(cw * 0.18, 1.5, (r, c) => h(r * cols + c, 4.1) < 0.1 + h(c, 3.3) * 0.42, ["#5eead4", "#a5f3fc", "#e0f2fe"]); break;
    case 3: {
      facade = "#0d3550"; glass = "#0d3550";
      pre = (g) => {
        const grad = g.createLinearGradient(0, 0, W, H); grad.addColorStop(0, "#123f60"); grad.addColorStop(0.5, "#0a2a44"); grad.addColorStop(1, "#16547a");
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        g.fillStyle = "rgba(160,220,255,0.10)"; for (let k = 0; k < 3; k++) { g.beginPath(); const x = h(k, 1.1) * W; g.moveTo(x, 0); g.lineTo(x + 40, 0); g.lineTo(x - 80, H); g.lineTo(x - 120, H); g.fill(); }
      };
      for (let r = 0; r < rows; r++) {
        if (h(r, 6.6) < 0.2) lit.push([0, r * ch + 2, W, ch - 4, "#a5e8ff", 0.6]);
        else for (let c = 0; c < cols; c++) if (h(r * cols + c, 6.9) < 0.07) lit.push([c * cw + 1, r * ch + 2, cw - 2, ch - 4, "#fff7d6"]);
      }
      post = (g) => { g.fillStyle = "#06192a"; for (let c = 0; c <= cols; c++) g.fillRect(c * cw - 1, 0, 2, H); for (let r = 0; r <= rows; r++) g.fillRect(0, r * ch - 1, W, 2); };
      break;
    }
    case 4: facade = "#110d1f"; glass = "#1a1530"; grid(3.5, 4, (r, c) => h(r * cols + c, 5.3) < 0.08 + h(Math.floor(r / 4) * 17 + Math.floor(c / 3), 8.8) * 0.26, ["#f472b6", "#c084fc", "#67e8f9", "#fde047"]); break;
    case 5: {
      facade = "#3a3540"; glass = "#1b2230";
      grid(cw * 0.22, ch * 0.24, (r, c) => h(r * cols + c, 5.5) < 0.48, ["#ffcf87", "#ffe2a8", "#ff9f68", "#ffcf87"]);
      post = (g, glow) => { if (glow) return; g.fillStyle = "#57505c"; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) g.fillRect(c * cw + cw * 0.17, r * ch + ch * 0.76, cw * 0.66, 3); };
      break;
    }
    case 6: {
      facade = "#091316"; glass = "#0e1d22";
      for (let r = 0; r < rows; r++) {
        const full = h(r, 9.9) < 0.08;
        for (let c = 0; c < cols; c++) { const cell: Cell = [c * cw + 3.5, r * ch + 4, cw - 7, ch - 8, ""]; if (full) lit.push(recolour(cell, "#fde9b0")); else if (h(r * cols + c, 9.1) < 0.05) lit.push(recolour(cell, "#f1f5f9")); else unlit.push(cell); }
      }
      break;
    }
    default: {
      facade = "#1a1a1f";
      for (let c = 0; c < cols; c++) { lit.push([c * cw + 6, 34, cw - 12, H - 40, pick(c, ["#fff3d6", "#fde7c0", "#e0f7ff"])]); lit.push([c * cw + 4, 6, cw - 8, 22, pick(c + 9, ["#f472b6", "#38bdf8", "#facc15", "#34d399"])]); }
    }
  }
  const fill = (g: CanvasRenderingContext2D, [x, y, w, hh, colour, a]: Cell) => { g.globalAlpha = a ?? 1; g.fillStyle = colour; g.fillRect(x, y, w, hh); g.globalAlpha = 1; };
  const opts = { repeat: [1, 1] as [number, number], anisotropy: 8 };
  const base = canvasTexture(W, H, (g) => {
    g.fillStyle = facade; g.fillRect(0, 0, W, H); pre?.(g);
    if (style !== 3) unlit.forEach((c) => fill(g, recolour(c, glass)));
    lit.forEach((c) => fill(g, c)); post?.(g, false);
  }, opts);
  const glow = canvasTexture(W, H, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, W, H); lit.forEach((c) => fill(g, c)); post?.(g, true); }, opts);
  return { base, glow };
}

function windowBox(w: number, h: number, d: number, seed: number, style = 0) {
  const { u, v, cols, rows } = WIN_STYLES[style];
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  const uo = Math.floor(hash01(seed, 1.3) * cols) / cols, vo = Math.floor(hash01(seed, 4.4) * rows) / rows;
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * (dims[f][0] / u) + uo, uv.getY(i) * (dims[f][1] / v) + vo); }
  return g;
}

function windowCyl(r: number, h: number, seed: number, style: number) {
  const { u, v, cols, rows } = WIN_STYLES[style];
  const g = new THREE.CylinderGeometry(r, r, h, 28, 1, true);
  const uv = g.attributes.uv as THREE.BufferAttribute, circ = Math.PI * 2 * r;
  const uo = Math.floor(hash01(seed, 1.7) * cols) / cols, vo = Math.floor(hash01(seed, 4.9) * rows) / rows;
  const reps = Math.max(1, Math.round(circ / u));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * reps + uo, uv.getY(i) * (h / v) + vo);
  return g;
}

function tinted(g: THREE.BufferGeometry, colour: string) {
  const c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}

const place = (g: THREE.BufferGeometry, m: THREE.Matrix4, x: number, y: number, z: number, ry = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z).premultiply(m));
const AWNINGS = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#ec4899", "#14b8a6", "#a855f7"];
const Box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

export function TowerField({ towers, accents = [NX.teal, NX.cyan, NX.amber], extraPanels = [] }: { towers: Tower[]; accents?: [string, string, string]; extraPanels?: PanelSpec[] }) {
  const built = useMemo(() => {
    const win: THREE.BufferGeometry[][] = WIN_STYLES.map(() => []);
    const dark: THREE.BufferGeometry[] = [], light: THREE.BufferGeometry[] = [], tips: THREE.BufferGeometry[] = [], awn: THREE.BufferGeometry[] = [], garden: THREE.BufferGeometry[] = [];
    const accent: THREE.BufferGeometry[][] = [[], [], []];
    towers.forEach((t, i) => {
      const ry = t.ry ?? Math.atan2(-t.x, -t.z);
      const m = new THREE.Matrix4().makeRotationY(ry).setPosition(t.x, 0, t.z);
      const a = accent[t.accent ?? (i % 3 as 0 | 1 | 2)];
      const kind = t.kind ?? "box";
      const style = t.win ?? (kind === "glass" ? 3 : kind === "apart" ? 5 : 0);
      const W = win[style];
      const put = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z: number, r = 0) => list.push(place(g, m, x, y, z, r));
      let top = t.h + 0.7, tw = t.w, td = t.d, oz = 0;
      const plinth = () => put(dark, Box(t.w + 0.6, 1.2, t.d + 0.6), 0, 0.6, 0);
      const corners = (hh: number, d = t.d, z = 0) => [-1, 1].forEach((s) => put(a, Box(0.2, hh * 0.92, 0.2), s * (t.w / 2 + 0.05), hh * 0.46, z + d / 2 + 0.05));
      switch (kind) {
        case "setback": {
          let y = 0, w = t.w, d = t.d;
          [0.42, 0.26, 0.18, 0.14].forEach((f, k) => {
            const hh = t.h * f;
            put(W, windowBox(w, hh, d, i * 7 + k, style), 0, y + hh / 2, 0);
            put(dark, Box(w + 0.6, 0.5, d + 0.6), 0, y + hh + 0.25, 0);
            put(a, Box(w + 0.66, 0.14, d + 0.66), 0, y + hh + 0.02, 0);
            y += hh + 0.5; tw = w; td = d; w *= 0.76; d *= 0.76;
          });
          plinth(); top = y; break;
        }
        case "cyl": {
          const r = Math.min(t.w, t.d) / 2;
          put(W, windowCyl(r, t.h, i, style), 0, t.h / 2, 0);
          put(dark, new THREE.CylinderGeometry(r + 0.35, r + 0.35, 0.7, 28), 0, t.h + 0.35, 0);
          put(dark, new THREE.CylinderGeometry(r + 0.5, r + 0.5, 1.2, 28), 0, 0.6, 0);
          for (let y = 10; y < t.h - 3; y += 10) put(a, new THREE.CylinderGeometry(r + 0.08, r + 0.08, 0.14, 28, 1, true), 0, y, 0);
          put(dark, new THREE.SphereGeometry(r * 0.85, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, t.h + 0.7, 0);
          top = t.h + 0.7 + r * 0.85; tw = td = r * 0.5; break;
        }
        case "glass": {
          const ch = Math.min(12, t.h * 0.18);
          put(W, windowBox(t.w, t.h, t.d, i, style), 0, t.h / 2, 0);
          put(W, windowBox(t.w, ch, t.d * 0.55, i + 900, style), 0, t.h + ch / 2, -t.d * 0.22);
          put(dark, Box(t.w + 0.3, 0.5, t.d + 0.3), 0, t.h + 0.25, 0);
          plinth();
          [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => { const hh = t.h + (sz < 0 ? ch : 0); put(a, Box(0.16, hh, 0.16), sx * (t.w / 2 + 0.05), hh / 2, sz * (t.d / 2 + 0.05)); }));
          top = t.h + ch; tw = t.w * 0.5; td = t.d * 0.4; oz = -t.d * 0.22; break;
        }
        case "lshape": {
          const h2 = t.h * (0.42 + hash01(i, 8.8) * 0.3);
          put(W, windowBox(t.w, t.h, t.d * 0.5, i, style), 0, t.h / 2, -t.d * 0.25);
          put(W, windowBox(t.w * 0.5, h2, t.d * 0.5, i + 300, style), -t.w * 0.25, h2 / 2, t.d * 0.25);
          plinth();
          put(dark, Box(t.w * 0.5 + 0.4, 0.6, t.d * 0.5 + 0.4), -t.w * 0.25, h2 + 0.3, t.d * 0.25);
          put(garden, Box(t.w * 0.5 - 1.2, 0.5, t.d * 0.5 - 1.2), -t.w * 0.25, h2 + 0.85, t.d * 0.25);
          put(dark, Box(t.w + 0.4, 0.7, t.d * 0.5 + 0.4), 0, t.h + 0.35, -t.d * 0.25);
          corners(t.h, t.d * 0.5, -t.d * 0.25);
          td = t.d * 0.5; oz = -t.d * 0.25; break;
        }
        case "apart": {
          put(W, windowBox(t.w, t.h, t.d, i, style), 0, t.h / 2, 0);
          plinth(); put(dark, Box(t.w + 0.4, 0.7, t.d + 0.4), 0, t.h + 0.35, 0);
          for (let y = 3.6; y < Math.min(t.h - 1.5, 30); y += 2.4) {
            put(light, Box(t.w * 0.84, 0.16, 1.1), 0, y, t.d / 2 + 0.55);
            put(dark, Box(t.w * 0.84, 0.55, 0.05), 0, y + 0.36, t.d / 2 + 1.08);
          }
          if (!t.spire) put(light, new THREE.CylinderGeometry(1, 1, 2.2, 10), t.w * 0.25, t.h + 1.8, -t.d * 0.2);
          break;
        }
        case "podium": {
          const ph = 5, tw2 = t.w * 0.78, td2 = t.d * 0.78, th = Math.max(4, t.h - ph);
          put(win[7], windowBox(t.w + 1, ph, t.d + 1, i, 7), 0, ph / 2, 0);
          put(dark, Box(t.w + 1.4, 0.5, t.d + 1.4), 0, ph + 0.25, 0);
          put(W, windowBox(tw2, th, td2, i + 77, style), 0, ph + 0.5 + th / 2, 0);
          put(dark, Box(tw2 + 0.4, 0.7, td2 + 0.4), 0, ph + 0.5 + th + 0.35, 0);
          const col = AWNINGS[Math.floor(hash01(i, 5.5) * AWNINGS.length)];
          put(awn, tinted(Box(t.w + 1, 0.16, 1.6).rotateX(0.24), col), 0, 3.5, (t.d + 1) / 2 + 0.75);
          put(awn, tinted(Box(1.6, 0.16, t.d + 1).rotateZ(-0.24), col), (t.w + 1) / 2 + 0.75, 3.5, 0);
          put(awn, tinted(Box(1.6, 0.16, t.d + 1).rotateZ(0.24), col), -(t.w + 1) / 2 - 0.75, 3.5, 0);
          corners(ph + th, td2, 0);
          top = ph + 0.5 + th + 0.7; tw = tw2; td = td2; break;
        }
        default: {
          put(W, windowBox(t.w, t.h, t.d, i, style), 0, t.h / 2, 0);
          put(dark, Box(t.w + 0.4, 0.7, t.d + 0.4), 0, t.h + 0.35, 0);
          plinth();
          if (t.h > 28) {
            const uh = t.h * 0.3, uw = t.w * 0.66, ud = t.d * 0.66;
            put(W, windowBox(uw, uh, ud, i + 500, style), 0, top + uh / 2, 0);
            put(dark, Box(uw + 0.3, 0.6, ud + 0.3), 0, top + uh + 0.3, 0);
            put(a, Box(t.w + 0.5, 0.18, t.d + 0.5), 0, top - 0.1, 0);
            top += uh + 0.6; tw = uw; td = ud;
          }
          corners(t.h);
          for (let y = 12; y < t.h - 4; y += 12 + Math.floor(hash01(i, 2) * 2) * 6) put(a, Box(t.w + 0.12, 0.12, t.d + 0.12), 0, y, 0);
        }
      }
      if (t.spire) {
        const r = Math.min(tw, td) * 0.36, sh = Math.max(4, t.h * 0.2);
        put(dark, new THREE.ConeGeometry(r, sh, kind === "cyl" ? 12 : 4, 1).rotateY(Math.PI / 4), 0, top + sh / 2, oz);
        put(dark, new THREE.CylinderGeometry(0.12, 0.12, 7, 5), 0, top + sh + 3, oz);
        put(tips, Box(0.5, 0.5, 0.5), 0, top + sh + 6.6, oz);
      } else if (kind !== "cyl") {
        put(dark, Box(tw * 0.4, 1.6, td * 0.4), 0, top + 0.8, oz);
        if (hash01(i, 6) > 0.5) { put(dark, new THREE.CylinderGeometry(0.1, 0.1, 5, 5), tw * 0.25, top + 2.5, oz); put(tips, Box(0.4, 0.4, 0.4), tw * 0.25, top + 5.1, oz); }
      }
    });
    const merge = (list: THREE.BufferGeometry[]) => (list.length ? mergeGeometries(list, false) : null);
    const tint = (list: THREE.BufferGeometry[], colour: string) => list.map((g) => tinted(g, colour));
    const solid = merge([...tint(dark, NX.dark), ...tint(light, "#4a5a60"), ...tint(garden, "#1f6b45"), ...awn]);
    const glowStrips = merge(accent.flatMap((list, k) => tint(list, accents[k])));
    const out = { win: win.map(merge), solid, tips: merge(tips), glowStrips };
    [...win.flat(), ...dark, ...light, ...tips, ...awn, ...garden, ...accent.flat()].forEach((g) => g.dispose());
    return out;
  }, [towers, accents]);
  const tex = useMemo(() => WIN_STYLES.map((_, s) => styleTextures(s)), []);
  useEffect(() => () => { tex.forEach((t) => { t.base.dispose(); t.glow.dispose(); }); [...built.win, built.solid, built.tips, built.glowStrips].forEach((g) => g?.dispose()); }, [tex, built]);
  const panels = useMemo(() => towers.flatMap((t): PanelSpec[] => {
    if (t.panel == null || (t.kind && t.kind !== "box" && t.kind !== "glass" && t.kind !== "setback")) return [];
    const ry = t.ry ?? Math.atan2(-t.x, -t.z), off = t.d / 2 + 0.3;
    return [{ at: [t.x + Math.sin(ry) * off, t.kind === "setback" ? t.h * 0.25 : Math.min(t.h * 0.62, t.h - t.w * 0.6), t.z + Math.cos(ry) * off], ry, width: Math.min(t.w * 0.72, t.kind === "setback" ? t.h * 0.2 : 99), kind: t.panel }];
  }).concat(extraPanels), [towers, extraPanels]);
  const tipMat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => { if (tipMat.current) tipMat.current.color.setScalar(0.6 + 0.4 * Math.max(0, Math.sin(clock.elapsedTime * 2.4))).multiply(new THREE.Color("#ff5f5f")); });
  return (
    <group>
      {built.win.map((g, s) => (g ? (
        <mesh key={s} geometry={g}>
          <meshStandardMaterial map={tex[s].base} emissiveMap={tex[s].glow} emissive="#ffffff" emissiveIntensity={s === 7 ? 1 : s === 3 ? 0.7 : 0.85} roughness={s === 3 ? 0.12 : s === 5 ? 0.8 : 0.5} metalness={s === 3 ? 0.85 : s === 5 ? 0.1 : 0.45} />
        </mesh>
      ) : null))}
      {built.solid ? <mesh geometry={built.solid}><meshStandardMaterial vertexColors roughness={0.5} metalness={0.5} /></mesh> : null}
      {built.tips ? <mesh geometry={built.tips}><meshBasicMaterial ref={tipMat} color="#ff5f5f" toneMapped={false} /></mesh> : null}
      {built.glowStrips ? <mesh geometry={built.glowStrips}><meshBasicMaterial vertexColors toneMapped={false} /></mesh> : null}
      <PanelBatch panels={panels} />
    </group>
  );
}

/** Rings of towers around the city, deterministic. */
export function ringTowers({ seed, count, rMin, rMax, hMin, hMax, from = 0, to = Math.PI * 2, spireChance = 0.35, panelChance = 0.3, wMin = 7, wMax = 13, accent }: { seed: number; count: number; rMin: number; rMax: number; hMin: number; hMax: number; from?: number; to?: number; spireChance?: number; panelChance?: number; wMin?: number; wMax?: number; accent?: 0 | 1 | 2 }): Tower[] {
  return Array.from({ length: count }, (_, i) => {
    const k = seed * 1000 + i;
    const a = from + ((i + hash01(k, 1) * 0.6) / count) * (to - from);
    const r = rMin + hash01(k, 2) * (rMax - rMin);
    const h = hMin + Math.pow(hash01(k, 3), 1.6) * (hMax - hMin);
    const w = wMin + hash01(k, 4) * (wMax - wMin);
    return { x: Math.sin(a) * r, z: -Math.cos(a) * r, w, d: w * (0.75 + hash01(k, 5) * 0.4), h, spire: hash01(k, 6) < spireChance, accent: accent ?? ((i % 3) as 0 | 1 | 2), panel: hash01(k, 7) < panelChance ? Math.floor(hash01(k, 8) * 7) : undefined, win: [0, 1, 2, 3, 6, 4][Math.floor(hash01(k, 9) * 6)], kind: hash01(k, 10) < 0.2 ? "cyl" : hash01(k, 10) < 0.4 ? "setback" : "box" };
  });
}

/* ───────────── Holographic number screens ───────────── */

const PANEL_CACHE = new Map<number, THREE.CanvasTexture>();
function panelTexture(kind: number) {
  const hit = PANEL_CACHE.get(kind);
  if (hit) return hit;
  const tex = canvasTexture(256, 320, (g, w, h) => {
    g.strokeStyle = "#5ff5e4"; g.fillStyle = "rgba(20,184,166,0.16)"; g.lineWidth = 5; g.shadowColor = "#22d3c5"; g.shadowBlur = 14;
    g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 18); g.fill(); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.moveTo(26, 46); g.lineTo(w - 26, 46); g.stroke();
    g.fillStyle = "#bffcf4"; g.font = "bold 18px ui-monospace, monospace"; g.textAlign = "center";
    g.fillText(["MULTIPLY", "PLACE VALUE", "NUMBER LINE", "FRACTIONS", "ARRAYS", "DIVIDE", "COUNT"][kind % 7], w / 2, 36);
    g.lineWidth = 4;
    const big = (s: string, y: number, size = 64) => { g.font = `900 ${size}px ui-rounded, system-ui, sans-serif`; g.fillText(s, w / 2, y); };
    switch (kind % 7) {
      case 0: big("7 × 8", 140); big("= 56", 230); break;
      case 1: { g.font = "900 30px ui-rounded"; ["H", "T", "O"].forEach((l, k) => g.fillText(l, 64 + k * 64, 100)); g.font = "900 72px ui-rounded"; ["3", "4", "5"].forEach((l, k) => g.fillText(l, 64 + k * 64, 190)); g.strokeRect(34, 70, 192, 140); [98, 162].forEach((x) => { g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 210); g.stroke(); }); big("345", 280, 40); break; }
      case 2: { g.beginPath(); g.moveTo(24, 170); g.lineTo(w - 24, 170); g.stroke(); for (let k = 0; k <= 10; k++) { const x = 30 + k * 19.6; g.beginPath(); g.moveTo(x, 158); g.lineTo(x, 182); g.stroke(); if (k % 2 === 0) { g.font = "bold 16px ui-monospace"; g.fillText(String(k), x, 206); } } g.beginPath(); g.moveTo(69, 150); g.quadraticCurveTo(108, 90, 147, 150); g.stroke(); big("+4", 110, 36); break; }
      case 3: { g.beginPath(); g.arc(w / 2, 150, 70, 0, Math.PI * 2); g.stroke(); g.fillStyle = "rgba(95,245,228,0.55)"; g.beginPath(); g.moveTo(w / 2, 150); g.arc(w / 2, 150, 70, -Math.PI / 2, 0); g.fill(); g.beginPath(); g.moveTo(w / 2, 80); g.lineTo(w / 2, 220); g.moveTo(w / 2 - 70, 150); g.lineTo(w / 2 + 70, 150); g.stroke(); g.fillStyle = "#bffcf4"; big("¼", 290, 48); break; }
      case 4: { for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) { g.beginPath(); g.arc(44 + c * 24, 80 + r * 26, 7, 0, Math.PI * 2); g.fill(); } big("6 × 8", 280, 44); break; }
      case 5: big("24 ÷ 6", 140); big("= 4", 230); break;
      default: big(String(3 + (kind % 5)), 210, 170);
    }
  });
  PANEL_CACHE.set(kind, tex);
  return tex;
}

export function HoloPanel({ at, kind, width = 6, rotation = [0, 0, 0] }: { at: V3; kind: number; width?: number; rotation?: V3 }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const tex = useMemo(() => panelTexture(kind), [kind]);
  useFrame(({ clock }) => { if (mat.current) mat.current.opacity = 0.85 + Math.sin(clock.elapsedTime * 9 + kind * 3) * 0.04 + (Math.sin(clock.elapsedTime * 0.7 + kind) > 0.985 ? -0.4 : 0); });
  return <mesh position={at} rotation={rotation}><planeGeometry args={[width, width * 1.25]} /><meshBasicMaterial ref={mat} map={tex} transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>;
}

/** Many holo screens baked into one mesh per screen design (instead of one draw call per screen). */
export type PanelSpec = { at: V3; ry: number; width: number; kind: number };
export function PanelBatch({ panels }: { panels: PanelSpec[] }) {
  const built = useMemo(() => {
    const byKind = new Map<number, THREE.BufferGeometry[]>();
    panels.forEach((p) => { const k = p.kind % 7; const list = byKind.get(k) ?? []; list.push(new THREE.PlaneGeometry(p.width, p.width * 1.25).rotateY(p.ry).translate(...p.at)); byKind.set(k, list); });
    return [...byKind.entries()].map(([kind, list]) => { const g = mergeGeometries(list, false); list.forEach((x) => x.dispose()); return { kind, g }; });
  }, [panels]);
  useEffect(() => () => built.forEach((b) => b.g.dispose()), [built]);
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  useFrame(({ clock }) => mats.current.forEach((m, k) => { if (m) m.opacity = 0.85 + Math.sin(clock.elapsedTime * 9 + k * 3) * 0.04 + (Math.sin(clock.elapsedTime * 0.7 + k) > 0.985 ? -0.4 : 0); }));
  return <>{built.map((b, k) => <mesh key={b.kind} geometry={b.g}><meshBasicMaterial ref={(m) => { mats.current[k] = m; }} map={panelTexture(b.kind)} transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>)}</>;
}

/* ───────────── Gears and the plaza ───────────── */

export function gearGeometry(r: number, teeth = 12, depth = 0.4) {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2, a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2, rr = i % 2 ? r : r * 1.18;
    if (i === 0) s.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr); else s.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    s.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, r * 0.45, 0, Math.PI * 2, true); s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

export function Gear({ at, r = 1.4, colour = NX.teal, spin = 0.3, glow = 1 }: { at: V3; r?: number; colour?: string; spin?: number; glow?: number }) {
  const geo = useMemo(() => gearGeometry(r), [r]);
  const ref = useRef<THREE.Mesh>(null);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, d) => { if (ref.current) ref.current.rotation.z += d * spin; });
  return <mesh ref={ref} geometry={geo} position={at}><meshStandardMaterial color={NX.metal} emissive={colour} emissiveIntensity={0.35 * glow} metalness={0.7} roughness={0.35} /></mesh>;
}

/** The central plaza: rings, pylons and a ring of numbers turning in the air. */
export function NexusPlaza({ radius = 13 }: { radius?: number }) {
  const ring = useRef<THREE.Mesh>(null);
  const digits = useMemo(() => canvasTexture(2048, 160, (g, w, h) => {
    g.fillStyle = "#9ff8ee"; g.shadowColor = "#22d3c5"; g.shadowBlur = 16; g.font = "900 120px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    const s = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "+", "−", "×", "÷", "="];
    s.forEach((t, k) => g.fillText(t, (k + 0.5) * (w / s.length), h / 2));
  }), []);
  const pylons = useMemo(() => {
    const posts: THREE.BufferGeometry[] = [], lamps: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, x = Math.sin(a) * (radius + 1.5), z = Math.cos(a) * (radius + 1.5); posts.push(new THREE.BoxGeometry(0.5, 4.4, 0.5).translate(x, 2.2, z)); lamps.push(new THREE.BoxGeometry(0.8, 0.4, 0.8).translate(x, 4.6, z)); }
    const rings = mergeGeometries([radius - 0.6, radius * 0.62, radius * 0.3].map((r, k) => {
      const g = new THREE.TorusGeometry(r, k === 0 ? 0.14 : 0.09, 6, 72).rotateX(Math.PI / 2).translate(0, 0.18, 0), c = new THREE.Color(k === 1 ? NX.amber : NX.teal), a = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
      g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g;
    }), false);
    return { posts: mergeGeometries(posts, false), lamps: mergeGeometries(lamps, false), rings };
  }, [radius]);
  useEffect(() => () => { digits.dispose(); pylons.posts.dispose(); pylons.lamps.dispose(); pylons.rings.dispose(); }, [digits, pylons]);
  useFrame((_, d) => { if (ring.current) ring.current.rotation.y += d * 0.18; });
  return (
    <group>
      <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[radius, radius + 0.6, 0.16, 64]} /><meshStandardMaterial color={NX.plaza} roughness={0.4} metalness={0.5} /></mesh>
      <mesh geometry={pylons.rings}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[1.6, 2.2, 2.4, 8]} /><meshStandardMaterial color={NX.metal} metalness={0.7} roughness={0.35} /></mesh>
      <mesh position={[0, 3.4, 0]}><octahedronGeometry args={[1.1, 0]} /><meshStandardMaterial color={NX.pale} emissive={NX.teal} emissiveIntensity={2} toneMapped={false} flatShading /></mesh>
      <mesh ref={ring} position={[0, 6.2, 0]}><cylinderGeometry args={[5.5, 5.5, 1.6, 64, 1, true]} /><meshBasicMaterial map={digits} transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      <mesh geometry={pylons.posts}><meshStandardMaterial color={NX.metal} metalness={0.6} roughness={0.4} /></mesh>
      <mesh geometry={pylons.lamps}><meshBasicMaterial color={NX.warm} toneMapped={false} /></mesh>
    </group>
  );
}

/* ───────────── Life in the sky: hover rings, drones and light beams ───────────── */

/** Several hover rings bobbing together, in two draw calls. */
export function HoverRings({ rings }: { rings: { at: V3; r: number; colour?: string }[] }) {
  const ref = useRef<THREE.Group>(null);
  const built = useMemo(() => {
    const solid: THREE.BufferGeometry[] = [], beams: THREE.BufferGeometry[] = [];
    const tint = (g: THREE.BufferGeometry, c: string) => { const n = g.index ? g.toNonIndexed() : g; const col = new THREE.Color(c), a = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) col.toArray(a, i); n.setAttribute("color", new THREE.BufferAttribute(a, 3)); return n; };
    rings.forEach(({ at, r, colour = NX.teal }) => {
      solid.push(tint(new THREE.TorusGeometry(r, 0.22, 8, 48).rotateX(Math.PI / 2).translate(...at), colour), tint(new THREE.TorusGeometry(r * 0.7, 0.08, 6, 40).rotateX(Math.PI / 2).translate(...at), NX.pale));
      beams.push(tint(new THREE.CylinderGeometry(r * 0.6, r * 0.9, at[1], 16, 1, true).translate(at[0], at[1] / 2, at[2]), new THREE.Color(colour).multiplyScalar(0.06).getStyle()));
    });
    return { solid: mergeGeometries(solid, false), beams: mergeGeometries(beams, false) };
  }, [rings]);
  useEffect(() => () => { built.solid.dispose(); built.beams.dispose(); }, [built]);
  useFrame(({ clock }) => { if (ref.current) ref.current.position.y = Math.sin(clock.elapsedTime * 0.8) * 0.8; });
  return (
    <group ref={ref}>
      <mesh geometry={built.solid}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      <mesh geometry={built.beams}><meshBasicMaterial vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

/** Drones (delivery drones carry parcels), instanced so a whole swarm is a handful of draw calls. */
export function Drones({ count = 7, radius = 30, height = 16, centreZ = 0 }: { count?: number; radius?: number; height?: number; centreZ?: number }) {
  const paths = useMemo(() => Array.from({ length: count }, (_, i) => ({ r: radius * (0.5 + hash01(i, 21) * 0.8), y: height + hash01(i, 22) * 10, s: (0.08 + hash01(i, 23) * 0.1) * (i % 2 ? 1 : -1), p: hash01(i, 24) * 6.28, cz: centreZ - 10 + hash01(i, 25) * 20 })), [count, radius, height, centreZ]);
  const parcels = Math.ceil(count / 3);
  const geos = useMemo(() => {
    const flat = (list: THREE.BufferGeometry[]) => { const g = mergeGeometries(list.map((x) => x.toNonIndexed()), false); list.forEach((x) => x.dispose()); return g; };
    return {
      body: flat([new THREE.BoxGeometry(1.2, 0.35, 0.8)]),
      props: flat([[-0.8, -0.6], [0.8, -0.6], [-0.8, 0.6], [0.8, 0.6]].map(([x, z]) => new THREE.CylinderGeometry(0.42, 0.42, 0.04, 14).translate(x, 0.15, z))),
      light: flat([new THREE.SphereGeometry(0.13, 8, 6).translate(0, -0.25, 0.42)]),
      ring: flat([new THREE.TorusGeometry(0.75, 0.04, 4, 24).rotateX(Math.PI / 2).translate(0, -0.2, 0)]),
      parcel: flat([new THREE.BoxGeometry(0.7, 0.6, 0.7).translate(0, -0.75, 0)]),
      band: flat([new THREE.BoxGeometry(0.72, 0.1, 0.72).translate(0, -0.75, 0)]),
    };
  }, []);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  const refs = useRef<Record<string, THREE.InstancedMesh | null>>({});
  const m4 = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), v = useMemo(() => new THREE.Vector3(), []), one = useMemo(() => new THREE.Vector3(1, 1, 1), []), up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useEffect(() => {
    const light = refs.current.light, ring = refs.current.ring;
    for (let i = 0; i < count; i++) { light?.setColorAt(i, new THREE.Color(i % 2 ? "#ff6b6b" : NX.teal)); ring?.setColorAt(i, new THREE.Color(i % 2 ? NX.cyan : NX.teal)); }
    if (light?.instanceColor) light.instanceColor.needsUpdate = true;
    if (ring?.instanceColor) ring.instanceColor.needsUpdate = true;
  }, [count]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, r = refs.current;
    paths.forEach((p, i) => {
      const a = t * p.s + p.p;
      v.set(Math.sin(a) * p.r, p.y + Math.sin(t * 1.3 + i) * 0.6, p.cz - Math.cos(a) * p.r);
      q.setFromAxisAngle(up, a + (p.s > 0 ? Math.PI / 2 : -Math.PI / 2));
      m4.compose(v, q, one);
      ["body", "props", "light", "ring"].forEach((k) => r[k]?.setMatrixAt(i, m4));
      if (i % 3 === 0) { r.parcel?.setMatrixAt(i / 3, m4); r.band?.setMatrixAt(i / 3, m4); }
    });
    Object.values(r).forEach((m) => { if (m) m.instanceMatrix.needsUpdate = true; });
  });
  const inst = (k: keyof typeof geos, n: number, mat: React.ReactNode) => <instancedMesh key={k} ref={(m) => { refs.current[k] = m; }} args={[geos[k], undefined, n]} frustumCulled={false}>{mat}</instancedMesh>;
  if (!count) return null;
  return (
    <>
      {inst("body", count, <meshStandardMaterial color="#1f3d44" metalness={0.7} roughness={0.3} />)}
      {inst("props", count, <meshBasicMaterial color={NX.pale} transparent opacity={0.5} toneMapped={false} />)}
      {inst("light", count, <meshBasicMaterial color="#ffffff" toneMapped={false} />)}
      {inst("ring", count, <meshBasicMaterial color="#ffffff" toneMapped={false} />)}
      {inst("parcel", parcels, <meshStandardMaterial color="#c08a4a" roughness={0.8} />)}
      {inst("band", parcels, <meshBasicMaterial color={NX.amber} toneMapped={false} />)}
    </>
  );
}

/** Several static light beams in one draw call. */
export function LightBeams({ at, colour = NX.pale, width = 1.2, height = 160 }: { at: V3[]; colour?: string; width?: number; height?: number }) {
  const geo = useMemo(() => (at.length ? mergeGeometries(at.map((p) => new THREE.CylinderGeometry(width, width * 1.4, height, 12, 1, true).translate(p[0], p[1] + height / 2, p[2])), false) : null), [at, width, height]);
  useEffect(() => () => geo?.dispose(), [geo]);
  return geo ? <mesh geometry={geo}><meshBasicMaterial color={colour} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} toneMapped={false} /></mesh> : null;
}

export function LightBeam({ at, colour = NX.pale, width = 1.2, height = 160 }: { at: V3; colour?: string; width?: number; height?: number }) {
  return <mesh position={[at[0], at[1] + height / 2, at[2]]}><cylinderGeometry args={[width, width * 1.4, height, 12, 1, true]} /><meshBasicMaterial color={colour} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} toneMapped={false} /></mesh>;
}

/* ───────────── The Great Spire (Level 6 inspiration), home of the Legend ───────────── */

const SPIRE_TIERS: [number, number, number][] = [[9, 7, 10], [7, 5.4, 14], [5.4, 4, 14], [4, 2.6, 12], [2.6, 0.9, 12]];
export function GreatSpire({ at, lit = 1 }: { at: V3; lit?: number }) {
  const rings = useRef<THREE.Group>(null);
  const beam = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }, d) => {
    if (rings.current) rings.current.children.forEach((c, k) => { c.rotation.z += d * (0.2 + k * 0.1) * (k % 2 ? 1 : -1) * lit; });
    if (beam.current) beam.current.opacity = THREE.MathUtils.damp(beam.current.opacity, 0.12 + lit * 0.4 + Math.sin(clock.elapsedTime * 1.5) * 0.04 * lit, 2, d);
  });
  const tiers = SPIRE_TIERS;
  const spireStrips = useMemo(() => {
    const list: THREE.BufferGeometry[] = []; let yy = 0;
    tiers.forEach(([r0, r1, h]) => { const cy = yy + h / 2; yy += h; for (let s8 = 0; s8 < 8; s8++) { const a = (s8 / 8) * Math.PI * 2 + Math.PI / 8, r = (r0 + r1) / 2 + 0.05; list.push(new THREE.BoxGeometry(0.16, h * 0.9, 0.16).rotateZ(Math.atan((r0 - r1) / h)).rotateY(a).translate(Math.sin(a) * r, cy, Math.cos(a) * r)); } });
    const g = mergeGeometries(list, false); list.forEach((x) => x.dispose()); return g;
  }, [tiers]);
  const spireTiers = useMemo(() => {
    let yy = 0;
    const list = tiers.map(([r0, r1, h]) => { const g = new THREE.CylinderGeometry(r1, r0, h, 8).translate(0, yy + h / 2, 0); yy += h; return g; });
    const geo = mergeGeometries(list, false); list.forEach((x) => x.dispose()); return { geo, top: yy };
  }, [tiers]);
  useEffect(() => () => { spireStrips.dispose(); spireTiers.geo.dispose(); }, [spireStrips, spireTiers]);
  const y = spireTiers.top;
  return (
    <group position={at}>
      <mesh geometry={spireTiers.geo}><meshStandardMaterial color={NX.dark} metalness={0.7} roughness={0.35} /></mesh>
      <mesh geometry={spireStrips}><meshBasicMaterial color={lit > 0.5 ? NX.teal : "#244a50"} toneMapped={false} /></mesh>
      <mesh position={[0, y + 4, 0]}><coneGeometry args={[0.9, 8, 8]} /><meshStandardMaterial color={NX.dark} metalness={0.7} roughness={0.3} /></mesh>
      <mesh position={[0, y + 1, 0]}><octahedronGeometry args={[1.6, 0]} /><meshStandardMaterial color={NX.pale} emissive={NX.teal} emissiveIntensity={0.4 + lit * 2.4} toneMapped={false} flatShading /></mesh>
      <group ref={rings}>
        {[[22, 9], [34, 7], [46, 5.2]].map(([h, r], k) => <mesh key={k} position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[r + 3, 0.18, 6, 72]} /><meshBasicMaterial color={lit > 0.5 ? NX.pale : "#2c4f55"} toneMapped={false} /></mesh>)}
      </group>
      <mesh position={[0, y + 110, 0]}><cylinderGeometry args={[1.1, 1.6, 220, 14, 1, true]} /><meshBasicMaterial ref={beam} color={NX.pale} transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} toneMapped={false} /></mesh>
    </group>
  );
}
