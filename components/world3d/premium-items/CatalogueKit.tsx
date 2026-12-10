"use client";
// Shared parts for the City Catalogue mockups: baking still parts into a few draws, tracks that
// follow a curve (coaster rails, BMX dirt, a lazy river), riders that run along them, and small
// signs. Units are world metres (the explorer stands about 2 m tall); the front faces +z.
import { useFrame } from "@react-three/fiber";
import { createContext, useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Matrix4, TubeGeometry, Vector3, type Group, type InstancedMesh } from "three";
import { KEEP_LIVE, MergeStatic } from "@/components/world3d/MergeStatic";
import { Block, Mat } from "@/components/world3d/premium-homes/HomeKit";
import { LightPool } from "./ItemKit";

export type V3 = [number, number, number];
export type CatalogueProps = { level: 1 | 2 | 3 | 4; night: boolean };

/** Whether still parts are baked into a few draws (on by default; the preview can switch it off to compare). */
export const CatalogueBakeContext = createContext(true);

/** Bakes every still mesh of a model into one draw per look; moving parts sit inside <Live>. */
export function Baked({ level, night, children }: CatalogueProps & { children: ReactNode }) {
  const bake = useContext(CatalogueBakeContext);
  if (!bake) return <group>{children}</group>;
  return <MergeStatic version={`${level}-${night ? "night" : "day"}`}>{children}</MergeStatic>;
}

/** A subtree that moves or reacts, so it is never baked. */
export function Live({ children, position, rotation }: { children: ReactNode; position?: V3; rotation?: V3 }) {
  return <group userData={KEEP_LIVE} position={position} rotation={rotation}>{children}</group>;
}

/** A closed, smooth loop through the given points. */
export function useLoop(points: readonly V3[], tension = 0.5) {
  return useMemo(() => new CatmullRomCurve3(points.map((p) => new Vector3(...p)), true, "catmullrom", tension), [points, tension]);
}

/** A sideways direction along a curve that never flips, even through a vertical loop. */
export function curveSides(curve: CatmullRomCurve3, samples: number) {
  const up = new Vector3(0, 1, 0), sides: Vector3[] = [], points: Vector3[] = [], tangents: Vector3[] = [];
  let previous = new Vector3(1, 0, 0);
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const tangent = curve.getTangentAt(u % 1), side = new Vector3().crossVectors(tangent, up);
    if (side.length() < 0.25) side.copy(previous); else side.normalize();
    if (side.dot(previous) < 0) side.negate();
    previous = side.clone();
    sides.push(side); points.push(curve.getPointAt(u % 1)); tangents.push(tangent);
  }
  return { sides, points, tangents };
}

/** Twin rails on a spine, with sleepers, along a closed curve (a roller coaster track). */
export function CoasterTrack({ curve, samples = 240, gauge = 1.1, rail = "#e8edf3", spine = "#ff4fd8", glow = 0 }: { curve: CatmullRomCurve3; samples?: number; gauge?: number; rail?: string; spine?: string; glow?: number }) {
  const geometry = useMemo(() => {
    const { sides, points } = curveSides(curve, samples);
    const offset = (sign: number, drop = 0) => new CatmullRomCurve3(points.slice(0, -1).map((p, i) => p.clone().addScaledVector(sides[i], (sign * gauge) / 2).add(new Vector3(0, -drop, 0))), true);
    return {
      left: new TubeGeometry(offset(-1), samples, 0.11, 6, true),
      right: new TubeGeometry(offset(1), samples, 0.11, 6, true),
      spine: new TubeGeometry(offset(0, 0.42), samples, 0.26, 8, true),
    };
  }, [curve, samples, gauge]);
  return (
    <group>
      <mesh geometry={geometry.left} castShadow><Mat color={rail} metal={0.5} rough={0.3} glow={glow} /></mesh>
      <mesh geometry={geometry.right} castShadow><Mat color={rail} metal={0.5} rough={0.3} glow={glow} /></mesh>
      <mesh geometry={geometry.spine} castShadow><Mat color={spine} metal={0.25} rough={0.4} glow={glow ? glow * 0.6 : 0} /></mesh>
    </group>
  );
}

