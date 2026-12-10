"use client";
// Smart streets (MOCKUP): draws the tidy town worked out in lib/world3d/smart-streets.ts. Each layer
// (road, kerb, footpath, verge, lines, crossings) is one mesh cut from the distance field, so a whole
// town of roads is a few draw calls whatever its size. Lamps and fences reuse the everyday keepers;
// street trees are smaller cousins of the hub's own gums. Units are world metres.
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { FOOTPATH_WIDTH, KERB_WIDTH, STREET_CELL, cellKey, streetMarkings, type Marking, type StreetPlan, type StreetSpot } from "@/lib/world3d/smart-streets";
import { bandGeometry, cellSetField, contourWallGeometry } from "./street-mesh";
import { EVERYDAY_MODELS, EverydayFenceRun } from "@/components/world3d/premium-items/EverydayItems";
import { MergeStatic } from "@/components/world3d/MergeStatic";
import { STREET_MODELS } from "@/components/world3d/premium-items/StreetItems";
import { LightPool, WARM } from "@/components/world3d/premium-items/ItemKit";
import type { PremiumHomeLevel } from "@/lib/world3d/premium-homes";

export const ROAD_Y = 0.07, KERB_TOP = 0.22, PATH_TOP = 0.19;

/* ───────── Looks (the A/B/C options) ───────── */
export type RoadLook = { name: string; asphalt: string; grain: string; edge: string | null; centre: string; zebra: string; stop: string; dashEvery: number; bikeLane: string | null; crossingBase: string | null };
export const ROAD_LOOKS: Record<"A" | "B" | "C", RoadLook> = {
  A: { name: "Classic Aussie street", asphalt: "#3d4249", grain: "#4a5058", edge: "#f3f1ea", centre: "#f3f1ea", zebra: "#f6f4ee", stop: "#f6f4ee", dashEvery: 2, bikeLane: null, crossingBase: null },
  B: { name: "Green-lane city street", asphalt: "#434654", grain: "#505463", edge: "#f3f1ea", centre: "#f3f1ea", zebra: "#f6f4ee", stop: "#f6f4ee", dashEvery: 1, bikeLane: "#4fae3a", crossingBase: "#b9503d" },
  C: { name: "RELIQ bright", asphalt: "#4b5468", grain: "#576178", edge: "#ffffff", centre: "#83e300", zebra: "#ffffff", stop: "#ffffff", dashEvery: 1, bikeLane: null, crossingBase: "#7a46e0" },
};
export type KerbLook = { name: string; kerb: string; kerbFace: string; path: string; pathJoint: string; pattern: "slabs" | "pavers" | "bold"; verge: string | null; pathEdge: string };
export const KERB_LOOKS: Record<"A" | "B" | "C", KerbLook> = {
  A: { name: "Concrete path, grass verge", kerb: "#e7e3da", kerbFace: "#cfcac0", path: "#dcd7cc", pathJoint: "#bdb7aa", pattern: "slabs", verge: "#79b04a", pathEdge: "#c9c3b6" },
  B: { name: "Warm brick pavers", kerb: "#5d6068", kerbFace: "#4a4d54", path: "#c98f6b", pathJoint: "#a8704f", pattern: "pavers", verge: null, pathEdge: "#a8704f" },
  C: { name: "Chunky toy kerb", kerb: "#ffffff", kerbFace: "#e6e9f0", path: "#e9e6f2", pathJoint: "#cfc9e2", pattern: "bold", verge: "#83e300", pathEdge: "#cfc9e2" },
};

