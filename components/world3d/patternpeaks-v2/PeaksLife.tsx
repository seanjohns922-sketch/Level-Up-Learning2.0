"use client";
// everything in Pattern Peaks that moves or glows.
// - Townsfolk walking the streets (always facing the way they walk).
// - Mine carts rolling on the rails, chimney smoke and forge sparks.
// - The river and its fall into the mist.
// - Sunbeams and dust falling into the halls.
// - The Fog of Forgetfulness lying over every district until its weeks are done.
// - The glowing route to the next district.
// - The five lost pattern tiles to find.
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ProceduralStudentAvatar } from "@/components/world3d/SharedWorldPlayer";
import { hash01 } from "@/components/world3d/three-build-utils";
import { DEFAULT_OUTFIT, type AvatarOutfit } from "@/components/avatar/StudentAvatar";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import { CAMERA_CLEARANCE, blocksFollowView, pickNearestDrawn } from "@/lib/world3d/camera-clearance";
import { Bake, Baked, M4, ribbon, uvBox, usePeaksMats, Spray } from "./PeaksKit";
import { cubeTexture } from "./PeaksLandmarks";
import { LOST_TILES, RAILS, RIVER, ROUTE, heightAt, regionAt, walkHeight, withinCarves, type V2, type V3 } from "./peaksLayout";

/** Rail deck height: the ground, bridged level over the river and the chasm. */
export const railDeck = (x: number, z: number) => Math.max(heightAt(x, z), -0.15);

/* ───────────── Townsfolk ───────────── */

const SKINS: [string, string][] = [["#f1c8a6", "#d6a07a"], ["#c68642", "#9c6430"], ["#8d5524", "#6b3e18"], ["#e0ac69", "#b98747"], ["#ffdbac", "#e8b98a"], ["#5c3a1e", "#3f2713"]];
const HAIRS: [string, string][] = [["#4a2e1c", "#2e1a0e"], ["#111827", "#000000"], ["#b4521e", "#7c2d12"], ["#7c2d12", "#5a1f0c"], ["#9ca3af", "#6b7280"]];
const TOPS = ["jacket", "jumper", "hoodie", "jacket", "jumper"] as const;
const BOTTOMS = ["jeans", "trackpants", "joggers", "jeans", "leggings"] as const;
const HAIR_STYLES = ["short", "tuft", "swept"] as const;
const SHIRTS = ["#9a3412", "#065f46", "#b45309", "#5b21b6", "#1e3a8a", "#7f1d1d", "#166534", "#78350f"];
/** A townsperson's look, from their number (also Flint, the villager in the realm quests). */
export function townsfolkOutfit(n: number): Required<AvatarOutfit> {
  const [skin, skinShade] = SKINS[n % SKINS.length], [hair, hairShade] = HAIRS[(n * 3) % HAIRS.length];
  return { ...DEFAULT_OUTFIT, skin, skinShade, hair, hairShade, hairStyle: HAIR_STYLES[n % 3], top: TOPS[n % TOPS.length], bottom: BOTTOMS[(n * 2) % BOTTOMS.length], shirt: SHIRTS[n % SHIRTS.length], shirtTrim: "#facc15", pants: ["#3f2a1a", "#1f2937", "#374151", "#4a3426"][n % 4], hat: n % 3 === 0 ? "beanie" : n % 5 === 0 ? "cap" : "none", hatColor: SHIRTS[(n + 3) % SHIRTS.length] };
}

