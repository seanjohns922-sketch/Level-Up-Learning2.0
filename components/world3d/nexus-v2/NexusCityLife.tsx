"use client";
// City life for the Number Nexus grid city. Street furniture, traffic lights,
// buses, the monorail, maths billboards, the park, the arena, the building site, food carts, the
// whole-city Fog (one shader, clears district by district), the lost power-ups and the wayfinding
// (glowing path, beacon and week banners).
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import { LightBeam, NX, gearGeometry, type Tower, type V3 } from "./NexusKit";

type Grid = [number, number, number, number];
const P = 36, SLAB = 0.3;
const font = "ui-rounded, system-ui, sans-serif";

const bake = (list: THREE.BufferGeometry[]) => {
  if (!list.length) return null;
  const g = mergeGeometries(list, false);
  list.forEach((x) => x.dispose());
  return g;
};
const box = (list: THREE.BufferGeometry[], sz: V3, p: V3, ry = 0) => list.push(new THREE.BoxGeometry(...sz).rotateY(ry).translate(...p));
function useDispose(...items: (THREE.BufferGeometry | THREE.Texture | null | undefined)[]) {
  useEffect(() => () => items.forEach((x) => x?.dispose()), items); // eslint-disable-line react-hooks/exhaustive-deps
}
/** Merge geometries as non-indexed, each tinted (vertex colours), so mixed parts share one draw call. */
function paint(parts: [THREE.BufferGeometry, string][]) {
  const list = parts.map(([g, c]) => { const n = g.index ? g.toNonIndexed() : g; if (n !== g) g.dispose(); const col = new THREE.Color(c), a = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) col.toArray(a, i); n.setAttribute("color", new THREE.BufferAttribute(a, 3)); n.deleteAttribute("uv"); return n; });
  const g = mergeGeometries(list, false); list.forEach((x) => x.dispose()); return g;
}

/** Rotate a block-local offset by one of four quarter turns. */
const turn = (x: number, z: number, q: number): [number, number] => [[x, z], [z, -x], [-x, -z], [-z, x]][q & 3] as [number, number];

/* ───────────── Footpath furniture: street trees, benches, bins, bus shelters ───────────── */

export function StreetFurniture({ grid, skip }: { grid: Grid; skip: (i: number, j: number) => boolean }) {
  const built = useMemo(() => {
    const trunks: THREE.BufferGeometry[] = [], leaves: THREE.BufferGeometry[] = [], wood: THREE.BufferGeometry[] = [], metal: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [], pits: THREE.BufferGeometry[] = [];
    const [i0, i1, j0, j1] = grid;
    for (let i = Math.max(i0, -3); i <= Math.min(i1, 3); i++) for (let j = j0; j <= j1; j++) {
      if (skip(i, j)) continue;
      const cx = i * P, cz = j * P;
      for (let q = 0; q < 4; q++) {
        const at = (t: number, n: number): [number, number] => { const [x, z] = turn(t, n, q); return [cx + x, cz + z]; };
        const ry = (q * Math.PI) / 2;
        [-7.5, 7.5].forEach((t, k) => {
          const [x, z] = at(t, 12.3), s = 0.85 + hash01(i * 31 + j * 7 + q * 3 + k, 3.1) * 0.4;
          box(pits, [1.3, 0.04, 1.3], [x, SLAB + 0.02, z]);
          trunks.push(new THREE.CylinderGeometry(0.14, 0.2, 2.6 * s, 6).translate(x, SLAB + 1.3 * s, z));
          leaves.push(new THREE.IcosahedronGeometry(1.35 * s, 0).scale(1, 1.15, 1).translate(x, SLAB + 3.5 * s, z));
          leaves.push(new THREE.IcosahedronGeometry(0.9 * s, 0).translate(x + 0.4, SLAB + 4.6 * s, z - 0.3));
        });
        const busStop = q === 0 && ((i + j) % 3 + 3) % 3 === 0;
        if (busStop) {
          const [x, z] = at(-1.5, 12.2);
          box(metal, [3.4, 0.12, 1.4], [x, SLAB + 2.6, z], ry);
          [-1.6, 1.6].forEach((o) => { const [ox, oz] = turn(o, 0, q); box(metal, [0.1, 2.6, 0.1], [x + ox, SLAB + 1.3, z + oz], ry); });
          const [bx, bz] = turn(0, -0.55, q);
          box(glow, [3, 1.9, 0.08], [x + bx, SLAB + 1.4, z + bz], ry);
          box(wood, [2.6, 0.12, 0.45], [x - bx * 0.2, SLAB + 0.55, z - bz * 0.2], ry);
        } else {
          const [x, z] = at(0, 12.3);
          box(wood, [2, 0.1, 0.55], [x, SLAB + 0.5, z], ry);
          const [bx, bz] = turn(0, 0.28, q);
          box(wood, [2, 0.5, 0.08], [x + bx, SLAB + 0.8, z + bz], ry);
          [-0.85, 0.85].forEach((o) => { const [ox, oz] = turn(o, 0, q); box(metal, [0.08, 0.5, 0.5], [x + ox, SLAB + 0.25, z + oz], ry); });
        }
        const [x, z] = at(3.6, 12.4);
        metal.push(new THREE.CylinderGeometry(0.3, 0.26, 0.9, 10).translate(x, SLAB + 0.45, z));
      }
    }
    const tint = (list: THREE.BufferGeometry[], c: string) => list.map((g) => [g, c] as [THREE.BufferGeometry, string]);
    const solid = [...tint(pits, "#1c1610"), ...tint(trunks, "#4a3426"), ...tint(wood, "#8a5a34"), ...tint(metal, "#25363c")];
    return { solid: solid.length ? paint(solid) : null, leaves: bake(leaves), glow: bake(glow) };
  }, [grid, skip]);
  useDispose(built.solid, built.leaves, built.glow);
  return (
    <group>
      {built.solid ? <mesh geometry={built.solid}><meshStandardMaterial vertexColors roughness={0.8} metalness={0.15} /></mesh> : null}
      {built.leaves ? <mesh geometry={built.leaves}><meshStandardMaterial color="#2f8f5b" emissive="#0f5132" emissiveIntensity={0.45} roughness={0.85} flatShading /></mesh> : null}
      {built.glow ? <mesh geometry={built.glow}><meshBasicMaterial color="#7dd3fc" toneMapped={false} /></mesh> : null}
    </group>
  );
}

/* ───────────── Traffic lights at the crossroads (north–south and east–west take turns) ───────────── */

