"use client";
// Measurelands landmarks that come back to life as weeks are finished:
// the Ruler Bridge (length), the Great Balance and Jug Fountain (mass and capacity), the Tick-Tock
// Tower (time) and the Area Garden (perimeter and area), plus the Grand Clock Tower finale.
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WorldSignHtml } from "@/components/world3d/WorldSignHtml";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import { Armillary, BrassGear, FogPuffs, Globe, Hourglass, ML, MeasuringJug, ashlarTexture, rulerTexture, slateTexture, wallTextures, waterTexture, type V3 } from "./MeasureKit";

const font = "ui-rounded, system-ui, sans-serif";
const brass = { color: ML.brass, metalness: 0.85, roughness: 0.28 } as const;
export type GateLook = "locked" | "current" | "completed";

function useStone(rx = 1, ry = 1) {
  const map = useMemo(() => { const t = ashlarTexture().clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t; }, [rx, ry]);
  useEffect(() => () => map.dispose(), [map]);
  return map;
}

/* ───────────── Clock face ───────────── */

const FACE = new Map<string, THREE.CanvasTexture>();
function clockFace(tint = "#fff4d6") {
  const hit = FACE.get(tint); if (hit) return hit;
  const t = canvasTexture(512, 512, (g, w) => {
    const c = w / 2;
    const grad = g.createRadialGradient(c, c, 20, c, c, c); grad.addColorStop(0, tint); grad.addColorStop(0.85, "#f0d9a6"); grad.addColorStop(1, "#b88a3a");
    g.fillStyle = grad; g.beginPath(); g.arc(c, c, c - 4, 0, Math.PI * 2); g.fill();
    g.lineWidth = 18; g.strokeStyle = "#c9973f"; g.beginPath(); g.arc(c, c, c - 12, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.strokeStyle = "#6b4a1c"; g.beginPath(); g.arc(c, c, c - 50, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#3a2410"; g.font = "700 50px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
    ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((n, k) => { const a = (k / 12) * Math.PI * 2; g.save(); g.translate(c + Math.sin(a) * (c - 92), c - Math.cos(a) * (c - 92)); g.rotate(a); g.fillText(n, 0, 0); g.restore(); });
    for (let k = 0; k < 60; k++) { const a = (k / 60) * Math.PI * 2, l = k % 5 ? 10 : 24; g.lineWidth = k % 5 ? 3 : 6; g.beginPath(); g.moveTo(c + Math.sin(a) * (c - 40), c - Math.cos(a) * (c - 40)); g.lineTo(c + Math.sin(a) * (c - 40 - l), c - Math.cos(a) * (c - 40 - l)); g.stroke(); }
    g.strokeStyle = "#c9973f55"; g.lineWidth = 2; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(a) * 120, c - Math.cos(a) * 120); g.stroke(); }
  });
  FACE.set(tint, t);
  return t;
}

/** A clock face with hands. `running` ticks the hands; otherwise they are frozen at five to twelve. */
export function ClockFace({ radius, running, glow = 0, speed = 60 }: { radius: number; running: boolean; glow?: number; speed?: number }) {
  const hour = useRef<THREE.Group>(null), minute = useRef<THREE.Group>(null), second = useRef<THREE.Group>(null);
  const time = useRef(11 * 3600 + 55 * 60);
  const map = useMemo(() => clockFace(), []);
  const hands = useRef<THREE.Group>(null), here = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }, d) => {
    if (running) time.current += d * speed;
    // Hands are too small to see from far away: skip drawing them there (saves draw calls on iPad).
    if (hands.current) hands.current.visible = hands.current.getWorldPosition(here).distanceTo(camera.position) < Math.max(45, radius * 45);
    const t = time.current;
    if (hour.current) hour.current.rotation.z = -((t / 3600) % 12) / 12 * Math.PI * 2;
    if (minute.current) minute.current.rotation.z = -((t / 60) % 60) / 60 * Math.PI * 2;
    // The second hand ticks once a second when running.
    if (second.current) second.current.rotation.z = running ? -Math.floor((t / speed) % 60) / 60 * Math.PI * 2 : 0;
  });
  return (
    <group>
      <mesh position={[0, 0, -0.05]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[radius * 1.08, radius * 1.08, 0.3, 40]} /><meshStandardMaterial {...brass} /></mesh>
      <mesh position={[0, 0, 0.12]}><circleGeometry args={[radius, 48]} /><meshStandardMaterial map={map} emissiveMap={map} emissive="#ffffff" emissiveIntensity={glow} roughness={0.5} side={THREE.DoubleSide} /></mesh>
      <group ref={hands} position={[0, 0, 0.2]}>
        <group ref={hour}><mesh position={[0, radius * 0.27, 0]}><boxGeometry args={[radius * 0.09, radius * 0.55, 0.06]} /><meshStandardMaterial color="#2a1a0c" metalness={0.6} roughness={0.4} /></mesh></group>
        <group ref={minute}><mesh position={[0, radius * 0.4, 0.04]}><boxGeometry args={[radius * 0.06, radius * 0.8, 0.06]} /><meshStandardMaterial color="#2a1a0c" metalness={0.6} roughness={0.4} /></mesh></group>
        <group ref={second}>{running ? <mesh position={[0, radius * 0.38, 0.08]}><boxGeometry args={[radius * 0.02, radius * 0.86, 0.04]} /><meshBasicMaterial color="#c0392b" /></mesh> : null}</group>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.1]}><cylinderGeometry args={[radius * 0.07, radius * 0.07, 0.1, 16]} /><meshStandardMaterial {...brass} /></mesh>
      </group>
    </group>
  );
}

/** A floating sign that only shows when the camera is near (so the fly-over stays clean). */
export function NearSign({ at, range, children }: { at: V3; range: number; children: React.ReactNode }) {
  const anchor = useRef<THREE.Group>(null), box = useRef<HTMLDivElement>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    if (!anchor.current || !box.current) return;
    anchor.current.getWorldPosition(v);
    const d = v.distanceTo(camera.position);
    box.current.style.opacity = String(THREE.MathUtils.clamp((range - d) / 15, 0, 1));
  });
  return <group ref={anchor} position={at}><WorldSignHtml center position={[0, 0, 0]} distanceFactor={20}><div ref={box} style={{ opacity: 0, transition: "opacity 200ms" }}>{children}</div></WorldSignHtml></group>;
}

let GATE_STONE: THREE.BufferGeometry | null = null;
/** Pillars, plinths, caps, the double arch and lantern brackets of a district gate, as one geometry. */
function gateStone() {
  if (GATE_STONE) return GATE_STONE;
  const parts: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((s) => {
    parts.push(new THREE.BoxGeometry(1.6, 6.4, 1.8).translate(s * 3.6, 3.2, 0), new THREE.BoxGeometry(2, 0.4, 2.2).translate(s * 3.6, 6.6, 0), new THREE.BoxGeometry(2.1, 0.5, 2.3).translate(s * 3.6, 0.25, 0));
    parts.push(new THREE.BoxGeometry(0.1, 0.1, 0.5).translate(s * 3.6, 4.6, 1.1), new THREE.ConeGeometry(0.36, 0.3, 4).translate(s * 3.6, 4.7, 1.35));
  });
  parts.push(new THREE.TorusGeometry(3.6, 0.7, 10, 32, Math.PI).rotateY(Math.PI / 2).translate(0, 6.4, 0), new THREE.TorusGeometry(3.6, 0.75, 10, 32, Math.PI).translate(0, 6.4, 0));
  GATE_STONE = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  parts.forEach((g) => g.dispose());
  return GATE_STONE;
}

/* ───────────── District gate: a stone arch with a hanging banner and a magic barrier ───────────── */

