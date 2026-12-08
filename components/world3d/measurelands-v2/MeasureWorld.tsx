"use client";
// The whole Measurelands town for a level, with its life (water, carts,
// townsfolk, birds, smoke), the Fog of Forgetfulness, district landmarks, the trail and the finale.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import StrongholdSeal from "@/components/world3d/StrongholdSeal";
import { WorldSignHtml } from "@/components/world3d/WorldSignHtml";
import { ProceduralStudentAvatar } from "@/components/world3d/SharedWorldPlayer";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import { TapAvatar } from "@/components/world3d/nexus-v2/NexusWorlds";
import { DEFAULT_OUTFIT, type AvatarOutfit } from "@/components/avatar/StudentAvatar";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import { personInView } from "@/lib/world3d/camera-clearance";
import {
  Armillary, Birds, ChimneySmoke, MEASURE_LEVELS, StaticMerge, FogPuffs, Globe, Hourglass, ML, MeasureLights, MeasureSky, Motes, THEMES, WaterSurface,
  ashlarTexture, clayTexture, cobbleTexture, flagstoneTexture, grassTexture, hedgeTexture, rulerTexture, runeRingTexture, slateTexture, stripeTexture, useWindMaterial, wallTextures, woodTexture, worldUV,
  type MeasureLevel, type Theme, type V3,
} from "./MeasureKit";
import { Boats, Butterflies, FountainJets, HeightChart, JumpStrip, milestoneAtlas, shopSignAtlas } from "./MeasureLife";
import { Beacon, DistrictBadges, GateBanner, GoldAura, MapBoard, TapePath, WorldFog, routeTo, type Goal } from "./MeasureWayfinding";
import { AreaGarden, DistrictGate, MeasureGuardian, Floaters, GrandClockTower, GreatBalance, JugFountain, LostTool, MeasureTrailStone, RulerBridge, TickTockTower } from "./MeasureLandmarks";
import {
  DISTRICTS, FINALE_AT, HALF, LEVEL_SPECS, LOST_TOOLS, P, RIVER_HALF, RIVER_Z, SLAB, TRAIL, TRAIL_TOOLS, WEEKS,
  districtGate, landmarkAt, terrainHeight, townProgressKey, type Built, type Spec, type StoneLook, type TownProgress,
} from "./MeasureTown";

const LAMP = new THREE.Color(ML.lamp);

/* ───────────── Materials for the baked town ───────────── */

function useTownMaterials(theme: Theme) {
  const mats = useMemo(() => {
    const walls = wallTextures(false), stone = wallTextures(true), dot = softDotTexture();
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
    const tints = ["#fff6e6", "#f8e4b4", "#f4d2c4", "#dfe9c8", "#d8e0ee"];
    const nightBoost = theme.night ? 0.55 : 1;
    const ruler = rulerTexture(0);
    const road = canvasTexture(64, 1024, (g, w, h) => {
      g.fillStyle = "#e9b949"; g.fillRect(0, 0, w, h); g.fillStyle = "#3a2410"; g.strokeStyle = "#3a2410"; g.lineWidth = 3; g.font = "900 20px ui-rounded, sans-serif"; g.textAlign = "center";
      for (let k = 0; k <= 24; k++) { const y = h - (k / 24) * h; g.beginPath(); g.moveTo(0, y); g.lineTo(k % 5 === 0 ? 40 : 22, y); g.stroke(); if (k % 5 === 0 && k > 0 && k < 24) { g.save(); g.translate(48, y); g.rotate(-Math.PI / 2); g.fillText(`${k} m`, 0, 6); g.restore(); } }
    });
    const m: Record<string, THREE.Material> = {
      wallS: std({ map: stone.base, emissiveMap: stone.glow, emissive: new THREE.Color("#ffffff"), emissiveIntensity: theme.glow, color: theme.night ? "#b8b4c8" : theme.walls ?? "#ffffff" }),
      flag: std({ map: flagstoneTexture(), color: theme.night ? "#8f96b0" : "#ffffff" }),
      cobble: std({ map: cobbleTexture(), color: theme.night ? "#8a90a8" : "#ffffff", roughness: 0.75 }),
      kerb: std({ map: ashlarTexture(), color: theme.night ? "#b4b6c8" : "#fbf3e2" }),
      stone: std({ map: ashlarTexture(), color: theme.night ? "#9fa2b8" : "#e6dcc6" }),
      brick: std({ map: ashlarTexture(), color: "#c98a6a" }),
      slate: std({ map: slateTexture(), roughness: 0.6, color: theme.night ? "#9aa6c8" : theme.roof ?? "#ffffff" }),
      clay: std({ map: clayTexture(), roughness: 0.7 }),
      wood: std({ map: woodTexture() }),
      darkWood: std({ map: woodTexture(), color: "#6a4a32" }),
      door: std({ map: woodTexture(), color: "#8a4a34" }),
      paint: std({ color: "#f6f1e6" }),
      iron: std({ color: ML.iron, metalness: 0.6, roughness: 0.45 }),
      brass: std({ color: ML.brass, metalness: 0.85, roughness: 0.3 }),
      copper: std({ color: "#5fae9c", metalness: 0.5, roughness: 0.45 }),
      glow: new THREE.MeshBasicMaterial({ color: LAMP.clone().multiplyScalar(theme.night ? 2.2 : 1.4), toneMapped: false }),
      pool: new THREE.MeshBasicMaterial({ map: dot, color: LAMP, transparent: true, opacity: theme.night ? 0.55 : theme.glow > 1 ? 0.35 : 0.08, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
      leaf: std({ color: "#5c9a3c", flatShading: true }),
      leafB: std({ color: "#7cb348", flatShading: true }),
      leafAutumn: std({ color: "#e07a2e", flatShading: true }),
      leafGold: std({ color: "#eab53c", flatShading: true }),
      trunk: std({ color: "#6b4a2e" }),
      pine: std({ color: "#2f6038", flatShading: true }),
      bush: std({ color: "#4a8a36", flatShading: true }),
      soil: std({ color: "#5a3e2a" }),
      hedge: std({ map: hedgeTexture() }),
      grass: std({ map: grassTexture(), color: theme.grass }),
      dirt: std({ map: flagstoneTexture(), color: "#c9a576" }),
      flowerR: std({ color: "#e8453c", emissive: "#e8453c", emissiveIntensity: 0.15 * nightBoost }),
      flowerP: std({ color: "#f07aa8", emissive: "#f07aa8", emissiveIntensity: 0.15 }),
      flowerY: std({ color: "#f5c842", emissive: "#f5c842", emissiveIntensity: 0.15 }),
      flowerV: std({ color: "#9b6ad6", emissive: "#9b6ad6", emissiveIntensity: 0.15 }),
      flowerW: std({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 0.1 }),
      fruitR: std({ color: "#d93a2b", roughness: 0.5 }),
      fruitO: std({ color: "#f08a24", roughness: 0.5 }),
      fruitG: std({ color: "#7ab83a", roughness: 0.5 }),
      awningR: std({ map: stripeTexture("#c0392b", "#f6ead2"), side: THREE.DoubleSide }),
      awningB: std({ map: stripeTexture("#2f6fa8", "#f6ead2"), side: THREE.DoubleSide }),
      awningG: std({ map: stripeTexture("#3f8a4a", "#f6ead2"), side: THREE.DoubleSide }),
      awningY: std({ map: stripeTexture("#d8962a", "#fff1d6"), side: THREE.DoubleSide }),
      ruler: std({ map: ruler, roughness: 0.6 }),
      milestones: std({ map: milestoneAtlas(), roughness: 0.8 }),
      signs: std({ map: shopSignAtlas(), roughness: 0.7, emissive: "#ffffff", emissiveMap: shopSignAtlas(), emissiveIntensity: theme.night ? 0.35 : 0.05 }),
      rulerRoad: std({ map: road, roughness: 0.6, emissive: "#e9b949", emissiveIntensity: theme.night ? 0.35 : 0.05 }),
    };
    tints.forEach((c, k) => { m[`wall${k}`] = std({ map: walls.base, emissiveMap: walls.glow, emissive: new THREE.Color("#ffffff"), emissiveIntensity: theme.glow, color: new THREE.Color(c).multiply(new THREE.Color(theme.walls ?? "#ffffff")).multiplyScalar(theme.night ? 0.72 : 1) }); });
    return { m, owned: [dot, ruler, road] };
  }, [theme]);
  useEffect(() => () => { Object.values(mats.m).forEach((x) => x.dispose()); mats.owned.forEach((t) => t.dispose()); }, [mats]);
  return mats.m;
}

function BakedTown({ built, theme }: { built: Built; theme: Theme }) {
  const m = useTownMaterials(theme);
  const wind = useWindMaterial();
  useEffect(() => () => { built.geos.forEach((g) => g.dispose()); built.cloth.dispose(); }, [built]);
  return (
    <group>
      {[...built.geos.entries()].map(([k, g]) => (m[k] ? <mesh key={k} geometry={g} material={m[k]} /> : null))}
      <mesh geometry={built.cloth} material={wind} />
    </group>
  );
}

/* ───────────── Land, river, mountains ───────────── */

function Terrain({ s, theme }: { s: Spec; theme: Theme }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1800, 1800, 180, 180).rotateX(-Math.PI / 2).translate(0, 0, -60).toNonIndexed();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, terrainHeight(p.getX(i), p.getZ(i), s) - 0.08);
    g.computeVertexNormals();
    return worldUV(g, 10);
  }, [s]);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: grassTexture(), color: theme.grass, roughness: 0.95 }), [theme]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  return <mesh geometry={geo} material={mat} />;
}