export function TrafficLights({ grid }: { grid: Grid }) {
  // All lenses in one mesh; each lens keeps its slot (group: 0 north–south, 1 east–west; colour: 0 red, 1 amber, 2 green) and is recoloured when the phase changes.
  const built = useMemo(() => {
    const housing: THREE.BufferGeometry[] = [], lenses: THREE.BufferGeometry[] = [], slots: number[] = [];
    const [i0, i1, j0, j1] = grid;
    for (let i = Math.max(i0 - 1, -5); i <= Math.min(i1, 4); i++) for (let j = j0 - 1; j <= j1; j++) {
      const cx = (i + 0.5) * P, cz = (j + 0.5) * P;
      const ax = cx + 6.4, az = cz - 7.8;
      box(housing, [0.22, 5.4, 0.22], [ax, SLAB + 2.7, az]); box(housing, [3.6, 0.16, 0.16], [ax - 1.8, SLAB + 5.2, az]); box(housing, [0.5, 1.5, 0.45], [ax - 3.4, SLAB + 4.5, az]);
      [0, 1, 2].forEach((k) => [-1, 1].forEach((sd) => { box(lenses, [0.32, 0.32, 0.04], [ax - 3.4, SLAB + 5 - k * 0.46, az + sd * 0.25]); slots.push(k); }));
      const bx = cx - 7.8, bz = cz + 6.4;
      box(housing, [0.22, 5.4, 0.22], [bx, SLAB + 2.7, bz]); box(housing, [0.16, 0.16, 3.6], [bx, SLAB + 5.2, bz - 1.8]); box(housing, [0.45, 1.5, 0.5], [bx, SLAB + 4.5, bz - 3.4]);
      [0, 1, 2].forEach((k) => [-1, 1].forEach((sd) => { box(lenses, [0.04, 0.32, 0.32], [bx + sd * 0.25, SLAB + 5 - k * 0.46, bz - 3.4]); slots.push(3 + k); }));
    }
    const lens = bake(lenses);
    if (lens) { const per = lens.attributes.position.count / slots.length; const vs = new Float32Array(lens.attributes.position.count); slots.forEach((sl, n) => vs.fill(sl, n * per, (n + 1) * per)); lens.setAttribute("slot", new THREE.BufferAttribute(vs, 1)); lens.setAttribute("color", new THREE.BufferAttribute(new Float32Array(lens.attributes.position.count * 3), 3)); }
    return { housing: bake(housing), lens };
  }, [grid]);
  useDispose(built.housing, built.lens);
  const phase = useRef(-1);
  const ON = useMemo(() => ["#ff3b3b", "#ffb020", "#3dff8a"].map((c) => new THREE.Color(c)), []);
  const OFF = useMemo(() => ["#3a1010", "#3a2a08", "#0c3a1e"].map((c) => new THREE.Color(c)), []);
  useFrame(({ clock }) => {
    const g = built.lens; if (!g) return;
    const t = clock.elapsedTime % 16, ns = t < 6 ? 2 : t < 8 ? 1 : 0, ew = t < 8 ? 0 : t < 14 ? 2 : 1, key = ns * 3 + ew;
    if (key === phase.current) return;
    phase.current = key;
    const slot = g.attributes.slot as THREE.BufferAttribute, col = g.attributes.color as THREE.BufferAttribute;
    for (let v = 0; v < slot.count; v++) { const sl = slot.getX(v), k = sl % 3, lit = sl < 3 ? k === ns : k === ew; const c = lit ? ON[k] : OFF[k]; col.setXYZ(v, c.r, c.g, c.b); }
    col.needsUpdate = true;
  });
  return (
    <group>
      {built.housing ? <mesh geometry={built.housing}><meshStandardMaterial color="#1a2327" metalness={0.5} roughness={0.5} /></mesh> : null}
      {built.lens ? <mesh geometry={built.lens}><meshBasicMaterial vertexColors toneMapped={false} /></mesh> : null}
    </group>
  );
}

/* ───────────── Buses (built here, facing +x like the hub cars) ───────────── */

export function Bus({ colour = "#14b8a6" }: { colour?: string }) {
  return (
    <group>
      <mesh position={[0, 1.75, 0]}><boxGeometry args={[10, 2.7, 2.5]} /><meshStandardMaterial color={colour} metalness={0.3} roughness={0.45} /></mesh>
      <mesh position={[0, 3.15, 0]}><boxGeometry args={[9.6, 0.2, 2.3]} /><meshStandardMaterial color="#e5eef0" roughness={0.6} /></mesh>
      <mesh position={[0.2, 2.25, 0]}><boxGeometry args={[8.6, 0.9, 2.54]} /><meshStandardMaterial color="#0b2530" emissive="#bfeaff" emissiveIntensity={0.55} roughness={0.2} /></mesh>
      <mesh position={[5.01, 2.2, 0]}><boxGeometry args={[0.04, 1.3, 2.1]} /><meshStandardMaterial color="#0b2530" emissive="#bfeaff" emissiveIntensity={0.4} /></mesh>
      <mesh position={[5.02, 2.95, 0]}><boxGeometry args={[0.04, 0.32, 1.6]} /><meshBasicMaterial color={NX.amber} toneMapped={false} /></mesh>
      <mesh position={[0, 1.05, 0]}><boxGeometry args={[10.02, 0.16, 2.54]} /><meshBasicMaterial color={NX.pale} toneMapped={false} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[5.02, 0.95, s * 0.9]}><boxGeometry args={[0.04, 0.22, 0.36]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={`r${s}`} position={[-5.02, 0.95, s * 0.9]}><boxGeometry args={[0.04, 0.22, 0.36]} /><meshBasicMaterial color="#ff3b3b" toneMapped={false} /></mesh>)}
      {[-3.4, 3.2].flatMap((x) => [-1, 1].map((s) => <mesh key={`${x}${s}`} position={[x, 0.5, s * 1.2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.5, 0.5, 0.3, 14]} /><meshStandardMaterial color="#111" roughness={0.9} /></mesh>))}
    </group>
  );
}

/* ───────────── The monorail: a loop above the streets with a three-car train ───────────── */

