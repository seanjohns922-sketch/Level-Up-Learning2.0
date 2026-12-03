"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useNightAmount } from "@/components/world3d/HubNight";
import { HUB_SKY_MIRROR, hubAmbienceUniforms } from "@/components/world3d/hub-ambience-shaders";
import { hash01 } from "@/components/world3d/three-build-utils";
import { HUB_V2_WATER_Y, hubGroundHeight } from "@/lib/world3d/central-world-v2";
import { HUB_LOOK } from "@/lib/world3d/hub-look";

/** Birds and butterflies are out while the day amount is above this. */
const DAYLIGHT = 0.5;

type AvatarRef = React.RefObject<{ x: number; z: number }>;

/**
 * Life and light for the bigger hub: drives the breeze, cloud shade and river sheen in the scenery's
 * shaders, and flies the birds and butterflies. Each touch can be switched off in HUB_LOOK.
 */
export function HubAmbience({ night, animate, avatarPosRef }: { night: boolean; animate: boolean; avatarPosRef: AvatarRef }) {
  const amount = useNightAmount(night);
  useFrame(({ clock }) => {
    const a = amount.current;
    if (animate) hubAmbienceUniforms.uHubTime.value = clock.elapsedTime;
    hubAmbienceUniforms.uHubDay.value = 1 - a;
    hubAmbienceUniforms.uHubSky.value.lerpColors(HUB_SKY_MIRROR.day, HUB_SKY_MIRROR.night, a);
  });
  return (
    <>
      {/* Frozen in mid-air they would look broken, so with motion off (low quality) they stay away. */}
      {HUB_LOOK.birds && animate ? <HubBirds /> : null}
      {HUB_LOOK.butterflies && animate ? <HubButterflies avatarPosRef={avatarPosRef} /> : null}
    </>
  );
}

const isDaytime = () => hubAmbienceUniforms.uHubDay.value > DAYLIGHT;
const scratch = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(), home: new THREE.Vector2() };

/** An instanced mesh whose instances roam, so it is never culled as a whole, and never catches taps. */
function roamingInstances(geometry: THREE.BufferGeometry, material: THREE.Material, count: number) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.raycast = () => undefined;
  return mesh;
}

/** Built once per mount and freed on unmount. */
function useRoamingInstances(make: () => THREE.InstancedMesh) {
  const mesh = useMemo(() => make(), [make]);
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose(); }, [mesh]);
  return mesh;
}

// ---------- birds ----------
/** Loose flocks wheeling high over the valley, well clear of the Tower's spires. */
const FLOCKS = [
  { x: -60, z: -90, y: 34, radius: 38, speed: 0.1, birds: 5 },
  { x: 80, z: -10, y: 28, radius: 26, speed: -0.13, birds: 4 },
  { x: -20, z: 95, y: 31, radius: 44, speed: 0.085, birds: 6 },
] as const;
const BIRD_COUNT = FLOCKS.reduce((sum, flock) => sum + flock.birds, 0);

/** A dark gull-wing silhouette, nose along +z; scaling it in y folds the wings up and down. */
function birdGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([
    0, 0, 0.35, 0, 0, -0.25, -0.95, 0.45, -0.2,
    0, 0, -0.25, 0, 0, 0.35, 0.95, 0.45, -0.2,
  ], 3));
  return geometry;
}

const makeBirds = () => roamingInstances(birdGeometry(), new THREE.MeshBasicMaterial({ color: "#2c3340", side: THREE.DoubleSide }), BIRD_COUNT);

