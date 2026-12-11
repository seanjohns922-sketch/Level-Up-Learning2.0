"use client";
// Roller Coaster model for the play place (mockup). Built like the City Catalogue coaster (same four
// tracks, station and scenery), but its train hands over to the ride: while the explorer is riding,
// the ride draws the train itself so the explorer and the cars move in the very same frame.
import { useFrame } from "@react-three/fiber";
import { memo, useMemo, useRef } from "react";
import { CatmullRomCurve3, Vector3, type Group } from "three";
import { Ball, Block, Mat } from "@/components/world3d/premium-homes/HomeKit";
import { Post } from "@/components/world3d/premium-items/CityLifeItems";
import { Glow, StringLights, WARM } from "@/components/world3d/premium-items/ItemKit";
import { Pavement } from "@/components/world3d/premium-items/MainStreetItems";
import { Baked, ChaseBulbs, CoasterTrack, Floodlight, GroundGlow, Lawn, Live, Rigid, TrackSupports, rectangleBulbs, type CatalogueProps } from "@/components/world3d/premium-items/CatalogueKit";
import type { PlayModelProps } from "./play-kit";
import { buildFrames, faceAlong, newFrame, type TrackFrame, type TrackFrames, type V3 } from "./roller-coaster-ride-kit";
import { STATION, STATION_WIDTH, TRACKS, coasterSize, coasterTunnel, liftSpeed } from "./roller-coaster-tracks";

type Level = CatalogueProps["level"];
const NEON_PINK = "#ff4fd8", NEON_CYAN = "#3fe6ff", SUN = "#ffcc33", TIMBER = "#c98a52";
const PLAY = { teal: "#22c3b3", yellow: "#ffcc33", red: "#ff5e57", blue: "#4c8dff" };

export const COASTER_STYLE = {
  1: { rail: "#ffffff", spine: PLAY.teal, posts: PLAY.yellow, cars: [PLAY.red, PLAY.yellow, PLAY.blue], gauge: 0.8, carScale: 0.8, gap: 1.5 },
  2: { rail: "#d9d4c8", spine: "#a0522d", posts: TIMBER, cars: [PLAY.red, PLAY.red, PLAY.red, PLAY.red], gauge: 1.0, carScale: 1, gap: 1.9 },
  3: { rail: "#eef3f7", spine: PLAY.blue, posts: "#e9eef3", cars: [PLAY.yellow, PLAY.blue, PLAY.yellow, PLAY.blue], gauge: 1.1, carScale: 1, gap: 1.9 },
  4: { rail: "#f4f6ff", spine: NEON_PINK, posts: "#dfe5ee", cars: [NEON_CYAN, NEON_PINK, NEON_CYAN, NEON_PINK, NEON_CYAN], gauge: 1.1, carScale: 1, gap: 1.9 },
} as const;
/** Height of the station platform's top above the ground. */
export const platformTop = (level: Level) => 0.08 + (level === 1 ? 0.7 : 1.5);

export type CoasterLayout = {
  curve: CatmullRomCurve3;
  frames: TrackFrames;
  /** Metres along the track where the front car stops at the station. */
  stopS: number;
  /** Metres from the station to the top of the lift hill. */
  liftS: number;
  topY: number;
  /** Under the station roof the ride camera stays below this height. */
  roofCap: number;
};

/** The track as a curve and its frames, plus where the station and the lift hill are. */
export function coasterLayout(level: Level): CoasterLayout {
  const curve = new CatmullRomCurve3(TRACKS[level].map((p) => new Vector3(...p)), true, "catmullrom", 0.5);
  const frames = buildFrames(curve, true, 0.1);
  const station = STATION[level], f = newFrame();
  let topY = -Infinity, topS = 0, stopS = 0, best = Infinity;
  for (let s = 0; s < frames.length; s += 0.25) {
    frames.at(s, f);
    if (f.p.y > topY) { topY = f.p.y; topS = s; }
    const d = Math.hypot(f.p.x - station[0], f.p.z - station[2]);
    if (d < best) { best = d; stopS = s; }
  }
  return { curve, frames, stopS, liftS: (topS - stopS + frames.length) % frames.length, topY, roofCap: platformTop(level) + 2.85 };
}

/**
 * Leaves out a support post that would stand in the way of the track lower down (under a crossing,
 * under a helix), and any post under the loop once it tips past upright (a loop holds itself up from
 * the bottom), so the train never runs through a post.
 */
