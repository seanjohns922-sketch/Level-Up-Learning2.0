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
