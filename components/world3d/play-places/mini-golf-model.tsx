"use client";
// Mini Golf (play places mockup): the big course as it stands in the world, 16 × 14 squares (32 × 28 m).
// Level 1 Putting Green opens three holes, Level 2 Three Holes grows to five with ramps and blocks,
// Level 3 Adventure Golf to seven with the windmill and the pond bridge, and Level 4 Glow Golf to nine
// with the loop-the-loop and the long tunnel, all in neon. The felt and walls are built from the same
// course data the ball bounces off (mini-golf-course), and still parts bake into a few draws.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BufferGeometry, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, ShapeUtils, TubeGeometry, Vector2, Vector3, type Group } from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Ball, Block, Mat } from "@/components/world3d/premium-homes/HomeKit";
import { Glow, WARM } from "@/components/world3d/premium-items/ItemKit";
import { Lighthouse } from "@/components/world3d/premium-items/CatalogueSportShopItems";
import { Baked, Bead, GroundGlow, Lawn, Live, Rigid, WaterSheet, type CatalogueProps, type V3 } from "@/components/world3d/premium-items/CatalogueKit";
import {
  BALL_R, COURSE, CUP_R, FELT_TOP, HOLES_AT_LEVEL, LOOP_R, WALL_HALF, WALL_HIGH, WINDMILL_TOWER, feltY, loopSide, windmillAngle, windmillWalls,
  type GolfHole, type Vec2,
} from "./mini-golf-course";

export const GOLF_PLOT = [32, 28] as const;
export const NEON = { pink: "#ff4fd8", cyan: "#3fe6ff", sun: "#ffcc33", lime: "#83e300" } as const;
const NEONS = [NEON.cyan, NEON.pink, NEON.sun, NEON.lime];
const TIMBER = "#c98a52", TIMBER_DARK = "#8f5a2e", FELT = "#2fa84f";
const GLOW_FELTS = ["#2457c9", "#6a35c9", "#11968f"];
const FLAGS = ["#ff5e57", "#ffcc33", "#4c8dff", "#9a63ff", "#ff9f45", "#22c3b3", "#ff86b8", "#36c26a", "#ff5e57"];

/** The look of each hole at a level: felt, walls and (at Glow Golf) its neon colour. */
export function holeLook(index: number, level: CatalogueProps["level"]) {
  const glow = level === 4;
  return {
    felt: glow ? GLOW_FELTS[index % GLOW_FELTS.length] : FELT,
    wall: glow ? "#1d1f2e" : TIMBER,
    neon: glow ? NEONS[index % NEONS.length] : null,
    flag: glow ? NEONS[(index + 1) % NEONS.length] : FLAGS[index % FLAGS.length],
  };
}

/* ───────── Geometry built from the course data ───────── */
/** Clips a (possibly concave) outline to one grid cell. */
function clipToCell(outline: readonly Vec2[], x0: number, z0: number, x1: number, z1: number) {
  let poly: Vec2[] = [...outline];
  const edges: [(p: Vec2) => boolean, (a: Vec2, b: Vec2) => Vec2][] = [
    [(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= z0, (a, b) => [a[0] + ((b[0] - a[0]) * (z0 - a[1])) / (b[1] - a[1]), z0]],
    [(p) => p[1] <= z1, (a, b) => [a[0] + ((b[0] - a[0]) * (z1 - a[1])) / (b[1] - a[1]), z1]],
  ];
  for (const [inside, cross] of edges) {
    const out: Vec2[] = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length];
      if (inside(q)) { if (!inside(p)) out.push(cross(p, q)); out.push(q); }
      else if (inside(p)) out.push(cross(p, q));
    });
    poly = out;
    if (poly.length < 3) return [];
  }
  return poly;
}

