"use client";
// BMX Track (play places mockup): what stands round the dirt. Repeated props (flags, floodlights, trees,
// seats and the crowd) are instanced, so each kind is one draw however many there are. Also the start
// and finish arch, and the start lights (on the arch on levels 1 and 2, beside the start gate on 3 and 4).
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type MutableRefObject, type ReactNode } from "react";
import * as THREE from "three";
import { Block } from "@/components/world3d/premium-homes/HomeKit";
import { ChaseBulbs, Live, rectangleBulbs } from "@/components/world3d/premium-items/CatalogueKit";
import { clearOfDirt, footAt, loopAt, surface, type Course } from "./bmx-track-course";

export const LIGHT_COLOURS = ["#ff3b4e", "#ffb02e", "#4dff8a"] as const;
export const NEON_PINK = "#ff4fd8", NEON_CYAN = "#3fe6ff", SUN = "#ffcc33";
export const PLAY = { red: "#ff5e57", blue: "#4c8dff", purple: "#9a63ff", teal: "#22c3b3" } as const;
const FLAG_COLOURS = [PLAY.red, SUN, PLAY.blue, PLAY.teal, PLAY.purple, NEON_PINK];
const SHIRTS = ["#ff5e57", "#4c8dff", "#ffcc33", "#22c3b3", "#9a63ff", "#ff9f45", "#ffffff", "#83e300"];

type V3 = [number, number, number];
/** One copy of an instanced prop: where it stands, how it is turned and sized, and its colour. */
export type Copy = { pos: V3; rotY?: number; tilt?: number; scale?: V3; colour?: string };

