"use client";

import WorldAvatarJump from "./WorldAvatarJump";
import { WORLD_AVATAR_FOOT_Y, WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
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
import { NO_CAMERA_POSTS, collectCameraObstacleBoxes, keepCameraOutOfGround, pullCameraIn, type CameraPosts } from "@/lib/world3d/camera-obstacles";
import { followFocus } from "@/lib/world3d/camera-clearance";
import type { ArrivalFollow } from "@/lib/world3d/realm-arrival";
import { isKeyboardRunning, useHeldKeys } from "./use-held-keys";
import { glideStep, type GlideSide } from "@/lib/world3d/walk-step";
import { liftArm, type ExplorerArmLift } from "@/lib/world3d/explorer-arms";
import { poseStance, stanceLimbs, stancePace, type ExplorerStance } from "@/lib/world3d/explorer-stance";
import { railContact, railLength, railPoint, skateLipAt, skatePiece, skateRails, type PlacedSkatePiece, type SkateLipKind, type SkateRail } from "@/lib/world3d/skate-kit";
import { makeSkateVoices, skateSounds, swimSounds } from "@/lib/audio/skate-sfx";
import { PlayerParticles, PlayerTrickCallout, type PlayCalloutShow, type PlayParticles } from "./PlayerPlayFx";

export type WorldMoveInput = { up: boolean; down: boolean; left: boolean; right: boolean; analogX?: number; analogY?: number; magnitude?: number; sprint?: boolean; jumpRequest?: number };
export type WorldLookInput = { x: number; y: number; magnitude: number };
export type WorldMovementBounds = { minX: number; maxX: number; minZ: number; maxZ: number };
/**
 * Takes over the follow camera for a moment (an arrival flyover). Each frame it gets where the
 * camera would normally be and what it would look at, and moves both in place to the shot it
 * wants. Blending into those exact values hands the camera back without a jump.
 */
/** An intro shot: it rewrites the normal camera's position and aim (see ArrivalFollow) each frame. */
export type WorldCameraIntro = (follow: ArrivalFollow & { position: THREE.Vector3; target: THREE.Vector3 }, delta: number) => void;
export type WorldRoamEllipse = { centerZ: number; radiusX: number; radiusZ: number };
export type WorldInteractionTarget = { id: string; position: [number, number, number]; distance: number };

export const EMPTY_WORLD_MOVE_INPUT: WorldMoveInput = { up: false, down: false, left: false, right: false, analogX: 0, analogY: 0, magnitude: 0 };
/**
 * Where the follow camera sits behind the explorer, the same in every world: far enough back that
 * the explorer stays clear of the bottom action bar, aimed a little above their head.
 */
export const WORLD_FOLLOW_CAMERA = { distance: 13, targetHeight: 3.3, pitch: -0.1 } as const;

export const EMPTY_WORLD_LOOK_INPUT: WorldLookInput = { x: 0, y: 0, magnitude: 0 };

type AvatarMotionProps = {
  movingRef: React.MutableRefObject<boolean>; sprintingRef?: React.MutableRefObject<boolean>;
  /** Optional: lifts the arms out to the sides (a cheer, a fist pump). */
  armsRef?: React.RefObject<ExplorerArmLift | null>;
  /** Optional: riding a board or swimming instead of walking (walking when unset). */
  stanceRef?: React.RefObject<ExplorerStance | null>;
};
/** Arms hanging straight down. */
const ARMS_DOWN: ExplorerArmLift = { left: 0, right: 0 };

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

export function ProceduralStudentAvatar({ avatar, movingRef, sprintingRef, armsRef, stanceRef }: AvatarMotionProps & {avatar:Required<AvatarOutfit>}) {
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
  /** How far the arms have eased back down since the last ride or swim (1 once settled). */
  const unposed = useRef(1);

  useFrame((_, delta) => {
    const stance = stanceRef?.current ?? "walk";
    if (stance !== "walk") {
      const limbs = [leftLegRef.current, rightLegRef.current, leftArmRef.current, rightArmRef.current] as const;
      if (!limbs[0] || !limbs[1] || !limbs[2] || !limbs[3]) return;
      gaitPhase.current += delta * stancePace(stance, movingRef.current);
      unposed.current = 0;
      poseStance([limbs[0], limbs[1], limbs[2], limbs[3]], bodyRef.current, stanceLimbs(stance, gaitPhase.current, movingRef.current), [-1, 1], 1 - Math.exp(-delta * 14));
      return;
    }
    const sprinting = Boolean(sprintingRef?.current);
    gaitPhase.current += delta * (sprinting ? 13.5 : 8.5);
    const strideStrength = sprinting ? 0.78 : 0.62;
    const stride = movingRef.current ? Math.sin(gaitPhase.current) * strideStrength : 0;
    const smoothing = 1 - Math.exp(-delta * 14);
    if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, stride, smoothing);
    if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -stride, smoothing);
    if (leftArmRef.current) leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -stride * 0.72, smoothing);
    if (rightArmRef.current) rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, stride * (avatar.held!=="none"?.3:.72), smoothing);
    // Back on foot after riding or swimming, the arms ease down again; walking alone never moves them sideways.
    const arms = armsRef?.current ?? (unposed.current < 1 ? ARMS_DOWN : null);
    if (!armsRef?.current && unposed.current < 1) unposed.current = Math.min(1, unposed.current + delta * 2);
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