/** Posts from the ground up to a track, every few metres (skipped where the track is near the ground). */
export function TrackSupports({ curve, every = 3.2, color = "#3a4656", r = 0.16, minHeight = 1.2, skip }: { curve: CatmullRomCurve3; every?: number; color?: string; r?: number; minHeight?: number; skip?: (p: Vector3) => boolean }) {
  const posts = useMemo(() => {
    const n = Math.max(8, Math.round(curve.getLength() / every));
    return Array.from({ length: n }, (_, i) => curve.getPointAt(i / n)).filter((p) => p.y > minHeight && !(skip?.(p)));
  }, [curve, every, minHeight, skip]);
  return <group>{posts.map((p, i) => <mesh key={i} position={[p.x, (p.y - 0.5) / 2, p.z]} castShadow><cylinderGeometry args={[r, r * 1.15, Math.max(0.1, p.y - 0.5), 8]} /><Mat color={color} metal={0.35} rough={0.45} /></mesh>)}</group>;
}

/**
 * A raised strip of ground along a closed curve: a dirt BMX track, a lazy river channel, a kart lane.
 * `height(u)` lifts the top (rollers, berms); the sides slope down to the grass.
 */
export function RibbonTrack({ curve, width, height = () => 0.25, samples = 220, color, bank = 0 }: { curve: CatmullRomCurve3; width: number; height?: (u: number) => number; samples?: number; color: string; bank?: number }) {
  const geometry = useMemo(() => {
    const { sides, points } = curveSides(curve, samples);
    const positions: number[] = [], index: number[] = [];
    for (let i = 0; i <= samples; i++) {
      const p = points[i], s = sides[i], h = height(i / samples);
      // Banking: the outside of a turn rises (curvature from the change in side direction).
      const turn = i > 0 ? sides[i - 1].clone().cross(s).y : 0;
      const tilt = bank * Math.max(-1, Math.min(1, turn * 20));
      const half = width / 2, foot = half + 0.6 + h * 0.8;
      const add = (offset: number, y: number) => positions.push(p.x + s.x * offset, y, p.z + s.z * offset);
      add(-foot, 0.02); add(-half, h + 0.04 - tilt); add(half, h + 0.04 + tilt); add(foot, 0.02);
    }
    for (let i = 0; i < samples; i++) {
      const a = i * 4, b = (i + 1) * 4;
      for (let k = 0; k < 3; k++) index.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(positions, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }, [curve, width, height, samples, bank]);
  return <mesh geometry={geometry} receiveShadow castShadow><meshStandardMaterial color={color} roughness={0.95} side={2} /></mesh>;
}

/** A row of bulbs that chase round (marquees, finish arches): one instanced draw however many bulbs. */
export function ChaseBulbs({ points, night, colours = ["#ffd27a"], r = 0.07, speed = 6 }: { points: V3[]; night: boolean; colours?: string[]; r?: number; speed?: number }) {
  const ref = useRef<InstancedMesh>(null);
  const step = useRef(-1);
  const matrix = useMemo(() => new Matrix4(), []);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const colour = new Color();
    points.forEach((_, i) => mesh.setColorAt(i, colour.set(colours[i % colours.length]).multiplyScalar(night ? 1.6 : 1)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    step.current = -1;
  }, [points, colours, night]);
  useFrame(({ clock }) => {
    const mesh = ref.current, now = Math.floor(clock.elapsedTime * speed);
    if (!mesh || now === step.current) return;
    step.current = now;
    points.forEach((p, i) => { const s = (i + now) % 3 === 0 ? 1.35 : 0.85; mesh.setMatrixAt(i, matrix.makeScale(s, s, s).setPosition(p[0], p[1], p[2])); });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <Extra><instancedMesh ref={ref} args={[undefined, undefined, points.length]} frustumCulled={false}><sphereGeometry args={[r, 10, 8]} /><meshBasicMaterial toneMapped={false} /></instancedMesh></Extra>;
}

/** A small, cheap sphere (sweets, kernels, beads): far fewer triangles than the kit's Ball. */
export function Bead({ pos, r, color, glow = 0, scale }: { pos: V3; r: number; color: string; glow?: number; scale?: V3 }) {
  return <mesh position={pos} scale={scale} castShadow><sphereGeometry args={[r, 10, 8]} /><Mat color={color} glow={glow} /></mesh>;
}

/** Bulbs spaced evenly round the edge of a rectangle facing +z (a marquee sign). */
export function rectangleBulbs(w: number, h: number, spacing = 0.35, z = 0): V3[] {
  const out: V3[] = [];
  const nx = Math.max(2, Math.round(w / spacing)), ny = Math.max(2, Math.round(h / spacing));
  for (let i = 0; i <= nx; i++) { out.push([-w / 2 + (w * i) / nx, h / 2, z]); out.push([-w / 2 + (w * i) / nx, -h / 2, z]); }
  for (let j = 1; j < ny; j++) { out.push([-w / 2, -h / 2 + (h * j) / ny, z]); out.push([w / 2, -h / 2 + (h * j) / ny, z]); }
  return out;
}

/** A low rail fence round a rectangle, open at the front middle (a gap `gate` wide). */
export function RailFence({ w, d, gate = 2.4, colour = "#f4efe6", h = 1.0 }: { w: number; d: number; gate?: number; colour?: string; h?: number }) {
  const front = (w - gate) / 2;
  return (
    <group>
      <Block size={[w, 0.12, 0.12]} pos={[0, h, -d / 2]} color={colour} r={0.03} />
      <Block size={[w, 0.1, 0.1]} pos={[0, h * 0.5, -d / 2]} color={colour} r={0.03} />
      {[-1, 1].map((s) => <group key={s}>
        <Block size={[0.12, 0.12, d]} pos={[s * w / 2, h, 0]} color={colour} r={0.03} />
        <Block size={[0.1, 0.1, d]} pos={[s * w / 2, h * 0.5, 0]} color={colour} r={0.03} />
        <Block size={[front, 0.12, 0.12]} pos={[s * (w / 2 - front / 2), h, d / 2]} color={colour} r={0.03} />
        <Block size={[front, 0.1, 0.1]} pos={[s * (w / 2 - front / 2), h * 0.5, d / 2]} color={colour} r={0.03} />
      </group>)}
      {Array.from({ length: Math.round(w / 2.4) + 1 }, (_, i) => -w / 2 + (w * i) / Math.round(w / 2.4)).flatMap((x) => [-d / 2, d / 2].filter((z) => z < 0 || Math.abs(x) > gate / 2 - 0.05).map((z) => <Block key={`${x}${z}`} size={[0.16, h + 0.2, 0.16]} pos={[x, (h + 0.2) / 2, z]} color={colour} r={0.04} />))}
      {Array.from({ length: Math.round(d / 2.4) + 1 }, (_, i) => -d / 2 + (d * i) / Math.round(d / 2.4)).flatMap((z) => [-w / 2, w / 2].map((x) => <Block key={`s${x}${z}`} size={[0.16, h + 0.2, 0.16]} pos={[x, (h + 0.2) / 2, z]} color={colour} r={0.04} />))}
    </group>
  );
}

/** Soft rounded grass or garden bed sitting on the plot. */
export function Lawn({ w, d, pos = [0, 0, 0], color = "#74c95a" }: { w: number; d: number; pos?: V3; color?: string }) {
  return <Block size={[w, 0.06, d]} pos={[pos[0], pos[1] + 0.03, pos[2]]} color={color} r={0.03} rough={1} />;
}

/** Shallow bright water (splash pads, channels, a slide's landing). */
export function WaterSheet({ size, pos, round = false, night }: { size: [number, number]; pos: V3; round?: boolean; night: boolean }) {
  const material = <meshStandardMaterial color="#3fd0ff" emissive="#1aa8e0" emissiveIntensity={night ? 0.7 : 0.15} roughness={0.08} metalness={0.1} transparent opacity={0.86} />;
  return round
    ? <mesh position={pos} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[size[0] / 2, 40]} />{material}</mesh>
    : <mesh position={pos} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={size} />{material}</mesh>;
}

/** A floodlight on a tall pole, angled in towards the centre. */
export function Floodlight({ pos, h = 9, aim = 0, night }: { pos: V3; h?: number; aim?: number; night: boolean }) {
  return (
    <group position={pos} rotation={[0, aim, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow><cylinderGeometry args={[0.12, 0.16, h, 10]} /><Mat color="#3a4656" metal={0.4} /></mesh>
      <Block size={[1.6, 0.9, 0.3]} pos={[0, h + 0.3, 0.1]} rot={[0.45, 0, 0]} color="#2b313b" r={0.06} />
      <Block size={[1.4, 0.7, 0.06]} pos={[0, h + 0.36, 0.28]} rot={[0.45, 0, 0]} color="#f4fbff" r={0.03} glow={night ? 3 : 0.5} />
    </group>
  );
}

/** A soft pool of light on the ground after dark, lifted clear of the item's paving. */
export function GroundGlow({ r, color, night, pos = [0, 0, 0] }: { r: number; color: string; night: boolean; pos?: V3 }) {
  return <group position={[0, 0.14, 0]}><LightPool r={r} color={color} night={night} pos={pos} /></group>;
}

/* ───────── Keeping it smooth on old school iPads ───────── */
/** One shared reading of how the device is coping: a smoothed frame time, with hysteresis. */
const motion = { frameMs: 16.7, slow: false };
function trackFrame(delta: number) {
  motion.frameMs += (Math.min(delta, 0.2) * 1000 - motion.frameMs) * 0.03;
  if (!motion.slow && motion.frameMs > 30) motion.slow = true; // below about 33 fps
  else if (motion.slow && motion.frameMs < 21) motion.slow = false; // back above about 48 fps
}
/** Whether the device is struggling (shared by every catalogue item). */
export function useSlowDevice() {
  const slow = useRef(motion.slow);
  useFrame((_, delta) => { trackFrame(delta); slow.current = motion.slow; });
  return slow;
}
/** Decorative moving extras (festoon bulbs, chasing lights, popcorn, floaties): hidden on a struggling device. */
export function Extra({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null);
  const slow = useSlowDevice();
  useFrame(() => { if (ref.current) ref.current.visible = !slow.current; });
  return <group ref={ref} userData={KEEP_LIVE}>{children}</group>;
}
/** Whether an item's moving parts should update this frame: not when it is far from the camera, and only every other frame on a struggling device. */
export const MotionContext = createContext<{ current: boolean }>({ current: true });
export function MotionGate({ children, far = 120 }: { children: ReactNode; far?: number }) {
  const ref = useRef<Group>(null);
  const awake = useRef(true), near = useRef(true), tick = useRef(0);
  const at = useMemo(() => new Vector3(), []);
  const slow = useSlowDevice();
  useFrame(({ camera }) => {
    tick.current += 1;
    if (ref.current && tick.current % 20 === 1) near.current = ref.current.getWorldPosition(at).distanceTo(camera.position) < far;
    awake.current = near.current && !(slow.current && tick.current % 2 === 1);
  });
  return <MotionContext.Provider value={awake}><group ref={ref}>{children}</group></MotionContext.Provider>;
}
/** Read inside a useFrame: `if (!awake.current) return;` */
export function useAwake() {
  return useContext(MotionContext);
}
/** A rigid moving thing (a coaster car, a plane, a tractor): its own parts bake together once, so it draws in a few calls wherever it goes. */
export function Rigid({ children }: { children: ReactNode }) {
  const bake = useContext(CatalogueBakeContext);
  return bake ? <MergeStatic>{children}</MergeStatic> : <group>{children}</group>;
}