/** The felt: the outline cut into small cells so ramps, humps and the bridge arch can bend it. */
function feltGeometry(hole: GolfHole, cell = 0.45) {
  const xs = hole.outline.map((p) => p[0]), zs = hole.outline.map((p) => p[1]);
  const positions: number[] = [];
  for (let x = Math.min(...xs); x < Math.max(...xs) - 1e-6; x += cell) {
    for (let z = Math.min(...zs); z < Math.max(...zs) - 1e-6; z += cell) {
      const poly = clipToCell(hole.outline, x, z, x + cell, z + cell);
      if (poly.length < 3) continue;
      const contour = poly.map((p) => new Vector2(p[0], p[1]));
      for (const tri of ShapeUtils.triangulateShape(contour, [])) {
        // Wind each triangle to face up.
        const [a, b, c] = tri.map((k) => poly[k]);
        const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0;
        for (const p of up ? [a, b, c] : [a, c, b]) positions.push(p[0], feltY(hole, p[0], p[1]), p[1]);
      }
    }
  }
  const loose = new BufferGeometry();
  loose.setAttribute("position", new Float32BufferAttribute(positions, 3));
  // Shared corners, so humps and ramps shade smoothly.
  const geometry = mergeVertices(loose, 1e-4);
  loose.dispose();
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Chunky walls along wall runs, following the felt up ramps and over the bridge. `half` is half the
 * wall's thickness; the top sits `high` above the felt; `from` is where the wall starts (0 = ground).
 */
function wallGeometry(hole: GolfHole, runs: readonly [Vec2, Vec2][], half: number, high: number, from: (top: number) => number = () => 0) {
  const positions: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const [p, q] of runs) {
    const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
    // Run a little past each end so corners close up.
    const start = -half, end = len + half, n = Math.max(1, Math.ceil((end - start) / 0.35));
    const at = (s: number) => [p[0] + ux * s, p[1] + uz * s] as const;
    const topAt = (s: number) => { const [x, z] = at(s); return feltY(hole, x, z) + high; };
    for (let i = 0; i < n; i++) {
      const s0 = start + ((end - start) * i) / n, s1 = start + ((end - start) * (i + 1)) / n;
      const [x0, z0] = at(s0), [x1, z1] = at(s1), t0 = topAt(s0), t1 = topAt(s1), b0 = from(t0), b1 = from(t1);
      const L0: V3 = [x0 + nx * half, t0, z0 + nz * half], R0: V3 = [x0 - nx * half, t0, z0 - nz * half];
      const L1: V3 = [x1 + nx * half, t1, z1 + nz * half], R1: V3 = [x1 - nx * half, t1, z1 - nz * half];
      quad(L0, R0, R1, L1); // top
      quad([L0[0], b0, L0[2]], L0, L1, [L1[0], b1, L1[2]]); // one side
      quad(R0, [R0[0], b0, R0[2]], [R1[0], b1, R1[2]], R1); // the other
      if (i === 0) quad([R0[0], b0, R0[2]], R0, L0, [L0[0], b0, L0[2]]);
      if (i === n - 1) quad(L1, R1, [R1[0], b1, R1[2]], [L1[0], b1, L1[2]]);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function holeWallRuns(hole: GolfHole): [Vec2, Vec2][] {
  return [...hole.outline.map((p, i): [Vec2, Vec2] => [p, hole.outline[(i + 1) % hole.outline.length]]), ...(hole.walls ?? []), ...windmillWalls(hole)];
}

/* ───────── Light parts (a big course has a lot of them, so they stay low in triangles) ───────── */
/** A plain box: 12 triangles, for posts, rails and small trim (a rounded Block is about 600). */
export function Box({ size, pos, color, glow = 0, rot }: { size: V3; pos: V3; color: string; glow?: number; rot?: V3 }) {
  return <mesh position={pos} rotation={rot} castShadow receiveShadow><boxGeometry args={size} /><Mat color={color} glow={glow} /></mesh>;
}

/** A row of low-poly bulbs hanging in a curve between two points. */
export function BulbString({ from, to, n, sag, colours, night, r = 0.06 }: { from: V3; to: V3; n: number; sag: number; colours: readonly string[]; night: boolean; r?: number }) {
  return <group>{Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    return <Bead key={i} pos={[from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * sag, from[2] + (to[2] - from[2]) * t]} r={r} color={colours[i % colours.length]} glow={night ? 3 : 0.6} />;
  })}</group>;
}

/** A chunky low-poly tree. */
function Tree({ pos, s = 1, night }: { pos: V3; s?: number; night: boolean }) {
  return (
    <group position={pos} scale={s}>
      <mesh position={[0, 0.9, 0]} castShadow><cylinderGeometry args={[0.13, 0.18, 1.8, 7]} /><Mat color="#7a5230" /></mesh>
      <mesh position={[0, 2.25, 0]} castShadow><icosahedronGeometry args={[0.95, 1]} /><meshStandardMaterial color={night ? "#3f8a3c" : "#4fa64a"} roughness={0.8} flatShading /></mesh>
      <mesh position={[0.45, 2.7, 0.2]} castShadow><icosahedronGeometry args={[0.6, 1]} /><meshStandardMaterial color={night ? "#4a9a45" : "#5cb855"} roughness={0.8} flatShading /></mesh>
    </group>
  );
}

function Rock({ pos, s }: { pos: V3; s: number }) {
  return <mesh position={pos} scale={[s * 1.3, s * 0.7, s]} castShadow receiveShadow><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#9aa0a6" roughness={0.9} flatShading /></mesh>;
}

/** A low fence round the plot with a gap at the front for the gate. */
function Fence({ w, d, gate, colour }: { w: number; d: number; gate: number; colour: string }) {
  const h = 0.9, posts: V3[] = [];
  for (let x = -w / 2; x <= w / 2 + 1e-6; x += w / 13) { posts.push([x, h / 2, -d / 2]); if (Math.abs(x) > gate / 2) posts.push([x, h / 2, d / 2]); }
  for (let z = -d / 2 + d / 12; z < d / 2 - 1e-6; z += d / 12) posts.push([-w / 2, h / 2, z], [w / 2, h / 2, z]);
  const side = (w - gate) / 2;
  return (
    <group>
      {posts.map((p, i) => <Box key={i} size={[0.14, h + 0.15, 0.14]} pos={p} color={colour} />)}
      {[h * 0.85, h * 0.45].map((y) => <group key={y}>
        <Box size={[w, 0.09, 0.07]} pos={[0, y, -d / 2]} color={colour} />
        {[-1, 1].map((s) => <group key={s}>
          <Box size={[0.07, 0.09, d]} pos={[(s * w) / 2, y, 0]} color={colour} />
          <Box size={[side, 0.09, 0.07]} pos={[s * (w / 2 - side / 2), y, d / 2]} color={colour} />
        </group>)}
      </group>)}
    </group>
  );
}

/* ───────── Pieces ───────── */
/** A chunky seven-segment number on a little sign, so kids can see which hole is which. */
const DIGITS: Record<number, string> = { 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcfgd" };
const ACROSS: V3 = [0.34, 0.08, 0.04], UPRIGHT: V3 = [0.08, 0.34, 0.04];
const SEGMENTS: Record<string, [V3, V3]> = {
  a: [ACROSS, [0, 0.36, 0]], g: [ACROSS, [0, 0, 0]], d: [ACROSS, [0, -0.36, 0]],
  f: [UPRIGHT, [-0.17, 0.18, 0]], b: [UPRIGHT, [0.17, 0.18, 0]], e: [UPRIGHT, [-0.17, -0.18, 0]], c: [UPRIGHT, [0.17, -0.18, 0]],
};
function HoleSign({ n, pos, rot, colour, night, neon }: { n: number; pos: V3; rot: number; colour: string; night: boolean; neon: string | null }) {
  return (
    <group position={pos} rotation={[0, rot, 0]}>
      <Box size={[0.12, 1.3, 0.12]} pos={[0, 0.65, 0]} color={neon ? "#2a2f45" : TIMBER_DARK} />
      <Block size={[0.78, 1.0, 0.1]} pos={[0, 1.55, 0]} color={colour} r={0.08} glow={neon && night ? 0.5 : 0} />
      <group position={[0, 1.55, 0.07]}>{DIGITS[n].split("").map((k) => <Box key={k} size={SEGMENTS[k][0]} pos={SEGMENTS[k][1]} color="#ffffff" glow={neon ? (night ? 2 : 0.6) : 0} />)}</group>
    </group>
  );
}

function Flag({ at, y, colour, neon, night }: { at: Vec2; y: number; colour: string; neon: boolean; night: boolean }) {
  return (
    <group position={[at[0], y, at[1]]}>
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[CUP_R, 20]} /><Mat color="#0d1014" /></mesh>
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[CUP_R, CUP_R + 0.05, 20]} /><Mat color="#ffffff" glow={neon ? (night ? 2 : 0.5) : 0} /></mesh>
      <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.025, 0.025, 1.6, 6]} /><Mat color="#ffffff" /></mesh>
      <Box size={[0.03, 0.36, 0.56]} pos={[0, 1.42, 0.28]} color={colour} glow={neon ? (night ? 2 : 0.7) : 0} />
    </group>
  );
}

