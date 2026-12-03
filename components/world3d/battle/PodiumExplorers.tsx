"use client";
// The two players, each standing on their launch podium in their own explorer (their saved look), with a
// name plate overhead. They react to the battle with poses only: a wave in the intro, ready for the
// countdown, a breathing idle, a jump and cheer on a right answer, a slump on a wrong one, a spinning
// fist pump on a POWER UP, and at the end the winner celebrates while the other hangs their head.
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { DEFAULT_OUTFIT, type AvatarOutfit } from "@/components/avatar/StudentAvatar";
import { ExplorerAvatarModel } from "@/components/world3d/SharedWorldPlayer";
import { LIME, PODIUM_X, VIOLET } from "@/components/world3d/battle/arena-layout";
import type { ArenaOutcome, ArenaStage } from "@/components/world3d/battle/BattleArena";
import type { ExplorerArmLift } from "@/lib/world3d/explorer-arms";

/** Explorers stand a little bigger than in the worlds so they read from behind the podium. */
const SCALE = 1.1;
/** The avatar's feet sit this far below its own origin (both renderers share it). */
const FOOT_Y = 0.73;
/** The podium's pad: its height, and where each explorer stands (behind the launcher's crossbar). */
const PAD_Y = 2.32, STAND_X = PODIUM_X - 0.4;
/** Seconds after the finish starts that the result lands (the beam snaps then, see BattleArena). */
const RESULT_AT = 0.7;
/** How long each one-off reaction plays before easing back to idle. */
const CHEER_S = 1.1, SLUMP_S = 1.5, POWER_S = 1.8;

/**
 * A friend whose look we can't fetch (the demo's pretend friend, or no connection): the default explorer in
 * their team's lime, so the two players never look like twins.
 */
const STAND_IN_FRIEND_LOOK: Required<AvatarOutfit> = { ...DEFAULT_OUTFIT, shirt: "#4d8a12", shirtTrim: LIME, hair: "#1c1410", hairShade: "#0a0705", skin: "#c98e63", skinShade: "#a8714a" };

type Reaction = "idle" | "cheer" | "slump" | "power";
/** How the explorer stands this frame: a hop, a lean (forward is positive), a turn, and the arms. */
type Pose = { hop: number; lean: number; turn: number; sink: number; arms: ExplorerArmLift };

const idlePose = (t: number, seed: number): Pose => ({
  hop: 0, sink: Math.sin(t * 2.2 + seed) * 0.015, lean: Math.sin(t * 1.1 + seed) * 0.02, turn: Math.sin(t * 0.6 + seed) * 0.08,
  arms: { left: 0.12 + Math.sin(t * 2.2 + seed) * 0.03, right: 0.12 + Math.sin(t * 2.2 + seed) * 0.03 },
});

/** A one-off reaction, `since` seconds in. */
function reactionPose(reaction: Reaction, since: number, t: number, seed: number): Pose {
  if (reaction === "cheer") {
    const hop = since < 0.45 ? Math.sin((since / 0.45) * Math.PI) * 0.45 : 0;
    return { hop, sink: 0, lean: -0.08, turn: 0, arms: { left: 2.55, right: 2.55 } };
  }
  if (reaction === "slump") {
    return { hop: 0, sink: 0.1, lean: 0.4, turn: Math.sin(since * 9) * 0.12 * Math.max(0, 1 - since), arms: { left: 0.04, right: 0.04 } };
  }
  if (reaction === "power") {
    // A full spin on the spot, then fist pumps: both arms punch straight up in turn.
    const spin = since < 0.5 ? (since / 0.5) * Math.PI * 2 : 0;
    const hop = since < 0.5 ? Math.sin((since / 0.5) * Math.PI) * 0.6 : Math.abs(Math.sin(since * 7)) * 0.08;
    const pump = Math.sin(since * 11) * 0.45;
    return { hop, sink: 0, lean: -0.12, turn: spin, arms: { left: 2.7 + pump, right: 2.7 - pump } };
  }
  return idlePose(t, seed);
}

/** The finish, `since` seconds after the result lands: the winner celebrates, the other is crushed. */
function finishPose(result: "won" | "lost" | "draw", since: number): Pose {
  if (result === "won") {
    const beat = (since * 2.4) % 1;
    return { hop: Math.sin(beat * Math.PI) * 0.5, sink: 0, lean: -0.1, turn: Math.sin(since * 1.5) * 0.25, arms: { left: 2.6 + Math.sin(since * 8) * 0.2, right: 2.6 - Math.sin(since * 8) * 0.2 } };
  }
  if (result === "lost") {
    return { hop: 0, sink: 0.1, lean: 0.38, turn: Math.sin(since * 1.3) * 0.18, arms: { left: 0.02, right: 0.02 } };
  }
  return { hop: Math.abs(Math.sin(since * 4)) * 0.18, sink: 0, lean: 0, turn: 0, arms: { left: 1.4 + Math.sin(since * 6) * 0.3, right: 1.4 - Math.sin(since * 6) * 0.3 } };
}

type ExplorerProps = {
  side: -1 | 1; look: Required<AvatarOutfit>; name: string; colour: string; ink: string; stage: ArenaStage;
  /** Right answers and wrong answers so far: each new one starts a cheer or a slump. */
  rights: number; wrongs: number; power: boolean;
  /** At the finish: how it went for this player (null before then, or while a take-turns friend still has to play). */
  result: "won" | "lost" | "draw" | null;
};