function crossingSkip(frames: TrackFrames) {
  const f = newFrame(), low: Vector3[] = [], tipped: Vector3[] = [];
  for (let s = 0; s < frames.length; s += 0.5) {
    frames.at(s, f);
    low.push(f.p.clone());
    if (f.up.y < 0.4) tipped.push(f.p.clone());
  }
  return (p: Vector3) => tipped.some((q) => q.distanceTo(p) < 0.8) || low.some((q) => q.y < p.y - 1.2 && Math.hypot(q.x - p.x, q.z - p.z) < 1.6);
}

/** Puts a car on the track `s` metres along, wheels on the rails, nose along the track. */
export function placeCar(car: Group, frames: TrackFrames, s: number, scratch: TrackFrame) {
  frames.at(s, scratch);
  car.position.copy(scratch.p);
  faceAlong(car, scratch.t, scratch.up);
}

/** One coaster car, built facing +z with the track point at its origin. */
export function CoasterCar({ colour, front, night, s = 1 }: { colour: string; front?: boolean; night: boolean; s?: number }) {
  return (
    <group scale={s} position={[0, 0.55 * s, 0]}>
      <Block size={[1.3, 0.62, 1.7]} pos={[0, 0.3, 0]} color={colour} r={0.22} />
      <Block size={[1.0, 0.2, 0.5]} pos={[0, 0.62, -0.25]} color="#22252c" r={0.08} />
      <Block size={[1.0, 0.2, 0.5]} pos={[0, 0.62, 0.42]} color="#22252c" r={0.08} />
      {/* Lap bars. */}
      <Block size={[1.0, 0.1, 0.1]} pos={[0, 0.95, 0.05]} color={SUN} r={0.04} />
      <Block size={[1.0, 0.1, 0.1]} pos={[0, 0.95, 0.72]} color={SUN} r={0.04} />
      {front ? <group>
        <Block size={[1.32, 0.5, 0.6]} pos={[0, 0.28, 1.0]} rot={[0.35, 0, 0]} color={colour} r={0.2} />
        {[-0.4, 0.4].map((x) => <Ball key={x} pos={[x, 0.42, 1.28]} r={0.1} color="#fff7d6" glow={night ? 3 : 0.6} />)}
      </group> : null}
      {[-0.55, 0.55].flatMap((z) => [-0.62, 0.62].map((x) => <mesh key={`${x}${z}`} position={[x, -0.12, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.16, 0.16, 0.14, 12]} /><Mat color="#2b313b" metal={0.4} /></mesh>))}
    </group>
  );
}

/** The whole train as a row of car groups; the caller places them every frame. */
export function TrainCars({ level, night, cars }: { level: Level; night: boolean; cars: React.MutableRefObject<(Group | null)[]> }) {
  const style = COASTER_STYLE[level];
  return <>{style.cars.map((colour, i) => <group key={i} ref={(g) => { cars.current[i] = g; }}><Rigid><CoasterCar colour={colour} front={i === 0} night={night} s={style.carScale} /></Rigid></group>)}</>;
}

/** The train going round on its own while nobody is riding. */
function IdleTrain({ level, night, layout }: { level: Level; night: boolean; layout: CoasterLayout }) {
  const cars = useRef<(Group | null)[]>([]);
  const lead = useRef(layout.stopS);
  const scratch = useMemo(() => newFrame(), []);
  const { frames, stopS, liftS, topY } = layout;
  const gap = COASTER_STYLE[level].gap;
  useFrame((_, raw) => {
    const delta = Math.min(raw, 1 / 20);
    const along = (lead.current - stopS + frames.length) % frames.length;
    const y = frames.at(lead.current, scratch).p.y;
    const speed = along < liftS ? liftSpeed(level, liftS) : Math.max(level === 1 ? 3.2 : 4, Math.sqrt(2 * 9.8 * Math.max(0, topY + 0.6 - y)) * 0.8);
    lead.current = (lead.current + speed * delta) % frames.length;
    cars.current.forEach((car, i) => { if (car) placeCar(car, frames, lead.current - i * gap, scratch); });
  });
  return <TrainCars level={level} night={night} cars={cars} />;
}

