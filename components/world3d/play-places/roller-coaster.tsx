"use client";
// Roller Coaster (play places mockup): walk up to the station, hop in the front car and press GO.
// The chain lift clacks the train up the first hill, then gravity takes over: fast on the drops,
// slower on the climbs (and upside down through the loop at Level 4). Hold the big button for hands
// up. The train brakes back into the station; ride again or exit. While riding, drag to look round and
// tap to change view: behind the train (to start), the front seat, or the sky camera.
import { useThree } from "@react-three/fiber";
import { memo, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ExplorerArmLift } from "@/lib/world3d/explorer-arms";
import { useActionPresses, useSteadyFrame, useStick, type PlayPlace, type PlayProps } from "./play-kit";
import { COASTER_STYLE, RollerCoasterModel, TrainCars, coasterLayout, placeCar, platformTop } from "./roller-coaster-model";
import { RideExplorer, faceAlong, newFrame, walkPath } from "./roller-coaster-ride-kit";
import { useRideLook, type RideLook } from "./ride-look";
import { STATION, STATION_WIDTH, coast, coasterSize, liftSpeed } from "./roller-coaster-tracks";

type Phase = "walk" | "board" | "ready" | "ride" | "done";
const ARMS_UP = 2.7;
/** The ride's camera views, in the order a tap steps through them. */
const VIEWS = ["Behind the train", "Front seat", "Sky camera"] as const;
/** Seconds a new view eases in over (rather than jumping), and how long its name shows. */
const VIEW_EASE = 0.7, VIEW_NAME = 1.8;

