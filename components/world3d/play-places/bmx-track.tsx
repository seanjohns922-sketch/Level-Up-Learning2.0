"use client";
// BMX Track (play places mockup): ride the track on a BMX. The lights count down red, amber, green;
// the bike pedals itself, the stick steers (it gently helps the bike follow the dirt), and holding
// PEDAL goes faster, for more air off the jumps. The bike rides the dirt's real shape: rollers, banked
// turns and jumps, with a tidy landing. Grass is slow but never a fail. Three laps, then a cheer.
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Confetti, newCheer } from "./airport-cheer";
import { RiderBike } from "./bmx-track-bike";
import { EDGE, buildCourse, inHillBlock, surface, type Course } from "./bmx-track-course";
import { BmxTrackModel } from "./bmx-track-model";
import { TrackExtras } from "./bmx-track-scenery";
import { useActionPresses, useChaseCamera, useStick, useSteadyFrame, type PlayLevel, type PlayPlace, type PlayProps } from "./play-kit";

const LAPS = 3, GRAVITY = 11, WHEEL = 0.44;
/** On a start hill: watch the lights from high and to the side, so the rider never rolls into the camera. */
const START_VIEW = { turn: -Math.PI * 0.55, distance: 7, height: 3.6 } as const;
/** Metres a second: cruising and pedalling, on the dirt and on the grass. */
const SPEED = { dirt: 6, pedal: 8.6, grass: 3, grassPedal: 4.2 } as const;
const BIKE_COLOURS: Record<PlayLevel, string> = { 1: "#ff5e57", 2: "#4c8dff", 3: "#9a63ff", 4: "#22c3b3" };

type Phase = "count" | "lane" | "race" | "done";
type Ride = {
  phase: Phase;
  /** Seconds since the phase began. */
  t: number;
  x: number; y: number; z: number;
  climb: number;
  heading: number;
  speed: number;
  grounded: boolean;
  airTime: number;
  pitch: number; roll: number;
  laneS: number;
  /** Laps ridden, counted continuously round the loop from the lap line. */
  progress: number;
  lastU: number;
  lap: number;
  lapStart: number;
  raceStart: number;
  finishedAt: number;
  note: string;
  noteTime: number;
};

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const wrapHalf = (u: number) => ((u % 1) + 1.5) % 1 - 0.5;
const time = (s: number) => `${s.toFixed(1)} s`;

function startRide(course: Course): Ride {
  const { x, z, heading } = course.start;
  return {
    phase: "count", t: 0, x, y: surface(course, x, z).y, z, climb: 0, heading, speed: 0, grounded: true, airTime: 0, pitch: 0, roll: 0,
    laneS: 0, progress: 0, lastU: 0, lap: 0, lapStart: 0, raceStart: 0, finishedAt: 0, note: "", noteTime: 0,
  };
}

/** The ground slope along the bike (radians, nose up positive) and across it (right side up positive). */
function slopes(course: Course, x: number, z: number, heading: number) {
  const fx = Math.sin(heading), fz = Math.cos(heading), rx = -fz, rz = fx;
  const along = surface(course, x + fx * 0.6, z + fz * 0.6).y - surface(course, x - fx * 0.6, z - fz * 0.6).y;
  const across = surface(course, x + rx * 0.4, z + rz * 0.4).y - surface(course, x - rx * 0.4, z - rz * 0.4).y;
  return { along: Math.atan2(along, 1.2), across: Math.atan2(across, 0.8) };
}

/** Rolls the bike forward one step over the ground: follows it, or flies off a lip and lands. */
function rollOver(course: Course, r: Ride, dt: number) {
  const ground = surface(course, r.x, r.z);
  if (r.grounded) {
    const ballistic = r.y + r.climb * dt - 0.5 * GRAVITY * dt * dt;
    if (ground.y < ballistic - 0.02 && r.speed > 3.5) {
      // The dirt drops away faster than the bike falls: it's in the air.
      r.grounded = false; r.airTime = 0; r.y = ballistic; r.climb = Math.min(3.2, r.climb) - GRAVITY * dt;
    } else {
      r.climb = THREE.MathUtils.clamp((ground.y - r.y) / dt, -6, 6); r.y = ground.y;
    }
  } else {
    r.airTime += dt;
    r.climb -= GRAVITY * dt;
    r.y += r.climb * dt;
    if (r.y <= ground.y) {
      r.y = ground.y; r.grounded = true; r.climb = 0;
      if (r.airTime > 0.3) { r.note = r.airTime > 0.55 ? "Big air! Tidy landing." : "Nice air!"; r.noteTime = 1.4; }
    }
  }
  return ground;
}

