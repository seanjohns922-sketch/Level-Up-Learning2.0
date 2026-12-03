"use client";
// Starpath's living landmarks. Each one comes back to life as its weeks are
// finished: shapes return to orbit, a star map lights star by star, a symmetry fountain flows and a
// compass sundial sweeps its angles. Plus the Star Well, the beacon, the citadel finale, the Fog,
// lost shapes and the Ground/Level 1 stepping stones.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { WorldSignHtml } from "@/components/world3d/WorldSignHtml";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { canvasTexture, hash01 } from "@/components/world3d/three-build-utils";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Baked, Baker, InstancedProp, PLANAR, SP, bakeCrystalCluster, bakeCrystalSpire, bakeLamp, bakeStarInlay, bakeTower, starMaterials, tiledCylinder, type V3 } from "./StarpathKit";

const font = "ui-rounded, system-ui, sans-serif";
const damp = THREE.MathUtils.damp;

/** A five-point star outline, extruded. */
export function starGeometry(r = 1, inner = 0.45, depth = 0.3, points = 5) {
  const s = new THREE.Shape();
  for (let k = 0; k < points * 2; k++) { const a = (k / (points * 2)) * Math.PI * 2 + Math.PI / 2, rr = k % 2 ? r * inner : r; if (k) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: depth * 0.4, bevelThickness: depth * 0.4, bevelSegments: 1 });
  g.center();
  return g;
}

/* ───────────── District 1: the Shape Orbit (shapes fly back into orbit) ───────────── */

const SHAPES: { geo: () => THREE.BufferGeometry; colour: string }[] = [
  { geo: () => new THREE.BoxGeometry(1.1, 1.1, 1.1), colour: "#60a5fa" },
  { geo: () => new THREE.ConeGeometry(0.85, 1.3, 4), colour: "#f472b6" },
  { geo: () => new THREE.SphereGeometry(0.7, 20, 14), colour: "#fbbf24" },
  { geo: () => new THREE.CylinderGeometry(0.6, 0.6, 1.2, 20), colour: "#34d399" },
  { geo: () => new THREE.ConeGeometry(0.7, 1.3, 20), colour: "#a78bfa" },
  { geo: () => new THREE.CylinderGeometry(0.8, 0.8, 1.1, 3), colour: "#fb923c" },
];

/* Each landmark's stone and metal base is baked with the level (bake…Base); the components hold only what moves or lights up. */

export function bakeShapeOrbitBase(b: Baker, at: V3) {
  b.push(at);
  b.add("plinth", new THREE.CylinderGeometry(3.4, 3.8, 0.6, 32), [0, 0.3, 0]);
  b.add("gold", new THREE.TorusGeometry(3.1, 0.08, 4, 48), [0, 0.62, 0], [Math.PI / 2, 0, 0]);
  b.add("copper", new THREE.CylinderGeometry(0.35, 0.6, 2.8, 8), [0, 2, 0]);
  b.add("dome", new THREE.SphereGeometry(1.25, 20, 14), [0, 4.2, 0]);
  b.add("copper", new THREE.TorusGeometry(1.3, 0.05, 4, 32), [0, 4.2, 0], [Math.PI / 2, 0, 0]);
  b.pop();
}

export function ShapeOrbit({ at, p }: { at: V3; p: number }) {
  const geos = useMemo(() => SHAPES.map((s) => s.geo()), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]), ring = useRef<THREE.Group>(null), orb = useRef<THREE.Mesh>(null);
  const lift = useRef(SHAPES.map(() => 0)), spin = useRef(0);
  const lit = Math.round(p * SHAPES.length);
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  useFrame(({ clock }, d) => {
    const t = clock.elapsedTime;
    spin.current = damp(spin.current, p >= 1 ? 0.5 : 0.08, 1, d);
    if (ring.current) ring.current.rotation.y += d * spin.current;
    refs.current.forEach((m, k) => {
      if (!m) return;
      const on = k < lit;
      lift.current[k] = damp(lift.current[k], on ? 1 : 0, 2, d);
      const l = lift.current[k], a = (k / SHAPES.length) * Math.PI * 2;
      const rr = 4.6 - l * 0.6, y = 0.75 + l * (3.6 + Math.sin(t * 1.4 + k) * 0.35);
      m.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
      m.rotation.set(t * 0.6 * l + k, t * 0.9 * l + k, 0);
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.05 + l * 1.4;
      mat.color.set(on ? SHAPES[k].colour : "#6b6688");
    });
    if (orb.current) { orb.current.rotation.y = t * 0.8; (orb.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + p * 2.2; }
  });
  return (
    <group position={at}>
      <mesh ref={orb} position={[0, 4.2, 0]} scale={[0.55, 0.85, 0.55]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#fff" emissive={SP.ice} emissiveIntensity={0.3} flatShading toneMapped={false} /></mesh>
      <mesh position={[0, 4.4, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[4, 0.04, 4, 64]} /><meshBasicMaterial color={lit ? SP.ice : "#444066"} transparent opacity={0.6} toneMapped={false} /></mesh>
      <group ref={ring}>
        {geos.map((g, k) => <mesh key={k} ref={(m) => { refs.current[k] = m; }} geometry={g}><meshStandardMaterial color="#6b6688" emissive={SHAPES[k].colour} emissiveIntensity={0.05} roughness={0.35} metalness={0.1} toneMapped={false} /></mesh>)}
      </group>
    </group>
  );
}

/* ───────────── District 2: the Star Map (a constellation lights star by star) ───────────── */

const MAP_STARS: [number, number][] = [[-2.6, -1.2], [-1.6, 0.2], [-0.4, -0.5], [0.6, 0.9], [1.8, 0.3], [2.5, 1.6], [1.2, 2.3], [-0.2, 2.6], [-1.6, 1.9], [-2.4, 2.8]];

function gridTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#1c1f5c"; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 10, 0, Math.PI * 2); g.clip();
    g.strokeStyle = "rgba(167,233,255,0.55)"; g.lineWidth = 2;
    for (let k = 0; k <= 8; k++) { const x = 32 + k * 56; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(w, x); g.stroke(); }
    g.fillStyle = "#ffd98a"; g.font = "900 26px ui-rounded, system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
    "ABCDEFGH".split("").forEach((c, k) => g.fillText(c, 60 + k * 56, 254 + 28));
    for (let k = 0; k < 8; k++) g.fillText(String(k + 1), 256 + 28, 60 + k * 56);
    g.restore();
    g.strokeStyle = "#ffd98a"; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2); g.stroke();
  });
}

export function bakeStarMapBase(b: Baker, at: V3) {
  b.add("plinth", new THREE.CylinderGeometry(4, 4.4, 0.5, 40), [at[0], at[1] + 0.25, at[2]]);
}

/** The constellation frame (pillars, rings, glass), baked once and turned as one piece. */
function buildMapFrame() {
  const b = new Baker();
  [-1, 1].forEach((s) => b.add("copper", new THREE.CylinderGeometry(0.18, 0.28, 4.6, 8), [s * 4.3, 2.6, 0]));
  b.add("copper", new THREE.TorusGeometry(4.1, 0.2, 6, 56), [0, 5.6, 0]);
  b.add("gold", new THREE.TorusGeometry(3.75, 0.06, 4, 56), [0, 5.6, 0]);
  b.add("dome", new THREE.CircleGeometry(3.9, 48), [0, 5.6, 0]);
  return b.build();
}