export function DistrictGate({ colour, state, name, weeks, motif, sign = true }: { colour: string; state: GateLook; name: string; weeks: string; motif: string; sign?: boolean }) {
  const field = useRef<THREE.MeshBasicMaterial>(null);
  const stone = useStone(0.6, 1.6);
  const on = state !== "locked";
  const c = state === "completed" ? "#ffd36a" : state === "current" ? colour : "#6b4fa0";
  useFrame(({ clock }) => { if (field.current) field.current.opacity = state === "completed" ? 0 : state === "current" ? 0.28 + Math.sin(clock.elapsedTime * 2) * 0.08 : 0.55 + Math.sin(clock.elapsedTime * 1.3) * 0.08; });
  return (
    <group>
      <mesh geometry={gateStone()}><meshStandardMaterial map={stone} color="#efe4cc" roughness={0.85} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 3.6, 0, 0]}>
          <mesh position={[0, 7.4, 0]}><sphereGeometry args={[0.45, 16, 12]} /><meshStandardMaterial {...brass} /></mesh>
          {/* Lantern on its bracket. */}
          <mesh position={[0, 4.3, 1.35]}><boxGeometry args={[0.42, 0.6, 0.42]} /><meshStandardMaterial color={on ? "#ffd27a" : "#4b3f5c"} emissive={on ? "#ffb347" : "#000"} emissiveIntensity={on ? 2.2 : 0} toneMapped={!on} /></mesh>
        </group>
      ))}
      {/* Keystone clock. */}
      <group position={[0, 10.3, 0.95]} scale={0.95}><ClockFace radius={1} running={state === "completed"} glow={on ? 0.35 : 0} /></group>
      {/* Hanging district banner under the arch crown. */}
      <mesh position={[0, 7.9, 0.85]}><boxGeometry args={[3.4, 0.9, 0.12]} /><meshStandardMaterial color={ML.darkWood} roughness={0.7} /></mesh>
      <mesh position={[0, 7.9, 0.92]}><boxGeometry args={[3.1, 0.65, 0.05]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={on ? 0.5 : 0.05} /></mesh>
      {/* The barrier in the archway. */}
      <mesh position={[0, 3.6, 0]}><planeGeometry args={[5.6, 7.2]} /><meshBasicMaterial ref={field} color={c} transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      {state === "locked" ? (
        <>
          {[[1.6, 0.5], [3.4, -0.45], [5.2, 0.35]].map(([y, r], k) => <mesh key={k} position={[0, y, 0.3]} rotation={[0, 0, r]}><boxGeometry args={[6.2, 0.45, 0.16]} /><meshStandardMaterial color="#6b4a2c" roughness={0.9} /></mesh>)}
          <FogPuffs at={[0, 0, 0.6]} radius={3} height={5} count={14} seed={9} density={1} />
        </>
      ) : null}
      {sign ? <NearSign at={[0, 13.4, 0]} range={32}>
        <div style={{ minWidth: 190, border: `3px solid ${state === "locked" ? "#7c6a9a" : state === "completed" ? "#ffd36a" : colour}`, borderRadius: 12, background: "linear-gradient(180deg,#fff7e2,#f1dfb6)", color: "#3a2410", padding: "8px 14px", textAlign: "center", fontFamily: font, fontWeight: 900, pointerEvents: "none", boxShadow: "0 6px 18px rgba(0,0,0,0.35)" }}>
          <div style={{ fontSize: 16 }}>{name}</div>
          <div style={{ fontSize: 12, color: "#7a5a2c", marginTop: 2 }}>{motif}</div>
          <div style={{ fontSize: 12, marginTop: 4, color: state === "locked" ? "#6d28d9" : state === "completed" ? "#15803d" : "#b45309" }}>{weeks} · {state === "completed" ? "RESTORED ✨" : state === "current" ? "NOW ▶" : "🔒 IN THE FOG"}</div>
        </div>
      </NearSign> : null}
    </group>
  );
}

/* ───────────── Ruler District: the Ruler Bridge over the pond, planks numbered 1–10 ───────────── */

let PLANK_ATLAS: THREE.CanvasTexture | null = null;
/** All ten ruler planks (0–100 cm) side by side in one texture, so the bridge needs one material. */
function plankAtlas() {
  if (PLANK_ATLAS) return PLANK_ATLAS;
  PLANK_ATLAS = canvasTexture(1280, 1024, (g) => { for (let k = 0; k < 10; k++) { const t = rulerTexture(k * 10); g.drawImage(t.image as HTMLCanvasElement, k * 128, 0); t.dispose(); } });
  return PLANK_ATLAS;
}
const PLANKS = new Map<number, THREE.BufferGeometry>();
function plankGeometry(k: number, w: number) {
  let g = PLANKS.get(k);
  if (!g) {
    g = new THREE.BoxGeometry(w, 0.25, 2.8);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i)) / 10);
    PLANKS.set(k, g);
  }
  return g;
}

export function RulerBridge({ progress }: { progress: number }) {
  const total = 10, planks = Math.round(progress * total);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const stone = useStone(1, 0.5);
  const water = useMemo(() => { const t = waterTexture().clone(); t.repeat.set(3, 1.5); t.needsUpdate = true; return t; }, []);
  useEffect(() => () => water.dispose(), [water]);
  const span = 15, rise = 2.4;
  const arc = (t: number) => Math.sin(t * Math.PI) * rise;
  useFrame(({ clock }, d) => {
    water.offset.x += d * 0.02;
    refs.current.forEach((g, k) => {
      if (!g) return;
      const t = (k + 0.5) / total, placed = k < planks;
      const goal = placed ? 0.9 + arc(t) : -3 - k * 0.2;
      g.position.y = THREE.MathUtils.damp(g.position.y, goal, 3, d);
      g.rotation.z = placed ? THREE.MathUtils.damp(g.rotation.z, Math.atan(((rise * Math.PI) / span) * Math.cos(t * Math.PI)), 3, d) : Math.sin(clock.elapsedTime + k) * 0.3;
      g.visible = g.position.y > -2.5;
    });
  });
  // Giant garden rulers around the pond (from the Ground painting).
  const big = useMemo(() => [0, 3, 6, 1, 4].map((k) => rulerTexture(k)), []);
  useEffect(() => () => big.forEach((t) => t.dispose()), [big]);
  return (
    <group>
      {/* The pond and its stone rim. */}
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.5, 1]}><circleGeometry args={[9, 48]} /><meshStandardMaterial map={water} color="#5ab8d8" roughness={0.1} metalness={0.3} emissive="#2a6a90" emissiveIntensity={0.15} /></mesh>
      <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.5, 1]}><ringGeometry args={[9, 10, 48]} /><meshStandardMaterial map={stone} color="#e6dac0" side={THREE.DoubleSide} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * (span / 2 + 0.6), 0.6, 0]}><boxGeometry args={[2.4, 1.2, 3.4]} /><meshStandardMaterial map={stone} color="#e6dac0" /></mesh>)}
      {/* Lily pads. */}
      {[[-4, 2.4], [3.5, -2.6], [5.5, 2], [-6, -1.8], [1, 3]].map(([x, z], k) => <mesh key={k} position={[x, 0.1, z]} rotation={[-Math.PI / 2, 0, k]}><circleGeometry args={[0.6, 10, 0.4, Math.PI * 1.8]} /><meshStandardMaterial color="#4f9a3c" /></mesh>)}
      {/* Planks: each a ruler segment numbered 0–100 cm. */}
      {Array.from({ length: total }, (_, k) => {
        const x = -span / 2 + (k + 0.5) * (span / total);
        return (
          <group key={k} ref={(g) => { refs.current[k] = g; }} position={[x, -3, 0]}>
            <mesh geometry={plankGeometry(k, span / total - 0.05)}><meshStandardMaterial map={plankAtlas()} roughness={0.7} /></mesh>
            {k < planks ? [-1, 1].map((s) => <mesh key={s} position={[0, 0.6, s * 1.35]}><boxGeometry args={[0.12, 1.2, 0.12]} /><meshStandardMaterial {...brass} /></mesh>) : null}
          </group>
        );
      })}
      {planks >= total ? [-1, 1].map((s) => (
        <mesh key={s} position={[0, 0.9 + 1.2, s * 1.35]} scale={[1, rise / (span / 2), 1]}><torusGeometry args={[span / 2, 0.09, 6, 40, Math.PI]} /><meshStandardMaterial {...brass} /></mesh>
      )) : null}
      {/* Standing and leaning giant rulers. */}
      {[[-10, -6, 0.1, 9], [-8, -8, -0.15, 7], [10, -5, -0.12, 10], [9, 7, 0.18, 6], [-11, 6, 0.05, 8]].map(([x, z, r, h], k) => (
        <mesh key={k} position={[x, h / 2, z]} rotation={[0, k * 0.7, r]}><boxGeometry args={[1.1, h, 0.25]} /><meshStandardMaterial map={big[k]} roughness={0.6} /></mesh>
      ))}
      {/* Tape-measure ribbon arcs. */}
      {[[-8, 0, -6, 0.3], [8, 0, 6, 2.2]].map(([x, y, z, r], k) => <mesh key={k} position={[x, y, z]} rotation={[0, r, 0]}><torusGeometry args={[3, 0.2, 4, 30, Math.PI]} /><meshStandardMaterial color="#f2c94c" roughness={0.5} /></mesh>)}
    </group>
  );
}

