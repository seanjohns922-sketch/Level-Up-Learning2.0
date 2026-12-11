import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { HairStyle, HatStyle } from "@/components/avatar/StudentAvatar";

/**
 * Chunky sculpted explorer hair: big smooth clumps that read clearly at a distance. Every style is a
 * few simple parts (a close cap so no scalp shows, then locks, blobs, spikes and tails) merged into
 * one mesh, built once per style and shared by every explorer wearing it.
 *
 * Head space: centre (0, 1.12, -0.012), radii .36 / .385 / .325. `theta` is measured from the crown;
 * `phi` runs around the head (pi/2 = the face, 0 = the explorer's left, -pi/2 = the back).
 */

const C = new THREE.Vector3(0, 1.12, -0.012);
const R = new THREE.Vector3(0.36, 0.385, 0.325);
export const surface = (theta: number, phi: number, k = 1) => new THREE.Vector3(
  C.x + R.x * k * Math.sin(theta) * Math.cos(phi),
  C.y + R.y * k * Math.cos(theta),
  C.z + R.z * k * Math.sin(theta) * Math.sin(phi),
);
export const FRONT = Math.PI / 2;
export const BACK = -Math.PI / 2;

export type Lock = { from: readonly number[]; to: readonly number[]; width: number; lift?: number; curl?: number; thick?: number; base?: number };

/** A rounded tube lying along the head from `from` to `to` ([theta, phi]), fat in the middle with a soft tip. */
export function lock({ from, to, width, lift = 0.07, curl = 0.05, thick = 0.07, base = 1.03 }: Lock) {
  const steps = 16, sides = 12, centres: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const k = base + lift * Math.sin(Math.PI * Math.min(1, t * 1.25)) + curl * t ** 3;
    centres.push(surface(THREE.MathUtils.lerp(from[0], to[0], t), THREE.MathUtils.lerp(from[1], to[1], t), k));
  }
  const positions: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, p = centres[i];
    const tangent = centres[Math.min(steps, i + 1)].clone().sub(centres[Math.max(0, i - 1)]).normalize();
    const normal = p.clone().sub(C).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, normal).normalize();
    normal.crossVectors(side, tangent).normalize();
    const taper = Math.sin(Math.PI * 0.5 * Math.min(1, t * 3 + 0.35)) * Math.sqrt(Math.max(0, 1 - t ** 2.4)) + 0.01;
    for (let a = 0; a <= sides; a++) {
      const ang = (a / sides) * Math.PI * 2;
      const q = p.clone().addScaledVector(side, Math.cos(ang) * width * taper).addScaledVector(normal, Math.sin(ang) * thick * taper);
      positions.push(q.x, q.y, q.z);
    }
  }
  const indices: number[] = [], row = sides + 1;
  for (let i = 0; i < steps; i++) for (let a = 0; a < sides; a++) {
    const v = i * row + a;
    indices.push(v, v + row, v + 1, v + 1, v + row, v + row + 1);
  }
  return build(positions, indices);
}

/** A squashed ball sitting on the head, flattened along the head's surface normal. */
export function blob(theta: number, phi: number, radius: number, k = 1.0, squash = 0.75) {
  const g = new THREE.SphereGeometry(1, 14, 10);
  const p = surface(theta, phi, k);
  const normal = p.clone().sub(C).normalize();
  g.scale(radius, radius, radius * squash);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal));
  g.translate(p.x, p.y, p.z);
  return g;
}

/**
 * A close cap so no scalp shows between clumps. lowFront / lowSide / lowBack are the hairline heights;
 * `flare` pushes the lower edge out (a bob); a smaller `frontCurve` lifts the hairline sooner towards
 * the face. The edge rolls under so it reads as thick hair, not a paper shell.
 */
export function cap(lowFront: number, lowSide: number, lowBack: number, k = 1.03, flare = 0, frontCurve = 1.2) {
  const body = 22, rim = 5, rings = body + rim, segments = 64, positions: number[] = [], indices: number[] = [];
  for (let r = 0; r <= rings; r++) for (let s = 0; s <= segments; s++) {
    const phi = (s / segments) * Math.PI * 2;
    const front = Math.max(0, Math.sin(phi)), back = Math.max(0, -Math.sin(phi));
    const line = front > 0 ? THREE.MathUtils.lerp(lowSide, lowFront, front ** frontCurve) : THREE.MathUtils.lerp(lowSide, lowBack, back ** 1.1);
    const thetaMax = Math.acos(THREE.MathUtils.clamp((line - C.y) / R.y, -1, 1));
    let p: THREE.Vector3;
    if (r <= body) {
      const t = r / body;
      p = surface(thetaMax * t, phi, k + flare * t ** 4);
    } else {
      const u = (r - body) / rim;
      p = surface(thetaMax + 0.04 * Math.sin(Math.PI * u), phi, k + flare - 0.055 * (1 - Math.cos(Math.PI * u)) / 2);
    }
    positions.push(p.x, p.y, p.z);
  }
  for (let r = 0; r < rings; r++) for (let s = 0; s < segments; s++) {
    const a = r * (segments + 1) + s, b = a + segments + 1;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return build(positions, indices);
}

/** A soft cone standing off the scalp, leaning down the head (and round it by `twist`) so it sweeps. */
export function spike(theta: number, phi: number, length: number, radius: number, lean = 0.35, twist = 0) {
  const profile = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    return new THREE.Vector2(radius * Math.sqrt(Math.max(0, 1 - t)) * (1 - 0.15 * t) + 0.004, t * length);
  });
  const g = new THREE.LatheGeometry(profile, 12);
  const root = surface(theta, phi, 0.98);
  const normal = root.clone().sub(C).normalize();
  const down = surface(theta + 0.3, phi + twist, 1).sub(surface(theta, phi, 1)).normalize();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal.lerp(down, lean).normalize()));
  g.translate(root.x, root.y, root.z);
  return g;
}

