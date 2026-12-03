"use client";
// The Battle Arena: an indoor spinning-top stadium where friends battle at maths (our own design). A glossy
// bowl with a glowing rim and two launch podiums facing each other across it (you violet, your friend lime),
// inside the stadium building (ArenaStadium.tsx: stands, crowd, roof, scoreboard, lights and haze). The
// battle plays out in light: the two tops' beams meet at a crackling clash point that right answers push,
// and at the end the loser's beam snaps and their top is blasted out of the bowl.
// Units are metres (an explorer is about 2 m tall); the podiums sit on the x axis, yours at -x.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { AvatarOutfit } from "@/components/avatar/StudentAvatar";
import { ArenaStadium, glowTexture, useTexture, type CrowdSide } from "@/components/world3d/battle/ArenaStadium";
import { BOWL_R, CYAN, DEPTH, GOLD, LIME, RIM_H, VIOLET } from "@/components/world3d/battle/arena-layout";
import { PodiumExplorers } from "@/components/world3d/battle/PodiumExplorers";
import { Ball, Block, Mat } from "@/components/world3d/premium-homes/HomeKit";
import { Spin } from "@/components/world3d/premium-items/ItemKit";

/** Where the tops hold during a battle, and where they wait on the launchers before it. */
const DUEL_X = BOWL_R * 0.62, LAUNCHER_X = BOWL_R + 3.6 - 3.95, LAUNCHER_Y = 2.75;
/** The tops are drawn big so the battle reads from the stands, and the beams run at their rings' height. */
const TOP_SCALE = 1.7;

export type ArenaStage = "intro" | "countdown" | "battle" | "finish";
/** Who won, once it's over: "turns" while a take-turns friend still has to play. */
export type ArenaOutcome = "me" | "friend" | "draw" | "turns";

const bowlY = (x: number) => RIM_H - DEPTH + DEPTH * (Math.min(Math.abs(x), BOWL_R) / BOWL_R) ** 2;
/** A value that eases towards a target, frame-rate independent. */
const ease = (from: number, to: number, rate: number, dt: number) => THREE.MathUtils.damp(from, to, rate, dt);

/** The dish's picture: deep blue resin, spun with fine grooves, ringed and spoked, violet and lime halves. */
function paintDish(g: CanvasRenderingContext2D, size: number) {
  const c = size / 2;
  const base = g.createRadialGradient(c, c, size * 0.03, c, c, c);
  base.addColorStop(0, "#3a2a8a"); base.addColorStop(0.45, "#16245e"); base.addColorStop(1, "#0b3d78");
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  // Your half (−x, the canvas's left) a touch violet, your friend's a touch lime.
  for (const [x, colour] of [[0, "rgba(168,85,247,.16)"], [c, "rgba(131,227,0,.10)"]] as const) { g.fillStyle = colour; g.fillRect(x, 0, c, size); }
  g.lineWidth = 1;
  for (let r = 12; r < c; r += 5) { g.strokeStyle = `rgba(255,255,255,${0.025 + 0.025 * Math.sin(r * 0.7)})`; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); }
  g.strokeStyle = "rgba(255,255,255,.42)"; g.lineWidth = size / 160;
  for (const r of [0.27, 0.55, 0.82]) { g.beginPath(); g.arc(c, c, r * c, 0, Math.PI * 2); g.stroke(); }
  g.strokeStyle = "rgba(56,225,255,.55)"; g.lineWidth = size / 110; g.beginPath(); g.arc(c, c, 0.12 * c, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = size / 340;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.14, c + Math.sin(a) * c * 0.14); g.lineTo(c + Math.cos(a) * c * 0.98, c + Math.sin(a) * c * 0.98); g.stroke(); }
}