/** Small moving things (carts, lost tiles) are not drawn past this distance from the camera. */
export const FAR_DETAIL = 100;
const NPC_DRAW_DISTANCE = 36; // camera sits ~11 m behind the player, so this is about 25 m from the player
const NPC_CAP = 18;
const NPC_VISIBLE = 3; // each avatar is ~34k triangles and dozens of meshes, so only the nearest few are drawn
type Walker = { n: number; path: V2[]; speed: number; offset: number; idle?: { at: V3; face: number } };
function Townsperson({ n, path, speed, offset, idle, playerRef, register }: Walker & { playerRef?: React.RefObject<{ x: number; z: number }>; register: (g: THREE.Group | null) => void }) {
  const group = useRef<THREE.Group>(null);
  const moving = useRef(!idle);
  const look = useMemo(() => townsfolkOutfit(n), [n]);
  const segs = useMemo(() => { let acc = 0; return path.slice(0, -1).map((a, i) => { const b = path[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); const s = { a, b, len, from: acc }; acc += len; return s; }); }, [path]);
  const total = segs.reduce((t, s) => t + s.len, 0);
  const at = (d: number): V2 => {
    const s = segs.find((q) => d <= q.from + q.len) ?? segs[segs.length - 1], t = Math.min(1, Math.max(0, (d - s.from) / s.len));
    return [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t];
  };
  useFrame(({ clock }) => {
    const g = group.current; if (!g) return;
    if (idle) {
      // Townsfolk turn to greet you when you come close.
      const p = playerRef?.current, near = p && Math.hypot(p.x - idle.at[0], p.z - idle.at[2]) < 7;
      const want = near ? Math.atan2(p.x - idle.at[0], p.z - idle.at[2]) : idle.face;
      let d = want - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      g.rotation.y += d * 0.08;
      return;
    }
    if (!total) return;
    // Walk there and back along the street, on the right-hand side; face the way the feet are going.
    const u = ((clock.elapsedTime * speed + offset) % (total * 2) + total * 2) % (total * 2), back = u > total, d = back ? total * 2 - u : u;
    const [x0, z0] = at(d), [x1, z1] = at(Math.min(total, Math.max(0, d + (back ? -0.4 : 0.4))));
    const hx = x1 - x0, hz = z1 - z0, hl = Math.hypot(hx, hz) || 1, side = 1.1;
    const x = x0 + (hz / hl) * side * -1, z = z0 + (hx / hl) * side;
    g.position.set(x, walkHeight(x, z) + 0.81, z);
    if (hl > 0.01) g.rotation.y = Math.atan2(hx, hz);
  });
  return (
    <group ref={(g) => { group.current = g; register(g); }} position={idle ? [idle.at[0], idle.at[1] + 0.81, idle.at[2]] : [0, -50, 0]} rotation={[0, idle ? idle.face : 0, 0]}>
      <group scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}><ProceduralStudentAvatar avatar={look} movingRef={moving} /></group>
    </group>
  );
}

/** Walking routes for townsfolk, and spots where people stand and chat. */
const WALKS: V2[][] = [
  [[0, 100], [0, 30], [0, -10]],
  [[0, 70], [-22, 74], [-46, 76], [-62, 78]],
  [[0, 30], [18, 25], [46, 24], [70, 28]],
  [[-36, 58], [-36, -8]],
  [[-47.5, 38], [-47.5, -4]],
  [[0, -14], [0, -80]],
  [[0, -100], [0, -138], [-30, -146], [-50, -172], [-56, -190]],
  [[0, -138], [30, -146], [76, -146], [76, -188], [66, -204]],
  [[-10, 50], [20, 46], [40, 76], [58, 66]],
];
const CHATS: [number, number, number][] = [[-6, 86, 1.2], [-4.6, 87.5, -2.2], [12, 40, -1], [10.5, 41.6, 2.4], [-30, 60, 0.4], [60, 32, -1.4], [61.5, 30.6, 2.2], [9, -40, 3], [7.6, -41.6, 0.2], [-8, -120, -2.6], [-48, -194, 2.6], [-46.6, -195.4, -0.6], [56, -204, 1], [57.4, -202.4, -2]];
export function Townsfolk({ count, playerRef }: { count: number; playerRef?: React.RefObject<{ x: number; z: number }> }) {
  const people = useMemo(() => {
    const out: Walker[] = [];
    const total = Math.min(count, NPC_CAP), walkers = Math.round(total * 0.55);
    for (let i = 0; i < walkers; i++) out.push({ n: i, path: WALKS[i % WALKS.length], speed: 1.2 + hash01(i, 82) * 0.6, offset: hash01(i, 83) * 400 });
    CHATS.slice(0, total - walkers).forEach(([x, z, f], k) => out.push({ n: 40 + k, path: [], speed: 0, offset: 0, idle: { at: [x, walkHeight(x, z), z], face: f } }));
    return out;
  }, [count]);
  // Draw only the nearest few people within range of the camera (runs after each person has moved);
  // anyone right up against the camera, or in front of the explorer, steps out of view.
  const groups = useRef<(THREE.Group | null)[]>([]);
  const slots = useMemo(() => ({ dist: new Float32Array(people.length), drawn: new Uint8Array(people.length) }), [people.length]);
  useFrame(({ camera }) => {
    const { dist, drawn } = slots;
    for (let k = 0; k < dist.length; k++) { const g = groups.current[k]; dist[k] = g && !blocksFollowView(camera.position, g.position) ? camera.position.distanceToSquared(g.position) : Infinity; }
    pickNearestDrawn(dist, drawn, NPC_VISIBLE, CAMERA_CLEARANCE.person, NPC_DRAW_DISTANCE);
    for (let k = 0; k < dist.length; k++) { const g = groups.current[k]; if (g) g.visible = drawn[k] === 1; }
  });
  return <>{people.map((p, k) => <Townsperson key={p.n} {...p} playerRef={playerRef} register={(g) => { groups.current[k] = g; }} />)}</>;
}