/* ───────── Canvas textures (made once per look) ───────── */
function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function asphaltTexture(look: RoadLook) {
  return canvasTexture(256, (g, s) => {
    g.fillStyle = look.asphalt; g.fillRect(0, 0, s, s);
    // Fine aggregate speckle and a few soft patches, so a big road isn't a flat slab.
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 5; i++) { g.globalAlpha = 0.06; g.fillStyle = look.grain; g.beginPath(); g.arc(rand() * s, rand() * s, 30 + rand() * 50, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 2600; i++) { g.globalAlpha = 0.12 + rand() * 0.2; g.fillStyle = rand() > 0.5 ? look.grain : "#2c3036"; g.fillRect(rand() * s, rand() * s, 1.5, 1.5); }
    g.globalAlpha = 1;
  });
}
function pathTexture(look: KerbLook) {
  return canvasTexture(256, (g, s) => {
    g.fillStyle = look.path; g.fillRect(0, 0, s, s);
    let seed = 3;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.strokeStyle = look.pathJoint;
    if (look.pattern === "slabs") {
      // One texture = 2 m: two slabs with saw-cut joints.
      for (let i = 0; i < 900; i++) { g.globalAlpha = 0.1; g.fillStyle = rand() > 0.5 ? "#ffffff" : look.pathJoint; g.fillRect(rand() * s, rand() * s, 2, 2); }
      g.globalAlpha = 1; g.lineWidth = 3;
      for (const p of [0, s / 2]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, s); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(s, p); g.stroke(); }
    } else if (look.pattern === "pavers") {
      // Stretcher-bond bricks, 8 rows per 2 m.
      const rows = 8, h = s / rows, w = h * 2;
      for (let r = 0; r < rows; r++) for (let c = -1; c < s / w + 1; c++) {
        const x = c * w + (r % 2 ? w / 2 : 0), y = r * h;
        g.fillStyle = ["#c98f6b", "#bf8461", "#d29a75", "#b97c5a"][Math.floor(rand() * 4)];
        g.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
      }
    } else {
      // Big rounded tiles with a soft border: chunky and toy-like.
      const n = 2, w = s / n;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        g.fillStyle = (r + c) % 2 ? look.path : "#f1eff8";
        g.beginPath(); g.roundRect(c * w + 4, r * w + 4, w - 8, w - 8, 18); g.fill();
      }
    }
  });
}

function useDisposable<T extends { dispose(): void }>(make: () => T, deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(make, deps);
  useEffect(() => () => value.dispose(), [value]);
  return value;
}

/* ───────── Painted markings: one instanced mesh per colour ───────── */
function MarkingLayer({ items, color, y }: { items: Marking[]; color: string; y: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new THREE.Object3D();
    items.forEach((m, i) => {
      o.position.set(m.x, y, m.z);
      o.rotation.set(-Math.PI / 2, 0, -m.angle);
      o.scale.set(m.length, m.width, 1);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, y]);
  if (!items.length) return null;
  return <instancedMesh key={items.length} ref={ref} args={[undefined, undefined, items.length]} receiveShadow><planeGeometry args={[1, 1]} /><meshStandardMaterial color={color} roughness={0.7} polygonOffset polygonOffsetFactor={-2} /></instancedMesh>;
}

/* ───────── Street trees: compact, round-crowned, about 7 m ───────── */
const TREE_LEAVES = ["#6f9e45", "#7fae4f", "#5f8f3d"];
export function StreetTrees({ spots, height = 7 }: { spots: StreetSpot[]; height?: number }) {
  const trunk = useRef<THREE.InstancedMesh>(null), crown = useRef<THREE.InstancedMesh>(null), grate = useRef<THREE.InstancedMesh>(null);
  const assets = useMemo(() => {
    const t = new THREE.CylinderGeometry(0.16, 0.26, 3.2, 8); t.translate(0, 1.6, 0);
    return { trunk: t, blob: new THREE.IcosahedronGeometry(1, 1), grate: new THREE.BoxGeometry(1.25, 0.05, 1.25), bark: new THREE.MeshStandardMaterial({ color: "#8a7a66", roughness: 0.85 }), leaf: new THREE.MeshStandardMaterial({ color: "#ffffff", flatShading: true, roughness: 0.78 }), mulch: new THREE.MeshStandardMaterial({ color: "#6b4a33", roughness: 1 }) };
  }, []);
  useEffect(() => () => Object.values(assets).forEach((a) => a.dispose()), [assets]);
  useLayoutEffect(() => {
    if (!trunk.current || !crown.current || !grate.current) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const k = height / 7;
    spots.forEach((spot, i) => {
      const wobble = ((i * 37) % 10) / 10;
      q.setFromEuler(e.set(0, wobble * 6.28, 0));
      trunk.current!.setMatrixAt(i, m.compose(p.set(spot.x, PATH_TOP - 0.02, spot.z), q, s.setScalar(k * (0.95 + wobble * 0.1))));
      grate.current!.setMatrixAt(i, m.compose(p.set(spot.x, PATH_TOP + 0.005, spot.z), q.identity(), s.setScalar(1)));
      ([[0, 4.9, 0, 1.9], [-0.95, 4.2, 0.35, 1.35], [0.95, 4.3, -0.3, 1.4], [0.2, 5.8, -0.4, 1.2]] as const).forEach(([dx, dy, dz, r], j) => {
        crown.current!.setMatrixAt(i * 4 + j, m.compose(p.set(spot.x + dx * k, dy * k + PATH_TOP, spot.z + dz * k), q.setFromEuler(e.set(0, wobble * 3 + j, 0)), s.set(r * k * 1.05, r * k * 0.88, r * k)));
        crown.current!.setColorAt(i * 4 + j, c.set(TREE_LEAVES[(i + j) % 3]));
      });
    });
    [trunk.current, crown.current, grate.current].forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); });
    if (crown.current.instanceColor) crown.current.instanceColor.needsUpdate = true;
  }, [spots, height]);
  if (!spots.length) return null;
  return (
    <group key={spots.length}>
      <instancedMesh ref={trunk} args={[assets.trunk, assets.bark, spots.length]} castShadow receiveShadow />
      <instancedMesh ref={crown} args={[assets.blob, assets.leaf, spots.length * 4]} castShadow receiveShadow />
      <instancedMesh ref={grate} args={[assets.grate, assets.mulch, spots.length]} receiveShadow />
    </group>
  );
}

