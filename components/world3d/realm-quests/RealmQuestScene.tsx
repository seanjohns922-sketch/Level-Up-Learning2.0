"use client";
// The realm quests' pieces in a world: things to find (one instanced mesh and one instanced ring for them all),
// the hint arrow, a standing villager (one of the world's own citizens), survey flags, the Sealed Gate and the
// villagers' lost things. Kept cheap for old school iPads: simple shared shapes, no textures, and only the quest
// being played is drawn.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { AvatarOutfit } from "@/components/avatar/StudentAvatar";
import { ProceduralStudentAvatar } from "@/components/world3d/SharedWorldPlayer";
import { GOLD } from "@/components/world3d/friends/FriendBits";
import { LightBeams } from "@/components/world3d/nexus-v2/NexusKit";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import type { QuestSpot } from "@/lib/world3d/realm-quest-spots";

export type PlayerRef = MutableRefObject<{ x: number; z: number }>;
export type GroundAt = (x: number, z: number) => number;
export type V3 = [number, number, number];
export const COLLECT_REACH = 2.8;

/* ───────────── Things to find ───────────── */

export type PickupShape = "crystal" | "orb" | "clover" | "star";

function starShape(points: number, outer: number, inner: number) {
  const shape = new THREE.Shape();
  for (let k = 0; k <= points * 2; k++) {
    const r = k % 2 ? inner : outer, a = (k / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    if (k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return shape;
}
function pickupGeometry(shape: PickupShape): THREE.BufferGeometry {
  switch (shape) {
    case "crystal": return new THREE.OctahedronGeometry(0.75, 0).scale(1, 1.6, 1);
    case "orb": return new THREE.IcosahedronGeometry(0.62, 1);
    case "star": return new THREE.ExtrudeGeometry(starShape(5, 0.95, 0.42), { depth: 0.28, bevelEnabled: false }).center();
    case "clover": {
      // Four round leaves and a stem, standing up so it reads from the side and from above.
      const leaves = [0, 1, 2, 3].map((k) => new THREE.CylinderGeometry(0.42, 0.42, 0.14, 12).rotateX(Math.PI / 2).translate(Math.cos((k * Math.PI) / 2 + Math.PI / 4) * 0.42, Math.sin((k * Math.PI) / 2 + Math.PI / 4) * 0.42, 0));
      const stem = new THREE.CylinderGeometry(0.06, 0.08, 0.8, 6).translate(0.12, -0.75, 0).rotateZ(-0.2);
      const merged = mergeGeometries([...leaves, stem]) ?? new THREE.SphereGeometry(0.6);
      [...leaves, stem].forEach((part) => part.dispose());
      return merged;
    }
  }
}

/**
 * Things to find at the day's spots: walked into, or tapped on a trail (and from close by when walking).
 * Found ones float up and shrink away. `glow` is the light colour, `body` the solid colour.
 */
export function QuestPickups({ spots, found, onFind, player, groundAt, shape, glow, body, lift = 1.7, beams = true }: {
  spots: readonly QuestSpot[]; found: readonly number[]; onFind: (index: number) => void; player?: PlayerRef; groundAt: GroundAt;
  shape: PickupShape; glow: string; body: string; lift?: number; beams?: boolean;
}) {
  const items = useRef<THREE.InstancedMesh>(null);
  const rings = useRef<THREE.InstancedMesh>(null);
  const sent = useRef(new Set<number>());
  const shown = useRef<number[]>(spots.map((_, k) => (found.includes(k) ? 0 : 1)));
  const geo = useMemo(() => pickupGeometry(shape), [shape]);
  const ringGeo = useMemo(() => new THREE.RingGeometry(1.1, 1.45, 6).rotateX(-Math.PI / 2), []);
  useEffect(() => () => { geo.dispose(); ringGeo.dispose(); }, [geo, ringGeo]);
  const grounds = useMemo(() => spots.map(([x, z]) => groundAt(x, z)), [spots, groundAt]);
  const m4 = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), e = useMemo(() => new THREE.Euler(), []);
  const pos = useMemo(() => new THREE.Vector3(), []), sc = useMemo(() => new THREE.Vector3(), []);
  const beamAt = useMemo<V3[]>(() => (beams ? spots.flatMap(([x, z], k) => (found.includes(k) ? [] : [[x, grounds[k], z] as V3])) : []), [beams, spots, found, grounds]);
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    spots.forEach(([x, z], k) => {
      const gone = found.includes(k), y = grounds[k];
      if (!gone && player && !sent.current.has(k) && Math.hypot(player.current.x - x, player.current.z - z) < COLLECT_REACH) { sent.current.add(k); onFind(k); }
      shown.current[k] = THREE.MathUtils.damp(shown.current[k] ?? 1, gone ? 0 : 1, 6, delta);
      const s = Math.max(0.0001, shown.current[k]);
      e.set(0, t * 1.4 + k, 0); q.setFromEuler(e);
      pos.set(x, y + lift + Math.sin(t * 2 + k) * 0.25 + (1 - s) * 2.5, z); sc.setScalar(s * (1 + Math.sin(t * 4 + k) * 0.05));
      items.current?.setMatrixAt(k, m4.compose(pos, q, sc));
      e.set(0, t * 0.6, 0); q.setFromEuler(e); pos.set(x, y + 0.06, z); sc.setScalar(s);
      rings.current?.setMatrixAt(k, m4.compose(pos, q, sc));
    });
    if (items.current) items.current.instanceMatrix.needsUpdate = true;
    if (rings.current) rings.current.instanceMatrix.needsUpdate = true;
  });
  // On a trail there is no walking: a tap collects. Walking, a tap only counts from close by.
  const tap = (index: number | undefined) => {
    if (index === undefined || found.includes(index) || sent.current.has(index)) return;
    const [x, z] = spots[index];
    if (player && Math.hypot(player.current.x - x, player.current.z - z) > COLLECT_REACH * 3) return;
    sent.current.add(index);
    onFind(index);
  };
  return (
    <group>
      <instancedMesh key={`${shape}:${spots.length}`} ref={items} args={[geo, undefined, spots.length]} frustumCulled={false} onClick={(event) => { event.stopPropagation(); tap(event.instanceId); }}>
        <meshStandardMaterial color={body} emissive={glow} emissiveIntensity={1.8} flatShading toneMapped={false} />
      </instancedMesh>
      <instancedMesh key={`ring:${spots.length}`} ref={rings} args={[ringGeo, undefined, spots.length]} frustumCulled={false}>
        <meshBasicMaterial color={glow} transparent opacity={0.85} toneMapped={false} depthWrite={false} />
      </instancedMesh>
      {beamAt.length ? <LightBeams at={beamAt} colour={glow} width={0.35} height={36} /> : null}
    </group>
  );
}

