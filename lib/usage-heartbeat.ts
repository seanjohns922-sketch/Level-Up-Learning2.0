/**
 * Rules for the student usage heartbeat (components/UsageHeartbeat.tsx), kept free of React and the
 * browser so they are tested directly (scripts/admin-home-insights-test.mjs).
 *
 * The app sends one beat a minute while a signed-in student is actually using RELIQ: the page is
 * visible and they touched, clicked or typed in the last two minutes. The server credits no more time
 * than has passed (record_student_usage_secure), so a stuck timer or a doubled beat cannot inflate it.
 */

export type UsageArea = "learning" | "play" | "other";
export type UsageDevice = "ipad" | "tablet" | "phone" | "computer" | "unknown";

export const BEAT_MS = 60_000;
export const TICK_MS = 15_000;
/** No input for this long and the time stops counting. */
export const IDLE_MS = 120_000;
/** A gap this long starts a new session (the server enforces the same 30 minutes). */
export const SESSION_GAP_MS = 30 * 60_000;

// Adult, sign-in and preview pages are never a child's time.
const UNTRACKED = /^\/(?:admin|parent|teacher|school|login|join|demo-review|finish-screens-preview|play-places-preview|brain-breaks-preview|api)(?:\/|$)/;
const LEARNING = /^\/(?:lesson|session|pretest|posttest|diagnostic|results|program|[a-z-]+-extension|level[78]\/quiz)(?:\/|$)|^\/[a-z-]+\/(?:lesson|quiz|posttest|program)(?:\/|$)/;
const PLAY = /^\/(?:world|wardrobe|marketplace|legends|collections|gem-vault|earn-xp|home-base)(?:\/|$)/;

/** Which part of RELIQ a page belongs to, or null when the page is not a child's time at all. */
export function usageAreaForPath(pathname: string): UsageArea | null {
  if (UNTRACKED.test(pathname)) return null;
  if (LEARNING.test(pathname)) return "learning";
  if (PLAY.test(pathname)) return "play";
  return "other";
}

/** A coarse device class. iPadOS reports itself as a Mac, so a touch screen on "Macintosh" is an iPad. */
export function deviceClass(userAgent: string, maxTouchPoints: number, shortestSide: number): UsageDevice {
  if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return "ipad";
  if (/iPhone|iPod/.test(userAgent)) return "phone";
  if (/Android/.test(userAgent)) return /Mobile/.test(userAgent) || shortestSide < 600 ? "phone" : "tablet";
  if (/Windows|Macintosh|Linux|CrOS/.test(userAgent)) return "computer";
  return "unknown";
}

/** Seconds to add for one tick: only while the page is visible and someone used it recently. */
export function countedSeconds(elapsedMs: number, visible: boolean, msSinceInput: number) {
  if (!visible || msSinceInput > IDLE_MS || elapsedMs <= 0) return 0;
  return Math.min(elapsedMs, TICK_MS * 2) / 1000;
}