/* ───────── Skating and swimming ───────── */

/** The pull back down in the air (metres a second squared): a little floatier than real, so airs read clearly. */
const SKATE_GRAVITY = 16;
/** The slowest speed (metres a second) up a ramp that still launches off its lip. */
const LAUNCH_SPEED = 3;
/** The slowest speed that locks onto a rail. */
const GRIND_SPEED = 2.2;
/** How far the rider stands above the ground on the board's deck. */
const BOARD_DECK = 0.145;
/** Seconds the board stays out after rolling off a piece, so small gaps between pieces don't flicker it. */
const BOARD_HOLD = 0.3;
/** How far a swimmer leans forward (radians) swimming along and floating still. They turn about the chest, lifted a touch, so the head stays up. */
const SWIM_LEAN = 0.85;
const SWIM_TREAD_LEAN = 0.3;
const SWIM_PIVOT = 0.6;
const SWIM_LIFT = 0.38;

/** A ride through the air: height and speeds, any turn still to make, and where it started and topped out. */
type SkateAir = { y: number; vy: number; vx: number; vz: number; spin: number; spinRate: number; turned: number; from: number; peak: number; kind: SkateLipKind | "hop" };
type SkateGrind = { rail: SkateRail; dir: 1 | -1; t: number; speed: number; time: number; sparkAt: number };
/** Everything a skating explorer carries from frame to frame. The pose numbers ease towards their targets. */
type SkateRide = {
  speed: number; lastX: number; lastZ: number;
  air: SkateAir | null; grind: SkateGrind | null;
  /** Seconds before the rider may lock onto a rail again after leaving one. */
  railCooldown: number;
  onLip: boolean; hop: number; offBoard: number;
  pitch: number; roll: number; pivot: number; lift: number;
};
const newSkateRide = (x: number, z: number): SkateRide => ({ speed: 0, lastX: x, lastZ: z, air: null, grind: null, railCooldown: 0, onLip: false, hop: 0, offBoard: BOARD_HOLD, pitch: 0, roll: 0, pivot: 0, lift: 0 });
/** Takes off at height `y`; any `spin` (radians) is spread over most of the time in the air. */
function takeOff(y: number, vy: number, vx: number, vz: number, spin: number, kind: SkateAir["kind"]): SkateAir {
  return { y, vy, vx, vz, spin, spinRate: spin / Math.max(0.2, ((2 * vy) / SKATE_GRAVITY) * 0.8), turned: 0, from: y, peak: y, kind };
}
/** The shortest way round from one heading to another, in radians. */
const turnTowards = (from: number, to: number) => THREE.MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;

/** Placed skate pieces, read off the scene: each model is tagged with its asset key and placed by its group. */
function collectSkatePieces(scene: THREE.Object3D): PlacedSkatePiece[] {
  const pieces: PlacedSkatePiece[] = [];
  scene.traverse((object) => {
    const piece = skatePiece(object.userData.skatePiece);
    if (!piece) return;
    const e = object.matrixWorld.elements;
    // The model's own x axis, out in the world, gives its turn about y.
    pieces.push({ x: e[12], z: e[14], rotation: (Math.atan2(-e[2], e[0]) * 180) / Math.PI, piece });
  });
  return pieces;
}

