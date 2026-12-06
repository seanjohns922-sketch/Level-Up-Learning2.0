"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { Music, Snowflake } from "lucide-react";
import { DEFAULT_OUTFIT, type AvatarOutfit } from "@/components/avatar/StudentAvatar";
import { GameCanvas } from "@/components/chronorok/GameCanvas";
import { ExplorerAvatarModel } from "@/components/world3d/SharedWorldPlayer";
import type { BreakId } from "@/lib/brain-breaks/catalogue";
import type { ExplorerArmLift } from "@/lib/world3d/explorer-arms";
import { BB_THEME } from "../theme";
import { bbSfx } from "../sfx";
import type { BreakApi } from "../types";
import { MOVES, STAND, plan, poseAt, type Pose } from "./routines";

// Start fetching the explorer model while the how-to card is up.
useGLTF.preload("/avatars/models/codemaster-premium.glb?v=wardrobe-hair-2");

/**
 * The stand-up breaks, led by the child's own explorer in 3D (the same model and
 * rig as the worlds and the battle podium). No camera, no tapping: the explorer
 * shows each move, the big words and the voice say it, and the class copies.
 *  - Copy the Explorer (junior) and Power Moves (senior, with rep counts).
 *  - Freeze Dance (both): dance while the music plays; FREEZE when it stops.
 *    Seniors freeze in the pose they're shown.
 */
type Live = { pose: Pose; frozen: boolean };

/**
 * The child's own colours (skin, hair, clothes) on the premium explorer model, the game's best
 * character art, whatever outfit they wear in the worlds. No held gear while moving.
 */
function premiumLook(outfit?: AvatarOutfit): Required<AvatarOutfit> {
  const o = { ...DEFAULT_OUTFIT, ...(outfit ?? {}) };
  return { ...o, top: "realm_codemaster", hairStyle: "swept", shoeStyle: "boots", face: "smile", bottom: o.bottom === "skirt" ? "leggings" : o.bottom, held: "none" };
}

export default function MoveBreak({ api, id, outfit }: { api: BreakApi; id: BreakId; outfit?: AvatarOutfit }) {
  const segments = useMemo(() => plan(id, api.band), [id, api.band]);
  const total = useMemo(() => segments.reduce((n, s) => n + s.seconds, 0), [segments]);
  const look = useMemo(() => premiumLook(outfit), [outfit]);
  const live = useRef<Live>({ pose: STAND, frozen: false });
  const [hud, setHud] = useState({ index: 0, count: 0 });
  const done = useRef(false);
  const moveSteps = segments.filter((s) => s.kind === "move").length;

  // The routine's clock: picks the pose for the explorer and updates the words.
  useEffect(() => {
    const start = performance.now();
    let raf = 0, lastIndex = -1, lastCount = -1, lastBeat = -1;
    const loop = (now: number) => {
      // The first frame can be stamped a moment before the effect ran, so never let the clock go below zero.
      const t = Math.max(0, (now - start) / 1000);
      if (t >= total) {
        live.current = { pose: STAND, frozen: false };
        if (!done.current) {
          done.current = true;
          api.progress(1);
          const title = id === "freeze-dance" ? "Super statues!" : id === "power-moves" ? "Power up!" : "Great moving!";
          const line = id === "freeze-dance" ? "You danced and froze like a pro." : "Your body is awake and ready to learn.";
          api.finish({ effort: 1, title, line });
        }
        return;
      }
      let index = 0, into = t;
      while (into >= segments[index]!.seconds) { into -= segments[index]!.seconds; index += 1; }
      const seg = segments[index]!;
      live.current = { pose: poseAt(seg, into), frozen: seg.kind === "freeze" };
      if (index !== lastIndex) {
        lastIndex = index;
        if (seg.kind === "move") api.say(seg.step.say);
        else if (seg.kind === "freeze") { api.say(seg.freeze.say); bbSfx.freeze(); }
        else api.say("Dance!");
      }
      const reps = seg.kind === "move" ? seg.step.reps : undefined;
      const count = seg.kind === "move" && reps ? Math.min(reps, Math.floor(into / MOVES[seg.step.move].beat) + 1) : 0;
      if (reps && count !== lastCount) bbSfx.count(count);
      lastCount = count;
      setHud((h) => (h.index === index && h.count === count ? h : { index, count }));
      // The music: a groove on every half beat while dancing (only heard with sounds on).
      if (seg.kind === "dance") {
        const beat = Math.floor(t / 0.5);
        if (beat !== lastBeat) { lastBeat = beat; bbSfx.groove(beat); }
      }
      api.progress(t / total);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // The routine is fixed once the break starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const seg = segments[Math.min(hud.index, segments.length - 1)]!;
  const frozen = seg.kind === "freeze";
  const label = seg.kind === "move" ? seg.step.label : seg.kind === "freeze" ? seg.freeze.label : "Dance!";
  const reps = seg.kind === "move" ? seg.step.reps : undefined;
  const stepNo = segments.slice(0, hud.index + 1).filter((s) => s.kind === "move").length;

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Stage light behind the explorer */}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(38% 55% at 50% 62%, rgb(var(--bb-accent-rgb) / 0.34), transparent 70%)" }} />
      <div className="absolute inset-0">
        <GameCanvas camera={{ position: [0, 1.7, 9.5], fov: 30 }} gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}>
          <LookAt />
          <hemisphereLight args={["#f1f2f6", "#1b1c21", 1.1]} />
          <directionalLight position={[2.5, 4, 5]} intensity={2.2} />
          <directionalLight position={[-3, 2.5, -3]} intensity={1.6} color={api.theme.accentGlow} />
          <Plinth frozen={frozen} glow={api.theme.accentGlow} />
          <Suspense fallback={null}>
            <PosedExplorer look={look} live={live} />
          </Suspense>
        </GameCanvas>
      </div>

      {/* Freeze: an icy flash over everything */}
      <div className="pointer-events-none absolute inset-0 transition-opacity duration-200" style={{ opacity: frozen ? 1 : 0, background: "radial-gradient(80% 80% at 50% 50%, rgb(168 230 255 / 0.05), rgb(168 230 255 / 0.32))", boxShadow: "inset 0 0 120px rgb(168 230 255 / 0.6)" }} />

      <div className="pointer-events-none absolute inset-x-0 top-[78px] flex flex-col items-center text-center">
        <div key={`${hud.index}`} className="flex items-center gap-3 font-black text-white" style={{ fontSize: frozen ? "clamp(52px, 8vw, 84px)" : "clamp(40px, 6vw, 60px)", animation: "bbMoveIn 0.45s cubic-bezier(0.2,1.5,0.4,1) both", textShadow: frozen ? "0 0 30px rgb(168 230 255 / 0.9), 0 3px 0 rgb(20 40 80 / 0.9)" : "0 3px 0 rgb(0 0 0 / 0.85), 0 0 30px rgb(var(--bb-accent-rgb) / 0.5)", color: frozen ? BB_THEME.freeze : "#fff" }}>
          {frozen ? <Snowflake className="h-[0.9em] w-[0.9em]" strokeWidth={2.6} aria-hidden /> : seg.kind === "dance" ? <Music className="h-[0.8em] w-[0.8em] text-[var(--bb-gold)]" strokeWidth={2.6} aria-hidden style={{ animation: "bbBeat 0.5s ease-in-out infinite" }} /> : null}
          {label}
        </div>
        {reps ? (
          <div className="mt-1 flex items-baseline gap-2 font-black tabular-nums">
            <span key={hud.count} className="text-[72px] leading-none text-[var(--bb-gold)]" style={{ animation: "bbCount 0.3s ease-out both", textShadow: "0 0 24px rgb(255 215 106 / 0.6)" }}>{hud.count}</span>
            <span className="text-2xl text-[var(--bb-ink-dim)]">/ {reps}</span>
          </div>
        ) : null}
      </div>

      {moveSteps > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center gap-2">
          {Array.from({ length: moveSteps }, (_, i) => (
            <span key={i} className="h-3 w-8 rounded-full" style={{ background: i < stepNo - 1 ? BB_THEME.gold : i === stepNo - 1 ? "rgb(255 255 255 / 0.7)" : "rgb(255 255 255 / 0.16)" }} />
          ))}
        </div>
      )}
      <style>{`
        @keyframes bbMoveIn { 0% { opacity: 0; transform: scale(0.7); } 100% { opacity: 1; transform: none; } }
        @keyframes bbCount { 0% { transform: scale(1.4); } 100% { transform: none; } }
        @keyframes bbBeat { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.2); } }
        @media (prefers-reduced-motion: reduce) { [style*="bbBeat"] { animation: none !important; } }
      `}</style>
    </div>
  );
}