function HubBirds() {
  const mesh = useRoamingInstances(makeBirds);
  const ref = useRef<THREE.InstancedMesh>(null);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = isDaytime();
    if (!mesh.visible) return;
    const t = clock.elapsedTime;
    const { m, q, e, p, s } = scratch;
    let i = 0;
    FLOCKS.forEach((flock, f) => {
      const turn = Math.sign(flock.speed);
      for (let b = 0; b < flock.birds; b++, i++) {
        // Each bird trails the leader a little, at its own height, so the flock never looks stamped out.
        const angle = t * flock.speed - turn * b * 0.07 + f * 2.1;
        const radius = flock.radius + (hash01(i, 3.3) - 0.5) * 6;
        p.set(flock.x + Math.cos(angle) * radius, flock.y + (hash01(i, 8.1) - 0.5) * 3 + Math.sin(t * 0.6 + i) * 0.6, flock.z + Math.sin(angle) * radius);
        q.setFromEuler(e.set(0, Math.atan2(-Math.sin(angle) * turn, Math.cos(angle) * turn), -turn * 0.28));
        // Flap, then glide for a while.
        const beat = Math.sin(t * 7 + i * 1.9);
        const flap = Math.sin(t * 0.5 + i) > 0.2 ? beat : 0.35;
        mesh.setMatrixAt(i, m.compose(p, q, s.set(1, flap, 1)));
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive ref={ref} object={mesh} />;
}

// ---------- butterflies ----------
const BUTTERFLY_COUNT = 8;
const BUTTERFLY_COLOURS = ["#f39a2e", "#f7d84a", "#4fa3f0", "#f070b0"];
/** How far from the explorer each butterfly keeps to, how fast it drifts after them, and when it gives up and starts afresh nearby. */
const BUTTERFLY_RANGE = { near: 3.5, far: 9, speed: 1.8, lost: 40 } as const;
/** Closer to the camera than this, a butterfly folds away instead of filling the view. */
const BUTTERFLY_CAMERA_CLEARANCE = 8;
/** Storybook-big, so they read on an iPad screen from the follow camera. */
const BUTTERFLY_SCALE = 1.25;

/** Two wings either side of a hinge along z; scaling in x folds them shut. */
function butterflyGeometry() {
  const geometry = new THREE.BufferGeometry();
  const wing = (side: number) => [0, 0, 0.1, side * 0.17, 0.02, 0.12, side * 0.15, 0.02, -0.05, 0, 0, 0.1, side * 0.15, 0.02, -0.05, 0, 0, -0.12, 0, 0, -0.12, side * 0.15, 0.02, -0.05, side * 0.1, 0.01, -0.16];
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([...wing(-1), ...wing(1)], 3));
  return geometry;
}

function makeButterflies() {
  const mesh = roamingInstances(butterflyGeometry(), new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide }), BUTTERFLY_COUNT);
  const colour = new THREE.Color();
  for (let i = 0; i < BUTTERFLY_COUNT; i++) mesh.setColorAt(i, colour.set(BUTTERFLY_COLOURS[i % BUTTERFLY_COLOURS.length]));
  return mesh;
}

function HubButterflies({ avatarPosRef }: { avatarPosRef: AvatarRef }) {
  const mesh = useRoamingInstances(makeButterflies);
  const flight = useRef(Array.from({ length: BUTTERFLY_COUNT }, (_, i) => ({
    anchor: new THREE.Vector2(NaN, NaN),
    /** Where round the explorer this one likes to be. */
    angle: hash01(i, 5.5) * Math.PI * 2,
    distance: BUTTERFLY_RANGE.near + hash01(i, 6.6) * (BUTTERFLY_RANGE.far - BUTTERFLY_RANGE.near),
    last: new THREE.Vector3(),
    yaw: 0,
  })));
  const ref = useRef<THREE.InstancedMesh>(null);
  useFrame(({ clock, camera }, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = isDaytime();
    if (!mesh.visible) return;
    const t = clock.elapsedTime;
    const { x, z } = avatarPosRef.current;
    const { m, q, e, p, s, home } = scratch;
    flight.current.forEach((fly, i) => {
      home.set(x + Math.cos(fly.angle) * fly.distance, z + Math.sin(fly.angle) * fly.distance);
      const gap = home.distanceTo(fly.anchor);
      // Drift after the explorer; one left far behind (or not yet placed: NaN) starts again near them.
      if (!(gap < BUTTERFLY_RANGE.lost)) fly.anchor.copy(home);
      else if (gap > 0.01) fly.anchor.lerp(home, Math.min(1, (BUTTERFLY_RANGE.speed * Math.min(delta, 0.05)) / gap));
      const wander = t * (0.55 + hash01(i, 7.7) * 0.4) + i * 2.3;
      const px = fly.anchor.x + Math.sin(wander) * 2.2, pz = fly.anchor.y + Math.cos(wander * 0.8) * 2.2;
      p.set(px, Math.max(hubGroundHeight(px, pz), HUB_V2_WATER_Y) + 1.1 + Math.sin(t * 1.7 + i) * 0.4, pz);
      const dx = p.x - fly.last.x, dz = p.z - fly.last.z;
      if (dx * dx + dz * dz > 1e-6) fly.yaw = Math.atan2(dx, dz);
      fly.last.copy(p);
      q.setFromEuler(e.set(0, fly.yaw, 0));
      const shown = p.distanceTo(camera.position) > BUTTERFLY_CAMERA_CLEARANCE ? BUTTERFLY_SCALE : 0;
      mesh.setMatrixAt(i, m.compose(p, q, s.set((0.15 + 0.85 * Math.abs(Math.sin(t * 13 + i * 1.3))) * shown, shown, shown)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive ref={ref} object={mesh} />;
}