export function StarMap({ at, p, face = 0 }: { at: V3; p: number; face?: number }) {
  const mats = starMaterials();
  const grid = useMemo(() => gridTexture(), []);
  const frameGeos = useMemo(() => buildMapFrame(), []);
  const lit = Math.round(p * MAP_STARS.length);
  const frame = useRef<THREE.Group>(null), stars = useRef<THREE.InstancedMesh>(null), hop = useRef<THREE.Mesh>(null);
  const shown = useRef(MAP_STARS.map(() => 0));
  const starColours = useMemo(() => new Float32Array(MAP_STARS.length * 3), []);
  const dummy = useMemo(() => new THREE.Object3D(), []), on = useMemo(() => new THREE.Color("#fff3c4"), []), off = useMemo(() => new THREE.Color("#4a4680"), []);
  // The lit lines of the constellation, merged into one mesh.
  const links = useMemo(() => {
    const parts = MAP_STARS.slice(1, Math.max(1, lit)).map((b, k) => { const a = MAP_STARS[k], len = Math.hypot(b[0] - a[0], b[1] - a[1]); return new THREE.BoxGeometry(len, 0.06, 0.06).rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0).toNonIndexed(); });
    return parts.length ? mergeGeometries(parts, false) : null;
  }, [lit]);
  useEffect(() => () => grid.dispose(), [grid]);
  useEffect(() => () => links?.dispose(), [links]);
  useFrame(({ clock }, d) => {
    const t = clock.elapsedTime, m = stars.current;
    if (frame.current) frame.current.rotation.y = face + (p >= 1 ? Math.sin(t * 0.3) * 0.5 : 0);
    if (m) {
      MAP_STARS.forEach(([x, y], k) => {
        shown.current[k] = damp(shown.current[k], k < lit ? 1 : 0, 3, d);
        dummy.position.set(x, y, 0); dummy.scale.setScalar(0.18 + shown.current[k] * (0.2 + Math.sin(t * 3 + k) * 0.04)); dummy.updateMatrix();
        m.setMatrixAt(k, dummy.matrix); m.setColorAt(k, k < lit ? on : off);
      });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    if (hop.current) { const k = Math.min(lit, MAP_STARS.length - 1), [x, y] = MAP_STARS[k]; hop.current.position.set(x, y + 0.7 + Math.abs(Math.sin(t * 3)) * 0.4, 0.18); hop.current.visible = p < 1; hop.current.rotation.z = t * 2; }
  });
  return (
    <group position={at}>
      <mesh position={[0, 0.52, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[3.8, 48]} /><meshStandardMaterial map={grid} emissiveMap={grid} emissive="#ffffff" emissiveIntensity={0.6 + p * 0.6} transparent /></mesh>
      <group ref={frame}>
        <Baked geos={frameGeos} mats={mats} />
        <group position={[0, 4.6, 0.12]}>
          <instancedMesh ref={stars} args={[undefined, undefined, MAP_STARS.length]} frustumCulled={false}>
            <icosahedronGeometry args={[1, 0]} />
            <instancedBufferAttribute attach="instanceColor" args={[starColours, 3]} />
            <meshBasicMaterial toneMapped={false} />
          </instancedMesh>
          {links ? <mesh geometry={links}><meshBasicMaterial color={SP.ice} toneMapped={false} /></mesh> : null}
          <mesh ref={hop}><octahedronGeometry args={[0.25, 0]} /><meshBasicMaterial color="#ffd98a" toneMapped={false} /></mesh>
        </group>
      </group>
    </group>
  );
}

/* ───────────── District 3: the Symmetry Fountain (mirror pairs match, jets return) ───────────── */

const PAIRS: { geo: () => THREE.BufferGeometry; colour: string; y: number; x: number }[] = [
  { geo: () => starGeometry(0.6, 0.45, 0.15), colour: "#fde68a", y: 4.6, x: 1.4 },
  { geo: () => new THREE.ConeGeometry(0.5, 0.9, 3), colour: "#f472b6", y: 3.2, x: 2.2 },
  { geo: () => new THREE.TorusGeometry(0.4, 0.14, 8, 20), colour: "#5eead4", y: 2, x: 1.3 },
];

export function bakeFountainBase(b: Baker, at: V3) {
  b.push(at);
  b.add("stone", new THREE.CylinderGeometry(4.4, 4.7, 0.9, 8), [0, 0.45, 0]);
  b.add("plinth", new THREE.CylinderGeometry(4.5, 4.5, 0.14, 8), [0, 0.95, 0]);
  b.add("gold", new THREE.BoxGeometry(0.16, 5.2, 0.3), [0, 3.3, 0]);
  b.add("crystalIce", new THREE.OctahedronGeometry(1, 0), [0, 6.2, 0], [0, 0, 0], [0.4, 0.7, 0.4]);
  b.pop();
}

export function SymmetryFountain({ at, p }: { at: V3; p: number }) {
  const jetDummy = useMemo(() => new THREE.Object3D(), []);
  const geos = useMemo(() => PAIRS.map((q) => q.geo()), []);
  const jets = Math.round(p * 8);
  const left = useRef<(THREE.Mesh | null)[]>([]), right = useRef<(THREE.Mesh | null)[]>([]), jetMesh = useRef<THREE.InstancedMesh>(null), water = useRef<THREE.MeshStandardMaterial>(null), ripple = useRef<THREE.Mesh>(null);
  const match = useRef(p);
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  useFrame(({ clock }, d) => {
    const t = clock.elapsedTime;
    match.current = damp(match.current, p >= 1 ? 1 : p * 0.6, 1.5, d);
    left.current.forEach((m, k) => { if (!m) return; m.rotation.set(0, 0, t * (0.6 + k * 0.2)); m.position.y = PAIRS[k].y + Math.sin(t + k) * 0.15; });
    right.current.forEach((m, k) => {
      if (!m) return;
      const mm = match.current;
      m.rotation.set(0, 0, -t * (0.6 + k * 0.2) * mm + (1 - mm) * (k + 1.3));
      m.position.y = PAIRS[k].y + Math.sin(t + k) * 0.15 * mm - (1 - mm) * (PAIRS[k].y - 1.1);
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.1 + mm * 1.3;
    });
    const jm = jetMesh.current;
    if (jm) {
      // Only the jets earned so far are drawn; each bobs a little.
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; jetDummy.position.set(Math.cos(a) * 3.3, 0.9, Math.sin(a) * 3.3); jetDummy.scale.set(1, 0.85 + Math.sin(t * 4 + k * 1.3) * 0.15, 1); jetDummy.updateMatrix(); jm.setMatrixAt(k, jetDummy.matrix); }
      jm.count = jets; jm.instanceMatrix.needsUpdate = true;
    }
    if (water.current) water.current.emissiveIntensity = 0.25 + p * 0.7 + Math.sin(t * 2) * 0.05;
    if (ripple.current) { const s = 1 + ((t * 0.5) % 1) * 2.4; ripple.current.scale.set(s, s, 1); (ripple.current.material as THREE.MeshBasicMaterial).opacity = (1 - ((t * 0.5) % 1)) * 0.5 * p; }
  });
  return (
    <group position={at}>
      <mesh position={[0, 0.82, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 8]}><circleGeometry args={[4.05, 8]} /><meshStandardMaterial ref={water} color="#5b8ff0" emissive="#4cc9ff" emissiveIntensity={0.3} roughness={0.05} metalness={0.4} /></mesh>
      <mesh ref={ripple} position={[0, 0.86, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.8, 0.95, 40]} /><meshBasicMaterial color="#dff8ff" transparent opacity={0} toneMapped={false} /></mesh>
      {/* the mirror line */}
      <mesh position={[0, 3.3, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.7, 5]} /><meshBasicMaterial color={SP.ice} transparent opacity={0.25 + p * 0.3} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} forceSinglePass depthWrite={false} toneMapped={false} /></mesh>
      {PAIRS.map((q, k) => (
        <group key={k}>
          <mesh ref={(m) => { left.current[k] = m; }} geometry={geos[k]} position={[-q.x, q.y, 0]}><meshStandardMaterial color={q.colour} emissive={q.colour} emissiveIntensity={1.3} toneMapped={false} /></mesh>
          <mesh ref={(m) => { right.current[k] = m; }} geometry={geos[k]} position={[q.x, q.y, 0]} scale={[-1, 1, 1]}><meshStandardMaterial color={q.colour} emissive={q.colour} emissiveIntensity={0.1} toneMapped={false} side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
      <instancedMesh ref={jetMesh} args={[undefined, undefined, 8]} frustumCulled={false}>
        <cylinderGeometry args={[0.05, 0.22, 2.6, 8, 1, true]} />
        <meshBasicMaterial color="#bfefff" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/* ───────────── District 4: the Compass Sundial (angles sweep, armillary turns) ───────────── */

function compassTexture() {
  return canvasTexture(1024, 1024, (g, w) => {
    const c = w / 2;
    const grad = g.createRadialGradient(c, c, 40, c, c, c); grad.addColorStop(0, "#2b2f7a"); grad.addColorStop(1, "#151848");
    g.fillStyle = grad; g.beginPath(); g.arc(c, c, c - 4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#ffd98a"; g.lineWidth = 12; g.beginPath(); g.arc(c, c, c - 14, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.arc(c, c, c - 90, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 72; k++) { const a = (k / 72) * Math.PI * 2, r0 = k % 6 === 0 ? c - 88 : c - 60; g.lineWidth = k % 6 === 0 ? 5 : 2; g.beginPath(); g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); g.lineTo(c + Math.cos(a) * (c - 22), c + Math.sin(a) * (c - 22)); g.stroke(); }
    g.fillStyle = "#ffe9b8";
    for (let k = 0; k < 4; k++) { g.save(); g.translate(c, c); g.rotate((k * Math.PI) / 2); g.beginPath(); g.moveTo(0, -(c - 100)); g.lineTo(40, 0); g.lineTo(0, 40); g.lineTo(-40, 0); g.closePath(); g.globalAlpha = k % 2 ? 0.55 : 0.95; g.fill(); g.restore(); }
    g.globalAlpha = 1; g.fillStyle = "#ffffff"; g.font = "900 80px ui-rounded, system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
    [["N", 0], ["E", 1], ["S", 2], ["W", 3]].forEach(([l, k]) => { const a = (Number(k) * Math.PI) / 2 - Math.PI / 2; g.fillText(String(l), c + Math.cos(a) * (c - 150), c + Math.sin(a) * (c - 150)); });
    g.font = "900 34px ui-rounded, system-ui"; g.fillStyle = "#a7e9ff";
    [["90°", 0.25], ["180°", 0.5], ["270°", 0.75], ["45°", 0.125]].forEach(([l, f]) => { const a = Number(f) * Math.PI * 2 - Math.PI / 2 + 0.16; g.fillText(String(l), c + Math.cos(a) * (c - 230), c + Math.sin(a) * (c - 230)); });
  });
}

export function bakeSundialBase(b: Baker, at: V3) {
  b.push(at);
  b.add("plinth", new THREE.CylinderGeometry(5, 5.3, 0.4, 48), [0, 0.2, 0]);
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(3.4, 0); s.lineTo(0, 3.6); s.closePath();
  b.add("gold", new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false }).translate(0, 0, -0.09), [0, 0.42, 0], [0, Math.PI / 2, 0]);
  [-1, 1].forEach((sx) => b.add("copper", new THREE.CylinderGeometry(0.1, 0.16, 6.8, 6), [sx * 4.2, 3.6, 0], [0, 0, sx * 0.18]));
  b.pop();
}

export function CompassSundial({ at, p }: { at: V3; p: number }) {
  const mats = starMaterials();
  const tex = useMemo(() => compassTexture(), []);
  const arcGeo = useMemo(() => new THREE.RingGeometry(1.2, 4.1, 64, 1, Math.PI / 2, -Math.max(0.02, p * Math.PI * 2)), [p]);
  const needleGeo = useMemo(() => mergeGeometries([new THREE.BoxGeometry(0.18, 0.08, 4.2).translate(0, 0, -2.2).toNonIndexed(), new THREE.ConeGeometry(0.35, 0.7, 4).rotateX(-Math.PI / 2).translate(0, 0, -4.4).toNonIndexed()], false)!, []);
  const rings = useRef<THREE.Group>(null), needle = useRef<THREE.Group>(null), arcMat = useRef<THREE.MeshBasicMaterial>(null);
  const speed = useRef(p >= 1 ? 1 : 0);
  useEffect(() => () => tex.dispose(), [tex]);
  useEffect(() => () => arcGeo.dispose(), [arcGeo]);
  useEffect(() => () => needleGeo.dispose(), [needleGeo]);
  useFrame(({ clock }, d) => {
    const t = clock.elapsedTime;
    speed.current = damp(speed.current, p >= 1 ? 1 : 0.05, 1, d);
    rings.current?.children.forEach((c, k) => { c.rotation.x += d * speed.current * (0.4 + k * 0.25) * (k % 2 ? 1 : -1); c.rotation.y += d * speed.current * 0.3; });
    if (needle.current) needle.current.rotation.y = p >= 1 ? -t * 0.8 : -p * Math.PI * 2 + Math.sin(t * 2) * 0.05;
    if (arcMat.current) arcMat.current.opacity = 0.45 + Math.sin(t * 2) * 0.1;
  });
  return (
    <group position={at}>
      <mesh position={[0, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[4.85, 64]} /><meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.55} roughness={0.3} metalness={0.3} /></mesh>
      <mesh geometry={arcGeo} position={[0, 0.46, 0]} rotation={[-Math.PI / 2, 0, 0]}><meshBasicMaterial ref={arcMat} color="#ffd98a" transparent opacity={0.5} depthWrite={false} toneMapped={false} /></mesh>
      <group ref={needle} position={[0, 0.55, 0]}>
        <mesh geometry={needleGeo}><meshBasicMaterial color={SP.ice} toneMapped={false} /></mesh>
      </group>
      <group ref={rings} position={[0, 7, 0]}>
        {[2.6, 2.1, 1.6].map((r, k) => <mesh key={k} material={k === 1 ? mats.copper : mats.gold} rotation={[k * 0.7, k * 0.5, 0]}><torusGeometry args={[r, 0.09, 6, 48]} /></mesh>)}
      </group>
      <mesh position={[0, 7, 0]}><sphereGeometry args={[0.6, 16, 12]} /><meshStandardMaterial color="#fff6d8" emissive="#ffc95a" emissiveIntensity={0.4 + p * 2.4} toneMapped={false} /></mesh>
    </group>
  );
}

/* ───────────── The Star Well in the plaza (grows an armillary at higher levels) ───────────── */

export function bakeStarWellBase(b: Baker, at: V3) {
  b.add("stone", new THREE.CylinderGeometry(3.1, 3.4, 0.8, 12), [at[0], at[1] + 0.4, at[2]]);
  b.add("plinth", new THREE.TorusGeometry(3.05, 0.18, 6, 12), [at[0], at[1] + 0.84, at[2]], [Math.PI / 2, 0, 0]);
  b.add("copper", new THREE.CylinderGeometry(0.3, 0.5, 1.6, 8), [at[0], at[1] + 1.5, at[2]]);
}

export function StarWell({ at, grand }: { at: V3; grand: number }) {
  const mats = starMaterials();
  const starGeo = useMemo(() => starGeometry(1.1, 0.45, 0.35), []);
  const star = useRef<THREE.Mesh>(null), orbit = useRef<THREE.Group>(null), ripple = useRef<THREE.Mesh>(null);
  useEffect(() => () => starGeo.dispose(), [starGeo]);
  useFrame(({ clock }, d) => {
    const t = clock.elapsedTime;
    if (star.current) { star.current.rotation.y = t * 0.9; star.current.position.y = 3.4 + Math.sin(t * 1.3) * 0.3; }
    if (orbit.current) orbit.current.children.forEach((c, k) => { c.rotation.y += d * (0.25 + k * 0.15) * (k % 2 ? -1 : 1); });
    if (ripple.current) { const f = (t * 0.4) % 1; ripple.current.scale.set(1 + f * 1.6, 1 + f * 1.6, 1); (ripple.current.material as THREE.MeshBasicMaterial).opacity = (1 - f) * 0.5; }
  });
  return (
    <group position={at}>
      <mesh position={[0, 0.72, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[2.9, 24]} /><meshStandardMaterial color="#4b6fe0" emissive="#5fc8ff" emissiveIntensity={0.7} roughness={0.05} metalness={0.4} /></mesh>
      <mesh ref={ripple} position={[0, 0.76, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1, 1.12, 40]} /><meshBasicMaterial color="#e6fbff" transparent opacity={0.4} toneMapped={false} /></mesh>
      <mesh ref={star} geometry={starGeo} position={[0, 3.4, 0]}><meshStandardMaterial color="#fff2c0" emissive="#ffc94a" emissiveIntensity={1.4} toneMapped={false} /></mesh>
      {grand > 0 ? (
        <group ref={orbit} position={[0, 3.4, 0]} scale={grand}>
          {[2.4, 3.2, 4].map((r, k) => (
            <group key={k} rotation={[0.35 * (k + 1), 0, 0.2 * k]}>
              <mesh material={k % 2 ? mats.copper : mats.gold} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[r, 0.06, 4, 64]} /></mesh>
              <mesh position={[r, 0, 0]}><sphereGeometry args={[0.28 + k * 0.08, 14, 10]} /><meshStandardMaterial color={["#93c5fd", "#f9a8d4", "#fcd34d"][k]} emissive={["#3b82f6", "#ec4899", "#f59e0b"][k]} emissiveIntensity={0.9} toneMapped={false} /></mesh>
            </group>
          ))}
        </group>
      ) : null}
    </group>
  );
}

/* ───────────── The Star Beacon on the waypoint island ───────────── */

export function Beacon({ at, top }: { at: V3; top: number }) {
  const beam = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (beam.current) beam.current.rotation.y = clock.elapsedTime * 0.7; });
  return (
    <group position={at}>
      <group ref={beam} position={[0, top, 0]}>
        {[0, Math.PI].map((r) => <mesh key={r} rotation={[0, r, Math.PI / 2]} position={[Math.cos(r) * 14, 0, -Math.sin(r) * 14]}><coneGeometry args={[2.6, 28, 16, 1, true]} /><meshBasicMaterial color="#fff1c7" transparent opacity={0.12} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} forceSinglePass toneMapped={false} /></mesh>)}
        <mesh><sphereGeometry args={[0.75, 16, 12]} /><meshBasicMaterial color="#fff0b8" toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

/* ───────────── The finale: the Star Crystal, the floating Citadel, or the great Star Dome ───────────── */

export type FinaleKind = "crystal" | "citadel" | "dome";

export function StarCitadel({ at, kind, scale, lit }: { at: V3; kind: FinaleKind; scale: number; lit: number }) {
  const mats = starMaterials();
  const geos = useMemo(() => {
    const b = new Baker();
    if (kind === "crystal") {
      b.add("plinth", new THREE.CylinderGeometry(3.2, 3.8, 1, 8), [0, 0.5, 0]);
      b.add("stone", tiledCylinder(2.6, 3, 0.8, 8, [4, 2]), [0, 1.4, 0]);
      bakeStarInlay(b, [0, 1.81, 0], 2.4);
      [0, 1, 2, 3, 4, 5].forEach((k) => { const a = (k / 6) * Math.PI * 2; bakeLamp(b, [Math.cos(a) * 4.4, 0, Math.sin(a) * 4.4], 2.2); bakeCrystalCluster(b, [Math.cos(a + 0.5) * 3.9, 0, Math.sin(a + 0.5) * 3.9], 0.8, k); });
    } else if (kind === "citadel") {
      b.add("plinth", new THREE.CylinderGeometry(12, 13, 1.2, 12), [0, 0.6, 0]);
      for (let k = 0; k < 5; k++) b.add("plinth", new THREE.BoxGeometry(6, 0.3, 1), [0, 0.15 + k * 0.24, 12.8 - k * 0.6]);
      b.add("wall", tiledCylinder(5.2, 5.8, 12, 16, [9.6, 12]), [0, 7.2, 0]);
      b.add("copper", new THREE.TorusGeometry(5.3, 0.3, 5, 32), [0, 13.2, 0], [Math.PI / 2, 0, 0]);
      b.add("dome", new THREE.SphereGeometry(5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), [0, 13.3, 0]);
      for (let k = 0; k < 8; k++) b.add("copper", new THREE.TorusGeometry(5.02, 0.07, 4, 16, Math.PI), [0, 13.3, 0], [0, (k / 8) * Math.PI, 0]);
      bakeTower(b, [0, 13.3, 0], 16, 1.25, 0, 4);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 6; bakeTower(b, [Math.cos(a) * 9, 1.2, Math.sin(a) * 9], 8 + (k % 3) * 3, 0.85, Math.atan2(-Math.cos(a), -Math.sin(a)), k); }
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; bakeCrystalCluster(b, [Math.cos(a) * 11, 1.2, Math.sin(a) * 11], 1.3, k); }
      b.add("dark", new THREE.BoxGeometry(2.6, 4, 0.6), [0, 3.2, 5.6]);
      b.add("gold", new THREE.TorusGeometry(1.35, 0.14, 4, 16, Math.PI), [0, 5.2, 5.8]);
    } else {
      // The Star Dome (Level 6): a faceted glass dome, rose-gold frame, a spire through the top.
      b.add("plinth", new THREE.CylinderGeometry(17, 18, 1.4, 24), [0, 0.7, 0]);
      for (let k = 0; k < 6; k++) b.add("plinth", new THREE.BoxGeometry(8, 0.3, 1), [0, 0.15 + k * 0.23, 18.2 - k * 0.6]);
      b.add("dome", new THREE.SphereGeometry(14, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), [0, 1.4, 0]);
      b.add("wall", tiledCylinder(4.4, 5, 14, 12, [9.6, 12]), [0, 8.4, 0]);
      bakeTower(b, [0, 15.4, 0], 26, 1.6, 0, 1);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; bakeCrystalSpire(b, [Math.cos(a) * 15.8, 1.4, Math.sin(a) * 15.8], 10 + (k % 3) * 4, a); }
      // Entrance arch.
      b.add("copper", new THREE.TorusGeometry(3.6, 0.4, 6, 24, Math.PI), [0, 4.6, 13.2]);
      [-1, 1].forEach((s) => b.add("copper", new THREE.BoxGeometry(0.8, 4.6, 0.8), [s * 3.6, 2.3, 13.2]));
      b.add("dark", new THREE.BoxGeometry(6, 5.6, 0.3), [0, 3.4, 12.9]);
    }
    return b.build(PLANAR);
  }, [kind]);
  const domeFrame = useMemo(() => (kind === "dome" ? new THREE.EdgesGeometry(new THREE.SphereGeometry(14.05, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2)) : null), [kind]);
  useEffect(() => () => domeFrame?.dispose(), [domeFrame]);
  const rings = useRef<THREE.Group>(null), gem = useRef<THREE.Mesh>(null);
  useFrame(({ clock }, d) => {
    rings.current?.children.forEach((c, k) => { c.rotation.z += d * (0.15 + k * 0.08) * (k % 2 ? 1 : -1) * (0.2 + lit); });
    if (gem.current) { gem.current.rotation.y = clock.elapsedTime * 0.7; gem.current.position.y = (kind === "crystal" ? 6 : 0) + Math.sin(clock.elapsedTime) * 0.3; }
  });
  const topY = kind === "crystal" ? 6 : kind === "citadel" ? 46 : 64;
  return (
    <group position={at} scale={scale}>
      <Baked geos={geos} mats={mats} />
      {domeFrame ? <lineSegments geometry={domeFrame} position={[0, 1.4, 0]}><lineBasicMaterial color="#ffc9a8" toneMapped={false} /></lineSegments> : null}
      {kind === "crystal" ? (
        <mesh ref={gem} scale={[1.6, 2.8, 1.6]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#efe6ff" emissive={lit > 0.5 ? "#c4b5fd" : "#3b2f6b"} emissiveIntensity={0.4 + lit * 2} flatShading toneMapped={lit < 0.5} /></mesh>
      ) : (
        <group ref={rings} position={[0, topY * 0.55, 0]}>
          {[topY * 0.22, topY * 0.17, topY * 0.12].map((r, k) => <mesh key={k} rotation={[Math.PI / 2 + (k - 1) * 0.25, 0, 0]}><torusGeometry args={[r, 0.16, 6, 80]} /><meshBasicMaterial color={lit > 0.5 ? ["#ffd98a", "#a7e9ff", "#f4b8df"][k] : "#4a3f7a"} toneMapped={false} /></mesh>)}
        </group>
      )}
      <mesh position={[0, topY + 60, 0]}><cylinderGeometry args={[0.9, 1.4, 120, 12, 1, true]} /><meshBasicMaterial color={lit > 0.5 ? "#fff1c7" : "#5b3c9a"} transparent opacity={0.12 + lit * 0.25} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} forceSinglePass fog={false} toneMapped={false} /></mesh>
    </group>
  );
}

