"use client";
// Water Park model for the play place (mockup). Looks like the City Catalogue water park, but every
// slide is an open channel built from a spline, and the ride follows that same spline, so the explorer
// slides exactly where the slide is drawn. The tower has proper switchback stairs to climb, and each
// slide ends in a pool deep enough to splash into. Level 1 gets a small kids' slide.
import { useFrame } from "@react-three/fiber";
import { memo, useMemo, useRef } from "react";
import { BufferGeometry, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, Vector3, type Group, type Mesh, type MeshBasicMaterial } from "three";
import { Ball, Block, Mat } from "@/components/world3d/premium-homes/HomeKit";
import { Post, Umbrella } from "@/components/world3d/premium-items/CityLifeItems";
import { Spin, StringLights } from "@/components/world3d/premium-items/ItemKit";
import { Pavement } from "@/components/world3d/premium-items/MainStreetItems";
import { Baked, GroundGlow, Live, Rigid, WaterSheet, type CatalogueProps } from "@/components/world3d/premium-items/CatalogueKit";
import { buildFrames, newFrame, type TrackFrames, type V3 } from "./roller-coaster-ride-kit";

type Level = CatalogueProps["level"];
const NEON_PINK = "#ff4fd8", NEON_CYAN = "#3fe6ff", SUN = "#ffcc33", SLATE = "#3d4654", TIMBER = "#c98a52";
const PLAY = { teal: "#22c3b3", yellow: "#ffcc33", red: "#ff5e57", blue: "#4c8dff", purple: "#9a63ff", orange: "#ff9f45" };
const WATER = "#5fe0ff";

/* ───────── The plan of each level: tower, pool, slides and the walk back ───────── */
export type SlidePlan = { name: string; colour: string; r: number; points: V3[] };
export type Tower = { x: number; z: number; w: number; h: number; colour: string; roof: string };
export type Pool = { x: number; z: number; w: number; d: number; wall: number };
export type ParkPlan = {
  tower: Tower;
  pool: Pool;
  /** Largest x first (left to right as seen from the street). */
  slides: SlidePlan[];
  /** Where the explorer arrives, and the way round to the foot of the stairs. */
  walkIn: V3[];
  /** The spot in the water by the ladder, and where the explorer stands after climbing out. */
  ladder: { swim: V3; out: V3 };
  /** The way from the ladder back round to the foot of the stairs. */
  walkBack: V3[];
};

/** A spiral down round a centre: `turns` from `start` (radians), `top` to `bottom`. */
function helix(cx: number, cz: number, r: number, top: number, bottom: number, start: number, end: number): V3[] {
  const n = Math.max(6, Math.round(Math.abs(end - start) / 0.4));
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = start + (end - start) * t; return [cx + Math.cos(a) * r, top - (top - bottom) * t, cz + Math.sin(a) * r]; });
}