function PodiumExplorer({ side, look, name, colour, ink, stage, rights, wrongs, power, result }: ExplorerProps) {
  const body = useRef<THREE.Group>(null);
  const arms = useRef<ExplorerArmLift>({ left: 0, right: 0 });
  const still = useRef(false);
  const seed = side > 0 ? 1.7 : 0;
  const state = useRef({ reaction: "idle" as Reaction, at: 0, rights, wrongs, power, stage, stageAt: 0 });
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, s = state.current, node = body.current;
    if (!node) return;
    if (s.stage !== stage) { s.stage = stage; s.stageAt = t; }
    // The newest event wins: a POWER UP beats the cheer for the same answer.
    if (rights > s.rights) { s.reaction = "cheer"; s.at = t; }
    if (wrongs > s.wrongs) { s.reaction = "slump"; s.at = t; }
    if (power && !s.power) { s.reaction = "power"; s.at = t; }
    s.rights = rights; s.wrongs = wrongs; s.power = power;
    const since = t - s.at, staged = t - s.stageAt;
    const length = s.reaction === "cheer" ? CHEER_S : s.reaction === "slump" ? SLUMP_S : POWER_S;
    if (s.reaction !== "idle" && since > length) s.reaction = "idle";

    let pose: Pose;
    if (stage === "finish" && result && staged > RESULT_AT) pose = finishPose(result, staged - RESULT_AT);
    else if (stage === "intro") pose = { ...idlePose(t, seed), arms: { left: 0.12, right: 2.4 + Math.sin(t * 7 + seed) * 0.35 } };
    else if (stage === "countdown") pose = { hop: 0, sink: 0.06, lean: 0.12, turn: 0, arms: { left: 0.35, right: 0.35 } };
    else pose = reactionPose(s.reaction, since, t, seed);

    const k = 1 - Math.exp(-dt * 12);
    node.position.y = THREE.MathUtils.lerp(node.position.y, pose.hop - pose.sink, pose.hop > node.position.y ? 1 - Math.exp(-dt * 30) : k);
    node.rotation.x = THREE.MathUtils.lerp(node.rotation.x, pose.lean, k);
    // The spin is set straight, so a POWER UP's full turn isn't eased away.
    // After the spin, the turn is wrapped back to within half a turn so it doesn't unwind the whole way.
    const spinning = s.reaction === "power" && stage === "battle" && since < 0.5;
    const turned = Math.atan2(Math.sin(node.rotation.y), Math.cos(node.rotation.y));
    node.rotation.y = spinning ? pose.turn : THREE.MathUtils.lerp(turned, pose.turn, k);
    arms.current.left = pose.arms.left; arms.current.right = pose.arms.right;
  });
  return (
    // Facing the bowl: yours (at −x) turns to +x, your friend's to −x. The body pivots at the feet.
    <group position={[side * STAND_X, PAD_Y, 0]} rotation={[0, -side * Math.PI / 2, 0]}>
      <group ref={body}>
        <group scale={SCALE} position={[0, FOOT_Y * SCALE, 0]}>
          <ExplorerAvatarModel avatar={look} movingRef={still} armsRef={arms} />
        </group>
      </group>
      <Html position={[0, 2.95 * SCALE, 0]} center zIndexRange={[0, 0]} style={{ pointerEvents: "none" }}>
        <span style={{ display: "block", fontFamily: "Montserrat, Inter, sans-serif", fontWeight: 900, fontSize: 13, letterSpacing: ".06em", color: ink, background: colour, padding: "3px 11px", borderRadius: 99, whiteSpace: "nowrap", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", boxShadow: `0 0 14px ${colour}aa` }}>{name.toUpperCase()}</span>
      </Html>
    </group>
  );
}

export type PodiumExplorersProps = {
  stage: ArenaStage; outcome: ArenaOutcome | null; power: boolean;
  myLook: Required<AvatarOutfit>;
  /** The friend's saved look, when we have it. */
  friendLook: AvatarOutfit | null;
  myName: string; friendName: string;
  myRights: number; myWrongs: number; friendRights: number;
};

/** How the finish went for me (the friend's is the other way round). */
const MY_RESULT: Record<ArenaOutcome, "won" | "lost" | "draw" | null> = { me: "won", friend: "lost", draw: "draw", turns: null };
const FLIP = { won: "lost", lost: "won", draw: "draw" } as const;

/** Both explorers on their podiums. Your friend's wrong answers aren't shared, so they only cheer. */
export function PodiumExplorers({ stage, outcome, power, myLook, friendLook, myName, friendName, myRights, myWrongs, friendRights }: PodiumExplorersProps) {
  const mine = outcome ? MY_RESULT[outcome] : null;
  return (
    <>
      <PodiumExplorer side={-1} look={myLook} name={myName} colour={VIOLET} ink="#fff" stage={stage} rights={myRights} wrongs={myWrongs} power={power} result={mine} />
      <PodiumExplorer side={1} look={friendLook ? { ...DEFAULT_OUTFIT, ...friendLook } : STAND_IN_FRIEND_LOOK} name={friendName} colour={LIME} ink="#103a17" stage={stage} rights={friendRights} wrongs={0} power={false} result={mine ? FLIP[mine] : null} />
    </>
  );
}
