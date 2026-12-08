"use client";
// The glades in the forest, each with its own landmark, the jetty, the creek crossings and the creeks
// themselves. Landmarks are baked into the hollow's shared meshes (no new draw calls); the creeks and
// pools are one water mesh, the trail-entrance fireflies one point cloud, and the glade names are the
// same small floating signs as the week gates (shown only when you are close).
/* eslint-disable react-hooks/immutability */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { WorldSignHtml } from "@/components/world3d/WorldSignHtml";
import { hash01 } from "@/components/world3d/three-build-utils";
import { waterTex, type Baker, type V3 } from "./ChanceKit";
import { CREEK_HALF, JETTY, alongLine, lineLength, type Glade, type Pool } from "./chance-forest-network";
import type { V2 } from "./chance-layout";

type Ground = (x: number, z: number) => number;
const CAPS = ["#ff6fb5", "#55e6d9", "#ffd36a", "#c084fc", "#7ff5cf"];

/** A big toadstool: pale stem, glowing cap and spots. */
function toadstool(b: Baker, x: number, y: number, z: number, h: number, r: number, cap: string, glowCap = true) {
  b.cyl("white", r * 0.22, r * 0.3, h, 8, [x, y + h / 2, z], { c: "#efe6d8" });
  b.add(glowCap ? "glow" : "white", new THREE.SphereGeometry(r, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().compose(new THREE.Vector3(x, y + h - 0.05, z), new THREE.Quaternion(), new THREE.Vector3(1, 0.62, 1)), cap);
  for (let k = 0; k < 5; k++) { const a = k * 1.3 + x, rr = r * (0.35 + (k % 2) * 0.3); b.sphere("white", r * 0.1, [x + Math.sin(a) * rr, y + h + r * 0.42 - rr * 0.25, z + Math.cos(a) * rr], { c: "#fffaf0" }); }
}

/** A gnarled tree with a broad crown (for the Owl Tree and the Old Oak). */
function bigTree(b: Baker, x: number, y: number, z: number, s: number, seed: number) {
  b.cyl("bark", 1.3 * s, 2 * s, 9 * s, 10, [x, y + 4.5 * s, z], { c: "#a89486" });
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + seed; b.cyl("bark", 0.25 * s, 0.9 * s, 4 * s, 5, [x + Math.sin(a) * 1.9 * s, y + 0.8 * s, z + Math.cos(a) * 1.9 * s], { r: [Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1], c: "#9c8878" }); }
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + seed * 0.7; b.cyl("bark", 0.3 * s, 0.7 * s, 6 * s, 6, [x + Math.sin(a) * 2.4 * s, y + 10 * s, z + Math.cos(a) * 2.4 * s], { r: [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9], c: "#a89486" }); }
  [[0, 15, 0, 6], [4, 12.5, 1, 4.6], [-4, 12.8, -1.5, 4.4], [1, 12, -4, 4.2], [-1.5, 12.4, 4, 4.3]].forEach(([dx, dy, dz, r], k) => b.blob("leaf", r * s, [x + dx * s, y + dy * s, z + dz * s], { c: ["#2f7a52", "#3a8f5c", "#467f3c", "#2c6b55", "#3f9a6a"][(k + seed) % 5], detail: 1, s: [1, 0.72, 1] }));
}

