"use client";
// What the court game draws: the ball in flight, the dotted aim arc, Around the World's rings, the
// camera framing shooter and target, the explorer's throw or kick lean, and the on-screen power meter,
// result and score. The rules live in use-court-play.ts; cheap to draw (one instanced mesh for the arc).
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AROUND_THE_WORLD, AROUND_THE_WORLD_RING, ballAt, planShot, type Shot } from "@/lib/world3d/basketball";
import type { ShotGame } from "@/lib/world3d/shot-skill";
import { planSportShot, sportBallAt, type SportKind, type SportShot } from "@/lib/world3d/sports";
import type { ExplorerPose } from "@/lib/world-together";
import type { CourtAim, CourtPlay, CourtTarget, ShotInFlight } from "./use-court-play";

/** What each game's ball looks like: radius, colour, and a stretch for the oval footy. */
export const BALLS: Record<ShotGame, { r: number; color: string; stretch?: number }> = {
  basketball: { r: 0.13, color: "#ff7a1a" }, netball: { r: 0.12, color: "#ffcc33" }, soccer: { r: 0.22, color: "#f4f4f4" }, footy: { r: 0.18, color: "#c0392b", stretch: 1.6 }, tennis: { r: 0.11, color: "#d7f04a" },
};
const kindOf = (plan: Shot | SportShot): ShotGame => ("sport" in plan ? plan.sport : "basketball");
const flightAt = (plan: Shot | SportShot, t: number) => ("sport" in plan ? sportBallAt(plan, t) : ballAt(plan, t));
/** Seconds the ball takes to drop through the net or bounce away after reaching the target. */
const SETTLE = 0.5;
const GOOD = new THREE.Color("#4ade80"), CLOSE = new THREE.Color("#ffd23f"), PLAIN = new THREE.Color("#ffffff");

/** The ball in flight: up in an arc to the target, then through the net or off to one side. Timed by the clock, not frames. */
export function ShotBall({ shot, onDone }: { shot: ShotInFlight; onDone: (shot: ShotInFlight) => void }) {
  const { plan } = shot;
  const kind = kindOf(plan), look = BALLS[kind];
  const ref = useRef<THREE.Group>(null), spin = useRef<THREE.Group>(null);
  const age = useRef(0), done = useRef(false);
  const heading = Math.atan2(plan.to[0] - plan.from[0], plan.to[2] - plan.from[2]);
  useFrame((_, raw) => {
    const ball = ref.current;
    if (!ball) return;
    const delta = Math.min(raw, 0.05);
    age.current += delta;
    const t = age.current / plan.duration;
    if (t <= 1) ball.position.set(...flightAt(plan, t));
    else {
      // After the target: straight down the net, or a hop along the ground the way it bounced.
      const k = Math.min(1, (age.current - plan.duration) / SETTLE);
      const [x, y, z] = plan.to;
      const hop = plan.makes && kind === "basketball" ? 0 : Math.sin(Math.PI * k) * 0.5;
      ball.position.set(x + plan.bounce[0] * k, Math.max(look.r, y + (look.r - y) * k * k + hop), z + plan.bounce[1] * k);
      if (k >= 1 && !done.current) { done.current = true; onDone(shot); }
    }
    // Backspin on throws, topspin on kicks, at the same speed on every screen.
    if (spin.current) spin.current.rotation.x += delta * (kind === "basketball" || kind === "netball" ? -14 : 16);
  });
  return (
    <group ref={ref} position={[...plan.from]} rotation={[0, heading, 0]}>
      <group ref={spin}>
        <mesh castShadow scale={[1, 1, look.stretch ?? 1]}><sphereGeometry args={[look.r, 20, 14]} /><meshStandardMaterial color={look.color} roughness={0.6} /></mesh>
        {kind === "basketball" ? [0, Math.PI / 2].map((r) => <mesh key={r} rotation={[0, r, 0]}><torusGeometry args={[look.r + 0.001, 0.007, 6, 24]} /><meshStandardMaterial color="#2a1a10" /></mesh>) : null}
      </group>
    </group>
  );
}

