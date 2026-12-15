"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useSignedInStudentId } from "@/components/OnlinePresence";
import { randomId } from "@/lib/random-id";
import { supabase } from "@/lib/supabase";
import {
  BEAT_MS,
  SESSION_GAP_MS,
  TICK_MS,
  type UsageArea,
  countedSeconds,
  deviceClass,
  usageAreaForPath,
} from "@/lib/usage-heartbeat";

const SESSION_STORAGE_KEY = "reliq-usage-session";

type StoredSession = { studentId: string; key: string; lastBeatAt: number };

/** This tab's session key: kept across page loads, renewed after 30 quiet minutes or a new student. */
function sessionKey(studentId: string, renew = false): StoredSession {
  let stored: StoredSession | null = null;
  try { stored = JSON.parse(window.sessionStorage.getItem(SESSION_STORAGE_KEY) ?? "null") as StoredSession | null; } catch { stored = null; }
  const fresh = !renew && stored && stored.studentId === studentId && Date.now() - stored.lastBeatAt < SESSION_GAP_MS;
  const session = fresh && stored ? stored : { studentId, key: randomId(), lastBeatAt: Date.now() };
  try { window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session)); } catch { /* private mode: in-memory only */ }
  return session;
}

/**
 * Records how long a signed-in student uses RELIQ and where (learning, play or other), once a minute,
 * for the platform owner's home insights. One interval and three passive listeners, so it is cheap on
 * old iPads. Mounted once for the whole app in app/layout.tsx.
 */
export default function UsageHeartbeat() {
  const area = usageAreaForPath(usePathname() ?? "/");
  const studentId = useSignedInStudentId();
  const areaRef = useRef<UsageArea | null>(area);
  const tickRef = useRef<(() => void) | null>(null);

  // Time up to a page change belongs to the page being left.
  useEffect(() => {
    tickRef.current?.();
    areaRef.current = area;
  }, [area]);

  useEffect(() => {
    if (!studentId) return;
    const device = deviceClass(navigator.userAgent, navigator.maxTouchPoints ?? 0, Math.min(window.screen.width, window.screen.height));
    const pending: Record<UsageArea, number> = { learning: 0, play: 0, other: 0 };
    let session = sessionKey(studentId);
    let lastTick = Date.now();
    let lastInput = Date.now();
    let lastBeat = Date.now();
    let stopped = false;

    const send = async (usageArea: UsageArea, seconds: number, retry = true): Promise<void> => {
      const { data, error } = await supabase.rpc("record_student_usage_secure", {
        p_student_id: studentId, p_client_key: session.key, p_area: usageArea, p_seconds: seconds, p_device: device,
      });
      // Not deployed yet, or the student is no longer signed in: stop quietly for this page.
      if (error) { stopped = true; return; }
      if (data === "new_session" && retry) {
        session = sessionKey(studentId, true);
        await send(usageArea, seconds, false);
      }
    };

    const flush = () => {
      lastBeat = Date.now();
      if (stopped) return;
      session = { ...session, lastBeatAt: lastBeat };
      try { window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session)); } catch { /* ignore */ }
      (Object.keys(pending) as UsageArea[]).forEach((usageArea) => {
        const seconds = Math.round(pending[usageArea]);
        if (seconds < 1) return;
        pending[usageArea] = 0;
        void send(usageArea, seconds);
      });
    };

    const tick = () => {
      const now = Date.now();
      const seconds = countedSeconds(now - lastTick, document.visibilityState === "visible", now - lastInput);
      lastTick = now;
      if (areaRef.current) pending[areaRef.current] += seconds;
      if (now - lastBeat >= BEAT_MS) flush();
    };
    tickRef.current = tick;

    const markInput = () => { lastInput = Date.now(); };
    const onVisibility = () => {
      tick();
      if (document.visibilityState !== "visible") flush();
      else markInput();
    };
    window.addEventListener("pointerdown", markInput, { passive: true });
    window.addEventListener("keydown", markInput, { passive: true });
    window.addEventListener("touchstart", markInput, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    const interval = window.setInterval(tick, TICK_MS);

    return () => {
      tick();
      flush();
      tickRef.current = null;
      window.clearInterval(interval);
      window.removeEventListener("pointerdown", markInput);
      window.removeEventListener("keydown", markInput);
      window.removeEventListener("touchstart", markInput);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [studentId]);

  return null;
}
