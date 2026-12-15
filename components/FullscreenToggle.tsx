"use client";

import { Maximize2, Minimize2 } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

function isFullscreenActive() {
  if (typeof document === "undefined") return false;
  return Boolean(document.fullscreenElement);
}

function subscribeFullscreen(listener: () => void) {
  document.addEventListener("fullscreenchange", listener);
  return () => document.removeEventListener("fullscreenchange", listener);
}

/** Inside the RELIQ iPad/iPhone app (the Capacitor shell) the page already fills the screen. */
function isNativeApp() {
  const capacitor = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(capacitor?.isNativePlatform?.());
}

function isFullscreenSupported() {
  return typeof document !== "undefined" && typeof document.documentElement.requestFullscreen === "function" && !isNativeApp();
}

function serverFullscreenSnapshot() { return false; }

const FULLSCREEN_WANTED_KEY = "reliq:fullscreen-wanted";

function readWanted() {
  try { return window.sessionStorage.getItem(FULLSCREEN_WANTED_KEY) === "1"; } catch { return false; }
}

function writeWanted(wanted: boolean) {
  try {
    if (wanted) window.sessionStorage.setItem(FULLSCREEN_WANTED_KEY, "1");
    else window.sessionStorage.removeItem(FULLSCREEN_WANTED_KEY);
  } catch { /* storage blocked: full screen just isn't kept */ }
}

/**
 * Keeps full screen on until the student leaves it themselves. Browsers drop full screen
 * whenever a whole new page loads (the hub's doors to the Tower and treehouse do this), and
 * only let a page go full screen from a tap or key press, so the first tap on the new page
 * goes straight back in. Leaving full screen on purpose (Esc, the button, a swipe) is
 * remembered for this tab too, so it then stays off; and while that is being decided, a tap
 * never puts it back on, so a student can always get out.
 */
export function FullscreenKeeper() {
  useEffect(() => {
    if (!isFullscreenSupported()) return;
    let leavingPage = false;
    let forgetTimer = 0;
    /** Full screen just ended and it isn't yet known whether a new page is loading. */
    let deciding = false;
    const markLeaving = () => { leavingPage = true; };
    const markStaying = () => { leavingPage = false; };
    const onChange = () => {
      window.clearTimeout(forgetTimer);
      if (document.fullscreenElement) {
        deciding = false;
        writeWanted(true);
        return;
      }
      deciding = true;
      // Wait a moment before treating it as the student's choice: if a new page is loading,
      // this page is gone before the timer runs and full screen is still wanted there.
      forgetTimer = window.setTimeout(() => {
        deciding = false;
        if (!leavingPage && document.visibilityState === "visible" && !document.fullscreenElement) writeWanted(false);
      }, 1500);
    };
    const restore = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key === "Escape") return;
      if (deciding || document.fullscreenElement || !readWanted()) return;
      document.documentElement.requestFullscreen().catch(() => { /* the browser said no; try again on the next tap */ });
    };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("beforeunload", markLeaving);
    window.addEventListener("pagehide", markLeaving);
    window.addEventListener("pageshow", markStaying);
    window.addEventListener("pointerup", restore, true);
    window.addEventListener("keydown", restore, true);
    return () => {
      window.clearTimeout(forgetTimer);
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("beforeunload", markLeaving);
      window.removeEventListener("pagehide", markLeaving);
      window.removeEventListener("pageshow", markStaying);
      window.removeEventListener("pointerup", restore, true);
      window.removeEventListener("keydown", restore, true);
    };
  }, []);
  return null;
}

/**
 * Full screen on and off. Pages put it in their own top bar (`inline`, or the
 * compact `icon` look); the floating bottom-right copy in the root layout only
 * shows on pages that have no top-bar button. Hidden where the browser can't
 * go full screen (iPhone Safari).
 */
export function FullscreenToggle({ inline = false, icon = false, className, style }: { inline?: boolean; icon?: boolean; className?: string; style?: React.CSSProperties } = {}) {
  const isFullscreen = useSyncExternalStore(subscribeFullscreen, isFullscreenActive, serverFullscreenSnapshot);
  const isSupported = useSyncExternalStore(subscribeFullscreen, isFullscreenSupported, serverFullscreenSnapshot);

  async function toggleFullscreen() {
    if (!isSupported || typeof document === "undefined") return;

    try {
      if (document.fullscreenElement) {
        writeWanted(false);
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (error) {
      console.warn("[FullscreenToggle] Fullscreen toggle failed", error);
    }
  }

  if (!isSupported) return null;

  const label = isFullscreen ? "Exit full screen" : "Full screen";
  if (icon) {
    return (
      <button type="button" onClick={toggleFullscreen} data-inline="true" aria-label={label} title={label} style={style}
        className={`fullscreen-toggle inline-flex items-center justify-center ${className ?? "h-10 w-10 rounded-full border border-white/20 bg-slate-950/70 text-white transition hover:bg-slate-900"}`}>
        {isFullscreen ? <Minimize2 size={17} aria-hidden="true" /> : <Maximize2 size={17} aria-hidden="true" />}
      </button>
    );
  }

  if (inline) {
    return (
      <button type="button" onClick={toggleFullscreen} data-inline="true" aria-label={label} title={label}
        className={`fullscreen-toggle ${className ?? "rounded-lg border border-white/20 bg-slate-950/80 px-2.5 py-1.5 text-xs font-black text-white shadow-xl backdrop-blur transition hover:bg-slate-900"}`}>
        {isFullscreen ? "Exit Full Screen" : "Full Screen"}
      </button>
    );
  }

  // The floating copy: a small, quiet round button in the bottom-right corner.
  const floatingLabel = isFullscreen ? "Exit full screen" : "Enter full screen";
  return (
    <button type="button" onClick={toggleFullscreen} aria-label={floatingLabel} title={floatingLabel} data-active={isFullscreen ? "true" : undefined}
      className={`fullscreen-toggle fixed right-3 z-[100] inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white/90 shadow-md backdrop-blur transition hover:bg-black/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${className ?? ""}`}
      style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
      {isFullscreen ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
    </button>
  );
}
