"use client";
// Starpath wayfinding, so a student always knows where this week is.
// A week signpost at the spawn, a glowing star trail to the current district, a tall light beacon
// over it, big "WEEKS 1–2" banners on the gates, gold rims round finished islands and a padlock
// over locked ones. The HUD minimap and compass live in StarpathHud.tsx.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { canvasTexture } from "@/components/world3d/three-build-utils";
import { Baker, starMaterials, type GateLook, type V3 } from "./StarpathKit";
import type { Layout } from "./StarpathWorld";

const FONT = "ui-rounded, 'SF Pro Rounded', system-ui, sans-serif";
export const STATE_COLOUR = { completed: "#ffd76a", locked: "#6b6496" } as const;
export const stateColour = (state: GateLook, colour: string) => (state === "current" ? colour : STATE_COLOUR[state]);

/* ───────────── The route to this week: spawn → plaza ring → bridges → gate ───────────── */

/** Island indexes on the way to a district (or the finale), always through the plaza. */
function islandPath(L: Layout, goal: number | "finale") {
  const target = goal === "finale" ? L.islands.indexOf(L.finale) : L.islands.findIndex((i) => i.kind === "district" && i.d === goal);
  const mid = L.islands.findIndex((i) => i.kind === "mid");
  const viaMid = mid >= 0 && !L.bridges.some((b) => (b.a === 0 && b.b === target) || (b.b === 0 && b.a === target));
  return viaMid ? [0, mid, target] : [0, target];
}

/** Points along the walk to this week's gate, about every `step` metres. */
export function routeTo(L: Layout, goal: number | "finale", step = 2.4): V3[] {
  const seq = islandPath(L, goal), out: V3[] = [];
  const push = (p: V3) => {
    const last = out[out.length - 1];
    if (!last) { out.push(p); return; }
    const d = Math.hypot(p[0] - last[0], p[2] - last[2]);
    for (let k = 1; k <= Math.max(1, Math.round(d / step)); k++) { const t = k / Math.max(1, Math.round(d / step)); out.push([last[0] + (p[0] - last[0]) * t, last[1] + (p[1] - last[1]) * t, last[2] + (p[2] - last[2]) * t]); }
  };
  const arc = (c: V3, r: number, a0: number, a1: number) => {
    let da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
    const n = Math.max(1, Math.round((Math.abs(da) * r) / step));
    da /= n;
    for (let k = 1; k <= n; k++) push([c[0] + Math.cos(a0 + da * k) * r, c[1], c[2] + Math.sin(a0 + da * k) * r]);
  };
  // On the plaza the trail runs round the outer gold ring: outside the bounce pads, inside the market stalls.
  const plaza = L.islands[0], ringR = plaza.r * 0.58, a0 = Math.atan2(L.spawn[2], L.spawn[0]);
  push([Math.cos(a0) * ringR, 0, Math.sin(a0) * ringR]);
  let angle = a0;
  for (let k = 0; k < seq.length - 1; k++) {
    const A = L.islands[seq[k]], br = L.bridges.find((b) => (b.a === seq[k] && b.b === seq[k + 1]) || (b.b === seq[k] && b.a === seq[k + 1]))!;
    const [pa, pb] = br.a === seq[k] ? [br.pa, br.pb] : [br.pb, br.pa];
    const exit = Math.atan2(pa[2] - A.at[2], pa[0] - A.at[0]), rr = k === 0 ? ringR : A.r * 0.33; // inside the waypoint tower
    if (k > 0) push([A.at[0] + Math.cos(angle) * rr, A.at[1], A.at[2] + Math.sin(angle) * rr]);
    arc(A.at, rr, angle, exit);
    push(pa);
    push(pb);
    const B = L.islands[seq[k + 1]];
    angle = Math.atan2(pb[2] - B.at[2], pb[0] - B.at[0]);
  }
  const end = L.islands[seq[seq.length - 1]];
  if (goal === "finale") push([end.at[0] + Math.cos(angle) * end.r * 0.7, end.at[1], end.at[2] + Math.sin(angle) * end.r * 0.7]);
  else { const g = L.gates[goal].at; push([g[0] + (g[0] - end.at[0]) * 0.12, g[1], g[2] + (g[2] - end.at[2]) * 0.12]); }
  // Where the trail crosses a bounce pad, it runs over the pad's top.
  return out.map((p) => (L.pads.some((pd) => Math.hypot(p[0] - pd[0], p[2] - pd[2]) < 2.3) ? [p[0], p[1] + 0.3, p[2]] : p));
}

