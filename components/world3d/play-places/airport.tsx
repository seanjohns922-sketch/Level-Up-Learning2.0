"use client";
// Airport (play places mockup): fly a plane. Hold GO to roll down the runway and lift off; the stick
// banks and turns (left/right) and climbs and dives (up/down). The plane always levels itself, never
// stalls and never crashes: a soft ceiling, a soft edge that turns it home, and a gentle bounce if it
// touches down off the runway or too fast. Let go of GO to slow down and glide in; touch down on the
// runway and it rolls to a stop with a cheer. Struggling? After a while LAND flies it home by itself.
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { CATALOGUE_CITY_NATURE_MODELS } from "@/components/world3d/premium-items/CatalogueCityNatureItems";
import { Confetti, newCheer } from "./airport-cheer";
import { PLANE_SPECS, PlayPlane, type PlaneSpec } from "./airport-planes";
import { FlightWorld, RING_RADIUS, makeRings, makeTerrain, type Runway } from "./airport-world";
import { useActionPresses, useChaseCamera, useStick, useSteadyFrame, type PlayLevel, type PlayPlace, type PlayProps } from "./play-kit";

/** Each level's runway, as the catalogue model draws it. */
const RUNWAYS: Record<PlayLevel, Runway> = {
  1: { z: 5.5, len: 40, w: 6 },
  2: { z: 8.5, len: 40, w: 6 },
  3: { z: 8.5, len: 46, w: 7.5 },
  4: { z: 8.5, len: 46, w: 7.5 },
};
/** The plane turns home past EDGE metres out, and can't climb above CEILING. */
const EDGE = 420, CEILING = 110;
/** Offer to land for them after this long in the air, or after this many bounces. */
const OFFER_LAND_AFTER = 90, OFFER_LAND_BOUNCES = 2;

type Phase = "ready" | "roll" | "air" | "rollout" | "landed";
type Flight = {
  phase: Phase;
  x: number; y: number; z: number;
  /** Heading: forward is (sin, cos). Turning right makes it smaller. */
  heading: number;
  speed: number;
  climb: number;
  bank: number;
  pitch: number;
  /** Seconds left of the climb after lift-off or a bounce. */
  lift: number;
  airTime: number;
  bounces: number;
  /** A message that holds the screen for a few seconds ("Too fast! ..."). */
  note: string;
  noteTime: number;
  /** Flying itself home: which end it lands from, and whether it is lined up yet. */
  auto: null | { side: 1 | -1; final: boolean };
  landedAt: number;
};

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const startFlight = (runway: Runway): Flight => ({
  phase: "ready", x: runway.len / 2 - 5, y: 0, z: runway.z, heading: -Math.PI / 2, speed: 0, climb: 0, bank: 0, pitch: 0,
  lift: 0, airTime: 0, bounces: 0, note: "", noteTime: 0, auto: null, landedAt: 0,
});

type Controls = { x: number; y: number; held: boolean };

/** Where the plane would like to steer and climb while flying itself home, and how fast. */
function autopilot(f: Flight, runway: Runway, spec: PlaneSpec): Controls & { speed: number } {
  const auto = f.auto!;
  const end = auto.side * (runway.len / 2);
  let aimX: number, alt: number;
  const aimZ = runway.z;
  if (!auto.final) {
    // Out to a point well past the runway's end, then round to line up.
    aimX = end + auto.side * 220; alt = 35;
    if (Math.hypot(aimX - f.x, aimZ - f.z) < 45) auto.final = true;
  } else {
    // Aim at the centreline 45 m ahead (which also pulls it onto the line), gliding down to the runway.
    aimX = f.x - auto.side * 45;
    alt = THREE.MathUtils.clamp((f.x - end) * auto.side * 0.12, 0, 35);
  }
  const want = Math.atan2(aimX - f.x, aimZ - f.z);
  const x = THREE.MathUtils.clamp(-wrap(want - f.heading) * 1.6, -1, 1);
  const y = THREE.MathUtils.clamp((alt - f.y) * 0.18, -1, 1);
  return { x, y, held: false, speed: auto.final ? spec.glide : spec.top * 0.75 };
}

type FlightEvent = "lifted" | "landed" | "bounced" | "stopped" | null;

