"use client";
// BMX Track (play places mockup): the track as it stands, drawn from the very course the bike rides
// (bmx-track-course), so the dirt you see is exactly the dirt you ride. About twice the size of the
// catalogue track: level 1 a long line of dirt jumps with a loop back round, level 2 a pump track of
// rollers, level 3 a BMX track with berms, tabletops and a start hill, level 4 the same as a floodlit
// arena with a grandstand and a finish gantry.
import { memo, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { Block } from "@/components/world3d/premium-homes/HomeKit";
import { Baked, ChaseBulbs, Floodlight, GroundGlow, Lawn, Live, Rigid, rectangleBulbs } from "@/components/world3d/premium-items/CatalogueKit";
import { Bmx } from "@/components/world3d/premium-items/CatalogueSportShopItems";
import { Glow, StringLights, WARM } from "@/components/world3d/premium-items/ItemKit";
import { Tree } from "@/components/world3d/premium-items/MainStreetItems";
import { DOMES, HILL, JUMP_STRIP, LAWN, LINE_Z, buildCourse, startLampsAt, type Course } from "./bmx-track-course";
import { DIRT_DARK, DIRT_TOP, Jumps, LIGHT_COLOURS, sampleAt } from "./bmx-track-scenery";
import type { PlayModelProps } from "./play-kit";

const DIRT = "#c9834f", TIMBER = "#c98a52", NEON_PINK = "#ff4fd8", NEON_CYAN = "#3fe6ff", SUN = "#ffcc33";
const PLAY = { red: "#ff5e57", blue: "#4c8dff", purple: "#9a63ff", teal: "#22c3b3" };

/** A strip of triangles from rows of `across` points each. */
function strip(positions: number[], across: number) {
  const rows = positions.length / 3 / across, index: number[] = [];
  for (let i = 0; i < rows - 1; i++) {
    const a = i * across, b = a + across;
    for (let k = 0; k < across - 1; k++) index.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The dirt round the loop and the packed riding line on top, at the very heights `surface` gives the bike. */
function Dirt({ course }: { course: Course }) {
  const { dirt, line } = useMemo(() => {
    const { points, sides, heights, tilts, ride, outer } = course;
    const dirtRows: number[] = [], lineRows: number[] = [];
    points.forEach((p, i) => {
      const side = sides[i], h = heights[i], tilt = tilts[i], foot = outer + 0.6 + h * 0.8;
      const add = (rows: number[], offset: number, y: number) => rows.push(p.x + side.x * offset, y, p.z + side.z * offset);
      add(dirtRows, -foot, 0.02); add(dirtRows, -outer, h + 0.04 - tilt); add(dirtRows, outer, h + 0.04 + tilt); add(dirtRows, foot, 0.02);
      add(lineRows, -ride, h + 0.07 - tilt); add(lineRows, ride, h + 0.07 + tilt);
    });
    return { dirt: strip(dirtRows, 4), line: strip(lineRows, 2) };
  }, [course]);
  useLayoutEffect(() => () => { dirt.dispose(); line.dispose(); }, [dirt, line]);
  return (
    <group>
      <mesh geometry={dirt} castShadow receiveShadow><meshStandardMaterial color={DIRT_DARK} roughness={0.95} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={line} receiveShadow><meshStandardMaterial color={DIRT_TOP} roughness={0.95} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

/** Level 1's packed strip with its line of dirt jumps (the shapes `surface` rides). */
function JumpLine() {
  return (
    <group>
      <Block size={[JUMP_STRIP.half * 2, 0.06, JUMP_STRIP.w * 2]} pos={[0, 0.06, LINE_Z]} color={DIRT} r={0.03} rough={1} />
      {DOMES.map(([x, h]) => (
        <mesh key={x} position={[x, 0, LINE_Z]} scale={[1.8, h, 1.4]} castShadow receiveShadow>
          <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={DIRT_DARK} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

/** The start hill (slope and deck, as `hillHeight` rides them), its gate, the start lights' box, and the arena's tower roof. */
function StartHill({ course, arena, night }: { course: Course; arena: boolean; night: boolean }) {
  const h = course.hill, { run, w } = HILL, slope = Math.hypot(run, h), angle = Math.atan2(h, run);
  const deck = arena ? "#2b313b" : TIMBER;
  const lamps = startLampsAt(course);
  return (
    <group>
      <group position={[HILL.x, 0, HILL.z]}>
        <Block size={[w + 0.6, h, 1.8]} pos={[0, h / 2, -run / 2 - 0.9]} color={DIRT_DARK} r={0.1} />
        <Block size={[w + 0.6, 0.16, 2.0]} pos={[0, h + 0.08, -run / 2 - 0.9]} color={deck} r={0.03} />
        <Block size={[w, 0.3, slope]} pos={[0, h / 2, 0]} rot={[angle, 0, 0]} color={DIRT_DARK} r={0.06} />
        {[-1, 1].map((s) => <Block key={s} size={[0.12, 1.0, 3.0]} pos={[s * (w / 2 + 0.3), h + 0.5, -run / 2 - 0.9]} color={deck} r={0.02} />)}
        {/* The gate, behind the riders waiting at the top of the slope. */}
        <Block size={[w - 0.2, 0.6, 0.08]} pos={[0, h + 0.46, -run / 2 - 0.2]} color={SUN} r={0.03} />
        {arena ? <group position={[0, h + 0.16, -run / 2 - 0.9]}>
          {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Block key={`${x}${z}`} size={[0.14, 2.8, 0.14]} pos={[x * 1.9, 1.4, z * 0.85]} color="#2b313b" r={0.03} />))}
          <Block size={[4.4, 0.2, 2.2]} pos={[0, 2.9, 0]} color={PLAY.purple} r={0.05} />
          <Glow size={[4.4, 0.06, 0.06]} pos={[0, 2.78, 1.1]} color={NEON_CYAN} night={night} />
        </group> : null}
      </group>
      {/* The start lights' box (the ride lights the lamps). */}
      <group position={lamps}>
        <Block size={[0.5, 1.5, 0.3]} pos={[0, 0, 0]} color="#1d1f22" r={0.08} />
        {LIGHT_COLOURS.map((c, i) => <mesh key={c} position={[0, 0.45 - i * 0.45, 0.16]}><sphereGeometry args={[0.15, 14, 10]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.15} /></mesh>)}
      </group>
    </group>
  );
}

/** The arena's finish gantry, straddling the track halfway round with its posts well clear of the dirt. */
function FinishGantry({ course, night }: { course: Course; night: boolean }) {
  const { p, tangent } = sampleAt(course, course.lapAt + 0.5);
  const half = course.outer + 1.7;
  return (
    <Live position={[p.x, 0, p.z]} rotation={[0, Math.atan2(tangent.x, tangent.z), 0]}>
      {[-1, 1].map((s) => <Block key={s} size={[0.4, 4.6, 0.4]} pos={[s * half, 2.3, 0]} color="#22202e" r={0.08} />)}
      <Block size={[half * 2 + 0.6, 0.6, 0.4]} pos={[0, 4.6, 0]} color="#22202e" r={0.1} />
      <group position={[0, 4.6, 0.22]}><ChaseBulbs points={rectangleBulbs(half * 2, 0.4, 0.3)} night={night} colours={[NEON_CYAN, NEON_PINK]} r={0.06} /></group>
    </Live>
  );
}

function BmxTrackModelScene({ level, night }: PlayModelProps) {
  const course = useMemo(() => buildCourse(level), [level]);
  const big = level >= 3, arena = level === 4;
  const lawn = level === 1 ? LAWN[1] : LAWN.big;
  return (
    <group>
      <Baked level={level} night={night}>
        <Lawn w={lawn.half * 2} d={lawn.front - lawn.back} pos={[0, 0, (lawn.front + lawn.back) / 2]} color={arena ? "#55b35a" : "#74c95a"} />
        <Dirt course={course} />
        {level === 1 ? <JumpLine /> : null}
        {big ? <StartHill course={course} arena={arena} night={night} /> : null}
        {/* Bikes parked on the grass, and a few trees. */}
        {level === 1 ? <group><Bmx pos={[-17.4, 0, 4.4]} rot={0.4} colour={PLAY.red} lean={0.2} /><Bmx pos={[17, 0, 4.2]} rot={-2.6} colour={PLAY.blue} lean={-0.2} /></group> : null}
        {level === 2 ? <group><Bmx pos={[-17.6, 0, 12.6]} rot={0.6} colour={PLAY.blue} lean={0.15} /><Bmx pos={[17.4, 0, -12.8]} rot={-0.4} colour={SUN} lean={-0.15} /><Tree pos={[-17, 0.06, -13]} s={1.1} /><Tree pos={[17.2, 0.06, 12.6]} s={1} /></group> : null}
        {level === 3 ? <group><Bmx pos={[5.2, 0, 1.6]} rot={0.5} lean={0.15} /><Tree pos={[16.8, 0.06, -12.8]} s={1.1} /><Tree pos={[-17, 0.06, -12.8]} s={1} /><Tree pos={[-17.4, 0.06, 13.4]} s={1.2} /></group> : null}
        {arena ? <group>
          {/* Bleachers in the infield, facing the front straight, and floodlights in the corners. */}
          <group position={[4.8, 0, 2.6]}>{[0, 1, 2].map((r) => <Block key={r} size={[6.4, 0.4 + r * 0.4, 0.8]} pos={[0, 0.2 + r * 0.2, -r * 0.8]} color={[PLAY.blue, PLAY.purple, PLAY.teal][r]} r={0.06} />)}</group>
          {[[-19, -15], [19, -15], [-19, 15], [19, 15]].map(([x, z], i) => <Floodlight key={i} pos={[x, 0, z]} h={11} aim={Math.atan2(-x, -z)} night={night} />)}
        </group> : null}
      </Baked>
      {arena ? <FinishGantry course={course} night={night} /> : null}
      {arena ? <Rigid><StringLights from={[-19.4, 4.6, -15.4]} to={[19.4, 4.6, -15.4]} night={night} n={36} sag={1.2} colors={[NEON_PINK, NEON_CYAN, SUN]} /></Rigid> : null}
      {course.jumps.length ? <Jumps course={course} /> : null}
      <GroundGlow r={level === 1 ? 10 : 18} color={arena ? NEON_CYAN : WARM} night={night} />
    </group>
  );
}

/** Memoised: the page re-renders a few times a second to show the hud, and the model never needs to. */
export const BmxTrackModel = memo(BmxTrackModelScene);