/* ───────────── Lost shapes (hidden collectibles) ───────────── */

const LOST_GEOS = [() => starGeometry(0.55, 0.45, 0.2), () => new THREE.BoxGeometry(0.75, 0.75, 0.75), () => new THREE.ConeGeometry(0.55, 0.9, 4), () => new THREE.IcosahedronGeometry(0.55, 0), () => new THREE.CylinderGeometry(0.5, 0.5, 0.6, 6)];
export const LOST_NAMES = ["Star", "Cube", "Pyramid", "Icosahedron", "Hexagonal prism"];

/** Sparkles that swirl up round a lost shape, and burst outwards when it is collected. */
function sparkleGeometry(n: number, seed: number) {
  const pos = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) pos.set([hash01(k, seed) * Math.PI * 2, hash01(k, seed + 1), 0.6 + hash01(k, seed + 2) * 0.9], k * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos.slice(), 3)); g.userData.base = pos; return g;
}

export function LostShape({ at, kind, collected, onCollect }: { at: V3; kind: number; collected: boolean; onCollect: () => void }) {
  const geo = useMemo(() => LOST_GEOS[kind % LOST_GEOS.length](), [kind]);
  const dot = useMemo(() => softDotTexture(), []);
  const sparks = useMemo(() => sparkleGeometry(36, 400 + kind * 11), [kind]);
  const ref = useRef<THREE.Group>(null), spark = useRef<THREE.PointsMaterial>(null), sparkPts = useRef<THREE.Points>(null);
  const pop = useRef(collected ? 1 : 0);
  useEffect(() => () => { geo.dispose(); dot.dispose(); sparks.dispose(); }, [geo, dot, sparks]);
  useFrame(({ clock }, delta) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    const was = pop.current;
    pop.current = collected ? Math.min(1, pop.current + delta * 1.4) : 0;
    const p = pop.current, s = collected ? (1 + p * 1.6) * (1 - p) : 1 + Math.sin(t * 3) * 0.08;
    const shape = ref.current.children[0];
    shape.scale.setScalar(Math.max(0.001, s));
    shape.rotation.y = t * 1.4;
    shape.position.y = Math.sin(t * 2 + at[0]) * 0.25 + p * 2.4;
    // Sparkles spiral up; on collecting they burst outwards and fade.
    const sg = sparkPts.current?.geometry;
    if (sg) {
      const base = sg.userData.base as Float32Array, arr = sg.attributes.position.array as Float32Array;
      for (let k = 0; k < arr.length / 3; k++) {
        const a = base[k * 3] + t * (0.9 + base[k * 3 + 2] * 0.4), f = (base[k * 3 + 1] + t * 0.35) % 1, rr = collected ? base[k * 3 + 2] + p * 5 : base[k * 3 + 2] * (1 - f * 0.4);
        arr[k * 3] = Math.cos(a) * rr; arr[k * 3 + 1] = collected ? -0.4 + f * 2 + p * 1.5 : -0.6 + f * 2.6; arr[k * 3 + 2] = Math.sin(a) * rr;
      }
      sg.attributes.position.needsUpdate = true;
    }
    if (spark.current) spark.current.opacity = collected ? Math.max(0, 1 - p) : 0.75 + Math.sin(t * 5) * 0.2;
    ref.current.visible = !(collected && p >= 1 && was >= 1);
  });
  return (
    <group ref={ref} position={at} onClick={(e) => { e.stopPropagation(); if (!collected) onCollect(); }} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
      <mesh geometry={geo}><meshStandardMaterial color="#fff3c4" emissive="#ffc94a" emissiveIntensity={2} toneMapped={false} /></mesh>
      <points ref={sparkPts} geometry={sparks}><pointsMaterial ref={spark} map={dot} size={0.32} color="#ffe7a0" transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></points>
    </group>
  );
}

