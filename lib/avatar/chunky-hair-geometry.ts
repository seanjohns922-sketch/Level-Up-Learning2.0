import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { HairStyle, HatStyle } from "@/lib/avatar/outfit";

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
const surface = (theta: number, phi: number, k = 1) => new THREE.Vector3(
  C.x + R.x * k * Math.sin(theta) * Math.cos(phi),
  C.y + R.y * k * Math.cos(theta),
  C.z + R.z * k * Math.sin(theta) * Math.sin(phi),
);
const FRONT = Math.PI / 2;
const BACK = -Math.PI / 2;

type Taper = (t: number) => number;
type Lock = { from: readonly number[]; to: readonly number[]; width: number; lift?: number; curl?: number; thick?: number; base?: number };

/** Lengthwise thickness of a lock: fat in the middle with a soft tip. */
const lockTaper: Taper = t => Math.sin(Math.PI * 0.5 * Math.min(1, t * 3 + 0.35)) * Math.sqrt(Math.max(0, 1 - t ** 2.4)) + 0.01;
/** Lengthwise thickness of hanging hair: full right down to a rounded tip. */
const hangTaper: Taper = t => 0.8 + 0.2 * Math.min(1, t * 4) - 0.8 * t ** 8 + 0.02;
const fromCentre = (p: THREE.Vector3) => p.clone().sub(C).normalize();
/** Away from the head; below its centre, straight out sideways so hanging hair lies flat down the back. */
const awayFromHead = (p: THREE.Vector3) => new THREE.Vector3(p.x - C.x, Math.max(0, p.y - C.y), p.z - C.z).normalize();

/**
 * A flattened tube through `centres`: `width` across the hair and `thick` off the head (along
 * `normalOf`), both scaled lengthwise by `taper`.
 */
function ribbon(centres: THREE.Vector3[], width: number, thick: number, taper: Taper, normalOf = fromCentre, sides = 12) {
  const steps = centres.length - 1, positions: number[] = [];
  centres.forEach((p, i) => {
    const t = i / steps;
    const tangent = centres[Math.min(steps, i + 1)].clone().sub(centres[Math.max(0, i - 1)]).normalize();
    const normal = normalOf(p);
    const side = new THREE.Vector3().crossVectors(tangent, normal).normalize();
    normal.crossVectors(side, tangent).normalize();
    for (let a = 0; a <= sides; a++) {
      const ang = (a / sides) * Math.PI * 2;
      const q = p.clone().addScaledVector(side, Math.cos(ang) * width * taper(t)).addScaledVector(normal, Math.sin(ang) * thick * taper(t));
      positions.push(q.x, q.y, q.z);
    }
  });
  const indices: number[] = [], row = sides + 1;
  for (let i = 0; i < steps; i++) for (let a = 0; a < sides; a++) {
    const v = i * row + a;
    indices.push(v, v + row, v + 1, v + 1, v + row, v + row + 1);
  }
  return build(positions, indices);
}

/** A rounded tube lying along the head from `from` to `to` ([theta, phi]), fat in the middle with a soft tip. */
function lock({ from, to, width, lift = 0.07, curl = 0.05, thick = 0.07, base = 1.03 }: Lock) {
  const steps = 16, centres: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const k = base + lift * Math.sin(Math.PI * Math.min(1, t * 1.25)) + curl * t ** 3;
    centres.push(surface(THREE.MathUtils.lerp(from[0], to[0], t), THREE.MathUtils.lerp(from[1], to[1], t), k));
  }
  return ribbon(centres, width, thick, lockTaper);
}

/** A broad clump of hair hanging through `points` (head space), lying flat against the head and back. */
function strand(points: THREE.Vector3[], width: number, thick: number) {
  return ribbon(new THREE.CatmullRomCurve3(points).getSpacedPoints(18), width, thick, hangTaper, awayFromHead, 10);
}

