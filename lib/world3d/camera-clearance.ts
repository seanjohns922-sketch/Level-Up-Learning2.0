/**
 * How close the follow camera may come to things in a realm world before they step out of view.
 * A person right beside the camera would seem to be walked through; a floating sign (sized by
 * distance) would fill the screen. Shared by every world, so they all behave the same.
 */
export const CAMERA_CLEARANCE = {
  /** Townsfolk and villagers closer than this to the camera are hidden. */
  person: 2.2,
  /** Floating signs and labels closer than this to the camera are hidden. */
  sign: 6,
} as const;

/** A point in a world (a three.js Vector3 will do). */
type Point = { x: number; y: number; z: number };

/**
 * The explorer's head, where the follow camera is looking, set by the shared player every frame
 * (NaN until a world has a walking explorer).
 */
export const followFocus: Point = { x: NaN, y: NaN, z: NaN };

/** How near the line from the camera to the explorer a person must stand to be in the way. */
const VIEW_LINE_CLEARANCE = 0.9;
/** A person's middle, above the point they are placed at (their feet sit about here below it). */
const PERSON_MIDDLE = 0.8;

/**
 * Whether a person placed `at` stands between the follow camera and the explorer, hiding them.
 * Such a person steps out of view, like one right up against the camera.
 */
export function blocksFollowView(camera: Point, at: Point) {
  const f = followFocus;
  if (Number.isNaN(f.x)) return false;
  const lx = f.x - camera.x, ly = f.y - camera.y, lz = f.z - camera.z, lengthSq = lx * lx + ly * ly + lz * lz;
  if (lengthSq < 1) return false;
  const px = at.x - camera.x, py = at.y + PERSON_MIDDLE - camera.y, pz = at.z - camera.z;
  const t = (px * lx + py * ly + pz * lz) / lengthSq;
  // Only someone nearer the camera than the explorer (by a step) can hide them.
  if (t <= 0 || t >= 1 - 1 / Math.sqrt(lengthSq)) return false;
  const dx = px - lx * t, dy = py - ly * t, dz = pz - lz * t;
  return dx * dx + dy * dy + dz * dz < VIEW_LINE_CLEARANCE * VIEW_LINE_CLEARANCE;
}

/** Whether a person placed `at` is drawn: in the camera's band (see inCameraBand) and not in the explorer's way. */
export function personInView(camera: Point, at: Point, far = Infinity) {
  const dx = at.x - camera.x, dy = at.y - camera.y, dz = at.z - camera.z;
  return inCameraBand(dx * dx + dy * dy + dz * dz, CAMERA_CLEARANCE.person, far) && !blocksFollowView(camera, at);
}

/** Over how many metres past the clearance a sign fades back in (so it never pops). */
const SIGN_FADE_IN = 1.5;

/** Whether something `distanceSq` (squared metres) from the camera is drawn: farther than `near`, nearer than `far`. */
export function inCameraBand(distanceSq: number, near: number, far = Infinity) {
  return distanceSq > near * near && distanceSq < far * far;
}

/** Opacity for a floating sign `distance` metres from the camera: hidden within `near`, fading in just beyond it. */
export function signOpacityNearCamera(distance: number, near: number = CAMERA_CLEARANCE.sign) {
  if (near <= 0) return 1;
  const t = Math.min(1, Math.max(0, (distance - near) / SIGN_FADE_IN));
  return t * t * (3 - 2 * t);
}

/**
 * Picks which people to draw when only a few may be (each is dozens of draw calls on an iPad):
 * the `max` nearest whose squared camera distance (`distanceSq[k]`) lies in the drawn band, so
 * one standing right on the camera never takes a slot. Writes 1 (drawn) or 0 into `drawn`.
 * Allocation-free: runs every frame.
 */
export function pickNearestDrawn(distanceSq: ArrayLike<number>, drawn: Uint8Array, max: number, near: number, far: number) {
  drawn.fill(0);
  for (let slot = 0; slot < max; slot++) {
    let best = -1;
    for (let k = 0; k < distanceSq.length; k++) {
      if (drawn[k] || !inCameraBand(distanceSq[k], near, far)) continue;
      if (best < 0 || distanceSq[k] < distanceSq[best]) best = k;
    }
    if (best < 0) return drawn;
    drawn[best] = 1;
  }
  return drawn;
}