/** The board the avatar rides on skate pieces. */
function SkateboardUnderfoot() {
  return (
    <group position={[0, 0.06, 0]}>
      <mesh castShadow><boxGeometry args={[0.5, 0.05, 1.3]} /><meshStandardMaterial color="#ff4fd8" roughness={0.5} /></mesh>
      {[-0.45, 0.45].flatMap((z) => [-0.18, 0.18].map((x) => <mesh key={`${x}${z}`} position={[x, -0.06, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.06, 0.06, 12]} /><meshStandardMaterial color="#ffe14d" /></mesh>))}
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
  initialPitch = WORLD_FOLLOW_CAMERA.pitch,
  cameraDistance = WORLD_FOLLOW_CAMERA.distance,
  cameraTargetHeight = WORLD_FOLLOW_CAMERA.targetHeight,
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
  cameraPosts = NO_CAMERA_POSTS,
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
  /** Optional: upright stand-ins (packed with packCameraPosts) for scenery too plentiful to tag, such as scattered trees. The camera stays out of them. */
  cameraPosts?: CameraPosts;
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
  /** Leans and lifts the explorer (and board) for riding and swimming; untouched while walking. */
  const tilt = useRef<THREE.Group | null>(null);
  const stanceRef = useRef<ExplorerStance>("walk");
  const skate = useRef(newSkateRide(initialPosition[0], initialPosition[2]));
  const park = useRef<{ pieces: PlacedSkatePiece[]; rails: SkateRail[]; refreshedAt: number }>({ pieces: [], rails: [], refreshedAt: -Infinity });
  const swim = useRef({ in: false, phase: 0 });
  const particles = useRef<PlayParticles | null>(null);
  const callout = useRef<PlayCalloutShow | null>(null);
  const [skateVoices] = useState(makeSkateVoices);
  useEffect(() => () => skateVoices.stop(), [skateVoices]);
  /** How much of its full distance the camera has (1 unless a wall pulled it in). */
  const cameraReach = useRef(1);
  const cameraObstacles = useRef<{ boxes: THREE.Box3[]; refreshedAt: number }>({ boxes: [], refreshedAt: -Infinity });
  // Once this explorer is gone, nobody stands in their way.
  useEffect(() => () => { followFocus.x = followFocus.y = followFocus.z = NaN; }, []);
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

  // The explorer first stands facing the way the camera looks (the start yaw), like a respawn below.
  const [initialRotation] = useState<[number, number, number]>(() => [0, initialYaw + Math.PI, 0]);
  useEffect(() => {
    if (!spawnTarget || !playerRef.current) return;
    playerRef.current.position.set(...spawnTarget);
    baseY.current = spawnTarget[1];
    surfaceY.current = 0;
    skate.current = newSkateRide(spawnTarget[0], spawnTarget[2]);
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

  /** Skating, after the heights: flight and landings, launches off lips, locking onto rails, ollies, sparks and sound. */
  const skateFrame = (player: THREE.Group, sk: SkateRide, onBoard: boolean, delta: number) => {
    const { x, z } = player.position, moved = Math.hypot(x - sk.lastX, z - sk.lastZ);
    // Which way the rider is really travelling (they carve, so it can differ from where they face).
    const dirX = moved > 1e-4 ? (x - sk.lastX) / moved : Math.sin(player.rotation.y), dirZ = moved > 1e-4 ? (z - sk.lastZ) / moved : Math.cos(player.rotation.y);
    sk.speed += (Math.min(20, moved / Math.max(delta, 1e-3)) - sk.speed) * Math.min(1, delta * 8);
    sk.lastX = x; sk.lastZ = z;
    sk.railCooldown = Math.max(0, sk.railCooldown - delta);
    if (sk.air) {
      const air = sk.air;
      air.vy -= SKATE_GRAVITY * delta;
      air.y += air.vy * delta;
      air.peak = Math.max(air.peak, air.y);
      if (air.vy < 0 && air.y <= surfaceY.current) {
        sk.air = null;
        skateSounds.land(air.peak - surfaceY.current);
        particles.current?.burst({ x, y: player.position.y + WORLD_AVATAR_FOOT_Y + 0.05, z, count: 6, colour: "#e4ded0", speed: 1.8, up: 0.8, life: 0.4, size: 0.07, gravity: 4 });
        const height = air.peak - air.from, metres = `${height.toFixed(1)} m`;
        if (air.kind === "vert") callout.current?.(`${air.spin ? "180 " : ""}Air! ${metres}`, 30 + Math.round(height * 40) + (air.spin ? 40 : 0));
        else if (air.kind === "kicker") callout.current?.(`Air! ${metres}`, 20 + Math.round(height * 40));
        else if (air.kind === "spine") callout.current?.("Spine transfer!", 60 + Math.round(height * 30));
      } else player.position.y = baseY.current + air.y;
    } else if (onBoard && groundHeightAt && movementEnabled) {
      // Up a quarter pipe, spine or kicker at speed, the lip throws the rider into the air: harder in, higher out.
      const lip = sk.speed > LAUNCH_SPEED ? skateLipAt(x, z, dirX, dirZ, park.current.pieces) : null;
      if (lip && !sk.onLip && !sk.grind) {
        const into = sk.speed * Math.max(0, dirX * lip.intoX + dirZ * lip.intoZ);
        // A quarter pipe sends them straight up, drifting back over the ramp, to turn round and drop back in.
        if (lip.kind === "vert") sk.air = takeOff(surfaceY.current, THREE.MathUtils.clamp(into * 1.05, 4.5, 9), -lip.intoX * 1.3, -lip.intoZ * 1.3, Math.PI, "vert");
        else if (lip.kind === "spine") sk.air = takeOff(surfaceY.current, THREE.MathUtils.clamp(into * 0.8, 4, 7.5), lip.intoX * sk.speed * 0.5, lip.intoZ * sk.speed * 0.5, 0, "spine");
        else sk.air = takeOff(surfaceY.current, THREE.MathUtils.clamp(2 + into * 0.45, 3.5, 6.5), dirX * sk.speed, dirZ * sk.speed, 0, "kicker");
        skateSounds.pop();
      }
      sk.onLip = lip !== null;
      // Rolling along a rail or a box edge, lined up with it, locks the board on.
      const contact = !sk.air && !sk.grind && sk.speed > GRIND_SPEED && sk.railCooldown === 0 ? railContact(x, z, dirX, dirZ, park.current.rails) : null;
      if (contact) {
        sk.grind = { ...contact, speed: Math.max(4, sk.speed), time: 0, sparkAt: 0 };
        skateSounds.lock();
        callout.current?.("Grind!", 25);
      }
    }
    if (sk.grind && (sk.grind.sparkAt -= delta) <= 0) {
      sk.grind.sparkAt = 0.05;
      particles.current?.burst({ x, y: player.position.y + WORLD_AVATAR_FOOT_Y + 0.04, z, count: 4, colour: Math.random() < 0.5 ? "#ffd34d" : "#ff8a3d", speed: 2.6, up: 2.6, life: 0.4, size: 0.06, gravity: 14 });
    }
    // The jump button is an ollie on the board: whatever lifts the avatar under the player (the hop) is the pop.
    let lifter: THREE.Object3D | null = tilt.current;
    while (lifter && lifter.parent !== player) lifter = lifter.parent;
    const hop = lifter?.position.y ?? 0;
    if (onBoard && !sk.air && !sk.grind && hop > 0.05 && sk.hop <= 0.05) {
      skateSounds.pop();
      callout.current?.("Ollie!", 10);
    }
    sk.hop = hop;
    skateVoices.set(onBoard && !sk.air && movementEnabled && !hidden ? sk.speed : 0, sk.grind !== null);
  };

  /** Swimming: a splash going in, and a little spray and a swish with each stroke. */
  const swimFrame = (player: THREE.Group, surface: number | null, swimming: boolean, delta: number) => {
    const state = swim.current, { x, z } = player.position;
    if (swimming && surface !== null && !state.in && !hidden) {
      particles.current?.burst({ x, y: baseY.current + surface + 0.05, z, count: 14, colour: "#ffffff", speed: 2.4, up: 3.6, life: 0.7, size: 0.09, gravity: 9 });
      swimSounds.splash();
    }
    if (swimming && surface !== null && movingRef.current) {
      const stroke = Math.floor(state.phase / Math.PI);
      state.phase += delta * stancePace("swim", true);
      if (Math.floor(state.phase / Math.PI) !== stroke) {
        // Spray where the reaching hand goes in: ahead of the shoulders, on alternate sides.
        const side = stroke % 2 ? 0.35 : -0.35, hx = Math.sin(player.rotation.y), hz = Math.cos(player.rotation.y);
        particles.current?.burst({ x: x + hx * 0.75 + hz * side, y: baseY.current + surface + 0.04, z: z + hz * 0.75 - hx * side, count: 3, colour: "#e8f7ff", speed: 0.9, up: 1.6, life: 0.45, size: 0.06, gravity: 8 });
        swimSounds.stroke();
      }
    }
    state.in = swimming;
  };

  /** Leans the explorer: on a board with the slope under it (and through the air), or forward to swim. Walking leaves them upright. */
  const poseTilt = (onBoard: boolean, swimming: boolean, ride: number | null, player: THREE.Group, delta: number) => {
    const group = tilt.current, sk = skate.current;
    if (!group) return;
    let pitch = 0, roll = 0, lift = 0;
    if (onBoard) {
      sk.pivot = WORLD_AVATAR_FOOT_Y;
      lift = BOARD_DECK;
      if (sk.air?.kind === "kicker") { pitch = -0.2; roll = 0.35; }
      else if (!sk.air && !sk.grind && ride !== null && rideHeightAt) {
        const reach = 0.35, hx = Math.sin(player.rotation.y) * reach, hz = Math.cos(player.rotation.y) * reach, { x, z } = player.position;
        const ahead = rideHeightAt(x + hx, z + hz) ?? ride, behind = rideHeightAt(x - hx, z - hz) ?? ride;
        pitch = THREE.MathUtils.clamp(-Math.atan((ahead - behind) / (2 * reach)), -0.9, 0.9);
      }
      if (sk.hop > 0.05) pitch -= 0.25;
    } else if (swimming) {
      sk.pivot = SWIM_PIVOT;
      lift = SWIM_LIFT;
      pitch = movingRef.current ? SWIM_LEAN : SWIM_TREAD_LEAN;
    }
    const share = Math.min(1, delta * 10);
    sk.pitch += (pitch - sk.pitch) * share;
    sk.roll += (roll - sk.roll) * share;
    sk.lift += (lift - sk.lift) * share;
    if (!onBoard && !swimming && Math.abs(sk.pitch) + Math.abs(sk.roll) + Math.abs(sk.lift) < 1e-3) sk.pitch = sk.roll = sk.lift = 0;
    // Turn about the pivot (the feet on a board, the chest swimming), not the explorer's middle.
    const pivot = sk.pivot;
    group.rotation.set(sk.pitch, 0, sk.roll);
    group.position.set(pivot * Math.sin(sk.roll), sk.lift + pivot * (2 - Math.cos(sk.pitch) - Math.cos(sk.roll)), -pivot * Math.sin(sk.pitch));
  };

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
    sprintingRef.current = Boolean(moveInput.sprint || isKeyboardRunning(keys.current));
    const sk = skate.current;
    // Tricks need ride-on pieces and terrain heights (the hub); everywhere else this stays idle.
    const tricks = Boolean(rideHeightAt && groundHeightAt);
    if (tricks && performance.now() - park.current.refreshedAt > 1000) {
      const pieces = collectSkatePieces(scene);
      park.current = { pieces, rails: skateRails(pieces), refreshedAt: performance.now() };
    }
    if (sk.grind && !movementEnabled) sk.grind = null;
    if (sk.grind) {
      // Grinding: the rail carries the rider along it; steering hard away (or back) jumps off to that side.
      const grind = sk.grind, length = railLength(grind.rail);
      const ux = ((grind.rail.bx - grind.rail.ax) / length) * grind.dir, uz = ((grind.rail.bz - grind.rail.az) / length) * grind.dir;
      grind.t += (grind.dir * grind.speed * delta) / length;
      grind.time += delta;
      const steering = movingRef.current ? (movement.x * ux + movement.z * uz) / movement.length() : 1;
      if (grind.t < 0 || grind.t > 1 || steering < 0.35) {
        const away = grind.t >= 0 && grind.t <= 1 ? 2.5 / movement.length() : 0;
        sk.air = takeOff(surfaceY.current, 2.6, ux * grind.speed * 0.8 + movement.x * away, uz * grind.speed * 0.8 + movement.z * away, 0, "hop");
        if (grind.time > 0.6) callout.current?.(`${grind.time.toFixed(1)} s grind!`, Math.round(grind.time * 40));
        sk.grind = null;
        sk.railCooldown = 0.5;
      } else {
        const [x, z] = railPoint(grind.rail, grind.t);
        player.position.set(x, player.position.y, z);
        player.rotation.y = Math.atan2(ux, uz);
      }
      movingRef.current = true;
    } else if (sk.air) {
      // In the air: carried by the take-off, turning any spin still to come. Walls stop the drift.
      const air = sk.air, x = player.position.x + air.vx * delta, z = player.position.z + air.vz * delta;
      if (!canStandAt || canStandAt(x, z)) player.position.set(x, player.position.y, z);
      else air.vx = air.vz = 0;
      if (air.spin) {
        const step = Math.sign(air.spin) * Math.min(Math.abs(air.spin) - Math.abs(air.turned), Math.abs(air.spinRate) * delta);
        air.turned += step;
        player.rotation.y += step;
      }
      movingRef.current = false;
    } else if (movementEnabled && movement.lengthSq() > 0) {
      const keyboardActive = keys.current.has("w") || keys.current.has("arrowup") || keys.current.has("s") || keys.current.has("arrowdown") || keys.current.has("d") || keys.current.has("arrowright") || keys.current.has("a") || keys.current.has("arrowleft") || moveInput.up || moveInput.down || moveInput.left || moveInput.right;
      const intensity = keyboardActive ? 1 : THREE.MathUtils.clamp(moveInput.magnitude ?? Math.hypot(analogX, analogY), 0, 1);
      movement.normalize();
      const facing = Math.atan2(movement.x, movement.z);
      // On a board the rider carves round to face the new way instead of snapping.
      player.rotation.y = sk.offBoard < BOARD_HOLD ? player.rotation.y + turnTowards(player.rotation.y, facing) * Math.min(1, delta * 9) : facing;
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
    sk.offBoard = ride !== null || sk.grind || sk.air ? 0 : sk.offBoard + delta;
    const onBoard = Boolean(rideHeightAt) && sk.offBoard < BOARD_HOLD;
    if (board.current) board.current.visible = onBoard;
    if (groundHeightAt) {
      // Terrain alone stays exact; with ride-on pieces the climb is eased so ramps never jolt (and a grind pops up onto its rail).
      const target = groundHeightAt(player.position.x, player.position.z) + (sk.grind ? sk.grind.rail.y : ride ?? 0);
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

    if (rideHeightAt) skateFrame(player, sk, onBoard, delta);
    const swimSurface = swimSurfaceAt?.(player.position.x, player.position.z) ?? null;
    const swimming = swimSurface !== null && !onBoard;
    stanceRef.current = onBoard ? "ride" : swimming ? "swim" : "walk";
    if (swimSurfaceAt) swimFrame(player, swimSurface, swimming, delta);
    poseTilt(onBoard, swimming, ride, player, delta);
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
      followFocus.x = head.x; followFocus.y = head.y; followFocus.z = head.z;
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
      pullCameraIn(head, desiredCamera, boxes, cameraPosts);
      const intro = cameraIntroRef?.current;
      // An intro shot sets the camera outright; otherwise it eases after the explorer.
      const follow = intro ? 1 : 1 - Math.pow(0.0001, delta);
      if (!intro) {
        camera.position.lerp(desiredCamera, follow);
        pullCameraIn(head, camera.position, boxes, cameraPosts);
      }
      // Pulled in close, the camera aims at the explorer's head, not over it, so they stay in frame.
      const reach = fullReach > 0 ? head.distanceTo(desiredCamera) / fullReach : 1;
      cameraReach.current = reach < cameraReach.current ? reach : cameraReach.current + (reach - cameraReach.current) * follow;
      const aim = scratch.aim.set(player.position.x + forward.x * cameraLookAhead, player.position.y + cameraTargetHeight, player.position.z + forward.z * cameraLookAhead).lerp(head, 1 - cameraReach.current);
      if (intro) {
        intro({ position: desiredCamera, target: aim, focus: head, keepClear: (position) => {
          // The same clearing as the follow camera: out of the ground, then in front of any wall.
          const probe = scratch.probe.set(position.x, position.y, position.z);
          if (groundHeightAt) probe.y = Math.max(probe.y, cameraMinY + groundHeightAt(probe.x, probe.z));
          if (solidHeightAt) keepCameraOutOfGround(head, probe, solidHeightAt);
          pullCameraIn(head, probe, boxes, cameraPosts);
          position.x = probe.x; position.y = probe.y; position.z = probe.z;
        } }, delta);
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

  return (
    <>
      {swimSurfaceAt ? <SwimRipple meshRef={ripple} /> : null}
      {rideHeightAt || swimSurfaceAt ? <PlayerParticles handleRef={particles} /> : null}
      <group ref={playerRef} position={initialPosition} rotation={initialRotation} visible={!hidden}>
        <WorldAvatarJump request={moveInputProp.jumpRequest} enabled={movementEnabled && !hidden} resetKey={spawnNonce} bounce={bounceAt ? () => bounceAt(playerRef.current?.position.x ?? 0, playerRef.current?.position.z ?? 0) : undefined}>
          <group ref={tilt}>
            <group scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}><TrialStudentAvatar movingRef={movingRef} sprintingRef={sprintingRef} stanceRef={stanceRef} /></group>
            {/* The board sits on the ground under the feet; the rider stands up on its deck. */}
            <group ref={board} visible={false} position={[0, WORLD_AVATAR_FOOT_Y, 0]}><SkateboardUnderfoot /></group>
          </group>
        </WorldAvatarJump>
        {rideHeightAt ? <PlayerTrickCallout showRef={callout} height={2.4} /> : null}
      </group>
    </>
  );
}

/** The ring of white water round a swimmer's shoulders. */
function SwimRipple({ meshRef }: { meshRef: React.RefObject<THREE.Mesh | null> }) {
  return <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={3}><ringGeometry args={[0.42, 0.62, 32]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.65} depthWrite={false} /></mesh>;
}

function WorldAnalogJoystick({ label, onChange }: { label: string; onChange: (input: { x: number; y: number; magnitude: number }) => void }) {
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
      data-world-joystick="move"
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
      style={{ position: "absolute", left: "max(24px, calc(env(safe-area-inset-left) + 18px))", bottom: "max(24px, calc(env(safe-area-inset-bottom) + 18px))", zIndex: 32, width: 124, height: 124, border: "2px solid rgba(255,244,220,.52)", borderRadius: "50%", background: "radial-gradient(circle, rgba(32,44,39,.7) 0 34%, rgba(15,23,42,.9) 35% 100%)", boxShadow: "0 10px 30px rgba(0,0,0,.32), inset 0 0 0 8px rgba(255,255,255,.04)", touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", pointerEvents: "auto" }}
    >
      <div aria-hidden="true" style={{ position: "absolute", left: "50%", top: "50%", width: 50, height: 50, border: "2px solid rgba(255,255,255,.72)", borderRadius: "50%", background: knob.active ? "#f4c95d" : "#f8fafc", boxShadow: "0 6px 16px rgba(0,0,0,.35)", transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`, transition: knob.active ? "none" : "transform 120ms ease-out, background 120ms ease-out" }} />
    </div>
  );
}

/** The joystick for driving a kart, car or boat in the hub: push up to go, down to brake, sideways to steer. Walking uses WorldTouchControls. */
export function WorldDrivingJoystick({ input, onChange }: { input: WorldMoveInput; onChange: (input: WorldMoveInput) => void }) {
  // Build on the last input sent, not the last rendered: the hub keeps the stick's direction out of state.
  const latest = useRef(input);
  useEffect(() => { latest.current = input; }, [input]);
  const steer = useCallback(({ x, y, magnitude }: WorldLookInput) => {
    latest.current = { ...latest.current, up: false, down: false, left: false, right: false, analogX: x, analogY: y, magnitude };
    onChange(latest.current);
  }, [onChange]);
  return <WorldAnalogJoystick label="Driving joystick. Push up to go, down to brake, left and right to steer." onChange={steer} />;
}

/** True when two move inputs differ only in the stick's direction, which needs no re-render when read from a ref. */
export function sameWorldMoveButtons(a: WorldMoveInput, b: WorldMoveInput) {
  return a.up === b.up && a.down === b.down && a.left === b.left && a.right === b.right && Boolean(a.sprint) === Boolean(b.sprint) && (a.jumpRequest ?? 0) === (b.jumpRequest ?? 0);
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
