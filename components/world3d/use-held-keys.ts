import { useEffect, useRef } from "react";

const TYPING_TARGET = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";

/**
 * The keys held right now (lower-case `event.key`), for reading each frame.
 * Typing in a box never moves the explorer, and leaving the tab or window lets go of every key,
 * so a key released elsewhere can't keep the explorer walking on its own.
 * Shortcuts (Cmd, Ctrl or Alt held) are ignored, and letting go of Cmd or Ctrl lets go of
 * everything: a Mac sends no key-up for keys released while Cmd is down, so a shortcut like
 * Cmd+Shift+5 (screen recording) would otherwise leave Shift held and the explorer running.
 */
export function useHeldKeys() {
  const keys = useRef(new Set<string>());
  useEffect(() => {
    const held = keys.current;
    const down = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(TYPING_TARGET)) return;
      held.add(event.key.toLowerCase());
    };
    const up = (event: KeyboardEvent) => {
      if (event.key === "Meta" || event.key === "Control") held.clear();
      held.delete(event.key.toLowerCase());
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
