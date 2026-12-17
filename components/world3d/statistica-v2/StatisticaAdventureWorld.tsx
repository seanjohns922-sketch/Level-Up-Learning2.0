"use client";
// Statistica's live world: the hidden valley sanctuary, driven by the student's real progress.
// The on-screen UI is the same as every realm world (WorldHUD, RealmGuide, touch controls, prompts);
// everything else about progress is shown in the valley itself.
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Bloom, Vignette } from "@react-three/postprocessing";
import { POST_EFFECTS_CANVAS_GL, WorldPostEffects } from "@/components/world3d/WorldRendering";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import RealmGuide from "@/components/world3d/RealmGuide";
import { EMPTY_WORLD_MOVE_INPUT, KeyboardWorldAction, SharedThirdPersonPlayer, type WorldInteractionTarget, type WorldMoveInput } from "@/components/world3d/SharedWorldPlayer";
import { WorldTouchControls } from "@/components/world3d/WorldTouchControls";
import { WorldKeyHints } from "@/components/world3d/WorldKeyHints";
import { CameraObstacleColumns } from "@/components/world3d/CameraObstacle";
import { WorldHUD } from "@/components/world3d/WorldHUD";
import { WorldInteractionPrompt } from "@/components/world3d/WorldInteractionPrompt";
import { RealmWeekPicker } from "@/components/world3d/realm-v2/RealmWeekPicker";
import { useRealmWorldLink } from "@/components/world3d/realm-v2/useRealmWorldLink";
import { useRealmArrival } from "@/components/world3d/realm-v2/useRealmArrival";
import type { RealmLevelId } from "@/lib/realms/realm-dashboard-config";
import { getStatisticaLevelTheme } from "@/lib/statistica-visuals";
import { WAY_OUT_LOOK, returnDistance, returnLookAt, weeksCleared as countWeeksCleared, yawFacing } from "@/lib/world3d/realm-world-link";
import type { RealmWorldGateState, RealmWorldState } from "@/lib/world3d/realm-world-state";
import { getStatisticaWorldState } from "@/lib/world3d/statistica-world-state";
import { LostDataFinder } from "./StatFog";
import { BOUNDS, DISTRICTS, FINALE_AT, LEVEL_SPECS, LOST_DATA, ROUTES, STAT_LEVELS, TRAIL6, TRAIL_FINDS, WEEKS, arrivalFor, routeFrom, type Arrival, type StatLevel, type StoneLook, type V3, type ValleyProgress } from "./StatLayout";
import { BlobShadow, StatisticaValley, planFor, type ValleyGuide } from "./StatWorld";
import { useStatRealmQuests } from "./StatRealmQuests";

const FINALE_ID = "statistics-great-hall";
const FINALE_ROUTE = ROUTES[3];
const GATE_REACH = 7;
const TOAST_MS = 2500;
/** Facing its gate, an explorer back from a lesson stands this far out from the gate's open side. */
const RETURN_STEP_NEAR = 8;
const NO_NEAREST_PIECE = () => {};
/** Close enough to a week's stone (Level 1) to start that week. */
const STONE_REACH = 4.5;
/** Where to stand near a week's stone, nearest first (south, towards the valley mouth, first). */
const STONE_APPROACH: [number, number][] = [[0, 7], [5, 5], [-5, 5], [7, 0], [-7, 0], [0, -7]];
const STONE_GOLD = "#ffd36a";
const stoneId = (index: number) => `week-${index + 1}`;

const PROMPT_STATUS: Record<RealmWorldGateState, string> = { completed: "MASTERED", current: "CURRENT", available: "OPEN", locked: "LOCKED" };
const STONE_STATUS: Record<StoneLook, string> = { done: "MASTERED", current: "CURRENT", open: "OPEN", locked: "LOCKED" };

const huntKey = (level: RealmLevelId) => `reliq:realm-hunt:v1:statistics:${level}`;