function River({ theme }: { theme: Theme }) {
  const geo = useMemo(() => worldUV(new THREE.BoxGeometry(1800, 0.02, RIVER_HALF * 2 + 6).translate(0, -0.85, RIVER_Z).toNonIndexed(), 14), []);
  useEffect(() => () => geo.dispose(), [geo]);
  return <WaterSurface geometry={geo} colour={theme.water} night={theme.night} speed={0.04} />;
}

function Mountains({ theme }: { theme: Theme }) {
  const built = useMemo(() => {
    const rock: THREE.BufferGeometry[] = [], snow: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 46; k++) {
      const a = (k / 46) * Math.PI * 2 + hash01(k, 131) * 0.1, r = 1000 + hash01(k, 132) * 200, h = 70 + Math.pow(hash01(k, 133), 1.5) * 140, w = 150 + hash01(k, 134) * 140;
      const x = Math.sin(a) * r, z = -Math.cos(a) * r - 60;
      rock.push(new THREE.ConeGeometry(w, h, 7).translate(x, h / 2 - 20, z));
      snow.push(new THREE.ConeGeometry(w * 0.3, h * 0.3, 7).translate(x, h * 0.85 - 20, z));
    }
    const merged = { rock: mergeAll(rock), snow: mergeAll(snow) };
    return merged;
  }, []);
  useEffect(() => () => { built.rock?.dispose(); built.snow?.dispose(); }, [built]);
  const far = new THREE.Color(theme.horizon).lerp(new THREE.Color(theme.night ? "#1a2648" : "#8a97c0"), 0.5);
  const snow = new THREE.Color(theme.night ? "#8fa4d0" : "#f6f2f4").lerp(new THREE.Color(theme.horizon), 0.35);
  return (
    <group>
      {built.rock ? <mesh geometry={built.rock}><meshLambertMaterial color={far} fog={false} flatShading /></mesh> : null}
      {built.snow ? <mesh geometry={built.snow}><meshLambertMaterial color={snow} fog={false} flatShading /></mesh> : null}
    </group>
  );
}
function mergeAll(list: THREE.BufferGeometry[]) {
  const nonIdx = list.map((g) => { const n = g.toNonIndexed(); g.dispose(); return n; });
  const geo = new THREE.BufferGeometry();
  const total = nonIdx.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nrm = new Float32Array(total * 3);
  let o = 0;
  nonIdx.forEach((g) => { pos.set(g.attributes.position.array as Float32Array, o * 3); nrm.set(g.attributes.normal.array as Float32Array, o * 3); o += g.attributes.position.count; g.dispose(); });
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  return geo;
}

/* ───────────── The mill's waterwheel and the hill windmill ───────────── */

function Waterwheel({ at }: { at: V3 }) {
  const ref = useRef<THREE.Group>(null);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTexture(), color: "#8a6040", roughness: 0.9 }), []);
  useEffect(() => () => wood.dispose(), [wood]);
  useFrame((_, d) => { if (ref.current) ref.current.rotation.x -= d * 0.5; });
  return (
    <group position={at}>
      <group ref={ref}>
        {[-0.7, 0.7].map((x) => <mesh key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={wood}><torusGeometry args={[3.4, 0.16, 6, 28]} /></mesh>)}
        {Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * Math.PI * 2; return (
          <group key={k} rotation={[a, 0, 0]}>
            <mesh position={[0, 3.4, 0]} material={wood}><boxGeometry args={[1.8, 0.9, 0.12]} /></mesh>
            <mesh position={[0, 1.7, 0]} material={wood}><boxGeometry args={[0.12, 3.4, 0.12]} /></mesh>
          </group>
        ); })}
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.3, 0.3, 2.2, 10]} /><meshStandardMaterial color={ML.iron} metalness={0.6} roughness={0.4} /></mesh>
      </group>
    </group>
  );
}