/** The windmill straddling hole 6: a tower over the door, with sails that turn in time with the physics. */
function Windmill({ hole, neon, night }: { hole: GolfHole; neon: string | null; night: boolean }) {
  const sails = useRef<Group>(null);
  useFrame(({ clock }) => { if (sails.current) sails.current.rotation.z = windmillAngle(clock.elapsedTime); });
  const [x, z] = hole.windmill!, base = feltY(hole, x, z);
  return (
    <group position={[x, base, z]}>
      <mesh position={[0, 1.35, 0]} castShadow><cylinderGeometry args={[WINDMILL_TOWER * 0.78, WINDMILL_TOWER, 2.7, 8]} /><Mat color={neon ? "#2a2f45" : "#f4efe6"} /></mesh>
      <mesh position={[0, 3.15, 0]} castShadow><coneGeometry args={[WINDMILL_TOWER * 1.02, 1.1, 8]} /><Mat color={neon ? NEON.pink : "#ff5e57"} glow={neon && night ? 0.8 : 0} /></mesh>
      <Block size={[0.76, 0.46, 0.2]} pos={[0, 0.23, WINDMILL_TOWER - 0.02]} color="#14181c" r={0.04} />
      <Block size={[0.76, 0.46, 0.2]} pos={[0, 0.23, -WINDMILL_TOWER + 0.02]} color="#14181c" r={0.04} />
      <Glow size={[0.42, 0.42, 0.05]} pos={[0, 1.6, WINDMILL_TOWER * 0.86]} color={night ? WARM : "#bfe4ff"} night={night} />
      <Block size={[0.3, 0.3, 0.3]} pos={[0, 1.95, WINDMILL_TOWER + 0.05]} color={TIMBER_DARK} r={0.06} />
      <Live position={[0, 1.95, WINDMILL_TOWER + 0.14]}>
        <group ref={sails}>
          <Rigid>{[0, 1, 2, 3].map((i) => <group key={i} rotation={[0, 0, (i * Math.PI) / 2]}>
            <Block size={[0.44, 1.55, 0.05]} pos={[0, -1.05, 0]} color={neon ? NEONS[i] : "#f4efe6"} r={0.02} glow={neon ? (night ? 1.6 : 0.5) : 0} />
            <Box size={[0.08, 1.85, 0.08]} pos={[-0.2, -0.95, 0.04]} color={TIMBER_DARK} />
          </group>)}</Rigid>
        </group>
      </Live>
    </group>
  );
}

