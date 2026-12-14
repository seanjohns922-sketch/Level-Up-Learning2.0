"use client";
// Play places: what every playable city place shares. A place has a model that stands in the world and
// a Play scene that takes over while the explorer is playing it: the stick, the one big action button,
// a line of text for the screen, and a chase camera. Play scenes work in the place's own space (plot
// centre at the origin, street side +z); in the hub, PlayStage stands them on their plot.
import { useFrame, useThree } from "@react-three/fiber";
import { createContext, Suspense, useContext, useLayoutEffect, useMemo, useRef, type ComponentType, type MutableRefObject, type ReactNode, type RefObject } from "react";
import * as THREE from "three";
import { TrialStudentAvatar, type WorldMoveInput } from "@/components/world3d/SharedWorldPlayer";
import type { CatalogueProps } from "@/components/world3d/premium-items/CatalogueKit";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import { useHeldKeys } from "../use-held-keys";

export type PlayLevel = CatalogueProps["level"];

/** What a place's Model is drawn with: the catalogue props, and whether the explorer is playing it now. */
export type PlayModelProps = CatalogueProps & { playing?: boolean };

/** What the screen shows while playing; the Play scene writes it, the page reads it a few times a second. */
export type PlayHud = {
  /** One short line: what to do now, or how it went ("Hole 3 · 2 shots"). */
  line: string;
  /** The big button's label ("PUTT", "SLIDE", "BOWL"), or null to hide it. */
  action: string | null;
  /** A score or time in the corner, if the place keeps one. */
  score?: string;
};

export type PlayProps = {
  level: PlayLevel;
  night: boolean;
  /** The on-screen stick and arrow buttons, read every frame. */
  moveInputRef: RefObject<WorldMoveInput>;
  /** Goes up by one on every press of the big button (or Space). */
  actionRef: MutableRefObject<number>;
  /** True while the big button (or Space) is held down: for aiming power, holding a throttle. */
  actionHeldRef: MutableRefObject<boolean>;
  hudRef: MutableRefObject<PlayHud>;
  /** Ends the play and hands the camera back. */
  onDone: () => void;
};

export type PlayPlace = {
  key: string;
  name: string;
  /** Names of the four levels. */
  levels: readonly [string, string, string, string];
  /** Plot in metres (width along the street, depth back from it). One hub square is 2 m. */
  plot: readonly [number, number];
  /** The part of the plot in use at a level (smaller levels fill less of it), for framing the view and shadows. Defaults to the whole plot. */
  area?: (level: PlayLevel) => { centre: readonly [number, number]; size: readonly [number, number] };
  /** One line for the preview: what the explorer does here. */
  play: string;
  /** The place as it stands in the world (and in the preview); `playing` lets it put away show pieces that would get in the way. */
  Model: ComponentType<PlayModelProps>;
  /** Drawn instead of nothing while playing, alongside the Model (it owns the camera and the explorer). */
  Play: ComponentType<PlayProps>;
};

/** The explorer at a spot, the hub's size, feet on y. */
export function PlayExplorer({ movingRef, groupRef, position = [0, 0, 0], rotationY = 0 }: {
  movingRef?: MutableRefObject<boolean>;
  groupRef?: RefObject<THREE.Group | null>;
  position?: readonly [number, number, number];
  rotationY?: number;
}) {
  const still = useRef(false);
  return (
    <group ref={groupRef} position={position as [number, number, number]} rotation={[0, rotationY, 0]}>
      <group position={[0, 0.73 + WORLD_AVATAR_SCALE_OFFSET, 0]} scale={WORLD_AVATAR_SCALE}>
        <Suspense fallback={null}><TrialStudentAvatar movingRef={movingRef ?? still} /></Suspense>
      </group>
    </group>
  );
}

const STICK_KEYS = { up: ["w", "arrowup"], down: ["s", "arrowdown"], left: ["a", "arrowleft"], right: ["d", "arrowright"] } as const;

/** Reads the stick and the arrow/WASD keys as x (right +) and y (up/forward +), each -1..1. */
export function useStick(moveInputRef: RefObject<WorldMoveInput>) {
  const keys = useHeldKeys();
  return () => {
    const input = moveInputRef.current;
    const held = (names: readonly string[]) => names.some((name) => keys.current.has(name));
    const x = THREE.MathUtils.clamp((held(STICK_KEYS.right) || input?.right ? 1 : 0) - (held(STICK_KEYS.left) || input?.left ? 1 : 0) + (input?.analogX ?? 0), -1, 1);
    const y = THREE.MathUtils.clamp((held(STICK_KEYS.up) || input?.up ? 1 : 0) - (held(STICK_KEYS.down) || input?.down ? 1 : 0) + (input?.analogY ?? 0), -1, 1);
    return { x, y };
  };
}

