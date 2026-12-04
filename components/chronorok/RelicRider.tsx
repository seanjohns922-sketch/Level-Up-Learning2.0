"use client";

import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, memo, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { GAME_STYLES, GameCard, GameHeader, LevelPicker } from "@/components/chronorok/GameChrome";
import { GameCanvas, useStableCallback } from "@/components/chronorok/GameCanvas";
import { FxBursts, FxLayer, useGameFx, type GameFx } from "@/components/chronorok/GameFx";
import { RIDER_MAX_STEPS, RIDER_STEP, RIDER_TRACKS, WHEEL_R, advanceRide, bikeAngle, newBike, newRideClock, riderStars, riderTotalStars, trackSegments, type Bike, type Controls, type Track } from "@/lib/chronorok/relic-rider";
import { chronoSounds, makeEngine } from "@/lib/audio/chronorok-sfx";
import { cheerCompanion, submitGameBest, useCompanionColour } from "@/lib/chronorok-cards";

/** Relic Rider: a side-on stunt bike over castle tracks. Gas, brake, lean.
 *  Flip in the air to take a second off your time; land on your wheels.
 *  Eight tracks, each proven finishable by a simulated ride. The ride moves in
 *  fixed steps (lib/chronorok/relic-rider), so it behaves the same on every
 *  device; the bike is drawn between the last two steps, so it moves smoothly
 *  at any frame rate. */

/* The game loop mutates refs, Three objects and the R3F camera each frame. */
/* eslint-disable react-hooks/immutability */

/** Where the bike is drawn this frame: between its last two fixed steps. */
type Pose = { x: number; y: number; angle: number };
/** What the ride did, for the effects (all looks: none of it changes the time). */
type RideEvent = { kind: "flip"; combo: number } | { kind: "land"; air: number; level: boolean } | { kind: "fall" };
const DUST = "#f0d6a8";

const PROGRESS_KEY = "lul:chronorok:relic-rider:progress";
type Progress = { unlocked: number; best: Record<number, number> };
function readProgress(): Progress {
  try { return { unlocked: 1, best: {}, ...JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "{}") }; } catch { return { unlocked: 1, best: {} }; }
}

function useTex(src: string, repeat: [number, number]) {
  const base = useLoader(THREE.TextureLoader, src);
  return useMemo(() => {
    const t = base.clone(); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.needsUpdate = true; return t;
  }, [base, repeat[0], repeat[1]]); // eslint-disable-line react-hooks/exhaustive-deps
}

