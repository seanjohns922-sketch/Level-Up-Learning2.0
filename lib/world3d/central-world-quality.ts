import type { CentralWorldQuality } from "@/lib/world3d/central-world-config";

/** A quality chosen with ?quality=, remembered on this device. */
export const CENTRAL_WORLD_QUALITY_KEY = "lul:central-world:quality:v1";

const isQuality = (value: unknown): value is CentralWorldQuality => value === "low" || value === "medium" || value === "high";

export type CentralWorldQualitySignals = {
  /** ?quality= on this visit. */
  requested?: string | null;
  /** The last ?quality= this device was given. */
  stored?: string | null;
  touch?: boolean;
  /** navigator.hardwareConcurrency, when reported. */
  cores?: number;
  /** navigator.deviceMemory in GB, when reported (Safari never does). */
  memoryGb?: number;
};

/** ?quality= wins, then the remembered choice; old touch devices (the 2018–20 school iPads) start on low. */
export function chooseCentralWorldQuality({ requested, stored, touch = false, cores, memoryGb }: CentralWorldQualitySignals): CentralWorldQuality {
  if (isQuality(requested)) return requested;
  if (isQuality(stored)) return stored;
  const lowEnd = (memoryGb !== undefined && memoryGb <= 4) || (cores !== undefined && cores <= 4);
  return touch && lowEnd ? "low" : "medium";
}

/** This device's hub quality; a valid ?quality= is remembered for next time. */
export function readCentralWorldQuality(requested: string | null): CentralWorldQuality {
  if (typeof window === "undefined") return isQuality(requested) ? requested : "medium";
  let stored: string | null = null;
  try {
    if (isQuality(requested)) localStorage.setItem(CENTRAL_WORLD_QUALITY_KEY, requested);
    else stored = localStorage.getItem(CENTRAL_WORLD_QUALITY_KEY);
  } catch { /* A per-device preference; fine to lose. */ }
  const nav = navigator as Navigator & { deviceMemory?: number };
  return chooseCentralWorldQuality({
    requested,
    stored,
    touch: (nav.maxTouchPoints ?? 0) > 0 || window.matchMedia?.("(pointer: coarse)").matches === true,
    cores: nav.hardwareConcurrency || undefined,
    memoryGb: nav.deviceMemory,
  });
}
