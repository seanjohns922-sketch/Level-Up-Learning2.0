"use client";
// City Catalogue mockups, sport and shops: BMX track, mini golf, lolly shop and bakery. Four levels
// each, in world metres (the explorer stands about 2 m tall; the front faces +z). Each one reacts
// when the explorer comes close. Still parts bake into a few draws; moving parts stay live.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { DoubleSide, Vector3, type Group, type Mesh, type MeshStandardMaterial } from "three";
import { Ball, Block, C, Mat } from "@/components/world3d/premium-homes/HomeKit";
import { Chair, Post, RoundTable, Umbrella } from "./CityLifeItems";
import { Glow, Puffs, Spin, StringLights, Sway, WARM } from "./ItemKit";
import { Awning, Block3, Door, FlatRoof, GlassFront, Pavement, Planter, Tree, Windows } from "./MainStreetItems";
import { useExplorer } from "./TowerDefenceModels";
import { Baked, Bead, ChaseBulbs, Extra, Floodlight, GroundGlow, Lawn, Live, RibbonTrack, Rigid, WaterSheet, rectangleBulbs, useAwake, useLoop, type CatalogueProps, type V3 } from "./CatalogueKit";

const NEON_PINK = "#ff4fd8", NEON_CYAN = "#3fe6ff", SUN = "#ffcc33", SLATE = "#3d4654", TIMBER = "#c98a52", TIMBER_DARK = "#8f5a2e";
const PLAY = { teal: "#22c3b3", yellow: "#ffcc33", red: "#ff5e57", blue: "#4c8dff", purple: "#9a63ff", orange: "#ff9f45", green: "#36c26a" };
const DIRT = "#c9834f", DIRT_DARK = "#a8653a";

/* ════════════════ BMX Track (10 × 8 squares: 20 × 16 m) ════════════════ */
function Bmx({ pos, rot = 0, colour = PLAY.red, lean = 0 }: { pos: V3; rot?: number; colour?: string; lean?: number }) {
  return (
    <group position={pos} rotation={[0, rot, lean]}>
      {[-0.52, 0.52].map((z) => <mesh key={z} position={[0, 0.36, z]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.32, 0.06, 8, 22]} /><Mat color="#1d1f22" /></mesh>)}
      <Block size={[0.07, 0.07, 1.0]} pos={[0, 0.6, 0]} rot={[0.15, 0, 0]} color={colour} r={0.03} />
      <Block size={[0.07, 0.5, 0.07]} pos={[0, 0.55, -0.25]} rot={[0.3, 0, 0]} color={colour} r={0.03} />
      <Block size={[0.07, 0.55, 0.07]} pos={[0, 0.62, 0.45]} rot={[-0.25, 0, 0]} color={colour} r={0.03} />
      <Block size={[0.55, 0.06, 0.06]} pos={[0, 0.92, 0.55]} color="#2b313b" r={0.02} />
      <Block size={[0.16, 0.06, 0.3]} pos={[0, 0.82, -0.28]} color="#2b313b" r={0.03} />
    </group>
  );
}
const BMX_LOOPS: Record<2 | 3 | 4, readonly V3[]> = {
  2: [[-5, 0, -3.6], [0, 0, -4.4], [5, 0, -3.6], [6.6, 0, 0], [5, 0, 3.6], [0, 0, 4.4], [-5, 0, 3.6], [-6.6, 0, 0]],
  3: [[-4, 0, -3.6], [2, 0, -3.8], [6.6, 0, -3.0], [8.2, 0, 0.6], [6.8, 0, 4.6], [2.0, 0, 5.4], [-1.0, 0, 3.8], [-4.4, 0, 5.4], [-7.6, 0, 4.2], [-8.2, 0, 0.4], [-7.0, 0, -2.8]],
  4: [[-4, 0, -3.6], [2, 0, -3.9], [6.8, 0, -3.2], [8.6, 0, 0.6], [7.2, 0, 4.9], [2.2, 0, 5.8], [-1.0, 0, 4.0], [-4.4, 0, 5.8], [-8.0, 0, 4.5], [-8.7, 0, 0.4], [-7.2, 0, -3.0]],
};
/** Where the start hill stands: behind the back straight, its slope running down onto the track. */
const BMX_HILL = { x: -1, z: -5.8, run: 2.8 } as const;
/** Rollers along the straights and gentle lumps elsewhere: the height of the dirt along the loop. */
const rollers = (count: number, size: number) => (u: number) => 0.35 + size * Math.pow(Math.sin(u * Math.PI * 2 * count) * 0.5 + 0.5, 2);
/**
 * The start gate. While the explorer is near, the lights count down red, amber, green and the gate
 * drops; then a glowing pace light races round the track to show the line.
 */