/** A ball (a bun or a curl) centred at `at`, squashed by `squash` along `axis`. */
function ball(at: THREE.Vector3, radius: number, squash = 1, axis = new THREE.Vector3(0, 1, 0)) {
  const g = new THREE.SphereGeometry(1, 12, 9);
  g.scale(radius, radius, radius * squash);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis.clone().normalize()));
  g.translate(at.x, at.y, at.z);
  return g;
}

/** A squashed ball sitting on the head, flattened along the head's surface normal. */
function blob(theta: number, phi: number, radius: number, k = 1.0, squash = 0.75) {
  const p = surface(theta, phi, k);
  return ball(p, radius, squash, fromCentre(p));
}

/**
 * A close cap so no scalp shows between clumps. lowFront / lowSide / lowBack are the hairline heights;
 * `flare` pushes the lower edge out (a bob); a smaller `frontCurve` lifts the hairline sooner towards
 * the face; `puff` swells the crown (an afro). The edge tucks in softly so it never reads as a helmet rim.
 */
function cap(lowFront: number, lowSide: number, lowBack: number, k = 1.03, flare = 0, frontCurve = 1.2, puff = 0) {
  const hairline = (phi: number) => {
    const front = Math.max(0, Math.sin(phi)), back = Math.max(0, -Math.sin(phi));
    return front > 0 ? THREE.MathUtils.lerp(lowSide, lowFront, front ** frontCurve) : THREE.MathUtils.lerp(lowSide, lowBack, back ** 1.1);
  };
  return shell(hairline, k, { flare, puff, edge: 0.025 });
}

/**
 * A close crop with a natural hairline: straight across the forehead, down at the temple into a
 * sideburn, up and over the ear, then down to a tidy nape. It hugs the scalp like a close shave, so it
 * reads as short hair, not a cap.
 */
function crop(k = 1.006) {
  // Hairline heights going round from the middle of the forehead (0) to the back of the neck (pi).
  const points: [number, number][] = [[0, 1.385], [0.72, 1.375], [0.95, 1.13], [1.25, 1.1], [1.57, 1.22], [1.85, 1.02], [Math.PI, 0.97]];
  const hairline = (phi: number) => {
    const away = Math.abs(Math.atan2(Math.sin(phi - FRONT), Math.cos(phi - FRONT)));
    const i = Math.max(0, points.findIndex(([at]) => at >= away) - 1);
    const [a0, h0] = points[i], [a1, h1] = points[i + 1];
    return THREE.MathUtils.lerp(h0, h1, THREE.MathUtils.smoothstep(away, a0, a1));
  };
  return shell(hairline, k, { edge: 0.006 });
}

