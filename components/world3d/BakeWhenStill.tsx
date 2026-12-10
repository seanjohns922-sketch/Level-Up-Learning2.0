"use client";
// A placed building is made of dozens of small parts, and each part is its own draw: a town of a
// hundred buildings costs thousands of draws a frame, which old school iPads can't keep up with.
// This draws a building's still parts as a few merged meshes once it has settled, the way the hub's
// fixed scenery already is (MergeStatic), but for things that come and go, load late and change.
//
// It works out for itself what to leave alone, so no model needs marking up:
// - Parts that keep moving (doors, flags, fans, bobbing signs) are spotted while the building settles
//   and stay as they are, with everything inside them.
// - Anything that changes later (night lights coming on, an upgrade, a part loading in) is noticed on
//   a regular check, and the building is merged again once it has settled.
// The original parts stay in the scene, hidden, so taps and the camera still find them.

import { useEffect, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { addShadowCaster, bakeMeshes, disposeBaked, lookKey, plainColour } from "@/components/world3d/three-build-utils";

/** Frames in a row with nothing changing before a building is merged. */
const SETTLE_FRAMES = 20;
/** How often a merged building checks whether it has changed. */
const CHECK_EVERY_FRAMES = 30;
/** A part that changes this many times while settling is moving, not just loading in. */
const MOVING_AFTER_CHANGES = 3;
/** Looks the merger can share between parts; anything else (custom shaders, odd materials) stays as it is. */
const MERGEABLE_MATERIALS = new Set(["MeshStandardMaterial", "MeshPhysicalMaterial", "MeshLambertMaterial", "MeshBasicMaterial", "MeshToonMaterial", "MeshPhongMaterial"]);
const DEFAULT_COMPILE = THREE.Material.prototype.onBeforeCompile;
/** Spreads each new building's checks onto a different frame. */
let nextOffset = 0;
/**
 * Merging takes a few milliseconds a building, so a town that loads (or lights up at night) all at
 * once merges a little each frame instead of freezing for one long frame: past this much merging in
 * a frame, the rest wait for the next. At least one building merges every frame.
 */
const MERGE_MS_PER_FRAME = 4;
const mergeBudget = { frame: -1, spent: 0 };

function mergeable(mesh: THREE.Mesh) {
  const material = mesh.material;
  return !Array.isArray(material)
    && MERGEABLE_MATERIALS.has(material.type)
    && material.onBeforeCompile === DEFAULT_COMPILE
    && !(mesh as THREE.InstancedMesh).isInstancedMesh
    && !(mesh as THREE.SkinnedMesh).isSkinnedMesh
    && !mesh.geometry.morphAttributes.position
    && !mesh.userData.nightLamp;
}

/** A number that changes when a part moves, turns, resizes or shows (its own transform, not its parent's). */
function poseOf(object: THREE.Object3D, visible = object.visible) {
  const e = object.matrix.elements;
  let sum = visible ? 0.5 : 0;
  for (let i = 0; i < 16; i += 1) sum += e[i] * (i + 1.37);
  return sum;
}

/** A small number for each material, texture or geometry, so swapping one for another counts as a change. */
const numbers = new WeakMap<object, number>();
let numberCount = 0;
function numberOf(thing: object) {
  let n = numbers.get(thing);
  if (n === undefined) numbers.set(thing, (n = ++numberCount));
  return n;
}

/** A number that changes when a part's look changes (colour, glow, see-through, texture, swapped material). */
function lookOf(mesh: THREE.Mesh) {
  const m = mesh.material as THREE.MeshStandardMaterial;
  if (Array.isArray(m)) return 0;
  return (m.color?.getHex() ?? 0) * 1e-7 + (m.emissive?.getHex() ?? 0) * 3e-7 + (m.emissiveIntensity ?? 0) * 7 + m.opacity * 11 + (m.map ? numberOf(m.map) * 13 : 0) + numberOf(m) * 17 + numberOf(mesh.geometry) * 19;
}

type Watch = {
  phase: "settling" | "merged";
  /** Frames in a row with nothing changed (settling), or frames since the last check (merged). */
  frames: number;
  /** Each part's last pose, and how often it has changed while settling. */
  poses: Map<THREE.Object3D, number>;
  changes: Map<THREE.Object3D, number>;
  /** Parts that move: left alone, with everything inside them. */
  moving: Set<THREE.Object3D>;
  /** What the building looked like when it was merged, to tell when it changes. */
  signature: number;
  merged: THREE.Group | null;
  hidden: THREE.Mesh[];
};

/**
 * Draws its children's still parts merged into a few meshes once they've stopped changing, and keeps
 * them in step as they change. Put it round one building (its transform can change freely: the merged
 * copy sits in the same place in the tree).
 */
export function BakeWhenStill({ children }: { children: ReactNode }) {
  const source = useRef<THREE.Group>(null);
  const output = useRef<THREE.Group>(null);
  const watch = useRef<Watch | null>(null);
  // Buildings check on different frames, so a town's checks never pile up on one frame.
  const offset = useRef(-1);

  function unmerge() {
    const state = watch.current;
    if (!state?.merged) return;
    output.current?.remove(state.merged);
    disposeBaked(state.merged);
    state.hidden.forEach((mesh) => { mesh.visible = true; });
    state.merged = null;
    state.hidden = [];
  }

  /** Walks the parts that can change the picture: everything not inside a moving part. */
  function eachStillPart(root: THREE.Object3D, visit: (object: THREE.Object3D) => void) {
    const moving = watch.current!.moving;
    const walk = (object: THREE.Object3D) => {
      for (const child of object.children) {
        if (moving.has(child)) continue;
        visit(child);
        walk(child);
      }
    };
    walk(root);
  }

  /** One number for the building's still parts: which there are, where they are and how they look. */
  function signatureOf(root: THREE.Object3D, hidden: Set<THREE.Mesh>) {
    let sum = 0, count = 0;
    eachStillPart(root, (object) => {
      count += 1;
      // Parts we hid count as showing, so hiding them isn't a change.
      sum += poseOf(object, object.visible || hidden.has(object as THREE.Mesh)) * (count % 7 + 1);
      if ((object as THREE.Mesh).isMesh) sum += lookOf(object as THREE.Mesh);
    });
    return sum + count * 1e6;
  }

  function merge(root: THREE.Group, target: THREE.Group) {
    const state = watch.current!;
    root.updateMatrixWorld(true);
    const parts: THREE.Mesh[] = [];
    const shown = (object: THREE.Object3D) => {
      for (let node: THREE.Object3D | null = object; node && node !== root; node = node.parent) if (!node.visible) return false;
      return true;
    };
    eachStillPart(root, (object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh && mergeable(mesh) && shown(mesh)) parts.push(mesh);
    });
    state.signature = signatureOf(root, new Set(parts));
    // One or two parts gain nothing from merging.
    if (parts.length < 3) return;
    const merged = bakeMeshes(parts, { toLocal: root.matrixWorld.clone().invert(), keyOf: lookKey, colourOf: plainColour, shareGeometry: true });
    merged.children.forEach((mesh) => { mesh.raycast = () => {}; });
    addShadowCaster(merged);
    letGoOnceUploaded(merged);
    parts.forEach((mesh) => { mesh.visible = false; });
    target.add(merged);
    state.merged = merged;
    state.hidden = parts;
  }

  useFrame(({ clock }) => {
    const root = source.current, target = output.current;
    if (!root || !target) return;
    if (offset.current < 0) offset.current = (nextOffset += 7) % CHECK_EVERY_FRAMES;
    const state = watch.current ??= { phase: "settling", frames: 0, poses: new Map(), changes: new Map(), moving: new Set(), signature: 0, merged: null, hidden: [] };

    if (state.phase === "merged") {
      state.frames += 1;
      if ((state.frames + offset.current) % CHECK_EVERY_FRAMES !== 0) return;
      if (signatureOf(root, new Set(state.hidden)) === state.signature) return;
      // Something changed: show the real parts and merge again once it settles.
      unmerge();
      state.phase = "settling";
      state.frames = 0;
      state.poses.clear();
      return;
    }

    // Settling: note which parts change, and wait for a run of quiet frames.
    let changed = false;
    const seen = new Set<THREE.Object3D>();
    eachStillPart(root, (object) => {
      seen.add(object);
      const pose = poseOf(object) + ((object as THREE.Mesh).isMesh ? lookOf(object as THREE.Mesh) : 0);
      const before = state.poses.get(object);
      state.poses.set(object, pose);
      if (before === undefined) { changed = true; return; }
      if (before === pose) return;
      const times = (state.changes.get(object) ?? 0) + 1;
      state.changes.set(object, times);
      if (times >= MOVING_AFTER_CHANGES) state.moving.add(object);
      else changed = true;
    });
    for (const object of state.poses.keys()) if (!seen.has(object)) { state.poses.delete(object); changed = true; }
    state.frames = changed ? 0 : state.frames + 1;
    if (state.frames < SETTLE_FRAMES) return;
    if (mergeBudget.frame !== clock.elapsedTime) { mergeBudget.frame = clock.elapsedTime; mergeBudget.spent = 0; }
    if (mergeBudget.spent >= MERGE_MS_PER_FRAME) return;
    const started = performance.now();
    merge(root, target);
    mergeBudget.spent += Math.max(performance.now() - started, 0.5);
    state.phase = "merged";
    state.frames = 0;
  });

  // A lost graphics context forgets the merged copies, and they no longer have their data to send
  // again: drop them, and merge afresh from the real parts once drawing starts again.
  const { gl } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    const forget = () => {
      unmerge();
      if (watch.current) { watch.current.phase = "settling"; watch.current.frames = 0; watch.current.poses.clear(); }
    };
    canvas.addEventListener("webglcontextlost", forget);
    return () => { canvas.removeEventListener("webglcontextlost", forget); unmerge(); };
  }, [gl]);

  return (
    <>
      <group ref={source}>{children}</group>
      <group ref={output} />
    </>
  );
}

/**
 * Once the graphics chip has a merged copy's data, the page lets go of its own copy (the real parts
 * stay, to merge from again), halving what a town's merged buildings hold in memory. Bounds are worked
 * out first, since they need the data.
 */
function letGoOnceUploaded(merged: THREE.Group) {
  const free = function (this: THREE.BufferAttribute) { this.array = EMPTY; };
  merged.traverse((object) => {
    const geometry = (object as THREE.Mesh).geometry;
    if (!geometry) return;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    for (const attribute of Object.values(geometry.attributes)) (attribute as THREE.BufferAttribute).onUpload(free);
    geometry.index?.onUpload(free);
  });
}
const EMPTY = new Float32Array(0);