function StartGate({ curve, night, h, w = 3.2 }: { curve: ReturnType<typeof useLoop>; night: boolean; h: number; w?: number }) {
  const { group, state } = useExplorer(8);
  const gate = useRef<Group>(null), lights = useRef<Group>(null), pacer = useRef<Group>(null);
  const t = useRef(0);
  const length = useMemo(() => curve.getLength(), [curve]);
  const awake = useAwake();
  useFrame((_, delta) => { if (!awake.current) return;
    const near = state.current.near;
    t.current = near ? t.current + delta : Math.max(0, t.current - delta * 2);
    const phase = t.current % 9;
    const lit = phase < 1 ? 0 : phase < 2 ? 1 : phase < 3 ? 2 : 3;
    lights.current?.children.forEach((bulb, i) => {
      const m = (bulb as Mesh).material as MeshStandardMaterial;
      m.emissiveIntensity = (i === 0 && lit === 1) || (i === 1 && lit === 2) || (i === 2 && lit === 3) ? 3.2 : 0.15;
    });
    if (gate.current) gate.current.rotation.x = lit === 3 ? Math.min(1.35, (phase - 3) * 5) : 0;
    if (pacer.current) {
      pacer.current.visible = lit === 3;
      const u = (Math.max(0, phase - 3) * 9) / length;
      pacer.current.position.copy(curve.getPointAt(u % 1)).add(new Vector3(0, 0.9, 0));
    }
  });
  return (
    <group>
      <group ref={group} position={[BMX_HILL.x, 0, BMX_HILL.z + 2]} />
      <group position={[BMX_HILL.x, h, BMX_HILL.z - BMX_HILL.run / 2 - 0.2]}>
        <group ref={gate} position={[0, 0, 0]}><Block size={[w, 0.6, 0.08]} pos={[0, 0.3, 0]} color={SUN} r={0.03} /></group>
        <group position={[w / 2 + 0.4, 1.2, 0]}>
          <Block size={[0.5, 1.5, 0.3]} pos={[0, 0, 0]} color="#1d1f22" r={0.08} />
          <group ref={lights}>{["#ff3b4e", "#ffb02e", "#4dff8a"].map((c, i) => <mesh key={c} position={[0, 0.45 - i * 0.45, 0.16]}><sphereGeometry args={[0.15, 14, 10]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.15} /></mesh>)}</group>
        </group>
      </group>
      <group ref={pacer} visible={false}><mesh><sphereGeometry args={[0.35, 16, 12]} /><meshStandardMaterial color="#4dff8a" emissive="#4dff8a" emissiveIntensity={night ? 4 : 2} /></mesh></group>
    </group>
  );
}
function StartHill({ h, w = 3.4, run = BMX_HILL.run as number, colour = DIRT, deck = TIMBER }: { h: number; w?: number; run?: number; colour?: string; deck?: string }) {
  const slope = Math.hypot(run, h), angle = Math.atan2(h, run);
  return (
    <group>
      <Block size={[w + 0.6, h, 1.8]} pos={[0, h / 2, -run / 2 - 0.9]} color={colour} r={0.1} />
      <Block size={[w + 0.6, 0.16, 2.0]} pos={[0, h + 0.08, -run / 2 - 0.9]} color={deck} r={0.03} />
      <Block size={[w, 0.3, slope]} pos={[0, h / 2, 0]} rot={[angle, 0, 0]} color={colour} r={0.06} />
      {[-1, 1].map((s) => <Block key={s} size={[0.12, 1.0, 3.0]} pos={[s * (w / 2 + 0.3), h + 0.5, -run / 2 - 0.9]} color={deck} r={0.02} />)}
    </group>
  );
}
function BmxTrack({ level, night }: CatalogueProps) {
  const curve = useLoop(level === 1 ? BMX_LOOPS[2] : BMX_LOOPS[level], 0.5);
  if (level === 1) return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={18} d={7} color="#74c95a" />
        <Block size={[16, 0.06, 2.4]} pos={[0, 0.06, 0]} color={DIRT} r={0.03} rough={1} />
        {/* Three dirt jumps in a line. */}
        {[-4.5, 0, 4.5].map((x, i) => <group key={x} position={[x, 0, 0]}><mesh position={[0, 0, 0]} scale={[1.8, 0.7 + i * 0.25, 1.4]} castShadow receiveShadow><sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><Mat color={DIRT_DARK} rough={1} /></mesh></group>)}
        <Bmx pos={[-7.4, 0, 2.2]} rot={0.4} colour={PLAY.red} lean={0.2} />
        <Bmx pos={[7.2, 0, -2.2]} rot={-2.6} colour={PLAY.blue} lean={-0.2} />
      </Baked>
      <GroundGlow r={5} color={WARM} night={night} />
    </group>
  );
  const big = level >= 3, arena = level === 4;
  const height = level === 2 ? rollers(6, 0.4) : rollers(5, 0.5);
  return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={19.6} d={15.6} color={arena ? "#55b35a" : "#74c95a"} />
        <RibbonTrack curve={curve} width={big ? 2.6 : 2.4} height={height} color={DIRT_DARK} bank={big ? 0.35 : 0.2} samples={320} />
        {/* A smooth packed-dirt riding line along the top. */}
        <RibbonTrack curve={curve} width={big ? 1.8 : 1.6} height={(u) => height(u) + 0.03} color="#dd9a62" bank={big ? 0.35 : 0.2} samples={320} />
        {big ? <group position={[BMX_HILL.x, 0, BMX_HILL.z]}><StartHill h={arena ? 3.4 : 2.6} colour={DIRT_DARK} deck={arena ? "#2b313b" : TIMBER} /></group> : null}
        {arena ? <group>
          {/* A start tower roof and a little grandstand along the front. */}
          <group position={[BMX_HILL.x, 3.4, BMX_HILL.z - BMX_HILL.run / 2 - 0.9]}>{[-1, 1].flatMap((x) => [-1, 1].map((z) => <Block key={`${x}${z}`} size={[0.14, 2.8, 0.14]} pos={[x * 1.9, 1.4, z * 0.85]} color="#2b313b" r={0.03} />))}<Block size={[4.4, 0.2, 2.2]} pos={[0, 2.9, 0]} color={PLAY.purple} r={0.05} /><Glow size={[4.4, 0.06, 0.06]} pos={[0, 2.78, 1.1]} color={NEON_CYAN} night={night} /></group>
          {/* Little bleachers in the infield, facing the front straight. */}
          <group position={[3.2, 0, 1.2]}>{[0, 1, 2].map((r) => <Block key={r} size={[4.4, 0.4 + r * 0.4, 0.7]} pos={[0, 0.2 + r * 0.2, -r * 0.7]} color={["#4c8dff", "#9a63ff", "#22c3b3"][r]} r={0.06} />)}</group>
          {[[-9.4, -7.4], [9.4, -7.4], [-9.4, 7.4], [9.4, 7.4]].map(([x, z], i) => <Floodlight key={i} pos={[x, 0, z]} h={9} aim={Math.atan2(-x, -z)} night={night} />)}
        </group> : null}
        {level === 2 ? <group><Bmx pos={[-8.6, 0, 5.8]} rot={0.6} colour={PLAY.blue} lean={0.15} /><Bmx pos={[8.4, 0, -6.2]} rot={-0.4} colour={SUN} lean={-0.15} /></group> : null}
        {level === 3 ? <group><Bmx pos={[3.6, 0, 1.2]} rot={0.5} lean={0.15} /><Tree pos={[8.4, 0, -6.6]} s={1.1} /><Tree pos={[-8.6, 0, -6.6]} s={1} /></group> : null}
      </Baked>
      {big ? <Live><StartGate curve={curve} night={night} h={arena ? 3.9 : 2.9} /></Live> : null}
      {arena ? (() => { const f = curve.getPointAt(0.55); return <Live position={[f.x, 0, f.z]}><group>{[-1, 1].map((s) => <Block key={s} size={[0.4, 4, 0.4]} pos={[s * 2.2, 2, 0]} color="#22202e" r={0.08} />)}<Block size={[4.8, 0.6, 0.4]} pos={[0, 4.1, 0]} color="#22202e" r={0.1} /><group position={[0, 4.1, 0.22]}><ChaseBulbs points={rectangleBulbs(4.4, 0.4, 0.3)} night={night} colours={[NEON_CYAN, NEON_PINK]} r={0.06} /></group><Block size={[4.4, 0.04, 0.6]} pos={[0, 0.9, 0]} color="#ffffff" r={0.01} /></group></Live>; })() : null}
      {arena ? <Rigid><StringLights from={[-9.6, 4.2, -7.6]} to={[9.6, 4.2, -7.6]} night={night} n={20} sag={0.8} colors={[NEON_PINK, NEON_CYAN, SUN]} /></Rigid> : null}
      <GroundGlow r={big ? 10 : 7} color={arena ? NEON_CYAN : WARM} night={night} />
    </group>
  );
}