/** A shell over the scalp down to `hairline(phi)` (a height), its edge tucked in by `edge`. */
function shell(hairline: (phi: number) => number, k: number, { flare = 0, puff = 0, edge }: { flare?: number; puff?: number; edge: number }) {
  const body = 22, rim = 5, rings = body + rim, segments = 64, positions: number[] = [], indices: number[] = [];
  for (let r = 0; r <= rings; r++) for (let s = 0; s <= segments; s++) {
    const phi = (s / segments) * Math.PI * 2;
    const thetaMax = Math.acos(THREE.MathUtils.clamp((hairline(phi) - C.y) / R.y, -1, 1));
    let p: THREE.Vector3;
    if (r <= body) {
      const t = r / body;
      p = surface(thetaMax * t, phi, k + flare * t ** 4 + puff * (1 - t ** 4));
    } else {
      const u = (r - body) / rim;
      p = surface(thetaMax + (edge * 0.75) * Math.sin(Math.PI * u), phi, k + flare - edge * (1 - Math.cos(Math.PI * u)) / 2);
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
function spike(theta: number, phi: number, length: number, radius: number, lean = 0.35, twist = 0) {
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
function tail(points: THREE.Vector3[], radius: (t: number) => number, segments = 32, radial = 14) {
  const path = new THREE.CatmullRomCurve3(points);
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
function band(path: THREE.Curve<THREE.Vector3>, t: number, radius: number, thickness = 0.02) {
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
const around = (count: number, start: number, end: number) =>
  Array.from({ length: count }, (_, i) => start + ((end - start) * i) / Math.max(1, count - 1));

/** A point at height `y`, `k` head radii out in direction `phi`: where hair hangs below the head. */
const beside = (phi: number, y: number, k: number) =>
  new THREE.Vector3(C.x + R.x * k * Math.cos(phi), y, C.z + R.z * k * Math.sin(phi));

/** The point `k` head radii out from the centre, in the direction `v` (measured from the centre). */
const onHead = (v: THREE.Vector3, k: number) => {
  const u = new THREE.Vector3(v.x / R.x, v.y / R.y, v.z / R.z).normalize();
  return new THREE.Vector3(C.x + R.x * k * u.x, C.y + R.y * k * u.y, C.z + R.z * k * u.z);
};

/** A lock combed straight across the scalp between two points on it, the shortest way over the head. */
function combed(from: THREE.Vector3, to: THREE.Vector3, width: number, lift = 0.04, thick = 0.055) {
  const a = from.clone().sub(C), b = to.clone().sub(C);
  const centres = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16;
    return onHead(a.clone().lerp(b, t), 1.03 + lift * Math.sin(Math.PI * Math.min(1, t * 1.25)));
  });
  return ribbon(centres, width, thick, lockTaper);
}

/** The left/right mirror of a direction round the head. */
const mirror = (phi: number) => Math.PI - phi;

/** Locks combed flat from where they start to a tie at `to` ([theta, phi]), taking the short way round. */
const combTo = (to: readonly number[]) => (theta: number, phi: number, width: number) => {
  const turn = Math.PI * 2;
  return lock({ from: [theta, phi], to: [to[0], to[1] + turn * Math.round((phi - to[1]) / turn)], width, lift: 0.035, curl: -0.02, thick: 0.05 });
};

/** A hanging clump's path: from `from` on the scalp, over the head at direction `phi`, down to height `bottom`. */
const fall = (phi: number, from: number, bottom: number, out = 1.12) => [
  surface(from, phi, 1.0), surface((from + 1.6) / 2, phi, 1.08), surface(1.6, phi, out), beside(phi, (1.04 + bottom) / 2, out + 0.01), beside(phi, bottom, out),
];

/** A plait: squashed links tilting left then right down `points`, finished with a tie and a short tuft. */
function braid(points: THREE.Vector3[], links: number, size: number) {
  const path = new THREE.CatmullRomCurve3(points);
  const parts = Array.from({ length: links }, (_, i) => {
    const t = ((i + 0.5) / links) * 0.84, s = size * (1 - 0.3 * t), lean = i % 2 ? 0.55 : -0.55;
    const at = path.getPointAt(t), along = path.getTangentAt(t), out = awayFromHead(at);
    const across = new THREE.Vector3().crossVectors(along, out).normalize();
    const g = new THREE.SphereGeometry(1, 12, 8);
    g.scale(s * 0.8, s * 1.2, s * 0.7);
    g.rotateZ(lean);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(across, along, out.crossVectors(across, along)));
    at.addScaledVector(across, s * 0.3 * Math.sign(lean));
    g.translate(at.x, at.y, at.z);
    return g;
  });
  const end = Array.from({ length: 6 }, (_, i) => path.getPointAt(0.86 + (0.14 * i) / 5));
  return [...parts, band(path, 0.86, size * 0.55, size * 0.25), ribbon(end, size * 0.7, size * 0.55, t => Math.sqrt(Math.max(0, 1 - t ** 1.5)) + 0.02, awayFromHead, 10)];
}

/** A bun of hair at `at`, with a tie round its base where it meets the head. */
function bun(at: THREE.Vector3, radius: number) {
  const up = fromCentre(at), base = at.clone().addScaledVector(up, -radius * 0.7);
  const tie = new THREE.TorusGeometry(radius * 0.62, radius * 0.16, 10, 22);
  tie.lookAt(up);
  tie.translate(base.x, base.y, base.z);
  return [ball(at, radius, 0.85, up), tie];
}

/** A two-strand twist: two thin ropes wound round each other, standing out from the scalp. */
function twist(theta: number, phi: number, length: number, radius: number, lean: number) {
  const root = surface(theta, phi, 0.98), up = fromCentre(root);
  const down = surface(theta + 0.3, phi, 1).sub(surface(theta, phi, 1)).normalize();
  const along = up.clone().lerp(down, lean).normalize();
  const across = new THREE.Vector3().crossVectors(along, up).normalize(), over = new THREE.Vector3().crossVectors(across, along);
  return [0, Math.PI].map(start => tail(Array.from({ length: 11 }, (_, i) => {
    const t = i / 10, turn = start + t * Math.PI * 3, r = radius * 0.4 * (1 - 0.3 * t);
    return root.clone().addScaledVector(along, length * t).addScaledVector(across, Math.cos(turn) * r).addScaledVector(over, Math.sin(turn) * r);
  }), t => radius * 0.6 * Math.sqrt(Math.max(0, 1 - t ** 6)) + 0.004, 12, 7).geometry);
}

/** A corkscrew ringlet hanging from `top` down to `foot`, coiling round the line between them. */
function ringlet(top: THREE.Vector3, foot: THREE.Vector3, radius: number, turns: number) {
  const out = awayFromHead(foot), across = new THREE.Vector3().crossVectors(foot.clone().sub(top), out).normalize();
  const points = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24, r = radius * Math.min(1, t * 3), turn = t * turns * Math.PI * 2;
    return top.clone().lerp(foot, t).addScaledVector(across, Math.cos(turn) * r).addScaledVector(out, Math.sin(turn) * r * 0.8);
  });
  return tail(points, t => radius * (0.95 - 0.35 * t) * Math.sqrt(Math.max(0, 1 - t ** 6)) + 0.006, 30, 8).geometry;
}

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
  const toTie = combTo([0.95, BACK]);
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
const buzz: Builder = () => [crop()];

/** A neat short cut: soft locks combed down from the crown over a short straight fringe. */
function short(): THREE.BufferGeometry[] {
  return [
    crop(1.03),
    // A soft fringe brushed a little to one side, its locks ending at slightly different lengths.
    ...around(5, 1.12, 2.02).map((phi, i) => lock({ from: [0.3, phi + 0.25], to: [0.9 + 0.05 * (i % 2), phi - 0.05], width: 0.14, lift: 0.055, curl: 0.01, thick: 0.05 })),
    ...around(11, 2.45, 0.69 + Math.PI * 2).map(phi => lock({
      from: [0.28, phi], to: [1.25 + 0.4 * Math.max(0, -Math.sin(phi)), phi], width: 0.17, lift: 0.04, curl: 0, thick: 0.05,
    })),
  ];
}

/** Short and tidy with one chunky tuft flicking up off the front. */
function tuft(): THREE.BufferGeometry[] {
  return [
    crop(1.03),
    // The quiff: three thick locks rising up and back off the forehead, flicking up at the tips.
    ...[-0.22, 0, 0.22].map(d => lock({ from: [0.86, FRONT + d], to: [0.3, FRONT + d * 0.6], width: 0.14, lift: 0.13, curl: 0.05, thick: 0.08, base: 1.02 })),
    ...around(4, 0.55, 1.2).flatMap(d => [FRONT - d, FRONT + d]).map(phi => lock({ from: [0.25, phi], to: [0.95, phi], width: 0.13, lift: 0.04, curl: 0, thick: 0.05 })),
    ...around(9, 2.9, 0.24 + Math.PI * 2).map(phi => lock({ from: [0.25, phi], to: [1.3 + 0.35 * Math.max(0, -Math.sin(phi)), phi], width: 0.18, lift: 0.03, curl: 0, thick: 0.05 })),
  ];
}


/** A neat side parting on the explorer's left: the top combed over to the right, the left side combed down. */
function sidepart(): THREE.BufferGeometry[] {
  const part = (z: number) => onHead(new THREE.Vector3(0.42, 1, z), 1.0);
  const over = [0.85, 0.45, 0.0, -0.45, -0.9].map((z, i) => combed(part(z), onHead(new THREE.Vector3(-1, i === 0 ? 1.3 : 0.2, z * 1.1), 1.0), 0.17, 0.03));
  const down = [0.6, 0.15, -0.35, -0.9].map(z => combed(part(z), onHead(new THREE.Vector3(1, 0.1, z), 1.0), 0.12));
  return [cap(1.4, 1.16, 1.0, 1.035), ...over, ...down];
}

/** A big round afro: one soft swollen mass with gentle lumps, tucked in at the hairline round the face. */
function afro(): THREE.BufferGeometry[] {
  return [
    cap(1.38, 1.05, 0.95, 1.12, 0, 0.8, 0.5),
    // Big round volume made of rounded curls, mirrored about the face and kept off the forehead.
    ...[0.12, 0.48, 0.84, 1.2, 1.52].flatMap((theta, r) => {
      const count = Math.max(1, Math.round(13 * Math.sin(theta) + 2));
      const offset = FRONT + (r % 2) * (Math.PI / count);
      return around(count, offset, offset + Math.PI * 2 * ((count - 1) / count))
        .filter(phi => !(theta > 0.95 && Math.sin(phi) > 0.4))
        .map((phi, i) => blob(theta, phi, 0.13 + 0.012 * ((i + r) % 3), 1.36 - 0.04 * Math.max(0, r - 2), 0.85));
    }),
  ];
}

/** Long straight hair: a full curtain down the back past the shoulders and a section either side of the face. */
function long(): THREE.BufferGeometry[] {
  return [
    cap(1.39, 1.12, 0.98, 1.04),
    ...[0.3, 0.75].flatMap(phi => [phi, mirror(phi)]).map(phi => lock({ from: [0.12, phi], to: [1.45, phi], width: 0.15, lift: 0.05, curl: 0.08, thick: 0.06 })),
    // Curtain bangs: from a centre parting, swept off the forehead out to the temples.
    ...[1.42, mirror(1.42)].map(phi => lock({ from: [0.25, phi], to: [1.05, phi + (Math.cos(phi) > 0 ? -0.75 : 0.75)], width: 0.16, lift: 0.06, curl: 0.04, thick: 0.06 })),
    ...around(9, 3.45, 5.97).map(phi => strand(fall(phi, 0.3, 0.6), 0.16, 0.055)),
    ...[0.3, mirror(0.3)].map(phi => strand(fall(phi, 0.6, 0.78, 1.14), 0.14, 0.055)),
  ];
}

/** Two smooth bunches tied high on the sides and hanging down past the ears, from a centre parting. */
function pigtails(): THREE.BufferGeometry[] {
  return [-0.15, mirror(-0.15)].flatMap(phi => {
    const tie = surface(1.2, phi, 1.04), out = new THREE.Vector3(Math.cos(phi), 0, Math.sin(phi) * 0.5);
    const at = (o: number, drop: number) => tie.clone().addScaledVector(out, o).add(new THREE.Vector3(0, -drop, 0));
    const { geometry, path } = tail([tie, at(0.09, -0.01), at(0.16, 0.14), at(0.15, 0.3), at(0.12, 0.4)],
      t => 0.035 + 0.085 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.12)) ** 0.8, 28);
    const toTie = combTo([1.2, phi]), side = Math.cos(phi) > 0 ? 1 : -1;
    return [
      geometry, band(path, 0.05, 0.06, 0.022),
      ...[0.2, 0.55, 0.9, 1.25].map(d => toTie(0.3 + 0.35 * Math.abs(Math.cos(d)), FRONT - side * (0.1 + d), 0.15)),
      ...[0.3, 0.75, 1.2].map(d => toTie(0.35 + 0.9 * d / 1.2, BACK + side * (0.1 + d), 0.15)),
    ];
  }).concat(cap(1.4, 1.14, 1.0, 1.035));
}

