"use client";
// City Catalogue mockups, fun days out: roller coaster, water park, cinema and bowling. Four levels
// each, in world metres (the explorer stands about 2 m tall; the front faces +z). Each one reacts
// when the explorer comes close. Still parts bake into a few draws; moving parts stay live.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type MutableRefObject, type ReactNode } from "react";
import { AdditiveBlending, CatmullRomCurve3, Color, DoubleSide, LatheGeometry, Vector2, Vector3, type Group, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial } from "three";
import { Ball, Block, Mat } from "@/components/world3d/premium-homes/HomeKit";
import { Post, RoundTable, Umbrella } from "./CityLifeItems";
import { Glow, Spin, StringLights, WARM } from "./ItemKit";
import { Awning, Block3, Door, FlatRoof, Pavement, Planter, Tree, Windows } from "./MainStreetItems";
import { useExplorer } from "./TowerDefenceModels";
import { Baked, Bead, ChaseBulbs, CoasterTrack, Extra, Floodlight, GroundGlow, Lawn, Live, Rigid, TrackSupports, WaterSheet, rectangleBulbs, useAwake, useLoop, type CatalogueProps, type V3 } from "./CatalogueKit";

const NEON_PINK = "#ff4fd8", NEON_CYAN = "#3fe6ff", SUN = "#ffcc33", SLATE = "#3d4654", TIMBER = "#c98a52", TIMBER_DARK = "#8f5a2e";
const PLAY = { teal: "#22c3b3", yellow: "#ffcc33", red: "#ff5e57", blue: "#4c8dff", purple: "#9a63ff", orange: "#ff9f45" };