const ARC_DOTS = 18;
/** The dotted arc to the target: it reaches further as the meter fills and turns green in the zone. */
function AimArc({ aim, power }: { aim: CourtAim; power: () => number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const ideal = useMemo(() => (aim.court.kind === "basketball" ? planShot(aim.from, aim.target, "make") : planSportShot(aim.court.kind as SportKind, aim.from, aim.target, "make")), [aim.court.kind, aim.from, aim.target]);
  const scratch = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), p: new THREE.Vector3() }), []);
  useFrame(({ clock }) => {
    const dots = mesh.current;
    if (!dots) return;
    const p = power(), off = Math.abs(p - aim.zone.spot);
    const colour = off <= aim.zone.half ? GOOD : off <= aim.zone.half * 1.8 ? CLOSE : PLAIN;
    const reach = Math.min(1, p / aim.zone.spot);
    for (let i = 0; i < ARC_DOTS; i++) {
      const k = (i + 1) / ARC_DOTS;
      const shown = k <= reach + 1e-3;
      const pulse = 1 + 0.2 * Math.sin(clock.elapsedTime * 9 - i * 0.7);
      const size = shown ? (i === ARC_DOTS - 1 ? 1.8 : 1) * pulse : 0.45;
      scratch.p.set(...flightAt(ideal, k));
      dots.setMatrixAt(i, scratch.m.compose(scratch.p, scratch.q, scratch.s.setScalar(size)));
      dots.setColorAt(i, shown ? colour : PLAIN);
    }
    dots.instanceMatrix.needsUpdate = true;
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, ARC_DOTS]} frustumCulled={false}>
      <sphereGeometry args={[0.09, 8, 6]} />
      <meshBasicMaterial toneMapped={false} transparent opacity={0.9} depthWrite={false} />
    </instancedMesh>
  );
}