function LookAt() {
  const camera = useThree((s) => s.camera);
  useEffect(() => { camera.lookAt(0, 1.85, 0); }, [camera]);
  return null;
}

/** The explorer, easing towards the routine's pose every frame (body hop, lean and turn; arms; walking legs). */
function PosedExplorer({ look, live }: { look: Required<AvatarOutfit>; live: React.MutableRefObject<Live> }) {
  const body = useRef<THREE.Group>(null);
  const arms = useRef<ExplorerArmLift>({ left: 0.12, right: 0.12 });
  const moving = useRef(false);
  const running = useRef(false);
  useFrame((_, dt) => {
    const node = body.current;
    if (!node) return;
    const { pose, frozen } = live.current;
    const k = 1 - Math.exp(-dt * (frozen ? 30 : 14));
    const y = pose.hop - pose.sink;
    node.position.y = THREE.MathUtils.lerp(node.position.y, y, y > node.position.y ? 1 - Math.exp(-dt * 30) : k);
    node.rotation.x = THREE.MathUtils.lerp(node.rotation.x, pose.lean, k);
    node.rotation.z = THREE.MathUtils.lerp(node.rotation.z, pose.side, k);
    node.rotation.y = THREE.MathUtils.lerp(node.rotation.y, pose.turn, k);
    arms.current.left = pose.arms.left;
    arms.current.right = pose.arms.right;
    moving.current = pose.walking && !frozen;
    running.current = pose.running;
  });
  return (
    <group ref={body}>
      <group scale={1.15} position={[0, 0.73 * 1.15, 0]}>
        <ExplorerAvatarModel avatar={look} movingRef={moving} sprintingRef={running} armsRef={arms} />
      </group>
    </group>
  );
}

/** A lit round stage under the explorer, ringed in the realm's colour; it turns icy blue on a freeze. */
function Plinth({ frozen, glow }: { frozen: boolean; glow: string }) {
  const ring = useRef<THREE.MeshBasicMaterial>(null);
  const colours = useMemo(() => ({ ice: new THREE.Color(BB_THEME.freeze), glow: new THREE.Color(glow) }), [glow]);
  useFrame(() => { ring.current?.color.lerp(frozen ? colours.ice : colours.glow, 0.2); });
  return (
    <group position={[0, -0.06, 0]}>
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[1.25, 1.35, 0.12, 48]} />
        <meshStandardMaterial color="#1d1f24" roughness={0.6} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.12, 1.24, 64]} />
        <meshBasicMaterial ref={ring} color={glow} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.6, 32]} />
        <meshBasicMaterial color="#000" transparent opacity={0.3} depthWrite={false} />
      </mesh>
    </group>
  );
}