/** The bowl: a glossy dish below the rim (mapped flat from above, so the rings stay round), a steel rim and a glowing ring. */
function Bowl() {
  const { dish, outer, floor } = useMemo(() => {
    const inner: THREE.Vector2[] = [];
    for (let i = 0; i <= 32; i++) { const t = i / 32; inner.push(new THREE.Vector2(t * BOWL_R, RIM_H - DEPTH + DEPTH * t * t)); }
    const rim = [new THREE.Vector2(BOWL_R + 0.9, RIM_H), new THREE.Vector2(BOWL_R + 1.1, RIM_H - 0.2), new THREE.Vector2(BOWL_R + 1.4, 0)];
    const dishGeometry = new THREE.LatheGeometry(inner, 96);
    const position = dishGeometry.attributes.position, uv = dishGeometry.attributes.uv;
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / (2 * BOWL_R) + 0.5, 0.5 - position.getZ(i) / (2 * BOWL_R));
    let texture: THREE.CanvasTexture | null = null;
    if (typeof document !== "undefined") {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1024;
      paintDish(canvas.getContext("2d")!, 1024);
      texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
    }
    return { dish: dishGeometry, outer: new THREE.LatheGeometry([new THREE.Vector2(BOWL_R, RIM_H), ...rim], 96), floor: texture };
  }, []);
  return (
    <group>
      <mesh geometry={dish} receiveShadow><meshPhysicalMaterial map={floor ?? undefined} color="#c4c8d8" roughness={0.16} metalness={0.2} clearcoat={1} clearcoatRoughness={0.04} envMapIntensity={0.6} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={outer} castShadow receiveShadow><meshStandardMaterial color="#b9c2d0" roughness={0.28} metalness={0.9} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, RIM_H + 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[BOWL_R + 0.45, 0.14, 10, 96]} /><meshStandardMaterial color={CYAN} emissive={CYAN} emissiveIntensity={3} toneMapped={false} /></mesh>
    </group>
  );
}

function TopBody({ colour, power = false }: { colour: string; power?: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.18, 0]} rotation={[Math.PI, 0, 0]} castShadow><coneGeometry args={[0.35, 0.36, 20]} /><Mat color="#d9dde3" metal={0.7} rough={0.25} /></mesh>
      <mesh position={[0, 0.42, 0]} castShadow><cylinderGeometry args={[0.62, 0.55, 0.16, 8]} /><Mat color={colour} metal={0.4} rough={0.3} /></mesh>
      <mesh position={[0, 0.42, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.66, 0.05, 8, 24]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={power ? 6 : 3} toneMapped={false} /></mesh>
      <mesh position={[0, 0.58, 0]} castShadow><cylinderGeometry args={[0.16, 0.22, 0.2, 12]} /><Mat color="#f4f4f4" metal={0.5} rough={0.3} /></mesh>
      {power ? <mesh position={[0, 0.4, 0]}><sphereGeometry args={[1.1, 20, 14]} /><meshBasicMaterial color={colour} transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh> : null}
    </group>
  );
}

