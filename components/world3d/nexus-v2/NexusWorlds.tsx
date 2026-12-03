"use client";
// Number Nexus landmarks and pieces shared by the grid city: Fog clouds, the trail stones, the district landmarks and the Fog guardian.
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { WorldSignHtml } from "@/components/world3d/WorldSignHtml";
import { softDotTexture } from "@/components/world3d/VolcanicKit";
import { TrialStudentAvatar } from "@/components/world3d/SharedWorldPlayer";
import { canvasTexture } from "@/components/world3d/three-build-utils";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import { Gear, NX, type V3 } from "./NexusKit";

const GOLD = "#ffd36a";
const font = "ui-rounded, system-ui, sans-serif";

/* ───────────── shared helpers ───────────── */

/** A drifting Fog cloud: one point cloud (one draw call) instead of dozens of sprites. */
export function FogCloud({ at, radius, density, height = 4, count = 26, seed = 1, size = 1 }: { at: V3; radius: number; density: number; height?: number; count?: number; seed?: number; size?: number }) {
  const dot = useMemo(() => softDotTexture(), []);
  const mat = useRef<THREE.PointsMaterial>(null);
  const points = useRef<THREE.Points>(null);
  const shown = useRef(density);
  const { geo, base } = useMemo(() => {
    const r = (i: number, n: number) => { const v = Math.sin((i + seed * 31) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
    const base = new Float32Array(count * 4), pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
    const a = new THREE.Color(NX.fogPurple), b = new THREE.Color("#c4b5fd");
    for (let i = 0; i < count; i++) {
      base.set([(r(i, 1) - 0.5) * 2 * radius, 0.6 + r(i, 2) * height, (r(i, 3) - 0.5) * 2 * radius, r(i, 6) * 6], i * 4);
      (i % 3 === 0 ? b : a).toArray(col, i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return { geo, base };
  }, [count, radius, height, seed]);
  useEffect(() => () => { dot.dispose(); geo.dispose(); }, [dot, geo]);
  useFrame(({ clock }, delta) => {
    shown.current = THREE.MathUtils.damp(shown.current, density, 2.2, delta);
    if (mat.current) mat.current.opacity = shown.current * 0.42;
    if (points.current) points.current.visible = shown.current > 0.02;
    const p = geo.attributes.position as THREE.BufferAttribute, t = clock.elapsedTime;
    for (let i = 0; i < count; i++) { const ph = base[i * 4 + 3], sp = 0.2 + (ph / 6) * 0.4; p.setXYZ(i, base[i * 4] + Math.sin(t * sp + ph) * 0.9, base[i * 4 + 1] + Math.sin(t * sp * 0.7 + ph) * 0.3, base[i * 4 + 2]); }
    p.needsUpdate = true;
  });
  return <points ref={points} position={at} geometry={geo} frustumCulled={false}><pointsMaterial ref={mat} map={dot} size={5 * size} sizeAttenuation vertexColors transparent opacity={0} depthWrite={false} /></points>;
}

/** The explorer, walking to a tapped spot (used in the trail and fly-around views). */
export function TapAvatar({ target }: { target: V3 }) {
  const group = useRef<THREE.Group>(null);
  const moving = useRef(false);
  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const dx = target[0] - g.position.x, dz = target[2] - g.position.z, dist = Math.hypot(dx, dz);
    moving.current = dist > 0.08;
    if (moving.current) {
      const step = Math.min(dist, delta * 6);
      g.position.x += (dx / dist) * step; g.position.z += (dz / dist) * step;
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, Math.atan2(dx, dz), 10, delta);
    }
    g.position.y = target[1] + 0.73;
  });
  return <group ref={group} position={[target[0], target[1] + 0.73, target[2]]} rotation={[0, Math.PI, 0]}><group scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}><TrialStudentAvatar movingRef={moving} /></group></group>;
}

/** Night lighting, with the distance haze turning Fog-purple while the city is lost. */
export function NightLights({ cleared }: { cleared: number }) {
  const fogColour = useMemo(() => new THREE.Color(), []);
  const shown = useRef(cleared);
  useFrame(({ scene }, delta) => {
    shown.current = THREE.MathUtils.damp(shown.current, cleared, 2, delta);
    fogColour.set("#2c1d52").lerp(new THREE.Color("#0b2c30"), shown.current);
    if (scene.fog instanceof THREE.Fog) { scene.fog.color.copy(fogColour); scene.fog.far = 380 + shown.current * 200; }
  });
  return (
    <>
      <fog attach="fog" args={["#0b2c30", 90, 480]} />
      <hemisphereLight args={["#5fd6c9", "#081317", 0.7]} />
      <ambientLight intensity={0.3} />
      <directionalLight position={[-40, 60, 30]} intensity={0.9} color="#cdeeff" />
      <directionalLight position={[30, 20, -40]} intensity={0.35} color="#7fd8ff" />
      <pointLight position={[0, 8, 0]} color={NX.teal} intensity={60} distance={40} decay={1.6} />
    </>
  );
}