/* ───────────── Measure Lab: the Great Balance and the Jug Fountain ───────────── */

export function GreatBalance({ progress }: { progress: number }) {
  const beam = useRef<THREE.Group>(null), left = useRef<THREE.Group>(null), right = useRef<THREE.Group>(null);
  const stone = useStone(1, 0.6);
  const tilt = useRef(0.38);
  useFrame(({ clock }, d) => {
    const goal = (1 - progress) * 0.38 + (progress >= 1 ? Math.sin(clock.elapsedTime * 0.9) * 0.03 : 0);
    tilt.current = THREE.MathUtils.damp(tilt.current, goal, 1.6, d);
    if (beam.current) beam.current.rotation.z = tilt.current;
    if (left.current) left.current.rotation.z = -tilt.current;
    if (right.current) right.current.rotation.z = -tilt.current;
  });
  const L = 5.2;
  const pan = (side: number, ref: React.RefObject<THREE.Group | null>, load: React.ReactNode) => (
    <group position={[side * L, 0, 0]}>
      <group ref={ref}>
        {[0, 1, 2].map((k) => { const a = (k / 3) * Math.PI * 2; return <mesh key={k} position={[Math.sin(a) * 0.7, -1.9, Math.cos(a) * 0.7]} rotation={[Math.cos(a) * 0.18, 0, -Math.sin(a) * 0.18]}><cylinderGeometry args={[0.03, 0.03, 3.9, 4]} /><meshStandardMaterial {...brass} /></mesh>; })}
        <mesh position={[0, -3.9, 0]}><cylinderGeometry args={[1.7, 1.1, 0.4, 28]} /><meshStandardMaterial {...brass} /></mesh>
        <group position={[0, -3.7, 0]}>{load}</group>
      </group>
    </group>
  );
  return (
    <group>
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[3.4, 3.8, 1, 8]} /><meshStandardMaterial map={stone} color="#efe2c4" /></mesh>
      <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[2.4, 2.8, 0.5, 8]} /><meshStandardMaterial {...brass} /></mesh>
      <mesh position={[0, 5, 0]}><cylinderGeometry args={[0.35, 0.55, 7.4, 12]} /><meshStandardMaterial {...brass} /></mesh>
      {[0, 1, 2, 3].map((k) => <mesh key={k} position={[0, 2.2 + k * 1.5, 0]}><torusGeometry args={[0.5, 0.08, 6, 20]} /><meshStandardMaterial {...brass} /></mesh>)}
      <group position={[0, 8.8, 0]}>
        <mesh><sphereGeometry args={[0.6, 16, 12]} /><meshStandardMaterial {...brass} /></mesh>
        <mesh position={[0, 1.3, 0]}><coneGeometry args={[0.18, 2, 8]} /><meshStandardMaterial {...brass} /></mesh>
        <group ref={beam}>
          <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.14, 0.22, L * 2, 10]} /><meshStandardMaterial {...brass} /></mesh>
          {[-1, 1].map((s) => <mesh key={s} position={[s * L, 0, 0]}><sphereGeometry args={[0.3, 12, 10]} /><meshStandardMaterial {...brass} /></mesh>)}
          {[-1, 1].map((s) => <mesh key={`s${s}`} position={[s * L * 0.5, 0.35, 0]} rotation={[0, 0, s * 0.3]}><torusGeometry args={[0.6, 0.07, 6, 18, Math.PI]} /><meshStandardMaterial {...brass} /></mesh>)}
          {pan(-1, left, <>
            {[[0, 0.35, 0, 0.9], [0.0, 1.0, 0, 0.7], [0, 1.5, 0, 0.5]].map(([x, y, z, r], k) => <group key={k} position={[x, y, z]}><mesh><cylinderGeometry args={[r, r * 1.08, 0.6, 18]} /><meshStandardMaterial color="#5a5f6a" metalness={0.7} roughness={0.35} /></mesh></group>)}
            <mesh position={[0, 2.05, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.2, 0.07, 6, 14]} /><meshStandardMaterial color="#5a5f6a" metalness={0.7} roughness={0.35} /></mesh>
          </>)}
          {pan(1, right, <group scale={0.55} position={[0, 0.05, 0]}><MeasuringJug fill={0.3 + progress * 0.4} colour="#7fe3c8" glow={0.5} /></group>)}
        </group>
      </group>
      {progress >= 1 ? <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[4, 4.4, 48]} /><meshBasicMaterial color="#ffd36a" toneMapped={false} /></mesh> : null}
    </group>
  );
}

/** Water arcing out of the full jug into the basin. */
function Pour({ on }: { on: boolean }) {
  const dot = useMemo(() => softDotTexture(), []);
  const n = 60;
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); return g; }, []);
  const mat = useRef<THREE.PointsMaterial>(null);
  useEffect(() => () => { geo.dispose(); dot.dispose(); }, [geo, dot]);
  useFrame(({ clock }, d) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array;
    for (let i = 0; i < n; i++) { const t = (clock.elapsedTime * 0.9 + i / n) % 1, side = i % 2 ? 1 : -1; p[i * 3] = side * (1.3 + t * 3.2); p[i * 3 + 1] = 5.4 + t * 1.4 - t * t * 5.6; p[i * 3 + 2] = Math.sin(i) * 0.25; }
    a.needsUpdate = true;
    if (mat.current) mat.current.opacity = THREE.MathUtils.damp(mat.current.opacity, on ? 0.85 : 0, 2, d);
  });
  return <points geometry={geo} frustumCulled={false}><pointsMaterial ref={mat} map={dot} color="#bff6ff" size={0.9} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>;
}

export function JugFountain({ fill, colour = "#5fd3e0", night = false }: { fill: number; colour?: string; night?: boolean }) {
  const stone = useStone(1.5, 0.4);
  const water = useMemo(() => { const t = waterTexture().clone(); t.repeat.set(2, 2); t.needsUpdate = true; return t; }, []);
  useEffect(() => () => water.dispose(), [water]);
  useFrame((_, d) => { water.offset.x += d * 0.05; water.rotation += d * 0.02; });
  return (
    <group>
      <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[5.2, 5.4, 0.9, 32, 1, true]} /><meshStandardMaterial map={stone} color="#efe2c4" side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.92, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[5.25, 0.28, 8, 48]} /><meshStandardMaterial map={stone} color="#f4ead2" /></mesh>
      <mesh position={[0, 0.55 + fill * 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[5.1, 40]} /><meshStandardMaterial map={water} color={colour} roughness={0.08} metalness={0.3} emissive={colour} emissiveIntensity={night ? 0.5 : 0.18} transparent opacity={0.9} /></mesh>
      <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[1.4, 1.8, 1.6, 12]} /><meshStandardMaterial map={stone} color="#efe2c4" /></mesh>
      <group position={[0, 2, 0]}><MeasuringJug fill={fill} colour={colour} scale={1.05} glow={night ? 1.2 : 0.6} /></group>
      <Pour on={fill >= 0.99} />
    </group>
  );
}

/* ───────────── Timeworks: the Tick-Tock Tower with its pendulum gate ───────────── */