/** A launch podium: steps up to a round pad with a glowing ring and a launcher rail reaching over the bowl. */
function Podium({ side, colour }: { side: 1 | -1; colour: string }) {
  return (
    <group position={[side * (BOWL_R + 3.6), 0, 0]} rotation={[0, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
      {[0, 1, 2].map((i) => <Block key={i} size={[3.4 - i * 0.2, 0.42, 1.0]} pos={[0, 0.21 + i * 0.42, 1.6 - i * 0.9]} color="#2a2f3a" r={0.04} />)}
      <mesh position={[0, 1.15, -1.1]} castShadow receiveShadow><cylinderGeometry args={[1.7, 1.9, 2.3, 32]} /><Mat color="#1f2430" metal={0.3} rough={0.5} /></mesh>
      <mesh position={[0, 2.32, -1.1]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.25, 1.55, 48]} /><meshStandardMaterial color={colour} emissive={colour} emissiveIntensity={3.2} toneMapped={false} /></mesh>
      <mesh position={[0, 2.31, -1.1]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.25, 48]} /><Mat color="#11141b" metal={0.4} rough={0.3} /></mesh>
      <Block size={[0.3, 0.3, 2.6]} pos={[0, 2.9, -2.6]} color={colour} r={0.08} glow={1.2} />
      <Ball pos={[0, 2.9, -3.95]} r={0.26} color="#f4f4f4" />
      {[-1, 1].map((s) => <Block key={s} size={[0.12, 1.1, 0.12]} pos={[s * 1.6, 2.85, -1.1]} color="#c9ced6" r={0.03} metal={0.5} />)}
      <Block size={[3.3, 0.1, 0.12]} pos={[0, 3.4, -1.1]} color="#c9ced6" r={0.03} metal={0.5} />
      {/* The tunnel the player walked out of, glowing behind the podium. */}
      <group position={[0, 0, 5.2]}>
        <Block size={[4.6, 4.2, 0.6]} pos={[0, 2.1, 0]} color="#151824" r={0.1} />
        <mesh position={[0, 1.8, -0.31]} rotation={[0, Math.PI, 0]}><planeGeometry args={[3, 3.4]} /><meshBasicMaterial color={colour} transparent opacity={0.5} toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

function BeamMaterial({ colour, glow = false }: { colour: string; glow?: boolean }) {
  return glow
    ? <meshBasicMaterial color={colour} transparent opacity={0.32} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    : <meshBasicMaterial color={colour} toneMapped={false} />;
}
/** A beam of light one metre long along x, with a soft glow round it (stretched to length each frame). */
function Beam({ colour }: { colour: string }) {
  return (
    <>
      <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.22, 0.22, 1, 12]} /><BeamMaterial colour={colour} /></mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.6, 0.6, 1, 16]} /><BeamMaterial colour={colour} glow /></mesh>
    </>
  );
}

/** How hard a right answer kicks its beam forward (a share of the way across), and a POWER UP's kick. */
const KICK = 0.28, POWER_KICK = 0.5;
/** Seconds after the finish starts that the loser's beam snaps. */
const SNAP_AT = 0.7;
/** The finish's slow motion: how slow time runs at the snap, and how long (in slowed seconds) before it's back to normal. */
const SLOW_MO = 0.25, SLOW_MO_FOR = 0.45;
/** How many sparks can fly at once, and how long (seconds) one glows. */
const SPARKS = 96, SPARK_LIFE = 0.75;
/** A surge's pulse running up the beam, and the shockwave ring it sets off at the clash (seconds). */
const PULSE_S = 0.2, RING_S = 0.5;
/** How long (slowed seconds) the flash of the snap lasts. */
const BLAST_S = 0.45;

/** A surge's colours: my violet, my friend's lime, a POWER UP's gold, and white-hot for the finish. */
const SPARK_COLOURS = { mine: new THREE.Color(VIOLET), friend: new THREE.Color(LIME), power: new THREE.Color(GOLD), finish: new THREE.Color("#fff4c2") };
type SparkColour = keyof typeof SPARK_COLOURS;

/** The sparks' state, kept outside React (they're moved every frame). */
type SparkPool = { velocity: Float32Array; life: Float32Array; tint: Float32Array; next: number };
const sparkPool = (): SparkPool => ({ velocity: new Float32Array(SPARKS * 3), life: new Float32Array(SPARKS), tint: new Float32Array(SPARKS * 3), next: 0 });

/** Flings `count` sparks from a point, mostly towards `push` (−1 left, 1 right, 0 all round). */
function burst(pool: SparkPool, points: THREE.Points, from: THREE.Vector3, push: number, count: number, colour: SparkColour, speed: number) {
  const position = points.geometry.attributes.position as THREE.BufferAttribute, tint = SPARK_COLOURS[colour];
  for (let n = 0; n < count; n++) {
    const i = pool.next;
    pool.next = (pool.next + 1) % SPARKS;
    const a = Math.random() * Math.PI * 2, up = Math.random() * 2 - 1, flat = Math.sqrt(1 - up * up), v = speed * (0.45 + Math.random() * 0.75);
    position.setXYZ(i, from.x, from.y, from.z);
    pool.velocity.set([(Math.cos(a) * flat + push * 0.9) * v, (Math.abs(up) * 0.8 + 0.35) * v, Math.sin(a) * flat * v], i * 3);
    pool.life[i] = 1;
    // Some sparks run white-hot, the rest in the surge's colour.
    const hot = Math.random() < 0.3 ? 1 : 0;
    pool.tint.set([THREE.MathUtils.lerp(tint.r, 1, hot), THREE.MathUtils.lerp(tint.g, 1, hot), THREE.MathUtils.lerp(tint.b, 1, hot)], i * 3);
  }
  position.needsUpdate = true;
}

