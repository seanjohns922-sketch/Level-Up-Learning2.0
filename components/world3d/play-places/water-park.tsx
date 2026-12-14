"use client";
// Water Park: run to the slide tower and up its stairs, pick a slide at the top
// (left and right, when there is more than one) and press SLIDE. The explorer lies back and slides the
// very curve of the slide: faster on the drops, riding up the wall in the turns (lean with left and
// right), spray flying, then a big splash into the pool, a swim to the ladder, and out. Slide again or exit.
import { memo, useMemo, useRef } from "react";
import * as THREE from "three";
import { useActionPresses, useChaseCamera, useSteadyFrame, useStick, type PlayPlace, type PlayProps } from "./play-kit";
import { RideExplorer, WaterDrops, easeAngle, faceAlong, newFrame, walkPath, type DropsHandle } from "./roller-coaster-ride-kit";
import { LiftCar, WaterParkModel, buildSlides, poolWater, stairPlan } from "./water-park-model";
import { PARK_PLANS, liftPlan } from "./water-park-plans";

type Phase = "walk" | "climb" | "liftIn" | "liftUp" | "liftOut" | "choose" | "sit" | "slide" | "fly" | "splash" | "swim" | "out" | "done";
const G = 9.8;
/** Top speed on a slide (m/s, about 68 km/h on the Mega Drop) and the water's drag on the rider. */
const TOP_SPEED = 19, DRAG = 0.012;
/** The lift runs at about 5 m/s, but takes at least 2.5 s so the ride up is something to watch. */
const liftSeconds = (h: number) => THREE.MathUtils.clamp(h / 5, 2.5, 4.5);
/** Walks and swims take about this long however big the park, so the big levels never drag. */
const pace = (metres: number, seconds: number, min: number, max: number) => THREE.MathUtils.clamp(metres / seconds, min, max);
const pathLength = (path: readonly THREE.Vector3[], from: THREE.Vector3) => path.reduce((sum, p, i) => sum + p.distanceTo(i ? path[i - 1] : from), 0);
/** How far the explorer lies back on a slide (radians), and how high the hips sit above its floor. */
const LIE_BACK = 1.25, HIPS = 0.9, HIPS_LYING = 0.32;
/** Feet below the water while swimming, so just the head and shoulders show. */
const SWIM_DEPTH = 1.3;
const v3 = (p: readonly number[]) => new THREE.Vector3(p[0], p[1], p[2]);