/** A single top knot: everything combed up to one round bun on the crown. */
function topKnot(): THREE.BufferGeometry[] {
  return [
    cap(1.4, 1.15, 1.0, 1.035),
    ...bun(surface(0, 0, 1.28), 0.15),
    ...around(12, 0, Math.PI * 2 * (11 / 12)).map(phi => lock({ from: [Math.sin(phi) > 0.5 ? 0.85 : 1.45 + 0.3 * Math.max(0, -Math.sin(phi)), phi], to: [0.12, phi], width: 0.15, lift: 0.035, curl: -0.02, thick: 0.05 })),
  ];
}

/** Two long plaits from low ties behind the ears, hanging down the back past the shoulders. */
function braids(): THREE.BufferGeometry[] {
  return [-0.95, mirror(-0.95)].flatMap(phi => {
    const tie = surface(1.7, phi, 1.06), side = Math.cos(phi) > 0 ? 1 : -1;
    const toTie = combTo([1.7, phi]);
    return [
      ...braid([tie, new THREE.Vector3(tie.x + side * 0.03, tie.y - 0.15, tie.z - 0.04), new THREE.Vector3(tie.x + side * 0.05, 0.7, tie.z - 0.05), new THREE.Vector3(tie.x + side * 0.05, 0.5, tie.z - 0.03)], 7, 0.075),
      ...[0.15, 0.5, 0.85, 1.2].map(d => toTie(0.3 + 0.4 * Math.abs(Math.cos(d)), FRONT - side * (0.1 + d), 0.15)),
      ...[0.15, 0.5].map(d => toTie(0.3 + 0.6 * d, BACK + side * (0.1 + d), 0.15)),
    ];
  }).concat(cap(1.4, 1.14, 1.0, 1.035));
}