function readHunt(level: RealmLevelId): boolean[] {
  const empty = LOST_DATA.map(() => false);
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(huntKey(level)) ?? "[]");
    return Array.isArray(saved) ? empty.map((_, i) => saved.includes(i)) : empty;
  } catch {
    return empty;
  }
}

function saveHunt(level: RealmLevelId, found: boolean[]) {
  try {
    window.localStorage.setItem(huntKey(level), JSON.stringify(found.flatMap((hit, i) => (hit ? [i] : []))));
  } catch { /* storage unavailable: the hunt simply restarts next visit */ }
}

/** The valley's gates and Level 1 river stones, read from the real district and week states. */
function valleyProgress(world: RealmWorldState, victory: boolean): ValleyProgress {
  const done = new Set(world.completedWeeks);
  return {
    gates: DISTRICTS.map((place) => {
      const real = world.districts.find((district) => district.id === place.id);
      const weeks: [number, number] = real ? [real.weeks[0], real.weeks[real.weeks.length - 1]] : place.weeks;
      const span = weeks[1] - weeks[0] + 1;
      const finished = Array.from({ length: span }, (_, k) => weeks[0] + k).filter((week) => done.has(week)).length;
      return { label: real?.label ?? place.name, weeks, look: victory ? "completed" : real?.state ?? "locked", fill: victory ? 1 : finished / span };
    }),
    stones: Array.from({ length: WEEKS }, (_, k): StoneLook => {
      const node = world.weekNodes.find((candidate) => candidate.week === k + 1);
      if (victory || node?.state === "completed") return "done";
      if (node?.state === "current") return "current";
      return node?.state === "available" ? "open" : "locked";
    }),
  };
}

/** Image-based reflections for the stone and water (rendered once). */
function Reflections() {
  return (
    <Environment resolution={128} frames={1} background={false} environmentIntensity={0.55}>
      <color attach="background" args={["#d9cdb8"]} />
      <Lightformer intensity={2} color="#ffe2b8" position={[-20, 20, 30]} scale={[40, 12, 1]} />
      <Lightformer intensity={1} color="#c4d8f0" position={[20, 10, -20]} scale={[20, 20, 1]} />
      <Lightformer intensity={0.5} color="#a7b77a" position={[0, -10, 0]} rotation-x={Math.PI / 2} scale={[60, 60, 1]} />
    </Environment>
  );
}

/** The player's soft ground shadow (the sun's shadow map is baked once, so it skips moving people). */
function PlayerBlob({ player, height }: { player: React.RefObject<{ x: number; z: number }>; height: (x: number, z: number) => number }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => { const p = player.current; if (g.current && p) g.current.position.set(p.x, height(p.x, p.z) + 0.06, p.z); });
  return <group ref={g}><BlobShadow at={[0, 0, 0]} /></group>;
}