export const PARK_PLANS: Record<Level, ParkPlan> = {
  1: {
    tower: { x: 4.4, z: -3.4, w: 1.8, h: 1.6, colour: PLAY.teal, roof: PLAY.red },
    pool: { x: 5.7, z: 2.7, w: 3.4, d: 3.0, wall: 0.42 },
    slides: [{ name: "Wiggle Slide", colour: SUN, r: 0.45, points: [[4.4, 1.95, -2.45], [4.5, 1.65, -1.5], [5.2, 1.22, -0.4], [5.7, 0.98, 0.6], [5.7, 0.84, 1.6]] }],
    walkIn: [[1.2, 0.08, 6.2], [2.6, 0.08, -1.6], [2.6, 0.08, -4.75]],
    ladder: { swim: [6.9, 0, 3.7], out: [7.9, 0.08, 3.7] },
    walkBack: [[7.9, 0.08, -1.0], [7.0, 0.08, -5.8], [2.8, 0.08, -5.8]],
  },
  2: {
    tower: { x: 4.4, z: -3.6, w: 3, h: 4.4, colour: PLAY.teal, roof: PLAY.red },
    pool: { x: 4.2, z: 4.0, w: 7, d: 5, wall: 0.5 },
    slides: [
      { name: "Yellow Wave", colour: SUN, r: 0.55, points: [[4.4, 4.85, -2.0], [4.6, 4.0, -0.5], [5.9, 2.8, 0.5], [5.4, 1.6, 1.7], [4.9, 1.05, 2.9]] },
      { name: "Blue Twist", colour: PLAY.blue, r: 0.55, points: [[2.8, 4.85, -3.6], [1.3, 4.3, -3.9], [-0.1, 3.4, -2.8], [-0.1, 2.5, -1.0], [1.1, 1.7, 0.5], [2.2, 1.05, 2.4]] },
    ],
    walkIn: [[-1.6, 0.08, 7.0], [-1.6, 0.08, -0.2], [1.5, 0.08, -5.0], [2.0, 0.08, -5.75]],
    ladder: { swim: [7.1, 0, 5.9], out: [8.3, 0.08, 5.9] },
    walkBack: [[8.6, 0.08, -1.0], [8.6, 0.08, -7.9], [1.6, 0.08, -7.9], [1.6, 0.08, -5.75]],
  },
  3: {
    tower: { x: 4.6, z: -4.4, w: 3.2, h: 6.6, colour: PLAY.teal, roof: PLAY.red },
    pool: { x: 5.2, z: 4.6, w: 10, d: 6, wall: 0.5 },
    slides: [
      { name: "Sunny Spiral", colour: SUN, r: 0.55, points: [...helix(8.5, -3.6, 2.2, 7.05, 2.5, Math.atan2(-0.8, -2.1), Math.PI * 2), [10.2, 1.6, -0.2], [9.5, 1.05, 2.8]] },
      { name: "Red Racer", colour: PLAY.red, r: 0.55, points: [[4.6, 7.05, -2.7], [4.6, 6.6, -1.9], [4.7, 4.1, -0.4], [4.8, 3.0, 0.3], [4.9, 2.8, 0.8], [5.0, 1.6, 1.9], [5.0, 1.05, 3.2]] },
      { name: "Blue Twist", colour: PLAY.blue, r: 0.55, points: [[2.9, 7.05, -4.4], [1.2, 6.4, -4.9], [-0.8, 5.4, -3.9], [-1.2, 4.3, -2.0], [0.2, 3.4, -1.0], [1.6, 2.5, -0.6], [2.0, 1.6, 0.9], [1.6, 1.05, 2.9]] },
    ],
    walkIn: [[-0.3, 0.08, 8.4], [-0.3, 0.08, 0.4], [-2.4, 0.08, -2.0], [-1.0, 0.08, -6.65], [2.3, 0.08, -6.65]],
    ladder: { swim: [9.6, 0, 7.0], out: [10.9, 0.08, 7.0] },
    walkBack: [[11.6, 0.08, 0.4], [11.6, 0.08, -9.2], [2.0, 0.08, -9.2], [2.0, 0.08, -6.65]],
  },
  4: {
    tower: { x: 4.6, z: -4.4, w: 4, h: 8.8, colour: PLAY.purple, roof: NEON_PINK },
    pool: { x: 5.4, z: 4.7, w: 11, d: 6.2, wall: 0.5 },
    slides: [
      { name: "Sunny Spiral", colour: SUN, r: 0.55, points: [...helix(9.0, -4.2, 2.3, 9.25, 2.7, Math.atan2(-0.2, -2.3), Math.PI * 2), [11.0, 1.7, 0.4], [10.2, 1.05, 3.4]] },
      { name: "Red Racer", colour: PLAY.red, r: 0.6, points: [[5.6, 9.3, -2.3], [5.8, 8.6, -1.2], [7.0, 6.6, -0.2], [8.6, 5.0, -0.6], [9.2, 3.6, 0.6], [8.6, 2.2, 1.9], [7.6, 1.1, 3.6]] },
      { name: "Mega Drop", colour: NEON_PINK, r: 0.6, points: [[3.6, 9.3, -2.3], [3.6, 8.95, -1.8], [3.6, 5.2, -0.4], [3.6, 2.4, 0.9], [3.6, 1.3, 2.3], [3.6, 1.1, 3.8]] },
      { name: "Blue Twist", colour: NEON_CYAN, r: 0.55, points: [[2.5, 9.25, -4.4], [0.8, 8.6, -4.9], [-1.4, 7.4, -4.2], [-2.4, 6.0, -2.4], [-1.6, 4.8, -0.9], [-0.2, 3.8, -0.6], [1.0, 2.8, -0.9], [1.6, 1.9, 0.4], [1.4, 1.05, 2.9]] },
    ],
    walkIn: [[-0.9, 0.08, 9.2], [-0.9, 0.08, 0.6], [-3.6, 0.08, -1.6], [-1.6, 0.08, -7.05], [1.9, 0.08, -7.05]],
    ladder: { swim: [10.4, 0, 7.3], out: [11.7, 0.08, 7.3] },
    walkBack: [[12.4, 0.08, 0.4], [12.4, 0.08, -9.9], [1.6, 0.08, -9.9], [1.6, 0.08, -7.05]],
  },
};

