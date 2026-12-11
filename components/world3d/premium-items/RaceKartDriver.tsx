"use client";
// Driving a kart round the learner's own Race Kit track: a short countdown, then throttle and steering
// from the keyboard or the move joystick, a chase camera, gates round the track, a ghost of the best
// lap, and a three-lap race timed through the start line. Free driving carries on after the finish.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { TrialStudentAvatar, type WorldMoveInput } from "@/components/world3d/SharedWorldPlayer";
import { WORLD_AVATAR_SCALE } from "@/lib/world3d/world-scale";
import {
  KART_TOP_SPEED, newKart, newLaps, planRace, RACE_LAPS, raceGridPosition, raceMedal, stepKart, updateLaps,
  type KartWorld, type LapState, type RaceCourse, type RaceGate, type RaceMedal, type RaceMedals, type RaceStart,
} from "@/lib/world3d/race-driving";
import { ghostPoseAt, ghostRecorder, type GhostPose, type RaceGhost, type RaceRecord, type RaceRecords } from "@/lib/world3d/race-ghost";
import { kartEngine, kartSounds } from "@/lib/audio/kart-sfx";
import type { KartParts, KartStyle } from "@/lib/world3d/kart-garage";
import { RealmKart } from "./RealmKart";
import { useHeldKeys } from "../use-held-keys";

/** Kart model units to world metres: about three metres long. */
const KART_SCALE = 3.2;
/** Where the explorer sits, in world metres above the kart's base. */
const SEAT_HEIGHT = 1.22;
export const RACE_COUNTDOWN_SECONDS = 3;
const BASE_FOV = 60, BOOST_FOV = 74;
const GATE_WAITING = "#3fd0ff", GATE_PASSED = "#3dff6a";

/** How a race ended: the time from GO to the last lap, the medal won and whether it beat the best race. */
export type RaceFinish = { seconds: number; medal: RaceMedal | null; newBest: boolean; bestRace: number | null };
/** What the race HUD shows, written every frame by the driver and read by the HUD. */
export type RaceHud = {
  countdown: number; lap: number; laps: number; lapTime: number; raceTime: number; lastLap: number | null; bestLap: number | null;
  speed: number; boosting: boolean; gates: number; gatesPassed: number; medals: RaceMedals | null; finish: RaceFinish | null;
};
export const newRaceHud = (records: Pick<RaceRecords, "bestLap"> | null): RaceHud => ({
  countdown: RACE_COUNTDOWN_SECONDS, lap: 1, laps: RACE_LAPS, lapTime: 0, raceTime: 0, lastLap: null, bestLap: records?.bestLap ?? null,
  speed: 0, boosting: false, gates: 0, gatesPassed: 0, medals: null, finish: null,
});

const DRIVE_KEYS = { up: ["w", "arrowup"], down: ["s", "arrowdown"], left: ["a", "arrowleft"], right: ["d", "arrowright"] } as const;
const countBits = (bits: number) => { let n = 0; for (let b = bits; b; b &= b - 1) n++; return n; };