/** A glade's landmark, built at its centre. `ground` gives the floor height. */
export function buildGlade(b: Baker, glade: Glade, ground: Ground) {
  const [x, z] = glade.at, y = ground(x, z), n = glade.id.charCodeAt(0);
  // Every glade: a scatter of flowers and pebbles round its edge.
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + hash01(n, k), r = glade.r - 0.6 - hash01(n * 3, k) * 1.4, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
    if (k % 3) b.blob("moss", 0.16 + hash01(n, k + 9) * 0.1, [px, ground(px, pz) + 0.12, pz], { c: ["#ff7eb6", "#ffd23f", "#ffffff", "#c084fc"][k % 4], detail: 0 });
    else b.blob("stone", 0.3, [px, ground(px, pz) + 0.05, pz], { c: "#9a96ae", detail: 0, s: [1.3, 0.5, 1] });
  }
  switch (glade.landmark) {
    case "mushrooms": {
      for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2, px = x + Math.sin(a) * 3.6, pz = z + Math.cos(a) * 3.6; toadstool(b, px, ground(px, pz), pz, 1 + hash01(k, 2) * 1.3, 0.6 + hash01(k, 3) * 0.5, CAPS[k % CAPS.length]); }
      toadstool(b, x, y, z, 3.2, 1.9, "#ff6fb5", false);
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, px = x + Math.sin(a) * 2.5, pz = z + Math.cos(a) * 2.5; b.sphere("glow", 0.08, [px, ground(px, pz) + 0.1, pz], { c: k % 2 ? "#fff3b0" : "#bff8ff" }); }
      break;
    }
    case "frog-pond": {
      // The pond is water (drawn with the creeks); round it: lily pads, reeds, a little plank dock and a log seat.
      break;
    }
    case "hollow-log": {
      // A huge hollow log you can walk right through, glowing fungi along it.
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y + 1.55, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.5, Math.PI / 2)), new THREE.Vector3(1, 1, 1));
      b.add("bark", new THREE.CylinderGeometry(1.9, 2, 9, 16, 1, true), m, "#a08c7c");
      b.add("timber", new THREE.CylinderGeometry(1.7, 1.8, 9, 16, 1, true).scale(-1, 1, 1), m, "#5a4030");
      b.add("bark", new THREE.RingGeometry(1.7, 2, 16), new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().compose(new THREE.Vector3(0, 4.5, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1))), "#c9b096");
      b.add("bark", new THREE.RingGeometry(1.7, 2, 16), new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().compose(new THREE.Vector3(0, -4.5, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1))), "#c9b096");
      b.at([x, y, z], 0.5, () => {
        b.blob("moss", 1.4, [0.6, 3.4, 0], { c: "#4a8f4f", detail: 0, s: [3, 0.5, 1.1] });
        for (let k = 0; k < 7; k++) b.add("glow", new THREE.SphereGeometry(0.26, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().compose(new THREE.Vector3(-3.6 + k * 1.2, 1.2 + (k % 2) * 0.6, 1.9), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1)), k % 2 ? "#5eead4" : "#f9a8d4");
      });
      break;
    }
    case "jetty": {
      const dx = JETTY.b[0] - JETTY.a[0], dz = JETTY.b[1] - JETTY.a[1], len = Math.hypot(dx, dz), ry = Math.atan2(dx, dz);
      b.at([JETTY.a[0], 0, JETTY.a[1]], ry, () => {
        for (let k = 0; k < Math.round(len / 0.5); k++) b.box("timber", [JETTY.half * 2, 0.14, 0.46], [0, JETTY.deck - 0.05, 0.25 + k * 0.5], { c: k % 3 ? "#8a5a32" : "#6f4527" });
        for (let k = 0; k <= 3; k++) [-1, 1].forEach((sx) => { b.cyl("timber", 0.14, 0.16, 2.8, 6, [sx * (JETTY.half + 0.05), -0.8, 0.4 + k * (len - 0.8) / 3], { c: "#5a3a22" }); });
        [-1, 1].forEach((sx) => b.box("timber", [0.1, 0.1, len - 0.4], [sx * (JETTY.half - 0.05), JETTY.deck + 0.75, len / 2], { c: "#6a4528" }));
        for (let k = 0; k <= 4; k++) [-1, 1].forEach((sx) => b.box("timber", [0.1, 0.8, 0.1], [sx * (JETTY.half - 0.05), JETTY.deck + 0.4, 0.3 + k * (len - 0.6) / 4], { c: "#5a3a22" }));
        // A lantern on the end post, a bucket, a coil of rope and a rod propped on the rail.
        b.box("timber", [0.2, 2.6, 0.2], [JETTY.half - 0.1, JETTY.deck + 1.3, len - 0.2], { c: "#5a3a22" });
        b.box("glow", [0.36, 0.46, 0.36], [JETTY.half - 0.1, JETTY.deck + 2.4, len - 0.2], { c: "#ffc96e" });
        b.cyl("timber", 0.3, 0.24, 0.5, 10, [-0.5, JETTY.deck + 0.27, len - 1.2], { c: "#7a5a3a" });
        b.torus("cloth", 0.32, 0.08, [0.4, JETTY.deck + 0.1, len - 2.4], { r: [Math.PI / 2, 0, 0], seg: 14, c: "#c9a77a" });
        b.cyl("timber", 0.03, 0.05, 3.6, 5, [-JETTY.half + 0.15, JETTY.deck + 1.6, len - 0.9], { r: [0.75, 0, 0], c: "#3a2516" });
      });
      break;
    }
    case "fox-den": {
      b.blob("moss", 3, [x, y - 0.6, z - 1], { c: "#4f7a3c", detail: 1, s: [1.1, 0.62, 0.9] });
      b.blob("stone", 1.5, [x - 1.6, y + 0.3, z - 0.4], { c: "#8f8a80", detail: 0, s: [1.2, 0.8, 1] });
      b.blob("stone", 1.1, [x + 1.7, y + 0.2, z - 0.2], { c: "#9a9488", detail: 0, s: [1, 0.7, 1] });
      // The burrow mouth: a dark hollow under an arch of roots.
      b.add("metal", new THREE.CircleGeometry(0.95, 16, 0, Math.PI), new THREE.Matrix4().makeTranslation(x, y + 0.05, z + 1.6), "#120c08");
      for (let k = 0; k < 4; k++) b.torus("bark", 1.15 + k * 0.08, 0.09, [x, y + 0.05, z + 1.55 - k * 0.05], { arc: Math.PI, seg: 10, r: [0, 0, 0.05 * k], c: "#6a5040" });
      for (let k = 0; k < 16; k++) { const a = hash01(k, 5) * Math.PI * 2, r = 2 + hash01(k, 6) * 2.4, px = x + Math.sin(a) * r, pz = z + 2 + Math.cos(a) * r * 0.6; b.blob("moss", 0.18, [px, ground(px, pz) + 0.06, pz], { c: ["#d97706", "#b45309", "#f59e0b"][k % 3], detail: 0, s: [1.6, 0.3, 1] }); }
      break;
    }
    case "wishing-well": {
      b.cyl("stone", 1.55, 1.65, 1.1, 14, [x, y + 0.55, z], { c: "#a8a3b8", tile: 1.2 });
      b.torus("stone", 1.6, 0.16, [x, y + 1.12, z], { r: [Math.PI / 2, 0, 0], seg: 20, c: "#c4c0d4" });
      b.cyl("glow", 1.3, 1.3, 0.05, 18, [x, y + 0.85, z], { c: "#55e6d9" });
      [-1, 1].forEach((s) => b.box("timber", [0.22, 2.6, 0.22], [x + s * 1.45, y + 1.3, z], { c: "#5a3a22" }));
      b.at([x, y + 2.55, z], 0, () => b.roof(3.6, 2.4, 0, 0.7, "#9c7aa6", "timber", "#6a4528", 0.3));
      b.cyl("timber", 0.12, 0.12, 2.9, 6, [x, y + 2.1, z], { r: [0, 0, Math.PI / 2], c: "#3a2516" });
      b.cyl("timber", 0.22, 0.18, 0.4, 8, [x, y + 1.5, z], { c: "#7a5a3a" });
      for (let k = 0; k < 10; k++) { const a = hash01(k, 7) * Math.PI * 2, r = 1.9 + hash01(k, 8) * 1.2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; b.cyl("gold", 0.14, 0.14, 0.04, 10, [px, ground(px, pz) + 0.04, pz], { r: [hash01(k, 9) * 0.3, 0, 0] }); }
      break;
    }
    case "spinner-stones": {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.3, px = x + Math.sin(a) * 4.4, pz = z + Math.cos(a) * 4.4, hgt = 2.4 + hash01(k, 4) * 1.2;
        b.box("stone", [1.1, hgt, 0.7], [px, ground(px, pz) + hgt / 2 - 0.1, pz], { r: [0, a, (hash01(k, 5) - 0.5) * 0.12], c: "#9a96ae" });
        b.box("glow", [0.14, 0.6, 0.05], [px - Math.sin(a) * 0.37, ground(px, pz) + hgt * 0.62, pz - Math.cos(a) * 0.37], { r: [0, a, 0], c: CAPS[k % CAPS.length] });
        b.blob("moss", 0.5, [px, ground(px, pz) + hgt, pz], { c: "#4a8f4f", detail: 0, s: [1.2, 0.4, 1] });
      }
      // The spinner: a stone table with a four-colour disc and a gold arrow.
      b.cyl("stone", 1.1, 1.3, 1, 10, [x, y + 0.5, z], { c: "#b4b0c8" });
      ["#e8417a", "#f5a524", "#22b8c9", "#8b3fd1"].forEach((c, k) => b.add("white", new THREE.CircleGeometry(1.25, 8, (k / 4) * Math.PI * 2, Math.PI / 2).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(x, y + 1.03, z), c));
      b.cyl("gold", 0.12, 0.12, 0.12, 10, [x, y + 1.1, z]);
      b.box("gold", [0.16, 0.05, 1.1], [x + 0.3, y + 1.12, z + 0.3], { r: [0, Math.PI / 4, 0] });
      break;
    }
    case "berries": {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.4, r = 3.4 + hash01(k, 3) * 1.2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, py = ground(px, pz), s = 0.9 + hash01(k, 4) * 0.5;
        b.blob("leaf", 1.2 * s, [px, py + 0.8 * s, pz], { c: k % 2 ? "#2f7a52" : "#3a8f5c", detail: 1, s: [1.2, 0.85, 1.2] });
        for (let q = 0; q < 9; q++) { const ba = hash01(k * 20 + q, 5) * Math.PI * 2, bh = hash01(k * 20 + q, 6); b.sphere("glow", 0.13, [px + Math.sin(ba) * 1.25 * s, py + (0.5 + bh * 0.9) * s, pz + Math.cos(ba) * 1.25 * s], { c: k % 3 ? "#e11d48" : "#6366f1" }); }
      }
      b.cyl("timber", 0.55, 0.42, 0.5, 12, [x + 0.8, y + 0.25, z + 0.4], { c: "#a0743f" });
      b.torus("timber", 0.5, 0.05, [x + 0.8, y + 0.85, z + 0.4], { arc: Math.PI, seg: 10, r: [0, Math.PI / 2, 0], c: "#7a5a3a" });
      for (let q = 0; q < 8; q++) b.sphere("glow", 0.1, [x + 0.8 + (hash01(q, 1) - 0.5) * 0.6, y + 0.52, z + 0.4 + (hash01(q, 2) - 0.5) * 0.6], { c: "#e11d48" });
      break;
    }
    case "owl-tree": {
      bigTree(b, x, y - 0.2, z, 1, 3);
      // The hollow in the trunk, lit from inside, and a carved owl nest box on a branch.
      b.add("metal", new THREE.CircleGeometry(0.7, 14), new THREE.Matrix4().compose(new THREE.Vector3(x, y + 5.2, z + 1.62), new THREE.Quaternion(), new THREE.Vector3(1, 1.3, 1)), "#120c08");
      b.add("glow", new THREE.CircleGeometry(0.32, 12), new THREE.Matrix4().makeTranslation(x, y + 5.0, z + 1.64), "#ffc46b");
      b.box("timber", [1, 1.2, 0.9], [x + 2.6, y + 8.3, z + 1.2], { c: "#8a5a32" });
      b.cone("timber", 0.4, 0.5, 4, [x + 2.25, y + 9.1, z + 1.2], { r: [0, Math.PI / 4, 0], c: "#6a4528" });
      b.cone("timber", 0.4, 0.5, 4, [x + 2.95, y + 9.1, z + 1.2], { r: [0, Math.PI / 4, 0], c: "#6a4528" });
      [-0.22, 0.22].forEach((dx) => b.cyl("glow", 0.16, 0.16, 0.05, 10, [x + 2.6 + dx, y + 8.5, z + 1.67], { r: [Math.PI / 2, 0, 0], c: "#ffd36a" }));
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.6, px = x + Math.sin(a) * 4.2, pz = z + Math.cos(a) * 4.2; b.box("metal", [0.04, 1.4, 0.04], [px, y + 8.2, pz], { c: "#26262e" }); b.box("glow", [0.3, 0.4, 0.3], [px, y + 7.3, pz], { c: "#ffc46b" }); }
      break;
    }
    case "old-oak": {
      bigTree(b, x, y - 0.2, z, 1.2, 1);
      // A lookout platform round the trunk, with a rail, a ladder and a pennant.
      const py = y + 6.4;
      b.cyl("timber", 3.6, 3.6, 0.3, 14, [x, py, z], { c: "#8a5a32" });
      for (let k = 0; k < 4; k++) b.at([x, 0, z], (k / 4) * Math.PI * 2 + 0.4, () => b.box("timber", [0.24, 0.24, 2.6], [0, py - 1.1, 2.3], { r: [-0.8, 0, 0], c: "#5a3a22" }));
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; if (Math.abs(Math.sin(a / 2)) < 0.15) continue; b.box("timber", [0.1, 1, 0.1], [x + Math.sin(a) * 3.45, py + 0.65, z + Math.cos(a) * 3.45], { c: "#6a4528" }); }
      b.torus("timber", 3.45, 0.06, [x, py + 1.15, z], { r: [Math.PI / 2, 0, 0], seg: 24, c: "#6a4528" });
      for (let k = 0; k < 13; k++) b.box("timber", [1, 0.09, 0.12], [x, y + 0.4 + k * 0.48, z + 3.75], { c: "#7a4e2c" });
      [-0.5, 0.5].forEach((dx) => b.box("timber", [0.12, 6.4, 0.12], [x + dx, y + 3.2, z + 3.75], { c: "#5a3a22" }));
      b.cyl("timber", 0.05, 0.05, 3, 5, [x - 2.8, py + 2, z - 1.4], { c: "#3a2516" });
      b.add("cloth", new THREE.ConeGeometry(0.45, 1.6, 3), new THREE.Matrix4().compose(new THREE.Vector3(x - 2.1, py + 3.1, z - 1.4), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)), new THREE.Vector3(1, 1, 0.2)), "#e8417a");
      break;
    }
  }
}