function PlayScene({ level, moveInputRef, actionRef, hudRef }: PlayProps) {
  const plan = PARK_PLANS[level];
  const slides = useMemo(() => buildSlides(plan), [plan]);
  const stairs = useMemo(() => (plan.tower.lift ? null : stairPlan(plan.tower)), [plan]);
  const lift = useMemo(() => (plan.tower.lift ? liftPlan(plan.tower) : null), [plan]);
  /** Where the climb starts: the foot of the stairs, or in front of the lift door. */
  const foot = useMemo(() => stairs?.foot.clone() ?? v3(lift?.foot ?? plan.walkIn[0]), [lift, stairs, plan]);
  const water = poolWater(plan.pool);
  const { tower, pool } = plan;

  const rider = useRef<THREE.Group>(null), lean = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null);
  const arrow = useRef<THREE.Group>(null), ring = useRef<THREE.Mesh>(null), car = useRef<THREE.Group>(null);
  const moving = useRef(true), sprinting = useRef(true);
  const drops = useRef<DropsHandle | null>(null);
  const stick = useStick(moveInputRef);
  const pressed = useActionPresses(actionRef);
  const chase = useChaseCamera();
  const f = useMemo(() => newFrame(), []);

  /** Where to stand at the top of each slide (just back from its start), facing down it. */
  const tops = useMemo(() => slides.map((slide) => {
    const start = slide.frames.at(0, newFrame());
    const ahead = new THREE.Vector3(start.t.x, 0, start.t.z).normalize();
    return { stand: start.p.clone().addScaledVector(ahead, -0.75).setY(tower.h + 0.08), mark: start.p.clone().addScaledVector(ahead, 0.5).setY(tower.h + 1.6), heading: Math.atan2(ahead.x, ahead.z) };
  }), [slides, tower.h]);
  const paths = useMemo(() => ({
    first: [...plan.walkIn.slice(1).map(v3), foot.clone()],
    back: [...plan.walkBack.map(v3), foot.clone()],
    climbSpeed: stairs ? THREE.MathUtils.clamp(stairs.climb.reduce((sum, p, i, all) => sum + (i ? p.distanceTo(all[i - 1]) : 0), 0) / 4.2, 2.5, 6.5) : 0,
  }), [plan, stairs, foot]);

  const state = useRef({
    phase: "walk" as Phase, time: 0, path: paths.first, walk: { leg: 0, at: v3(plan.walkIn[0]) }, heading: Math.PI,
    pick: Math.floor((slides.length - 1) / 2), stickX: 0, s: 0, v: 0, top: 0, side: 0, pose: 0,
    vel: new THREE.Vector3(), splashAt: -10, swoop: 0, framed: false, walkSpeed: 5.5, swimSpeed: 1.9, carY: 0,
  });
  const tmp = useMemo(() => ({ before: new THREE.Vector3(), goal: new THREE.Vector3(), look: new THREE.Vector3(), aim: new THREE.Vector3(), dir: new THREE.Vector3(), lift: new THREE.Vector3(), out: new THREE.Vector3() }), []);

  /** Turns the rider to face `heading`, upright. */
  const standAt = (at: THREE.Vector3, heading: number) => {
    const g = rider.current;
    if (!g) return;
    g.position.copy(at);
    g.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, heading);
  };
  /** Lays the rider in the channel `s` metres down slide `i`, `side` radians up the wall (right +). */
  const onSlide = (i: number, s: number, side: number) => {
    const slide = slides[i], g = rider.current;
    slide.frames.at(s, f);
    tmp.dir.copy(f.up).multiplyScalar(-Math.cos(side)).addScaledVector(f.right, Math.sin(side));
    if (g) { g.position.copy(f.p).addScaledVector(tmp.dir, slide.r - 0.04); faceAlong(g, f.t, tmp.lift.copy(tmp.dir).negate()); }
    return f;
  };
  /** Moves along a path of waypoints, turning to face the way it goes. */
  const follow = (path: THREE.Vector3[], speed: number, delta: number) => {
    const st = state.current;
    tmp.before.copy(st.walk.at);
    const done = walkPath(path, st.walk, speed, delta);
    const dx = st.walk.at.x - tmp.before.x, dz = st.walk.at.z - tmp.before.z;
    if (Math.hypot(dx, dz) > 1e-4) st.heading = easeAngle(st.heading, Math.atan2(dx, dz), 1 - Math.exp(-12 * delta));
    standAt(st.walk.at, st.heading);
    return done;
  };
  const go = (phase: Phase) => { state.current.phase = phase; state.current.time = 0; };

  const easeCamera = (camera: THREE.Camera, goal: THREE.Vector3, look: THREE.Vector3, delta: number, rate = 3) => {
    camera.position.lerp(goal, 1 - Math.exp(-rate * delta));
    tmp.aim.lerp(look, 1 - Math.exp(-rate * 1.4 * delta));
    camera.lookAt(tmp.aim);
  };

  /**
   * Close behind and above the rider, following the slide's own curve so it never cuts through a wall.
   * For the first few metres (under the tower's roof) it watches from out the front, then swoops in.
   */
  const slideCamera = (camera: THREE.Camera, i: number, s: number, delta: number) => {
    const st = state.current;
    if (s < 3.2) {
      st.swoop = 0;
      if (rider.current) easeCamera(camera, tmp.goal.set(tower.x, tower.h + 1.5, tower.z + tower.w / 2 + 7), tmp.look.copy(rider.current.position), delta, 5);
      return;
    }
    st.swoop = Math.min(1, st.swoop + delta * 1.6);
    // High enough to look down over the rider's head at the slide ahead (lower, the view is all hair).
    const { frames } = slides[i], back = s - 3, fore = s + 5.5;
    frames.at(back, f);
    tmp.goal.copy(f.p).add(tmp.out.set(0, 3, 0));
    frames.at(Math.min(frames.length, fore), f);
    tmp.look.copy(f.p).addScaledVector(f.t, Math.max(0, fore - frames.length));
    // Look between the rider and the slide ahead (nearer the slide), so the rider stays in view through
    // tight turns but sits low in the picture with the way ahead open above.
    if (rider.current) tmp.look.lerp(rider.current.position, 0.25);
    tmp.look.setY(tmp.look.y + 0.6);
    camera.position.lerp(tmp.goal, 1 - Math.exp(-(3 + 11 * st.swoop) * delta));
    tmp.aim.lerp(tmp.look, 1 - Math.exp(-(4 + 6 * st.swoop) * delta));
    camera.lookAt(tmp.aim);
  };

  useSteadyFrame((delta, elapsed, camera) => {
    const st = state.current;
    st.time += delta;
    const press = pressed();
    const { x: stickX } = stick();
    if (tmp.aim.lengthSq() === 0) tmp.aim.copy(st.walk.at);
    let pose = 0;
    moving.current = false;
    sprinting.current = false;

    if (st.phase === "walk") {
      moving.current = sprinting.current = true;
      if (st.time === delta) st.walkSpeed = pace(pathLength(st.path, st.walk.at), 6, 5.5, 9);
      const there = follow(st.path, st.walkSpeed, delta);
      // The first frame puts the camera straight behind the explorer, not sweeping in from where it was.
      chase(camera, st.walk.at, st.heading, delta, 6.5, 3.4, 3, !st.framed);
      st.framed = true;
      hudRef.current = { line: "Off to the slide tower!", action: null };
      if (there) { st.walk = { leg: 0, at: foot.clone() }; go(lift ? "liftIn" : "climb"); }
    } else if (lift && (st.phase === "liftIn" || st.phase === "liftUp" || st.phase === "liftOut")) {
      // Into the lift, up the back of the tower, and out onto the deck.
      const h = tower.h;
      if (st.phase === "liftIn") {
        moving.current = true;
        if (follow([v3(lift.car)], 2.6, delta)) go("liftUp");
      } else if (st.phase === "liftUp") {
        const t = Math.min(1, st.time / liftSeconds(h)), k = t * t * (3 - 2 * t);
        st.carY = k * h;
        st.heading = easeAngle(st.heading, 0, 1 - Math.exp(-6 * delta));
        standAt(st.walk.at.set(lift.car[0], lift.car[1] + st.carY, lift.car[2]), st.heading);
        if (t >= 1) { st.path = lift.exit.slice(1).map(v3); st.walk = { leg: 0, at: st.walk.at.clone() }; go("liftOut"); }
      } else {
        moving.current = true;
        if (follow(st.path, 2.6, delta)) { st.walk = { leg: 0, at: st.walk.at.clone() }; go("choose"); }
      }
      // Watch from out the back corner, rising with the lift, the tower and the view opening up behind.
      tmp.goal.set(lift.x + 8.5, st.walk.at.y + 3.6, lift.z - 9.5);
      easeCamera(camera, tmp.goal, tmp.look.copy(st.walk.at).setY(st.walk.at.y + 1.1), delta, 4);
      hudRef.current = { line: st.phase === "liftUp" ? `Going up... ${Math.round(st.walk.at.y)} m!` : "Into the lift!", action: null };
    } else if (st.phase === "climb" && stairs) {
      moving.current = true;
      const there = follow(stairs.climb, paths.climbSpeed, delta);
      // Watch from behind the stairs (they zig-zag, so a chase camera would swing about).
      tmp.goal.set(st.walk.at.x * 0.5 + tower.x * 0.5, st.walk.at.y + 3.2, tower.z - tower.w / 2 - 7.5);
      easeCamera(camera, tmp.goal, tmp.look.copy(st.walk.at).setY(st.walk.at.y + 1.2), delta);
      hudRef.current = { line: "Up the stairs we go...", action: null };
      if (there) { st.walk = { leg: 0, at: st.walk.at.clone() }; go("choose"); }
    } else if (st.phase === "choose") {
      // Left and right pick a slide. The camera looks back at the tower from the pool, so right is +x
      // (the slides are listed largest x first).
      if (Math.abs(stickX) > 0.5 && Math.abs(st.stickX) <= 0.5) st.pick = THREE.MathUtils.clamp(st.pick + (stickX > 0 ? -1 : 1), 0, slides.length - 1);
      const top = tops[st.pick];
      moving.current = st.walk.at.distanceTo(top.stand) > 0.05;
      if (moving.current) follow([top.stand], 3, delta);
      else { st.heading = easeAngle(st.heading, top.heading, 1 - Math.exp(-8 * delta)); standAt(st.walk.at, st.heading); }
      tmp.goal.set(tower.x, tower.h + 1.5, tower.z + tower.w / 2 + 7);
      tmp.look.set(tower.x, tower.h + 0.6, tower.z);
      // The climb is watched from round the back: cut to the front rather than sweep through the tower.
      if (st.time === delta) { camera.position.copy(tmp.goal); tmp.aim.copy(tmp.look); }
      easeCamera(camera, tmp.goal, tmp.look, delta);
      const name = slides[st.pick].name;
      hudRef.current = { line: slides.length > 1 ? `${name}: press SLIDE! (Left and right pick another slide.)` : `${name}: sit down and press SLIDE!`, action: "SLIDE" };
      if (press) { st.s = 0; st.v = 1.2; st.side = 0; st.top = 0; go("sit"); }
    } else if (st.phase === "sit") {
      // Sit down into the top of the slide.
      const t = Math.min(1, st.time / 0.45);
      pose = t;
      onSlide(st.pick, 0, 0);
      if (rider.current) {
        tmp.out.copy(rider.current.position);
        if (t < 0.5) standAt(st.walk.at, st.heading);
        rider.current.position.lerpVectors(st.walk.at, tmp.out, t);
      }
      slideCamera(camera, st.pick, 0, delta);
      hudRef.current = { line: "Ready...", action: null };
      if (t >= 1) go("slide");
    } else if (st.phase === "slide") {
      pose = 1;
      const { frames } = slides[st.pick];
      const steps = 3, dt = delta / steps;
      for (let i = 0; i < steps; i++) {
        frames.at(st.s, f);
        // Gravity down the slope, a little friction and splashy drag.
        st.v = THREE.MathUtils.clamp(st.v + (-G * f.t.y - 0.7 - DRAG * st.v * st.v) * dt, 1.2, TOP_SPEED);
        st.s = Math.min(frames.length, st.s + st.v * dt);
      }
      st.top = Math.max(st.top, st.v);
      // In a turn the rider rides up the outside wall; the stick leans a little more either way.
      const want = THREE.MathUtils.clamp(-Math.atan((st.v * st.v * f.bend) / G) + stickX * 0.45, -1.15, 1.15);
      st.side += (want - st.side) * (1 - Math.exp(-6 * delta));
      const at = onSlide(st.pick, st.s, st.side);
      if (st.v > 3 && drops.current && rider.current) {
        for (let k = 0; k < 2; k++) drops.current.emit(rider.current.position, tmp.out.copy(at.t).multiplyScalar(-1.2).addScaledVector(tmp.dir, -1.8), 2.2, 0.06, 0.5);
      }
      slideCamera(camera, st.pick, st.s, delta);
      hudRef.current = { line: "Wheee! Lean with left and right.", action: null, score: `${Math.round(st.v * 3.6)} km/h` };
      if (st.s >= frames.length - 0.01) {
        st.vel.copy(at.t).multiplyScalar(st.v);
        st.walk.at.copy(rider.current?.position ?? at.p);
        st.heading = Math.atan2(at.t.x, at.t.z);
        go("fly");
      }
    } else if (st.phase === "fly") {
      // Off the end of the slide and into the pool.
      pose = 1;
      st.vel.y -= G * delta;
      st.walk.at.addScaledVector(st.vel, delta);
      standAt(st.walk.at, st.heading);
      if (st.walk.at.y <= water) {
        st.walk.at.y = water;
        st.splashAt = elapsed;
        for (let k = 0; k < 50; k++) drops.current?.emit(st.walk.at, tmp.out.set(st.vel.x * 0.25, 3.4 + Math.random() * 2.8, st.vel.z * 0.25), 4.5, 0.09, 1.0);
        st.vel.y = 0;
        go("splash");
      }
      // Behind and off to one side, so the slide's own walls never hide the splash.
      tmp.goal.copy(st.walk.at).add(tmp.out.set(-Math.sin(st.heading) * 4.5 + Math.cos(st.heading) * 2.4, 3.0, -Math.cos(st.heading) * 4.5 - Math.sin(st.heading) * 2.4));
      easeCamera(camera, tmp.goal, tmp.look.copy(st.walk.at), delta, 5);
      hudRef.current = { line: "Here comes the pool...", action: null, score: `${Math.round(st.vel.length() * 3.6)} km/h` };
    } else if (st.phase === "splash" || st.phase === "swim") {
      const sinking = st.phase === "splash" ? Math.min(1, st.time / 0.5) : 1;
      pose = st.phase === "splash" ? Math.max(0, 1 - st.time / 0.7) : 0;
      if (st.phase === "splash") {
        // Glide on, slowing in the water, and dip under before bobbing up.
        st.vel.multiplyScalar(Math.exp(-2.6 * delta));
        st.walk.at.addScaledVector(st.vel, delta);
        if (st.time > 1.4) {
          st.walk.leg = 0;
          st.swimSpeed = pace(Math.hypot(plan.ladder.swim[0] - st.walk.at.x, plan.ladder.swim[2] - st.walk.at.z), 4, 1.9, 3.6);
          go("swim");
        }
      } else {
        moving.current = true;
        const to = tmp.lift.set(plan.ladder.swim[0], st.walk.at.y, plan.ladder.swim[2]);
        st.heading = easeAngle(st.heading, Math.atan2(to.x - st.walk.at.x, to.z - st.walk.at.z), 1 - Math.exp(-5 * delta));
        if (walkPath([to], st.walk, st.swimSpeed, delta)) {
          // Up the ladder onto the edge, then step down beside the pool.
          const out = v3(plan.ladder.out);
          st.path = [st.walk.at.clone().lerp(out, 0.45).setY(pool.wall + 0.1), out];
          st.walk = { leg: 0, at: st.walk.at.clone() };
          go("out");
        }
      }
      st.walk.at.x = THREE.MathUtils.clamp(st.walk.at.x, pool.x - pool.w / 2 + 0.6, pool.x + pool.w / 2 - 0.6);
      st.walk.at.z = THREE.MathUtils.clamp(st.walk.at.z, pool.z - pool.d / 2 + 0.6, pool.z + pool.d / 2 - 0.6);
      const dip = st.phase === "splash" ? Math.sin(Math.min(1, st.time / 1.2) * Math.PI) * 0.45 : 0;
      st.walk.at.y = water - SWIM_DEPTH * sinking - dip + Math.sin(elapsed * 3.2) * 0.06;
      standAt(st.walk.at, st.heading);
      chase(camera, tmp.goal.copy(st.walk.at).setY(water), st.heading, delta, 5.5, 3.2, 2.5);
      hudRef.current = st.phase === "splash" ? { line: "SPLASH!", action: null, score: `Top ${Math.round(st.top * 3.6)} km/h` } : { line: "Swim to the ladder...", action: null, score: `Top ${Math.round(st.top * 3.6)} km/h` };
    } else if (st.phase === "out") {
      moving.current = true;
      if (follow(st.path, 2.4, delta)) go("done");
      chase(camera, st.walk.at, st.heading, delta, 5.5, 3.2, 2.5);
      hudRef.current = { line: "Up the ladder and out.", action: null, score: `Top ${Math.round(st.top * 3.6)} km/h` };
    } else {
      standAt(st.walk.at, st.heading);
      chase(camera, st.walk.at, st.heading, delta, 5.5, 3.2, 2.5);
      hudRef.current = { line: `What a splash! Top speed ${Math.round(st.top * 3.6)} km/h. SLIDE AGAIN, or EXIT to finish.`, action: "SLIDE AGAIN", score: `Top ${Math.round(st.top * 3.6)} km/h` };
      if (press) { st.path = paths.back; st.walk = { leg: 0, at: st.walk.at.clone() }; go("walk"); }
    }
    st.stickX = stickX;

    // Lying back pivots at the hips; standing, the feet are at the rider's origin.
    st.pose += (pose - st.pose) * (1 - Math.exp(-14 * delta));
    if (lean.current) { lean.current.position.y = THREE.MathUtils.lerp(HIPS, HIPS_LYING, st.pose); lean.current.rotation.x = -LIE_BACK * st.pose; }

    // The lift car: carried up with the explorer, waits at the top, then goes back down for the next ride.
    if (lift && st.phase !== "liftUp") {
      const waiting = st.phase === "liftOut" || st.phase === "choose" || st.phase === "sit";
      st.carY = THREE.MathUtils.clamp(st.carY + (waiting ? 1 : -1) * 6 * delta, 0, tower.h);
    }
    if (car.current && lift) car.current.position.set(lift.car[0], lift.car[1] + st.carY, lift.car[2]);

    // The bouncing arrow over the top of the chosen slide.
    if (arrow.current) {
      arrow.current.visible = st.phase === "choose" && slides.length > 1;
      const top = tops[st.pick];
      arrow.current.position.set(top.mark.x, top.mark.y + Math.sin(elapsed * 5) * 0.12, top.mark.z);
    }
    // The splash ring spreading out over the pool.
    if (ring.current) {
      const t = elapsed - st.splashAt;
      ring.current.visible = t < 1.2;
      if (ring.current.visible) {
        ring.current.position.set(st.walk.at.x, water + 0.03, st.walk.at.z);
        ring.current.scale.setScalar(0.4 + t * 3.2);
        (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - t / 1.2);
      }
    }
  });

  return (
    <group>
      <group ref={rider}>
        <group ref={lean} position={[0, HIPS, 0]}>
          <group position={[0, -HIPS, 0]}><RideExplorer groupRef={body} movingRef={moving} sprintingRef={sprinting} /></group>
        </group>
      </group>
      <group ref={arrow} visible={false}>
        <mesh rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.32, 0.6, 4]} /><meshStandardMaterial color="#83E300" emissive="#83E300" emissiveIntensity={0.6} /></mesh>
      </group>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.7, 1, 32]} />
        <meshBasicMaterial color="#f2fdff" transparent opacity={0.7} depthWrite={false} />
      </mesh>
      <WaterDrops handle={drops} count={110} floor={-0.5} />
      {lift ? <group ref={car}><LiftCar colour={tower.colour} /></group> : null}
    </group>
  );
}

export const WATER_PARK_PLACE: PlayPlace = {
  key: "water_park",
  name: "Water Park",
  levels: ["Splash Pad", "Slide & Splash", "Twister Slides", "Mega Splash Park"],
  plot: PARK_PLANS[4].area.size,
  area: (level) => PARK_PLANS[level].area,
  play: "Climb the tower, pick a slide and splash down into the pool.",
  Model: WaterParkModel,
  // Memoised: the page re-renders a few times a second to show the hud, and nothing here needs to.
  Play: memo(PlayScene),
};

