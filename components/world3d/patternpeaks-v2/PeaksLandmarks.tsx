"use client";
// Pattern Peaks' big pieces of carved stonework.
// - The Great Gate in the north cliff.
// - The four district landmarks that come back to life as their weeks are finished:
//   the Sequence Stair, the Ruleworks forge-mill, the Balance Gate and the star observatory.
// - The Great Forge (the finale) for each level.
// - The district entrance arches with their week banners, beacons, floating number cubes and flags.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import { Bake, Baked, M4, Spray, bannerTexture, delveShader, ribbon, scaleUV, uvBox, usePeaksMats } from "./PeaksKit";
import { addBeam, addBrazier, addCrystalCluster, addHangingLantern, addLamp, addPillar, addRubble, framer } from "./peaksBuild";
import { APPROACH, MILLRACE, PP, heightAt, type Finale, type GateLook, type PeaksLevel, type V3 } from "./peaksLayout";

const font = "ui-rounded, system-ui, sans-serif";

/* ───────────── Number cubes ───────────── */

const CUBE_TEX = new Map<string, THREE.CanvasTexture>();
export function cubeTexture(label: string, colour = "#5fffc0", stone = false) {
  const k = `${label}|${colour}|${stone}`;
  const hit = CUBE_TEX.get(k); if (hit) return hit;
  const t = canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = stone ? "#5a524b" : "#26302f"; g.fillRect(0, 0, w, h);
    g.fillStyle = stone ? "#6e655d" : "#3a4644"; g.fillRect(10, 10, w - 20, h - 20);
    g.strokeStyle = colour; g.lineWidth = 7; g.shadowColor = colour; g.shadowBlur = 10; g.strokeRect(9, 9, w - 18, h - 18);
    g.shadowBlur = 6; g.fillStyle = label === "?" ? "#e9d5ff" : "#f0fff8"; g.font = `900 ${label.length > 2 ? 46 : 70}px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(label, w / 2, h / 2 + 4);
  });
  CUBE_TEX.set(k, t);
  return t;
}

/** A floating row of number cubes: a sequence with the missing terms shown as "?". */
export function PatternCubes({ at, seq, known, colour, spacing = 2.6, size = 1.7, ry = 0 }: { at: V3; seq: (number | string)[]; known: number; colour: string; spacing?: number; size?: number; ry?: number }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => refs.current.forEach((m, k) => { if (!m) return; m.position.y = Math.sin(clock.elapsedTime * 1.4 + k * 0.7) * 0.35; m.rotation.y = Math.sin(clock.elapsedTime * 0.6 + k) * 0.25; }));
  return (
    <group position={at} rotation={[0, ry, 0]}>
      {seq.map((n, k) => {
        const on = k < known, tex = cubeTexture(on ? String(n) : "?", on ? colour : "#b98cff");
        return (
          <group key={k} position={[(k - (seq.length - 1) / 2) * spacing, 0, 0]}>
            <mesh ref={(m) => { refs.current[k] = m; }}><boxGeometry args={[size, size, size]} /><meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={on ? 1.3 : 0.8} roughness={0.5} toneMapped={false} /></mesh>
          </group>
        );
      })}
    </group>
  );
}

/** A pillar of light over where to go next (and over restored landmarks). */
export function Beacon({ at, colour, height = 140, width = 1 }: { at: V3; colour: string; height?: number; width?: number }) {
  const ref = useRef<THREE.Mesh>(null), ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) { ref.current.rotation.y = clock.elapsedTime * 1.2; ref.current.position.y = 1.5 + Math.sin(clock.elapsedTime * 1.6) * 0.3; }
    if (ring.current) { const t = (clock.elapsedTime * 0.5) % 1; ring.current.scale.setScalar(1 + t * 5); (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - t); }
  });
  return (
    <group position={at}>
      <mesh ref={ref} scale={[0.9 * width, 1.5 * width, 0.9 * width]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#ffffff" emissive={colour} emissiveIntensity={2.6} flatShading toneMapped={false} /></mesh>
      <mesh position={[0, height / 2, 0]}><cylinderGeometry args={[0.7 * width, 1.3 * width, height, 12, 1, true]} /><meshBasicMaterial color={colour} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} toneMapped={false} /></mesh>
      <mesh position={[0, height / 2, 0]}><cylinderGeometry args={[0.25 * width, 0.35 * width, height, 8, 1, true]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} toneMapped={false} /></mesh>
      <mesh ref={ring} position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.9, 1.15, 32]} /><meshBasicMaterial color={colour} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
    </group>
  );
}

/** Flags that ripple. */
export function Flags({ at, colours = [PP.emerald, PP.violet, PP.gold] }: { at: V3[]; colours?: string[] }) {
  const geos = useMemo(() => at.map(() => new THREE.PlaneGeometry(3, 1.7, 10, 3).translate(1.5, 0, 0)), [at]);
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  useFrame(({ clock }) => geos.forEach((g, k) => {
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 2.2 - clock.elapsedTime * 5 + k) * 0.16 * x); }
    p.needsUpdate = true;
  }));
  return <>{at.map((p, k) => <mesh key={k} geometry={geos[k]} position={p} rotation={[0, (k * 0.7) % 6, 0]}><meshStandardMaterial color={colours[k % colours.length]} side={THREE.DoubleSide} roughness={0.8} emissive={colours[k % colours.length]} emissiveIntensity={0.25} /></mesh>)}</>;
}

/* ───────────── District entrance arches with week banners ───────────── */

/** A carved arch over the path into a district, hung with banners: the weeks in big numbers. */
export function DistrictArch({ at, ry, span, name, weeks, colour, state }: { at: V3; ry: number; span: number; name: string; weeks: [number, number]; colour: string; state: GateLook }) {
  const geos = useMemo(() => {
    const b = new Bake(), put = framer(b, 0, 0, 0, 0), H = 8.4;
    [-1, 1].forEach((s) => {
      put("darkStone", uvBox(2.4, 0.8, 2.4), s * span, 0.4, 0);
      put("pillar", uvBox(1.6, H, 1.6, [4, 6]), s * span, 0.8 + H / 2, 0);
      put("stone", uvBox(2.2, 0.7, 2.2), s * span, H + 1.1, 0);
      put("frieze", scaleUV(new THREE.PlaneGeometry(1.6, 0.8), 0.13, 0.53), s * span, 3, 0.81);
      put("frieze", scaleUV(new THREE.PlaneGeometry(1.6, 0.8), 0.13, 0.53, 0.5), s * span, 3, -0.81, Math.PI);
    });
    // Stepped lintel.
    put("stone", uvBox(span * 2 + 3, 1.3, 2.2, [4, 4]), 0, H + 2.1, 0);
    put("darkStone", uvBox(span * 2 + 1.6, 1.0, 1.9, [4, 4]), 0, H + 3.25, 0);
    put("stone", uvBox(span * 1.2, 1.0, 1.6, [4, 4]), 0, H + 4.25, 0);
    put("stone", uvBox(span * 0.5, 1.0, 1.4, [4, 4]), 0, H + 5.25, 0);
    put("iron", uvBox(0.1, 0.1, 0.1), 0, 0, 0);
    return b.build();
  }, [span]);
  const lit = state !== "locked";
  const tex = useMemo(() => bannerTexture(name, `${weeks[0]}–${weeks[1]}`, colour, !lit), [name, weeks, colour, lit]);
  const H = 8.4;
  return (
    <group position={at} rotation={[0, ry, 0]}>
      <Baked geos={geos} />
      {/* A glowing band in the district's colour (gold once restored). */}
      {[1.16, -1.16].map((z) => <mesh key={z} position={[0, H + 2.1, z * 0.96]}><boxGeometry args={[span * 2 + 2.6, 0.26, 0.1]} /><meshBasicMaterial color={state === "completed" ? PP.gold : lit ? colour : "#4b3d70"} toneMapped={false} /></mesh>)}
      <mesh position={[0, H + 4.25, 0.82]}><octahedronGeometry args={[0.7, 0]} /><meshStandardMaterial color="#ffffff" emissive={state === "completed" ? PP.gold : lit ? colour : "#4b3d70"} emissiveIntensity={lit ? 2 : 0.6} flatShading toneMapped={false} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (span - 2.0), H - 0.9, 1.25]}><planeGeometry args={[2.3, 4.6]} /><meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={lit ? 0.45 : 0.25} roughness={0.85} side={THREE.FrontSide} /></mesh>
          <mesh position={[s * (span - 2.0), H - 0.9, -1.25]} rotation={[0, Math.PI, 0]}><planeGeometry args={[2.3, 4.6]} /><meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={lit ? 0.45 : 0.25} roughness={0.85} /></mesh>
        </group>
      ))}
      {lit ? <pointLight position={[0, 4, 3]} color={colour} intensity={14} distance={18} decay={1.6} /> : null}
    </group>
  );
}

/* ───────────── The young mine's portal (Level 3; later years carve the Great Door: PeaksDelve) ───────────── */

/** A timber portal on the dais at the foot of the mountain face, with rough rock still filling the cut and
 *  timber frames down the passage (the mountain is only just being opened). */
export function MinePortal() {
  const geos = useMemo(() => {
    const b = new Bake(), F = -13, D = APPROACH.top;
    [-1, 1].forEach((s) => { for (let z = -14; z > -31; z -= 4.5) b.add("roughRock", new THREE.DodecahedronGeometry(3.3, 1), M4(s * 6.6, D + 3.4, z, hash01(z, s + 3) * 6, hash01(z, s + 5), 0, [1, 1.2, 1])); });
    [-3.6, 3.6].forEach((x) => b.add("timber", uvBox(0.8, 7, 0.8, [2, 2]), M4(x, D + 3.5, F + 0.4)));
    b.add("timber", uvBox(9, 0.9, 1, [2, 2]), M4(0, D + 7.2, F + 0.4));
    [-3.6, 3.6].forEach((x) => b.add("timber", uvBox(0.5, 2.6, 0.5, [2, 2]), M4(x * 0.75, D + 6.2, F + 0.5, 0, 0, x > 0 ? 0.7 : -0.7)));
    for (let z = F - 2; z > -28; z -= 3) { [-3.4, 3.4].forEach((x) => b.add("timber", uvBox(0.5, 6.4, 0.5, [2, 2]), M4(x, D + 3.2, z))); b.add("timber", uvBox(7.4, 0.5, 0.6, [2, 2]), M4(0, D + 6.6, z)); addHangingLantern(b, 0, D + 6.4, z, 0.8); }
    addRubble(b, -8.5, D, F + 3.4, 2, 11); addRubble(b, 9, D, F + 3, 1.8, 17);
    addLamp(b, -5.5, D, F + 3); addLamp(b, 5.5, D, F + 3);
    return b.build();
  }, []);
  return (
    <group>
      <Baked geos={geos} />
      <pointLight position={[0, 8, -4]} color="#ffb060" intensity={60} distance={40} decay={1.6} />
    </group>
  );
}

/* ───────────── Landmark 1: the Sequence Stair (Sequence Pass, Weeks 1–2) ───────────── */

const SEQS: Record<PeaksLevel, number[]> = {
  "Year 3": [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26],
  "Year 4": [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39],
  "Year 5": [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34, 37],
  "Year 6": [1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144, 169],
};
export const STAIR = { x0: -82.2, x1: -78, z0: 86, z1: 66, rise: 13 };

/** The number stair up the bay wall: each tread a stone block carved with the next number in the
 *  sequence. Missing treads lie tumbled on the bay floor until their week is done, then fly into place. */
export function SequenceStair({ level, progress }: { level: PeaksLevel; progress: number }) {
  const seq = SEQS[level], n = seq.length;
  const restored = Math.max(3, Math.round(progress * n));
  const refs = useRef<(THREE.Group | null)[]>([]), t = useRef<number[]>(seq.map((_, k) => (k < restored ? 1 : 0)));
  const run = (STAIR.z0 - STAIR.z1) / n, w = STAIR.x1 - STAIR.x0, cx = (STAIR.x0 + STAIR.x1) / 2;
  const home = (k: number) => ({ x: cx, y: (k + 0.75) * (STAIR.rise / n), z: STAIR.z0 - (k + 0.5) * run });
  const fallen = (k: number) => ({ x: -70 + hash01(k, 3) * 14, y: 0, z: 70 + hash01(k, 4) * 14, rx: hash01(k, 5) * 1.2, rz: hash01(k, 6) * 1.2 });
  useFrame(({ clock }, d) => refs.current.forEach((g, k) => {
    if (!g) return;
    t.current[k] = THREE.MathUtils.damp(t.current[k], k < restored ? 1 : 0, 1.6 + k * 0.08, d);
    const s = t.current[k], h = home(k), f = fallen(k), hop = Math.sin(s * Math.PI) * 6;
    const hgt = h.y;
    g.position.set(f.x + (h.x - f.x) * s, (f.y + 0.6) * (1 - s) + (hgt / 2) * s + hop, f.z + (h.z - f.z) * s);
    g.rotation.set(f.rx * (1 - s), 0, f.rz * (1 - s));
    const face = (g.children[0] as THREE.Mesh | undefined)?.material, mat = Array.isArray(face) ? face[0] : face;
    if (mat instanceof THREE.MeshStandardMaterial) mat.emissiveIntensity = k < restored ? 0.5 + Math.max(0, Math.sin(clock.elapsedTime * 2 - k * 0.5)) * 0.6 : 0.15;
  }));
  const mats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: "#a39788", roughness: 0.9 });
    // Faces: +x (the bay side) and +z (the riser) show the number.
    return seq.map((v) => { const tex = cubeTexture(String(v), PP.emerald, true), face = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: "#ffffff", emissiveIntensity: 0.6, roughness: 0.8 }); return [face, side, side, side, face, side]; });
  }, [seq]);
  useEffect(() => () => { const seen = new Set<THREE.Material>(); mats.flat().forEach((m) => { if (!seen.has(m)) { seen.add(m); m.dispose(); } }); }, [mats]);
  return (
    <group>
      {seq.map((_, k) => (
        <group key={k} ref={(g) => { refs.current[k] = g; }}>
          <mesh material={mats[k]}><boxGeometry args={[w, k < restored ? home(k).y : 1.2, run + 0.02]} /></mesh>
        </group>
      ))}
    </group>
  );
}

/* ───────────── Landmark 2: the Ruleworks forge-mill (Weeks 3–4) ───────────── */

const RULES: Record<PeaksLevel, { rule: string; rows: [string, string][] }> = {
  "Year 3": { rule: "RULE:  + 2", rows: [["1", "3"], ["2", "4"], ["5", "7"], ["8", "10"], ["10", "12"]] },
  "Year 4": { rule: "RULE:  + 3", rows: [["2", "5"], ["4", "7"], ["7", "10"], ["9", "12"], ["12", "15"]] },
  "Year 5": { rule: "RULE:  × 2", rows: [["3", "6"], ["5", "10"], ["8", "16"], ["11", "22"], ["15", "30"]] },
  "Year 6": { rule: "RULE:  × 2  + 1", rows: [["1", "3"], ["2", "5"], ["3", "7"], ["4", "9"], ["5", "11"]] },
};
function ruleBoardTexture(level: PeaksLevel, known: number) {
  const r = RULES[level];
  return canvasTexture(512, 400, (g, w) => {
    g.fillStyle = "#2a2522"; g.fillRect(0, 0, w, 400);
    g.strokeStyle = "#b08a3e"; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, 382);
    g.fillStyle = "#e9d5ff"; g.font = `900 46px ${font}`; g.textAlign = "center"; g.fillText(r.rule, w / 2, 78);
    g.font = `800 36px ${font}`;
    g.fillStyle = "#6ee7b7"; g.fillText("IN", w / 2 - 110, 132); g.fillText("OUT", w / 2 + 110, 132);
    r.rows.forEach(([a, b], k) => {
      const y = 180 + k * 44, on = k < known;
      g.fillStyle = "#f0fff8"; g.fillText(a, w / 2 - 110, y); g.fillStyle = "#ffb060"; g.fillText("→", w / 2, y);
      g.fillStyle = on ? "#facc15" : "#b98cff"; g.fillText(on ? b : "?", w / 2 + 110, y);
    });
  });
}
export const MILL = { at: [79, 0, 26] as V3, wheel: [77, 3.2, 10.6] as V3 };

/** A forge-mill carved into the bay wall: the waterfall turns the wheel, the wheel drives the hammer and
 *  the bellows, and the rule board fills in. When its weeks are done everything works and glows. */
export function RuleForge({ level, progress }: { level: PeaksLevel; progress: number }) {
  const m = usePeaksMats();
  const geos = useMemo(() => {
    const b = new Bake(), [x, y, z] = MILL.at, put = framer(b, x, y, z, -Math.PI / 2);
    // The forge hall carved into the cliff (local +z faces west, into the bay).
    put("carved", uvBox(20, 12, 12, [6, 6]), 0, 6, -4);
    put("darkStone", uvBox(21, 1, 1.4), 0, 12.3, 2.2);
    put("frieze", scaleUV(new THREE.PlaneGeometry(20, 1.4), 1.66, 0.93), 0, 10.6, 2.03);
    for (let k = 0; k < 3; k++) put(k % 2 ? "darkStone" : "stone", uvBox(14 - k * 4, 1.2, 3), 0, 13.2 + k * 1.2, 0);
    [-1, 1].forEach((s) => { put("pillar", uvBox(1.8, 11, 1.8, [4, 6]), s * 9.6, 5.5, 2.4); put("stone", uvBox(2.6, 0.8, 2.6), s * 9.6, 11.4, 2.4); });
    // The great forge mouth: stepped stone frame, glowing inside.
    for (let k = 0; k < 3; k++) { const ow = 6 + k, oh = 4.4 + k * 0.6; put("stone", uvBox(0.6, oh, 1), -ow / 2 - 0.3, oh / 2, 2.2 - k * 0.3); put("stone", uvBox(0.6, oh, 1), ow / 2 + 0.3, oh / 2, 2.2 - k * 0.3); put("stone", uvBox(ow + 1.2, 0.6, 1), 0, oh + 0.3, 2.2 - k * 0.3); }
    [-6, 6].forEach((lx) => { put("window", new THREE.PlaneGeometry(1.4, 1.8), lx, 5.6, 2.03); put("stone", uvBox(2, 0.3, 0.5), lx, 4.5, 2.2); });
    // Chimneys up the cliff.
    [-4.5, 4.5].forEach((lx) => { put("stone", uvBox(2.2, 14, 2.2, [4, 4]), lx, 16, -6); put("darkStone", uvBox(2.8, 0.6, 2.8), lx, 23.2, -6); });
    // Anvil and the hammer frame in front of the mouth.
    put("darkStone", uvBox(1.6, 0.6, 1.6), 3.6, 0.3, 6); put("iron", uvBox(0.7, 1.0, 0.6), 3.6, 1.1, 6); put("iron", uvBox(1.8, 0.5, 0.9), 3.6, 1.85, 6);
    [-1, 1].forEach((s) => put("timber", uvBox(0.5, 7, 0.5, [2, 2]), 3.6 + s * 1.6, 3.5, 6));
    put("timber", uvBox(4, 0.6, 0.7, [2, 2]), 3.6, 7.2, 6);
    // Bellows housing.
    put("timber", uvBox(1.4, 1.2, 2.4, [2, 2]), -4.4, 0.6, 4);
    // The axle from the wheel into the forge.
    b.add("iron", new THREE.CylinderGeometry(0.35, 0.35, 8, 10).rotateX(Math.PI / 2), M4(MILL.wheel[0], MILL.wheel[1], MILL.wheel[2] + 4));
    b.add("stone", uvBox(1.6, 3.6, 1.6), M4(MILL.wheel[0], 1.8, MILL.wheel[2] + 1.8));
    // Workshop clutter: ore carts, crates and a rack of tools.
    put("timber", uvBox(3.2, 0.2, 1.4, [2, 2]), -7.8, 1.8, 4.8); put("iron", uvBox(0.1, 1.8, 1.2), -9.2, 0.9, 4.8); put("iron", uvBox(0.1, 1.8, 1.2), -6.4, 0.9, 4.8);
    for (let k = 0; k < 5; k++) put("iron", uvBox(0.12, 1.6, 0.12), -9 + k * 0.5, 2.7, 4.3, 0, 0, (k - 2) * 0.08);
    return b.build();
  }, []);
  // The wheel (rotates), the hammer (drops), the bellows (puffs) and the glowing mouth.
  const wheel = useRef<THREE.Group>(null), hammer = useRef<THREE.Group>(null), bellows = useRef<THREE.Mesh>(null);
  const wheelGeos = useMemo(() => {
    const b = new Bake();
    [-0.7, 0.7].forEach((z) => b.add("timber", new THREE.TorusGeometry(4, 0.22, 6, 28), M4(0, 0, z)));
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; b.add("timber", uvBox(0.2, 1.3, 1.6, [2, 2]), M4(Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0, 0, 0, a)); }
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI; b.add("timber", uvBox(8, 0.24, 0.24, [2, 2]), M4(0, 0, 0.7, 0, 0, a)); b.add("timber", uvBox(8, 0.24, 0.24, [2, 2]), M4(0, 0, -0.7, 0, 0, a)); }
    b.add("iron", new THREE.CylinderGeometry(0.7, 0.7, 1.8, 12).rotateX(Math.PI / 2), M4(0, 0, 0));
    return b.build();
  }, []);
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ff9a3a", toneMapped: false }), []);
  useEffect(() => () => glowMat.dispose(), [glowMat]);
  const board = useMemo(() => ruleBoardTexture(level, Math.round(progress * 5)), [level, progress]);
  useEffect(() => () => board.dispose(), [board]);
  useFrame(({ clock }, d) => {
    if (wheel.current) wheel.current.rotation.z -= d * progress * 0.9;
    const beat = progress > 0 ? Math.pow(Math.abs(Math.sin(clock.elapsedTime * 2.2)), 6) : 0;
    if (hammer.current) hammer.current.position.y = 2.4 + (1 - beat) * 2.6 * Math.min(1, progress * 2);
    if (bellows.current) bellows.current.scale.y = 1 + Math.sin(clock.elapsedTime * 2.2) * 0.35 * progress;
    glowMat.color.setRGB(1, 0.45 + progress * 0.2, 0.12).multiplyScalar(0.35 + progress * 0.9 + beat * 0.3 * progress);
  });
  const [x, , z] = MILL.at;
  return (
    <group>
      <Baked geos={geos} />
      <group ref={wheel} position={MILL.wheel}><Baked geos={wheelGeos} /></group>
      {/* Forge mouth glow. */}
      <mesh position={[x - 1.98, 2.2, z]} rotation={[0, -Math.PI / 2, 0]} material={glowMat}><planeGeometry args={[6, 4.4]} /></mesh>
      <group ref={hammer} position={[x - 6, 4, z - 3.6]}>
        <mesh material={m.iron}><boxGeometry args={[1.4, 1.2, 1.4]} /></mesh>
        <mesh material={m.timber} position={[0, 1.8, 0]}><boxGeometry args={[0.3, 2.6, 0.3]} /></mesh>
      </group>
      <mesh ref={bellows} position={[x - 4, 1.6, z + 4.4]} material={m.timber}><boxGeometry args={[1.2, 0.9, 2.2]} /></mesh>
      {/* The rule board on a stand in the bay. */}
      <group position={[x - 13, 0, z + 7]} rotation={[0, -Math.PI / 2 + 0.4, 0]}>
        <mesh material={m.darkStone} position={[0, 1.6, -0.25]}><boxGeometry args={[4.6, 3.2, 0.4]} /></mesh>
        <mesh material={m.stone} position={[0, 0.3, -0.25]}><boxGeometry args={[5.2, 0.6, 1]} /></mesh>
        <mesh position={[0, 3.6, 0]}><planeGeometry args={[4.4, 3.4]} /><meshBasicMaterial map={board} toneMapped={false} /></mesh>
        <mesh material={m.stone} position={[0, 3.6, -0.3]}><boxGeometry args={[4.9, 3.9, 0.5]} /></mesh>
      </group>
      {progress > 0 ? <pointLight position={[x - 4, 2.6, z]} color="#ff8a2a" intensity={40 * progress} distance={24} decay={1.5} /> : null}
      <Spray at={[MILL.wheel[0], -0.4, MILL.wheel[2]]} count={30} spread={3} size={1.8} />
    </group>
  );
}

/** Waterfalls: down the bay cliff to the mill (then along the millrace) and from the gate cliff into the river. */
export function Waterfalls() {
  const m = usePeaksMats();
  const geos = useMemo(() => {
    const falls: THREE.BufferGeometry[] = [], flat: THREE.BufferGeometry[] = [];
    const down = (x0: number, x1: number, z: number, along: "x" | "z", width: number) => {
      const pts: V3[] = [];
      for (let t = 0; t <= 1.0001; t += 0.02) { const xx = along === "x" ? x0 + (x1 - x0) * t : z, zz = along === "x" ? z : x0 + (x1 - x0) * t; pts.push([xx, heightAt(xx, zz) + 0.35, zz]); }
      falls.push(ribbon(pts, width, 0));
    };
    down(104, 84.5, 10, "x", 3.4);
    down(-46, -14.5, 40, "z", 4.5);
    const race: V3[] = MILLRACE.map(([x, z]) => [x, heightAt(x, z) + 0.5, z]);
    flat.push(ribbon(race, 2.4, 0));
    return { falls, flat };
  }, []);
  const merged = useMemo(() => ({ falls: geos.falls, flat: geos.flat }), [geos]);
  useEffect(() => () => { merged.falls.forEach((g) => g.dispose()); merged.flat.forEach((g) => g.dispose()); }, [merged]);
  return (
    <group>
      {merged.falls.map((g, k) => <mesh key={k} geometry={g} material={m.falls} />)}
      {merged.flat.map((g, k) => <mesh key={k} geometry={g} material={m.water} />)}
      <Spray at={[84, -0.6, 10]} count={46} spread={4} size={2.6} />
      <Spray at={[40, -1.2, -13]} count={50} spread={5} size={3} />
    </group>
  );
}

/* ───────────── Landmark 3: the Balance Gate (Equation Ridge, Weeks 5–6) ───────────── */

const EQS: Record<PeaksLevel, { left: string; known: number; unknown: number; right: number; answer: string }> = {
  "Year 3": { left: "3 +", known: 3, unknown: 4, right: 7, answer: "4" },
  "Year 4": { left: "5 +", known: 5, unknown: 4, right: 9, answer: "4" },
  "Year 5": { left: "2 ×", known: 2, unknown: 4, right: 8, answer: "4" },
  "Year 6": { left: "3 ×", known: 3, unknown: 4, right: 12, answer: "4" },
};
function eqTexture(level: PeaksLevel, solved: boolean) {
  const e = EQS[level];
  return canvasTexture(512, 160, (g, w, h) => {
    g.fillStyle = "#2a2522"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#ffcc62"; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.font = `900 92px ${font}`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#f0fff8"; g.fillText(e.left, 130, h / 2 + 4); g.fillText(`= ${e.right}`, 390, h / 2 + 4);
    g.fillStyle = solved ? "#facc15" : "#c4b5fd"; g.fillText(solved ? e.answer : "?", 262, h / 2 + 4);
  });
}
/** A giant stone-and-brass balance spanning the path on the ridge past the chasm. The "?" pan drags it
 *  down until the unknown is found; then the beam levels and the gate glows gold. */
export function BalanceGate({ at, level, progress }: { at: V3; level: PeaksLevel; progress: number }) {
  const solved = progress >= 1;
  const beam = useRef<THREE.Group>(null), panL = useRef<THREE.Group>(null), panR = useRef<THREE.Group>(null);
  const tilt = useRef(0.2 * (1 - progress));
  const sign = useMemo(() => eqTexture(level, solved), [level, solved]);
  useEffect(() => () => sign.dispose(), [sign]);
  const q = cubeTexture("?", "#b98cff"), one = cubeTexture("1", "#ffcc62");
  const geos = useMemo(() => {
    const b = new Bake();
    [-1, 1].forEach((s) => { addPillar(b, s * 7.5, 0, 0, "massive", 17); });
    addBeam(b, -9.5, 9.5, 0, 17.2, 3);
    b.add("stone", uvBox(3, 3, 3), M4(0, 21.6, 0));
    b.add("darkStone", uvBox(4.2, 0.8, 4.2), M4(0, 20, 0));
    return b.build();
  }, []);
  const e = EQS[level];
  useFrame(({ clock }, d) => {
    tilt.current = THREE.MathUtils.damp(tilt.current, 0.2 * (1 - progress) + (solved ? 0 : Math.sin(clock.elapsedTime * 1.3) * 0.015), 1.2, d);
    if (beam.current) beam.current.rotation.z = tilt.current;
    [panL.current, panR.current].forEach((p) => { if (p) p.rotation.z = -tilt.current; });
  });
  const metal = <meshStandardMaterial color="#c9a04a" metalness={0.85} roughness={0.3} emissive={solved ? "#ffcc62" : "#000"} emissiveIntensity={solved ? 0.35 : 0} onBeforeCompile={delveShader} customProgramCacheKey={() => "peaks-delve"} />;
  const pan = (count: number, unknown: number, ref: React.RefObject<THREE.Group | null>, x: number) => (
    <group position={[x, 0, 0]}>
      <group ref={ref}>
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <mesh key={`${sx}${sz}`} position={[sx * 0.9, -2.6, sz * 0.9]} rotation={[sz * 0.33, 0, -sx * 0.33]}><cylinderGeometry args={[0.05, 0.05, 5.4, 4]} />{metal}</mesh>))}
        <mesh position={[0, -5.3, 0]}><cylinderGeometry args={[2.2, 1.8, 0.5, 8]} />{metal}</mesh>
        {Array.from({ length: Math.min(count, 12) + unknown }, (_, k) => {
          const isQ = k >= Math.min(count, 12), row = Math.floor(k / 4), col = k % 4;
          return <mesh key={k} position={[(col - 1.5) * 0.92, -4.6 + row * 0.86, (row % 2) * 0.3 - 0.15]}><boxGeometry args={[0.8, 0.8, 0.8]} /><meshStandardMaterial map={isQ ? q : one} emissiveMap={isQ ? q : one} emissive="#ffffff" emissiveIntensity={isQ ? 1.2 : 0.8} toneMapped={false} /></mesh>;
        })}
      </group>
    </group>
  );
  return (
    <group position={at}>
      <Baked geos={geos} />
      <mesh position={[0, 23.6, 0]}><octahedronGeometry args={[1.2, 0]} /><meshStandardMaterial color="#fff6d8" emissive="#ffcc62" emissiveIntensity={solved ? 2.4 : 0.3} flatShading toneMapped={false} /></mesh>
      <group ref={beam} position={[0, 16.4, 2.4]}>
        <mesh><boxGeometry args={[13, 0.6, 0.7]} />{metal}</mesh>
        <mesh><octahedronGeometry args={[0.9, 0]} />{metal}</mesh>
        {[-6.2, 6.2].map((x) => <mesh key={x} position={[x, 0, 0]}><sphereGeometry args={[0.5, 12, 10]} />{metal}</mesh>)}
        {pan(e.known, solved ? e.unknown : 1, panL, -6.2)}
        {pan(e.right, 0, panR, 6.2)}
      </group>
      <mesh position={[0, 19.3, 1.56]}><planeGeometry args={[6.6, 2.06]} /><meshBasicMaterial map={sign} toneMapped={false} /></mesh>
      <mesh position={[0, 19.3, -1.56]} rotation={[0, Math.PI, 0]}><planeGeometry args={[6.6, 2.06]} /><meshBasicMaterial map={sign} toneMapped={false} /></mesh>
      {solved ? <pointLight position={[0, 12, 4]} color="#ffcc62" intensity={30} distance={30} decay={1.5} /> : null}
    </group>
  );
}

/* ───────────── Landmark 4: the star observatory (Summit Lab, Weeks 7–8) ───────────── */

/** A stepped stone observatory on the high plateau: a brass telescope, and rings of 1, 3, 5 and 7 stars
 *  that light up one by one (odd numbers) as the weeks are done. */
export function Observatory({ at, progress, gold }: { at: V3; progress: number; gold: boolean }) {
  const on = progress >= 1;
  const scope = useRef<THREE.Group>(null), rings = useRef<THREE.Group>(null);
  const lit = Math.round(progress * 16);
  const geos = useMemo(() => {
    const b = new Bake();
    for (let k = 0; k < 3; k++) { const s = 22 - k * 5; b.add(k % 2 ? "darkStone" : "stone", uvBox(s, 1.2, s, [4, 4]), M4(0, 0.6 + k * 1.2, 0)); }
    b.add("frieze", scaleUV(new THREE.PlaneGeometry(17, 1.0), 1.4, 0.66), M4(0, 1.8, 8.51));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8, x = Math.sin(a) * 6.6, z = Math.cos(a) * 6.6;
      b.add("pillar", uvBox(1.2, 7, 1.2, [4, 6]), M4(x, 3.6 + 3.5, z, a));
      b.add("stone", uvBox(1.7, 0.6, 1.7), M4(x, 10.4, z, a));
    }
    b.add("stone", new THREE.TorusGeometry(6.6, 0.6, 4, 8), M4(0, 11, 0, Math.PI / 8, Math.PI / 2));
    b.add(gold ? "gold" : "brass", new THREE.TorusGeometry(6.6, 0.18, 4, 8), M4(0, 11.7, 0, Math.PI / 8, Math.PI / 2));
    b.add("darkStone", new THREE.CylinderGeometry(1.6, 2, 2.6, 8), M4(0, 4.9, 0));
    addLamp(b, 9, 3.6, 9); addLamp(b, -9, 3.6, 9);
    return b.build();
  }, [gold]);
  useFrame((_, d) => {
    if (scope.current) scope.current.rotation.y += d * 0.12 * (0.2 + progress);
    if (rings.current) rings.current.children.forEach((r, k) => { r.rotation.y += d * (0.25 + k * 0.1) * (k % 2 ? -1 : 1) * (0.15 + progress); });
  });
  let n = 0;
  return (
    <group position={at}>
      <Baked geos={geos} />
      <group ref={scope} position={[0, 6.4, 0]}>
        <mesh position={[0, 3, 1.4]} rotation={[-0.75, 0, 0]}><cylinderGeometry args={[0.7, 1.0, 8, 14]} /><meshStandardMaterial color="#c9a04a" metalness={0.85} roughness={0.3} /></mesh>
        <mesh position={[0, 5.9, 4.1]} rotation={[-0.75, 0, 0]}><torusGeometry args={[0.95, 0.12, 6, 18]} /><meshStandardMaterial color="#c9a04a" metalness={0.85} roughness={0.3} /></mesh>
        <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.5, 0.8, 1.4, 8]} /><meshStandardMaterial color="#3a3c42" metalness={0.6} roughness={0.5} /></mesh>
      </group>
      <group ref={rings} position={[0, 13, 0]}>
        {[1, 3, 5, 7].map((count, k) => (
          <group key={k} position={[0, k * 2.2, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.6 + k * 1.6, 0.08, 4, 48]} /><meshStandardMaterial color="#c9a04a" metalness={0.8} roughness={0.3} /></mesh>
            {Array.from({ length: count }, (_, s) => { const a = (s / count) * Math.PI * 2, me = n++, isOn = me < lit; return <mesh key={s} position={[Math.cos(a) * (1.6 + k * 1.6), 0, Math.sin(a) * (1.6 + k * 1.6)]}><octahedronGeometry args={[0.42, 0]} /><meshStandardMaterial color={isOn ? "#fff3c4" : "#3b3550"} emissive={isOn ? "#ff9f7a" : "#000"} emissiveIntensity={isOn ? 2.4 : 0} flatShading toneMapped={!isOn} /></mesh>; })}
          </group>
        ))}
      </group>
      {on ? <pointLight position={[0, 16, 0]} color="#ff9f7a" intensity={40} distance={40} decay={1.5} /> : null}
    </group>
  );
}

/* ───────────── The finale: the Great Forge ───────────── */

const FORGE_SCALE: Record<Finale, number> = { oldForge: 0.62, gateForge: 0.82, deepForge: 1, giantForge: 1.3 };
/** The heart of the stronghold: a stepped hearth of molten metal, a chimney flue up the back cliff,
 *  anvils and, as the levels grow, a ring of pillars, beams and gold. */
export function GreatForge({ kind, at, lit }: { kind: Finale; at: V3; lit: boolean }) {
  const s = FORGE_SCALE[kind];
  const geos = useMemo(() => {
    const b = new Bake(), [x, , z] = at, hz = z - 12;
    // Stepped hearth.
    for (let k = 0; k < 3; k++) { const w = (16 - k * 4.5) * s; b.add(k % 2 ? "darkStone" : "stone", uvBox(w, 1.6 * s, w, [4, 4]), M4(x, 0.8 * s + k * 1.6 * s, hz)); b.add("frieze", scaleUV(new THREE.PlaneGeometry(w, 0.9 * s), w / 12, 0.6, k * 0.3), M4(x, 0.8 * s + k * 1.6 * s, hz + w / 2 + 0.02)); }
    b.add("lava", new THREE.PlaneGeometry(5.6 * s, 5.6 * s).rotateX(-Math.PI / 2), M4(x, 4.85 * s, hz));
    // Flue hood and the giant chimney up the back wall.
    b.add("iron", new THREE.CylinderGeometry(2.4 * s, 5 * s, 5 * s, 4, 1, true).rotateY(Math.PI / 4), M4(x, 10.5 * s, hz));
    b.add("stone", uvBox(6 * s, 46 * s, 6 * s, [4, 4]), M4(x, 23 * s + 10 * s, hz - 10 * s));
    for (let k = 0; k < 5; k++) b.add("darkStone", uvBox(7 * s, 1 * s, 7 * s), M4(x, (16 + k * 8) * s, hz - 10 * s));
    b.add("iron", uvBox(3 * s, 2 * s, 9 * s), M4(x, 13 * s, hz - 5 * s));
    // Molten channels from the hearth across the floor, kerbed in stone.
    [[1, 0], [-1, 0], [0, 1]].forEach(([dx, dz]) => {
      const len = 22 * s, cx = x + dx * (len / 2 + 7 * s), cz = hz + dz * (len / 2 + 7 * s), ry = dx ? Math.PI / 2 : 0;
      b.add("lava", new THREE.PlaneGeometry(1.4, len).rotateX(-Math.PI / 2), M4(cx, 0.12, cz, ry));
      [-1, 1].forEach((k) => b.add("darkStone", uvBox(0.6, 0.4, len), M4(cx + (dx ? 0 : k * 1.0), 0.2, cz + (dx ? k * 1.0 : 0), ry)));
    });
    // Anvils and a giant hammer resting against the hearth.
    [[-7, 5], [7, 5]].forEach(([ax, az]) => { b.add("darkStone", uvBox(2, 0.8, 2), M4(x + ax * s, 0.4, hz + az * s + 6)); b.add("iron", uvBox(0.9, 1.3, 0.8), M4(x + ax * s, 1.45, hz + az * s + 6)); b.add("iron", uvBox(2.4, 0.7, 1.1), M4(x + ax * s, 2.4, hz + az * s + 6)); });
    b.add("timber", uvBox(0.6, 9 * s, 0.6, [2, 2]), M4(x + 9 * s, 4 * s, hz + 2, 0, 0, 0.35));
    b.add("iron", uvBox(3 * s, 1.8 * s, 1.8 * s), M4(x + 10.6 * s, 8.2 * s, hz + 2, 0, 0, 0.35));
    if (kind === "oldForge") {
      [-1, 1].forEach((k) => addPillar(b, x + k * 12, 0, hz + 4, "timber", 9));
      addRubble(b, x - 16, 0, hz + 10, 3, 31);
    } else {
      // A ring of pillars carrying stepped beams round the hearth.
      const ring = kind === "gateForge" ? 6 : kind === "deepForge" ? 8 : 10, R = (kind === "giantForge" ? 26 : 21), style = kind === "gateForge" ? "small" : kind === "deepForge" ? "massive" : "giant";
      for (let k = 0; k < ring; k++) {
        // A half ring behind and beside the hearth, leaving the front open to walk in.
        const a = Math.PI * 0.94 + (k / (ring - 1)) * Math.PI * 1.12, px = x + Math.cos(a) * R, pz = hz + 2 + Math.sin(a) * R * 0.6;
        addPillar(b, px, 0, pz, style, kind === "giantForge" ? 30 : 24, kind === "giantForge");
        addBrazier(b, px - Math.cos(a) * 4.5, 0, pz - Math.sin(a) * 3);
      }
      if (kind !== "gateForge") addBeam(b, x - R, x + R, hz + 2, kind === "giantForge" ? 30 : 24, 3, kind === "giantForge");
    }
    if (kind === "giantForge") {
      // Two more chimneys and a gold crown on the hearth.
      [-1, 1].forEach((k) => { b.add("stone", uvBox(5, 60, 5, [4, 4]), M4(x + k * 16, 30, hz - 14)); b.add("gold", uvBox(6, 1, 6), M4(x + k * 16, 60, hz - 14)); });
      b.add("gold", uvBox(16.4 * s, 0.3, 16.4 * s), M4(x, 1.6 * s, hz));
    }
    addCrystalCluster(b, x - 20, 0, hz + 16, 2.4, 71); addCrystalCluster(b, x + 22, 0, hz + 14, 2, 73, true);
    return b.build();
  }, [kind, at, s]);
  // Once the Fog is beaten a ring of gold light crowns the hearth.
  return (
    <group>
      <Baked geos={geos} />
      {lit ? <mesh position={[at[0], 7 * s, at[2] - 12]} rotation={[Math.PI / 2, 0, Math.PI / 4]}><torusGeometry args={[6 * s, 0.35, 4, 4]} /><meshBasicMaterial color="#ffd36a" toneMapped={false} /></mesh> : null}
    </group>
  );
}

/** Molten pool glow under the forge, faint orange discs (cheap fake bounce light). */
export function GlowPools({ at }: { at: V3[] }) {
  const m = usePeaksMats();
  return <>{at.map((p, k) => <mesh key={k} position={[p[0], p[1] + 0.06, p[2]]} rotation={[-Math.PI / 2, 0, 0]} material={m.pool}><planeGeometry args={[9, 9]} /></mesh>)}</>;
}