function CoasterStation({ level, night, w = 9 }: { level: Level; night: boolean; w?: number }) {
  const roof = [PLAY.red, "#a0522d", PLAY.blue, "#5a2fa0"][level - 1];
  return (
    <group>
      <Block size={[w, level === 1 ? 0.7 : 1.5, 3.2]} pos={[0, level === 1 ? 0.35 : 0.75, -2.3]} color={level === 4 ? "#2a2f45" : "#e9e2d0"} r={0.06} />
      {/* Steps up from the front. */}
      {level > 1 ? Array.from({ length: 4 }, (_, i) => <Block key={i} size={[2.4, 0.38, 0.5]} pos={[w / 2 - 1.6, 0.19 + i * 0.37, -0.45 - i * 0.4]} color="#cfccc4" r={0.02} />) : null}
      {/* Roof over the platform. */}
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Block key={`${x}${z}`} size={[0.16, 3.0, 0.16]} pos={[x * (w / 2 - 0.2), (level === 1 ? 0.7 : 1.5) + 1.5, -2.3 + z * 1.4]} color={level === 4 ? "#2a2f45" : "#ffffff"} r={0.03} />))}
      {[-1, 1].map((s) => <Block key={s} size={[w + 0.6, 0.14, 2.0]} pos={[0, (level === 1 ? 0.7 : 1.5) + 3.3, -2.3 + s * 0.85]} rot={[s * 0.32, 0, 0]} color={roof} r={0.04} />)}
      {level === 4 ? <Glow size={[w + 0.6, 0.06, 0.06]} pos={[0, 4.55, -0.6]} color={NEON_PINK} night={night} /> : null}
      {/* Queue railings. */}
      {[0.6, 1.5].map((z) => <Block key={z} size={[w - 2.4, 0.06, 0.06]} pos={[-1.2, 1.0, z]} color={level === 4 ? NEON_CYAN : "#c8ccd2"} r={0.02} glow={level === 4 && night ? 2 : 0} />)}
      {Array.from({ length: 5 }, (_, i) => <Post key={i} pos={[-w / 2 + 0.6 + i * ((w - 2.4) / 4), 1.05]} h={1.0} r={0.04} color="#8a96a3" />)}
    </group>
  );
}

function EntryArch({ night, w = 6, h = 5.5 }: { night: boolean; w?: number; h?: number }) {
  return (
    <group>
      {[-1, 1].map((s) => <Block key={s} size={[0.7, h, 0.7]} pos={[s * w / 2, h / 2, 0]} color="#22202e" r={0.12} />)}
      <Block size={[w + 1.2, 1.4, 0.6]} pos={[0, h + 0.4, 0]} color="#22202e" r={0.2} />
      {/* A glowing loop-the-loop picture instead of lettering. */}
      <mesh position={[0, h + 0.45, 0.32]}><torusGeometry args={[0.5, 0.09, 10, 36]} /><meshStandardMaterial color={NEON_CYAN} emissive={NEON_CYAN} emissiveIntensity={night ? 3 : 1} /></mesh>
      <Block size={[2.6, 0.09, 0.05]} pos={[0, h - 0.04, 0.32]} color={NEON_PINK} r={0.02} glow={night ? 3 : 1} />
      <group position={[0, h + 0.4, 0.33]}><ChaseBulbs points={rectangleBulbs(w + 0.9, 1.15, 0.38)} night={night} colours={[WARM, NEON_PINK]} r={0.06} /></group>
    </group>
  );
}

/* ───────── The grounds: lawn, a lake, trees, a queue, lights ───────── */
type Grounds = { lake: { x: number; z: number; rx: number; rz: number } | null; trees: { x: number; z: number; s: number; tint: number }[] };

/** A small seeded random, so the trees stand in the same places every time. */
function seeded(seed: number) {
  let n = seed;
  return () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };
}
/**
 * Lays out the grounds round the track: a lake where there is the most open ground inside the track,
 * and trees on a jittered grid wherever they are well clear of the track, the lake and the front plaza.
 */
