"use client";
// Play places (mockup): a burst of confetti for a hole in one or a strike. One instanced draw; it only
// does any work for the few seconds after a burst. (Mini Golf and Bowling share it; it would sit well
// in the play kit.)
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Color, DoubleSide, Euler, Matrix4, Quaternion, Vector3, type InstancedMesh } from "three";

export type ConfettiBurst = (at: readonly [number, number, number], power?: number) => void;

const COUNT = 90;
const COLOURS = ["#ff4fd8", "#3fe6ff", "#ffcc33", "#83e300", "#ff5e57", "#9a63ff", "#ffffff"];

/** Hand it a ref; call `burstRef.current?.(at)` to fire. */
export function Confetti({ burstRef }: { burstRef: MutableRefObject<ConfettiBurst | null> }) {
  const mesh = useRef<InstancedMesh>(null);
  const live = useRef(0);
  const bits = useRef({ pos: new Float32Array(COUNT * 3), vel: new Float32Array(COUNT * 3), spin: new Float32Array(COUNT * 3) });
  const scratch = useMemo(() => ({ m: new Matrix4(), q: new Quaternion(), e: new Euler(), p: new Vector3(), s: new Vector3(1, 1, 1) }), []);

  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const colour = new Color();
    for (let i = 0; i < COUNT; i++) { m.setColorAt(i, colour.set(COLOURS[i % COLOURS.length])); m.setMatrixAt(i, scratch.m.makeScale(0, 0, 0)); }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.instanceMatrix.needsUpdate = true;
    burstRef.current = (at, power = 1) => {
      const { pos, vel, spin } = bits.current;
      for (let i = 0; i < COUNT; i++) {
        const a = Math.random() * Math.PI * 2, up = 4 + Math.random() * 4;
        pos.set([at[0], at[1], at[2]], i * 3);
        vel.set([Math.cos(a) * (1 + Math.random() * 2.5) * power, up * power, Math.sin(a) * (1 + Math.random() * 2.5) * power], i * 3);
        spin.set([Math.random() * 6, Math.random() * 6, Math.random() * 6], i * 3);
      }
      live.current = 3.2;
      m.visible = true;
    };
    return () => { burstRef.current = null; };
  }, [burstRef, scratch]);

  useFrame(({ clock }, raw) => {
    const m = mesh.current;
    if (!m || live.current <= 0) return;
    const dt = Math.min(raw, 1 / 20);
    live.current -= dt;
    const t = clock.elapsedTime, { pos, vel, spin } = bits.current;
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3;
      // Gravity, then air: the bits flutter down slowly.
      vel[k + 1] -= 9 * dt;
      const drag = vel[k + 1] < 0 ? 4 : 0.6;
      vel[k] -= vel[k] * drag * 0.3 * dt; vel[k + 2] -= vel[k + 2] * drag * 0.3 * dt;
      if (vel[k + 1] < -1.4) vel[k + 1] = -1.4;
      pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
      const fade = Math.min(1, live.current / 0.6);
      scratch.e.set(spin[k] * t, spin[k + 1] * t, spin[k + 2] * t);
      scratch.s.setScalar(fade);
      m.setMatrixAt(i, scratch.m.compose(scratch.p.set(pos[k], pos[k + 1], pos[k + 2]), scratch.q.setFromEuler(scratch.e), scratch.s));
    }
    m.instanceMatrix.needsUpdate = true;
    if (live.current <= 0) m.visible = false;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false} visible={false}>
      <planeGeometry args={[0.16, 0.1]} />
      <meshBasicMaterial side={DoubleSide} toneMapped={false} />
    </instancedMesh>
  );
}
