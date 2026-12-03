"use client";
// Statistica's landmarks, restyled for the valley sanctuary. Each comes back
// to life as its weeks are finished: the Tally Wall carved into the cliff fills with gold, the
// watermill turns, crystal columns rise from the waterfall pool as a bar chart, and the star dome
// on the cliff top opens to the sky. The Great Hall waits under the Great Falls.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { canvasTexture } from "@/components/world3d/three-build-utils";
import { AUTUMN, KitMeshes, ST } from "./StatKit";
import { archWindow, finial, hall, lantern, leafArch, spire, sweptRoof, tree, urn } from "./StatBuild";
import type { GateLook, StoneLook, V3 } from "./StatLayout";

const damp = THREE.MathUtils.damp;
const font = "ui-rounded, system-ui, sans-serif";

/* ───────────── Data Groves: the Tally Wall carved into the cliff ───────────── */

export function TallyWall({ at, ry, progress }: { at: V3; ry: number; progress: number }) {
  const marks = useRef<THREE.InstancedMesh>(null);
  const shown = useRef(progress);
  // Five groups of five: four uprights and a slash (one instanced draw call).
  const tally = useMemo(() => Array.from({ length: 25 }, (_, i) => { const g = Math.floor(i / 5), k = i % 5, gx = -5.2 + g * 2.6; return k < 4 ? { x: gx + k * 0.42 - 0.63, rot: 0, len: 2.1 } : { x: gx, rot: -1.05, len: 2.6 }; }), []);
  const markGeo = useMemo(() => new THREE.BoxGeometry(0.16, 1, 0.12), []);
  const tmp = useMemo(() => ({ o: new THREE.Object3D(), dim: new THREE.Color("#9c968a"), gold: new THREE.Color("#ffd27a"), c: new THREE.Color() }), []);
  useEffect(() => {
    const m = marks.current; if (!m) return;
    tally.forEach((t, i) => { tmp.o.position.set(t.x, 4.2, 0.28); tmp.o.rotation.set(0, 0, t.rot); tmp.o.scale.set(1, t.len, 1); tmp.o.updateMatrix(); m.setMatrixAt(i, tmp.o.matrix); m.setColorAt(i, tmp.dim); });
    m.instanceMatrix.needsUpdate = true;
  }, [tally, tmp]);
  useEffect(() => () => markGeo.dispose(), [markGeo]);
  useFrame(({ clock }, d) => {
    shown.current = damp(shown.current, progress, 1.2, d);
    const m = marks.current; if (!m) return;
    const lit = shown.current * 25;
    for (let i = 0; i < 25; i++) { const on = Math.min(1, Math.max(0, lit - i)); m.setColorAt(i, tmp.c.copy(tmp.dim).lerp(tmp.gold, on).multiplyScalar(1 + on * (1.4 + Math.sin(clock.elapsedTime * 2 + i) * 0.25))); }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <KitMeshes build={(k) => {
        // A tall carved panel set into the rock, framed by slender columns and a leaf arch.
        k.box("stone", [15, 0.6, 3.6], [0, 0.3, 0.6], "#e4ddcc");
        k.box("stone", [13.6, 7.4, 0.8], [0, 4.3, -0.4], "#ece6d8");
        k.box("stone", [12.6, 4.2, 0.2], [0, 4.2, 0.08], "#d8d0bf");
        [-1, 1].forEach((s) => { k.cyl("stone", 0.28, 0.34, 8.4, [s * 7.1, 4.8, 0.3], "#f4efe5", 10); k.cyl("stone", 0.4, 0.3, 0.4, [s * 7.1, 9.1, 0.3], "#f4efe5", 10); lantern(k, s * 7.1, 9.2, 1.1, 0.9); });
        leafArch(k, 14.2, 8.4, 3);
        k.box("stone", [13.4, 0.4, 1.4], [0, 8.2, 0.1], "#f4efe5");
        // A little channel of water runs along the foot of the wall.
        k.box("stone", [13, 0.4, 1.2], [0, 0.75, 1.8], "#d8d0bf");
        k.box("water", [12.4, 0.1, 0.8], [0, 0.92, 1.8], "#ffffff");
        // Steps and urns in front.
        for (let s = 0; s < 3; s++) k.box("flag", [9 - s * 1.2, 0.2, 1], [0, 0.1 + s * 0.2, 3.6 - s * 0.6], "#ffffff");
        urn(k, -5, 0.6, 3.2, 1); urn(k, 5, 0.6, 3.2, 2);
      }} />
      <instancedMesh ref={marks} args={[markGeo, undefined, 25]}><meshBasicMaterial toneMapped={false} /></instancedMesh>
    </group>
  );
}

/** The Data Groves watermill: a big timber wheel in the river that turns once the groves are restored. */
export function WaterWheel({ at, ry, spin }: { at: V3; ry: number; spin: number }) {
  const wheel = useRef<THREE.Group>(null);
  const speed = useRef(spin);
  useFrame((_, d) => { speed.current = damp(speed.current, spin, 1, d); if (wheel.current) wheel.current.rotation.x -= d * speed.current; });
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <KitMeshes build={(k) => {
        [-1, 1].forEach((s) => { k.box("stone", [0.8, 4.2, 1], [s * 1.5, 1.6, 0], "#e4ddcc"); k.box("wood", [0.3, 0.3, 1.2], [s * 1.5, 3.8, 0], ST.timber); });
        k.box("wood", [3.6, 0.3, 0.3], [0, 3.9, 0], ST.timber);
        lantern(k, 0, 3.75, 0, 0.3);
      }} />
      <group ref={wheel} position={[0, 2.6, 0]}>
        <KitMeshes build={(k) => {
          k.cyl("wood", 0.35, 0.35, 2.6, [0, 0, 0], "#7a5233", 10, [0, 0, Math.PI / 2]);
          [-0.9, 0.9].forEach((x) => k.geo("wood", new THREE.TorusGeometry(3, 0.12, 6, 32), [x, 0, 0], "#8a5c3a", [0, Math.PI / 2, 0]));
          for (let s = 0; s < 16; s++) {
            const a = (s / 16) * Math.PI * 2;
            [-0.9, 0.9].forEach((x) => k.geo("wood", new THREE.BoxGeometry(0.12, 3, 0.12), [x, Math.sin(a) * 1.5, Math.cos(a) * 1.5], "#8a5c3a", [a, 0, 0]));
            k.geo("wood", new THREE.BoxGeometry(2, 0.7, 0.1), [0, Math.sin(a) * 3.05, Math.cos(a) * 3.05], "#a87a50", [a, 0, 0]);
          }
        }} />
      </group>
    </group>
  );
}