/* ════════════════ Mini Golf (8 × 8 squares: 16 × 16 m) ════════════════ */
type Hole = { pos: V3; rot: number; w: number; d: number; colour?: string };
/** One fairway: felt with timber edges, a tee mat at the front and a cup with a flag at the back. */
function Fairway({ hole, edge = TIMBER, glow, night }: { hole: Hole; edge?: string; glow?: string; night: boolean }) {
  const { w, d } = hole;
  return (
    <group position={hole.pos} rotation={[0, hole.rot, 0]}>
      <Block size={[w, 0.12, d]} pos={[0, 0.06, 0]} color={hole.colour ?? "#2fa84f"} r={0.03} rough={0.9} />
      {[-1, 1].map((s) => <Block key={s} size={[0.16, 0.22, d + 0.16]} pos={[s * (w / 2), 0.11, 0]} color={edge} r={0.04} glow={glow && night ? 0 : 0} />)}
      {[-1, 1].map((s) => <Block key={`e${s}`} size={[w, 0.22, 0.16]} pos={[0, 0.11, s * d / 2]} color={edge} r={0.04} />)}
      {glow ? [-1, 1].map((s) => <Block key={`g${s}`} size={[0.05, 0.05, d]} pos={[s * (w / 2 - 0.1), 0.24, 0]} color={glow} r={0.02} glow={night ? 3 : 0.8} />) : null}
      <Block size={[0.6, 0.02, 0.4]} pos={[0, 0.13, d / 2 - 0.45]} color="#1e6b34" r={0.01} />
      <mesh position={[0, 0.125, -d / 2 + 0.6]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.12, 18]} /><Mat color="#14181c" /></mesh>
      <group position={[0, 0.12, -d / 2 + 0.6]}><Post pos={[0, 0]} h={1.3} r={0.02} color="#ffffff" /><Block size={[0.02, 0.26, 0.4]} pos={[0, 1.15, 0.2]} color={glow ?? PLAY.red} r={0.01} glow={glow && night ? 2 : 0} /></group>
    </group>
  );
}
/** While the explorer is near, a ball rolls down the first hole and drops in the cup; the flag hops. */
function PuttingBall({ hole, night }: { hole: Hole; night: boolean }) {
  const { group, state } = useExplorer(7);
  const ball = useRef<Mesh>(null), flag = useRef<Group>(null);
  const t = useRef(0);
  const awake = useAwake();
  useFrame((_, delta) => { if (!awake.current) return;
    t.current = (t.current + delta * (state.current.near ? 1 : 0.25)) % 4;
    const roll = Math.min(1, t.current / 2.2), drop = t.current > 2.2 ? Math.min(1, (t.current - 2.2) * 4) : 0;
    const ease = 1 - Math.pow(1 - roll, 2);
    const z = hole.d / 2 - 0.45 - ease * (hole.d - 1.05);
    if (ball.current) { ball.current.position.set(Math.sin(ease * Math.PI) * hole.w * 0.18, 0.2 - drop * 0.25, z); ball.current.visible = t.current < 3.2; }
    if (flag.current) flag.current.position.y = drop > 0 ? Math.sin(Math.min(1, (t.current - 2.2) * 2) * Math.PI) * 0.4 : 0;
  });
  return (
    <group position={hole.pos} rotation={[0, hole.rot, 0]}>
      <group ref={group} position={[0, 0, hole.d / 2]} />
      <mesh ref={ball} castShadow><sphereGeometry args={[0.09, 14, 10]} /><meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={night ? 0.6 : 0} /></mesh>
      <group ref={flag} />
    </group>
  );
}
function Windmill({ pos, s = 1, night, body = "#f4efe6", roof = PLAY.red }: { pos: V3; s?: number; night: boolean; body?: string; roof?: string }) {
  return (
    <group position={pos} scale={s}>
      <mesh position={[0, 1.4, 0]} castShadow><cylinderGeometry args={[0.8, 1.1, 2.8, 8]} /><Mat color={body} /></mesh>
      <mesh position={[0, 3.2, 0]} castShadow><coneGeometry args={[1.0, 1.0, 8]} /><Mat color={roof} /></mesh>
      <Block size={[0.7, 0.9, 0.2]} pos={[0, 0.45, 1.0]} color="#3a2a18" r={0.05} />
      <Glow size={[0.4, 0.4, 0.05]} pos={[0, 2.0, 0.92]} color={night ? WARM : "#bfe4ff"} night={night} />
      <group position={[0, 2.6, 1.0]}><Live><Spin speed={1.2} axis="z">{[0, 1, 2, 3].map((i) => <group key={i} rotation={[0, 0, (i * Math.PI) / 2]}><Block size={[0.4, 1.9, 0.05]} pos={[0, 1.05, 0]} color="#f4efe6" r={0.02} /><Block size={[0.08, 2.0, 0.08]} pos={[-0.2, 1.0, 0.03]} color={TIMBER_DARK} r={0.02} /></group>)}</Spin></Live></group>
    </group>
  );
}
function Lighthouse({ pos, s = 1, night }: { pos: V3; s?: number; night: boolean }) {
  return (
    <group position={pos} scale={s}>
      {Array.from({ length: 5 }, (_, i) => <mesh key={i} position={[0, 0.4 + i * 0.8, 0]} castShadow><cylinderGeometry args={[0.7 - i * 0.07 - 0.07, 0.7 - i * 0.07, 0.8, 18]} /><Mat color={i % 2 ? PLAY.red : "#ffffff"} /></mesh>)}
      <mesh position={[0, 4.35, 0]}><cylinderGeometry args={[0.45, 0.45, 0.7, 16]} /><meshStandardMaterial color="#fff2c4" emissive={WARM} emissiveIntensity={night ? 3 : 0.6} /></mesh>
      <mesh position={[0, 4.95, 0]}><coneGeometry args={[0.55, 0.6, 16]} /><Mat color={SLATE} /></mesh>
      {night ? <group position={[0, 4.35, 0]}><Live><Spin speed={1.1}><mesh position={[0, 0, 3]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.9, 6, 16, 1, true]} /><meshBasicMaterial color="#fff2c4" transparent opacity={0.16} depthWrite={false} side={DoubleSide} toneMapped={false} /></mesh></Spin></Live></group> : null}
    </group>
  );
}
function GiantPineapple({ pos, s = 1 }: { pos: V3; s?: number }) {
  return (
    <group position={pos} scale={s}>
      <mesh position={[0, 1.2, 0]} scale={[1, 1.35, 1]} castShadow><sphereGeometry args={[0.9, 12, 10]} /><meshStandardMaterial color="#f2b632" roughness={0.7} flatShading /></mesh>
      {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[Math.cos(i) * 0.15, 2.6, Math.sin(i) * 0.15]} rotation={[Math.cos(i * 2.1) * 0.5, 0, Math.sin(i * 2.1) * 0.5]}><coneGeometry args={[0.16, 1.2, 4]} /><Mat color="#3f9a3a" /></mesh>)}
    </group>
  );
}
const GOLF_HOLES: Record<2 | 3 | 4, Hole[]> = {
  2: [{ pos: [-4.6, 0, 0.6], rot: 0, w: 1.6, d: 8 }, { pos: [0, 0, -1.2], rot: 0, w: 1.6, d: 9 }, { pos: [4.6, 0, 0.6], rot: 0, w: 1.6, d: 8 }],
  3: [{ pos: [-5.6, 0, 1.6], rot: 0, w: 1.6, d: 9 }, { pos: [-2.6, 0, -2.4], rot: 0.3, w: 1.6, d: 7 }, { pos: [1.2, 0, 3.6], rot: Math.PI / 2, w: 1.6, d: 7 }, { pos: [5.8, 0, 1.0], rot: 0, w: 1.8, d: 9 }, { pos: [2.0, 0, -4.8], rot: Math.PI / 2, w: 1.6, d: 6.5 }, { pos: [-1.6, 0, 6.0], rot: Math.PI / 2, w: 1.6, d: 6 }],
  4: [{ pos: [-6.4, 0, 1.2], rot: 0, w: 1.6, d: 10 }, { pos: [-3.6, 0, -3.4], rot: 0.25, w: 1.6, d: 7 }, { pos: [0.6, 0, -6.4], rot: Math.PI / 2, w: 1.6, d: 7 }, { pos: [5.0, 0, -5.4], rot: -0.3, w: 1.6, d: 6 }, { pos: [6.6, 0, 0.6], rot: 0, w: 1.8, d: 7 }, { pos: [3.2, 0, 3.0], rot: Math.PI / 2, w: 1.6, d: 5 }, { pos: [-1.0, 0, 0.4], rot: 0.5, w: 1.6, d: 5.5 }, { pos: [-2.8, 0, 6.6], rot: Math.PI / 2, w: 1.6, d: 6.5 }, { pos: [4.4, 0, 6.8], rot: Math.PI / 2, w: 1.6, d: 5 }],
};
function MiniGolf({ level, night }: CatalogueProps) {
  if (level === 1) {
    const hole: Hole = { pos: [0, 0, 0], rot: 0, w: 2.4, d: 9 };
    return (
      <group>
        <Baked level={level} night={night}>
          <Lawn w={8} d={11} color="#74c95a" />
          <mesh position={[0, 0.08, 0]} scale={[1, 1, 1.9]} receiveShadow><cylinderGeometry args={[2.4, 2.4, 0.1, 40]} /><Mat color="#2fa84f" rough={0.9} /></mesh>
          <mesh position={[0, 0.135, -hole.d / 2 + 0.6]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.12, 18]} /><Mat color="#14181c" /></mesh>
          <group position={[0, 0.13, -hole.d / 2 + 0.6]}><Post pos={[0, 0]} h={1.3} r={0.02} color="#ffffff" /><Block size={[0.02, 0.26, 0.4]} pos={[0, 1.15, 0.2]} color={PLAY.red} r={0.01} /></group>
          <Block size={[0.7, 0.03, 0.5]} pos={[0, 0.14, hole.d / 2 - 0.6]} color="#1e6b34" r={0.01} />
          {[[-0.9, 2.6], [1.1, 1.0]].map(([x, z], i) => <Ball key={i} pos={[x, 0.2, z]} r={0.09} color={i ? SUN : "#ffffff"} />)}
          <group position={[2.6, 0, 3.6]}><Block size={[0.6, 0.9, 0.4]} pos={[0, 0.45, 0]} color={TIMBER} r={0.04} />{[-0.15, 0, 0.15].map((x) => <Block key={x} size={[0.04, 1.1, 0.04]} pos={[x, 1.2, 0]} rot={[0, 0, x]} color="#2b313b" r={0.01} />)}</group>
        </Baked>
        <Live><PuttingBall hole={hole} night={night} /></Live>
        <GroundGlow r={4} color={WARM} night={night} />
      </group>
    );
  }
  const holes = GOLF_HOLES[level], glow = level === 4;
  return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={15.6} d={15.6} color={glow ? "#3a4a6a" : "#74c95a"} />
        {holes.map((hole, i) => <Fairway key={i} hole={{ ...hole, colour: glow ? ["#2fa84f", "#2a7fd4", "#8a4fd8"][i % 3] : "#2fa84f" }} edge={glow ? "#1d1f2e" : TIMBER} glow={glow ? [NEON_CYAN, NEON_PINK, SUN][i % 3] : undefined} night={night} />)}
        {level >= 3 ? <group>
          {/* A water channel with a little arched bridge. */}
          <group position={[3.4, 0, -1.6]}><Block size={[6, 0.08, 1.6]} pos={[0, 0.04, 0]} color="#8a8f97" r={0.02} /><WaterSheet size={[5.6, 1.2]} pos={[0, 0.1, 0]} night={night} /></group>
          <group position={[5.8, 0, -1.6]}><Block size={[2.0, 0.14, 2.2]} pos={[0, 0.45, 0]} rot={[0, 0, 0]} color={TIMBER} r={0.04} />{[-1, 1].map((s) => <Block key={s} size={[0.08, 0.5, 2.2]} pos={[s * 1.0, 0.75, 0]} color={TIMBER_DARK} r={0.02} />)}</group>
          {[[-7, -6.8], [7, 6.8]].map(([x, z], i) => <Tree key={i} pos={[x, 0, z]} s={1.1} />)}
          {[[-0.4, 3.6], [4.2, 4.6], [-6.8, 5.6]].map(([x, z], i) => <Ball key={i} pos={[x, 0.3, z]} r={0.55 - i * 0.1} scale={[1.3, 0.7, 1]} color="#9aa0a6" />)}
        </group> : null}
        {level === 2 ? <group><Planter pos={[-6.6, 0, 6.4]} /><Planter pos={[6.6, 0, 6.4]} /></group> : null}
        {level === 3 ? <GiantPineapple pos={[-6.8, 0, -5.6]} s={1.3} /> : null}
        {level === 4 ? <group>
          <group position={[-6.4, 0, -6.4]}><GiantPineapple pos={[0, 0, 0]} s={1.5} /></group>
          {/* A rock waterfall into the channel. */}
          <group position={[6.8, 0, -1.6]}><Block size={[1.8, 2.6, 1.8]} pos={[0, 1.3, 0]} color="#8d8478" r={0.4} /><Block size={[0.8, 2.2, 0.08]} pos={[-0.9, 1.1, 0]} rot={[0, Math.PI / 2, 0]} color="#7fe3ff" r={0.02} glow={night ? 1.2 : 0.3} /></group>
          {/* A ticket kiosk with a glowing roof. */}
          <group position={[-6.6, 0, 6.6]}><Block size={[1.8, 2.2, 1.4]} pos={[0, 1.1, 0]} color="#22202e" r={0.08} /><Glow size={[1.2, 0.6, 0.04]} pos={[0, 1.4, 0.71]} color={night ? WARM : "#ffe6b8"} night={night} /><Block size={[2.2, 0.18, 1.8]} pos={[0, 2.3, 0]} color={NEON_PINK} r={0.05} glow={night ? 1 : 0.2} /></group>
        </group> : null}
        {level >= 3 ? <Windmill pos={level === 4 ? [-1.6, 0, -0.2] : [-2.0, 0, -6.4]} s={level === 4 ? 1.3 : 1} night={night} body={glow ? "#2a2f45" : "#f4efe6"} roof={glow ? NEON_PINK : PLAY.red} /> : null}
        {level === 4 ? <Lighthouse pos={[2.6, 0, 1.4]} night={night} /> : null}
      </Baked>
      <Live><PuttingBall hole={holes[0]} night={night} /></Live>
      {glow ? <Rigid><StringLights from={[-7.6, 3.2, 7.6]} to={[7.6, 3.2, 7.6]} night={night} n={20} sag={0.6} colors={[NEON_PINK, NEON_CYAN, SUN]} /></Rigid> : null}
      <GroundGlow r={9} color={glow ? NEON_CYAN : WARM} night={night} />
    </group>
  );
}