/** The halo, light beam and ground ripple of every lost shape, in three draw calls (gone once collected). */
export function LostShapeGlows({ spots, found }: { spots: V3[]; found: boolean[] }) {
  const halo = useRef<THREE.InstancedMesh>(null), beam = useRef<THREE.InstancedMesh>(null), ring = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Color(), []);
  const gold = useMemo(() => new THREE.Color("#ffd98a"), []), cream = useMemo(() => new THREE.Color("#fff3c4"), []);
  const colours = useMemo(() => [0, 1, 2].map(() => new Float32Array(spots.length * 3)), [spots.length]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, f = (t * 0.6) % 1;
    spots.forEach((p, k) => {
      const on = found[k] ? 0 : 1, y = p[1] + Math.sin(t * 2 + p[0]) * 0.25;
      dummy.position.set(p[0], y, p[2]); dummy.rotation.set(0, 0, t); dummy.scale.setScalar(on || 0.0001); dummy.updateMatrix(); halo.current?.setMatrixAt(k, dummy.matrix);
      dummy.position.set(p[0], p[1] + 9, p[2]); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); beam.current?.setMatrixAt(k, dummy.matrix);
      dummy.position.set(p[0], p[1] - 1.35, p[2]); dummy.rotation.set(-Math.PI / 2, 0, 0); dummy.scale.setScalar(on * (0.6 + f * 1.4) || 0.0001); dummy.updateMatrix(); ring.current?.setMatrixAt(k, dummy.matrix);
      halo.current?.setColorAt(k, c.copy(cream).multiplyScalar(0.7));
      beam.current?.setColorAt(k, c.copy(gold).multiplyScalar(0.1 + Math.sin(t * 2 + k) * 0.04));
      ring.current?.setColorAt(k, c.copy(cream).multiplyScalar((1 - f) * 0.7));
    });
    [halo, beam, ring].forEach((m) => { if (!m.current) return; m.current.instanceMatrix.needsUpdate = true; if (m.current.instanceColor) m.current.instanceColor.needsUpdate = true; });
  });
  const glow = <meshBasicMaterial transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} forceSinglePass toneMapped={false} />;
  return (
    <>
      <instancedMesh ref={halo} args={[undefined, undefined, spots.length]} frustumCulled={false}><torusGeometry args={[0.85, 0.035, 4, 24]} /><instancedBufferAttribute attach="instanceColor" args={[colours[0], 3]} />{glow}</instancedMesh>
      <instancedMesh ref={beam} args={[undefined, undefined, spots.length]} frustumCulled={false}><cylinderGeometry args={[0.18, 0.45, 20, 10, 1, true]} /><instancedBufferAttribute attach="instanceColor" args={[colours[1], 3]} />{glow}</instancedMesh>
      <instancedMesh ref={ring} args={[undefined, undefined, spots.length]} frustumCulled={false}><ringGeometry args={[0.7, 0.82, 32]} /><instancedBufferAttribute attach="instanceColor" args={[colours[2], 3]} />{glow}</instancedMesh>
    </>
  );
}