/** Two rails round a loop-the-loop, sitting just outside the ball's path, with ties between them. */
function LoopTrack({ hole, night }: { hole: GolfHole; night: boolean }) {
  const [lx, lz] = hole.loop!, base = feltY(hole, lx, lz) + BALL_R;
  const { rails, ties } = useMemo(() => {
    const R = LOOP_R + BALL_R + 0.03;
    const point = (u: number, side: number) => {
      const a = u * Math.PI * 2;
      return new Vector3(lx + loopSide(u) + side, base + LOOP_R - R * Math.cos(a), lz - R * Math.sin(a));
    };
    const rail = (side: number) => new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => point(-0.06 + (1.12 * i) / 40, side))), 80, 0.035, 6, false);
    const tieList = Array.from({ length: 22 }, (_, i) => { const u = 0.04 + (0.92 * i) / 21; return { at: point(u, 0), a: u * Math.PI * 2 }; });
    return { rails: [rail(-0.11), rail(0.11)], ties: tieList };
  }, [lx, lz, base]);
  return (
    <group>
      {rails.map((g, i) => <mesh key={i} geometry={g} castShadow><Mat color={i ? NEON.cyan : NEON.pink} glow={night ? 2 : 0.7} metal={0.3} rough={0.3} /></mesh>)}
      {ties.map(({ at, a }, i) => <Box key={i} size={[0.3, 0.04, 0.06]} pos={[at.x, at.y, at.z]} rot={[-a, 0, 0]} color="#2a2f45" />)}
      {[-1, 1].map((s) => <Box key={s} size={[0.1, base + LOOP_R, 0.1]} pos={[lx + s * 0.5, (base + LOOP_R) / 2, lz]} color="#2a2f45" />)}
      <Box size={[1.1, 0.1, 0.12]} pos={[lx, base + LOOP_R, lz]} color="#2a2f45" />
    </group>
  );
}