/** The hint: an arrow at the explorer's feet turning towards a target. */
export function HintArrow({ player, target, groundAt, colour }: { player: PlayerRef; target: QuestSpot; groundAt: GroundAt; colour: string }) {
  const ref = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 1.6); shape.lineTo(0.9, 0.3); shape.lineTo(0.35, 0.3); shape.lineTo(0.35, -1); shape.lineTo(-0.35, -1); shape.lineTo(-0.35, 0.3); shape.lineTo(-0.9, 0.3); shape.closePath();
    return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }) => {
    const mesh = ref.current; if (!mesh) return;
    const { x, z } = player.current, angle = Math.atan2(target[0] - x, target[1] - z);
    const ax = x + Math.sin(angle) * 2.4, az = z + Math.cos(angle) * 2.4;
    mesh.position.set(ax, groundAt(ax, az) + 0.15, az);
    mesh.rotation.y = angle + Math.PI;
    mesh.scale.setScalar(1 + Math.sin(clock.elapsedTime * 6) * 0.12);
  });
  return <mesh ref={ref} geometry={geo}><meshBasicMaterial color={colour} transparent opacity={0.95} toneMapped={false} depthWrite={false} side={THREE.DoubleSide} /></mesh>;
}

/** A villager: one of the world's own citizens standing still, with a gold marker while they need you. */
export function StandingVillager({ at, y, face = 0, look, marker, onTap }: { at: QuestSpot; y: number; face?: number; look: Required<AvatarOutfit>; marker: boolean; onTap: () => void }) {
  const still = useRef(false);
  const mark = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (mark.current) { mark.current.rotation.y = clock.elapsedTime * 2; mark.current.position.y = 3.3 + Math.sin(clock.elapsedTime * 3) * 0.15; } });
  return (
    <group position={[at[0], y + 0.73, at[1]]} rotation={[0, face, 0]} onClick={(event) => { event.stopPropagation(); onTap(); }}>
      <group scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}><ProceduralStudentAvatar avatar={look} movingRef={still} /></group>
      {marker ? <mesh ref={mark} scale={[0.32, 0.5, 0.32]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.6} flatShading toneMapped={false} /></mesh> : null}
    </group>
  );
}