/* ───────────── The Fog of Forgetfulness ───────────── */

/** A thick cloud of Fog over an area, built from points. Density 0 hides it. */
export function FogPuffs({ at, radius, height = 14, density, count = 110, seed = 1, size = 16, max = 0.6, low = 1.4 }: { at: V3; radius: number; height?: number; density: number; count?: number; seed?: number; size?: number; max?: number; low?: number }) {
  const dot = useMemo(() => softDotTexture(), []);
  const geo = useMemo(() => {
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
    const cs = [new THREE.Color("#6d3fd6"), new THREE.Color("#8b5cf6"), new THREE.Color("#b39cff"), new THREE.Color("#4c2a9a")];
    for (let i = 0; i < count; i++) {
      const a = hash01(i, seed * 7 + 1) * Math.PI * 2, r = Math.sqrt(hash01(i, seed * 7 + 2)) * radius;
      pos.set([Math.cos(a) * r, 0.5 + Math.pow(hash01(i, seed * 7 + 3), low) * height, Math.sin(a) * r], i * 3);
      cs[i % 4].toArray(col, i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g;
  }, [count, radius, height, seed, low]);
  const mat = useRef<THREE.PointsMaterial>(null), pts = useRef<THREE.Points>(null);
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  useFrame(({ clock }, d) => {
    if (!mat.current || !pts.current) return;
    mat.current.opacity = damp(mat.current.opacity, density * max, 1.8, d);
    pts.current.visible = mat.current.opacity > 0.01;
    pts.current.rotation.y = clock.elapsedTime * 0.03 * (seed % 2 ? 1 : -1);
  });
  return <points ref={pts} geometry={geo} position={at}><pointsMaterial ref={mat} map={dot} size={size} vertexColors transparent opacity={density * max} depthWrite={false} /></points>;
}

const FOG_COLOURS = ["#6d3fd6", "#8b5cf6", "#b39cff", "#4c2a9a"].map((c) => new THREE.Color(c));

/** Fog over many islands in ONE draw call: each island's wisps fade on their own (per-point alpha). */
export function FogField({ groups, densities, size, max, low = 2.2 }: { groups: { at: V3; radius: number; height: number; count: number; seed: number }[]; densities: number[]; size: number; max: number; low?: number }) {
  const dot = useMemo(() => softDotTexture(), []);
  const { geo, owner, base, ranges } = useMemo(() => {
    const total = groups.reduce((n, g) => n + g.count, 0), pos = new Float32Array(total * 3), col = new Float32Array(total * 4), owner = new Uint16Array(total), ranges: [number, number][] = [];
    let i = 0;
    groups.forEach((g, gi) => {
      const from = i;
      for (let k = 0; k < g.count; k++, i++) {
        const a = hash01(k, g.seed * 7 + 1) * Math.PI * 2, r = Math.sqrt(hash01(k, g.seed * 7 + 2)) * g.radius;
        pos.set([g.at[0] + Math.cos(a) * r, g.at[1] + 0.5 + Math.pow(hash01(k, g.seed * 7 + 3), low) * g.height, g.at[2] + Math.sin(a) * r], i * 3);
        const c = FOG_COLOURS[k % 4]; col.set([c.r, c.g, c.b, 0], i * 4);
        owner[i] = gi;
      }
      ranges.push([from, i]);
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 4));
    return { geo, owner, base: pos.slice(), ranges };
  }, [groups, low]);
  const pts = useRef<THREE.Points>(null), shown = useRef<number[]>([]);
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  useFrame(({ clock }, d) => {
    const g = pts.current?.geometry; if (!g) return;
    const t = clock.elapsedTime, col = g.attributes.color.array as Float32Array, pos = g.attributes.position.array as Float32Array;
    let any = false, dirty = false;
    ranges.forEach(([from, to], gi) => {
      const target = (densities[gi] ?? 0) * max, prev = shown.current[gi] ?? target, now = damp(prev, target, 1.8, d);
      shown.current[gi] = now;
      if (now > 0.005) any = true;
      if (Math.abs(now - prev) > 1e-4 || prev === target) { for (let k = from; k < to; k++) col[k * 4 + 3] = now; dirty = true; }
    });
    // A slow drift so the wisps never sit still.
    for (let k = 0; k < owner.length; k++) { pos[k * 3] = base[k * 3] + Math.sin(t * 0.15 + k) * 1.2; pos[k * 3 + 2] = base[k * 3 + 2] + Math.cos(t * 0.12 + k * 1.7) * 1.2; }
    g.attributes.position.needsUpdate = true;
    if (dirty) g.attributes.color.needsUpdate = true;
    if (pts.current) pts.current.visible = any;
  });
  return <points ref={pts} geometry={geo} frustumCulled={false}><pointsMaterial map={dot} size={size} vertexColors transparent depthWrite={false} /></points>;
}

/** The Fog bank: everything north of the front is buried. The front rolls north as weeks are finished. One draw call. */
export function FogBank({ fromZ, toZ, front, halfWidth, cleared, max = 0.45 }: { fromZ: number; toZ: number; front: number; halfWidth: number; cleared: boolean; max?: number }) {
  const dot = useMemo(() => softDotTexture(), []);
  const { geo, rowZ, base } = useMemo(() => {
    const zs: number[] = [];
    for (let z = fromZ; z >= toZ; z -= 9) zs.push(z);
    const per = Math.round(halfWidth * 1.4), n = zs.length * per, pos = new Float32Array(n * 3), col = new Float32Array(n * 4), rowZ = new Float32Array(n);
    zs.forEach((z, row) => {
      for (let k = 0; k < per; k++) {
        const i = row * per + k, m = k + Math.round(-z) * 977, c = FOG_COLOURS[k % 4];
        pos.set([(hash01(m, 91) * 2 - 1) * halfWidth, -6 + Math.pow(hash01(m, 92), 1.5) * 30, z + (hash01(m, 93) - 0.5) * 12], i * 3);
        col.set([c.r, c.g, c.b, 0], i * 4);
        rowZ[i] = z;
      }
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 4));
    return { geo, rowZ, base: pos.slice() };
  }, [fromZ, toZ, halfWidth]);
  const pts = useRef<THREE.Points>(null), level = useRef(0);
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  useFrame(({ clock }, d) => {
    const g = pts.current?.geometry; if (!g) return;
    level.current = damp(level.current, cleared ? 0 : 1, 1.4, d);
    const col = g.attributes.color.array as Float32Array, pos = g.attributes.position.array as Float32Array, t = clock.elapsedTime;
    let any = false;
    for (let i = 0; i < rowZ.length; i++) {
      const a = THREE.MathUtils.clamp((front - 6 - rowZ[i]) / 14, 0, 1) * max * level.current;
      col[i * 4 + 3] = a; if (a > 0.005) any = true;
      pos[i * 3] = base[i * 3] + Math.sin(t * 0.07 + rowZ[i]) * 5;
    }
    g.attributes.color.needsUpdate = true; g.attributes.position.needsUpdate = true;
    if (pts.current) pts.current.visible = any;
  });
  return <points ref={pts} geometry={geo} frustumCulled={false}><pointsMaterial map={dot} size={30} vertexColors transparent depthWrite={false} /></points>;
}

/* ───────────── Ground / Level 1 stepping stones ───────────── */

export type StoneState = "done" | "current" | "locked";
export function StarStone({ at, week, state, glass, onTap }: { at: V3; week: number; state: StoneState; glass: boolean; onTap: () => void }) {
  const mats = starMaterials();
  const ring = useRef<THREE.Mesh>(null), arrow = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null);
  const starGeo = useMemo(() => starGeometry(0.45, 0.45, 0.15), []);
  useEffect(() => () => starGeo.dispose(), [starGeo]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ring.current) { const s = 1 + ((t * 0.8) % 1) * 0.7; ring.current.scale.set(s, s, 1); (ring.current.material as THREE.MeshBasicMaterial).opacity = 1 - ((t * 0.8) % 1); }
    if (arrow.current) { arrow.current.position.y = 3.8 + Math.sin(t * 3) * 0.3; arrow.current.rotation.y = t * 2; }
    if (body.current) body.current.position.y = Math.sin(t * 0.9 + week) * 0.06;
  });
  const colour = state === "done" ? "#ffd98a" : state === "current" ? "#a7e9ff" : "#4b4670";
  return (
    <group position={at}>
      <group ref={body} onClick={(e) => { e.stopPropagation(); onTap(); }} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        {glass ? (
          <>
            <mesh material={mats.glass} position={[0, 0.1, 0]} rotation={[0, Math.PI / 6, 0]}><cylinderGeometry args={[2, 2, 0.3, 6]} /></mesh>
            <mesh material={mats.copper} position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, Math.PI / 6]}><torusGeometry args={[2.02, 0.09, 4, 6]} /></mesh>
          </>
        ) : (
          <>
            <mesh material={mats.sand} position={[0, 0.05, 0]}><cylinderGeometry args={[1.9, 1.7, 0.4, 9]} /></mesh>
            <mesh material={mats.rock} position={[0, -0.85, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[1.7, 1.6, 9]} /></mesh>
          </>
        )}
        <mesh position={[0, 0.28, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.05, 32]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={state === "locked" ? 0.1 : 0.9} toneMapped={state === "locked"} /></mesh>
        <mesh geometry={starGeo} position={[0, 0.36, 0]} rotation={[-Math.PI / 2, 0, 0]}><meshBasicMaterial color={state === "locked" ? "#2a2650" : "#ffffff"} toneMapped={false} /></mesh>
        <mesh material={mats.crystalIce} position={[0.9, -1.2, 0.3]} rotation={[Math.PI, 0, 0.4]} scale={[0.25, 0.8, 0.25]}><octahedronGeometry args={[1, 0]} /></mesh>
      </group>
      {state === "current" ? <mesh ref={ring} position={[0, 0.4, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.9, 2.15, 48]} /><meshBasicMaterial color={SP.ice} transparent toneMapped={false} /></mesh> : null}
      {state === "current" ? <group ref={arrow}><mesh geometry={starGeo} scale={1.6}><meshStandardMaterial color="#fff" emissive="#a7e9ff" emissiveIntensity={2} toneMapped={false} /></mesh></group> : null}
      <WorldSignHtml center position={[0, 0.6, 2.4]} distanceFactor={13}>
        <div style={{ width: 46, height: 46, borderRadius: 23, display: "grid", placeItems: "center", fontFamily: font, fontWeight: 950, fontSize: 24, color: state === "locked" ? "#a5a0c8" : "#1b1747", background: state === "locked" ? "#23204a" : colour, border: "3px solid #ffffffcc", boxShadow: state === "locked" ? "none" : `0 0 16px ${colour}`, pointerEvents: "none" }}>
          {state === "locked" ? "🔒" : week}
        </div>
      </WorldSignHtml>
      {state === "done" ? Array.from({ length: week }, (_, k) => {
        const side = at[0] > 0 ? 1 : -1, a = (k / Math.max(1, week - 1) - 0.5) * 2.4;
        return (
          <group key={k} position={[side * (2.6 + Math.cos(a) * 0.5), 0.2, Math.sin(a) * 2]}>
            <mesh material={mats.copper} position={[0, 0.8, 0]}><cylinderGeometry args={[0.06, 0.09, 1.6, 6]} /></mesh>
            <mesh material={mats.copper} position={[0, 2.05, 0]}><coneGeometry args={[0.3, 0.3, 6]} /></mesh>
            <mesh material={mats.lamp} position={[0, 1.78, 0]} scale={[1, 1.3, 1]}><octahedronGeometry args={[0.24, 0]} /></mesh>
          </group>
        );
      }) : null}
      {state === "locked" ? <FogPuffs at={[0, -0.5, 0]} radius={2.4} height={3} count={14} density={0.95} seed={week} size={7} /> : null}
    </group>
  );
}