/** Children cast no shadows (thin street furniture: its shadow costs more than it shows). Runs before MergeStatic bakes. */
function NoShadow({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => { ref.current?.traverse((o) => { o.castShadow = false; }); });
  return <group ref={ref}>{children}</group>;
}

/** Far-view stand-in for the street lamp: the same pole, head and glow in three instanced parts. */
function LiteLamps({ spots, night }: { spots: StreetSpot[]; night: boolean }) {
  const pole = useRef<THREE.InstancedMesh>(null), head = useRef<THREE.InstancedMesh>(null), glow = useRef<THREE.InstancedMesh>(null);
  const parts = useMemo(() => {
    const p = new THREE.CylinderGeometry(0.08, 0.12, 4.4, 6); p.translate(0, 2.2, 0);
    const h = new THREE.ConeGeometry(0.34, 0.32, 4); h.translate(0, 4.95, 0);
    const g = new THREE.BoxGeometry(0.34, 0.46, 0.34); g.translate(0, 4.6, 0);
    return { p, h, g };
  }, []);
  useEffect(() => () => Object.values(parts).forEach((x) => x.dispose()), [parts]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    spots.forEach((s, i) => { m.makeTranslation(s.x, PATH_TOP, s.z); [pole, head, glow].forEach((r) => r.current?.setMatrixAt(i, m)); });
    [pole, head, glow].forEach((r) => { if (r.current) { r.current.instanceMatrix.needsUpdate = true; r.current.computeBoundingSphere(); } });
  }, [spots]);
  if (!spots.length) return null;
  return (
    <group key={spots.length}>
      <instancedMesh ref={pole} args={[parts.p, undefined, spots.length]}><meshStandardMaterial color="#24302b" metalness={0.4} roughness={0.4} /></instancedMesh>
      <instancedMesh ref={head} args={[parts.h, undefined, spots.length]}><meshStandardMaterial color="#24302b" /></instancedMesh>
      <instancedMesh ref={glow} args={[parts.g, undefined, spots.length]}><meshStandardMaterial color={WARM} emissive={WARM} emissiveIntensity={night ? 3 : 0.8} /></instancedMesh>
    </group>
  );
}

/** Lamps along the kerb: the everyday Lamp Post at its own size, all baked into a few draws ("lite": the stand-in). */
export function StreetLamps({ spots, level, night, lite = false }: { spots: StreetSpot[]; level: PremiumHomeLevel; night: boolean; lite?: boolean }) {
  const Lamp = EVERYDAY_MODELS.lamp_post;
  return (
    <group>
      {lite ? <LiteLamps spots={spots} night={night} /> : <MergeStatic version={`${spots.length}:${level}:${night}`}>
        <NoShadow>{spots.map((s, i) => <group key={i} position={[s.x, PATH_TOP, s.z]} rotation={[0, s.yaw, 0]} scale={1.35}><Lamp level={level} night={night} /></group>)}</NoShadow>
      </MergeStatic>}
      {night ? spots.map((s, i) => <LightPool key={i} r={4.5} color={WARM} night pos={[s.x, 0, s.z]} />) : null}
    </group>
  );
}

