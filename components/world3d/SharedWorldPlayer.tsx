"use client";

import WorldAvatarJump from "./WorldAvatarJump";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import type { ExplorerPose } from "@/lib/world-together";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { PremiumExplorerAvatar, PremiumExplorerHead, supportsPremiumExplorer } from "./PremiumExplorerAvatar";
import { ExplorerBodyAccessories } from "./ExplorerWearables";
import { adventureOutfit } from "@/lib/avatar/adventure-outfits";
import { AdventureOutfitDetails } from "./AdventureOutfitDetails";
import { realmOutfit } from "@/lib/avatar/realm-outfits";
import { RealmOutfitDetails } from "./RealmOutfitDetails";
import { ExplorerAvatarHead, ExplorerCharacterGear } from "./ExplorerAvatarDetails";
import { DEFAULT_OUTFIT, type AvatarOutfit } from "@/components/avatar/StudentAvatar";
import { useCanonicalAvatarAppearance } from "@/lib/avatar-appearance";
import { collectCameraObstacleBoxes, keepCameraOutOfGround, pullCameraIn } from "@/lib/world3d/camera-obstacles";
import { useHeldKeys } from "./use-held-keys";
import { glideStep, type GlideSide } from "@/lib/world3d/walk-step";
import { liftArm, type ExplorerArmLift } from "@/lib/world3d/explorer-arms";

export type WorldMoveInput = { up: boolean; down: boolean; left: boolean; right: boolean; analogX?: number; analogY?: number; magnitude?: number; sprint?: boolean; jumpRequest?: number };
export type WorldLookInput = { x: number; y: number; magnitude: number };
export type WorldMovementBounds = { minX: number; maxX: number; minZ: number; maxZ: number };
/**
 * Takes over the follow camera for a moment (an arrival flyover). Each frame it gets where the
 * camera would normally be and what it would look at, and moves both in place to the shot it
 * wants. Blending into those exact values hands the camera back without a jump.
 */
export type WorldCameraIntro = (follow: { position: THREE.Vector3; target: THREE.Vector3 }, delta: number) => void;
export type WorldRoamEllipse = { centerZ: number; radiusX: number; radiusZ: number };
export type WorldInteractionTarget = { id: string; position: [number, number, number]; distance: number };

export const EMPTY_WORLD_MOVE_INPUT: WorldMoveInput = { up: false, down: false, left: false, right: false, analogX: 0, analogY: 0, magnitude: 0 };
export const EMPTY_WORLD_LOOK_INPUT: WorldLookInput = { x: 0, y: 0, magnitude: 0 };

type AvatarMotionProps = {
  movingRef: React.MutableRefObject<boolean>; sprintingRef?: React.MutableRefObject<boolean>;
  /** Optional: lifts the arms out to the sides (a cheer, a fist pump). */
  armsRef?: React.RefObject<ExplorerArmLift | null>;
};
export function TrialStudentAvatar(props: AvatarMotionProps) {
  const appearance = useCanonicalAvatarAppearance();
  const avatar = appearance ?? DEFAULT_OUTFIT;
  return <ExplorerAvatarModel avatar={avatar} {...props}/>;
}

export function ExplorerAvatarModel({avatar,...props}:AvatarMotionProps & {avatar:Required<AvatarOutfit>}) {
  const fallback = <ProceduralStudentAvatar avatar={avatar} {...props} />;
  return supportsPremiumExplorer(avatar)
    ? <Suspense fallback={fallback}><PremiumExplorerAvatar avatar={avatar} {...props} /></Suspense>
    : fallback;
}