/* ───────── Slides ───────── */
export type BuiltSlide = SlidePlan & { curve: CatmullRomCurve3; frames: TrackFrames };
export function buildSlides(plan: ParkPlan): BuiltSlide[] {
  return plan.slides.map((slide) => {
    const curve = new CatmullRomCurve3(slide.points.map((p) => new Vector3(...p)));
    return { ...slide, curve, frames: buildFrames(curve, false, 0.1) };
  });
}

/** How far round the channel goes each side of its lowest line (radians): a deep, open half-pipe. */
const CHANNEL_REACH = 1.95;
/**
 * An open channel along a slide: a thick curved floor whose cross-section runs round the bottom of a
 * circle `r` across, with a rounded lip. The spline is the circle's centre line.
 */
function channelGeometry(frames: TrackFrames, r: number, reach = CHANNEL_REACH, thick = 0.1) {
  const f = newFrame();
  const segments = 12, n = Math.max(8, Math.round(frames.length / 0.22));
  const ring: [number, number][] = [];
  for (let j = 0; j <= segments; j++) ring.push([-reach + (2 * reach * j) / segments, r]);
  for (let j = segments; j >= 0; j--) ring.push([-reach + (2 * reach * j) / segments, r + thick]);
  const positions: number[] = [], index: number[] = [];
  const point = new Vector3();
  for (let i = 0; i <= n; i++) {
    frames.at((i / n) * frames.length, f);
    for (const [a, radius] of ring) {
      point.copy(f.p).addScaledVector(f.up, -Math.cos(a) * radius).addScaledVector(f.right, Math.sin(a) * radius);
      positions.push(point.x, point.y, point.z);
    }
  }
  const m = ring.length;
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
    const a = i * m + k, b = i * m + ((k + 1) % m), c = a + m, d = b + m;
    index.push(a, c, b, b, c, d);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Every slide's centre line as points, with which slide and how far along each point is. */
type SlidePoint = { p: Vector3; slide: number; s: number };
function slidePoints(slides: BuiltSlide[]): SlidePoint[] {
  const f = newFrame(), out: SlidePoint[] = [];
  slides.forEach((slide, i) => { for (let s = 0; s <= slide.frames.length; s += 0.4) out.push({ p: slide.frames.at(s, f).p.clone(), slide: i, s }); });
  return out;
}

/**
 * Support posts every few metres. Where a post would stand in the way of a slide lower down (the rings
 * of a spiral sit right on top of each other), it moves to the outside of the bend on a short arm, or
 * is left out.
 */
function slidePosts(slides: BuiltSlide[], index: number, points: SlidePoint[]) {
  const slide = slides[index], f = newFrame(), posts: { at: V3; arm: V3 | null; armLength: number; armTurn: number }[] = [];
  const clear = (x: number, z: number, top: number, s: number) => points.every((q) => (q.slide === index && Math.abs(q.s - s) < 2.5) || q.p.y > top - 0.9 || Math.hypot(q.p.x - x, q.p.z - z) > 0.85);
  for (let s = 1.2; s < slide.frames.length - 0.6; s += 2.4) {
    slide.frames.at(s, f);
    const under = f.p.y - slide.r - 0.1;
    if (under < 0.7) continue;
    if (clear(f.p.x, f.p.z, under, s)) { posts.push({ at: [f.p.x, under, f.p.z], arm: null, armLength: 0, armTurn: 0 }); continue; }
    const out = -Math.sign(f.bend || 1), reach = slide.r + 0.35;
    const x = f.p.x + f.right.x * out * reach, z = f.p.z + f.right.z * out * reach;
    if (clear(x, z, under, s)) posts.push({ at: [x, under, z], arm: [(x + f.p.x) / 2, under - 0.05, (z + f.p.z) / 2], armLength: reach, armTurn: Math.atan2(f.right.x, f.right.z) });
  }
  return posts;
}

function Slide({ slides, index, points, night }: { slides: BuiltSlide[]; index: number; points: SlidePoint[]; night: boolean }) {
  const slide = slides[index];
  const { channel, water, posts } = useMemo(() => ({
    channel: channelGeometry(slide.frames, slide.r),
    water: channelGeometry(slide.frames, slide.r - 0.03, 0.55, 0.01),
    posts: slidePosts(slides, index, points),
  }), [slides, index, slide, points]);
  return (
    <group>
      <mesh geometry={channel} castShadow receiveShadow><meshStandardMaterial color={slide.colour} roughness={0.32} side={DoubleSide} /></mesh>
      <mesh geometry={water}><meshStandardMaterial color={WATER} emissive="#29b6f6" emissiveIntensity={night ? 0.9 : 0.25} transparent opacity={0.6} roughness={0.05} depthWrite={false} /></mesh>
      {posts.map(({ at: [x, y, z], arm, armLength, armTurn }, i) => <group key={i}>
        <mesh position={[x, y / 2, z]} castShadow><cylinderGeometry args={[0.1, 0.13, y, 8]} /><Mat color="#e9eef3" metal={0.3} rough={0.4} /></mesh>
        {arm ? <mesh position={arm} rotation={[0, armTurn, 0]}><boxGeometry args={[0.12, 0.12, armLength]} /><Mat color="#e9eef3" metal={0.3} rough={0.4} /></mesh> : null}
      </group>)}
    </group>
  );
}

/* ───────── The tower and its stairs ───────── */
export type StairPlan = { foot: Vector3; climb: Vector3[]; steps: { pos: V3; size: V3 }[]; beams: { pos: V3; len: number; tilt: number }[]; landings: { pos: V3; size: V3 }[] };

/** Switchback stairs up the back of the tower (away from the street), and the path up them. */
export function stairPlan({ x, z, w, h }: Tower): StairPlan {
  const x0 = x - w / 2, x1 = x + w / 2, back = z - w / 2;
  const lanes = [back - 0.65, back - 1.75];
  const flights = Math.max(1, Math.round(h / 2.2)), rise = h / flights;
  const count = Math.max(4, Math.round(rise / 0.24)), run = (x1 - x0) / count, slope = Math.atan2(rise, x1 - x0);
  const steps: StairPlan["steps"] = [], beams: StairPlan["beams"] = [], landings: StairPlan["landings"] = [];
  const foot = new Vector3(x0 - 0.7, 0.08, lanes[0]);
  const climb: Vector3[] = [new Vector3(x0, 0.08, lanes[0])];
  for (let k = 0; k < flights; k++) {
    const lane = lanes[k % 2], dir = k % 2 === 0 ? 1 : -1, start = dir > 0 ? x0 : x1, end = dir > 0 ? x1 : x0, y0 = k * rise, y1 = y0 + rise;
    for (let i = 0; i < count; i++) steps.push({ pos: [start + dir * (i + 0.5) * run, y0 + ((i + 1) * rise) / count - 0.08, lane], size: [run + 0.04, 0.16, 1.0] });
    for (const side of [-0.52, 0.52]) beams.push({ pos: [(start + end) / 2, y0 + rise / 2 - 0.16, lane + side], len: Math.hypot(w, rise) + 0.2, tilt: dir * slope });
    climb.push(new Vector3(end, y1 + 0.08, lane));
    const last = k === flights - 1;
    if (!last) {
      // A landing across both lanes at the turn.
      landings.push({ pos: [end + dir * 0.55, y1 - 0.08, (lanes[0] + lanes[1]) / 2], size: [1.1, 0.16, 2.2] });
      climb.push(new Vector3(end + dir * 0.5, y1 + 0.08, lane), new Vector3(end + dir * 0.5, y1 + 0.08, lanes[(k + 1) % 2]));
    } else {
      // The top landing reaches across to the tower's deck.
      landings.push({ pos: [end + dir * 0.1, h - 0.08, (lane + back) / 2 - 0.05], size: [2.2, 0.16, back - lane + 0.7] });
      climb.push(new Vector3(end + dir * 0.4, h + 0.08, lane), new Vector3(end - dir * 0.5, h + 0.08, back + 0.5), new Vector3(x, h + 0.08, z - 0.2));
    }
  }
  return { foot, climb, steps, beams, landings };
}

function SlideTower({ tower, stairs, night }: { tower: Tower; stairs: StairPlan; night: boolean }) {
  const { w, h, colour, roof } = tower;
  const floors = Array.from({ length: Math.floor((h - 0.1) / 2.2) }, (_, i) => (i + 1) * 2.2).filter((y) => y < h - 0.5);
  return (
    <group>
      <group position={[tower.x, 0, tower.z]}>
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Block key={`${sx}${sz}`} size={[0.26, h + 2.2, 0.26]} pos={[sx * w / 2, (h + 2.2) / 2, sz * w / 2]} color={colour} r={0.06} />))}
        {floors.map((y) => <Block key={y} size={[w + 0.2, 0.18, w + 0.2]} pos={[0, y, 0]} color={TIMBER} r={0.04} />)}
        <Block size={[w + 0.3, 0.22, w + 0.3]} pos={[0, h - 0.11, 0]} color={TIMBER} r={0.05} />
        {/* A rail along the back, with posts at the corners. */}
        <Block size={[w, 0.1, 0.1]} pos={[0, h + 0.95, -w / 2]} color={colour} r={0.03} />
        {[-1, 1].map((s) => <Block key={s} size={[0.1, 0.1, w * 0.45]} pos={[s * w / 2, h + 0.95, -w * 0.28]} color={colour} r={0.03} />)}
        <mesh position={[0, h + 2.9, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[w * 0.92, 1.5, 4]} /><Mat color={roof} glow={night && roof === NEON_PINK ? 0.8 : 0} /></mesh>
        <Ball pos={[0, h + 3.75, 0]} r={0.22} color={SUN} glow={night ? 2 : 0.3} />
      </group>
      {/* Plain boxes for the many small stair parts: far fewer triangles than rounded blocks. */}
      {stairs.steps.map((step, i) => <mesh key={`s${i}`} position={step.pos} castShadow receiveShadow><boxGeometry args={step.size} /><Mat color="#eef2f6" /></mesh>)}
      {stairs.beams.map((beam, i) => <mesh key={`b${i}`} position={beam.pos} rotation={[0, 0, beam.tilt]} castShadow><boxGeometry args={[beam.len, 0.14, 0.08]} /><Mat color={colour} /></mesh>)}
      {stairs.landings.map((landing, i) => <group key={`l${i}`}>
        <Block size={landing.size} pos={landing.pos} color={TIMBER} r={0.04} />
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => { const px = landing.pos[0] + sx * (landing.size[0] / 2 - 0.1), pz = landing.pos[2] + sz * (landing.size[2] / 2 - 0.1); return <mesh key={`${sx}${sz}`} position={[px, landing.pos[1] / 2, pz]} castShadow><boxGeometry args={[0.16, landing.pos[1], 0.16]} /><Mat color={colour} /></mesh>; }))}
      </group>)}
    </group>
  );
}

