import { useEffect, useRef } from "react";

const TYPING_TARGET = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";

/** Held while the explorer runs from a double tap (see runTapper). Never a real `event.key`. */
export const RUN_KEY = "run";
const RUN_TAP_KEYS = new Set(["w", "arrowup"]);
/** The second tap must land this soon (ms) after the first is let go. */
export const RUN_TAP_MS = 300;

/**
 * Double-tap W (or the up arrow) and keep holding it to run, as in Minecraft: one hand walks,
 * runs and jumps (Space) while the other stays on the mouse. Letting go stops running.
 * Adds and removes RUN_KEY in `held`.
 */
export function runTapper(held: Set<string>) {
  let lastUp: { key: string; at: number } | null = null;
  return {
    down(key: string, repeat: boolean, at: number) {
      if (!repeat && RUN_TAP_KEYS.has(key) && lastUp?.key === key && at - lastUp.at <= RUN_TAP_MS) held.add(RUN_KEY);
    },
    up(key: string, at: number) {
      if (!RUN_TAP_KEYS.has(key)) return;
      held.delete(RUN_KEY);
      lastUp = { key, at };
    },
  };
}

/** Running from the keyboard: Shift held, or W / up arrow double-tapped and held. */
export const isKeyboardRunning = (held: ReadonlySet<string>) => held.has("shift") || held.has(RUN_KEY);

/**
 * The keys held right now (lower-case `event.key`), for reading each frame.
 * Typing in a box never moves the explorer, and leaving the tab or window lets go of every key,
 * so a key released elsewhere can't keep the explorer walking on its own.
 * Shortcuts (Cmd, Ctrl or Alt held) are ignored, and letting go of Cmd or Ctrl lets go of
 * everything: a Mac sends no key-up for keys released while Cmd is down, so a shortcut like
 * Cmd+Shift+5 (screen recording) would otherwise leave Shift held and the explorer running.
 * A double tap of W or the up arrow adds RUN_KEY (see runTapper).
 */
export function useHeldKeys() {
  const keys = useRef(new Set<string>());
  useEffect(() => {
    const held = keys.current;
    const tapper = runTapper(held);
    const down = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(TYPING_TARGET)) return;
      const key = event.key.toLowerCase();
      held.add(key);
      tapper.down(key, event.repeat, event.timeStamp);
    };
    const up = (event: KeyboardEvent) => {
      if (event.key === "Meta" || event.key === "Control") held.clear();
      const key = event.key.toLowerCase();
      held.delete(key);
      tapper.up(key, event.timeStamp);
    };
    const release = () => held.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", release);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
      held.clear();
    };
  }, []);
  return keys;
}