export function ProceduralStudentAvatar({ avatar, movingRef, sprintingRef, armsRef }: AvatarMotionProps & {avatar:Required<AvatarOutfit>}) {
  const bodyRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);

  const skin = avatar.skin;
  const top = avatar.shirt;
  const topTrim = avatar.shirtTrim;
  const pants = avatar.pants;
  const shoes = avatar.shoes;
  const gaitPhase = useRef(0);

  useFrame((_, delta) => {
    const sprinting = Boolean(sprintingRef?.current);
    gaitPhase.current += delta * (sprinting ? 13.5 : 8.5);
    const strideStrength = sprinting ? 0.78 : 0.62;
    const stride = movingRef.current ? Math.sin(gaitPhase.current) * strideStrength : 0;
    const smoothing = 1 - Math.exp(-delta * 14);
    if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, stride, smoothing);
    if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -stride, smoothing);
    if (leftArmRef.current) leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -stride * 0.72, smoothing);
    if (rightArmRef.current) rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, stride * (avatar.held!=="none"?.3:.72), smoothing);
    const arms = armsRef?.current;
    if (arms && leftArmRef.current) liftArm(leftArmRef.current, -1, arms.left, smoothing);
    if (arms && rightArmRef.current) liftArm(rightArmRef.current, 1, arms.right, smoothing);
    if (bodyRef.current) {
      const targetY = movingRef.current ? Math.abs(Math.sin(gaitPhase.current * 2)) * (sprinting ? 0.05 : 0.035) : 0;
      bodyRef.current.position.y = THREE.MathUtils.lerp(bodyRef.current.position.y, targetY, smoothing);
    }
  });

  return (
    <group>
      <mesh position={[0, -0.73, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.56, 24]} />
        <meshBasicMaterial color="#02090c" transparent opacity={0.42} depthWrite={false} />
      </mesh>
      <group ref={bodyRef}>
        {[-1, 1].map((side) => (
          <group key={`leg-${side}`} ref={side === -1 ? leftLegRef : rightLegRef} position={[side * 0.18, 0.02, 0]}>
            <mesh position={[0, -0.32, 0]}><capsuleGeometry args={[.135,.35,6,12]} /><meshStandardMaterial color={pants} roughness={0.74} /></mesh>
            {avatar.top==='adventure_champion'&&<mesh position={[side*.127,-.33,.01]}><boxGeometry args={[.025,.48,.06]}/><meshStandardMaterial color={topTrim}/></mesh>}
            {avatar.top==='adventure_guardian'&&<mesh position={[0,-.22,.14]} scale={[.13,.14,.045]}><sphereGeometry args={[1,16,12]}/><meshStandardMaterial color="#b9cad7" metalness={.5} roughness={.4}/></mesh>}
            {avatar.shoeStyle==='boots'&&<group name="boot-shaft"><mesh position={[0,-.48,.025]}><cylinderGeometry args={[.16,.17,.3,12]}/><meshStandardMaterial color={shoes}/></mesh>{[-.46,-.53].map(y=><mesh key={y} position={[0,y,.185]} rotation={[0,0,-.1]}><boxGeometry args={[.18,.016,.018]}/><meshStandardMaterial color={new THREE.Color(shoes).lerp(new THREE.Color('#ffffff'),.3)}/></mesh>)}<mesh position={[0,-.72,.08]}><boxGeometry args={[.33,.035,.44]}/><meshStandardMaterial color="#35291f"/></mesh></group>}
            <mesh position={[0, -0.66, 0.08]} scale={[.16,.09,.24]}><sphereGeometry args={[1,16,12]} /><meshStandardMaterial color={shoes} roughness={0.62} /></mesh>
          </group>
        ))}
        <mesh position={[0, 0.4, 0]} scale={[1,1,.55]}><capsuleGeometry args={[.38,.12,8,20]} /><meshStandardMaterial color={top} roughness={0.66} /></mesh>
        {!realmOutfit(avatar.top)&&!adventureOutfit(avatar.top)&&<><mesh position={[0, 0.43, -0.215]}><boxGeometry args={[0.5, 0.52, 0.08]} /><meshStandardMaterial color={topTrim} roughness={0.64} /></mesh>
        <mesh position={[0, 0.52, 0.215]}><boxGeometry args={[0.12, 0.54, 0.045]} /><meshStandardMaterial color={topTrim} emissive={topTrim} emissiveIntensity={0.16} /></mesh></>}
        {[-1, 1].map((side) => (
          <group key={`arm-${side}`} ref={side === -1 ? leftArmRef : rightArmRef} position={[side * 0.47, 0.72, 0]}>
            <mesh position={[0, -0.38, 0]}><capsuleGeometry args={[.12,.5,6,12]} /><meshStandardMaterial color={top} roughness={0.68} /></mesh>
            <mesh position={[0, -0.85, 0]}><sphereGeometry args={[.105,16,12]} /><meshStandardMaterial color={skin} roughness={0.78} /></mesh>
            {side===1&&<group position={[0,-.85,avatar.held==="patternox_codemaster_gauntlet"?0:.08]} rotation={avatar.held==="patternox_codemaster_gauntlet"?[0,0,0]:[.25,0,-.17]}><ExplorerCharacterGear held={avatar.held} colour={avatar.heldColor||undefined}/></group>}
          </group>
        ))}
        {/* Rounded shoulders join the arms to the body, and a short neck carries the head. */}
        {[-1, 1].map((side) => <mesh key={`shoulder-${side}`} position={[side * 0.4, 0.66, 0]} scale={[1, .78, .78]}><sphereGeometry args={[.13,20,14]} /><meshStandardMaterial color={top} roughness={0.68} /></mesh>)}
        <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[.11,.13,.14,16]} /><meshStandardMaterial color={skin} roughness={0.85} /></mesh>
        {avatar.bottom==="skirt"||avatar.top==="dress"?<mesh position={[0,-.05,0]}><cylinderGeometry args={[.33,.48,.4,24]}/><meshStandardMaterial color={avatar.top==="dress"?top:pants}/></mesh>:null}
        <RealmOutfitDetails top={avatar.top}/><AdventureOutfitDetails top={avatar.top}/>
        <ExplorerBodyAccessories o={avatar} movingRef={movingRef}/>
        <group scale={[1.1,1.1,1.1]} position={[0,-.078,0]}>{avatar.hairStyle === 'swept' && avatar.face === 'smile'
          ? <Suspense fallback={<ExplorerAvatarHead o={avatar}/>}><PremiumExplorerHead avatar={avatar}/></Suspense>
          : <ExplorerAvatarHead o={avatar}/>}</group>

      </group>
    </group>
  );
}

// Explorers can step up onto low, flat surfaces (a dais, a stage, a step) instead
// of sinking into them. Every world puts its floor at y=0, so the explorer never
// goes below it; anything taller than a step, or not facing up, is ignored.
const STEP_HEIGHT = 1.2;
/** How often walking progress is checked, and the share of a full walk it must cover to count as walking. */
const STALL_WINDOW_MS = 250;
const STALL_PROGRESS_SHARE = 0.2;
/** The longest step one frame may take (the cars and boats use the same cap). */
const MAX_FRAME_SECONDS = 1 / 20;
const UP = new THREE.Vector3(0, -1, 0);