/** A tunnel arched over the felt between two points, with glowing rings at Glow Golf. */
function Tunnel({ hole, neon, night }: { hole: GolfHole; neon: string | null; night: boolean }) {
  const [[ax, az], [bx, bz]] = hole.tunnel!;
  const len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bz - az, bx - ax), r = 1.25;
  return (
    <group position={[(ax + bx) / 2, FELT_TOP, (az + bz) / 2]} rotation={[0, -yaw, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[r, r, len, 20, 1, true, 0, Math.PI]} /><meshStandardMaterial color={neon ? "#2a2347" : "#9aa0a6"} roughness={0.8} side={DoubleSide} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[(s * len) / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[r + 0.06, 0.1, 6, 20, Math.PI]} /><Mat color={neon ?? "#c98a52"} glow={neon ? (night ? 2.4 : 0.8) : 0} /></mesh>)}
      {[-0.25, 0.25].map((s) => <mesh key={`m${s}`} position={[s * len, 0, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[r + 0.03, 0.05, 6, 20, Math.PI]} /><Mat color={NEON.pink} glow={neon ? (night ? 2 : 0.6) : 0} /></mesh>)}
    </group>
  );
}

function Bridge({ hole }: { hole: GolfHole }) {
  const { min, max } = hole.bridge!;
  const n = Math.round((max[1] - min[1]) / 0.3), cx = (min[0] + max[0]) / 2;
  return (
    <group>
      {Array.from({ length: n }, (_, i) => {
        const z = min[1] + ((i + 0.5) * (max[1] - min[1])) / n;
        const y = feltY(hole, cx, z), tilt = Math.atan2(feltY(hole, cx, z + 0.1) - feltY(hole, cx, z - 0.1), 0.2);
        return <Box key={i} size={[max[0] - min[0], 0.04, 0.26]} pos={[cx, y + 0.005, z]} rot={[tilt, 0, 0]} color={i % 2 ? TIMBER : "#d49a62"} />;
      })}
    </group>
  );
}