export function RaceKartDriver({ course, start, world, moveInputRef, hud, kart: { style, parts }, records, paused = false, night = false, onRecord }: {
  course: RaceCourse;
  start: RaceStart;
  world: KartWorld;
  /** The stick and buttons, read every frame. */
  moveInputRef: React.RefObject<WorldMoveInput>;
  hud: React.MutableRefObject<RaceHud>;
  kart: { style: KartStyle; parts: KartParts };
  /** This track's records when the race began: best times and the ghost to race. */
  records: RaceRecords;
  /** While the garage is open the kart and clock stand still. */
  paused?: boolean;
  night?: boolean;
  /** A new best lap (with its ghost) or best race, to keep. */
  onRecord: (record: RaceRecord) => void;
}) {
  const kartRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const ghostRef = useRef<THREE.Group>(null);
  const gateRefs = useRef<(THREE.Group | null)[]>([]);
  const keys = useHeldKeys();
  // The explorer sits still in the seat.
  const seated = useRef(false);
  const { camera } = useThree();
  const grid = raceGridPosition(start);
  // Gates and medal times are fixed for the race, like the records it began with.
  const [plan] = useState(() => planRace(course, start));
  const kart = useRef(newKart(grid.x, grid.z, grid.heading));
  const laps = useRef<LapState>(newLaps(0, records.bestLap));
  const clock = useRef(-RACE_COUNTDOWN_SECONDS);
  const lastCount = useRef(RACE_COUNTDOWN_SECONDS + 1);
  const ghost = useRef<RaceGhost | null>(records.ghost);
  const finish = useRef<RaceFinish | null>(null);
  const recorder = useMemo(() => ghostRecorder(), []);
  const engine = useMemo(() => kartEngine(), []);
  const scratch = useMemo(() => ({ chase: new THREE.Vector3(), ghostPose: { x: 0, z: 0, y: 0, heading: 0 } as GhostPose }), []);
  const shownGates = useRef(-1);

  useEffect(() => () => engine.stop(), [engine]);
  useEffect(() => {
    const lens = camera as THREE.PerspectiveCamera;
    return () => {
      if (lens.isPerspectiveCamera) { lens.fov = BASE_FOV; lens.updateProjectionMatrix(); }
    };
  }, [camera]);

  /** A lap just ended: keep a best lap and its ghost, and finish the race after the last lap. */
  function finishLap(seconds: number, bestBefore: number | null) {
    recorder.sample(seconds, kart.current);
    if (bestBefore === null || seconds < bestBefore) {
      const lapGhost = recorder.finish(seconds);
      if (lapGhost) ghost.current = lapGhost;
      onRecord({ track: records.track, kind: "lap", seconds, ghost: lapGhost });
    }
    recorder.reset();
    if (laps.current.laps !== RACE_LAPS || finish.current) { kartSounds.lap(); return; }
    const total = clock.current;
    const newBest = records.bestRace === null || total < records.bestRace;
    finish.current = { seconds: total, medal: raceMedal(total, plan.medals), newBest, bestRace: newBest ? total : records.bestRace };
    if (newBest) onRecord({ track: records.track, kind: "race", seconds: total });
    kartSounds.finish();
  }

  useFrame(({ camera: view }, rawDelta) => {
    if (paused) { engine.hush(); return; }
    const delta = Math.min(rawDelta, 1 / 20);
    const moveInput = moveInputRef.current;
    const held = (names: readonly string[]) => names.some((name) => keys.current.has(name));
    const throttle = THREE.MathUtils.clamp((held(DRIVE_KEYS.up) || moveInput.up ? 1 : 0) - (held(DRIVE_KEYS.down) || moveInput.down ? 1 : 0) + (moveInput.analogY ?? 0), -1, 1);
    const steer = THREE.MathUtils.clamp((held(DRIVE_KEYS.right) || moveInput.right ? 1 : 0) - (held(DRIVE_KEYS.left) || moveInput.left ? 1 : 0) + (moveInput.analogX ?? 0), -1, 1);

    clock.current += delta;
    const racing = clock.current >= 0;
    const count = Math.max(0, Math.ceil(-clock.current));
    if (count !== lastCount.current) { lastCount.current = count; kartSounds.countdown(count === 0); }
    const before = kart.current;
    kart.current = stepKart(before, racing ? { throttle, steer } : { throttle: 0, steer: 0 }, course, world, delta);
    const now = kart.current;
    if (now.boost > before.boost) kartSounds.boost();
    if (before.airborne && !now.airborne) kartSounds.land(-before.vy / 12);
    engine.update(Math.abs(now.speed) / KART_TOP_SPEED, Math.abs(throttle), now.boost > 0);

    if (racing) {
      const was = laps.current;
      const next = updateLaps(was, start, plan.gates, before, now, clock.current);
      laps.current = next;
      if (next.laps > was.laps && next.lastLap !== null) finishLap(next.lastLap, was.bestLap);
      else if (countBits(next.gates) > countBits(was.gates)) kartSounds.gate();
      recorder.sample(clock.current - next.lapStartedAt, now);
    }
    const lap = laps.current;
    const passedCount = lap.armed ? plan.gates.length : countBits(lap.gates);
    const state = Object.assign(hud.current, {
      countdown: Math.max(0, -clock.current),
      lap: Math.min(lap.laps + 1, RACE_LAPS),
      laps: RACE_LAPS,
      lapTime: racing ? clock.current - lap.lapStartedAt : 0,
      raceTime: finish.current?.seconds ?? Math.max(0, clock.current),
      lastLap: lap.lastLap,
      bestLap: lap.bestLap,
      speed: Math.abs(now.speed),
      boosting: now.boost > 0,
      gates: plan.gates.length,
      gatesPassed: passedCount,
      medals: plan.medals,
      finish: finish.current,
    } satisfies RaceHud);

    const group = kartRef.current;
    if (group) {
      group.position.set(now.x, now.y, now.z);
      group.rotation.y = now.heading;
    }
    if (bodyRef.current) {
      // Nose up on take-off, down on landing; lean into turns.
      const pitch = now.airborne ? THREE.MathUtils.clamp(-now.vy * 0.04, -0.35, 0.35) : 0;
      const roll = steer * Math.min(1, Math.abs(now.speed) / 12) * 0.08;
      bodyRef.current.rotation.x += (pitch - bodyRef.current.rotation.x) * Math.min(1, delta * 10);
      bodyRef.current.rotation.z += (roll - bodyRef.current.rotation.z) * Math.min(1, delta * 8);
    }
    // The ghost waits on its first pose during the countdown, then drives the best lap each lap.
    const ghostGroup = ghostRef.current;
    if (ghostGroup) {
      const pose = scratch.ghostPose;
      const showing = ghost.current !== null && ghostPoseAt(ghost.current, state.lapTime, pose);
      ghostGroup.visible = showing;
      if (showing) { ghostGroup.position.set(pose.x, pose.y, pose.z); ghostGroup.rotation.y = pose.heading; }
    }
    // Gates light up green once passed this lap.
    const passed = lap.armed ? (1 << plan.gates.length) - 1 : lap.gates;
    if (passed !== shownGates.current) {
      shownGates.current = passed;
      gateRefs.current.forEach((gate, i) => gate?.traverse((part) => {
        const material = (part as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
        if (material?.color) material.color.set(passed & (1 << i) ? GATE_PASSED : GATE_WAITING);
      }));
    }

    // Chase camera: behind and above, looking a little ahead.
    const fx = Math.sin(now.heading), fz = Math.cos(now.heading);
    view.position.lerp(scratch.chase.set(now.x - fx * 9, now.y + 4.4, now.z - fz * 9), 1 - Math.pow(0.002, delta));
    view.lookAt(now.x + fx * 4, now.y + 1.2, now.z + fz * 4);
    const lens = view as THREE.PerspectiveCamera;
    if (lens.isPerspectiveCamera) {
      const fov = now.boost > 0 ? BOOST_FOV : BASE_FOV;
      if (Math.abs(lens.fov - fov) > 0.05) { lens.fov += (fov - lens.fov) * Math.min(1, delta * 6); lens.updateProjectionMatrix(); }
    }
  });

  return (
    <>
      <group ref={kartRef} position={[grid.x, 0, grid.z]} rotation={[0, grid.heading, 0]}>
        <group ref={bodyRef}>
          <group scale={KART_SCALE}><RealmKart realm={style} parts={parts} night={night} driver={false} /></group>
          <group position={[0, SEAT_HEIGHT, -0.15]} scale={WORLD_AVATAR_SCALE * 0.92}><TrialStudentAvatar movingRef={seated} /></group>
        </group>
      </group>
      <group ref={ghostRef} visible={false}><GhostKart style={style} /></group>
      {plan.gates.map((gate, i) => <RaceGateMarker key={i} gate={gate} world={world} groupRef={(node) => { gateRefs.current[i] = node; }} />)}
    </>
  );
}

/** The best lap's kart, see-through and glowing: one shared material, no shadows. */
function GhostKart({ style }: { style: KartStyle }) {
  const ref = useRef<THREE.Group>(null);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: "#9ff6ff", transparent: true, opacity: 0.38, depthWrite: false }), []);
  useLayoutEffect(() => {
    ref.current?.traverse((part) => {
      const mesh = part as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.material = material;
      mesh.castShadow = mesh.receiveShadow = false;
    });
  }, [material, style]);
  useEffect(() => () => material.dispose(), [material]);
  return <group ref={ref} scale={KART_SCALE}><RealmKart key={style} realm={style} driver /></group>;
}

/** A gate: a glowing ring on the track and a light column above it, so learners can see where to drive. */
function RaceGateMarker({ gate, world, groupRef }: { gate: RaceGate; world: KartWorld; groupRef: (node: THREE.Group | null) => void }) {
  const y = (world.groundHeightAt?.(gate.x, gate.z) ?? 0) + 0.06;
  return (
    <group ref={groupRef} position={[gate.x, y, gate.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <ringGeometry args={[gate.radius * 0.55, gate.radius * 0.62, 40]} />
        <meshBasicMaterial color={GATE_WAITING} transparent opacity={0.7} depthWrite={false} />
      </mesh>
      <mesh position={[0, 5, 0]} renderOrder={2}>
        <cylinderGeometry args={[0.35, 0.35, 10, 12, 1, true]} />
        <meshBasicMaterial color={GATE_WAITING} transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
