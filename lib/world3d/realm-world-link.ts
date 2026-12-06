import type { RealmWorldDistrict, RealmWorldState, RealmWorldWeekNode } from "@/lib/world3d/realm-world-state";

/** What the realm's big start button does next, read from the realm's own next activity. */
export type RealmNextStep =
  | { kind: "lesson"; week: number; lesson: number; buttonLabel: string }
  | { kind: "quiz"; week: number; buttonLabel: string }
  | { kind: "posttest"; buttonLabel: string }
  | { kind: "complete"; buttonLabel: string }
  | { kind: "other"; buttonLabel: string };

/**
 * Which way an explorer back from a lesson faces on a north–south street: up it (yaw 0, towards -z)
 * unless the goal lies more than `margin` down it. Facing a goal straight across the city blocks
 * would put the follow camera behind the explorer inside buildings and gates; along the street it
 * stays on open ground.
 */
export function streetFacing(fromZ: number, goalZ: number | undefined, margin: number) {
  return goalZ !== undefined && goalZ > fromZ + margin ? Math.PI : 0;
}

/** The yaw that faces an explorer at `from` towards `to` (a world's player walks along -sin yaw, -cos yaw). */
export function yawFacing(from: readonly number[], to: readonly number[]) {
  return Math.atan2(from[0] - to[0], from[2] - to[2]);
}

/**
 * Where an explorer back from a lesson looks, beside the gate of the district they left: at the
 * gate while that district is still the goal, otherwise back down the way out of it (the way to
 * every other goal). Facing another goal straight across the world would put the follow camera
 * behind the explorer inside the district's walls, rock or gate.
 */
/** How far down the way out of a district a returning explorer looks (only the direction matters). */
export const WAY_OUT_LOOK = 10;

/** Facing away from the gate they came out of, an explorer stands at least this far out from it, so the
 *  follow camera behind them stays in front of the gate's arch, bars and lintel. */
export const RETURN_CLEAR_OF_GATE = 14;

/**
 * How far out from the gate an explorer back from a lesson stands: `near` while facing the gate (it is
 * still the goal), otherwise far enough that the camera behind clears the gate; if that spot isn't
 * ground (`standsAt` says no), `near` after all. Undefined when neither spot is ground.
 */
export function returnDistance(facingGate: boolean, near: number, standsAt: (metres: number) => boolean) {
  return [facingGate ? near : Math.max(near, RETURN_CLEAR_OF_GATE), near].find(standsAt);
}

export function returnLookAt<T>(districtIsGoal: boolean, gate: T, wayOut: T) {
  return districtIsGoal ? gate : wayOut;
}

export function describeNextStep(nextActivity: RealmWorldState["nextActivity"], currentWeek: number): RealmNextStep {
  const { label, route } = nextActivity;
  const path = route.split("?")[0];
  if (/complete$/i.test(label)) return { kind: "complete", buttonLabel: "LEVEL COMPLETE" };
  if (path === "/posttest" || /post-?test/i.test(label)) return { kind: "posttest", buttonLabel: "START THE POST-TEST" };
  const lesson = /Week\s+(\d+)\s+Lesson\s+(\d+)/i.exec(label);
  if (lesson) {
    const week = Number(lesson[1]);
    const lessonNumber = Number(lesson[2]);
    return { kind: "lesson", week, lesson: lessonNumber, buttonLabel: `START WEEK ${week} · LESSON ${lessonNumber}` };
  }
  const quiz = /Week\s+(\d+)\s+Quiz/i.exec(label);
  if (quiz) {
    const week = Number(quiz[1]);
    return { kind: "quiz", week, buttonLabel: `TAKE THE WEEK ${week} QUIZ` };
  }
  return { kind: "other", buttonLabel: `START WEEK ${currentWeek}` };
}

/** Where a lesson opened from a district sends the student back to: the same world, beside that district. */
export function worldReturnHref(worldHref: string, spawnPointId: string, districtId: string) {
  const joiner = worldHref.includes("?") ? "&" : "?";
  return `${worldHref}${joiner}spawn=${encodeURIComponent(spawnPointId)}&district=${encodeURIComponent(districtId)}`;
}

/** The weeks behind a district's gate, in order. */
export function districtWeekNodes(state: RealmWorldState, districtId: string): RealmWorldWeekNode[] {
  return state.weekNodes.filter((node) => node.districtId === districtId).sort((a, b) => a.week - b.week);
}

/** Weeks fully cleared, for the worlds' "Fog cleared" meters and per-district progress. */
export function weeksCleared(state: RealmWorldState) {
  return state.completedWeeks.length;
}

/** The district a returning student should appear beside, if the link names one this level has. */
export function returnDistrict(state: RealmWorldState, districtId: string | null): RealmWorldDistrict | null {
  if (!districtId) return null;
  return state.districts.find((district) => district.id === districtId) ?? null;
}

/** A finish screen sends the student into the realm world standing at this week's gate. */
export const ARRIVE_WEEK_PARAM = "arrive_week";

/** The district whose gate holds `week` (from `?arrive_week=`), or null when it isn't a week of this world. */
export function arrivalDistrictId(state: RealmWorldState, week: string | null): string | null {
  const wanted = Number(week);
  if (!Number.isInteger(wanted)) return null;
  return state.weekNodes.find((node) => node.week === wanted)?.districtId ?? null;
}

/** What a week row in the district picker offers. */
export function weekNodeAction(node: RealmWorldWeekNode) {
  if (node.state === "locked") return "LOCKED";
  if (node.state === "completed") return "PLAY AGAIN";
  return node.nextActivityType === "quiz" ? "QUIZ" : `LESSON ${node.lessonNumber ?? 1}`;
}