export function Monorail({ minX, maxX, minZ, maxZ, height = 22 }: { minX: number; maxX: number; minZ: number; maxZ: number; height?: number }) {
  const corners: [number, number][] = useMemo(() => [[minX, maxZ], [maxX, maxZ], [maxX, minZ], [minX, minZ]], [minX, maxX, minZ, maxZ]);
  const lengths = useMemo(() => corners.map((c, k) => { const n = corners[(k + 1) % 4]; return Math.hypot(n[0] - c[0], n[1] - c[1]); }), [corners]);
  const total = lengths.reduce((a, b) => a + b, 0);
  const built = useMemo(() => {
    const beam: THREE.BufferGeometry[] = [], pillars: THREE.BufferGeometry[] = [], strip: THREE.BufferGeometry[] = [];
    corners.forEach((c, k) => {
      const n = corners[(k + 1) % 4], len = lengths[k], mx = (c[0] + n[0]) / 2, mz = (c[1] + n[1]) / 2, alongX = Math.abs(n[0] - c[0]) > 1;
      box(beam, alongX ? [len + 1.4, 1.2, 1.4] : [1.4, 1.2, len + 1.4], [mx, height, mz]);
      [-1, 1].forEach((s) => box(strip, alongX ? [len, 0.1, 0.06] : [0.06, 0.1, len], [mx + (alongX ? 0 : s * 0.72), height - 0.3, mz + (alongX ? s * 0.72 : 0)]));
      for (let t = P / 2; t < len; t += P) {
        const x = c[0] + ((n[0] - c[0]) / len) * t, z = c[1] + ((n[1] - c[1]) / len) * t;
        box(pillars, [1, height, 1], [x, height / 2, z]);
        box(pillars, alongX ? [1.2, 0.8, 2.4] : [2.4, 0.8, 1.2], [x, height - 1, z]);
      }
    });
    return { solid: paint([...beam.map((g) => [g, "#1a3036"] as [THREE.BufferGeometry, string]), ...pillars.map((g) => [g, "#132a30"] as [THREE.BufferGeometry, string])]), strip: bake(strip) };
  }, [corners, lengths, height]);
  useDispose(built.solid, built.strip);
  // The three carriages are instanced: shell, windows, stripe (and the nose on the lead car) are one draw call each.
  const train = useMemo(() => ({
    shell: new THREE.BoxGeometry(8.8, 2.6, 2.6), windows: new THREE.BoxGeometry(8.2, 0.9, 2.64).translate(0, 0.35, 0), stripe: new THREE.BoxGeometry(8.82, 0.18, 2.64).translate(0, -0.75, 0),
    nose: mergeGeometries([new THREE.SphereGeometry(1, 16, 10, 0, Math.PI).scale(1.4, 1.3, 1.3).translate(4.4, 0, 0).toNonIndexed(), new THREE.BoxGeometry(0.3, 0.3, 1.4).translate(5.5, 0.2, 0).toNonIndexed()], false),
  }), []);
  useDispose(train.shell, train.windows, train.stripe, train.nose);
  const inst = useRef<(THREE.InstancedMesh | null)[]>([]);
  const m4 = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), v = useMemo(() => new THREE.Vector3(), []), one = useMemo(() => new THREE.Vector3(1, 1, 1), []), up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useFrame(({ clock }) => {
    const head = (clock.elapsedTime * 11) % total;
    for (let k = 0; k < 3; k++) {
      let s = (((head - k * 9.4) % total) + total) % total, e = 0;
      while (s > lengths[e]) { s -= lengths[e]; e = (e + 1) % 4; }
      const c = corners[e], n = corners[(e + 1) % 4], f = s / lengths[e];
      v.set(c[0] + (n[0] - c[0]) * f, height + 2.1, c[1] + (n[1] - c[1]) * f);
      q.setFromAxisAngle(up, Math.atan2(n[1] - c[1], -(n[0] - c[0])) + Math.PI / 2);
      m4.compose(v, q, one);
      inst.current.forEach((m, part) => { if (m && (part < 3 || k === 0)) m.setMatrixAt(part < 3 ? k : 0, m4); });
    }
    inst.current.forEach((m) => { if (m) m.instanceMatrix.needsUpdate = true; });
  });
  return (
    <group>
      <mesh geometry={built.solid}><meshStandardMaterial vertexColors metalness={0.6} roughness={0.4} /></mesh>
      {built.strip ? <mesh geometry={built.strip}><meshBasicMaterial color={NX.amber} toneMapped={false} /></mesh> : null}
      <instancedMesh ref={(m) => { inst.current[0] = m; }} args={[train.shell, undefined, 3]} frustumCulled={false}><meshStandardMaterial color="#e8f1f3" metalness={0.4} roughness={0.3} /></instancedMesh>
      <instancedMesh ref={(m) => { inst.current[1] = m; }} args={[train.windows, undefined, 3]} frustumCulled={false}><meshStandardMaterial color="#0b2530" emissive="#a5f3fc" emissiveIntensity={0.7} /></instancedMesh>
      <instancedMesh ref={(m) => { inst.current[2] = m; }} args={[train.stripe, undefined, 3]} frustumCulled={false}><meshBasicMaterial color={NX.teal} toneMapped={false} /></instancedMesh>
      <instancedMesh ref={(m) => { inst.current[3] = m; }} args={[train.nose, undefined, 1]} frustumCulled={false}><meshStandardMaterial color="#e8f1f3" metalness={0.4} roughness={0.3} /></instancedMesh>
    </group>
  );
}

/* ───────────── Maths billboards on the rooftops (one atlas, one draw call) ───────────── */

const ADS: [string, string, string, string][] = [
  ["TIMES TABLE TACOS", "7 × 8 = 56", "#f97316", "#7c2d12"],
  ["FRACTION PIZZA", "½ PRICE TODAY", "#ef4444", "#450a0a"],
  ["COUNT TO 100", "FUN RUN · SATURDAY", "#22c55e", "#052e16"],
  ["NEXUS FC", "3 + 4 = WIN!", "#3b82f6", "#0c1a4a"],
  ["PLACE VALUE PLAZA", "H · T · O", "#a855f7", "#2e1065"],
  ["SKIP COUNT SKATES", "2 · 4 · 6 · 8", "#ec4899", "#500724"],
  ["DOUBLE DONUTS", "6 + 6 = 12", "#eab308", "#422006"],
  ["ARRAY ARCADE", "4 × 5 = 20", "#14b8a6", "#042f2e"],
];
function adAtlas() {
  return canvasTexture(1024, 1024, (g) => {
    ADS.forEach(([title, sum, bright, deep], k) => {
      const x = (k % 2) * 512, y = Math.floor(k / 2) * 256;
      const grad = g.createLinearGradient(x, y, x + 512, y + 256); grad.addColorStop(0, deep); grad.addColorStop(1, bright);
      g.fillStyle = grad; g.fillRect(x, y, 512, 256);
      g.strokeStyle = "#ffffff"; g.lineWidth = 8; g.strokeRect(x + 10, y + 10, 492, 236);
      g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = `900 46px ${font}`; g.fillText(title, x + 256, y + 82);
      g.font = `900 70px ${font}`; g.shadowColor = "#000"; g.shadowBlur = 10; g.fillText(sum, x + 256, y + 170); g.shadowBlur = 0;
    });
  });
}
export function Billboards({ towers, extra = [] }: { towers: Tower[]; extra?: { at: V3; ry: number; w: number }[] }) {
  const tex = useMemo(() => adAtlas(), []);
  const built = useMemo(() => {
    const boards: THREE.BufferGeometry[] = [], frames: THREE.BufferGeometry[] = [];
    const add = (x: number, y: number, z: number, ry: number, w: number, k: number) => {
      const h = w / 2, g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv as THREE.BufferAttribute;
      const u0 = (k % 2) * 0.5, v0 = 1 - (Math.floor(k / 2) + 1) * 0.25;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * 0.5, v0 + uv.getY(i) * 0.25);
      boards.push(g.rotateY(ry).translate(x, y + h / 2 + 1.2, z));
      frames.push(new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.3).translate(0, 0, -0.2).rotateY(ry).translate(x, y + h / 2 + 1.2, z));
      [-0.35, 0.35].forEach((o) => frames.push(new THREE.BoxGeometry(0.3, 1.4, 0.3).translate(o * w, 0, -0.3).rotateY(ry).translate(x, y + 0.7, z)));
    };
    let k = 0;
    towers.forEach((t, i) => {
      const kind = t.kind ?? "box";
      if (Math.hypot(t.x, t.z + 50) > 200 || t.spire || t.h > 28 || t.h < 7 || !["box", "apart", "podium"].includes(kind) || hash01(i, 12.5) > 0.45) return;
      const ry = t.ry ?? 0, w = Math.min(t.w * 0.85, 12), fx = Math.sin(ry) * (t.d / 2 - 1.2), fz = Math.cos(ry) * (t.d / 2 - 1.2);
      add(t.x + fx, t.h + 0.7, t.z + fz, ry, w, k++ % ADS.length);
    });
    extra.forEach((e) => add(e.at[0], e.at[1], e.at[2], e.ry, e.w, k++ % ADS.length));
    return { boards: bake(boards), frames: bake(frames) };
  }, [towers, extra]);
  useDispose(tex, built.boards, built.frames);
  return (
    <group>
      {built.boards ? <mesh geometry={built.boards}><meshBasicMaterial map={tex} toneMapped={false} side={THREE.DoubleSide} /></mesh> : null}
      {built.frames ? <mesh geometry={built.frames}><meshStandardMaterial color="#1a2327" metalness={0.5} roughness={0.5} /></mesh> : null}
    </group>
  );
}

/* ───────────── The park: grass, paths, trees with fairy lights, a fountain and a playground ───────────── */