/** A tapered tube along `points` (head space); `radius(t)` sets its thickness from root (0) to tip (1). */
export function tail(points: THREE.Vector3[], radius: (t: number) => number, segments = 32) {
  const path = new THREE.CatmullRomCurve3(points);
  const radial = 14;
  const geometry = new THREE.TubeGeometry(path, segments, 1, radial, false);
  const pos = geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / (radial + 1)) / segments, centre = path.getPointAt(Math.min(1, t));
    const v = new THREE.Vector3().fromBufferAttribute(pos, i).sub(centre).multiplyScalar(radius(t)).add(centre);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  return { geometry, path };
}

/** A hair tie (or bead) ring around `path` at `t`. */
export function band(path: THREE.Curve<THREE.Vector3>, t: number, radius: number, thickness = 0.02) {
  const g = new THREE.TorusGeometry(radius, thickness, 10, 22);
  g.lookAt(path.getTangentAt(t));
  const at = path.getPointAt(t);
  g.translate(at.x, at.y, at.z);
  return g;
}

function build(positions: number[], indices: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  return g;
}

/** Evenly spaced angles from start to end inclusive. */
export const around = (count: number, start: number, end: number) =>
  Array.from({ length: count }, (_, i) => start + ((end - start) * i) / Math.max(1, count - 1));

type Builder = () => THREE.BufferGeometry[];

function swept(): THREE.BufferGeometry[] {
  return [
    cap(1.38, 1.17, 1.02),
    ...([
      { from: [0.2, 2.4], to: [1.15, 0.95], width: 0.17 }, { from: [0.3, 2.2], to: [1.2, 1.25], width: 0.16, lift: 0.085 },
      { from: [0.45, 2.1], to: [1.15, 1.6], width: 0.14, curl: 0.07 }, { from: [0.4, 2.4], to: [1.0, 2.05], width: 0.12 },
      { from: [0.6, 0.4], to: [1.3, 0.3], width: 0.13 }, { from: [0.6, 2.75], to: [1.3, 2.9], width: 0.13 },
      ...around(7, 3.2, 5.9).map((phi, i) => ({ from: [0.15 + (i % 2) * 0.1, phi], to: [1.85, phi - 0.06], width: 0.2, lift: 0.05, thick: 0.08 })),
    ] as Lock[]).map(lock),
  ];
}

function spiky(): THREE.BufferGeometry[] {
  return [
    cap(1.37, 1.17, 1.04, 1.04),
    spike(0.05, 0, 0.2, 0.11, 0.1),
    ...around(6, 0, Math.PI * 2 * (5 / 6)).map(phi => spike(0.4, phi + 0.3, 0.2, 0.11, 0.35)),
    ...around(10, 0, Math.PI * 2 * (9 / 10)).map(phi => spike(0.82, phi, 0.17, 0.1, Math.sin(phi) > 0.4 ? 0.75 : 0.6, Math.sin(phi) > 0.4 ? 0.4 : 0)),
    ...around(7, 3.3, 6.1).map(phi => spike(1.2, phi, 0.13, 0.1, 0.85)),
  ];
}

function fluffy(): THREE.BufferGeometry[] {
  return [
    cap(1.42, 1.15, 1.0, 1.05),
    ...around(10, 0, Math.PI * 2 * 0.9).map((phi, i) => blob((Math.sin(phi + FRONT - 1.6) > 0.6 ? 0.78 : 0.98) + (i % 2) * 0.12, phi + (FRONT - 1.6), 0.15, 1.04)),
    ...around(7, 0, Math.PI * 2 * (6 / 7)).map(phi => blob(0.5, phi + 0.3, 0.17, 1.08)),
    blob(0.05, 0, 0.18, 1.1),
    ...around(6, 3.3, 6.0).map(phi => blob(1.45, phi, 0.15, 1.0)),
    ...around(4, 1.15, 2.0).map((phi, i) => blob(0.98 + (i % 2) * 0.04, phi, 0.1, 1.04)),
  ];
}

function curls(): THREE.BufferGeometry[] {
  return [
    cap(1.36, 1.12, 0.98, 1.08),
    ...[0.15, 0.5, 0.85, 1.2, 1.5].flatMap((theta, r) => {
      const count = Math.max(1, Math.round(16 * Math.sin(theta) + 2));
      return around(count, 0, Math.PI * 2 * ((count - 1) / count))
        .filter(phi => !(theta > 1.05 && Math.sin(phi + r * 0.3) > 0.55))
        .map((phi, i) => blob(theta, phi + r * 0.3, 0.105 + (0.02 * ((i * 7 + r * 3) % 3)) / 2, 1.2, 0.9));
    }),
  ];
}