/** One hole: felt, walls, tee mat, cup and flag, its number, and whatever is on it. */
function HoleModel({ hole, index, level, night }: { hole: GolfHole; index: number; level: CatalogueProps["level"]; night: boolean }) {
  const look = holeLook(index, level);
  const geometry = useMemo(() => {
    const runs = holeWallRuns(hole);
    return {
      felt: feltGeometry(hole),
      walls: wallGeometry(hole, runs, WALL_HALF, WALL_HIGH),
      neon: look.neon ? wallGeometry(hole, runs, 0.035, WALL_HIGH + 0.02, (top) => top - 0.02) : null,
    };
  }, [hole, look.neon]);
  const [tx, tz] = hole.tee, teeY = feltY(hole, tx, tz);
  const signSide = hole.outline.some(([x]) => x < tx - 1.4) ? 1 : -1;
  return (
    <group>
      <mesh geometry={geometry.felt} receiveShadow><Mat color={look.felt} rough={0.95} /></mesh>
      <mesh geometry={geometry.walls} castShadow receiveShadow><Mat color={look.wall} rough={0.7} /></mesh>
      {geometry.neon && look.neon ? <mesh geometry={geometry.neon}><Mat color={look.neon} glow={night ? 2.6 : 0.9} /></mesh> : null}
      <Box size={[0.8, 0.02, 0.6]} pos={[tx, teeY + 0.005, tz]} color={look.neon ? "#14182a" : "#1e6b34"} />
      <Flag at={hole.cup} y={feltY(hole, hole.cup[0], hole.cup[1])} colour={look.flag} neon={Boolean(look.neon)} night={night} />
      <HoleSign n={index + 1} pos={[tx + signSide * 1.45, 0, tz + 0.4]} rot={0} colour={look.flag} night={night} neon={look.neon} />
      {(hole.blocks ?? []).map(({ min, max }, i) => <Block key={`b${i}`} size={[max[0] - min[0], 0.42, max[1] - min[1]]} pos={[(min[0] + max[0]) / 2, feltY(hole, (min[0] + max[0]) / 2, (min[1] + max[1]) / 2) + 0.2, (min[1] + max[1]) / 2]} color={look.neon ?? ["#ff9f45", "#4c8dff"][i % 2]} r={0.08} glow={look.neon ? (night ? 1.2 : 0.4) : 0} />)}
      {(hole.posts ?? []).map(({ at, r }, i) => <group key={`p${i}`} position={[at[0], feltY(hole, at[0], at[1]), at[1]]}>
        <mesh position={[0, 0.25, 0]} castShadow><cylinderGeometry args={[r, r, 0.5, 14]} /><Mat color={look.neon ?? "#ff5e57"} glow={look.neon ? (night ? 1.4 : 0.4) : 0} /></mesh>
        <Bead pos={[0, 0.56, 0]} r={r * 0.75} color="#ffffff" />
      </group>)}
      {(hole.water ?? []).map(({ min, max }, i) => <WaterSheet key={`w${i}`} size={[max[0] - min[0] - 0.05, max[1] - min[1] - 0.05]} pos={[(min[0] + max[0]) / 2, FELT_TOP + 0.02, (min[1] + max[1]) / 2]} night={night} />)}
      {(hole.water ?? []).map(({ min, max }, i) => <mesh key={`l${i}`} position={[min[0] + (max[0] - min[0]) * 0.3, FELT_TOP + 0.03, min[1] + (max[1] - min[1]) * (0.3 + 0.4 * i)]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.28, 10, 0.4, Math.PI * 1.75]} /><Mat color="#3f9a3a" /></mesh>)}
      {hole.bridge ? <Bridge hole={hole} /> : null}
      {hole.loop ? <LoopTrack hole={hole} night={night} /> : null}
      {hole.tunnel ? <Tunnel hole={hole} neon={look.neon} night={night} /> : null}
    </group>
  );
}