function planGrounds(level: Level, frames: TrackFrames): Grounds {
  const [w, d] = coasterSize(level), f = newFrame(), track: [number, number][] = [];
  for (let s = 0; s < frames.length; s += 1.5) { frames.at(s, f); track.push([f.p.x, f.p.z]); }
  const clearance = (x: number, z: number) => track.reduce((best, [tx, tz]) => Math.min(best, Math.hypot(tx - x, tz - z)), Infinity);
  const plaza = d / 2 - 9;
  // The lake: the most open spot behind the plaza, as a circle, then stretched along x while it stays clear.
  let lake: Grounds["lake"] = null, best = 0;
  for (let x = -w / 2 + 6; x <= w / 2 - 6; x += 1) for (let z = -d / 2 + 6; z <= plaza - 4; z += 1) {
    const c = clearance(x, z);
    if (c > best) { best = c; lake = { x, z, rx: 0, rz: 0 }; }
  }
  if (lake && best >= 6) {
    const r = Math.min(best - 2.5, 9), fits = (rx: number) => Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2).every((a) => clearance(lake!.x + Math.cos(a) * rx, lake!.z + Math.sin(a) * r) > 2.5);
    let rx = r;
    while (rx < r * 2.2 && fits(rx + 1)) rx += 1;
    lake = { ...lake, rx, rz: r };
  } else lake = null;
  const random = seeded(level * 7919), trees: Grounds["trees"] = [];
  for (let x = -w / 2 + 3; x <= w / 2 - 3; x += 7) for (let z = -d / 2 + 3; z <= plaza; z += 7) {
    const tx = x + (random() - 0.5) * 4, tz = z + (random() - 0.5) * 4, s = 1.4 + random() * 0.8, tint = random();
    const inLake = lake && Math.hypot((tx - lake.x) / (lake.rx + 2), (tz - lake.z) / (lake.rz + 2)) < 1;
    if (!inLake && clearance(tx, tz) > 4.5 && Math.abs(tx) < w / 2 - 1.5 && Math.abs(tz) < d / 2 - 1.5) trees.push({ x: tx, z: tz, s, tint });
  }
  return { lake, trees };
}

/** A low-poly tree (few triangles, so a park full of them stays smooth on old iPads). */
function ParkTree({ x, z, s, tint }: { x: number; z: number; s: number; tint: number }) {
  const leaf = tint < 0.33 ? "#4fa64a" : tint < 0.66 ? "#5cb855" : "#3f9a57";
  return (
    <group position={[x, 0.08, z]} scale={s}>
      <mesh position={[0, 0.9, 0]} castShadow><cylinderGeometry args={[0.12, 0.17, 1.8, 6]} /><Mat color="#7a5230" /></mesh>
      <mesh position={[0, 2.25, 0]} castShadow><icosahedronGeometry args={[1, 0]} /><Mat color={leaf} rough={0.9} /></mesh>
      <mesh position={[0.35, 2.75, 0.15]} castShadow><icosahedronGeometry args={[0.65, 0]} /><Mat color={leaf} rough={0.9} /></mesh>
    </group>
  );
}
function Lake({ lake, night }: { lake: NonNullable<Grounds["lake"]>; night: boolean }) {
  return (
    <group position={[lake.x, 0, lake.z]} scale={[lake.rx, 1, lake.rz]}>
      {/* A sandy rim and the water, just above the lawn. */}
      <mesh position={[0, 0.12, 0]} receiveShadow><cylinderGeometry args={[1.08, 1.12, 0.1, 40]} /><Mat color="#d9c9a3" rough={1} /></mesh>
      <mesh position={[0, 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1, 40]} /><meshStandardMaterial color="#3fb4e8" emissive="#1a8fd0" emissiveIntensity={night ? 0.5 : 0.1} roughness={0.08} metalness={0.1} /></mesh>
    </group>
  );
}
/** Queue rails zig-zagging in front of the station, left of the steps. */
function QueueLine({ station, w, neon, night }: { station: V3; w: number; neon: boolean; night: boolean }) {
  const left = station[0] - w / 2 + 0.4, right = station[0] + w / 2 - 2.8, rows = [2.4, 3.6, 4.8];
  const colour = neon ? NEON_CYAN : "#c8ccd2";
  return (
    <group>
      {rows.map((dz) => <mesh key={dz} position={[(left + right) / 2, 1.0, station[2] + dz]}><boxGeometry args={[right - left, 0.07, 0.07]} /><Mat color={colour} glow={neon && night ? 2 : 0} /></mesh>)}
      {rows.flatMap((dz) => Array.from({ length: 4 }, (_, i) => <mesh key={`${dz}${i}`} position={[left + (i * (right - left)) / 3, 0.55, station[2] + dz]}><cylinderGeometry args={[0.05, 0.05, 1.0, 6]} /><Mat color="#8a96a3" metal={0.3} /></mesh>))}
    </group>
  );
}
/** Glowing hoops the Neon train swoops through on the way home. */
function LightTunnel({ from, to, night }: { from: V3; to: V3; night: boolean }) {
  const n = Math.max(2, Math.round(Math.abs(to[0] - from[0]) / 2.6));
  return (
    <group>
      {Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n, x = from[0] + (to[0] - from[0]) * t, y = from[1] + (to[1] - from[1]) * t, colour = i % 2 ? NEON_PINK : NEON_CYAN;
        return <mesh key={i} position={[x, y + 1.2, from[2]]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[4.2, 0.16, 6, 28, Math.PI * 1.25]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={night ? 3 : 1} /></mesh>;
      })}
    </group>
  );
}

