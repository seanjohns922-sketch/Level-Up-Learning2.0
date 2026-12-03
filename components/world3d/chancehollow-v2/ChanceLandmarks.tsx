"use client";
// Chance Hollow's landmarks. Each district's landmark comes back to life as
// its weeks are finished: the Fortune Wheel starts turning, dice tumble down the Dice Tower again,
// the Coin Fountain fills and flips its coins. The Lucky Tree lights the plaza, and the castle
// across the river holds the Fog's seal until the post-test is passed.
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { WorldSignHtml } from "@/components/world3d/WorldSignHtml";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import { Baked, Baker, CH, dieMaterials, wordTexture, type MatKey, type V3 } from "./ChanceKit";
import { buildCrystals, buildMushrooms, buildTree, windowAt } from "./ChanceBuildings";

type Mats = Record<MatKey, THREE.Material>;
export type GateLook = "locked" | "current" | "completed";
const font = "ui-rounded, system-ui, sans-serif";

/* ───────────── Fortune Wheel (district 1) ───────────── */

const WHEEL_SECTORS = ["#e8417a", "#f5a524", "#22b8c9", "#8b3fd1", "#e8417a", "#f5a524", "#22b8c9", "#8b3fd1"];
function wheelFace(grey: boolean) {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const cx = w / 2, cy = h / 2, R = w / 2 - 6;
    WHEEL_SECTORS.forEach((c, k) => {
      const a0 = (k / 8) * Math.PI * 2 - Math.PI / 2, a1 = ((k + 1) / 8) * Math.PI * 2 - Math.PI / 2;
      const grad = g.createRadialGradient(cx, cy, 60, cx, cy, R);
      grad.addColorStop(0, grey ? "#6b6b78" : "#fff3d6"); grad.addColorStop(0.25, grey ? "#55555f" : c); grad.addColorStop(1, grey ? "#3c3c46" : c);
      g.fillStyle = grad; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a0, a1); g.closePath(); g.fill();
      // Icon in each sector: a die, a coin, a star or a gem.
      const am = (a0 + a1) / 2, ix = cx + Math.cos(am) * R * 0.62, iy = cy + Math.sin(am) * R * 0.62;
      g.save(); g.translate(ix, iy); g.rotate(am + Math.PI / 2);
      g.fillStyle = grey ? "#8a8a96" : "#fff8ec"; g.strokeStyle = grey ? "#55555f" : "rgba(80,30,0,0.5)"; g.lineWidth = 6;
      const kind = k % 4;
      if (kind === 0) { g.beginPath(); g.roundRect(-52, -52, 104, 104, 18); g.fill(); g.stroke(); g.fillStyle = grey ? "#55555f" : "#e8417a"; [[-24, -24], [24, 24], [0, 0], [24, -24], [-24, 24]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fill(); }); }
      else if (kind === 1) { g.fillStyle = grey ? "#8a8a96" : "#ffd23f"; g.beginPath(); g.arc(0, 0, 54, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = grey ? "#55555f" : "#c2771f"; g.font = "900 64px ui-rounded"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("H", 0, 4); }
      else if (kind === 2) { g.fillStyle = grey ? "#8a8a96" : "#ffe066"; g.beginPath(); for (let p = 0; p < 10; p++) { const r = p % 2 ? 26 : 62, a = (p / 10) * Math.PI * 2 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); }
      else { g.fillStyle = grey ? "#8a8a96" : "#ff7eb6"; g.beginPath(); g.moveTo(0, -60); g.lineTo(46, -10); g.lineTo(0, 60); g.lineTo(-46, -10); g.closePath(); g.fill(); g.stroke(); }
      g.restore();
    });
    g.strokeStyle = grey ? "#77777f" : "#ffd36a"; g.lineWidth = 14;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke(); }
    g.lineWidth = 22; g.beginPath(); g.arc(cx, cy, R - 10, 0, Math.PI * 2); g.stroke();
  }, { anisotropy: 8 });
}

export function FortuneWheel({ at, ry, progress, state, mats }: { at: V3; ry: number; progress: number; state: GateLook; mats: Mats }) {
  const R = 5;
  const wheel = useRef<THREE.Group>(null);
  const bulbs = useRef<(THREE.Mesh | null)[]>([]);
  const speed = useRef(0);
  const faces = useMemo(() => ({ on: wheelFace(false), off: wheelFace(true) }), []);
  useEffect(() => () => { faces.on.dispose(); faces.off.dispose(); }, [faces]);
  const geos = useMemo(() => {
    const b = new Baker();
    // Stone portal: stepped base, two pillars and an arch, like the wheel gate in the painted hollow.
    b.box("stone", [16, 0.6, 7], [0, 0.3, 0], { c: "#8f8ca4" });
    b.box("stone", [13, 0.6, 5.6], [0, 0.9, 0], { c: "#a09cb4" });
    [-1, 1].forEach((s) => {
      b.box("stone", [2.2, 12, 2.6], [s * 6.6, 6.6, 0], { c: "#9c98b0", tile: 2 });
      b.box("stone", [2.8, 0.6, 3.2], [s * 6.6, 12.8, 0], { c: "#7c7a92" });
      b.cone("roof", 1.6, 3, 4, [s * 6.6, 14.6, 0], { r: [0, Math.PI / 4, 0], c: "#9aa0a8" });
      b.sphere("glow", 0.4, [s * 6.6, 16.4, 0], { c: CH.magenta });
      b.box("glow", [0.16, 9, 0.16], [s * 5.45, 6, 1.32], { c: CH.magenta });
      buildCrystals(b, s * 8.6, 1.5, 1.1, 30 + s, CH.magenta, 0.2);
    });
    b.torus("stone", 6.6, 0.9, [0, 6.6, 0], { arc: Math.PI, seg: 20, c: "#9c98b0", s: [1, 1, 1.5] });
    b.box("stone", [1.3, 1.6, 1.4], [0, 13.3, 0.4], { c: "#bdb8cc" });
    b.cyl("metal", 0.5, 0.5, 2, 12, [0, 6.6, -0.6], { r: [Math.PI / 2, 0, 0], c: "#3a3442" });
    buildMushrooms(b, -5, 4.5, 3, 0.2);
    buildMushrooms(b, 5.5, 4, 4, 0.2);
    return b.build();
  }, []);
  useFrame(({ clock }, d) => {
    const target = state === "completed" ? 1.1 : state === "current" ? 0.18 + progress * 0.5 : 0;
    speed.current = THREE.MathUtils.damp(speed.current, target, 1.2, d);
    if (wheel.current) wheel.current.rotation.z -= d * speed.current;
    const lit = Math.round(progress * 24);
    bulbs.current.forEach((m, k) => {
      if (!m) return;
      const on = k < lit || state === "completed";
      const chase = state === "completed" ? 0.55 + 0.45 * Math.max(0, Math.sin(clock.elapsedTime * 6 - k * 0.8)) : 1;
      (m.material as THREE.MeshBasicMaterial).color.set(on ? (k % 2 ? "#ffe08a" : "#ff8fc0") : "#3a3440").multiplyScalar(on ? 1.3 * chase : 1);
    });
  });
  const on = state !== "locked";
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <Baked geos={geos} mats={mats} />
      <group ref={wheel} position={[0, 6.6, 0.25]}>
        <mesh><circleGeometry args={[R, 64]} /><meshStandardMaterial map={on ? faces.on : faces.off} emissiveMap={faces.on} emissive="#ffffff" emissiveIntensity={on ? 0.25 + progress * 0.55 : 0} roughness={0.45} side={THREE.DoubleSide} /></mesh>
        <mesh><torusGeometry args={[R + 0.2, 0.32, 10, 72]} /><meshStandardMaterial color="#e9b949" metalness={0.95} roughness={0.25} emissive="#5a3a00" emissiveIntensity={0.5} /></mesh>
        <mesh position={[0, 0, 0.2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.9, 0.9, 0.5, 24]} /><meshStandardMaterial color="#e9b949" metalness={0.95} roughness={0.25} /></mesh>
        <mesh position={[0, 0, 0.48]} rotation={[Math.PI / 2, 0, 0]}><octahedronGeometry args={[0.5, 0]} /><meshBasicMaterial color={on ? "#ff7eb6" : "#4a4a55"} toneMapped={false} /></mesh>
        {Array.from({ length: 24 }, (_, k) => { const a = (k / 24) * Math.PI * 2; return <mesh key={k} ref={(m) => { bulbs.current[k] = m; }} position={[Math.cos(a) * (R + 0.2), Math.sin(a) * (R + 0.2), 0.32]}><sphereGeometry args={[0.18, 10, 8]} /><meshBasicMaterial color="#3a3440" toneMapped={false} /></mesh>; })}
      </group>
      {/* The pointer: a gold gem at the top. */}
      <mesh position={[0, 6.6 + R + 0.9, 0.6]} rotation={[0, 0, Math.PI]}><coneGeometry args={[0.6, 1.6, 4]} /><meshStandardMaterial color="#e9b949" metalness={0.9} roughness={0.25} emissive="#ff3d7f" emissiveIntensity={on ? 0.8 : 0} /></mesh>
      {state === "completed" ? <pointLight position={[0, 6.6, 4]} color="#ff9ad5" intensity={40} distance={26} decay={1.6} /> : null}
    </group>
  );
}