/** Solid, visible meshes worth standing on (instanced scenery like grass is skipped for speed). */
function collectStandableMeshes(scene: THREE.Object3D, player: THREE.Object3D) {
  const meshes: THREE.Mesh[] = [];
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh || !mesh.visible) return;
    const material = mesh.material as THREE.Material;
    if (Array.isArray(mesh.material) || (material.transparent && material.opacity < 0.6) || !material.depthWrite) return;
    for (let node: THREE.Object3D | null = mesh; node; node = node.parent) if (node === player || !node.visible) return;
    meshes.push(mesh);
  });
  return meshes;
}

/** The board the avatar rides on skate pieces. */
function SkateboardUnderfoot() {
  return (
    <group position={[0, 0.06, 0]}>
      <mesh castShadow><boxGeometry args={[0.42, 0.05, 1.15]} /><meshStandardMaterial color="#ff4fd8" roughness={0.5} /></mesh>
      {[-0.4, 0.4].flatMap((z) => [-0.15, 0.15].map((x) => <mesh key={`${x}${z}`} position={[x, -0.06, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.06, 0.06, 12]} /><meshStandardMaterial color="#ffe14d" /></mesh>))}
    </group>
  );
}

/** How solid the avatar stays while it is see-through. */
const SEE_THROUGH_OPACITY = 0.4;