function Windmill({ at }: { at: V3 }) {
  const sails = useRef<THREE.Group>(null);
  const stone = useMemo(() => { const t = ashlarTexture().clone(); t.repeat.set(2, 3); t.needsUpdate = true; return t; }, []);
  const sail = useMemo(() => canvasTexture(64, 256, (g, w, h) => { g.fillStyle = "#f4ead6"; g.fillRect(0, 0, w, h); g.strokeStyle = "#6b4428"; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); for (let y = 32; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }), []);
  useEffect(() => () => { stone.dispose(); sail.dispose(); }, [stone, sail]);
  useFrame((_, d) => { if (sails.current) sails.current.rotation.z += d * 0.6; });
  return (
    <group position={at} rotation={[0, 0.5, 0]}>
      <mesh position={[0, 7, 0]}><cylinderGeometry args={[2.4, 3.6, 14, 12]} /><meshStandardMaterial map={stone} color="#f3e9d4" /></mesh>
      <mesh position={[0, 15.4, 0]}><coneGeometry args={[3, 3.6, 12]} /><meshStandardMaterial map={clayTexture()} /></mesh>
      <mesh position={[0, 3, 3.5]}><boxGeometry args={[1.4, 2.4, 0.3]} /><meshStandardMaterial color="#6b3a24" /></mesh>
      <group ref={sails} position={[0, 13.5, 3]}>
        {[0, 1, 2, 3].map((k) => <group key={k} rotation={[0, 0, (k * Math.PI) / 2]}><mesh position={[0, 5, 0]}><boxGeometry args={[0.3, 10, 0.2]} /><meshStandardMaterial color="#6b4428" /></mesh><mesh position={[1.1, 5.6, 0]}><planeGeometry args={[1.8, 8]} /><meshStandardMaterial map={sail} side={THREE.DoubleSide} /></mesh></group>)}
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.5, 0.5, 1, 10]} /><meshStandardMaterial color={ML.brass} metalness={0.8} roughness={0.3} /></mesh>
      </group>
    </group>
  );
}

function MillHouse({ x, theme }: { x: number; theme: Theme }) {
  const z = RIVER_Z - RIVER_HALF - 7;
  const walls = wallTextures(false);
  const roof = useMemo(() => { const t = slateTexture().clone(); t.repeat.set(3, 2); t.needsUpdate = true; return t; }, []);
  const wall = useMemo(() => { const b = walls.base.clone(), g = walls.glow.clone(); [b, g].forEach((t) => { t.repeat.set(0.75, 0.5); t.needsUpdate = true; }); return { b, g }; }, [walls]);
  useEffect(() => () => { roof.dispose(); wall.b.dispose(); wall.g.dispose(); }, [roof, wall]);
  return (
    <group>
      <group position={[x, 0, z]}>
        <mesh position={[0, 3.6, 0]}><boxGeometry args={[10, 7.2, 8]} /><meshStandardMaterial map={wall.b} emissiveMap={wall.g} emissive="#ffffff" emissiveIntensity={theme.glow} /></mesh>
        <mesh position={[0, 9.4, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[5.4, 5.4, 10.8, 3, 1, false]} /><meshStandardMaterial map={roof} /></mesh>
      </group>
      <Waterwheel at={[x + 1, 0.6, RIVER_Z - RIVER_HALF + 1.6]} />
    </group>
  );
}

/* ───────────── Clockwork carts on the streets ───────────── */

/** Shared, merged cart parts: a wooden frame (with crates or a seat), a brass trim and a spoked wheel. */
const CART_PARTS = (() => {
  let made: { wood: THREE.BufferGeometry; crates: THREE.BufferGeometry; brass: THREE.BufferGeometry; wheel: THREE.BufferGeometry } | null = null;
  return () => {
    if (made) return made;
    const merge = (list: THREE.BufferGeometry[]) => { const g = mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)), false)!; list.forEach((x) => x.dispose()); return g; };
    made = {
      wood: merge([new THREE.BoxGeometry(1.7, 0.22, 3).translate(0, 0.75, 0), new THREE.BoxGeometry(1.5, 0.15, 0.7).translate(0, 1.15, 1.05)]),
      crates: merge([[-0.4, 0], [0.4, 0.3], [0, -0.9]].map(([x, z]) => new THREE.BoxGeometry(0.6, 0.6, 0.6).translate(x, 1.95, z - 0.4))),
      brass: merge([new THREE.BoxGeometry(1.7, 0.08, 2.1).translate(0, 1.66, -0.4), new THREE.CylinderGeometry(0.08, 0.08, 0.5, 6).rotateX(Math.PI / 2).translate(0, 1.4, -1.65)]),
      // Both wheels of an axle are one mesh, so an axle turns as one (fewer draw calls).
      wheel: merge([-0.95, 0.95].flatMap((x) => [new THREE.TorusGeometry(0.45, 0.07, 6, 16).rotateY(Math.PI / 2).translate(x, 0, 0), ...[0, 1, 2].map((k) => new THREE.BoxGeometry(0.06, 0.88, 0.06).rotateX((k * Math.PI) / 3).translate(x, 0, 0))])),
    };
    return made;
  };
})();

function Cart({ n }: { n: number }) {
  const wheels = useRef<(THREE.Mesh | null)[]>([]), wind = useRef<THREE.Group>(null);
  const body = ["#a8462e", "#2f6fa8", "#3f8a4a", "#c9973f", "#7c4aa8"][n % 5];
  const parts = CART_PARTS();
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ map: woodTexture(), color: "#a57a52", roughness: 0.85 }), []);
  useEffect(() => () => wood.dispose(), [wood]);
  useFrame((_, d) => { wheels.current.forEach((w) => { if (w) w.rotation.x += d * 4; }); if (wind.current) wind.current.rotation.z += d * 2; });
  return (
    <StaticMerge mergeKey="cart">
      <mesh geometry={parts.wood} material={wood} />
      <mesh position={[0, 1.25, -0.4]}><boxGeometry args={[1.6, 0.8, 2]} /><meshStandardMaterial color={body} roughness={0.6} /></mesh>
      <mesh geometry={parts.brass}><meshStandardMaterial color={ML.brass} metalness={0.8} roughness={0.3} /></mesh>
      {n % 2 ? <mesh position={[0, 2, -0.4]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.85, 0.85, 2.1, 14, 1, true, 0, Math.PI]} /><meshStandardMaterial map={stripeTexture(n % 4 ? "#c0392b" : "#2f6fa8", "#f6ead2")} side={THREE.DoubleSide} /></mesh>
        : <mesh geometry={parts.crates} material={wood} />}
      <mesh position={[0, 1.5, 1.4]}><boxGeometry args={[0.3, 0.35, 0.3]} /><meshBasicMaterial color={LAMP} toneMapped={false} /></mesh>
      {/* The wind-up key turning on the back. */}
      <group ref={wind} position={[0, 1.4, -1.9]}><mesh><torusGeometry args={[0.3, 0.07, 6, 16]} /><meshStandardMaterial color={ML.brass} metalness={0.85} roughness={0.25} /></mesh></group>
      {[0.9, -0.95].map((z, k) => (
        <mesh key={k} ref={(m) => { wheels.current[k] = m; }} geometry={parts.wheel} position={[0, 0.5, z]}><meshStandardMaterial color="#4a2e1a" /></mesh>
      ))}
    </StaticMerge>
  );
}