/** Watches the explorer's distance to a spot and reports when they arrive or leave. */
export function NearWatch({ player, at, reach, onChange }: { player?: PlayerRef; at: QuestSpot; reach: number; onChange: (near: boolean) => void }) {
  const near = useRef(false);
  useFrame(() => {
    if (!player) return;
    const now = Math.hypot(player.current.x - at[0], player.current.z - at[1]) < reach;
    if (now !== near.current) { near.current = now; onChange(now); }
  });
  return null;
}

/** A survey point on the Explorer's Map: a pole with a flag and a ring; ticked off once visited. */
export function SurveyFlag({ at, y, colour, visited, onTap }: { at: QuestSpot; y: number; colour: string; visited: boolean; onTap?: () => void }) {
  const flag = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (flag.current) flag.current.rotation.y = Math.sin(clock.elapsedTime * 2.4 + at[0]) * 0.25; });
  const tint = visited ? "#7dff8a" : colour;
  return (
    <group position={[at[0], y, at[1]]} onClick={onTap ? (event) => { event.stopPropagation(); onTap(); } : undefined}>
      <mesh position={[0, 2.2, 0]}><cylinderGeometry args={[0.09, 0.11, 4.4, 6]} /><meshStandardMaterial color="#f6e7c1" roughness={0.6} /></mesh>
      <mesh ref={flag} position={[0, 3.7, 0]}>
        <boxGeometry args={[0.06, 1, 1.6]} />
        <meshStandardMaterial color={tint} emissive={tint} emissiveIntensity={0.9} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.6, 2.1, 24]} /><meshBasicMaterial color={tint} transparent opacity={0.8} toneMapped={false} depthWrite={false} /></mesh>
      {/* A big invisible target, so a tap on a trail is easy to land. */}
      {onTap ? <mesh position={[0, 2, 0]} visible={false}><cylinderGeometry args={[1.8, 1.8, 4.5, 8]} /><meshBasicMaterial /></mesh> : null}
    </group>
  );
}

/** The Sealed Gate: two rune pillars, a lintel and a glowing door that sinks into the ground once opened. */
export function RuneGate({ at, y, face, colour, open, onTap }: { at: QuestSpot; y: number; face: number; colour: string; open: boolean; onTap?: () => void }) {
  const door = useRef<THREE.Mesh>(null);
  const lowered = useRef(open ? 1 : 0);
  useFrame((_, delta) => {
    lowered.current = THREE.MathUtils.damp(lowered.current, open ? 1 : 0, 1.6, delta);
    if (door.current) { door.current.position.y = 2.6 - lowered.current * 5.4; door.current.visible = lowered.current < 0.98; }
  });
  const stone = "#6b6f8a";
  return (
    <group position={[at[0], y, at[1]]} rotation={[0, face, 0]} onClick={onTap ? (event) => { event.stopPropagation(); onTap(); } : undefined}>
      {[-2.6, 2.6].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 2.9, 0]}><boxGeometry args={[1.3, 5.8, 1.3]} /><meshStandardMaterial color={stone} roughness={0.9} flatShading /></mesh>
          <mesh position={[0, 3.6, 0.67]}><octahedronGeometry args={[0.38, 0]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={1.6} toneMapped={false} /></mesh>
        </group>
      ))}
      <mesh position={[0, 6.2, 0]}><boxGeometry args={[6.9, 1, 1.5]} /><meshStandardMaterial color={stone} roughness={0.9} flatShading /></mesh>
      <mesh ref={door} position={[0, 2.6, 0]}>
        <boxGeometry args={[3.9, 5.2, 0.5]} />
        <meshStandardMaterial color="#2a1f4d" emissive="#4c1d95" emissiveIntensity={0.45} roughness={0.6} flatShading />
        {/* The seal's rune ring, on both faces. */}
        {[0.27, -0.27].map((z) => (
          <group key={z} position={[0, 0.3, z]}>
            <mesh><torusGeometry args={[1.05, 0.11, 6, 24]} /><meshBasicMaterial color={colour} toneMapped={false} /></mesh>
            <mesh rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.7, 0.7, 0.04]} /><meshBasicMaterial color={colour} toneMapped={false} /></mesh>
          </group>
        ))}
      </mesh>
    </group>
  );
}