export function SharedThirdPersonPlayer({
  initialPosition,
  spawnTarget,
  spawnNonce,
  moveInput: moveInputProp,
  lookInput: lookInputProp = EMPTY_WORLD_LOOK_INPUT,
  moveInputRef,
  lookInputRef,
  touchLookRightHalf = false,
  bounds,
  roamEllipse,
  interactionTargets = [],
  onNearestTargetId,
  initialYaw = 0,
  initialPitch = -0.08,
  cameraDistance = 9.5,
  cameraTargetHeight = 1.55,
  cameraLookAhead = 0,
  cameraMinY = 0.85,
  cameraMaxPitch,
  cameraEnabled = true,
  cameraIntroRef,
  movementEnabled = true,
  hidden = false,
  seeThrough = false,
  speed = 4.6,
  positionRef,
  poseRef,
  aimRef,
  groundHeightAt,
  canStandAt,
  speedFactorAt,
  bounceAt,
  rideHeightAt,
  swimSurfaceAt,
  solidHeightAt,
}: {
  initialPosition: [number, number, number];
  spawnTarget?: [number, number, number] | null;
  spawnNonce?: number;
  moveInput: WorldMoveInput;
  lookInput?: WorldLookInput;
  /** Live stick input, read every frame in place of the props: the world need not re-render while a stick moves. */
  moveInputRef?: React.RefObject<WorldMoveInput>;
  lookInputRef?: React.RefObject<WorldLookInput>;
  /** Dragging a finger on the right half of the world turns the camera (for worlds without a look stick). */
  touchLookRightHalf?: boolean;
  bounds: WorldMovementBounds;
  roamEllipse?: WorldRoamEllipse;
  interactionTargets?: WorldInteractionTarget[];
  onNearestTargetId?: (id: string | null) => void;
  initialYaw?: number;
  initialPitch?: number;
  cameraDistance?: number;
  cameraTargetHeight?: number;
  cameraLookAhead?: number;
  cameraMinY?: number;
  /** When set, the camera eases down to look at least this steeply (more negative looks further down). */
  cameraMaxPitch?: number;
  cameraEnabled?: boolean;
  /** While set, an intro shot drives the camera (see WorldCameraIntro). */
  cameraIntroRef?: React.RefObject<WorldCameraIntro | null>;
  movementEnabled?: boolean;
  hidden?: boolean;
  /** Fades the avatar so the ground right in front of it shows through (while building). */
  seeThrough?: boolean;
  speed?: number;
  positionRef?: React.MutableRefObject<{ x: number; z: number }>;
  /** Where the explorer is, which way they face and whether they're walking (shared with friends in the world). */
  poseRef?: React.MutableRefObject<ExplorerPose>;
  /** Written each frame: the way the camera looks, as a heading (0 looks along +z). Steady while the avatar turns to walk. */
  aimRef?: React.MutableRefObject<number>;
  /** Optional terrain: ground height under the player (added to the spawn height). */
  groundHeightAt?: (x: number, z: number) => number;
  /** Optional blocking: return false where the player may not walk (water, trees). */
  canStandAt?: (x: number, z: number) => boolean;
  /** Optional terrain speed: 1 is normal, less is slower (wading). */
  speedFactorAt?: (x: number, z: number) => number;
  /** Optional trampolines: bounce power at a spot (0 means no bounce). */
  bounceAt?: (x: number, z: number) => number;
  /** Optional ride-on pieces (skate ramps): surface height at a spot, or null off them. The avatar rides on a board there. */
  rideHeightAt?: (x: number, z: number) => number | null;
  /** Optional water: the surface height where the explorer is swimming, or null. A ripple rings them there. */
  swimSurfaceAt?: (x: number, z: number) => number | null;
  /** Optional: the height of solid ground, cliffs included (where it differs from the walkable floor). The camera stays out of it. */
  solidHeightAt?: (x: number, z: number) => number;
}) {
  const keys = useHeldKeys();
  const baseY = useRef(initialPosition[1]);
  const playerRef = useRef<THREE.Group | null>(null);
  const board = useRef<THREE.Group | null>(null);
  const movingRef = useRef(false);
  /** The side the explorer last glided round something, so it keeps sliding one way. */
  const glideSide = useRef<GlideSide | null>(null);
  /** Ground covered over the latest short window of walking, to tell a stall from a walk. */
  const stallWindow = useRef({ x: initialPosition[0], z: initialPosition[2], at: 0, stalled: false });
  const sprintingRef = useRef(false);
  const nearestIdRef = useRef<string | null>(null);
  const yaw = useRef(initialYaw);
  const pitch = useRef(initialPitch);
  const { camera, gl, scene } = useThree();
  const raycaster = useRef(new THREE.Raycaster());
  const standable = useRef<{ meshes: THREE.Mesh[]; refreshedAt: number }>({ meshes: [], refreshedAt: -Infinity });
  const surfaceY = useRef(0);
  const ripple = useRef<THREE.Mesh | null>(null);
  /** How much of its full distance the camera has (1 unless a wall pulled it in). */
  const cameraReach = useRef(1);
  const cameraObstacles = useRef<{ boxes: THREE.Box3[]; refreshedAt: number }>({ boxes: [], refreshedAt: -Infinity });
  // Scratch vectors reused every frame, so walking allocates nothing.
  const scratch = useMemo(() => ({ forward: new THREE.Vector3(), right: new THREE.Vector3(), movement: new THREE.Vector3(), look: new THREE.Vector3(), head: new THREE.Vector3(), camera: new THREE.Vector3(), probe: new THREE.Vector3(), aim: new THREE.Vector3() }), []);

  useEffect(() => {
    const element = gl.domElement;
    let dragging: number | null = null;
    let lastX = 0;
    let lastY = 0;
    const start = (event: PointerEvent) => {
      if (dragging !== null) return;
      if (event.pointerType === "touch") {
        // Touch turns the camera only where the world asks for it: the right half, beside a floating move stick.
        if (!touchLookRightHalf) return;
        const bounds = element.getBoundingClientRect();
        if (event.clientX < bounds.left + bounds.width / 2) return;
      }
      dragging = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const look = (event: PointerEvent) => {
      if (dragging !== event.pointerId) return;
      const turn = event.pointerType === "touch" ? 0.007 : 0.005;
      yaw.current -= (event.clientX - lastX) * turn;
      pitch.current = THREE.MathUtils.clamp(pitch.current - (event.clientY - lastY) * turn, -1.05, 1.2);
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const end = (event: PointerEvent) => { if (dragging === event.pointerId) dragging = null; };
    element.addEventListener("pointerdown", start);
    window.addEventListener("pointermove", look);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      element.removeEventListener("pointerdown", start);
      window.removeEventListener("pointermove", look);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, [gl, touchLookRightHalf]);

  useEffect(() => {
    if (!spawnTarget || !playerRef.current) return;
    playerRef.current.position.set(...spawnTarget);
    baseY.current = spawnTarget[1];
    surfaceY.current = 0;
    yaw.current = initialYaw;
    pitch.current = initialPitch;
    // Arrive facing the way the camera looks.
    playerRef.current.rotation.y = initialYaw + Math.PI;
  }, [initialPitch, initialYaw, spawnNonce, spawnTarget]);

  useEffect(() => {
    playerRef.current?.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
        const saved = material.userData.solid as { transparent: boolean; opacity: number; depthWrite: boolean } | undefined;
        if (seeThrough) {
          if (!saved) material.userData.solid = { transparent: material.transparent, opacity: material.opacity, depthWrite: material.depthWrite };
          material.transparent = true;
          material.opacity = SEE_THROUGH_OPACITY * (saved?.opacity ?? material.opacity);
          material.depthWrite = false;
        } else if (saved) {
          Object.assign(material, saved);
          delete material.userData.solid;
        }
        material.needsUpdate = true;
      }
    });
  }, [seeThrough]);

  useFrame((_, rawDelta) => {
    const player = playerRef.current;
    if (!player) return;
    // After a stall (loading, a tab switch) one long frame must not fling the explorer through a wall.
    const delta = Math.min(rawDelta, MAX_FRAME_SECONDS);
    const moveInput = moveInputRef?.current ?? moveInputProp;
    const lookInput = lookInputRef?.current ?? lookInputProp;
    const lookIntensity = THREE.MathUtils.clamp(lookInput.magnitude, 0, 1);
    const lookDirectionLength = Math.hypot(lookInput.x, lookInput.y);
    const lookX = lookDirectionLength > 0 ? lookInput.x / lookDirectionLength : 0;
    const lookY = lookDirectionLength > 0 ? lookInput.y / lookDirectionLength : 0;
    yaw.current -= lookX * lookIntensity * 2.1 * delta;
    pitch.current = THREE.MathUtils.clamp(pitch.current + lookY * lookIntensity * 1.65 * delta, -1.05, 1.2);
    if (cameraMaxPitch !== undefined && pitch.current > cameraMaxPitch) pitch.current += (cameraMaxPitch - pitch.current) * Math.min(1, delta * 4);
    const sinYaw = Math.sin(yaw.current);
    const cosYaw = Math.cos(yaw.current);
    const forward = scratch.forward.set(-sinYaw, 0, -cosYaw);
    const right = scratch.right.set(cosYaw, 0, -sinYaw);
    const movement = scratch.movement.set(0, 0, 0);
    if (keys.current.has("w") || keys.current.has("arrowup") || moveInput.up) movement.add(forward);
    if (keys.current.has("s") || keys.current.has("arrowdown") || moveInput.down) movement.sub(forward);
    if (keys.current.has("d") || keys.current.has("arrowright") || moveInput.right) movement.add(right);
    if (keys.current.has("a") || keys.current.has("arrowleft") || moveInput.left) movement.sub(right);
    const analogX = THREE.MathUtils.clamp(moveInput.analogX ?? 0, -1, 1);
    const analogY = THREE.MathUtils.clamp(moveInput.analogY ?? 0, -1, 1);
    movement.addScaledVector(forward, analogY);
    movement.addScaledVector(right, analogX);
    movingRef.current = movementEnabled && movement.lengthSq() > 0;
    sprintingRef.current = Boolean(moveInput.sprint || keys.current.has("shift"));
    if (movementEnabled && movement.lengthSq() > 0) {
      const keyboardActive = keys.current.has("w") || keys.current.has("arrowup") || keys.current.has("s") || keys.current.has("arrowdown") || keys.current.has("d") || keys.current.has("arrowright") || keys.current.has("a") || keys.current.has("arrowleft") || moveInput.up || moveInput.down || moveInput.left || moveInput.right;
      const intensity = keyboardActive ? 1 : THREE.MathUtils.clamp(moveInput.magnitude ?? Math.hypot(analogX, analogY), 0, 1);
      movement.normalize();
      player.rotation.y = Math.atan2(movement.x, movement.z);
      const movementSpeed = speed * (sprintingRef.current ? 1.75 : 1) * (speedFactorAt ? speedFactorAt(player.position.x, player.position.z) : 1);
      movement.multiplyScalar(movementSpeed * intensity * delta);
      if (!canStandAt) player.position.add(movement);
      else {
        const landed = glideStep(player.position.x, player.position.z, movement.x, movement.z, canStandAt, glideSide.current);
        glideSide.current = landed?.side ?? null;
        if (landed) player.position.set(landed.x, player.position.y, landed.z);
        // Boxed in: stand still rather than walk on the spot.
        else movingRef.current = false;
      }
      // Wedged in a pocket, the glide can shuffle back and forth without getting anywhere:
      // over each short window, too little ground covered means standing, not walking.
      const stall = stallWindow.current, now = performance.now();
      if (now - stall.at >= STALL_WINDOW_MS) {
        const covered = Math.hypot(player.position.x - stall.x, player.position.z - stall.z);
        stall.stalled = covered < movementSpeed * intensity * (STALL_WINDOW_MS / 1000) * STALL_PROGRESS_SHARE;
        Object.assign(stall, { x: player.position.x, z: player.position.z, at: now });
      }
      if (stall.stalled) movingRef.current = false;
    } else {
      // Standing still starts a fresh window, so a new walk never begins marked as stalled.
      Object.assign(stallWindow.current, { x: player.position.x, z: player.position.z, at: performance.now(), stalled: false });
    }
    player.position.x = THREE.MathUtils.clamp(player.position.x, bounds.minX, bounds.maxX);
    player.position.z = THREE.MathUtils.clamp(player.position.z, bounds.minZ, bounds.maxZ);
    if (roamEllipse) {
      const normalizedX = player.position.x / roamEllipse.radiusX;
      const normalizedZ = (player.position.z - roamEllipse.centerZ) / roamEllipse.radiusZ;
      const distance = Math.hypot(normalizedX, normalizedZ);
      if (distance > 1) {
        player.position.x = (normalizedX / distance) * roamEllipse.radiusX;
        player.position.z = roamEllipse.centerZ + (normalizedZ / distance) * roamEllipse.radiusZ;
      }
    }

    const ride = rideHeightAt?.(player.position.x, player.position.z) ?? null;
    if (board.current) board.current.visible = ride !== null;
    if (groundHeightAt) {
      // Terrain alone stays exact; with ride-on pieces the climb is eased so ramps never jolt.
      const target = groundHeightAt(player.position.x, player.position.z) + (ride ?? 0);
      surfaceY.current = rideHeightAt ? surfaceY.current + (target - surfaceY.current) * Math.min(1, delta * 14) : target;
      player.position.y = baseY.current + surfaceY.current;
    } else {
      // Step onto low flat surfaces; the list of candidates refreshes every 1.5 s.
      const now = performance.now();
      if (now - standable.current.refreshedAt > 1500) standable.current = { meshes: collectStandableMeshes(scene, player), refreshedAt: now };
      const ray = raycaster.current;
      ray.set(scratch.probe.set(player.position.x, surfaceY.current + STEP_HEIGHT, player.position.z), UP);
      ray.far = STEP_HEIGHT + surfaceY.current + 0.5;
      let target = ride ?? 0;
      for (const hit of ray.intersectObjects(standable.current.meshes, false)) {
        if (!hit.face) continue;
        const normalY = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y;
        if (normalY > 0.6) { target = Math.max(target, hit.point.y); break; }
      }
      surfaceY.current += (target - surfaceY.current) * Math.min(1, delta * (target > surfaceY.current ? 12 : 16));
      player.position.y = baseY.current + surfaceY.current;
    }

    const swimSurface = swimSurfaceAt?.(player.position.x, player.position.z) ?? null;
    if (ripple.current) {
      ripple.current.visible = swimSurface !== null && !hidden;
      if (swimSurface !== null) {
        const pulse = 1 + Math.sin(performance.now() / 260) * 0.08 + (movingRef.current ? 0.15 : 0);
        ripple.current.position.set(player.position.x, baseY.current + swimSurface + 0.02, player.position.z);
        ripple.current.scale.set(pulse, pulse, pulse);
      }
    }

    if (positionRef) {
      positionRef.current.x = player.position.x;
      positionRef.current.z = player.position.z;
    }
    if (aimRef) aimRef.current = yaw.current + Math.PI;
    if (poseRef) {
      const pose = poseRef.current;
      pose.x = player.position.x; pose.y = player.position.y; pose.z = player.position.z;
      pose.heading = player.rotation.y; pose.moving = movingRef.current;
    }

    if (cameraEnabled) {
      const cosPitch = Math.cos(pitch.current);
      const lookDirection = scratch.look.set(-sinYaw * cosPitch, Math.sin(pitch.current), -cosYaw * cosPitch);
      const head = scratch.head.set(player.position.x, player.position.y + 1.55 * WORLD_AVATAR_SCALE + WORLD_AVATAR_SCALE_OFFSET, player.position.z);
      const desiredCamera = scratch.camera.copy(head).addScaledVector(lookDirection, -cameraDistance);
      // Over water the camera keeps above the surface, never down in a pond with the swimmer.
      const cameraGround = groundHeightAt ? Math.max(groundHeightAt(desiredCamera.x, desiredCamera.z), swimSurfaceAt?.(desiredCamera.x, desiredCamera.z) ?? -Infinity) : 0;
      desiredCamera.y = Math.max(desiredCamera.y, cameraMinY + cameraGround);
      // Walls between the camera and the explorer pull it in at once; it eases back out when clear.
      const now = performance.now();
      if (now - cameraObstacles.current.refreshedAt > 500) cameraObstacles.current = { boxes: collectCameraObstacleBoxes(scene, cameraObstacles.current.boxes), refreshedAt: now };
      const { boxes } = cameraObstacles.current;
      const fullReach = head.distanceTo(desiredCamera);
      if (solidHeightAt) keepCameraOutOfGround(head, desiredCamera, solidHeightAt);
      pullCameraIn(head, desiredCamera, boxes);
      const intro = cameraIntroRef?.current;
      // An intro shot sets the camera outright; otherwise it eases after the explorer.
      const follow = intro ? 1 : 1 - Math.pow(0.0001, delta);
      if (!intro) {
        camera.position.lerp(desiredCamera, follow);
        pullCameraIn(head, camera.position, boxes);
      }
      // Pulled in close, the camera aims at the explorer's head, not over it, so they stay in frame.
      const reach = fullReach > 0 ? head.distanceTo(desiredCamera) / fullReach : 1;
      cameraReach.current = reach < cameraReach.current ? reach : cameraReach.current + (reach - cameraReach.current) * follow;
      const aim = scratch.aim.set(player.position.x + forward.x * cameraLookAhead, player.position.y + cameraTargetHeight, player.position.z + forward.z * cameraLookAhead).lerp(head, 1 - cameraReach.current);
      if (intro) {
        intro({ position: desiredCamera, target: aim }, delta);
        camera.position.copy(desiredCamera);
      }
      camera.lookAt(aim);
    }

    let nearestId: string | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const target of interactionTargets) {
      const distance = Math.hypot(player.position.x - target.position[0], player.position.z - target.position[2]);
      if (distance <= target.distance && distance < nearestDistance) {
        nearestId = target.id;
        nearestDistance = distance;
      }
    }
    if (nearestId !== nearestIdRef.current) {
      nearestIdRef.current = nearestId;
      onNearestTargetId?.(nearestId);
    }
  });

  return <>{swimSurfaceAt ? <SwimRipple meshRef={ripple} /> : null}<group ref={playerRef} position={initialPosition} rotation={[0, Math.PI, 0]} visible={!hidden}><WorldAvatarJump request={moveInputProp.jumpRequest} enabled={movementEnabled && !hidden} resetKey={spawnNonce} bounce={bounceAt ? () => bounceAt(playerRef.current?.position.x ?? 0, playerRef.current?.position.z ?? 0) : undefined}><group scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}><TrialStudentAvatar movingRef={movingRef} sprintingRef={sprintingRef} /></group><group ref={board} visible={false}><SkateboardUnderfoot /></group></WorldAvatarJump></group></>;
}

