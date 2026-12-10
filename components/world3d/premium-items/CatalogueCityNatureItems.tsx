"use client";
// City Catalogue mockups, getting around and the outdoors: airport, construction site, wildlife park
// and farm. Four levels each, in world metres (the explorer stands about 2 m tall; the front faces
// +z). Each one reacts when the explorer comes close. Animals are the hub's existing models.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type ReactNode } from "react";
import { DoubleSide, type Group, type Mesh } from "three";
import { Animal } from "@/components/world3d/DetailedScenery";
import { NativeAnimal, WildlifeScenery } from "@/components/world3d/WildlifeScenery";
import { Ball, Block, Mat } from "@/components/world3d/premium-homes/HomeKit";
import { Post, Rod } from "./CityLifeItems";
import { Glow, Puffs, Spin, StringLights, Sway, WARM } from "./ItemKit";
import { Block3, Door, FlatRoof, Tree, Windows } from "./MainStreetItems";
import { useExplorer } from "./TowerDefenceModels";
import { Baked, Bead, Extra, Floodlight, GroundGlow, Lawn, Live, RailFence, Rigid, WaterSheet, useAwake, type CatalogueProps, type V3 } from "./CatalogueKit";

const NEON_CYAN = "#3fe6ff", SUN = "#ffcc33", SLATE = "#3d4654", TIMBER = "#c98a52", TIMBER_DARK = "#8f5a2e";
const ASPHALT = "#4a4f57", CONCRETE = "#cfccc4", SAFETY = "#ffb000", STEEL = "#8a96a3";
const PLAY = { teal: "#22c3b3", red: "#ff5e57", blue: "#4c8dff", purple: "#9a63ff", orange: "#ff9f45", green: "#36c26a" };

