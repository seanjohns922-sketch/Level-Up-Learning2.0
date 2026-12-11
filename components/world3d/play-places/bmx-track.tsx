"use client";
// BMX Track (play places mockup): ride a big BMX park. The lights count down red, amber, green (on levels
// 3 and 4 from the top of a tall start hill); the bike pedals itself, the stick steers (a helping hand keeps
// it on the dirt, and chooses the line at a fork), and holding PEDAL goes faster. Big jumps give real air,
// and a tap of PEDAL in the air spins the bike for a trick. Grass is slow but never a fail. A few laps,
// then a cheer. The ride itself is in bmx-track-ride; this draws it and follows it with the camera.
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Confetti, newCheer } from "./airport-cheer";
import { RiderBike } from "./bmx-track-bike";
import { bmxParkSize, buildCourse, surface, wrapHalf, type Course } from "./bmx-track-course";
import { BmxTrackModel } from "./bmx-track-model";
import { AIR, advance, slopes, startRide, time, type Ride } from "./bmx-track-ride";
import { StartGate, StartLamps } from "./bmx-track-scenery";
import { useActionPresses, useChaseCamera, useStick, useSteadyFrame, type PlayLevel, type PlayPlace, type PlayProps } from "./play-kit";

const WHEEL = 0.44;
/** Laps a race lasts: more on the small tracks, fewer on the big ones. */
const LAPS: Record<PlayLevel, number> = { 1: 3, 2: 2, 3: 2, 4: 2 };
/** On a start hill: watch the lights from high and to the side, so the rider never rolls into the camera. */
const START_VIEW = { turn: -Math.PI * 0.62, distance: 10, height: 5 } as const;
/** The chase camera: how far behind and above, and how much further it pulls back for each metre of air. */
const CHASE = { distance: 6.8, height: 3.4, backPerMetre: 1.3, upPerMetre: 0.7, maxAir: 4 } as const;
const BIKE_COLOURS: Record<PlayLevel, string> = { 1: "#ff5e57", 2: "#4c8dff", 3: "#9a63ff", 4: "#22c3b3" };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** The line on the screen while racing: notes first, then help for what is just ahead. */
function raceLine(course: Course, r: Ride, laps: number) {
  if (r.noteTime > 0) return r.note;
  if (!r.onDirt) return "On the grass: steer back onto the dirt, it's faster!";
  const fork = course.forks.find((f) => f.path === r.path);
  if (fork) return "The chicken line: nice and easy. The pro line is for big air!";
  const ahead = course.forks.find((f) => r.path === 0 && wrapHalf(f.startU - r.lastU) > 0 && wrapHalf(f.startU - r.lastU) * course.paths[0].length < 22);
  if (ahead) return `Fork ahead! Stay on for the PRO LINE and big air, or steer ${ahead.side} for the chicken line.`;
  if (!r.grounded && r.airTime > 0.25 && !r.spinning && !r.tricks) return "In the air: tap PEDAL to spin!";
  return `Lap ${r.lap + 1} of ${laps}. Hold PEDAL to go faster; tap it in the air for a spin trick.`;
}