/* ════════════════ Roller Coaster (18 × 12 squares: 36 × 24 m) ════════════════ */
const COASTER_TRACKS: Record<1 | 2 | 3 | 4, readonly V3[]> = {
  // A kiddie oval with one little hill.
  1: [[-6, 1.0, 3.6], [0, 1.0, 4.2], [5.5, 1.4, 3.4], [8, 2.8, 0], [5.5, 2.0, -3.4], [0, 1.1, -4.2], [-5.5, 1.8, -3.4], [-8.2, 2.6, 0]],
  // Timber hills round the plot.
  2: [[-9, 1.6, 6], [-2, 1.6, 6.4], [4, 3.5, 6], [9, 7.2, 4.5], [11.5, 6.6, 0], [9, 2.2, -4.5], [3, 5.2, -6], [-3, 2.0, -6], [-9, 4.8, -5], [-12, 3.0, -1], [-12, 2.0, 3.5]],
  // Steel: a tall lift hill, a big drop and a banked turn back.
  3: [[-11, 2.0, 8], [-3, 2.0, 8.4], [4, 5, 8], [9, 11.5, 6.5], [12.5, 12.2, 2.5], [12, 6, -3], [8, 1.8, -7], [0, 6.5, -8.2], [-7, 2.4, -7.8], [-13, 6, -4.5], [-14.5, 4.0, 1], [-14, 2.4, 5.5]],
  // Neon: lift hill, a huge drop, a full vertical loop, a camelback and home.
  4: [[-13, 2.2, 8.6], [-5, 2.2, 8.8], [2, 3.6, 8.6], [8, 10, 8.2], [12.5, 17.4, 6.6], [15.4, 16.6, 2.6], [15.6, 9, -2.4], [13, 2.4, -6.6], [8.5, 1.8, -7.4], [4.5, 2.0, -7.4], [0.2, 6.8, -7.0], [4.5, 11.6, -6.6], [8.6, 6.8, -6.2], [4.5, 2.0, -5.8], [-1.5, 2.6, -5.6], [-8, 9.0, -6.2], [-13.4, 5.2, -4.8], [-16, 2.8, -0.6], [-16, 2.4, 5.2]],
};
const COASTER_STYLE = {
  1: { rail: "#ffffff", spine: PLAY.teal, posts: PLAY.yellow, cars: [PLAY.red, PLAY.yellow, PLAY.blue], gauge: 0.8 },
  2: { rail: "#d9d4c8", spine: "#a0522d", posts: TIMBER, cars: [PLAY.red, PLAY.red, PLAY.red, PLAY.red], gauge: 1.0 },
  3: { rail: "#eef3f7", spine: PLAY.blue, posts: "#e9eef3", cars: [PLAY.yellow, PLAY.blue, PLAY.yellow, PLAY.blue], gauge: 1.1 },
  4: { rail: "#f4f6ff", spine: NEON_PINK, posts: "#dfe5ee", cars: [NEON_CYAN, NEON_PINK, NEON_CYAN, NEON_PINK, NEON_CYAN], gauge: 1.1 },
} as const;
function CoasterCar({ colour, front, night, s = 1 }: { colour: string; front?: boolean; night: boolean; s?: number }) {
  // Built facing +z (CarOnTrack looks along the track, which is +z in the car's own space).
  return (
    <group scale={s} position={[0, 0.55, 0]}>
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
/** The train runs the track; while the explorer stands at the station it pulls in and waits there. */
function CoasterTrain({ level, night, curve, station }: { level: 1 | 2 | 3 | 4; night: boolean; curve: ReturnType<typeof useLoop>; station: V3 }) {
  const { group, state } = useExplorer(level === 1 ? 7 : 9);
  const style = COASTER_STYLE[level];
  const { topY, stopU, liftEnd } = useMemo(() => {
    let topY = 0, topU = 0, stopU = 0, best = Infinity;
    for (let i = 0; i < 400; i++) {
      const u = i / 400, p = curve.getPointAt(u);
      if (p.y > topY) { topY = p.y; topU = u; }
      const d = Math.hypot(p.x - station[0], p.z - station[2]);
      if (d < best) { best = d; stopU = u; }
    }
    return { topY, stopU, liftEnd: topU };
  }, [curve, station]);
  const spacing = (level === 1 ? 1.5 : 1.9) / curve.getLength();
  const lead = useRef(0);
  // One clock for the whole train: the lead car's place on the track; the others follow behind it.
  const speed = (u: number, y: number) => {
    if (level === 1) return 3.2;
    if (u < liftEnd && u > stopU) return 3.4; // the chain lift
    const fall = Math.sqrt(2 * 9.8 * Math.max(0, topY + 0.6 - y)) * (level === 4 ? 0.88 : 0.8);
    return Math.max(4, fall);
  };
  const cars = style.cars.length;
  const awake = useAwake();
  useFrame((_, delta) => { if (!awake.current) return;
    const s = state.current;
    const p = curve.getPointAt(lead.current);
    const toStop = (stopU - lead.current + 1) % 1;
    if (s.near && toStop < 0.012) return; // hold at the platform while the explorer is there
    lead.current = (lead.current + (Math.min(0.05, delta) * speed(lead.current, p.y)) / curve.getLength()) % 1;
  });
  return (
    <group>
      <group ref={group} position={station} />
      {Array.from({ length: cars }, (_, i) => <CarOnTrack key={i} curve={curve} lead={lead} back={i * spacing}><Rigid><CoasterCar colour={style.cars[i]} front={i === 0} night={night} s={level === 1 ? 0.8 : 1} /></Rigid></CarOnTrack>)}
    </group>
  );
}
function CarOnTrack({ curve, lead, back, children }: { curve: ReturnType<typeof useLoop>; lead: MutableRefObject<number>; back: number; children: ReactNode }) {
  const ref = useRef<Group>(null);
  const ahead = useMemo(() => new Vector3(), []);
  const up = useMemo(() => new Vector3(), []);
  const awake = useAwake();
  useFrame(() => { if (!awake.current) return;
    const g = ref.current;
    if (!g) return;
    const u = (lead.current - back + 1) % 1;
    g.position.copy(curve.getPointAt(u));
    curve.getPointAt((u + 0.003) % 1, ahead);
    // Through the loop the car's roof points at the loop's middle, so lookAt needs a turning "up".
    const tangent = ahead.clone().sub(g.position).normalize();
    up.set(0, 1, 0);
    if (Math.abs(tangent.y) > 0.6) up.set(-tangent.x, 0, -tangent.z).normalize().multiplyScalar(Math.sign(tangent.y));
    g.up.copy(up);
    g.lookAt(ahead);
  });
  return <group ref={ref}>{children}</group>;
}
function CoasterStation({ level, night, w = 9 }: { level: 1 | 2 | 3 | 4; night: boolean; w?: number }) {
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
function EntryArch({ night, w = 6, h = 5.5, colour = NEON_PINK }: { night: boolean; w?: number; h?: number; colour?: string }) {
  return (
    <group>
      {[-1, 1].map((s) => <Block key={s} size={[0.7, h, 0.7]} pos={[s * w / 2, h / 2, 0]} color="#22202e" r={0.12} />)}
      <Block size={[w + 1.2, 1.4, 0.6]} pos={[0, h + 0.4, 0]} color="#22202e" r={0.2} />
      {/* A glowing loop-the-loop picture instead of lettering. */}
      <mesh position={[0, h + 0.45, 0.32]}><torusGeometry args={[0.5, 0.09, 10, 36]} /><meshStandardMaterial color={NEON_CYAN} emissive={NEON_CYAN} emissiveIntensity={night ? 3 : 1} /></mesh>
      <Block size={[2.6, 0.09, 0.05]} pos={[0, h - 0.04, 0.32]} color={colour} r={0.02} glow={night ? 3 : 1} />
      <group position={[0, h + 0.4, 0.33]}><ChaseBulbs points={rectangleBulbs(w + 0.9, 1.15, 0.38)} night={night} colours={[WARM, NEON_PINK]} r={0.06} /></group>
    </group>
  );
}
function RollerCoaster({ level, night }: CatalogueProps) {
  const curve = useLoop(COASTER_TRACKS[level], 0.5);
  const style = COASTER_STYLE[level];
  const station: V3 = level === 1 ? [0, 0, 4.2] : level === 2 ? [-5.5, 0, 6.2] : level === 3 ? [-7, 0, 8.2] : [-9, 0, 8.7];
  const plaza: [number, number] = level === 1 ? [20, 13] : level === 2 ? [28, 18] : level === 3 ? [33, 22] : [35.6, 23.6];
  return (
    <group>
      <Baked level={level} night={night}>
        <Pavement w={plaza[0]} d={plaza[1]} color={level === 4 ? "#3b3f52" : "#d8d2c4"} />
        <Lawn w={plaza[0] - 4} d={plaza[1] - 6} pos={[0, 0.08, -1.2]} color={level === 4 ? "#4fae5c" : "#74c95a"} />
        <CoasterTrack curve={curve} gauge={style.gauge} rail={style.rail} spine={style.spine} glow={level === 4 && night ? 1.2 : 0} />
        <TrackSupports curve={curve} color={style.posts} r={level === 2 ? 0.2 : 0.13} every={level === 2 ? 2.2 : 3.6} minHeight={level === 1 ? 0.9 : 1.6} />
        <group position={[station[0], 0.08, station[2] + 2.3]}><CoasterStation level={level} night={night} w={level === 1 ? 6 : 9} /></group>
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
      <Live><CoasterTrain level={level} night={night} curve={curve} station={station} /></Live>
      {level === 4 ? <Rigid><StringLights from={[-17.5, 6, 11]} to={[17.5, 6, 11]} night={night} n={30} sag={1.2} colors={[NEON_PINK, NEON_CYAN, SUN]} r={0.08} /></Rigid> : null}
      <GroundGlow r={level === 4 ? 14 : 8} color={level === 4 ? NEON_PINK : WARM} night={night} />
    </group>
  );
}

/* ════════════════ Water Park (12 × 10 squares: 24 × 20 m) ════════════════ */
const WATER = "#5fe0ff";
function waterMaterial(night: boolean, opacity = 0.7) {
  return <meshStandardMaterial color={WATER} emissive="#29b6f6" emissiveIntensity={night ? 0.9 : 0.25} transparent opacity={opacity} roughness={0.05} depthWrite={false} />;
}
/** A ground jet: a column of water that bobs, and shoots high while the explorer is close. */
function Jets({ spots, night, reach = 5 }: { spots: [number, number][]; night: boolean; reach?: number }) {
  const { group, state } = useExplorer(reach);
  const ref = useRef<Group>(null);
  const awake = useAwake();
  useFrame(({ clock }) => { if (!awake.current) return;
    const t = clock.elapsedTime, near = state.current.near;
    ref.current?.children.forEach((jet, i) => {
      const h = (near ? 2.6 : 1.0) * (0.55 + 0.45 * Math.abs(Math.sin(t * 2.2 + i * 1.3)));
      jet.scale.set(1, Math.max(0.05, h), 1);
    });
  });
  return (
    <group ref={group}>
      <group ref={ref}>{spots.map(([x, z], i) => <group key={i} position={[x, 0.1, z]}><mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.09, 0.14, 1, 10, 1, true]} />{waterMaterial(night, 0.75)}</mesh></group>)}</group>
    </group>
  );
}
/** A water arch: a curve of drops from one nozzle to the ground. */
function WaterArch({ from, to, h, night }: { from: V3; to: V3; h: number; night: boolean }) {
  const ref = useRef<Group>(null);
  const awake = useAwake();
  useFrame(({ clock }) => { if (!awake.current) return; ref.current?.children.forEach((drop, i) => { const t = (clock.elapsedTime * 0.9 + i / 14) % 1; drop.position.set(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + Math.sin(t * Math.PI) * h, from[2] + (to[2] - from[2]) * t); }); });
  return <group ref={ref}>{Array.from({ length: 14 }, (_, i) => <mesh key={i}><sphereGeometry args={[0.11, 8, 6]} />{waterMaterial(night, 0.85)}</mesh>)}</group>;
}
/** The giant bucket fills, then tips over in a big splash; it tips straight away while the explorer is close. */
function TippingBucket({ pos, night, s = 1 }: { pos: V3; night: boolean; s?: number }) {
  const { group, state } = useExplorer(9);
  const bucket = useRef<Group>(null), fill = useRef<Mesh>(null), pour = useRef<Mesh>(null), ring = useRef<Mesh>(null);
  const clock = useRef(0);
  const awake = useAwake();
  useFrame((_, delta) => { if (!awake.current) return;
    const near = state.current.near;
    clock.current += delta * (near ? 1.8 : 1);
    const cycle = 9, t = clock.current % cycle;
    const filling = Math.min(1, t / 6.5), tipping = t > 6.5 ? Math.sin(Math.min(1, (t - 6.5) / 1.2) * Math.PI) : 0;
    if (bucket.current) bucket.current.rotation.x = tipping * 2.1;
    if (fill.current) fill.current.scale.y = Math.max(0.05, t > 6.5 ? 1 - Math.min(1, (t - 6.5) / 0.8) : filling);
    const pouring = t > 6.9 && t < 8.3;
    if (pour.current) { pour.current.visible = pouring; pour.current.scale.set(1 + tipping * 0.6, 1, 1 + tipping * 0.6); }
    if (ring.current) {
      const r = t > 7.1 ? (t - 7.1) * 4.5 : 0;
      ring.current.visible = r > 0 && r < 6;
      ring.current.scale.setScalar(Math.max(0.01, r));
      (ring.current.material as MeshBasicMaterial).opacity = 0.6 * (1 - r / 6);
    }
  });
  return (
    <group ref={group} position={pos} scale={s}>
      <group ref={bucket}>
        <mesh position={[0, 0, 0]} castShadow><cylinderGeometry args={[1.5, 1.1, 1.8, 24, 1, true]} /><meshStandardMaterial color={SUN} side={DoubleSide} roughness={0.5} /></mesh>
        <mesh position={[0, -0.9, 0]}><cylinderGeometry args={[1.1, 1.1, 0.08, 24]} /><Mat color={PLAY.orange} /></mesh>
        <mesh position={[0, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.5, 0.1, 8, 32]} /><Mat color={PLAY.red} /></mesh>
        <group position={[0, -0.85, 0]}><mesh ref={fill} position={[0, 0, 0]}><cylinderGeometry args={[1.3, 1.1, 1.6, 24]} />{waterMaterial(night, 0.8)}</mesh></group>
      </group>
      {/* The axle it swings on. */}
      <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.12, 3.6, 10]} /><Mat color={SLATE} metal={0.4} /></mesh>
      <mesh ref={pour} position={[0, -pos[1] / 2 / s + 0.4, 1.5]} visible={false}><cylinderGeometry args={[1.0, 1.6, pos[1] / s - 0.8, 20, 1, true]} />{waterMaterial(night, 0.55)}</mesh>
      <mesh ref={ring} position={[0, -pos[1] / s + 0.15, 1.8]} rotation={[-Math.PI / 2, 0, 0]} visible={false}><ringGeometry args={[0.8, 1, 40]} /><meshBasicMaterial color="#e8fbff" transparent opacity={0.6} depthWrite={false} side={DoubleSide} /></mesh>
    </group>
  );
}
function SplashPad({ r, colours }: { r: number; colours: string[] }) {
  return (
    <group>
      <mesh position={[0, 0.05, 0]} receiveShadow><cylinderGeometry args={[r, r, 0.08, 48]} /><Mat color={colours[0]} rough={0.9} /></mesh>
      {colours.slice(1).map((c, i) => <mesh key={i} position={[0, 0.095 + i * 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[r * (0.25 + i * 0.25), r * (0.25 + i * 0.25) + 0.35, 48]} /><Mat color={c} /></mesh>)}
    </group>
  );
}
/** An open slide (a half-pipe) along a set of points. */
function OpenSlide({ points, colour, r = 0.55, tube = false }: { points: V3[]; colour: string; night?: boolean; r?: number; tube?: boolean }) {
  const curve = useMemo(() => new CatmullRomCurve3(points.map((p) => new Vector3(...p))), [points]);
  return (
    <group>
      <mesh castShadow><tubeGeometry args={[curve, Math.max(24, points.length * 14), r, 14, false]} /><meshStandardMaterial color={colour} side={DoubleSide} roughness={0.35} transparent={!tube} opacity={tube ? 1 : 0.98} /></mesh>
    </group>
  );
}
function SlideTower({ h, w = 3, colour = PLAY.teal, roof = PLAY.red }: { h: number; w?: number; colour?: string; roof?: string; night?: boolean }) {
  return (
    <group>
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Block key={`${x}${z}`} size={[0.24, h + 2.2, 0.24]} pos={[x * w / 2, (h + 2.2) / 2, z * w / 2]} color={colour} r={0.05} />))}
      {Array.from({ length: Math.floor(h / 2.2) }, (_, i) => <Block key={i} size={[w + 0.2, 0.2, w + 0.2]} pos={[0, (i + 1) * 2.2 > h ? h : (i + 1) * 2.2, 0]} color={TIMBER} r={0.04} />)}
      <Block size={[w + 0.2, 0.2, w + 0.2]} pos={[0, h, 0]} color={TIMBER} r={0.04} />
      {[-1, 1].map((s) => <Block key={s} size={[0.08, 1.0, w]} pos={[s * w / 2, h + 0.6, 0]} color={colour} r={0.02} />)}
      <Block size={[w, 1.0, 0.08]} pos={[0, h + 0.6, -w / 2]} color={colour} r={0.02} />
      <mesh position={[0, h + 2.7, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[w * 0.9, 1.4, 4]} /><Mat color={roof} /></mesh>
      {/* Stairs zig-zag up the back. */}
      {Array.from({ length: Math.round(h / 0.4) }, (_, i) => <Block key={`s${i}`} size={[1.0, 0.12, 0.45]} pos={[(Math.floor(i / 6) % 2 ? -1 : 1) * 0.6 + w / 2 + 0.6, 0.2 + i * 0.4, -w / 2 + ((i % 6) * 0.45)]} color="#e9eef3" r={0.02} />)}
    </group>
  );
}
function Lounger({ pos, rot = 0, colour }: { pos: V3; rot?: number; colour: string }) {
  return <group position={pos} rotation={[0, rot, 0]}><Block size={[0.7, 0.12, 1.9]} pos={[0, 0.35, 0]} color={colour} r={0.05} /><Block size={[0.7, 0.12, 0.7]} pos={[0, 0.6, -0.75]} rot={[0.7, 0, 0]} color={colour} r={0.05} />{[-1, 1].flatMap((x) => [-1, 1].map((z) => <Block key={`${x}${z}`} size={[0.06, 0.3, 0.06]} pos={[x * 0.3, 0.15, z * 0.8]} color="#e9eef3" r={0.02} />))}</group>;
}
function LazyRiver({ r, w, night }: { r: number; w: number; night: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.2, 0]}><torusGeometry args={[r + w / 2 + 0.15, 0.2, 8, 64]} /><Mat color="#f4efe6" /></mesh>
      <mesh position={[0, 0.2, 0]}><torusGeometry args={[r - w / 2 - 0.15, 0.2, 8, 64]} /><Mat color="#f4efe6" /></mesh>
      <mesh position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[r - w / 2, r + w / 2, 64]} /><meshStandardMaterial color="#3fd0ff" emissive="#1aa8e0" emissiveIntensity={night ? 0.7 : 0.15} roughness={0.06} /></mesh>
    </group>
  );
}
/** Rubber rings floating round the lazy river. */
function Floaties({ r, n = 5 }: { r: number; n?: number }) {
  return <group position={[0, 0.25, 0]}><Spin speed={0.18}>{Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * r, 0, Math.sin(a) * r]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.45, 0.17, 10, 24]} /><Mat color={[PLAY.red, SUN, PLAY.teal, PLAY.purple, PLAY.orange][i % 5]} /></mesh>; })}</Spin></group>;
}
function helix(cx: number, cz: number, top: number, bottom: number, r: number, turns: number, start = 0, n = 24): V3[] {
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = start + t * turns * Math.PI * 2; return [cx + Math.cos(a) * r, top - (top - bottom) * t, cz + Math.sin(a) * r] as V3; });
}
function WaterPark({ level, night }: CatalogueProps) {
  if (level === 1) return (
    <group>
      <Baked level={level} night={night}>
        <Pavement w={13} d={11} color="#e8e2d4" />
        <SplashPad r={5} colours={[PLAY.teal, SUN, PLAY.blue, PLAY.red]} />
        {/* Mushroom shower and a shade sail. */}
        <group position={[-3.2, 0, -2.4]}><Post pos={[0, 0]} h={2.4} r={0.12} color={PLAY.red} /><mesh position={[0, 2.5, 0]} castShadow><sphereGeometry args={[1.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><Mat color={PLAY.red} /></mesh>{Array.from({ length: 8 }, (_, i) => <Ball key={i} pos={[Math.cos(i) * 0.9, 2.45, Math.sin(i) * 0.9]} r={0.12} color="#ffffff" />)}</group>
        <group position={[4.6, 0, 3.6]}><Lounger pos={[0, 0, 0]} colour={SUN} /><Lounger pos={[-1.1, 0, 0]} colour={PLAY.teal} /><Umbrella pos={[-0.5, 0, -1.4]} color={PLAY.orange} r={1.2} h={2.4} /></group>
      </Baked>
      <Live><Jets spots={[[0, 0], [1.6, 0.4], [-1.4, 1.2], [0.6, -1.8], [-1.0, -1.2], [2.2, -1.6], [-2.4, 0.2], [1.2, 2.2]]} night={night} /></Live>
      <Live><WaterArch from={[3.6, 1.0, -2.6]} to={[0.6, 0.1, -0.6]} h={1.8} night={night} /><WaterArch from={[-3.6, 1.0, 2.4]} to={[-0.8, 0.1, 0.6]} h={1.8} night={night} /></Live>
      <GroundGlow r={6} color={NEON_CYAN} night={night} />
    </group>
  );
  if (level === 2) return (
    <group>
      <Baked level={level} night={night}>
        <Pavement w={18} d={15} color="#e8e2d4" />
        <group position={[-3.4, 0, 1.6]}><SplashPad r={4} colours={[PLAY.teal, SUN, PLAY.blue]} /></group>
        <group position={[4.4, 0, -3.6]}><SlideTower h={4.4} night={night} /></group>
        {/* The landing: a shallow splash basin. */}
        <group position={[4.8, 0, 3.8]}><Block size={[5.2, 0.5, 4.2]} pos={[0, 0.25, 0]} color="#f4efe6" r={0.1} /><WaterSheet size={[4.6, 3.6]} pos={[0, 0.52, 0]} night={night} /></group>
        <OpenSlide points={[[4.4, 4.6, -2.0], [4.6, 3.8, 0.0], [5.6, 2.4, 1.0], [5.0, 1.2, 2.2], [4.8, 0.8, 3.0]]} colour={SUN} night={night} />
        <group position={[-6.4, 0, -4.6]}><Lounger pos={[0, 0, 0]} colour={PLAY.red} /><Lounger pos={[1.1, 0, 0]} colour={SUN} /><Umbrella pos={[0.55, 0, -1.4]} color={PLAY.teal} r={1.2} h={2.4} /></group>
      </Baked>
      <Live><group position={[-3.4, 0, 1.6]}><Jets spots={[[0, 0], [1.4, 0.4], [-1.2, 1.0], [0.5, -1.6], [-1.0, -1.0], [1.8, -1.2]]} night={night} /></group></Live>
      <GroundGlow r={8} color={NEON_CYAN} night={night} />
    </group>
  );
  const big = level === 4;
  return (
    <group>
      <Baked level={level} night={night}>
        <Pavement w={big ? 23.6 : 21} d={big ? 19.6 : 17.5} color={big ? "#e4dccb" : "#e8e2d4"} />
        <group position={[-5.6, 0, 3.6]}><LazyRiver r={big ? 4.2 : 3.6} w={1.6} night={night} /></group>
        <group position={[-5.6, 0, 3.6]}><SplashPad r={big ? 2.6 : 2.1} colours={[SUN, PLAY.red, PLAY.teal]} /></group>
        <group position={[4.6, 0, -4.4]}><SlideTower h={big ? 8.8 : 6.6} w={big ? 4 : 3.2} colour={big ? PLAY.purple : PLAY.teal} roof={big ? NEON_PINK : PLAY.red} night={night} /></group>
        {/* Landing basin. */}
        <group position={[6.0, 0, 4.4]}><Block size={[9.4, 0.5, 5.4]} pos={[0, 0.25, 0]} color="#f4efe6" r={0.12} /><WaterSheet size={[8.8, 4.8]} pos={[0, 0.52, 0]} night={night} /></group>
        <OpenSlide points={helix(4.6, -4.4, big ? 8.8 : 6.6, 1.2, 3.2, 1.25, -Math.PI / 2)} colour={SUN} night={night} />
        <OpenSlide points={[[6.6, big ? 8.8 : 6.6, -4.4], [9.6, big ? 6.8 : 5.0, -3.2], [9.8, 4.2, -0.8], [8.4, 2.2, 1.4], [7.6, 0.9, 3.6]]} colour={PLAY.red} night={night} r={0.7} tube />
        {big ? <group>
          <OpenSlide points={[[2.6, 8.8, -4.4], [-0.4, 7.2, -5.8], [-2.0, 4.8, -4.0], [0.4, 2.6, -1.4], [3.0, 1.2, 2.4], [3.6, 0.8, 4.0]]} colour={NEON_CYAN} night={night} r={0.6} tube />
          {/* The funnel ride: a huge bowl on its side. */}
          <group position={[-6.4, 0, -5.8]}>
            <mesh position={[0, 3.2, 0]} rotation={[Math.PI - 0.2, 0, 0]} castShadow><coneGeometry args={[3.4, 3.2, 32, 1, true]} /><meshStandardMaterial color={PLAY.orange} side={DoubleSide} roughness={0.4} /></mesh>
            <mesh position={[0, 4.75, -0.3]} rotation={[-0.2, 0, 0]}><torusGeometry args={[3.35, 0.16, 8, 40]} /><Mat color={SUN} /></mesh>
            <mesh position={[0, 1.65, 0.3]}><cylinderGeometry args={[0.7, 0.7, 0.3, 20]} /><Mat color={PLAY.orange} /></mesh>
            {[-1, 1].map((s) => <Block key={s} size={[0.3, 4.4, 0.3]} pos={[s * 2.6, 2.2, 0.6]} color={SLATE} r={0.05} />)}
          </group>
          <OpenSlide points={[[-4.2, 6.2, -3.4], [-5.0, 5.4, -4.6], [-6.0, 4.6, -4.8]]} colour={PLAY.orange} night={night} r={0.5} />
          {[[-11, -9], [11, -9], [-11, 9], [11, 8.6]].map(([x, z], i) => <group key={i} position={[x, 0, z]}><Post pos={[0, 0]} h={5} r={0.16} color="#7a5230" />{Array.from({ length: 7 }, (_, j) => <Block key={j} size={[0.5, 0.08, 2.6]} pos={[Math.cos((j / 7) * Math.PI * 2) * 1.1, 5.0, Math.sin((j / 7) * Math.PI * 2) * 1.1]} rot={[0.25, -(j / 7) * Math.PI * 2 + Math.PI / 2, 0]} color="#3fa34d" r={0.03} />)}</group>)}
        </group> : null}
        {/* Loungers and umbrellas along the front. */}
        {[-9.8, -8.6, 9.6].map((x, i) => <Lounger key={x} pos={[x, 0, big ? 8.2 : 7.4]} rot={Math.PI} colour={[PLAY.red, SUN, PLAY.teal][i]} />)}
        <Umbrella pos={[-9.2, 0, big ? 6.6 : 5.8]} color={PLAY.orange} r={1.3} h={2.5} />
        {/* Lifeguard chair. */}
        <group position={[1.6, 0, 6.6]}><Block size={[1.2, 0.12, 1.0]} pos={[0, 2.2, 0]} color={PLAY.red} r={0.04} />{[-1, 1].flatMap((x) => [-1, 1].map((z) => <Block key={`${x}${z}`} size={[0.1, 2.2, 0.1]} pos={[x * 0.5, 1.1, z * 0.4]} color="#ffffff" r={0.02} />))}<Umbrella pos={[0, 2.2, 0]} color={SUN} alt={PLAY.red} r={0.9} h={1.6} /></group>
        {big ? <group>{Array.from({ length: 4 }, (_, i) => <Block key={i} size={[4.1, 0.05, 0.05]} pos={[4.6, 2.2 * (i + 1), -2.35]} color={NEON_CYAN} r={0.02} glow={night ? 3 : 0.6} />)}</group> : null}
      </Baked>
      <Live><group position={[-5.6, 0, 3.6]}><Floaties r={big ? 4.2 : 3.6} /><Jets spots={[[0, 0], [1.0, 0.6], [-0.9, 0.8], [0.4, -1.2], [-1.0, -0.6]]} night={night} /></group></Live>
      {big ? <Live><TippingBucket pos={[4.6, 12.2, -4.4]} night={night} /></Live> : <Live><WaterArch from={[2.6, 2.4, -2.4]} to={[0.2, 0.2, 0.6]} h={2} night={night} /></Live>}
      {big ? <Rigid><StringLights from={[-11.5, 4.6, 9.4]} to={[11.5, 4.6, 9.4]} night={night} n={24} sag={0.9} colors={[NEON_CYAN, NEON_PINK, SUN]} r={0.07} /></Rigid> : null}
      <GroundGlow r={big ? 12 : 9} color={NEON_CYAN} night={night} />
    </group>
  );
}

/* ════════════════ Cinema (8 × 6 squares: 16 × 12 m) ════════════════ */
/** A screen that "plays a film": slow colour sweeps, brighter while the explorer is close. */
function MovieScreen({ w, h, night, reach = 9 }: { w: number; h: number; night: boolean; reach?: number }) {
  const { group, state } = useExplorer(reach);
  const ref = useRef<MeshStandardMaterial>(null);
  const colours = useMemo(() => ["#3fe6ff", "#ff9f45", "#9a63ff", "#7dff8a", "#ff4fd8"], []);
  const awake = useAwake();
  useFrame(({ clock }) => { if (!awake.current) return;
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime * 0.35, i = Math.floor(t) % colours.length, f = t % 1;
    m.emissive.set(colours[i]).lerp(new Color(colours[(i + 1) % colours.length]), f);
    m.emissiveIntensity = (state.current.near ? 2.2 : 0.9) * (night ? 1.4 : 1);
  });
  return <group ref={group}><mesh><planeGeometry args={[w, h]} /><meshStandardMaterial ref={ref} color="#101820" emissive="#3fe6ff" emissiveIntensity={1} /></mesh></group>;
}
/** Kernels pop up out of a giant popcorn box: a few at a time, lots while the explorer is close. */
function PopcornPops({ pos, r = 0.7, reach = 9 }: { pos: V3; night?: boolean; r?: number; reach?: number }) {
  const { group, state } = useExplorer(reach);
  const ref = useRef<Group>(null);
  const awake = useAwake();
  useFrame(({ clock }) => { if (!awake.current) return;
    const rate = state.current.near ? 1.4 : 0.55;
    ref.current?.children.forEach((k, i) => {
      const t = (clock.elapsedTime * rate + i * 0.37) % 1;
      const a = i * 2.4;
      k.position.set(Math.cos(a) * r * 0.5 * t, Math.sin(t * Math.PI) * 1.4 * r, Math.sin(a) * r * 0.5 * t);
    });
  });
  return <group ref={group} position={pos}><group ref={ref}>{Array.from({ length: 10 }, (_, i) => <mesh key={i}><icosahedronGeometry args={[0.14 * r * 1.6, 0]} /><Mat color="#fff4d6" /></mesh>)}</group></group>;
}
function PopcornBox({ pos, h = 1.6, r = 0.7 }: { pos: V3; h?: number; r?: number; night?: boolean }) {
  return (
    <group position={pos}>
      {Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[Math.cos((i / 12) * Math.PI * 2) * r * 0.9, h / 2, Math.sin((i / 12) * Math.PI * 2) * r * 0.9]} rotation={[0, -(i / 12) * Math.PI * 2, 0]}><boxGeometry args={[0.06, h, r * 0.48]} /><Mat color={i % 2 ? "#ffffff" : PLAY.red} /></mesh>)}
      <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r, r * 0.78, h, 24]} /><Mat color="#ffffff" /></mesh>
      {Array.from({ length: 9 }, (_, i) => <Bead key={i} pos={[Math.cos(i * 2.3) * r * 0.55, h + 0.1 + (i % 3) * 0.12, Math.sin(i * 2.3) * r * 0.55]} r={r * 0.3} color="#fff4d6" />)}
    </group>
  );
}
function FilmReel({ r, night }: { r: number; night: boolean }) {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r, r, 0.3, 32]} /><Mat color="#2b313b" metal={0.4} /></mesh>
      {Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 0.17]}><circleGeometry args={[r * 0.24, 20]} /><meshStandardMaterial color={NEON_CYAN} emissive={NEON_CYAN} emissiveIntensity={night ? 3 : 0.8} /></mesh>; })}
      <mesh position={[0, 0, 0.17]}><circleGeometry args={[r * 0.12, 16]} /><Mat color={SUN} /></mesh>
    </group>
  );
}
/** Searchlights sweeping the night sky outside a premiere. */
function Searchlights({ pos, night }: { pos: V3[]; night: boolean }) {
  const ref = useRef<Group>(null);
  const awake = useAwake();
  useFrame(({ clock }) => { if (!awake.current) return; ref.current?.children.forEach((beam, i) => { beam.rotation.z = Math.sin(clock.elapsedTime * 0.6 + i * 2) * 0.45; beam.rotation.x = Math.cos(clock.elapsedTime * 0.45 + i) * 0.2; }); });
  if (!night) return null;
  return <group ref={ref}>{pos.map((p, i) => <group key={i} position={p}><mesh position={[0, 11, 0]}><coneGeometry args={[1.6, 22, 20, 1, true]} /><meshBasicMaterial color="#cfe9ff" transparent opacity={0.13} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} /></mesh></group>)}</group>;
}
function BeanBag({ pos, colour }: { pos: V3; colour: string }) {
  return <Ball pos={[pos[0], 0.32, pos[2]]} r={0.55} scale={[1, 0.6, 1]} color={colour} />;
}
function Marquee({ w, night, colour = PLAY.red }: { w: number; night: boolean; colour?: string }) {
  return (
    <group>
      <Block size={[w, 0.9, 1.6]} pos={[0, 0, 0.8]} color={colour} r={0.1} />
      <Glow size={[w - 0.6, 0.5, 0.04]} pos={[0, 0, 1.62]} color="#fff7d6" night={night} />
      {/* Film-strip squares instead of lettering. */}
      {Array.from({ length: Math.round(w / 0.7) }, (_, i) => <Block key={i} size={[0.36, 0.26, 0.03]} pos={[-w / 2 + 0.6 + i * 0.7, 0, 1.65]} color="#22252c" r={0.03} />)}
      <group position={[0, 0, 1.62]}><ChaseBulbs points={rectangleBulbs(w - 0.1, 0.8, 0.32)} night={night} /></group>
    </group>
  );
}
function PosterBox({ pos, colour, night }: { pos: V3; colour: string; night: boolean }) {
  return <group position={pos}><Block size={[1.0, 1.5, 0.12]} pos={[0, 0, 0]} color="#d8b260" r={0.04} /><Glow size={[0.8, 1.3, 0.03]} pos={[0, 0, 0.06]} color={colour} night={night} /><Ball pos={[0, 0.15, 0.09]} r={0.18} color="#ffffff" /></group>;
}
function Cinema({ level, night }: CatalogueProps) {
  if (level === 1) return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={14} d={10} color="#6fc457" />
        {/* An inflatable screen, bean bags and a projector cart. */}
        <group position={[0, 0, -3.0]}>
          <Block size={[8.2, 0.9, 1.4]} pos={[0, 0.45, 0]} color={PLAY.blue} r={0.4} />
          {[-1, 1].map((s) => <Block key={s} size={[0.9, 5.6, 1.0]} pos={[s * 3.8, 3.2, 0]} color={PLAY.blue} r={0.4} />)}
          <Block size={[8.4, 0.9, 1.0]} pos={[0, 6.0, 0]} color={PLAY.blue} r={0.4} />
          {[-1, 1].map((s) => <Block key={`r${s}`} size={[0.12, 5.2, 0.12]} pos={[s * 3.2, 2.6, -1.4]} rot={[0.3, 0, 0]} color="#ffffff" r={0.02} />)}
        </group>
        {[[-2.4, 1.4], [-0.8, 1.8], [0.8, 1.8], [2.4, 1.4], [-1.6, 3.4], [1.6, 3.4]].map(([x, z], i) => <BeanBag key={i} pos={[x, 0, z]} colour={[PLAY.red, SUN, PLAY.teal, PLAY.purple, PLAY.orange, PLAY.blue][i]} />)}
        <group position={[0, 0, 4.4]}><RoundTable r={0.4} color="#2b313b" /><Block size={[0.5, 0.35, 0.6]} pos={[0, 1.2, 0]} color="#2b313b" r={0.06} /></group>
        <group position={[4.8, 0, 3.0]}><PopcornBox pos={[0, 0, 0]} h={1.1} r={0.5} night={night} /></group>
      </Baked>
      <Live><group position={[0, 3.3, -2.45]}><MovieScreen w={6.6} h={4.4} night={night} /></group></Live>
      <Extra><PopcornPops pos={[4.8, 1.2, 3.0]} night={night} r={0.5} /></Extra>
      {night ? <mesh position={[0, 2.4, 0.9]} rotation={[Math.PI / 2 - 0.12, 0, 0]}><coneGeometry args={[3.2, 6.8, 24, 1, true]} /><meshBasicMaterial color="#cfe9ff" transparent opacity={0.08} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} /></mesh> : null}
      <Rigid><StringLights from={[-6.5, 2.8, 5]} to={[6.5, 2.8, 5]} night={night} n={18} sag={0.5} colors={[WARM]} /></Rigid>
      <GroundGlow r={5} color={WARM} night={night} pos={[0, 0, 2]} />
    </group>
  );
  const w = level === 2 ? 10 : level === 3 ? 13 : 14.6, h = level === 2 ? 6 : level === 3 ? 7 : 8.4, d = level === 4 ? 8 : 7;
  const wall = level === 2 ? "#f2d7a6" : level === 3 ? "#f6e3c4" : "#4a2f7a";
  const trim = level === 4 ? NEON_PINK : PLAY.red;
  return (
    <group>
      <Baked level={level} night={night}>
        <Pavement w={15.8} d={11.8} color={level === 4 ? "#3b3f52" : undefined} />
        <group position={[0, 0.08, -1.6]}>
          <Block3 w={w} h={h} d={d} color={wall} />
          {/* Art-deco steps up the middle of the front. */}
          <Block size={[3.4, h + 1.6, 0.6]} pos={[0, (h + 1.6) / 2 + 0.2, d / 2]} color={level === 4 ? "#3a2f58" : "#fff1d9"} r={0.08} />
          <Block size={[2.4, h + 2.6, 0.6]} pos={[0, (h + 2.6) / 2 + 0.2, d / 2 + 0.2]} color={trim} r={0.08} glow={level === 4 && night ? 0.6 : 0} />
          {[-1, 1].map((s) => <Block key={s} size={[0.18, h, 0.1]} pos={[s * (w / 2 - 0.4), h / 2 + 0.2, d / 2 + 0.06]} color={trim} r={0.03} glow={level === 4 && night ? 2 : 0} />)}
          <group position={[0, 3.3, d / 2]}><Marquee w={level === 2 ? 7 : 9} night={night} colour={level === 4 ? "#22202e" : PLAY.red} /></group>
          <Door x={-1.0} z={d / 2 + 0.05} w={1.1} glass night={night} /><Door x={1.0} z={d / 2 + 0.05} w={1.1} glass night={night} />
          {[-1, 1].map((s) => <PosterBox key={s} pos={[s * (w / 2 - 1.4), 1.6, d / 2 + 0.08]} colour={s > 0 ? NEON_CYAN : PLAY.orange} night={night} />)}
          {level >= 3 ? <group>
            {/* A tall blade sign: film frames and a star. */}
            <group position={[w / 2 - 0.8, h + 1.6, d / 2 + 0.5]}>
              <Block size={[0.5, 5, 1.4]} pos={[0, 0, 0]} color={level === 4 ? "#22202e" : PLAY.red} r={0.1} />
              {Array.from({ length: 5 }, (_, i) => <Glow key={i} size={[0.04, 0.6, 0.9]} pos={[0.27, -1.8 + i * 0.9, 0]} color={[SUN, NEON_CYAN, NEON_PINK][i % 3]} night={night} />)}
              <group position={[0, 3.0, 0]} rotation={[0, Math.PI / 2, 0]}><mesh><cylinderGeometry args={[0.55, 0.55, 0.12, 5]} /><Mat color={SUN} glow={night ? 2 : 0.5} /></mesh></group>
            </group>
            <Windows x0={-w / 2 + 1.4} x1={-2.4} y={h - 1.2} z={d / 2 + 0.02} n={2} w={1.0} h={1.0} night={night} />
            <Windows x0={2.4} x1={w / 2 - 1.8} y={h - 1.2} z={d / 2 + 0.02} n={2} w={1.0} h={1.0} night={night} />
          </group> : null}
          <FlatRoof w={w} d={d} y={h + 0.2} color={level === 4 ? "#2a1d4d" : "#a8463a"} trim={level === 4 ? NEON_PINK : "#fff1d9"} />
        </group>
        {/* Red carpet and rope posts. */}
        {level >= 3 ? <group>
          <Block size={[2.6, 0.03, 4.2]} pos={[0, 0.1, 4.2]} color="#c3202b" r={0.01} />
          {[-1, 1].flatMap((s) => [2.6, 4.0, 5.4].map((z) => <group key={`${s}${z}`} position={[s * 1.6, 0.08, z]}><Post pos={[0, 0]} h={1.0} r={0.05} color="#e8c46a" /><Ball pos={[0, 1.05, 0]} r={0.08} color="#e8c46a" /></group>))}
          {[-1, 1].flatMap((s) => [3.3, 4.7].map((z) => <Block key={`rope${s}${z}`} size={[0.05, 0.05, 1.3]} pos={[s * 1.6, 0.85, z]} color="#c3202b" r={0.02} />))}
        </group> : <Planter pos={[-4.4, 0.08, 3.6]} />}
        {level === 3 ? <group position={[-5.6, 0.08, 3.4]}><Block size={[1.8, 1.0, 1.0]} pos={[0, 0.5, 0]} color={PLAY.red} r={0.08} /><PopcornBox pos={[0, 1.0, 0]} h={0.9} r={0.45} night={night} /></group> : null}
        {level === 4 ? <group>
          {/* Curved glass foyer at the front corner. */}
          <group position={[-5.0, 0.08, 1.4]}>
            <mesh position={[0, 2.2, 0]}><cylinderGeometry args={[2.0, 2.0, 4.4, 32, 1, true, -Math.PI / 2, Math.PI]} /><meshStandardMaterial color="#cfe9ff" emissive={WARM} emissiveIntensity={night ? 0.8 : 0.05} transparent opacity={0.5} side={DoubleSide} /></mesh>
            <mesh position={[0, 4.5, 0]}><cylinderGeometry args={[2.2, 2.2, 0.3, 32]} /><Mat color="#3a2f58" /></mesh>
            <Glow size={[4.2, 0.06, 0.06]} pos={[0, 4.36, 0]} color={NEON_CYAN} night={night} />
          </group>
          <PopcornBox pos={[3.6, h + 0.75, -1.6]} h={2.6} r={1.3} night={night} />
        </group> : null}
      </Baked>
      {level === 4 ? <Live><group position={[-3.4, h + 2.8, -1.6]}><Spin speed={0.6} axis="z"><FilmReel r={1.5} night={night} /></Spin></group></Live> : null}
      {level === 4 ? <Extra><PopcornPops pos={[3.6, h + 3.6, -1.6]} night={night} r={1.3} /></Extra> : null}
      {level === 3 ? <Extra><PopcornPops pos={[-5.6, 2.0, 3.4]} night={night} r={0.45} /></Extra> : null}
      {level === 4 ? <Extra><Searchlights pos={[[-6.6, 0.1, 5.2], [6.6, 0.1, 5.2]]} night={night} /></Extra> : null}
      <GroundGlow r={6} color={level === 4 ? NEON_PINK : WARM} night={night} pos={[0, 0, 3.6]} />
    </group>
  );
}

