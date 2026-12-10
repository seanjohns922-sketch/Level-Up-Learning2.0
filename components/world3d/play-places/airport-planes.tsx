"use client";
// Airport play (mockup): the planes the explorer flies, one per level. Chunky and bright: a little
// red propeller plane on the grass strip, a shiny blue sport plane, a twin-engine purple plane and a
// small teal jet. Nose to +z, wheels on y = 0. The explorer sits in the cockpit, head and shoulders out.
import { useFrame } from "@react-three/fiber";
import { useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { Ball, Block, Mat } from "@/components/world3d/premium-homes/HomeKit";
import type { V3 } from "@/components/world3d/premium-items/CatalogueKit";
import { PlayExplorer, type PlayLevel } from "./play-kit";

/** How each plane flies (metres per second) and where its parts are. */
export type PlaneSpec = {
  /** Lifts off at this speed. */
  takeOff: number;
  /** Cruising with GO let go: slow enough to land. */
  glide: number;
  /** Flat out with GO held. */
  top: number;
  /** Wingtips (left, right), for the lights and trails. */
  tips: [V3, V3];
  /** Chase camera distance and height. */
  camera: [number, number];
};

export const PLANE_SPECS: Record<PlayLevel, PlaneSpec> = {
  1: { takeOff: 12, glide: 13.5, top: 24, tips: [[4.6, 1.05, 0.2], [-4.6, 1.05, 0.2]], camera: [13, 4.6] },
  2: { takeOff: 13, glide: 14.5, top: 28, tips: [[5.0, 1.0, 0.1], [-5.0, 1.0, 0.1]], camera: [14, 5] },
  3: { takeOff: 14, glide: 15.5, top: 32, tips: [[6.2, 1.45, -0.2], [-6.2, 1.45, -0.2]], camera: [16, 5.6] },
  4: { takeOff: 16, glide: 18, top: 40, tips: [[5.6, 1.35, -1.6], [-5.6, 1.35, -1.6]], camera: [19, 6.4] },
};

const STEEL = "#8a96a3", TYRE = "#1d1f22", GLASS = "#9fd8ff", SUN = "#ffcc33";

function Wheel({ pos, r = 0.34 }: { pos: V3; r?: number }) {
  return <mesh position={pos} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[r, r, r * 0.8, 14]} /><Mat color={TYRE} /></mesh>;
}
/** A leg and a wheel. */
function Gear({ x, z, h, r = 0.34 }: { x: number; z: number; h: number; r?: number }) {
  return <group><Block size={[0.12, h, 0.12]} pos={[x, h / 2 + r * 0.6, z]} color={STEEL} r={0.03} /><Wheel pos={[x, r, z]} r={r} /></group>;
}
/** A long rounded body along z (a capsule), centred on pos. */
function Body({ r, len, pos, color, scale }: { r: number; len: number; pos: V3; color: string; scale?: V3 }) {
  return <mesh position={pos} rotation={[Math.PI / 2, 0, 0]} scale={scale} castShadow><capsuleGeometry args={[r, len, 8, 18]} /><Mat color={color} rough={0.35} /></mesh>;
}
/** A propeller, spinning at the flight's chosen rate (radians a second). */
function Propeller({ pos, size = 2.4, spinRef }: { pos: V3; size?: number; spinRef: MutableRefObject<number> }) {
  const blades = useRef<THREE.Group>(null);
  useFrame((_, delta) => { if (blades.current) blades.current.rotation.z += spinRef.current * Math.min(delta, 1 / 20); });
  return (
    <group position={pos}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><coneGeometry args={[size * 0.14, size * 0.24, 14]} /><Mat color={SUN} rough={0.3} /></mesh>
      <group ref={blades}>
        <Block size={[size, size * 0.09, 0.06]} pos={[0, 0, -0.06]} color="#2b313b" r={0.03} />
        <Block size={[size * 0.09, size, 0.06]} pos={[0, 0, -0.06]} color="#2b313b" r={0.03} />
      </group>
      {/* A faint disc, so the blur reads at speed. */}
      <mesh position={[0, 0, -0.08]}><circleGeometry args={[size / 2, 24]} /><meshBasicMaterial color="#e8eef5" transparent opacity={0.12} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}
/** Red on the left wingtip, green on the right, glowing hard at night. */
function TipLights({ tips, night }: { tips: [V3, V3]; night: boolean }) {
  return <group><Ball pos={tips[0]} r={0.16} color="#ff3b4e" glow={night ? 4 : 1} /><Ball pos={tips[1]} r={0.16} color="#4dff8a" glow={night ? 4 : 1} /></group>;
}
/** The explorer in the cockpit: feet low inside the body, so head and shoulders show. */
function Pilot({ pos }: { pos: V3 }) {
  return <PlayExplorer position={pos} />;
}

/** Level 1: a little red propeller plane, open cockpit and a windscreen. */
function LittlePlane({ night, spinRef, strobeRef }: PlaneParts) {
  return (
    <group>
      <Body r={0.78} len={3.6} pos={[0, 1.55, 0.2]} color="#ff5e57" />
      <Body r={0.8} len={3.2} pos={[0, 1.4, 0.2]} color="#ffffff" scale={[1, 1, 0.55]} />
      <Block size={[1.4, 0.7, 0.08]} pos={[0, 2.45, 1.25]} rot={[-0.5, 0, 0]} color={GLASS} r={0.04} />
      <Block size={[9.2, 0.2, 1.6]} pos={[0, 1.05, 0.4]} color="#ff5e57" r={0.08} />
      {[-1, 1].map((s) => <Block key={s} size={[0.6, 0.21, 1.62]} pos={[s * 3.6, 1.06, 0.4]} color="#ffffff" r={0.06} />)}
      <Block size={[3.2, 0.14, 1.0]} pos={[0, 1.7, -2.4]} color="#ff5e57" r={0.05} />
      <Block size={[0.16, 1.4, 1.2]} pos={[0, 2.35, -2.5]} color="#ff5e57" r={0.06} />
      <Block size={[0.17, 0.5, 0.6]} pos={[0, 2.6, -2.4]} color="#ffffff" r={0.04} />
      <Propeller pos={[0, 1.55, 2.95]} spinRef={spinRef} />
      <Gear x={-1.0} z={0.9} h={0.7} /><Gear x={1.0} z={0.9} h={0.7} /><Gear x={0} z={-2.3} h={0.75} r={0.2} />
      <Ball pos={[0, 3.12, -2.55]} r={0.12} color="#ffffff" glow={night ? 2 : 0.4} />
      <Strobe strobeRef={strobeRef} pos={[0, 3.12, -2.55]} />
      <Pilot pos={[0, 0.85, 0.25]} />
    </group>
  );
}
/** Level 2: a shiny blue sport plane with a bubble canopy and wheel spats. */
function SportPlane({ night, spinRef, strobeRef }: PlaneParts) {
  return (
    <group>
      <Body r={0.82} len={4.2} pos={[0, 1.6, 0.1]} color="#4c8dff" />
      <Body r={0.83} len={3.8} pos={[0, 1.45, 0.1]} color="#ffffff" scale={[1, 1, 0.5]} />
      <Block size={[0.2, 0.18, 5.4]} pos={[-0.78, 1.65, 0.1]} color={SUN} r={0.06} />
      <Block size={[0.2, 0.18, 5.4]} pos={[0.78, 1.65, 0.1]} color={SUN} r={0.06} />
      <mesh position={[0, 2.3, 0.3]} scale={[0.75, 0.62, 1.3]}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color={GLASS} transparent opacity={0.38} roughness={0.05} metalness={0.2} depthWrite={false} /></mesh>
      <Block size={[10, 0.22, 1.7]} pos={[0, 1.0, 0.3]} color="#4c8dff" r={0.09} />
      {[-1, 1].map((s) => <Block key={s} size={[0.9, 0.24, 1.72]} pos={[s * 4.2, 1.01, 0.3]} color={SUN} r={0.07} />)}
      <Block size={[3.6, 0.15, 1.1]} pos={[0, 1.8, -2.6]} color="#4c8dff" r={0.05} />
      <Block size={[0.17, 1.6, 1.3]} pos={[0, 2.5, -2.75]} rot={[-0.2, 0, 0]} color="#4c8dff" r={0.06} />
      <Propeller pos={[0, 1.6, 3.3]} spinRef={spinRef} />
      {[-1.15, 1.15].map((x) => <group key={x}><Gear x={x} z={0.8} h={0.6} /><Block size={[0.4, 0.5, 1.0]} pos={[x, 0.42, 0.8]} color="#4c8dff" r={0.18} /></group>)}
      <Gear x={0} z={2.2} h={0.75} r={0.26} />
      <Strobe strobeRef={strobeRef} pos={[0, 3.35, -3.0]} />
      <Ball pos={[0, 3.35, -3.0]} r={0.12} color="#ffffff" glow={night ? 2 : 0.4} />
      <Pilot pos={[0, 0.9, 0.3]} />
    </group>
  );
}
/** Level 3: a twin-engine plane, purple and white, with a big windscreen. */
function TwinPlane({ night, spinRef, strobeRef }: PlaneParts) {
  return (
    <group>
      <Body r={1.0} len={5.6} pos={[0, 1.9, 0]} color="#ffffff" />
      <Body r={1.01} len={5.4} pos={[0, 1.7, 0]} color="#9a63ff" scale={[1, 1, 0.5]} />
      <Block size={[1.7, 0.75, 1.0]} pos={[0, 2.75, 1.6]} rot={[-0.55, 0, 0]} color={GLASS} r={0.2} />
      {/* The cockpit is open behind the windscreen so the explorer shows. */}
      <Block size={[12.6, 0.26, 2.0]} pos={[0, 1.45, -0.2]} color="#ffffff" r={0.1} />
      {[-1, 1].map((s) => <Block key={s} size={[1.2, 0.27, 2.02]} pos={[s * 5.4, 1.46, -0.2]} color="#9a63ff" r={0.08} />)}
      {[-1, 1].map((s) => <group key={`e${s}`}>
        <Body r={0.48} len={1.6} pos={[s * 2.6, 1.35, 0.5]} color="#9a63ff" />
        <Propeller pos={[s * 2.6, 1.35, 1.72]} size={2.2} spinRef={spinRef} />
      </group>)}
      <Block size={[4.6, 0.18, 1.3]} pos={[0, 2.2, -3.7]} color="#ffffff" r={0.06} />
      <Block size={[0.2, 2.0, 1.6]} pos={[0, 3.1, -3.8]} rot={[-0.25, 0, 0]} color="#9a63ff" r={0.07} />
      <Gear x={-2.6} z={0.1} h={0.9} r={0.38} /><Gear x={2.6} z={0.1} h={0.9} r={0.38} /><Gear x={0} z={2.8} h={0.95} r={0.28} />
      <Strobe strobeRef={strobeRef} pos={[0, 4.15, -4.2]} />
      <Ball pos={[0, 4.15, -4.2]} r={0.13} color="#ffffff" glow={night ? 2 : 0.4} />
      <Pilot pos={[0, 1.05, 0.7]} />
    </group>
  );
}
/** Level 4: a small teal jet, swept wings, engines at the back and a T-tail. */
function SmallJet({ night, strobeRef }: PlaneParts) {
  return (
    <group>
      <Body r={1.05} len={7.4} pos={[0, 2.0, 0]} color="#f7f8fa" />
      <Body r={1.06} len={7.2} pos={[0, 1.75, 0]} color="#22c3b3" scale={[1, 1, 0.45]} />
      <mesh position={[0, 2.0, 4.9]} rotation={[Math.PI / 2, 0, 0]} castShadow><coneGeometry args={[1.0, 1.6, 18]} /><Mat color="#f7f8fa" rough={0.3} /></mesh>
      <Block size={[1.8, 0.8, 1.2]} pos={[0, 2.85, 3.1]} rot={[-0.5, 0, 0]} color={GLASS} r={0.25} />
      {[-1, 1].map((s) => <group key={s}>
        <Block size={[1.3, 0.24, 2.2]} pos={[s * 1.4, 1.5, 0]} color="#f7f8fa" r={0.08} />
        <group position={[s * 1.4, 1.45, 0.2]} rotation={[0, s * 0.42, 0]}><Block size={[4.6, 0.22, 1.9]} pos={[s * 2.3, 0, -0.2]} color="#f7f8fa" r={0.08} /><Block size={[0.9, 0.24, 1.92]} pos={[s * 4.1, 0, -0.2]} color="#22c3b3" r={0.07} /></group>
        <Body r={0.55} len={1.6} pos={[s * 1.55, 2.45, -2.6]} color="#d9dee6" />
        <mesh position={[s * 1.55, 2.45, -3.75]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.4, 0.4, 0.05, 16]} /><meshStandardMaterial color="#ff8a3d" emissive="#ff6a1a" emissiveIntensity={night ? 3 : 0.6} /></mesh>
        <Block size={[0.5, 0.2, 0.6]} pos={[s * 1.0, 2.45, -2.6]} color="#d9dee6" r={0.06} />
      </group>)}
      <Block size={[0.24, 2.6, 1.8]} pos={[0, 3.6, -4.1]} rot={[-0.4, 0, 0]} color="#22c3b3" r={0.08} />
      <Block size={[3.8, 0.2, 1.2]} pos={[0, 4.85, -4.65]} color="#f7f8fa" r={0.06} />
      <Gear x={-1.5} z={-0.4} h={0.95} r={0.36} /><Gear x={1.5} z={-0.4} h={0.95} r={0.36} /><Gear x={0} z={3.6} h={1.0} r={0.28} />
      <Strobe strobeRef={strobeRef} pos={[0, 5.05, -4.7]} />
      <Pilot pos={[0, 1.15, 2.15]} />
    </group>
  );
}

/** The white strobe on the tail; the flight flashes it. */
function Strobe({ strobeRef, pos }: { strobeRef: MutableRefObject<THREE.Mesh | null>; pos: V3 }) {
  return <mesh ref={strobeRef} position={pos}><sphereGeometry args={[0.22, 12, 10]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>;
}

type PlaneParts = {
  night: boolean;
  /** How fast the propellers turn, radians a second. */
  spinRef: MutableRefObject<number>;
  strobeRef: MutableRefObject<THREE.Mesh | null>;
};

const MODELS = { 1: LittlePlane, 2: SportPlane, 3: TwinPlane, 4: SmallJet } as const;

export function PlayPlane({ level, ...parts }: PlaneParts & { level: PlayLevel }) {
  const Model = MODELS[level];
  return <group><Model {...parts} /><TipLights tips={PLANE_SPECS[level].tips} night={parts.night} /></group>;
}
