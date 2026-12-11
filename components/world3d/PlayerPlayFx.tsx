"use client";
// Little effects round the explorer at play: splashes and sparks from one shared pool of particles (a single
// draw call, cheap on old iPads), and a trick callout with the session's score over their head.
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/** A puff of particles thrown out from a point. */
export type ParticleBurst = {
  x: number; y: number; z: number;
  count: number; colour: string;
  /** Sideways speed (metres a second) and upward speed. */
  speed: number; up: number;
  /** Seconds each particle lasts, and its size in metres. */
  life: number; size: number;
  /** Pull downwards (metres a second squared); sparks fall fast, spray floats. */
  gravity: number;
};
export type PlayParticles = { burst: (burst: ParticleBurst) => void };

const POOL = 48;
type Particle = { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; gravity: number; shown: boolean };

/** The shared particle pool; `handleRef` gets a `burst` to throw some out. */
export function PlayerParticles({ handleRef }: { handleRef: React.MutableRefObject<PlayParticles | null> }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const particles = useMemo(() => Array.from({ length: POOL }, (): Particle => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 1, life: 1, size: 0, gravity: 0, shown: false })), []);
  const scratch = useMemo(() => ({ matrix: new THREE.Matrix4(), colour: new THREE.Color(), hidden: new THREE.Matrix4().makeScale(0, 0, 0) }), []);
  const next = useRef(0);

  // Every particle starts hidden, with a colour slot each, before the first frame draws.
  useLayoutEffect(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    instanced.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3).fill(1), 3);
    for (let i = 0; i < POOL; i++) instanced.setMatrixAt(i, scratch.hidden);
    instanced.instanceMatrix.needsUpdate = true;
  }, [scratch]);

  useEffect(() => {
    handleRef.current = {
      burst: ({ x, y, z, count, colour, speed, up, life, size, gravity }) => {
        const instanced = mesh.current;
        if (!instanced) return;
        scratch.colour.set(colour);
        for (let n = 0; n < count; n++) {
          const index = next.current++ % POOL, angle = Math.random() * Math.PI * 2, out = speed * (0.4 + Math.random() * 0.6);
          Object.assign(particles[index], { x, y, z, vx: Math.cos(angle) * out, vz: Math.sin(angle) * out, vy: up * (0.6 + Math.random() * 0.5), age: 0, life: life * (0.7 + Math.random() * 0.5), size, gravity, shown: true });
          instanced.setColorAt(index, scratch.colour);
        }
        if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
      },
    };
    return () => { handleRef.current = null; };
  }, [handleRef, particles, scratch]);

  useFrame((_, rawDelta) => {
    const instanced = mesh.current;
    if (!instanced) return;
    const delta = Math.min(rawDelta, 0.05);
    let changed = false;
    particles.forEach((particle, index) => {
      if (!particle.shown) return;
      changed = true;
      particle.age += delta;
      if (particle.age >= particle.life) {
        particle.shown = false;
        instanced.setMatrixAt(index, scratch.hidden);
        return;
      }
      particle.vy -= particle.gravity * delta;
      particle.x += particle.vx * delta; particle.y += particle.vy * delta; particle.z += particle.vz * delta;
      const scale = particle.size * Math.sqrt(1 - particle.age / particle.life);
      instanced.setMatrixAt(index, scratch.matrix.makeScale(scale, scale, scale).setPosition(particle.x, particle.y, particle.z));
    });
    if (changed) instanced.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, POOL]} frustumCulled={false} renderOrder={4}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/** Shows a trick's name (and its points, added to the session's score) over the explorer. */
export type PlayCalloutShow = (title: string, points: number) => void;
/** How long a callout stays up, in milliseconds. */
const CALLOUT_MS = 1900;

/** The trick callout and the session's score, floating over the explorer's head. */
export function PlayerTrickCallout({ showRef, height }: { showRef: React.MutableRefObject<PlayCalloutShow | null>; height: number }) {
  const [callout, setCallout] = useState<{ title: string; points: number; score: number; id: number; showing: boolean } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    showRef.current = (title, points) => setCallout((last) => ({ title, points, score: (last?.score ?? 0) + points, id: (last?.id ?? 0) + 1, showing: true }));
    return () => { showRef.current = null; };
  }, [showRef]);
  const id = callout?.id;
  useEffect(() => {
    if (id === undefined) return;
    card.current?.animate([{ transform: "scale(.6)", opacity: 0 }, { transform: "scale(1.12)", opacity: 1, offset: 0.35 }, { transform: "scale(1)", opacity: 1 }], { duration: 320, easing: "ease-out" });
    const timer = window.setTimeout(() => setCallout((last) => last && last.id === id ? { ...last, showing: false } : last), CALLOUT_MS);
    return () => window.clearTimeout(timer);
  }, [id]);
  if (!callout?.showing) return null;
  return (
    <Html position={[0, height, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
      <div ref={card} role="status" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, whiteSpace: "nowrap", fontFamily: "inherit", userSelect: "none" }}>
        <span style={{ fontSize: 26, fontWeight: 900, letterSpacing: 0.5, color: "#fff", textShadow: "0 2px 0 #b0168f, 0 0 14px rgba(255,79,216,.75)" }}>{callout.title}</span>
        <span style={{ fontSize: 13, fontWeight: 800, color: "#1b1030", background: "#ffe14d", borderRadius: 999, padding: "2px 10px", boxShadow: "0 2px 8px rgba(0,0,0,.3)" }}>
          {callout.points > 0 ? `+${callout.points} · ` : ""}Tricks {callout.score}
        </span>
      </div>
    </Html>
  );
}