/** The ring of white water round a swimmer's shoulders. */
function SwimRipple({ meshRef }: { meshRef: React.RefObject<THREE.Mesh | null> }) {
  return <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={3}><ringGeometry args={[0.42, 0.62, 32]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.65} depthWrite={false} /></mesh>;
}

function WorldJumpButton({ onJump }: { onJump: () => void }) {
  return <>
    <button type="button" className="worldJumpButton" data-world-jump aria-label="Jump" aria-keyshortcuts="Space" title="Jump: press Space or tap this button"
      onClick={(event) => { event.preventDefault(); event.stopPropagation(); onJump(); }}
      style={{ position: "absolute", right: "max(166px, calc(env(safe-area-inset-right) + 160px))", bottom: "max(42px, calc(env(safe-area-inset-bottom) + 36px))", zIndex: 33, width: 70, height: 70, border: "2px solid rgba(255,244,220,.58)", borderRadius: "50%", background: "rgba(15,23,42,.9)", color: "#fff8e8", boxShadow: "0 10px 28px rgba(0,0,0,.32)", fontSize: 12, fontWeight: 950, cursor: "pointer", touchAction: "manipulation", userSelect: "none", WebkitUserSelect: "none", pointerEvents: "auto" }}>
      <span aria-hidden="true" style={{ display: "block", fontSize: 22, lineHeight: 1 }}>↑</span>
      JUMP<span style={{ display: "block", fontSize: 9, fontWeight: 600 }}>Space / tap</span>
    </button>
    <style>{`@media(max-width:560px){.worldJumpButton{right:max(48px,calc(env(safe-area-inset-right) + 42px))!important;bottom:max(244px,calc(env(safe-area-inset-bottom) + 238px))!important}}.worldJumpButton:focus-visible{outline:3px solid #facc15;outline-offset:4px}.worldJumpButton:active{transform:scale(.94)}`}</style>
  </>;
}