/** The roller coaster as it stands: track, station and grounds, with the train going round (except while someone rides it: the ride brings its own). */
function RollerCoasterModelScene({ level, night, playing = false }: PlayModelProps) {
  const layout = useMemo(() => coasterLayout(level), [level]);
  const skip = useMemo(() => crossingSkip(layout.frames), [layout]);
  const grounds = useMemo(() => planGrounds(level, layout.frames), [level, layout]);
  const style = COASTER_STYLE[level];
  const station = STATION[level], stationW = STATION_WIDTH[level];
  const [w, d] = coasterSize(level), front = d / 2, neon = level === 4, tunnel = coasterTunnel(level);
  const booth: V3 = [station[0] + stationW / 2 + 2.6, 0.08, front - 2.6];
  return (
    <group>
      <Baked level={level} night={night}>
        <Pavement w={w} d={d} color={neon ? "#3b3f52" : "#d8d2c4"} />
        <Lawn w={w - 4} d={d - 11} pos={[0, 0.08, -4.5]} color={neon ? "#4fae5c" : "#74c95a"} />
        {grounds.lake ? <Lake lake={grounds.lake} night={night} /> : null}
        {grounds.trees.map((tree, i) => <ParkTree key={i} {...tree} />)}
        <CoasterTrack curve={layout.curve} samples={Math.round(layout.frames.length / 1.5)} gauge={style.gauge} rail={style.rail} spine={style.spine} glow={neon && night ? 1.2 : 0} />
        <TrackSupports curve={layout.curve} color={style.posts} r={level === 2 ? 0.2 : level === 4 ? 0.16 : 0.13} every={level === 2 ? 2.2 : 3.6} minHeight={level === 1 ? 0.9 : 1.6} skip={skip} />
        <group position={[station[0], 0.08, station[2] + 2.3]}><CoasterStation level={level} night={night} w={stationW} /></group>
        {level > 1 ? <QueueLine station={station} w={stationW} neon={neon} night={night} /> : null}
        {neon ? <group position={[station[0] - 1.2, 0.08, front - 1.2]}><EntryArch night={night} /></group> : null}
        {level >= 2 ? <group position={booth}>
          {/* A ticket booth with a striped roof. */}
          <Block size={[1.6, 2.2, 1.4]} pos={[0, 1.1, 0]} color={neon ? "#2a2f45" : "#fff1d9"} r={0.08} />
          <Glow size={[1.0, 0.6, 0.04]} pos={[0, 1.4, 0.71]} color={night ? WARM : "#ffe6b8"} night={night} />
          <mesh position={[0, 2.55, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[1.35, 0.8, 4]} /><Mat color={neon ? NEON_PINK : PLAY.red} glow={neon && night ? 1.2 : 0} /></mesh>
        </group> : null}
        {level >= 3 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => { const x = sx * (w / 2 - 2), z = sz * (d / 2 - 2); return <Floodlight key={i} pos={[x, 0, z]} h={neon ? 14 : 11} aim={Math.atan2(-x, -z)} night={night} />; }) : null}
      </Baked>
      {tunnel ? <Rigid><LightTunnel from={tunnel.from} to={tunnel.to} night={night} /></Rigid> : null}
      {playing ? null : <Live><IdleTrain level={level} night={night} layout={layout} /></Live>}
      {level >= 3 ? <Rigid><StringLights from={[-w / 2 + 2, 6, front - 0.6]} to={[w / 2 - 2, 6, front - 0.6]} night={night} n={Math.round(w / 1.6)} sag={1.4} colors={neon ? [NEON_PINK, NEON_CYAN, SUN] : [WARM, SUN]} r={0.08} /></Rigid> : null}
      <GroundGlow r={Math.max(8, Math.min(w, d) * 0.45)} color={neon ? NEON_PINK : WARM} night={night} />
    </group>
  );
}

/** Memoised: the page re-renders a few times a second to show the hud, and the model never needs to. */
export const RollerCoasterModel = memo(RollerCoasterModelScene);
