"use client";
// Small living details for Measurelands: butterflies over the gardens, little
// boats drifting down the river, painted shop signs, a "How tall are you?" chart and fountain jets.
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import { ML, rulerTexture, woodTexture, type V3 } from "./MeasureKit";

/* ───────────── Butterflies ───────────── */

export function Butterflies({ spots }: { spots: V3[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0.32, 0.05, 0.18, 0.28, 0, -0.16, 0, 0, 0, 0.28, 0, -0.16, 0.18, -0.02, -0.3], 3)); g.computeVertexNormals(); return g; }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const flies = useMemo(() => spots.flatMap((s, si) => [0, 1, 2].map((k) => ({ s, p: hash01(si * 3 + k, 171) * 6.28, r: 1.2 + hash01(si * 3 + k, 172) * 1.6, c: ["#f472b6", "#facc15", "#60a5fa", "#fb923c", "#a78bfa"][(si + k) % 5] }))), [spots]);
  const tmp = useMemo(() => ({ body: new THREE.Object3D(), wing: new THREE.Matrix4(), out: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), one: new THREE.Vector3(1, 1, 1), flip: new THREE.Vector3(-1, 1, 1), zero: new THREE.Vector3(), c: new THREE.Color() }), []);
  useEffect(() => {
    const m = mesh.current; if (!m) return;
    flies.forEach((f, i) => { tmp.c.set(f.c); m.setColorAt(i * 2, tmp.c); m.setColorAt(i * 2 + 1, tmp.c); });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [flies, tmp]);
  // All the wings are instances of one mesh: one draw call for every butterfly in town.
  useFrame(({ clock }) => {
    const m = mesh.current; if (!m) return;
    flies.forEach((f, i) => {
      const t = clock.elapsedTime * 0.7 + f.p, body = tmp.body;
      body.position.set(f.s[0] + Math.sin(t) * f.r + Math.sin(t * 2.3) * 0.3, f.s[1] + 0.8 + Math.sin(t * 1.7) * 0.4, f.s[2] + Math.cos(t * 0.8) * f.r);
      body.rotation.set(0, -t, 0); body.updateMatrix();
      const flap = Math.sin(clock.elapsedTime * 16 + i) * 1.1;
      [1, -1].forEach((side, k) => {
        tmp.wing.compose(tmp.zero, tmp.q.setFromEuler(tmp.e.set(0, 0, side * flap)), side > 0 ? tmp.one : tmp.flip);
        m.setMatrixAt(i * 2 + k, tmp.out.multiplyMatrices(body.matrix, tmp.wing));
      });
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[geo, undefined, Math.max(1, flies.length * 2)]} frustumCulled={false}><meshBasicMaterial side={THREE.DoubleSide} /></instancedMesh>;
}

/* ───────────── Boats on the river ───────────── */

function Boat({ n }: { n: number }) {
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTexture(), color: ["#b45f3a", "#3f7aa8", "#e0a93a"][n % 3], roughness: 0.8 }), [n]);
  useEffect(() => () => wood.dispose(), [wood]);
  return (
    <group>
      <mesh material={wood} scale={[1, 0.45, 2.4]} position={[0, 0.1, 0]}><sphereGeometry args={[0.9, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /></mesh>
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 2.4, 1]}><circleGeometry args={[0.85, 14]} /><meshStandardMaterial color="#6b4428" /></mesh>
      <mesh position={[0, 1.6, 0.2]}><cylinderGeometry args={[0.05, 0.06, 3, 6]} /><meshStandardMaterial color="#5a3a22" /></mesh>
      <mesh position={[0, 1.8, -0.4]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[1.2, 2.2]} /><meshStandardMaterial color={n % 2 ? "#fff6e0" : "#f6c453"} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 3.2, 0.2]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.6, 0.3]} /><meshBasicMaterial color={["#ef4444", "#7c3aed", "#22c55e"][n % 3]} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