/** Moves the sparks on: they fly, fall, and fade. Bright enough at the start to bloom. */
function stepSparks(pool: SparkPool, points: THREE.Points, dt: number) {
  const position = points.geometry.attributes.position as THREE.BufferAttribute, colour = points.geometry.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < SPARKS; i++) {
    if (pool.life[i] <= 0) continue;
    pool.life[i] = Math.max(0, pool.life[i] - dt / SPARK_LIFE);
    pool.velocity[i * 3 + 1] -= 14 * dt;
    position.setXYZ(i, position.getX(i) + pool.velocity[i * 3] * dt, position.getY(i) + pool.velocity[i * 3 + 1] * dt, position.getZ(i) + pool.velocity[i * 3 + 2] * dt);
    const glow = 3 * pool.life[i] ** 1.5;
    colour.setXYZ(i, pool.tint[i * 3] * glow, pool.tint[i * 3 + 1] * glow, pool.tint[i * 3 + 2] * glow);
  }
  position.needsUpdate = true;
  colour.needsUpdate = true;
}

/** The pool's points: all black (unlit) until a burst. */
function sparkGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
  return geometry;
}

/**
 * The two tops and the battle in light. Before the battle they wait on the launchers; at LAUNCH they fly
 * into the bowl and the beams light up. Each right answer kicks that side's beam forward (a POWER UP
 * kicks harder): a pulse runs up the beam, a shockwave rings out from the clash and sparks fly. At the
 * finish the clash point is pushed all the way, the loser's beam snaps and, in slow motion, their top is
 * blasted out over the rim in a shower of sparks.
 */