export default function StatisticaAdventureWorld({ level, preview }: { level: RealmLevelId; preview: boolean }) {
  const theme = getStatisticaLevelTheme(level);
  const statLevel: StatLevel = (STAT_LEVELS as readonly string[]).includes(level) ? (level as StatLevel) : "Year 1";
  const spec = LEVEL_SPECS[statLevel];
  const plan = useMemo(() => planFor(statLevel), [statLevel]);
  const previewQuery = preview ? "&teacher_preview=1" : "";
  const readWorldState = useCallback(() => getStatisticaWorldState({ preview, level }), [level, preview]);
  const link = useRealmWorldLink({
    realmId: "statistics",
    level,
    worldHref: `/world/statistica?level=${encodeURIComponent(level)}${previewQuery}`,
    towerHref: `/world/tower?spawn=statistics-return${previewQuery}`,
    readWorldState,
  });
  const { worldState, victory, nextStep, arrivedFrom } = link;

  const [moveInput, setMoveInput] = useState<WorldMoveInput>(EMPTY_WORLD_MOVE_INPUT);
  const [nearestId, setNearestId] = useState<string | null>(null);
  const [pickerDistrictId, setPickerDistrictId] = useState<string | null>(null);
  const [found, setFound] = useState(() => readHunt(level));
  const [toast, setToast] = useState<string | null>(null);

  // Where the student should head next: the district holding the current week, or the Great Hall for the post-test.
  const finaleOpen = nextStep.kind === "posttest";
  const goalIndex = Math.max(0, DISTRICTS.findIndex((place) => place.id === worldState.currentDistrictId));

  // Level 1's stone for this week (its weeks are stones across the valley).
  const goalStone = Math.min(WEEKS - 1, Math.max(0, worldState.currentWeek - 1));
  const stoneGoal = spec.trail && !finaleOpen && !victory;
  // Level 1: start beside this week's stone, facing it. Otherwise, back from a lesson: start beside that
  // district's gate, facing it while it is the goal, otherwise out through its open side (the way to every
  // other goal); without one, the level's own arrival.
  // Fixed when the world opens, so later progress refreshes never move the player.
  const [{ arrival, from }] = useState<{ arrival: Arrival; from: V3 | null }>(() => {
    if (stoneGoal) {
      const [x, , z] = TRAIL6[goalStone];
      const spot = STONE_APPROACH.map(([dx, dz]) => [x + dx, z + dz]).find(([sx, sz]) => plan.physics.canStandAt(sx, sz));
      if (spot) {
        const at: V3 = [spot[0], 0.75, spot[1]];
        return { arrival: { at, yaw: yawFacing(at, TRAIL6[goalStone]), pitch: 0.05, lead: [] }, from: null };
      }
    }
    const index = DISTRICTS.findIndex((place) => place.id === arrivedFrom?.id);
    if (index < 0) return { arrival: arrivalFor(spec), from: null };
    const gate = DISTRICTS[index];
    // The gate's open side faces +z in its own frame, back toward the valley mouth.
    const out = (metres: number): V3 => [gate.gate[0] + Math.sin(gate.gateRy) * metres, 0.75, gate.gate[2] + Math.cos(gate.gateRy) * metres];
    const isGoal = !finaleOpen && goalIndex === index;
    const step = returnDistance(isGoal, RETURN_STEP_NEAR, (metres) => { const [x, , z] = out(metres); return plan.physics.canStandAt(x, z); });
    if (step === undefined) return { arrival: arrivalFor(spec), from: null };
    const at = out(step);
    return { arrival: { at, yaw: yawFacing(at, returnLookAt(isGoal, gate.gate, out(step + WAY_OUT_LOOK))), pitch: 0.05, lead: [] }, from: gate.gate };
  });
  const spawn = arrival.at;
  const player = useRef({ x: spawn[0], z: spawn[2] });
  const flyover = useRealmArrival({ spawn, landmark: FINALE_AT, bounds: BOUNDS, returnFrom: from });

  const progress = useMemo(() => valleyProgress(worldState, victory), [worldState, victory]);
  const guide = useMemo<ValleyGuide | null>(() => {
    if (victory) return null;
    if (finaleOpen) return { route: routeFrom(arrival, FINALE_ROUTE), at: FINALE_AT, colour: "#b48cff", label: "POST-TEST", sub: "The Great Hall" };
    if (stoneGoal) return { route: [], at: TRAIL6[goalStone], colour: STONE_GOLD, label: `WEEK ${goalStone + 1}`, sub: "Walk to the glowing stone" };
    const goal = DISTRICTS[goalIndex];
    const real = worldState.districts.find((district) => district.id === goal.id);
    return { route: routeFrom(arrival, ROUTES[goalIndex]), at: goal.centre, colour: goal.colour, label: `WEEK ${worldState.currentWeek}`, sub: real?.label ?? goal.name };
  }, [arrival, finaleOpen, goalIndex, goalStone, stoneGoal, victory, worldState]);

  const targets = useMemo<WorldInteractionTarget[]>(() => [
    ...(spec.trail
      ? TRAIL6.map((at, k) => ({ id: stoneId(k), position: at, distance: STONE_REACH }))
      : DISTRICTS.map((place) => ({ id: place.id, position: place.gate, distance: GATE_REACH }))),
    ...(finaleOpen ? [{ id: FINALE_ID, position: FINALE_AT, distance: 9 }] : []),
  ], [finaleOpen, spec.trail]);

  // Lost data: remembered per realm and level, with a short note each time a piece is found.
  const lastFound = useRef(found);
  useEffect(() => {
    const fresh = found.findIndex((hit, i) => hit && !lastFound.current[i]);
    lastFound.current = found;
    if (fresh < 0) return;
    saveHunt(level, found);
    const name = LOST_DATA[fresh].name.replace(/^a lost /, "");
    setToast(`Lost ${name} found · ${found.filter(Boolean).length} of ${LOST_DATA.length}`);
  }, [found, level]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const find = useCallback((i: number) => setFound((was) => (was[i] ? was : was.map((hit, k) => hit || k === i))), []);

  // A week's stone opens that week: walked up to, or tapped from anywhere it can be seen.
  const tapStone = useCallback((index: number) => {
    const node = worldState.weekNodes.find((candidate) => candidate.week === index + 1);
    if (node && node.state !== "locked") link.enterWeek(node);
  }, [link, worldState.weekNodes]);
  const nearStoneIndex = spec.trail ? TRAIL6.findIndex((_, k) => stoneId(k) === nearestId) : -1;
  const nearStoneLook = nearStoneIndex >= 0 ? progress.stones[nearStoneIndex] : null;

  const nearDistrict = worldState.districts.find((district) => district.id === nearestId) ?? null;
  const nearFinale = nearestId === FINALE_ID && finaleOpen;
  const pickerDistrict = worldState.districts.find((district) => district.id === pickerDistrictId) ?? null;
  const act = useCallback(() => {
    if (nearFinale) link.startNext();
    else if (nearStoneIndex >= 0) tapStone(nearStoneIndex);
    else if (nearDistrict && nearDistrict.state !== "locked") setPickerDistrictId(nearDistrict.id);
  }, [link, nearDistrict, nearFinale, nearStoneIndex, tapStone]);
  const closePicker = useCallback(() => setPickerDistrictId(null), []);

  // Today's realm quests (the Explorer's Map, Banish the Fog, Help Dot), played here once a lesson opens them.
  const realmQuests = useStatRealmQuests({
    level: statLevel, trail: spec.trail, standAt: goalStone, canStandAt: plan.physics.canStandAt, groundAt: plan.physics.groundHeightAt, player,
    fallbackLesson: { level, week: Math.max(1, worldState.currentWeek) },
  });
  const camera: V3 = [spawn[0] + Math.sin(arrival.yaw) * 12, 6, spawn[2] + Math.cos(arrival.yaw) * 12];

  return (
    <main data-world3d-root data-realm-world-v2="statistics" style={{ position: "relative", width: "100vw", height: "100dvh", overflow: "hidden", backgroundColor: theme.sky, touchAction: "none" }}>
      <Canvas key={statLevel} shadows camera={{ position: camera, fov: 52, near: 0.3, far: 3000 }} dpr={[1, 1.5]} gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1, ...POST_EFFECTS_CANVAS_GL }}>
        <Suspense fallback={null}>
          <Reflections />
          <StatisticaValley plan={plan} weeks={countWeeksCleared(worldState)} victory={victory} shattering={false} found={found} onFind={find} onTapStone={tapStone} guide={guide} progress={progress} />
          <CameraObstacleColumns columns={plan.cameraColumns} />
          <SharedThirdPersonPlayer initialPosition={spawn} spawnTarget={spawn} moveInput={moveInput} touchLookRightHalf bounds={BOUNDS} canStandAt={plan.physics.canStandAt} groundHeightAt={plan.physics.groundHeightAt} swimSurfaceAt={plan.physics.swimSurfaceAt} solidHeightAt={plan.physics.solidHeightAt} cameraPosts={plan.cameraPosts}
            interactionTargets={targets} onNearestTargetId={setNearestId} initialYaw={arrival.yaw} initialPitch={arrival.pitch} movementEnabled={!flyover.playing} cameraIntroRef={flyover.cameraIntroRef} speed={8} positionRef={player} />
          <PlayerBlob player={player} height={plan.physics.groundHeightAt} />
          <LostDataFinder pieces={spec.trail ? TRAIL_FINDS : LOST_DATA.map((piece) => piece.at)} found={found} player={player} onFind={find} onNear={NO_NEAREST_PIECE} />
          {realmQuests.scene}
          <WorldPostEffects>
            <Bloom intensity={0.7} luminanceThreshold={0.95} luminanceSmoothing={0.15} mipmapBlur radius={0.6} />
            <Vignette eskil={false} offset={0.25} darkness={0.42} />
          </WorldPostEffects>
        </Suspense>
      </Canvas>

      <WorldHUD
        context="realm"
        realmId="statistics"
        preview={preview}
        accent={theme.accent}
        mission={{ eyebrow: "NEXT UP", title: `Statistica · ${level === "Prep" ? "Ground" : level.replace("Year", "Level")}`, detail: worldState.nextActivity.label }}
        primaryAction={{ label: "RETURN TO TOWER", icon: "door", onClick: link.goTower }}
        onQuickStart={link.startNext}
        primaryLabel={nextStep.buttonLabel}
        primaryDisabled={link.opening}
        holdRealmQuestCard={flyover.playing}
      />
      {realmQuests.overlay}
      {flyover.playing || realmQuests.playing ? null : <RealmGuide realmId="statistics" level={level} realmName="Statistica" accent={theme.accent} world={worldState} />}
      <WorldTouchControls input={moveInput} onChange={setMoveInput} />
      <WorldKeyHints />
      {nearStoneLook && !realmQuests.prompting ? <WorldInteractionPrompt location={`Week ${nearStoneIndex + 1}`} status={STONE_STATUS[nearStoneLook]} actionLabel={`START WEEK ${nearStoneIndex + 1}`} disabled={nearStoneLook === "locked"} busy={link.opening} onAction={act} /> : null}
      {!pickerDistrict && nearDistrict && !realmQuests.prompting ? <WorldInteractionPrompt location={nearDistrict.label} status={PROMPT_STATUS[nearDistrict.state]} actionLabel="ENTER DISTRICT" disabled={nearDistrict.state === "locked"} onAction={act} /> : null}
      {!pickerDistrict && nearFinale && !realmQuests.prompting ? <WorldInteractionPrompt location="The Great Hall" status="POST-TEST" actionLabel="START THE POST-TEST" busy={link.opening} onAction={act} /> : null}
      <KeyboardWorldAction enabled={!pickerDistrict && !realmQuests.prompting && (nearFinale || Boolean(nearDistrict) || (nearStoneLook != null && nearStoneLook !== "locked"))} onAction={act} />
      {pickerDistrict ? <RealmWeekPicker district={pickerDistrict} worldState={worldState} accent={theme.accent} opening={link.opening} onPick={link.enterWeek} onClose={closePicker} /> : null}
      {toast ? <div role="status" style={{ position: "absolute", top: "24%", left: "50%", transform: "translateX(-50%)", zIndex: 30, pointerEvents: "none", borderRadius: 999, padding: "9px 18px", background: "rgba(19,24,23,.86)", color: "#fff4dd", fontSize: 15, fontWeight: 900, whiteSpace: "nowrap", boxShadow: "0 10px 26px rgba(0,0,0,.28)" }}>{toast}</div> : null}
    </main>
  );
}