/** The front gate: two posts and a beam with a giant golf ball and flag. */
function Gate({ level, night }: CatalogueProps) {
  const glow = level === 4, colour = glow ? NEON.pink : level >= 3 ? "#ff5e57" : "#22c3b3";
  return (
    <group position={[0, 0, GOLF_PLOT[1] / 2 - 0.1]}>
      {[-1.3, 1.3].map((x) => <Block key={x} size={[0.36, 3.0, 0.36]} pos={[x, 1.5, 0]} color={glow ? "#2a2f45" : "#f4efe6"} r={0.08} />)}
      <Block size={[3.4, 0.6, 0.4]} pos={[0, 3.1, 0]} color={colour} r={0.12} glow={glow && night ? 0.9 : 0} />
      <Ball pos={[-0.5, 3.85, 0]} r={0.5} color="#ffffff" glow={glow ? (night ? 0.6 : 0.15) : 0} />
      <mesh position={[0.45, 4.0, 0]}><cylinderGeometry args={[0.04, 0.04, 1.2, 6]} /><Mat color="#ffffff" /></mesh>
      <Block size={[0.04, 0.34, 0.5]} pos={[0.45, 4.42, 0.25]} color={glow ? NEON.cyan : "#ffcc33"} r={0.02} glow={glow ? (night ? 2 : 0.6) : 0} />
    </group>
  );
}

/** A little clubhouse with a putter window and a striped awning (Level 2 up); a putter stand at Level 1. */
function Clubhouse({ level, night }: CatalogueProps) {
  const glow = level === 4;
  if (level === 1) return (
    <group position={[12.4, 0, 11.4]}>
      <Block size={[1.2, 0.8, 0.5]} pos={[0, 0.4, 0]} color={TIMBER} r={0.05} />
      {[-0.4, -0.2, 0, 0.2, 0.4].map((x, i) => <group key={x}><mesh position={[x, 1.15, 0]} rotation={[0, 0, 0.08]}><cylinderGeometry args={[0.02, 0.02, 0.8, 5]} /><Mat color="#c8cdd4" metal={0.5} /></mesh><Block size={[0.16, 0.06, 0.05]} pos={[x + 0.04, 0.78, 0.05]} color={FLAGS[i]} r={0.02} /></group>)}
      <mesh position={[0.9, 0.3, 0.3]}><cylinderGeometry args={[0.25, 0.2, 0.6, 12]} /><Mat color="#4c8dff" /></mesh>
      {[0, 1, 2].map((i) => <Bead key={i} pos={[0.85 + (i - 1) * 0.1, 0.65, 0.3 + (i % 2) * 0.06]} r={0.07} color="#ffffff" />)}
    </group>
  );
  const body = glow ? "#22202e" : "#fff6e6", accent = glow ? NEON.cyan : level === 3 ? "#ff5e57" : "#22c3b3";
  return (
    <group position={[13.2, 0, 10.6]}>
      <Block size={[4.6, 0.2, 3.6]} pos={[0, 0.1, 0]} color="#a7a39a" r={0.04} />
      <Block size={[4.2, 2.6, 3.0]} pos={[0, 1.5, -0.2]} color={body} r={0.1} />
      <Block size={[4.6, 0.3, 3.5]} pos={[0, 2.95, -0.1]} color={glow ? NEON.pink : TIMBER_DARK} r={0.08} glow={glow && night ? 0.9 : 0} />
      <Block size={[2.6, 1.0, 0.08]} pos={[-0.4, 1.6, 1.32]} color={night ? "#ffe0a0" : "#bfe4ff"} r={0.04} glow={night ? 0.8 : 0.1} />
      <Block size={[2.8, 0.12, 0.5]} pos={[-0.4, 1.05, 1.5]} color={TIMBER} r={0.04} />
      {Array.from({ length: 6 }, (_, i) => <Block key={i} size={[0.5, 0.06, 0.8]} pos={[-1.65 + i * 0.5, 2.35, 1.6]} rot={[0.35, 0, 0]} color={i % 2 ? "#ffffff" : accent} r={0.02} />)}
      <Block size={[0.9, 1.9, 0.08]} pos={[1.5, 1.15, 1.32]} color={glow ? "#3a2f58" : "#8f5a32"} r={0.04} />
      <Ball pos={[0, 3.7, 0.4]} r={0.55} color="#ffffff" glow={glow ? (night ? 0.6 : 0.15) : 0} />
    </group>
  );
}

