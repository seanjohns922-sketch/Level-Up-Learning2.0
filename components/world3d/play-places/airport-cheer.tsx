"use client";
// Play places (mockup): a burst of confetti for a cheer (a landing, a finished race). One instanced
// mesh, hidden when not bursting. Shared by the airport and the BMX track; it could move to play-kit.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";

/** Set `at` to the clock time and `origin` to where it bursts; the confetti does the rest. */
export type CheerBurst = { at: number; origin: THREE.Vector3 };
export const newCheer = (): CheerBurst => ({ at: -100, origin: new THREE.Vector3() });

const COLOURS = ["#ff4fd8", "#3fe6ff", "#ffcc33", "#83E300", "#ff5e57", "#9a63ff"].map((c) => new THREE.Color(c));
const COUNT = 70, LIFE = 3;

export function Confetti({ burstRef, size = 1 }: { burstRef: MutableRefObject<CheerBurst>; size?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const bits = useMemo(() => Array.from({ length: COUNT }, (_, i) => {
    const a = (i / COUNT) * Math.PI * 2 * 7.3, up = 6 + ((i * 37) % 11) * 0.6, out = 2 + ((i * 13) % 7) * 0.5;
    return { vx: Math.cos(a) * out, vy: up, vz: Math.sin(a) * out, spin: 3 + (i % 5) };
  }), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const coloured = useRef(false);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.elapsedTime - burstRef.current.at;
    mesh.visible = t >= 0 && t < LIFE;
    if (!mesh.visible) return;
    if (!coloured.current) { bits.forEach((_, i) => mesh.setColorAt(i, COLOURS[i % COLOURS.length])); if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; coloured.current = true; }
    const o = burstRef.current.origin;
    bits.forEach((b, i) => {
      // Up and out, then a slow flutter down (air drag keeps it floating).
      const fall = Math.max(0, t - 0.6);
      dummy.position.set(o.x + b.vx * size * Math.min(t, 1.2), o.y + b.vy * size * Math.min(t, 0.6) - 1.8 * size * fall * fall, o.z + b.vz * size * Math.min(t, 1.2));
      dummy.rotation.set(t * b.spin, t * b.spin * 0.7, 0);
      dummy.scale.setScalar(size * (1 - t / LIFE * 0.5));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, COUNT]} frustumCulled={false} visible={false}><boxGeometry args={[0.22, 0.04, 0.14]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>;
}