/* ───────────── Chart Crystals: a bar chart of crystal columns rising from the pool ───────────── */

const BARS = [0.45, 0.75, 1, 0.6, 0.85, 0.35];
const BAR_TINTS = ["#8be3f5", "#7fd6e8", "#a5c4ff", "#7ff0e0", "#c4b5fd", "#9fd8ff"];
export function CrystalColumns({ at, ry, progress }: { at: V3; ry: number; progress: number }) {
  const bars = useRef<(THREE.Group | null)[]>([]), mats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const shown = useRef(progress);
  useFrame(({ clock }, d) => {
    shown.current = damp(shown.current, progress, 1.1, d);
    bars.current.forEach((b, i) => { if (!b) return; const grow = 0.08 + Math.min(1, shown.current * 1.15) * 0.92; b.scale.set(1, Math.max(0.05, BARS[i] * grow), 1); });
    mats.current.forEach((m, i) => { if (m) m.emissiveIntensity = 0.15 + shown.current * (0.9 + Math.sin(clock.elapsedTime * 1.6 + i) * 0.2); });
  });
  const H = 10, gap = 2.3;
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <KitMeshes build={(k) => {
        // Stone plinths in the water, a curved stone baseline and a carved scale post.
        BARS.forEach((_, i) => { const x = (i - 2.5) * gap; k.cyl("stone", 0.95, 1.1, 0.9, [x, 0, 0], "#e4ddcc", 6); k.cyl("metal", 1.0, 1.0, 0.1, [x, 0.45, 0], ST.gold, 6); });
        k.box("stone", [gap * 6 + 1.2, 0.35, 0.5], [0, 0.4, 1.4], "#f4efe5");
        k.cyl("stone", 0.22, 0.28, H + 1.5, [-3 * gap - 1.2, (H + 1.5) / 2, 0], "#f4efe5", 8);
        for (let t = 1; t <= 5; t++) { k.box("metal", [0.7, 0.08, 0.08], [-3 * gap - 1.2, (t / 5) * H, 0.2], ST.gold); }
        k.at(-3 * gap - 1.2, H + 1.5, 0, 0, () => finial(k, 0, 1.4));
        leafArch(k, gap * 6 + 2.6, H + 0.4, 9);
        k.cyl("stone", 0.22, 0.28, H + 1.2, [3 * gap + 1.3, (H + 1.2) / 2, 0], "#f4efe5", 8);
      }} />
      {BARS.map((_, i) => (
        <group key={i} ref={(g) => { bars.current[i] = g; }} position={[(i - 2.5) * gap, 0.45, 0]} scale={[1, 0.05, 1]}>
          <mesh position={[0, H / 2, 0]} castShadow><cylinderGeometry args={[0.72, 0.82, H, 6]} /><meshStandardMaterial ref={(m) => { mats.current[i] = m; }} color={BAR_TINTS[i]} emissive={BAR_TINTS[i]} emissiveIntensity={0.2} roughness={0.08} metalness={0.2} transparent opacity={0.9} flatShading /></mesh>
          <mesh position={[0, H + 0.7, 0]}><coneGeometry args={[0.72, 1.4, 6]} /><meshStandardMaterial color="#ffffff" emissive={BAR_TINTS[i]} emissiveIntensity={0.8} flatShading /></mesh>
        </group>
      ))}
    </group>
  );
}