function Carts({ s }: { s: Spec }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const [i0, i1, j0, j1] = s.grid;
  const carts = useMemo(() => Array.from({ length: s.carts }, (_, n) => {
    const alongX = n % 2 === 0;
    let line = alongX ? j0 - 1 + Math.floor(hash01(n, 141) * (j1 - j0 + 2)) : i0 - 1 + Math.floor(hash01(n, 142) * (i1 - i0 + 2));
    if (alongX && line === 0) line = -1;
    return { alongX, road: (line + 0.5) * P, dir: hash01(n, 143) > 0.5 ? 1 : -1, speed: 3.5 + hash01(n, 144) * 2.5, offset: hash01(n, 145) * 1000 };
  }), [s.carts, i0, i1, j0, j1]);
  useFrame(({ clock, camera }) => carts.forEach((c, n) => {
    const g = refs.current[n]; if (!g) return;
    g.visible = g.position.distanceTo(camera.position) < 70;
    const a = c.alongX ? (i0 - 0.5) * P : (j0 - 0.5) * P, b = c.alongX ? (i1 + 0.5) * P : (j1 + 0.5) * P, len = b - a;
    const t = (((clock.elapsedTime * c.speed + c.offset) % len) + len) % len, pos = c.dir > 0 ? a + t : b - t;
    const bridge = !c.alongX && Math.abs(pos - RIVER_Z) < RIVER_HALF + 1 ? SLAB : 0;
    if (c.alongX) { g.position.set(pos, 0, c.road - c.dir * 2); g.rotation.y = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
    else { g.position.set(c.road + c.dir * 2, bridge, pos); g.rotation.y = c.dir > 0 ? 0 : Math.PI; }
  }));
  return <>{carts.map((_, n) => <group key={n} ref={(g) => { refs.current[n] = g; }}><Cart n={n} /></group>)}</>;
}

/* ───────────── Townsfolk (the existing explorer in many outfits) ───────────── */

const SKINS: [string, string][] = [["#f1c8a6", "#d6a07a"], ["#c68642", "#9c6430"], ["#8d5524", "#6b3e18"], ["#e0ac69", "#b98747"], ["#ffdbac", "#e8b98a"], ["#5c3a1e", "#3f2713"]];
const HAIRS: [string, string][] = [["#4a2e1c", "#2e1a0e"], ["#111827", "#000000"], ["#d4a017", "#a67c0e"], ["#7c2d12", "#5a1f0c"], ["#9ca3af", "#6b7280"]];
const TOPS = ["jacket", "dress", "jumper", "polo", "hoodie", "tshirt"] as const;
const BOTTOMS = ["jeans", "skirt", "trackpants", "shorts", "joggers", "leggings"] as const;
const HAIR_STYLES = ["short", "tuft", "swept"] as const;
const CLOTH = ["#7c3aed", "#b45309", "#0f766e", "#be123c", "#1d4ed8", "#a16207", "#4d7c0f", "#9d174d"];

/** A townsperson's look, from their number (also Tilly, the villager in the realm quests). */
export function townsfolkOutfit(n: number, level: MeasureLevel): Required<AvatarOutfit> {
  const [skin, skinShade] = SKINS[n % SKINS.length], [hair, hairShade] = HAIRS[(n * 3) % HAIRS.length];
  const scholar = level === "Year 4" || level === "Year 5" || level === "Year 6";
  const hat = scholar && n % 4 === 0 ? "wizard" : n % 5 === 0 ? "explorer" : n % 7 === 0 ? "cap" : "none";
  return {
    ...DEFAULT_OUTFIT, skin, skinShade, hair, hairShade, hairStyle: HAIR_STYLES[n % 3], top: TOPS[n % TOPS.length], bottom: BOTTOMS[(n * 2) % BOTTOMS.length],
    shirt: CLOTH[n % CLOTH.length], shirtTrim: "#f6e7c1", pants: ["#3a2414", "#1e3a8a", "#374151", "#78350f"][n % 4], shoes: "#3a2414",
    hat, hatColor: CLOTH[(n + 3) % CLOTH.length], glasses: n % 6 === 1 ? "round" : "none", cape: scholar && n % 3 === 0 ? "royal" : "none", capeColor: CLOTH[(n + 5) % CLOTH.length],
    backpack: n % 4 === 2 ? "explorer" : "none", backpackColor: "#b45309",
  };
}

type Walker = { n: number; kind: "loop"; block: [number, number]; speed: number; offset: number } | { n: number; kind: "line"; x: number; z0: number; z1: number; speed: number; offset: number } | { n: number; kind: "idle"; at: V3; ry: number };

/** Measurement facts the townsfolk say (on their own now and then, or when tapped). */
const FACTS = [
  "This square is 24 metres wide!", "The fountain jug holds 1000 mL. That's 1 litre!", "A lamp post is about 4 metres tall.",
  "It's 120 metres to the Grand Clock!", "My shopping weighs 2 kilograms.", "A bench is 2 metres long. Two of us fit!",
  "The clock ticks 60 times a minute.", "A ruler is 30 centimetres long.", "I walk 1 metre in about one second.",
];

function Townsperson({ w, level, fact, slot, index, crowd }: { w: Walker; level: MeasureLevel; fact?: string; slot?: number; index: number; crowd: Crowd }) {
  const group = useRef<THREE.Group>(null), bubble = useRef<HTMLDivElement>(null), tapped = useRef(-100);
  const moving = useRef(w.kind !== "idle");
  const look = useMemo(() => townsfolkOutfit(w.n, level), [w.n, level]);
  const here = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock, camera }) => {
    const now = clock.elapsedTime;
    if (group.current) {
      const dist = group.current.getWorldPosition(here).distanceTo(camera.position);
      // Each townsperson is dozens of meshes, so only the few nearest you are drawn (keeps iPads smooth).
      crowd.register(index, group.current);
      group.current.visible = crowd.shown.has(index);
      const near = dist < 36 && group.current.visible;
      if (bubble.current) bubble.current.style.opacity = near && (now - tapped.current < 4 || (slot != null && Math.floor(now / 4.5) % 6 === slot)) ? "1" : "0";
    }
    const g = group.current; if (!g || w.kind === "idle") return;
    const px = g.position.x, pz = g.position.z;
    if (w.kind === "line") {
      const len = Math.abs(w.z1 - w.z0), s = ((clock.elapsedTime * w.speed + w.offset) % (len * 2) + len * 2) % (len * 2), back = s > len;
      g.position.set(w.x + (back ? 1.2 : -1.2), SLAB + 0.73, Math.min(w.z0, w.z1) + (back ? len * 2 - s : s));
    } else {
      const R = HALF - 0.9, L = R * 8, s = (((clock.elapsedTime * w.speed + w.offset) % L) + L) % L, side = Math.floor(s / (2 * R)), t = (s % (2 * R)) - R;
      const [cx, cz] = [w.block[0] * P, w.block[1] * P];
      const pts: [number, number][] = [[cx + t, cz - R], [cx + R, cz + t], [cx - t, cz + R], [cx - R, cz - t]];
      const [x, z] = pts[side];
      g.position.set(x, SLAB + 0.73, z);
    }
    // Always face the way they are actually walking (the avatar looks along +z at no rotation).
    const dx = g.position.x - px, dz = g.position.z - pz;
    if (dx * dx + dz * dz > 1e-6 && dx * dx + dz * dz < 4) {
      const want = Math.atan2(dx, dz);
      let diff = want - g.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      g.rotation.y += diff * Math.min(1, 12 * (1 / 60));
    }
  });
  const init: V3 = w.kind === "idle" ? [w.at[0], SLAB + 0.73, w.at[2]] : [0, -50, 0];
  return (
    <group ref={group} position={init} rotation={[0, w.kind === "idle" ? w.ry : 0, 0]}
      onClick={fact ? (e) => { e.stopPropagation(); tapped.current = lastClock.t; } : undefined}>
      <StaticMerge mergeKey="explorer"><group scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}><ProceduralStudentAvatar avatar={look} movingRef={moving} /></group></StaticMerge>
      {fact ? (
        <WorldSignHtml center position={[0, 2.3, 0]} distanceFactor={10}>
          <div ref={bubble} style={{ opacity: 0, transition: "opacity 300ms", background: "#fff8e6", color: "#3a2410", border: "3px solid #e8b54a", borderRadius: 16, padding: "6px 12px", fontFamily: "ui-rounded, system-ui, sans-serif", fontWeight: 900, fontSize: 15, whiteSpace: "nowrap", boxShadow: "0 4px 12px rgba(0,0,0,0.3)", pointerEvents: "none" }}>💬 {fact}</div>
        </WorldSignHtml>
      ) : null}
    </group>
  );
}

