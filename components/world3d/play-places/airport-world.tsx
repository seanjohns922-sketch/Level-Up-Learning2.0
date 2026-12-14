"use client";
// Airport play: the country the plane flies over. Rolling hills in one low-poly mesh, a lake,
// villages and woods drawn as a handful of instanced meshes, clouds, rings to fly through, and light
// beams over the runway ends so the airport is easy to find again. Everything far away hides in the
// page's fog. The ground's height comes from one function, so what the plane touches is what it sees.
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";

/** The runway the plane takes off from and lands on: along x, centred on x = 0. */
export type Runway = { z: number; len: number; w: number };

/** The flat ground the airport stands on, and how far the hills reach. */
const FLAT = 100;
const FAR = 900;
const LAKE = { x: -70, z: -270, r: 70 } as const;

const smooth = (a: number, b: number, v: number) => {
  const k = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

/**
 * The height of the ground at a spot. Flat round the airport; hills beyond, kept low along the
 * runway's line (a valley to land along) and flattened round the lake.
 */
export function makeTerrain(runway: Runway) {
  return (x: number, z: number) => {
    const r = Math.hypot(x, z);
    if (r < FLAT) return 0;
    const rise = smooth(FLAT, FLAT + 120, r);
    const valley = Math.max(smooth(40, 120, Math.abs(z - runway.z)), smooth(320, 520, Math.abs(x)));
    const lake = smooth(LAKE.r, LAKE.r + 50, Math.hypot(x - LAKE.x, z - LAKE.z));
    const hills = 13 * (Math.sin(x * 0.011 + 0.4) * Math.cos(z * 0.013 - 0.8) + 1) + 7 * (Math.sin(x * 0.029 + 1.3) * Math.sin(z * 0.023 + 0.7) + 1);
    return 0.4 + rise * valley * lake * hills;
  };
}

/** A small seeded random, so the woods and villages stand in the same places every flight. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The low ground matches the preview's grass (day and night), so the hills meet it without a seam. */
const GRASS = { day: ["#6aa84f", "#3f8a35"], night: ["#3d5e38", "#2c4a2c"] } as const, SAND = new THREE.Color("#e8d39a");

/** The hills: one ring of ground from the airport's edge out into the fog, flat shaded. */
function Hills({ height, night }: { height: (x: number, z: number) => number; night: boolean }) {
  const geometry = useMemo(() => {
    const rings = 34, segments = 110;
    const positions: number[] = [], colours: number[] = [];
    const radius = (i: number) => FLAT + (FAR - FLAT) * Math.pow(i / rings, 1.6);
    const vertex = (i: number, j: number) => {
      const r = radius(i), a = (j / segments) * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      return [x, height(x, z), z] as const;
    };
    const [low, high] = GRASS[night ? "night" : "day"].map((c) => new THREE.Color(c));
    const colour = (y: number, x: number, z: number) => {
      const nearLake = Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 14;
      return nearLake ? SAND : low.clone().lerp(high, THREE.MathUtils.clamp(y / 36, 0, 1));
    };
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < segments; j++) {
        const a = vertex(i, j), b = vertex(i + 1, j), c = vertex(i + 1, j + 1), d = vertex(i, j + 1);
        for (const tri of [[a, c, b], [a, d, c]]) {
          const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, cz = (tri[0][2] + tri[1][2] + tri[2][2]) / 3;
          const col = colour(cy, cx, cz);
          for (const v of tri) { positions.push(v[0], v[1], v[2]); colours.push(col.r, col.g, col.b); }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    g.computeVertexNormals();
    return g;
  }, [height, night]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry}><meshStandardMaterial vertexColors flatShading roughness={1} /></mesh>;
}

type Spot = { x: number; z: number; s: number; turn: number; tint: number };

/** Woods and villages: clusters of spots on the hills, kept off the runway's valley and the lake. */
function useScatter(runway: Runway) {
  return useMemo(() => {
    const random = seeded(7);
    const clear = (x: number, z: number) => Math.hypot(x, z) > FLAT + 25 && Math.abs(z - runway.z) > 55 && Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 18;
    const cluster = (cx: number, cz: number, n: number, spread: number, out: Spot[]) => {
      for (let i = 0; i < n; i++) {
        const a = random() * Math.PI * 2, d = Math.sqrt(random()) * spread;
        const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        if (clear(x, z)) out.push({ x, z, s: 0.8 + random() * 0.6, turn: random() * Math.PI * 2, tint: random() });
      }
    };
    const trees: Spot[] = [], houses: Spot[] = [];
    for (const [x, z] of [[180, -140], [-200, -80], [-150, 200], [260, 190], [40, -200], [-340, 40], [380, -60], [120, 330], [-60, 360], [-280, -260], [300, -300], [460, 200]] as const) cluster(x, z, 34, 55, trees);
    // The lake's shore gets a ring of trees.
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; const r = LAKE.r + 22 + random() * 14; trees.push({ x: LAKE.x + Math.cos(a) * r, z: LAKE.z + Math.sin(a) * r, s: 0.8 + random() * 0.5, turn: random() * 6, tint: random() }); }
    for (const [x, z] of [[230, -220], [-260, 150], [160, 250], [-330, -130], [360, 90]] as const) cluster(x, z, 11, 38, houses);
    return { trees, houses };
  }, [runway]);
}

const TREE_LEAVES = ["#3fae4f", "#57c45a", "#2f9a4a", "#7ad35e"].map((c) => new THREE.Color(c));
const HOUSE_WALLS = ["#fff4e2", "#ffd9a8", "#cfe8ff", "#ffe08a", "#f7c6d9"].map((c) => new THREE.Color(c));
const HOUSE_ROOFS = ["#e5484d", "#4c8dff", "#9a63ff", "#ff9f45", "#36a86a"].map((c) => new THREE.Color(c));

/** Fills an instanced mesh from a list of spots (one matrix and one colour each). */
function useInstances(ref: MutableRefObject<THREE.InstancedMesh | null>, spots: Spot[], place: (spot: Spot, m: THREE.Object3D) => void, colour: (spot: Spot) => THREE.Color) {
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    spots.forEach((spot, i) => {
      dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      place(spot, dummy);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, colour(spot));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [ref, spots, place, colour]);
}

function Woods({ trees, height }: { trees: Spot[]; height: (x: number, z: number) => number }) {
  const trunks = useRef<THREE.InstancedMesh>(null), crowns = useRef<THREE.InstancedMesh>(null);
  const trunk = useMemo(() => (t: Spot, m: THREE.Object3D) => { m.position.set(t.x, height(t.x, t.z) + 1.6 * t.s, t.z); m.scale.setScalar(t.s); }, [height]);
  const crown = useMemo(() => (t: Spot, m: THREE.Object3D) => { m.position.set(t.x, height(t.x, t.z) + 5.2 * t.s, t.z); m.rotation.y = t.turn; m.scale.set(t.s, t.s * (1 + t.tint * 0.4), t.s); }, [height]);
  const bark = useMemo(() => { const c = new THREE.Color("#8a5a34"); return () => c; }, []);
  const leaf = useMemo(() => (t: Spot) => TREE_LEAVES[Math.floor(t.tint * TREE_LEAVES.length)], []);
  useInstances(trunks, trees, trunk, bark);
  useInstances(crowns, trees, crown, leaf);
  return (
    <group>
      <instancedMesh ref={trunks} args={[undefined, undefined, trees.length]} frustumCulled={false}><cylinderGeometry args={[0.45, 0.6, 3.2, 6]} /><meshLambertMaterial /></instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, trees.length]} frustumCulled={false}><icosahedronGeometry args={[3, 0]} /><meshLambertMaterial flatShading /></instancedMesh>
    </group>
  );
}