function WorldSprintButton({ active, onChange }: { active: boolean; onChange: (active: boolean) => void }) {
  return (
    <button
      type="button"
      aria-label={active ? "Stop running faster" : "Run faster"}
      aria-pressed={active}
      title="Tap to toggle running. Double-click the world or hold Shift while moving."
      data-world-sprint
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onChange(!active);
      }}
      style={{
        position: "absolute",
        left: "max(166px, calc(env(safe-area-inset-left) + 160px))",
        bottom: "max(42px, calc(env(safe-area-inset-bottom) + 36px))",
        zIndex: 33,
        width: 70,
        height: 70,
        border: `2px solid ${active ? "#fde68a" : "rgba(255,244,220,.58)"}`,
        borderRadius: "50%",
        background: active ? "linear-gradient(145deg, #facc15, #f59e0b)" : "rgba(15,23,42,.9)",
        color: active ? "#422006" : "#fff8e8",
        boxShadow: active ? "0 0 0 5px rgba(250,204,21,.2), 0 10px 28px rgba(0,0,0,.35)" : "0 10px 28px rgba(0,0,0,.32)",
        fontSize: 12,
        fontWeight: 950,
        letterSpacing: ".08em",
        cursor: "pointer",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      <span aria-hidden="true" style={{ display: "block", fontSize: 20, lineHeight: 1 }}>⚡</span>
      RUN
    </button>
  );
}