/* ════════════════ Bowling (7 × 5 squares: 14 × 10 m) ════════════════ */
let pinGeometry: LatheGeometry | null = null;
function pinShape() {
  if (pinGeometry) return pinGeometry;
  const profile = [[0, 0], [0.11, 0], [0.16, 0.1], [0.19, 0.24], [0.16, 0.4], [0.09, 0.52], [0.085, 0.6], [0.11, 0.7], [0.09, 0.8], [0, 0.84]].map(([x, y]) => new Vector2(x, y));
  pinGeometry = new LatheGeometry(profile, 14);
  return pinGeometry;
}
const PIN_SPOTS: [number, number][] = [[0, 0], [-0.17, 0.3], [0.17, 0.3], [-0.34, 0.6], [0, 0.6], [0.34, 0.6], [-0.51, 0.9], [-0.17, 0.9], [0.17, 0.9], [0.51, 0.9]];
/**
 * One lane, running along -x (the bowler stands at +x). While the explorer is close a ball rolls
 * down and knocks the pins flying, then they reset.
 */
function Lane({ length, night, glow, reach = 7, idle = 0, s = 1 }: { length: number; night: boolean; glow?: string; reach?: number; idle?: number; s?: number }) {
  const { group, state } = useExplorer(reach);
  const ball = useRef<Group>(null), pins = useRef<Group>(null), flash = useRef<Mesh>(null);
  const t = useRef(idle);
  const awake = useAwake();
  useFrame((_, delta) => { if (!awake.current) return;
    const near = state.current.near;
    // Bowls every 4 s while the explorer is close, every 12 s otherwise.
    t.current += delta;
    const cycle = near ? 4 : 12;
    if (t.current > cycle) t.current = 0;
    const roll = Math.min(1, t.current / 1.3), hit = t.current > 1.3 ? t.current - 1.3 : 0;
    if (ball.current) { ball.current.position.x = (length / 2 - 0.6) - roll * (length - 1.2); ball.current.visible = t.current < 1.6; ball.current.rotation.z = roll * 20; }
    pins.current?.children.forEach((pin, i) => {
      const [px, pz] = PIN_SPOTS[i];
      const fly = Math.min(1, hit * 2.5);
      const dir = Math.atan2(pz - 0.2, px + 0.0001);
      pin.position.set(-length / 2 + 0.7 - pz - fly * (0.4 + i * 0.05), Math.sin(fly * Math.PI) * 0.4, px + Math.cos(dir) * fly * 0.6);
      pin.rotation.set(fly * (1.2 + (i % 3) * 0.3), 0, fly * 1.5 * (i % 2 ? 1 : -1));
      pin.visible = !(hit > 1.6);
    });
    if (flash.current) flash.current.visible = hit > 0 && hit < 0.6;
  });
  return (
    <group ref={group} scale={s}>
      <Block size={[length, 0.1, 1.1]} pos={[0, 0.05, 0]} color="#e2b77c" r={0.02} metal={0.1} rough={0.25} />
      {[-1, 1].map((side) => <Block key={side} size={[length, 0.06, 0.24]} pos={[0, 0.03, side * 0.67]} color="#2b313b" r={0.02} />)}
      {glow ? [-1, 1].map((side) => <Block key={`g${side}`} size={[length, 0.04, 0.05]} pos={[0, 0.09, side * 0.8]} color={glow} r={0.01} glow={night ? 3 : 1} />) : null}
      {/* Arrows on the lane. */}
      {[-0.3, 0, 0.3].map((z) => <mesh key={z} position={[length / 2 - 3, 0.105, z]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}><circleGeometry args={[0.07, 3]} /><Mat color="#8f5a2e" /></mesh>)}
      <group ref={pins}>{PIN_SPOTS.map((_, i) => <group key={i}><mesh geometry={pinShape()} castShadow><meshStandardMaterial color="#ffffff" roughness={0.3} /></mesh><mesh position={[0, 0.66, 0]}><cylinderGeometry args={[0.1, 0.1, 0.05, 12]} /><meshStandardMaterial color="#e5484d" /></mesh></group>)}</group>
      <group ref={ball} position={[length / 2 - 0.6, 0.22, 0]}><mesh castShadow><sphereGeometry args={[0.2, 18, 14]} /><meshStandardMaterial color={glow ?? "#4c8dff"} emissive={glow ?? "#000000"} emissiveIntensity={glow && night ? 1.4 : 0} roughness={0.15} metalness={0.2} /></mesh></group>
      <mesh ref={flash} position={[-length / 2 + 0.8, 0.8, 0]} visible={false}><sphereGeometry args={[0.9, 16, 12]} /><meshBasicMaterial color={glow ?? SUN} transparent opacity={0.35} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
    </group>
  );
}
function GiantPin({ s, night, glow }: { s: number; night: boolean; glow?: string }) {
  return <group scale={s}><mesh geometry={pinShape()} castShadow><meshStandardMaterial color="#ffffff" emissive={glow ?? "#000000"} emissiveIntensity={glow && night ? 0.25 : 0} roughness={0.35} /></mesh><mesh position={[0, 0.62, 0]}><cylinderGeometry args={[0.092, 0.092, 0.04, 14]} /><meshStandardMaterial color={glow ?? "#e5484d"} emissive={glow ?? "#000000"} emissiveIntensity={glow && night ? 2 : 0} /></mesh><mesh position={[0, 0.69, 0]}><cylinderGeometry args={[0.103, 0.103, 0.04, 14]} /><meshStandardMaterial color={glow ?? "#e5484d"} emissive={glow ?? "#000000"} emissiveIntensity={glow && night ? 2 : 0} /></mesh></group>;
}
function Bowling({ level, night }: CatalogueProps) {
  if (level === 1) return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={13} d={5} color="#74c95a" />
        {/* A timber backyard lane with a ball rack and a scoreboard on an easel. */}
        <Block size={[11.4, 0.22, 1.9]} pos={[0, 0.11, 0]} color={TIMBER_DARK} r={0.04} />
        <group position={[5.6, 0, 1.6]}><Block size={[1.4, 0.6, 0.6]} pos={[0, 0.3, 0]} color={TIMBER} r={0.04} />{[-0.4, 0, 0.4].map((x, i) => <Ball key={x} pos={[x, 0.78, 0]} r={0.2} color={[PLAY.blue, PLAY.red, SUN][i]} />)}</group>
        <group position={[3.6, 0, -1.8]}><Block size={[1.4, 1.0, 0.08]} pos={[0, 1.4, 0]} color="#22252c" r={0.03} /><Block size={[1.2, 0.8, 0.02]} pos={[0, 1.4, 0.05]} color="#f4efe6" r={0.01} />{[-1, 1].map((s) => <Block key={s} size={[0.06, 1.9, 0.06]} pos={[s * 0.6, 0.95, 0.2]} rot={[-0.15, 0, 0]} color={TIMBER} r={0.02} />)}</group>
      </Baked>
      <Live><group position={[0, 0.2, 0]}><Lane length={10.6} night={night} /></group></Live>
      <Rigid><StringLights from={[-6, 2.6, 1.6]} to={[6, 2.6, 1.6]} night={night} n={14} sag={0.4} colors={[WARM]} /></Rigid>
      <GroundGlow r={4} color={WARM} night={night} />
    </group>
  );
  const lanes = level === 2 ? 2 : 3, w = level === 2 ? 10.4 : 13, d = level === 2 ? 6.4 : 7.6, h = level === 4 ? 6.4 : 5.2;
  const cosmic = level === 4;
  const wall = level === 2 ? "#e8eef6" : level === 3 ? "#ffe0a8" : "#3b2a6e";
  const accent = level === 2 ? PLAY.blue : level === 3 ? PLAY.red : NEON_PINK;
  return (
    <group>
      <Baked level={level} night={night}>
        <Pavement w={13.8} d={9.8} color={cosmic ? "#3b3f52" : undefined} />
        <group position={[0, 0.08, -0.6]}>
          {/* A hollow hall (so the lanes inside show through the glass roof and the long front window). */}
          <Block size={[w + 0.12, 0.3, d + 0.12]} pos={[0, 0.15, 0]} color="#a7a39a" r={0.03} />
          <Block size={[w, h, 0.3]} pos={[0, h / 2 + 0.2, -d / 2 + 0.15]} color={wall} r={0.04} />
          {[-1, 1].map((s) => <Block key={s} size={[0.3, h, d]} pos={[s * (w / 2 - 0.15), h / 2 + 0.2, 0]} color={wall} r={0.04} />)}
          <Block size={[w, 0.7, 0.3]} pos={[0, 0.55, d / 2 - 0.15]} color={wall} r={0.04} />
          <Block size={[w, h - 3.6, 0.3]} pos={[0, 3.8 + (h - 3.6) / 2, d / 2 - 0.15]} color={wall} r={0.04} />
          <mesh position={[-0.6, 2.25, d / 2 - 0.1]}><planeGeometry args={[w - 2.6, 3.0]} /><meshStandardMaterial color="#cfe9ff" transparent opacity={0.2} roughness={0.05} metalness={0.2} depthWrite={false} /></mesh>
          {Array.from({ length: 5 }, (_, i) => <Block key={`m${i}`} size={[0.1, 3.0, 0.12]} pos={[-0.6 - (w - 2.6) / 2 + (i * (w - 2.6)) / 4, 2.25, d / 2 - 0.05]} color={cosmic ? "#3a2f58" : SLATE} r={0.02} />)}
          <Block size={[1.4, 3.0, 0.3]} pos={[w / 2 - 1.0, 2.25, d / 2 - 0.15]} color={wall} r={0.04} />
          <Door x={w / 2 - 1.0} z={d / 2 + 0.05} w={1.1} glass night={night} />
          <Block size={[w + 0.3, 0.5, 0.6]} pos={[0, 3.6, d / 2 + 0.25]} color={accent} r={0.08} glow={cosmic && night ? 0.7 : 0} />
          {cosmic ? <Glow size={[w + 0.3, 0.06, 0.06]} pos={[0, 3.32, d / 2 + 0.56]} color={NEON_CYAN} night={night} /> : <Awning w={2.0} y={2.9} z={d / 2 - 0.1} colours={[accent, "#fff6e6"]} />}
          {/* A glass roof over the lanes, so they show from the hub's high camera. */}
          <group position={[0, h + 0.2, 0]}>
            <Block size={[w, 0.2, 1.4]} pos={[0, 0.1, -d / 2 + 0.7]} color={SLATE} r={0.03} />
            <Block size={[w, 0.2, 1.0]} pos={[0, 0.1, d / 2 - 0.5]} color={SLATE} r={0.03} />
            {[-1, 1].map((s) => <Block key={s} size={[1.0, 0.2, d]} pos={[s * (w / 2 - 0.5), 0.1, 0]} color={SLATE} r={0.03} />)}
            {Array.from({ length: Math.round(w / 2) - 1 }, (_, i) => <Block key={i} size={[0.12, 0.18, d - 2.2]} pos={[-w / 2 + 2 + i * 2, 0.12, 0.2]} color={cosmic ? NEON_CYAN : "#e9eef3"} r={0.02} glow={cosmic && night ? 1.6 : 0} />)}
            <mesh position={[0, 0.16, 0.2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[w - 2, d - 2.4]} /><meshStandardMaterial color="#cfe9ff" transparent opacity={0.18} roughness={0.05} metalness={0.2} depthWrite={false} /></mesh>
            <Block size={[w + 0.12, 0.5, 0.18]} pos={[0, 0.35, d / 2]} color={cosmic ? "#3a2f58" : "#fffaf0"} r={0.03} />
            <Block size={[w + 0.12, 0.5, 0.18]} pos={[0, 0.35, -d / 2]} color={cosmic ? "#3a2f58" : "#fffaf0"} r={0.03} />
          </group>
          {/* Lit floor inside. */}
          <Block size={[w - 0.6, 0.05, d - 0.6]} pos={[0, 0.32, 0]} color={cosmic ? "#2a1d55" : "#e9e2d0"} r={0.01} glow={cosmic && night ? 0.3 : 0} />
          {level >= 3 ? [-1, 1].map((s) => <group key={s} position={[s * 2.4, 2.9, -d / 2 + 0.4]}><Block size={[1.4, 0.8, 0.1]} pos={[0, 0, 0]} color="#16202b" r={0.04} /><Glow size={[1.2, 0.6, 0.03]} pos={[0, 0, 0.06]} color={cosmic ? NEON_CYAN : "#ffb020"} night={night} /></group>) : null}
        </group>
        {level === 2 ? <group><Planter pos={[-5.6, 0.08, 3.6]} /><Planter pos={[5.6, 0.08, 3.6]} /></group> : null}
        {cosmic ? <group>{[-1, 1].map((s) => <Glow key={s} size={[0.1, h, 0.1]} pos={[s * (w / 2 + 0.06), h / 2 + 0.3, -0.6 + d / 2 + 0.06]} color={NEON_PINK} night={night} />)}</group> : null}
      </Baked>
      {/* The lanes, inside behind the glass. */}
      <Live><group position={[-0.6, 0.42, -0.6]}>{Array.from({ length: lanes }, (_, i) => <group key={i} position={[0, 0, d / 2 - 1.2 - i * 1.45]}><Lane length={w - 3.2} night={night} glow={cosmic ? [NEON_CYAN, NEON_PINK, SUN][i] : undefined} reach={9} idle={i * 1.3} /></group>)}</group></Live>
      {level >= 3 ? <Live><group position={[cosmic ? -2.6 : 0, h + 0.5, -0.6]}><Spin speed={cosmic ? 0.7 : 0}><GiantPin s={cosmic ? 5.2 : 4.4} night={night} glow={cosmic ? NEON_PINK : undefined} /></Spin></group></Live> : null}
      {cosmic ? <Live><group position={[2.8, h + 1.9, -0.6]}><Spin speed={-0.9}><mesh castShadow><sphereGeometry args={[1.4, 28, 20]} /><meshStandardMaterial color="#3a2f8a" emissive="#6a3cff" emissiveIntensity={night ? 1.2 : 0.2} roughness={0.15} metalness={0.3} /></mesh>{[[0.4, 0.9], [-0.1, 1.05], [0.15, 0.6]].map(([x, y], i) => <mesh key={i} position={[x, y * 0.95, 0.95]}><sphereGeometry args={[0.18, 12, 10]} /><Mat color="#0f0a2a" /></mesh>)}</Spin></group></Live> : null}
      <GroundGlow r={6} color={cosmic ? NEON_PINK : WARM} night={night} pos={[0, 0, 3]} />
    </group>
  );
}

export const CATALOGUE_FUN_MODELS = { roller_coaster: RollerCoaster, water_park: WaterPark, cinema: Cinema, bowling: Bowling } as const;
export { Lane as BowlingLane, PopcornBox, TippingBucket };