export function Park({ at }: { at: V3 }) {
  const jets = useRef<(THREE.Mesh | null)[]>([]);
  const built = useMemo(() => {
    const trunks: THREE.BufferGeometry[] = [], leaves: THREE.BufferGeometry[] = [], lights: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + 0.2, r = 7.2 + hash01(k, 4.2) * 2.4;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (Math.abs(x) < 1.6 || Math.abs(z) < 1.6) continue;
      const s = 0.9 + hash01(k, 4.4) * 0.6;
      trunks.push(new THREE.CylinderGeometry(0.18, 0.26, 3 * s, 6).translate(x, 1.5 * s, z));
      leaves.push(new THREE.IcosahedronGeometry(1.8 * s, 0).scale(1, 1.1, 1).translate(x, 3.8 * s, z));
      for (let l = 0; l < 6; l++) { const b = (l / 6) * Math.PI * 2; lights.push(new THREE.SphereGeometry(0.09, 5, 4).translate(x + Math.sin(b) * 1.75 * s, 3.3 * s + (l % 2) * 0.6, z + Math.cos(b) * 1.75 * s)); }
    }
    // Grass, paths, fountain basin and column, and the playground, all in one vertex-coloured mesh.
    const pg = (g: THREE.BufferGeometry) => g.translate(-0.8, 0, 0).rotateY(-Math.PI / 4).translate(6.2, 0, 6.2);
    const ground = paint([
      [new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2).translate(0, 0.03, 0), "#2f7a3e"],
      [new THREE.PlaneGeometry(2.6, 20).rotateX(-Math.PI / 2).translate(0, 0.05, 0), "#b9a98a"],
      [new THREE.PlaneGeometry(20, 2.6).rotateX(-Math.PI / 2).translate(0, 0.05, 0), "#b9a98a"],
      [new THREE.CircleGeometry(4.6, 32).rotateX(-Math.PI / 2).translate(0, 0.06, 0), "#b9a98a"],
      [new THREE.CylinderGeometry(3, 3.2, 0.8, 32).translate(0, 0.4, 0), "#cbd5d8"],
      [new THREE.CylinderGeometry(0.3, 0.5, 1.4, 10).translate(0, 1.4, 0), "#cbd5d8"],
      [new THREE.CircleGeometry(3, 24).rotateX(-Math.PI / 2).translate(6.2, 0.04, 6.2), "#f97316"],
      [pg(new THREE.BoxGeometry(1.4, 0.15, 1.4).translate(0, 1.2, 0)), "#facc15"],
      ...[[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].map(([x, z]) => [pg(new THREE.CylinderGeometry(0.07, 0.07, 1.2, 6).translate(x, 0.6, z)), "#3b82f6"] as [THREE.BufferGeometry, string]),
      [pg(new THREE.BoxGeometry(2.2, 0.1, 0.8).rotateZ(-0.6).translate(1.4, 0.65, 0)), "#ef4444"],
    ]);
    return { trunks: null, leaves: bake(leaves), lights: bake(lights), ground: mergeGeometries([ground, paint(trunks.map((g) => [g, "#4a3426"] as [THREE.BufferGeometry, string]))], false) };
  }, []);
  useDispose(built.leaves, built.lights, built.ground);
  const jetGeo = useMemo(() => mergeGeometries([0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * Math.PI * 2, r = k === 0 ? 0 : 1.6, h = k === 0 ? 3 : 1.6; return new THREE.CylinderGeometry(0.04, 0.16, h, 8, 1, true).translate(Math.sin(a) * r, h / 2, Math.cos(a) * r); }), false), []);
  useDispose(jetGeo);
  useFrame(({ clock }) => jets.current.forEach((m) => { if (m) m.scale.y = 0.8 + Math.sin(clock.elapsedTime * 3) * 0.2; }));
  return (
    <group position={[at[0], SLAB, at[2]]}>
      <mesh geometry={built.ground}><meshStandardMaterial vertexColors roughness={0.9} /></mesh>
      <mesh position={[0, 0.78, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[2.7, 32]} /><meshStandardMaterial color="#1e6f9f" emissive="#38bdf8" emissiveIntensity={0.6} roughness={0.1} metalness={0.3} /></mesh>
      <mesh ref={(m) => { jets.current[0] = m; }} geometry={jetGeo} position={[0, 0.8, 0]}><meshBasicMaterial color="#bae6fd" transparent opacity={0.7} toneMapped={false} /></mesh>
      {built.leaves ? <mesh geometry={built.leaves}><meshStandardMaterial color="#3a9d63" emissive="#14532d" emissiveIntensity={0.4} roughness={0.85} flatShading /></mesh> : null}
      {built.lights ? <mesh geometry={built.lights}><meshBasicMaterial color={NX.warm} toneMapped={false} /></mesh> : null}
    </group>
  );
}

/* ───────────── Nexus Arena (Level 3+) ───────────── */