/* ───────────── Insight Observatory: the star dome on the cliff top ───────────── */

function globeTexture() {
  return canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = "#13263a"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(242,188,69,0.85)"; g.lineWidth = 2;
    for (let x = 0; x <= w; x += w / 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += h / 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let c = 0; c < 9; c++) {
      const cx = 30 + c * 55, cy = 60 + (c % 3) * 60;
      if (c % 3 === 0) [0.4, 0.8, 0.6, 1].forEach((v, k) => { g.fillStyle = ["#e85d63", "#f2bc45", "#79b85a", "#59add1"][k]; g.fillRect(cx + k * 9, cy + 30 - v * 30, 7, v * 30); });
      else if (c % 3 === 1) { let a0 = 0; [0.35, 0.25, 0.4].forEach((v, k) => { g.fillStyle = ["#e85d63", "#f2bc45", "#79b85a"][k]; g.beginPath(); g.moveTo(cx + 15, cy + 15); g.arc(cx + 15, cy + 15, 15, a0, a0 + v * Math.PI * 2); g.fill(); a0 += v * Math.PI * 2; }); }
      else { g.strokeStyle = "#7dd3fc"; g.lineWidth = 3; g.beginPath(); [0, 0.5, 0.3, 0.8, 0.6, 1].forEach((v, k) => (k ? g.lineTo(cx + k * 7, cy + 30 - v * 28) : g.moveTo(cx, cy + 30 - v * 28))); g.stroke(); g.strokeStyle = "rgba(242,188,69,0.85)"; g.lineWidth = 2; }
    }
  });
}