export function TickTockTower({ progress }: { progress: number }) {
  const pendulum = useRef<THREE.Group>(null);
  const glasses = useRef<(THREE.Group | null)[]>([]);
  const running = progress >= 1;
  const swing = useRef(0);
  const stone = useStone(1, 3);
  const roof = useMemo(() => { const t = slateTexture().clone(); t.repeat.set(2, 2); t.needsUpdate = true; return t; }, []);
  useEffect(() => () => roof.dispose(), [roof]);
  useFrame(({ clock }, d) => {
    swing.current = THREE.MathUtils.damp(swing.current, running ? 1 : progress * 0.25, 1, d);
    if (pendulum.current) pendulum.current.rotation.z = Math.sin(clock.elapsedTime * 2.2) * 0.42 * swing.current;
    glasses.current.forEach((g, k) => { if (!g) return; const goal = running ? Math.floor(clock.elapsedTime / 4 + k * 0.5) * Math.PI : 0.5; g.rotation.z = THREE.MathUtils.damp(g.rotation.z, goal, 3, d); });
  });
  const W = 6.4, H = 15;
  return (
    <group>
      {/* Two legs of the tower with the pendulum archway between them. */}
      {[-1, 1].map((s) => <mesh key={s} position={[s * (W / 2 - 0.9), H / 2, 0]}><boxGeometry args={[1.8, H, W]} /><meshStandardMaterial map={stone} color="#eadcbc" /></mesh>)}
      <mesh position={[0, H - 2.5, 0]}><boxGeometry args={[W, 5, W]} /><meshStandardMaterial map={stone} color="#eadcbc" /></mesh>
      <mesh position={[0, H - 5.2, 0]} rotation={[0, 0, 0]}><torusGeometry args={[W / 2 - 1.8, 0.35, 8, 24, Math.PI]} /><meshStandardMaterial {...brass} /></mesh>
      <mesh position={[0, H + 0.3, 0]}><boxGeometry args={[W + 0.8, 0.6, W + 0.8]} /><meshStandardMaterial map={stone} color="#f4ead2" /></mesh>
      {/* Belfry and spire. */}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], k) => <mesh key={k} position={[x * 2.4, H + 2.3, z * 2.4]}><boxGeometry args={[0.8, 3.4, 0.8]} /><meshStandardMaterial map={stone} color="#eadcbc" /></mesh>)}
      <mesh position={[0, H + 2.4, 0]}><sphereGeometry args={[1.1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 1.6]} /><meshStandardMaterial {...brass} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, H + 4.3, 0]}><boxGeometry args={[W + 0.4, 0.5, W + 0.4]} /><meshStandardMaterial map={stone} color="#f4ead2" /></mesh>
      <mesh position={[0, H + 8, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[W * 0.68, 7, 4]} /><meshStandardMaterial map={roof} color="#ffffff" roughness={0.6} /></mesh>
      <mesh position={[0, H + 12.2, 0]}><sphereGeometry args={[0.35, 12, 10]} /><meshStandardMaterial {...brass} /></mesh>
      {/* Clock faces on all four sides. */}
      {[0, 1, 2, 3].map((k) => <group key={k} rotation={[0, (k * Math.PI) / 2, 0]}><group position={[0, H - 2.4, W / 2 + 0.05]}><ClockFace radius={2.2} running={running} glow={0.15 + progress * 0.5} speed={120} /></group></group>)}
      {/* The pendulum. */}
      <group ref={pendulum} position={[0, H - 5.4, 0]}>
        <mesh position={[0, -3.6, 0]}><cylinderGeometry args={[0.07, 0.07, 7.2, 6]} /><meshStandardMaterial {...brass} /></mesh>
        <mesh position={[0, -7.6, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.1, 1.1, 0.35, 28]} /><meshStandardMaterial color="#f0c24f" metalness={0.9} roughness={0.2} emissive="#f0a020" emissiveIntensity={running ? 0.6 : 0.05} /></mesh>
      </group>
      {/* Gears turning on the tower side once restored. */}
      {[-1, 1].map((s) => <group key={s} position={[s * (W / 2 + 0.2), H - 7, 1.2]} rotation={[0, s * Math.PI / 2, 0]}><BrassGear r={1.2} spin={running ? s * 0.8 : 0} glow={running ? 0.15 : 0} /></group>)}
      {[-1, 1].map((s) => <group key={`g${s}`} position={[s * (W / 2 + 0.2), H - 9, -1]} rotation={[0, s * Math.PI / 2, 0]}><BrassGear r={0.8} teeth={10} spin={running ? -s * 1.2 : 0} /></group>)}
      {/* Giant hourglasses that flip. */}
      {[-1, 1].map((s, k) => <group key={s} ref={(g) => { glasses.current[k] = g; }} position={[s * 7.5, 3.2, 3]}><Hourglass scale={1.9} glow={running ? 0.5 : 0} /></group>)}
      {[-1, 1].map((s) => <mesh key={s} position={[s * 7.5, 0.6, 3]}><cylinderGeometry args={[1.6, 1.8, 1.2, 8]} /><meshStandardMaterial map={stone} color="#eadcbc" /></mesh>)}
    </group>
  );
}

/* ───────────── Explorer District: the Area Garden (6×6 beds) and its lantern fence ───────────── */