/* ════════════════ Airport (24 × 14 squares: 48 × 28 m) ════════════════ */
function Wheel({ pos, r = 0.3 }: { pos: V3; r?: number }) {
  return <mesh position={pos} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r, r, r * 0.8, 14]} /><Mat color="#1d1f22" /></mesh>;
}
/** A little propeller plane, nose to +z. */
function PropPlane({ colour = PLAY.red, trim = "#ffffff", spinning = true }: { colour?: string; trim?: string; spinning?: boolean }) {
  return (
    <group position={[0, 0.9, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><capsuleGeometry args={[0.6, 4.2, 8, 16]} /><Mat color={trim} /></mesh>
      <Block size={[1.22, 0.3, 4.6]} pos={[0, -0.1, 0]} color={colour} r={0.14} />
      <Block size={[1.0, 0.5, 1.2]} pos={[0, 0.5, 0.9]} color="#1d2733" r={0.2} />
      <Block size={[8.6, 0.16, 1.3]} pos={[0, 0.25, 0.6]} color={colour} r={0.07} />
      <Block size={[2.8, 0.12, 0.8]} pos={[0, 0.2, -2.4]} color={colour} r={0.05} />
      <Block size={[0.14, 1.2, 1.0]} pos={[0, 0.8, -2.5]} color={colour} r={0.05} />
      <Block size={[0.04, 0.4, 8.4]} pos={[0, 0.25, 0.6]} rot={[0, Math.PI / 2, 0]} color={trim} r={0.01} />
      <group position={[0, 0, 2.75]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.32, 0.5, 14]} /><Mat color={SUN} /></mesh>
        <Live><Spin speed={spinning ? 26 : 0} axis="z"><Block size={[2.4, 0.18, 0.06]} pos={[0, 0, 0.1]} color="#2b313b" r={0.03} /></Spin></Live>
      </group>
      <Wheel pos={[-0.9, -0.62, 0.9]} /><Wheel pos={[0.9, -0.62, 0.9]} /><Wheel pos={[0, -0.7, -2.2]} r={0.18} />
      {[-0.9, 0.9].map((x) => <Block key={x} size={[0.08, 0.5, 0.08]} pos={[x, -0.35, 0.9]} color={STEEL} r={0.02} />)}
    </group>
  );
}
/** A chunky passenger jet, nose to +z. About 15 m long: big next to the explorer, never a toy. */
function Jet({ livery = PLAY.teal, night }: { livery?: string; night: boolean }) {
  const wing = (s: number) => (
    <group position={[s * 3.6, -0.4, 0.4]} rotation={[0, s * 0.5, s * -0.05]}>
      <Block size={[6.4, 0.3, 2.2]} pos={[0, 0, 0]} color="#eef1f6" r={0.1} />
      <mesh position={[s * -0.6, -0.75, 0.6]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.6, 0.55, 2.2, 18]} /><Mat color="#d9dee6" metal={0.3} /></mesh>
      <mesh position={[s * -0.6, -0.75, 1.72]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.45, 0.45, 0.05, 18]} /><Mat color="#2b313b" /></mesh>
      <Block size={[0.4, 0.5, 0.2]} pos={[s * 3.1, 0.25, -0.4]} color={livery} r={0.05} />
      <Ball pos={[s * 3.25, 0.05, -0.2]} r={0.1} color={s > 0 ? "#4dff8a" : "#ff3b4e"} glow={night ? 3 : 1} />
    </group>
  );
  return (
    <group position={[0, 2.2, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><capsuleGeometry args={[1.3, 12, 10, 24]} /><Mat color="#f7f8fa" /></mesh>
      <mesh position={[0, -0.55, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.0, 1, 0.6]}><capsuleGeometry args={[1.31, 12, 8, 24]} /><Mat color={livery} /></mesh>
      <Block size={[1.5, 0.55, 1.0]} pos={[0, 0.45, 6.5]} rot={[0.35, 0, 0]} color="#1d2733" r={0.2} />
      {/* A row of windows down each side. */}
      {[-1, 1].map((s) => <group key={s}>{Array.from({ length: 12 }, (_, i) => <Block key={i} size={[0.05, 0.32, 0.3]} pos={[s * 1.28, 0.35, -4.2 + i * 0.8]} color={night ? WARM : "#1d2733"} r={0.05} glow={night ? 2 : 0} />)}</group>)}
      {wing(-1)}{wing(1)}
      <Block size={[5.2, 0.22, 1.4]} pos={[0, 0.4, -6.4]} rot={[0, 0, 0]} color="#eef1f6" r={0.08} />
      <Block size={[0.3, 3.4, 2.4]} pos={[0, 2.2, -6.6]} rot={[-0.35, 0, 0]} color={livery} r={0.1} />
      <mesh position={[0, 3.0, -6.9]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[0.55, 20]} /><meshStandardMaterial color={SUN} emissive={SUN} emissiveIntensity={night ? 1 : 0.2} side={DoubleSide} /></mesh>
      <Ball pos={[0, 3.9, -7.4]} r={0.12} color="#ff3b4e" glow={night ? 4 : 1} />
      {/* Landing gear. */}
      <Block size={[0.15, 1.2, 0.15]} pos={[0, -1.6, 5.0]} color={STEEL} r={0.04} /><Wheel pos={[0, -2.0, 5.0]} r={0.28} />
      {[-1.2, 1.2].map((x) => <group key={x}><Block size={[0.18, 1.0, 0.18]} pos={[x, -1.5, 0.2]} color={STEEL} r={0.04} /><Wheel pos={[x, -2.0, 0.4]} r={0.34} /><Wheel pos={[x, -2.0, -0.2]} r={0.34} /></group>)}
    </group>
  );
}
/** Where the jet is at time t of its trip: at the gate, taxiing, the take-off roll, a lap of the sky and home. */
function jetPose(t: number, runwayZ: number, gate: [number, number]) {
  // Times in seconds; distances in metres. The runway runs along x.
  const R = 44, climb = 22;
  const out = { x: gate[0], y: 0, z: gate[1], yaw: Math.PI, pitch: 0, roll: 0 };
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
  const ease = (k: number) => k * k * (3 - 2 * k);
  if (t < 4) { // push back and turn to the taxiway
    const k = ease(t / 4);
    out.x = gate[0]; out.z = lerp(gate[1], runwayZ - 6, k); out.yaw = Math.PI * (1 - k) + (-Math.PI / 2) * k;
  } else if (t < 9) { // taxi to the runway's east end
    const k = ease((t - 4) / 5);
    out.x = lerp(gate[0], 20, k); out.z = lerp(runwayZ - 6, runwayZ, k); out.yaw = Math.PI / 2;
  } else if (t < 15) { // line up facing west and roll, lifting off past the middle
    const k = (t - 9) / 6;
    out.x = 20 - 44 * k * k; out.z = runwayZ; out.yaw = -Math.PI / 2;
    const lift = Math.max(0, k - 0.55) / 0.45;
    out.y = lift * lift * 6; out.pitch = -lift * 0.22;
  } else if (t < 33) { // a lap of the sky: out west, round the back and in from the east
    const k = (t - 15) / 18, a = Math.PI + k * Math.PI * 2;
    out.x = Math.cos(a) * R + (k < 0.08 ? 0 : 0); out.z = runwayZ - 18 + Math.sin(a) * 26;
    out.y = 6 + Math.sin(k * Math.PI) * climb;
    // Facing along the circle (counter-clockwise from above).
    out.yaw = -a; out.roll = 0.35;
    if (k < 0.12) { const b = k / 0.12; out.x = lerp(-24, Math.cos(a) * R, b); out.z = lerp(runwayZ, out.z, b); }
    if (k > 0.88) { const b = (k - 0.88) / 0.12; out.x = lerp(Math.cos(a) * R, 24, b); out.z = lerp(out.z, runwayZ, b); out.y = lerp(out.y, 4, b); out.yaw = -Math.PI / 2; out.roll = 0.35 * (1 - b); }
  } else if (t < 38) { // land and roll out
    const k = (t - 33) / 5;
    out.x = 24 - 30 * (1 - Math.pow(1 - k, 2)); out.z = runwayZ; out.y = Math.max(0, 4 * (1 - k * 2.2)); out.yaw = -Math.PI / 2; out.pitch = out.y > 0 ? 0.08 : 0;
  } else if (t < 43) { // taxi back to the gate
    const k = ease((t - 38) / 5);
    out.x = lerp(-6, gate[0], k); out.z = lerp(runwayZ, gate[1], k); out.yaw = Math.atan2(gate[0] + 6, gate[1] - runwayZ);
  }
  return out;
}
/** The jet waits at the gate; when the explorer comes to the terminal it pushes back, takes off, flies a lap and lands. */
function JetTrip({ night, runwayZ, gate }: { night: boolean; runwayZ: number; gate: [number, number] }) {
  const { group, state } = useExplorer(12);
  const plane = useRef<Group>(null), body = useRef<Group>(null);
  const t = useRef(0), going = useRef(false), wait = useRef(0);
  const awake = useAwake();
  useFrame((_, delta) => { if (!awake.current) return;
    if (!going.current) {
      wait.current += delta;
      // Leaves straight away for the explorer, otherwise every minute or so.
      if (state.current.near || wait.current > 25) { going.current = true; t.current = 0; wait.current = 0; }
    } else {
      t.current += Math.min(0.05, delta);
      if (t.current > 43) going.current = false;
    }
    const p = going.current ? jetPose(t.current, runwayZ, gate) : jetPose(0, runwayZ, gate);
    if (plane.current) { plane.current.position.set(p.x, p.y, p.z); plane.current.rotation.set(0, p.yaw, 0); }
    if (body.current) body.current.rotation.set(p.pitch, 0, p.roll);
  });
  return (
    <group>
      <group ref={group} position={[gate[0] - 10, 0, gate[1] - 2]} />
      <group ref={plane}><group ref={body}><Rigid><Jet night={night} /></Rigid></group></group>
    </group>
  );
}
/** The little plane bumps along the grass strip and hops into the air, then lands and taxis back. */
function PropHop({ stripZ }: { stripZ: number }) {
  const { group, state } = useExplorer(10);
  const plane = useRef<Group>(null);
  const t = useRef(0);
  const awake = useAwake();
  useFrame((_, delta) => { if (!awake.current) return;
    t.current = (t.current + delta * (state.current.near ? 1 : 0.35)) % 14;
    const k = t.current;
    let x = 14, y = 0, yaw = -Math.PI / 2, pitch = 0;
    if (k < 5) { x = 14 - Math.pow(k / 5, 2) * 22; y = Math.max(0, (k - 3.5) * 2.2); pitch = y > 0 ? -0.18 : 0; }
    else if (k < 8) { const b = (k - 5) / 3; x = -8 - b * 10; y = 3.3 + Math.sin(b * Math.PI) * 4; yaw = -Math.PI / 2 + b * Math.PI; }
    else if (k < 12) { const b = (k - 8) / 4; x = -18 + b * 30; y = Math.max(0, 3.3 * (1 - b * 1.6)); yaw = Math.PI / 2; }
    else { const b = (k - 12) / 2; x = 12 + b * 2; yaw = Math.PI / 2 + b * Math.PI; }
    if (plane.current) { plane.current.position.set(x, y + Math.abs(Math.sin(k * 14)) * (y === 0 && k % 14 < 12 ? 0.04 : 0), stripZ); plane.current.rotation.set(pitch, yaw, 0); }
  });
  return <group><group ref={group} position={[10, 0, stripZ - 6]} /><group ref={plane}><Rigid><PropPlane /></Rigid></group></group>;
}
function Windsock({ pos }: { pos: V3 }) {
  return <group position={pos}><Post pos={[0, 0]} h={4.2} r={0.06} color="#ffffff" /><group position={[0, 4.0, 0]}><Live><Sway amount={0.25} axis="z" speed={1.4}>{Array.from({ length: 4 }, (_, i) => <mesh key={i} position={[0.35 + i * 0.42, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.34 - i * 0.05, 0.3 - i * 0.05, 0.4, 14, 1, true]} /><meshStandardMaterial color={i % 2 ? "#ffffff" : PLAY.orange} side={DoubleSide} /></mesh>)}</Sway></Live></group></group>;
}
function ControlTower({ h, night, radar = false }: { h: number; night: boolean; radar?: boolean }) {
  return (
    <group>
      <mesh position={[0, h / 2, 0]} castShadow><cylinderGeometry args={[1.0, 1.4, h, 16]} /><Mat color="#eef1f6" /></mesh>
      <mesh position={[0, h + 0.2, 0]}><cylinderGeometry args={[2.6, 1.4, 0.6, 16]} /><Mat color={SLATE} /></mesh>
      <mesh position={[0, h + 1.3, 0]}><cylinderGeometry args={[2.5, 2.3, 1.7, 16]} /><meshStandardMaterial color="#9fd8ff" emissive={night ? "#ffd27a" : "#9fd8ff"} emissiveIntensity={night ? 1.4 : 0.15} roughness={0.1} metalness={0.2} /></mesh>
      <mesh position={[0, h + 2.35, 0]}><cylinderGeometry args={[2.8, 2.6, 0.4, 16]} /><Mat color={SLATE} /></mesh>
      <Ball pos={[0, h + 3.2, 0]} r={0.16} color="#ff3b4e" glow={night ? 4 : 1} />
      <Post pos={[0, 0]} h={0.8} r={0.05} color={STEEL} top={h + 2.5} />
      {radar ? <group position={[1.4, h + 2.6, 0]}><Live><Spin speed={1.6}><Block size={[2.0, 0.6, 0.12]} pos={[0, 0.6, 0]} rot={[0.3, 0, 0]} color="#eef1f6" r={0.05} /><Post pos={[0, 0]} h={0.4} r={0.06} color={STEEL} /></Spin></Live></group> : null}
    </group>
  );
}
function RunwayLights({ from, to, z, w, night, colour = "#ffe9a8" }: { from: number; to: number; z: number; w: number; night: boolean; colour?: string }) {
  const n = Math.round((to - from) / 3);
  return <group>{Array.from({ length: n + 1 }, (_, i) => [-1, 1].map((s) => <Ball key={`${i}${s}`} pos={[from + (i * (to - from)) / n, 0.14, z + s * (w / 2 + 0.3)]} r={0.1} color={colour} glow={night ? 3 : 0.5} />))}</group>;
}
function Runway({ len, w, z, night, grass = false }: { len: number; w: number; z: number; night: boolean; grass?: boolean }) {
  if (grass) return <group><Block size={[len, 0.05, w]} pos={[0, 0.06, z]} color="#8fd16f" r={0.02} rough={1} />{Array.from({ length: Math.round(len / 4) }, (_, i) => <Block key={`m${i}`} size={[2, 0.02, w - 0.2]} pos={[-len / 2 + 1 + i * 4, 0.09, z]} color="#a5dc86" r={0.01} />)}{Array.from({ length: Math.round(len / 4) }, (_, i) => <Block key={i} size={[0.6, 0.12, 0.2]} pos={[-len / 2 + 2 + i * 4, 0.1, z + w / 2]} color="#ffffff" r={0.03} />)}</group>;
  return (
    <group>
      <Block size={[len, 0.08, w]} pos={[0, 0.06, z]} color={ASPHALT} r={0.02} rough={0.9} />
      {Array.from({ length: Math.round(len / 4) - 2 }, (_, i) => <Block key={i} size={[2.0, 0.01, 0.2]} pos={[-len / 2 + 4 + i * 4, 0.105, z]} color="#ffffff" r={0.004} />)}
      {[-1, 1].map((s) => <group key={s}>{Array.from({ length: 4 }, (_, i) => <Block key={i} size={[1.8, 0.01, 0.4]} pos={[s * (len / 2 - 1.6), 0.105, z - 1.8 + i * 1.2]} color="#ffffff" r={0.004} />)}</group>)}
      {[-1, 1].map((s) => <Block key={`e${s}`} size={[len, 0.01, 0.12]} pos={[0, 0.105, z + s * (w / 2 - 0.3)]} color="#ffffff" r={0.004} />)}
      <RunwayLights from={-len / 2} to={len / 2} z={z} w={w} night={night} />
    </group>
  );
}
/** Lights that race along the approach towards the runway (the big airport's landing guide). */
function ApproachStrobe({ x0, x1, z, night }: { x0: number; x1: number; z: number; night: boolean }) {
  const ref = useRef<Group>(null);
  const awake = useAwake();
  useFrame(({ clock }) => { if (!awake.current) return; const k = (clock.elapsedTime * 1.6) % 1; ref.current?.children.forEach((bulb, i, all) => { bulb.scale.setScalar(Math.abs(i / all.length - k) < 0.12 ? 1.6 : 0.6); }); });
  return <group ref={ref}>{Array.from({ length: 8 }, (_, i) => <Ball key={i} pos={[x0 + ((x1 - x0) * i) / 7, 0.3, z]} r={0.18} color="#ffffff" glow={night ? 4 : 1.2} />)}</group>;
}
function Terminal({ w, d, h, night, wave = false }: { w: number; d: number; h: number; night: boolean; wave?: boolean }) {
  return (
    <group>
      <Block3 w={w} h={h} d={d} color="#eef1f6" />
      {/* Glass along the airside and landside walls. */}
      <Glow size={[w - 1.2, h - 1.4, 0.05]} pos={[0, h / 2 + 0.5, d / 2 + 0.03]} color={night ? WARM : "#bfe4ff"} night={night} />
      {Array.from({ length: Math.round(w / 1.6) }, (_, i) => <Block key={i} size={[0.08, h - 1.2, 0.08]} pos={[-w / 2 + 0.8 + i * 1.6, h / 2 + 0.5, d / 2 + 0.08]} color={SLATE} r={0.02} />)}
      {wave
        ? Array.from({ length: 5 }, (_, i) => <mesh key={i} position={[-w / 2 + w * (i + 0.5) / 5, h + 0.2, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 1]}><cylinderGeometry args={[d * 0.75, d * 0.75, w / 5 - 0.1, 32, 1, false, 0, Math.PI]} /><Mat color={i % 2 ? "#e6edf4" : "#f7f9fb"} /></mesh>)
        : <FlatRoof w={w} d={d} y={h + 0.2} color={SLATE} trim="#eef1f6" />}
      {wave ? <Glow size={[w, 0.08, 0.08]} pos={[0, h + 0.25, d / 2 + 0.2]} color={NEON_CYAN} night={night} /> : null}
    </group>
  );
}
/** The departures board: rows that flick between colours like flipping letters. */
function DeparturesBoard({ pos, night }: { pos: V3; night: boolean }) {
  const ref = useRef<Group>(null);
  const awake = useAwake();
  useFrame(({ clock }) => { if (!awake.current) return; ref.current?.children.forEach((row, i) => { row.scale.x = 0.55 + 0.45 * Math.abs(Math.sin(clock.elapsedTime * 0.8 + i * 1.7)); }); });
  return <group position={pos}><Block size={[3.2, 1.8, 0.14]} pos={[0, 0, 0]} color="#16202b" r={0.06} /><group ref={ref}>{Array.from({ length: 4 }, (_, i) => <Block key={i} size={[2.8, 0.22, 0.03]} pos={[0, 0.6 - i * 0.4, 0.08]} color={i === 0 ? "#4dff8a" : "#ffb020"} r={0.02} glow={night ? 2.4 : 0.8} />)}</group></group>;
}
function JetBridge({ from, to }: { from: V3; to: V3 }) {
  const dx = to[0] - from[0], dz = to[2] - from[2], len = Math.hypot(dx, dz);
  return (
    <group position={[(from[0] + to[0]) / 2, from[1], (from[2] + to[2]) / 2]} rotation={[0, Math.atan2(dx, dz), 0]}>
      <Block size={[2.2, 2.4, len]} pos={[0, 0, 0]} color="#d9dee6" r={0.2} />
      <Block size={[2.22, 0.3, len]} pos={[0, -0.6, 0]} color={SLATE} r={0.05} />
      <Block size={[0.3, from[1] - 1.2, 0.3]} pos={[0, -(from[1] - 1.2) / 2 - 1.2, len / 2 - 1]} color={STEEL} r={0.05} />
    </group>
  );
}
function Airport({ level, night }: CatalogueProps) {
  const runwayZ = 5.5;
  if (level === 1) return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={46} d={20} color="#74c95a" pos={[0, 0, 2]} />
        <Runway len={40} w={6} z={runwayZ} night={night} grass />
        {/* A curved tin hangar and a fuel drum. */}
        <group position={[-14, 0, -4]}>
          <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[3.6, 3.6, 8, 24, 1, false, -Math.PI / 2, Math.PI]} /><meshStandardMaterial color="#c9ced6" metalness={0.5} roughness={0.4} side={DoubleSide} /></mesh>
          <Block size={[5.2, 3.2, 0.1]} pos={[0, 1.6, 3.95]} color="#2b313b" r={0.02} />
        </group>
        <group position={[-8, 0, -6]}>{[0, 1].map((i) => <mesh key={i} position={[i * 0.8, 0.5, 0]}><cylinderGeometry args={[0.35, 0.35, 1.0, 14]} /><Mat color={PLAY.red} /></mesh>)}</group>
      </Baked>
      <Windsock pos={[16, 0, 1.6]} />
      <Live><PropHop stripZ={runwayZ} /></Live>
      <GroundGlow r={8} color={WARM} night={night} pos={[-14, 0, -2]} />
    </group>
  );
  const big = level === 4;
  const gate: [number, number] = big ? [6, -2.4] : [8, -2.6];
  return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={47.6} d={27.6} color={big ? "#5cb34f" : "#74c95a"} />
        <Runway len={level === 2 ? 40 : 46} w={level === 2 ? 6 : 7.5} z={runwayZ + 3} night={night} />
        {/* Apron and taxiway. */}
        <Block size={[level === 2 ? 20 : 34, 0.06, 9]} pos={[level === 2 ? -6 : 0, 0.05, -1.4]} color="#6a7079" r={0.02} rough={0.9} />
        <Block size={[3, 0.06, 6]} pos={[-6, 0.05, 3.6]} color="#6a7079" r={0.02} rough={0.9} />
        {Array.from({ length: 6 }, (_, i) => <Block key={i} size={[0.2, 0.01, 1.4]} pos={[-6, 0.09, 1.6 + i * 1.4]} color={SUN} r={0.004} />)}
        <group position={[level === 2 ? -6 : 0, 0.08, -9.2]}>
          {level === 2 ? <Terminal w={12} d={6} h={4.6} night={night} /> : level === 3 ? <Terminal w={24} d={7} h={6} night={night} /> : <Terminal w={34} d={8} h={7} night={night} wave />}
          <DeparturesBoard pos={[level === 2 ? 0 : -4, 3.2, (level === 4 ? 4 : level === 3 ? 3.5 : 3) + 0.1]} night={night} />
        </group>
        <group position={[level === 2 ? 10 : 20.4, 0, -10.4]}><ControlTower h={level === 2 ? 9 : level === 3 ? 13 : 17} night={night} radar={level >= 3} /></group>
        {level >= 3 ? <JetBridge from={[gate[0], 3.4, -5.2]} to={[gate[0], 3.4, gate[1] - 1.0]} /> : null}
        {big ? <group>
          {/* A car park drop-off and palms along the front of the terminal. */}
          {[-20, -14, 14].map((x) => <Tree key={x} pos={[x, 0.08, -4.4]} s={1.2} />)}
          {[-22.4, 22.4].map((x) => <Floodlight key={x} pos={[x, 0, -3]} h={10} aim={x > 0 ? -Math.PI / 2 : Math.PI / 2} night={night} />)}
        </group> : null}
      </Baked>
      {level === 2 ? <group position={[4, 0, -1.6]} rotation={[0, -Math.PI / 2, 0]}><Rigid><PropPlane colour={PLAY.blue} /></Rigid></group> : null}
      {level === 2 ? <Live><PropHop stripZ={runwayZ + 3} /></Live> : null}
      {level >= 3 ? <Live><JetTrip night={night} runwayZ={runwayZ + 3} gate={gate} /></Live> : null}
      {level >= 3 ? <group position={[-14, 0, -1.6]} rotation={[0, Math.PI / 2, 0]}><Rigid><PropPlane colour={PLAY.purple} spinning={false} /></Rigid></group> : null}
      {big ? <Live><ApproachStrobe x0={-23.6} x1={-17} z={runwayZ + 3} night={night} /></Live> : null}
      <Windsock pos={[20, 0, runwayZ + 8]} />
      <GroundGlow r={big ? 20 : 12} color={big ? NEON_CYAN : WARM} night={night} pos={[0, 0, -6]} />
    </group>
  );
}