function Duel({ stage, clash, mySurges, friendSurges, power, outcome }: { stage: ArenaStage; clash: number; mySurges: number; friendSurges: number; power: boolean; outcome: ArenaOutcome | null }) {
  const myTop = useRef<THREE.Group>(null), friendTop = useRef<THREE.Group>(null);
  const violet = useRef<THREE.Group>(null), lime = useRef<THREE.Group>(null), spark = useRef<THREE.Group>(null), blast = useRef<THREE.Mesh>(null);
  const pulse = useRef<THREE.Mesh>(null), ring = useRef<THREE.Mesh>(null), sparks = useRef<THREE.Points>(null);
  const light = useRef<THREE.PointLight>(null);
  const pool = useRef<SparkPool | null>(null);
  const sparkTexture = useTexture(glowTexture);
  const sparkGeo = useMemo(sparkGeometry, []);
  useEffect(() => () => sparkGeo.dispose(), [sparkGeo]);
  // `time` is the duel's own clock, which slows down for the finish; `blasted` counts (slowed) time since the snap.
  const state = useRef({ stage, stageAt: 0, kick: 0, at: 0, mine: mySurges, theirs: friendSurges, time: 0, blasted: -1, surgeAt: -9, surgeSide: -1 as -1 | 1, flash: 0 });
  const beamY = bowlY(DUEL_X) + 0.42 * TOP_SCALE;
  const here = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, rawDt) => {
    const wall = clock.elapsedTime, s = state.current, sparkState = (pool.current ??= sparkPool());
    if (s.stage !== stage) { s.stage = stage; s.stageAt = wall; }
    // Wall-clock time since this stage began: the snap is on the same beat as the room's crash sound.
    const since = wall - s.stageAt;
    // The side that loses: 1 = the friend's (lime, +x), -1 = mine (violet, -x), 0 = nobody.
    const loser = outcome === "me" ? 1 : outcome === "friend" ? -1 : 0;
    const finishing = stage === "finish" && loser !== 0;
    const snapped = finishing && since > SNAP_AT;
    if (snapped && s.blasted < 0) {
      // The snap: the loser's top bursts in a shower of white-hot sparks.
      s.blasted = 0;
      if (sparks.current) burst(sparkState, sparks.current, here.set(loser * DUEL_X, beamY, 0), loser, 60, "finish", 12);
    }
    const slow = s.blasted < 0 ? 1 : THREE.MathUtils.lerp(SLOW_MO, 1, THREE.MathUtils.smoothstep(s.blasted, SLOW_MO_FOR * 0.6, SLOW_MO_FOR));
    const dt = rawDt * slow;
    s.time += dt;
    if (s.blasted >= 0) s.blasted += dt;
    const t = s.time;

    const lit = stage === "battle" ? since > 0.75 : stage === "finish";
    const x = s.at * DUEL_X;
    // A right answer: kick the beam, send a pulse up it, ring out from the clash and throw sparks.
    const surge = (side: -1 | 1, count: number, kick: number, colour: SparkColour) => {
      s.kick -= side * count * kick;
      if (!lit) return;
      s.surgeAt = t; s.surgeSide = side; s.flash = 1;
      if (sparks.current) burst(sparkState, sparks.current, here.set(x, beamY, 0), -side, colour === "power" ? 30 : 16, colour, colour === "power" ? 11 : 8);
      if (ring.current) (ring.current.material as THREE.MeshBasicMaterial).color.copy(SPARK_COLOURS[colour]).multiplyScalar(2.5);
    };
    if (mySurges !== s.mine) { surge(-1, mySurges - s.mine, power ? POWER_KICK : KICK, power ? "power" : "mine"); s.mine = mySurges; }
    if (friendSurges !== s.theirs) { surge(1, friendSurges - s.theirs, KICK, "friend"); s.theirs = friendSurges; }
    s.kick = ease(s.kick, 0, 3, dt);
    s.flash = ease(s.flash, 0, 6, dt);
    s.at = ease(s.at, finishing ? loser * 1.2 : THREE.MathUtils.clamp(clash * 0.85 + s.kick, -1, 1), finishing ? 4 : 6, dt);

    for (const [top, side] of [[myTop.current, -1], [friendTop.current, 1]] as const) {
      if (!top) continue;
      top.rotation.y += dt * (lit ? 40 : 8);
      top.visible = true;
      if (stage === "intro" || stage === "countdown") {
        top.position.set(side * LAUNCHER_X, LAUNCHER_Y + Math.sin(t * 3 + side) * 0.04, 0);
        top.rotation.set(0, top.rotation.y, 0);
      } else if (!lit) {
        // LAUNCH: an arc from the launcher down into the bowl.
        const p = Math.min(1, since / 0.75), ex = side * DUEL_X;
        top.position.set(THREE.MathUtils.lerp(side * LAUNCHER_X, ex, p), THREE.MathUtils.lerp(LAUNCHER_Y, bowlY(ex), p) + Math.sin(p * Math.PI) * 1.6, 0);
      } else if (snapped && side === loser) {
        // Blasted out: up, over the rim and away, tumbling.
        const f = s.blasted;
        top.position.set(side * (DUEL_X + f * 11), bowlY(DUEL_X) + f * 9 - f * f * 6, f * 2.5);
        top.rotation.set(f * 5, top.rotation.y, f * 9 * side);
        top.visible = f < 3;
      } else {
        top.position.set(side * DUEL_X + (stage === "battle" ? Math.sin(t * 9 + side) * 0.05 : 0), bowlY(DUEL_X) + 0.02, 0);
        top.rotation.set(0, top.rotation.y, Math.sin(t * 2 + side) * 0.06);
      }
    }

    const thick = 1 + Math.sin(t * 22) * 0.08 + Math.abs(s.kick) * 1.4 + s.flash * 0.5;
    const stretch = (group: THREE.Group | null, from: number, to: number, show: boolean) => {
      if (!group) return;
      group.visible = show && lit && Math.abs(to - from) > 0.01;
      group.position.set((from + to) / 2, beamY, 0);
      group.scale.set(Math.max(0.01, Math.abs(to - from)), thick, thick);
    };
    // After the snap the winner's beam reaches right across; the loser's is gone.
    stretch(violet.current, -DUEL_X, snapped && loser === 1 ? DUEL_X : x, !(snapped && loser === -1));
    stretch(lime.current, snapped && loser === -1 ? -DUEL_X : x, DUEL_X, !(snapped && loser === 1));
    if (spark.current) {
      spark.current.visible = lit && !snapped;
      spark.current.position.set(x, beamY, 0);
      spark.current.scale.setScalar((1 + Math.sin(t * 18) * 0.12 + Math.sin(t * 7) * 0.08) * (1 + Math.abs(s.kick) * 1.5 + s.flash * 0.6));
      spark.current.rotation.z = t * 3;
    }
    // The pulse runs from the surging side's top to the clash; the ring spreads out from the clash and fades.
    const surged = t - s.surgeAt;
    if (pulse.current) {
      pulse.current.visible = lit && surged < PULSE_S;
      pulse.current.position.set(THREE.MathUtils.lerp(s.surgeSide * DUEL_X, x, Math.min(1, surged / PULSE_S)), beamY, 0);
    }
    if (ring.current) {
      const p = (surged - PULSE_S * 0.8) / RING_S;
      ring.current.visible = lit && p > 0 && p < 1;
      ring.current.position.set(x, beamY, 0);
      ring.current.scale.setScalar(1 + p * 4);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - p) ** 2;
    }
    if (blast.current) {
      const f = snapped ? s.blasted : -1;
      blast.current.visible = f >= 0 && f < BLAST_S;
      blast.current.position.set(loser * DUEL_X, beamY, 0);
      blast.current.scale.setScalar(1 + Math.max(0, f) * 5);
      (blast.current.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - Math.max(0, f) / BLAST_S) ** 2;
    }
    if (sparks.current) stepSparks(sparkState, sparks.current, dt);
    if (light.current) { light.current.position.set(x, beamY + 0.6, 0); light.current.intensity = lit ? 10 + Math.abs(s.kick) * 24 + s.flash * 14 : 0; }
  });
  return (
    <group>
      <group ref={myTop} scale={TOP_SCALE}><TopBody colour={VIOLET} power={power} /></group>
      <group ref={friendTop} scale={TOP_SCALE}><TopBody colour={LIME} /></group>
      <group ref={violet} visible={false}><Beam colour={VIOLET} /></group>
      <group ref={lime} visible={false}><Beam colour={LIME} /></group>
      <group ref={spark} visible={false}>
        <mesh><sphereGeometry args={[0.45, 20, 16]} /><BeamMaterial colour="#ffffff" /></mesh>
        <mesh><sphereGeometry args={[0.9, 20, 16]} /><BeamMaterial colour="#fff4c2" glow /></mesh>
        {Array.from({ length: 8 }, (_, i) => <mesh key={i} rotation={[0, 0, (i / 8) * Math.PI * 2]}><boxGeometry args={[2.2, 0.06, 0.06]} /><BeamMaterial colour={i % 2 ? VIOLET : LIME} /></mesh>)}
      </group>
      <mesh ref={pulse} visible={false} scale={[1.8, 1, 1]}><sphereGeometry args={[0.42, 14, 10]} /><meshBasicMaterial color={new THREE.Color("#ffffff").multiplyScalar(3)} toneMapped={false} /></mesh>
      <mesh ref={ring} visible={false} rotation={[0, Math.PI / 2, 0]}><ringGeometry args={[0.75, 0.95, 40]} /><meshBasicMaterial transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>
      <points ref={sparks} geometry={sparkGeo} frustumCulled={false}>
        <pointsMaterial map={sparkTexture ?? undefined} size={0.6} sizeAttenuation vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </points>
      <mesh ref={blast} visible={false}><sphereGeometry args={[0.6, 20, 16]} /><meshBasicMaterial color="#fff4c2" transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      <pointLight ref={light} intensity={0} distance={14} color="#fff1c8" />
    </group>
  );
}