/** Little extras round a pool: lily pads with glowing flowers, reeds and stones. */
export function buildPoolEdge(b: Baker, pool: Pool, ground: Ground, seed: number, dock = false) {
  const [x, z] = pool.at;
  for (let k = 0; k < 5; k++) { const a = hash01(seed, k) * Math.PI * 2, r = hash01(seed + 3, k) * (pool.r - 0.9); b.add("moss", new THREE.CircleGeometry(0.42, 9, 0.3, Math.PI * 2 - 0.4).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(x + Math.sin(a) * r, ground(x, z) - 0.02, z + Math.cos(a) * r), "#3f9a55"); if (k % 2) b.cone("glow", 0.14, 0.2, 5, [x + Math.sin(a) * r, ground(x, z) + 0.08, z + Math.cos(a) * r], { c: "#ffb3d9" }); }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + hash01(seed, 40 + k), px = x + Math.sin(a) * (pool.r + 0.35), pz = z + Math.cos(a) * (pool.r + 0.35), py = ground(px, pz);
    if (k % 3 === 0) b.blob("stone", 0.38, [px, py, pz], { c: "#8f8ca0", detail: 0, s: [1.3, 0.55, 1] });
    else for (let q = 0; q < 3; q++) b.box("cloth", [0.07, 1.3 + q * 0.3, 0.02], [px + q * 0.12, py + 0.65 + q * 0.15, pz], { r: [0.1 * q, a + q, 0], c: "#6f9a4a" });
  }
  if (dock) {
    // A plank dock and a log seat beside the Frog Pond.
    const a = 2.2, px = x + Math.sin(a) * (pool.r - 0.6), pz = z + Math.cos(a) * (pool.r - 0.6);
    b.at([px, ground(px, pz), pz], a, () => { for (let k = 0; k < 4; k++) b.box("timber", [1.6, 0.1, 0.4], [0, 0.18, -0.6 + k * 0.45], { c: k % 2 ? "#8a5a32" : "#7a4e2c" }); [-0.7, 0.7].forEach((sx) => b.cyl("timber", 0.08, 0.08, 0.8, 5, [sx, -0.1, 0.6], { c: "#5a3a22" })); });
    b.cyl("bark", 0.4, 0.45, 2.4, 8, [x + 3.6, ground(x + 3.6, z - 2.6) + 0.4, z - 2.6], { r: [0, 0.6, Math.PI / 2], c: "#a08c7c" });
  }
}