function Townsfolk({ s, built, level, trail }: { s: Spec; built: Built; level: MeasureLevel; trail: boolean }) {
  const people = useMemo(() => {
    const out: Walker[] = [];
    const loops = Math.max(0, s.citizens - 12);
    for (let n = 0; n < loops; n++) out.push({ n, kind: "loop", block: built.walkBlocks[Math.floor(hash01(n, 151) * built.walkBlocks.length)], speed: 1.1 + hash01(n, 152) * 0.6, offset: hash01(n, 153) * 300 });
    [-1, 1].forEach((side, k) => out.push({ n: 60 + k, kind: "line", x: side * 2.6, z0: -100, z1: -14, speed: 1.2 + k * 0.2, offset: k * 40 }));
    if (!trail) out.push({ n: 62, kind: "line", x: 0, z0: 30, z1: -6, speed: 1.3, offset: 10 });
    // Chatting around the fountain, on the bridge, on the green and outside the stalls.
    const ring = [0.4, 1.9, 3.6, 5.1].map((a) => ({ at: [Math.sin(a) * 7.2, 0, Math.cos(a) * 7.2] as V3, ry: a + Math.PI }));
    ring.forEach((r, k) => out.push({ n: 70 + k, kind: "idle", at: r.at, ry: r.ry }));
    out.push({ n: 80, kind: "idle", at: [-3, 0, RIVER_Z - 1], ry: -Math.PI / 2 }, { n: 81, kind: "idle", at: [-3, 0, RIVER_Z + 1.2], ry: -Math.PI / 2 - 0.4 });
    out.push({ n: 82, kind: "idle", at: [-7.6, 0, -3], ry: -Math.PI / 2 }, { n: 83, kind: "idle", at: [7.6, 0, 3], ry: Math.PI / 2 });
    out.push({ n: 84, kind: "idle", at: [6, 0, P - 3], ry: Math.PI / 2 + 0.3 }, { n: 85, kind: "idle", at: [7.4, 0, P - 3.4], ry: -Math.PI / 2 - 0.2 });
    return out;
  }, [s, built, trail]);
  const crowd = useMemo<Crowd>(() => { const groups: (THREE.Group | null)[] = []; return { groups, shown: new Set(), register: (k, g) => { groups[k] = g; } }; }, []);
  const ahead = useMemo(() => new THREE.Vector3(), []);
  // Before the townsfolk update: pick the nearest few to where you are (a little ahead of the camera),
  // leaving out anyone right up against the camera (who would seem to be walked through) or in front of the explorer.
  useFrame(({ clock, camera }) => {
    lastClock.t = clock.elapsedTime;
    camera.getWorldDirection(ahead); ahead.y = 0; ahead.normalize().multiplyScalar(8).add(camera.position);
    const near = crowd.groups.map((g, k) => ({ k, d: g && personInView(camera.position, g.position) ? Math.hypot(g.position.x - ahead.x, g.position.z - ahead.z) : Infinity })).filter((x) => x.d < CROWD_RANGE).sort((a, b) => a.d - b.d).slice(0, CROWD_MAX);
    crowd.shown.clear(); near.forEach((x) => crowd.shown.add(x.k));
  }, -1);
  let slot = 0;
  return <>{people.map((w, k) => { const talk = w.kind === "idle" || k % 4 === 0; const mine = talk && w.kind === "idle" && slot < 6 ? slot++ : undefined; return <Townsperson key={w.n} w={w} level={level} fact={talk ? FACTS[k % FACTS.length] : undefined} slot={mine} index={k} crowd={crowd} />; })}</>;
}

const lastClock = { t: 0 };
/** At most this many townsfolk are drawn at once, all within this many metres of you. */
const CROWD_MAX = 2, CROWD_RANGE = 25;
type Crowd = { groups: (THREE.Group | null)[]; shown: Set<number>; register: (k: number, g: THREE.Group) => void };

/* ───────────── The Fog of Forgetfulness ───────────── */

/** A ring of Fog hanging around the edge of the town until the realm is restored. */
function EdgeFog({ s, cleared, night }: { s: Spec; cleared: number; night: boolean }) {
  const dot = useMemo(() => softDotTexture(), []);
  const geo = useMemo(() => {
    const [i0, i1, j0, j1] = s.grid, cx = ((i0 + i1) / 2) * P, cz = ((j0 + j1) / 2) * P, rx = ((i1 - i0) / 2 + 1.2) * P, rz = ((j1 - j0) / 2 + 1.2) * P;
    const n = 900, pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { const a = hash01(k, 161) * Math.PI * 2, r = 1 + hash01(k, 162) * 0.7; pos[k * 3] = cx + Math.sin(a) * rx * r; pos[k * 3 + 1] = 2 + Math.pow(hash01(k, 163), 1.8) * 26; pos[k * 3 + 2] = cz - Math.cos(a) * rz * r; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); return g;
  }, [s]);
  const mat = useRef<THREE.PointsMaterial>(null), pts = useRef<THREE.Points>(null);
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  useFrame(({ clock }, d) => {
    if (mat.current) mat.current.opacity = THREE.MathUtils.damp(mat.current.opacity, (1 - cleared) * 0.34, 1.4, d);
    if (pts.current) { pts.current.visible = (mat.current?.opacity ?? 0) > 0.01; pts.current.rotation.y = Math.sin(clock.elapsedTime * 0.02) * 0.02; }
  });
  return <points ref={pts} geometry={geo} frustumCulled={false}><pointsMaterial ref={mat} map={dot} size={60} sizeAttenuation color={night ? "#3b1a72" : "#7c4ad0"} transparent opacity={0.5} depthWrite={false} /></points>;
}