function Terrain({ track }: { track: Track }) {
  const rock = useTex("/images/chronorok/tex-rock.webp", [0.08, 0.08]);
  const paving = useTex("/images/chronorok/tex-paving.webp", [1, 1]);
  const shapes = useMemo(() => track.polylines.map((line) => {
    const shape = new THREE.Shape();
    shape.moveTo(line[0].x, -40);
    for (const p of line) shape.lineTo(p.x, p.y);
    shape.lineTo(line[line.length - 1].x, -40);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 7, bevelEnabled: false });
    geometry.translate(0, 0, -3.5);
    return geometry;
  }), [track]);
  // The canvas outlives a track, so each track's extruded rock is freed when it changes.
  useEffect(() => () => shapes.forEach((geometry) => geometry.dispose()), [shapes]);
  // The paved tops, their glowing edges and the fire-pit cones are merged into one geometry each when
  // the track changes, so a track costs a handful of draw calls rather than two per segment.
  const surface = useMemo(() => {
    const paving: THREE.BufferGeometry[] = [], edges: THREE.BufferGeometry[] = [], cones: [THREE.BufferGeometry[], THREE.BufferGeometry[]] = [[], []];
    const place = new THREE.Matrix4(), offset = new THREE.Matrix4();
    for (const line of track.polylines) for (let i = 0; i + 1 < line.length; i += 1) {
      const a = line[i], b = line[i + 1];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      place.makeRotationZ(Math.atan2(b.y - a.y, b.x - a.x)).setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, 0);
      paving.push(new THREE.BoxGeometry(length + 0.05, 0.22, 7.1).applyMatrix4(offset.makeTranslation(0, -0.08, 0)).applyMatrix4(place));
      edges.push(new THREE.BoxGeometry(length + 0.05, 0.06, 0.06).applyMatrix4(offset.makeTranslation(0, 0.04, 3.56)).applyMatrix4(place));
    }
    for (const pit of track.pits) {
      const width = pit.x1 - pit.x0;
      for (let k = 0; k < Math.ceil(width / 1.6); k += 1) cones[k % 2].push(new THREE.ConeGeometry(0.6, 2.4, 6).translate((pit.x0 + pit.x1) / 2 - width / 2 + 0.8 + k * 1.6, -8, 2));
    }
    const merge = (parts: THREE.BufferGeometry[]) => {
      const merged = parts.length ? mergeGeometries(parts) : null;
      parts.forEach((part) => part.dispose());
      return merged;
    };
    return { paving: merge(paving), edges: merge(edges), cones: [merge(cones[0]), merge(cones[1])] as const };
  }, [track]);
  useEffect(() => () => { for (const g of [surface.paving, surface.edges, ...surface.cones]) g?.dispose(); }, [surface]);
  return (
    <group>
      {shapes.map((geometry, i) => <mesh key={i} geometry={geometry} receiveShadow><meshStandardMaterial map={rock} color="#e2b48a" roughness={0.95} /></mesh>)}
      {surface.paving ? <mesh geometry={surface.paving} receiveShadow><meshStandardMaterial map={paving} color="#efd9b0" roughness={0.85} /></mesh> : null}
      {surface.edges ? <mesh geometry={surface.edges}><meshBasicMaterial color="#ffc94a" toneMapped={false} /></mesh> : null}
      {track.pits.map((pit, i) => (
        <group key={`pit-${i}`} position={[(pit.x0 + pit.x1) / 2, -9, 0]}>
          <mesh><boxGeometry args={[pit.x1 - pit.x0, 0.5, 7]} /><meshBasicMaterial color="#ff6a1a" toneMapped={false} /></mesh>
          <pointLight position={[0, 4, 3]} intensity={120} distance={20} color="#ff8a2a" />
        </group>
      ))}
      {surface.cones[0] ? <mesh geometry={surface.cones[0]}><meshBasicMaterial color="#ff7a1a" toneMapped={false} /></mesh> : null}
      {surface.cones[1] ? <mesh geometry={surface.cones[1]}><meshBasicMaterial color="#ffb02e" toneMapped={false} /></mesh> : null}
      <FinishGate x={track.finishX} y={track.polylines[track.polylines.length - 1].at(-1)!.y} />
    </group>
  );
}

function FinishGate({ x, y }: { x: number; y: number }) {
  return (
    <group position={[x, y, 0]}>
      {[-3, 3].map((z) => <mesh key={z} position={[0, 3, z]}><boxGeometry args={[0.6, 6, 0.6]} /><meshStandardMaterial color="#f0dcb6" /></mesh>)}
      <mesh position={[0, 6.2, 0]}><boxGeometry args={[0.6, 0.8, 6.6]} /><meshStandardMaterial color="#d9a640" metalness={0.6} roughness={0.3} /></mesh>
      <mesh position={[0, 3, 0]}><planeGeometry args={[0.05, 5]} /><meshBasicMaterial color="#ffffff" /></mesh>
      {Array.from({ length: 6 }).map((_, i) => <mesh key={i} position={[0.05, 5.6 - (i % 2) * 0.5, -2.5 + i]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.9, 0.5]} /><meshBasicMaterial color={i % 2 ? "#26306e" : "#ffd76a"} side={THREE.DoubleSide} /></mesh>)}
    </group>
  );
}

function Backdrop() {
  const sky = useTex("/images/chronorok/sky-pano.webp", [1, 1]);
  const arena = useTex("/images/chronorok/arena-gate.webp", [1, 1]);
  const { camera } = useThree();
  const far = useRef<THREE.Group>(null);
  const mid = useRef<THREE.Group>(null);
  useFrame(() => {
    if (far.current) far.current.position.set(camera.position.x * 0.92, camera.position.y * 0.6, 0);
    if (mid.current) mid.current.position.set(camera.position.x * 0.9, camera.position.y * 0.5, 0);
  });
  return (
    <>
      <group ref={far}><mesh position={[0, 8, -120]}><planeGeometry args={[900, 300]} /><meshBasicMaterial map={sky} toneMapped={false} fog={false} /></mesh></group>
      <group ref={mid}><mesh position={[0, 6, -60]}><planeGeometry args={[170, 96]} /><meshBasicMaterial map={arena} transparent opacity={0.4} toneMapped={false} fog={false} /></mesh></group>
    </>
  );
}