export function StarDome({ at, progress }: { at: V3; progress: number }) {
  const shellA = useRef<THREE.Group>(null), shellB = useRef<THREE.Group>(null), globe = useRef<THREE.Group>(null), scope = useRef<THREE.Group>(null);
  const globeMat = useRef<THREE.MeshStandardMaterial>(null);
  const tex = useMemo(() => globeTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  const shown = useRef(progress);
  useFrame(({ clock }, d) => {
    shown.current = damp(shown.current, progress, 1.1, d);
    const s = shown.current, t = clock.elapsedTime;
    if (shellA.current) shellA.current.rotation.y = s * 0.9;
    if (shellB.current) shellB.current.rotation.y = -s * 0.9;
    if (scope.current) scope.current.rotation.x = -0.4 - s * 0.35 - Math.sin(t * 0.2) * 0.08 * s;
    if (globe.current) { globe.current.rotation.y += d * (0.1 + s * 0.7); globe.current.position.y = 16.5 + s * 3 + Math.sin(t * 1.2) * 0.3 * s; }
    if (globeMat.current) globeMat.current.emissiveIntensity = 0.15 + s * 1.5;
  });
  const R = 6.5, DRUM = 7;
  return (
    <group position={at}>
      <KitMeshes build={(k) => {
        k.cyl("stone", R + 2.4, R + 2.8, 0.6, [0, 0.3, 0], "#e4ddcc", 40);
        k.cyl("stone", R + 1.4, R + 1.6, 0.4, [0, 0.8, 0], "#f1ece2", 40);
        k.cyl("stone", R, R, DRUM, [0, 1 + DRUM / 2, 0], "#ece6d8", 32);
        for (let c = 0; c < 12; c++) {
          const a = (c / 12) * Math.PI * 2;
          k.cyl("stone", 0.2, 0.26, DRUM + 0.5, [Math.sin(a) * (R + 0.9), 1 + DRUM / 2, Math.cos(a) * (R + 0.9)], "#f6f2ea", 8);
          const wa = a + Math.PI / 12;
          k.at(Math.sin(wa) * (R + 0.02), 4.2, Math.cos(wa) * (R + 0.02), wa, () => archWindow(k, 1, 2.8, c % 2 === 0));
          const a2 = ((c + 1) / 12) * Math.PI * 2, mx = (Math.sin(a) + Math.sin(a2)) / 2 * (R + 0.9), mz = (Math.cos(a) + Math.cos(a2)) / 2 * (R + 0.9);
          k.at(mx, 0, mz, Math.atan2(mx, mz), () => leafArch(k, 2 * (R + 0.9) * Math.sin(Math.PI / 12), DRUM - 0.4, c));
        }
        k.cyl("stone", R + 1.2, R + 1, 0.5, [0, 1.3 + DRUM, 0], "#f6f1e6", 40);
        k.cyl("metal", R + 1.22, R + 1.22, 0.1, [0, 1.6 + DRUM, 0], ST.gold, 40);
        // The armillary plinth the data globe floats above.
        k.cyl("stone", 1.4, 1.8, 1.6, [0, 1.6 + DRUM + 0.8, 0], "#f4efe5", 16);
        // Steps down to the bastion and two lantern trees.
        k.at(0, 0, R + 2.6, 0, () => { for (let s = 0; s < 3; s++) k.box("flag", [4, 0.2, 0.9], [0, 0.1 + s * 0.2, 1.2 - s * 0.6], "#ffffff"); });
        tree(k, 8, 0, 6, "birch", 1, 3, 3); tree(k, -9, 0, 5, "autumn", 1.1, 7, 3); tree(k, 6, 0, -9, "pine", 1.2, 9);
      }} />
      {/* Two quarter-dome shells of leaf-vein ribs that swing open as the weeks are finished. */}
      {[shellA, shellB].map((ref, i) => (
        <group key={i} ref={ref} position={[0, 1.6 + DRUM, 0]}>
          <group rotation={[0, i * Math.PI, 0]}>
            <mesh castShadow><sphereGeometry args={[R + 0.6, 32, 14, 0.15, Math.PI - 0.3, 0, Math.PI / 2]} /><meshStandardMaterial color="#8fb8a6" roughness={0.4} metalness={0.5} side={THREE.DoubleSide} /></mesh>
            {[0, 1, 2, 3, 4, 5].map((r) => <mesh key={r} rotation={[0, 0.15 + (r / 5) * (Math.PI - 0.3), 0]}><torusGeometry args={[R + 0.68, 0.08, 4, 24, Math.PI / 2]} /><meshStandardMaterial color={ST.gold} metalness={0.9} roughness={0.25} /></mesh>)}
          </group>
        </group>
      ))}
      <group ref={scope} position={[0, 1.6 + DRUM + 2, 0]} rotation={[-0.4, 0.6, 0]}>
        <mesh position={[0, 0, 3]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.45, 0.7, 7, 16]} /><meshStandardMaterial color="#c8a25a" metalness={0.9} roughness={0.25} /></mesh>
        <mesh position={[0, 0, 6.6]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.6, 0.6, 0.4, 16]} /><meshStandardMaterial color="#2d3a35" metalness={0.7} /></mesh>
      </group>
      <group ref={globe} position={[0, 16.5, 0]}>
        <mesh castShadow><sphereGeometry args={[2.2, 32, 20]} /><meshStandardMaterial ref={globeMat} map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.2} roughness={0.3} metalness={0.2} /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[2.9, 0.07, 6, 48]} /><meshStandardMaterial color={ST.gold} metalness={0.9} roughness={0.2} emissive={ST.gold} emissiveIntensity={0.4} /></mesh>
        <mesh rotation={[0.4, 0, 0.3]}><torusGeometry args={[3.2, 0.06, 6, 48]} /><meshStandardMaterial color={ST.gold} metalness={0.9} roughness={0.2} /></mesh>
      </group>
    </group>
  );
}