/* ───────────── Signs, runes and the welcome arch ───────────── */

const BOOK_COLOURS = ["#8a2be2", "#c0392b", "#2f6fa8", "#3f8a4a", "#b7791f", "#9d174d"];
/** Open books drifting in a ring over the Level 4 scholar arch. */
function FloatingBooks({ y, radius }: { y: number; radius: number }) {
  const ring = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (!ring.current) return; ring.current.rotation.y = clock.elapsedTime * 0.25; ring.current.children.forEach((b, k) => { b.position.y = Math.sin(clock.elapsedTime * 1.3 + k) * 0.35; b.children[0].rotation.z = 0.35 + Math.sin(clock.elapsedTime * 2.2 + k) * 0.15; b.children[1].rotation.z = -0.35 - Math.sin(clock.elapsedTime * 2.2 + k) * 0.15; }); });
  return (
    <group position={[0, y, 0]}><group ref={ring}>
      {BOOK_COLOURS.map((c, k) => { const a = (k / BOOK_COLOURS.length) * Math.PI * 2; return (
        <group key={k} position={[Math.cos(a) * radius, 0, Math.sin(a) * radius]} rotation={[0, -a, 0]}>
          <group><mesh position={[0.42, 0, 0]}><boxGeometry args={[0.85, 0.06, 1.15]} /><meshStandardMaterial color={c} roughness={0.6} /></mesh><mesh position={[0.4, 0.06, 0]}><boxGeometry args={[0.78, 0.07, 1.05]} /><meshStandardMaterial color="#fbf3dc" /></mesh></group>
          <group><mesh position={[-0.42, 0, 0]}><boxGeometry args={[0.85, 0.06, 1.15]} /><meshStandardMaterial color={c} roughness={0.6} /></mesh><mesh position={[-0.4, 0.06, 0]}><boxGeometry args={[0.78, 0.07, 1.05]} /><meshStandardMaterial color="#fbf3dc" /></mesh></group>
        </group>
      ); })}
    </group></group>
  );
}

/** The arch you arrive through. It changes with the level so each year greets you differently. */
function WelcomeArch({ title, level, n, night }: { title: string; level: string; n: number; night: boolean }) {
  const marble = n >= 6;
  const stone = useMemo(() => { const t = ashlarTexture().clone(); t.repeat.set(0.6, 1.6); t.needsUpdate = true; return t; }, []);
  const plaque = useMemo(() => canvasTexture(1024, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    if (marble) { grad.addColorStop(0, "#3b2a78"); grad.addColorStop(1, "#24184e"); } else if (n === 5) { grad.addColorStop(0, "#1d2d5c"); grad.addColorStop(1, "#0f1a38"); } else { grad.addColorStop(0, "#5a3a22"); grad.addColorStop(1, "#3a2414"); }
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.strokeStyle = n === 5 ? "#8fd8ff" : "#e8b54a"; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = n === 5 ? "#dff4ff" : "#ffe7a8"; g.textAlign = "center"; g.font = "900 96px Georgia, serif"; g.fillText("MEASURELANDS", w / 2, 120);
    g.font = "700 54px Georgia, serif"; g.fillStyle = "#f6e7c1"; g.fillText(`${level} · ${title.replace("Measurelands ", "")}`.slice(0, 40), w / 2, 200);
  }), [title, level, n, marble]);
  useEffect(() => () => { stone.dispose(); plaque.dispose(); }, [stone, plaque]);
  const stoneColour = marble ? "#ffffff" : n === 5 ? "#c8d0e8" : n === 4 ? "#ffe9c4" : "#f3e9d4";
  const capColour = n === 4 ? "#5fae9c" : marble ? "#e8b54a" : undefined;
  const orb = n === 5 ? <meshStandardMaterial color="#8fd8ff" emissive="#5ac8ff" emissiveIntensity={2.2} toneMapped={false} /> : <meshStandardMaterial color={ML.brass} metalness={0.85} roughness={0.3} />;
  const garden = n <= 1;
  return (
    <group position={[0, SLAB, P + HALF - 1]}>
      {[-1, 1].map((sd) => <group key={sd} position={[sd * 3.6, 0, 0]}>
        <mesh position={[0, 3.5, 0]}><boxGeometry args={[1.5, 7, 1.5]} />{marble ? <meshStandardMaterial color="#f7f3ec" roughness={0.35} /> : <meshStandardMaterial map={stone} color={stoneColour} />}</mesh>
        {marble ? <mesh position={[0, 7.6, 0]}><sphereGeometry args={[1, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={ML.gold} metalness={0.7} roughness={0.3} /></mesh>
          : <mesh position={[0, 7.4, 0]}><coneGeometry args={[1.1, 1.6, 4]} />{capColour ? <meshStandardMaterial color={capColour} metalness={0.4} roughness={0.5} /> : <meshStandardMaterial map={slateTexture()} />}</mesh>}
        <mesh position={[0, marble ? 8.8 : 8.4, 0]}><sphereGeometry args={[n === 5 ? 0.45 : 0.3, 12, 10]} />{orb}</mesh>
        {/* Level 6: tall academy banners; Ground and Level 1: flower pots. */}
        {marble ? <mesh position={[sd * 1.05, 4.2, 0.2]} rotation={[0, sd * 0.25, 0]}><planeGeometry args={[0.9, 4.6]} /><meshStandardMaterial color="#5b2a9e" emissive="#5b2a9e" emissiveIntensity={0.25} side={THREE.DoubleSide} /></mesh> : null}
        {garden ? [0, 1, 2].map((k) => <mesh key={k} position={[sd * 0.2 + (k - 1) * 0.4, 7.25 - k * 0.05, 0.75]}><sphereGeometry args={[0.28, 8, 6]} /><meshStandardMaterial color={["#f07aa8", "#f5c842", "#e8453c"][k]} emissive={["#f07aa8", "#f5c842", "#e8453c"][k]} emissiveIntensity={0.2} /></mesh>) : null}
      </group>)}
      <mesh position={[0, 6.9, 0]}><torusGeometry args={[3.6, 0.6, 10, 28, Math.PI]} />{marble ? <meshStandardMaterial color="#f7f3ec" roughness={0.35} /> : <meshStandardMaterial map={stone} color={stoneColour} />}</mesh>
      {marble ? <mesh position={[0, 6.9, 0.6]}><torusGeometry args={[3.05, 0.12, 6, 32, Math.PI]} /><meshStandardMaterial color={ML.gold} metalness={0.7} roughness={0.3} /></mesh> : null}
      {garden ? Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * Math.PI; return <mesh key={k} position={[Math.cos(a) * 3.6, 6.9 + Math.sin(a) * 3.6, 0.55]}><sphereGeometry args={[0.36, 8, 6]} /><meshStandardMaterial color={["#f07aa8", "#ffffff", "#f5c842", "#9b6ad6"][k % 4]} emissive={["#f07aa8", "#ffffff", "#f5c842", "#9b6ad6"][k % 4]} emissiveIntensity={0.15} /></mesh>; }) : null}
      {n === 5 ? Array.from({ length: 7 }, (_, k) => { const a = (k / 6) * Math.PI; return <mesh key={k} position={[Math.cos(a) * 3.6, 6.9 + Math.sin(a) * 3.6, 0.62]}><circleGeometry args={[0.22, 10]} /><meshBasicMaterial color="#8fe4ff" toneMapped={false} /></mesh>; }) : null}
      <mesh position={[0, 8.4, 0.62]}><planeGeometry args={[7.4, 1.85]} /><meshStandardMaterial map={plaque} emissiveMap={plaque} emissive="#ffffff" emissiveIntensity={night ? 0.6 : 0.25} /></mesh>
      <mesh position={[0, 8.4, 0.5]}><boxGeometry args={[7.7, 2.1, 0.2]} /><meshStandardMaterial color={marble ? ML.gold : "#3a2414"} metalness={marble ? 0.6 : 0} roughness={marble ? 0.35 : 0.8} /></mesh>
      {n === 4 ? <FloatingBooks y={11.6} radius={4.2} /> : null}
    </group>
  );
}