/* ════════════════ Lolly Shop (5 × 4 squares: 10 × 8 m) ════════════════ */
const LOLLY = [PLAY.red, SUN, PLAY.teal, PLAY.purple, PLAY.orange, C.pink, PLAY.green];
/** A spinning swirl lollipop: pink and white wedges round a disc, on a stick. */
function Lollipop({ pos, r = 0.6, stick = 1.6, colours = [C.pink, "#ffffff"], spin = 0.8, night }: { pos: V3; r?: number; stick?: number; colours?: string[]; spin?: number; night: boolean }) {
  return (
    <group position={pos}>
      <mesh position={[0, stick / 2, 0]}><cylinderGeometry args={[r * 0.08, r * 0.08, stick, 10]} /><Mat color="#ffffff" /></mesh>
      <group position={[0, stick + r * 0.9, 0]}>
        <Live><Spin speed={spin} axis="z">
          {Array.from({ length: 8 }, (_, i) => <mesh key={i} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r, r, r * 0.3, 32, 1, false, (i / 8) * Math.PI * 2, Math.PI / 4]} /><meshStandardMaterial color={colours[i % colours.length]} emissive={colours[i % colours.length]} emissiveIntensity={night ? 0.35 : 0} roughness={0.25} /></mesh>)}
        </Spin></Live>
      </group>
    </group>
  );
}
function Jar({ pos, h = 0.5, r = 0.18, seed = 0 }: { pos: V3; h?: number; r?: number; seed?: number }) {
  return (
    <group position={pos}>
      {Array.from({ length: 6 }, (_, i) => <Bead key={i} pos={[Math.cos(i * 2.1 + seed) * r * 0.45, 0.08 + (i % 3) * (h / 4), Math.sin(i * 2.1 + seed) * r * 0.45]} r={r * 0.42} color={LOLLY[(i + seed) % LOLLY.length]} />)}
      <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r, r, h, 16]} /><meshStandardMaterial color="#e8f6ff" transparent opacity={0.3} roughness={0.05} depthWrite={false} /></mesh>
      <mesh position={[0, h + 0.04, 0]}><cylinderGeometry args={[r * 0.8, r * 0.8, 0.08, 16]} /><Mat color={LOLLY[(seed + 3) % LOLLY.length]} /></mesh>
    </group>
  );
}
/** A gumball machine: while the explorer is near, a gumball rolls down the chute and out the front. */
function GumballMachine({ pos, s = 1, night }: { pos: V3; s?: number; night: boolean }) {
  const { group, state } = useExplorer(5);
  const ball = useRef<Mesh>(null);
  const t = useRef(0);
  const awake = useAwake();
  useFrame((_, delta) => { if (!awake.current) return;
    t.current = (t.current + delta * (state.current.near ? 1 : 0.2)) % 2.4;
    const k = Math.min(1, t.current / 1.4);
    if (ball.current) { ball.current.position.set(0, 1.0 - k * 0.75, 0.45 + k * 0.35 + Math.max(0, t.current - 1.4) * 0.6); ball.current.visible = t.current < 2.2; }
  });
  return (
    <group ref={group} position={pos} scale={s}>
      <mesh position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[0.35, 0.5, 1.0, 20]} /><Mat color={PLAY.red} /></mesh>
      <Block size={[0.3, 0.3, 0.1]} pos={[0, 0.75, 0.38]} color="#d9d6cf" r={0.04} metal={0.5} />
      <group position={[0, 1.65, 0]}>
        {Array.from({ length: 16 }, (_, i) => <Bead key={i} pos={[Math.cos(i * 2.4) * 0.34 * ((i % 3) / 3 + 0.3), -0.38 + Math.floor(i / 4) * 0.18, Math.sin(i * 2.4) * 0.34 * ((i % 3) / 3 + 0.3)]} r={0.14} color={LOLLY[i % LOLLY.length]} />)}
        <mesh><sphereGeometry args={[0.65, 24, 18]} /><meshStandardMaterial color="#e8f6ff" transparent opacity={0.28} roughness={0.05} depthWrite={false} /></mesh>
      </group>
      <mesh position={[0, 2.35, 0]}><cylinderGeometry args={[0.25, 0.35, 0.18, 16]} /><Mat color={PLAY.red} /></mesh>
      <Live><mesh ref={ball}><sphereGeometry args={[0.13, 14, 10]} /><meshStandardMaterial color={SUN} emissive={SUN} emissiveIntensity={night ? 0.5 : 0} /></mesh></Live>
    </group>
  );
}
/** Lollies riding a conveyor across the factory window. */
function Conveyor({ w, night }: { w: number; night: boolean }) {
  const ref = useRef<Group>(null);
  const awake = useAwake();
  useFrame(({ clock }) => { if (!awake.current) return; ref.current?.children.forEach((sweet, i) => { sweet.position.x = (((clock.elapsedTime * 0.7 + i / 7) % 1) - 0.5) * w; sweet.rotation.y = clock.elapsedTime * 2 + i; }); });
  return <group><Block size={[w, 0.1, 0.4]} pos={[0, -0.05, 0]} color="#2b313b" r={0.02} /><group ref={ref}>{Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[0, 0.16, 0]}><torusGeometry args={[0.12, 0.06, 8, 16]} /><meshStandardMaterial color={LOLLY[i % LOLLY.length]} emissive={LOLLY[i % LOLLY.length]} emissiveIntensity={night ? 0.6 : 0} /></mesh>)}</group></group>;
}
function CandyPillar({ pos, h }: { pos: V3; h: number }) {
  return <group position={pos}>{Array.from({ length: Math.round(h / 0.3) }, (_, i) => <mesh key={i} position={[0, 0.15 + i * 0.3, 0]} rotation={[0, i * 0.6, 0.25]}><cylinderGeometry args={[0.16, 0.16, 0.3, 12]} /><Mat color={i % 2 ? "#ffffff" : PLAY.red} /></mesh>)}</group>;
}
function LollyShop({ level, night }: CatalogueProps) {
  if (level === 1) return (
    <group>
      <Baked level={level} night={night}>
        <Pavement w={7} d={5} color="#f0e6d8" />
        {/* A lolly cart: jars on top, a striped canopy and big wheels. */}
        <Block size={[2.6, 1.0, 1.2]} pos={[0, 0.9, 0]} color={C.pink} r={0.12} />
        <Block size={[2.7, 0.08, 1.3]} pos={[0, 1.44, 0]} color="#ffffff" r={0.03} />
        {[-0.9, -0.3, 0.3, 0.9].map((x, i) => <Jar key={x} pos={[x, 1.48, 0]} seed={i} />)}
        {[-1, 1].map((s) => <mesh key={s} position={[s * 0.9, 0.42, 0.62]}><torusGeometry args={[0.38, 0.06, 8, 24]} /><Mat color="#ffffff" /></mesh>)}
        {[-1, 1].map((s) => <Post key={s} pos={[s * 1.2, -0.5]} h={1.4} r={0.04} color="#ffffff" top={1.4} />)}
        <Awning w={2.9} y={2.9} z={-1.2} colours={[C.pink, "#ffffff"]} />
        <Lollipop pos={[1.9, 0, 0.6]} r={0.6} stick={2.0} night={night} />
      </Baked>
      <GroundGlow r={3.2} color={C.pink} night={night} />
    </group>
  );
  const w = level === 2 ? 6.2 : level === 3 ? 7.2 : 8.4, h = level === 2 ? 3.6 : 6.2, d = level === 4 ? 5.2 : 4.4;
  const wall = level === 4 ? "#ffd1ec" : "#ffe3f1";
  return (
    <group>
      <Baked level={level} night={night}>
        <Pavement w={9.8} d={7.8} color="#f0e6d8" />
        <group position={[0, 0.08, -1.4]}>
          <Block3 w={w} h={h} d={d} color={wall} />
          {/* Candy stripes along the base and the parapet. */}
          {Array.from({ length: Math.round(w / 0.5) }, (_, i) => <Block key={i} size={[0.25, 0.7, 0.04]} pos={[-w / 2 + 0.25 + i * 0.5, 0.65, d / 2 + 0.01]} rot={[0, 0, 0.5]} color={i % 2 ? PLAY.red : "#ffffff"} r={0.01} />)}
          <group position={[-0.7, 0.2, d / 2]}>
            <GlassFront w={w - 2.8} h={2.1} y={1.55} z={0.02} depth={1.1} night={night} frame={C.pink}>
              <group position={[0, -0.9, -0.6]}>{Array.from({ length: Math.round((w - 3) / 0.5) }, (_, i) => <Jar key={i} pos={[-(w - 3.2) / 2 + i * 0.5, 0, 0]} seed={i} />)}</group>
              <group position={[0, 0.15, -0.8]}>{Array.from({ length: Math.round((w - 3) / 0.5) }, (_, i) => <Jar key={i} pos={[-(w - 3.2) / 2 + i * 0.5, 0, 0]} seed={i + 3} h={0.4} />)}</group>
              {level === 4 ? <group position={[0, 0.85, -0.3]}><Conveyor w={w - 3} night={night} /></group> : null}
            </GlassFront>
          </group>
          <Door x={w / 2 - 1.0} z={d / 2 + 0.05} w={1.1} color={PLAY.purple} night={night} />
          <Awning w={w + 0.2} y={3.0} z={d / 2 - 0.4} colours={[C.pink, "#ffffff"]} />
          {level >= 3 ? <group>
            <Windows x0={-w / 2 + 1.3} x1={w / 2 - 1.3} y={4.6} z={d / 2 + 0.02} n={3} w={1.0} h={1.0} night={night} frame="#ffffff" />
            <CandyPillar pos={[w / 2 - 1.7, 0.2, d / 2 + 0.3]} h={2.8} /><CandyPillar pos={[w / 2 - 0.3, 0.2, d / 2 + 0.3]} h={2.8} />
          </group> : null}
          <FlatRoof w={w} d={d} y={h + 0.2} color="#ff9fcf" trim="#ffffff" />
          {/* Sprinkles on the roof. */}
          {Array.from({ length: 14 }, (_, i) => <Block key={`sp${i}`} size={[0.5, 0.08, 0.14]} pos={[-w / 2 + 0.8 + ((i * 2.3) % (w - 1.6)), h + 0.46, -d / 2 + 0.7 + ((i * 1.7) % (d - 1.4))]} rot={[0, i * 0.9, 0]} color={LOLLY[i % LOLLY.length]} r={0.04} />)}
          {level === 4 ? <group>
            {/* Factory pipes on the roof, puffing pink steam, and a giant gumball globe. */}
            {[-2.8, -1.8].map((x) => <mesh key={x} position={[x, h + 1.6, -1]}><cylinderGeometry args={[0.3, 0.3, 2.4, 14]} /><Mat color="#d9d6cf" metal={0.5} /></mesh>)}
            <Glow size={[w + 0.2, 0.06, 0.06]} pos={[0, h + 0.45, d / 2 + 0.12]} color={NEON_PINK} night={night} />
            <group position={[2.4, h + 0.4, 0.4]}>
              <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.9, 1.2, 1.0, 20]} /><Mat color={PLAY.red} /></mesh>
              <group position={[0, 2.4, 0]}>
                {Array.from({ length: 30 }, (_, i) => <Bead key={i} pos={[Math.cos(i * 2.4) * (0.3 + (i % 4) * 0.28), -1.0 + Math.floor(i / 6) * 0.38, Math.sin(i * 2.4) * (0.3 + (i % 4) * 0.28)]} r={0.3} color={LOLLY[i % LOLLY.length]} />)}
                <mesh><sphereGeometry args={[1.6, 28, 20]} /><meshStandardMaterial color="#e8f6ff" transparent opacity={0.25} roughness={0.05} depthWrite={false} /></mesh>
              </group>
              <mesh position={[0, 4.1, 0]}><cylinderGeometry args={[0.5, 0.7, 0.3, 16]} /><Mat color={PLAY.red} /></mesh>
            </group>
          </group> : null}
        </group>
        {level === 2 ? <Planter pos={[-3.6, 0.08, 2.6]} /> : null}
        {level === 2 ? <Lollipop pos={[3.8, 0, 2.2]} r={0.55} stick={2.0} night={night} /> : null}
        {level >= 3 ? <GumballMachine pos={[-3.4, 0.08, 2.4]} s={level === 4 ? 1.25 : 1} night={night} /> : null}
        {level >= 3 ? <Lollipop pos={[level === 4 ? -1.4 : 0, h + 0.4, -1.4]} r={level === 4 ? 1.6 : 1.0} stick={level === 4 ? 2.2 : 1.4} colours={level === 4 ? [C.pink, "#ffffff", PLAY.teal, "#ffffff"] : [C.pink, "#ffffff"]} night={night} spin={0.6} /> : null}
      </Baked>
      {level === 4 ? <Extra><Puffs pos={[-2.8, h + 3.0, -2.4]} color="#ffc2e6" rise={2.0} size={0.35} /><Puffs pos={[-1.8, h + 3.0, -2.4]} color="#ffc2e6" rise={2.0} size={0.3} rate={0.45} /></Extra> : null}
      <GroundGlow r={4.4} color={C.pink} night={night} pos={[0, 0, 2]} />
    </group>
  );
}