/** Where a trail crosses a creek: a little arched footbridge, or flat stepping stones. */
export function buildCrossing(b: Baker, at: V2, trailDir: V2, bridge: boolean, ground: Ground) {
  const ry = Math.atan2(trailDir[0], trailDir[1]), y = ground(at[0], at[1]);
  b.at([at[0], y, at[1]], ry, () => {
    if (bridge) {
      for (let k = 0; k < 9; k++) { const t = k / 8, zz = -2.2 + t * 4.4, h = 0.25 + Math.sin(t * Math.PI) * 0.45; b.box("timber", [2.4, 0.12, 0.5], [0, h, zz], { r: [-Math.cos(t * Math.PI) * 0.35, 0, 0], c: k % 2 ? "#8a5a32" : "#7a4e2c" }); }
      [-1.15, 1.15].forEach((sx) => { for (let k = 0; k < 4; k++) { const t = k / 3; b.box("timber", [0.1, 0.8, 0.1], [sx, 0.65 + Math.sin(t * Math.PI) * 0.45, -2 + t * 4], { c: "#5a3a22" }); } b.torus("timber", 2.1, 0.05, [sx, 0.55, 0], { arc: Math.PI, seg: 10, r: [0, Math.PI / 2, 0], s: [1, 0.55, 1], c: "#6a4528" }); });
    } else {
      for (let k = 0; k < 5; k++) b.blob("stone", 0.48 + hash01(k, at[0]) * 0.12, [(hash01(k, 2) - 0.5) * 0.5, 0.02, -2 + k], { c: k % 2 ? "#b4b0c8" : "#a29fb5", detail: 0, s: [1.2, 0.32, 1] });
    }
  });
}