/** Where the compass points: the gate of this week's district, or the finale's steps. */
export function goalPoint(L: Layout, goal: number | "finale"): V3 {
  if (goal === "finale") { const r = routeTo(L, goal); return r[r.length - 1]; }
  return L.gates[goal].at;
}

/* ───────────── The star trail: glowing arrows on the ground, a pulse running towards the goal ───────────── */

function chevronGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0.55, 0); s.lineTo(-0.15, 0.62); s.lineTo(-0.55, 0.62); s.lineTo(0.15, 0); s.lineTo(-0.55, -0.62); s.lineTo(-0.15, -0.62); s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
}

export function StarTrail({ points, colour }: { points: V3[]; colour: string }) {
  const geo = useMemo(() => chevronGeometry(), []);
  const mesh = useRef<THREE.InstancedMesh>(null);
  // Warm gold so it stands out on the pale paving whatever the district's colour; the pulse runs white-hot.
  const base = useMemo(() => new THREE.Color("#ffb627").lerp(new THREE.Color(colour), 0.15).multiplyScalar(1.5), [colour]), gold = useMemo(() => new THREE.Color("#fff6da").multiplyScalar(3), []), tmp = useMemo(() => new THREE.Color(), []);
  const n = Math.max(0, points.length - 1);
  const colours = useMemo(() => new Float32Array(n * 3), [n]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => {
    const m = mesh.current; if (!m) return;
    const o = new THREE.Object3D();
    for (let k = 0; k < n; k++) {
      const a = points[k], b = points[k + 1];
      o.position.set(a[0], a[1] + 0.07, a[2]);
      o.rotation.set(0, Math.atan2(-(b[2] - a[2]), b[0] - a[0]), 0);
      o.scale.setScalar(1.5);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
      m.setColorAt(k, base);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [points, n, base]);
  useFrame(({ clock }) => {
    const m = mesh.current; if (!m || !n) return;
    const head = (clock.elapsedTime * 9) % (n + 14);
    for (let k = 0; k < n; k++) {
      const d = head - k, pulse = d >= 0 && d < 7 ? 1 - d / 7 : 0;
      tmp.copy(base).multiplyScalar(0.85 + 0.15 * Math.sin(clock.elapsedTime * 2 - k * 0.4)).lerp(gold, pulse);
      m.setColorAt(k, tmp);
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  if (!n) return null;
  return (
    <instancedMesh key={n} ref={mesh} args={[geo, undefined, n]} frustumCulled={false}>
      <instancedBufferAttribute attach="instanceColor" args={[colours, 3]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/* ───────────── Painted labels (in the world, so they never cover the screen) ───────────── */

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function fitText(g: CanvasRenderingContext2D, text: string, size: number, weight: number, max: number) {
  let s = size;
  do { g.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (g.measureText(text).width > max && s > 10);
}

/** A star drawn with the canvas (no emoji, so it looks the same on every device). */
function drawStar(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  g.beginPath();
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fillStyle = fill; g.fill();
}

function drawPadlock(g: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string) {
  g.strokeStyle = fill; g.lineWidth = s * 0.18; g.beginPath(); g.arc(x, y - s * 0.15, s * 0.32, Math.PI, 0); g.stroke();
  g.fillStyle = fill; roundRect(g, x - s * 0.48, y - s * 0.15, s * 0.96, s * 0.72, s * 0.12); g.fill();
}

function drawTick(g: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string) {
  g.strokeStyle = fill; g.lineWidth = s * 0.2; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); g.moveTo(x - s * 0.4, y); g.lineTo(x - s * 0.1, y + s * 0.32); g.lineTo(x + s * 0.45, y - s * 0.35); g.stroke();
}

/** The big banner over each district gate: "WEEKS 1–2", the district's name and whether it's open. */
export function gateBannerTexture(name: string, weeks: [number, number], state: GateLook, colour: string) {
  return canvasTexture(1024, 440, (g, w, h) => {
    const c = stateColour(state, colour);
    roundRect(g, 10, 10, w - 20, h - 20, 64);
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, state === "locked" ? "#1d1a3c" : "#221c5e"); bg.addColorStop(1, state === "locked" ? "#141230" : "#120e3a");
    g.fillStyle = bg; g.fill(); g.lineWidth = 16; g.strokeStyle = c; g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle";
    fitText(g, `WEEKS ${weeks[0]}–${weeks[1]}`, 168, 900, w - 120);
    g.fillStyle = state === "locked" ? "#9c96c4" : state === "completed" ? "#ffe39a" : "#ffffff";
    g.fillText(`WEEKS ${weeks[0]}–${weeks[1]}`, w / 2, 150);
    fitText(g, name.toUpperCase(), 76, 900, w - 140);
    g.fillStyle = state === "locked" ? "#8d88b8" : "#e7defc"; g.fillText(name.toUpperCase(), w / 2, 278);
    const label = state === "current" ? "OPEN NOW" : state === "completed" ? "RESTORED" : "LOCKED";
    g.font = `900 54px ${FONT}`;
    const tw = g.measureText(label).width, px = w / 2 - (tw + 70) / 2;
    if (state === "locked") drawPadlock(g, px + 22, 368, 48, c); else if (state === "completed") drawTick(g, px + 22, 368, 52, c); else drawStar(g, px + 22, 368, 28, c);
    g.fillStyle = c; g.textAlign = "left"; g.fillText(label, px + 70, 370);
  }, { anisotropy: 8 });
}

/** A sign readable from both sides in ONE draw call: a front quad and a turned-round back quad. `split` puts the
 * front on the top half of the texture and the back on the bottom half (for faces that differ). */
function twoFaced(w: number, h: number, gap: number, split: boolean) {
  const face = (back: boolean) => {
    const g = new THREE.PlaneGeometry(w, h);
    if (split) { const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 0.5 + (back ? 0 : 0.5)); }
    if (back) g.rotateY(Math.PI);
    return g.translate(0, 0, back ? -gap : gap);
  };
  return mergeGeometries([face(false), face(true)], false)!;
}

/** Both faces of an arrow board on one texture: front (arrow right) on top, back (arrow left) below. */
function arrowBoardTexture(weeks: string, name: string, state: GateLook, colour: string) {
  return canvasTexture(768, 416, (g, w) => {
    drawArrowBoard(g, w, 208, weeks, name, state, colour, false);
    g.save(); g.translate(0, 208); drawArrowBoard(g, w, 208, weeks, name, state, colour, true); g.restore();
  }, { anisotropy: 8 });
}

function drawArrowBoard(g: CanvasRenderingContext2D, w: number, h: number, weeks: string, name: string, state: GateLook, colour: string, left: boolean) {
  const c = stateColour(state, colour), tip = 64;
  g.save();
  if (left) { g.translate(w, 0); g.scale(-1, 1); }
  g.beginPath(); g.moveTo(14, 14); g.lineTo(w - tip, 14); g.lineTo(w - 8, h / 2); g.lineTo(w - tip, h - 14); g.lineTo(14, h - 14); g.closePath();
  g.fillStyle = state === "locked" ? "#1c1940" : "#231d5e"; g.fill(); g.lineWidth = 9; g.strokeStyle = c; g.stroke();
  g.restore();
  const x0 = left ? tip + 22 : 40, room = w - tip - 140;
  g.textBaseline = "middle"; g.textAlign = "left";
  fitText(g, weeks, 84, 900, room); g.fillStyle = state === "locked" ? "#9c96c4" : state === "completed" ? "#ffe39a" : "#ffffff";
  g.fillText(weeks, x0, 74);
  fitText(g, name.toUpperCase(), 46, 800, room);
  g.fillStyle = state === "locked" ? "#8d88b8" : "#d9cffb"; g.fillText(name.toUpperCase(), x0, 148);
  const ix = left ? w - 70 : w - tip - 54;
  if (state === "locked") drawPadlock(g, ix, h / 2, 54, c); else if (state === "completed") drawTick(g, ix, h / 2 + 4, 60, c); else drawStar(g, ix, h / 2, 34, c);
}

/** A floating label that always faces the camera, sized in metres (so it shrinks with distance). */
function labelTexture(title: string, sub: string, colour: string) {
  return canvasTexture(640, 300, (g, w) => {
    roundRect(g, 12, 12, w - 24, 210, 60);
    g.fillStyle = "rgba(20,16,64,0.92)"; g.fill(); g.lineWidth = 14; g.strokeStyle = colour; g.stroke();
    g.beginPath(); g.moveTo(w / 2 - 34, 220); g.lineTo(w / 2, 286); g.lineTo(w / 2 + 34, 220); g.closePath(); g.fillStyle = colour; g.fill();
    g.textAlign = "center"; g.textBaseline = "middle";
    fitText(g, title, 104, 900, w - 90); g.fillStyle = "#ffffff"; g.fillText(title, w / 2, 92);
    fitText(g, sub, 46, 800, w - 90); g.fillStyle = "#ece6ff"; g.fillText(sub, w / 2, 172);
  }, { anisotropy: 8 });
}

/* ───────────── The gate banner (replaces the old floating name tag) ───────────── */

export function GateBanner({ name, weeks, state, colour }: { name: string; weeks: [number, number]; state: GateLook; colour: string }) {
  const [w0, w1] = weeks;
  const tex = useMemo(() => gateBannerTexture(name, [w0, w1], state, colour), [name, w0, w1, state, colour]);
  const geo = useMemo(() => twoFaced(8.4, 3.6, 0.06, false), []);
  useEffect(() => () => { tex.dispose(); geo.dispose(); }, [tex, geo]);
  return <mesh geometry={geo} position={[0, 11.3, 0]}><meshBasicMaterial map={tex} transparent toneMapped color="#d8d8d8" /></mesh>;
}

/* ───────────── The week signpost at the spawn ───────────── */

export type SignArm = { weeks: string; name: string; state: GateLook; colour: string; toward: V3 };

function ArrowBoard({ arm, at, y }: { arm: SignArm; at: V3; y: number }) {
  const { weeks, name, state, colour } = arm;
  const tex = useMemo(() => arrowBoardTexture(weeks, name, state, colour), [weeks, name, state, colour]);
  const geo = useMemo(() => twoFaced(3.9, 1.06, 0.05, true), []);
  useEffect(() => () => { tex.dispose(); geo.dispose(); }, [tex, geo]);
  const ry = Math.atan2(-(arm.toward[2] - at[2]), arm.toward[0] - at[0]);
  return (
    <group position={[0, y, 0]} rotation={[0, ry, 0]}>
      <mesh geometry={geo} position={[2.05, 0, 0]}><meshBasicMaterial map={tex} transparent color="#dcdcdc" /></mesh>
    </group>
  );
}

/** The signpost's base, post and rings (baked with the level). */
export function bakeSignpost(b: Baker, at: V3) {
  b.add("plinth", new THREE.CylinderGeometry(0.8, 0.95, 0.4, 10), [at[0], at[1] + 0.2, at[2]]);
  b.add("copper", new THREE.CylinderGeometry(0.13, 0.17, 6, 8), [at[0], at[1] + 3.2, at[2]]);
  [0.9, 6.15].forEach((y) => b.add("gold", new THREE.TorusGeometry(0.2, 0.06, 4, 12), [at[0], at[1] + y, at[2]], [Math.PI / 2, 0, 0]));
}

export function WeekSignpost({ at, arms }: { at: V3; arms: SignArm[] }) {
  const star = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (star.current) { star.current.rotation.y = clock.elapsedTime * 1.2; star.current.position.y = 6.75 + Math.sin(clock.elapsedTime * 1.8) * 0.12; } });
  return (
    <group position={at}>
      <mesh ref={star} position={[0, 6.75, 0]} scale={[0.4, 0.62, 0.4]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#fff" emissive="#ffd98a" emissiveIntensity={2} flatShading toneMapped={false} /></mesh>
      {arms.map((arm, k) => <ArrowBoard key={k} arm={arm} at={at} y={5.4 - k * 1.12} />)}
    </group>
  );
}

/* ───────────── The light beacon over this week's island ───────────── */

export function WeekBeacon({ at, colour, title, sub, height = 26 }: { at: V3; colour: string; title: string; sub: string; height?: number }) {
  const tex = useMemo(() => labelTexture(title, sub, colour), [title, sub, colour]);
  const rings = useRef<THREE.Group>(null), label = useRef<THREE.Sprite>(null), core = useRef<THREE.MeshBasicMaterial>(null);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    rings.current?.children.forEach((r, k) => {
      const f = (t * 0.35 + k / 3) % 1;
      r.position.y = 1 + f * height * 0.9;
      r.scale.setScalar(1.4 - f * 0.6);
      ((r as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.sin(f * Math.PI) * 0.8;
    });
    if (label.current) label.current.position.y = height + 6 + Math.sin(t * 1.6) * 0.5;
    if (core.current) core.current.opacity = 0.5 + Math.sin(t * 3) * 0.12;
  });
  return (
    <group position={at}>
      <mesh position={[0, 60, 0]}><cylinderGeometry args={[2.4, 3.2, 120, 20, 1, true]} /><meshBasicMaterial color={colour} transparent opacity={0.14} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} forceSinglePass fog={false} toneMapped={false} /></mesh>
      <mesh position={[0, 60, 0]}><cylinderGeometry args={[0.55, 0.8, 120, 12, 1, true]} /><meshBasicMaterial ref={core} color="#ffffff" transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} forceSinglePass fog={false} toneMapped={false} /></mesh>
      <group ref={rings}>
        {[0, 1, 2].map((k) => <mesh key={k} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[3.4, 0.12, 4, 40]} /><meshBasicMaterial color={colour} transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} toneMapped={false} /></mesh>)}
      </group>
      <sprite ref={label} renderOrder={10} scale={[24, 11.2, 1]} position={[0, height + 3, 0]}>
        <spriteMaterial map={tex} transparent fog={false} depthTest={false} depthWrite={false} color="#e6e6e6" />
      </sprite>
    </group>
  );
}

/* ───────────── Island status: gold rim when finished, padlock when locked ───────────── */

function auraTexture() {
  return canvasTexture(4, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(255,255,255,1)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
}

let padlockMats: Record<string, THREE.Material> | null = null;
const PADLOCK_MATS = () => (padlockMats ??= {
  metal: new THREE.MeshStandardMaterial({ color: "#b9b2e0", metalness: 0.8, roughness: 0.3, emissive: "#3a2f7a", emissiveIntensity: 0.6 }),
  body: starMaterials().dark,
  face: new THREE.MeshStandardMaterial({ color: "#7b5cff", emissive: "#5b3bd6", emissiveIntensity: 0.8 }),
  hole: new THREE.MeshBasicMaterial({ color: "#1a1440" }),
});

/** A floating padlock, baked into four draw calls. */
function buildPadlock() {
  const b = new Baker();
  b.add("metal", new THREE.TorusGeometry(0.62, 0.17, 8, 24, Math.PI), [0, 0.95, 0]);
  [-1, 1].forEach((s) => b.add("metal", new THREE.CylinderGeometry(0.17, 0.17, 0.5, 8), [s * 0.62, 0.72, 0]));
  b.add("body", new THREE.BoxGeometry(1.8, 1.45, 0.7));
  b.add("face", new THREE.BoxGeometry(1.5, 1.15, 0.04), [0, 0, 0.36]);
  b.add("face", new THREE.BoxGeometry(1.5, 1.15, 0.04), [0, 0, -0.36]);
  [1, -1].forEach((side) => {
    b.add("hole", new THREE.CircleGeometry(0.17, 16), [0, 0.12, 0.39 * side], [0, side < 0 ? Math.PI : 0, 0]);
    b.add("hole", new THREE.PlaneGeometry(0.12, 0.34), [0, -0.14, 0.39 * side], [0, side < 0 ? Math.PI : 0, 0]);
  });
  return [...b.build().entries()];
}

export function IslandStatus({ at, r, state, colour }: { at: V3; r: number; state: GateLook; colour: string }) {
  const aura = useMemo(() => auraTexture(), []);
  const padlock = useMemo(() => (state === "locked" ? buildPadlock() : []), [state]);
  useEffect(() => () => padlock.forEach(([, g]) => g.dispose()), [padlock]);
  const lock = useRef<THREE.Group>(null), rim = useRef<THREE.MeshBasicMaterial>(null);
  useEffect(() => () => aura.dispose(), [aura]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (lock.current) { lock.current.position.y = 13 + Math.sin(t * 1.2 + at[0]) * 0.5; lock.current.rotation.y = Math.sin(t * 0.5 + at[2]) * 0.6; }
    if (rim.current && state === "current") rim.current.opacity = 0.55 + Math.sin(t * 2.4) * 0.3;
  });
  const c = stateColour(state, colour);
  return (
    <group position={at}>
      <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[r - 0.3, state === "locked" ? 0.08 : 0.16, 4, 96]} /><meshBasicMaterial ref={rim} color={state === "locked" ? "#4a4278" : c} transparent opacity={state === "locked" ? 0.6 : 0.95} toneMapped={false} /></mesh>
      {state === "completed" ? (
        <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[r - 0.25, r - 0.25, 3.2, 64, 1, true]} /><meshBasicMaterial map={aura} color="#ffc94a" transparent opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} forceSinglePass toneMapped={false} /></mesh>
      ) : null}
      {state === "locked" ? (
        <group ref={lock} position={[0, 13, 0]} scale={2.2}>
          {padlock.map(([key, g]) => <mesh key={key} geometry={g} material={PADLOCK_MATS()[key]} />)}
        </group>
      ) : null}
    </group>
  );
}