export function AreaGarden({ progress, night }: { progress: number; night?: boolean }) {
  const N = 6, S = 1.8, filled = Math.round(progress * N * N);
  const bushes = useRef<THREE.InstancedMesh>(null), blooms = useRef<THREE.InstancedMesh>(null);
  const shown = useRef(filled);
  const posts = 4 * N;
  const lit = Math.round(progress * posts);
  const colours = ["#f472b6", "#facc15", "#a78bfa", "#fb923c", "#f87171", "#60a5fa"];
  const half = (N * S) / 2;
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color() }), []);
  useEffect(() => {
    // One colour per bed row so the squares are easy to count.
    for (let k = 0; k < N * N; k++) for (let f = 0; f < 5; f++) blooms.current?.setColorAt(k * 5 + f, tmp.c.set(colours[((k % N) + Math.floor(k / N) * 2) % colours.length]));
    if (blooms.current?.instanceColor) blooms.current.instanceColor.needsUpdate = true;
  }, [tmp]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(({ clock }, d) => {
    shown.current = THREE.MathUtils.damp(shown.current, filled, 2, d);
    for (let k = 0; k < N * N; k++) {
      const sc = Math.max(0.001, THREE.MathUtils.clamp(shown.current - k, 0, 1) * (1 + Math.sin(clock.elapsedTime * 2 + k) * 0.05));
      const x = -half + ((k % N) + 0.5) * S, z = -half + (Math.floor(k / N) + 0.5) * S;
      tmp.m.compose(tmp.p.set(x, 0.65 + 0.35 * sc, z), tmp.q, tmp.s.setScalar(0.55 * sc)); bushes.current?.setMatrixAt(k, tmp.m);
      for (let f = 0; f < 5; f++) { tmp.m.compose(tmp.p.set(x + Math.sin(f * 1.3) * 0.35 * sc, 0.65 + (0.75 + (f % 2) * 0.12) * sc, z + Math.cos(f * 1.3) * 0.35 * sc), tmp.q, tmp.s.setScalar(0.16 * sc)); blooms.current?.setMatrixAt(k * 5 + f, tmp.m); }
    }
    if (bushes.current) bushes.current.instanceMatrix.needsUpdate = true;
    if (blooms.current) blooms.current.instanceMatrix.needsUpdate = true;
  });
  const sign = useMemo(() => canvasTexture(256, 160, (g, w) => {
    g.fillStyle = "#f6e7c1"; g.fillRect(0, 0, w, 160); g.strokeStyle = "#7a4e2c"; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, 150);
    g.fillStyle = "#3a2410"; g.font = "900 34px ui-rounded, sans-serif"; g.textAlign = "center"; g.fillText("AREA GARDEN", w / 2, 58); g.font = "800 26px ui-rounded, sans-serif"; g.fillText("6 × 6 = 36 squares", w / 2, 108);
  }), []);
  const grid = useMemo(() => canvasTexture(384, 384, (g, w) => {
    g.fillStyle = "#5a3a22"; g.fillRect(0, 0, w, w); g.strokeStyle = "#c9a576"; g.lineWidth = 6;
    for (let k = 0; k <= N; k++) { const v = (k / N) * w; g.beginPath(); g.moveTo(v, 0); g.lineTo(v, w); g.moveTo(0, v); g.lineTo(w, v); g.stroke(); }
  }), []);
  useEffect(() => () => { sign.dispose(); grid.dispose(); }, [sign, grid]);
  return (
    <group>
      <mesh position={[0, 0.3, 0]}><boxGeometry args={[N * S + 0.8, 0.6, N * S + 0.8]} /><meshStandardMaterial color="#7a5030" roughness={0.9} /></mesh>
      <mesh position={[0, 0.61, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[N * S, N * S]} /><meshStandardMaterial map={grid} roughness={1} /></mesh>
      <instancedMesh ref={bushes} args={[undefined, undefined, N * N]} frustumCulled={false}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#4f8f3a" roughness={0.9} flatShading /></instancedMesh>
      <instancedMesh ref={blooms} args={[undefined, undefined, N * N * 5]} frustumCulled={false}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={night ? 0.35 : 0.08} /></instancedMesh>
      {/* Perimeter: 24 fence posts, each with a lantern that lights as the perimeter is walked. */}
      {Array.from({ length: posts }, (_, k) => {
        const side = Math.floor(k / N), t = (k % N) / N, e = half + 1;
        const p: [number, number] = side === 0 ? [-e + t * 2 * e, -e] : side === 1 ? [e, -e + t * 2 * e] : side === 2 ? [e - t * 2 * e, e] : [-e, e - t * 2 * e];
        const on = k < lit;
        return (
          <group key={k} position={[p[0], 0, p[1]]}>
            <mesh position={[0, 0.8, 0]}><boxGeometry args={[0.22, 1.6, 0.22]} /><meshStandardMaterial color="#6b4428" /></mesh>
            <mesh position={[0, 1.75, 0]}><sphereGeometry args={[0.2, 10, 8]} /><meshStandardMaterial color={on ? "#ffd27a" : "#4a4050"} emissive={on ? "#ffb347" : "#000"} emissiveIntensity={on ? 2.6 : 0} toneMapped={!on} /></mesh>
          </group>
        );
      })}
      {[-1, 1].map((s) => <mesh key={s} position={[0, 1.1, s * (half + 1)]}><boxGeometry args={[(half + 1) * 2, 0.1, 0.08]} /><meshStandardMaterial color="#6b4428" /></mesh>)}
      {[-1, 1].map((s) => <mesh key={`x${s}`} position={[s * (half + 1), 1.1, 0]}><boxGeometry args={[0.08, 0.1, (half + 1) * 2]} /><meshStandardMaterial color="#6b4428" /></mesh>)}
      {/* Telescope and globe beside the garden. */}
      <group position={[-half - 3.2, 0, half - 1]}>
        {[0, 1, 2].map((k) => { const a = (k / 3) * Math.PI * 2; return <mesh key={k} position={[Math.sin(a) * 0.5, 1.2, Math.cos(a) * 0.5]} rotation={[Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35]}><cylinderGeometry args={[0.06, 0.06, 2.5, 6]} /><meshStandardMaterial color="#6b4428" /></mesh>; })}
        <mesh position={[0, 2.6, 0]} rotation={[0.9, 0.6, 0]}><cylinderGeometry args={[0.18, 0.32, 2.6, 14]} /><meshStandardMaterial {...brass} /></mesh>
      </group>
      <group position={[half + 3.2, 0, half - 1]}>
        <mesh position={[0, 0.7, 0]}><cylinderGeometry args={[0.5, 0.7, 1.4, 8]} /><meshStandardMaterial color="#7a5030" /></mesh>
        <group position={[0, 2.3, 0]}><Globe scale={1} spin={progress >= 1 ? 0.6 : 0.05} /></group>
      </group>
      <group position={[0, 0, half + 2.6]}>
        {[-1, 1].map((s) => <mesh key={s} position={[s * 1.2, 0.9, 0]}><boxGeometry args={[0.16, 1.8, 0.16]} /><meshStandardMaterial color="#6b4428" /></mesh>)}
        <mesh position={[0, 1.9, 0]}><planeGeometry args={[2.8, 1.75]} /><meshStandardMaterial map={sign} side={THREE.DoubleSide} /></mesh>
      </group>
    </group>
  );
}

/* ───────────── The finale: the Grand Clock Tower (grows every level) ───────────── */

function stainedGlass() {
  return canvasTexture(256, 256, (g, w, h) => {
    const c = w / 2, cols = ["#e8453c", "#3b82f6", "#facc15", "#22c55e", "#a855f7", "#f97316"];
    g.fillStyle = "#1a1020"; g.fillRect(0, 0, w, h);
    for (let ring = 0; ring < 4; ring++) for (let k = 0; k < 12; k++) {
      g.fillStyle = cols[(k + ring * 2) % cols.length];
      g.beginPath(); g.arc(c, c, 120 - ring * 28, (k / 12) * Math.PI * 2 + 0.02, ((k + 1) / 12) * Math.PI * 2 - 0.02); g.arc(c, c, 96 - ring * 28, ((k + 1) / 12) * Math.PI * 2 - 0.02, (k / 12) * Math.PI * 2 + 0.02, true); g.fill();
    }
    g.fillStyle = "#ffe08a"; g.beginPath(); g.arc(c, c, 16, 0, Math.PI * 2); g.fill();
  });
}

let BELL: THREE.BufferGeometry | null = null;
/** A church-bell profile (unit size): lip at the bottom, crown at the top. */
function bellGeometry() {
  if (BELL) return BELL;
  const prof = [[0.0, -1], [1.0, -1], [0.98, -0.88], [0.8, -0.6], [0.62, -0.1], [0.56, 0.3], [0.5, 0.48], [0.3, 0.56], [0.0, 0.58]].map(([r, y]) => new THREE.Vector2(r, y));
  BELL = new THREE.LatheGeometry(prof, 20);
  return BELL;
}

export type TowerSize = { w: number; h: number; spire: number; crown: "spire" | "armillary"; wings: boolean };

