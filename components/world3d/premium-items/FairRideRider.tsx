"use client";
// Riding the Fair Ride: the explorer sits on a carousel horse (or, where the fair has one, in a Ferris
// wheel gondola) and a ride camera follows for two turns of the carousel or one loop of the wheel, then
// they hop off. Seats come from FairRide.tsx, which turns its rides with the same scene clock.
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { PREMIUM_HOME_SCALE } from "@/components/world3d/premium-homes/PremiumHomeModels";
import { TrialStudentAvatar } from "@/components/world3d/SharedWorldPlayer";
import { sportSounds } from "@/lib/audio/sport-sfx";
import { WORLD_AVATAR_SCALE, WORLD_AVATAR_SCALE_OFFSET } from "@/lib/world3d/world-scale";
import { CAROUSEL_SPEED, carouselHorses, carouselSeat, FAIR_LAYOUT, WHEEL_SPEED, wheelSeat, type FairSeat } from "./FairRide";

type FairLevel = 1 | 2 | 3 | 4;
/** A ride in progress: the placed fair (centre and turn), its level, where the explorer got on, and a nonce to restart. */
export type FairRideSession = { centre: readonly [number, number]; rotation: number; level: FairLevel; boardAt: readonly [number, number]; nonce: number };
export type FairRideKind = "carousel" | "wheel";
/** The Ferris wheel where the fair has one, else the carousel. */
export const fairRideKind = (level: FairLevel): FairRideKind => (FAIR_LAYOUT[level].wheel ? "wheel" : "carousel");
/** Seconds a ride lasts: two turns of the carousel, one loop of the wheel. */
const rideSeconds = (kind: FairRideKind) => (kind === "wheel" ? (Math.PI * 2) / WHEEL_SPEED : (Math.PI * 4) / CAROUSEL_SPEED);

/** A seat in the fair model's space, placed in the world: scaled up like the model and turned with the plot. */
function seatInWorld(ride: FairRideSession, seat: FairSeat, out: THREE.Vector3) {
  const a = (ride.rotation * Math.PI) / 180, x = seat.x * PREMIUM_HOME_SCALE, z = seat.z * PREMIUM_HOME_SCALE;
  out.set(ride.centre[0] + x * Math.cos(a) + z * Math.sin(a), seat.y * PREMIUM_HOME_SCALE, ride.centre[1] - x * Math.sin(a) + z * Math.cos(a));
  return seat.heading + a;
}

/** The seat to take on boarding: the horse nearest the explorer, or the gondola at the bottom of the wheel. */
function chooseSeat(ride: FairRideSession, kind: FairRideKind, t: number) {
  const scratch = new THREE.Vector3();
  let best = 0, bestScore = Infinity;
  const count = kind === "wheel" ? FAIR_LAYOUT[ride.level].wheel?.cars ?? 1 : carouselHorses(ride.level);
  for (let i = 0; i < count; i++) {
    const seat = kind === "wheel" ? wheelSeat(ride.level, i, t) : carouselSeat(ride.level, i, t);
    if (!seat) continue;
    seatInWorld(ride, seat, scratch);
    const score = kind === "wheel" ? scratch.y : Math.hypot(scratch.x - ride.boardAt[0], scratch.z - ride.boardAt[1]);
    if (score < bestScore) { best = i; bestScore = score; }
  }
  return best;
}

/** The explorer seated: the parts below the hips are hidden (they would poke through a horse or a floor). */
function SeatedExplorer() {
  const inner = useRef<THREE.Group>(null);
  const hidden = useRef({ count: -1 });
  useFrame(() => {
    const root = inner.current;
    if (!root) return;
    // The model loads after mounting (and may swap for a finer one), so look again whenever its parts change.
    let count = 0;
    root.traverse((node) => { if ((node as THREE.Mesh).isMesh) count += 1; });
    if (count === hidden.current.count) return;
    hidden.current.count = count;
    const box = new THREE.Box3().setFromObject(root), centre = new THREE.Vector3();
    const hips = box.min.y + (box.max.y - box.min.y) * 0.42;
    root.traverse((node) => { if ((node as THREE.Mesh).isMesh && new THREE.Box3().setFromObject(node).getCenter(centre).y < hips) node.visible = false; });
  });
  const still = useRef(false);
  return (
    <group ref={inner} scale={WORLD_AVATAR_SCALE} position={[0, WORLD_AVATAR_SCALE_OFFSET, 0]}>
      <Suspense fallback={null}><TrialStudentAvatar movingRef={still} /></Suspense>
    </group>
  );
}