function numberCube(n: number) {
  return canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = "#0b1f24"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#5ff5e4"; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = "#bffcf4"; g.font = "900 76px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), w / 2, h / 2 + 4);
  });
}

/** Counting District: ten number blocks spiral up a tower and light one by one. */
export function CountingTower({ at, lit }: { at: V3; lit: number }) {
  const texes = useMemo(() => Array.from({ length: 10 }, (_, k) => numberCube(k + 1)), []);
  useEffect(() => () => texes.forEach((t) => t.dispose()), [texes]);
  return (
    <group position={at}>
      <mesh position={[0, 12, 0]}><cylinderGeometry args={[1, 1.6, 24, 8]} /><meshStandardMaterial color={NX.metal} metalness={0.6} roughness={0.4} /></mesh>
      {texes.map((t, k) => {
        const a = k * 0.9, on = k < lit;
        return <mesh key={k} position={[Math.sin(a) * 2.8, 2 + k * 2.2, Math.cos(a) * 2.8]} rotation={[0, a, 0]}><boxGeometry args={[2, 2, 2]} /><meshStandardMaterial map={t} emissiveMap={t} emissive={on ? "#ffffff" : "#000000"} emissiveIntensity={on ? 1.6 : 0} color={on ? "#ffffff" : "#3a4a50"} toneMapped={!on} /></mesh>;
      })}
    </group>
  );
}