export function GrandClockTower({ size, lit, night }: { size: TowerSize; lit: number; night?: boolean }) {
  const { w, h, spire } = size;
  const walls = wallTextures(true);
  const roof = useMemo(() => { const t = slateTexture().clone(); t.repeat.set(3, 3); t.needsUpdate = true; return t; }, []);
  const stone = useStone(2, 4);
  const glass = useMemo(() => stainedGlass(), []);
  useEffect(() => () => { roof.dispose(); glass.dispose(); }, [roof, glass]);
  const mats = useMemo(() => {
    const make = (sx: number, sy: number) => { const b = walls.base.clone(), g = walls.glow.clone(); [b, g].forEach((t) => { t.repeat.set(sx, sy); t.needsUpdate = true; }); return { b, g }; };
    return { low: make(w / 13, (h * 0.45) / 15), mid: make((w * 0.82) / 13, (h * 0.28) / 15) };
  }, [walls, w, h]);
  useEffect(() => () => { [mats.low, mats.mid].forEach((m) => { m.b.dispose(); m.g.dispose(); }); }, [mats]);
  const glowI = (night ? 1.6 : 0.5) * (0.4 + lit * 0.6);
  const h1 = h * 0.45, h2 = h * 0.28, h3 = h * 0.17, w2 = w * 0.82, w3 = w * 0.66;
  const y2 = h1, y3 = h1 + h2, y4 = h1 + h2 + h3;
  const pinnacles = (ww: number, y: number, ph: number) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], k) => (
    <group key={k} position={[x * ww / 2, y, z * ww / 2]}>
      <mesh position={[0, ph / 2, 0]}><boxGeometry args={[ww * 0.14, ph, ww * 0.14]} /><meshStandardMaterial map={stone} color="#efe2c4" /></mesh>
      <mesh position={[0, ph + ww * 0.18, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[ww * 0.11, ww * 0.36, 4]} /><meshStandardMaterial map={roof} /></mesh>
      <mesh position={[0, ph + ww * 0.38, 0]}><sphereGeometry args={[ww * 0.035, 8, 6]} /><meshStandardMaterial {...brass} /></mesh>
    </group>
  ));
  return (
    <group>
      {/* Steps up to the tower. */}
      {[0, 1, 2].map((k) => <mesh key={k} position={[0, 0.25 + k * 0.5, 0]}><boxGeometry args={[w * 1.9 - k * 2.4, 0.5, w * 1.9 - k * 2.4]} /><meshStandardMaterial map={stone} color="#e8dcc0" /></mesh>)}
      <group position={[0, 1.5, 0]}>
        <mesh position={[0, h1 / 2, 0]}><boxGeometry args={[w, h1, w]} /><meshStandardMaterial map={mats.low.b} emissiveMap={mats.low.g} emissive="#ffffff" emissiveIntensity={glowI} roughness={0.85} /></mesh>
        {/* Great door. */}
        <mesh position={[0, 3.2, w / 2 + 0.05]}><boxGeometry args={[3.6, 6.4, 0.3]} /><meshStandardMaterial color="#4a2c16" roughness={0.8} /></mesh>
        <mesh position={[0, 6.4, w / 2 + 0.1]} rotation={[0, 0, 0]}><torusGeometry args={[1.9, 0.3, 8, 20, Math.PI]} /><meshStandardMaterial {...brass} /></mesh>
        <mesh position={[0, 6.5, w / 2 + 0.07]}><circleGeometry args={[1.7, 24, 0, Math.PI]} /><meshStandardMaterial color="#ffd27a" emissive="#ffb347" emissiveIntensity={0.4 + lit * 2} toneMapped={false} /></mesh>
        <mesh position={[0, h1 + 0.3, 0]}><boxGeometry args={[w + 1, 0.6, w + 1]} /><meshStandardMaterial map={stone} color="#f4ead2" /></mesh>
        <mesh position={[0, h1 + 0.65, 0]}><boxGeometry args={[w + 1.1, 0.12, w + 1.1]} /><meshStandardMaterial {...brass} /></mesh>
        {/* Rose window of stained glass above the door, and tall lancet windows. */}
        <group position={[0, Math.max(9.5, h1 * 0.68), w / 2 + 0.06]}>
          <mesh><circleGeometry args={[w * 0.27, 40]} /><meshStandardMaterial map={glass} emissiveMap={glass} emissive="#ffffff" emissiveIntensity={(night ? 1.4 : 0.5) + lit * 0.8} toneMapped={false} /></mesh>
          <mesh position={[0, 0, 0.05]}><torusGeometry args={[w * 0.27, 0.32, 8, 40]} /><meshStandardMaterial map={stone} color="#f4ead2" /></mesh>
        </group>
        {[-1, 1].map((sx) => (
          <group key={sx} position={[sx * w * 0.3, 3.4, w / 2 + 0.06]}>
            <mesh position={[0, 0, 0]}><planeGeometry args={[1.3, 4.6]} /><meshStandardMaterial map={glass} emissiveMap={glass} emissive="#ffffff" emissiveIntensity={(night ? 1.2 : 0.35) + lit * 0.6} toneMapped={false} /></mesh>
            <mesh position={[0, 2.3, 0.01]}><circleGeometry args={[0.65, 16, 0, Math.PI]} /><meshStandardMaterial map={glass} emissiveMap={glass} emissive="#ffffff" emissiveIntensity={(night ? 1.2 : 0.35) + lit * 0.6} toneMapped={false} /></mesh>
          </group>
        ))}
        {/* Stepped buttresses on the corners. */}
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], k) => (
          <group key={k} position={[x * (w / 2 + 0.5), 0, z * (w / 2 + 0.5)]}>
            <mesh position={[0, h1 * 0.3, 0]}><boxGeometry args={[1.6, h1 * 0.6, 1.6]} /><meshStandardMaterial map={stone} color="#efe2c4" /></mesh>
            <mesh position={[0, h1 * 0.75, 0]}><boxGeometry args={[1.1, h1 * 0.3, 1.1]} /><meshStandardMaterial map={stone} color="#efe2c4" /></mesh>
          </group>
        ))}
        {pinnacles(w + 0.6, h1 + 0.6, h * 0.1)}
        <mesh position={[0, y2 + h2 / 2, 0]}><boxGeometry args={[w2, h2, w2]} /><meshStandardMaterial map={mats.mid.b} emissiveMap={mats.mid.g} emissive="#ffffff" emissiveIntensity={glowI} roughness={0.85} /></mesh>
        {[0, 1, 2, 3].map((k) => <group key={k} rotation={[0, (k * Math.PI) / 2, 0]}><group position={[0, y2 + h2 * 0.55, w2 / 2 + 0.1]}><ClockFace radius={w2 * 0.36} running={lit >= 1} glow={night ? 1.1 : 0.2 + lit * 0.5} speed={90} /></group></group>)}
        <mesh position={[0, y3 + 0.3, 0]}><boxGeometry args={[w2 + 0.8, 0.6, w2 + 0.8]} /><meshStandardMaterial map={stone} color="#f4ead2" /></mesh>
        {pinnacles(w2 + 0.4, y3 + 0.6, h * 0.06)}
        {/* Open belfry with a bell. */}
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], k) => <mesh key={k} position={[x * (w3 / 2 - 0.4), y3 + h3 / 2, z * (w3 / 2 - 0.4)]}><boxGeometry args={[0.8, h3, 0.8]} /><meshStandardMaterial map={stone} color="#efe2c4" /></mesh>)}
        {/* A proper bronze bell on its oak headstock, with louvred back and sides so the belfry reads as one dark space. */}
        <mesh position={[0, y3 + h3 * 0.82, 0]}><boxGeometry args={[w3 - 0.8, 0.45, 0.6]} /><meshStandardMaterial color={ML.darkWood} roughness={0.85} /></mesh>
        <mesh geometry={bellGeometry()} position={[0, y3 + h3 * 0.78, 0]} scale={w3 * 0.24}><meshStandardMaterial color="#7a5a30" roughness={0.55} metalness={0.35} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, y3 + h3 * 0.78 - w3 * 0.2, 0]}><sphereGeometry args={[w3 * 0.045, 10, 8]} /><meshStandardMaterial color="#2a2420" roughness={0.8} /></mesh>
        {[0, 1, 3].map((k) => (
          <group key={k} rotation={[0, (k * Math.PI) / 2, 0]}>
            {Array.from({ length: 7 }, (_, q) => <mesh key={q} position={[0, y3 + 0.9 + q * ((h3 - 1.6) / 7), -(w3 / 2 - 0.55)]} rotation={[-0.6, 0, 0]}><boxGeometry args={[w3 - 1.6, 0.12, 0.8]} /><meshStandardMaterial color="#4a3020" roughness={0.9} /></mesh>)}
          </group>
        ))}
        {night ? <pointLight position={[0, y3 + h3 * 0.3, 0]} color="#ffc46b" intensity={60} distance={30} decay={1.6} /> : null}
        <mesh position={[0, y4 + 0.3, 0]}><boxGeometry args={[w3 + 0.6, 0.6, w3 + 0.6]} /><meshStandardMaterial map={stone} color="#f4ead2" /></mesh>
        <mesh position={[0, y4 + spire / 2 + 0.6, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[w3 * 0.72, spire, 4]} /><meshStandardMaterial map={roof} color="#ffffff" roughness={0.55} /></mesh>
        {size.crown === "armillary" ? (
          <group position={[0, y4 + spire + 4.5, 0]}><Armillary scale={4.2} spin={0.2 + lit * 0.3} /></group>
        ) : (
          <mesh position={[0, y4 + spire + 1.2, 0]}><sphereGeometry args={[0.6, 12, 10]} /><meshStandardMaterial {...brass} emissive="#ffb347" emissiveIntensity={lit * 1.5} /></mesh>
        )}
        {/* Side wings with gothic windows (bigger levels). */}
        {size.wings ? [-1, 1].map((s) => (
          <group key={s} position={[s * (w / 2 + 4.5), 0, 1]}>
            <mesh position={[0, h * 0.14, 0]}><boxGeometry args={[9, h * 0.28, w * 0.7]} /><meshStandardMaterial map={mats.low.b} emissiveMap={mats.low.g} emissive="#ffffff" emissiveIntensity={glowI} roughness={0.85} /></mesh>
            <mesh position={[0, h * 0.28 + 2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[2.6, 2.6, 9.2, 3]} /><meshStandardMaterial map={roof} /></mesh>
          </group>
        )) : null}
      </group>
    </group>
  );
}