function Villages({ houses, height, night }: { houses: Spot[]; height: (x: number, z: number) => number; night: boolean }) {
  const walls = useRef<THREE.InstancedMesh>(null), roofs = useRef<THREE.InstancedMesh>(null), windows = useRef<THREE.InstancedMesh>(null);
  const wall = useMemo(() => (h: Spot, m: THREE.Object3D) => { m.position.set(h.x, height(h.x, h.z) + 2 * h.s, h.z); m.rotation.y = h.turn; m.scale.setScalar(h.s); }, [height]);
  const roof = useMemo(() => (h: Spot, m: THREE.Object3D) => { m.position.set(h.x, height(h.x, h.z) + 5.1 * h.s, h.z); m.rotation.set(0, h.turn, 0); m.scale.setScalar(h.s); }, [height]);
  const glass = useMemo(() => (h: Spot, m: THREE.Object3D) => {
    // A lit window on the front wall.
    const y = height(h.x, h.z) + 2.2 * h.s;
    m.position.set(h.x + Math.sin(h.turn) * 2.55 * h.s, y, h.z + Math.cos(h.turn) * 2.55 * h.s);
    m.rotation.y = h.turn; m.scale.setScalar(h.s);
  }, [height]);
  const wallColour = useMemo(() => (h: Spot) => HOUSE_WALLS[Math.floor(h.tint * HOUSE_WALLS.length)], []);
  const roofColour = useMemo(() => (h: Spot) => HOUSE_ROOFS[Math.floor(((h.tint * 7) % 1) * HOUSE_ROOFS.length)], []);
  const warm = useMemo(() => { const c = new THREE.Color("#ffd27a"); return () => c; }, []);
  useInstances(walls, houses, wall, wallColour);
  useInstances(roofs, houses, roof, roofColour);
  useInstances(windows, houses, glass, warm);
  return (
    <group>
      <instancedMesh ref={walls} args={[undefined, undefined, houses.length]} frustumCulled={false}><boxGeometry args={[6, 4, 5]} /><meshLambertMaterial /></instancedMesh>
      {/* A triangular roof: a three-sided cylinder lying along the house. */}
      <instancedMesh ref={roofs} args={[undefined, undefined, houses.length]} frustumCulled={false}><cylinderGeometry args={[3.4, 3.4, 6.6, 3]} /><meshLambertMaterial flatShading /></instancedMesh>
      {night ? <instancedMesh ref={windows} args={[undefined, undefined, houses.length]} frustumCulled={false}><boxGeometry args={[2.4, 1.4, 0.2]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></instancedMesh> : null}
    </group>
  );
}

/** Puffy clouds well above the circuit. */
function Clouds({ night }: { night: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const puffs = useMemo(() => {
    const random = seeded(31), out: Spot[] = [];
    for (let c = 0; c < 12; c++) {
      const a = random() * Math.PI * 2, r = 150 + random() * 420, x = Math.cos(a) * r, z = Math.sin(a) * r;
      for (let i = 0; i < 4; i++) out.push({ x: x + (i - 1.5) * 9 + random() * 4, z: z + random() * 8, s: 6 + random() * 5 + (i === 1 || i === 2 ? 3 : 0), turn: 95 + random() * 25, tint: random() });
    }
    return out;
  }, []);
  const place = useMemo(() => (p: Spot, m: THREE.Object3D) => { m.position.set(p.x, p.turn, p.z); m.scale.set(p.s * 1.3, p.s * 0.8, p.s); }, []);
  const white = useMemo(() => { const c = new THREE.Color(night ? "#5a6a92" : "#ffffff"); return () => c; }, [night]);
  useInstances(ref, puffs, place, white);
  return <instancedMesh ref={ref} args={[undefined, undefined, puffs.length]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /><meshLambertMaterial flatShading transparent opacity={0.92} /></instancedMesh>;
}

/** Rings to fly through: where they float and which way they face. */
export type SkyRing = { x: number; y: number; z: number; face: number };
export const RING_RADIUS = 6;
export function makeRings(runway: Runway): SkyRing[] {
  // A lap round the airport, climbing and dropping, facing along the lap (anticlockwise from above).
  return Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + 0.3, r = 170 + (i % 2) * 50;
    const x = Math.cos(a) * r, z = runway.z + Math.sin(a) * r * 0.8;
    return { x, y: 30 + (i % 3) * 12, z, face: Math.atan2(-Math.sin(a), Math.cos(a) * 0.8) };
  });
}

/** The rings; collected ones turn gold and spin. */
function Rings({ rings, collectedRef }: { rings: SkyRing[]; collectedRef: MutableRefObject<boolean[]> }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const fresh = useMemo(() => new THREE.Color("#ff4fd8"), []), gold = useMemo(() => new THREE.Color("#ffcc33"), []);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    rings.forEach((ring, i) => {
      const got = collectedRef.current[i];
      dummy.position.set(ring.x, ring.y + Math.sin(clock.elapsedTime * 1.2 + i) * 0.6, ring.z);
      dummy.rotation.set(0, ring.face + (got ? clock.elapsedTime * 2 : 0), 0);
      dummy.scale.setScalar(got ? 0.7 : 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, got ? gold : fresh);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, rings.length]} frustumCulled={false}><torusGeometry args={[RING_RADIUS, 0.55, 8, 28]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>;
}

/** Tall soft beams of light over both ends of the runway, so the way home shows from far off (they fade up close). */
function Beacons({ runway, night }: { runway: Runway; night: boolean }) {
  const beams = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const ends = useMemo(() => [-1, 1].map((s) => new THREE.Vector3(s * (runway.len / 2 + 34), 45, runway.z)), [runway]);
  const group = useRef<THREE.Group>(null), seen = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    // The camera in the airport's own space (it may stand anywhere in the hub, turned).
    if (!group.current) return;
    group.current.worldToLocal(seen.copy(camera.position));
    ends.forEach((end, i) => {
      const material = beams.current[i];
      if (material) material.opacity = (night ? 0.3 : 0.18) * smooth(70, 170, Math.hypot(seen.x - end.x, seen.z - end.z));
    });
  });
  return (
    <group ref={group}>
      {ends.map((end, i) => (
        <mesh key={i} position={end}>
          <cylinderGeometry args={[1.2, 2.2, 90, 10, 1, true]} />
          <meshBasicMaterial ref={(m) => { beams.current[i] = m; }} color="#83E300" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

export function FlightWorld({ runway, height, rings, collectedRef, night }: {
  runway: Runway;
  height: (x: number, z: number) => number;
  rings: SkyRing[];
  collectedRef: MutableRefObject<boolean[]>;
  night: boolean;
}) {
  const { trees, houses } = useScatter(runway);
  return (
    <group>
      <Hills height={height} night={night} />
      <mesh position={[LAKE.x, 0.6, LAKE.z]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[LAKE.r + 8, 40]} /><meshStandardMaterial color="#3fb8ff" emissive="#1a7fd0" emissiveIntensity={night ? 0.35 : 0.08} roughness={0.15} metalness={0.1} /></mesh>
      <Woods trees={trees} height={height} />
      <Villages houses={houses} height={height} night={night} />
      <Clouds night={night} />
      <Rings rings={rings} collectedRef={collectedRef} />
      <Beacons runway={runway} night={night} />
    </group>
  );
}