/* ───────────── The Great Hall under the Great Falls (the finale) ───────────── */

export function GreatHall({ at, scale, tier, lit }: { at: V3; scale: number; tier: number; lit: boolean }) {
  const heart = useRef<THREE.MeshStandardMaterial>(null);
  const shown = useRef(lit ? 1 : 0);
  useFrame(({ clock }, d) => { shown.current = damp(shown.current, lit ? 1 : 0, 1.2, d); if (heart.current) heart.current.emissiveIntensity = 0.3 + shown.current * (1.1 + Math.sin(clock.elapsedTime * 2) * 0.2); });
  return (
    <group position={at} scale={scale}>
      <KitMeshes build={(k) => {
        // The nave faces south down the valley; wings and towers grow with the level.
        hall(k, 0, 0, -4, 0, 16, 20, 3, 61, { tower: false });
        if (tier >= 2) { hall(k, -12, 0, -6, Math.PI / 2, 10, 8, 2, 62, { balcony: true }); }
        if (tier >= 3) { hall(k, 12, 0, -6, -Math.PI / 2, 10, 8, 2, 63, { balcony: true }); }
        spire(k, -9, 0, 3, 16 + tier * 2.5, 1.6, 64);
        spire(k, 9, 0, 3, 16 + tier * 2.5, 1.6, 65);
        if (tier >= 4) { spire(k, -15, 0, -14, 22 + tier * 2, 1.4, 66); spire(k, 15, 0, -14, 22 + tier * 2, 1.4, 67); }
        if (tier >= 5) { k.cyl("stone", 3.2, 3.6, 18, [0, 9, -16], "#ece6d8", 16); sweptRoof(k, 4, 12, 18, "#9cc2b0", 16); k.at(0, 0, -16, 0, () => finial(k, 30, 3.5)); }
        // A great porch of tall columns with leaf arches and banners of the four data skills.
        for (let c = 0; c < 6; c++) { const x = -7.5 + c * 3; k.cyl("stone", 0.25, 0.32, 9, [x, 4.5, 9], "#f6f2ea", 10); k.cyl("stone", 0.45, 0.35, 0.5, [x, 9.1, 9], "#f6f2ea", 10); if (c < 5) k.at(x + 1.5, 0, 9, 0, () => leafArch(k, 3, 7, 70 + c)); }
        k.box("stone", [17, 0.6, 4.2], [0, 9.4, 8], "#f4efe5");
        sweptRoof(k, 2.2, 3, 9.6, "#9cc2b0", 4, [4, 1]);
        for (let s = 0; s < 4; s++) k.box("flag", [14 - s, 0.25, 1.2], [0, 0.12 + s * 0.25 - 1, 13.5 - s * 0.9], "#ffffff");
        [-7.5, 7.5].forEach((x) => { urn(k, x, 0, 12, 3); lantern(k, x, 8.8, 9.6, 1.2, "#ffd27a", 1.4); });
      }} />
      {/* The heart crystal above the porch: dim until the realm is restored. */}
      <mesh position={[0, 13.4, 9.2]}><octahedronGeometry args={[1.3, 0]} /><meshStandardMaterial ref={heart} color="#ffe7a3" emissive="#ffb703" emissiveIntensity={0.3} flatShading toneMapped={false} /></mesh>
      {["#e85d63", "#f2bc45", "#59c3d9", "#b48cff"].map((c, i) => (
        <mesh key={c} position={[-6 + i * 4, 6.6, 9.35]}><planeGeometry args={[1.4, 4.2]} /><meshStandardMaterial color={c} side={THREE.DoubleSide} roughness={0.8} /></mesh>
      ))}
    </group>
  );
}

