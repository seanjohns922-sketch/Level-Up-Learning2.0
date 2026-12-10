"use client";
// Ride kit for the coaster and the water park (play places mockup): frames along a track or slide
// that never flip (even through a loop), an explorer that can sit (legs tucked away) and throw its
// arms up, and a little pool of water drops for spray and splashes. Units are metres.
import { useFrame } from "@react-three/fiber";
import { Suspense, useImperativeHandle, useMemo, useRef, type MutableRefObject, type Ref, type RefObject } from "react";
import * as THREE from "three";
import { DEFAULT_OUTFIT } from "@/components/avatar/StudentAvatar";
import { ExplorerAvatarModel } from "@/components/world3d/SharedWorldPlayer";
import type { ExplorerArmLift } from "@/lib/world3d/explorer-arms";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";

export type V3 = [number, number, number];
const WORLD_UP = new THREE.Vector3(0, 1, 0);

/** One place on a track: where it is, which way it runs, which way is "up" for a rider, and their right. */
export type TrackFrame = { p: THREE.Vector3; t: THREE.Vector3; up: THREE.Vector3; right: THREE.Vector3; bend: number };
export const newFrame = (): TrackFrame => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), up: new THREE.Vector3(), right: new THREE.Vector3(), bend: 0 });

/**
 * A curve sampled every `step` metres along its length. `at(s)` gives the frame `s` metres along
 * (wrapping round on a closed track, clamped on a slide). `bend` is how hard the curve turns to the
 * rider's right, per metre (negative turns left).
 */
export type TrackFrames = { length: number; closed: boolean; at: (s: number, out: TrackFrame) => TrackFrame };

export function buildFrames(curve: THREE.Curve<THREE.Vector3>, closed: boolean, step = 0.1): TrackFrames {
  const length = curve.getLength();
  const n = Math.max(8, Math.ceil(length / step));
  const p = new Float32Array((n + 1) * 3), t = new Float32Array((n + 1) * 3), up = new Float32Array((n + 1) * 3), bend = new Float32Array(n + 1);
  const point = new THREE.Vector3(), tangent = new THREE.Vector3(), side = new THREE.Vector3(), lift = new THREE.Vector3();
  const previous = new THREE.Vector3();
  const tangents: THREE.Vector3[] = [], sides: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const u = closed ? (i / n) % 1 : i / n;
    curve.getPointAt(u, point);
    curve.getTangentAt(u, tangent).normalize();
    // The rider's right is tangent × world up; where the track runs straight up or down, keep the last one.
    side.crossVectors(tangent, WORLD_UP);
    if (i > 0 && side.length() < 0.25) side.copy(previous); else side.normalize();
    if (i > 0 && side.dot(previous) < 0) side.negate();
    previous.copy(side);
    lift.crossVectors(side, tangent).normalize();
    point.toArray(p, i * 3); tangent.toArray(t, i * 3); lift.toArray(up, i * 3);
    tangents.push(tangent.clone()); sides.push(side.clone());
  }
  const ds = length / n;
  for (let i = 0; i <= n; i++) {
    const a = tangents[Math.max(0, i - 1)], b = tangents[Math.min(n, i + 1)];
    const span = ds * (Math.min(n, i + 1) - Math.max(0, i - 1));
    bend[i] = b.clone().sub(a).dot(sides[i]) / span;
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const mix = (array: Float32Array, i: number, f: number, out: THREE.Vector3) => out.copy(a.fromArray(array, i * 3)).lerp(b.fromArray(array, (i + 1) * 3), f);
  return {
    length,
    closed,
    at(s, out) {
      const along = closed ? ((s % length) + length) % length : THREE.MathUtils.clamp(s, 0, length);
      const x = (along / length) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i;
      mix(p, i, f, out.p);
      mix(t, i, f, out.t).normalize();
      mix(up, i, f, out.up).normalize();
      out.right.crossVectors(out.t, out.up).normalize();
      out.bend = bend[i] + (bend[i + 1] - bend[i]) * f;
      return out;
    },
  };
}

const basis = new THREE.Matrix4();
const xAxis = new THREE.Vector3();
/** Turns an object so its +z runs along `forward` and its +y is `up` (both unit length, at right angles). */
export function faceAlong(object: THREE.Object3D, forward: THREE.Vector3, up: THREE.Vector3) {
  xAxis.crossVectors(up, forward).normalize();
  basis.makeBasis(xAxis, up, forward);
  object.quaternion.setFromRotationMatrix(basis);
}

/** Eases an angle towards a target the short way round. */
export function easeAngle(current: number, target: number, k: number) {
  return current + Math.atan2(Math.sin(target - current), Math.cos(target - current)) * k;
}

