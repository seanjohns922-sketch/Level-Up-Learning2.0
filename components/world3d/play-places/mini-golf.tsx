"use client";
// Mini Golf (play places mockup): a big themed course to putt round, 6 to 18 holes by level. The
// explorer strolls to each tee (never more than about three seconds, with the camera swooping up for
// the longer walks); the stick turns the aim (dotted arrow on the felt); hold the big button to build
// power, let go to putt. The ball rolls with simple physics: slopes, walls, posts, the windmill's sails,
// boom gates, swinging coconuts, ponds, lava and a road, jumps, a loop and pipes. Six shots at most a
// hole, then we pop it in; pull the stick back and hold it to skip a hole (it counts as six).
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { CUP_R, ballPosition, feltY, holeSolids, newBall, onFelt, stepBall, type BallEvent, type GolfBall, type GolfHole, type Vec2 } from "./mini-golf-course";
import { Confetti, type ConfettiBurst } from "./mini-golf-confetti";
import { PLOTS, holesAt, plotSize } from "./mini-golf-holes";
import { BigMiniGolf, GOLF_PLOT, GOLF_START, NEON, holeStyle } from "./mini-golf-model";
import { PlayExplorer, useStick, useSteadyFrame, type PlayPlace, type PlayProps } from "./play-kit";

const MAX_SHOTS = 6;
const WALK_SPEED = 5.5;
/** No walk takes longer than this (seconds): long ones just go faster. */
const WALK_MOST = 2.6;
const AIM_TURN = 1.5; // radians a second at full stick
const POWER_RISE = 1.1; // seconds from nothing to full power (then back down, and up again)
const MIN_SPEED = 0.7, MAX_SPEED = 7.2;
/** How long the stick is held back to skip a hole (seconds). */
const SKIP_HOLD = 1.2;
const DOTS = 12;

type Phase = "walk" | "aim" | "roll" | "sunk" | "done";
type Golf = {
  phase: Phase;
  hole: number;
  shots: number;
  /** Shots taken on each finished hole. */
  card: number[];
  ball: GolfBall;
  aim: number;
  power: number;
  charging: boolean;
  /** Only a fresh press charges (not a button still held from before). */
  armed: boolean;
  chargeTime: number;
  /** How long the stick has been held back (to skip the hole). */
  skipTime: number;
  /** Seconds left in a pause (celebrating a hole, the closing summary). */
  timer: number;
  /** A message that holds the screen for a moment (a splash, the loop, a hole in one). */
  note: string;
  noteTime: number;
  walkTo: THREE.Vector3;
  walkSpeed: number;
  /** How far the current walk is in all (for the camera's swoop). */
  walkLength: number;
  /** The camera's heading. */
  heading: number;
  sinkDepth: number;
  swing: number;
};

const ballGeometry = new THREE.SphereGeometry(0.12, 18, 14);
const dotGeometry = new THREE.CircleGeometry(0.06, 10);
const DOT_WHITE = new THREE.Color("#ffffff"), DOT_WARM = new THREE.Color("#ffcc33"), DOT_HOT = new THREE.Color("#ff4040");
const tmp = { m: new THREE.Matrix4(), c: new THREE.Color(), v: new THREE.Vector3(), s: new THREE.Vector3(), look: new THREE.Vector3(), goal: new THREE.Vector3() };

const headingTo = (from: Vec2, to: Vec2) => Math.atan2(to[0] - from[0], to[1] - from[1]);
/** The golfer stands to the left of the line, facing across it (a right-handed putt). */
function stance(hole: GolfHole, x: number, z: number, aim: number) {
  const sx = x + Math.cos(aim) * 0.62, sz = z - Math.sin(aim) * 0.62;
  return new THREE.Vector3(sx, onFelt(hole, sx, sz) ? feltY(hole, sx, sz) : 0, sz);
}
const shotsWord = (n: number) => `${n} ${n === 1 ? "shot" : "shots"}`;
const powerBar = (p: number) => "■".repeat(Math.round(p * 10)) + "□".repeat(10 - Math.round(p * 10));
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
function lerpAngle(from: number, to: number, t: number) {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, t);
}

function verdict(shots: number, par: number) {
  if (shots === 1) return "HOLE IN ONE! What a putt!";
  if (shots < par) return `Under par in ${shotsWord(shots)}! Brilliant!`;
  if (shots === par) return `Par: ${shotsWord(shots)}. Nicely done!`;
  return `In the cup! ${shotsWord(shots)}.`;
}
/** What the screen says when the ball lands in trouble (one shot added, back to where it was hit from). */
const TROUBLE: Partial<Record<BallEvent, string>> = {
  splash: "Splash! Into the water: one shot added. Try again from here.",
  lava: "Too hot! The lava spat it back: one shot added.",
  road: "Beep beep! It landed on the road: one shot added. Hit it harder!",
  out: "Over the wall! One shot added. Try again from here.",
};