/* ───────────── District gates: a tall leaf arch with week banners ───────────── */

function bannerTexture(top: string, bottom: string, colour: string) {
  return canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = colour; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(12, 12, w - 24, h - 24);
    g.strokeStyle = "#fff4d6"; g.lineWidth = 6; g.strokeRect(16, 16, w - 32, h - 32);
    g.fillStyle = "#fffaf0"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `900 46px ${font}`; g.fillText(top, w / 2, h * 0.3);
    g.font = `950 120px ${font}`; g.fillText(bottom, w / 2, h * 0.58);
  });
}

export function DistrictGate({ colour, state, weeks }: { colour: string; state: GateLook; weeks: [number, number] }) {
  const tex = useMemo(() => bannerTexture("WEEKS", `${weeks[0]}–${weeks[1]}`, state === "locked" ? "#6d6380" : colour), [weeks, colour, state]);
  useEffect(() => () => tex.dispose(), [tex]);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => { if (glow.current) glow.current.opacity = state === "current" ? 0.55 + Math.sin(clock.elapsedTime * 3) * 0.3 : 0; });
  return (
    <group>
      <KitMeshes build={(k) => {
        [-1, 1].forEach((s) => {
          k.cyl("stone", 0.55, 0.7, 0.6, [s * 3.2, 0.3, 0], "#e4ddcc", 10);
          k.cyl("stone", 0.26, 0.34, 7.6, [s * 3.2, 4.2, 0], "#f6f2ea", 10);
          k.cyl("stone", 0.42, 0.3, 0.4, [s * 3.2, 8.1, 0], "#f6f2ea", 10);
          k.at(s * 3.2, 8.3, 0, 0, () => finial(k, 0, 1.3));
          for (let v = 0; v < 8; v++) k.ball("leaf", 0.3, [s * 3.2 + Math.sin(v) * 0.3, 0.8 + v * 0.9, Math.cos(v) * 0.3], AUTUMN[(v + (s > 0 ? 2 : 0)) % AUTUMN.length], [1, 1.3, 1], 0);
        });
        leafArch(k, 6.4, 8, 5);
        k.cyl("metal", 0.03, 0.03, 1.1, [0, 11.2, 0], ST.iron, 4);
        lantern(k, 0, 11.6, 0, 0.6, state === "locked" ? "#a99bc4" : "#ffd27a", 1.3);
      }} />
      {[-1, 1].map((s) => <mesh key={s} position={[s * 3.2, 5.4, 0.42]}><planeGeometry args={[1.5, 3]} /><meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.8} /></mesh>)}
      {state === "locked" ? [-1, 1].map((s) => <mesh key={s} position={[0, 3 + s * 0.8, 0]} rotation={[0, 0, s * 0.18]}><boxGeometry args={[6.2, 0.12, 0.12]} /><meshStandardMaterial color="#6b6475" metalness={0.6} roughness={0.4} /></mesh>) : null}
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[2.2, 3.3, 40]} /><meshBasicMaterial ref={glow} color={colour} transparent opacity={0} toneMapped={false} depthWrite={false} /></mesh>
    </group>
  );
}

/* ───────────── Level 1: tap-to-walk river stones ───────────── */