/* ───────────── Mine carts ───────────── */

function cartGeometry(seed: number) {
  const b = new Bake();
  b.add("iron", uvBox(1.7, 0.9, 1.3, [2, 2]), M4(0, 0.85, 0));
  b.add("timber", uvBox(1.75, 0.18, 1.35, [2, 2]), M4(0, 1.3, 0));
  [-0.55, 0.55].forEach((x) => [-0.5, 0.5].forEach((z) => b.add("iron", new THREE.CylinderGeometry(0.28, 0.28, 0.14, 10).rotateZ(Math.PI / 2), M4(z, 0.3, x))));
  for (let k = 0; k < 6; k++) b.add(seed % 2 ? "crystal" : k % 2 ? "gold" : "roughRock", new THREE.DodecahedronGeometry(0.32, 0), M4((hash01(seed + k, 1) - 0.5) * 1.1, 1.4 + hash01(seed + k, 2) * 0.3, (hash01(seed + k, 3) - 0.5) * 0.8));
  b.add("glowWarm", uvBox(0.2, 0.25, 0.2), M4(0.95, 1.2, 0));
  return b.build();
}
function Cart({ path, speed, offset, seed }: { path: V2[]; speed: number; offset: number; seed: number }) {
  const ref = useRef<THREE.Group>(null);
  const geos = useMemo(() => cartGeometry(seed), [seed]);
  const segs = useMemo(() => { let acc = 0; return path.slice(0, -1).map((a, i) => { const b = path[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); const s = { a, b, len, from: acc }; acc += len; return s; }); }, [path]);
  const total = segs.reduce((t, s) => t + s.len, 0);
  useFrame(({ clock, camera }) => {
    const g = ref.current; if (!g || !total) return;
    const u = ((clock.elapsedTime * speed + offset) % (total * 2)), d = u > total ? total * 2 - u : u;
    const s = segs.find((q) => d <= q.from + q.len) ?? segs[segs.length - 1], t = (d - s.from) / s.len;
    const x = s.a[0] + (s.b[0] - s.a[0]) * t, z = s.a[1] + (s.b[1] - s.a[1]) * t;
    g.position.set(x, railDeck(x, z) + 0.2, z);
    g.rotation.y = Math.atan2(s.b[0] - s.a[0], s.b[1] - s.a[1]) + Math.PI / 2;
    g.visible = camera.position.distanceToSquared(g.position) < FAR_DETAIL ** 2;
  });
  return <group ref={ref}><Baked geos={geos} /></group>;
}
export function MineCarts({ count }: { count: number }) {
  return <>{Array.from({ length: count }, (_, k) => <Cart key={k} path={RAILS[k % RAILS.length]} speed={3.2 + hash01(k, 5)} offset={hash01(k, 6) * 300} seed={k} />)}</>;
}

/* ───────────── Smoke and sparks ───────────── */