/** Reviewers can jump straight to a hole with ?hole=6 on the preview page. */
function firstHole(count: number) {
  const asked = Number(new URLSearchParams(window.location.search).get("hole"));
  return Number.isInteger(asked) && asked >= 1 && asked <= count ? asked - 1 : 0;
}

/** Sets off for a spot, quick enough that no walk takes more than WALK_MOST seconds. */
function walk(g: Golf, to: THREE.Vector3, from: THREE.Vector3) {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  g.walkTo = to; g.walkLength = length; g.walkSpeed = Math.max(WALK_SPEED, length / WALK_MOST); g.phase = "walk";
}

function startGolf(holes: readonly GolfHole[], from: THREE.Vector3): Golf {
  const index = firstHole(holes.length), first = holes[index], aim = headingTo(first.tee, first.cup);
  const g: Golf = {
    phase: "walk", hole: index, shots: 0, card: [], ball: newBall(first.tee), aim, power: 0, charging: false, armed: false, chargeTime: 0, skipTime: 0,
    timer: 0, note: "", noteTime: 0, walkTo: new THREE.Vector3(), walkSpeed: WALK_SPEED, walkLength: 0, heading: Math.PI, sinkDepth: 0, swing: 0,
  };
  walk(g, stance(first, first.tee[0], first.tee[1], aim), from);
  return g;
}