export function Boats({ count, riverZ, y }: { count: number; riverZ: number; y: number }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const boats = useMemo(() => Array.from({ length: count }, (_, n) => ({ dir: n % 2 ? 1 : -1, lane: n % 2 ? 1.6 : -1.6, speed: 1.4 + hash01(n, 181) * 0.8, offset: hash01(n, 182) * 400 })), [count]);
  useFrame(({ clock, camera }) => boats.forEach((b, n) => {
    const g = refs.current[n]; if (!g) return;
    const L = 360, t = ((clock.elapsedTime * b.speed + b.offset) % L) - L / 2;
    g.position.set(b.dir * t, y + Math.sin(clock.elapsedTime * 1.6 + n) * 0.06, riverZ + b.lane);
    // Boats far along the river are specks; skip drawing them.
    g.visible = g.position.distanceTo(camera.position) < 80;
    g.rotation.set(Math.sin(clock.elapsedTime * 1.3 + n) * 0.05, b.dir > 0 ? Math.PI / 2 : -Math.PI / 2, Math.sin(clock.elapsedTime * 1.1 + n) * 0.05);
  }));
  return <>{boats.map((_, n) => <group key={n} ref={(g) => { refs.current[n] = g; }} scale={0.9}><Boat n={n} /></group>)}</>;
}

/* ───────────── Shop signs (painted boards) ───────────── */

const SHOPS: { name: string; icon: (g: CanvasRenderingContext2D, x: number, y: number) => void; bg: string }[] = [
  { name: "RULER & CO", bg: "#2f5a7a", icon: (g, x, y) => { g.fillStyle = "#f2c94c"; g.fillRect(x - 60, y - 14, 120, 28); g.fillStyle = "#3a2410"; for (let k = 0; k <= 12; k++) g.fillRect(x - 58 + k * 9.6, y - 14, 3, k % 4 ? 10 : 18); } },
  { name: "TICK TOCK", bg: "#6b2f5a", icon: (g, x, y) => { g.fillStyle = "#fff4d6"; g.beginPath(); g.arc(x, y, 34, 0, Math.PI * 2); g.fill(); g.strokeStyle = "#3a2410"; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 24); g.moveTo(x, y); g.lineTo(x + 16, y + 6); g.stroke(); } },
  { name: "THE JUG", bg: "#1f6a6a", icon: (g, x, y) => { g.fillStyle = "#bdf3ff"; g.fillRect(x - 24, y - 34, 48, 68); g.fillStyle = "#38bdf8"; g.fillRect(x - 24, y, 48, 34); g.strokeStyle = "#fff"; g.lineWidth = 4; g.strokeRect(x - 24, y - 34, 48, 68); for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x - 24, y - 20 + k * 14); g.lineTo(x - 10, y - 20 + k * 14); g.stroke(); } } },
  { name: "SCALES BAKERY", bg: "#8a4a1c", icon: (g, x, y) => { g.strokeStyle = "#f6c453"; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y - 34); g.lineTo(x, y + 30); g.moveTo(x - 46, y - 20); g.lineTo(x + 46, y - 20); g.stroke(); g.fillStyle = "#f6c453"; [-1, 1].forEach((s) => { g.beginPath(); g.arc(x + s * 46, y + 4, 18, 0, Math.PI); g.fill(); }); } },
  { name: "MAPS & METRES", bg: "#3f6a2f", icon: (g, x, y) => { g.fillStyle = "#f6e7c1"; g.fillRect(x - 44, y - 30, 88, 60); g.strokeStyle = "#b91c1c"; g.lineWidth = 5; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(x - 34, y + 18); g.quadraticCurveTo(x, y - 30, x + 34, y + 10); g.stroke(); g.setLineDash([]); } },
  { name: "HOURGLASS TEAS", bg: "#5a3a7a", icon: (g, x, y) => { g.fillStyle = "#f6c453"; g.beginPath(); g.moveTo(x - 26, y - 34); g.lineTo(x + 26, y - 34); g.lineTo(x, y); g.lineTo(x + 26, y + 34); g.lineTo(x - 26, y + 34); g.lineTo(x, y); g.fill(); } },
];
let SIGN_ATLAS: THREE.CanvasTexture | null = null;
export function shopSignAtlas() {
  if (SIGN_ATLAS) return SIGN_ATLAS;
  SIGN_ATLAS = canvasTexture(768, 512, (g) => {
    SHOPS.forEach((s, k) => {
      const x0 = (k % 3) * 256, y0 = Math.floor(k / 3) * 256;
      g.fillStyle = "#5a3a22"; g.fillRect(x0, y0, 256, 256);
      g.fillStyle = s.bg; g.beginPath(); g.roundRect(x0 + 12, y0 + 12, 232, 232, 22); g.fill();
      g.strokeStyle = "#e8b54a"; g.lineWidth = 8; g.beginPath(); g.roundRect(x0 + 18, y0 + 18, 220, 220, 18); g.stroke();
      s.icon(g, x0 + 128, y0 + 100);
      g.fillStyle = "#fff3d6"; g.font = `900 ${s.name.length > 10 ? 26 : 34}px ui-rounded, system-ui, sans-serif`; g.textAlign = "center"; g.fillText(s.name, x0 + 128, y0 + 196);
    });
  });
  return SIGN_ATLAS;
}
/** UVs for one shop sign on a plane / box face (atlas cell k). */
export function signCell(geo: THREE.BufferGeometry, k: number) {
  const uv = geo.attributes.uv as THREE.BufferAttribute, n = geo.attributes.normal, cx = k % 3, cy = 1 - Math.floor(k / 3);
  // Mirror the back face so the lettering reads the right way round from both sides.
  for (let i = 0; i < uv.count; i++) { const u = n && n.getX(i) < -0.5 ? 1 - uv.getX(i) : uv.getX(i); uv.setXY(i, (cx + u) / 3, (cy + uv.getY(i)) / 2); }
  return geo;
}
export const SHOP_COUNT = SHOPS.length;