/** A textured fade: small tight clumps on top over a close-clipped back and sides. */
function fade(): THREE.BufferGeometry[] {
  return [
    crop(),
    blob(0, 0, 0.085, 1.06, 0.6),
    ...[0.25, 0.48, 0.7].flatMap((theta, r) => {
      const count = [6, 10, 13][r];
      return around(count, 0, Math.PI * 2 * ((count - 1) / count)).map((phi, i) => blob(theta + 0.04 * (i % 2), phi + r * 0.25, 0.075 + 0.02 * (i % 3) / 2, 1.05, 0.6));
    }),
  ];
}

/** Locs: round rope-like locks falling from all over the head to the shoulders. */
function locs(): THREE.BufferGeometry[] {
  const rope = (points: THREE.Vector3[]) => tail(points, t => 0.045 * Math.sqrt(Math.max(0, 1 - t ** 8)) + 0.006, 20, 8).geometry;
  return [
    cap(1.39, 1.12, 0.98, 1.04),
    ...around(11, 3.3, 6.12).map((phi, i) => rope(fall(phi, 0.2 + (i % 3) * 0.2, 0.66 + (i % 2) * 0.05, 1.14))),
    ...around(3, 0.1, 0.6).flatMap(phi => [phi, mirror(phi)].map(side => rope(fall(side, 0.3 + phi * 0.4, 0.78, 1.16)))),
  ];
}