/** One step of flying. Returns what happened, if anything worth a word on the screen. */
function fly(f: Flight, c: Controls, dt: number, runway: Runway, spec: PlaneSpec, ground: (x: number, z: number) => number): FlightEvent {
  f.noteTime = Math.max(0, f.noteTime - dt);
  if (f.phase === "landed") return null;
  if (f.phase !== "air") {
    // On the ground: GO speeds up on the take-off roll, letting go brakes; after landing it rolls to a stop.
    if (f.phase === "ready" && c.held) f.phase = "roll";
    const accel = f.phase === "rollout" ? -4.5 : c.held ? 6.5 : -5;
    f.speed = Math.max(0, f.speed + accel * dt);
    f.heading -= c.x * 0.5 * Math.min(1, f.speed / 4) * dt;
    f.bank += (0 - f.bank) * Math.min(1, dt * 4);
    f.pitch += ((f.phase === "roll" && f.speed > spec.takeOff * 0.8 ? -0.08 : 0) - f.pitch) * Math.min(1, dt * 4);
    f.x += Math.sin(f.heading) * f.speed * dt; f.z += Math.cos(f.heading) * f.speed * dt;
    f.y = ground(f.x, f.z);
    if (f.phase === "roll" && f.speed >= spec.takeOff) { f.phase = "air"; f.climb = 3; f.lift = 2.5; return "lifted"; }
    if (f.phase === "rollout" && f.speed === 0) { f.phase = "landed"; return "stopped"; }
    return null;
  }
  f.airTime += dt;
  f.lift = Math.max(0, f.lift - dt);
  let steer = c.x;
  // The soft edge: past EDGE the plane turns itself back towards the airport.
  const out = Math.hypot(f.x, f.z - runway.z);
  if (out > EDGE && !f.auto) {
    const home = Math.atan2(-f.x, runway.z - f.z);
    const k = THREE.MathUtils.smoothstep(out, EDGE, EDGE + 90);
    steer = THREE.MathUtils.lerp(steer, THREE.MathUtils.clamp(-wrap(home - f.heading) * 1.5, -1, 1), Math.max(k, 0.5));
  }
  f.bank += (steer * 0.7 - f.bank) * Math.min(1, dt * 3);
  f.heading -= f.bank * 1.3 * dt;
  // Up and down: the stick climbs and dives; GO holds height (and climbs after lift-off), letting go glides down.
  let want = c.y * 7 + (c.held ? (f.y < 22 ? 3 : 0) : -2.6);
  if (f.lift > 0) want = Math.max(want, 3.5);
  const floor = ground(f.x, f.z) + 10;
  if ((c.held || f.auto) && f.y < floor && !f.auto?.final) want = Math.max(want, (floor - f.y) * 1.2);
  if (f.y > CEILING - 15) want = Math.min(want, (CEILING - f.y) * 0.5);
  f.climb += (want - f.climb) * Math.min(1, dt * 2);
  f.speed += ((c.held ? spec.top : spec.glide) - f.speed) * Math.min(1, dt * 0.7);
  f.pitch += (-Math.atan2(f.climb, f.speed) * 1.2 - f.pitch) * Math.min(1, dt * 4);
  f.x += Math.sin(f.heading) * f.speed * dt; f.z += Math.cos(f.heading) * f.speed * dt;
  f.y += f.climb * dt;
  const floorNow = ground(f.x, f.z);
  if (f.y > floorNow || f.climb > 0) return null;
  // Touchdown: on (or right by) the runway, lined up and slow is a landing; anything else bounces gently.
  f.y = floorNow;
  const onStrip = Math.abs(f.z - runway.z) < runway.w / 2 + 8 && Math.abs(f.x) < runway.len / 2 + 40;
  const lined = Math.abs(Math.sin(f.heading)) > 0.8;
  const slow = f.speed < spec.takeOff * 1.3;
  const autoHome = f.auto && Math.abs(f.z - runway.z) < 25 && Math.abs(f.x) < runway.len / 2 + 60;
  if (autoHome || (onStrip && lined && slow)) {
    f.phase = "rollout"; f.climb = 0; f.bank = 0; f.auto = null;
    return "landed";
  }
  f.climb = 6; f.lift = 1.6; f.bounces += 1; f.noteTime = 4;
  f.note = !onStrip ? "Bounce! Try again: find the runway and line up with it." : !lined ? "Bounce! Try again: turn to line up along the runway." : "Too fast! Try again: let go of GO earlier to slow down.";
  return "bounced";
}