/* ───────────── Star tiles that light up when you step on them (walk view) ───────────── */

export function StarTiles({ at, radius, count = 18, playerRef }: { at: V3; radius: number; count?: number; playerRef?: React.MutableRefObject<{ x: number; z: number }> }) {
  const geo = useMemo(() => { const g = starGeometry(0.62, 0.48, 0.04); g.rotateX(-Math.PI / 2); return g; }, []);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const tints = useMemo(() => ["#ffd98a", "#a7e9ff", "#f4b8df"].map((c) => new THREE.Color(c)), []), tmp = useMemo(() => new THREE.Color(), []), cream = useMemo(() => new THREE.Color("#fff6dc"), []);
  const glow = useRef(Array.from({ length: count }, () => 0));
  const colours = useMemo(() => new Float32Array(count * 3), [count]);
  const spots = useMemo(() => Array.from({ length: count }, (_, k) => { const a = (k / count) * Math.PI * 2; return [at[0] + Math.cos(a) * radius, at[2] + Math.sin(a) * radius] as [number, number]; }), [at, radius, count]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => {
    const m = mesh.current; if (!m) return;
    const o = new THREE.Object3D();
    spots.forEach(([x, z], k) => { o.position.set(x, at[1] + 0.03, z); o.rotation.set(0, -(k / count) * Math.PI * 2, 0); o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
    m.instanceMatrix.needsUpdate = true;
  }, [spots, at, count]);
  // One draw call for every tile; each glows when you step on it (or pulses in turn in the fly view).
  useFrame(({ clock }, d) => {
    const m = mesh.current; if (!m) return;
    spots.forEach(([x, z], k) => {
      const near = playerRef ? Math.hypot(playerRef.current.x - x, playerRef.current.z - z) < 1.4 : false;
      glow.current[k] = near ? 1 : Math.max(0, glow.current[k] - d * 0.8);
      const e = 0.35 + glow.current[k] * 3 + (playerRef ? 0 : Math.max(0, Math.sin(clock.elapsedTime * 2 - k * 0.6)) * 0.8);
      m.setColorAt(k, tmp.copy(cream).lerp(tints[k % 3], 0.35).multiplyScalar(0.75 + e * 0.5));
    });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[geo, undefined, count]} frustumCulled={false}>
      <instancedBufferAttribute attach="instanceColor" args={[colours, 3]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/* ───────────── Moon-bounce pads (walk onto one and you bounce like on the Moon) ───────────── */

export const PAD_RADIUS = 1.7;
export function bakeMoonPadBase(b: Baker, at: V3) {
  b.push(at);
  b.add("plinth", new THREE.CylinderGeometry(PAD_RADIUS + 0.25, PAD_RADIUS + 0.4, 0.24, 24), [0, 0.12, 0]);
  b.add("gold", new THREE.TorusGeometry(PAD_RADIUS + 0.1, 0.1, 5, 32), [0, 0.25, 0], [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; b.add("lampPink", new THREE.OctahedronGeometry(0.12, 0), [Math.cos(a) * (PAD_RADIUS + 0.3), 0.32, Math.sin(a) * (PAD_RADIUS + 0.3)]); }
  b.pop();
}

export function MoonPad({ at }: { at: V3 }) {
  const top = useRef<THREE.Mesh>(null), ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (top.current) top.current.scale.set(1, 1 + Math.sin(t * 4) * 0.25, 1);
    if (ring.current) { const f = (t * 0.7) % 1; ring.current.scale.set(1 + f * 0.8, 1 + f * 0.8, 1); (ring.current.material as THREE.MeshBasicMaterial).opacity = 1 - f; }
  });
  return (
    <group position={at}>
      <mesh ref={top} position={[0, 0.27, 0]}><cylinderGeometry args={[PAD_RADIUS, PAD_RADIUS, 0.08, 24]} /><meshStandardMaterial color="#9fdcff" emissive="#3aa8ff" emissiveIntensity={0.55} roughness={0.2} /></mesh>
      <mesh ref={ring} position={[0, 0.34, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[PAD_RADIUS - 0.15, PAD_RADIUS, 32]} /><meshBasicMaterial color="#dff8ff" transparent toneMapped={false} /></mesh>
    </group>
  );
}

/* ───────────── Prism City (Level 5+): big glass prisms turning slowly in the air ───────────── */

function buildPrism(b: Baker) {
  b.push([0, 0, 0], 0, 2.2);
  b.add("spire", new THREE.CylinderGeometry(1.6, 1.6, 4.4, 6));
  b.add("gold", new THREE.TorusGeometry(2.6, 0.08, 4, 40), [0, 0, 0], [Math.PI / 2, 0, 0]);
  b.add("crystalIce", new THREE.OctahedronGeometry(1, 0), [0, 0, 0], [0, 0, 0], [0.5, 0.9, 0.5]);
  b.pop();
}

/** Every floating prism in three draw calls. */
export function FloatingPrisms({ spots }: { spots: V3[] }) {
  const place = useMemo(() => (k: number, o: THREE.Object3D, t: number) => {
    o.position.set(spots[k][0], spots[k][1] + Math.sin(t * 0.6 + k) * 0.8, spots[k][2]);
    o.rotation.set(Math.sin(t * 0.3 + k) * 0.25, t * (0.25 + (k % 3) * 0.08), 0);
  }, [spots]);
  return <InstancedProp build={buildPrism} count={spots.length} place={place} />;
}