/** Two-strand twists: short twisted clumps standing up and out all over the head. */
function twists(): THREE.BufferGeometry[] {
  return [
    cap(1.39, 1.15, 1.0, 1.03),
    ...[0.1, 0.45, 0.82, 1.2].flatMap((theta, r) => {
      const count = [3, 8, 10, 8][r];
      return around(count, 0, Math.PI * 2 * ((count - 1) / count))
        .map(phi => phi + r * 0.35)
        .filter(phi => theta < 1 || Math.sin(phi) < 0.35)
        .map(phi => twist(theta, phi, 0.19 - 0.015 * r, 0.075, 0.1 + 0.2 * r));
    }).flat(),
  ];
}

/** Short waves: a close crop with rippling ridges circling out from the crown. */
function waves(): THREE.BufferGeometry[] {
  const ridge = (theta: number, from: number, to: number) => ribbon(Array.from({ length: 41 }, (_, i) => {
    const phi = from + ((to - from) * i) / 40;
    return surface(theta + 0.05 * Math.sin(phi * 7), phi, 1.035);
  }), 0.035, 0.025, t => Math.min(1, t * 12, (1 - t) * 12) + 0.05, fromCentre, 8);
  return [
    crop(1.025),
    ridge(0.25, 0, Math.PI * 2), ridge(0.5, 0, Math.PI * 2),
    ...[0.75, 1.0, 1.25, 1.5].map((theta, i) => ridge(theta, 2.3 + i * 0.1, 0.84 - i * 0.1 + Math.PI * 2)),
  ];
}