export function Arena({ at }: { at: V3 }) {
  const sign = useMemo(() => canvasTexture(1024, 96, (g, w, h) => {
    g.fillStyle = "#04161a"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#99f6e4"; g.font = `900 64px ${font}`; g.textAlign = "center"; g.textBaseline = "middle";
    for (let k = 0; k < 2; k++) g.fillText("NEXUS ARENA · NUMBER CUP", (k + 0.5) * (w / 2), h / 2);
  }, { repeat: [2, 1] }), []);
  const masts = useMemo(() => {
    const posts: THREE.BufferGeometry[] = [], heads: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4, x = Math.sin(a) * 12.5, z = Math.cos(a) * 12.5; posts.push(new THREE.BoxGeometry(0.5, 14, 0.5).translate(x, 7, z)); heads.push(new THREE.BoxGeometry(2.4, 1.2, 0.4).rotateY(a).translate(x, 14.2, z)); }
    return { posts: mergeGeometries(posts, false), heads: mergeGeometries(heads, false) };
  }, []);
  useDispose(sign, masts.posts, masts.heads);
  return (
    <group position={[at[0], SLAB, at[2]]}>
      <mesh position={[0, 3.5, 0]}><cylinderGeometry args={[11, 11.4, 7, 40]} /><meshStandardMaterial color="#1a2c32" metalness={0.5} roughness={0.4} /></mesh>
      <mesh position={[0, 5.6, 0]}><cylinderGeometry args={[11.05, 11.05, 1.6, 40, 1, true]} /><meshBasicMaterial map={sign} toneMapped={false} /></mesh>
      <mesh position={[0, 7, 0]} scale={[1, 0.42, 1]}><sphereGeometry args={[11, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#1d4a56" metalness={0.8} roughness={0.15} transparent opacity={0.85} /></mesh>
      <mesh position={[0, 7, 0]} scale={[1.002, 0.422, 1.002]}><sphereGeometry args={[11, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color={NX.teal} wireframe toneMapped={false} /></mesh>
      <mesh geometry={masts.posts}><meshStandardMaterial color="#25363c" metalness={0.6} roughness={0.4} /></mesh>
      <mesh geometry={masts.heads}><meshBasicMaterial color="#f8fafc" toneMapped={false} /></mesh>
    </group>
  );
}

/* ───────────── Building site with a turning tower crane (Level 1+: the city is still growing) ───────────── */

export function BuildingSite({ at }: { at: V3 }) {
  const jib = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.MeshBasicMaterial>(null);
  const built = useMemo(() => {
    const concrete: THREE.BufferGeometry[] = [], steel: THREE.BufferGeometry[] = [], fence: THREE.BufferGeometry[] = [];
    for (let f = 0; f < 4; f++) {
      box(concrete, [14, 0.4, 12], [-2, f * 4 + 0.2, 0]);
      if (f < 3) [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => box(concrete, [0.6, 4, 0.6], [-2 + sx * 6.5, f * 4 + 2.2, sz * 5.5])));
    }
    for (let y = 0; y < 34; y += 2) {
      box(steel, [0.12, 2, 0.12], [7, y + 1, -1.2]); box(steel, [0.12, 2, 0.12], [8.6, y + 1, -1.2]); box(steel, [0.12, 2, 0.12], [7, y + 1, 0.4]); box(steel, [0.12, 2, 0.12], [8.6, y + 1, 0.4]);
      box(steel, [1.6, 0.1, 0.1], [7.8, y, -1.2]); box(steel, [1.6, 0.1, 0.1], [7.8, y, 0.4]); box(steel, [0.1, 0.1, 1.6], [7, y, -0.4]); box(steel, [0.1, 0.1, 1.6], [8.6, y, -0.4]);
    }
    for (let k = -10; k <= 10; k += 2) [-1, 1].forEach((s) => { box(fence, [1.8, 1.4, 0.08], [k, 0.7, s * 10.6]); box(fence, [0.08, 1.4, 1.8], [s * 10.6, 0.7, k]); });
    const t = (list: THREE.BufferGeometry[], c: string) => list.map((g) => [g, c] as [THREE.BufferGeometry, string]);
    return { solid: paint([...t(concrete, "#8a9599"), ...t(steel, "#fbd22e"), ...t(fence, "#fb8a2e")]) };
  }, []);
  useDispose(built.solid);
  useFrame(({ clock }) => {
    if (jib.current) jib.current.rotation.y = Math.sin(clock.elapsedTime * 0.12) * 1.4;
    if (beacon.current) beacon.current.color.set(Math.sin(clock.elapsedTime * 3) > 0 ? "#ff3b3b" : "#3a0d0d");
  });
  return (
    <group position={[at[0], SLAB, at[2]]}>
      <mesh geometry={built.solid}><meshStandardMaterial vertexColors emissive="#3a2a08" emissiveIntensity={0.6} roughness={0.75} metalness={0.2} /></mesh>
      <group ref={jib} position={[7.8, 34, -0.4]}>
        <mesh position={[-8, 0.5, 0]}><boxGeometry args={[28, 1, 1]} /><meshStandardMaterial color="#facc15" emissive="#a16207" emissiveIntensity={0.35} /></mesh>
        <mesh position={[5.5, -0.6, 0]}><boxGeometry args={[3, 1.6, 2]} /><meshStandardMaterial color="#64748b" /></mesh>
        <mesh position={[0, -0.8, 1.2]}><boxGeometry args={[1.6, 1.6, 1.4]} /><meshStandardMaterial color="#0b2530" emissive="#fde68a" emissiveIntensity={0.6} /></mesh>
        <mesh position={[-18, -7, 0]}><cylinderGeometry args={[0.04, 0.04, 14, 4]} /><meshBasicMaterial color="#cbd5e1" /></mesh>
        <mesh position={[-18, -14.4, 0]}><boxGeometry args={[6, 0.4, 0.6]} /><meshStandardMaterial color="#ef4444" /></mesh>
        <mesh position={[-21.5, 1.3, 0]}><boxGeometry args={[0.5, 0.5, 0.5]} /><meshBasicMaterial ref={beacon} color="#ff3b3b" toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

/* ───────────── Food carts with striped umbrellas and glowing menus ───────────── */

const CART_COLOURS = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#ec4899"];
export function FoodCarts({ spots }: { spots: { at: V3; ry: number }[] }) {
  const built = useMemo(() => {
    const body: [THREE.BufferGeometry, string][] = [], glow: THREE.BufferGeometry[] = [];
    spots.forEach((sp, k) => {
      const c = CART_COLOURS[k % CART_COLOURS.length];
      const at = (g: THREE.BufferGeometry) => g.rotateY(sp.ry).translate(sp.at[0], SLAB, sp.at[2]);
      body.push([at(new THREE.BoxGeometry(2.2, 1.1, 1.1).translate(0, 0.85, 0)), "#e5e7eb"], [at(new THREE.BoxGeometry(2.22, 0.3, 0.02).translate(0, 0.85, 0.56)), c]);
      [-0.8, 0.8].forEach((x) => body.push([at(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 12).rotateZ(Math.PI / 2).translate(x, 0.25, 0.4)), "#111111"]));
      body.push([at(new THREE.CylinderGeometry(0.04, 0.04, 2, 6).translate(0, 1.9, -0.3)), "#d1d5db"]);
      for (let q = 0; q < 8; q++) body.push([at(new THREE.ConeGeometry(1.5, 0.6, 3, 1, true, 0, (Math.PI * 2) / 8).rotateY((q / 8) * Math.PI * 2).translate(0, 2.9, -0.3)), q % 2 ? "#ffffff" : c]);
      glow.push(at(new THREE.BoxGeometry(1.4, 0.5, 0.06).translate(0, 1.55, 0.3)));
    });
    return { body: paint(body), glow: mergeGeometries(glow, false) };
  }, [spots]);
  useDispose(built.body, built.glow);
  return (
    <group>
      <mesh geometry={built.body}><meshStandardMaterial vertexColors side={THREE.DoubleSide} emissive="#ffffff" emissiveIntensity={0.06} roughness={0.55} /></mesh>
      <mesh geometry={built.glow}><meshBasicMaterial color="#fef3c7" toneMapped={false} /></mesh>
    </group>
  );
}

/* ───────────── The Fog over the WHOLE city: one shader, each puff knows the week it clears ───────────── */

export type FogSite = { x: number; z: number; from: number; to: number; weight?: number };
const FOG_VERTEX = `uniform float uTime;uniform float uWeeks;uniform float uScale;attribute float aClear;attribute float aSeed;attribute float aSize;varying float vA;varying float vSeed;
void main(){vec3 p=position;p.x+=sin(uTime*.12+aSeed*40.)*3.;p.z+=cos(uTime*.09+aSeed*25.)*2.;p.y+=sin(uTime*.25+aSeed*13.)*.6;
vec4 mv=modelViewMatrix*vec4(p,1.);float d=-mv.z;float alive=1.-smoothstep(aClear-.5,aClear,uWeeks);
vA=alive*smoothstep(3.,22.,d)*(1.-smoothstep(420.,640.,d))*(.6+.4*fract(aSeed*7.13));vSeed=aSeed;
gl_PointSize=aSize*uScale/max(d,1.);gl_Position=projectionMatrix*mv;}`;
const FOG_FRAGMENT = `uniform sampler2D uMap;uniform float uOpacity;varying float vA;varying float vSeed;
void main(){vec4 t=texture2D(uMap,gl_PointCoord);vec3 c=mix(vec3(.40,.24,.78),vec3(.58,.46,.90),step(.7,vSeed));float a=t.a*vA*uOpacity;if(a<.003)discard;gl_FragColor=vec4(c,a);}`;

export function CityFog({ bounds, sites, weeks, step = 8 }: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number }; sites: FogSite[]; weeks: number; step?: number }) {
  const dot = useMemo(() => softDotTexture(), []);
  const geo = useMemo(() => {
    const pos: number[] = [], clear: number[] = [], seed: number[] = [], size: number[] = [];
    let k = 0;
    for (let x = bounds.minX - 20; x <= bounds.maxX + 20; x += step) for (let z = bounds.minZ - 30; z <= bounds.maxZ + 20; z += step) {
      for (let q = 0; q < 2; q++, k++) {
        const px = x + (hash01(k, 1.1) - 0.5) * step, pz = z + (hash01(k, 1.2) - 0.5) * step;
        let best = sites[0], bd = Infinity;
        sites.forEach((s) => { const d = Math.hypot(px - s.x, pz - s.z) * (s.weight ?? 1); if (d < bd) { bd = d; best = s; } });
        const frac = THREE.MathUtils.clamp(Math.hypot(px - best.x, pz - best.z) / 80, 0, 1);
        const tall = hash01(k, 1.5) < 0.12;
        pos.push(px, tall ? 6 + hash01(k, 1.3) * 26 : 0.5 + Math.pow(hash01(k, 1.3), 1.8) * 14, pz);
        clear.push(best.from - 1 + (best.to - best.from + 1) * (0.18 + 0.82 * frac));
        seed.push(hash01(k, 1.4));
        size.push(tall ? 28 : 15 + hash01(k, 1.6) * 12);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aClear", new THREE.Float32BufferAttribute(clear, 1));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
    g.setAttribute("aSize", new THREE.Float32BufferAttribute(size, 1));
    return g;
  }, [bounds, sites, step]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uWeeks: { value: weeks }, uScale: { value: 400 }, uMap: { value: dot }, uOpacity: { value: 0.24 } }), [dot]); // eslint-disable-line react-hooks/exhaustive-deps
  useDispose(dot, geo);
  useFrame(({ gl }, delta) => {
    uniforms.uTime.value += delta;
    uniforms.uWeeks.value = THREE.MathUtils.damp(uniforms.uWeeks.value, weeks, 1.4, delta);
    uniforms.uScale.value = gl.domElement.height * 0.5;
  });
  return <points geometry={geo} frustumCulled={false} renderOrder={5}><shaderMaterial uniforms={uniforms} vertexShader={FOG_VERTEX} fragmentShader={FOG_FRAGMENT} transparent depthWrite={false} /></points>;
}

/* ───────────── Lost power-ups: a find-them challenge across the city ───────────── */

export const POWER_UP_TYPES = [
  { name: "Speed Boost", emoji: "⚡", colour: "#a3e635" },
  { name: "Shield", emoji: "🛡️", colour: "#38bdf8" },
  { name: "Double Gems", emoji: "💎", colour: "#f472b6" },
  { name: "Magnet", emoji: "🧲", colour: "#f87171" },
  { name: "Star Power", emoji: "⭐", colour: "#fbbf24" },
] as const;

function iconTexture(k: number) {
  return canvasTexture(128, 128, (g) => {
    g.translate(64, 64); g.fillStyle = "#ffffff"; g.strokeStyle = "#ffffff"; g.lineJoin = "round"; g.lineCap = "round";
    const poly = (pts: number[][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    switch (k) {
      case 0: poly([[10, -50], [-26, 6], [-2, 6], [-12, 50], [26, -8], [2, -8]]); break;
      case 1: poly([[0, -46], [36, -32], [32, 10], [0, 46], [-32, 10], [-36, -32]]); break;
      case 2: poly([[-36, -16], [-18, -38], [18, -38], [36, -16], [0, 40]]); break;
      case 3: g.lineWidth = 20; g.beginPath(); g.arc(0, -2, 26, Math.PI, 0); g.lineTo(26, 34); g.moveTo(-26, -2); g.lineTo(-26, 34); g.stroke(); break;
      default: poly(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 20 : 48; return [Math.cos(a) * r, Math.sin(a) * r]; }));
    }
  });
}

function PowerUp({ at, type, collected, onCollect, player }: { at: V3; type: number; collected: boolean; onCollect: () => void; player?: React.MutableRefObject<{ x: number; z: number }> }) {
  const group = useRef<THREE.Group>(null);
  const orb = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const pop = useRef(collected ? 1 : 0);
  const sent = useRef(collected);
  const icon = useMemo(() => iconTexture(type), [type]);
  useDispose(icon);
  const colour = POWER_UP_TYPES[type].colour;
  useFrame(({ clock, camera }, delta) => {
    const g = group.current, o = orb.current; if (!g || !o) return;
    // Far away only the ground ring and light beam show (fewer draw calls); the orb appears as you get close.
    o.visible = Math.hypot(camera.position.x - at[0], camera.position.z - at[2]) < 70;
    if (!collected && player && !sent.current && Math.hypot(player.current.x - at[0], player.current.z - at[2]) < 2.6) { sent.current = true; onCollect(); }
    pop.current = collected ? Math.min(1, pop.current + delta * 2.2) : 0;
    const t = clock.elapsedTime;
    o.position.y = 1.9 + Math.sin(t * 2 + at[0]) * 0.3 + pop.current * 4;
    o.rotation.y = t * 1.5;
    o.scale.setScalar(collected ? Math.max(0.001, (1 + pop.current * 1.5) * (1 - pop.current)) : 1 + Math.sin(t * 4) * 0.06);
    if (ring.current) ring.current.rotation.z = t * 0.8;
    g.visible = pop.current < 1;
  });
  return (
    <group ref={group} position={at} scale={1.35} onClick={(e) => { e.stopPropagation(); if (!collected && !sent.current) { sent.current = true; onCollect(); } }}>
      <mesh ref={ring} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.1, 1.5, 6]} /><meshBasicMaterial color={colour} transparent opacity={0.85} toneMapped={false} /></mesh>
      <LightBeam at={[0, 0, 0]} colour={colour} width={0.28} height={30} />
      <group ref={orb}>
        <mesh><sphereGeometry args={[1.05, 24, 16]} /><meshStandardMaterial color="#0b1d22" emissive={colour} emissiveIntensity={0.35} transparent opacity={0.55} roughness={0.1} metalness={0.3} depthWrite={false} /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.3, 0.09, 8, 40]} /><meshBasicMaterial color={colour} toneMapped={false} /></mesh>
        <sprite scale={[1.5, 1.5, 1]} renderOrder={6}><spriteMaterial map={icon} color={colour} toneMapped={false} depthTest={false} /></sprite>
      </group>
    </group>
  );
}