/* ───────────── Villagers' lost things (simple shapes) ───────────── */

export type LostThing = "ruler" | "hammer" | "clipboard" | "coin" | "telescope";

/** A villager's lost thing, spinning slowly above the ground with a gold glow. */
export function LostThingMesh({ kind, at }: { kind: LostThing; at: V3 }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (ref.current) { ref.current.rotation.y = clock.elapsedTime * 1.2; ref.current.position.y = at[1] + Math.sin(clock.elapsedTime * 2) * 0.2; } });
  const glow = <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.1} toneMapped={false} />;
  return (
    <group ref={ref} position={at}>
      {kind === "ruler" ? (
        <group rotation={[0, 0, 0.5]}>
          <mesh><boxGeometry args={[2.4, 0.42, 0.1]} />{glow}</mesh>
          {[-1, -0.6, -0.2, 0.2, 0.6, 1].map((x, k) => <mesh key={x} position={[x, 0.12 - (k % 2) * 0.05, 0.06]}><boxGeometry args={[0.05, k % 2 ? 0.14 : 0.24, 0.02]} /><meshBasicMaterial color="#3a2600" /></mesh>)}
        </group>
      ) : kind === "hammer" ? (
        <group rotation={[0, 0, 0.4]}>
          <mesh position={[0, -0.3, 0]}><cylinderGeometry args={[0.09, 0.11, 1.8, 8]} /><meshStandardMaterial color="#8b5a2b" roughness={0.7} /></mesh>
          <mesh position={[0, 0.65, 0]}><boxGeometry args={[1.1, 0.42, 0.42]} />{glow}</mesh>
        </group>
      ) : kind === "clipboard" ? (
        <group>
          <mesh><boxGeometry args={[1.3, 1.7, 0.08]} /><meshStandardMaterial color="#b77b3d" roughness={0.8} /></mesh>
          <mesh position={[0, -0.08, 0.05]}><boxGeometry args={[1.1, 1.35, 0.02]} /><meshStandardMaterial color="#fffdf5" emissive="#fff7da" emissiveIntensity={0.5} /></mesh>
          {[0.35, 0.1, -0.15, -0.4].map((y) => <mesh key={y} position={[-0.05, y, 0.07]}><boxGeometry args={[0.8, 0.05, 0.01]} /><meshBasicMaterial color="#ef4444" /></mesh>)}
          <mesh position={[0, 0.8, 0.07]}><boxGeometry args={[0.5, 0.18, 0.1]} />{glow}</mesh>
        </group>
      ) : kind === "coin" ? (
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.7, 0.7, 0.14, 24]} />{glow}</mesh>
      ) : (
        <group rotation={[0, 0, 0.45]}>
          <mesh><cylinderGeometry args={[0.2, 0.3, 1.9, 12]} />{glow}</mesh>
          <mesh position={[0, 1.02, 0]}><cylinderGeometry args={[0.24, 0.24, 0.16, 12]} /><meshStandardMaterial color="#1e293b" /></mesh>
          <mesh position={[0, -0.6, 0]} rotation={[0, 0, 0]}><torusGeometry args={[0.32, 0.05, 6, 16]} /><meshStandardMaterial color="#a7e9ff" emissive="#a7e9ff" emissiveIntensity={0.8} toneMapped={false} /></mesh>
        </group>
      )}
    </group>
  );
}
