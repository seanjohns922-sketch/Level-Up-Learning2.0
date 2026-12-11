"use client";
// Mini Golf (play places mockup): building a big course cheaply. Still parts are added to a Baker as
// plain shapes with a colour each, and come out as one merged geometry per look (painted, flat felt,
// glowing, water), so a whole zone draws in a handful of calls with no extra objects in the scene.
// Things repeated many times (trees, fence posts, rocks, bulbs) are instanced instead: one draw a kind.
import { useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Float32BufferAttribute, IcosahedronGeometry, MeshBasicMaterial,
  MeshStandardMaterial, OctahedronGeometry, Quaternion, SphereGeometry, Matrix4, TorusGeometry, Vector3, type InstancedMesh,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type V3 = [number, number, number];
export type Look = "paint" | "felt" | "glow" | "water";
const LOOKS: readonly Look[] = ["paint", "felt", "glow", "water"];

/* ───────── Shared unit shapes (no index, no uv, so they all merge together) ───────── */
const templates = new Map<string, BufferGeometry>();
function template(key: string, make: () => BufferGeometry, flat = false) {
  let geometry = templates.get(key);
  if (!geometry) {
    const source = make();
    geometry = source.index ? source.toNonIndexed() : source;
    if (geometry !== source) source.dispose();
    geometry.deleteAttribute("uv");
    if (flat) geometry.computeVertexNormals();
    templates.set(key, geometry);
  }
  return geometry;
}
export const SHAPES = {
  box: () => template("box", () => new BoxGeometry(1, 1, 1)),
  /** A cylinder of radius 1 and height 1; `top` is the top radius as a fraction of the bottom. */
  cyl: (seg = 10, top = 1) => template(`cyl${seg}-${top}`, () => new CylinderGeometry(top, 1, 1, seg)),
  cone: (seg = 10) => template(`cone${seg}`, () => new ConeGeometry(1, 1, seg)),
  ball: (detail: "low" | "high" = "low") => template(`ball-${detail}`, () => detail === "low" ? new SphereGeometry(1, 10, 8) : new SphereGeometry(1, 20, 14)),
  /** A faceted blob (tree crowns, bushes). */
  blob: () => template("blob", () => new IcosahedronGeometry(1, 1), true),
  /** A chunky faceted rock. */
  rock: () => template("rock", () => new IcosahedronGeometry(1, 0), true),
  gem: () => template("gem", () => new OctahedronGeometry(1, 0), true),
  /** A ring of radius 1 (tube `tube`), `arc` round. */
  ring: (tube: number, arc = Math.PI * 2, seg = 24) => template(`ring${tube}-${arc.toFixed(3)}-${seg}`, () => new TorusGeometry(1, tube, 6, seg, arc)),
};

const scratch = { m: new Matrix4(), q: new Quaternion(), e: new Euler(), p: new Vector3(), s: new Vector3(), c: new Color() };

function paint(geometry: BufferGeometry, colour: string, scale = 1) {
  const n = geometry.attributes.position.count, c = scratch.c.set(colour).multiplyScalar(scale), out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b; }
  geometry.setAttribute("color", new Float32BufferAttribute(out, 3));
  return geometry;
}

/** Collects still shapes for one part of the course and merges them, one geometry per look. */
export class Baker {
  private lists: Record<Look, BufferGeometry[]> = { paint: [], felt: [], glow: [], water: [] };