/** Where the camera watches the battle from: behind your podium and off to one side, with your explorer bottom left. */
const BATTLE_SHOT = { pos: new THREE.Vector3(-19.5, 7.8, 12.5), at: new THREE.Vector3(1, 1.5, -1) };
/** The finish, wide enough to see both explorers on their podiums: one celebrating, one crushed. */
const FINISH_SHOT = { pos: new THREE.Vector3(0, 8, 23), at: new THREE.Vector3(0, 2.6, 0) };
/** The camera's field of view, and how far a POWER UP punches it in. */
const FOV = 50, POWER_PUNCH = 6;
/** A streak pushes the camera this share of the way in, at most (reached at MAX_PUSH_STREAK in a row). */
const MAX_PUSH = 0.1, MAX_PUSH_STREAK = 6;
/** When the finish's orbit round the blast ends and the camera pulls out to the wide shot (seconds after the finish starts). */
const ORBIT_UNTIL = 1.9;

type CameraProps = { stage: ArenaStage; mySurges: number; friendSurges: number; power: boolean; streak: number; outcome: ArenaOutcome | null; calm: boolean };

/**
 * The camera: a sweep down from the roof as the lights come up for the intro, then behind your podium for
 * the battle. It shakes when a beam surges (harder for a POWER UP, which also punches the lens in), and
 * creeps in as your streak builds. At the finish it rushes in on the clash, circles the blast in slow
 * motion, then pulls out wide to both podiums. `calm` (the device asks for reduced motion) keeps it still:
 * no shakes, punches or swoops, and straight to the wide shot at the finish.
 */