/* ───────── Pool and scenery ───────── */
export function poolWater(pool: Pool) { return pool.wall + 0.02; }

function SplashPool({ pool, night }: { pool: Pool; night: boolean }) {
  const { x, z, w, d, wall } = pool;
  return (
    <group position={[x, 0, z]}>
      <Block size={[w - 0.4, wall - 0.08, d - 0.4]} pos={[0, (wall - 0.08) / 2, 0]} color="#3bb8dc" r={0.04} />
      {[-1, 1].map((s) => <Block key={`x${s}`} size={[w, wall + 0.08, 0.3]} pos={[0, (wall + 0.08) / 2, s * (d / 2 - 0.15)]} color="#f4efe6" r={0.08} />)}
      {[-1, 1].map((s) => <Block key={`z${s}`} size={[0.3, wall + 0.08, d - 0.3]} pos={[s * (w / 2 - 0.15), (wall + 0.08) / 2, 0]} color="#f4efe6" r={0.08} />)}
      <WaterSheet size={[w - 0.3, d - 0.3]} pos={[0, wall + 0.02, 0]} night={night} />
    </group>
  );
}

/** Pool steps: two grab rails over the edge by the ladder spot. */
function Ladder({ at, pool }: { at: V3; pool: Pool }) {
  const alongX = Math.abs(at[0] - pool.x) / pool.w > Math.abs(at[2] - pool.z) / pool.d;
  const edgeX = alongX ? pool.x + Math.sign(at[0] - pool.x) * (pool.w / 2 - 0.15) : at[0];
  const edgeZ = alongX ? at[2] : pool.z + Math.sign(at[2] - pool.z) * (pool.d / 2 - 0.15);
  return (
    <group position={[edgeX, 0, edgeZ]} rotation={[0, alongX ? Math.PI / 2 : 0, 0]}>
      {[-0.35, 0.35].map((s) => <mesh key={s} position={[s, pool.wall + 0.35, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.32, 0.04, 6, 16, Math.PI]} /><Mat color="#dfe5ee" metal={0.6} rough={0.25} /></mesh>)}
    </group>
  );
}

