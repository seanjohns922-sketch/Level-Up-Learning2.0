// Posing an explorer's arms from outside (a cheer, a fist pump): both avatar renderers take an optional
// ref to one of these and ease their arms towards it, on top of their own walking swing.
import * as THREE from "three";

/**
 * How far each arm is lifted out to the explorer's side, in radians: 0 hangs down, π points straight up.
 * The right arm is the one that holds gear.
 */
export type ExplorerArmLift = { left: number; right: number };

/** Eases one arm's sideways lift towards `lift`. `side` is which side of the body it hangs on (its x). */
export function liftArm(arm: THREE.Object3D, side: number, lift: number, smoothing: number) {
  arm.rotation.z = THREE.MathUtils.lerp(arm.rotation.z, Math.sign(side) * lift, smoothing);
}