function Play({ level, night, moveInputRef, actionHeldRef, hudRef, onDone }: PlayProps) {
  const holes = useMemo(() => holesAt(level), [level]);
  const count = holes.length;
  const solids = useMemo(() => holes.map(holeSolids), [holes]);
  const styles = useMemo(() => holes.map((hole) => holeStyle(hole, holesAt(4).indexOf(hole))), [holes]);
  const stick = useStick(moveInputRef);
  const explorer = useRef<THREE.Group>(null), moving = useRef(false);
  const ballMesh = useRef<THREE.Mesh>(null), dots = useRef<THREE.InstancedMesh>(null), club = useRef<THREE.Group>(null), clubSwing = useRef<THREE.Group>(null);
  const clubHead = useRef<THREE.MeshStandardMaterial>(null);
  const burst = useRef<ConfettiBurst | null>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  const look = useRef(new THREE.Vector3(0, 1, 0));
  const golf = useRef<Golf | null>(null);
  const glowBall = level === 4;

  const setHud = (line: string, action: string | null, score: string) => {
    const hud = hudRef.current;
    if (hud.line !== line || hud.action !== action || hud.score !== score) hudRef.current = { line, action, score };
  };

  useSteadyFrame((delta, elapsed, camera) => {
    const body = explorer.current;
    if (!body) return;
    if (!golf.current) { body.position.set(GOLF_START[0], 0, GOLF_START[1]); golf.current = startGolf(holes, body.position); }
    const g = golf.current, hole = holes[g.hole];
    const say = (note: string, seconds = 2.2) => { g.note = note; g.noteTime = seconds; };
    const holeLabel = `Hole ${g.hole + 1} of ${count}`;
    g.noteTime = Math.max(0, g.noteTime - delta);
    const note = g.noteTime > 0 ? g.note : "";
    const cupAt: [number, number, number] = [hole.cup[0], feltY(hole, hole.cup[0], hole.cup[1]) + 0.2, hole.cup[1]];
    const popIn = (message: string) => {
      g.phase = "sunk"; g.timer = 3; g.sinkDepth = 0; g.shots = MAX_SHOTS; g.charging = false;
      g.ball = newBall(hole.cup);
      say(message, 3);
    };

    /* ── What happens ── */
    if (g.phase === "walk") {
      tmp.v.subVectors(g.walkTo, body.position).setY(0);
      const left = tmp.v.length(), step = g.walkSpeed * delta;
      moving.current = left > step;
      if (left > step) {
        body.position.addScaledVector(tmp.v.normalize(), step);
        body.position.y += (g.walkTo.y - body.position.y) * Math.min(1, delta * 8);
        body.rotation.y = Math.atan2(tmp.v.x, tmp.v.z);
      } else {
        body.position.copy(g.walkTo);
        g.phase = "aim"; g.armed = false; g.charging = false; g.power = 0; g.skipTime = 0;
      }
    } else if (g.phase === "aim") {
      const { x, y } = stick();
      g.aim -= x * AIM_TURN * delta * (g.charging ? 0.35 : 1);
      // Holding the stick back skips the hole.
      g.skipTime = y < -0.6 && !g.charging ? g.skipTime + delta : 0;
      if (g.skipTime >= SKIP_HOLD) popIn(`Skipped! We'll pop this one in for you (${MAX_SHOTS} shots).`);
      else if (!actionHeldRef.current) {
        if (g.charging) {
          // Let go: putt.
          const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * g.power;
          g.ball.fromX = g.ball.x; g.ball.fromZ = g.ball.z;
          g.ball.vx = Math.sin(g.aim) * speed; g.ball.vz = Math.cos(g.aim) * speed;
          g.shots += 1; g.phase = "roll"; g.charging = false; g.swing = 1;
        }
        g.armed = true;
      } else if (g.armed) {
        g.charging = true;
        g.chargeTime += delta;
        const t = (g.chargeTime / POWER_RISE) % 2;
        g.power = t < 1 ? t : 2 - t;
      }
      if (!g.charging) { g.chargeTime = 0; g.power = 0; }
      if (g.phase === "aim") {
        body.position.lerp(stance(hole, g.ball.x, g.ball.z, g.aim), Math.min(1, delta * 10));
        body.rotation.y = g.aim - Math.PI / 2;
      }
    } else if (g.phase === "roll") {
      const event = stepBall(hole, solids[g.hole], g.ball, delta, elapsed);
      const trouble = TROUBLE[event];
      if (trouble) { g.shots += 1; say(trouble, 2.6); }
      if (event === "rolled-back") say("Not fast enough for the loop! Give it more power.");
      if (event === "looped") say("Round the loop! Woohoo!");
      if (event === "jumped") say("Up and over!", 1.6);
      if (event === "piped" && hole.pipes) say(hole.pipes[g.ball.pipe]?.note ?? "Down the pipe!", 2.8);
      if (event === "sunk") {
        g.phase = "sunk"; g.timer = g.shots === 1 ? 3.6 : 2.6; g.sinkDepth = 0;
        say(verdict(g.shots, hole.par), g.timer);
        if (g.shots <= hole.par) burst.current?.(cupAt, g.shots === 1 ? 1 : 0.6);
      } else if (event === "stopped" || trouble) {
        if (g.shots >= MAX_SHOTS) popIn(`That's ${MAX_SHOTS} shots: we'll pop this one in for you!`);
        else {
          g.aim = headingTo([g.ball.x, g.ball.z], hole.cup);
          walk(g, stance(hole, g.ball.x, g.ball.z, g.aim), body.position);
        }
      }
    } else if (g.phase === "sunk") {
      g.timer -= delta;
      g.sinkDepth = Math.min(1, g.sinkDepth + delta * 5);
      if (g.timer <= 0) {
        g.card.push(g.shots);
        if (g.hole + 1 >= count) {
          g.phase = "done"; g.timer = 7;
          const score = sum(g.card), par = sum(holes.slice(firstHole(count), firstHole(count) + g.card.length).map((h) => h.par)), over = score - par;
          const praise = over <= 0 ? "Superstar golfer!" : over <= 6 ? "Great putting!" : "Well played!";
          say(`${g.card.length === 1 ? "Hole" : `All ${g.card.length} holes`} done! ${shotsWord(score)} (par ${par}). ${praise} Press EXIT when you're ready.`, Infinity);
          burst.current?.([body.position.x, body.position.y + 2.4, body.position.z], 1.1);
        } else {
          g.hole += 1; g.shots = 0; g.sinkDepth = 0;
          const next = holes[g.hole];
          g.ball = newBall(next.tee);
          g.aim = headingTo(next.tee, next.cup);
          walk(g, stance(next, next.tee[0], next.tee[1], g.aim), body.position);
          say(`Hole ${g.hole + 1}: ${next.name ?? ""} · par ${next.par}`, 2.6);
        }
      }
    } else {
      g.timer -= delta;
      moving.current = false;
      if (g.timer <= 0) { g.timer = Infinity; done.current(); }
    }

    /* ── The screen: what to do, and a little scorecard ── */
    const first = firstHole(count), played = holes.slice(first, first + g.card.length);
    const total = sum(g.card), parSoFar = sum(played.map((h) => h.par));
    const score = g.phase === "done"
      ? `Total ${total} · par ${parSoFar}`
      : `Hole ${g.hole + 1}/${count} · ${shotsWord(g.shots)} · Total ${total} (par ${parSoFar})`;
    if (g.phase === "aim") {
      const tip = g.skipTime > 0 ? "Keep holding the stick back to skip this hole..."
        : g.charging ? `Power ${powerBar(g.power)} · let go to putt`
        : g.shots === 0 ? `par ${hole.par} · stick to aim, hold PUTT for power`
        : `${shotsWord(g.shots)} so far · aim and hold PUTT · stick back to skip`;
      setHud(note || `${holeLabel} · ${tip}`, "PUTT", score);
    } else if (g.phase === "walk") setHud(note || `${holeLabel}: ${hole.name ?? ""} · par ${hole.par}`, null, score);
    else setHud(note || `${holeLabel} · ${shotsWord(g.shots)}`, null, score);

    /* ── The ball, the aim dots and the putter ── */
    const current = holes[g.hole];
    const [bx, by, bz] = ballPosition(current, g.ball);
    const ball = ballMesh.current;
    if (ball) {
      ball.position.set(bx, by - g.sinkDepth * 0.3, bz);
      ball.visible = g.phase !== "done" && g.sinkDepth < 1 && g.ball.pipe < 0;
      if (g.phase === "roll") { ball.rotation.x += g.ball.vz * delta * 8; ball.rotation.z -= g.ball.vx * delta * 8; }
    }
    const dotMesh = dots.current;
    if (dotMesh) {
      dotMesh.visible = g.phase === "aim";
      if (dotMesh.visible) {
        const reach = 0.9 + (g.charging ? g.power : 0.25) * 3.2, dx = Math.sin(g.aim), dz = Math.cos(g.aim);
        const heat = g.charging ? Math.min(1, g.power * 1.6) : 0;
        for (let i = 0; i < DOTS; i++) {
          const along = 0.3 + (reach * i) / (DOTS - 1), px = g.ball.x + dx * along, pz = g.ball.z + dz * along;
          const size = (i === DOTS - 1 ? 1.9 : 1) * (1 + 0.25 * Math.sin(elapsed * 8 - i * 0.8));
          const py = (onFelt(current, px, pz) ? feltY(current, px, pz) : 0.4) + 0.025;
          dotMesh.setMatrixAt(i, tmp.m.makeRotationX(-Math.PI / 2).scale(tmp.s.setScalar(size)).setPosition(px, py, pz));
          dotMesh.setColorAt(i, tmp.c.copy(DOT_WHITE).lerp(g.power > 0.66 ? DOT_HOT : DOT_WARM, heat));
        }
        dotMesh.instanceMatrix.needsUpdate = true;
        if (dotMesh.instanceColor) dotMesh.instanceColor.needsUpdate = true;
      }
    }
    // The putter: drawn back with the power, swung through on the putt, then back to rest.
    g.swing = Math.max(0, g.swing - delta * 2.2);
    if (clubHead.current) clubHead.current.color.set(styles[g.hole].flag);
    if (club.current && clubSwing.current) {
      const show = g.phase === "aim" || (g.phase === "roll" && g.swing > 0);
      club.current.visible = show;
      if (show) {
        const [cx, cz] = g.phase === "aim" ? [g.ball.x, g.ball.z] : [g.ball.fromX, g.ball.fromZ];
        club.current.position.set(cx + Math.cos(g.aim) * 0.3, feltY(current, cx, cz) + 0.9, cz - Math.sin(g.aim) * 0.3);
        club.current.rotation.y = g.aim;
        clubSwing.current.rotation.x = g.phase === "aim" ? g.power * 0.8 : -Math.sin(g.swing * Math.PI) * 0.6;
      }
    }

    /* ── The camera: behind the ball along the aim, rising a little while it rolls, swooping up on long walks ── */
    let back = 6, high = 3.6, ahead = 1, lift = 1.2, side = 0;
    const target = tmp.v;
    if (g.phase === "walk") {
      target.copy(body.position);
      const left = Math.hypot(g.walkTo.x - body.position.x, g.walkTo.z - body.position.z);
      const toward = Math.atan2(g.walkTo.x - body.position.x, g.walkTo.z - body.position.z);
      g.heading = lerpAngle(g.heading, moving.current ? toward : g.aim, delta * 2);
      // Up and over for the long walks, settling as the tee comes near.
      const swoop = Math.min(1, g.walkLength / 14) * Math.min(1, left / 6);
      high += swoop * 7; back += swoop * 4;
    } else if (g.phase === "aim") {
      target.set(g.ball.x, by, g.ball.z);
      g.heading = lerpAngle(g.heading, g.aim, delta * 6);
      back = 4.2; high = 2.5; ahead = 3; lift = 0.1; side = 0.8;
    } else if (g.phase === "roll") {
      target.set(bx, g.ball.pipe >= 0 ? 0.6 : by, bz);
      if (Math.hypot(g.ball.vx, g.ball.vz) > 0.6 && g.ball.loop === 0 && g.ball.air === 0) g.heading = lerpAngle(g.heading, Math.atan2(g.ball.vx, g.ball.vz), delta * 1.6);
      back = 5; high = g.ball.pipe >= 0 ? 6 : 3.4; ahead = 1.4; lift = 0.1; side = 0.5;
    } else if (g.phase === "sunk") {
      target.set(current.cup[0], feltY(current, current.cup[0], current.cup[1]) + 0.12, current.cup[1]);
      back = 3.4; high = 2.3; ahead = 0; lift = 0.2;
    } else {
      target.copy(body.position);
      back = 7; high = 4.5; ahead = 0;
    }
    // `side` moves the camera off to the right, so the golfer (on the left) doesn't block the view.
    const fx = Math.sin(g.heading), fz = Math.cos(g.heading);
    tmp.goal.set(target.x - fx * back - fz * side, target.y + high, target.z - fz * back + fx * side);
    const k = 1 - Math.exp(-(g.phase === "walk" ? 4.5 : 3.5) * delta);
    camera.position.lerp(tmp.goal, k);
    tmp.look.set(target.x + fx * ahead, target.y + lift, target.z + fz * ahead);
    look.current.lerp(tmp.look, Math.min(1, k * 1.6));
    camera.lookAt(look.current);
    // Never fill the screen with the back of the explorer's head when the camera swings past.
    body.visible = camera.position.distanceTo(tmp.v.copy(body.position).setY(body.position.y + 1.2)) > (g.phase === "roll" ? 3.5 : 1.7);
  });

  return (
    <group>
      <PlayExplorer groupRef={explorer} movingRef={moving} position={[GOLF_START[0], 0, GOLF_START[1]]} />
      <mesh ref={ballMesh} geometry={ballGeometry} castShadow>
        <meshStandardMaterial color={glowBall ? NEON.lime : "#ffffff"} emissive={glowBall ? NEON.lime : "#ffffff"} emissiveIntensity={glowBall ? (night ? 1.6 : 0.6) : night ? 0.35 : 0.05} roughness={0.35} />
      </mesh>
      <instancedMesh ref={dots} args={[dotGeometry, undefined, DOTS]} frustumCulled={false}>
        <meshBasicMaterial toneMapped={false} transparent opacity={0.92} depthWrite={false} />
      </instancedMesh>
      <group ref={club}>
        <group ref={clubSwing}>
          <mesh position={[-0.15, -0.44, 0]} rotation={[0, 0, -0.33]}><cylinderGeometry args={[0.02, 0.02, 0.92, 6]} /><meshStandardMaterial color="#c8cdd4" metalness={0.6} roughness={0.3} /></mesh>
          <mesh position={[0.005, 0.02, 0]} rotation={[0, 0, -0.33]}><cylinderGeometry args={[0.035, 0.035, 0.2, 8]} /><meshStandardMaterial color="#22202e" /></mesh>
          <mesh position={[-0.33, -0.86, 0]}><boxGeometry args={[0.24, 0.07, 0.08]} /><meshStandardMaterial ref={clubHead} color="#ff5e57" metalness={0.3} roughness={0.35} /></mesh>
        </group>
      </group>
      <Confetti burstRef={burst} />
      {night ? <CupGlows holes={holes} /> : null}
    </group>
  );
}

/** A soft ring round each cup after dark, so the target is easy to find. */
function CupGlows({ holes }: { holes: readonly GolfHole[] }) {
  return <group>{holes.map((hole, i) => <mesh key={i} position={[hole.cup[0], feltY(hole, hole.cup[0], hole.cup[1]) + 0.015, hole.cup[1]]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[CUP_R + 0.06, CUP_R + 0.16, 20]} /><meshBasicMaterial color={NEON.sun} transparent opacity={0.7} toneMapped={false} depthWrite={false} /></mesh>)}</group>;
}

export const MINI_GOLF_PLACE: PlayPlace = {
  key: "mini_golf",
  name: "Mini Golf",
  levels: ["Windmill Farm", "Pirate Cove", "Dino Jungle", "Glow Golf"],
  plot: GOLF_PLOT,
  area: (level) => ({ centre: [(PLOTS[level].min[0] + PLOTS[level].max[0]) / 2, (PLOTS[level].min[1] + PLOTS[level].max[1]) / 2], size: plotSize(level) }),
  play: "Aim with the stick, hold PUTT for power, let go to putt. Sink every hole in as few shots as you can. Stuck? Hold the stick back to skip a hole.",
  Model: BigMiniGolf,
  Play,
};
