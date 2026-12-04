"use client";
// Pattern Peaks INSIDE the mountain.
// - Roof caps: rock ceilings over every hall, passage and gallery, their tops shaped like the mountain's
//   surface, so from outside the mountain stays whole and from inside you are deep under it.
// - The delve map: a small texture saying how deep inside the mountain each spot is, where the ceiling and
//   floor are and where fire light pools. Lit materials read it (PeaksKit), so the halls are dark and
//   forge-lit wherever you look from, with no point lights.
// - The Great Door: a monumental doorway carved into the mountain face, with colossal pillars, a stepped
//   doorhead, number-pattern panels, a tessellation relief and fire bowls up a stepped approach.
// - The Great Hall: two rows of colossal square pillars under stone beams, lanterns on long chains, molten
//   channels, high ledges with doors cut into the walls, and a bridge on a column rising out of the chasm.
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { hash01, rememberBuilds } from "@/components/world3d/three-build-utils";
import { Bake, Baked, DELVE_U, M4, groundTint, MOODS, makeTerrainMaterial, scaleUV, uvBox, usePeaksMats } from "./PeaksKit";
import { Sparks } from "./PeaksLife";
import { addBeam, addBrazier, addCrystalVein, addHangingLantern, addRailing, addScaffold, framer } from "./peaksBuild";
import { APPROACH, CHASM, HALL, PP, type GateStyle, type Spec, type V3 } from "./peaksLayout";
import { BEAM_Y, BRAZIER_Z, FACE_Z, GATE_ROOF, LANTERN_X, PILLAR_X, PILLAR_Z, TIER, WALL_FIRE_Z, capGeometry, delveTexture, pillarSize } from "./peaksDelveMap";

/** A level's roof caps, built once per door style, their tops tinted like the mountain round them (grass, ash, alpine meadow) so they blend in. */
const tintedCaps = rememberBuilds((gate: GateStyle) => {
  const g = capGeometry(gate), p = g.attributes.position as THREE.BufferAttribute, col = g.attributes.color as THREE.BufferAttribute, c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { groundTint(p.getX(i), p.getZ(i), p.getY(i), c); col.setXYZ(i, c.r, c.g, c.b); }
  return g;
});

export function RoofCaps({ spec }: { spec: Spec }) {
  const m = usePeaksMats();
  const geo = useMemo(() => tintedCaps(spec.gate), [spec.gate]);
  useEffect(() => () => geo.dispose(), [geo]);
  const mat = useMemo(() => { const t = makeTerrainMaterial(m, MOODS[spec.sky].snowLine); t.side = THREE.DoubleSide; return t; }, [m, spec.sky]);
  useEffect(() => () => mat.dispose(), [mat]);
  return <mesh geometry={geo} material={mat} />;
}

/** Each level's delve map, painted once. */
const delveMap = rememberBuilds(delveTexture);
/** Points every lit material at this level's delve map. */
export function useDelve(spec: Spec) {
  const tex = useMemo(() => delveMap(spec), [spec]);
  useEffect(() => { DELVE_U.tDelve.value = tex; }, [tex]);
}

/* ───────────── The stepped approach and the passage through the mountain wall ───────────── */

