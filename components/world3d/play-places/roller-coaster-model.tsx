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
import { Pavement, Tree } from "@/components/world3d/premium-items/MainStreetItems";
import { Baked, ChaseBulbs, CoasterTrack, Floodlight, GroundGlow, Lawn, Live, Rigid, TrackSupports, rectangleBulbs, type CatalogueProps } from "@/components/world3d/premium-items/CatalogueKit";
import { buildFrames, faceAlong, newFrame, type TrackFrame, type TrackFrames, type V3 } from "./roller-coaster-ride-kit";

type Level = CatalogueProps["level"];
const NEON_PINK = "#ff4fd8", NEON_CYAN = "#3fe6ff", SUN = "#ffcc33", TIMBER = "#c98a52";
const PLAY = { teal: "#22c3b3", yellow: "#ffcc33", red: "#ff5e57", blue: "#4c8dff" };

/** The catalogue coaster's four tracks, point for point, so the ride and the drawn rails agree. */
const TRACKS: Record<Level, readonly V3[]> = {
  // A kiddie oval with one little hill.
  1: [[-6, 1.0, 3.6], [0, 1.0, 4.2], [5.5, 1.4, 3.4], [8, 2.8, 0], [5.5, 2.0, -3.4], [0, 1.1, -4.2], [-5.5, 1.8, -3.4], [-8.2, 2.6, 0]],
  // Timber hills round the plot.
  2: [[-9, 1.6, 6], [-2, 1.6, 6.4], [4, 3.5, 6], [9, 7.2, 4.5], [11.5, 6.6, 0], [9, 2.2, -4.5], [3, 5.2, -6], [-3, 2.0, -6], [-9, 4.8, -5], [-12, 3.0, -1], [-12, 2.0, 3.5]],
  // Steel: a tall lift hill, a big drop and a banked turn back.
  3: [[-11, 2.0, 8], [-3, 2.0, 8.4], [4, 5, 8], [9, 11.5, 6.5], [12.5, 12.2, 2.5], [12, 6, -3], [8, 1.8, -7], [0, 6.5, -8.2], [-7, 2.4, -7.8], [-13, 6, -4.5], [-14.5, 4.0, 1], [-14, 2.4, 5.5]],
  // Neon: lift hill, a huge drop, a full vertical loop, a camelback and home.
  4: [[-13, 2.2, 8.6], [-5, 2.2, 8.8], [2, 3.6, 8.6], [8, 10, 8.2], [12.5, 17.4, 6.6], [15.4, 16.6, 2.6], [15.6, 9, -2.4], [13, 2.4, -6.6], [8.5, 1.8, -7.4], [4.5, 2.0, -7.4], [0.2, 6.8, -7.0], [4.5, 11.6, -6.6], [8.6, 6.8, -6.2], [4.5, 2.0, -5.8], [-1.5, 2.6, -5.6], [-8, 9.0, -6.2], [-13.4, 5.2, -4.8], [-16, 2.8, -0.6], [-16, 2.4, 5.2]],
};
export const COASTER_STYLE = {
  1: { rail: "#ffffff", spine: PLAY.teal, posts: PLAY.yellow, cars: [PLAY.red, PLAY.yellow, PLAY.blue], gauge: 0.8, carScale: 0.8, gap: 1.5 },
  2: { rail: "#d9d4c8", spine: "#a0522d", posts: TIMBER, cars: [PLAY.red, PLAY.red, PLAY.red, PLAY.red], gauge: 1.0, carScale: 1, gap: 1.9 },
  3: { rail: "#eef3f7", spine: PLAY.blue, posts: "#e9eef3", cars: [PLAY.yellow, PLAY.blue, PLAY.yellow, PLAY.blue], gauge: 1.1, carScale: 1, gap: 1.9 },
  4: { rail: "#f4f6ff", spine: NEON_PINK, posts: "#dfe5ee", cars: [NEON_CYAN, NEON_PINK, NEON_CYAN, NEON_PINK, NEON_CYAN], gauge: 1.1, carScale: 1, gap: 1.9 },
} as const;
export const STATION: Record<Level, V3> = { 1: [0, 0, 4.2], 2: [-5.5, 0, 6.2], 3: [-7, 0, 8.2], 4: [-9, 0, 8.7] };
export const STATION_WIDTH: Record<Level, number> = { 1: 6, 2: 9, 3: 9, 4: 9 };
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
 * Leaves out a support post that would stand in the way of the track lower down (under the loop, under
 * a crossing), so the train never runs through a post.
 */
function crossingSkip(frames: TrackFrames) {
  const f = newFrame(), low: Vector3[] = [];
  for (let s = 0; s < frames.length; s += 0.5) low.push(frames.at(s, f).p.clone());
  return (p: Vector3) => low.some((q) => q.y < p.y - 1.2 && Math.hypot(q.x - p.x, q.z - p.z) < 1.6);
}