function ArenaCamera({ stage, mySurges, friendSurges, power, streak, outcome, calm }: CameraProps) {
  const look = useRef(new THREE.Vector3(0, 2, 0));
  const state = useRef({ mine: mySurges, theirs: friendSurges, shake: 0, punch: 0, push: 0, stage, stageAt: 0 });
  const goal = useMemo(() => ({ pos: new THREE.Vector3(), at: new THREE.Vector3() }), []);
  useFrame(({ clock, camera }, dt) => {
    const t = clock.elapsedTime, s = state.current;
    if (s.stage !== stage) { s.stage = stage; s.stageAt = t; }
    const since = t - s.stageAt;
    if (mySurges !== s.mine) { s.shake = Math.max(s.shake, power ? 0.5 : 0.24); if (power) s.punch = 1; s.mine = mySurges; }
    if (friendSurges !== s.theirs) { s.shake = Math.max(s.shake, 0.12); s.theirs = friendSurges; }
    s.shake = ease(s.shake, 0, 5, dt);
    s.punch = ease(s.punch, 0, 2.5, dt);
    s.push = ease(s.push, stage === "battle" && !calm ? Math.min(streak, MAX_PUSH_STREAK) / MAX_PUSH_STREAK * MAX_PUSH : 0, 1.5, dt);
    const loser = outcome === "me" ? 1 : outcome === "friend" ? -1 : 0;
    let rate = 2.2;
    if (stage === "intro") {
      // Down from up in the roof as the floodlights bang on, sweeping round (held still when calm).
      const a = -Math.PI * 0.85 + (calm ? 0 : t * 0.12), drop = THREE.MathUtils.smoothstep(since, 0, 3.4);
      goal.pos.set(Math.cos(a) * (31 - drop * 4), 19 - drop * 7, Math.sin(a) * (31 - drop * 4)); goal.at.set(0, 2 + (1 - drop) * 3, 0); rate = 1.2;
    } else if (stage === "finish" && loser !== 0 && !calm && since < ORBIT_UNTIL) {
      if (since < SNAP_AT) {
        // Rush in on the clash as it races to the loser's top.
        goal.pos.set(loser * 2, 5.5, 11); goal.at.set(loser * DUEL_X * 0.6, 2, 0); rate = 2.5;
      } else {
        // Circle the blast as it plays out in slow motion.
        const a = Math.PI / 2 - loser * (since - SNAP_AT) * 0.45;
        goal.pos.set(loser * DUEL_X + Math.cos(a) * 9, 4.5, Math.sin(a) * 9); goal.at.set(loser * DUEL_X, 2.2, 0); rate = 3;
      }
    } else if (stage === "finish") {
      goal.pos.copy(FINISH_SHOT.pos); goal.at.copy(FINISH_SHOT.at); rate = calm ? 4 : 1.6;
    } else {
      goal.pos.copy(BATTLE_SHOT.pos).lerp(BATTLE_SHOT.at, s.push); goal.at.copy(BATTLE_SHOT.at);
    }
    camera.position.set(ease(camera.position.x, goal.pos.x, rate, dt), ease(camera.position.y, goal.pos.y, rate, dt), ease(camera.position.z, goal.pos.z, rate, dt));
    look.current.lerp(goal.at, 1 - Math.exp(-rate * dt));
    const k = calm ? 0 : s.shake;
    camera.lookAt(look.current.x + Math.sin(t * 61) * k, look.current.y + Math.cos(t * 53) * k, look.current.z + Math.sin(t * 47) * k * 0.6);
    if (camera instanceof THREE.PerspectiveCamera) {
      const fov = FOV - (calm ? 0 : s.punch * POWER_PUNCH);
      if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    }
  });
  return null;
}