/** True once for each new press of the big button since the last frame it was asked. */
export function useActionPresses(actionRef: MutableRefObject<number>) {
  const seen = useRef<number | null>(null);
  return () => {
    // The first look only notes where the count stands, so a press from before play began doesn't count.
    if (seen.current === null) { seen.current = actionRef.current; return false; }
    if (actionRef.current === seen.current) return false;
    seen.current = actionRef.current;
    return true;
  };
}

const camGoal = new THREE.Vector3();
const camLook = new THREE.Vector3();
/**
 * A chase camera: eases to `distance` behind `heading` and `height` above the target, looking at it.
 * `snap` puts it there at once (the first frame of play, so it never sweeps in through the scenery).
 */
export function useChaseCamera() {
  const look = useRef(new THREE.Vector3());
  return (camera: THREE.Camera, target: THREE.Vector3, heading: number, delta: number, distance = 8, height = 3.5, ease = 4, snap = false) => {
    camGoal.set(target.x - Math.sin(heading) * distance, target.y + height, target.z - Math.cos(heading) * distance);
    const k = snap ? 1 : 1 - Math.exp(-ease * delta);
    camera.position.lerp(camGoal, k);
    camLook.copy(target).setY(target.y + 1.2);
    look.current.lerp(camLook, Math.min(1, k * 1.5));
    camera.lookAt(look.current);
  };
}

/** Where a place stands in the world: its plot centre (ground height in y) and its turn about straight up, in radians. */
export type PlaySpot = { x: number; y: number; z: number; turn: number };
type Stage = { camera: THREE.PerspectiveCamera; spot: PlaySpot; turn: THREE.Quaternion };
const StageContext = createContext<Stage | null>(null);
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Stands a Play scene on its plot in the world. The scene moves a camera of its own in the place's
 * space; each frame useSteadyFrame copies it onto the real camera, placed and turned with the plot.
 * Without a stage (the preview, where the place stands at the origin) scenes move the real camera.
 */
export function PlayStage({ spot, children }: { spot: PlaySpot; children: ReactNode }) {
  const real = useThree((three) => three.camera) as THREE.PerspectiveCamera;
  const stage = useMemo<Stage>(() => ({ camera: new THREE.PerspectiveCamera(), spot, turn: new THREE.Quaternion().setFromAxisAngle(UP, spot.turn) }), [spot]);
  // Before the scene's own effects run: start from where the real camera is, so the first ease is from the
  // explorer's view, and hand the real camera its lens back afterwards.
  useLayoutEffect(() => {
    const fov = real.fov;
    startStage(stage, real);
    return () => { real.fov = fov; real.updateProjectionMatrix(); };
  }, [stage, real]);
  return (
    <StageContext.Provider value={stage}>
      <group position={[spot.x, spot.y, spot.z]} rotation={[0, spot.turn, 0]}>{children}</group>
    </StageContext.Provider>
  );
}

/** The camera a Play scene moves: its stage's camera in the hub, the real one in the preview. */
export function usePlayCamera() {
  const real = useThree((three) => three.camera);
  return (useContext(StageContext)?.camera ?? real) as THREE.PerspectiveCamera;
}

/** Puts a stage's camera where the real one is (in the place's space), with the same lens. */
function startStage({ camera, spot, turn }: Stage, real: THREE.PerspectiveCamera) {
  camera.fov = real.fov; camera.aspect = real.aspect; camera.near = real.near; camera.far = real.far;
  camera.updateProjectionMatrix();
  const back = turn.clone().invert();
  camera.position.copy(real.position).sub(new THREE.Vector3(spot.x, spot.y, spot.z)).applyQuaternion(back);
  camera.quaternion.copy(back).multiply(real.quaternion);
}

/** Copies a stage's camera onto the real one: placed and turned with the plot, lens included. */
function showStage(stage: Stage, real: THREE.Camera) {
  const { camera, spot, turn } = stage;
  real.position.copy(camera.position).applyQuaternion(turn);
  real.position.x += spot.x; real.position.y += spot.y; real.position.z += spot.z;
  real.quaternion.copy(turn).multiply(camera.quaternion);
  const lens = real as THREE.PerspectiveCamera;
  if (lens.isPerspectiveCamera && Math.abs(lens.fov - camera.fov) > 0.01) { lens.fov = camera.fov; lens.updateProjectionMatrix(); }
}

/** Runs a callback every frame with a delta capped for slow devices (old school iPads drop frames). */
export function useSteadyFrame(step: (delta: number, elapsed: number, camera: THREE.Camera) => void) {
  const stage = useContext(StageContext);
  useFrame(({ camera, clock }, raw) => {
    step(Math.min(raw, 1 / 20), clock.elapsedTime, stage?.camera ?? camera);
    if (stage) showStage(stage, camera);
  });
}
