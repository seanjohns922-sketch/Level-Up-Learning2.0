"use client";
// BMX Track play (mockup): what the play adds to the catalogue track: level 1's dirt loop back round,
// the tabletop jumps (built from the same heights the bike rides), a start and finish arch, and the
// start lights (its own on levels 1 and 2; on levels 3 and 4 drawn over the model's start tower).
import { useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { Block } from "@/components/world3d/premium-homes/HomeKit";
import { RibbonTrack } from "@/components/world3d/premium-items/CatalogueKit";
import { HILL, JUMP_LINE_HEIGHT, surface, type Course } from "./bmx-track-course";

const DIRT_DARK = "#a8653a", DIRT_TOP = "#dd9a62", JUMP_TOP = "#e7aa72", JUMP_SIDE = "#b8743f";
export const LIGHT_COLOURS = ["#ff3b4e", "#ffb02e", "#4dff8a"] as const;

/** A point, side and height along the loop at fraction u (between the course's samples). */
function sampleAt(course: Course, u: number) {
  const n = course.points.length - 1, f = (((u % 1) + 1) % 1) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
  const lerp = (a: number, b: number) => a + (b - a) * t;
  return {
    p: course.points[i].clone().lerp(course.points[i + 1], t),
    side: course.sides[i].clone().lerp(course.sides[i + 1], t).normalize(),
    tangent: course.tangents[i].clone().lerp(course.tangents[i + 1], t).normalize(),
    h: lerp(course.heights[i], course.heights[i + 1]),
    tilt: lerp(course.tilts[i], course.tilts[i + 1]),
  };
}

/** The tabletops: a raised strip over the riding line whose top is exactly the height the bike rides. */
function Jumps({ course }: { course: Course }) {
  const geometry = useMemo(() => {
    const positions: number[] = [], index: number[] = [], colours: number[] = [];
    const top = new THREE.Color(JUMP_TOP), wall = new THREE.Color(JUMP_SIDE);
    const half = course.ride + 0.15;
    for (const jump of course.jumps) {
      const total = jump.up + jump.top + jump.down, steps = Math.ceil(total / 0.12);
      const base = positions.length / 3;
      for (let k = 0; k <= steps; k++) {
        const s = jump.from + (total * k) / steps, u = s / course.length;
        const { p, side } = sampleAt(course, u);
        // Heights straight from the ride's own ground, so what you see is what you ride.
        const at = (offset: number) => surface(course, p.x + side.x * offset, p.z + side.z * offset).y;
        const add = (offset: number, y: number, c: THREE.Color) => { positions.push(p.x + side.x * offset, y, p.z + side.z * offset); colours.push(c.r, c.g, c.b); };
        const lowL = at(-half - 0.2) - 0.05, lowR = at(half + 0.2) - 0.05;
        add(-half, lowL, wall); add(-half, at(-half + 0.01), top); add(half, at(half - 0.01), top); add(half, lowR, wall);
      }
      for (let k = 0; k < steps; k++) {
        const a = base + k * 4, b = a + 4;
        for (let c = 0; c < 3; c++) index.push(a + c, b + c, a + c + 1, a + c + 1, b + c, b + c + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }, [course]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.95} side={THREE.DoubleSide} /></mesh>;
}

/** Three lamps in a black box, facing back down the track at the rider. */
function Lamps({ lampRefs, r = 0.17 }: { lampRefs: MutableRefObject<(THREE.MeshStandardMaterial | null)[]>; r?: number }) {
  return (
    <group>
      {LIGHT_COLOURS.map((c, i) => (
        <mesh key={c} position={[0, 0.45 - i * 0.45, 0]}>
          <sphereGeometry args={[r, 14, 10]} />
          <meshStandardMaterial ref={(m) => { lampRefs.current[i] = m; }} color={c} emissive={c} emissiveIntensity={0.15} />
        </mesh>
      ))}
    </group>
  );
}

const SQUARE_COLOURS = [new THREE.Color("#ffffff"), new THREE.Color("#1d1f22")];
/** Chequer squares in one draw: each spot is x, y, z and 0 for white or 1 for black. */
function Squares({ size, spots }: { size: [number, number, number]; spots: [number, number, number, number][] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    spots.forEach(([x, y, z, c], i) => { mesh.setMatrixAt(i, m.makeTranslation(x, y, z)); mesh.setColorAt(i, SQUARE_COLOURS[c]); });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [spots]);
  return <instancedMesh ref={ref} args={[undefined, undefined, spots.length]} receiveShadow><boxGeometry args={size} /><meshStandardMaterial roughness={0.7} /></instancedMesh>;
}

/** The start and finish arch over the lap line: chequered banner, and the lights hanging from it on the small tracks. */
function Arch({ course, lampRefs, lit }: { course: Course; lampRefs: MutableRefObject<(THREE.MeshStandardMaterial | null)[]>; lit: boolean }) {
  const { p, tangent } = sampleAt(course, course.lapAt);
  const ground = surface(course, p.x, p.z).y, span = course.outer + 0.5;
  const heading = Math.atan2(tangent.x, tangent.z);
  const squares = 10, size = (span * 2) / squares;
  return (
    <group position={[p.x, 0, p.z]} rotation={[0, heading, 0]}>
      {[-1, 1].map((s) => <Block key={s} size={[0.22, 3.4, 0.22]} pos={[s * span, ground + 1.7, 0]} color="#2b313b" r={0.05} />)}
      <Block size={[span * 2 + 0.4, 0.62, 0.16]} pos={[0, ground + 3.25, 0]} color="#ffffff" r={0.06} />
      <Squares size={[size, 0.27, 0.18]} spots={Array.from({ length: squares }, (_, i) => [-span + size * (i + 0.5), ground + 3.25 + (i % 2 ? 0.14 : -0.14), 0, 1])} />
      {/* A chequered line across the dirt, following its shape. */}
      <Squares size={[size, 0.03, 0.3]} spots={Array.from({ length: squares }, (_, i) => {
        const x = -span + size * (i + 0.5), y = surface(course, p.x + Math.cos(heading) * x, p.z - Math.sin(heading) * x).y;
        return [x, y + 0.02, 0, i % 2];
      })} />
      {lit ? <group position={[0, ground + 2.35, -0.05]}><Block size={[0.5, 1.5, 0.3]} pos={[0, 0, 0.05]} color="#1d1f22" r={0.08} /><group position={[0, 0, -0.14]}><Lamps lampRefs={lampRefs} /></group></group> : null}
    </group>
  );
}

export function TrackExtras({ course, lampRefs }: { course: Course; lampRefs: MutableRefObject<(THREE.MeshStandardMaterial | null)[]> }) {
  const dirt = useMemo(() => () => JUMP_LINE_HEIGHT, []), line = useMemo(() => () => JUMP_LINE_HEIGHT + 0.03, []);
  const gateY = course.level === 4 ? 3.9 : 2.9;
  return (
    <group>
      {course.level === 1 ? <group>
        <RibbonTrack curve={course.curve} width={course.outer * 2} height={dirt} color={DIRT_DARK} samples={course.points.length - 1} />
        <RibbonTrack curve={course.curve} width={course.ride * 2} height={line} color={DIRT_TOP} samples={course.points.length - 1} />
      </group> : null}
      {course.jumps.length ? <Jumps course={course} /> : null}
      <Arch course={course} lampRefs={lampRefs} lit={!course.hill} />
      {/* Levels 3 and 4: lamps drawn just over the model's own, on its start tower. */}
      {course.hill ? <group position={[HILL.x + 3.2 / 2 + 0.4, gateY + 1.2, HILL.z - HILL.run / 2 - 0.2 + 0.16]}><Lamps lampRefs={lampRefs} r={0.18} /></group> : null}
    </group>
  );
}