/* ───────────── "How tall are you?" height chart ───────────── */

export function HeightChart({ at, ry }: { at: V3; ry: number }) {
  const tex = useMemo(() => canvasTexture(256, 1024, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, 0); grad.addColorStop(0, "#f6e7c1"); grad.addColorStop(1, "#ead6a6"); g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.fillStyle = "#7c3aed"; g.fillRect(0, 0, w, 120); g.fillStyle = "#fff"; g.font = "900 34px ui-rounded, sans-serif"; g.textAlign = "center"; g.fillText("HOW TALL", w / 2, 52); g.fillText("ARE YOU?", w / 2, 96);
    // 0–180 cm over the remaining height.
    const top = 130, span = h - top - 10;
    g.strokeStyle = "#3a2410"; g.fillStyle = "#3a2410"; g.textAlign = "left"; g.font = "800 22px ui-rounded, sans-serif";
    for (let cm = 0; cm <= 180; cm += 2) { const y = h - 10 - (cm / 180) * span, l = cm % 10 === 0 ? 70 : 30; g.lineWidth = cm % 10 === 0 ? 4 : 2; g.beginPath(); g.moveTo(0, y); g.lineTo(l, y); g.stroke(); if (cm % 20 === 0 && cm > 0) g.fillText(`${cm} cm`, 80, y + 8); }
    [["🐇", 40], ["🐕", 70], ["🧒", 125]].forEach(([e, cm]) => { g.font = "40px sans-serif"; g.fillText(String(e), 190, h - 10 - ((cm as number) / 180) * span + 14); });
  }), []);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <mesh position={[0, 1.35, 0]}><boxGeometry args={[0.8, 2.7, 0.12]} /><meshStandardMaterial color="#6b4428" /></mesh>
      <mesh position={[0, 1.4, 0.07]}><planeGeometry args={[0.68, 2.6]} /><meshStandardMaterial map={tex} /></mesh>
      <mesh position={[0, 2.85, 0]}><boxGeometry args={[1, 0.2, 0.3]} /><meshStandardMaterial color="#5a3a22" /></mesh>
    </group>
  );
}