function bob(): THREE.BufferGeometry[] {
  return [
    cap(1.36, 0.9, 0.9, 1.08, 0.16, 0.45),
    ...around(6, 1.05, 2.1).map(phi => lock({ from: [0.35, phi], to: [1.15, phi], width: 0.1, lift: 0.07, curl: 0, thick: 0.06, base: 1.06 })),
    ...around(14, 2.75, 0.4 + Math.PI * 2).map((phi, i) => lock({ from: [0.22 + (i % 2) * 0.08, phi], to: [2.12, phi], width: 0.13, lift: 0.06, curl: 0.18, thick: 0.055, base: 1.09 })),
  ];
}

function ponytail(): THREE.BufferGeometry[] {
  const tie = surface(0.95, BACK, 1.02);
  const { geometry, path } = tail([
    tie, new THREE.Vector3(0, tie.y + 0.05, tie.z - 0.13), new THREE.Vector3(0, tie.y - 0.1, tie.z - 0.26),
    new THREE.Vector3(0, 1.0, tie.z - 0.26), new THREE.Vector3(0, 0.84, tie.z - 0.17),
  ], t => 0.03 + 0.1 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.12)) ** 0.8);
  // Every section sweeps from the hairline back to the tie, so the head reads as pulled-back hair.
  const toTie = (theta: number, phi: number, width: number) => lock({
    from: [theta, phi], to: [0.95, phi > FRONT || phi < BACK ? BACK + Math.PI * 2 : BACK], width, lift: 0.035, curl: -0.02, thick: 0.05,
  });
  return [
    cap(1.4, 1.14, 1.0, 1.035),
    geometry,
    band(path, 0.06, 0.055, 0.022),
    ...around(8, 0.6, 2.55).map(phi => toTie(0.78 + 0.4 * Math.abs(Math.cos(phi)), phi, 0.14)),
    toTie(1.35, 0.1, 0.14), toTie(1.35, Math.PI - 0.1, 0.14),
    ...around(5, 3.6, 5.8).map(phi => toTie(1.6, phi, 0.15)),
  ];
}

/** A close crop: just the cap. */
const buzz: Builder = () => [cap(1.4, 1.16, 1.0, 1.015)];

/**
 * Every hairstyle's builder. Styles not yet sculpted borrow the nearest finished shape (STAND_INS)
 * until their own is built, so no explorer is ever bald by accident.
 */
const BUILDERS: Partial<Record<HairStyle, Builder>> = { swept, spiky, fluffy, curls, bob, ponytail, buzz };
const STAND_INS: Partial<Record<HairStyle, HairStyle>> = {
  short: "swept", tuft: "spiky", sidepart: "swept", afro: "curls", long: "bob", pigtails: "ponytail", bun: "ponytail",
  braids: "ponytail", fade: "buzz", locs: "curls", twists: "curls", waves: "swept", curlyPony: "ponytail", spaceBuns: "ponytail",
  mohawk: "spiky", longCurls: "curls", messy: "fluffy", halfUp: "bob",
};
/** Hairstyles still wearing a stand-in shape. */
export const PENDING_STYLES = Object.keys(STAND_INS) as HairStyle[];

/** Hats that sit down over the hair; crowns and helmets leave the hairstyle as it is. */
export const hatCoversHair = (hat: HatStyle) => hat !== "none" && hat !== "crown" && hat !== "astronaut";

const cache = new Map<string, THREE.BufferGeometry | null>();

/**
 * One merged mesh for a hairstyle, shared by every explorer wearing it (never dispose it). Under a
 * covering hat the hair above the brim is pressed down so it tucks inside the hat instead of poking
 * through. Bald returns null.
 */
export function chunkyHairGeometry(style: HairStyle, hat: HatStyle = "none") {
  const covered = hatCoversHair(hat);
  const key = `${style}:${covered ? "hat" : "open"}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  const builder = BUILDERS[style] ?? BUILDERS[STAND_INS[style] ?? "swept"]!;
  let geometry: THREE.BufferGeometry | null = null;
  if (style !== "bald") {
    const parts = builder();
    parts.forEach(p => { p.deleteAttribute("uv"); p.deleteAttribute("normal"); });
    geometry = mergeGeometries(parts, false);
    parts.forEach(p => p.dispose());
    if (covered) pressUnderHat(geometry);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }
  cache.set(key, geometry);
  return geometry;
}

/** Squashes everything above the hat brim down into the hat's crown. */
function pressUnderHat(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y <= 1.24) continue;
    const amount = Math.min(1, (y - 1.24) / 0.16);
    p.setXYZ(i, p.getX(i) * (1 - 0.2 * amount), 1.24 + (y - 1.24) * 0.25, (p.getZ(i) - C.z) * (1 - 0.18 * amount) + C.z);
  }
  p.needsUpdate = true;
}