  /** Adds a copy of a shape, placed, turned (radians, XYZ) and stretched. */
  put(look: Look, shape: BufferGeometry, colour: string, pos: V3, scale: V3 = [1, 1, 1], rot?: V3) {
    const { m, q, e, p, s } = scratch;
    m.compose(p.set(pos[0], pos[1], pos[2]), q.setFromEuler(e.set(rot?.[0] ?? 0, rot?.[1] ?? 0, rot?.[2] ?? 0)), s.set(scale[0], scale[1], scale[2]));
    this.lists[look].push(paint(shape.clone().applyMatrix4(m), colour));
  }
  box(look: Look, size: V3, pos: V3, colour: string, rot?: V3) { this.put(look, SHAPES.box(), colour, pos, size, rot); }
  /** A cylinder standing on its middle (radius `r`, height `h`). */
  cyl(look: Look, r: number, h: number, pos: V3, colour: string, opts: { top?: number; seg?: number; rot?: V3 } = {}) {
    this.put(look, SHAPES.cyl(opts.seg ?? 10, opts.top ?? 1), colour, pos, [r, h, r], opts.rot);
  }
  cone(look: Look, r: number, h: number, pos: V3, colour: string, seg = 10, rot?: V3) { this.put(look, SHAPES.cone(seg), colour, pos, [r, h, r], rot); }
  ball(look: Look, r: number, pos: V3, colour: string, scale: V3 = [1, 1, 1], detail: "low" | "high" = "low") { this.put(look, SHAPES.ball(detail), colour, pos, [r * scale[0], r * scale[1], r * scale[2]]); }
  rock(r: number, pos: V3, colour: string, scale: V3 = [1.3, 0.7, 1], rot?: V3) { this.put("paint", SHAPES.rock(), colour, pos, [r * scale[0], r * scale[1], r * scale[2]], rot); }
  blob(r: number, pos: V3, colour: string, scale: V3 = [1, 1, 1]) { this.put("paint", SHAPES.blob(), colour, pos, [r * scale[0], r * scale[1], r * scale[2]]); }
  ring(look: Look, r: number, tube: number, pos: V3, colour: string, rot?: V3, arc = Math.PI * 2) { this.put(look, SHAPES.ring(tube / r, arc), colour, pos, [r, r, r], rot); }
  /** A flat box lying on the ground, its top at `top` (paths, pads, markings). */
  pad(x0: number, z0: number, x1: number, z1: number, top: number, colour: string, look: Look = "felt") {
    if (x1 - x0 < 1e-3 || z1 - z0 < 1e-3) return;
    this.box(look, [x1 - x0, 0.04, z1 - z0], [(x0 + x1) / 2, top - 0.02, (z0 + z1) / 2], colour);
  }
  /** A geometry already in place (felt, walls, tubes). */
  raw(look: Look, geometry: BufferGeometry, colour: string) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    if (g.attributes.uv) g.deleteAttribute("uv");
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    g = paint(g, colour);
    this.lists[look].push(g);
  }

  /** Merges everything added so far: one geometry per look (or null where there was nothing). */
  build(): Record<Look, BufferGeometry | null> {
    const out = {} as Record<Look, BufferGeometry | null>;
    for (const look of LOOKS) {
      const list = this.lists[look];
      out[look] = list.length ? mergeGeometries(list, false) : null;
      out[look]?.computeBoundingSphere();
      list.forEach((g) => g.dispose());
      this.lists[look] = [];
    }
    return out;
  }
}

/* ───────── Materials (shared; colours live in the vertices) ───────── */
const MATERIALS = {
  paint: new MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02 }),
  felt: new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }),
  glow: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  waterDay: new MeshStandardMaterial({ color: "#3fd0ff", emissive: "#1aa8e0", emissiveIntensity: 0.15, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.86 }),
  waterNight: new MeshStandardMaterial({ color: "#3fd0ff", emissive: "#1aa8e0", emissiveIntensity: 0.7, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.86 }),
};

/** Draws one Baker's merged looks: the painted parts cast shadows; felt, glow and water only take them. */
export function BakedLooks({ looks, night }: { looks: Record<Look, BufferGeometry | null>; night: boolean }) {
  return (
    <group>
      {looks.felt ? <mesh geometry={looks.felt} material={MATERIALS.felt} receiveShadow /> : null}
      {looks.paint ? <mesh geometry={looks.paint} material={MATERIALS.paint} castShadow receiveShadow /> : null}
      {looks.glow ? <mesh geometry={looks.glow} material={MATERIALS.glow} /> : null}
      {looks.water ? <mesh geometry={looks.water} material={night ? MATERIALS.waterNight : MATERIALS.waterDay} receiveShadow /> : null}
    </group>
  );
}

/* ───────── Instanced kinds ───────── */
export type Kind = "trunk" | "crown" | "palmTrunk" | "frond" | "pine" | "post" | "rock" | "bulb" | "star";
type Item = { pos: V3; scale: V3; rot: V3; colour: string };