/* ───────── The streets ───────── */
export type StreetExtras = {
  /** Squares of empty lot: mown lawn. */
  lawns?: Array<{ gridX: number; gridZ: number }>;
  /** Low fence along empty frontages: each a square with the directions its rails run. */
  fences?: Array<{ gridX: number; gridZ: number; dirs: Array<[number, number]> }>;
  /** Front paths and driveways: flat slabs from a door to the footpath. */
  paths?: Array<{ x: number; z: number; w: number; d: number; kind: "path" | "drive" }>;
  mailboxes?: StreetSpot[];
  benches?: StreetSpot[];
  /** Traffic lights on crossroads corners. */
  signals?: StreetSpot[];
};

export function SmartStreets({ plan, water, road = "A", kerb = "A", lamps = [], trees = [], lampLevel = 1, night = false, extras = {}, fenceLevel = 2, hide, lite = false }: {
  /** Slow devices: stand-in lamps, rail fences and no letterboxes or benches (the look of the street stays). */
  lite?: boolean;
  /** Layers to leave out (performance checks): surface, trees, lamps, lawns, keepers, fences. */
  hide?: ReadonlySet<string>;
  plan: StreetPlan; water: ReadonlySet<string>; road?: keyof typeof ROAD_LOOKS; kerb?: keyof typeof KERB_LOOKS;
  lamps?: StreetSpot[]; trees?: StreetSpot[]; lampLevel?: PremiumHomeLevel; night?: boolean; extras?: StreetExtras; fenceLevel?: PremiumHomeLevel;
}) {
  const roadLook = ROAD_LOOKS[road], kerbLook = KERB_LOOKS[kerb];
  const field = plan.field;
  const layers = useMemo(() => {
    if (!field) return null;
    const sd = field.sd;
    // A bridge carries its footpaths too: the bridge squares plus the water squares beside them.
    const zone = new Set(plan.bridges);
    for (const k of plan.bridges) {
      const [gx, gz] = k.split(":").map(Number);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (water.has(cellKey(gx + dx, gz + dz))) zone.add(cellKey(gx + dx, gz + dz));
    }
    const wet = cellSetField(field, new Set([...water].filter((k) => !zone.has(k))));
    const bridge = cellSetField(field, zone);
    const dry = { field: wet, min: 0 };
    return {
      road: bandGeometry(field, [{ field: sd, max: 0 }], 4),
      kerb: bandGeometry(field, [{ field: sd, min: 0, max: KERB_WIDTH }, dry], 1),
      verge: kerbLook.verge ? bandGeometry(field, [{ field: sd, min: KERB_WIDTH, max: KERB_WIDTH + 0.62 }, dry], 2) : null,
      path: bandGeometry(field, [{ field: sd, min: kerbLook.verge ? KERB_WIDTH + 0.62 : KERB_WIDTH, max: FOOTPATH_WIDTH }, dry], 2),
      kerbFace: contourWallGeometry(field, 0, ROAD_Y - 0.02, KERB_TOP, { inward: true, keep: [dry] }),
      pathEdge: contourWallGeometry(field, FOOTPATH_WIDTH, -0.05, PATH_TOP, { keep: [dry] }),
      kerbGlow: bandGeometry(field, [{ field: sd, min: 0.03, max: 0.13 }, dry], 1),
      edgeLine: roadLook.edge ? bandGeometry(field, [{ field: sd, min: -0.52, max: -0.4 }], 1) : null,
      bikeLane: roadLook.bikeLane ? bandGeometry(field, [{ field: sd, min: -1.15, max: -0.52 }], 1) : null,
      bridgeSide: plan.bridges.size ? contourWallGeometry(field, FOOTPATH_WIDTH, -0.75, -0.04, { keep: [{ field: bridge, max: -0.01 }] }) : null,
      bridgeParapet: plan.bridges.size ? contourWallGeometry(field, FOOTPATH_WIDTH - 0.12, PATH_TOP, PATH_TOP + 0.75, { keep: [{ field: bridge, max: -0.01 }] }) : null,
      bridgeCap: plan.bridges.size ? bandGeometry(field, [{ field: bridge, max: 0 }, { field: sd, min: FOOTPATH_WIDTH - 0.26, max: FOOTPATH_WIDTH + 0.02 }], 1) : null,
    };
  }, [field, water, plan.bridges, kerbLook.verge, roadLook.edge, roadLook.bikeLane]);
  useEffect(() => () => { if (layers) Object.values(layers).forEach((g) => g?.dispose()); }, [layers]);
  const asphalt = useDisposable(() => asphaltTexture(roadLook), [roadLook]);
  const pathTex = useDisposable(() => pathTexture(kerbLook), [kerbLook]);
  const markings = useMemo(() => streetMarkings(plan, { dashEvery: roadLook.dashEvery }), [plan, roadLook.dashEvery]);
  const byKind = useMemo(() => ({
    dash: markings.filter((m) => m.kind === "dash"),
    zebra: markings.filter((m) => m.kind === "zebra"),
    stop: markings.filter((m) => m.kind === "stop"),
  }), [markings]);
  // A coloured pad under each crossing (looks B and C).
  const crossingPads = useMemo(() => {
    if (!roadLook.crossingBase) return [];
    const out: Marking[] = [];
    for (const j of plan.junctions) {
      if (j.arms.length < 3) continue;
      for (const arm of j.arms) {
        const alongX = arm.dx !== 0;
        const across = arm.cells.map((c) => alongX ? c.gridZ : c.gridX);
        const lo = Math.min(...across) * STREET_CELL - STREET_CELL / 2, hi = Math.max(...across) * STREET_CELL + STREET_CELL / 2;
        const at = (alongX ? arm.cells[0].gridX : arm.cells[0].gridZ) * STREET_CELL + (alongX ? arm.dx : arm.dz) * 0.35;
        out.push(alongX ? { x: at, z: (lo + hi) / 2, length: 2.1, width: hi - lo, angle: 0, kind: "zebra" } : { x: (lo + hi) / 2, z: at, length: 2.1, width: hi - lo, angle: Math.PI / 2, kind: "zebra" });
      }
    }
    return out;
  }, [plan.junctions, roadLook.crossingBase]);
  if (!layers) return null;
  return (
    <group>
      <mesh geometry={layers.road} position={[0, ROAD_Y, 0]} receiveShadow><meshStandardMaterial map={asphalt} roughness={0.93} /></mesh>
      {layers.bikeLane ? <mesh geometry={layers.bikeLane} position={[0, ROAD_Y + 0.004, 0]} receiveShadow><meshStandardMaterial color={roadLook.bikeLane!} roughness={0.8} polygonOffset polygonOffsetFactor={-1} /></mesh> : null}
      {layers.edgeLine ? <mesh geometry={layers.edgeLine} position={[0, ROAD_Y + 0.006, 0]} receiveShadow><meshStandardMaterial color={roadLook.edge!} roughness={0.7} polygonOffset polygonOffsetFactor={-2} /></mesh> : null}
      <mesh geometry={layers.kerb} position={[0, KERB_TOP, 0]} receiveShadow><meshStandardMaterial color={kerbLook.kerb} roughness={0.75} /></mesh>
      {lampLevel >= 4 ? <mesh geometry={layers.kerbGlow} position={[0, KERB_TOP + 0.006, 0]}><meshStandardMaterial color="#9ff5ff" emissive="#5fe8ff" emissiveIntensity={night ? 2.4 : 0.5} toneMapped={!night} /></mesh> : null}
      <mesh geometry={layers.kerbFace} receiveShadow><meshStandardMaterial color={kerbLook.kerbFace} roughness={0.8} /></mesh>
      {layers.verge ? <mesh geometry={layers.verge} position={[0, PATH_TOP - 0.01, 0]} receiveShadow><meshStandardMaterial color={kerbLook.verge!} roughness={0.95} /></mesh> : null}
      <mesh geometry={layers.path} position={[0, PATH_TOP, 0]} receiveShadow><meshStandardMaterial map={pathTex} roughness={0.9} /></mesh>
      <mesh geometry={layers.pathEdge} receiveShadow><meshStandardMaterial color={kerbLook.pathEdge} roughness={0.9} /></mesh>
      {layers.bridgeSide ? <mesh geometry={layers.bridgeSide} receiveShadow><meshStandardMaterial color="#b9b4a8" roughness={0.85} /></mesh> : null}
      {layers.bridgeParapet ? <mesh geometry={layers.bridgeParapet} castShadow receiveShadow><meshStandardMaterial color="#e9e4d8" roughness={0.7} side={THREE.DoubleSide} /></mesh> : null}
      {layers.bridgeCap ? <mesh geometry={layers.bridgeCap} position={[0, PATH_TOP + 0.76, 0]}><meshStandardMaterial color={kerbLook.kerb === "#ffffff" ? "#83e300" : "#cfc9bc"} roughness={0.6} /></mesh> : null}
      <MarkingLayer items={crossingPads} color={roadLook.crossingBase ?? "#000"} y={ROAD_Y + 0.007} />
      <MarkingLayer items={byKind.dash} color={roadLook.centre} y={ROAD_Y + 0.009} />
      <MarkingLayer items={byKind.zebra} color={roadLook.zebra} y={ROAD_Y + 0.01} />
      <MarkingLayer items={byKind.stop} color={roadLook.stop} y={ROAD_Y + 0.01} />
      {hide?.has("trees") ? null : <StreetTrees spots={trees} />}
      {hide?.has("lamps") ? null : <StreetLamps spots={lamps} level={lampLevel} night={night} lite={lite} />}
      {hide?.has("lawns") ? null : <LotLawns cells={extras.lawns ?? []} />}
      {extras.paths?.length ? <FrontPaths paths={extras.paths} look={kerbLook} /> : null}
      {hide?.has("keepers") || lite ? null : <>
      <Keepers spots={extras.mailboxes} model="mailbox" scale={1.15} level={1} night={night} y={0.02} />
      <Keepers spots={extras.benches} model="bench" scale={1.2} level={lampLevel >= 3 ? 2 : 1} night={night} y={PATH_TOP} turn={Math.PI} />
      {extras.signals?.map((s, i) => <group key={i} position={[s.x, PATH_TOP, s.z]} rotation={[0, s.yaw, 0]}><Signal level={lampLevel >= 3 ? 3 : 1} night={night} /></group>)}
      </>}
      {extras.fences?.length && !hide?.has("fences") ? <MergeStatic version={`${extras.fences.length}:${fenceLevel}:${lite}`}><NoShadow>{extras.fences.map((f) => <group key={cellKey(f.gridX, f.gridZ)} position={[f.gridX * STREET_CELL, 0, f.gridZ * STREET_CELL]}><EverydayFenceRun level={lite ? 1 : fenceLevel} night={night} directions={f.dirs} /></group>)}</NoShadow></MergeStatic> : null}
    </group>
  );
}