export function PowerUps({ spots, found, onFind, player }: { spots: { at: V3; type: number }[]; found: boolean[]; onFind: (i: number) => void; player?: React.MutableRefObject<{ x: number; z: number }> }) {
  return <>{spots.map((s, i) => <PowerUp key={i} at={s.at} type={s.type} collected={found[i]} onCollect={() => onFind(i)} player={player} />)}</>;
}

/* ───────────── Wayfinding: a flowing arrow path, a beacon and the week banners ───────────── */

export function WayPath({ points, colour }: { points: [number, number][]; colour: string }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(0, 0.75); s.lineTo(0.8, -0.15); s.lineTo(0.45, -0.35); s.lineTo(0, 0.15); s.lineTo(-0.45, -0.35); s.lineTo(-0.8, -0.15); s.closePath();
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
  }, []);
  const marks = useMemo(() => {
    const out: { x: number; z: number; ry: number; d: number }[] = [];
    let dist = 0;
    for (let k = 0; k < points.length - 1; k++) {
      const [ax, az] = points[k], [bx, bz] = points[k + 1], len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bx - ax), -(bz - az));
      for (let t = 1.2; t < len; t += 2.2) out.push({ x: ax + ((bx - ax) * t) / len, z: az + ((bz - az) * t) / len, ry, d: dist + t });
      dist += len;
    }
    return out;
  }, [points]);
  useDispose(geo);
  const m4 = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), sc = useMemo(() => new THREE.Vector3(), []), ps = useMemo(() => new THREE.Vector3(), []), up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useFrame(({ clock }) => {
    const m = mesh.current; if (!m) return;
    marks.forEach((k, i) => {
      const wave = 0.55 + 0.45 * Math.max(0, Math.sin(k.d * 0.35 - clock.elapsedTime * 5));
      q.setFromAxisAngle(up, k.ry); sc.setScalar(0.7 + wave * 0.5); ps.set(k.x, SLAB + 0.08, k.z);
      m.setMatrixAt(i, m4.compose(ps, q, sc));
    });
    m.instanceMatrix.needsUpdate = true;
  });
  if (!marks.length) return null;
  return <instancedMesh key={marks.length} ref={mesh} args={[geo, undefined, marks.length]} frustumCulled={false}><meshBasicMaterial color={colour} transparent opacity={0.9} toneMapped={false} depthWrite={false} /></instancedMesh>;
}