/* ════════════════ Bakery (5 × 4 squares: 10 × 8 m) ════════════════ */
function Loaf({ pos, rot = 0 }: { pos: V3; rot?: number }) {
  return <group position={pos} rotation={[0, rot, 0]}><mesh rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.75]}><capsuleGeometry args={[0.11, 0.22, 6, 12]} /><Mat color={C.bread} /></mesh>{[-0.08, 0.04, 0.16].map((x) => <Block key={x} size={[0.03, 0.02, 0.14]} pos={[x - 0.04, 0.09, 0]} rot={[0, 0.5, 0]} color={C.crust} r={0.005} />)}</group>;
}
function Pie({ pos, r = 0.13 }: { pos: V3; r?: number }) {
  return <group position={pos}><mesh position={[0, r * 0.35, 0]}><cylinderGeometry args={[r, r * 0.85, r * 0.7, 16]} /><Mat color={C.crust} /></mesh><mesh position={[0, r * 0.72, 0]} scale={[1, 0.25, 1]}><sphereGeometry args={[r * 0.98, 16, 8]} /><Mat color={C.bread} /></mesh></group>;
}
function Lamington({ pos }: { pos: V3 }) {
  return <Block size={[0.14, 0.12, 0.14]} pos={pos} color={C.choc} r={0.03} />;
}
/** A giant meat pie for the roof: fluted crust, a golden lid, a blob of sauce and puffs of steam. */
function GiantPie({ pos, r = 1.6, night }: { pos: V3; r?: number; night: boolean }) {
  return (
    <group position={pos}>
      <mesh position={[0, r * 0.35, 0]} castShadow><cylinderGeometry args={[r, r * 0.86, r * 0.7, 32]} /><Mat color={C.crust} /></mesh>
      {Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return <Bead key={i} pos={[Math.cos(a) * r * 0.97, r * 0.72, Math.sin(a) * r * 0.97]} r={r * 0.11} color={C.bread} />; })}
      <mesh position={[0, r * 0.72, 0]} scale={[1, 0.22, 1]}><sphereGeometry args={[r * 0.95, 28, 12]} /><Mat color="#e9b062" /></mesh>
      <mesh position={[r * 0.15, r * 0.95, r * 0.1]} scale={[1, 0.45, 1]}><sphereGeometry args={[r * 0.28, 18, 10]} /><meshStandardMaterial color="#d8282b" roughness={0.2} emissive="#d8282b" emissiveIntensity={night ? 0.3 : 0} /></mesh>
    </group>
  );
}
/** The oven: while the explorer is near its door drops open with a warm glow and a tray of pies slides out. */
function Oven({ pos, night, s = 1 }: { pos: V3; night: boolean; s?: number }) {
  const { group, state } = useExplorer(6);
  const door = useRef<Group>(null), tray = useRef<Group>(null), glow = useRef<MeshStandardMaterial>(null);
  const open = useRef(0);
  const awake = useAwake();
  useFrame((_, delta) => { if (!awake.current) return;
    open.current += ((state.current.near ? 1 : 0) - open.current) * Math.min(1, delta * 3);
    if (door.current) door.current.rotation.x = open.current * 1.4;
    if (tray.current) tray.current.position.z = 0.1 + open.current * 0.55;
    if (glow.current) glow.current.emissiveIntensity = (night ? 2 : 1) * (0.6 + open.current * 1.6);
  });
  return (
    <group ref={group} position={pos} scale={s}>
      <Block size={[1.6, 1.4, 1.0]} pos={[0, 0.7, 0]} color="#d9d6cf" r={0.08} metal={0.5} rough={0.3} />
      <Live><mesh position={[0, 0.75, 0.51]}><planeGeometry args={[1.1, 0.7]} /><meshStandardMaterial ref={glow} color="#ffb060" emissive="#ff7a2a" emissiveIntensity={1} /></mesh>
      <group ref={tray} position={[0, 0.66, 0.1]}><Block size={[1.0, 0.04, 0.6]} pos={[0, 0, 0]} color="#8a96a3" r={0.01} metal={0.5} />{[-0.3, 0, 0.3].map((x) => <Pie key={x} pos={[x, 0.02, 0]} r={0.12} />)}</group>
      <group ref={door} position={[0, 0.38, 0.52]}><Block size={[1.2, 0.76, 0.06]} pos={[0, 0.38, 0]} color="#2b313b" r={0.03} metal={0.4} /><Block size={[0.8, 0.05, 0.06]} pos={[0, 0.66, 0.06]} color="#d9d6cf" r={0.02} metal={0.6} /></group></Live>
    </group>
  );
}
function BakeryDisplay({ w }: { w: number }) {
  const n = Math.max(3, Math.round(w / 0.42));
  return (
    <group>
      {Array.from({ length: n }, (_, i) => { const x = -w / 2 + 0.25 + (i * (w - 0.5)) / (n - 1); return i % 3 === 0 ? <Pie key={i} pos={[x, 0, 0]} /> : i % 3 === 1 ? <Loaf key={i} pos={[x, 0.08, 0]} /> : <group key={i}><Lamington pos={[x - 0.08, 0.06, 0]} /><Lamington pos={[x + 0.08, 0.06, 0.05]} /></group>; })}
    </group>
  );
}
function Bakery({ level, night }: CatalogueProps) {
  if (level === 1) return (
    <group>
      <Baked level={level} night={night}>
        <Pavement w={7} d={5} color="#efe6d6" />
        {/* A market stall: trays of loaves and pies under a striped canopy. */}
        <Block size={[3.2, 0.9, 1.2]} pos={[0, 0.45, 0]} color={TIMBER} r={0.05} />
        <Block size={[3.3, 0.06, 1.3]} pos={[0, 0.93, 0]} color="#f4efe6" r={0.02} />
        <group position={[0, 0.96, 0.15]}><BakeryDisplay w={3.0} /></group>
        <group position={[0, 0.96, -0.3]}>{[-1.1, -0.4, 0.4, 1.1].map((x) => <Loaf key={x} pos={[x, 0.1, 0]} rot={0.3} />)}</group>
        {[-1, 1].map((s) => <Post key={s} pos={[s * 1.5, -0.5]} h={1.6} r={0.05} color={TIMBER_DARK} top={0.9} />)}
        <Awning w={3.4} y={3.0} z={-1.2} colours={["#b5553c", "#fff6e6"]} />
        <group position={[2.4, 0, 1.0]}><Block size={[0.06, 0.8, 0.6]} pos={[0, 0.5, 0.2]} rot={[0.15, 0, 0]} color="#2a2f35" r={0.02} /><Block size={[0.06, 0.8, 0.6]} pos={[0, 0.5, -0.2]} rot={[-0.15, 0, 0]} color="#2a2f35" r={0.02} /></group>
      </Baked>
      <Extra><Puffs pos={[0, 1.3, 0.1]} rise={0.8} size={0.08} color="#ffffff" /></Extra>
      <GroundGlow r={3.2} color={WARM} night={night} />
    </group>
  );
  const w = level === 2 ? 6.2 : level === 3 ? 7.6 : 8.6, h = level === 4 ? 6.4 : 3.8, d = 4.4;
  const wall = level === 4 ? "#f6d9a8" : "#fff1d9";
  return (
    <group>
      <Baked level={level} night={night}>
        <Pavement w={9.8} d={7.8} color="#efe6d6" />
        <group position={[level === 3 ? -0.8 : 0, 0.08, -1.6]}>
          <Block3 w={w} h={h} d={d} color={wall} />
          {/* Brick below the window, a striped awning and a pretzel-shaped sign. */}
          <Block size={[w + 0.04, 0.9, 0.06]} pos={[0, 0.65, d / 2 + 0.01]} color="#b5553c" r={0.02} />
          <group position={[-0.8, 0.2, d / 2]}>
            <GlassFront w={w - 3.0} h={1.9} y={1.75} z={0.02} depth={1.0} night={night} frame="#8f5a2e">
              <group position={[0, -0.85, -0.45]}><Block size={[w - 3.1, 0.06, 0.6]} pos={[0, -0.02, 0]} color="#f4efe6" r={0.01} /><BakeryDisplay w={w - 3.3} /></group>
              <group position={[0, -0.15, -0.75]}><Block size={[w - 3.1, 0.06, 0.4]} pos={[0, -0.02, 0]} color="#f4efe6" r={0.01} />{Array.from({ length: Math.round((w - 3.3) / 0.36) }, (_, i) => <Loaf key={i} pos={[-(w - 3.4) / 2 + i * 0.36, 0.08, 0]} rot={0.5} />)}</group>
            </GlassFront>
          </group>
          <Door x={w / 2 - 1.0} z={d / 2 + 0.05} w={1.1} color="#8f5a2e" night={night} />
          <Awning w={w + 0.2} y={3.0} z={d / 2 - 0.4} colours={["#b5553c", "#fff6e6"]} />
          <mesh position={[w / 2 - 0.3, 3.0, d / 2 + 0.5]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.32, 0.09, 10, 24]} /><Mat color={C.crust} /></mesh>
          {level === 4 ? <Windows x0={-w / 2 + 1.4} x1={w / 2 - 1.4} y={4.9} z={d / 2 + 0.02} n={3} w={1.1} h={1.0} night={night} /> : null}
          <FlatRoof w={w} d={d} y={h + 0.2} color="#c8643c" trim="#fff1d9" />
          {/* A chimney from the ovens. */}
          <Block size={[0.7, 1.6, 0.7]} pos={[-w / 2 + 0.8, h + 1.0, -1]} color="#b5553c" r={0.05} />
        </group>
        {level >= 3 ? <group>
          {/* Café tables out the front. */}
          {[[-2.8, 2.4], [0.4, 2.6]].map(([x, z], i) => <group key={i} position={[x, 0.08, z]}><RoundTable r={0.45} /><Chair pos={[-0.7, 0, 0]} rot={Math.PI / 2} /><Chair pos={[0.7, 0, 0]} rot={-Math.PI / 2} /><Umbrella color={i ? "#b5553c" : "#3f6b4a"} alt="#fff6e6" r={1.1} h={2.5} /></group>)}
          {level === 3 ? <group position={[3.8, 0.08, -1.6]}><Block size={[1.6, 3.6, 4]} pos={[0, 1.8, 0]} color="#e9e2d0" r={0.05} /><Tree pos={[0.2, 0, 3.4]} s={0.8} /></group> : null}
        </group> : <Planter pos={[-3.4, 0.08, 2.4]} />}
        {level === 3 ? <group position={[-0.8, h + 0.75, -1.6]}>
          {/* A giant sausage roll on the roof. */}
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow><capsuleGeometry args={[0.6, 2.6, 8, 20]} /><Mat color={C.bread} /></mesh>
          {[-1.0, -0.4, 0.2, 0.8].map((x) => <Block key={x} size={[0.08, 0.06, 0.9]} pos={[x, 0.58, 0]} rot={[0, 0.4, 0]} color={C.crust} r={0.02} />)}
        </group> : null}
        <Oven pos={[level === 3 ? 2.6 : 3.4, 0.08, 1.4]} night={night} s={0.9} />
      </Baked>
      <Live><group position={[level === 3 ? -0.8 : 0, 0.08, -1.6]}><Puffs pos={[-w / 2 + 0.8, h + 2.0, -1]} rise={1.6} size={0.3} color="#f4f4f4" /></group></Live>
      {level === 4 ? <Live><group position={[1.0, h + 0.3, -1.6]}><GiantPie pos={[0, 0, 0]} r={1.9} night={night} /><Puffs pos={[-0.4, 2.0, 0]} rise={2.2} size={0.32} color="#ffffff" /><Puffs pos={[0.6, 2.0, 0.3]} rise={2.4} size={0.28} color="#ffffff" rate={0.45} /></group></Live> : null}
      <Live><group position={[level === 3 ? 1.6 : w / 2 - 1.0, 2.75, -1.6 + d / 2 + 0.2]}><Sway amount={0.25} speed={3}><Ball pos={[0, -0.15, 0]} r={0.11} color="#e8c46a" /></Sway></group></Live>
      <GroundGlow r={4.4} color={WARM} night={night} pos={[0, 0, 2]} />
    </group>
  );
}

export const CATALOGUE_SPORT_SHOP_MODELS = { bmx_track: BmxTrack, mini_golf: MiniGolf, lolly_shop: LollyShop, bakery: Bakery } as const;
export { Bmx, GiantPie, GumballMachine, Lollipop, Windmill, Lighthouse, Jar, Loaf, Pie };