export function Smoke({ at, colour = "#d8d4ce", size = 3.2, rise = 9, per = 10 }: { at: V3[]; colour?: string; size?: number; rise?: number; per?: number }) {
  const m = usePeaksMats();
  const count = at.length * per;
  const { geo, seeds } = useMemo(() => {
    const pos = new Float32Array(count * 3), seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) { const c = at[Math.floor(i / per)]; pos.set(c, i * 3); seeds[i] = hash01(i, 7); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo, seeds };
  }, [at, count, per]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const c = at[Math.floor(i / per)], t = (clock.elapsedTime * 0.12 + seeds[i]) % 1;
      p[i * 3] = c[0] + Math.sin(seeds[i] * 40 + t * 3) * t * 1.6 + t * 2.2; p[i * 3 + 1] = c[1] + t * rise; p[i * 3 + 2] = c[2] + Math.cos(seeds[i] * 30) * t * 1.2;
    }
    a.needsUpdate = true;
  });
  return <points geometry={geo} frustumCulled={false}><pointsMaterial map={m.tex.dot} color={colour} size={size} transparent opacity={0.38} depthWrite={false} /></points>;
}
export function Sparks({ at, colour = "#ffb35a", per = 14, height = 5 }: { at: V3[]; colour?: string; per?: number; height?: number }) {
  const m = usePeaksMats();
  const count = at.length * per;
  const { geo, seeds } = useMemo(() => {
    const pos = new Float32Array(count * 3), seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) { pos.set(at[Math.floor(i / per)], i * 3); seeds[i] = hash01(i, 9); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo, seeds };
  }, [at, count, per]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const c = at[Math.floor(i / per)], t = (clock.elapsedTime * (0.4 + seeds[i] * 0.5) + seeds[i]) % 1;
      p[i * 3] = c[0] + Math.sin(seeds[i] * 50) * t * 1.5; p[i * 3 + 1] = c[1] + t * height; p[i * 3 + 2] = c[2] + Math.cos(seeds[i] * 70) * t * 1.5;
    }
    a.needsUpdate = true;
  });
  return <points geometry={geo} frustumCulled={false}><pointsMaterial map={m.tex.dot} color={colour} size={0.34} transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></points>;
}

/* ───────────── The river ───────────── */

export function River() {
  const m = usePeaksMats();
  const geos = useMemo(() => {
    const flat: V3[] = [], fall: V3[] = [];
    for (let i = 0; i < RIVER.length - 1; i++) {
      const [ax, az] = RIVER[i], [bx, bz] = RIVER[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2);
      for (let k = 0; k < n; k++) {
        const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
        if (z < 111) flat.push([x, heightAt(x, z) + 1.25, z]);
        else fall.push([x, heightAt(x, z) + 0.5, z]);
      }
    }
    for (let z = 125; z < 200; z += 2) fall.push([30 - (z - 124) * 0.15, heightAt(30 - (z - 124) * 0.15, z) + 0.5, z]);
    return { flat: ribbon(flat, 6.8, 0), fall: ribbon([flat[flat.length - 1], ...fall], 7, 0) };
  }, []);
  useEffect(() => () => { geos.flat.dispose(); geos.fall.dispose(); }, [geos]);
  return (
    <group>
      <mesh geometry={geos.flat} material={m.water} />
      <mesh geometry={geos.fall} material={m.falls} />
      <Spray at={[31, -6, 118]} count={40} spread={6} size={5} rise={8} />
    </group>
  );
}

/* ───────────── Sunbeams and dust in the halls ───────────── */