/** Which way the airport is from the plane, in words. */
function homeWords(f: Flight, runway: Runway) {
  const dx = -f.x, dz = runway.z - f.z, far = Math.hypot(dx, dz);
  if (far < 60) return "The airport is right below you";
  const turn = wrap(Math.atan2(dx, dz) - f.heading);
  const where = Math.abs(turn) < 0.45 ? "ahead" : Math.abs(turn) > 2.5 ? "behind you" : turn > 0 ? "to your left" : "to your right";
  return `Airport ${where}, ${Math.round(far / 10) * 10} m`;
}

/** Two white ribbons that stream from the wingtips while flying. */
const TRAIL = 36;
function useTrails() {
  return useMemo(() => [0, 1].map(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3));
    const index: number[] = [];
    for (let i = 0; i < TRAIL - 1; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geometry.setIndex(index);
    return { geometry, points: Array.from({ length: TRAIL }, () => new THREE.Vector3()), filled: 0 };
  }), []);
}

const side = new THREE.Vector3(), focus = new THREE.Vector3();

function Play({ level, night, moveInputRef, actionRef, actionHeldRef, hudRef }: PlayProps) {
  const runway = RUNWAYS[level], spec = PLANE_SPECS[level];
  const ground = useMemo(() => makeTerrain(runway), [runway]);
  const rings = useMemo(() => makeRings(runway), [runway]);
  const collected = useRef<boolean[]>(rings.map(() => false));
  const flight = useRef<Flight>(startFlight(runway));
  const plane = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null);
  const spinRef = useRef(12);
  const strobeRef = useRef<THREE.Mesh | null>(null);
  const trails = useTrails();
  const trailClock = useRef(0);
  const cheer = useRef(newCheer());
  const stick = useStick(moveInputRef);
  const pressed = useActionPresses(actionRef);
  const chase = useChaseCamera();
  const { camera } = useThree();

  useEffect(() => {
    // Start the chase camera behind the plane rather than sweeping in from the preview's view.
    const f = flight.current;
    camera.position.set(f.x + spec.camera[0], spec.camera[1] + 1, f.z);
    camera.lookAt(f.x, 1.5, f.z);
  }, [camera, spec]);
  useEffect(() => () => trails.forEach((t) => t.geometry.dispose()), [trails]);

  useSteadyFrame((delta, elapsed, view) => {
    const f = flight.current;
    const press = pressed();
    const offerLand = f.phase === "air" && !f.auto && (f.airTime > OFFER_LAND_AFTER || f.bounces >= OFFER_LAND_BOUNCES);
    if (press && offerLand) f.auto = { side: f.x >= 0 ? 1 : -1, final: false };
    if (press && f.phase === "landed" && elapsed - f.landedAt > 1.2) {
      flight.current = startFlight(runway);
      collected.current = rings.map(() => false);
      trails.forEach((t) => { t.filled = 0; });
      return;
    }
    const s = stick();
    const auto = f.auto ? autopilot(f, runway, spec) : null;
    const event = fly(f, auto ?? { x: s.x, y: s.y, held: actionHeldRef.current }, delta, runway, spec, ground);
    if (auto && f.phase === "air") f.speed += (auto.speed - f.speed) * Math.min(1, delta * 1.2);
    if (event === "stopped") {
      f.landedAt = elapsed;
      cheer.current.at = elapsed; cheer.current.origin.set(f.x, f.y + 3.5, f.z);
    }

    // Rings: fly through one to light it gold.
    rings.forEach((ring, i) => {
      if (!collected.current[i] && Math.hypot(ring.x - f.x, ring.y - (f.y + 1.5), ring.z - f.z) < RING_RADIUS + 1) {
        collected.current[i] = true; f.note = "Ring!"; f.noteTime = 1.2;
      }
    });

    // The plane, its propellers and its strobe.
    if (plane.current) { plane.current.position.set(f.x, f.y, f.z); plane.current.rotation.y = f.heading; }
    body.current?.rotation.set(f.pitch, 0, f.bank);
    spinRef.current = f.phase === "ready" || f.phase === "landed" ? 12 : 22 + f.speed * 2.2;
    if (strobeRef.current) strobeRef.current.visible = elapsed % 1.2 < 0.08;

    // Trails from the wingtips, sampled twenty times a second.
    const flying = f.phase === "air";
    trailClock.current += delta;
    if (body.current && trailClock.current > 0.05) {
      trailClock.current = 0;
      body.current.updateWorldMatrix(true, false);
      const world = body.current.matrixWorld;
      trails.forEach((t, i) => {
        if (!flying) { t.filled = Math.max(0, t.filled - 2); return; }
        const oldest = t.points.pop()!;
        t.points.unshift(oldest.set(...spec.tips[i]).applyMatrix4(world));
        t.filled = Math.min(TRAIL, t.filled + 1);
      });
    }
    side.set(-Math.cos(f.heading), 0, Math.sin(f.heading));
    trails.forEach((t) => {
      const pos = t.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < TRAIL; i++) {
        const p = t.points[Math.min(i, Math.max(0, t.filled - 1))];
        const half = i < t.filled ? 0.09 * (1 - i / TRAIL) : 0;
        pos.setXYZ(i * 2, p.x + side.x * half, p.y + half * 0.4, p.z + side.z * half);
        pos.setXYZ(i * 2 + 1, p.x - side.x * half, p.y - half * 0.4, p.z - side.z * half);
      }
      pos.needsUpdate = true;
    });

    // Chase camera: further back and higher in the air, nearer on the ground.
    const [distance, height] = spec.camera;
    focus.set(f.x, f.y + 1.2, f.z);
    chase(view, focus, f.heading, delta, flying ? distance * 1.15 : distance, flying ? height * 1.1 : height, flying ? 3 : 4);

    // The screen.
    const got = collected.current.filter(Boolean).length;
    let line: string, action: string | null = "GO";
    if (f.phase === "ready") line = "Hold GO to speed down the runway. The stick steers.";
    else if (f.phase === "roll") line = f.speed > spec.takeOff * 0.6 ? "Faster... keep holding GO!" : "Keep holding GO to speed up.";
    else if (f.phase === "rollout") { line = "Touchdown! Rolling to a stop..."; action = null; }
    else if (f.phase === "landed") { line = `Landed! Great flying. You got ${got} of ${rings.length} rings.`; action = "FLY AGAIN"; }
    else if (f.auto) { line = "Landing for you: sit back and watch."; action = null; }
    else if (f.lift > 0 && f.airTime < 4) line = "You're flying! The stick turns, climbs and dives.";
    else if (offerLand) { line = `${homeWords(f, runway)}. Press LAND and the plane lands itself.`; action = "LAND"; }
    else line = `${homeWords(f, runway)}. Fly through the rings, then let go of GO to glide in and land.`;
    if (f.noteTime > 0 && (f.phase === "air" || f.phase === "rollout")) line = f.note || line;
    hudRef.current = { line, action, score: `Rings ${got}/${rings.length}` };
  });

  return (
    <group>
      <FlightWorld runway={runway} height={ground} rings={rings} collectedRef={collected} night={night} />
      <group ref={plane}>
        <group ref={body}><PlayPlane level={level} night={night} spinRef={spinRef} strobeRef={strobeRef} /></group>
      </group>
      {trails.map((t, i) => <mesh key={i} geometry={t.geometry} frustumCulled={false}><meshBasicMaterial color="#ffffff" transparent opacity={night ? 0.35 : 0.55} depthWrite={false} side={THREE.DoubleSide} /></mesh>)}
      <Confetti burstRef={cheer} size={2} />
    </group>
  );
}

export const AIRPORT_PLACE: PlayPlace = {
  key: "airport",
  name: "Airport",
  levels: ["Grass Airstrip", "Country Airport", "City Airport", "International Airport"],
  plot: [48, 28],
  play: "Take off, fly the plane yourself and land it back on the runway.",
  Model: CATALOGUE_CITY_NATURE_MODELS.airport,
  Play,
};