/** Hourglasses, gears and globes floating around the tower (they slow and glow as the Fog lifts). */
export function Floaters({ at, count, radius, height, lit }: { at: V3; count: number; radius: number; height: number; lit: number }) {
  const group = useRef<THREE.Group>(null);
  const items = useMemo(() => Array.from({ length: count }, (_, i) => ({ a: (i / count) * Math.PI * 2, r: radius * (0.8 + hash01(i, 121) * 0.4), y: height * (0.5 + hash01(i, 122) * 0.6), kind: i % 3, s: 1 + hash01(i, 123) * 0.8 })), [count, radius, height]);
  useFrame(({ clock, camera }) => {
    // From far away they are specks; skip them until you are within about 120 m of the tower.
    if (group.current) group.current.visible = Math.hypot(camera.position.x - at[0], camera.position.z - at[2]) < 120;
    if (!group.current?.visible) return;
    group.current?.children.forEach((c, i) => {
      const it = items[i], a = it.a + clock.elapsedTime * 0.06;
      c.position.set(Math.sin(a) * it.r, it.y + Math.sin(clock.elapsedTime * 0.8 + i) * 1.2, Math.cos(a) * it.r);
      c.rotation.y = clock.elapsedTime * 0.4 + i;
    });
  });
  return (
    <group ref={group} position={at}>
      {items.map((it, i) => (
        <group key={i} scale={it.s * 1.6}>
          {it.kind === 0 ? <Hourglass glow={0.3 + lit * 0.6} /> : it.kind === 1 ? <group rotation={[0.3, 0, 0]}><BrassGear r={1} spin={0.5} glow={0.1 + lit * 0.3} /></group> : <Globe scale={0.8} />}
        </group>
      ))}
    </group>
  );
}

/* ───────────── Ground / Level 1 trail stones ───────────── */

let DIAL: THREE.BufferGeometry | null = null;
/** Twenty ruler ticks around a trail stone's rim, merged into one geometry shared by every stone. */
function dialTicks() {
  if (DIAL) return DIAL;
  const parts = Array.from({ length: 20 }, (_, k) => { const a = (k / 20) * Math.PI * 2; return new THREE.BoxGeometry(0.05, 0.02, k % 5 ? 0.18 : 0.36).rotateY(a).translate(Math.sin(a) * 1.25, 0.54, Math.cos(a) * 1.25); });
  DIAL = mergeGeometries(parts, false); parts.forEach((g) => g.dispose());
  return DIAL;
}

export function MeasureTrailStone({ at, week, state, onTap }: { at: V3; week: number; state: "done" | "current" | "locked"; onTap: () => void }) {
  const ring = useRef<THREE.Mesh>(null), arrow = useRef<THREE.Group>(null);
  const stone = useStone(1, 0.3);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ring.current) { const s = 1 + ((t * 0.8) % 1) * 0.6; ring.current.scale.set(s, s, 1); (ring.current.material as THREE.MeshBasicMaterial).opacity = 1 - ((t * 0.8) % 1); }
    if (arrow.current) { arrow.current.position.y = 4 + Math.sin(t * 3) * 0.3; arrow.current.rotation.y = t * 1.5; }
  });
  const colour = state === "done" ? "#ffd36a" : state === "current" ? "#ffe9a8" : "#5c5070";
  return (
    <group position={at}>
      <group onClick={(e) => { e.stopPropagation(); onTap(); }} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[1.8, 2, 0.5, 20]} /><meshStandardMaterial map={stone} color={state === "locked" ? "#8a8098" : "#f0e4c8"} roughness={0.8} /></mesh>
        <mesh position={[0, 0.52, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.55, 0.1, 8, 40]} /><meshStandardMaterial {...brass} emissive={state === "locked" ? "#000" : "#ffb347"} emissiveIntensity={state === "current" ? 0.8 : 0.2} /></mesh>
        <mesh position={[0, 0.51, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.45, 32]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={state === "locked" ? 0 : state === "current" ? 0.9 : 0.4} /></mesh>
        {/* Little ruler ticks around the rim, like a measuring dial. */}
        <mesh geometry={dialTicks()}><meshBasicMaterial color="#5a3a1a" /></mesh>
      </group>
      {state === "current" ? <mesh ref={ring} position={[0, 0.6, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.8, 2.1, 40]} /><meshBasicMaterial color="#ffe08a" transparent toneMapped={false} /></mesh> : null}
      {state === "current" ? <group ref={arrow}><mesh rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.5, 1, 4]} /><meshStandardMaterial color="#ffd36a" emissive="#ffb020" emissiveIntensity={1.6} toneMapped={false} /></mesh></group> : null}
      <WorldSignHtml center position={[0, 0.8, 2.3]} distanceFactor={13}>
        <div style={{ width: 48, height: 48, borderRadius: 24, display: "grid", placeItems: "center", fontFamily: font, fontWeight: 950, fontSize: 24, color: state === "locked" ? "#e9e3f5" : "#3a2410", background: state === "locked" ? "#5b4a78" : colour, border: "3px solid #fff8e6", boxShadow: state === "locked" ? "none" : `0 0 16px ${colour}`, pointerEvents: "none" }}>
          {state === "locked" ? "🔒" : week}
        </div>
      </WorldSignHtml>
      {/* Lanterns: one per week number, lit when the week is done. */}
      {state === "done" ? Array.from({ length: week }, (_, k) => {
        const side = at[0] > 0 ? 1 : -1, a = (k / Math.max(1, week - 1) - 0.5) * 2.4;
        return (
          <group key={k} position={[side * (3 + Math.cos(a) * 0.6), 0, Math.sin(a) * 2.4]}>
            <mesh position={[0, 0.6, 0]}><cylinderGeometry args={[0.05, 0.07, 1.2, 6]} /><meshStandardMaterial color={ML.iron} /></mesh>
            <mesh position={[0, 1.35, 0]}><boxGeometry args={[0.32, 0.4, 0.32]} /><meshStandardMaterial color="#ffd27a" emissive="#ffb347" emissiveIntensity={2.4} toneMapped={false} /></mesh>
            <mesh position={[0, 1.65, 0]}><coneGeometry args={[0.28, 0.24, 4]} /><meshStandardMaterial color={ML.iron} /></mesh>
          </group>
        );
      }) : null}
      {state === "locked" ? <FogPuffs at={[0, 0, 0]} radius={1.8} height={1.8} count={10} density={0.95} seed={week} /> : null}
    </group>
  );
}

/* ───────────── Lost measuring tools (hidden collectibles) ───────────── */

export type ToolKind = "ruler" | "hourglass" | "weight" | "jug" | "clock";
const BURST = 46;
/** A lost tool: sparkles and a glow, a bouncing hint arrow when you are close, and a burst when collected. */
/** Closer than this, a lost tool's floating name is hidden (its screen size grows as the camera nears). */
const LABEL_NEAR = 6;