function Play({ level, moveInputRef, actionRef, actionHeldRef, hudRef }: PlayProps) {
  const course = useMemo(() => buildCourse(level), [level]);
  const ride = useRef<Ride>(startRide(course));
  const best = useRef(0);
  const bike = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null);
  const spinRef = useRef(0), pedallingRef = useRef(false);
  const lampRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const [startY] = useState(() => surface(course, course.start.x, course.start.z).y);
  const camHeading = useRef(course.start.heading), camY = useRef(startY);
  const focus = useMemo(() => new THREE.Vector3(), []);
  const cheer = useRef(newCheer());
  const stick = useStick(moveInputRef);
  const pressed = useActionPresses(actionRef);
  const chase = useChaseCamera();
  const { camera } = useThree();

  useEffect(() => {
    // Start the camera where it will settle, rather than sweeping in from the preview's view.
    const { x, z } = course.start, y = surface(course, x, z).y;
    const view = course.hill ? [START_VIEW.turn, START_VIEW.distance, START_VIEW.height] : [0, 6.8, 3.4];
    const heading = course.start.heading + view[0];
    camera.position.set(x - Math.sin(heading) * view[1], y + view[2], z - Math.cos(heading) * view[1]);
    camera.lookAt(x, y + 1.6, z);
  }, [camera, course]);

  useSteadyFrame((delta, elapsed, view) => {
    let r = ride.current;
    const press = pressed();
    if (press && r.phase === "done" && r.t > 1.5) { r = ride.current = startRide(course); camHeading.current = r.heading; }
    r.t += delta;
    r.noteTime = Math.max(0, r.noteTime - delta);
    const s = stick();
    const held = actionHeldRef.current;

    if (r.phase === "count") {
      if (r.t >= 3) {
        r.raceStart = r.lapStart = elapsed;
        r.phase = course.start.lane ? "lane" : "race"; r.t = 0;
        if (r.phase === "race") { r.lastU = surface(course, r.x, r.z).u; r.progress = wrapHalf(r.lastU - course.lapAt); }
      }
    } else if (r.phase === "lane") {
      // Down the start hill on a set line, gathering speed on the slope.
      const lane = course.start.lane!, length = lane.getLength();
      r.speed = Math.min(9, r.speed + (r.y > 0.5 ? 7.5 : 1) * delta);
      r.laneS += r.speed * delta;
      const k = Math.min(1, r.laneS / length), p = lane.getPointAt(k), tan = lane.getTangentAt(k);
      r.x = p.x; r.z = p.z; r.heading = Math.atan2(tan.x, tan.z);
      rollOver(course, r, delta);
      if (k >= 1) {
        r.phase = "race"; r.t = 0;
        r.lastU = surface(course, r.x, r.z).u; r.progress = wrapHalf(r.lastU - course.lapAt);
      }
    } else {
      // Racing (or rolling to a stop after the finish): pedal, steer with a helping hand, ride the dirt.
      const here = surface(course, r.x, r.z);
      const finished = r.phase === "done";
      const target = finished ? 0 : here.onDirt ? (held ? SPEED.pedal : SPEED.dirt) : held ? SPEED.grassPedal : SPEED.grass;
      if (r.grounded) {
        const { along } = slopes(course, r.x, r.z, r.heading);
        const gap = target - r.speed;
        r.speed += (gap > 0 ? Math.min(gap, 2.8 * delta) : Math.max(gap, (here.onDirt && !finished ? -1.4 : -3.5) * delta)) - Math.sin(along) * 6 * delta;
        r.speed = THREE.MathUtils.clamp(r.speed, finished ? 0 : 1.6, 12);
      }
      // Steering works in the air too (gentler), so a jump on a bend still lands on the dirt.
      const grip = r.grounded ? 1 : 0.8;
      const turn = -s.x * 2.4 * Math.min(1, r.speed / 2.5);
      // The helping hand: steer for a point on the middle of the dirt a little way ahead, the race's way
      // round. It brings a bike that runs wide (or wanders off) back on; the stick overrides it.
      const ahead = course.curve.getPointAt((here.u + 2.6 / course.length) % 1);
      const assist = wrap(Math.atan2(ahead.x - r.x, ahead.z - r.z) - r.heading) * Math.min(1, 6 * (1 - Math.abs(s.x)) * delta);
      r.heading += (turn * delta + assist) * grip;
      r.roll += (THREE.MathUtils.clamp(-turn * r.speed * 0.05, -0.45, 0.45) - r.roll) * Math.min(1, delta * 6);
      const nx = r.x + Math.sin(r.heading) * r.speed * delta, nz = r.z + Math.cos(r.heading) * r.speed * delta;
      // The start hill is a block to ride round, and the plot has soft edges that turn the bike back in.
      if (inHillBlock(course, nx, nz)) r.speed = Math.max(1.6, r.speed * (1 - 3 * delta));
      else { r.x = nx; r.z = nz; }
      if (Math.abs(r.x) > EDGE.x || Math.abs(r.z) > EDGE.z) r.heading += wrap(Math.atan2(-r.x, -r.z) - r.heading) * Math.min(1, delta * 2.5);
      const ground = rollOver(course, r, delta);

      // Laps: count progress round the loop while near the dirt.
      if (Math.abs(ground.d) < 5) r.progress += wrapHalf(ground.u - r.lastU);
      r.lastU = ground.u;
      if (!finished && r.progress >= r.lap + 1) {
        const lapTime = elapsed - r.lapStart;
        best.current = best.current ? Math.min(best.current, lapTime) : lapTime;
        r.lap += 1; r.lapStart = elapsed;
        if (r.lap >= LAPS) {
          r.phase = "done"; r.t = 0; r.finishedAt = elapsed;
          cheer.current.at = elapsed; cheer.current.origin.set(r.x, r.y + 2.6, r.z);
        } else { r.note = `Lap ${r.lap} done in ${time(lapTime)}!`; r.noteTime = 2; }
      }
    }

    // The bike: lean, pitch with the ground (or the flight), wheels and pedals turning.
    if (r.grounded) {
      const { along, across } = slopes(course, r.x, r.z, r.heading);
      r.pitch += (-along - r.pitch) * Math.min(1, delta * 12);
      if (r.phase !== "race" && r.phase !== "done") r.roll += (across - r.roll) * Math.min(1, delta * 8);
    } else {
      // In the air: nose follows the flight, settling level to land tidily.
      r.pitch += (THREE.MathUtils.clamp(-Math.atan2(r.climb, Math.max(r.speed, 1)) * 0.6, -0.4, 0.4) - r.pitch) * Math.min(1, delta * 5);
    }
    if (bike.current) { bike.current.position.set(r.x, r.y, r.z); bike.current.rotation.y = r.heading; }
    body.current?.rotation.set(r.pitch, 0, r.roll);
    spinRef.current += (r.speed * delta) / WHEEL;
    pedallingRef.current = r.grounded && r.speed > 0.5 && (r.phase === "race" || r.phase === "lane");

    // The start lights: red, amber, then green as the race starts.
    const lit = r.phase === "count" ? (r.t < 1 ? -1 : r.t < 2 ? 0 : 1) : r.phase === "lane" || (r.phase === "race" && elapsed - r.raceStart < 2) ? 2 : -1;
    lampRefs.current.forEach((m, i) => { if (m) m.emissiveIntensity = i === lit ? 3.2 : 0.15; });

    // Chase camera behind the rider, smoothed over the bumps. Waiting at the top of a start hill, it looks
    // back at the rider and the lights instead (behind, the start tower would be in the way).
    camHeading.current += wrap(r.heading - camHeading.current) * Math.min(1, delta * 5);
    camY.current += (r.y - camY.current) * Math.min(1, delta * 4);
    focus.set(r.x, camY.current + 0.4, r.z);
    if (r.phase === "count" && course.hill) chase(view, focus, r.heading + START_VIEW.turn, delta, START_VIEW.distance, START_VIEW.height, 5);
    else chase(view, focus, camHeading.current, delta, 6.8, 3.4, r.phase === "lane" ? 6 : 5);

    // The screen.
    const lapClock = r.phase === "race" ? elapsed - r.lapStart : 0;
    const bestText = best.current ? ` · Best ${time(best.current)}` : "";
    let line: string, action: string | null = "PEDAL", score: string | undefined = `Lap ${Math.min(r.lap + 1, LAPS)}/${LAPS} · ${time(lapClock)}${bestText}`;
    if (r.phase === "count") { line = r.t < 1 ? "Get ready at the start..." : r.t < 2 ? "Red..." : "Amber..."; action = null; }
    else if (r.phase === "lane") line = "GO! Down the start hill!";
    else if (r.phase === "done") {
      line = `Finished! ${LAPS} laps in ${time(r.finishedAt - r.raceStart)}. Best lap ${time(best.current)}. RIDE AGAIN, or EXIT.`;
      action = r.t > 1.5 ? "RIDE AGAIN" : null; score = `Finished${bestText}`;
    } else if (elapsed - r.raceStart < 1.5) line = "GO!";
    else if (!surface(course, r.x, r.z).onDirt) line = "On the grass: steer back onto the dirt, it's faster!";
    else line = `Lap ${r.lap + 1} of ${LAPS}. Steer with the stick; hold PEDAL to go faster and jump higher.`;
    if (r.noteTime > 0 && r.phase === "race") line = r.note;
    hudRef.current = { line, action, score };
  });

  return (
    <group>
      <TrackExtras course={course} lampRefs={lampRefs} />
      <group ref={bike}>
        <group ref={body}><RiderBike colour={BIKE_COLOURS[level]} spinRef={spinRef} pedallingRef={pedallingRef} /></group>
      </group>
      <Confetti burstRef={cheer} />
    </group>
  );
}

export const BMX_TRACK_PLACE: PlayPlace = {
  key: "bmx_track",
  name: "BMX Track",
  levels: ["Dirt Jumps", "Pump Track", "BMX Track", "Floodlit BMX Arena"],
  plot: [40, 32],
  play: "Ride the track on a BMX and hit the jumps.",
  Model: BmxTrackModel,
  Play,
};