function Play({ level, moveInputRef, actionRef, actionHeldRef, hudRef }: PlayProps) {
  const course = useMemo(() => buildCourse(level), [level]);
  const laps = LAPS[level];
  const ride = useRef<Ride>(startRide(course));
  const bike = useRef<THREE.Group>(null), spinner = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null);
  const spinRef = useRef(0), pedallingRef = useRef(false), pitchRef = useRef(0), gateRef = useRef(0), lastHeading = useRef(course.start.heading);
  const lampRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const [startY] = useState(() => surface(course, course.start.x, course.start.z).y);
  const view = useRef({ heading: course.start.heading, y: startY, air: 0 });
  const focus = useMemo(() => new THREE.Vector3(), []);
  const cheer = useRef(newCheer());
  const stick = useStick(moveInputRef);
  const pressed = useActionPresses(actionRef);
  const chase = useChaseCamera();
  const { camera } = useThree();

  useEffect(() => {
    // Start the camera where it will settle, rather than sweeping in from the preview's view.
    const { x, z, heading } = course.start, y = surface(course, x, z).y;
    const [turn, distance, height] = course.hill ? [START_VIEW.turn, START_VIEW.distance, START_VIEW.height] : [0, CHASE.distance, CHASE.height];
    camera.position.set(x - Math.sin(heading + turn) * distance, y + height, z - Math.cos(heading + turn) * distance);
    camera.lookAt(x, y + 1.6, z);
  }, [camera, course]);

  useSteadyFrame((delta, elapsed, cam) => {
    let r = ride.current;
    const press = pressed();
    if (press && r.phase === "done" && r.t > 1.5) {
      r = ride.current = startRide(course);
      view.current.heading = lastHeading.current = r.heading;
    }
    const held = actionHeldRef.current;
    const event = advance(course, r, { stickX: stick().x, held, press: press && r.phase !== "done" }, delta, elapsed, laps);
    if (event === "finish") { cheer.current.at = elapsed; cheer.current.origin.set(r.x, r.y + 2.6, r.z); }

    // The bike: pitch with the ground (or the flight), lean into turns, spin for a trick, wheels turning.
    let pitch = pitchRef.current, roll = body.current?.rotation.z ?? 0;
    if (r.grounded) {
      const { along, across } = slopes(course, r);
      pitch += (-along - pitch) * Math.min(1, delta * 12);
      if (r.phase === "lane" || r.phase === "count") roll += (across - roll) * Math.min(1, delta * 8);
    } else {
      // In the air the nose follows the flight, levelling out to land tidily.
      pitch += (THREE.MathUtils.clamp(-Math.atan2(r.climb, Math.max(r.speed, 1)) * 0.6, -0.4, 0.4) - pitch) * Math.min(1, delta * 5);
    }
    if (r.phase === "race" || r.phase === "done") {
      // Lean into the turn: the faster the turn and the bike, the further.
      const turning = wrap(r.heading - lastHeading.current) / Math.max(delta, 1e-3);
      roll += (THREE.MathUtils.clamp(-turning * r.speed * 0.03, -0.45, 0.45) - roll) * Math.min(1, delta * 6);
    }
    lastHeading.current = r.heading;
    pitchRef.current = pitch;
    if (bike.current) { bike.current.position.set(r.x, r.y, r.z); bike.current.rotation.y = r.heading; }
    spinner.current?.rotation.set(0, r.spin, 0);
    body.current?.rotation.set(pitch, 0, roll);
    spinRef.current += (r.speed * delta) / WHEEL;
    pedallingRef.current = r.grounded && r.speed > 0.5 && (r.phase === "race" || r.phase === "lane");

    // The start lights: red, amber, then green as the race starts.
    const lit = r.phase === "count" ? (r.t < 1 ? -1 : r.t < 2 ? 0 : 1) : r.phase === "lane" || (r.phase === "race" && elapsed - r.raceStart < 2) ? 2 : -1;
    lampRefs.current.forEach((m, i) => { if (m) m.emissiveIntensity = i === lit ? 3.2 : 0.15; });
    // The start gate drops on green.
    gateRef.current = r.phase === "count" ? 0 : Math.min(1, gateRef.current + delta * 5);

    // Chase camera behind the rider, smoothed over the bumps, pulling back and up with the height of a jump
    // so the air shows. Waiting on a start hill, it watches the rider and the lights from the side.
    const v = view.current;
    v.heading += wrap(r.heading - v.heading) * Math.min(1, delta * 5);
    v.y += (r.y - v.y) * Math.min(1, delta * 4);
    const air = r.grounded ? 0 : Math.min(CHASE.maxAir, Math.max(0, r.y - r.groundY));
    v.air += (air - v.air) * Math.min(1, delta * (air > v.air ? 3 : 1.5));
    focus.set(r.x, v.y + 0.4, r.z);
    // From the side view at the lights, the camera swings round behind as the rider drops down the start
    // hill (it never passes through the tower), then chases.
    const drop = course.hill && (r.phase === "count" || r.phase === "lane") ? 1 - THREE.MathUtils.smoothstep(r.laneS - course.start.laneS, 0, 1 + course.hill.run * 0.9) : 0;
    chase(cam, focus, v.heading + START_VIEW.turn * drop, delta,
      THREE.MathUtils.lerp(CHASE.distance + v.air * CHASE.backPerMetre, START_VIEW.distance, drop),
      THREE.MathUtils.lerp(CHASE.height + v.air * CHASE.upPerMetre, START_VIEW.height, drop), r.phase === "lane" ? 6 : 5);

    // The screen.
    const lapClock = r.phase === "race" ? elapsed - r.lapStart : 0;
    const bestText = r.best ? ` · Best ${time(r.best)}` : "";
    let line: string, action: string | null = "PEDAL", score: string | undefined = `Lap ${Math.min(r.lap + 1, laps)}/${laps} · ${time(lapClock)}${bestText}`;
    if (r.phase === "count") { line = r.t < 1 ? "Get ready at the start..." : r.t < 2 ? "Red..." : "Amber..."; action = null; }
    else if (r.phase === "lane") line = course.hill ? "GO! Down the start hill!" : "GO!";
    else if (r.phase === "done") {
      const tricks = r.tricks ? ` ${r.tricks} trick${r.tricks > 1 ? "s" : ""}!` : "";
      const air = r.bestAir > AIR.big ? ` Biggest air ${time(r.bestAir)}.` : "";
      line = `Finished! ${laps} laps in ${time(r.finishedAt - r.raceStart)}. Best lap ${time(r.best)}.${air}${tricks} RIDE AGAIN, or EXIT.`;
      action = r.t > 1.5 ? "RIDE AGAIN" : null; score = `Finished${bestText}`;
    } else if (elapsed - r.raceStart < 1.5 && !course.hill) line = "GO!";
    else line = raceLine(course, r, laps);
    hudRef.current = { line, action, score };
  });

  return (
    <group>
      <StartLamps course={course} lampRefs={lampRefs} />
      {course.hill ? <StartGate course={course} openRef={gateRef} /> : null}
      <group ref={bike}>
        <group ref={spinner}>
          <group ref={body}><RiderBike colour={BIKE_COLOURS[level]} spinRef={spinRef} pedallingRef={pedallingRef} pitchRef={pitchRef} /></group>
        </group>
      </group>
      <Confetti burstRef={cheer} />
    </group>
  );
}

export const BMX_TRACK_PLACE: PlayPlace = {
  key: "bmx_track",
  name: "BMX Track",
  levels: ["Dirt Jumps", "Pump Track", "BMX Track", "Floodlit BMX Arena"],
  // The biggest level's ground (90 x 70 m); smaller levels sit in the middle of it.
  plot: [90, 70],
  area: (level) => ({ centre: [0, 0], size: bmxParkSize(level) }),
  play: "Ride a big BMX park: hit the jumps, carve the berms, and tap PEDAL in the air for tricks.",
  Model: BmxTrackModel,
  Play,
};