export function LightShafts({ at, tilt = 0.32, height = 36, width = 7, opacity = 0.2, colour = "#ffe9b8" }: { at: V3[]; tilt?: number; height?: number; width?: number; opacity?: number; colour?: string }) {
  const m = usePeaksMats();
  const mat = useMemo(() => { const c = m.shaft.clone(); c.opacity = opacity; c.color.set(colour); return c; }, [m, opacity, colour]);
  useEffect(() => () => mat.dispose(), [mat]);
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    at.forEach(([x, y, z]) => [0, Math.PI / 2].forEach((r) => {
      const g = new THREE.PlaneGeometry(width, height).translate(0, -height / 2, 0);
      g.applyMatrix4(M4(x, y, z, r + 0.4, 0, tilt));
      parts.push(g.index ? g.toNonIndexed() : g);
    }));
    const b = new Bake(); parts.forEach((g) => b.add("shaft", g));
    return b.build().shaft;
  }, [at, tilt, height, width]);
  useEffect(() => () => geo?.dispose(), [geo]);
  return geo ? <mesh geometry={geo} material={mat} renderOrder={5} /> : null;
}
export function Dust({ box, count = 300, colour = "#ffe7b0" }: { box: [number, number, number, number, number, number]; count?: number; colour?: string }) {
  const m = usePeaksMats();
  const { geo, base } = useMemo(() => {
    const [x0, x1, y0, y1, z0, z1] = box, base = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) base.set([x0 + hash01(i, 1) * (x1 - x0), y0 + hash01(i, 2) * (y1 - y0), z0 + hash01(i, 3) * (z1 - z0)], i * 3);
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3));
    return { geo, base };
  }, [box, count]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array, t = clock.elapsedTime;
    for (let i = 0; i < count; i++) { p[i * 3] = base[i * 3] + Math.sin(t * 0.2 + i) * 1.2; p[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.15 + i * 1.7) * 1.5; p[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.18 + i * 0.7) * 1.2; }
    a.needsUpdate = true;
  });
  return <points geometry={geo} frustumCulled={false}><pointsMaterial map={m.tex.dot} color={colour} size={0.22} transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></points>;
}

/* ───────────── The Fog of Forgetfulness, district by district ───────────── */

/** Is this spot somewhere you can walk (inside a carve)? */
const inCarve = (x: number, z: number) => withinCarves(x, z, 1);
const FOG_BOX: [number, number, number, number][] = [[-96, 40, -6, 112], [20, 92, -6, 60], [-40, 40, -160, -12], [24, 94, -240, -136], [-96, -14, -240, -140]];
/** Wisps and low haze over each district. A district's Fog thins while you work on it and is gone once
 *  its weeks are done. Two layers per district: big soft banks and smaller drifting wisps. */
/** How thick the Fog's wisps are at full strength: enough to read as the Fog, light enough to see the hall through. */
const WISP_BIG_OPACITY = 0.16, WISP_SMALL_OPACITY = 0.2;

export function FogWisps({ density }: { density: number[] }) {
  const m = usePeaksMats();
  const regions = useMemo(() => FOG_BOX.map(([x0, x1, z0, z1], r) => {
    const big: number[] = [], small: number[] = [];
    for (let k = 0; k < 9000 && big.length < 260 * 3; k++) {
      const x = x0 + hash01(k + r * 9000, 11) * (x1 - x0), z = z0 + hash01(k + r * 9000, 12) * (z1 - z0);
      if (regionAt(x, z) !== r || !inCarve(x, z)) continue;
      const y = heightAt(x, z), h = hash01(k, 13);
      if (k % 2) big.push(x, y + 1.5 + h * h * 10, z); else small.push(x, y + 0.6 + h * 4, z);
    }
    const mk = (a: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); return g; };
    return { big: mk(big), small: mk(small) };
  }), []);
  useEffect(() => () => regions.forEach((r) => { r.big.dispose(); r.small.dispose(); }), [regions]);
  const mats = useRef<(THREE.PointsMaterial | null)[]>([]), groups = useRef<(THREE.Group | null)[]>([]), shown = useRef(density.slice());
  useFrame(({ clock }, delta) => regions.forEach((_, r) => {
    shown.current[r] = THREE.MathUtils.damp(shown.current[r], density[r], 1.6, delta);
    const g = groups.current[r]; if (g) { g.visible = shown.current[r] > 0.02; g.position.x = Math.sin(clock.elapsedTime * 0.08 + r) * 3; g.position.z = Math.cos(clock.elapsedTime * 0.06 + r) * 3; }
    const a = mats.current[r * 2], b = mats.current[r * 2 + 1];
    if (a) a.opacity = shown.current[r] * WISP_BIG_OPACITY; if (b) b.opacity = shown.current[r] * (WISP_SMALL_OPACITY + Math.sin(clock.elapsedTime * 0.7 + r) * 0.04);
  }));
  return <>{regions.map((g, r) => (
    <group key={r} ref={(x) => { groups.current[r] = x; }}>
      <points geometry={g.big} frustumCulled={false}><pointsMaterial ref={(x) => { mats.current[r * 2] = x; }} map={m.tex.dot} size={16} sizeAttenuation color="#8b6cf0" transparent opacity={WISP_BIG_OPACITY} depthWrite={false} /></points>
      <points geometry={g.small} frustumCulled={false}><pointsMaterial ref={(x) => { mats.current[r * 2 + 1] = x; }} map={m.tex.dot} size={5.5} sizeAttenuation color="#c4b5fd" transparent opacity={WISP_SMALL_OPACITY} depthWrite={false} /></points>
    </group>
  ))}</>;
}