function RuneRing({ at, size, night }: { at: V3; size: number; night: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => runeRingTexture(), []);
  useFrame(({ clock }) => { if (ref.current) { ref.current.rotation.z = clock.elapsedTime * 0.03; (ref.current.material as THREE.MeshBasicMaterial).opacity = (night ? 0.75 : 0.4) + Math.sin(clock.elapsedTime * 1.4) * 0.08; } });
  return <mesh ref={ref} position={[at[0], at[1] + 0.06, at[2]]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[size, size]} /><meshBasicMaterial map={tex} color={night ? "#66d9ff" : "#ffcf6a"} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>;
}

/** Instruments on the village green that grow grander with each level (from the painted art). */
function GreenFeatures({ level }: { level: MeasureLevel }) {
  const n = ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"].indexOf(level);
  const stone = useMemo(() => { const t = ashlarTexture().clone(); t.repeat.set(1, 0.5); t.needsUpdate = true; return t; }, []);
  useEffect(() => () => stone.dispose(), [stone]);
  const cz = P;
  const brass = { color: ML.brass, metalness: 0.85, roughness: 0.28 } as const;
  const plinth = (h: number) => <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[0.9, 1.1, h, 8]} /><meshStandardMaterial map={stone} color="#f3e9d4" /></mesh>;
  const scope = (rot: number) => (
    <group rotation={[0, rot, 0]}>
      {[0, 1, 2].map((k) => { const a = (k / 3) * Math.PI * 2; return <mesh key={k} position={[Math.sin(a) * 0.45, 0.9, Math.cos(a) * 0.45]} rotation={[Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3]}><cylinderGeometry args={[0.05, 0.05, 1.9, 6]} /><meshStandardMaterial color="#6b4428" /></mesh>; })}
      <mesh position={[0, 2.05, 0]} rotation={[1.05, 0, 0]}><cylinderGeometry args={[0.13, 0.24, 2, 12]} /><meshStandardMaterial {...brass} /></mesh>
    </group>
  );
  return (
    <group position={[0, SLAB, 0]}>
      {n >= 2 ? <group position={[-7, 0, cz + 3.5]}>{plinth(1.2)}<group position={[0, 2.9, 0]}><Hourglass scale={1.6} glow={0.3} /></group></group> : null}
      {n >= 3 ? <><group position={[6.6, 0, cz + 4]}>{scope(-2.6)}</group><group position={[7.8, 0, cz + 2.2]}>{scope(-2.2)}</group></> : null}
      {n >= 3 ? <group position={[6.8, 0, cz - 3.5]}><mesh position={[0, 0.6, 0]}><cylinderGeometry args={[0.35, 0.6, 1.2, 8]} /><meshStandardMaterial color="#6b4428" /></mesh><group position={[0, 1.95, 0]}><Globe scale={0.85} /></group></group> : null}
      {n >= 4 ? <group position={[-7, 0, cz - 3.5]}>{plinth(2)}<group position={[0, 4.1, 0]}><Armillary scale={1.7} spin={0.25} /></group></group> : null}
    </group>
  );
}

/* ───────────── The whole town for a level ───────────── */

