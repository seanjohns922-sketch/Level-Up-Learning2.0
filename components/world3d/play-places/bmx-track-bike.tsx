"use client";
// BMX Track play (mockup): the explorer's BMX, a chunkier copy of the catalogue bike sized for the
// explorer, with wheels and cranks that turn as it rolls. Front to +z, tyres on y = 0. The rider leans
// forward over the bars, but the body's total tilt is limited, so down a steep slope the rider sits back
// on the bike rather than lying flat.
import { useFrame } from "@react-three/fiber";
import { useRef, type MutableRefObject } from "react";
import type * as THREE from "three";
import { Block, Mat } from "@/components/world3d/premium-homes/HomeKit";
import type { V3 } from "@/components/world3d/premium-items/CatalogueKit";
import { PlayExplorer } from "./play-kit";

const WHEEL = 0.44, BASE = 0.74;
/** How far the rider leans forward over the bars (radians), and the most the body may tilt in all, bike included. */
const RIDING_LEAN = 0.32, MAX_FORWARD = 0.42, MAX_BACK = -0.22;

function Wheel({ z, spinRef }: { z: number; spinRef: MutableRefObject<number> }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => { if (ref.current) ref.current.rotation.x = spinRef.current; });
  return (
    <group position={[0, WHEEL, z]}>
      <group ref={ref}>
        <mesh rotation={[0, Math.PI / 2, 0]} castShadow><torusGeometry args={[WHEEL - 0.08, 0.08, 8, 22]} /><Mat color="#1d1f22" rough={0.8} /></mesh>
        {/* Three chunky mag spokes, so the turning shows. */}
        {[0, 1, 2].map((i) => <Block key={i} size={[0.05, WHEEL * 1.6, 0.09]} pos={[0, 0, 0]} rot={[(i * Math.PI) / 3, 0, 0]} color="#e8edf3" r={0.02} />)}
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.08, 0.08, 0.14, 12]} /><Mat color="#2b313b" /></mesh>
      </group>
    </group>
  );
}

/**
 * The bike and its rider. `spinRef` is the wheels' turn (radians); `pedallingRef` swings the explorer's legs;
 * `pitchRef` is the bike's own pitch (nose down positive), which the rider leans against.
 */
export function RiderBike({ colour, spinRef, pedallingRef, pitchRef }: { colour: string; spinRef: MutableRefObject<number>; pedallingRef: MutableRefObject<boolean>; pitchRef: MutableRefObject<number> }) {
  const cranks = useRef<THREE.Group>(null), rider = useRef<THREE.Group>(null);
  useFrame(() => {
    if (cranks.current) cranks.current.rotation.x = spinRef.current * 0.55;
    const pitch = pitchRef.current;
    if (rider.current) rider.current.rotation.x = Math.min(MAX_FORWARD, Math.max(MAX_BACK, pitch + RIDING_LEAN)) - pitch;
  });
  const bar = (size: V3, pos: V3, rot: V3) => <Block size={size} pos={pos} rot={rot} color={colour} r={0.04} />;
  return (
    <group>
      <Wheel z={BASE} spinRef={spinRef} />
      <Wheel z={-BASE} spinRef={spinRef} />
      {/* Frame: top tube, down tube, seat tube, forks and chain stays. */}
      {bar([0.1, 0.1, 1.15], [0, 0.95, 0.05], [0.12, 0, 0])}
      {bar([0.1, 0.1, 1.0], [0, 0.72, 0.28], [-0.55, 0, 0])}
      {bar([0.1, 0.62, 0.1], [0, 0.78, -0.28], [0.32, 0, 0])}
      {bar([0.09, 0.09, 0.8], [0, 0.48, -0.38], [0.1, 0, 0])}
      {bar([0.09, 0.72, 0.09], [0, 0.82, 0.62], [-0.32, 0, 0])}
      <Block size={[0.75, 0.08, 0.08]} pos={[0, 1.24, 0.5]} color="#2b313b" r={0.03} />
      {[-1, 1].map((s) => <Block key={s} size={[0.12, 0.1, 0.1]} pos={[s * 0.38, 1.24, 0.5]} color="#ff4fd8" r={0.04} />)}
      <Block size={[0.06, 0.32, 0.06]} pos={[0, 1.1, 0.55]} color="#2b313b" r={0.02} />
      <Block size={[0.2, 0.08, 0.38]} pos={[0, 1.12, -0.42]} color="#2b313b" r={0.04} />
      <group ref={cranks} position={[0, 0.46, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.13, 0.13, 0.06, 14]} /><Mat color="#ffcc33" metal={0.3} /></mesh>
        {[-1, 1].map((s) => <group key={s}><Block size={[0.05, 0.36, 0.06]} pos={[s * 0.12, s * 0.15, 0]} color="#c9ced6" r={0.02} /><Block size={[0.22, 0.05, 0.12]} pos={[s * 0.2, s * 0.32, 0]} color="#2b313b" r={0.02} /></group>)}
      </group>
      {/* The explorer stands on the pedals in a riding stance: crouched a little lower, and leaning
          forward from the feet so the shoulders come over the bars (the avatar has no poses, so the
          whole body tilts, never more than MAX_FORWARD in all). */}
      <group ref={rider} position={[0, 0.4, -0.22]} rotation={[RIDING_LEAN, 0, 0]}>
        <PlayExplorer movingRef={pedallingRef} />
      </group>
    </group>
  );
}