/** The stair up to the dais, the raised passage floor and the stair down into the hall (all levels). */
export function buildApproach(b: Bake, tier: number) {
  const A = APPROACH, run = (A.z0 - A.z1) / A.steps;
  for (let k = 0; k < A.steps; k++) {
    const top = (k + 1) * A.rise, zc = A.z0 - (k + 0.5) * run, h = top + 1;
    b.add(k % 2 ? "stone" : "darkStone", uvBox(A.half * 2, h, run + 0.02, [4, 4]), M4(0, top - h / 2, zc));
    // Stepped cheek walls either side.
    [-1, 1].forEach((s) => b.add("dressed", uvBox(1.6, h + 1.1, run + 0.02, [8, 8]), M4(s * (A.half + 0.8), -1 + (h + 1.1) / 2, zc)));
  }
  // The dais and the raised passage floor (patterned tiles), with a kerb of dark stone along the front.
  b.add("stone", uvBox(A.half * 2, A.top + 1, A.z1 - A.inner, [4, 4]), M4(0, (A.top - 1) / 2, (A.z1 + A.inner) / 2));
  b.add("floorTile", scaleUV(new THREE.PlaneGeometry(A.half * 2, A.z1 - A.inner).rotateX(-Math.PI / 2), (A.half * 2) / 8, (A.z1 - A.inner) / 8), M4(0, A.top + 0.03, (A.z1 + A.inner) / 2));
  b.add("darkStone", uvBox(A.half * 2 + 3.2, 0.5, 0.8), M4(0, 0.25, A.z0 + 0.4));
  // Down into the hall.
  const hrun = (A.inner - A.hallEnd) / A.steps;
  for (let k = 0; k < A.steps; k++) {
    const top = A.top - (k + 1) * A.rise, zc = A.inner - (k + 0.5) * hrun, h = top + A.rise + 1;
    if (top + A.rise > 0.05) b.add(k % 2 ? "stone" : "darkStone", uvBox(A.hallHalf * 2, h, hrun + 0.02, [4, 4]), M4(0, top + A.rise - h / 2, zc));
    [-1, 1].forEach((s) => b.add("dressed", uvBox(1.4, A.top + 1.6 - k * A.rise, hrun + 0.02, [8, 8]), M4(s * (A.hallHalf + 0.7), (A.top + 1.6 - k * A.rise) / 2, zc)));
  }
  if (tier === 0) return;
  // The passage walls: dressed stone, pilasters, a frieze and lanterns.
  const H = GATE_ROOF[(["mine", "carved", "grand", "kingdom"] as const)[tier]];
  [-1, 1].forEach((s) => {
    const x = s * 8.2, cz = (FACE_Z - 9 + A.inner) / 2, L = FACE_Z - 9 - A.inner;
    b.add("dressed", uvBox(0.8, H, L, [8, 8]), M4(x, H / 2, cz));
    b.add("frieze", scaleUV(new THREE.PlaneGeometry(L, 1.3), L / 12, 0.87), M4(x - s * 0.41, A.top + 5, cz, s > 0 ? -Math.PI / 2 : Math.PI / 2));
    for (let z = FACE_Z - 11; z > A.inner; z -= 6) {
      b.add("pillar", uvBox(1.4, H - A.top, 1.6, [4, 6]), M4(x - s * 0.7, A.top + (H - A.top) / 2, z));
      addHangingLantern(b, x - s * 2.2, H - 1, z, 3.5);
    }
  });
}

/* ───────────── The Great Door ───────────── */