/** A short wooden "clack" for the chain lift, made on the spot (no sound files). */
function useClack() {
  const audio = useRef<{ context: AudioContext; noise: AudioBuffer } | null>(null);
  useEffect(() => () => { void audio.current?.context.close(); audio.current = null; }, []);
  return () => {
    if (typeof window === "undefined" || !("AudioContext" in window)) return;
    if (!audio.current) {
      const context = new AudioContext();
      const noise = context.createBuffer(1, Math.round(context.sampleRate * 0.04), context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
      audio.current = { context, noise };
    }
    const { context, noise } = audio.current;
    if (context.state === "suspended") void context.resume();
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = noise;
    filter.type = "bandpass"; filter.frequency.value = 1400; filter.Q.value = 3;
    gain.gain.value = 0.35;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
  };
}

function PlayScene({ level, night, moveInputRef, actionRef, actionHeldRef, hudRef }: PlayProps) {
  const layout = useMemo(() => coasterLayout(level), [level]);
  const { frames, stopS, liftS } = layout;
  const style = COASTER_STYLE[level];
  const length = frames.length;
  const cars = useRef<(THREE.Group | null)[]>([]);
  const explorer = useRef<THREE.Group>(null);
  const moving = useRef(true);
  const seated = useRef(false);
  const arms = useRef<ExplorerArmLift>({ left: 0, right: 0 });
  const pressed = useActionPresses(actionRef);
  const stick = useStick(moveInputRef);
  const rideLook = useRideLook(VIEWS.length);
  const clack = useClack();
  const f = useMemo(() => newFrame(), []), ahead = useMemo(() => newFrame(), []), back = useMemo(() => newFrame(), []);

  // Where to walk: from the front of the station, up its steps, along the platform to the front car.
  const plan = useMemo(() => {
    const [sx, , sz] = STATION[level], w = STATION_WIDTH[level], top = platformTop(level);
    const steps = sx + w / 2 - 1.6;
    const car = frames.at(stopS, newFrame()).p;
    return {
      start: new THREE.Vector3(steps + 0.6, 0.08, sz + 6.5),
      path: [new THREE.Vector3(steps, 0.08, sz + 2.6), new THREE.Vector3(steps, top, sz + 1.0), new THREE.Vector3(car.x + 0.4, top, sz + 1.1)],
    };
  }, [level, frames, stopS]);

  const state = useRef({ phase: "walk" as Phase, time: 0, walk: { leg: 0, at: plan.start.clone() }, heading: Math.PI, s: 0, v: 0, top: 0, clackAt: 0, hop: new THREE.Vector3(), fov: 50, view: 0, viewAt: -10 });
  const scratch = useMemo(() => ({ look: new THREE.Vector3(), aim: new THREE.Vector3(), goal: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), seat: new THREE.Vector3(), before: new THREE.Vector3(), side: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion() }), []);

  // While riding, this scene draws the train (the model puts its own away while playing); the view widens for speed.
  const lens = useThree((three) => three.camera) as THREE.PerspectiveCamera;
  useEffect(() => {
    const view = lens, st = state.current, fov = view.fov;
    st.fov = fov;
    return () => { view.fov = fov; view.updateProjectionMatrix(); };
  }, [lens]);

  /** The explorer's feet in the front car `s` metres along the ride (legs tucked out of sight); leaves `f` at that spot. */
  const seatAt = (s: number) => {
    frames.at(stopS + s, f);
    const k = style.carScale;
    return scratch.seat.copy(f.p).addScaledVector(f.up, 1.23 * k - 0.95).addScaledVector(f.t, 0.25 * k);
  };

  /** How far (0..1) a point is under the station roof, fading out over a couple of metres past its edges. */
  const underRoof = (p: THREE.Vector3) => {
    const [sx, , sz] = STATION[level], w = STATION_WIDTH[level];
    const out = Math.max(Math.abs(p.x - sx) - w / 2 - 0.3, Math.abs(p.z - sz) - 1.9, 0);
    return 1 - Math.min(1, out / 2.5);
  };

  /** Keeps a camera spot out of the station roof. */
  const clearOfRoof = (p: THREE.Vector3) => p.setY(THREE.MathUtils.lerp(p.y, Math.min(p.y, layout.roofCap), underRoof(p)));

  /** Turns a view by the learner's look: the head turns (front seat) or the camera swings round its target. */
  const applyLook = (l: RideLook, pos: THREE.Vector3, look: THREE.Vector3, up: THREE.Vector3, swing: boolean) => {
    if (!l.yaw && !l.pitch) return;
    const { side } = scratch;
    if (swing) {
      // Round the target: yaw about straight up, pitch over the top (never under the ground).
      const offset = scratch.before.copy(pos).sub(look);
      offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, l.yaw);
      side.crossVectors(offset, THREE.Object3D.DEFAULT_UP).normalize();
      offset.applyAxisAngle(side, -l.pitch * 0.8);
      pos.copy(look).add(offset);
      pos.y = Math.max(pos.y, 1.2);
    } else {
      const dir = scratch.before.copy(look).sub(pos);
      dir.applyAxisAngle(up, l.yaw);
      side.crossVectors(dir, up).normalize();
      dir.applyAxisAngle(side, l.pitch);
      look.copy(pos).add(dir);
    }
  };

  /**
   * The ride camera, in the chosen view:
   * - behind the train: high over the back car, looking past the train at the track ahead;
   * - front seat: just above and behind the explorer's head, along the track ahead;
   * - sky camera: well out from the park's middle, looking back in at the train.
   */
  const rideCamera = (camera: THREE.Camera, s: number, delta: number, blend: number, l: RideLook, since: number) => {
    const { goal, look, up, m, q } = scratch;
    frames.at(stopS + s, f);
    const view = l.view;
    if (view === 1) {
      // High, a little back and just off to the right, so the explorer's head sits low and to the left of
      // the picture and the track ahead is clear (under the station roof, where it can't go so high, too).
      goal.copy(f.p).addScaledVector(f.up, 1.23 * style.carScale + 2.6).addScaledVector(f.t, -2).addScaledVector(f.right, 0.7);
      // Not too far ahead, or the explorer slips out of view on the tighter turns.
      frames.at(stopS + s + (level === 1 ? 4.5 : 7), ahead);
      look.copy(ahead.p).addScaledVector(ahead.up, 3).addScaledVector(ahead.right, 0.7);
      up.lerp(f.up, 1 - Math.exp(-6 * delta)).normalize();
    } else if (view === 0) {
      // Above the track behind the last car, rolling with the track (so the loop still feels like a loop).
      // The lift-off is half the track's up and half straight up, so on a steep climb the camera rises over
      // the train instead of dropping back below it and staring at the sky.
      const behind = (style.cars.length - 1) * style.gap + (level === 1 ? 3.5 : 5.5);
      frames.at(stopS + s - behind, back);
      const lift = scratch.side.copy(back.up).add(THREE.Object3D.DEFAULT_UP).normalize();
      goal.copy(back.p).addScaledVector(lift, level === 1 ? 3.2 : 5);
      frames.at(stopS + s + (level === 1 ? 4 : 8), ahead);
      look.copy(f.p).lerp(ahead.p, 0.6).addScaledVector(f.up, 1.4);
      up.lerp(back.up, 1 - Math.exp(-4 * delta)).normalize();
    } else {
      // Out from the park's middle beyond the train, up high, looking back in at the middle of the train.
      frames.at(stopS + s - ((style.cars.length - 1) * style.gap) / 2, back);
      look.copy(back.p);
      const out = scratch.side.set(back.p.x, 0, back.p.z);
      if (out.lengthSq() < 1) out.set(0, 0, 1);
      out.normalize();
      const far = level === 1 ? 12 : 22;
      goal.copy(back.p).addScaledVector(out, far).setY(Math.max(back.p.y, 0) + far * 0.55);
      up.lerp(THREE.Object3D.DEFAULT_UP, 1 - Math.exp(-4 * delta)).normalize();
    }
    applyLook(l, goal, look, up, view !== 1);
    clearOfRoof(goal);
    // Settled in the front seat or behind the train, the camera rides with the track (it is smooth); easing
    // in to a new view (or from the station) it glides. The sky camera always glides, like a drone would.
    const glide = Math.min(blend, since / VIEW_EASE);
    if (view !== 2 && glide >= 1) camera.position.copy(goal);
    else camera.position.lerp(goal, Math.max(view === 2 ? 0 : glide * glide, 1 - Math.exp(-(view === 2 ? 2.5 : 5) * delta)));
    m.lookAt(camera.position, look, up);
    q.setFromRotationMatrix(m);
    camera.quaternion.slerp(q, 1 - Math.exp(-10 * delta));
  };

  /** Waiting in the station: watch the explorer in the front car from out the front of the platform. */
  const stationCamera = (camera: THREE.Camera, delta: number) => {
    const { goal, look } = scratch;
    frames.at(stopS, f);
    goal.copy(f.p).add(look.set(3.2, 1.3, 5.2));
    camera.position.lerp(goal, 1 - Math.exp(-3 * delta));
    scratch.aim.lerp(look.copy(f.p).setY(f.p.y + 1.6), 1 - Math.exp(-4 * delta));
    camera.lookAt(scratch.aim);
    scratch.up.set(0, 1, 0);
  };

  /** Walking in: watch from out the front of the station so its roof never gets in the way. */
  const walkCamera = (camera: THREE.Camera, at: THREE.Vector3, delta: number) => {
    const { goal, look } = scratch;
    if (scratch.aim.lengthSq() === 0) scratch.aim.copy(at);
    goal.set(at.x + 2.2, at.y + 2.4, STATION[level][2] + 7.5);
    camera.position.lerp(goal, 1 - Math.exp(-3 * delta));
    scratch.aim.lerp(look.copy(at).setY(at.y + 1.2), 1 - Math.exp(-5 * delta));
    camera.lookAt(scratch.aim);
  };

  useSteadyFrame((delta, _elapsed, camera) => {
    const st = state.current;
    const body = explorer.current;
    st.time += delta;
    const press = pressed();
    const l = rideLook(delta, st.phase === "ride", stick());
    if (l.view !== st.view) { st.view = l.view; st.viewAt = st.time; }
    const handsUp = st.phase === "ride" && actionHeldRef.current;
    arms.current.left = arms.current.right = handsUp ? ARMS_UP : 0;
    const view = camera as THREE.PerspectiveCamera, fov = st.phase === "ride" ? 64 : st.fov;
    if (view.isPerspectiveCamera && Math.abs(view.fov - fov) > 0.05) { view.fov += (fov - view.fov) * (1 - Math.exp(-2 * delta)); view.updateProjectionMatrix(); }

    if (st.phase === "walk") {
      scratch.before.copy(st.walk.at);
      const arrived = walkPath(plan.path, st.walk, 2.6, delta);
      const dx = st.walk.at.x - scratch.before.x, dz = st.walk.at.z - scratch.before.z;
      if (Math.hypot(dx, dz) > 1e-4) st.heading = Math.atan2(dx, dz);
      if (body) { body.position.copy(st.walk.at); body.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, st.heading); }
      walkCamera(camera, st.walk.at, delta);
      hudRef.current = { line: "Off to the station: the front car is yours!", action: null };
      if (arrived) { st.phase = "board"; st.time = 0; st.hop.copy(st.walk.at); moving.current = false; }
    } else if (st.phase === "board") {
      // A little hop up and over into the front seat.
      const t = Math.min(1, st.time / 0.7);
      const seat = seatAt(0);
      if (body) {
        body.position.lerpVectors(st.hop, seat, t);
        body.position.y += Math.sin(t * Math.PI) * 0.8;
        if (t > 0.5) faceAlong(body, f.t, f.up);
      }
      seated.current = t > 0.6;
      stationCamera(camera, delta);
      hudRef.current = { line: "Hop in!", action: null };
      if (t >= 1) { st.phase = "ready"; st.time = 0; }
    } else if (st.phase === "ready" || st.phase === "done") {
      if (body) { body.position.copy(seatAt(st.s)); faceAlong(body, f.t, f.up); }
      stationCamera(camera, delta);
      const top = `${Math.round(st.top * 3.6)} km/h`;
      hudRef.current = st.phase === "ready"
        ? { line: "Lap bar down. Press GO to ride!", action: "GO" }
        : { line: `What a ride! Top speed ${top}. RIDE AGAIN, or EXIT to finish.`, action: "RIDE AGAIN", score: top };
      if (press) { st.phase = "ride"; st.s = 0; st.v = 0; st.top = 0; st.clackAt = 0; st.time = 0; }
    } else {
      // A few small steps a frame keep the speed honest on fast drops.
      const steps = 4, dt = delta / steps;
      for (let i = 0; i < steps; i++) {
        const left = length - st.s;
        if (st.s < liftS) {
          // The chain lift: a steady pull to the top of the first hill, clacking about five times a second.
          const lift = liftSpeed(level, liftS);
          st.v += (lift - st.v) * Math.min(1, dt * 1.5);
          if (st.s >= st.clackAt) { clack(); st.clackAt = st.s + lift * 0.2; }
        } else {
          // Gravity along the track, rolling and air drag, booster tyres and the brakes into the station.
          frames.at(stopS + st.s, f);
          st.v = coast(level, st.v, f.t.y, left, dt);
        }
        st.s = Math.min(length, st.s + st.v * dt);
      }
      st.top = Math.max(st.top, st.v);
      if (body) { body.position.copy(seatAt(st.s)); faceAlong(body, f.t, f.up); }
      rideCamera(camera, st.s, delta, Math.min(1, st.time / 1.5) ** 2, l, st.time - st.viewAt);
      const line = st.time - st.viewAt < VIEW_NAME ? `${VIEWS[l.view]} view. Tap again to change.`
        : st.s < liftS ? "Click, clack, click... up the chain lift! Drag to look round, tap to change view."
          : length - st.s < 12 ? "Brakes on: back into the station."
            : handsUp ? "Hands up! Wheeee!" : "Hold the button for hands up!";
      hudRef.current = { line, action: "HANDS UP", score: `${Math.round(st.v * 3.6)} km/h` };
      if (length - st.s < 0.02) { st.s = 0; st.v = 0; st.phase = "done"; }
    }

    // The train: the front car is wherever the ride is, the rest follow behind.
    const lead = stopS + st.s;
    cars.current.forEach((car, i) => { if (car) placeCar(car, frames, lead - i * style.gap, ahead); });
  });

  return (
    <group>
      <TrainCars level={level} night={night} cars={cars} />
      <RideExplorer groupRef={explorer} movingRef={moving} seatedRef={seated} armsRef={arms} />
    </group>
  );
}

export const ROLLER_COASTER_PLACE: PlayPlace = {
  key: "roller_coaster",
  name: "Roller Coaster",
  levels: ["Kiddie Coaster", "Timber Hills", "Steel Coaster", "Neon Loop Coaster"],
  plot: coasterSize(4),
  // Each level is centred on the plot and uses more of it as it grows.
  area: (level) => ({ centre: [0, 0], size: coasterSize(level) }),
  play: "Hop in the front car, press GO and ride a lap of the track.",
  Model: RollerCoasterModel,
  // Memoised: the page re-renders a few times a second to show the hud, and nothing here needs to.
  Play: memo(PlayScene),
};