/* ───────────── Wayfinding: glowing stones along the route to the next district ───────────── */

function routeSamples(seg: V2[], step: number) {
  const out: { x: number; z: number; ry: number }[] = [];
  for (let i = 0; i < seg.length - 1; i++) {
    const [ax, az] = seg[i], [bx, bz] = seg[i + 1], len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az);
    for (let t = i === 0 ? 1.5 : 0; t < len; t += step) out.push({ x: ax + ((bx - ax) * t) / len, z: az + ((bz - az) * t) / len, ry });
  }
  return out;
}
/** Chevrons of light on the ground from where you are now to the next district, a pulse running ahead. */
export function GlowRoute({ target, colour }: { target: number; colour: string }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  // Each stone's ground height is worked out once, not every frame.
  const stones = useMemo(() => (target < 0 ? [] : routeSamples(ROUTE[target], 2.6).map((s) => ({ ...s, y: walkHeight(s.x, s.z) + 0.14 }))), [target]);
  const geo = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-0.9, -0.3); s.lineTo(0, 0.5); s.lineTo(0.9, -0.3); s.lineTo(0.9, -0.75); s.lineTo(0, 0.05); s.lineTo(-0.9, -0.75); s.closePath();
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(Math.PI);
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false }), [colour]);
  useEffect(() => () => mat.dispose(), [mat]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const im = mesh.current; if (!im) return;
    const head = (clock.elapsedTime * 14) % (stones.length * 2.6 + 30);
    stones.forEach((s, i) => {
      const d = head - i * 2.6, pulse = d > 0 && d < 14 ? 1 - d / 14 : 0;
      dummy.position.set(s.x, s.y, s.z); dummy.rotation.set(0, s.ry, 0); dummy.scale.setScalar(0.8 + pulse * 0.7);
      dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    mat.opacity = 0.75 + Math.sin(clock.elapsedTime * 3) * 0.15;
  });
  if (!stones.length) return null;
  return <instancedMesh key={target} ref={mesh} args={[geo, mat, stones.length]} frustumCulled={false} renderOrder={4} />;
}

/* ───────────── The five lost pattern tiles ───────────── */