function waterMaterial(night: boolean, opacity = 0.7) {
  return <meshStandardMaterial color={WATER} emissive="#29b6f6" emissiveIntensity={night ? 0.9 : 0.25} transparent opacity={opacity} roughness={0.05} depthWrite={false} />;
}
function SplashPad({ r, colours }: { r: number; colours: string[] }) {
  return (
    <group>
      <mesh position={[0, 0.05, 0]} receiveShadow><cylinderGeometry args={[r, r, 0.08, 48]} /><Mat color={colours[0]} rough={0.9} /></mesh>
      {colours.slice(1).map((c, i) => <mesh key={i} position={[0, 0.095 + i * 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[r * (0.25 + i * 0.25), r * (0.25 + i * 0.25) + 0.35, 48]} /><Mat color={c} /></mesh>)}
    </group>
  );
}
/** Ground jets that bob up and down. */
function Jets({ spots, night }: { spots: [number, number][]; night: boolean }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => { ref.current?.children.forEach((jet, i) => { jet.scale.set(1, Math.max(0.05, 1.4 * (0.55 + 0.45 * Math.abs(Math.sin(clock.elapsedTime * 2.2 + i * 1.3)))), 1); }); });
  return <group ref={ref}>{spots.map(([x, z], i) => <group key={i} position={[x, 0.1, z]}><mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.09, 0.14, 1, 10, 1, true]} />{waterMaterial(night, 0.75)}</mesh></group>)}</group>;
}
/** A water arch: a curve of drops from one nozzle to the ground. */
function WaterArch({ from, to, h, night }: { from: V3; to: V3; h: number; night: boolean }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => { ref.current?.children.forEach((drop, i) => { const t = (clock.elapsedTime * 0.9 + i / 12) % 1; drop.position.set(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + Math.sin(t * Math.PI) * h, from[2] + (to[2] - from[2]) * t); }); });
  return <group ref={ref}>{Array.from({ length: 12 }, (_, i) => <mesh key={i}><sphereGeometry args={[0.11, 8, 6]} />{waterMaterial(night, 0.85)}</mesh>)}</group>;
}
function Lounger({ pos, rot = 0, colour }: { pos: V3; rot?: number; colour: string }) {
  return <group position={pos} rotation={[0, rot, 0]}><Block size={[0.7, 0.12, 1.9]} pos={[0, 0.35, 0]} color={colour} r={0.05} /><Block size={[0.7, 0.12, 0.7]} pos={[0, 0.6, -0.75]} rot={[0.7, 0, 0]} color={colour} r={0.05} />{[-1, 1].flatMap((x) => [-1, 1].map((z) => <Block key={`${x}${z}`} size={[0.06, 0.3, 0.06]} pos={[x * 0.3, 0.15, z * 0.8]} color="#e9eef3" r={0.02} />))}</group>;
}
function LazyRiver({ r, w, night }: { r: number; w: number; night: boolean }) {
  return (
    <group>
      {[r + w / 2 + 0.15, r - w / 2 - 0.15].map((rim) => <mesh key={rim} position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[rim, 0.2, 8, 64]} /><Mat color="#f4efe6" /></mesh>)}
      <mesh position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[r - w / 2, r + w / 2, 64]} /><meshStandardMaterial color="#3fd0ff" emissive="#1aa8e0" emissiveIntensity={night ? 0.7 : 0.15} roughness={0.06} /></mesh>
    </group>
  );
}
/** Rubber rings floating round the lazy river. */
function Floaties({ r, n = 5 }: { r: number; n?: number }) {
  return <group position={[0, 0.25, 0]}><Spin speed={0.18}>{Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * r, 0, Math.sin(a) * r]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.45, 0.17, 10, 24]} /><Mat color={[PLAY.red, SUN, PLAY.teal, PLAY.purple, PLAY.orange][i % 5]} /></mesh>; })}</Spin></group>;
}
/** The giant bucket on top of the mega tower: fills, then tips over in a big splash. */
function TippingBucket({ pos, night }: { pos: V3; night: boolean }) {
  const bucket = useRef<Group>(null), fill = useRef<Mesh>(null), pour = useRef<Mesh>(null), ring = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % 9;
    const tipping = t > 6.5 ? Math.sin(Math.min(1, (t - 6.5) / 1.2) * Math.PI) : 0;
    if (bucket.current) bucket.current.rotation.x = tipping * 2.1;
    if (fill.current) fill.current.scale.y = Math.max(0.05, t > 6.5 ? 1 - Math.min(1, (t - 6.5) / 0.8) : Math.min(1, t / 6.5));
    if (pour.current) { pour.current.visible = t > 6.9 && t < 8.3; pour.current.scale.set(1 + tipping * 0.6, 1, 1 + tipping * 0.6); }
    if (ring.current) {
      const r = t > 7.1 ? (t - 7.1) * 4.5 : 0;
      ring.current.visible = r > 0 && r < 6;
      ring.current.scale.setScalar(Math.max(0.01, r));
      (ring.current.material as MeshBasicMaterial).opacity = 0.6 * (1 - r / 6);
    }
  });
  return (
    <group position={pos}>
      <group ref={bucket}>
        <mesh castShadow><cylinderGeometry args={[1.5, 1.1, 1.8, 24, 1, true]} /><meshStandardMaterial color={SUN} side={DoubleSide} roughness={0.5} /></mesh>
        <mesh position={[0, -0.9, 0]}><cylinderGeometry args={[1.1, 1.1, 0.08, 24]} /><Mat color={PLAY.orange} /></mesh>
        <mesh position={[0, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.5, 0.1, 8, 32]} /><Mat color={PLAY.red} /></mesh>
        <group position={[0, -0.85, 0]}><mesh ref={fill}><cylinderGeometry args={[1.3, 1.1, 1.6, 24]} />{waterMaterial(night, 0.8)}</mesh></group>
      </group>
      <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.12, 3.6, 10]} /><Mat color={SLATE} metal={0.4} /></mesh>
      <mesh ref={pour} position={[0, -pos[1] / 2 + 0.4, 1.5]} visible={false}><cylinderGeometry args={[1.0, 1.6, pos[1] - 0.8, 20, 1, true]} />{waterMaterial(night, 0.55)}</mesh>
      <mesh ref={ring} position={[0, -pos[1] + 0.15, 1.8]} rotation={[-Math.PI / 2, 0, 0]} visible={false}><ringGeometry args={[0.8, 1, 40]} /><meshBasicMaterial color="#e8fbff" transparent opacity={0.6} depthWrite={false} side={DoubleSide} /></mesh>
    </group>
  );
}
function Palm({ pos }: { pos: V3 }) {
  return <group position={pos}><Post pos={[0, 0]} h={5} r={0.16} color="#7a5230" />{Array.from({ length: 7 }, (_, j) => <Block key={j} size={[0.5, 0.08, 2.6]} pos={[Math.cos((j / 7) * Math.PI * 2) * 1.1, 5.0, Math.sin((j / 7) * Math.PI * 2) * 1.1]} rot={[0.25, -(j / 7) * Math.PI * 2 + Math.PI / 2, 0]} color="#3fa34d" r={0.03} />)}</group>;
}
function Funnel() {
  return (
    <group>
      <mesh position={[0, 3.2, 0]} rotation={[Math.PI - 0.2, 0, 0]} castShadow><coneGeometry args={[3.4, 3.2, 32, 1, true]} /><meshStandardMaterial color={PLAY.orange} side={DoubleSide} roughness={0.4} /></mesh>
      <mesh position={[0, 4.75, -0.3]} rotation={[-0.2, 0, 0]}><torusGeometry args={[3.35, 0.16, 8, 40]} /><Mat color={SUN} /></mesh>
      <mesh position={[0, 1.65, 0.3]}><cylinderGeometry args={[0.7, 0.7, 0.3, 20]} /><Mat color={PLAY.orange} /></mesh>
      {[-1, 1].map((s) => <Block key={s} size={[0.3, 4.4, 0.3]} pos={[s * 2.6, 2.2, 0.6]} color={SLATE} r={0.05} />)}
    </group>
  );
}
function LifeguardChair({ pos }: { pos: V3 }) {
  return <group position={pos}><Block size={[1.2, 0.12, 1.0]} pos={[0, 2.2, 0]} color={PLAY.red} r={0.04} />{[-1, 1].flatMap((x) => [-1, 1].map((z) => <Block key={`${x}${z}`} size={[0.1, 2.2, 0.1]} pos={[x * 0.5, 1.1, z * 0.4]} color="#ffffff" r={0.02} />))}<Umbrella pos={[0, 2.2, 0]} color={SUN} alt={PLAY.red} r={0.9} h={1.6} /></group>;
}

