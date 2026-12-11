// How an explorer holds themselves when they aren't walking: crouched on a skateboard, or swimming.
// Both avatar renderers read an optional ref to one of these each frame; with none (or "walk") they walk
// exactly as before. Pure, so it can be tested.

export type ExplorerStance = "walk" | "ride" | "swim";

/** Where the limbs sit (radians; legs and arms swing on x, arms lift sideways on z), and how far the body drops. */
export type StanceLimbs = { legL: number; legR: number; armL: number; armR: number; liftL: number; liftR: number; bodyY: number };

/** How fast the limbs cycle in a stance (radians of phase a second). */
export function stancePace(stance: Exclude<ExplorerStance, "walk">, moving: boolean) {
  return stance === "swim" ? (moving ? 5.2 : 2.6) : 0;
}

/**
 * Limb targets for riding or swimming at a point in the cycle. Riding is a still crouch: feet apart on
 * the board, arms out for balance. Swimming is front crawl (arms take turns reaching over and pulling
 * back, legs flutter); floating still, it eases to a gentle tread.
 */
export function stanceLimbs(stance: Exclude<ExplorerStance, "walk">, phase: number, moving: boolean): StanceLimbs {
  if (stance === "ride") return { legL: -0.36, legR: 0.36, armL: -0.12, armR: 0.18, liftL: 0.62, liftR: 0.5, bodyY: -0.05 };
  const stroke = Math.sin(phase), kick = Math.sin(phase * 2.6) * (moving ? 0.28 : 0.14);
  return moving
    ? { legL: kick, legR: -kick, armL: -1.5 + 1.45 * stroke, armR: -1.5 - 1.45 * stroke, liftL: 0.18, liftR: 0.18, bodyY: 0 }
    : { legL: kick, legR: -kick, armL: -0.9 + 0.45 * stroke, armR: -0.9 - 0.45 * stroke, liftL: 0.45, liftR: 0.45, bodyY: 0 };
}

/** Anything with a rotation and a position to pose (a three.js Object3D). */
type Posable = { rotation: { x: number; z: number }; position: { y: number } };
const ease = (from: number, to: number, share: number) => from + (to - from) * share;

/**
 * Eases an avatar's limbs towards a stance's targets. `armSides` is which side each arm hangs on (the sign
 * of its x), so lifting sideways always lifts outwards.
 */
export function poseStance(limbs: readonly [Posable, Posable, Posable, Posable], body: Posable | null, targets: StanceLimbs, armSides: readonly [number, number], smoothing: number) {
  const [legL, legR, armL, armR] = limbs;
  legL.rotation.x = ease(legL.rotation.x, targets.legL, smoothing);
  legR.rotation.x = ease(legR.rotation.x, targets.legR, smoothing);
  armL.rotation.x = ease(armL.rotation.x, targets.armL, smoothing);
  armR.rotation.x = ease(armR.rotation.x, targets.armR, smoothing);
  armL.rotation.z = ease(armL.rotation.z, Math.sign(armSides[0]) * targets.liftL, smoothing);
  armR.rotation.z = ease(armR.rotation.z, Math.sign(armSides[1]) * targets.liftR, smoothing);
  if (body) body.position.y = ease(body.position.y, targets.bodyY, smoothing);
}
