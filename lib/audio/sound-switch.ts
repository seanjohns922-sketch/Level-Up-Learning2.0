"use client";

/**
 * A sound that's on unless it's been muted on this device (Rex, the Battle Arena), remembered in local
 * storage. Built for useSyncExternalStore: `on` reads it, `subscribe` hears it change, in this tab or another.
 */
export function makeSoundSwitch(storageKey: string) {
  const event = `${storageKey}:change`;
  // Read once and remembered: games ask on every sound and every render. Forgotten when it changes here or
  // in another tab, so the next read sees the new choice.
  let remembered: boolean | null = null, listening = false;
  const forget = () => { remembered = null; };
  const listen = () => {
    if (listening) return;
    listening = true;
    window.addEventListener("storage", forget);
  };
  const on = () => {
    if (remembered !== null) return remembered;
    listen();
    try { remembered = window.localStorage.getItem(storageKey) !== "1"; } catch { remembered = true; }
    return remembered;
  };
  const setMuted = (muted: boolean) => {
    try { window.localStorage.setItem(storageKey, muted ? "1" : "0"); } catch { /* the choice just isn't remembered */ }
    listen();
    remembered = !muted;
    window.dispatchEvent(new Event(event));
  };
  const subscribe = (onChange: () => void) => {
    window.addEventListener(event, onChange);
    window.addEventListener("storage", onChange);
    return () => { window.removeEventListener(event, onChange); window.removeEventListener("storage", onChange); };
  };
  return { on, setMuted, subscribe };
}