function Lamp({ pos, colour, night }: { pos: V3; colour: string; night: boolean }) {
  return (
    <group position={pos}>
      <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.06, 0.08, 2.4, 8]} /><Mat color="#2b313b" /></mesh>
      <Glow size={[0.22, 0.22, 0.22]} pos={[0, 2.5, 0]} color={colour} night={night} round />
    </group>
  );
}

export function BigMiniGolf({ level, night }: CatalogueProps) {
  const [w, d] = GOLF_PLOT, glow = level === 4, count = HOLES_AT_LEVEL[level];
  const holes = COURSE.slice(0, count);
  const lampColour = glow ? NEON.cyan : WARM;
  return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={w} d={d} color={glow ? "#2f4a3a" : "#74c95a"} />
        <Fence w={w} d={d} gate={2.6} colour={glow ? "#2a2f45" : "#f4efe6"} />
        <Block size={[22, 0.06, 1.2]} pos={[0, 0.07, d / 2 - 0.7]} color={glow ? "#3b3f52" : "#e3d7c3"} r={0.02} rough={0.95} />
        {holes.map((hole, i) => <HoleModel key={i} hole={hole} index={i} level={level} night={night} />)}
        <Gate level={level} night={night} />
        <Clubhouse level={level} night={night} />
        {/* Trees round the edge; more garden where later levels put holes. */}
        {([[-15, 12.6], [15.2, 6.2], [-15.2, 4.5], [15, -12.8], [-15.2, -13.2], [6.2, 12.8]] as const).map(([x, z], i) => <Tree key={i} pos={[x, 0, z]} s={1 + (i % 3) * 0.12} night={night} />)}
        {level <= 2 ? ([[-4, -4], [2.5, -7], [-10, -6], [-6.5, -11.5], [5, -12]] as const).map(([x, z], i) => <Tree key={`g${i}`} pos={[x, 0, z]} s={1.2} night={night} />) : null}
        {level <= 3 ? ([[-10, -8], [-13.5, -10], [-1, -12.8], [-8.5, -1.5]] as const).map(([x, z], i) => <Rock key={`r${i}`} pos={[x, 0.2, z]} s={0.55 - (i % 2) * 0.12} />) : null}
        {level === 1 ? <Lawn w={12} d={10} pos={[2, 0, -6]} color="#8bd16f" /> : null}
        {([[-5, 13.3], [5, 13.3], [-11, 1.8], [0.9, 1.8], [11, 1.8], [-1, -12.8], [10, -12.2]] as const).slice(0, level === 1 ? 2 : 7).map(([x, z], i) => <Lamp key={`lamp${i}`} pos={[x, 0, z]} colour={lampColour} night={night} />)}
        {glow ? <Lighthouse pos={[14.6, 0, -12.2]} night={night} /> : null}
        {holes.map((hole, i) => hole.windmill ? <Windmill key={`m${i}`} hole={hole} neon={holeLook(i, level).neon} night={night} /> : null)}
      </Baked>
      {glow || night ? <Rigid><BulbString from={[-12, 2.8, d / 2 - 0.1]} to={[12, 2.8, d / 2 - 0.1]} n={22} sag={0.5} colours={glow ? NEONS : [WARM]} night={night} /></Rigid> : null}
      <GroundGlow r={14} color={glow ? NEON.cyan : WARM} night={night} />
    </group>
  );
}
