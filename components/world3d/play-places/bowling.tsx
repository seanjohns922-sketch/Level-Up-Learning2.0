"use client";
// Bowling: step inside and bowl five frames. The stick slides the explorer along
// the foul line; the aim arrow on the lane sways gently side to side, and pressing BOWL sends the ball
// the way it points. Pins topple and knock their neighbours; two balls a frame (bonus balls after a
// strike or spare in the last frame), a sweep clears the fallen pins, and a strike gets a big cheer.
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { CATALOGUE_FUN_MODELS } from "@/components/world3d/premium-items/CatalogueFunItems";
import { BALL_R, DECK_END_Z, HEAD_PIN_Z, LANE_W, laneSettled, nextTurn, rackPins, scoreCard, standing, stepLane, type LaneBall, type Pin } from "./bowling-physics";
import { BowlingHall, HALL_AT, HALL_DEPTH, LANE_TOP, hallStyle, pinShape } from "./bowling-hall";
import { Confetti, type ConfettiBurst } from "./mini-golf-confetti";
import { PlayExplorer, useActionPresses, useStick, useSteadyFrame, type PlayPlace, type PlayProps } from "./play-kit";

const FRAMES = 5;
const SLIDE = LANE_W / 2 - 0.25; // how far either side of the middle the ball can start
const SWAY = 0.045; // the aim arrow's sway, in radians either side
const BALL_SPEED = 7.6;
const STAND_Z = 2.4, RELEASE_Z = 0.5;
const HAND = 0.42; // the ball sits at the explorer's right side
const ARROW_DOTS = 10;
const SWEEP_SECONDS = 2;

type Phase = "intro" | "aim" | "runup" | "roll" | "settle" | "sweep" | "done";
type Game = {
  phase: Phase;
  /** Seconds since the phase began. */
  time: number;
  slide: number;
  angle: number;
  rolls: number[];
  pins: Pin[];
  ball: LaneBall;
  upBefore: number;
  note: string;
  noteTime: number;
  /** After this sweep, a whole new rack. */
  freshRack: boolean;
  /** The sweep has cleared the deck (and set a new rack if one was due). */
  racked: boolean;
  /** Seconds to enjoy the result before the sweep comes down. */
  pause: number;
};

const ballGeometry = new THREE.SphereGeometry(BALL_R, 22, 16);
const holeGeometry = new THREE.CircleGeometry(0.035, 10);
const dotGeometry = new THREE.CircleGeometry(0.05, 10);
const bandGeometry = new THREE.CylinderGeometry(0.066, 0.07, 0.05, 12);
const BAND_UP = new THREE.Matrix4().makeTranslation(0, 0.5, 0);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const DIM = new THREE.Color("#2b2f38");
const tmp = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), axis: new THREE.Vector3(), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), goal: new THREE.Vector3(), look: new THREE.Vector3() };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const count = (marks: readonly string[], mark: string) => marks.join("").split(mark).length - 1;
const waitingBall = (): LaneBall => ({ x: 0, z: STAND_Z, vx: 0, vz: 0, gutter: false, gone: true });