/* ════════════════ Construction Site (8 × 7 squares: 16 × 14 m) ════════════════ */
/** A yellow excavator that digs: the arm curls in, lifts and swings to dump; faster while the explorer watches. */
function Excavator({ pos, rot = 0 }: { pos: V3; rot?: number }) {
  const { group, state } = useExplorer(8);
  const cab = useRef<Group>(null), boom = useRef<Group>(null), stick = useRef<Group>(null), bucket = useRef<Group>(null);
  const t = useRef(0);
  const awake = useAwake();
  useFrame((_, delta) => { if (!awake.current) return;
    t.current += delta * (state.current.near ? 1.6 : 0.7);
    const k = t.current % 4;
    const dig = Math.sin((k / 4) * Math.PI * 2);
    if (cab.current) cab.current.rotation.y = k > 2 ? Math.sin(((k - 2) / 2) * Math.PI) * 1.3 : 0;
    if (boom.current) boom.current.rotation.x = -0.5 + dig * 0.25;
    if (stick.current) stick.current.rotation.x = 1.0 + dig * 0.45;
    if (bucket.current) bucket.current.rotation.x = 0.6 - dig * 0.7;
  });
  return (
    <group ref={group} position={pos} rotation={[0, rot, 0]}>
      {[-1, 1].map((s) => <Block key={s} size={[0.7, 0.7, 3.2]} pos={[s * 1.0, 0.35, 0]} color="#2b313b" r={0.3} />)}
      <Live><group ref={cab} position={[0, 0.8, 0]}>
        <Block size={[2.4, 0.9, 2.6]} pos={[0, 0.45, -0.2]} color={SAFETY} r={0.12} />
        <Block size={[1.1, 1.3, 1.2]} pos={[-0.55, 1.5, 0.3]} color={SAFETY} r={0.12} />
        <Block size={[1.0, 1.0, 0.05]} pos={[-0.55, 1.55, 0.92]} color="#1d2733" r={0.04} />
        <Block size={[1.6, 0.7, 0.6]} pos={[0.3, 0.8, -1.4]} color="#2b313b" r={0.1} />
        <group ref={boom} position={[0.45, 1.0, 0.8]}>
          <Block size={[0.4, 0.45, 3.2]} pos={[0, 0, 1.6]} color={SAFETY} r={0.1} />
          <group ref={stick} position={[0, 0, 3.1]}>
            <Block size={[0.32, 0.36, 2.2]} pos={[0, 0, 1.1]} color={SAFETY} r={0.08} />
            <group ref={bucket} position={[0, 0, 2.2]}><Block size={[0.9, 0.55, 0.6]} pos={[0, -0.2, 0.2]} color="#3a3f4a" r={0.08} />{[-0.3, 0, 0.3].map((x) => <Block key={x} size={[0.1, 0.18, 0.12]} pos={[x, -0.52, 0.45]} color="#c9ced6" r={0.02} />)}</group>
          </group>
        </group>
      </group></Live>
    </group>
  );
}
/** A concrete mixer truck with its drum turning. */
function MixerTruck({ pos, rot = 0 }: { pos: V3; rot?: number }) {
  return (
    <group position={pos} rotation={[0, rot, 0]}>
      <Block size={[2.2, 0.5, 6.4]} pos={[0, 0.9, 0]} color="#2b313b" r={0.08} />
      <Block size={[2.2, 1.7, 1.6]} pos={[0, 1.85, 2.4]} color="#eef1f6" r={0.2} />
      <Block size={[2.0, 0.6, 0.06]} pos={[0, 2.3, 3.21]} color="#1d2733" r={0.04} />
      <group position={[0, 2.3, -0.8]} rotation={[0.25, 0, 0]}><Live><Spin speed={1.6} axis="z"><mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.9, 1.25, 3.6, 18]} /><Mat color={SAFETY} /></mesh>{[0, 1, 2].map((i) => <mesh key={i} rotation={[Math.PI / 2, 0, (i * Math.PI * 2) / 3]} position={[0, 0, 0]}><torusGeometry args={[1.12, 0.06, 6, 20, Math.PI / 2]} /><Mat color="#e5484d" /></mesh>)}</Spin></Live></group>
      {[2.4, -1.0, -2.4].flatMap((z) => [-1, 1].map((s) => <Wheel key={`${z}${s}`} pos={[s * 1.05, 0.5, z]} r={0.5} />))}
    </group>
  );
}
/** A tower crane: the jib swings round and the hook lifts a steel beam up to the top floor. */
function TowerCrane({ h, jib = 16, night }: { h: number; jib?: number; night: boolean }) {
  const { group, state } = useExplorer(12);
  const slew = useRef<Group>(null), trolley = useRef<Group>(null), hook = useRef<Group>(null), cable = useRef<Mesh>(null);
  const t = useRef(0);
  const awake = useAwake();
  useFrame((_, delta) => { if (!awake.current) return;
    t.current += delta * (state.current.near ? 1.5 : 0.6);
    const k = t.current % 12;
    const swing = k < 6 ? Math.sin((k / 6) * Math.PI) : 0;
    const lift = k < 6 ? Math.min(1, k / 3) : Math.max(0, 1 - (k - 6) / 4);
    if (slew.current) slew.current.rotation.y = -0.4 + swing * 1.6;
    const tx = jib * 0.45 + swing * jib * 0.3;
    if (trolley.current) trolley.current.position.x = tx;
    const drop = 3 + (1 - lift) * (h - 6);
    if (hook.current) hook.current.position.y = -drop;
    if (cable.current) { cable.current.scale.y = drop; cable.current.position.y = -drop / 2; }
  });
  const sections = Math.round(h / 2);
  return (
    <group ref={group}>
      <Block size={[2.4, 0.8, 2.4]} pos={[0, 0.4, 0]} color={CONCRETE} r={0.05} />
      {/* The mast: four legs with cross bracing every two metres. */}
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Block key={`${x}${z}`} size={[0.14, h, 0.14]} pos={[x * 0.6, h / 2 + 0.8, z * 0.6]} color={SAFETY} r={0.03} />))}
      {Array.from({ length: sections }, (_, i) => <group key={i} position={[0, 0.8 + i * 2 + 1, 0]}>{[0, 1, 2, 3].map((f) => <group key={f} rotation={[0, (f * Math.PI) / 2, 0]}><Block size={[1.7, 0.07, 0.07]} pos={[0, 0, 0.6]} rot={[0, 0, f % 2 ? 0.86 : -0.86]} color={SAFETY} r={0.02} /></group>)}</group>)}
      <Live><group ref={slew} position={[0, h + 0.8, 0]}><Rigid>
        <Block size={[1.8, 1.6, 1.8]} pos={[0.8, 0.6, 0.9]} color="#eef1f6" r={0.12} />
        <Glow size={[1.2, 0.8, 0.05]} pos={[0.8, 0.8, 1.82]} color={night ? WARM : "#bfe4ff"} night={night} />
        <Block size={[jib, 0.7, 0.9]} pos={[jib / 2, 1.8, 0]} color={SAFETY} r={0.06} />
        <Block size={[6, 0.6, 0.9]} pos={[-3, 1.8, 0]} color={SAFETY} r={0.06} />
        <Block size={[2.0, 1.6, 1.4]} pos={[-5.0, 1.2, 0]} color={CONCRETE} r={0.06} />
        <mesh position={[0, 3.6, 0]}><coneGeometry args={[0.6, 3.0, 4]} /><Mat color={SAFETY} /></mesh>
        <Rod from={[0, 5.0, 0]} to={[jib * 0.9, 2.15, 0]} r={0.035} color={STEEL} />
        <Rod from={[0, 5.0, 0]} to={[-5.6, 2.1, 0]} r={0.035} color={STEEL} />
        <Ball pos={[0, 5.2, 0]} r={0.16} color="#ff3b4e" glow={night ? 4 : 1} />
        <Ball pos={[jib, 2.3, 0]} r={0.14} color="#ff3b4e" glow={night ? 4 : 1} />
        <Live><group ref={trolley} position={[jib * 0.5, 1.35, 0]}>
          <Block size={[0.9, 0.3, 1.0]} pos={[0, 0, 0]} color="#2b313b" r={0.05} />
          <mesh ref={cable}><cylinderGeometry args={[0.03, 0.03, 1, 6]} /><Mat color="#1d1f22" /></mesh>
          <group ref={hook}>
            <Block size={[0.4, 0.5, 0.3]} pos={[0, 0, 0]} color={SAFETY} r={0.05} />
            {/* The load: a steel beam on two slings. */}
            <Rod from={[-0.1, -0.2, 0]} to={[-1.8, -1.3, 0]} r={0.025} color="#1d1f22" />
            <Rod from={[0.1, -0.2, 0]} to={[1.8, -1.3, 0]} r={0.025} color="#1d1f22" />
            <Block size={[4.6, 0.4, 0.3]} pos={[0, -1.45, 0]} color="#e5484d" r={0.04} />
          </group>
        </group></Live>
      </Rigid></group></Live>
    </group>
  );
}
function SiteFence({ w, d, gate = 4 }: { w: number; d: number; gate?: number }) {
  const panel = (len: number, pos: V3, rot: number, key: string) => (
    <group key={key} position={pos} rotation={[0, rot, 0]}>
      <mesh position={[0, 1.0, 0]}><planeGeometry args={[len, 1.8]} /><meshStandardMaterial color="#3a8f5c" transparent opacity={0.75} side={DoubleSide} /></mesh>
      {Array.from({ length: Math.max(2, Math.round(len / 2.4) + 1) }, (_, i) => <group key={i} position={[-len / 2 + (i * len) / Math.max(1, Math.round(len / 2.4)), 0, 0]}><Block size={[0.06, 2.0, 0.06]} pos={[0, 1.0, 0]} color={STEEL} r={0.02} /><Block size={[0.6, 0.18, 0.3]} pos={[0, 0.09, 0]} color={CONCRETE} r={0.04} /></group>)}
    </group>
  );
  const front = (w - gate) / 2;
  return <group>{[panel(w, [0, 0, -d / 2], 0, "b"), panel(d, [-w / 2, 0, 0], Math.PI / 2, "l"), panel(d, [w / 2, 0, 0], Math.PI / 2, "r"), panel(front, [-w / 2 + front / 2, 0, d / 2], 0, "fl"), panel(front, [w / 2 - front / 2, 0, d / 2], 0, "fr")]}</group>;
}
function Cone({ pos }: { pos: V3 }) {
  return <group position={pos}><mesh position={[0, 0.35, 0]}><coneGeometry args={[0.22, 0.7, 14]} /><Mat color={PLAY.orange} /></mesh><mesh position={[0, 0.4, 0]}><cylinderGeometry args={[0.13, 0.16, 0.12, 14]} /><Mat color="#ffffff" /></mesh><Block size={[0.5, 0.05, 0.5]} pos={[0, 0.03, 0]} color={PLAY.orange} r={0.02} /></group>;
}
/** A steel frame going up: columns, concrete floors, scaffolding on one face, glass on the lower floors. */
function SteelFrame({ w, d, floors, glassFloors = 0, night }: { w: number; d: number; floors: number; glassFloors?: number; night: boolean }) {
  const fh = 3.2, cols = Math.round(w / 3) + 1, rows = Math.round(d / 3) + 1;
  return (
    <group>
      {Array.from({ length: floors }, (_, f) => <Block key={f} size={[w + 0.3, 0.3, d + 0.3]} pos={[0, (f + 1) * fh, 0]} color={CONCRETE} r={0.03} />)}
      {Array.from({ length: cols }, (_, i) => Array.from({ length: rows }, (_, j) => <Block key={`${i}${j}`} size={[0.3, floors * fh, 0.3]} pos={[-w / 2 + (i * w) / (cols - 1), (floors * fh) / 2, -d / 2 + (j * d) / (rows - 1)]} color="#e5484d" r={0.03} />))}
      {Array.from({ length: glassFloors }, (_, f) => <Glow key={f} size={[w - 0.2, fh - 0.4, d - 0.2]} pos={[0, f * fh + fh / 2 + 0.15, 0]} color={night ? WARM : "#a9d8f5"} night={night} />)}
      {/* Scaffolding up the front with timber planks. */}
      <group position={[0, 0, d / 2 + 0.9]}>
        {Array.from({ length: cols }, (_, i) => <Block key={i} size={[0.08, floors * fh + 1, 0.08]} pos={[-w / 2 + (i * w) / (cols - 1), (floors * fh + 1) / 2, 0]} color={STEEL} r={0.02} />)}
        {Array.from({ length: floors }, (_, f) => f >= glassFloors ? <group key={f}><Block size={[w, 0.08, 0.9]} pos={[0, (f + 1) * fh, -0.2]} color={TIMBER} r={0.02} /><Block size={[w, 0.06, 0.06]} pos={[0, (f + 1) * fh + 1.0, 0.2]} color={SAFETY} r={0.02} /></group> : null)}
      </group>
    </group>
  );
}
function ConstructionSite({ level, night }: CatalogueProps) {
  const w = 15.6, d = 13.6;
  return (
    <group>
      <Baked level={level} night={night}>
        <Block size={[w, 0.08, d]} pos={[0, 0.04, 0]} color="#b98a5e" r={0.02} rough={1} />
        <SiteFence w={w} d={d} gate={level === 1 ? 4 : 5} />
        {/* Dirt piles and cones. */}
        <mesh position={[-5.0, 0, 3.8]} castShadow><coneGeometry args={[2.0, 1.8, 12]} /><Mat color="#a8714a" rough={1} /></mesh>
        {[[-2.6, 6.1], [2.6, 6.1], [-6.6, -5.6]].map(([x, z], i) => <Cone key={i} pos={[x, 0.08, z]} />)}
        {level === 1 ? <group>
          {/* A dug pit. */}
          <Block size={[5, 0.06, 4]} pos={[1.6, 0.06, -1.4]} color="#7a5232" r={0.02} />
          <group position={[5.6, 0.08, -4.6]}><Block size={[1.4, 0.9, 1.0]} pos={[0, 0.45, 0]} color="#3a8f5c" r={0.06} /></group>
        </group> : null}
        {level >= 2 ? <group>
          {/* The portable site office. */}
          <group position={[-5.0, 0.08, -4.4]}>
            <Block3 w={4.6} h={2.6} d={2.6} color="#eef1f6" plinth="#8a96a3" />
            <Windows x0={-1.4} x1={0.6} y={1.7} z={1.32} n={2} w={0.8} h={0.7} night={night} />
            <Door x={1.6} z={1.32} w={0.8} h={2.0} color="#3a8f5c" night={night} />
            {level >= 3 ? <group position={[0, 2.9, 0]}><Block3 w={4.6} h={2.4} d={2.6} color="#eef1f6" plinth="#8a96a3" /><Windows x0={-1.6} x1={1.6} y={1.5} z={1.32} n={3} w={0.8} h={0.7} night={night} /></group> : null}
          </group>
        </group> : null}
        {level === 2 ? <group position={[2.0, 0.08, -2.0]}>
          {/* Foundations: a concrete slab with steel bars poking up. */}
          <Block size={[8, 0.5, 6]} pos={[0, 0.25, 0]} color={CONCRETE} r={0.04} />
          {Array.from({ length: 12 }, (_, i) => <Block key={i} size={[0.08, 1.6, 0.08]} pos={[-3.6 + (i % 4) * 2.4, 1.2, -2.6 + Math.floor(i / 4) * 2.6]} color="#8a5a3c" r={0.02} />)}
        </group> : null}
        {level >= 3 ? <group position={[2.4, 0.08, -2.4]}><SteelFrame w={8} d={6} floors={level === 4 ? 7 : 3} glassFloors={level === 4 ? 3 : 0} night={night} /></group> : null}
        {level === 4 ? <group>
          <Floodlight pos={[-7.4, 0, 6.4]} h={8} aim={Math.PI * 0.8} night={night} />
          <Floodlight pos={[7.4, 0, 6.4]} h={8} aim={-Math.PI * 0.8} night={night} />
          {/* A goods hoist up the side of the building. */}
          <group position={[7.2, 0.08, -2.4]}><Block size={[0.5, 24, 0.5]} pos={[0, 12, 0]} color={SAFETY} r={0.05} /></group>
        </group> : null}
        <Excavator pos={level >= 3 ? [-4.6, 0.08, 1.6] : [-1.4, 0.08, 0.6]} rot={level >= 3 ? 0.5 : -0.4} />
        {level >= 2 ? <MixerTruck pos={[5.2, 0.08, 3.4]} rot={-Math.PI / 2} /> : null}
        {level >= 3 ? <group position={[-1.6, 0.08, -4.8]}><TowerCrane h={level === 4 ? 26 : 16} jib={level === 4 ? 18 : 13} night={night} /></group> : null}
      </Baked>
      {level === 4 ? <Live><group position={[7.2, 0.08, -2.4]}><Hoist /></group></Live> : null}
      <GroundGlow r={8} color={WARM} night={night} />
    </group>
  );
}
function Hoist() {
  const ref = useRef<Group>(null);
  const awake = useAwake();
  useFrame(({ clock }) => { if (!awake.current) return; if (ref.current) ref.current.position.y = 1 + (Math.sin(clock.elapsedTime * 0.4) * 0.5 + 0.5) * 20; });
  return <group ref={ref}><Block size={[1.2, 1.6, 1.2]} pos={[0.85, 0, 0]} color="#eef1f6" r={0.06} /><Block size={[0.05, 1.0, 0.8]} pos={[1.46, 0, 0]} color={SAFETY} r={0.02} /></group>;
}

