/**
 * How much the finish screens animate, chosen once per device and published app-wide as
 * `<html data-fx="full|lite|off">` so every stylesheet steps down the same way.
 *  - full: good devices. They are never reduced.
 *  - lite: old school iPads (2018–20, A10–A12, 2–3 GB) and low-core laptops: static rays, no drifting
 *    motes, no button shine, less confetti.
 *  - off:  reduced motion: fades only.
 * `?fx=full|lite|off` forces a tier for review.
 */
export type FinishFx = "full" | "lite" | "off";

export const FINISH_FX_ATTRIBUTE = "data-fx";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export type FinishFxSignals = {
  forced?: string | null;
  reducedMotion?: boolean;
  /** navigator.hardwareConcurrency, when the browser reports it. */
  cores?: number;
  /** navigator.deviceMemory in GB (Chrome only; Safari never reports it). */
  memoryGb?: number;
};

export function chooseFinishFx({ forced, reducedMotion = false, cores, memoryGb }: FinishFxSignals): FinishFx {
  if (forced === "full" || forced === "lite" || forced === "off") return forced;
  if (reducedMotion) return "off";
  // Unknown values count as a good device: never reduce the look on a guess.
  return (cores !== undefined && cores <= 4) || (memoryGb !== undefined && memoryGb <= 3) ? "lite" : "full";
}

/** This device's tier, read from the browser ("full" while rendering on the server). */
export function readFinishFx(): FinishFx {
  if (typeof window === "undefined") return "full";
  const nav = navigator as Navigator & { deviceMemory?: number };
  return chooseFinishFx({
    forced: new URLSearchParams(window.location.search).get("fx"),
    reducedMotion: window.matchMedia?.(REDUCED_MOTION).matches ?? false,
    cores: nav.hardwareConcurrency || undefined,
    memoryGb: nav.deviceMemory,
  });
}

/** Calls `onChange` when the reduced-motion setting changes; returns the unsubscribe. */
export function subscribeFinishFx(onChange: () => void) {
  const query = window.matchMedia?.(REDUCED_MOTION);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}