export function TrailStone({ at, week, state, onTap }: { at: V3; week: number; state: StoneLook; onTap: () => void }) {
  const ring = useRef<THREE.Mesh>(null), arrow = useRef<THREE.Group>(null);
  const tex = useMemo(() => canvasTexture(128, 128, (g, w, h) => { g.fillStyle = state === "locked" ? "#6d6380" : state === "done" ? "#f2bc45" : "#e85d63"; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); g.fill(); g.fillStyle = "#fff"; g.font = `950 72px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(week), w / 2, h / 2 + 4); }), [state, week]);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ring.current) { const s = 1 + ((t * 0.8) % 1) * 0.6; ring.current.scale.set(s, s, 1); (ring.current.material as THREE.MeshBasicMaterial).opacity = 1 - ((t * 0.8) % 1); }
    if (arrow.current) arrow.current.position.y = 4.4 + Math.sin(t * 3) * 0.3;
  });
  return (
    <group position={at}>
      <group onClick={(e) => { e.stopPropagation(); onTap(); }} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        <mesh position={[0, 0.2, 0]} scale={[1, 0.35, 0.85]} castShadow receiveShadow><dodecahedronGeometry args={[2, 1]} /><meshStandardMaterial color="#cfc9bd" roughness={0.8} flatShading /></mesh>
        <mesh position={[0, 0.92, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.05, 32]} /><meshStandardMaterial map={tex} emissive={state === "current" || state === "open" ? "#e85d63" : state === "done" ? ST.gold : "#000"} emissiveIntensity={state === "locked" ? 0 : 0.3} /></mesh>
        <mesh position={[1.7, 1.5, 0]}><cylinderGeometry args={[0.06, 0.08, 2.6, 6]} /><meshStandardMaterial color={ST.iron} /></mesh>
        <mesh position={[1.7, 2.6, 0]} scale={[1, 1.5, 1]}><octahedronGeometry args={[0.28, 0]} /><meshBasicMaterial color={state === "locked" ? "#8c84a0" : "#ffd27a"} toneMapped={false} /></mesh>
      </group>
      {state === "current" ? <mesh ref={ring} position={[0, 0.95, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.9, 2.2, 48]} /><meshBasicMaterial color="#ffb199" transparent toneMapped={false} /></mesh> : null}
      {state === "current" ? <group ref={arrow}><mesh rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.55, 1.1, 4]} /><meshStandardMaterial color={ST.coral} emissive={ST.coral} emissiveIntensity={1.2} /></mesh></group> : null}
    </group>
  );
}

/* ───────────── River life: slender leaf boats with a lantern ───────────── */

export function LeafBoat({ path, offset, speed, colour }: { path: (t: number) => V3; offset: number; speed: number; colour: string }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = clock.elapsedTime * speed + offset, p = path(t), q = path(t + 0.05);
    g.current.position.set(p[0], p[1] + Math.sin(clock.elapsedTime * 2 + offset) * 0.05, p[2]);
    g.current.rotation.y = Math.atan2(q[0] - p[0], q[2] - p[2]);
    g.current.rotation.z = Math.sin(clock.elapsedTime * 1.5 + offset) * 0.04;
  });
  return (
    <group ref={g}>
      <mesh position={[0, 0.2, 0]} scale={[0.9, 0.4, 2.6]} castShadow><sphereGeometry args={[1, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color="#d9c7a0" roughness={0.6} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.8, 2.4, 1]}><circleGeometry args={[1, 18]} /><meshStandardMaterial color={colour} /></mesh>
      {/* Swept prow and stern like the tips of a leaf. */}
      {[1, -1].map((s) => <mesh key={s} position={[0, 0.85, s * 2.5]} rotation={[s * 0.5, 0, 0]}><coneGeometry args={[0.14, 1.6, 6]} /><meshStandardMaterial color="#c9b27e" /></mesh>)}
      <mesh position={[0, 1.4, 1.9]}><cylinderGeometry args={[0.03, 0.03, 1.5, 4]} /><meshStandardMaterial color={ST.iron} /></mesh>
      <mesh position={[0, 2, 2.1]} scale={[1, 1.4, 1]}><octahedronGeometry args={[0.18, 0]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></mesh>
    </group>
  );
}