/* ───────────── Dice Tower (district 2) ───────────── */

const HELIX = (t: number, top: number): V3 => { const a = t * Math.PI * 4.2; return [Math.sin(a) * 4.4, top - t * (top - 1.6), Math.cos(a) * 4.4]; };

export function DiceTower({ at, ry, progress, state, mats }: { at: V3; ry: number; progress: number; state: GateLook; mats: Mats }) {
  const top = 15;
  const dice = useRef<(THREE.Mesh | null)[]>([]);
  const live = useMemo(() => dieMaterials(), []);
  const grey = useMemo(() => dieMaterials("#8a8796", "#4a4752"), []);
  const geos = useMemo(() => {
    const b = new Baker();
    b.cyl("stone", 4.6, 5.4, 1.2, 10, [0, 0.6, 0], { c: "#8f8ca4" });
    b.cyl("stone", 3.2, 3.6, top + 2, 8, [0, (top + 2) / 2, 0], { c: "#a19db6", tile: 2.4 });
    b.cyl("stone", 3.9, 3.9, 0.8, 8, [0, top + 2.4, 0], { c: "#7c7a92" });
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; b.box("stone", [1.1, 1.2, 0.8], [Math.sin(a) * 3.6, top + 3.3, Math.cos(a) * 3.6], { r: [0, a, 0], c: "#7c7a92" }); }
    b.cone("roof", 3.4, 6, 8, [0, top + 6.3, 0], { c: "#8f9cab" });
    b.cyl("gold", 0.07, 0.07, 1.6, 6, [0, top + 10, 0]);
    // A giant die crowns the roof.
    for (let f = 0; f < 4; f++) {
      const y = 3 + f * 3.6, a = f * 1.6;
      windowAt(b, Math.sin(a) * 3.45, y, Math.cos(a) * 3.45, 0.9, 1.6, 400 + f, { lit: "#ffc46b", cottage: false, arched: true, side: a, frame: "#2c2a3a" });
    }
    // The spiral chute: a wooden trough on iron brackets.
    const steps = 90;
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps, t1 = (k + 1) / steps, p0 = HELIX(t0, top), p1 = HELIX(t1, top);
      const mid: V3 = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 - 0.75, (p0[2] + p1[2]) / 2];
      const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
      const yaw = Math.atan2(p1[0] - p0[0], p1[2] - p0[2]), pitch = Math.asin((p0[1] - p1[1]) / len);
      b.box("timber", [1.9, 0.18, len + 0.05], mid, { r: [pitch, yaw, 0], c: "#7a5232" });
      const out = Math.atan2(mid[0], mid[2]);
      b.box("timber", [0.14, 0.6, len + 0.05], [mid[0] + Math.sin(out) * 0.95, mid[1] + 0.3, mid[2] + Math.cos(out) * 0.95], { r: [pitch, yaw, 0], c: "#5a3a22" });
      if (k % 6 === 0) b.box("metal", [0.12, 0.12, 1.3], [Math.sin(out) * 3.7, mid[1] - 0.2, Math.cos(out) * 3.7], { r: [0, out, 0], c: "#2a2a30" });
    }
    // The catching tray at the foot.
    b.box("timber", [4, 0.5, 3], [0, 1.25, 6.2], { c: "#6a4528" });
    [-1, 1].forEach((s) => b.box("timber", [0.2, 0.8, 3], [s * 2, 1.6, 6.2], { c: "#5a3a22" }));
    buildCrystals(b, -5, -4, 1.2, 41, CH.gold);
    buildCrystals(b, 5.5, -3, 1, 42, CH.magenta);
    buildMushrooms(b, 6, 4, 5);
    return b.build();
  }, []);
  useFrame(({ clock }) => {
    const n = state === "completed" ? 6 : state === "current" ? Math.max(1, Math.ceil(progress * 6)) : 0;
    dice.current.forEach((m, k) => {
      if (!m) return;
      m.material = k < n || state === "locked" ? (state === "locked" ? grey : live) : grey;
      if (state === "locked" || k >= n) {
        // Resting in the tray, still.
        m.position.set(-1.2 + (k % 3) * 1.2, 2.1 + Math.floor(k / 3) * 0.9, 6 + (k % 2) * 0.5);
        m.rotation.set(k, k * 2, 0);
        return;
      }
      const speed = state === "completed" ? 0.14 : 0.07;
      const t = (clock.elapsedTime * speed + k / n) % 1;
      const p = HELIX(Math.min(1, t * 1.05), top);
      m.position.set(p[0], p[1] + 0.2, p[2]);
      m.rotation.set(clock.elapsedTime * 3 + k, clock.elapsedTime * 2 + k * 2, clock.elapsedTime * 1.4);
    });
  });
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <Baked geos={geos} mats={mats} />
      {Array.from({ length: 6 }, (_, k) => <mesh key={k} ref={(m) => { dice.current[k] = m; }} material={grey}><boxGeometry args={[1.1, 1.1, 1.1]} /></mesh>)}
      <mesh position={[0, top + 12.2, 0]} rotation={[0.6, 0.7, 0.3]} material={state === "completed" ? live : grey}><boxGeometry args={[2.2, 2.2, 2.2]} /></mesh>
      {state === "completed" ? <pointLight position={[0, 8, 6]} color="#ffc46b" intensity={30} distance={24} decay={1.6} /> : null}
    </group>
  );
}

/* ───────────── Coin Fountain at Trial Falls (district 3) ───────────── */

function coinFace(heads: boolean) {
  return canvasTexture(128, 128, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 64);
    r.addColorStop(0, heads ? "#fff1b8" : "#f1f5f9"); r.addColorStop(1, heads ? "#d99a1e" : "#94a3b8");
    g.fillStyle = r; g.fillRect(0, 0, w, h);
    g.strokeStyle = heads ? "#9a6510" : "#64748b"; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, 54, 0, Math.PI * 2); g.stroke();
    g.fillStyle = heads ? "#9a6510" : "#475569"; g.font = "900 64px ui-rounded"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(heads ? "H" : "T", w / 2, h / 2 + 4);
  });
}