/** Around the World's five rings on the court: done ones green, the one to shoot from glowing, the rest faint. */
function AroundRings({ spots, current }: { spots: readonly (readonly [number, number])[]; current: number }) {
  const lit = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (lit.current) lit.current.scale.setScalar(1 + 0.08 * Math.sin(clock.elapsedTime * 6)); });
  return (
    <group>
      {spots.map(([x, z], i) => (
        <mesh key={i} ref={i === current ? lit : undefined} position={[x, 0.11, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[AROUND_THE_WORLD_RING - 0.16, AROUND_THE_WORLD_RING, 32]} />
          <meshBasicMaterial color={i < current ? "#4ade80" : i === current ? "#ffd23f" : "#ffffff"} transparent opacity={i === current ? 0.95 : 0.55} toneMapped={false} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Frames the shooter and the target while lining up and while the ball flies. The explorer's follow
 * camera is switched off meanwhile (see CentralWorld), so this eases from wherever the camera was and the
 * follow camera eases back after.
 */
function CourtCamera({ play, poseRef }: { play: CourtPlay; poseRef: React.MutableRefObject<ExplorerPose> }) {
  const scratch = useMemo(() => ({ eye: new THREE.Vector3(), look: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion() }), []);
  useFrame(({ camera }, raw) => {
    const subject = play.aim ? { from: play.aim.from, to: play.aim.target } : play.shot ? { from: play.shot.plan.from, to: play.shot.plan.to } : null;
    if (!subject) return;
    const ease = 1 - Math.exp(-3.5 * Math.min(raw, 0.05));
    const [sx, , sz] = subject.from, [tx, ty, tz] = subject.to;
    const dx = tx - sx, dz = tz - sz, distance = Math.hypot(dx, dz) || 1, ux = dx / distance, uz = dz / distance;
    const ground = poseRef.current.y;
    // Behind and a little to the right of the shooter, higher for long shots, looking between them and the target.
    const back = 6.5 + distance * 0.3, side = 1.8;
    scratch.eye.set(sx - ux * back + uz * side, ground + 3.4 + distance * 0.16, sz - uz * back - ux * side);
    scratch.look.set(sx + dx * 0.55, ground + Math.max(1.6, ty * 0.6), sz + dz * 0.55);
    scratch.m.lookAt(scratch.eye, scratch.look, camera.up);
    scratch.q.setFromRotationMatrix(scratch.m);
    camera.position.lerp(scratch.eye, ease);
    camera.quaternion.slerp(scratch.q, ease);
  });
  return null;
}

/**
 * The throw or kick: the explorer leans back as the meter fills, then forward through the release.
 * A body lean only (no new art), on the explorer's own group, found by its pose; put back after.
 */
function ShooterLean({ play, poseRef }: { play: CourtPlay; poseRef: React.MutableRefObject<ExplorerPose> }) {
  const { scene } = useThree();
  const body = useRef<THREE.Object3D | null>(null), leaning = useRef(false), searchedAt = useRef(-Infinity);
  useFrame(({ clock }) => {
    const pose = poseRef.current;
    const swingAge = play.shot ? (performance.now() - play.shot.releasedAt) / 1000 : Infinity;
    const lean = play.aim ? -0.16 * play.power() : swingAge < 0.45 ? 0.32 * Math.sin(Math.PI * (swingAge / 0.45)) : 0;
    const matches = (node: THREE.Object3D) => node.position.x === pose.x && node.position.z === pose.z && node.rotation.y === pose.heading;
    if (lean !== 0 && (!body.current || !matches(body.current)) && clock.elapsedTime - searchedAt.current > 1) {
      searchedAt.current = clock.elapsedTime;
      body.current = findGroup(scene, matches);
    }
    const explorer = body.current;
    if (!explorer) return;
    if (lean !== 0) {
      // Yaw first, then the lean about the explorer's own side-to-side axis.
      explorer.rotation.order = "YXZ";
      explorer.rotation.x = lean;
      leaning.current = true;
    } else if (leaning.current) {
      explorer.rotation.x = 0;
      explorer.rotation.order = "XYZ";
      leaning.current = false;
    }
  });
  return null;
}

function findGroup(root: THREE.Object3D, test: (node: THREE.Object3D) => boolean) {
  let found: THREE.Object3D | null = null;
  root.traverse((node) => { if (!found && node.type === "Group" && test(node)) found = node; });
  return found as THREE.Object3D | null;
}

/** Gives up lining up if the explorer walks off or waits too long. */
function AimWatch({ play, avatarPosRef }: { play: CourtPlay; avatarPosRef: React.MutableRefObject<{ x: number; z: number }> }) {
  useFrame(() => {
    const aim = play.aim;
    if (!aim) return;
    const moved = Math.hypot(avatarPosRef.current.x - aim.from[0], avatarPosRef.current.z - aim.from[2]);
    if (moved > 1.5 || performance.now() - aim.startedAt > 15000) play.cancel();
  });
  return null;
}

/** Everything the court game draws in the world. */
export function CourtPlayScene({ play, poseRef, avatarPosRef }: { play: CourtPlay; poseRef: React.MutableRefObject<ExplorerPose>; avatarPosRef: React.MutableRefObject<{ x: number; z: number }> }) {
  return (
    <>
      {play.shot ? <ShotBall key={play.shot.id} shot={play.shot} onDone={play.finishShot} /> : null}
      {play.aim ? <AimArc aim={play.aim} power={play.power} /> : null}
      {play.around ? <AroundRings spots={play.around.spots} current={play.around.spot} /> : null}
      <AimWatch play={play} avatarPosRef={avatarPosRef} />
      <ShooterLean play={play} poseRef={poseRef} />
      <CourtCamera play={play} poseRef={poseRef} />
    </>
  );
}

/** Space, E or Enter work the court button on a laptop: hold to charge, let go to shoot. */
function useCourtKeys(enabled: boolean, onPress: () => void, onRelease: () => void) {
  const handlers = useRef({ onPress, onRelease });
  useEffect(() => { handlers.current = { onPress, onRelease }; }, [onPress, onRelease]);
  useEffect(() => {
    if (!enabled) return;
    const isAction = (event: KeyboardEvent) => (event.code === "Space" || event.key === "Enter" || event.key.toLowerCase() === "e")
      && !event.ctrlKey && !event.metaKey && !event.altKey
      && !(event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']"));
    // Caught first (capture) and marked handled, so Space doesn't also jump and Enter doesn't click a focused button.
    const down = (event: KeyboardEvent) => { if (!isAction(event)) return; event.preventDefault(); if (!event.repeat) handlers.current.onPress(); };
    const up = (event: KeyboardEvent) => { if (!isAction(event)) return; event.preventDefault(); handlers.current.onRelease(); };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    return () => { window.removeEventListener("keydown", down, true); window.removeEventListener("keyup", up, true); };
  }, [enabled]);
}

const PILL: React.CSSProperties = { background: "rgba(14,16,28,.84)", color: "#ffffff", borderRadius: 999, boxShadow: "0 6px 20px rgba(0,0,0,.28)", fontWeight: 900, letterSpacing: "0.02em" };
const formatClock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.max(0, Math.floor(seconds % 60))).padStart(2, "0")}`;

/** The power meter: a needle sweeps up and down the bar; let go while it's in the green zone. */
function PowerMeter({ aim, power }: { aim: CourtAim; power: () => number }) {
  const needle = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const p = power(), off = Math.abs(p - aim.zone.spot);
      if (needle.current) {
        needle.current.style.left = `calc(${p * 100}% - 5px)`;
        needle.current.style.background = off <= aim.zone.half ? "#4ade80" : off <= aim.zone.half * 1.8 ? "#ffd23f" : "#ffffff";
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [aim, power]);
  const { spot, half } = aim.zone;
  return (
    <div style={{ ...PILL, padding: "8px 16px 12px", width: 300, display: "grid", gap: 8, justifyItems: "center" }}>
      <div style={{ fontSize: 13 }}>{aim.held ? "Let go in the green!" : "Tap again in the green!"}</div>
      <div style={{ position: "relative", width: "100%", height: 16 }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 999, overflow: "hidden", background: "rgba(255,255,255,.18)" }}>
          <div style={{ position: "absolute", top: 0, bottom: 0, left: `${(spot - half * 1.8) * 100}%`, width: `${half * 3.6 * 100}%`, background: "rgba(255,210,63,.45)" }} />
          <div style={{ position: "absolute", top: 0, bottom: 0, left: `${(spot - half) * 100}%`, width: `${half * 2 * 100}%`, background: "#2fbf62" }} />
        </div>
        <div ref={needle} style={{ position: "absolute", top: -5, bottom: -5, width: 10, borderRadius: 4, border: "2px solid #0e101c", boxShadow: "0 0 8px rgba(255,255,255,.8)" }} />
      </div>
    </div>
  );
}

/** Around the World's clock and progress, counted down on screen. */
function AroundClock({ startedAt, seconds }: { startedAt: number; seconds: number }) {
  const text = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const tick = () => { if (text.current) text.current.textContent = formatClock(Math.ceil(seconds - (performance.now() - startedAt) / 1000)); };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [startedAt, seconds]);
  return <span ref={text} style={{ fontVariantNumeric: "tabular-nums", color: "#ffd23f" }} />;
}

/**
 * The court game's screen: the power meter while lining up, the result low in the middle on a dark pill,
 * and a strip with this court's score, the best, the streak and Around the World.
 */
export function CourtPlayHud({ play, near, keysEnabled }: { play: CourtPlay; near: CourtTarget | null; keysEnabled: boolean }) {
  useCourtKeys(keysEnabled, () => play.press(near), play.letGo);
  const court = play.aim?.court ?? near;
  const score = court ? play.scores[court.id] ?? 0 : 0;
  const best = court ? play.bests[court.game] : undefined;
  const around = play.around && court && play.around.courtId === court.id ? play.around : null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 92, zIndex: 32, display: "grid", justifyItems: "center", gap: 10, pointerEvents: "none" }}>
      <style>{"@keyframes reliq-court-pop { from { transform: scale(0.6); opacity: 0 } to { transform: scale(1); opacity: 1 } }"}</style>
      {play.message ? (
        <div key={play.message.id} role="status" style={{ ...PILL, padding: "10px 26px", textAlign: "center", animation: "reliq-court-pop 0.28s ease-out" }}>
          <div style={{ fontSize: 30, color: play.message.good ? "#ffd23f" : "#ffffff" }}>{play.message.text}</div>
          {play.message.sub ? <div style={{ fontSize: 15, marginTop: 2, color: play.message.sub.startsWith("ON FIRE") ? "#ff8a3d" : "#c9f5d6" }}>{play.message.sub}</div> : null}
        </div>
      ) : null}
      {play.aim ? <PowerMeter aim={play.aim} power={play.power} /> : court && !play.shot ? (
        <div style={{ ...PILL, padding: "6px 8px 6px 16px", fontSize: 13, display: "flex", alignItems: "center", gap: 12, pointerEvents: "auto" }}>
          <span>Score {score}</span>
          {best?.points ? <span style={{ opacity: 0.75 }}>Best {best.points}</span> : null}
          {play.multiplier > 1 ? <span style={{ color: "#ff8a3d" }}>{play.multiplier >= 3 ? "ON FIRE" : "HEATING UP"} x{play.multiplier}</span> : null}
          {around ? <>
            <span>Spot {around.spot + 1} of {around.spots.length}</span>
            <AroundClock startedAt={around.startedAt} seconds={AROUND_THE_WORLD.seconds} />
            <button type="button" onClick={play.stopAround} style={{ border: 0, borderRadius: 999, padding: "6px 12px", background: "rgba(255,255,255,.16)", color: "#fff", font: "inherit", cursor: "pointer" }}>STOP</button>
          </> : court.court.spots?.length ? (
            <button type="button" onClick={() => play.startAround(court)} style={{ border: 0, borderRadius: 999, padding: "6px 12px", background: "#ffd23f", color: "#1b1300", font: "inherit", cursor: "pointer" }}>
              AROUND THE WORLD{best?.aroundSeconds ? ` · ${best.aroundSeconds} s` : ""}
            </button>
          ) : <span style={{ paddingRight: 8 }} />}
        </div>
      ) : null}
    </div>
  );
}