/** Double-click the world (or double-tap it on a touch screen) to toggle running. */
function WorldDoubleTapSprint({ onToggle }: { onToggle: () => void }) {
  const onToggleRef = useRef(onToggle);
  useEffect(() => { onToggleRef.current = onToggle; }, [onToggle]);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-world3d-root]");
    if (!root) return;
    let lastTouch: { at: number; x: number; y: number } | null = null;

    const toggleSprint = () => onToggleRef.current();
    const isWorldCanvas = (target: EventTarget | null) => target instanceof HTMLCanvasElement;
    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || !isWorldCanvas(event.target)) {
        lastTouch = null;
        return;
      }
      const now = performance.now();
      const closeToLastTap = lastTouch
        && now - lastTouch.at <= 340
        && Math.hypot(event.clientX - lastTouch.x, event.clientY - lastTouch.y) <= 36;
      if (closeToLastTap) {
        event.preventDefault();
        lastTouch = null;
        toggleSprint();
        return;
      }
      lastTouch = { at: now, x: event.clientX, y: event.clientY };
    };

    root.addEventListener("pointerup", onPointerUp);
    return () => {
      root.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  return null;
}

export function WorldMovePad({ input, onChange }: { input: WorldMoveInput; onChange: (input: WorldMoveInput) => void }) {
  const button = (label: "UP" | "DOWN" | "LEFT" | "RIGHT") => {
    const key = label.toLowerCase() as "up" | "down" | "left" | "right";
    const display = label === "UP" ? "^" : label === "DOWN" ? "v" : label === "LEFT" ? "<" : ">";
    return (
      <button
        type="button"
        aria-label={`Move ${key}`}
        onPointerDown={() => onChange({ ...input, [key]: true })}
        onPointerUp={() => onChange({ ...input, [key]: false })}
        onPointerCancel={() => onChange({ ...input, [key]: false })}
        onPointerLeave={() => onChange({ ...input, [key]: false })}
        style={{ width: 44, height: 44, border: "1px solid rgba(255,255,255,0.24)", borderRadius: 7, background: input[key] ? "#f8fafc" : "rgba(15,23,42,0.88)", color: input[key] ? "#0f172a" : "#f8fafc", fontSize: 18, fontWeight: 900, cursor: "pointer", touchAction: "none" }}
      >{display}</button>
    );
  };
  return <><WorldDoubleTapSprint onToggle={() => onChange({ ...input, sprint: !input.sprint })} /><WorldJumpButton onJump={() => onChange({ ...input, jumpRequest: (input.jumpRequest ?? 0) + 1 })} /><div style={{ position: "absolute", left: 16, bottom: 18, display: "grid", gridTemplateColumns: "44px 44px 44px", gap: 7, pointerEvents: "auto" }}><span />{button("UP")}<span />{button("LEFT")}{button("DOWN")}{button("RIGHT")}</div><WorldSprintButton active={Boolean(input.sprint)} onChange={(sprint) => onChange({ ...input, sprint })} /></>;
}