export function Beacon({ at, colour }: { at: V3; colour: string }) {
  const marker = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (marker.current) { marker.current.position.y = at[1] + 26 + Math.sin(clock.elapsedTime * 2) * 1.2; marker.current.rotation.y = clock.elapsedTime * 1.2; } });
  return (
    <group>
      <LightBeam at={at} colour={colour} width={2.6} height={240} />
      <LightBeam at={at} colour="#ffffff" width={0.8} height={240} />
      <group ref={marker} position={[at[0], at[1] + 26, at[2]]}>
        <mesh scale={[2.2, 3.2, 2.2]} rotation={[Math.PI, 0, 0]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={2.2} flatShading toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

export type BannerState = "locked" | "available" | "current" | "completed";
const BANNER_BADGE: Record<BannerState, string> = { locked: "LOCKED", available: "OPEN", current: "▶ GO HERE", completed: "✓ RESTORED" };

/** Every district gate and its week banner baked together: frames, light strips (with the gears), locked bars, glowing fields and one banner texture sheet. */
export type GateSpec = { at: V3; ry: number; colour: string; state: BannerState; name: string; weeksLabel: string };
export function GateSet({ gates }: { gates: GateSpec[] }) {
  const field = useRef<THREE.MeshBasicMaterial>(null);
  const atlas = useMemo(() => canvasTexture(640, 300 * Math.max(1, gates.length), (g, w) => {
    gates.forEach((gt, k) => {
      g.save(); g.translate(0, k * 300);
      const edge = gt.state === "locked" ? "#64748b" : gt.state === "completed" ? "#34d399" : gt.colour;
      g.fillStyle = "rgba(3,14,18,0.94)"; g.beginPath(); g.roundRect(6, 6, w - 12, 288, 34); g.fill();
      g.lineWidth = 12; g.strokeStyle = edge; g.stroke();
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillStyle = gt.state === "locked" ? "#94a3b8" : edge; g.font = `900 104px ${font}`; g.fillText(gt.weeksLabel, w / 2, 98);
      g.fillStyle = "#f8fafc"; g.font = `900 44px ${font}`; g.fillText(gt.name, w / 2, 182);
      const badge = BANNER_BADGE[gt.state];
      g.font = `900 34px ${font}`; const bw = g.measureText(badge).width + 44;
      g.fillStyle = gt.state === "locked" ? "#334155" : edge; g.beginPath(); g.roundRect(w / 2 - bw / 2, 220, bw, 52, 26); g.fill();
      g.fillStyle = gt.state === "locked" ? "#cbd5e1" : "#04201d"; g.fillText(badge, w / 2, 247);
      g.restore();
    });
  }), [gates]);
  const built = useMemo(() => {
    const frame: THREE.BufferGeometry[] = [], strips: [THREE.BufferGeometry, string][] = [], bars: THREE.BufferGeometry[] = [], fields: [THREE.BufferGeometry, string][] = [], faces: THREE.BufferGeometry[] = [];
    const rows = Math.max(1, gates.length);
    gates.forEach((gt, k) => {
      const at = (g: THREE.BufferGeometry) => g.rotateY(gt.ry).translate(...gt.at);
      const on = gt.state !== "locked", c = gt.state === "completed" ? "#34d399" : on ? gt.colour : "#3f5560";
      frame.push(at(new THREE.BoxGeometry(12, 0.4, 5).translate(0, 0.2, 0)), at(new THREE.BoxGeometry(11, 1.4, 2.4).translate(0, 10.2, 0)));
      [-1, 1].forEach((sd) => {
        frame.push(at(new THREE.BoxGeometry(2.2, 10, 2.6).translate(sd * 4.4, 5, 0)), at(new THREE.ConeGeometry(1.5, 1.6, 4).rotateY(Math.PI / 4).translate(sd * 4.4, 10.6, 0)), at(new THREE.BoxGeometry(0.2, 1.6, 0.2).translate(sd * 4.6, 12.2, 0)));
        strips.push([at(new THREE.BoxGeometry(0.14, 8.6, 1.6).translate(sd * 4.4 - sd * 1.12, 5, 0)), c], [at(gearGeometry(0.9).translate(sd * 4.4, 7.6, 1.32)), c]);
      });
      strips.push([at(new THREE.BoxGeometry(9.5, 0.16, 0.05).translate(0, 10.2, 1.22)), c]);
      if (!on) [2, 4, 6, 8].forEach((y) => bars.push(at(new THREE.BoxGeometry(6.6, 0.25, 0.25).translate(0, y, 0.3))));
      fields.push([at(new THREE.PlaneGeometry(6.6, 9.4).translate(0, 4.9, 0)), new THREE.Color(c).multiplyScalar(on ? 1 : 0.2).getStyle()]);
      // Banner: front and back faces, each mapped to this gate's row of the texture sheet.
      [0, Math.PI].forEach((r) => {
        const f = new THREE.PlaneGeometry(10.6, 5), uv = f.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (k + 1) / rows + uv.getY(i) / rows);
        faces.push(at(f.translate(0, 0, 0.12).rotateY(r).translate(0, 15.4, 0)));
      });
    });
    const flat = (list: THREE.BufferGeometry[]) => (list.length ? mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)), false) : null);
    return { frame: flat(frame), strips: strips.length ? paint(strips) : null, bars: flat(bars), fields: fields.length ? paint(fields) : null, faces: flat(faces) };
  }, [gates]);
  useDispose(atlas, built.frame, built.strips, built.bars, built.fields, built.faces);
  useFrame(({ clock }) => { if (field.current) field.current.opacity = 0.38 + Math.sin(clock.elapsedTime * 2) * 0.08; });
  return (
    <group>
      {built.frame ? <mesh geometry={built.frame}><meshStandardMaterial color={NX.metal} metalness={0.6} roughness={0.4} /></mesh> : null}
      {built.strips ? <mesh geometry={built.strips}><meshBasicMaterial vertexColors toneMapped={false} /></mesh> : null}
      {built.bars ? <mesh geometry={built.bars}><meshStandardMaterial color="#c2410c" emissive="#c2410c" emissiveIntensity={0.4} /></mesh> : null}
      {built.fields ? <mesh geometry={built.fields}><meshBasicMaterial ref={field} vertexColors transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh> : null}
      {built.faces ? <mesh geometry={built.faces}><meshBasicMaterial map={atlas} transparent toneMapped={false} /></mesh> : null}
    </group>
  );
}
export function GateBanner({ name, weeksLabel, colour, state }: { name: string; weeksLabel: string; colour: string; state: BannerState }) {
  const tex = useMemo(() => canvasTexture(640, 300, (g, w, h) => {
    const edge = state === "locked" ? "#64748b" : state === "completed" ? "#34d399" : colour;
    g.fillStyle = "rgba(3,14,18,0.94)"; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 34); g.fill();
    g.lineWidth = 12; g.strokeStyle = edge; g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = state === "locked" ? "#94a3b8" : edge; g.font = `900 104px ${font}`; g.fillText(weeksLabel, w / 2, 98);
    g.fillStyle = "#f8fafc"; g.font = `900 44px ${font}`; g.fillText(name, w / 2, 182);
    const badge = BANNER_BADGE[state];
    g.font = `900 34px ${font}`; const bw = g.measureText(badge).width + 44;
    g.fillStyle = state === "locked" ? "#334155" : edge; g.beginPath(); g.roundRect(w / 2 - bw / 2, 220, bw, 52, 26); g.fill();
    g.fillStyle = state === "locked" ? "#cbd5e1" : "#04201d"; g.fillText(badge, w / 2, 247);
  }), [name, weeksLabel, colour, state]);
  useDispose(tex);
  const geo = useMemo(() => ({
    faces: mergeGeometries([new THREE.PlaneGeometry(10.6, 5).translate(0, 0, 0.12), new THREE.PlaneGeometry(10.6, 5).rotateY(Math.PI).translate(0, 0, -0.12)], false),
    posts: mergeGeometries([-1, 1].map((sd) => new THREE.BoxGeometry(0.2, 1.6, 0.2).translate(sd * 4.6, -3.2, 0)), false),
  }), []);
  useDispose(geo.faces, geo.posts);
  return (
    <group position={[0, 15.4, 0]}>
      <mesh geometry={geo.faces}><meshBasicMaterial map={tex} transparent toneMapped={false} /></mesh>
      <mesh geometry={geo.posts}><meshStandardMaterial color={NX.metal} /></mesh>
    </group>
  );
}