/** Walks a point along a path of waypoints at `speed`; returns true once at the end. */
export function walkPath(path: readonly THREE.Vector3[], state: { leg: number; at: THREE.Vector3 }, speed: number, delta: number) {
  let budget = speed * delta;
  while (budget > 0 && state.leg < path.length) {
    const goal = path[state.leg], gap = state.at.distanceTo(goal);
    if (gap <= budget) { state.at.copy(goal); budget -= gap; state.leg += 1; }
    else { state.at.lerp(goal, budget / gap); budget = 0; }
  }
  return state.leg >= path.length;
}

/**
 * The explorer for rides: feet at the group's origin, facing +z, the hub's size. `seatedRef` tucks the
 * legs away (they would poke through a car's floor; the avatars have no sitting pose) and `armsRef`
 * lifts the arms (hands up!).
 */
export function RideExplorer({ groupRef, movingRef, sprintingRef, seatedRef, armsRef }: {
  groupRef: RefObject<THREE.Group | null>;
  movingRef: MutableRefObject<boolean>;
  sprintingRef?: MutableRefObject<boolean>;
  seatedRef?: MutableRefObject<boolean>;
  armsRef?: RefObject<ExplorerArmLift | null>;
}) {
  const inner = useRef<THREE.Group>(null);
  const low = useRef<{ count: number; meshes: THREE.Object3D[] }>({ count: -1, meshes: [] });
  useFrame(() => {
    const root = inner.current, group = groupRef.current;
    if (!seatedRef || !root || !group) return;
    const sitting = seatedRef.current;
    // While standing, note which parts are below the hips (legs, shoes, the shadow); the model loads
    // after mounting (and may swap for a finer one), so look again whenever its parts change.
    if (!sitting) {
      let count = 0;
      root.traverse((node) => { if ((node as THREE.Mesh).isMesh) count += 1; });
      if (count !== low.current.count) {
        const box = new THREE.Box3().setFromObject(root), centre = new THREE.Vector3();
        const hips = box.min.y + (box.max.y - box.min.y) * 0.42;
        const meshes: THREE.Object3D[] = [];
        root.traverse((node) => { if ((node as THREE.Mesh).isMesh && new THREE.Box3().setFromObject(node).getCenter(centre).y < hips) meshes.push(node); });
        low.current = { count, meshes };
      }
    }
    low.current.meshes.forEach((mesh) => { mesh.visible = !sitting; });
  });
  return (
    <group ref={groupRef}>
      <group ref={inner} position={[0, 0.73 + WORLD_AVATAR_SCALE_OFFSET, 0]} scale={WORLD_AVATAR_SCALE}>
        <Suspense fallback={null}><ExplorerAvatarModel avatar={DEFAULT_OUTFIT} movingRef={movingRef} sprintingRef={sprintingRef} armsRef={armsRef} /></Suspense>
      </group>
    </group>
  );
}

/* ───────── Water drops: one instanced draw for spray and splashes ───────── */
type Drop = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; size: number };
export type DropsHandle = { emit: (at: THREE.Vector3, velocity: THREE.Vector3, spread: number, size: number, life?: number) => void };

/** Up to `count` water drops that fly, fall and fade. Call `handle.current.emit(...)` to throw one. */
export function WaterDrops({ handle, count = 96, floor = 0 }: { handle: Ref<DropsHandle>; count?: number; floor?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const drops = useMemo<Drop[]>(() => Array.from({ length: count }, () => ({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 0 })), [count]);
  const next = useRef(0);
  const matrix = useMemo(() => new THREE.Matrix4(), []);
  useImperativeHandle(handle, () => ({
      emit(at: THREE.Vector3, velocity: THREE.Vector3, spread: number, size: number, life = 0.7) {
        const d = drops[next.current];
        next.current = (next.current + 1) % drops.length;
        d.x = at.x; d.y = at.y; d.z = at.z;
        d.vx = velocity.x + (Math.random() - 0.5) * spread;
        d.vy = velocity.y + Math.random() * spread * 0.5;
        d.vz = velocity.z + (Math.random() - 0.5) * spread;
        d.life = life * (0.7 + Math.random() * 0.6);
        d.size = size * (0.6 + Math.random() * 0.8);
      },
  }), [drops]);
  useFrame((_, raw) => {
    const m = mesh.current;
    if (!m) return;
    const delta = Math.min(raw, 1 / 20);
    drops.forEach((d, i) => {
      if (d.life > 0) {
        d.life -= delta;
        d.vy -= 9.8 * delta;
        d.x += d.vx * delta; d.y += d.vy * delta; d.z += d.vz * delta;
        if (d.y < floor) d.life = 0;
      }
      const s = d.life > 0 ? d.size * Math.min(1, d.life * 3) : 0;
      m.setMatrixAt(i, matrix.makeScale(s, s, s).setPosition(d.x, d.y, d.z));
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial color="#e6fbff" emissive="#7fe3ff" emissiveIntensity={0.35} roughness={0.1} transparent opacity={0.85} depthWrite={false} />
    </instancedMesh>
  );
}