/** Everyday keepers placed by the street itself (letterboxes, benches), baked into a few draws. */
function Keepers({ spots, model, scale, level, night, y, turn = 0 }: { spots?: StreetSpot[]; model: "mailbox" | "bench"; scale: number; level: PremiumHomeLevel; night: boolean; y: number; turn?: number }) {
  if (!spots?.length) return null;
  const Model = EVERYDAY_MODELS[model];
  return <MergeStatic version={`${model}:${spots.length}:${level}:${night}`}><NoShadow>{spots.map((s, i) => <group key={i} position={[s.x, y, s.z]} rotation={[0, s.yaw + turn, 0]} scale={scale}><Model level={level} night={night} /></group>)}</NoShadow></MergeStatic>;
}
const Signal = STREET_MODELS.traffic_lights;

/** Empty lots are mown lawn with stripes, not bare ground. */
function LotLawns({ cells }: { cells: Array<{ gridX: number; gridZ: number }> }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new THREE.Object3D(), c = new THREE.Color();
    cells.forEach((cell, i) => {
      o.position.set(cell.gridX * STREET_CELL, 0.035, cell.gridZ * STREET_CELL);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c.set(cell.gridX % 2 === 0 ? "#8cc152" : "#7db446"));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [cells]);
  if (!cells.length) return null;
  return <instancedMesh key={cells.length} ref={ref} args={[undefined, undefined, cells.length]} receiveShadow><boxGeometry args={[STREET_CELL, 0.05, STREET_CELL]} /><meshStandardMaterial color="#ffffff" roughness={1} /></instancedMesh>;
}

function FrontPaths({ paths, look }: { paths: NonNullable<StreetExtras["paths"]>; look: KerbLook }) {
  return (
    <MergeStatic version={paths.length}>
      {paths.map((p, i) => (
        <mesh key={i} position={[p.x, p.kind === "drive" ? 0.1 : 0.08, p.z]} receiveShadow>
          <boxGeometry args={[p.w, p.kind === "drive" ? 0.2 : 0.16, p.d]} />
          <meshStandardMaterial color={p.kind === "drive" ? "#c9c4b8" : look.pattern === "pavers" ? "#c98f6b" : "#e2d8c3"} roughness={0.9} />
        </mesh>
      ))}
    </MergeStatic>
  );
}