/** Number Bridge: an arch bridge over a glowing canal; planks fly back week by week. */
export function NumberBridge({ at, facing, planks }: { at: V3; facing: number; planks: number }) {
  const total = 10;
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }, delta) => refs.current.forEach((m, k) => {
    if (!m) return;
    const t = k / (total - 1), placed = k < planks;
    const goal = placed ? 2.2 + Math.sin(t * Math.PI) * 3 : -6;
    m.position.y = THREE.MathUtils.damp(m.position.y, goal, 3, delta);
    m.visible = m.position.y > -5;
    (m.material as THREE.MeshBasicMaterial).color.set("#38bdf8").multiplyScalar(0.85 + Math.sin(clock.elapsedTime * 2 + k) * 0.15);
  }));
  return (
    <group position={at} rotation={[0, facing, 0]}>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[34, 7]} /><meshStandardMaterial color="#04161c" metalness={0.9} roughness={0.08} emissive="#0b5160" emissiveIntensity={0.35} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[0, 0.1, s * 3.6]}><boxGeometry args={[34, 0.2, 0.2]} /><meshBasicMaterial color={NX.cyan} toneMapped={false} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={s} position={[0, 1.2, s * 6]}><boxGeometry args={[3.4, 2.4, 3.6]} /><meshStandardMaterial color={NX.metal} metalness={0.6} roughness={0.4} /></mesh>)}
      <mesh position={[0, 0, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[7.5, 0.35, 8, 40, Math.PI]} /><meshStandardMaterial color={NX.metal} metalness={0.7} roughness={0.35} /></mesh>
      {Array.from({ length: total }, (_, k) => (
        <mesh key={k} ref={(m) => { refs.current[k] = m; }} position={[0, -6, -5 + k * 1.1]}>
          <boxGeometry args={[3, 0.3, 1]} /><meshBasicMaterial color="#38bdf8" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Calculation Core: a reactor with rings that start turning once it is fixed. */
export function CalcCore({ at, on }: { at: V3; on: boolean }) {
  const a = useRef<THREE.Mesh>(null), b = useRef<THREE.Mesh>(null), c = useRef<THREE.Mesh>(null);
  const speed = useRef(on ? 1 : 0);
  useFrame((_, d) => {
    speed.current = THREE.MathUtils.damp(speed.current, on ? 1 : 0, 1.2, d);
    if (a.current) a.current.rotation.x += d * speed.current * 1.1;
    if (b.current) b.current.rotation.y += d * speed.current * 0.8;
    if (c.current) c.current.rotation.z += d * speed.current * 0.6;
  });
  const col = on ? "#a78bfa" : "#3a3550";
  return (
    <group position={at}>
      <mesh position={[0, 1.5, 0]}><cylinderGeometry args={[5, 6, 3, 12]} /><meshStandardMaterial color={NX.metal} metalness={0.6} roughness={0.4} /></mesh>
      <mesh position={[0, 8, 0]}><sphereGeometry args={[2.2, 24, 16]} /><meshStandardMaterial color="#ede9fe" emissive={col} emissiveIntensity={on ? 2.5 : 0.2} toneMapped={!on} /></mesh>
      {[[a, 4.4], [b, 5.2], [c, 6]].map(([ref, r], k) => <mesh key={k} ref={ref as React.RefObject<THREE.Mesh>} position={[0, 8, 0]} rotation={[k * 0.6, 0, k * 0.4]}><torusGeometry args={[r as number, 0.22, 8, 56]} /><meshBasicMaterial color={col} toneMapped={false} /></mesh>)}
      {[0, 1, 2, 3].map((k) => <Gear key={k} at={[Math.sin(k * 1.57) * 5.6, 3.4, Math.cos(k * 1.57) * 5.6]} r={1.1} colour={col} spin={on ? 0.8 : 0} glow={on ? 1.5 : 0.2} />)}
    </group>
  );
}

/** Mastery Sector: a crystal garden that grows as the weeks are finished. */
export function CrystalGarden({ at, grow }: { at: V3; grow: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const shown = useRef(grow);
  const crystals = useMemo(() => Array.from({ length: 11 }, (_, k) => ({ x: Math.sin(k * 2.4) * (1 + k * 0.45), z: Math.cos(k * 2.4) * (1 + k * 0.45), h: 2.5 + ((k * 7) % 5) * 1.1, c: k % 3 === 0 ? GOLD : k % 3 === 1 ? "#fb923c" : NX.pale })), []);
  // One instanced mesh; each face gets its own brightness so the crystals keep their cut-gem look.
  const geo = useMemo(() => {
    const g = new THREE.OctahedronGeometry(1, 0), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let f = 0; f < n / 3; f++) { const v = 0.62 + ((f * 37) % 9) / 22; col.fill(v, f * 9, f * 9 + 9); }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => { const m = mesh.current; if (!m) return; crystals.forEach((c, k) => m.setColorAt(k, new THREE.Color(c.c).multiplyScalar(1.6))); if (m.instanceColor) m.instanceColor.needsUpdate = true; }, [crystals]);
  const m4 = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), v = useMemo(() => new THREE.Vector3(), []), sc = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, d) => {
    shown.current = THREE.MathUtils.damp(shown.current, grow, 2, d);
    const m = mesh.current; if (!m) return;
    crystals.forEach((c, k) => { const s = THREE.MathUtils.clamp(shown.current * 1.4 - k * 0.04, 0.05, 1); m.setMatrixAt(k, m4.compose(v.set(c.x, c.h / 2 + 0.6, c.z), q, sc.setScalar(s))); });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position={at}>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[7, 7.5, 0.6, 24]} /><meshStandardMaterial color={NX.plaza} metalness={0.5} roughness={0.4} /></mesh>
      <instancedMesh ref={mesh} args={[geo, undefined, crystals.length]} frustumCulled={false}><meshBasicMaterial vertexColors toneMapped={false} /></instancedMesh>
    </group>
  );
}

/** The Fog guardian: a storm wrapped around the Spire with two eyes. A stand-in until the villain is drawn. */
export function FogGuardian({ at, strength, defeated }: { at: V3; strength: number; defeated: boolean }) {
  const dot = useMemo(() => softDotTexture(), []);
  const group = useRef<THREE.Group>(null), swirl = useRef<THREE.Group>(null), eyes = useRef<THREE.Group>(null);
  const shown = useRef(1);
  const swirlGeo = useMemo(() => {
    const pos: number[] = [], col: number[] = [], dark = new THREE.Color("#6d28d9"), light = new THREE.Color("#c084fc");
    for (let i = 0; i < 80; i++) { const a = i * 0.7, r = 7 + (i % 9) * 1.6; pos.push(Math.cos(a) * r, -14 + (i % 16) * 2, Math.sin(a) * r); (i % 4 ? dark : light).toArray(col, i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); return g;
  }, []);
  useEffect(() => () => { dot.dispose(); swirlGeo.dispose(); }, [dot, swirlGeo]);
  useFrame(({ clock }, delta) => {
    shown.current = THREE.MathUtils.damp(shown.current, defeated ? 0 : 0.5 + strength * 0.5, defeated ? 1.2 : 2, delta);
    if (group.current) { group.current.scale.setScalar(Math.max(0.001, shown.current)); group.current.visible = shown.current > 0.02; }
    if (swirl.current) swirl.current.rotation.y = clock.elapsedTime * 0.3;
    if (eyes.current) eyes.current.scale.set(1, Math.sin(clock.elapsedTime * 0.9) > 0.97 ? 0.1 : 1, 1);
  });
  return (
    <group ref={group} position={at}>
      <group ref={swirl}><points geometry={swirlGeo}><pointsMaterial map={dot} size={12} sizeAttenuation vertexColors transparent opacity={0.34} depthWrite={false} /></points></group>
      <group ref={eyes} position={[0, 6, 16]}>
        {[-1, 1].map((s) => <sprite key={s} position={[s * 3.4, 0, 0]} scale={[4.4, 2.2, 1]}><spriteMaterial map={dot} color="#fde047" transparent depthWrite={false} toneMapped={false} /></sprite>)}
      </group>
    </group>
  );
}

/* ───────────── Ground / Level 1: the week stones ───────────── */

/** A trail stone: mastered, open, this week, or still in the Fog. */
export type StoneLook = "done" | "open" | "current" | "locked";

export function TrailStone({ at, week, state, onTap }: { at: V3; week: number; state: StoneLook; onTap: () => void }) {
  const ring = useRef<THREE.Mesh>(null), arrow = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ring.current) { const s = 1 + ((t * 0.8) % 1) * 0.6; ring.current.scale.set(s, s, 1); (ring.current.material as THREE.MeshBasicMaterial).opacity = 1 - ((t * 0.8) % 1); }
    if (arrow.current) arrow.current.position.y = 3.6 + Math.sin(t * 3) * 0.3;
  });
  const colour = state === "done" ? GOLD : state === "locked" ? "#3b4a52" : "#5eead4";
  return (
    <group position={at}>
      <group onClick={(e) => { e.stopPropagation(); onTap(); }} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[1.6, 1.8, 0.5, 8]} /><meshStandardMaterial color={state === "locked" ? "#1b262a" : NX.metal} roughness={0.4} metalness={0.6} /></mesh>
        <mesh position={[0, 0.52, 0]}><cylinderGeometry args={[1.3, 1.3, 0.06, 8]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={state === "locked" ? 0.05 : 0.5} /></mesh>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <mesh key={k} position={[Math.sin((k / 8) * Math.PI * 2 + Math.PI / 8) * 1.72, 0.3, Math.cos((k / 8) * Math.PI * 2 + Math.PI / 8) * 1.72]}><boxGeometry args={[0.12, 0.3, 0.12]} /><meshBasicMaterial color={state === "locked" ? "#24343a" : colour} toneMapped={false} /></mesh>)}
      </group>
      {state === "current" ? <mesh ref={ring} position={[0, 0.6, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.6, 1.85, 40]} /><meshBasicMaterial color="#5eead4" transparent toneMapped={false} /></mesh> : null}
      {state === "current" ? <group ref={arrow}><mesh rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.45, 0.9, 4]} /><meshStandardMaterial color="#5eead4" emissive="#5eead4" emissiveIntensity={1.6} toneMapped={false} /></mesh></group> : null}
      <WorldSignHtml center position={[0, 0.7, 2.1]} distanceFactor={13}>
        <div style={{ width: 46, height: 46, borderRadius: 23, display: "grid", placeItems: "center", fontFamily: font, fontWeight: 950, fontSize: 24, color: state === "locked" ? "#94a3b8" : "#0b1f24", background: state === "locked" ? "#1e293b" : colour, border: "3px solid #ffffffcc", boxShadow: state === "locked" ? "none" : `0 0 16px ${colour}`, pointerEvents: "none" }}>
          {state === "locked" ? "🔒" : week}
        </div>
      </WorldSignHtml>
      {state === "done" ? Array.from({ length: week }, (_, k) => {
        const side = at[0] > 0 ? 1 : -1, a = (k / Math.max(1, week - 1) - 0.5) * 2.2;
        return (
          <group key={k} position={[side * (2.8 + Math.cos(a) * 0.6), 0, Math.sin(a) * 2.2]}>
            <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.05, 0.07, 1, 6]} /><meshStandardMaterial color="#1b3236" /></mesh>
            <mesh position={[0, 1.1, 0]}><sphereGeometry args={[0.2, 12, 10]} /><meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={2.5} toneMapped={false} /></mesh>
          </group>
        );
      }) : null}
      {state === "locked" ? <FogCloud at={[0, 0, 0]} radius={1.6} height={1.6} count={8} density={0.9} seed={week} /> : null}
    </group>
  );
}