/** Many copies of one shape in a single draw. */
export function Many({ copies, shadow = true, children }: { copies: Copy[]; shadow?: boolean; children: ReactNode }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    copies.forEach((copy, i) => {
      q.setFromEuler(e.set(copy.tilt ?? 0, copy.rotY ?? 0, 0, "YXZ"));
      mesh.setMatrixAt(i, m.compose(p.set(...copy.pos), q, copy.scale ? s.set(...copy.scale) : s.set(1, 1, 1)));
      if (copy.colour) mesh.setColorAt(i, c.set(copy.colour));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [copies]);
  if (!copies.length) return null;
  return <instancedMesh ref={ref} args={[undefined, undefined, copies.length]} castShadow={shadow} receiveShadow>{children}</instancedMesh>;
}

/* ───────── Start lights ───────── */
/** Three lamps in a column; the ride lights them red, amber, green through `lampRefs`. */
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

/** Where the start lights' box stands: beside the start gate (levels 3 and 4) or on the arch's left post. */
export function lampsAt(course: Course): { pos: V3; heading: number } {
  const hill = course.hill;
  if (hill) {
    // Just past the gate on its right, facing across the deck at the rider (and the camera, which watches from the left).
    const lx = Math.cos(hill.heading), lz = -Math.sin(hill.heading), fx = Math.sin(hill.heading), fz = Math.cos(hill.heading);
    const side = -(course.outer + 0.45), on = 0.5;
    return { pos: [hill.x + lx * side + fx * on, hill.h + 1.3, hill.z + lz * side + fz * on], heading: hill.heading + Math.PI / 2 };
  }
  const a = archFrame(course);
  return { pos: [a.x + a.lx * (a.span - 0.36), a.ground + 2.1, a.z + a.lz * (a.span - 0.36)], heading: a.heading + Math.PI };
}

/** The lamps the ride lights (drawn over the model's dark box). */
export function StartLamps({ course, lampRefs }: { course: Course; lampRefs: MutableRefObject<(THREE.MeshStandardMaterial | null)[]> }) {
  const { pos, heading } = lampsAt(course);
  return <group position={pos} rotation={[0, heading, 0]}><group position={[0, 0, 0.17]}><Lamps lampRefs={lampRefs} r={0.18} /></group></group>;
}

/** The start lights' box, dark until the ride lights it. */
export function LampBox({ course }: { course: Course }) {
  const { pos, heading } = lampsAt(course);
  // A post from the box down to whatever ground is below it.
  const post = pos[1] - 0.75 - surface(course, pos[0], pos[2], pos[1] - 1).y;
  return (
    <group position={pos} rotation={[0, heading, 0]}>
      <Block size={[0.5, 1.5, 0.3]} pos={[0, 0, 0]} color="#1d1f22" r={0.08} />
      <Block size={[0.12, post, 0.12]} pos={[0, -0.75 - post / 2, 0]} color="#2b313b" r={0.03} />
    </group>
  );
}

/** The start gate across the top of the hill: it drops forward, flat, as the race starts (`open` 0 to 1). */
export function StartGate({ course, openRef }: { course: Course; openRef?: MutableRefObject<number> }) {
  const hinge = useRef<THREE.Group>(null);
  const hill = course.hill!, width = course.outer * 2 - 0.3;
  useFrame(() => { if (hinge.current && openRef) hinge.current.rotation.x = openRef.current * (Math.PI / 2); });
  return (
    <group position={[hill.x, hill.h, hill.z]} rotation={[0, hill.heading, 0]}>
      <group ref={hinge} position={[0, 0.02, 0.1]}>
        <Block size={[width, 0.55, 0.08]} pos={[0, 0.28, 0]} color={SUN} r={0.03} />
        <Block size={[width, 0.08, 0.1]} pos={[0, 0.5, 0]} color="#1d1f22" r={0.02} />
      </group>
    </group>
  );
}

/* ───────── The start and finish arch ───────── */
/** Height of the arch's banner above the dirt: over the chase camera's line (it rides about 4 m up). */
const ARCH_TOP = 5.4;
function archFrame(course: Course) {
  const at = loopAt(course, course.lapAt), main = course.paths[0];
  const i = Math.round(course.lapAt * (main.n - 1));
  const span = Math.max(footAt(course, main, i, 1), footAt(course, main, i, -1)) + 0.4;
  return { ...at, span, ground: surface(course, at.x, at.z).y, lx: -at.sx, lz: -at.sz };
}

const CHEQUER = [new THREE.Color("#ffffff"), new THREE.Color("#1d1f22")];
/** The start and finish arch over the lap line: tall posts, a chequered banner, and (in the arena) chasing bulbs. */
export function Arch({ course, night, arena }: { course: Course; night: boolean; arena: boolean }) {
  const a = archFrame(course), span = a.span, top = ARCH_TOP + (arena ? 1 : 0);
  const squares = Math.round(span * 2 / 0.6), size = (span * 2) / squares;
  const banner = useMemo<Copy[]>(() => Array.from({ length: squares * 2 }, (_, k) => {
    const i = k % squares, row = Math.floor(k / squares);
    return { pos: [-span + size * (i + 0.5), top + (row ? 0.17 : -0.17), 0], colour: CHEQUER[(i + row) % 2].getStyle() };
  }), [span, size, squares, top]);
  return (
    <group position={[a.x, a.ground, a.z]} rotation={[0, a.heading, 0]}>
      {[-1, 1].map((s) => <Block key={s} size={[0.34, top + 0.4, 0.34]} pos={[s * (span + 0.2), (top + 0.4) / 2 - 0.2, 0]} color={arena ? "#22202e" : "#2b313b"} r={0.06} />)}
      <Block size={[span * 2 + 0.8, 0.9, 0.2]} pos={[0, top, -0.02]} color="#ffffff" r={0.06} />
      <Many copies={banner} shadow={false}><boxGeometry args={[size, 0.34, 0.24]} /><meshStandardMaterial roughness={0.7} /></Many>
      {arena ? <Live position={[0, top, 0.16]}><ChaseBulbs points={rectangleBulbs(span * 2 + 0.6, 1.1, 0.4)} night={night} colours={[NEON_CYAN, NEON_PINK]} r={0.08} /></Live> : null}
    </group>
  );
}

/* ───────── Flags round the berms ───────── */
/** Spots along the outside of every berm (and, for `straights`, beside the straights too), clear of the dirt. */
function flagSpots(course: Course, every: number, straights: boolean): Copy[] {
  const main = course.paths[0], step = main.length / (main.n - 1), out: Copy[] = [];
  let last = -Infinity, k = 0;
  for (let i = 0; i < main.n - 1; i++) {
    const s = i * step, berm = Math.abs(main.tilt[i]) > 0.3;
    if ((!berm && !straights) || s - last < every) continue;
    const side = berm ? Math.sign(main.tilt[i]) : (k % 2 ? 1 : -1);
    const d = side * (footAt(course, main, i, side) + 1.1);
    const x = main.px[i] + main.sx[i] * d, z = main.pz[i] + main.sz[i] * d;
    if (!clearOfDirt(course, x, z, 0.9)) continue;
    out.push({ pos: [x, 0, z], rotY: Math.atan2(main.sz[i], -main.sx[i]), colour: FLAG_COLOURS[k++ % FLAG_COLOURS.length] });
    last = s;
  }
  return out;
}

/** Pennant flags on poles round the track. */
export function Flags({ course, every = 7, straights = false }: { course: Course; every?: number; straights?: boolean }) {
  const spots = useMemo(() => flagSpots(course, every, straights), [course, every, straights]);
  const poles = useMemo(() => spots.map((s): Copy => ({ pos: [s.pos[0], 1.6, s.pos[2]] })), [spots]);
  const flags = useMemo(() => spots.map((s): Copy => ({ pos: [s.pos[0] + Math.sin(s.rotY ?? 0) * 0.45, 2.75, s.pos[2] + Math.cos(s.rotY ?? 0) * 0.45], rotY: s.rotY, colour: s.colour })), [spots]);
  return (
    <group>
      <Many copies={poles}><cylinderGeometry args={[0.05, 0.06, 3.2, 6]} /><meshStandardMaterial color="#e8edf3" roughness={0.5} /></Many>
      <Many copies={flags}><boxGeometry args={[0.04, 0.6, 0.9]} /><meshStandardMaterial roughness={0.8} /></Many>
    </group>
  );
}

/* ───────── Floodlights ───────── */
/** Tall floodlights aimed at the middle of the plot: poles, heads and lamp faces, each one draw. */
export function Floodlights({ spots, h = 13, night }: { spots: [number, number][]; h?: number; night: boolean }) {
  const { poles, heads, faces } = useMemo(() => {
    const aim = (x: number, z: number) => Math.atan2(-x, -z);
    return {
      poles: spots.map(([x, z]): Copy => ({ pos: [x, h / 2, z] })),
      heads: spots.map(([x, z]): Copy => ({ pos: [x, h + 0.4, z], rotY: aim(x, z), tilt: 0.45 })),
      faces: spots.map(([x, z]): Copy => {
        const a = aim(x, z);
        return { pos: [x + Math.sin(a) * 0.21, h + 0.36, z + Math.cos(a) * 0.21], rotY: a, tilt: 0.45 };
      }),
    };
  }, [spots, h]);
  return (
    <group>
      <Many copies={poles}><cylinderGeometry args={[0.16, 0.24, h, 8]} /><meshStandardMaterial color="#3a4656" metalness={0.4} roughness={0.5} /></Many>
      <Many copies={heads}><boxGeometry args={[2.6, 1.4, 0.4]} /><meshStandardMaterial color="#2b313b" roughness={0.5} /></Many>
      <Many copies={faces} shadow={false}><boxGeometry args={[2.3, 1.15, 0.06]} /><meshStandardMaterial color="#f4fbff" emissive="#f4fbff" emissiveIntensity={night ? 3 : 0.6} /></Many>
    </group>
  );
}

/* ───────── Grandstand and crowd ───────── */
/** A grandstand of `rows` tiers, `w` wide, its front edge at `pos`, facing `rotY`, with a cheering crowd. */
export function Grandstand({ pos, rotY, w, rows = 5 }: { pos: V3; rotY: number; w: number; rows?: number }) {
  const { seats, crowd, heads } = useMemo(() => {
    const seats: Copy[] = [], crowd: Copy[] = [], heads: Copy[] = [];
    const cos = Math.cos(rotY), sin = Math.sin(rotY);
    // Local x along the stand, local z back up the tiers; turned to face rotY.
    const at = (lx: number, y: number, lz: number): V3 => [pos[0] + lx * cos - lz * sin, pos[1] + y, pos[2] - lx * sin - lz * cos];
    let k = 0;
    for (let r = 0; r < rows; r++) {
      const y = 0.45 + r * 0.55, z = 0.5 + r * 0.9;
      seats.push({ pos: at(0, y, z), rotY, scale: [w, 1, 1], colour: [PLAY.blue, PLAY.purple, PLAY.teal, PLAY.blue, PLAY.purple][r % 5] });
      for (let x = -w / 2 + 0.5; x < w / 2 - 0.3; x += 0.75) {
        // Not every seat is taken; a pseudo-random crowd, the same every time.
        const hash = Math.sin(r * 91.7 + x * 12.9) * 43758.5;
        if (hash - Math.floor(hash) < 0.28) continue;
        const shirt = SHIRTS[k++ % SHIRTS.length], lean = (hash % 1) * 0.1;
        crowd.push({ pos: at(x, y + 0.55, z + 0.1), rotY, tilt: lean, colour: shirt });
        heads.push({ pos: at(x, y + 1.05, z + 0.12), colour: ["#f1c9a5", "#c98e62", "#8d5a3b", "#e0ac7e"][k % 4] });
      }
    }
    return { seats, crowd, heads };
  }, [pos, rotY, w, rows]);
  const back = rows * 0.9 + 0.4, height = 0.45 + rows * 0.55;
  return (
    <group>
      {/* The stand's frame: a stepped concrete block under the seats, and a roof on posts. */}
      <group position={pos} rotation={[0, rotY, 0]}>
        {Array.from({ length: rows }, (_, r) => <Block key={r} size={[w + 0.6, 0.45 + r * 0.55, 0.9]} pos={[0, (0.45 + r * 0.55) / 2, -(0.5 + r * 0.9)]} color="#8b929c" r={0.04} />)}
        {[-1, 1].map((s) => <Block key={s} size={[0.25, height + 3, 0.25]} pos={[s * (w / 2 + 0.2), (height + 3) / 2, -back + 0.2]} color="#2b313b" r={0.04} />)}
        <Block size={[w + 1.2, 0.25, back + 0.6]} pos={[0, height + 3, -back / 2]} rot={[-0.08, 0, 0]} color={PLAY.purple} r={0.06} />
      </group>
      <Many copies={seats}><boxGeometry args={[1, 0.12, 0.5]} /><meshStandardMaterial roughness={0.6} /></Many>
      <Many copies={crowd}><boxGeometry args={[0.42, 0.62, 0.3]} /><meshStandardMaterial roughness={0.8} /></Many>
      <Many copies={heads} shadow={false}><sphereGeometry args={[0.17, 10, 8]} /><meshStandardMaterial roughness={0.8} /></Many>
    </group>
  );
}

/* ───────── Trees ───────── */
/** Round trees on clear grass round the plot's edge (trunks and crowns, two draws in all). */
export function Trees({ course, count }: { course: Course; count: number }) {
  const { trunks, crowns } = useMemo(() => {
    const [w, d] = course.size, trunks: Copy[] = [], crowns: Copy[] = [];
    for (let k = 0, tries = 0; trunks.length < count && tries < count * 20; tries++, k++) {
      // Walk round just inside the plot's edge, a little in or out each time.
      const a = (k * 2.399963) % (Math.PI * 2), inset = 2 + ((k * 7) % 3);
      const x = THREE.MathUtils.clamp(Math.cos(a) * w, -w / 2 + inset, w / 2 - inset);
      const z = THREE.MathUtils.clamp(Math.sin(a) * d, -d / 2 + inset, d / 2 - inset);
      // Clear of the dirt, of each other, and of the start hill (where the camera watches the lights).
      const nearHill = course.hill && Math.hypot(course.hill.x - x, course.hill.z - z) < 16;
      if (nearHill || !clearOfDirt(course, x, z, 3) || trunks.some((t) => Math.hypot(t.pos[0] - x, t.pos[2] - z) < 5)) continue;
      const s = 1 + ((k * 13) % 5) / 10;
      trunks.push({ pos: [x, 1.0 * s, z], scale: [s, s, s] });
      crowns.push({ pos: [x, 2.7 * s, z], scale: [s * 1.25, s * 1.1, s * 1.25], colour: ["#4fa64a", "#5cb855", "#3f9a45"][k % 3] });
    }
    return { trunks, crowns };
  }, [course, count]);
  return (
    <group>
      <Many copies={trunks}><cylinderGeometry args={[0.14, 0.2, 2, 7]} /><meshStandardMaterial color="#7a5230" roughness={0.9} /></Many>
      <Many copies={crowns}><icosahedronGeometry args={[1.1, 1]} /><meshStandardMaterial roughness={0.9} flatShading /></Many>
    </group>
  );
}

/* ───────── String lights ───────── */
/** Bulbs hung in sagging lines between pairs of points, one draw for every bulb. */
export function BulbLines({ lines, night }: { lines: [V3, V3][]; night: boolean }) {
  const copies = useMemo(() => lines.flatMap(([a, b], j) => {
    const n = Math.max(6, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.2));
    return Array.from({ length: n }, (_, i): Copy => {
      const t = (i + 0.5) / n;
      return { pos: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 1.1, a[2] + (b[2] - a[2]) * t], colour: [NEON_PINK, NEON_CYAN, SUN][(i + j) % 3] };
    });
  }), [lines]);
  return <Many copies={copies} shadow={false}><sphereGeometry args={[0.09, 8, 6]} /><meshBasicMaterial toneMapped={false} color={night ? "#ffffff" : "#d8d8d8"} /></Many>;
}
