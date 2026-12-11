// A visual hop above the grounded player; never changes terrain or gate checks.
export const WORLD_JUMP_DURATION = 0.72;
export const WORLD_JUMP_HEIGHT = 1.25;
/** power scales the hop: height grows with power, air time with its square root (like a real bounce). */
export type WorldJumpState = { elapsed: number; power: number };
const duration = (state: WorldJumpState) => WORLD_JUMP_DURATION * Math.sqrt(state.power);
export const createWorldJump = (): WorldJumpState => ({ elapsed: WORLD_JUMP_DURATION, power: 1 });
export function isWorldJumpGrounded(state: WorldJumpState) {
  return state.elapsed >= duration(state);
}
export function startWorldJump(state: WorldJumpState, power = 1) {
  if (!isWorldJumpGrounded(state)) return false;
  state.power = Math.max(0.1, power);
  state.elapsed = 0;
  return true;
}
export function resetWorldJump(state: WorldJumpState) {
  state.power = 1;
  state.elapsed = WORLD_JUMP_DURATION;
}
export function advanceWorldJump(state: WorldJumpState, delta: number) {
  const total = duration(state);
  state.elapsed = Math.min(total, state.elapsed + Math.max(0, Math.min(delta, 0.05)));
  return jumpHeight(state);
}
/** Height above the ground right now (metres). */
export function jumpHeight(state: WorldJumpState) {
  const progress = state.elapsed / duration(state);
  return 4 * WORLD_JUMP_HEIGHT * state.power * progress * (1 - progress);
}
/** Seconds until this hop lands. */
export const jumpTimeLeft = (state: WorldJumpState) => Math.max(0, duration(state) - state.elapsed);
/** How high a hop of this power peaks (metres). */
export const jumpPeak = (power: number) => WORLD_JUMP_HEIGHT * power;

/**
 * Raises a hop already in the air to a new power without a jolt: the explorer stays at the same height
 * and simply carries on higher. Only for the rising half (the timing window just after take-off).
 */
export function boostWorldJump(state: WorldJumpState, power: number) {
  if (isWorldJumpGrounded(state) || power <= state.power) return;
  const height = jumpHeight(state);
  const share = Math.min(1, height / (WORLD_JUMP_HEIGHT * power));
  state.power = power;
  state.elapsed = ((1 - Math.sqrt(1 - share)) / 2) * duration(state);
}

// --- Trampoline timing and tricks ---------------------------------------------------------------

/** A jump press this soon before landing (seconds) times the next bounce perfectly. */
export const PERFECT_BEFORE = 0.2;
/** ...or this soon after take-off (seconds): the bounce under way gets the perfect lift at once. */
export const PERFECT_AFTER = 0.12;
/** Each perfect bounce in a row adds this share of the trampoline's own height. */
export const PERFECT_STEP = 0.3;
/** Perfect bounces stack up to this many. */
export const MAX_PERFECT_CHAIN = 4;
/** No bounce goes higher than this (metres), so the follow camera keeps the explorer in view. */
export const MAX_BOUNCE_HEIGHT = 5.5;
/** A flip or twist needs at least this much air left (seconds); any later and the press is just early. */
export const TRICK_MIN_AIR = 0.4;

/** Bounce power for a trampoline of `base` power after `chain` perfect bounces in a row, capped. */
export function trampolinePower(base: number, chain: number) {
  const steps = Math.max(0, Math.min(MAX_PERFECT_CHAIN, chain));
  return Math.min(base * (1 + PERFECT_STEP * steps), Math.max(base, MAX_BOUNCE_HEIGHT / WORLD_JUMP_HEIGHT));
}

/**
 * What a jump press in the air does while bouncing on a trampoline:
 * - "perfect-now": just after take-off, this bounce lifts higher at once;
 * - "perfect-next": just before landing, the next bounce is a perfect one;
 * - "flip": plenty of air left, so the explorer front flips (unless already flipping);
 * - "early": too late for a trick, too early for perfect. Nothing goes wrong: the next bounce is normal.
 */
export type TrampolinePress = "perfect-now" | "perfect-next" | "flip" | "early";
export function trampolinePress(state: WorldJumpState, flipping: boolean): TrampolinePress {
  if (state.elapsed <= PERFECT_AFTER) return "perfect-now";
  const left = jumpTimeLeft(state);
  if (left <= PERFECT_BEFORE) return "perfect-next";
  return left >= TRICK_MIN_AIR && !flipping ? "flip" : "early";
}

/** How long a trick takes when started with `left` seconds of air: brisk, and always done before landing. */
export const trickLength = (left: number) => Math.min(0.65, Math.max(0.3, left - 0.15));

/** A spin in progress: turns once around its axis over `length` seconds. */
export type Spin = { elapsed: number; length: number; direction: 1 | -1 };
/** Advances a spin; returns its angle (radians), or null once it has finished. */
export function advanceSpin(spin: Spin, delta: number) {
  spin.elapsed += delta;
  if (spin.elapsed >= spin.length) return null;
  const t = spin.elapsed / spin.length;
  // Ease in and out, so the explorer tucks into the turn and opens out upright.
  return spin.direction * Math.PI * 2 * (t * t * (3 - 2 * t));
}

export type TrampolineTrick = "flip" | "twist";
/** The name shown for the tricks done in one bounce, in the order they were started. */
export function trickName(tricks: readonly TrampolineTrick[]) {
  const flips = tricks.filter((trick) => trick === "flip").length;
  const twists = tricks.length - flips;
  const flipName = ["", "Front flip", "Double flip", "Triple flip"][Math.min(flips, 3)];
  if (!twists) return flipName;
  const spin = `${Math.min(twists, 3) * 360} spin`;
  return flips ? `${flipName} + ${spin}` : spin;
}

/** Where the explorer last landed on a trampoline, for the mat to dip under them. Written by WorldAvatarJump. */
export const trampolineLanding = { x: 0, z: 0, at: -Infinity, strength: 0 };
export function noteTrampolineLanding(x: number, z: number, strength: number, at = performance.now()) {
  Object.assign(trampolineLanding, { x, z, at, strength: Math.max(0.2, Math.min(1, strength)) });
}

/** The best bounce height (metres) and longest combo, kept on this device. */
export type TrampolineBest = { height: number; combo: number };
const BEST_KEY = "reliq:trampoline-best:v1";
export function readTrampolineBest(): TrampolineBest {
  try {
    const saved = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? "null") as Partial<TrampolineBest> | null;
    return { height: Number(saved?.height) || 0, combo: Number(saved?.combo) || 0 };
  } catch {
    return { height: 0, combo: 0 };
  }
}
export function saveTrampolineBest(best: TrampolineBest) {
  try { window.localStorage.setItem(BEST_KEY, JSON.stringify(best)); } catch { /* storage blocked: the best lasts this visit only */ }
}