/** A curly ponytail: hair pulled back to a high tie and a big round puff of curls bursting out behind it. */
function curlyPony(): THREE.BufferGeometry[] {
  const tie = surface(0.85, BACK, 1.02), centre = tie.clone().add(new THREE.Vector3(0, -0.06, -0.19));
  const toTie = combTo([0.85, BACK]);
  // Soft lumps round a core ball, facing every way but back into the head.
  const lumps = [0.5, 1.3, 2.1].flatMap((tilt, r) => around(6 - r, 0, Math.PI * 2 * ((5 - r) / (6 - r))).map(spin => {
    const out = new THREE.Vector3(Math.sin(tilt) * Math.cos(spin + r), Math.sin(tilt) * Math.sin(spin + r), -Math.cos(tilt));
    return ball(centre.clone().addScaledVector(out, 0.14), 0.095, 0.7, out);
  }));
  return [
    cap(1.4, 1.14, 1.0, 1.035),
    ball(centre, 0.16),
    ...lumps,
    band(new THREE.LineCurve3(tie, centre), 0.25, 0.055, 0.022),
    ...around(8, 0.6, 2.55).map(phi => toTie(0.78 + 0.4 * Math.abs(Math.cos(phi)), phi, 0.14)),
    ...around(5, 3.6, 5.8).map(phi => toTie(1.6, phi, 0.15)),
  ];
}

/** Double buns: a centre parting and a round bun on top at each side. */
function spaceBuns(): THREE.BufferGeometry[] {
  return [0.05, mirror(0.05)].flatMap(phi => {
    const toBun = combTo([0.55, phi]), side = Math.cos(phi) > 0 ? 1 : -1;
    return [
      ...bun(surface(0.55, phi, 1.3), 0.13),
      ...[0.15, 0.55, 0.95, 1.35].map(d => toBun(0.3 + 0.5 * Math.abs(Math.cos(d)), FRONT - side * (0.1 + d), 0.15)),
      ...[0.15, 0.55, 0.95].map(d => toBun(0.4 + 1.1 * (1 - d / 1.4), BACK + side * (0.1 + d), 0.15)),
    ];
  }).concat(cap(1.4, 1.14, 1.0, 1.035));
}

/** A crest of spikes from the forehead over to the back; the sides are shaved. */
function mohawk(): THREE.BufferGeometry[] {
  return [
    lock({ from: [0.8, FRONT], to: [-1.3, FRONT], width: 0.13, lift: 0.05, curl: 0, thick: 0.06, base: 1.0 }),
    ...around(7, -0.7, 1.1).map((s, i) => spike(Math.abs(s), s < 0 ? FRONT : BACK, 0.26 - 0.015 * i, 0.1, s < 0 ? -0.15 : 0.15 + 0.3 * s)),
  ];
}

/** Long curls: a curly crown with corkscrew ringlets falling round the back and sides to the shoulders. */
function longCurls(): THREE.BufferGeometry[] {
  return [
    cap(1.38, 1.12, 0.98, 1.06),
    ...[0.2, 0.6, 1.0].flatMap((theta, r) => {
      const count = [4, 9, 10][r];
      return around(count, 0, Math.PI * 2 * ((count - 1) / count)).map(phi => phi + r * 0.3)
        .filter(phi => theta < 0.9 || Math.sin(phi) < 0.6)
        .map(phi => blob(theta, phi, 0.13, 1.14, 0.85));
    }),
    ...around(9, 3.25, 6.17).map((phi, i) => ringlet(surface(1.35, phi, 1.06), beside(phi, 0.62 + (i % 2) * 0.06, 1.16), 0.05, 3.5)),
    ...[0.45, mirror(0.45)].map(phi => ringlet(surface(1.1, phi, 1.06), beside(phi, 0.8, 1.16), 0.045, 2.5)),
  ];
}