export function CoinFountain({ at, ry, progress, state, mats }: { at: V3; ry: number; progress: number; state: GateLook; mats: Mats }) {
  const coins = useRef<(THREE.Mesh | null)[]>([]);
  const water = useRef<THREE.Group>(null);
  const fall = useRef<THREE.Mesh>(null);
  const level = useRef(0);
  const coinMats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: "#e9b949", metalness: 0.9, roughness: 0.3 });
    const h = coinFace(true), t = coinFace(false);
    return [side, new THREE.MeshStandardMaterial({ map: h, emissiveMap: h, emissive: "#ffffff", emissiveIntensity: 0.5, metalness: 0.6, roughness: 0.3 }), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: "#ffffff", emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.3 })];
  }, []);
  const sheet = useMemo(() => {
    const t = canvasTexture(128, 256, (g, w, h) => { g.fillStyle = "#7fe8f0"; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(255,255,255,${0.3 + hash01(i, 2) * 0.6})`; g.lineWidth = 2 + hash01(i, 3) * 3; const x = hash01(i, 4) * w, y = hash01(i, 5) * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 30 + hash01(i, 6) * 60); g.stroke(); } }, { repeat: [3, 1] });
    return t;
  }, []);
  useEffect(() => () => { coinMats.forEach((m) => { (m as THREE.MeshStandardMaterial).map?.dispose(); m.dispose(); }); sheet.dispose(); }, [coinMats, sheet]);
  const geos = useMemo(() => {
    const b = new Baker();
    b.cyl("stone", 7, 7.4, 1.2, 32, [0, 0.6, 0], { c: "#a6a2b8" });
    b.cyl("stone", 7.3, 7.3, 0.3, 32, [0, 1.3, 0], { c: "#c3bfd0" });
    b.cyl("darkStone", 6.4, 6.4, 0.2, 32, [0, 0.3, 0], { c: "#3c4a58" });
    b.cyl("stone", 1.2, 1.6, 4.5, 10, [0, 2.6, 0], { c: "#a6a2b8" });
    b.cyl("stone", 3.2, 1.4, 0.7, 20, [0, 4.9, 0], { c: "#c3bfd0" });
    b.cyl("stone", 0.6, 0.8, 2.4, 10, [0, 6.3, 0], { c: "#a6a2b8" });
    b.cyl("stone", 1.7, 0.7, 0.5, 16, [0, 7.6, 0], { c: "#c3bfd0" });
    b.cyl("gold", 0.5, 0.5, 0.18, 24, [0, 8.25, 0], { r: [Math.PI / 2, 0, 0] });
    // The falls: a mossy rock cliff behind the fountain.
    for (let k = 0; k < 14; k++) {
      const x = -9 + (k % 7) * 3, y = 1 + Math.floor(k / 7) * 4.5 + hash01(k, 1) * 1.5;
      b.blob("stone", 2.6 + hash01(k, 2) * 1.4, [x, y, -9 - hash01(k, 3) * 1.5], { c: "#77788c", detail: 0, s: [1.2, 1, 0.9] });
      if (k % 2) b.blob("moss", 1.4, [x, y + 2, -8.4], { c: "#4f8f55", detail: 0, s: [1.4, 0.4, 1] });
    }
    b.box("stone", [5, 1, 2], [0, 11, -8.2], { c: "#8a8aa0" });
    buildTree(b, -10, -6, 0.9, 55, 0, true, 1);
    buildTree(b, 10.5, -5, 0.8, 56, 0, false, 1);
    buildCrystals(b, 8, 3, 1, 57, CH.cyan);
    buildMushrooms(b, -7.5, 3.5, 6);
    return b.build();
  }, []);
  useFrame(({ clock }, d) => {
    const full = state === "completed" ? 1 : state === "current" ? 0.25 + progress * 0.6 : 0;
    level.current = THREE.MathUtils.damp(level.current, full, 1.5, d);
    if (water.current) { water.current.visible = level.current > 0.02; water.current.position.y = 0.4 + level.current * 0.85; }
    if (fall.current) { fall.current.visible = level.current > 0.6; sheet.offset.y += d * 1.4; }
    const n = state === "completed" ? 10 : state === "current" ? Math.ceil(progress * 10) : 0;
    coins.current.forEach((m, k) => {
      if (!m) return;
      if (k >= n) { const a = k * 2.1; m.position.set(Math.sin(a) * (2.5 + (k % 3)), 0.5, Math.cos(a) * (2.5 + (k % 3))); m.rotation.set(0, 0, 0); return; }
      const t = (clock.elapsedTime * 0.45 + k / n) % 1, a = k * 2.4 + Math.floor(clock.elapsedTime * 0.45 + k / n) * 1.3, r = 1 + t * 4.5;
      m.position.set(Math.sin(a) * r, 8.4 + Math.sin(t * Math.PI) * 4 - t * 7, Math.cos(a) * r);
      m.rotation.set(clock.elapsedTime * 9 + k, a, 0);
    });
  });
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <Baked geos={geos} mats={mats} />
      <group ref={water}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[6.5, 40]} /><meshStandardMaterial color="#1aa3b0" emissive="#1fc8d0" emissiveIntensity={0.45} roughness={0.05} metalness={0.4} transparent opacity={0.88} /></mesh>
        <mesh position={[0, 4.1, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[3, 24]} /><meshStandardMaterial color="#1aa3b0" emissive="#1fc8d0" emissiveIntensity={0.5} roughness={0.05} transparent opacity={0.9} /></mesh>
        <mesh position={[0, 1.82, 0]}><cylinderGeometry args={[3.15, 3.7, 3.6, 28, 1, true]} /><meshBasicMaterial map={sheet} transparent opacity={0.35} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
      </group>
      <mesh ref={fall} position={[0, 5.6, -7.6]}><planeGeometry args={[4, 11]} /><meshBasicMaterial map={sheet} transparent opacity={0.85} toneMapped={false} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      {Array.from({ length: 10 }, (_, k) => <mesh key={k} ref={(m) => { coins.current[k] = m; }} material={coinMats}><cylinderGeometry args={[0.55, 0.55, 0.12, 20]} /></mesh>)}
      {state === "completed" ? <pointLight position={[0, 6, 4]} color="#5eead4" intensity={30} distance={24} decay={1.6} /> : null}
    </group>
  );
}

/* ───────────── The Lucky Tree in the plaza ───────────── */

export function LuckyTree({ lit, mats, level }: { lit: number; mats: Mats; level: number }) {
  const lanterns = useRef<(THREE.Group | null)[]>([]);
  const lamps = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const orbit = useRef<THREE.Group>(null);
  const geos = useMemo(() => {
    const b = new Baker();
    b.cyl("stone", 4.6, 5, 0.9, 24, [0, 0.45, 0], { c: "#9a96ae" });
    b.cyl("moss", 4.3, 4.3, 0.2, 24, [0, 0.95, 0], { c: "#3f7a49" });
    buildTree(b, 0, 0, 2.1, 7, 0.9, true, 1);
    // Fairy lights spiralling up the trunk.
    for (let k = 0; k < 46; k++) { const t = k / 46, a = t * Math.PI * 9; b.sphere("glow", 0.13, [Math.sin(a) * (1.45 - t * 0.6), 1.3 + t * 11, Math.cos(a) * (1.45 - t * 0.6)], { c: ["#ffe08a", "#ff9ad5", "#9bffd9"][k % 3] }); }
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; buildMushrooms(b, Math.sin(a) * 3.2, Math.cos(a) * 3.2, k + 10, 1); }
    return b.build();
  }, []);
  const spots = useMemo(() => Array.from({ length: 12 }, (_, k) => { const a = k * 2.39, r = 4 + (k % 3) * 1.6; return { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 10 + (k % 4) * 1.2, c: ["#ff7eb6", "#ffd23f", "#5eead4", "#c084fc"][k % 4] }; }), []);
  useFrame(({ clock }) => {
    lanterns.current.forEach((g, k) => { if (g) { g.rotation.z = Math.sin(clock.elapsedTime * 1.3 + k) * 0.12; g.rotation.x = Math.cos(clock.elapsedTime * 1.1 + k * 2) * 0.1; } });
    lamps.current.forEach((m, k) => { if (m) m.color.set(k / spots.length < lit ? spots[k].c : "#c9a184").multiplyScalar(k / spots.length < lit ? 1.4 + Math.sin(clock.elapsedTime * 2 + k) * 0.2 : 0.55); });
    if (orbit.current) orbit.current.rotation.y = clock.elapsedTime * 0.25;
  });
  const dice = useMemo(() => dieMaterials(), []);
  return (
    <group>
      <Baked geos={geos} mats={mats} />
      {spots.map((s, k) => (
        <group key={k} ref={(g) => { lanterns.current[k] = g; }} position={[s.x, s.y, s.z]}>
          <mesh position={[0, -1.9, 0]}><sphereGeometry args={[0.45, 12, 10]} /><meshBasicMaterial ref={(m) => { lamps.current[k] = m; }} color={s.c} toneMapped={false} /></mesh>
        </group>
      ))}
      {level >= 6 ? (
        <group ref={orbit} position={[0, 16, 0]}>
          {[9, 11.5].map((r, k) => <mesh key={k} rotation={[Math.PI / 2 + k * 0.3, 0, k * 0.5]}><torusGeometry args={[r, 0.1, 6, 96]} /><meshBasicMaterial color={k ? "#e879f9" : "#5eead4"} toneMapped={false} /></mesh>)}
          <OrbitDice mats={dice} />
        </group>
      ) : null}
      <pointLight position={[0, 7, 0]} color="#ffb86b" intensity={50 + lit * 60} distance={34} decay={1.5} />
    </group>
  );
}

/* ───────────── District gates ───────────── */

/** The gate's chance-wheel emblem as one mesh (six coloured sectors baked as vertex colours). */
function emblemGeometry(colours: string[]) {
  const parts = colours.map((col, k) => {
    const g = new THREE.CircleGeometry(1.1, 12, (k / 6) * Math.PI * 2, Math.PI / 3).toNonIndexed();
    const c = new THREE.Color(col), n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    return g;
  });
  const pos: number[] = [], col: number[] = [];
  parts.forEach((g) => { pos.push(...(g.attributes.position.array as Float32Array)); col.push(...(g.attributes.color.array as Float32Array)); g.dispose(); });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return out;
}
const EMBLEM_ON = emblemGeometry(["#e8417a", "#f5a524", "#22b8c9", "#8b3fd1", "#e8417a", "#f5a524"]);
const EMBLEM_OFF = emblemGeometry(Array(6).fill("#3d3a48"));

/** Eight dice circling the Level 6 Lucky Tree: one instanced mesh. */
function OrbitDice({ mats }: { mats: THREE.Material[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useEffect(() => {
    const m = ref.current; if (!m) return;
    const o = new THREE.Object3D();
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; o.position.set(Math.sin(a) * 9, 0, Math.cos(a) * 9); o.rotation.set(k, k * 2, 0); o.updateMatrix(); m.setMatrixAt(k, o.matrix); }
    m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return <instancedMesh ref={ref} args={[geo, mats, 8]} />;
}

export function ChanceGate({ colour, state, mats }: { colour: string; state: GateLook; mats: Mats }) {
  const field = useRef<THREE.MeshBasicMaterial>(null);
  const emblem = useRef<THREE.Group>(null);
  const on = state !== "locked";
  const c = state === "completed" ? "#6ee7b7" : state === "current" ? colour : "#4b4658";
  const geos = useMemo(() => {
    const b = new Baker();
    b.box("flag", [11, 0.3, 4.4], [0, 0.15, 0], { tile: 2 });
    [-1, 1].forEach((s) => {
      const x = s * 4;
      b.box("stone", [2.4, 1, 2.6], [x, 0.8, 0], { c: "#8f8aa4", tile: 1.4 });
      b.box("stone", [1.8, 7.6, 2], [x, 5, 0], { c: "#aaa5bd", tile: 1.6 });
      b.box("stone", [2.3, 0.5, 2.5], [x, 8.9, 0], { c: "#8f8aa4" });
      b.box("stone", [2.1, 0.3, 2.3], [x, 9.3, 0], { c: "#9b96b0" });
      // Carved bands and a die face set into each pillar.
      [2.4, 6.6].forEach((y) => b.box("stone", [1.95, 0.22, 2.15], [x, y, 0], { c: "#8f8aa4" }));
      b.box("white", [0.9, 0.9, 0.1], [x, 4.4, 1.05], { c: "#f1e7d6" });
      (s > 0 ? [[-1, -1], [1, 1], [0, 0]] : [[-1, -1], [1, 1]]).forEach(([a, bb]) => b.sphere("gold", 0.09, [x + a * 0.25, 4.4 + bb * 0.25, 1.11]));
      // Ivy up the outside edge, and a lantern on a bracket.
      for (let k = 0; k < 10; k++) b.blob("moss", 0.32 + hash01(k + s * 10, 1) * 0.2, [x + s * 0.95, 0.8 + k * 0.75, (hash01(k, 2) - 0.5) * 1.6], { c: k % 3 ? "#2f6e3e" : "#3f8a4a", detail: 0, s: [0.5, 1, 1] });
      b.box("metal", [0.08, 0.08, 0.9], [x, 6.2, 1.4], { c: "#26262e" });
      b.box("glow", [0.4, 0.55, 0.4], [x, 5.7, 1.85], { c: "#ffc96e" });
      b.cone("metal", 0.4, 0.35, 4, [x, 6.15, 1.85], { r: [0, Math.PI / 4, 0], c: "#26262e" });
    });
    b.torus("stone", 3.6, 0.55, [0, 9.4, 0], { arc: Math.PI, seg: 18, c: "#aaa5bd", s: [1, 0.55, 2.6] });
    b.box("stone", [8.6, 0.8, 2.2], [0, 9.6, 0], { c: "#9b96b0", tile: 1.6 });
    b.box("stone", [1.2, 1.5, 2.4], [0, 10.4, 0], { c: "#b9b3cb" });
    return b.build();
  }, []);
  useFrame(({ clock }, d) => {
    if (field.current) field.current.opacity = on ? 0.3 + Math.sin(clock.elapsedTime * 2) * 0.08 : 0.05;
    if (emblem.current && on) emblem.current.rotation.z -= d * (state === "completed" ? 1.2 : 0.4);
  });
  return (
    <group>
      <Baked geos={geos} mats={mats} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 4, 0, 0]}>
          <mesh position={[0, 10.3, 0]} scale={[0.7, 1.4, 0.7]}><octahedronGeometry args={[0.7, 0]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={on ? 2.2 : 0.2} toneMapped={!on} flatShading /></mesh>
          <mesh position={[-s * 0.92, 4.8, 0]}><boxGeometry args={[0.1, 7, 1.2]} /><meshBasicMaterial color={c} toneMapped={false} /></mesh>
        </group>
      ))}
      <group ref={emblem} position={[0, 11.6, 1.25]}>
        <mesh geometry={on ? EMBLEM_ON : EMBLEM_OFF}><meshBasicMaterial vertexColors toneMapped={false} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 0, 0.05]}><torusGeometry args={[1.15, 0.12, 6, 32]} /><meshStandardMaterial color="#e9b949" metalness={0.9} roughness={0.3} /></mesh>
      </group>
      <mesh position={[0, 4.6, 0]}><planeGeometry args={[6.2, 8.4]} /><meshBasicMaterial ref={field} color={c} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      {!on ? (
        <>
          {[[2.2, 0.5], [4.4, -0.45], [6.4, 0.3]].map(([y, r], k) => <mesh key={k} position={[0, y, 0.3]} rotation={[0, 0, r]}><boxGeometry args={[7, 0.5, 0.2]} /><meshStandardMaterial color="#6a4528" roughness={0.9} /></mesh>)}
          <mesh position={[0, 3.6, 0.5]}><torusGeometry args={[0.45, 0.12, 6, 16]} /><meshStandardMaterial color="#555" metalness={0.8} roughness={0.4} /></mesh>
          <mesh position={[0, 3, 0.5]}><boxGeometry args={[1, 0.9, 0.35]} /><meshStandardMaterial color="#5a5a63" metalness={0.8} roughness={0.4} /></mesh>
        </>
      ) : null}
    </group>
  );
}

export function GateSign({ name, weeks, state, colour }: { name: string; weeks: [number, number]; state: GateLook; colour: string }) {
  const anchor = useRef<THREE.Group>(null), card = useRef<HTMLDivElement>(null);
  const at = useMemo(() => new THREE.Vector3(), []);
  // Only shown when you're close: far-off signs would float through the trees.
  useFrame(({ camera }) => { if (anchor.current && card.current) card.current.style.display = camera.position.distanceTo(anchor.current.getWorldPosition(at)) < 48 ? "block" : "none"; });
  return (
    <group ref={anchor} position={[0, 12.4, 0]}>
      <WorldSignHtml center position={[0, 0, 0]} distanceFactor={30}>
        <div ref={card} style={{ minWidth: 190, border: `2px solid ${state === "locked" ? "#5b5468" : state === "completed" ? "#6ee7b7" : colour}`, borderRadius: 12, background: "rgba(23,17,27,0.92)", color: "#ffe4e6", padding: "8px 14px", textAlign: "center", fontFamily: font, fontWeight: 900, pointerEvents: "none", boxShadow: state === "current" ? `0 0 18px ${colour}88` : "none" }}>
          <div style={{ fontSize: 15 }}>{name}</div>
          <div style={{ fontSize: 12, color: "#fecdd3", marginTop: 3 }}>Weeks {weeks[0]}–{weeks[1]} · {state === "completed" ? "RESTORED" : state === "current" ? "NOW" : "LOCKED"}</div>
        </div>
      </WorldSignHtml>
    </group>
  );
}

/* ───────────── Lost dice (hidden collectibles) ───────────── */

const SPARK_VERTEX = `attribute float aSeed;uniform float uTime;uniform float uBurst;varying float vA;
void main(){float t=fract(uTime*.35+aSeed);vec3 p=position;float a=aSeed*40.+uTime*.8;
p+=vec3(cos(a)*(.9+t*.5),t*2.6-.6,sin(a)*(.9+t*.5));p*=1.+uBurst*5.;
vec4 mv=modelViewMatrix*vec4(p,1.);vA=sin(t*3.14159)*(.4+.6*fract(aSeed*13.+uTime*2.))*(1.-uBurst);gl_PointSize=mv.z<-.5?min(26.,.5*(300./-mv.z)):0.;gl_Position=projectionMatrix*mv;}`;
const SPARK_FRAGMENT = `varying float vA;void main(){vec2 c=gl_PointCoord-.5;float d=min(abs(c.x),abs(c.y))*6.+length(c)*1.6;float a=smoothstep(.9,.1,d);gl_FragColor=vec4(vec3(1.,.86,.45)*2.4,a*vA);}`;

/** A lost golden die: it sparkles, has a faint column of light you can spot through the trees, and pops when collected. */
export function LostDie({ at, collected, onCollect, playerRef }: { at: V3; collected: boolean; onCollect: () => void; playerRef?: React.MutableRefObject<{ x: number; z: number }> }) {
  const ref = useRef<THREE.Group>(null), ring = useRef<THREE.Mesh>(null), column = useRef<THREE.Mesh>(null);
  const pop = useRef(collected ? 1 : 0);
  const mats = useMemo(() => dieMaterials("#ffd36a", "#7a2e00"), []);
  const spark = useMemo(() => {
    const n = 40, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) seed[i] = hash01(i, 9);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    return g;
  }, []);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uBurst: { value: 0 } }), []);
  useEffect(() => () => spark.dispose(), [spark]);
  useFrame(({ clock, camera }, delta) => {
    if (!ref.current) return;
    if (!collected && playerRef && Math.hypot(playerRef.current.x - at[0], playerRef.current.z - at[2]) < 2.2) onCollect();
    pop.current = collected ? Math.min(1, pop.current + delta * 1.6) : 0;
    uniforms.uTime.value += delta; uniforms.uBurst.value = pop.current;
    const s = collected ? 1 + Math.sin(Math.min(1, pop.current * 2) * Math.PI) * 0.9 - pop.current : 1 + Math.sin(clock.elapsedTime * 3) * 0.08;
    const die = ref.current.children[0];
    die.scale.setScalar(Math.max(0.001, s));
    die.position.y = Math.sin(clock.elapsedTime * 2 + at[0]) * 0.25 + pop.current * 3;
    die.rotation.set(clock.elapsedTime * 1.1, clock.elapsedTime * (1.4 + pop.current * 12), 0);
    ref.current.visible = pop.current < 1;
    if (ring.current) { const t = (clock.elapsedTime * 0.7) % 1; ring.current.scale.setScalar(1 + t * 1.5); (ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.8 * (1 - pop.current); }
    if (column.current) (column.current.material as THREE.MeshBasicMaterial).opacity = (0.16 + Math.sin(clock.elapsedTime * 2.4) * 0.05) * (1 - pop.current) * THREE.MathUtils.smoothstep(camera.position.distanceTo(ref.current.position), 6, 18);
  });
  return (
    <group ref={ref} position={at} onClick={(e) => { e.stopPropagation(); if (!collected) onCollect(); }} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
      <mesh material={mats}><boxGeometry args={[0.9, 0.9, 0.9]} /></mesh>
      <mesh ref={ring} position={[0, -1.1, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.7, 0.85, 32]} /><meshBasicMaterial color="#ffd36a" transparent toneMapped={false} depthWrite={false} /></mesh>
      <mesh ref={column} position={[0, 7, 0]}><cylinderGeometry args={[0.25, 0.6, 16, 10, 1, true]} /><meshBasicMaterial color="#ffd36a" transparent opacity={0.16} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>
      <points geometry={spark} frustumCulled={false}><shaderMaterial uniforms={uniforms} vertexShader={SPARK_VERTEX} fragmentShader={SPARK_FRAGMENT} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>
    </group>
  );
}

/* ───────────── Chance words on the plaza: the likelihood line ───────────── */

const WORDS = ["IMPOSSIBLE", "UNLIKELY", "EVEN CHANCE", "LIKELY", "CERTAIN"];
const WORD_ANGLES = WORDS.map((_, k) => Math.PI * 0.75 - (k / (WORDS.length - 1)) * Math.PI * 0.5);

export function ChanceWords({ radius, lit, playerRef, origin = [0, 0] }: { radius: number; lit: boolean; playerRef?: React.MutableRefObject<{ x: number; z: number }>; origin?: [number, number] }) {
  const words = WORDS, spots = WORD_ANGLES;
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  // Stand on a word and it lights up and pulses: the likelihood line reacts to the explorer.
  useFrame(({ clock }) => mats.current.forEach((m, k) => {
    if (!m) return;
    const a = spots[k], near = playerRef ? Math.hypot(playerRef.current.x - origin[0] - Math.cos(a) * radius, playerRef.current.z - origin[1] - Math.sin(a) * radius) < 3 : false;
    m.color.setScalar(near ? 1.6 + Math.sin(clock.elapsedTime * 8) * 0.4 : 1);
  }));
  return <>{words.map((w, k) => {
    const a = spots[k];
    const tex = wordTexture(w, lit ? "#fdf4ff" : "#9d8fb0", lit ? "#d946ef" : "#4c3a63");
    return <mesh key={w} position={[Math.cos(a) * radius, 0.33, Math.sin(a) * radius]} rotation={[-Math.PI / 2, 0, Math.PI / 2 - a]}><planeGeometry args={[6.4, 1.6]} /><meshBasicMaterial ref={(m) => { mats.current[k] = m; }} map={tex} transparent depthWrite={false} toneMapped={false} /></mesh>;
  })}</>;
}

/** Petals drifting down from the Lucky Tree. */
const PETAL_VERTEX = `attribute float aSeed;uniform float uTime;varying float vA;varying vec3 vC;
void main(){float t=fract(uTime*.05+aSeed);vec3 p=position;p.y=mix(15.,0.4,t);p.x+=sin(t*12.+aSeed*30.)*1.4;p.z+=cos(t*9.+aSeed*20.)*1.4;
vec4 mv=modelViewMatrix*vec4(p,1.);vA=smoothstep(0.,.1,t)*(1.-smoothstep(.9,1.,t));gl_PointSize=mv.z<-.5?min(24.,.55*(260./-mv.z)):0.;gl_Position=projectionMatrix*mv;vC=mix(vec3(1.,.55,.8),vec3(1.,.85,.4),step(.5,fract(aSeed*7.)));}`;
const PETAL_FRAGMENT = `varying float vA;varying vec3 vC;void main(){vec2 c=gl_PointCoord-.5;float d=length(c*vec2(1.,1.8));if(d>.5)discard;gl_FragColor=vec4(vC*1.3,vA);}`;
export function Petals({ count = 160, radius = 10 }: { count?: number; radius?: number }) {
  const geo = useMemo(() => {
    const pos = new Float32Array(count * 3), seed = new Float32Array(count);
    for (let i = 0; i < count; i++) { const a = hash01(i, 1) * Math.PI * 2, r = Math.sqrt(hash01(i, 2)) * radius; pos.set([Math.sin(a) * r, 0, Math.cos(a) * r], i * 3); seed[i] = hash01(i, 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1)); return g;
  }, [count, radius]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, d) => { uniforms.uTime.value += d; });
  return <points geometry={geo} frustumCulled={false}><shaderMaterial uniforms={uniforms} vertexShader={PETAL_VERTEX} fragmentShader={PETAL_FRAGMENT} transparent depthWrite={false} /></points>;
}

/** A little rowing boat with a lantern, bobbing as it drifts along the river. */
export function RiverBoat({ z, speed, phase, colour }: { z: number; speed: number; phase: number; colour: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current; if (!g) return;
    const t = clock.elapsedTime;
    g.position.set(((t * speed + phase) % 240) - 120, -0.55 + Math.sin(t * 1.6 + phase) * 0.08, z);
    g.rotation.set(Math.sin(t * 1.3 + phase) * 0.05, speed > 0 ? Math.PI / 2 : -Math.PI / 2, Math.sin(t * 1.1 + phase) * 0.06);
  });
  return (
    <group ref={ref}>
      <mesh scale={[1, 0.5, 2.6]}><sphereGeometry args={[1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color={colour} roughness={0.8} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.02, 0]} scale={[0.92, 1, 2.45]}><circleGeometry args={[1, 20]} /><meshStandardMaterial color="#6a4528" roughness={0.9} /></mesh>
      <mesh position={[0, 0.25, 0]}><boxGeometry args={[1.8, 0.1, 0.4]} /><meshStandardMaterial color="#8a5a32" /></mesh>
      <mesh position={[0, 0.9, 2]}><cylinderGeometry args={[0.03, 0.03, 1.6, 4]} /><meshStandardMaterial color="#2a2a30" /></mesh>
      <mesh position={[0, 1.55, 2]}><boxGeometry args={[0.3, 0.38, 0.3]} /><meshBasicMaterial color="#ffc96e" toneMapped={false} /></mesh>
    </group>
  );
}

/* ───────────── The castle across the river (finale) ───────────── */

function portalTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    r.addColorStop(0, "#ffffff"); r.addColorStop(0.2, "#f0abfc"); r.addColorStop(0.6, "#7c3aed"); r.addColorStop(1, "rgba(30,10,60,0)");
    g.fillStyle = r; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(255,255,255,0.5)"; g.lineWidth = 6;
    for (let k = 0; k < 5; k++) { g.beginPath(); for (let t = 0; t < 80; t++) { const a = (t / 80) * Math.PI * 3 + (k / 5) * Math.PI * 2, rr = (t / 80) * w * 0.48; g.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr); } g.stroke(); }
  });
}

/** A flickering brazier flame (point sprites rising, additive). */
function Flame({ at, colour }: { at: V3; colour: string }) {
  const dot = useMemo(() => softDotTexture(), []);
  const group = useRef<THREE.Group>(null);
  useEffect(() => () => dot.dispose(), [dot]);
  useFrame(({ clock }) => group.current?.children.forEach((c, i) => {
    const t = (clock.elapsedTime * 1.4 + i / 6) % 1;
    c.position.set(Math.sin(i * 2.1 + clock.elapsedTime * 3) * 0.15 * (1 - t), t * 1.8, Math.cos(i * 1.7) * 0.15 * (1 - t));
    const sc = (1 - t) * 1.6 + 0.2; c.scale.set(sc, sc * 1.3, 1);
  }));
  return <group ref={group} position={at}>{Array.from({ length: 6 }, (_, i) => <sprite key={i}><spriteMaterial map={dot} color={colour} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>)}</group>;
}

/** Victory fireworks over the castle: bursts of colour, one draw call, animated on the GPU. */
const FW_VERTEX = `attribute vec3 aDir;attribute float aBurst;attribute vec3 color;uniform float uTime;varying vec3 vC;varying float vA;
void main(){float cycle=3.2;float t=mod(uTime+aBurst*1.07,cycle)/cycle;float k=floor((uTime+aBurst*1.07)/cycle);
vec3 centre=vec3(sin(aBurst*12.9+k*3.1)*26.,sin(aBurst*7.3+k*1.7)*8.,cos(aBurst*5.1+k*2.3)*14.);
vec3 p=position+centre+aDir*(1.-pow(1.-t,3.))*14.-vec3(0.,t*t*6.,0.);
vec4 mv=modelViewMatrix*vec4(p,1.);vA=(1.-t)*smoothstep(0.,.05,t);gl_PointSize=mv.z<-.5?min(30.,2.6*(260./-mv.z)):0.;gl_Position=projectionMatrix*mv;vC=color;}`;
const FW_FRAGMENT = `varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vC*2.2,vA*smoothstep(.5,.1,d));}`;
function Fireworks({ at }: { at: V3 }) {
  const geo = useMemo(() => {
    const bursts = 6, per = 70, n = bursts * per;
    const pos = new Float32Array(n * 3), dir = new Float32Array(n * 3), burst = new Float32Array(n), col = new Float32Array(n * 3);
    const palette = ["#fb7185", "#fbbf24", "#34e1f0", "#c084fc", "#7ff5cf", "#ffffff"].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      const b = Math.floor(i / per), u = hash01(i, 1) * 2 - 1, a = hash01(i, 2) * Math.PI * 2, r = Math.sqrt(1 - u * u);
      dir.set([r * Math.cos(a), u, r * Math.sin(a)], i * 3); burst[i] = b;
      const c = palette[b % palette.length]; col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3)); g.setAttribute("aBurst", new THREE.BufferAttribute(burst, 1)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, []);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, d) => { uniforms.uTime.value += d; });
  return <points geometry={geo} position={at} frustumCulled={false}><shaderMaterial uniforms={uniforms} vertexShader={FW_VERTEX} fragmentShader={FW_FRAGMENT} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>;
}

export function ChanceCastle({ at, level, lit, mats }: { at: V3; level: number; lit: number; mats: Mats }) {
  const portal = useRef<THREE.Mesh>(null);
  const banners = useRef<(THREE.Mesh | null)[]>([]);
  const tex = useMemo(() => portalTexture(), []);
  const rose = useMemo(() => wheelFace(false), []);
  useEffect(() => () => { tex.dispose(); rose.dispose(); }, [tex, rose]);
  const k = level - 3; // 0..3
  const geos = useMemo(() => {
    const b = new Baker();
    const kw = 14 + k * 4, kh = 14 + k * 5, kd = 12 + k * 2;
    // Terrace and the grand stair.
    b.box("stone", [kw + 22, 3, kd + 16], [0, 1.5, -2], { c: "#8a879e", tile: 2.6 });
    b.box("stone", [kw + 22.6, 0.5, kd + 16.6], [0, 3.1, -2], { c: "#6f6c84" });
    for (let s = 0; s < 6; s++) b.box("stone", [10, 0.5, 1.1], [0, 0.25 + s * 0.5, (kd + 16) / 2 - 2 + 6 * 1.1 - s * 1.1 - 0.5], { c: "#a6a2b8" });
    // The keep.
    b.box("darkStone", [kw, kh, kd], [0, 3 + kh / 2, 0], { c: "#a19dba", tile: 3 });
    for (let x = -kw / 2 + 0.6; x <= kw / 2 - 0.5; x += 1.6) b.box("darkStone", [0.9, 1.1, 0.9], [x, 3 + kh + 0.55, kd / 2 - 0.4], { c: "#8f8ba8" });
    b.roof(kw * 0.9, kd * 0.9, 3 + kh, 0.95, "#8b8fb0", "darkStone", "#a19dba", 0.6);
    // Windows: rows of arched glowing windows, and a rose window above the door.
    const rows = 2 + k;
    for (let r = 0; r < rows; r++) for (let c = -2; c <= 2; c++) {
      if (r === 0 && Math.abs(c) < 1) continue;
      windowAt(b, c * (kw / 5.4), 3 + 3.6 + r * 3.8, kd / 2, 1.1, 2, 700 + r * 9 + c, { lit: (r + c) % 3 ? "#e879f9" : "#5eead4", cottage: false, arched: true, frame: "#2a2838" });
    }
    b.torus("gold", 2.4, 0.22, [0, 3 + kh * 0.62 + 2, kd / 2 + 0.15], { seg: 40 });
    b.torus("darkStone", 2.75, 0.4, [0, 3 + kh * 0.62 + 2, kd / 2 + 0.05], { seg: 40, c: "#8f8ba8" });
    // Buttresses between the window columns, each topped with a pinnacle.
    [-1.5, -0.5, 0.5, 1.5].forEach((q) => {
      const x = q * (kw / 5.4);
      b.box("darkStone", [0.8, kh * 0.92, 1.2], [x, 3 + (kh * 0.92) / 2, kd / 2 + 0.5], { c: "#8f8ba8", tile: 2 });
      b.cone("roof", 0.6, 2.4, 4, [x, 3 + kh * 0.92 + 1.2, kd / 2 + 0.5], { r: [0, Math.PI / 4, 0], c: "#8b8fb0" });
      b.sphere("glow", 0.16, [x, 3 + kh * 0.92 + 2.5, kd / 2 + 0.5], { c: "#e879f9" });
    });
    // Two great braziers flanking the stair.
    [-1, 1].forEach((sx) => {
      b.cyl("darkStone", 0.9, 1.2, 2.6, 8, [sx * 6.5, 4.3, kd / 2 + 6.5], { c: "#8f8ba8" });
      b.cyl("gold", 1.3, 0.9, 0.7, 12, [sx * 6.5, 5.9, kd / 2 + 6.5]);
    });
    // Towers: two at Level 3, four at Level 4, six from Level 5, the Level 6 central spire.
    const towers: [number, number, number, number][] = [[-kw / 2 - 2.5, kd / 2 - 1, 3.2, kh + 8], [kw / 2 + 2.5, kd / 2 - 1, 3.2, kh + (k === 0 ? 2 : 8)]];
    if (k >= 1) towers.push([-kw / 2 - 1, -kd / 2, 2.6, kh + 14], [kw / 2 + 1, -kd / 2, 2.6, kh + 14]);
    if (k >= 2) towers.push([-kw / 2 - 9, kd / 2 + 4, 2.4, kh - 2], [kw / 2 + 9, kd / 2 + 4, 2.4, kh - 2]);
    if (k >= 3) towers.push([0, -2, 4.2, kh + 34]);
    towers.forEach(([x, z, r, h], t) => {
      const broken = k === 0 && t === 1;
      b.cyl("darkStone", r, r * 1.08, h, 12, [x, 3 + h / 2, z], { c: "#a5a1bd", tile: 2.6 });
      b.cyl("darkStone", r + 0.5, r + 0.5, 0.8, 12, [x, 3 + h, z], { c: "#8f8ba8" });
      for (let f = 0; f < Math.floor(h / 5); f++) { const a = f * 1.3 + t; windowAt(b, x + Math.sin(a) * r, 6 + f * 5, z + Math.cos(a) * r, 0.8, 1.6, 800 + t * 11 + f, { lit: f % 2 ? "#e879f9" : "#ffc46b", cottage: false, arched: true, side: a, frame: "#2a2838" }); }
      if (!broken) {
        b.cone("roof", r + 0.9, r * 3.2, 12, [x, 3 + h + 0.4 + r * 1.6, z], { c: "#8b8fb0" });
        b.cyl("gold", 0.08, 0.08, 2.4, 6, [x, 3 + h + r * 3.2 + 1.4, z]);
        b.sphere("glow", 0.35, [x, 3 + h + r * 3.2 + 2.7, z], { c: "#e879f9" });
      } else {
        for (let q = 0; q < 6; q++) b.box("darkStone", [1, 0.8 + hash01(q, 3) * 2.4, 1], [x + Math.sin(q) * r * 0.8, 3 + h + 0.8, z + Math.cos(q) * r * 0.8], { c: "#8f8ba8" });
        b.blob("moss", 2, [x, 3 + h + 0.2, z], { c: "#4f8f55", detail: 0, s: [1.4, 0.3, 1.4] });
      }
    });
    if (k >= 2) {
      // Flying bridges between towers (Level 5 citadel art).
      [-1, 1].forEach((s) => {
        b.box("darkStone", [8, 1, 2.6], [s * (kw / 2 + 5.5), kh - 3, kd / 2 + 1.5], { c: "#8f8ba8" });
        b.torus("darkStone", 3.4, 0.4, [s * (kw / 2 + 5.5), kh - 3.4, kd / 2 + 1.5], { arc: Math.PI, seg: 12, r: [Math.PI, 0, 0], c: "#8f8ba8" });
        b.box("glow", [8, 0.12, 0.12], [s * (kw / 2 + 5.5), kh - 2.4, kd / 2 + 2.8], { c: "#5eead4" });
      });
    }
    // Portal arch.
    b.box("darkStone", [8.6, 9.5, 2.4], [0, 3 + 4.75, kd / 2 + 0.6], { c: "#8f8ba8" });
    b.torus("gold", 3, 0.2, [0, 3 + 5.6, kd / 2 + 1.85], { arc: Math.PI, seg: 20 });
    [-1, 1].forEach((s) => {
      b.box("gold", [0.4, 5.6, 0.4], [s * 3, 3 + 2.8, kd / 2 + 1.85]);
      buildCrystals(b, s * 8, kd / 2 + 6, 1.4, 90 + s, CH.magenta, 3.3);
      buildCrystals(b, s * (kw / 2 + 9), kd / 2 + 11, 1.6, 95 + s, CH.cyan, 0);
    });
    return b.build();
  }, [k]);
  useFrame(({ clock }) => {
    if (portal.current) { portal.current.rotation.z = -clock.elapsedTime * 0.6; (portal.current.material as THREE.MeshBasicMaterial).color.set(lit > 0.5 ? "#fff1c1" : "#b48cff"); }
    banners.current.forEach((m, i) => { if (m) m.rotation.y = Math.sin(clock.elapsedTime * 1.6 + i) * 0.18; });
  });
  const kw = 14 + k * 4, kd = 12 + k * 2, kh = 14 + k * 5;
  return (
    <group position={at}>
      <Baked geos={geos} mats={mats} />
      <mesh position={[0, 3 + kh * 0.62 + 2, kd / 2 + 0.3]}><circleGeometry args={[2.3, 40]} /><meshStandardMaterial map={rose} emissiveMap={rose} emissive="#ffffff" emissiveIntensity={lit > 0.5 ? 1.1 : 0.35} roughness={0.4} /></mesh>
      {[-1, 1].map((sx) => <Flame key={sx} at={[sx * 6.5, 6.3, kd / 2 + 6.5]} colour={lit > 0.5 ? "#ffb347" : "#c084fc"} />)}
      {lit > 0.5 ? <Fireworks at={[0, 3 + kh + 18, 0]} /> : null}
      <mesh ref={portal} position={[0, 3 + 4.5, kd / 2 + 1.9]}><circleGeometry args={[2.85, 40]} /><meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} /></mesh>
      {[-1, 1].map((s, i) => (
        <mesh key={s} ref={(m) => { banners.current[i] = m; }} position={[s * (kw / 2 - 2), 3 + kh * 0.55, kd / 2 + 0.3]}>
          <planeGeometry args={[2, 6]} /><meshStandardMaterial color={lit > 0.5 ? "#fb7185" : "#5b3b7a"} emissive={lit > 0.5 ? "#7a1030" : "#000000"} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <pointLight position={[0, 8, kd / 2 + 6]} color={lit > 0.5 ? "#ffd27a" : "#b07cff"} intensity={60} distance={40} decay={1.5} />
    </group>
  );
}

/** The Fog guardian: a storm with two eyes over the castle, in Chance Hollow's purple. */
export function FogGuardian({ at, strength, defeated }: { at: V3; strength: number; defeated: boolean }) {
  const dot = useMemo(() => softDotTexture(), []);
  const group = useRef<THREE.Group>(null), swirl = useRef<THREE.Group>(null), eyes = useRef<THREE.Group>(null);
  const shown = useRef(1);
  // The storm is two point clouds (one draw call each), not 90 separate sprites.
  const swirlGeos = useMemo(() => [0, 1].map((k) => {
    const pts: number[] = [];
    for (let i = 0; i < 90; i++) { if ((i % 4 === 0 ? 1 : 0) !== k) continue; const a = i * 0.7, r = 7 + (i % 9) * 1.8, y = -14 + (i % 16) * 2; pts.push(Math.cos(a) * r, y, Math.sin(a) * r); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); return g;
  }), []);
  useEffect(() => () => { dot.dispose(); swirlGeos.forEach((g) => g.dispose()); }, [dot, swirlGeos]);
  useFrame(({ clock }, delta) => {
    shown.current = THREE.MathUtils.damp(shown.current, defeated ? 0 : 0.5 + strength * 0.5, defeated ? 1.2 : 2, delta);
    if (group.current) { group.current.scale.setScalar(Math.max(0.001, shown.current)); group.current.visible = shown.current > 0.02; }
    if (swirl.current) swirl.current.rotation.y = clock.elapsedTime * 0.3;
    if (eyes.current) eyes.current.scale.set(1, Math.sin(clock.elapsedTime * 0.9) > 0.97 ? 0.1 : 1, 1);
  });
  return (
    <group ref={group} position={at}>
      <group ref={swirl}>{swirlGeos.map((g, k) => <points key={k} geometry={g}><pointsMaterial map={dot} size={13} sizeAttenuation color={k ? "#c084fc" : "#5b21b6"} transparent opacity={0.36} depthWrite={false} /></points>)}</group>
      <group ref={eyes} position={[0, 6, 17]}>
        {[-1, 1].map((s) => <sprite key={s} position={[s * 3.4, 0, 0]} scale={[4.6, 2.3, 1]}><spriteMaterial map={dot} color="#fde047" transparent depthWrite={false} toneMapped={false} /></sprite>)}
      </group>
    </group>
  );
}

/* ───────────── The cliff citadel (finale): a tall, slender tower perched on the cliff edge ───────────── */

/** Size of the main tower for a level (3..6): it grows taller and gathers more spires every year. */
export function citadelSize(level: number) {
  const k = level - 3, r = 5 + k * 0.6, h = 32 + k * 9;
  return { r, h, top: h + r * 3.4 + 2 };
}

/**
 * The castle at the end of the hollow. Its origin sits on the cliff top, with the tower's front
 * right at the edge (+z is out over the drop): a balcony and a bartizan hang out over the face
 * on carved corbels, and a long banner falls down the rock.
 */
export function CliffCitadel({ level, lit, mats }: { level: number; lit: boolean; mats: Mats }) {
  const k = level - 3, { r, h } = citadelSize(level);
  const banners = useRef<(THREE.Group | null)[]>([]);
  const rose = useMemo(() => wheelFace(false), []);
  useEffect(() => () => rose.dispose(), [rose]);
  const geos = useMemo(() => {
    const b = new Baker();
    const wall = "#a9a4c2", trim = "#8f8aa8", slate = "#6c5f9a";
    const tower = (x: number, z: number, tr: number, th: number, n: number, spire = true) => {
      b.cyl("darkStone", tr + 1.2, tr + 1.6, 5, 14, [x, 2.5, z], { c: trim, tile: 2.6 });
      b.cyl("darkStone", tr * 0.92, tr, th, 14, [x, th / 2, z], { c: wall, tile: 2.6 });
      for (let y = 9; y < th - 2; y += 9) b.cyl("darkStone", tr + 0.35, tr + 0.35, 0.6, 14, [x, y, z], { c: trim });
      for (let y = 6, f = 0; y < th - 3; y += 4.6, f++) for (let q = 0; q < 5; q++) {
        const a = -Math.PI * 0.55 + (q / 4) * Math.PI * 1.1 + (f % 2) * 0.3;
        windowAt(b, x + Math.sin(a) * tr * 0.95, y, z + Math.cos(a) * tr * 0.95, 0.75, 1.7, n * 50 + f * 7 + q, { lit: (f + q + n) % 4 === 0 ? null : (f + q) % 3 ? "#e879f9" : (f + q) % 2 ? "#ffc46b" : "#5eead4", cottage: false, arched: true, side: a, frame: "#2a2838" });
      }
      b.cyl("darkStone", tr + 0.9, tr + 0.6, 1.4, 16, [x, th + 0.7, z], { c: trim });
      for (let q = 0; q < 12; q++) { const a = (q / 12) * Math.PI * 2; b.box("darkStone", [0.9, 1.2, 0.8], [x + Math.sin(a) * (tr + 0.55), th + 1.9, z + Math.cos(a) * (tr + 0.55)], { r: [0, a, 0], c: trim }); }
      if (!spire) return;
      b.cone("roof", tr + 0.6, tr * 3.4, 16, [x, th + 1.4 + tr * 1.7, z], { c: slate, tile: 2 });
      b.cyl("gold", 0.1, 0.1, 3, 6, [x, th + 1.4 + tr * 3.4 + 1.3, z]);
      b.sphere("glow", 0.4, [x, th + 1.4 + tr * 3.4 + 3, z], { c: "#e879f9" });
    };
    // Behind the main tower: more towers each year, joined by walls and (Level 6) a sky bridge.
    const back: [number, number, number, number][] = [[-11, -9, 3.2, h * 0.62], [11, -12, 3.4, h * 0.72], [0, -20, 4, h * 0.85], [-18, -22, 2.8, h * 0.55]].slice(0, k + 1) as [number, number, number, number][];
    back.forEach(([x, z, tr, th], i) => {
      tower(x, z, tr, th, 10 + i);
      const d = Math.hypot(x, z), ry = Math.atan2(x, z);
      b.at([x / 2, 0, z / 2], ry, () => { b.box("darkStone", [3, Math.min(th, h) * 0.45, d], [0, Math.min(th, h) * 0.225, 0], { c: wall, tile: 2.6 }); for (let q = -d / 2 + 1; q < d / 2; q += 1.6) b.box("darkStone", [3.2, 0.9, 0.8], [0, Math.min(th, h) * 0.45 + 0.45, q], { c: trim }); });
    });
    if (k >= 3) {
      b.box("darkStone", [2.6, 1, 20], [0, h * 0.7, -10], { c: trim });
      b.torus("darkStone", 9.5, 0.45, [0, h * 0.7 - 0.2, -10], { arc: Math.PI, seg: 14, r: [Math.PI, Math.PI / 2, 0], s: [1, 0.35, 1], c: trim });
      b.box("glow", [0.12, 0.12, 20], [1.3, h * 0.7 + 0.6, -10], { c: "#5eead4" });
    }
    tower(0, 0, r, h, 1);
    // Bartizans: little turrets hung on the main tower near the top, on corbels.
    for (let q = 0; q < 2 + k; q++) {
      const a = (q / (2 + k)) * Math.PI * 2 + Math.PI / 4, x = Math.sin(a) * (r + 1), z = Math.cos(a) * (r + 1), y = h - 7 - (q % 2) * 6;
      b.cone("darkStone", 1.5, 3, 10, [x, y - 1.5, z], { r: [Math.PI, 0, 0], c: trim });
      b.cyl("darkStone", 1.5, 1.5, 4.5, 10, [x, y + 2.2, z], { c: wall });
      windowAt(b, x + Math.sin(a) * 1.45, y + 2.4, z + Math.cos(a) * 1.45, 0.5, 1, 900 + q, { lit: "#ffc46b", cottage: false, arched: true, side: a, frame: "#2a2838" });
      b.cone("roof", 1.9, 4.2, 10, [x, y + 6.5, z], { c: slate });
      b.sphere("glow", 0.22, [x, y + 8.8, z], { c: "#5eead4" });
    }
    // The balcony that hangs out over the drop, on stepped corbels, with a rose window above it.
    const by = 11;
    b.cyl("darkStone", 4.6, 4.6, 0.8, 18, [0, by, r + 2.2], { c: trim });
    for (let q = 0; q < 4; q++) b.cone("darkStone", 4.2 - q * 0.9, 2.2, 14, [0, by - 1.5 - q * 1.6, r + 2.2 - q * 0.25], { r: [Math.PI, 0, 0], c: q % 2 ? trim : wall });
    for (let q = 0; q < 15; q++) { const a = -Math.PI * 0.5 + (q / 14) * Math.PI; b.box("darkStone", [0.25, 1.1, 0.25], [Math.sin(a) * 4.3, by + 0.95, r + 2.2 + Math.cos(a) * 4.3], { c: trim }); }
    b.torus("darkStone", 4.3, 0.16, [0, by + 1.55, r + 2.2], { arc: Math.PI, seg: 16, r: [Math.PI / 2, 0, Math.PI], c: trim });
    b.box("darkStone", [3, 4.6, 0.6], [0, by + 2.7, r - 0.1], { c: "#2a2838" });
    b.torus("gold", 1.5, 0.12, [0, by + 5, r - 0.15], { arc: Math.PI, seg: 14 });
    b.box("glow", [2.4, 3.6, 0.1], [0, by + 2.4, r + 0.02], { c: "#b48cff" });
    b.torus("darkStone", 2.9, 0.35, [0, by + 10, r - 0.1], { seg: 32, c: trim });
    // Corbel ribs running down the cliff face under the tower, and roots of ivy.
    for (let q = -2; q <= 2; q++) { b.box("darkStone", [0.9, 9, 1.6], [q * 2.2, -3.5, r - 0.2], { c: trim }); }
    for (let q = 0; q < 10; q++) b.blob("moss", 1 + hash01(q, 3), [(hash01(q, 4) - 0.5) * 12, -2 - hash01(q, 5) * 12, r + 0.6], { c: "#3f7a49", detail: 0, s: [1, 1.8, 0.5] });
    return b.build();
  }, [k, r, h]);
  useFrame(({ clock }) => banners.current.forEach((m, i) => { if (m) { m.rotation.y = Math.sin(clock.elapsedTime * 1.2 + i) * 0.12; m.rotation.x = Math.sin(clock.elapsedTime * 0.9 + i * 2) * 0.04; } }));
  return (
    <group>
      <Baked geos={geos} mats={mats} />
      <mesh position={[0, 21, r - 0.05]}><circleGeometry args={[2.6, 40]} /><meshStandardMaterial map={rose} emissiveMap={rose} emissive="#ffffff" emissiveIntensity={lit ? 1.2 : 0.5} roughness={0.4} /></mesh>
      <group position={[0, 12.6, r + 3.6]}><DistanceCull range={100}>{[-1, 1].map((sx) => <Flame key={sx} at={[sx * 3.4, 0, 0]} colour={lit ? "#ffb347" : "#c084fc"} />)}</DistanceCull></group>
      {[-1, 1].map((sx, i) => (
        <group key={sx} ref={(m) => { banners.current[i] = m; }} position={[sx * 3.2, 10, r + 0.4]}>
          <mesh position={[0, -9, 0]}><planeGeometry args={[2.2, 18]} /><meshStandardMaterial color={lit ? "#fb7185" : "#5b3b7a"} emissive={lit ? "#7a1030" : "#1a0b2a"} roughness={0.9} side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, -9, 0.02]}><planeGeometry args={[1.4, 1.4]} /><meshBasicMaterial color={lit ? "#ffd36a" : "#a78bfa"} toneMapped={false} side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
      {lit ? <Fireworks at={[0, h + 26, 0]} /> : null}
      <pointLight position={[0, 14, r + 6]} color={lit ? "#ffd27a" : "#b07cff"} intensity={90} distance={45} decay={1.4} />
    </group>
  );
}

/** Hides its children beyond `range` metres from the camera (detailed props far off cost draw calls but can't be seen through the trees). */
export function DistanceCull({ at, range, children }: { at?: V3; range: number; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    const g = ref.current; if (!g) return;
    if (at) p.set(...at); else g.getWorldPosition(p);
    g.visible = camera.position.distanceTo(p) < range;
  });
  return <group ref={ref}>{children}</group>;
}
