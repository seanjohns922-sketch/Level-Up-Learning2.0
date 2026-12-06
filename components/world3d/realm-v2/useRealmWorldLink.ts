"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { RealmLevelId } from "@/lib/realms/realm-dashboard-config";
import type { CanonicalRealmId } from "@/lib/realms/realm-registry";
import { WORLD3D_CANONICAL_RESTORED_EVENT } from "@/lib/world3d/canonical-bootstrap";
import { clearWorld3DReturnContext, rememberWorld3DPosttestEntry, rememberWorld3DWeekEntry } from "@/lib/world3d/return-context";
import { ARRIVE_WEEK_PARAM, arrivalDistrictId, describeNextStep, returnDistrict, weeksCleared, worldReturnHref } from "@/lib/world3d/realm-world-link";
import type { RealmWorldState, RealmWorldWeekNode } from "@/lib/world3d/realm-world-state";

export type RealmWorldLinkInput = {
  realmId: CanonicalRealmId;
  level: RealmLevelId;
  /** This world's own address (with ?level=), used to bring students back here after a lesson. */
  worldHref: string;
  towerHref: string;
  readWorldState: () => RealmWorldState;
};

/**
 * Connects a rebuilt realm world to the student's real progress. It reads the realm's
 * world state (and re-reads it when the tab regains focus or the server copy arrives),
 * and opens lessons the same way the classic worlds do, remembering where to return.
 * It never writes learning state.
 */
export function useRealmWorldLink(input: RealmWorldLinkInput) {
  const { realmId, level, worldHref, towerHref, readWorldState } = input;
  const router = useRouter();
  const searchParams = useSearchParams();
  const [worldState, setWorldState] = useState(readWorldState);
  const [opening, setOpening] = useState(false);

  // Coming back to the tab (including Back from a lesson) re-reads progress and re-arms the buttons.
  const refresh = useCallback(() => { setWorldState(readWorldState()); setOpening(false); }, [readWorldState]);
  useEffect(() => {
    clearWorld3DReturnContext();
    window.addEventListener("focus", refresh);
    window.addEventListener(WORLD3D_CANONICAL_RESTORED_EVENT, refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener(WORLD3D_CANONICAL_RESTORED_EVENT, refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [refresh]);

  const nextStep = useMemo(() => describeNextStep(worldState.nextActivity, worldState.currentWeek), [worldState]);
  // Back from a lesson (`district`), or sent straight to a week's gate from a finish screen (`arrive_week`).
  const arrivedFrom = useMemo(
    () => returnDistrict(worldState, searchParams.get("district") ?? arrivalDistrictId(worldState, searchParams.get(ARRIVE_WEEK_PARAM))),
    [searchParams, worldState],
  );

  const rememberReturn = useCallback((node: RealmWorldWeekNode, posttest: boolean) => {
    const entry = { realmId, level, districtId: node.districtId, week: node.week, spawnPointId: node.spawnPointId, returnHref: worldReturnHref(worldHref, node.spawnPointId, node.districtId) };
    if (posttest) rememberWorld3DPosttestEntry(entry);
    else rememberWorld3DWeekEntry(entry);
  }, [level, realmId, worldHref]);

  /** Opens a week's page from a district gate. Locked weeks do nothing. */
  const enterWeek = useCallback((node: RealmWorldWeekNode) => {
    if (node.state === "locked" || opening) return;
    setOpening(true);
    rememberReturn(node, false);
    router.push(node.route);
  }, [opening, rememberReturn, router]);

  /** The big start button: straight into this realm's next lesson, quiz or post-test. */
  const startNext = useCallback(() => {
    if (opening) return;
    const step = nextStep;
    const week = step.kind === "lesson" || step.kind === "quiz" ? step.week : null;
    const node = week != null
      ? worldState.weekNodes.find((candidate) => candidate.week === week)
      : [...worldState.weekNodes].reverse().find((candidate) => candidate.state !== "locked") ?? worldState.weekNodes[0];
    if (node) rememberReturn(node, step.kind === "posttest");
    setOpening(true);
    router.push(worldState.nextActivity.route);
  }, [nextStep, opening, rememberReturn, router, worldState]);

  const goTower = useCallback(() => router.push(towerHref), [router, towerHref]);

  return {
    worldState,
    /** Weeks fully cleared, for the Fog meter. */
    weeksCleared: weeksCleared(worldState),
    currentWeek: worldState.currentWeek,
    /** The level's post-test is passed. */
    victory: nextStep.kind === "complete",
    nextStep,
    /** The district the student just came back from, so the world can start them beside it. */
    arrivedFrom,
    opening,
    enterWeek,
    startNext,
    goTower,
  };
}

export type RealmWorldLink = ReturnType<typeof useRealmWorldLink>;