export function LostTool({ at, kind, label, collected, onCollect }: { at: V3; kind: ToolKind; label: string; collected: boolean; onCollect: () => void }) {
  const ref = useRef<THREE.Group>(null), arrow = useRef<THREE.Group>(null), twinkle = useRef<THREE.Points>(null), outer = useRef<THREE.Group>(null);
  const burst = useRef<THREE.Points>(null), plus = useRef<HTMLDivElement>(null), label3d = useRef<HTMLDivElement>(null);
  const pop = useRef(collected ? 1 : 0), burstT = useRef(collected ? 9 : -1);
  const dot = useMemo(() => softDotTexture(), []);
  const ruler = useMemo(() => (kind === "ruler" ? rulerTexture(0) : null), [kind]);
  const { geo, vel } = useMemo(() => {
    const pos = new Float32Array(BURST * 3), v = new Float32Array(BURST * 3);
    for (let i = 0; i < BURST; i++) { const a = hash01(i, 941) * Math.PI * 2, up = 0.3 + hash01(i, 942), sp = 3 + hash01(i, 943) * 4; v.set([Math.cos(a) * sp, up * 6, Math.sin(a) * sp], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); return { geo: g, vel: v };
  }, []);
  const sparkles = useMemo(() => {
    const pos = new Float32Array(5 * 3);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; pos.set([Math.cos(a) * 1.25, Math.sin(k * 2.1) * 0.6, Math.sin(a) * 1.25], k * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); return g;
  }, []);
  useEffect(() => () => { dot.dispose(); ruler?.dispose(); geo.dispose(); sparkles.dispose(); }, [dot, ruler, geo, sparkles]);
  useEffect(() => { if (collected && burstT.current < 0) burstT.current = 0; if (!collected) burstT.current = -1; }, [collected]);
  useFrame(({ clock, camera }, delta) => {
    if (!ref.current) return;
    const t = clock.elapsedTime, d = camera.position.distanceTo(ref.current.position);
    // Far-away tools are specks on screen; skip drawing them (unless the collect burst is playing).
    if (outer.current) outer.current.visible = d < 55 || (burstT.current >= 0 && burstT.current < 9);
    pop.current = collected ? Math.min(1, pop.current + delta * 2.5) : 0;
    const s = collected ? (1 + pop.current * 1.6) * (1 - pop.current) : 1 + Math.sin(t * 3) * 0.06;
    ref.current.scale.setScalar(Math.max(0.001, s));
    ref.current.visible = pop.current < 1;
    ref.current.rotation.y = t * 1.2;
    ref.current.position.y = at[1] + Math.sin(t * 2 + at[0]) * 0.25;
    if (twinkle.current) { twinkle.current.rotation.y = -t * 2.6; (twinkle.current.material as THREE.PointsMaterial).size = 0.5 + Math.abs(Math.sin(t * 5)) * 0.5; }
    if (arrow.current) { arrow.current.visible = !collected && d < 34; arrow.current.position.y = at[1] + 2.9 + Math.abs(Math.sin(t * 3.2)) * 0.7; arrow.current.rotation.y = t * 2; }
    // The name shows from a few steps away; right up close it would fill the screen.
    if (label3d.current) label3d.current.style.opacity = !collected && d > LABEL_NEAR && d < 30 ? "1" : "0";
    // The collect burst: gold sparks fly out and fall, with "+5 gems" rising.
    if (burst.current) {
      const bt = burstT.current;
      burst.current.visible = bt >= 0 && bt < 1.6;
      if (burst.current.visible) {
        burstT.current = bt + delta;
        const p = geo.attributes.position as THREE.BufferAttribute, arr = p.array as Float32Array;
        for (let i = 0; i < BURST; i++) { arr[i * 3] = vel[i * 3] * bt; arr[i * 3 + 1] = vel[i * 3 + 1] * bt - 6 * bt * bt; arr[i * 3 + 2] = vel[i * 3 + 2] * bt; }
        p.needsUpdate = true;
        (burst.current.material as THREE.PointsMaterial).opacity = 1 - bt / 1.6;
      } else if (bt >= 1.6 && bt < 9) burstT.current = 9;
    }
    if (plus.current) { const bt = burstT.current; const on = bt >= 0 && bt < 1.8; plus.current.style.opacity = on ? String(Math.min(1, (1.8 - bt) * 2)) : "0"; plus.current.style.transform = `translateY(${-Math.max(0, bt) * 40}px) scale(${on ? 1 + Math.min(bt, 0.3) : 1})`; }
  });
  return (
    <group ref={outer}>
      <group ref={ref} position={at} onClick={(e) => { e.stopPropagation(); if (!collected) onCollect(); }} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        <sprite scale={[3.6, 3.6, 1]}><spriteMaterial map={dot} color="#ffd36a" transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></sprite>
        <points ref={twinkle} geometry={sparkles}><pointsMaterial map={dot} color="#fff6c8" size={0.9} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>
        {kind === "ruler" && ruler ? <mesh rotation={[0, 0, 0.5]}><boxGeometry args={[0.35, 2, 0.08]} /><meshStandardMaterial map={ruler} emissive="#ffb347" emissiveIntensity={0.3} /></mesh> : null}
        {kind === "hourglass" ? <group scale={0.6}><Hourglass glow={0.6} /></group> : null}
        {kind === "weight" ? <group><mesh><cylinderGeometry args={[0.45, 0.6, 0.8, 16]} /><meshStandardMaterial color="#6b7280" metalness={0.8} roughness={0.3} emissive="#ffd36a" emissiveIntensity={0.1} /></mesh><mesh position={[0, 0.55, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.2, 0.07, 6, 14]} /><meshStandardMaterial color="#6b7280" metalness={0.8} roughness={0.3} /></mesh></group> : null}
        {kind === "jug" ? <group scale={0.35} position={[0, -0.6, 0]}><MeasuringJug fill={0.6} /></group> : null}
        {kind === "clock" ? <group scale={0.6}><ClockFace radius={1} running glow={0.5} speed={600} /></group> : null}
        <WorldSignHtml center position={[0, 1.9, 0]} distanceFactor={14}>
          <div ref={label3d} style={{ opacity: 0, transition: "opacity 250ms", fontFamily: font, fontWeight: 950, fontSize: 18, color: "#fff8e6", textShadow: "0 0 10px #f59e0b, 0 2px 3px #000", whiteSpace: "nowrap", pointerEvents: "none" }}>{label}</div>
        </WorldSignHtml>
      </group>
      {/* Bouncing hint arrow over the tool when you are near. */}
      <group ref={arrow} position={[at[0], at[1] + 3, at[2]]} visible={false}>
        <mesh rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.55, 1, 4]} /><meshBasicMaterial color="#ffd36a" toneMapped={false} /></mesh>
        <mesh position={[0, 0.85, 0]}><boxGeometry args={[0.32, 0.8, 0.32]} /><meshBasicMaterial color="#ffd36a" toneMapped={false} /></mesh>
      </group>
      <points ref={burst} geometry={geo} position={at} visible={false} frustumCulled={false}>
        <pointsMaterial map={dot} color="#ffd36a" size={0.7} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <WorldSignHtml center position={[at[0], at[1] + 2.4, at[2]]} distanceFactor={12}>
        <div ref={plus} style={{ opacity: 0, fontFamily: font, fontWeight: 950, fontSize: 30, color: "#fff3c4", textShadow: "0 0 14px #f59e0b, 0 3px 4px #000", whiteSpace: "nowrap", pointerEvents: "none" }}>+5 💎</div>
      </WorldSignHtml>
    </group>
  );
}

/** The Fog guardian over the Grand Clock: a slow storm of Fog with two eyes. One draw call for the storm. */
export function MeasureGuardian({ at, strength, defeated }: { at: V3; strength: number; defeated: boolean }) {
  const dot = useMemo(() => softDotTexture(), []);
  const geo = useMemo(() => {
    const n = 160, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), a = new THREE.Color("#6d28d9"), b = new THREE.Color("#c084fc");
    for (let i = 0; i < n; i++) {
      // A rounded storm cloud: denser in the middle, thinning out to the edges.
      const ang = hash01(i, 951) * Math.PI * 2, r = 2 + Math.sqrt(hash01(i, 952)) * 15, y = (hash01(i, 953) - 0.5) * 30 * (1 - (r / 17) * 0.4);
      pos.set([Math.cos(ang) * r, y, Math.sin(ang) * r], i * 3);
      const c = i % 4 ? a : b; col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g;
  }, []);
  const group = useRef<THREE.Group>(null), swirl = useRef<THREE.Points>(null), eyes = useRef<THREE.Group>(null);
  const shown = useRef(1);
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  useFrame(({ clock }, delta) => {
    shown.current = THREE.MathUtils.damp(shown.current, defeated ? 0 : 0.5 + strength * 0.5, defeated ? 1.2 : 2, delta);
    if (group.current) { group.current.scale.setScalar(Math.max(0.001, shown.current)); group.current.visible = shown.current > 0.02; }
    if (swirl.current) swirl.current.rotation.y = clock.elapsedTime * 0.3;
    if (eyes.current) eyes.current.scale.set(1, Math.sin(clock.elapsedTime * 0.9) > 0.97 ? 0.1 : 1, 1);
  });
  return (
    <group ref={group} position={at}>
      <points ref={swirl} geometry={geo} frustumCulled={false}><pointsMaterial map={dot} vertexColors size={17} sizeAttenuation transparent opacity={0.3} depthWrite={false} /></points>
      <group ref={eyes} position={[0, 6, 16]}>
        {[-1, 1].map((s) => <sprite key={s} position={[s * 3.4, 0, 0]} scale={[4.4, 2.2, 1]}><spriteMaterial map={dot} color="#fde047" transparent depthWrite={false} toneMapped={false} /></sprite>)}
      </group>
    </group>
  );
}
