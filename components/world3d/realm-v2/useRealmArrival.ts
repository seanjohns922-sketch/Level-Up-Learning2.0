"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { WorldCameraIntro, WorldMovementBounds } from "@/components/world3d/SharedWorldPlayer";
import { isWorldVisible } from "@/components/world3d/WorldLoadingVeil";
import { ARRIVE_WEEK_PARAM } from "@/lib/world3d/realm-world-link";
import { RETURN_TURN, advanceArrival, arrivalOverview, arrivalSeenKey, arrivalShot, returnTurnShot, shouldPlayArrival, shouldPlayReturnTurn, type ArrivalPoint } from "@/lib/world3d/realm-arrival";

function readSeen(key: string) {
  try { return window.localStorage.getItem(key) === "1"; } catch { return false; }
}

/**
 * The camera intro for a walkable realm world: the arrival flyover on a first visit, or, back from
 * a lesson, a short turn from the gate the explorer came out of to the view behind them. While
 * `playing`, pass `cameraIntroRef` to the player and keep movement off; any tap, key or scroll
 * rushes it. Only remembers that the flyover was seen on this device; it never touches learning progress.
 */
export function useRealmArrival({ enabled = true, realmId, level, spawn, landmark, bounds, returnFrom = null }: {
  /** Off for worlds the student doesn't walk (the Ground and Level 1 stone trails). */
  enabled?: boolean;
  realmId: string;
  level: string;
  spawn: ArrivalPoint;
  landmark: ArrivalPoint;
  bounds: WorldMovementBounds;
  /** Back from a lesson: the gate (or building) the explorer just came out of. */
  returnFrom?: ArrivalPoint | null;
}) {
  const searchParams = useSearchParams();
  const key = arrivalSeenKey(realmId, level);
  // Chosen once for the visit: which intro plays, if any.
  const [shot] = useState<"flyover" | "return" | null>(() => {
    if (!enabled) return null;
    // Sent to a week's gate from a finish screen: a first visit still gets the flyover (it lands at the gate),
    // a later one the turn from the gate, like a return from a lesson.
    const arriving = searchParams.has(ARRIVE_WEEK_PARAM);
    const returning = searchParams.has("district") || searchParams.has("spawn") || arriving;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (shouldPlayArrival({ forced: searchParams.get("arrival") === "1", returning: returning && !arriving, reducedMotion, seen: readSeen(key) })) return "flyover";
    return returnFrom && shouldPlayReturnTurn({ returning, reducedMotion }) ? "return" : null;
  });
  const [playing, setPlaying] = useState(shot !== null);
  const [returnGate] = useState(returnFrom);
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
    const turn = shot === "return" && returnGate;
    cameraIntroRef.current = (follow, delta) => {
      // The opening shot holds still under the loading veil; its clock starts when the world shows.
      if (isWorldVisible()) elapsed = turn ? advanceArrival(elapsed, delta, rushed, RETURN_TURN) : advanceArrival(elapsed, delta, rushed);
      if (turn ? returnTurnShot(turn, elapsed, follow) : arrivalShot(overview, elapsed, follow)) {
        cameraIntroRef.current = null;
        setPlaying(false);
      }
    };
    if (!turn) try { window.localStorage.setItem(key, "1"); } catch { /* storage blocked: it may play again next visit */ }
    const skip = () => { rushed = true; };
    window.addEventListener("pointerdown", skip, true);
    window.addEventListener("keydown", skip, true);
    window.addEventListener("wheel", skip, true);
    return () => {
      window.removeEventListener("pointerdown", skip, true);
      window.removeEventListener("keydown", skip, true);
      window.removeEventListener("wheel", skip, true);
    };
  }, [key, overview, playing, returnGate, shot]);

  return { playing, cameraIntroRef };
}