/** Messy: tousled clumps flicking every which way. */
function messy(): THREE.BufferGeometry[] {
  const veer = [0.5, -0.4, 0.2, -0.6, 0.35];
  return [
    cap(1.4, 1.15, 1.0, 1.04),
    ...around(9, 0, Math.PI * 2 * (8 / 9)).map((phi, i) => lock({
      from: [0.15, phi], to: [Math.sin(phi) > 0.5 ? 0.95 : 1.3, phi + veer[i % 5]],
      width: 0.15, lift: 0.08 + 0.03 * (i % 3), curl: 0.1, thick: 0.065,
    })),
    ...around(6, 3.5, 5.9).map((phi, i) => lock({ from: [0.9, phi], to: [1.75, phi - veer[i % 5]], width: 0.13, lift: 0.04, curl: 0.16, thick: 0.055 })),
    ...[[0.3, 1.0, 0.4], [0.35, 3.2, -0.5], [0.45, 4.6, 0.6], [0.2, 2.3, 0.3], [0.85, 4.1, -0.4], [0.8, 5.4, 0.5]].map(([theta, phi, twist]) => spike(theta, phi, 0.16, 0.09, 0.55, twist)),
  ];
}

/** Half up: the top section tied back in a small bun, the rest hanging loose to the shoulders. */
function halfUp(): THREE.BufferGeometry[] {
  const toBun = combTo([0.75, BACK]);
  return [
    cap(1.39, 1.12, 0.98, 1.04),
    ...bun(surface(0.75, BACK, 1.25), 0.1),
    ...around(7, 0.75, 2.4).map(phi => toBun(0.82 + 0.35 * Math.abs(Math.cos(phi)), phi, 0.14)),
    ...around(8, 3.5, 5.92).map(phi => strand(fall(phi, 0.9, 0.72), 0.16, 0.055)),
    ...[0.2, mirror(0.2)].map(phi => strand(fall(phi, 0.9, 0.82, 1.14), 0.14, 0.055)),
  ];
}


/** Every hairstyle's builder (bald has none). */
const BUILDERS: Record<Exclude<HairStyle, "bald">, Builder> = {
  swept, spiky, fluffy, curls, bob, ponytail, buzz, short, tuft, sidepart, afro, long, pigtails, bun: topKnot, braids, fade,
  locs, twists, waves, curlyPony, spaceBuns, mohawk, longCurls, messy, halfUp,
};

/** Hats that sit down over the hair; crowns and helmets leave the hairstyle as it is. */
const hatCoversHair = (hat: HatStyle) => hat !== "none" && hat !== "crown" && hat !== "astronaut";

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
  let geometry: THREE.BufferGeometry | null = null;
  if (style !== "bald") {
    const built = BUILDERS[style]();
    // Under a hat, a close crop fills the hat and the hairstyle tucks inside it above the hat's band;
    // whatever shows below the band (fringe, sides, long hair, tails) stays as it is.
    const parts = covered ? [...buzz(), ...built.map(tuckUnderHat)] : built;
    parts.forEach(p => { p.deleteAttribute("uv"); p.deleteAttribute("normal"); });
    geometry = mergeGeometries(parts, false);
    parts.forEach(p => p.dispose());
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }
  cache.set(key, geometry);
  return geometry;
}

/** Hat bands sit at about this height; hair above it tucks inside the hat. */
const HAT_BAND = { from: 1.34, to: 1.38 };

/** Pulls hair above the hat band in under the scalp, where the hat and the close crop hide it. */
function tuckUnderHat(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position"), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const amount = THREE.MathUtils.smoothstep(v.y, HAT_BAND.from, HAT_BAND.to);
    if (amount === 0) continue;
    const offset = v.clone().sub(C);
    const reach = Math.hypot(offset.x / R.x, offset.y / R.y, offset.z / R.z);
    v.copy(C).addScaledVector(offset, THREE.MathUtils.lerp(1, 0.96 / reach, amount));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  p.needsUpdate = true;
  return geometry;
}