export type BattleArenaProps = {
  stage: ArenaStage; clash: number; mySurges: number; friendSurges: number; power: boolean; outcome: ArenaOutcome | null;
  /** Changes each time the crowd should cheer. */
  cheer: number; myName: string; friendName: string; myScore: number; friendScore: number | null;
  /** My wrong answers so far (my explorer slumps at each one). */
  myMisses: number;
  /** Each player's explorer, in their saved look. */
  myLook: Required<AvatarOutfit>; friendLook: AvatarOutfit | null;
  /** My right answers in a row (the camera creeps in as it builds). */
  streak: number;
  /** How many banks of floodlights are on (they bang on one by one in the intro). */
  lights: number;
  /** The device asks for reduced motion: no camera shakes, punches or swoops. */
  calm: boolean;
};

/** Whose fans celebrate once it's over: the winner's, or everyone's for a draw. */
const CELEBRATE: Record<ArenaOutcome, CrowdSide | null> = { me: -1, friend: 1, draw: 0, turns: null };

/** The whole arena room, lit for a night match. Mount inside a <Canvas> with shadows on. */
export function BattleArenaScene({ stage, clash, mySurges, friendSurges, power, outcome, cheer, myName, friendName, myScore, friendScore, myMisses, myLook, friendLook, streak, lights, calm }: BattleArenaProps) {
  return (
    <>
      <ArenaStadium cheer={cheer} mySurges={mySurges} friendSurges={friendSurges} wave={stage === "intro" || stage === "countdown"} celebrateSide={stage === "finish" && outcome ? CELEBRATE[outcome] : null}
        myName={myName} friendName={friendName} myScore={myScore} friendScore={friendScore} lights={lights} />
      <pointLight position={[0, 6, 0]} intensity={10} distance={26} color="#bfe9ff" />
      <Bowl />
      <Spin speed={0.3}>{[0, 1, 2, 3, 4, 5].map((i) => <Ball key={i} pos={[Math.cos(i) * 6.5, bowlY(6.5) + 0.3, Math.sin(i) * 6.5]} r={0.12} color={i % 2 ? VIOLET : LIME} glow={3} />)}</Spin>
      <Podium side={-1} colour={VIOLET} />
      <Podium side={1} colour={LIME} />
      <PodiumExplorers stage={stage} outcome={outcome} power={power} myLook={myLook} friendLook={friendLook} myName={myName} friendName={friendName} myRights={mySurges} myWrongs={myMisses} friendRights={friendSurges} />
      <Duel stage={stage} clash={clash} mySurges={mySurges} friendSurges={friendSurges} power={power} outcome={outcome} />
      <ArenaCamera stage={stage} mySurges={mySurges} friendSurges={friendSurges} power={power} streak={streak} outcome={outcome} calm={calm} />
    </>
  );
}