/** Whether the ride has the train (the model then hides its own). One ride at a time in the preview. */
export const coasterRideState = { riding: false };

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
  const holder = useRef<Group>(null);
  const cars = useRef<(Group | null)[]>([]);
  const lead = useRef(layout.stopS);
  const scratch = useMemo(() => newFrame(), []);
  const { frames, stopS, liftS, topY } = layout;
  const gap = COASTER_STYLE[level].gap;
  useFrame((_, raw) => {
    const delta = Math.min(raw, 1 / 20);
    if (holder.current) holder.current.visible = !coasterRideState.riding;
    if (coasterRideState.riding) return;
    const along = (lead.current - stopS + frames.length) % frames.length;
    const y = frames.at(lead.current, scratch).p.y;
    const speed = level === 1 ? 3.2 : along < liftS ? 3.4 : Math.max(4, Math.sqrt(2 * 9.8 * Math.max(0, topY + 0.6 - y)) * 0.8);
    lead.current = (lead.current + speed * delta) % frames.length;
    cars.current.forEach((car, i) => { if (car) placeCar(car, frames, lead.current - i * gap, scratch); });
  });
  return <group ref={holder}><TrainCars level={level} night={night} cars={cars} /></group>;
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

/** The roller coaster as it stands: track, station and scenery, with the train going round. */
function RollerCoasterModelScene({ level, night }: CatalogueProps) {
  const layout = useMemo(() => coasterLayout(level), [level]);
  const skip = useMemo(() => crossingSkip(layout.frames), [layout]);
  const style = COASTER_STYLE[level];
  const station = STATION[level];
  const plaza: [number, number] = level === 1 ? [20, 13] : level === 2 ? [28, 18] : level === 3 ? [33, 22] : [35.6, 23.6];
  return (
    <group>
      <Baked level={level} night={night}>
        <Pavement w={plaza[0]} d={plaza[1]} color={level === 4 ? "#3b3f52" : "#d8d2c4"} />
        <Lawn w={plaza[0] - 4} d={plaza[1] - 6} pos={[0, 0.08, -1.2]} color={level === 4 ? "#4fae5c" : "#74c95a"} />
        <CoasterTrack curve={layout.curve} gauge={style.gauge} rail={style.rail} spine={style.spine} glow={level === 4 && night ? 1.2 : 0} />
        <TrackSupports curve={layout.curve} color={style.posts} r={level === 2 ? 0.2 : 0.13} every={level === 2 ? 2.2 : 3.6} minHeight={level === 1 ? 0.9 : 1.6} skip={skip} />
        <group position={[station[0], 0.08, station[2] + 2.3]}><CoasterStation level={level} night={night} w={STATION_WIDTH[level]} /></group>
        {level >= 3 ? [[-14, 9.5], [14, 9.5], [15.5, -10]].map(([x, z], i) => <Tree key={i} pos={[x, 0.08, z]} s={1.2} />) : null}
        {level === 4 ? <group position={[7.5, 0.08, 10.6]}><EntryArch night={night} /></group> : null}
        {level >= 2 ? <group position={[level === 4 ? 1.5 : 4, 0.08, plaza[1] / 2 - 1.6]}>
          {/* A ticket booth with a striped roof. */}
          <Block size={[1.6, 2.2, 1.4]} pos={[0, 1.1, 0]} color={level === 4 ? "#2a2f45" : "#fff1d9"} r={0.08} />
          <Glow size={[1.0, 0.6, 0.04]} pos={[0, 1.4, 0.71]} color={night ? WARM : "#ffe6b8"} night={night} />
          <mesh position={[0, 2.55, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[1.35, 0.8, 4]} /><Mat color={level === 4 ? NEON_PINK : PLAY.red} glow={level === 4 && night ? 1.2 : 0} /></mesh>
        </group> : null}
        {level === 4 ? [[-17, -11], [17, -11], [-17, 11]].map(([x, z], i) => <Floodlight key={i} pos={[x, 0, z]} h={10} aim={Math.atan2(-x, -z)} night={night} />) : null}
      </Baked>
      <Live><IdleTrain level={level} night={night} layout={layout} /></Live>
      {level === 4 ? <Rigid><StringLights from={[-17.5, 6, 11]} to={[17.5, 6, 11]} night={night} n={30} sag={1.2} colors={[NEON_PINK, NEON_CYAN, SUN]} r={0.08} /></Rigid> : null}
      <GroundGlow r={level === 4 ? 14 : 8} color={level === 4 ? NEON_PINK : WARM} night={night} />
    </group>
  );
}

/** Memoised: the page re-renders a few times a second to show the hud, and the model never needs to. */
export const RollerCoasterModel = memo(RollerCoasterModelScene);