function BikeModel({ pose }: { pose: Pose }) {
  const frame = useCompanionColour("#c94df2");
  const group = useRef<THREE.Group>(null);
  const rearWheel = useRef<THREE.Group>(null);
  const frontWheel = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!group.current) return;
    group.current.position.set(pose.x, pose.y, 0);
    group.current.rotation.z = pose.angle;
    const spin = pose.x / WHEEL_R;
    if (rearWheel.current) rearWheel.current.rotation.z = -spin;
    if (frontWheel.current) frontWheel.current.rotation.z = -spin;
  });
  const wheel = (ref: React.RefObject<THREE.Group | null>, x: number) => (
    <group ref={ref} position={[x, 0, 0]}>
      <mesh><torusGeometry args={[WHEEL_R - 0.06, 0.1, 10, 32]} /><meshStandardMaterial color="#1f1612" roughness={0.9} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.12, 0.12, 0.3, 16]} /><meshStandardMaterial color="#ffd76a" metalness={0.7} roughness={0.3} /></mesh>
      {[0, 1, 2].map((i) => <mesh key={i} rotation={[0, 0, (i / 3) * Math.PI]}><boxGeometry args={[(WHEEL_R - 0.1) * 2, 0.04, 0.04]} /><meshStandardMaterial color="#d8c8a8" /></mesh>)}
    </group>
  );
  return (
    <group ref={group}>
      {wheel(rearWheel, 0)}
      {wheel(frontWheel, 1.7)}
      <mesh position={[0.6, 0.35, 0]} rotation={[0, 0, 0.5]}><boxGeometry args={[1.0, 0.14, 0.14]} /><meshStandardMaterial color={frame} metalness={0.4} roughness={0.35} /></mesh>
      <mesh position={[1.15, 0.38, 0]} rotation={[0, 0, -0.55]}><boxGeometry args={[1.05, 0.14, 0.14]} /><meshStandardMaterial color={frame} metalness={0.4} roughness={0.35} /></mesh>
      <mesh position={[0.85, 0.66, 0]}><boxGeometry args={[1.0, 0.18, 0.34]} /><meshStandardMaterial color={frame} emissive={frame} emissiveIntensity={0.25} /></mesh>
      <mesh position={[1.55, 0.95, 0]} rotation={[0, 0, 1.2]}><boxGeometry args={[0.7, 0.08, 0.08]} /><meshStandardMaterial color="#ffd76a" metalness={0.7} /></mesh>
      <mesh position={[1.62, 1.25, 0]}><boxGeometry args={[0.08, 0.08, 0.6]} /><meshStandardMaterial color="#1f1612" /></mesh>
      {/* rider: the time sprite */}
      <group position={[0.85, 1.35, 0]}>
        <mesh castShadow><sphereGeometry args={[0.42, 24, 24]} /><meshStandardMaterial color="#ffa830" roughness={0.35} emissive="#7a3a00" emissiveIntensity={0.3} /></mesh>
        <mesh position={[0.36, 0.05, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[0.28, 24]} /><meshStandardMaterial color="#fff6e0" /></mesh>
        <mesh position={[0.43, 0.1, 0.1]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#2a1606" /></mesh>
        <mesh position={[0.43, 0.1, -0.1]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#2a1606" /></mesh>
        {[-1, 1].map((s) => <mesh key={s} position={[-0.05, 0.42, s * 0.2]} rotation={[s * 0.3, 0, 0]}><coneGeometry args={[0.12, 0.32, 10]} /><meshStandardMaterial color="#ffa830" /></mesh>)}
        <mesh position={[-0.32, -0.25, 0]} rotation={[0, 0, 0.6]}><planeGeometry args={[0.7, 0.5]} /><meshStandardMaterial color="#c94df2" side={THREE.DoubleSide} /></mesh>
      </group>
    </group>
  );
}

/** Where the bike rolls to a stop after the finish gate (metres past it; the track ends 6 m on). */
const FINISH_STOP = 3.2;

function Loop({ bike, track, controls, fx, pose, onTick, onEnd, onEvent }: { bike: React.RefObject<Bike>; track: Track; controls: React.RefObject<Controls>; fx: GameFx; pose: Pose; onTick: (t: number) => void; onEnd: (result: "crash" | "finish", time: number) => void; onEvent: (event: RideEvent) => void }) {
  const { camera } = useThree();
  const segments = useMemo(() => trackSegments(track), [track]);
  const clock = useMemo(() => newRideClock(), []);
  const engine = useMemo(() => makeEngine(), []);
  useEffect(() => engine.stop, [engine]);
  // Where the wheels were before the latest step, to draw the bike between steps.
  const was = useMemo(() => ({ rx: bike.current.rear.p.x, ry: bike.current.rear.p.y, fx: bike.current.front.p.x, fy: bike.current.front.p.y }), [bike]);
  const remember = useMemo(() => () => {
    const b = bike.current;
    was.rx = b.rear.p.x; was.ry = b.rear.p.y; was.fx = b.front.p.x; was.fy = b.front.p.y;
  }, [bike, was]);
  const ride = useRef({ ended: false, flips: 0, combo: 0, air: 0, grounded: true, fell: false, lastTick: 0, lastEngine: 0 });
  const cam = useRef(new THREE.Vector3(0, 3, 15));
  const target = useMemo(() => new THREE.Vector3(), []);
  // Runs before the bike and the effects are drawn (priority -1), so they show this frame's ride.
  useFrame((_, raw) => {
    const b = bike.current, r = ride.current;
    const frame = fx.tick(raw, RIDER_STEP * RIDER_MAX_STEPS);
    let alpha = 1;
    if (!r.ended) {
      advanceRide(b, track, segments, controls.current, clock, frame, remember);
      alpha = clock.carry / RIDER_STEP;
      // The effects only look at the ride: flips, landings and falls are already counted by the physics.
      if (b.flips > r.flips) { r.combo += b.flips - r.flips; r.flips = b.flips; onEvent({ kind: "flip", combo: r.combo }); }
      if (!b.grounded) r.air += frame;
      else if (!r.grounded) {
        if (r.air > 0.3) onEvent({ kind: "land", air: r.air, level: Math.abs(bikeAngle(b)) < 0.3 });
        r.air = 0; r.combo = 0;
      }
      r.grounded = b.grounded;
      // Tracks never dip below the start line, so this low is a fall into a fire pit.
      if (!r.fell && b.body.p.y < -3) { r.fell = true; onEvent({ kind: "fall" }); }
      const time = Math.max(0, clock.steps * RIDER_STEP - b.flips);
      const now = performance.now();
      if (now - r.lastTick > 90) { r.lastTick = now; onTick(time); }
      if (now - r.lastEngine > 100) { r.lastEngine = now; engine.set((b.rear.p.x - b.rear.prev.x) * 360, controls.current.throttle && b.grounded); }
      if (b.crashed || b.finished) { r.ended = true; engine.stop(); onEnd(b.finished ? "finish" : "crash", Math.round(time * 10) / 10); }
    }
    if (r.ended && b.finished) {
      // Over the line the bike rolls to a stop on the flat past the gate, in slow motion (drawn only:
      // the time is already set).
      const ease = 1 - Math.exp(-Math.min(frame, 1 / 30) * 2.5);
      pose.x += (track.finishX + FINISH_STOP - pose.x) * ease;
      pose.angle -= pose.angle * ease;
    } else {
      const wx = was.rx + (b.rear.p.x - was.rx) * alpha, wy = was.ry + (b.rear.p.y - was.ry) * alpha;
      const fx = was.fx + (b.front.p.x - was.fx) * alpha, fy = was.fy + (b.front.p.y - was.fy) * alpha;
      pose.x = wx; pose.y = wy; pose.angle = Math.atan2(fy - wy, fx - wx);
    }
    const v = r.ended ? 0 : b.rear.p.x - b.rear.prev.x;
    // Ahead of and above the bike (where its body point sits when level), looking further ahead at speed.
    target.set(pose.x + 4.77 + v * 6, Math.max(pose.y + 2.55, -4), 15.5);
    cam.current.lerp(target, Math.min(1, Math.min(raw, 1 / 30) * 4 * fx.scale));
    camera.position.copy(cam.current);
    camera.lookAt(cam.current.x, cam.current.y - 1.2, 0);
    fx.applyCamera(camera);
  }, -1);
  return null;
}

// The 3D scene, memoised so the timer readout's updates don't re-render it. The
// canvas (and its compiled shaders and textures) stays up between runs and tracks:
// a retry only restarts the ride loop.
const RiderScene = memo(function RiderScene({ track, runId, bike, controls, fx, pose, onTick, onEnd, onEvent }: { track: Track; runId: number; bike: React.RefObject<Bike>; controls: React.RefObject<Controls>; fx: GameFx; pose: Pose; onTick: (t: number) => void; onEnd: (result: "crash" | "finish", time: number) => void; onEvent: (event: RideEvent) => void }) {
  return (
    <GameCanvas shadows camera={{ fov: 50, near: 0.1, far: 600, position: [4, 3, 15.5] }} gl={{ toneMapping: THREE.ACESFilmicToneMapping }}>
      <color attach="background" args={["#f2b47a"]} />
      <fog attach="fog" args={["#f2c6a0", 40, 150]} />
      <hemisphereLight args={["#ffe2c0", "#5a4060", 0.8]} />
      <directionalLight position={[-20, 30, 20]} intensity={2.2} color="#ffd29a" castShadow />
      <Suspense fallback={null}>
        <Backdrop />
        <Terrain track={track} />
      </Suspense>
      <BikeModel pose={pose} />
      <FxBursts fx={fx} size={0.5} />
      <Loop key={runId} bike={bike} track={track} controls={controls} fx={fx} pose={pose} onTick={onTick} onEnd={onEnd} onEvent={onEvent} />
    </GameCanvas>
  );
});

const FLIP_WORDS = ["FLIP!", "DOUBLE FLIP!", "TRIPLE FLIP!"];
const CONFETTI = ["#ffd76a", "#c4b5fd", "#7ff0ff", "#ff9ad5", "#86efac"];

export default function RelicRider({ backHref }: { backHref: string }) {
  const router = useRouter();
  const fx = useGameFx();
  const frameColour = useCompanionColour("#c94df2");
  const [progress, setProgress] = useState<Progress>({ unlocked: 1, best: {} });
  const [index, setIndex] = useState<number | null>(null);
  const [runId, setRunId] = useState(0);
  const [time, setTime] = useState(0);
  const [result, setResult] = useState<null | { kind: "crash" | "finish"; time: number; newBest: boolean }>(null);
  const bike = useRef<Bike>(newBike());
  const controls = useRef<Controls>({ throttle: false, brake: false, leanBack: false, leanForward: false });
  const [pose] = useState<Pose>(() => ({ x: 0, y: WHEEL_R, angle: 0 }));

  useEffect(() => { queueMicrotask(() => setProgress(readProgress())); }, []);
  const track = index === null ? null : RIDER_TRACKS[index];

  function start(i: number) {
    bike.current = newBike();
    controls.current = { throttle: false, brake: false, leanBack: false, leanForward: false };
    pose.x = bike.current.rear.p.x; pose.y = bike.current.rear.p.y; pose.angle = 0;
    fx.reset();
    chronoSounds.go();
    fx.pop("GO!", "#c4b5fd");
    setIndex(i); setResult(null); setTime(0); setRunId((n) => n + 1);
  }
  const end = useStableCallback((kind: "crash" | "finish", t: number) => {
    fx.markEnd();
    const b = bike.current;
    if (kind === "finish" && index !== null) {
      chronoSounds.finish();
      fx.slowMo(0.3, 1.4);
      fx.flash("#fff3c4", 0.3);
      fx.punch(5);
      const gate = RIDER_TRACKS[index];
      const groundY = gate.polylines[gate.polylines.length - 1].at(-1)!.y;
      CONFETTI.forEach((colour, n) => fx.burst(gate.finishX, groundY + 4 + n * 0.4, 0, colour, { count: 16, speed: 9, up: 5, gravity: -9, life: 1.8 }));
      const previous = progress.best[index];
      const better = previous === undefined || t < previous;
      const next: Progress = { unlocked: Math.max(progress.unlocked, index + 2), best: better ? { ...progress.best, [index]: t } : progress.best };
      setProgress(next);
      try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(next)); } catch { /* per device only */ }
      if (better) { void submitGameBest("relic-rider", riderTotalStars(next.best)).catch(() => undefined); cheerCompanion(); }
      setResult({ kind, time: t, newBest: better });
    } else {
      chronoSounds.crash();
      fx.shake(0.75);
      fx.flash("#ff4a6a", 0.35);
      fx.slowMo(0.25, 1.1);
      fx.punch(-7);
      fx.burst(b.body.p.x, b.body.p.y, 0, frameColour, { count: 22, speed: 8, up: 4, life: 1 });
      fx.burst(b.body.p.x, b.body.p.y, 0, b.body.p.y < -3 ? "#ff8a2a" : DUST, { count: 26, speed: 6, up: 3, gravity: -8, life: 1.1 });
      setResult({ kind, time: t, newBest: false });
    }
  });
  const rideEvent = useStableCallback((event: RideEvent) => {
    const b = bike.current;
    if (event.kind === "flip") {
      fx.pop(FLIP_WORDS[Math.min(event.combo, FLIP_WORDS.length) - 1], "#ffd76a", `−${event.combo}.0 s`);
      chronoSounds.flip(event.combo);
      fx.burst(b.body.p.x, b.body.p.y, 0, "#ffd76a", { count: 20, speed: 7, up: 0, gravity: 0, life: 0.6, ring: true });
      fx.punch(3);
    } else if (event.kind === "land") {
      const weight = Math.min(1, event.air / 1.4);
      chronoSounds.land(weight);
      fx.shake(0.12 + weight * 0.25);
      for (const wheel of [b.rear.p, b.front.p]) fx.burst(wheel.x, wheel.y - WHEEL_R, 0, DUST, { count: 8 + Math.round(weight * 10), speed: 3 + weight * 3, up: 1.5, gravity: -6, life: 0.6 });
      if (event.level && event.air > 0.7) { fx.pop("PERFECT LANDING!", "#86efac"); chronoSounds.perfect(); }
    } else chronoSounds.fall();
  });

  useEffect(() => {
    const handler = (down: boolean) => (event: KeyboardEvent) => {
      const k = event.key.toLowerCase(), c = controls.current;
      const map: Record<string, keyof Controls> = { arrowup: "throttle", w: "throttle", arrowdown: "brake", s: "brake", arrowleft: "leanBack", a: "leanBack", arrowright: "leanForward", d: "leanForward" };
      if (map[k] && index !== null) { c[map[k]] = down; event.preventDefault(); }
      // Space only once the result has landed, so a key still down from riding doesn't skip it.
      if (down && (k === "r" || (k === " " && result && fx.settled())) && index !== null) { event.preventDefault(); start(result?.kind === "finish" && k === " " && index + 1 < RIDER_TRACKS.length ? index + 1 : index); }
      if (down && k === "escape") { if (index !== null) setIndex(null); else router.push(backHref); }
    };
    const a = handler(true), b = handler(false);
    window.addEventListener("keydown", a); window.addEventListener("keyup", b);
    return () => { window.removeEventListener("keydown", a); window.removeEventListener("keyup", b); };
  });

  const hold = (key: keyof Controls) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); controls.current[key] = true; },
    onPointerUp: () => { controls.current[key] = false; },
    onPointerLeave: () => { controls.current[key] = false; },
    onPointerCancel: () => { controls.current[key] = false; },
  });

  const trackLabel = (i: number) => `Track ${i + 1}, ${RIDER_TRACKS[i].name}`;

  return (
    <main className="chronoGame fixed inset-0 select-none overflow-hidden bg-[#2a1c30] font-sans text-white" style={{ touchAction: "none" }}>
      {track && index !== null ? (
        <>
          <RiderScene track={track} runId={runId} bike={bike} controls={controls} fx={fx} pose={pose} onTick={setTime} onEnd={end} onEvent={rideEvent} />
          <FxLayer fx={fx} />
          <GameHeader backHref={backHref} title={`RELIC RIDER · TRACK ${index + 1} · ${track.name.toUpperCase()}`} accent="#ffc94a" value={`${time.toFixed(1)} s`} sub={`3 stars under ${track.par.toFixed(1)} s${progress.best[index] !== undefined ? ` · best ${progress.best[index].toFixed(1)} s` : ""}`} />
          <div className="chronoTouch absolute inset-x-4 bottom-4 z-10 flex justify-between">
            <div className="flex gap-2">
              <button type="button" aria-label="Lean back" {...hold("leanBack")} className="chronoGlass grid h-16 w-16 place-items-center rounded-2xl active:scale-95"><ArrowLeft /></button>
              <button type="button" aria-label="Lean forward" {...hold("leanForward")} className="chronoGlass grid h-16 w-16 place-items-center rounded-2xl active:scale-95"><ArrowRight /></button>
            </div>
            <div className="flex gap-2">
              <button type="button" aria-label="Brake" {...hold("brake")} className="chronoGlass grid h-16 w-16 place-items-center rounded-2xl active:scale-95"><ArrowDown /></button>
              <button type="button" aria-label="Go" {...hold("throttle")} className="chronoPrimary grid h-16 w-20 place-items-center rounded-2xl font-display font-black active:scale-95"><ArrowUp /></button>
            </div>
          </div>
          {!result && time === 0 ? <p className="chronoGlass chronoRise pointer-events-none absolute bottom-24 left-1/2 z-10 -translate-x-1/2 rounded-full px-5 py-3 text-center text-sm font-bold">Hold <kbd>↑</kbd> to go · <kbd>←</kbd> <kbd>→</kbd> lean and flip · <kbd>↓</kbd> brake · <kbd>R</kbd> restart</p> : null}
          {result?.kind === "finish" ? (
            <GameCard key={runId} tone={result.newBest ? "best" : "win"} kicker={result.newBest ? "NEW BEST!" : "FINISHED"} title={`${result.time.toFixed(1)} s`} stars={riderStars(result.time, track.par)} delay={1100} backHref={backHref}
              body={<p>{trackLabel(index)} · 3 stars under {track.par.toFixed(1)} s</p>}
              actions={[
                ...(index + 1 < RIDER_TRACKS.length ? [{ label: "NEXT TRACK", icon: "next" as const, primary: true, hint: "Space", onClick: () => start(index + 1) }] : []),
                { label: "RETRY", icon: "retry", hint: "R", primary: index + 1 >= RIDER_TRACKS.length, onClick: () => start(index) },
                { label: "TRACKS", icon: "levels", onClick: () => setIndex(null) },
              ]} />
          ) : null}
          {result?.kind === "crash" ? (
            <GameCard key={runId} tone="lose" kicker="WIPEOUT!" title="Land on your wheels!" delay={850} backHref={backHref}
              body={<p>Lean to keep the bike level as you land.</p>}
              actions={[{ label: "RETRY", icon: "retry", hint: "R", primary: true, onClick: () => start(index) }, { label: "TRACKS", icon: "levels", onClick: () => setIndex(null) }]} />
          ) : null}
        </>
      ) : (
        <div className="absolute inset-0 overflow-y-auto p-5" style={{ background: "linear-gradient(180deg,#2a1856,#8a3a8a 60%,#f08a6a)" }}>
          <GameHeader backHref={backHref} title="RELIC RIDER · THE ARENA GATE" accent="#ffc94a" value={`${riderTotalStars(progress.best)} ★`} sub={`of ${RIDER_TRACKS.length * 3} stars`} />
          <LevelPicker unit="Track" heading="Relic Rider" onPick={start}
            intro={<>Ride the castle tracks to the finish flag. Flip in the air for a second off your time, but land on your wheels or it&apos;s a wipeout.</>}
            controls={<><kbd>↑</kbd> go · <kbd>↓</kbd> brake · <kbd>←</kbd> <kbd>→</kbd> lean · <kbd>R</kbd> restart</>}
            choices={RIDER_TRACKS.map((t, i) => ({ name: t.name, locked: i + 1 > progress.unlocked, stars: progress.best[i] !== undefined ? riderStars(progress.best[i], t.par) : 0, note: progress.best[i] !== undefined ? `Best ${progress.best[i].toFixed(1)} s` : undefined }))} />
        </div>
      )}
      <style>{GAME_STYLES}</style>
    </main>
  );
}