/** Everything round the slides that changes by level: splash pads, the lazy river, loungers. */
function Scenery({ level, night }: { level: Level; night: boolean }) {
  if (level === 1) return (
    <>
      <Pavement w={17} d={13} color="#e8e2d4" />
      <group position={[-1.6, 0, 0.6]}><SplashPad r={4.4} colours={[PLAY.teal, SUN, PLAY.blue, PLAY.red]} /></group>
      <group position={[-5.0, 0, -3.4]}><Post pos={[0, 0]} h={2.4} r={0.12} color={PLAY.red} /><mesh position={[0, 2.5, 0]} castShadow><sphereGeometry args={[1.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><Mat color={PLAY.red} /></mesh>{Array.from({ length: 8 }, (_, i) => <Ball key={i} pos={[Math.cos(i) * 0.9, 2.45, Math.sin(i) * 0.9]} r={0.12} color="#ffffff" />)}</group>
      <group position={[-5.6, 0, 4.4]}><Lounger pos={[0, 0, 0]} colour={SUN} /><Lounger pos={[-1.1, 0, 0]} colour={PLAY.teal} /><Umbrella pos={[-0.5, 0, -1.4]} color={PLAY.orange} r={1.2} h={2.4} /></group>
    </>
  );
  if (level === 2) return (
    <>
      <Pavement w={19} d={15.6} color="#e8e2d4" />
      <group position={[-5.0, 0, 2.2]}><SplashPad r={3.3} colours={[PLAY.teal, SUN, PLAY.blue]} /></group>
      <group position={[-7.0, 0, -5.0]}><Lounger pos={[0, 0, 0]} colour={PLAY.red} /><Lounger pos={[1.1, 0, 0]} colour={SUN} /><Umbrella pos={[0.55, 0, -1.4]} color={PLAY.teal} r={1.2} h={2.4} /></group>
    </>
  );
  const big = level === 4;
  return (
    <>
      <Pavement w={big ? 23.6 : 21} d={big ? 19.6 : 17.5} color={big ? "#e4dccb" : "#e8e2d4"} />
      <group position={[-5.6, 0, 3.6]}><LazyRiver r={big ? 4.2 : 3.6} w={1.6} night={night} /><SplashPad r={big ? 2.6 : 2.1} colours={[SUN, PLAY.red, PLAY.teal]} /></group>
      {big ? <>
        <group position={[-6.4, 0, -5.8]}><Funnel /></group>
        {[[-11, -9], [11, -9.2], [-11, 9]].map(([x, z], i) => <Palm key={i} pos={[x, 0, z]} />)}
        <LifeguardChair pos={[-0.9, 0, 9.0]} />
      </> : <LifeguardChair pos={[-3.8, 0, -7.4]} />}
      {[-9.8, -8.6].map((x, i) => <Lounger key={x} pos={[x, 0, big ? 9.0 : -7.6]} rot={big ? Math.PI : 0} colour={[PLAY.red, SUN][i]} />)}
      <Umbrella pos={[-9.2, 0, big ? 7.6 : -6.0]} color={PLAY.orange} r={1.3} h={2.5} />
    </>
  );
}

/** The water park as it stands: tower, stairs, slides, pool and the rest. */
function WaterParkModelScene({ level, night }: CatalogueProps) {
  const plan = PARK_PLANS[level];
  const slides = useMemo(() => buildSlides(plan), [plan]);
  const points = useMemo(() => slidePoints(slides), [slides]);
  const stairs = useMemo(() => stairPlan(plan.tower), [plan]);
  const big = level === 4;
  return (
    <group>
      <Baked level={level} night={night}>
        <Scenery level={level} night={night} />
        <SlideTower tower={plan.tower} stairs={stairs} night={night} />
        <SplashPool pool={plan.pool} night={night} />
        <Ladder at={plan.ladder.swim} pool={plan.pool} />
        {slides.map((slide, i) => <Slide key={slide.name} slides={slides} index={i} points={points} night={night} />)}
        {big ? <group>{Array.from({ length: 4 }, (_, i) => <Block key={i} size={[plan.tower.w + 0.1, 0.05, 0.05]} pos={[plan.tower.x, 2.2 * (i + 1), plan.tower.z + plan.tower.w / 2 + 0.05]} color={NEON_CYAN} r={0.02} glow={night ? 3 : 0.6} />)}</group> : null}
      </Baked>
      {level === 1 ? <Live>
        <group position={[-1.6, 0, 0.6]}><Jets spots={[[0, 0], [1.6, 0.4], [-1.4, 1.2], [0.6, -1.8], [-1.0, -1.2], [2.2, -1.6], [-2.4, 0.2], [1.2, 2.2]]} night={night} /></group>
        <WaterArch from={[-4.6, 1.0, -2.2]} to={[-2.0, 0.1, -0.2]} h={1.8} night={night} />
      </Live> : null}
      {level === 2 ? <Live><group position={[-5.0, 0, 2.2]}><Jets spots={[[0, 0], [1.4, 0.4], [-1.2, 1.0], [0.5, -1.6], [-1.0, -1.0], [1.8, -1.2]]} night={night} /></group></Live> : null}
      {level >= 3 ? <Live><group position={[-5.6, 0, 3.6]}><Floaties r={big ? 4.2 : 3.6} /><Jets spots={[[0, 0], [1.0, 0.6], [-0.9, 0.8], [0.4, -1.2], [-1.0, -0.6]]} night={night} /></group></Live> : null}
      {big ? <Live><TippingBucket pos={[plan.tower.x, plan.tower.h + 4.9, plan.tower.z]} night={night} /></Live> : null}
      {big ? <Rigid><StringLights from={[-11.5, 4.6, 9.6]} to={[11.5, 4.6, 9.6]} night={night} n={24} sag={0.9} colors={[NEON_CYAN, NEON_PINK, SUN]} r={0.07} /></Rigid> : null}
      <GroundGlow r={big ? 12 : 9} color={NEON_CYAN} night={night} />
    </group>
  );
}

/** Memoised: the page re-renders a few times a second to show the hud, and the model never needs to. */
export const WaterParkModel = memo(WaterParkModelScene);