/** The ride: the seated explorer moving with their seat, and the ride camera. Calls onDone when it's over. */
export function FairRideRider({ ride, onDone }: { ride: FairRideSession; onDone: () => void }) {
  const kind = fairRideKind(ride.level);
  const rider = useRef<THREE.Group>(null);
  const state = useRef<{ seat: number; startedAt: number; done: boolean } | null>(null);
  const look = useRef<THREE.Vector3 | null>(null);
  const scratch = useMemo(() => ({ at: new THREE.Vector3(), centre: new THREE.Vector3(), goal: new THREE.Vector3(), aim: new THREE.Vector3() }), []);
  useEffect(() => { sportSounds.chime(); }, []);
  useFrame(({ camera, clock }, raw) => {
    const delta = Math.min(raw, 0.05), t = clock.elapsedTime;
    state.current ??= { seat: chooseSeat(ride, kind, t), startedAt: t, done: false };
    const ridden = state.current;
    const seat = kind === "wheel" ? wheelSeat(ride.level, ridden.seat, t) : carouselSeat(ride.level, ridden.seat, t);
    if (!seat) return;
    const heading = seatInWorld(ride, seat, scratch.at);
    rider.current?.position.copy(scratch.at);
    rider.current?.rotation.set(0, heading, 0);
    const forwardX = Math.sin(heading), forwardZ = Math.cos(heading);
    if (kind === "wheel") {
      // The front seat: just out past the wheel's rims (so they never block the view), looking out and
      // down over the town as the gondola climbs.
      scratch.goal.set(scratch.at.x + forwardX * 1.8, scratch.at.y + 2.3, scratch.at.z + forwardZ * 1.8);
      scratch.aim.set(scratch.at.x + forwardX * 14, scratch.at.y - 4, scratch.at.z + forwardZ * 14);
    } else {
      // Beside the carousel, outside its edge, watching the rider go round.
      const middle = FAIR_LAYOUT[ride.level].carousel.at;
      seatInWorld(ride, { x: middle[0], y: 0, z: middle[2], heading: 0 }, scratch.centre);
      const outX = scratch.at.x - scratch.centre.x, outZ = scratch.at.z - scratch.centre.z, out = Math.hypot(outX, outZ) || 1;
      scratch.goal.set(scratch.at.x + (outX / out) * 6 - forwardX * 2, scratch.at.y + 2.6, scratch.at.z + (outZ / out) * 6 - forwardZ * 2);
      scratch.aim.set(scratch.at.x, scratch.at.y + 0.8, scratch.at.z);
    }
    const ease = 1 - Math.exp(-4 * delta);
    camera.position.lerp(scratch.goal, ease);
    look.current ??= scratch.aim.clone();
    look.current.lerp(scratch.aim, Math.min(1, ease * 1.5));
    camera.lookAt(look.current);
    if (!ridden.done && t - ridden.startedAt >= rideSeconds(kind)) { ridden.done = true; onDone(); }
  });
  return <group ref={rider}><SeatedExplorer /></group>;
}

/** On screen while riding: what you're on and a button to hop off early. */
export function FairRideHud({ level, onHopOff }: { level: FairLevel; onHopOff: () => void }) {
  return (
    <div style={{ position: "absolute", left: "50%", bottom: 28, transform: "translateX(-50%)", zIndex: 32, display: "flex", alignItems: "center", gap: 12, padding: "8px 8px 8px 18px", borderRadius: 999, background: "rgba(14,16,28,.84)", color: "#fff", fontWeight: 900, fontSize: 15, boxShadow: "0 6px 20px rgba(0,0,0,.28)" }}>
      <span>{fairRideKind(level) === "wheel" ? "Riding the Ferris wheel" : "Riding the carousel"}</span>
      <button type="button" onClick={onHopOff} style={{ border: 0, borderRadius: 999, padding: "10px 18px", background: "#ff4fd8", color: "#fff", font: "inherit", cursor: "pointer" }}>HOP OFF</button>
    </div>
  );
}