function gateSignTexture(solved: boolean) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 160;
  const g = c.getContext("2d")!;
  g.fillStyle = "#2a2522"; g.fillRect(0, 0, 1024, 160);
  g.strokeStyle = "#b08a3e"; g.lineWidth = 10; g.strokeRect(8, 8, 1008, 144);
  // Triangle numbers as dot triangles: 1, 3, 6, 10, 15, then the missing one.
  [1, 2, 3, 4, 5, 6].forEach((rows, i) => {
    const cx = 100 + i * 165, last = i === 5;
    if (last && !solved) { g.fillStyle = "#e9d5ff"; g.font = "900 110px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "#b98cff"; g.shadowBlur = 16; g.fillText("?", cx, 86); g.shadowBlur = 0; return; }
    const step = Math.min(22, 118 / rows);
    for (let r = 0; r < rows; r++) for (let k = 0; k <= r; k++) {
      g.beginPath(); g.arc(cx + (k - r / 2) * step, 22 + (r + 0.5) * step, step * 0.34, 0, Math.PI * 2);
      g.fillStyle = i % 2 ? "#ffd36a" : "#5fffc0"; g.shadowColor = g.fillStyle; g.shadowBlur = 10; g.fill();
    }
    g.shadowBlur = 0;
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** The door carved into the mountain face (Level 4 up). */
function buildDoor(style: GateStyle) {
  const b = new Bake(), T = TIER[style], gold = style === "kingdom", F = FACE_Z, D = APPROACH.top, H = GATE_ROOF[style], W = 8;
  const TOP = 74, trim = gold ? "gold" : "brass";
  const sparks: V3[] = [];
  // The façade mass, flush with the cliff (dressed stone), left and right of the door and over it. The west
  // side leaves the cart tunnel open.
  b.add("dressed", uvBox(11.2, TOP, 9, [8, 8]), M4(-32.4, TOP / 2, F - 4.5));
  b.add("dressed", uvBox(13.2, TOP, 9, [8, 8]), M4(-14.6, TOP / 2, F - 4.5));
  b.add("dressed", uvBox(5.6, TOP - 7.4, 9, [8, 8]), M4(-24, 7.4 + (TOP - 7.4) / 2, F - 4.5));
  b.add("dressed", uvBox(30, TOP, 9, [8, 8]), M4(23, TOP / 2, F - 4.5));
  b.add("dressed", uvBox(W * 2, TOP - H, 9, [8, 8]), M4(0, H + (TOP - H) / 2, F - 4.5));
  // Plinth: two stepped courses along the foot of the face.
  for (const [x0, x1] of [[-38, -27.2], [-20.8, -11], [11, 38]]) {
    b.add("darkStone", uvBox(x1 - x0, 2.4, 2, [4, 4]), M4((x0 + x1) / 2, 1.2, F + 1));
    b.add("stone", uvBox(x1 - x0, 1.2, 3.4, [4, 4]), M4((x0 + x1) / 2, 0.6, F + 1.7));
  }
  b.add("frieze", scaleUV(new THREE.PlaneGeometry(76, 1.6), 76 / 12, 1.07), M4(0, 10.5, F + 0.03));
  // Stepped doorhead: the opening narrows in three steps to its top (inside, the passage is full height).
  for (let k = 0; k < 3; k++) [-1, 1].forEach((s) => {
    const wd = 2 * (k + 1), y = H - 6 + 2 * k;
    b.add("dressed", uvBox(wd, 2, 4.4, [8, 8]), M4(s * (W - wd / 2), y + 1, F - 2.2));
    b.add("glowEmerald", uvBox(0.18, 0.18, 0.2), M4(s * (W - wd), y + 0.05, F + 0.05));
    b.add("glowEmerald", uvBox(0.18, 2, 0.2), M4(s * (W - wd), y + 1, F + 0.05));
    b.add("glowEmerald", uvBox(2, 0.18, 0.2), M4(s * (W - wd + 1), y + 0.05, F + 0.05));
  });
  [-1, 1].forEach((s) => b.add("glowEmerald", uvBox(0.22, H - 6 - D, 0.22), M4(s * (W - 0.05), D + (H - 6 - D) / 2, F + 0.12)));
  // Three receding frames round the opening.
  for (let k = 0; k < 3; k++) {
    const ox = W + 0.7 + k * 1.3, oh = H + 0.8 + k * 1.3, dz = 0.6 + (2 - k) * 0.7, key = k === 1 ? "darkStone" : "dressed";
    [-1, 1].forEach((s) => b.add(key, uvBox(1.3, oh - D, dz * 2, [8, 8]), M4(s * ox, D + (oh - D) / 2, F)));
    b.add(key, uvBox(ox * 2 + 1.3, 1.3, dz * 2, [8, 8]), M4(0, oh + 0.65, F));
  }
  // The pattern over the door (triangle numbers, the last one missing until the Fog is beaten) sits on a
  // lintel block; above it a great tessellation in relief.
  b.add("darkStone", uvBox(24, 5, 1.6, [4, 4]), M4(0, H + 6.2, F + 0.8));
  const tY0 = H + 10, tY1 = Math.min(H + 26, 60);
  b.add("dressed", uvBox(23.6, tY1 - tY0 + 2.4, 1.2, [8, 8]), M4(0, (tY0 + tY1) / 2, F + 0.6));
  b.add("tess", scaleUV(new THREE.PlaneGeometry(21, tY1 - tY0), 21 / 6, (tY1 - tY0) / 6), M4(0, (tY0 + tY1) / 2, F + 1.22));
  b.add(trim, uvBox(22, 0.3, 0.3), M4(0, tY0, F + 1.3)); b.add(trim, uvBox(22, 0.3, 0.3), M4(0, tY1, F + 1.3));
  // Colossal pillars either side of the door, engaged in the face.
  const pillar = (x: number, s: number, h: number, z: number) => {
    for (let k = 0; k < 3; k++) b.add(k === 1 ? "darkStone" : "dressed", uvBox(s + 3 - k, 1.1, s + 3 - k, [8, 8]), M4(x, 0.55 + k * 1.1, z));
    b.add("pillar", uvBox(s, h - 3.3, s, [4, 6]), M4(x, 3.3 + (h - 3.3) / 2, z));
    for (const y of [16, 16 + (h - 20) * 0.55]) {
      b.add(gold ? "gold" : "darkStone", uvBox(s + 0.3, 0.35, s + 0.3), M4(x, y - 1.2, z)); b.add(gold ? "gold" : "darkStone", uvBox(s + 0.3, 0.35, s + 0.3), M4(x, y + 1.2, z));
      [0, Math.PI / 2, -Math.PI / 2].forEach((a) => b.add("frieze", scaleUV(new THREE.PlaneGeometry(s, 1.6), s / 12, 1.07, a), M4(x + Math.sin(a) * (s / 2 + 0.03), y, z + Math.cos(a) * (s / 2 + 0.03), a)));
    }
    for (let k = 0; k < 4; k++) b.add(k % 2 ? "darkStone" : "dressed", uvBox(s + 1 + k * 1.3, 1.5, s + 1 + k * 1.3, [8, 8]), M4(x, h + 0.75 + k * 1.5, z));
  };
  [-1, 1].forEach((s) => pillar(s * 15.5, 7, 58, F + 1.6));
  if (T >= 2) [-1, 1].forEach((s) => pillar(s * 33.5, 5, 50, F + 1.2));
  // Number-pattern panels between the pillars.
  [-1, 1].forEach((s) => {
    const x = s * 24.2, y0 = 14, y1 = 50;
    b.add("darkStone", uvBox(8.6, y1 - y0 + 1.6, 0.8, [4, 4]), M4(x, (y0 + y1) / 2, F + 0.3));
    b.add("runes", new THREE.PlaneGeometry(7.4, y1 - y0), M4(x, (y0 + y1) / 2, F + 0.72));
    b.add(trim, uvBox(8.2, 0.26, 0.3), M4(x, y0 - 0.3, F + 0.8)); b.add(trim, uvBox(8.2, 0.26, 0.3), M4(x, y1 + 0.3, F + 0.8));
  });
  // Entablature across the whole face, and the stepped crown over it with the realm's great gem.
  b.add("dressed", uvBox(80, 2.6, 4, [8, 8]), M4(0, 64.3, F + 1.2));
  b.add("frieze", scaleUV(new THREE.PlaneGeometry(80, 1.8), 80 / 12, 1.2, 0.25), M4(0, 64.3, F + 3.22));
  b.add("darkStone", uvBox(82, 1.4, 5, [4, 4]), M4(0, 66.3, F + 1.2));
  b.add("dressed", uvBox(84, 2, 6, [8, 8]), M4(0, 68, F + 0.6));
  if (gold) b.add("gold", uvBox(82.2, 0.3, 5.1), M4(0, 65.6, F + 1.2));
  for (let k = 0; k < 6; k++) b.add(k % 2 ? "darkStone" : "dressed", uvBox(54 - k * 8.6, 3, 10 - k, [8, 8]), M4(0, 70.5 + k * 3, F - 3.6));
  b.add(trim, new THREE.OctahedronGeometry(3.4, 0).scale(1, 1.35, 0.45), M4(0, 80.5, F + 0.2));
  b.add("glowEmerald", new THREE.TorusGeometry(4.8, 0.22, 4, 4), M4(0, 80.5, F + 0.1, 0, 0, Math.PI / 4));
  // Side doors: the cart tunnel (west) and a sealed carved door (east).
  [-1, 1].forEach((s) => {
    const x = s * 24, put = framer(b, x, 0, F, 0);
    for (let k = 0; k < 3; k++) {
      const ox = 2.9 + k * 0.7, oh = 7.4 + k * 0.7, dz = 0.4 + (2 - k) * 0.35;
      [-1, 1].forEach((t) => put(k === 1 ? "darkStone" : "dressed", uvBox(0.7, oh, dz * 2, [8, 8]), t * ox, oh / 2, 0));
      put(k === 1 ? "darkStone" : "dressed", uvBox(ox * 2 + 0.7, 0.7, dz * 2, [8, 8]), 0, oh + 0.35, 0);
    }
    put(trim, new THREE.OctahedronGeometry(0.6, 0).scale(1, 1.3, 0.4), 0, 9.9, 1.2);
    if (s > 0) {
      put("door", new THREE.PlaneGeometry(5.6, 7.4), 0, 3.7, -0.3);
      put("iron", uvBox(5.8, 0.3, 0.3), 0, 2.2, -0.15); put("iron", uvBox(5.8, 0.3, 0.3), 0, 5.4, -0.15);
    }
    sparks.push(addBrazier(b, x + s * 4.6, 0, F + 2.4));
  });
  // The great doors stand open against the passage walls.
  [-1, 1].forEach((s) => {
    const x = s * (W - 0.7), hgt = H - 6.2 - D, cz = F - 6;
    b.add("iron", uvBox(0.9, hgt, 8.4, [2, 2]), M4(x, D + hgt / 2, cz));
    for (let y = D + 2.5; y < D + hgt - 1; y += 4) b.add(trim, uvBox(1.1, 0.5, 8), M4(x, y, cz));
    b.add("frieze", scaleUV(new THREE.PlaneGeometry(7.6, 1.5), 7.6 / 12, 1), M4(x - s * 0.47, D + hgt * 0.55, cz, s > 0 ? -Math.PI / 2 : Math.PI / 2));
  });
  // Fire: great bowls on stepped plinths at the foot of the stair, and on the dais by the door.
  [-1, 1].forEach((s) => {
    const x = s * 14.2, z = 12.5;
    b.add("darkStone", uvBox(4.4, 1, 4.4, [4, 4]), M4(x, 0.5, z)); b.add("dressed", uvBox(3.2, 4, 3.2, [8, 8]), M4(x, 3, z)); b.add("darkStone", uvBox(4, 0.7, 4, [4, 4]), M4(x, 5.35, z));
    sparks.push(addBrazier(b, x, 5.7, z, true));
    sparks.push(addBrazier(b, s * 9.6, D, -10.6, true));
  });
  return { geos: b.build(), sparks };
}

export function GreatDoor({ style, solved }: { style: GateStyle; solved: boolean }) {
  const built = useMemo(() => buildDoor(style), [style]);
  const sparks = useMemo(() => built.sparks, [built]);
  const sign = useMemo(() => gateSignTexture(solved), [solved]);
  useEffect(() => () => sign.dispose(), [sign]);
  const H = GATE_ROOF[style];
  return (
    <group>
      <Baked geos={built.geos} />
      <Sparks at={sparks} per={10} />
      <mesh position={[0, H + 6.2, FACE_Z + 1.62]}><planeGeometry args={[24, 3.75]} /><meshBasicMaterial map={sign} toneMapped={false} /></mesh>
      <pointLight position={[0, 9, 6]} color="#ffa050" intensity={90} distance={60} decay={1.5} />
    </group>
  );
}
/* ───────────── The Great Hall ───────────── */


/** A door cut into a rock wall: stepped frame, plank door, a lit window and a lantern. */
function addRockDoor(b: Bake, x: number, y: number, z: number, ry: number, seed: number, gold: boolean) {
  const put = framer(b, x, y, z, ry);
  put("door", new THREE.PlaneGeometry(2, 3.1), 0, 1.55, 0.06);
  for (let k = 0; k < 3; k++) {
    const ox = 1.25 + k * 0.4, oh = 3.5 + k * 0.4, dz = 0.25 + (2 - k) * 0.15;
    [-1, 1].forEach((s) => put(k === 1 ? "darkStone" : "dressed", uvBox(0.4, oh, dz * 2, [8, 8]), s * ox, oh / 2, 0));
    put(k === 1 ? "darkStone" : "dressed", uvBox(ox * 2 + 0.4, 0.4, dz * 2, [8, 8]), 0, oh + 0.2, 0);
  }
  put(gold ? "gold" : "brass", new THREE.OctahedronGeometry(0.3, 0).scale(1, 1.3, 0.5), 0, 4.75, 0.3);
  const side = hash01(seed, 1) > 0.5 ? 1 : -1;
  put("window", new THREE.PlaneGeometry(1.1, 1.3), side * 3.4, 2.1, 0.06);
  put("dressed", uvBox(1.6, 0.25, 0.4), side * 3.4, 1.3, 0.2);
  put("glowWarm", uvBox(0.32, 0.45, 0.32), -side * 2.4, 2.9, 0.5);
  put("iron", uvBox(0.06, 0.06, 0.5), -side * 2.4, 3.3, 0.25);
}

/** A ledge high on a hall wall: a slab on stepped corbels, a stone parapet and doors cut into the rock. */
function addLedge(b: Bake, wallX: number, face: 1 | -1, z0: number, z1: number, y: number, doors: boolean, gold: boolean, seed: number) {
  const len = Math.abs(z1 - z0), cz = (z0 + z1) / 2, D = 3.4, ry = face > 0 ? Math.PI / 2 : -Math.PI / 2;
  b.add("stone", uvBox(D, 0.9, len, [4, 4]), M4(wallX + face * D / 2, y - 0.45, cz));
  b.add("darkStone", uvBox(0.5, 0.5, len), M4(wallX + face * (D - 0.1), y - 1.1, cz));
  for (let z = Math.min(z0, z1) + 2; z < Math.max(z0, z1); z += 4.5) for (let k = 0; k < 3; k++) b.add("dressed", uvBox(D - 0.4 - k * 0.9, 1, 1.2, [8, 8]), M4(wallX + face * (D - 0.4 - k * 0.9) / 2, y - 1.4 - k, z));
  addRailing(b, [wallX + face * (D - 0.25), z0], [wallX + face * (D - 0.25), z1], () => y, "stone", 2.4);
  if (doors) for (let z = Math.min(z0, z1) + 5; z < Math.max(z0, z1) - 3; z += 9.5) addRockDoor(b, wallX + face * 0.05, y, z, ry, seed + z, gold);
  for (let z = Math.min(z0, z1) + 9.5; z < Math.max(z0, z1); z += 9.5) addHangingLantern(b, wallX + face * 2.2, y + 6, z, 1.6);
}

/** A colossal square pillar: a tall stepped base, a chevron shaft with glowing pattern bands, a stepped capital. */
function addHallPillar(b: Bake, x: number, z: number, s: number, h: number, gold: boolean) {
  for (let k = 0; k < 3; k++) b.add(k === 1 ? "darkStone" : "dressed", uvBox(s + 2.6 - k * 0.9, 1.2, s + 2.6 - k * 0.9, [8, 8]), M4(x, 0.6 + k * 1.2, z));
  const shaft = h - 3.6 - 6;
  b.add("pillar", uvBox(s, shaft, s, [4, 6]), M4(x, 3.6 + shaft / 2, z));
  // One glowing band of shapes at eye level; plain stone rings higher up, fading into the dark.
  b.add(gold ? "gold" : "darkStone", uvBox(s + 0.3, 0.3, s + 0.3), M4(x, 8, z)); b.add(gold ? "gold" : "darkStone", uvBox(s + 0.3, 0.3, s + 0.3), M4(x, 10, z));
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; b.add("frieze", scaleUV(new THREE.PlaneGeometry(s, 1.5), s / 12, 1, k * 0.25), M4(x + Math.sin(a) * (s / 2 + 0.03), 9, z + Math.cos(a) * (s / 2 + 0.03), a)); }
  for (const y of [22, 34]) b.add("darkStone", uvBox(s + 0.4, 0.8, s + 0.4), M4(x, y, z));
  const top = 3.6 + shaft;
  for (let k = 0; k < 4; k++) b.add(k % 2 ? "darkStone" : "dressed", uvBox(s + 0.8 + k * 1.1, 1.5, s + 0.8 + k * 1.1, [8, 8]), M4(x, top + 0.75 + k * 1.5, z));
}

/** Everything in the Great Hall except the floor, the chasm bridge and the landmarks. */
export function buildHall(b: Bake, spec: Spec, braziers: V3[]) {
  const stone = spec.pillars !== "timber", gold = spec.gold, s = pillarSize(spec.pillars);
  const z0 = HALL.maxZ - 0.5, wallH = stone ? 44 : 20;
  // Walls: dressed stone with pilasters and pattern bands, in front of the raw rock.
  [[HALL.minX, 1], [HALL.maxX, -1]].forEach(([x, f]) => {
    const face = f as 1 | -1, ry = face > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const [a, c] of [[z0, CHASM.maxZ + 0.5], [CHASM.minZ - 0.5, -140]]) {
      const len = a - c, cz = (a + c) / 2;
      b.add("dressed", uvBox(1.6, wallH, len, [8, 8]), M4(x - face * 0.4, wallH / 2, cz));
      b.add("frieze", scaleUV(new THREE.PlaneGeometry(len, 1.6), len / 12, 1.07), M4(x + face * 0.42, 6.5, cz, ry));
      if (stone) {
        b.add("frieze", scaleUV(new THREE.PlaneGeometry(len, 1.6), len / 12, 1.07, 0.5), M4(x + face * 0.42, 40, cz, ry));
        for (let z = a - 7; z > c; z -= 14) {
          b.add("pillar", uvBox(1.6, wallH, 3, [4, 6]), M4(x + face * 0.6, wallH / 2, z));
          b.add("darkStone", uvBox(2.4, 1.4, 3.8), M4(x + face * 0.9, wallH - 0.7, z));
        }
      }
    }
  });
  // The front wall (round the passage) and the back wall (between the gallery mouths).
  const H = GATE_ROOF[spec.gate];
  [-1, 1].forEach((sx) => b.add("dressed", uvBox(HALL.maxX - 8.6, 56, 1.6, [8, 8]), M4(sx * (8.6 + (HALL.maxX - 8.6) / 2), 28, HALL.maxZ - 0.6)));
  b.add("dressed", uvBox(17.2, 56 - H, 1.6, [8, 8]), M4(0, H + (56 - H) / 2, HALL.maxZ - 0.6));
  b.add("frieze", scaleUV(new THREE.PlaneGeometry(68, 1.6), 68 / 12, 1.07), M4(0, H + 3, HALL.maxZ - 1.42, Math.PI));
  b.add("dressed", uvBox(52, 56, 2, [8, 8]), M4(0, 28, HALL.minZ + 0.4));
  if (stone) {
    b.add("tess", scaleUV(new THREE.PlaneGeometry(30, 18), 5, 3), M4(0, 30, HALL.minZ + 1.42));
    b.add(gold ? "gold" : "brass", uvBox(31, 0.4, 0.4), M4(0, 21, HALL.minZ + 1.5)); b.add(gold ? "gold" : "brass", uvBox(31, 0.4, 0.4), M4(0, 39, HALL.minZ + 1.5));
  }
  b.add("frieze", scaleUV(new THREE.PlaneGeometry(52, 1.6), 52 / 12, 1.07), M4(0, 12, HALL.minZ + 1.42));
  // Pillars, beams and lanterns.
  if (stone) {
    PILLAR_Z.forEach((z) => PILLAR_X.forEach((x) => { addHallPillar(b, x, z, s, BEAM_Y, gold); braziers.push(addBrazier(b, x - Math.sign(x) * (s / 2 + 1.4), 0, z, true)); }));
    PILLAR_Z.forEach((z) => addBeam(b, HALL.minX, HALL.maxX, z, BEAM_Y + 0.4, 3.4, gold));
    for (const [za, zb] of [[PILLAR_Z[0], PILLAR_Z[2]], [PILLAR_Z[3], PILLAR_Z[4]]]) PILLAR_X.forEach((x) => b.add("stone", uvBox(3, 2.6, za - zb, [4, 4]), M4(x, BEAM_Y + 1.7, (za + zb) / 2)));
    PILLAR_Z.forEach((z) => LANTERN_X.forEach((x, k) => addHangingLantern(b, x, BEAM_Y + 0.4, z, 18 + (k % 3) * 4)));
  } else {
    // The young mine: timber props and scaffolds in a raw cavern.
    PILLAR_Z.forEach((z) => {
      PILLAR_X.forEach((x) => { b.add("timber", uvBox(0.9, 12, 0.9, [2, 2]), M4(x, 6, z)); b.add("timber", uvBox(3.6, 0.7, 1, [2, 2]), M4(x, 11.8, z)); });
      b.add("timber", uvBox(HALL.maxX - HALL.minX, 1.2, 1.2, [2, 2]), M4(0, 12.6, z));
      addScaffold(b, 0, 0, z - 3, 0, 6, 9);
      LANTERN_X.forEach((x) => addHangingLantern(b, x, 12, z, 2.4));
    });
  }
  // Molten channels down the hall, under iron grates.
  if (spec.channels) [[-40, CHASM.maxZ + 1.4], [CHASM.minZ - 1.4, -150]].forEach(([za, zb]) => [-7, 7].forEach((x) => {
    const len = za - zb, cz = (za + zb) / 2;
    b.add("lava", new THREE.PlaneGeometry(1.3, len).rotateX(-Math.PI / 2), M4(x, 0.07, cz));
    b.add("grate", scaleUV(new THREE.PlaneGeometry(1.5, len).rotateX(-Math.PI / 2), 1, len / 1.5), M4(x, 0.16, cz));
    [-1, 1].forEach((k) => b.add("darkStone", uvBox(0.45, 0.3, len), M4(x + k * 0.95, 0.15, cz)));
  }));
  BRAZIER_Z.forEach((z) => [-4.2, 4.2].forEach((x) => braziers.push(addBrazier(b, x, 0, z))));
  WALL_FIRE_Z.forEach((z) => [-31, 31].forEach((x) => braziers.push(addBrazier(b, x, 0, z, true))));
  // High ledges with doors cut into the walls (more of them as the kingdom grows).
  const levels = spec.hallDoors ? [15, 29] : stone ? [15] : [];
  levels.forEach((y, k) => [[HALL.minX, 1], [HALL.maxX, -1]].forEach(([x, f]) => {
    addLedge(b, x, f as 1 | -1, z0 - 4, CHASM.maxZ + 3, y, spec.hallDoors || k === 0, gold, 300 + k * 50 + (f > 0 ? 0 : 25));
    addLedge(b, x, f as 1 | -1, CHASM.minZ - 3, -138, y, spec.hallDoors || k === 0, gold, 400 + k * 50 + (f > 0 ? 0 : 25));
  }));
  // Crystal veins high in the walls and down the chasm.
  for (let k = 0; k < 8; k++) {
    const z = -40 - k * 14; if (z > CHASM.minZ - 3 && z < CHASM.maxZ + 3) continue;
    addCrystalVein(b, [HALL.minX + 0.4, 36 + hash01(k, 1) * 5, z], Math.PI, 8, k * 9, k % 3 === 0);
    addCrystalVein(b, [HALL.maxX - 0.4, 35 + hash01(k, 2) * 5, z - 6], 0, 8, k * 13 + 5, k % 2 === 0);
  }
  for (let k = 0; k < 10; k++) addCrystalVein(b, [-32 + k * 7, -14 - hash01(k, 7) * 50, CHASM.maxZ - 0.4], Math.PI / 2, 7, k * 17, k % 2 === 1);
  for (let k = 0; k < 10; k++) addCrystalVein(b, [-30 + k * 7, -20 - hash01(k, 8) * 50, CHASM.minZ + 0.4], -Math.PI / 2, 7, k * 19, k % 2 === 0);
}

/** The chasm: the bridge's great column rising from the depths, lower bridges far below, chains and lava. */
export function buildChasm(b: Bake, spec: Spec, braziers: V3[]) {
  const mid = (CHASM.minZ + CHASM.maxZ) / 2, depth = CHASM.floor;
  b.add("lava", new THREE.PlaneGeometry(84, CHASM.maxZ - CHASM.minZ + 4).rotateX(-Math.PI / 2), M4(0, depth + 1.5, mid));
  // The column under the bridge.
  const colH = -depth - 1.4;
  b.add("pillar", uvBox(7, colH, 7, [4, 6]), M4(0, depth + colH / 2, mid));
  for (let k = 0; k < 4; k++) b.add(k % 2 ? "darkStone" : "dressed", uvBox(7.6 + k * 1.2, 1.2, 7.6 + k * 1.2, [8, 8]), M4(0, -2.6 - (3 - k) * 1.2, mid));
  for (let y = -12; y > depth + 6; y -= 16) {
    b.add(spec.gold ? "gold" : "darkStone", uvBox(7.4, 0.4, 7.4), M4(0, y, mid));
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; b.add("frieze", scaleUV(new THREE.PlaneGeometry(7, 1.5), 7 / 12, 1, k * 0.25), M4(Math.sin(a) * 3.53, y - 1.2, mid + Math.cos(a) * 3.53, a)); }
  }
  // Lower bridges far below, each with lanterns, and chains hanging into the dark.
  ([[-17, -30, 3], [15, -56, 2.6]] as const).forEach(([x, y, half]) => {
    for (let z = CHASM.maxZ + 1; z > CHASM.minZ - 1; z -= 1.2) b.add("stone", uvBox(half * 2, 1, 1.24, [4, 4]), M4(x, y - 0.5 + Math.sin(((z - CHASM.maxZ - 1) / (CHASM.minZ - CHASM.maxZ - 2)) * Math.PI) * 1.2, z));
    [-1, 1].forEach((s) => b.add("darkStone", uvBox(0.4, 0.8, CHASM.maxZ - CHASM.minZ + 2), M4(x + s * (half - 0.2), y + 0.9, mid)));
    b.add("darkStone", uvBox(half * 2 - 0.6, 2.4, 8), M4(x, y - 2.4, mid));
    [-1, 1].forEach((s) => addHangingLantern(b, x + s * (half - 0.3), y + 2.4, mid + s * 4, 0.6));
  });
  for (const x of [-9, 9]) for (const z of [mid - 4, mid + 4]) { const len = 26 + hash01(x * z, 3) * 16; b.add("iron", uvBox(0.16, len, 0.16), M4(x * 0.62, -len / 2, z)); b.add("glowWarm", uvBox(0.4, 0.55, 0.4), M4(x * 0.62, -len - 0.3, z)); }
  // Piers with braziers at each end of the main bridge.
  [[-6.2, CHASM.maxZ + 1.5], [6.2, CHASM.maxZ + 1.5], [-6.2, CHASM.minZ - 1.5], [6.2, CHASM.minZ - 1.5]].forEach(([x, z]) => { b.add("dressed", uvBox(2.4, 6, 2.4, [8, 8]), M4(x, 3, z)); braziers.push(addBrazier(b, x, 6, z)); });
}

export { PP };