/* ───────────── Instanced traffic: every car, bus and hover car in a few draw calls (iPad budget) ───────────── */

export type FleetHandle = { set: (i: number, x: number, y: number, z: number, ry: number) => void; commit: () => void };
type FleetKind = "car" | "bus" | "hover";
const geo = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false); parts.forEach((p) => p.dispose()); return g; };
const B3 = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** Headlights (white) and tail lights (red) as one vertex-coloured geometry. */
function lightsGeo(head: THREE.BufferGeometry[], tail: THREE.BufferGeometry[]) { return paint([...head.map((g) => [g, "#fff7e0"] as [THREE.BufferGeometry, string]), ...tail.map((g) => [g, "#ff3b3b"] as [THREE.BufferGeometry, string])]); }
function fleetGeometries(kind: FleetKind) {
  if (kind === "car") return {
    paint: geo([B3(4.2, 0.62, 1.9, 0, 0.66, 0), B3(2.1, 0.12, 1.62, -0.25, 1.58, 0), B3(0.9, 0.16, 1.86, 1.65, 1.02, 0)]),
    glass: geo([B3(2.3, 0.55, 1.7, -0.25, 1.25, 0)]),
    tyres: geo([-1.35, 1.35].flatMap((x) => [-0.86, 0.86].map((z) => new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12).rotateX(Math.PI / 2).translate(x, 0.36, z)))),
    lights: lightsGeo([B3(0.06, 0.18, 0.42, 2.11, 0.74, -0.62), B3(0.06, 0.18, 0.42, 2.11, 0.74, 0.62)], [B3(0.06, 0.18, 0.42, -2.11, 0.76, -0.62), B3(0.06, 0.18, 0.42, -2.11, 0.76, 0.62)]),
  };
  if (kind === "bus") return {
    paint: geo([B3(10, 2.7, 2.5, 0, 1.75, 0), B3(9.6, 0.2, 2.3, 0, 3.15, 0)]),
    glass: geo([B3(8.6, 0.9, 2.54, 0.2, 2.25, 0), B3(0.04, 1.3, 2.1, 5.01, 2.2, 0)]),
    tyres: geo([-3.4, 3.2].flatMap((x) => [-1.2, 1.2].map((z) => new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12).rotateX(Math.PI / 2).translate(x, 0.5, z)))),
    lights: lightsGeo([B3(0.04, 0.22, 0.36, 5.02, 0.95, -0.9), B3(0.04, 0.22, 0.36, 5.02, 0.95, 0.9), B3(0.04, 0.32, 1.6, 5.02, 2.95, 0), B3(10.02, 0.16, 2.54, 0, 1.05, 0)], [B3(0.04, 0.22, 0.36, -5.02, 0.95, -0.9), B3(0.04, 0.22, 0.36, -5.02, 0.95, 0.9)]),
  };
  return {
    paint: geo([new THREE.CapsuleGeometry(0.8, 2.2, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.5, 0.6)]),
    glass: geo([new THREE.CapsuleGeometry(0.75, 2, 3, 8).rotateZ(Math.PI / 2).scale(1, 0.08, 0.55).translate(0, -0.45, 0)]),
    tyres: null,
    lights: lightsGeo([new THREE.SphereGeometry(0.16, 6, 5).translate(1.8, 0, 0)], [new THREE.SphereGeometry(0.14, 6, 5).translate(-1.8, 0, 0)]),
  };
}

export function Fleet({ kind, colours, handle }: { kind: FleetKind; colours: string[]; handle: React.MutableRefObject<FleetHandle | null> }) {
  const count = colours.length;
  const g = useMemo(() => fleetGeometries(kind), [kind]);
  useDispose(g.paint, g.glass, g.tyres, g.lights);
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const m4 = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), pos = useMemo(() => new THREE.Vector3(), []), one = useMemo(() => new THREE.Vector3(1, 1, 1), []), up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useEffect(() => {
    const paint = meshes.current[0];
    if (paint) { colours.forEach((c, i) => paint.setColorAt(i, new THREE.Color(c))); if (paint.instanceColor) paint.instanceColor.needsUpdate = true; }
    handle.current = {
      set: (i, x, y, z, ry) => { q.setFromAxisAngle(up, ry); pos.set(x, y, z); m4.compose(pos, q, one); meshes.current.forEach((m) => m?.setMatrixAt(i, m4)); },
      commit: () => meshes.current.forEach((m) => { if (m) m.instanceMatrix.needsUpdate = true; }),
    };
    return () => { handle.current = null; };
  }, [colours, handle, m4, q, pos, one, up]);
  if (!count) return null;
  const parts: [THREE.BufferGeometry | null, React.ReactNode][] = [
    [g.paint, <meshStandardMaterial key="p" color="#ffffff" metalness={kind === "hover" ? 0.8 : 0.45} roughness={0.32} />],
    [g.glass, kind === "car" ? <meshStandardMaterial key="g" color="#0b1820" emissive="#7dd3fc" emissiveIntensity={0.12} metalness={0.6} roughness={0.15} /> : kind === "bus" ? <meshStandardMaterial key="g" color="#0b2530" emissive="#bfeaff" emissiveIntensity={0.55} roughness={0.2} /> : <meshBasicMaterial key="g" color={NX.cyan} toneMapped={false} />],
    [g.tyres, <meshStandardMaterial key="t" color="#111111" roughness={0.9} />],
    [g.lights, <meshBasicMaterial key="h" vertexColors toneMapped={false} />],
  ];
  return <>{parts.map(([geom, mat], k) => (geom ? <instancedMesh key={k} ref={(m) => { meshes.current[k] = m; }} args={[geom, undefined, count]} frustumCulled={false}>{mat}</instancedMesh> : null))}</>;
}