/* ───────────── Fountain jets around the jug basin ───────────── */

export function FountainJets({ at, radius = 4.4, on = true }: { at: V3; radius?: number; on?: boolean }) {
  const n = 8, per = 14;
  const dot = useMemo(() => softDotTexture(), []);
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * per * 3), 3)); return g; }, []);
  const mat = useRef<THREE.PointsMaterial>(null);
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  useFrame(({ clock }, d) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array;
    for (let j = 0; j < n; j++) for (let k = 0; k < per; k++) {
      const i = j * per + k, t = (clock.elapsedTime * 0.8 + k / per) % 1, ang = (j / n) * Math.PI * 2;
      const r = radius - t * 1.8;
      p[i * 3] = Math.sin(ang) * r; p[i * 3 + 1] = 0.9 + t * 3 - t * t * 3.4; p[i * 3 + 2] = Math.cos(ang) * r;
    }
    a.needsUpdate = true;
    if (mat.current) mat.current.opacity = THREE.MathUtils.damp(mat.current.opacity, on ? 0.8 : 0, 2, d);
  });
  return <points geometry={geo} position={at} frustumCulled={false}><pointsMaterial ref={mat} map={dot} color="#d6f7ff" size={0.55} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>;
}

/** A giant ruler laid along a footpath as a bench-height "measure your jump" strip. */
export function JumpStrip({ at, ry, length = 6 }: { at: V3; ry: number; length?: number }) {
  const tex = useMemo(() => { const t = rulerTexture(0); t.center.set(0.5, 0.5); return t; }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.04, 0]}><planeGeometry args={[0.9, length]} /><meshStandardMaterial map={tex} roughness={0.6} /></mesh>
      <mesh position={[-length / 2 - 0.2, 0.25, 0]}><boxGeometry args={[0.2, 0.5, 1]} /><meshStandardMaterial color={ML.brass} metalness={0.8} roughness={0.3} /></mesh>
    </group>
  );
}

/* ───────────── Milestones: "how far to..." in metres ───────────── */

export const MILESTONES = [["SQUARE", "40 m"], ["GRAND CLOCK", "120 m"], ["RULER DIST.", "30 m"], ["MEASURE LAB", "30 m"]] as const;
let MILE_ATLAS: THREE.CanvasTexture | null = null;
export function milestoneAtlas() {
  if (MILE_ATLAS) return MILE_ATLAS;
  MILE_ATLAS = canvasTexture(512, 512, (g) => {
    MILESTONES.forEach(([place, dist], k) => {
      const x0 = (k % 2) * 256, y0 = Math.floor(k / 2) * 256;
      g.fillStyle = "#e9dcc0"; g.fillRect(x0, y0, 256, 256);
      g.strokeStyle = "#8a7a5a"; g.lineWidth = 6; g.strokeRect(x0 + 10, y0 + 10, 236, 236);
      g.fillStyle = "#3a2a18"; g.textAlign = "center"; g.font = "900 30px Georgia, serif"; g.fillText(place, x0 + 128, y0 + 80);
      g.font = "900 64px Georgia, serif"; g.fillStyle = "#7c3aed"; g.fillText(dist, x0 + 128, y0 + 160);
      g.fillStyle = "#3a2a18"; g.font = "900 40px sans-serif"; g.fillText("➜", x0 + 128, y0 + 215);
    });
  });
  return MILE_ATLAS;
}
export function milestoneCell(geo: THREE.BufferGeometry, k: number) {
  const uv = geo.attributes.uv as THREE.BufferAttribute, cx = k % 2, cy = 1 - Math.floor(k / 2);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + uv.getX(i)) / 2, (cy + uv.getY(i)) / 2);
  return geo;
}