const KIND_SHAPES: Record<Kind, () => BufferGeometry> = {
  trunk: () => SHAPES.cyl(7, 0.7),
  crown: SHAPES.blob,
  palmTrunk: () => SHAPES.cyl(6, 0.6),
  frond: SHAPES.box,
  pine: () => SHAPES.cone(8),
  post: SHAPES.box,
  rock: SHAPES.rock,
  bulb: () => SHAPES.ball("low"),
  star: SHAPES.gem,
};
const KIND_MATERIALS = {
  paint: new MeshStandardMaterial({ color: "#ffffff", roughness: 0.8 }),
  flat: new MeshStandardMaterial({ color: "#ffffff", roughness: 0.85, flatShading: true }),
  glow: new MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
};
const kindMaterial = (kind: Kind) => (kind === "bulb" || kind === "star" ? KIND_MATERIALS.glow : kind === "crown" || kind === "rock" || kind === "pine" ? KIND_MATERIALS.flat : KIND_MATERIALS.paint);

/** Many copies of one kind of thing, gathered while building. */
export class Scatter {
  readonly items = new Map<Kind, Item[]>();
  add(kind: Kind, pos: V3, scale: V3 = [1, 1, 1], rot: V3 = [0, 0, 0], colour = "#ffffff") {
    const list = this.items.get(kind) ?? [];
    list.push({ pos, scale, rot, colour });
    this.items.set(kind, list);
  }
  /** A chunky round tree: a trunk and two faceted crowns. */
  tree(x: number, z: number, s = 1, greens: readonly [string, string] = ["#4fa64a", "#5cb855"]) {
    this.add("trunk", [x, 0.9 * s, z], [0.18 * s, 1.8 * s, 0.18 * s], [0, 0, 0], "#7a5230");
    this.add("crown", [x, 2.3 * s, z], [0.95 * s, 0.9 * s, 0.95 * s], [0, x, 0], greens[0]);
    this.add("crown", [x + 0.4 * s, 2.75 * s, z + 0.2 * s], [0.58 * s, 0.55 * s, 0.58 * s], [0, z, 0], greens[1]);
  }
  /** A palm: a leaning trunk and a crown of fronds. */
  palm(x: number, z: number, s = 1, lean = 0.12) {
    const h = 3.2 * s, a = (x * 7.3 + z * 3.1) % (Math.PI * 2);
    const tx = Math.sin(a) * lean * h, tz = Math.cos(a) * lean * h;
    this.add("palmTrunk", [x + tx / 2, h / 2, z + tz / 2], [0.14 * s, h, 0.14 * s], [Math.cos(a) * lean * 1.6, 0, -Math.sin(a) * lean * 1.6], "#9a7048");
    for (let i = 0; i < 6; i++) {
      const b = a + (i * Math.PI) / 3;
      this.add("frond", [x + tx + Math.sin(b) * 0.75 * s, h - 0.12 * s, z + tz + Math.cos(b) * 0.75 * s], [0.42 * s, 0.05 * s, 1.6 * s], [0.38, b, 0], i % 2 ? "#3c9a3c" : "#4fb446");
    }
    this.add("crown", [x + tx, h + 0.05 * s, z + tz], [0.2 * s, 0.2 * s, 0.2 * s], [0, 0, 0], "#7a5a2a");
  }
  /** A tall pine or jungle cone-tree. */
  pine(x: number, z: number, s = 1, colour = "#2f7a3a") {
    this.add("trunk", [x, 0.5 * s, z], [0.15 * s, 1 * s, 0.15 * s], [0, 0, 0], "#6a4528");
    this.add("pine", [x, 2.1 * s, z], [1.1 * s, 2.6 * s, 1.1 * s], [0, x, 0], colour);
  }
}

/** Draws one kind's copies as a single instanced mesh. */
export function Instances({ kind, items, shadows = true }: { kind: Kind; items: readonly Item[]; shadows?: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => KIND_SHAPES[kind](), [kind]);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const { m: matrix, q, e, p, s, c } = scratch;
    items.forEach((item, i) => {
      matrix.compose(p.set(...item.pos), q.setFromEuler(e.set(...item.rot)), s.set(...item.scale));
      m.setMatrixAt(i, matrix);
      m.setColorAt(i, c.set(item.colour));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  const glow = kind === "bulb" || kind === "star";
  return <instancedMesh ref={mesh} args={[geometry, kindMaterial(kind), items.length]} castShadow={shadows && !glow} receiveShadow={!glow} />;
}
