"use client";
// Small moving life for the valley: autumn leaves drifting down, fish leaping
// in the river. Each is one or two draw calls.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { hash01 } from "@/components/world3d/three-build-utils";
import { AUTUMN } from "./StatKit";
import type { V3 } from "./StatLayout";

/** Autumn leaves tumbling down through the air in a box, looping forever (one instanced mesh). */
export function DriftingLeaves({ area, count = 260, top = 18 }: { area: [number, number, number, number]; count?: number; top?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const leaves = useMemo(() => Array.from({ length: count }, (_, i) => ({ x: area[0] + hash01(i, 1) * (area[1] - area[0]), z: area[2] + hash01(i, 2) * (area[3] - area[2]), phase: hash01(i, 3), speed: 0.6 + hash01(i, 4) * 0.7, sway: 0.8 + hash01(i, 5) * 1.6, spin: 1 + hash01(i, 6) * 3 })), [area, count]);
  const geo = useMemo(() => { const g = new THREE.CircleGeometry(0.16, 5); g.scale(1, 1.6, 1); return g; }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    const m = mesh.current; if (!m) return;
    leaves.forEach((_, i) => m.setColorAt(i, new THREE.Color(AUTUMN[i % AUTUMN.length])));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [leaves]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }) => {
    const m = mesh.current; if (!m) return;
    const t = clock.elapsedTime;
    leaves.forEach((l, i) => {
      const f = (t * l.speed * 0.05 + l.phase) % 1, y = top * (1 - f);
      dummy.position.set(l.x + Math.sin(t * 0.7 + i) * l.sway + f * 6, y, l.z + Math.cos(t * 0.5 + i * 1.3) * l.sway);
      dummy.rotation.set(t * l.spin + i, t * 0.7 * l.spin, Math.sin(t * 2 + i) * 0.8);
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[geo, undefined, count]} frustumCulled={false}><meshStandardMaterial side={THREE.DoubleSide} roughness={0.7} /></instancedMesh>;
}

/** Fish that leap out of the river now and then, each leaving a ripple ring. They face the way they jump. */
export function LeapingFish({ spots }: { spots: { at: V3; dir: number }[] }) {
  const fish = useRef<(THREE.Group | null)[]>([]), rings = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => spots.forEach((s, i) => {
    const period = 5 + (i % 3) * 1.7, t = ((clock.elapsedTime + i * 2.3) % period) / 1.1, f = fish.current[i], r = rings.current[i];
    const jumping = t < 1;
    if (f) { f.visible = jumping; if (jumping) { f.position.set(s.at[0] + Math.cos(s.dir) * (t - 0.5) * 2.2, s.at[1] + Math.sin(t * Math.PI) * 1.3, s.at[2] + Math.sin(s.dir) * (t - 0.5) * 2.2); f.rotation.set(0, -s.dir, (0.5 - t) * 2.4); } }
    if (r) { const rt = t - 1; r.visible = rt > 0 && rt < 1; r.scale.setScalar(0.3 + rt * 1.6); (r.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - rt); }
  }));
  return <>{spots.map((s, i) => (
    <group key={i}>
      <group ref={(g) => { fish.current[i] = g; }}>
        <mesh scale={[0.5, 0.18, 0.2]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color={i % 2 ? "#ff8a3d" : "#e9e2d0"} roughness={0.4} /></mesh>
        <mesh position={[-0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.3]}><coneGeometry args={[0.18, 0.3, 4]} /><meshStandardMaterial color="#ff6a2b" /></mesh>
      </group>
      <mesh ref={(m) => { rings.current[i] = m; }} position={[s.at[0] + Math.cos(s.dir) * 1.1, s.at[1] + 0.03, s.at[2] + Math.sin(s.dir) * 1.1]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.5, 0.62, 24]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.6} depthWrite={false} /></mesh>
    </group>
  ))}</>;
}