/* ───────────── Creeks and pools: one water mesh ───────────── */

/** The creeks (thin ribbons, a little wider at the river) and every pool, merged, laid just over the ground. */
export function ForestWater({ creeks, pools, ground }: { creeks: readonly V2[][]; pools: readonly Pool[]; ground: Ground }) {
  const tex = useMemo(() => { const t = waterTex(false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }, []);
  const geo = useMemo(() => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    creeks.forEach((pts) => {
      const total = lineLength(pts), n = Math.max(2, Math.ceil(total / 1.2) + 1), base = pos.length / 3;
      for (let i = 0; i < n; i++) {
        const s = (i / (n - 1)) * total, { p, dir } = alongLine(pts, s), w = CREEK_HALF * (1 + 0.8 * (1 - s / total) ** 3), nx = -dir[1], nz = dir[0];
        [-1, 1].forEach((side) => { const x = p[0] + nx * side * w, z = p[1] + nz * side * w; pos.push(x, Math.max(ground(x, z), ground(p[0], p[1])) + 0.16, z); uv.push(s / 6, side > 0 ? 0.6 : 0.4); });
        if (i < n - 1) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
    });
    pools.forEach(({ at, r }) => {
      const base = pos.length / 3, seg = 22, y = ground(at[0], at[1]) + 0.18;
      pos.push(at[0], y, at[1]); uv.push(0.5, 0.5);
      for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2, rr = r * (1 + Math.sin(a * 3 + at[0]) * 0.08); pos.push(at[0] + Math.sin(a) * rr, y, at[1] + Math.cos(a) * rr); uv.push(0.5 + Math.sin(a) * 0.3, 0.5 + Math.cos(a) * 0.3); if (k < seg) idx.push(base, base + 1 + k, base + 2 + k); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }, [creeks, pools, ground]);
  useEffect(() => () => { geo.dispose(); tex.dispose(); }, [geo, tex]);
  useFrame((_, d) => { tex.offset.x -= d * 0.08; });
  return <mesh geometry={geo}><meshStandardMaterial map={tex} emissiveMap={tex} emissive="#3fe3e6" emissiveIntensity={1.1} roughness={0.08} metalness={0.35} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-8} /></mesh>;
}

/* ───────────── Fireflies at the trail entrances: one point cloud ───────────── */

const FLY_VERTEX = `attribute float aPhase;attribute vec3 color;uniform float uTime;varying vec3 vColor;varying float vA;
void main(){vec3 p=position;p.x+=sin(uTime*.7+aPhase*6.)*.9;p.y+=sin(uTime*1.1+aPhase*11.)*.5;p.z+=cos(uTime*.6+aPhase*7.)*.9;
vec4 mv=modelViewMatrix*vec4(p,1.);vA=.35+.65*max(0.,sin(uTime*2.6+aPhase*20.));gl_PointSize=mv.z<-.5?min(34.,1.3*(260./-mv.z)*(.6+.4*vA)):0.;gl_Position=projectionMatrix*mv;vColor=color;}`;
const FLY_FRAGMENT = `varying vec3 vColor;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d);a=a*a;gl_FragColor=vec4(vColor*(1.5+2.*smoothstep(.18,0.,d)),a*vA);}`;

/** A small swarm of fireflies over each spot (a trail entrance). */
export function FireflyClusters({ spots, per = 14, ground }: { spots: readonly V2[]; per?: number; ground: Ground }) {
  const geo = useMemo(() => {
    const n = spots.length * per, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ph = new Float32Array(n), c = new THREE.Color();
    spots.forEach(([x, z], s) => { for (let k = 0; k < per; k++) { const i = s * per + k, a = hash01(i, 1) * Math.PI * 2, r = hash01(i, 2) * 2.2; pos.set([x + Math.sin(a) * r, ground(x, z) + 0.6 + hash01(i, 3) * 2.4, z + Math.cos(a) * r], i * 3); c.set(["#ffe58a", "#bfffe0", "#ffd36a"][k % 3]); col.set([c.r, c.g, c.b], i * 3); ph[i] = hash01(i, 4); } });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("aPhase", new THREE.BufferAttribute(ph, 1));
    return g;
  }, [spots, per, ground]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, d) => { uniforms.uTime.value += d; });
  return spots.length ? <points geometry={geo} frustumCulled={false}><shaderMaterial uniforms={uniforms} vertexShader={FLY_VERTEX} fragmentShader={FLY_FRAGMENT} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points> : null;
}

/* ───────────── Place signs: the glade names and the closed stair ───────────── */

/** A small floating name card over a place, shown only when you are close (like the week gate signs). */
export function PlaceSign({ at, title, note, colour = "#f0abfc", range = 30 }: { at: V3; title: string; note?: string; colour?: string; range?: number }) {
  const anchor = useRef<THREE.Group>(null), card = useRef<HTMLDivElement>(null);
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => { if (anchor.current && card.current) card.current.style.display = camera.position.distanceTo(anchor.current.getWorldPosition(p)) < range ? "block" : "none"; });
  return (
    <group ref={anchor} position={at}>
      <WorldSignHtml center position={[0, 0, 0]} distanceFactor={26}>
        <div ref={card} style={{ display: "none", minWidth: 150, border: `2px solid ${colour}`, borderRadius: 12, background: "rgba(23,17,27,0.9)", color: "#ffe4e6", padding: "6px 12px", textAlign: "center", fontFamily: "ui-rounded, system-ui, sans-serif", fontWeight: 900, pointerEvents: "none" }}>
          <div style={{ fontSize: 15 }}>{title}</div>
          {note ? <div style={{ fontSize: 12, color: "#fecdd3", marginTop: 2 }}>{note}</div> : null}
        </div>
      </WorldSignHtml>
    </group>
  );
}
