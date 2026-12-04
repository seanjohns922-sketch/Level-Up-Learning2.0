"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { WorldCameraIntro, WorldMovementBounds } from "@/components/world3d/SharedWorldPlayer";
import { isWorldVisible } from "@/components/world3d/WorldLoadingVeil";
import { advanceArrival, arrivalOverview, arrivalSeenKey, arrivalShot, shouldPlayArrival, type ArrivalPoint } from "@/lib/world3d/realm-arrival";

function readSeen(key: string) {
  try { return window.localStorage.getItem(key) === "1"; } catch { return false; }
}

/**
 * The arrival flyover for a walkable realm world. While `playing`, pass `cameraIntroRef` to the
 * player and keep movement off; any tap, key or scroll speeds it into a quick swoop down.
 * Only remembers that it was seen on this device; it never touches learning progress.
 */
export function useRealmArrival({ enabled = true, realmId, level, spawn, landmark, bounds }: {
  /** Off for worlds the student doesn't walk (the Ground and Level 1 stone trails). */
  enabled?: boolean;
  realmId: string;
  level: string;
  spawn: ArrivalPoint;
  landmark: ArrivalPoint;
  bounds: WorldMovementBounds;
}) {
  const searchParams = useSearchParams();
  const key = arrivalSeenKey(realmId, level);
  const [playing, setPlaying] = useState(() => enabled && shouldPlayArrival({
    forced: searchParams.get("arrival") === "1",
    returning: searchParams.has("district") || searchParams.has("spawn"),
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    seen: readSeen(key),
  }));
  // Fixed for the visit, like the spawn it starts from.
  const [overview] = useState(() => arrivalOverview(spawn, landmark, bounds));
  const cameraIntroRef = useRef<WorldCameraIntro | null>(null);

  useEffect(() => {
    if (!playing) {
      cameraIntroRef.current = null;
      return;
    }
    let elapsed = 0;
    let rushed = false;
    cameraIntroRef.current = (follow, delta) => {
      // The high shot holds still under the loading veil; its clock starts when the world shows.
      if (isWorldVisible()) elapsed = advanceArrival(elapsed, delta, rushed);
      if (arrivalShot(overview, elapsed, follow)) {
        cameraIntroRef.current = null;
        setPlaying(false);
      }
    };
    try { window.localStorage.setItem(key, "1"); } catch { /* storage blocked: it may play again next visit */ }
    const skip = () => { rushed = true; };
    window.addEventListener("pointerdown", skip, true);
    window.addEventListener("keydown", skip, true);
    window.addEventListener("wheel", skip, true);
    return () => {
      window.removeEventListener("pointerdown", skip, true);
      window.removeEventListener("keydown", skip, true);
      window.removeEventListener("wheel", skip, true);
    };
  }, [key, overview, playing]);

  return { playing, cameraIntroRef };
}
