"use client";

import { ACTIVE_STUDENT_KEY } from "@/data/progress";
import { DEMO_PREVIEW_SCOPE, isDemoPreviewMode } from "@/lib/demo-mode";

/** Whose moments these are on this device: the signed-in child, the demo preview, or an anonymous visitor. */
function deviceScope() {
  if (typeof window === "undefined") return "server";
  if (isDemoPreviewMode()) return DEMO_PREVIEW_SCOPE;
  const active = window.localStorage.getItem(ACTIVE_STUDENT_KEY);
  if (active && active.trim()) return active.trim();
  const isDemo = new URLSearchParams(window.location.search).get("demo") === "1";
  return isDemo ? "demo" : "anon";
}

/**
 * A list of one-time moments a child has already seen on this device (a RELIQ card's unlock video, a realm
 * opening), kept per child in localStorage so each plays once.
 */
export function deviceSeenList(storageKey: string) {
  const key = () => `lul:${deviceScope()}:${storageKey}`;

  function read(): readonly string[] {
    if (typeof window === "undefined") return [];
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem(key()) ?? "[]");
      return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
    } catch {
      return [];
    }
  }

  return {
    has: (id: string) => read().includes(id),
    mark(id: string) {
      if (!id || typeof window === "undefined") return;
      const seen = read();
      if (!seen.includes(id)) window.localStorage.setItem(key(), JSON.stringify([...seen, id]));
    },
    reset() {
      if (typeof window !== "undefined") window.localStorage.removeItem(key());
    },
  };
}