function Play({ level, night, moveInputRef, actionRef, hudRef, onDone }: PlayProps) {
  const style = hallStyle(level), full = style.rows === 4 ? 10 : 6;
  const stick = useStick(moveInputRef);
  const pressed = useActionPresses(actionRef);
  const explorer = useRef<THREE.Group>(null), moving = useRef(false);
  const ballGroup = useRef<THREE.Group>(null), ballSpin = useRef<THREE.Group>(null);
  const pinBodies = useRef<THREE.InstancedMesh>(null), pinBands = useRef<THREE.InstancedMesh>(null);
  const dots = useRef<THREE.InstancedMesh>(null), sweepBar = useRef<THREE.Group>(null), monitor = useRef<THREE.InstancedMesh>(null);
  const burst = useRef<ConfettiBurst | null>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  const look = useRef(new THREE.Vector3());
  const game = useRef<Game | null>(null);
  const spots = useMemo(() => rackPins(style.rows).map((pin): [number, number] => [pin.x, pin.z]), [style.rows]);
  const lit = useMemo(() => new THREE.Color(style.neon ?? "#ffffff"), [style.neon]);

  const setHud = (line: string, action: string | null, score: string) => {
    const hud = hudRef.current;
    if (hud.line !== line || hud.action !== action || hud.score !== score) hudRef.current = { line, action, score };
  };

  useSteadyFrame((delta, elapsed, camera) => {
    const body = explorer.current;
    if (!body) return;
    const [ox, , oz] = HALL_AT;
    if (!game.current) {
      game.current = { phase: "intro", time: 0, slide: 0, angle: 0, rolls: [], pins: rackPins(style.rows), ball: waitingBall(), upBefore: full, note: "", noteTime: 0, freshRack: false, racked: false, pause: 0 };
      // Start where the camera settles for the first ball (over the bowler's shoulder), so it never sweeps
      // in through the hall's walls from wherever the explorer was.
      camera.position.set(ox + 0.95, HALL_DEPTH + 3.5, oz + 5);
      look.current.set(ox + 0.25, HALL_DEPTH, oz - 9);
    }
    const g = game.current;
    g.time += delta;
    g.noteTime = Math.max(0, g.noteTime - delta);
    const note = g.noteTime > 0 ? g.note : "";
    const say = (text: string, seconds = 2.4) => { g.note = text; g.noteTime = seconds; };
    const to = (phase: Phase) => { g.phase = phase; g.time = 0; };
    const turn = nextTurn(g.rolls, FRAMES, full);
    const card = scoreCard(g.rolls, FRAMES, full);
    const score = `${card.marks.map((mark) => mark || "_").join("  ")}  ·  ${card.total}`;
    const frameLabel = turn ? `Frame ${turn.frame + 1} of ${FRAMES} · ball ${turn.ball + 1}` : "";
    const press = pressed();

    /* ── What happens ── */
    if (g.phase === "intro") {
      if (g.time > 1.4) to("aim");
      setHud("Welcome to the lanes! Slide with the stick, press BOWL.", null, score);
    } else if (g.phase === "aim") {
      g.slide = THREE.MathUtils.clamp(g.slide + stick().x * 1.3 * delta, -SLIDE, SLIDE);
      g.angle = Math.sin(elapsed * 1.7) * SWAY;
      if (press) { g.upBefore = standing(g.pins); to("runup"); }
      setHud(note || `${frameLabel} · slide with the stick, press BOWL when the arrow points the way you want`, "BOWL", score);
    } else if (g.phase === "runup") {
      // A few quick steps up to the line, then let go.
      const t = Math.min(1, g.time / 0.55);
      body.position.z = oz + STAND_Z + (RELEASE_Z - STAND_Z) * t;
      moving.current = t < 1;
      if (t >= 1) {
        const speed = BALL_SPEED * (0.97 + Math.random() * 0.06);
        g.ball = { x: g.slide, z: RELEASE_Z - 0.2, vx: Math.sin(g.angle) * speed, vz: -Math.cos(g.angle) * speed, gutter: false, gone: false };
        to("roll");
      }
      setHud(note || frameLabel, null, score);
    } else if (g.phase === "roll" || g.phase === "settle") {
      const wasGutter = g.ball.gutter;
      stepLane(g.ball, g.pins, delta, style.bumpers);
      if (g.ball.gutter && !wasGutter) say("Into the gutter!");
      if (g.phase === "roll" && ((laneSettled(g.ball, g.pins)) || g.time > 6)) to("settle");
      if (g.phase === "settle" && g.time > 0.9) {
        const knocked = g.upBefore - standing(g.pins), strike = knocked === full, spare = !strike && (turn?.ball ?? 0) > 0 && standing(g.pins) === 0;
        g.rolls = [...g.rolls, knocked];
        const after = nextTurn(g.rolls, FRAMES, full);
        // Confetti just in front of the pins, low enough to stay under the masking panel.
        const cheerAt: [number, number, number] = [ox, 0.6, oz + HEAD_PIN_Z + 1.2];
        if (strike) { say("STRIKE!! Every single pin!", 3); burst.current?.(cheerAt, 0.85); }
        else if (spare) { say("SPARE! You cleaned them up!", 3); burst.current?.(cheerAt, 0.6); }
        else if (knocked === 0) say(g.ball.gutter ? "Gutter ball! Try starting nearer the middle." : "Missed them all! Have another go.");
        else say(`${plural(knocked, "pin")}!`);
        if (after) { g.freshRack = after.freshRack; g.racked = false; g.pause = strike || spare ? 1.6 : 0.5; to("sweep"); }
        else {
          const final = scoreCard(g.rolls, FRAMES, full), strikes = count(final.marks, "X"), spares = count(final.marks, "/");
          const extras = [strikes ? plural(strikes, "strike") : "", spares ? plural(spares, "spare") : ""].filter(Boolean).join(" and ");
          say(`Game over! ${final.total} points${extras ? ` with ${extras}` : ""}. Press EXIT when you're ready.`, Infinity);
          to("done");
        }
      }
      setHud(note || frameLabel, null, score);
    } else if (g.phase === "sweep") {
      // The pinsetter lifts the standing pins, the bar sweeps the fallen ones into the pit, then the pins come back down.
      const s = THREE.MathUtils.clamp((g.time - g.pause) / SWEEP_SECONDS, 0, 1);
      const lift = s < 0.2 ? s / 0.2 : s > 0.8 ? (1 - s) / 0.2 : 1;
      if (!g.racked && s >= 0.76) {
        g.pins = g.freshRack ? rackPins(style.rows) : g.pins.filter((pin) => pin.state === "up");
        g.racked = true;
      }
      for (const pin of g.pins) if (g.racked || (pin.state === "up" && !g.freshRack)) pin.lift = lift;
      if (s > 0.25 && s < 0.75) {
        const barZ = sweepZ(s);
        for (const pin of g.pins) if (pin.lift === 0 && pin.state !== "gone" && pin.z > barZ - 0.15) {
          pin.z = barZ - 0.15;
          if (pin.state === "up") { pin.state = "falling"; pin.fallX = 0; pin.fallZ = -1; }
          pin.tilt = Math.min(1, pin.tilt + delta * 3);
          if (pin.z < DECK_END_Z) pin.state = "gone";
        }
      }
      if (s >= 1) {
        for (const pin of g.pins) pin.lift = 0;
        g.ball = waitingBall();
        to("aim");
      }
      setHud(note || (turn ? `${frameLabel} · setting the pins` : ""), null, score);
    } else {
      if (g.time > 8) { g.time = -Infinity; done.current(); }
      setHud(note, null, score);
    }

    /* ── The explorer, holding the ball at their side until it's bowled ── */
    if (g.phase === "aim" || g.phase === "intro" || g.phase === "sweep") { body.position.set(ox + g.slide - HAND, LANE_TOP, oz + STAND_Z); moving.current = false; }
    else body.position.x = ox + g.slide - HAND;
    body.rotation.y = Math.PI;
    const held = g.phase === "aim" || g.phase === "intro" || g.phase === "runup" || g.phase === "sweep";
    const ball = ballGroup.current;
    if (ball) {
      ball.visible = held || !g.ball.gone;
      if (held) ball.position.set(body.position.x + HAND, 0.62, body.position.z - 0.08);
      else ball.position.set(ox + g.ball.x, LANE_TOP + BALL_R - (g.ball.gutter ? 0.1 : 0), oz + g.ball.z);
      if (ballSpin.current && !held) ballSpin.current.rotation.x += (g.ball.vz * delta) / BALL_R;
    }

    /* ── The aim arrow: dots along the lane from where the ball will start ── */
    const arrow = dots.current;
    if (arrow) {
      arrow.visible = g.phase === "aim";
      if (arrow.visible) {
        for (let i = 0; i < ARROW_DOTS; i++) {
          const along = 0.6 + i * 0.5, size = i === ARROW_DOTS - 1 ? 2 : 1 + 0.2 * Math.sin(elapsed * 6 - i);
          arrow.setMatrixAt(i, tmp.m.makeRotationX(-Math.PI / 2).scale(tmp.s.setScalar(size)).setPosition(ox + g.slide + Math.sin(g.angle) * along, LANE_TOP + 0.012, oz + RELEASE_Z - along));
        }
        arrow.instanceMatrix.needsUpdate = true;
      }
    }

    /* ── The pins: toppling round their base, lifted by the pinsetter ── */
    const bodies = pinBodies.current, bands = pinBands.current;
    if (bodies && bands) {
      for (let i = 0; i < bodies.count; i++) {
        const pin = g.pins[i];
        if (!pin || pin.state === "gone") { bodies.setMatrixAt(i, HIDDEN); bands.setMatrixAt(i, HIDDEN); continue; }
        const angle = (pin.tilt * Math.PI) / 2;
        tmp.q.setFromAxisAngle(tmp.axis.set(pin.fallZ, 0, -pin.fallX), angle);
        tmp.p.set(ox + pin.x, LANE_TOP + Math.sin(angle) * 0.12 + pin.lift * 0.9, oz + pin.z);
        bodies.setMatrixAt(i, tmp.m.compose(tmp.p, tmp.q, tmp.s.setScalar(1)));
        bands.setMatrixAt(i, tmp.m.multiply(BAND_UP));
      }
      bodies.instanceMatrix.needsUpdate = true;
      bands.instanceMatrix.needsUpdate = true;
    }
    // The monitor over the lane lights a dot for every pin still standing.
    const screen = monitor.current;
    if (screen) {
      spots.forEach(([px, pz], i) => screen.setColorAt(i, g.pins.some((pin) => pin.state === "up" && pin.lift === 0 && Math.hypot(pin.x - px, pin.z - pz) < 0.25) ? lit : DIM));
      if (screen.instanceColor) screen.instanceColor.needsUpdate = true;
    }
    // The sweep bar: down, back across the deck, up again.
    const bar = sweepBar.current;
    if (bar) {
      bar.visible = g.phase === "sweep" && g.time > g.pause;
      if (bar.visible) {
        const s = THREE.MathUtils.clamp((g.time - g.pause) / SWEEP_SECONDS, 0, 1), down = s < 0.2 ? s / 0.2 : s > 0.8 ? (1 - s) / 0.2 : 1;
        bar.position.set(ox, LANE_TOP + 1.25 - down * 1.05, oz + sweepZ(s));
      }
    }

    /* ── The camera: over the bowler's right shoulder, then down the lane with the ball, then watching the pins ── */
    // Aiming, it sits high and out over the ball hand, so the bowler's head stays off to the left
    // and low in the view, and the lane, the arrow and the pins are clear.
    let pos: [number, number, number], at: [number, number, number];
    if (g.phase === "aim" || g.phase === "intro" || g.phase === "runup") { pos = [g.slide + 0.95, 3.5, 5]; at = [g.slide * 0.6 + 0.25, 0, -9]; }
    else if (g.phase === "roll" && !g.ball.gone) { pos = [g.ball.x * 0.5, 1.4, Math.max(g.ball.z + 3.8, -9.2)]; at = [g.ball.x * 0.3, 0.4, Math.min(g.ball.z - 4, HEAD_PIN_Z - 0.6)]; }
    else if (g.phase === "done") { pos = [0, 2.6, 6.4]; at = [0, 1.4, -4]; }
    else { pos = [0, 1.25, -9.2]; at = [0, 0.35, HEAD_PIN_Z - 0.6]; }
    const k = 1 - Math.exp(-(g.phase === "roll" ? 4.5 : 3) * delta);
    camera.position.lerp(tmp.goal.set(ox + pos[0], HALL_DEPTH + pos[1], oz + pos[2]), k);
    look.current.lerp(tmp.look.set(ox + at[0], HALL_DEPTH + at[1], oz + at[2]), Math.min(1, k * 1.5));
    camera.lookAt(look.current);
  });

  const glow = style.neon;
  return (
    <group position={[0, HALL_DEPTH, 0]}>
      <BowlingHall level={level} night={night} />
      <PlayExplorer groupRef={explorer} movingRef={moving} position={[HALL_AT[0] - HAND, LANE_TOP, HALL_AT[2] + STAND_Z]} rotationY={Math.PI} />
      <group ref={ballGroup}>
        <group ref={ballSpin}>
          <mesh geometry={ballGeometry} castShadow><meshStandardMaterial color={style.ball} emissive={glow ? style.ball : "#000000"} emissiveIntensity={glow ? (night ? 1.4 : 0.7) : 0} roughness={0.15} metalness={0.2} /></mesh>
          {[[-0.05, 0.11], [0.05, 0.11], [0, 0.02]].map(([x, y], i) => <mesh key={i} geometry={holeGeometry} position={[x, y, Math.sqrt(BALL_R * BALL_R - x * x - y * y) + 0.002]}><meshBasicMaterial color="#14161b" /></mesh>)}
        </group>
      </group>
      <instancedMesh ref={pinBodies} args={[pinShape(), undefined, 10]} castShadow frustumCulled={false}>
        <meshStandardMaterial color="#ffffff" emissive={glow ?? "#000000"} emissiveIntensity={glow ? 0.18 : 0} roughness={0.3} />
      </instancedMesh>
      <instancedMesh ref={pinBands} args={[bandGeometry, undefined, 10]} frustumCulled={false}>
        <meshStandardMaterial color={glow ?? "#e5484d"} emissive={glow ?? "#000000"} emissiveIntensity={glow ? 1.6 : 0} />
      </instancedMesh>
      <instancedMesh ref={dots} args={[dotGeometry, undefined, ARROW_DOTS]} frustumCulled={false}>
        <meshBasicMaterial color={glow ? "#ffcc33" : "#ffffff"} toneMapped={false} transparent opacity={0.9} depthWrite={false} />
      </instancedMesh>
      <group ref={sweepBar} visible={false}>
        <mesh><boxGeometry args={[LANE_W + 0.3, 0.3, 0.08]} /><meshStandardMaterial color={glow ? "#3a2f58" : "#3d4654"} metalness={0.4} roughness={0.4} /></mesh>
        <mesh position={[0, 0.16, 0]}><boxGeometry args={[LANE_W + 0.3, 0.04, 0.1]} /><meshStandardMaterial color={glow ?? "#ffcc33"} emissive={glow ?? "#000000"} emissiveIntensity={glow ? 1.4 : 0} /></mesh>
      </group>
      {style.outdoor ? null : <PinMonitor monitorRef={monitor} spots={spots} />}
      <Confetti burstRef={burst} />
    </group>
  );
}