/* ════════════════ Wildlife Park (10 × 8 squares: 20 × 16 m) ════════════════ */
/** Animal sizes: the hub's own models at the hub's sizes (a kangaroo about 2.4 m). */
const ANIMAL_SCALE = { kangaroo: 1.45, emu: 1.3, wombat: 1.4, rabbit: 0.75, duck: 1.2, platypus: 1.3, cockatoo: 1.1, kookaburra: 1.1, blue_heeler: 1 } as const;
function Critter({ variant, pos, rot = 0, native = true }: { variant: keyof typeof ANIMAL_SCALE; pos: V3; rot?: number; native?: boolean }) {
  return <group position={pos} rotation={[0, rot, 0]} scale={ANIMAL_SCALE[variant]}>{native ? <NativeAnimal variant={variant} /> : <Animal variant={variant} />}</group>;
}
/**
 * Kangaroos hop about their paddock; when the explorer comes to the fence they bound over to say
 * hello (never past the fence), then wander off again.
 */
function HoppingRoos({ area, count = 3, centre = [0, 0] }: { area: [number, number]; count?: number; centre?: [number, number] }) {
  const { group, state } = useExplorer(9);
  const roos = useRef<Group>(null);
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({ phase: i * 2.1, speed: 0.25 + i * 0.07 })), [count]);
  const awake = useAwake();
  useFrame(({ clock }, delta) => { if (!awake.current) return;
    const s = state.current, t = clock.elapsedTime;
    roos.current?.children.forEach((roo, i) => {
      const seed = seeds[i];
      const home: [number, number] = [Math.sin(t * seed.speed + seed.phase) * area[0] * 0.35, Math.cos(t * seed.speed * 0.8 + seed.phase) * area[1] * 0.3];
      const near: [number, number] = [Math.max(-area[0] / 2 + 0.8, Math.min(area[0] / 2 - 0.8, s.x - centre[0] + (i - 1) * 1.2)), Math.max(-area[1] / 2 + 0.8, Math.min(area[1] / 2 - 0.8, s.z - centre[1]))];
      const target = s.near ? near : home;
      const dx = target[0] - roo.position.x, dz = target[1] - roo.position.z, dist = Math.hypot(dx, dz);
      const step = Math.min(dist, delta * (s.near ? 3.2 : 1.4));
      if (dist > 0.05) { roo.position.x += (dx / dist) * step; roo.position.z += (dz / dist) * step; roo.rotation.y = Math.atan2(dx, dz); }
      // A hop while moving, a little bob at rest.
      roo.position.y = dist > 0.2 ? Math.abs(Math.sin(t * 6 + i)) * 0.5 : Math.abs(Math.sin(t * 1.5 + i)) * 0.04;
    });
  });
  return <group ref={group} position={[centre[0], 0, centre[1]]}><group ref={roos}>{Array.from({ length: count }, (_, i) => <group key={i} position={[(i - 1) * 1.6, 0, 0]}><Rigid><group scale={ANIMAL_SCALE.kangaroo}><NativeAnimal variant="kangaroo" /></group></Rigid></group>)}</group></group>;
}
function GumTree({ pos, s = 1 }: { pos: V3; s?: number }) {
  return <group position={pos} scale={s}><mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.16, 0.26, 3.2, 10]} /><Mat color="#e8dfcf" /></mesh>{[[0, 3.6, 0, 1.3], [0.9, 3.1, 0.3, 0.9], [-0.8, 3.3, -0.2, 1.0]].map(([x, y, z, r], i) => <Ball key={i} pos={[x, y, z]} r={r} color={i % 2 ? "#7fa36b" : "#6c9a5e"} />)}</group>;
}
function HayBale({ pos, rot = 0 }: { pos: V3; rot?: number }) {
  return <group position={pos} rotation={[0, rot, 0]}><mesh position={[0, 0.5, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.5, 0.5, 0.9, 18]} /><Mat color="#e3c164" rough={1} /></mesh></group>;
}
function Aviary({ r, night, children }: { r: number; night: boolean; children: ReactNode }) {
  return (
    <group>
      {Array.from({ length: 6 }, (_, i) => <mesh key={i} rotation={[0, (i * Math.PI) / 6, 0]}><torusGeometry args={[r, 0.06, 6, 32, Math.PI]} /><Mat color={SLATE} metal={0.4} /></mesh>)}
      <mesh><sphereGeometry args={[r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#dff2ff" transparent opacity={0.16} side={DoubleSide} depthWrite={false} emissive={night ? "#9fe0ff" : "#000000"} emissiveIntensity={night ? 0.2 : 0} /></mesh>
      {children}
    </group>
  );
}
function WildlifePark({ level, night }: CatalogueProps) {
  if (level === 1) return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={12} d={9} color="#7fcf62" />
        <RailFence w={11} d={8} gate={2} colour={TIMBER} h={0.9} />
        <HayBale pos={[-3.6, 0.06, -2.4]} /><HayBale pos={[-2.6, 0.06, -2.9]} rot={0.6} />
        <group position={[3.2, 0.06, -2.6]}><Block size={[1.6, 0.4, 0.6]} pos={[0, 0.3, 0]} color={TIMBER_DARK} r={0.04} /><WaterSheet size={[1.4, 0.4]} pos={[0, 0.52, 0]} night={night} /></group>
        {/* A hutch for the rabbits. */}
        <group position={[-3.4, 0.06, 1.8]}><Block size={[1.8, 0.9, 1.0]} pos={[0, 0.75, 0]} color="#e9d9b5" r={0.05} />{[-1, 1].map((s) => <Block key={s} size={[2.0, 0.08, 0.7]} pos={[0, 1.38, s * 0.28]} rot={[s * 0.5, 0, 0]} color={PLAY.red} r={0.03} />)}{[-1, 1].flatMap((x) => [-1, 1].map((z) => <Block key={`${x}${z}`} size={[0.08, 0.3, 0.08]} pos={[x * 0.8, 0.15, z * 0.4]} color={TIMBER_DARK} r={0.02} />))}</group>
        <Critter variant="rabbit" pos={[-1.6, 0.06, 0.6]} rot={0.8} native={false} />
        <Critter variant="rabbit" pos={[0.4, 0.06, 1.8]} rot={-0.6} native={false} />
        <Critter variant="duck" pos={[2.6, 0.06, -1.4]} rot={2.4} native={false} />
        <Critter variant="duck" pos={[1.6, 0.06, 0.2]} rot={-2.2} native={false} />
        <GumTree pos={[4.2, 0.06, 2.4]} s={0.9} />
      </Baked>
      <GroundGlow r={5} color={WARM} night={night} />
    </group>
  );
  const big = level >= 3, park = level === 4;
  return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={19.6} d={15.6} color="#86c766" />
        {/* The roo paddock: dry grass inside a post-and-rail fence. */}
        <group position={[big ? -3.6 : 0, 0, -0.6]}>
          <Lawn w={big ? 11 : 15} d={big ? 9 : 11} color="#c8c472" pos={[0, 0.04, 0]} />
          <RailFence w={big ? 11 : 15} d={big ? 9 : 11} gate={1.6} colour={TIMBER} h={1.1} />
          <GumTree pos={[big ? -3.6 : -5, 0.1, -2.8]} s={1.3} /><GumTree pos={[big ? 3.2 : 5, 0.1, -3.4]} s={1.1} />
          <HayBale pos={[big ? 2.6 : 4.4, 0.1, 2.2]} />
          <Critter variant="emu" pos={[big ? -2.6 : -4.4, 0.1, 1.6]} rot={0.6} />
        </group>
        {big ? <group>
          {/* Platypus pond with a boardwalk, a wombat burrow and the koala's gum. */}
          <group position={[6.0, 0, 3.0]}><mesh position={[0, 0.05, 0]} scale={[1, 1, 0.7]}><cylinderGeometry args={[2.8, 2.8, 0.1, 32]} /><Mat color="#7a6a4a" /></mesh><WaterSheet size={[5.2, 5.2]} pos={[0, 0.12, 0]} round night={night} /><Critter variant="platypus" pos={[0.4, 0.12, 0.2]} rot={1.2} native={false} /><Critter variant="duck" pos={[-1.0, 0.12, -0.6]} rot={-0.8} native={false} /></group>
          <Block size={[1.4, 0.2, 7.4]} pos={[3.1, 0.3, 3.2]} color={TIMBER} r={0.03} />
          <group position={park ? [2.6, 0, -6.4] : [6.4, 0, -4.0]}><mesh position={[0, 0, 0]} scale={[1.6, 0.8, 1.2]}><sphereGeometry args={[1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><Mat color="#8a6a48" rough={1} /></mesh><mesh position={[0, 0.3, 1.1]} rotation={[0.3, 0, 0]}><circleGeometry args={[0.4, 18]} /><Mat color="#2b2218" /></mesh><Critter variant="wombat" pos={[-0.6, 0, 1.6]} rot={0.3} /></group>
          <group position={[-8.0, 0, 5.6]} scale={1.5}><WildlifeScenery assetKey="koala" /></group>
        </group> : null}
        {park ? <group>
          {/* The entrance: a timber arch with a green roof over the path. */}
          <group position={[3.0, 0, 7.2]}>{[-1, 1].map((s) => <Block key={s} size={[0.5, 3.6, 0.5]} pos={[s * 1.6, 1.8, 0]} color={TIMBER_DARK} r={0.08} />)}<Block size={[4.4, 0.5, 1.2]} pos={[0, 3.8, 0]} color={TIMBER} r={0.08} />{[-1, 1].map((s) => <Block key={`r${s}`} size={[4.8, 0.12, 0.9]} pos={[0, 4.3, s * 0.35]} rot={[s * 0.5, 0, 0]} color="#3f7a46" r={0.03} />)}<Block size={[1.6, 0.6, 0.1]} pos={[0, 3.8, 0.62]} color="#e8dfcf" r={0.04} /><Ball pos={[0, 3.8, 0.68]} r={0.18} color="#b5793f" /></group>
          {/* A nocturnal house that glows after dark. */}
          <group position={[-7.4, 0.06, -5.6]}><Block3 w={4} h={2.6} d={3} color="#3f4a5a" /><Glow size={[2.4, 0.6, 0.04]} pos={[0, 1.8, 1.52]} color={night ? "#7a6bff" : "#2b2f45"} night={night} /><mesh position={[0, 3.0, 0]}><sphereGeometry args={[1.6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><Mat color="#2b3340" /></mesh></group>
        </group> : null}
      </Baked>
      <Live><HoppingRoos area={big ? [10, 8] : [14, 10]} count={park ? 4 : 3} centre={[big ? -3.6 : 0, -0.6]} /></Live>
      {park ? <group position={[6.8, 0, -3.8]}><Rigid><Aviary r={2.7} night={night}><group position={[0, 0, 0]}><GumTree pos={[0, 0, 0]} s={0.8} /><Live><Spin speed={0.5}><Rigid><group position={[1.6, 2.2, 0]}><Critter variant="cockatoo" pos={[0, 0, 0]} /></group><group position={[-1.4, 1.6, 0.6]} rotation={[0, Math.PI, 0]}><Critter variant="kookaburra" pos={[0, 0, 0]} /></group></Rigid></Spin></Live></group></Aviary></Rigid></group> : null}
      {park ? <Rigid><StringLights from={[-9.6, 3.2, 7.6]} to={[9.6, 3.2, 7.6]} night={night} n={20} sag={0.6} colors={[WARM]} /></Rigid> : null}
      <GroundGlow r={big ? 9 : 7} color={WARM} night={night} />
    </group>
  );
}

/* ════════════════ Farm (10 × 8 squares: 20 × 16 m) ════════════════ */
function RaisedBed({ pos, w = 3, d = 1.2, crop }: { pos: V3; w?: number; d?: number; crop: "carrot" | "lettuce" | "pumpkin" | "corn" | "strawberry" }) {
  const n = Math.round(w / 0.5);
  return (
    <group position={pos}>
      <Block size={[w, 0.4, d]} pos={[0, 0.2, 0]} color={TIMBER} r={0.04} />
      <Block size={[w - 0.2, 0.05, d - 0.2]} pos={[0, 0.41, 0]} color="#5a3d26" r={0.01} />
      {Array.from({ length: n }, (_, i) => [-1, 1].map((s) => <Crop key={`${i}${s}`} type={crop} pos={[-w / 2 + 0.25 + i * 0.5, 0.42, s * d * 0.22]} />))}
    </group>
  );
}
function Crop({ type, pos }: { type: "carrot" | "lettuce" | "pumpkin" | "corn" | "strawberry"; pos: V3 }) {
  if (type === "carrot") return <group position={pos}><mesh position={[0, 0.02, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.07, 0.18, 8]} /><Mat color="#ff8a2a" /></mesh>{[-0.04, 0.04].map((x) => <Block key={x} size={[0.03, 0.25, 0.03]} pos={[x, 0.2, 0]} rot={[0, 0, x * 6]} color="#3fa34d" r={0.01} />)}</group>;
  if (type === "lettuce") return <Bead pos={[pos[0], pos[1] + 0.12, pos[2]]} r={0.16} scale={[1, 0.75, 1]} color="#7ed35a" />;
  if (type === "pumpkin") return <Bead pos={[pos[0], pos[1] + 0.15, pos[2]]} r={0.2} scale={[1, 0.7, 1]} color="#ff9a2a" />;
  if (type === "strawberry") return <group position={pos}><Bead pos={[0, 0.08, 0]} r={0.12} scale={[1, 0.6, 1]} color="#3fa34d" /><Bead pos={[0.06, 0.12, 0.06]} r={0.05} color="#e5484d" /></group>;
  return <group position={pos}><Block size={[0.05, 1.4, 0.05]} pos={[0, 0.7, 0]} color="#6aa84f" r={0.02} /><Bead pos={[0.05, 0.9, 0]} r={0.07} scale={[1, 2, 1]} color="#ffd54a" /><Block size={[0.3, 0.03, 0.08]} pos={[0.1, 1.1, 0]} rot={[0, 0, 0.5]} color="#6aa84f" r={0.01} /></group>;
}
function Barn({ w, d, h, night, colour = "#c3352b" }: { w: number; d: number; h: number; night: boolean; colour?: string }) {
  const rise = d * 0.45, slope = Math.hypot(d / 2 + 0.3, rise), angle = Math.atan2(rise, d / 2 + 0.3);
  return (
    <group>
      <Block3 w={w} h={h} d={d} color={colour} plinth="#8a8f97" />
      {[-1, 1].map((s) => <Block key={s} size={[w + 0.5, 0.18, slope]} pos={[0, h + 0.2 + rise / 2, s * (d / 4 + 0.12)]} rot={[s * angle, 0, 0]} color="#eef1f6" r={0.04} />)}
      {[-1, 1].map((s) => <mesh key={`g${s}`} position={[s * (w / 2), h + 0.2 + rise / 2 - 0.02, 0]} rotation={[0, s * Math.PI / 2, 0]}><cylinderGeometry args={[0.01, 0.01, 0.01, 3]} /><Mat color={colour} /></mesh>)}
      {/* Big barn doors with the white cross. */}
      <group position={[0, 0.2, d / 2 + 0.03]}>
        <Block size={[w * 0.4, h * 0.75, 0.08]} pos={[0, h * 0.375, 0]} color="#9e2a22" r={0.03} />
        <Block size={[w * 0.4, 0.12, 0.1]} pos={[0, h * 0.375, 0.03]} rot={[0, 0, Math.atan2(h * 0.75, w * 0.4)]} color="#ffffff" r={0.02} />
        <Block size={[w * 0.4, 0.12, 0.1]} pos={[0, h * 0.375, 0.03]} rot={[0, 0, -Math.atan2(h * 0.75, w * 0.4)]} color="#ffffff" r={0.02} />
        <Block size={[w * 0.42, h * 0.77, 0.06]} pos={[0, h * 0.375, -0.01]} color="#ffffff" r={0.03} />
      </group>
      <Glow size={[0.9, 0.7, 0.05]} pos={[0, h + 0.6, d / 2 + 0.05]} color={night ? WARM : "#3a2a18"} night={night} />
    </group>
  );
}
/** A classic outback windpump: a lattice tower and a fan of blades that spins, faster in a gust. */
function Windpump({ pos, h = 8, night }: { pos: V3; h?: number; night: boolean }) {
  void night;
  return (
    <group position={pos}>
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Rod key={`${x}${z}`} from={[x * 1.0, 0, z * 1.0]} to={[x * 0.2, h, z * 0.2]} r={0.06} color={STEEL} />))}
      {Array.from({ length: 4 }, (_, i) => { const y = (i + 1) * (h / 5), half = 1.0 - (0.8 * y) / h; return <group key={i}>{[0, 1, 2, 3].map((f) => <group key={f} rotation={[0, (f * Math.PI) / 2, 0]}><Block size={[half * 2, 0.05, 0.05]} pos={[0, y, half]} color={STEEL} r={0.01} /></group>)}</group>; })}
      <group position={[0, h + 0.3, 0]}>
        <Block size={[0.4, 0.4, 0.9]} pos={[0, 0, 0]} color="#2b313b" r={0.05} />
        <Block size={[0.06, 1.2, 1.8]} pos={[0, 0.2, -1.4]} color="#eef1f6" r={0.03} />
        <group position={[0, 0, 0.6]}><Live><Spin speed={2.4} axis="z">{Array.from({ length: 14 }, (_, i) => <group key={i} rotation={[0, 0, (i / 14) * Math.PI * 2]}><Block size={[0.32, 1.7, 0.03]} pos={[0, 1.15, 0]} rot={[0.35, 0, 0]} color="#eef1f6" r={0.02} /></group>)}</Spin></Live></group>
      </group>
    </group>
  );
}
/** The tractor drives up and down the rows; when the explorer comes close it heads over and gives a toot (a hop). */
function Tractor({ pos, lane, colour = "#2f8f4a", trailer = false }: { pos: V3; lane: number; colour?: string; trailer?: boolean }) {
  const { group, state } = useExplorer(8);
  const ref = useRef<Group>(null);
  const x = useRef(0), dir = useRef(1);
  const awake = useAwake();
  useFrame(({ clock }, delta) => { if (!awake.current) return;
    const g = ref.current;
    if (!g) return;
    const s = state.current;
    const target = s.near ? Math.max(-lane / 2, Math.min(lane / 2, s.x)) : dir.current * lane / 2;
    const dx = target - x.current;
    if (!s.near && Math.abs(dx) < 0.2) dir.current *= -1;
    x.current += Math.sign(dx) * Math.min(Math.abs(dx), delta * 2.2);
    g.position.x = x.current;
    g.rotation.y = dx >= 0 ? Math.PI / 2 : -Math.PI / 2;
    g.position.y = s.near && Math.abs(dx) < 0.3 ? Math.abs(Math.sin(clock.elapsedTime * 7)) * 0.12 : 0;
  });
  return (
    <group ref={group} position={pos}>
      <group ref={ref}><Rigid>
        <Block size={[1.4, 0.9, 2.4]} pos={[0, 1.0, 0.2]} color={colour} r={0.12} />
        <Block size={[1.3, 1.1, 1.2]} pos={[0, 1.9, -0.4]} color={colour} r={0.1} />
        <Block size={[1.2, 0.8, 1.1]} pos={[0, 2.0, -0.4]} color="#bfe4ff" r={0.08} />
        <Block size={[1.5, 0.1, 1.4]} pos={[0, 2.55, -0.4]} color="#eef1f6" r={0.04} />
        <Post pos={[0.45, 0.8]} h={0.8} r={0.06} color="#2b313b" top={1.4} />
        {[-1, 1].map((s) => <mesh key={s} position={[s * 0.85, 0.75, -0.6]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.75, 0.75, 0.45, 18]} /><Mat color="#1d1f22" /></mesh>)}
        {[-1, 1].map((s) => <mesh key={`f${s}`} position={[s * 0.75, 0.45, 1.1]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.45, 0.45, 0.35, 16]} /><Mat color="#1d1f22" /></mesh>)}
        {[-1, 1].map((s) => <mesh key={`h${s}`} position={[s * 0.85, 0.75, -0.6]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.35, 0.35, 0.47, 12]} /><Mat color={SUN} /></mesh>)}
        {trailer ? <group position={[0, 0, -2.6]}>
          <Block size={[1.6, 0.6, 2.0]} pos={[0, 0.9, 0]} color="#8f5a2e" r={0.06} />
          {[-1, 1].map((s) => <mesh key={s} position={[s * 0.85, 0.45, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.4, 0.4, 0.3, 14]} /><Mat color="#1d1f22" /></mesh>)}
          {Array.from({ length: 6 }, (_, i) => <Ball key={i} pos={[-0.4 + (i % 3) * 0.4, 1.35, -0.4 + Math.floor(i / 3) * 0.7]} r={0.24} scale={[1, 0.7, 1]} color="#ff9a2a" />)}
        </group> : null}
      </Rigid></group>
    </group>
  );
}
function Greenhouse({ w, d, h, night }: { w: number; d: number; h: number; night: boolean }) {
  return (
    <group>
      <mesh position={[0, h / 2, 0]}><boxGeometry args={[w, h, d]} /><meshStandardMaterial color="#e6fbff" transparent opacity={0.25} depthWrite={false} emissive={night ? "#ffe2a6" : "#000000"} emissiveIntensity={night ? 0.6 : 0} /></mesh>
      <mesh position={[0, h, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[d / 2, d / 2, w, 20, 1, false, -Math.PI / 2, Math.PI]} /><meshStandardMaterial color="#e6fbff" transparent opacity={0.25} side={DoubleSide} depthWrite={false} /></mesh>
      {Array.from({ length: Math.round(w / 1.2) + 1 }, (_, i) => <group key={i} position={[-w / 2 + (i * w) / Math.round(w / 1.2), 0, 0]}>{[-1, 1].map((s) => <Block key={s} size={[0.06, h, 0.06]} pos={[0, h / 2, s * d / 2]} color="#eef1f6" r={0.02} />)}<mesh position={[0, h, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[d / 2, 0.035, 6, 20, Math.PI]} /><Mat color="#eef1f6" /></mesh></group>)}
      {[-1, 1].map((s) => <RaisedBed key={s} pos={[0, 0, s * d * 0.25]} w={w - 0.8} d={0.8} crop={s > 0 ? "strawberry" : "lettuce"} />)}
      {night ? <GroundGlow r={w * 0.7} color={WARM} night={night} /> : null}
    </group>
  );
}
/** Crops that "grow": a bounce as the explorer arrives. */
function Popping({ children }: { children: ReactNode }) {
  const { group, state } = useExplorer(7);
  const inner = useRef<Group>(null), grow = useRef(0);
  const awake = useAwake();
  useFrame((_, delta) => { if (!awake.current) return;
    if (state.current.entered) grow.current = 1;
    grow.current = Math.max(0, grow.current - delta * 1.2);
    if (inner.current) inner.current.scale.set(1, 1 + Math.sin(grow.current * Math.PI * 3) * 0.25 * grow.current, 1);
  });
  return <group ref={group}><group ref={inner}>{children}</group></group>;
}
function Farm({ level, night }: CatalogueProps) {
  if (level === 1) return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={12} d={9} color="#7fcf62" />
        <RaisedBed pos={[-2.0, 0.06, -2.0]} crop="lettuce" />
        <RaisedBed pos={[2.0, 0.06, -2.0]} crop="carrot" />
        {/* Garden shed and a wheelbarrow. */}
        <group position={[-4.2, 0.06, 2.4]}><Block3 w={2} h={2} d={1.6} color="#8fbf7a" plinth="#8a8f97" />{[-1, 1].map((s) => <Block key={s} size={[2.3, 0.08, 1.1]} pos={[0, 2.5, s * 0.42]} rot={[s * 0.45, 0, 0]} color={SLATE} r={0.02} />)}<Door z={0.82} w={0.7} h={1.6} color="#3a6b3f" night={night} /></group>
        <group position={[3.6, 0.06, 2.6]} rotation={[0, -0.5, 0]}><Block size={[0.9, 0.35, 1.1]} pos={[0, 0.55, 0]} color={PLAY.red} r={0.08} /><mesh position={[0, 0.25, 0.7]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.22, 0.22, 0.12, 14]} /><Mat color="#1d1f22" /></mesh>{[-1, 1].map((s) => <Block key={s} size={[0.06, 0.06, 1.2]} pos={[s * 0.35, 0.45, -0.6]} color={TIMBER_DARK} r={0.02} />)}</group>
      </Baked>
      <Live><Popping><RaisedBed pos={[0, 0.06, 0.4]} w={4} crop="pumpkin" /></Popping></Live>
      <GroundGlow r={5} color={WARM} night={night} />
    </group>
  );
  const big = level >= 3, harvest = level === 4;
  return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={19.6} d={15.6} color="#86c766" />
        <group position={[-5.2, 0.06, -4.2]}><Barn w={big ? 6.6 : 5} d={big ? 5.4 : 4.2} h={big ? 4.2 : 3.2} night={night} /></group>
        {big ? <group position={[-1.0, 0.06, -5.0]}>
          <mesh position={[0, 4, 0]} castShadow><cylinderGeometry args={[1.3, 1.3, 8, 20]} /><Mat color="#d9dee6" metal={0.4} rough={0.35} /></mesh>
          <mesh position={[0, 8.4, 0]}><sphereGeometry args={[1.3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><Mat color="#c3352b" /></mesh>
          {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[0, 1.2 + i * 1.3, 0]}><torusGeometry args={[1.32, 0.04, 6, 24]} /><Mat color="#a9b2bd" /></mesh>)}
        </group> : null}
        {/* Crop rows. */}
        <group position={[3.6, 0.06, big ? -3.6 : -2.6]}>
          {(big ? ["corn", "corn", "pumpkin", "lettuce", "carrot"] as const : ["lettuce", "carrot", "pumpkin"] as const).map((crop, i) => <group key={i} position={[0, 0, i * 1.6]}><Block size={[8, 0.12, 1.0]} pos={[0, 0.06, 0]} color="#6b4a30" r={0.04} />{Array.from({ length: 14 }, (_, j) => <Crop key={j} type={crop} pos={[-3.7 + j * 0.57, 0.1, 0]} />)}</group>)}
        </group>
        {/* A duck pond with the ducks. */}
        <group position={[-5.6, 0, 3.6]}><mesh position={[0, 0.05, 0]} scale={[1, 1, 0.7]}><cylinderGeometry args={[2.4, 2.4, 0.1, 28]} /><Mat color="#7a6a4a" /></mesh><WaterSheet size={[4.4, 4.4]} pos={[0, 0.12, 0]} round night={night} /><Critter variant="duck" pos={[0.4, 0.12, 0.2]} rot={1.2} native={false} /><Critter variant="duck" pos={[-0.8, 0.12, -0.4]} rot={-0.8} native={false} /></group>
        {/* The farm gate. */}
        <group position={[0, 0.06, 7.4]}>{[-1, 1].map((s) => <Block key={s} size={[0.3, 1.6, 0.3]} pos={[s * 2.0, 0.8, 0]} color={TIMBER_DARK} r={0.05} />)}{[0.5, 0.9, 1.3].map((y) => <Block key={y} size={[3.7, 0.1, 0.08]} pos={[0, y, 0]} color={STEEL} r={0.02} />)}</group>
        {harvest ? <group>
          <group position={[6.0, 0.06, 5.0]}><Greenhouse w={6} d={3.6} h={2.4} night={night} /></group>
          {/* Farm-gate stall with produce and an honesty box. */}
          <group position={[-1.6, 0.06, 5.6]}><Block size={[2.6, 0.9, 1.0]} pos={[0, 0.45, 0]} color={TIMBER} r={0.04} />{Array.from({ length: 6 }, (_, i) => <Ball key={i} pos={[-0.9 + i * 0.36, 1.05, 0]} r={0.16} scale={[1, 0.7, 1]} color={["#ff9a2a", "#e5484d", "#7ed35a"][i % 3]} />)}{[-1, 1].map((s) => <Post key={s} pos={[s * 1.2, -0.4]} h={2.0} r={0.05} color={TIMBER_DARK} />)}<Block size={[2.9, 0.1, 1.4]} pos={[0, 2.05, -0.1]} rot={[0.2, 0, 0]} color="#3f7a46" r={0.03} /></group>
          {[[-8.6, 0.6], [-8.0, -0.6], [-7.2, 0.4]].map(([x, z], i) => <HayBale key={i} pos={[x, 0.06 + (i === 2 ? 0.95 : 0), z]} rot={i * 0.3} />)}
        </group> : <group position={[5.6, 0.06, 4.6]}><HayBale pos={[0, 0, 0]} /><HayBale pos={[1.0, 0, 0.4]} rot={0.5} /></group>}
        {big ? <Windpump pos={[8.0, 0.06, -6.2]} h={harvest ? 9 : 7.5} night={night} /> : null}
      </Baked>
      <Tractor pos={[3.6, 0.06, big ? 4.6 : 2.4]} lane={big ? 7 : 5} trailer={harvest} colour={harvest ? "#c3352b" : "#2f8f4a"} />
      {harvest ? <Rigid><StringLights from={[-3.2, 2.3, 5.2]} to={[0, 2.3, 5.2]} night={night} n={10} sag={0.2} colors={[WARM]} /></Rigid> : null}
      {harvest ? <Extra><Puffs pos={[-5.2, 5.6, -4.2]} rise={1.2} size={0.2} color="#f4f4f4" /></Extra> : null}
      <GroundGlow r={big ? 9 : 7} color={WARM} night={night} />
    </group>
  );
}

export const CATALOGUE_CITY_NATURE_MODELS = { airport: Airport, construction_site: ConstructionSite, wildlife_park: WildlifePark, farm: Farm } as const;
export { Barn, Critter, Excavator, GumTree, Jet, MixerTruck, PropPlane, TowerCrane, Tractor, Windpump };