function WorldAnalogJoystick({ side, label, dataAttribute, onChange }: { side: "left" | "right"; label: string; dataAttribute: "move" | "look"; onChange: (input: { x: number; y: number; magnitude: number }) => void }) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const maxTravel = 37;
  const deadZone = 0.12;

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const stop = () => {
      pointerIdRef.current = null;
      setKnob({ x: 0, y: 0, active: false });
      onChangeRef.current({ x: 0, y: 0, magnitude: 0 });
    };
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
      onChangeRef.current({ x: 0, y: 0, magnitude: 0 });
    };
  }, []);

  function update(clientX: number, clientY: number) {
    const base = baseRef.current;
    if (!base) return;
    const bounds = base.getBoundingClientRect();
    const rawX = clientX - (bounds.left + bounds.width / 2);
    const rawY = clientY - (bounds.top + bounds.height / 2);
    const distance = Math.hypot(rawX, rawY);
    const scale = distance > maxTravel ? maxTravel / distance : 1;
    const x = rawX * scale;
    const y = rawY * scale;
    const normalizedX = x / maxTravel;
    const normalizedY = -y / maxTravel;
    const rawMagnitude = Math.min(1, distance / maxTravel);
    const magnitude = rawMagnitude <= deadZone ? 0 : (rawMagnitude - deadZone) / (1 - deadZone);
    setKnob({ x, y, active: true });
    onChangeRef.current({ x: magnitude ? normalizedX : 0, y: magnitude ? normalizedY : 0, magnitude });
  }

  function release(event?: React.PointerEvent<HTMLDivElement>) {
    if (event && pointerIdRef.current !== event.pointerId) return;
    if (event && baseRef.current?.hasPointerCapture(event.pointerId)) baseRef.current.releasePointerCapture(event.pointerId);
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onChangeRef.current({ x: 0, y: 0, magnitude: 0 });
  }

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label={label}
      title={label}
      data-world-joystick={dataAttribute}
      data-active={knob.active ? "true" : "false"}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (pointerIdRef.current !== null) return;
        event.preventDefault();
        event.stopPropagation();
        pointerIdRef.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        update(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (pointerIdRef.current !== event.pointerId) return;
        event.preventDefault();
        event.stopPropagation();
        update(event.clientX, event.clientY);
      }}
      onPointerUp={(event) => { event.preventDefault(); event.stopPropagation(); release(event); }}
      onPointerCancel={(event) => { event.preventDefault(); event.stopPropagation(); release(event); }}
      onLostPointerCapture={() => {
        if (pointerIdRef.current !== null) release();
      }}
      style={{ position: "absolute", [side]: side === "left" ? "max(24px, calc(env(safe-area-inset-left) + 18px))" : "max(24px, calc(env(safe-area-inset-right) + 18px))", bottom: "max(24px, calc(env(safe-area-inset-bottom) + 18px))", zIndex: 32, width: 124, height: 124, border: "2px solid rgba(255,244,220,.52)", borderRadius: "50%", background: "radial-gradient(circle, rgba(32,44,39,.7) 0 34%, rgba(15,23,42,.9) 35% 100%)", boxShadow: "0 10px 30px rgba(0,0,0,.32), inset 0 0 0 8px rgba(255,255,255,.04)", touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", pointerEvents: "auto" }}
    >
      <div aria-hidden="true" style={{ position: "absolute", left: "50%", top: "50%", width: 50, height: 50, border: "2px solid rgba(255,255,255,.72)", borderRadius: "50%", background: knob.active ? "#f4c95d" : "#f8fafc", boxShadow: "0 6px 16px rgba(0,0,0,.35)", transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`, transition: knob.active ? "none" : "transform 120ms ease-out, background 120ms ease-out" }} />
    </div>
  );
}

/** The move joystick, with Run and Jump. While driving a kart it steers and accelerates, without Run or Jump. */
export function WorldJoystick({ input, onChange, driving = false }: { input: WorldMoveInput; onChange: (input: WorldMoveInput) => void; driving?: boolean }) {
  // Every change builds on the last input sent, not the last one rendered: a parent may keep
  // the stick's direction out of state (see sameWorldMoveButtons), and Run or Jump must not drop it.
  const latest = useRef(input);
  useEffect(() => { latest.current = input; }, [input]);
  const change = useCallback((patch: Partial<WorldMoveInput>) => {
    latest.current = { ...latest.current, ...patch };
    onChange(latest.current);
  }, [onChange]);
  const stick = <WorldAnalogJoystick side="left" label={driving ? "Driving joystick. Push up to go, down to brake, left and right to steer." : "Movement joystick. Drag in any direction to move."} dataAttribute="move" onChange={({ x, y, magnitude }) => change({ up: false, down: false, left: false, right: false, analogX: x, analogY: y, magnitude })} />;
  if (driving) return stick;
  return <><WorldDoubleTapSprint onToggle={() => change({ sprint: !latest.current.sprint })} /><WorldJumpButton onJump={() => change({ jumpRequest: (latest.current.jumpRequest ?? 0) + 1 })} />{stick}<WorldSprintButton active={Boolean(input.sprint)} onChange={(sprint) => change({ sprint })} /></>;
}

/** True when two move inputs differ only in the stick's direction, which needs no re-render when read from a ref. */
export function sameWorldMoveButtons(a: WorldMoveInput, b: WorldMoveInput) {
  return a.up === b.up && a.down === b.down && a.left === b.left && a.right === b.right && Boolean(a.sprint) === Boolean(b.sprint) && (a.jumpRequest ?? 0) === (b.jumpRequest ?? 0);
}

export function WorldLookJoystick({ onChange }: { onChange: (input: WorldLookInput) => void }) {
  return <WorldAnalogJoystick side="right" label="Camera joystick. Drag to look around." dataAttribute="look" onChange={onChange} />;
}

/** E (the key the dock shows) or Enter runs the nearby action, unless the learner is typing. */
export function KeyboardWorldAction({ enabled, onAction }: { enabled: boolean; onAction: () => void }) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!enabled || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (event.key === "Enter" || event.key.toLowerCase() === "e") onAction();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [enabled, onAction]);
  return null;
}