export function MeasureTownWorld({ level, built, progress, shattering = false, found, onFind, standAt, onTapStone, goal, groundAt }: {
  level: MeasureLevel; built: Built; progress: TownProgress; shattering?: boolean; found: boolean[]; onFind: (i: number) => void;
  standAt: number; onTapStone: (i: number, state: StoneLook) => void; goal: Goal | null; groundAt: (x: number, z: number) => number;
}) {
  const route = useMemo(() => (goal && goal.kind !== "stone" ? routeTo(goal) : null), [goal]);
  const s = LEVEL_SPECS[level], theme = THEMES[level];
  const { victory, districts, stones } = progress, weeks = progress.cleared;
  const trailDone = s.trail && weeks >= WEEKS;
  const cleared = victory || trailDone ? 1 : (weeks / WEEKS) * (s.trail ? 1 : 0.88);
  const mergeKey = `${level}-${townProgressKey(progress)}-${shattering}`;
  const [i0, i1, j0, j1] = s.grid;
  const area = useMemo(() => [(i0 - 0.5) * P, (i1 + 0.5) * P, (j0 - 0.5) * P, (j1 + 0.5) * P] as [number, number, number, number], [i0, i1, j0, j1]);
  const towerTop = s.tower.h + s.tower.spire;
  const finaleLit = victory || trailDone ? 1 : 0.15;
  return (
    <>
      <MeasureSky theme={theme} fog={1 - cleared} />
      <MeasureLights theme={theme} cleared={cleared} />
      <Terrain s={s} theme={theme} />
      <River theme={theme} />
      {s.mountains ? <Mountains theme={theme} /> : null}
      <BakedTown built={built} theme={theme} />
      <StaticMerge mergeKey={mergeKey}>
      <WelcomeArch title={s.title} level={level === "Prep" ? "Ground" : `Level ${level.slice(5)}`} n={MEASURE_LEVELS.indexOf(level)} night={theme.night} />
      <group position={[0, SLAB, 0]}><JugFountain fill={victory ? 1 : Math.min(1, weeks / WEEKS)} night={theme.night} /></group>
      <FountainJets at={[0, SLAB, 0]} />
      <GreenFeatures level={level} />
      <HeightChart at={[5.4, SLAB, P + HALF - 2]} ry={0} />
      <JumpStrip at={[-3.2, SLAB + 0.02, P + 5]} ry={Math.PI / 2} />
      </StaticMerge>
      <Butterflies spots={built.gardens.slice(0, 5)} />
      <StaticMerge mergeKey="boats"><Boats count={s.trail ? 2 : 4} riverZ={RIVER_Z} y={-0.72} /></StaticMerge>
      {s.runes ? <><RuneRing at={[0, SLAB, 0]} size={22} night={theme.night} /><RuneRing at={[FINALE_AT[0], SLAB, FINALE_AT[2] + 0.5]} size={Math.min(23, s.tower.w * 1.9)} night={theme.night} /></> : null}
      {s.mill ? <StaticMerge mergeKey={level}><MillHouse x={(i0 - 0.5) * P - 26} theme={theme} /></StaticMerge> : null}
      {s.windmill ? <StaticMerge mergeKey={level}><Windmill at={[(i1 + 0.5) * P + 64, terrainHeight((i1 + 0.5) * P + 64, -70, s) - 0.5, -70]} /></StaticMerge> : null}
      <Carts s={s} />
      <Townsfolk s={s} built={built} level={level} trail={s.trail} />
      <ChimneySmoke sources={built.chimneys} colour={theme.night ? "#8090b0" : "#efe9df"} />
      {s.birds ? <Birds count={s.birds} centre={[0, 0, -50]} radius={80} height={30 + s.tower.h * 0.3} /> : null}
      <Motes count={theme.night || theme.glow > 1 ? 220 : 120} area={area} y0={0.6} height={7} colour={theme.night ? "#b8f0ff" : theme.glow > 1 ? "#ffd36a" : "#fff2c0"} size={theme.night || theme.glow > 1 ? 0.45 : 0.25} />
      <WorldFog s={s} progress={progress} night={theme.night} />
      {/* Wayfinding: the gold tape to this week's place, its beacon, week badges and the town map. */}
      {route ? <TapePath route={route} groundAt={groundAt} /> : null}
      {goal ? <Beacon at={goal.at} colour={goal.colour} title={goal.title} sub={goal.sub} height={goal.kind === "stone" ? 45 : 160} alpha={goal.kind === "stone" ? 0.35 : 1} radius={goal.kind === "stone" ? 1 : 2.4} ring={goal.kind !== "stone"} /> : null}
      {!s.trail ? <DistrictBadges districts={districts} skip={goal?.district ?? -1} /> : null}
      {!s.trail ? DISTRICTS.map((d, i) => (districts[i].state === "completed" ? <GoldAura key={d.id} at={[d.block[0] * P, SLAB, d.block[1] * P]} /> : null)) : null}
      <EdgeFog s={s} cleared={cleared} night={theme.night} />

      <StaticMerge mergeKey={mergeKey}>
      <MapBoard s={s} progress={progress} route={route} at={[-7.4, 0, P + HALF + 0.8]} ry={0.18} />
      {/* District landmarks and their gates (gates are walk-in on Level 2 and up). */}
      {DISTRICTS.map((d, i) => {
        const { at, ry } = districtGate(i), { state } = districts[i], [bi, bj] = d.block;
        return (
          <group key={d.id}>
            <group position={at} rotation={[0, ry, 0]}>
              <DistrictGate colour={d.colour} state={state} name={d.name} motif={d.motif} weeks={`Weeks ${d.weeks[0]}–${d.weeks[1]}`} sign={!s.trail} />
              {!s.trail ? <GateBanner i={i} state={state} /> : null}
            </group>
            <FogPuffs at={[bi * P, SLAB, bj * P]} radius={11} height={16} count={56} size={2.6} seed={i + 1} density={state === "completed" ? 0 : state === "current" ? 1 - districts[i].progress * 0.6 : 1} />
          </group>
        );
      })}
      <group position={landmarkAt(0)} rotation={[0, Math.PI / 2, 0]}><RulerBridge progress={districts[0].progress} /></group>
      <group position={landmarkAt(1)} rotation={[0, Math.PI / 2, 0]}><GreatBalance progress={districts[1].progress} /></group>
      <group position={landmarkAt(2)} rotation={[0, Math.PI / 2, 0]}><TickTockTower progress={districts[2].progress} /></group>
      <group position={landmarkAt(3)} rotation={[0, -Math.PI / 2, 0]}><AreaGarden progress={districts[3].progress} night={theme.night} /></group>

      {/* The finale: the Grand Clock Tower, sealed by the Fog until the post-test is passed. */}
      <group position={FINALE_AT}><GrandClockTower size={s.tower} lit={finaleLit} night={theme.night} /></group>
      {s.floaters ? <Floaters at={[FINALE_AT[0], SLAB, FINALE_AT[2]]} count={s.floaters} radius={s.tower.w * 1.4} height={s.tower.h * 0.9} lit={finaleLit} /> : null}
      {!s.trail ? (
        <>
          <group position={[FINALE_AT[0], 1.5 + s.tower.h * 0.25, FINALE_AT[2]]} scale={s.tower.w * 0.3}>
            <StrongholdSeal at={[0, 0, 0]} strength={1 - (Math.min(weeks, WEEKS) / WEEKS) * 0.8} shattering={shattering} recovered={victory && !shattering} colour="#a463ff" />
          </group>
          <MeasureGuardian at={[FINALE_AT[0], towerTop + 18, FINALE_AT[2]]} strength={1 - weeks / WEEKS} defeated={victory} />
        </>
      ) : null}
      <FogPuffs at={FINALE_AT} radius={16} height={towerTop * 0.7} count={70} size={3} seed={77} density={victory || trailDone ? 0 : 1 - (weeks / WEEKS) * 0.5} />

      {s.trail ? (
        <>
          {TRAIL.slice(0, -1).map((a, k) => {
            const b = TRAIL[k + 1], lit = stones[k] === "done";
            if (Math.abs((a[2] + b[2]) / 2 - RIVER_Z) < 2 && Math.abs(a[2] - b[2]) < 14) return null;
            const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 3));
            return Array.from({ length: n - 1 }, (_, q) => { const t = (q + 1) / n; return <mesh key={`${k}-${q}`} position={[a[0] + (b[0] - a[0]) * t, SLAB + 0.06, a[2] + (b[2] - a[2]) * t]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.32, 14]} /><meshBasicMaterial color={lit ? "#ffd36a" : "#6b5a86"} toneMapped={!lit} /></mesh>; });
          })}
          {TRAIL.map((at, k) => {
            const state = stones[k];
            return <MeasureTrailStone key={k} at={at} week={k + 1} state={state} onTap={() => onTapStone(k, state)} />;
          })}
          {TRAIL_TOOLS.map((at, i) => <LostTool key={i} at={at} kind={LOST_TOOLS[i].kind} label={LOST_TOOLS[i].label} collected={found[i]} onCollect={() => onFind(i)} />)}
          <TapAvatar target={[TRAIL[standAt][0], SLAB + 0.5, TRAIL[standAt][2]]} />
        </>
      ) : (
        LOST_TOOLS.map((t, i) => <LostTool key={i} at={t.at} kind={t.kind} label={t.label} collected={found[i]} onCollect={() => onFind(i)} />)
      )}
      </StaticMerge>
      {/* Warm light pooling from the square and the tower door. */}
      <pointLight position={[0, 6, 0]} color={ML.lamp} intensity={theme.night ? 80 : 20} distance={36} decay={1.6} />
      <pointLight position={[0, 8, FINALE_AT[2] + s.tower.w]} color={ML.lamp} intensity={theme.night ? 60 : 10} distance={34} decay={1.6} />
    </>
  );
}