/** Where the sweep bar is along the deck at a moment of the sweep (0..1). */
function sweepZ(s: number) {
  const back = s < 0.25 ? 0 : s > 0.75 ? 1 : (s - 0.25) / 0.5;
  return HEAD_PIN_Z + 0.5 - back * (HEAD_PIN_Z + 0.5 - DECK_END_Z - 0.6);
}

/** A monitor hanging over the lane, facing the bowler, with a light for every pin (back row at the top). */
function PinMonitor({ monitorRef, spots }: { monitorRef: RefObject<THREE.InstancedMesh | null>; spots: readonly [number, number][] }) {
  const place = (mesh: THREE.InstancedMesh) => {
    spots.forEach(([x, z], i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x * 0.6, (HEAD_PIN_Z - z) * 0.6 - 0.3, 0.06)));
    mesh.instanceMatrix.needsUpdate = true;
  };
  return (
    <group position={[HALL_AT[0], 3.1, HALL_AT[2] - 1.5]}>
      <mesh><boxGeometry args={[1.3, 0.95, 0.1]} /><meshStandardMaterial color="#14161b" roughness={0.4} /></mesh>
      <mesh position={[0, 1.0, 0]}><boxGeometry args={[0.06, 1.1, 0.06]} /><meshStandardMaterial color="#3d4654" /></mesh>
      <instancedMesh ref={monitorRef} args={[dotGeometry, undefined, spots.length]} onUpdate={place}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

export const BOWLING_PLACE: PlayPlace = {
  key: "bowling",
  name: "Bowling",
  levels: ["Backyard Skittles", "Bowling Lanes", "Tenpin Centre", "Cosmic Bowl"],
  plot: [14, 10],
  play: "Slide with the stick, press BOWL when the arrow points the right way, and knock the pins down. Five frames.",
  Model: CATALOGUE_FUN_MODELS.bowling,
  Play,
};