/** A lost tile: it spins and sparkles, a faint beam shows where it is, and it pops when you walk into it. */
function LostTile({ i, collected, onCollect, playerRef }: { i: number; collected: boolean; onCollect: () => void; playerRef?: React.RefObject<{ x: number; z: number }> }) {
  const t = LOST_TILES[i], [x, z] = t.at, y = walkHeight(x, z);
  const m = usePeaksMats();
  const group = useRef<THREE.Group>(null), tile = useRef<THREE.Group>(null), burst = useRef<THREE.Points>(null), beam = useRef<THREE.Mesh>(null);
  const pop = useRef(collected ? 1 : 0), sent = useRef(collected);
  const tex = cubeTexture(t.label, t.colour);
  const sparkle = useMemo(() => {
    const n = 26, pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { const a = hash01(k + i * 50, 1) * Math.PI * 2, r = 0.8 + hash01(k + i * 50, 2) * 1.2; pos.set([Math.cos(a) * r, hash01(k + i * 50, 3) * 2.6 - 0.6, Math.sin(a) * r], k * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); return g;
  }, [i]);
  useEffect(() => () => sparkle.dispose(), [sparkle]);
  useFrame(({ clock, camera }, d) => {
    const p = playerRef?.current;
    if (!collected && !sent.current && p && Math.hypot(p.x - x, p.z - z) < 2.2) { sent.current = true; onCollect(); }
    if (!collected) { sent.current = false; pop.current = 0; } else pop.current = Math.min(1, pop.current + d * 1.8);
    const k = pop.current;
    if (tile.current) {
      tile.current.rotation.y = clock.elapsedTime * 1.6 + k * 12;
      tile.current.position.y = 1.5 + Math.sin(clock.elapsedTime * 2 + i) * 0.25 + k * 3;
      tile.current.scale.setScalar(Math.max(0.001, collected ? (1 + k * 1.2) * (1 - k) : 1));
    }
    if (burst.current) { burst.current.scale.setScalar(1 + (collected ? k * 4 : Math.sin(clock.elapsedTime * 3) * 0.08)); (burst.current.material as THREE.PointsMaterial).opacity = collected ? 1 - k : 0.65 + Math.sin(clock.elapsedTime * 5 + i) * 0.3; burst.current.rotation.y = -clock.elapsedTime * 0.6; }
    if (beam.current) beam.current.visible = !collected;
    if (group.current) group.current.visible = k < 1 && camera.position.distanceToSquared(group.current.position) < FAR_DETAIL ** 2;
  });
  return (
    <group ref={group} position={[x, y, z]}>
      <group ref={tile} onClick={(e) => { e.stopPropagation(); if (!collected) onCollect(); }}>
        <mesh><boxGeometry args={[1.2, 1.2, 0.22]} /><meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={1.4} toneMapped={false} /></mesh>
        <mesh rotation={[0, 0, Math.PI / 4]}><torusGeometry args={[0.95, 0.06, 4, 4]} /><meshBasicMaterial color={t.colour} toneMapped={false} /></mesh>
      </group>
      <points ref={burst} geometry={sparkle} position={[0, 1.5, 0]}><pointsMaterial map={m.tex.dot} color={t.colour} size={0.45} transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></points>
      <mesh ref={beam} position={[0, 9, 0]}><cylinderGeometry args={[0.12, 0.4, 18, 8, 1, true]} /><meshBasicMaterial color={t.colour} transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>
    </group>
  );
}
export function LostTiles({ found, onFind, playerRef }: { found: boolean[]; onFind: (i: number) => void; playerRef?: React.RefObject<{ x: number; z: number }> }) {
  return <>{LOST_TILES.map((_, i) => <LostTile key={i} i={i} collected={found[i]} onCollect={() => onFind(i)} playerRef={playerRef} />)}</>;
}

/* ───────────── Fireflies (night levels) ───────────── */

export function Fireflies({ count = 260, colour = "#b6ffd9" }: { count?: number; colour?: string }) {
  const m = usePeaksMats();
  const { geo, base } = useMemo(() => {
    const pos: number[] = [];
    for (let k = 0; k < count * 20 && pos.length < count * 3; k++) {
      const x = (hash01(k, 201) - 0.5) * 180, z = 110 - hash01(k, 202) * 350;
      if (!inCarve(x, z)) continue;
      pos.push(x, heightAt(x, z) + 1 + hash01(k, 203) * 5, z);
    }
    const base = new Float32Array(pos), geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3));
    return { geo, base };
  }, [count]);
  const mat = useRef<THREE.PointsMaterial>(null);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ clock }) => {
    const a = geo.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array, t = clock.elapsedTime, n = base.length / 3;
    for (let i = 0; i < n; i++) { p[i * 3] = base[i * 3] + Math.sin(t * 0.4 + i) * 1.6; p[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.7 + i * 2.1) * 0.8; p[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.33 + i * 1.3) * 1.6; }
    a.needsUpdate = true;
    if (mat.current) mat.current.opacity = 0.7 + Math.sin(t * 3) * 0.15;
  });
  return <points geometry={geo} frustumCulled={false}><pointsMaterial ref={mat} map={m.tex.dot} color={colour} size={0.4} transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></points>;
}
