"use client";
// BMX Track (play places mockup): the park as it stands, its dirt drawn from the very course the bike
// rides (bmx-track-course), so the dirt you see is exactly the dirt you ride. All the dirt of a level
// (every path, the start hill's walls and the bridge) is one mesh, and repeated props are instanced, so
// even the floodlit arena draws in a few dozen calls on an old school iPad.
//   Level 1 Dirt Jumps · Level 2 Pump Track · Level 3 BMX Track · Level 4 Floodlit BMX Arena.
import { memo, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { Block } from "@/components/world3d/premium-homes/HomeKit";
import { Baked, GroundGlow, Lawn } from "@/components/world3d/premium-items/CatalogueKit";
import { Bmx } from "@/components/world3d/premium-items/CatalogueSportShopItems";
import { WARM } from "@/components/world3d/premium-items/ItemKit";
import { LAWN_TOP, buildCourse, clearOfDirt, crossY, footAt, surface, type Course, type Path } from "./bmx-track-course";
import { Arch, BulbLines, Flags, Floodlights, Grandstand, LampBox, Many, NEON_CYAN, PLAY, StartGate, SUN, Trees, type Copy } from "./bmx-track-scenery";
import type { PlayModelProps } from "./play-kit";

const DIRT_DARK = "#a8653a", DIRT_MID = "#c27a48", DIRT_TOP = "#dd9a62", JUMP_TOP = "#ecb27c";
const TIMBER = "#c98a52", TIMBER_DARK = "#9c6a3c";

/** Colours for the cross-sections: earth, the start hill (dirt on timber walls), the bridge (planks, bright sides). */
function looks(arena: boolean) {
  const c = (hex: string) => new THREE.Color(hex);
  return {
    side: c(DIRT_DARK), shoulder: c(DIRT_MID), top: c(DIRT_TOP), jump: c(JUMP_TOP),
    plank: c(TIMBER), plankEdge: c(TIMBER_DARK), wall: c(TIMBER_DARK), fascia: c(arena ? PLAY.purple : TIMBER_DARK), under: c("#5b4636"),
  };
}

/** Every path's dirt in one mesh: eight points across each cross-section, at exactly the heights `crossY` gives the ride. */
function dirtGeometry(course: Course, arena: boolean) {
  const positions: number[] = [], colours: number[] = [], index: number[] = [];
  const look = looks(arena), tint = new THREE.Color();
  const vertex = (x: number, y: number, z: number, c: THREE.Color) => { positions.push(x, y, z); colours.push(c.r, c.g, c.b); return positions.length / 3 - 1; };
  const quad = (a: number, b: number, c: number, d: number) => index.push(a, c, b, c, d, b);
  for (const path of course.paths) {
    const rows: number[] = [];
    for (let i = 0; i < path.n; i++) {
      const w = path.wide[i], ride = course.ride * w, outer = course.outer * w, bridge = path.deck[i] === 1;
      // Jumps' packed tops are paler the higher they stand.
      const lift = Math.min(1, Math.max(0, (path.h[i] - 0.3) / 1.6));
      const top = bridge ? look.plank : tint.copy(look.top).lerp(look.jump, lift).clone();
      const shoulder = bridge ? look.plankEdge : look.shoulder;
      const offsets = [-footAt(course, path, i, -1), -outer, -ride, -ride, ride, ride, outer, footAt(course, path, i, 1)];
      const cols = [look.side, shoulder, shoulder, top, top, shoulder, shoulder, look.side];
      rows.push(positions.length / 3);
      offsets.forEach((d, k) => {
        const foot = (k === 0 || k === 7) && !path.deck[i];
        const y = foot ? 0.02 : crossY(course, path, i, Math.max(-outer, Math.min(outer, d)));
        vertex(path.px[i] + path.sx[i] * d, y, path.pz[i] + path.sz[i] * d, cols[k]);
      });
    }
    for (let i = 0; i < path.n - 1; i++) for (const k of [0, 1, 3, 5, 6]) quad(rows[i] + k, rows[i + 1] + k, rows[i] + k + 1, rows[i + 1] + k + 1);
    deckSides(course, path, look, vertex, quad);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The sides of decks: timber walls down to the ground under the start hill; a bright fascia and an underside on a bridge. */
function deckSides(course: Course, path: Path, look: ReturnType<typeof looks>,
  vertex: (x: number, y: number, z: number, c: THREE.Color) => number, quad: (a: number, b: number, c: number, d: number) => void) {
  const edge = (i: number, side: number, drop: number) => {
    const outer = course.outer * path.wide[i], d = side * outer, y = crossY(course, path, i, d);
    return [path.px[i] + path.sx[i] * d, y, path.pz[i] + path.sz[i] * d, path.deck[i] === 2 ? 0 : y - drop] as const;
  };
  for (let i = 0; i < path.n - 1; i++) {
    if (!path.deck[i] || !path.deck[i + 1]) continue;
    const bridge = path.deck[i] === 1, colour = bridge ? look.fascia : look.wall;
    for (const side of [-1, 1]) {
      const a = edge(i, side, 0.55), b = edge(i + 1, side, 0.55);
      quad(vertex(a[0], a[1], a[2], colour), vertex(b[0], b[1], b[2], colour), vertex(a[0], a[3], a[2], colour), vertex(b[0], b[3], b[2], colour));
    }
    if (bridge) {
      const l0 = edge(i, -1, 0.55), r0 = edge(i, 1, 0.55), l1 = edge(i + 1, -1, 0.55), r1 = edge(i + 1, 1, 0.55);
      quad(vertex(l0[0], l0[3], l0[2], look.under), vertex(l1[0], l1[3], l1[2], look.under), vertex(r0[0], r0[3], r0[2], look.under), vertex(r1[0], r1[3], r1[2], look.under));
    }
  }
}

function Dirt({ course, arena }: { course: Course; arena: boolean }) {
  const geometry = useMemo(() => dirtGeometry(course, arena), [course, arena]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.95} side={THREE.DoubleSide} /></mesh>;
}

/** Spots along the deck edges every `every` metres (for rail posts and the bridge's pillars). */
function deckSpots(course: Course, type: 1 | 2, every: number, inset: number) {
  const out: { x: number; z: number; y: number }[] = [];
  for (const path of course.paths) {
    const step = path.length / (path.n - 1);
    let last = -Infinity;
    for (let i = 0; i < path.n; i++) {
      if (path.deck[i] !== type || i * step - last < every) continue;
      last = i * step;
      for (const side of [-1, 1]) {
        const d = side * (course.outer * path.wide[i] - inset);
        out.push({ x: path.px[i] + path.sx[i] * d, z: path.pz[i] + path.sz[i] * d, y: crossY(course, path, i, d) });
      }
    }
  }
  return out;
}

/** Rails along every deck's edges (posts instanced, a top rail between each pair), and the bridge's pillars where they stand on grass. */
function DeckRails({ course, arena }: { course: Course; arena: boolean }) {
  const { posts, rails, pillars } = useMemo(() => {
    const posts: Copy[] = [], rails: Copy[] = [], pillars: Copy[] = [];
    for (const type of [1, 2] as const) {
      const spots = deckSpots(course, type, 1.5, 0.12);
      spots.forEach((s, k) => {
        posts.push({ pos: [s.x, s.y + 0.45, s.z] });
        const next = spots[k + 2];
        if (next && Math.hypot(next.x - s.x, next.z - s.z) < 2.5) {
          const len = Math.hypot(next.x - s.x, next.z - s.z), dy = next.y - s.y;
          rails.push({ pos: [(s.x + next.x) / 2, (s.y + next.y) / 2 + 0.9, (s.z + next.z) / 2], rotY: Math.atan2(next.x - s.x, next.z - s.z), tilt: -Math.atan2(dy, len), scale: [1, 1, Math.hypot(len, dy)] });
        }
      });
    }
    for (const s of deckSpots(course, 1, 6, 0.35)) {
      // A pillar wherever the ground below is grass (never on the track passing underneath).
      if (surface(course, s.x, s.z, 1).path >= 0) continue;
      const h = s.y - 0.55;
      pillars.push({ pos: [s.x, h / 2, s.z], scale: [1, h, 1] });
    }
    return { posts, rails, pillars };
  }, [course]);
  const rail = arena ? "#e8edf3" : TIMBER;
  return (
    <group>
      <Many copies={posts}><boxGeometry args={[0.1, 0.9, 0.1]} /><meshStandardMaterial color={rail} roughness={0.6} /></Many>
      <Many copies={rails}><boxGeometry args={[0.08, 0.1, 1]} /><meshStandardMaterial color={arena ? NEON_CYAN : TIMBER} roughness={0.5} /></Many>
      <Many copies={pillars}><boxGeometry args={[0.5, 1, 0.5]} /><meshStandardMaterial color={arena ? "#3a4250" : "#8b929c"} roughness={0.8} /></Many>
    </group>
  );
}

/** The start hill's tower: posts and a roof over the back of its deck (the arena's with a neon edge), leaving the gate open to the sky. */
function StartTower({ course, arena }: { course: Course; arena: boolean }) {
  const hill = course.hill!, width = course.outer * 2, front = -1.9, back = -hill.top - 0.3;
  // Local +z runs down the ramp; local +x is the rider's left.
  return (
    <group position={[hill.x, hill.h, hill.z]} rotation={[0, hill.heading, 0]}>
      {[-1, 1].map((s) => <Block key={s} size={[0.16, 0.9, 0.16]} pos={[s * (width / 2 - 0.1), 0.45, 0.1]} color="#2b313b" r={0.03} />)}
      {[-1, 1].flatMap((x) => [front, back].map((z) => <Block key={`${x}${z}`} size={[0.18, 3.6, 0.18]} pos={[x * (width / 2 + 0.25), 1.8, z]} color={arena ? "#22202e" : TIMBER_DARK} r={0.03} />))}
      <Block size={[width + 1.1, 0.24, front - back + 0.6]} pos={[0, 3.65, (front + back) / 2]} color={arena ? PLAY.purple : PLAY.red} r={0.06} />
      {arena ? <Block size={[width + 1.1, 0.08, 0.08]} pos={[0, 3.52, front + 0.32]} color={NEON_CYAN} r={0.03} glow={1.5} /> : null}
    </group>
  );
}

/** Grass for the plot, sized to the level. */
function Ground({ course, arena }: { course: Course; arena: boolean }) {
  const [w, d] = course.size;
  return <Lawn w={w} d={d} pos={[0, LAWN_TOP - 0.06, 0]} color={arena ? "#55b35a" : "#74c95a"} />;
}

/** Bikes parked on clear grass near the start. */
function ParkedBikes({ course, colours }: { course: Course; colours: string[] }) {
  const spots = useMemo(() => {
    const out: [number, number, number][] = [];
    const [w, d] = course.size;
    for (let x = -w / 2 + 3; x < w / 2 - 3 && out.length < colours.length; x += 2.3) {
      const z = d / 2 - 2.5;
      if (clearOfDirt(course, x, z, 1.5)) out.push([x, 0.06, z]);
    }
    return out;
  }, [course, colours.length]);
  return <group>{spots.map((p, i) => <Bmx key={i} pos={p} rot={0.5 + i * 0.4} colour={colours[i]} lean={0.18} />)}</group>;
}

/** The arena's floodlights: in the corners and along the sides, all on clear grass. */
function arenaLights(course: Course): [number, number][] {
  const [w, d] = course.size, hx = w / 2 - 1.5, hz = d / 2 - 1.5;
  return ([[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz], [0, -hz], [-hx, 0], [hx, 0], [12, hz]] as [number, number][]).filter(([x, z]) => clearOfDirt(course, x, z, 1));
}

function BmxTrackModelScene({ level, night, playing }: PlayModelProps) {
  const course = useMemo(() => buildCourse(level), [level]);
  const arena = level === 4;
  const [w, d] = course.size;
  const lights = useMemo(() => (arena ? arenaLights(course) : []), [arena, course]);
  const bulbs = useMemo(() => {
    if (!arena) return [];
    // String lights from floodlight to floodlight along the back (clear of the start hill) and the street side.
    const top = 9;
    return [[[0, top, -d / 2 + 1.5], [w / 2 - 1.5, top, -d / 2 + 1.5]], [[12, top, d / 2 - 1.5], [w / 2 - 1.5, top, d / 2 - 1.5]]] as [[number, number, number], [number, number, number]][];
  }, [arena, w, d]);
  return (
    <group>
      <Baked level={level} night={night}>
        <Ground course={course} arena={arena} />
        {course.hill ? <StartTower course={course} arena={arena} /> : null}
        <LampBox course={course} />
        {level <= 2 ? <ParkedBikes course={course} colours={level === 1 ? [PLAY.red, PLAY.blue] : [PLAY.blue, SUN, PLAY.teal]} /> : null}
        {/* The arena's grandstand, front left, facing the track and the bridge. */}
        {arena ? <Grandstand pos={[-25, 0.06, 15]} rotY={Math.PI} w={26} rows={6} /> : null}
        {level === 3 ? <Grandstand pos={[4, 0.06, -8]} rotY={0} w={10} rows={3} /> : null}
      </Baked>
      {/* Already one mesh (with its own vertex colours, which baking would drop). */}
      <Dirt course={course} arena={arena} />
      {/* The ride draws its own gate, which drops as the race starts. */}
      {course.hill && !playing ? <StartGate course={course} /> : null}
      <Arch course={course} night={night} arena={arena} />
      <DeckRails course={course} arena={arena} />
      {level >= 2 ? <Flags course={course} every={arena ? 6 : 8} straights={arena} /> : null}
      {level <= 3 ? <Trees course={course} count={[0, 10, 12, 14][level]} /> : null}
      {arena ? <Floodlights spots={lights} night={night} /> : null}
      {arena ? <BulbLines lines={bulbs} night={night} /> : null}
      <GroundGlow r={Math.max(w, d) * 0.55} color={arena ? NEON_CYAN : WARM} night={night} />
    </group>
  );
}

/** Memoised: the page re-renders a few times a second to show the hud, and the model never needs to. */
export const BmxTrackModel = memo(BmxTrackModelScene);
