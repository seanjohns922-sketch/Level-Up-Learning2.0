"use client";

import { Canvas } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Bloom, Vignette } from "@react-three/postprocessing";
import { POST_EFFECTS_CANVAS_GL, WorldPostEffects } from "@/components/world3d/WorldRendering";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import RealmGuide from "@/components/world3d/RealmGuide";
import { RealmWeekPicker } from "@/components/world3d/realm-v2/RealmWeekPicker";
import { useRealmWorldLink, type RealmWorldLink } from "@/components/world3d/realm-v2/useRealmWorldLink";
import { streetFacing } from "@/lib/world3d/realm-world-link";
import { useRealmArrival } from "@/components/world3d/realm-v2/useRealmArrival";
import {
  EMPTY_WORLD_MOVE_INPUT,
  KeyboardWorldAction,
  SharedThirdPersonPlayer,
  type WorldMoveInput,
} from "@/components/world3d/SharedWorldPlayer";
import { WorldTouchControls } from "@/components/world3d/WorldTouchControls";
import { WorldKeyHints } from "@/components/world3d/WorldKeyHints";
import { CameraObstacleColumns } from "@/components/world3d/CameraObstacle";
import { WorldHUD } from "@/components/world3d/WorldHUD";
import { WorldInteractionPrompt } from "@/components/world3d/WorldInteractionPrompt";
import { getNumberNexusLevelTheme } from "@/lib/number-nexus-visuals";
import type { RealmLevelId } from "@/lib/realms/realm-dashboard-config";
import { getNumberNexusWorldState } from "@/lib/world3d/number-nexus-level3-state";
import type { RealmWorldGateState, RealmWorldState } from "@/lib/world3d/realm-world-state";
import { POWER_UP_TYPES } from "./NexusCityLife";
import { useNexusRealmQuests } from "./NexusRealmQuests";
import {
  FINALE_DISTRICT, GRID_DISTRICTS, GRID_SPAWN, LEVEL_SPECS, NEXUS_LEVELS, NexusLevelCity, P, TRAIL12, WEEKS,
  besideGate, gridBounds, gridCameraColumns, gridGate, makeGridPhysics, powerUpSpots, useGridTowers, wayTarget, weeksBannerLabel,
  type CityProgress, type NexusLevel, type WayGoal,
} from "./NexusGridCity";
import type { V3 } from "./NexusKit";
import type { StoneLook } from "./NexusWorlds";

const REALM_NAME = "Number Nexus";
const GATE_REACH = 9;
/** Close enough to a week's stone (Ground and Level 1) to start that week. */
const STONE_REACH = 4.5;
/** On the Ground and Level 1 trail the explorer starts this far south of the week's stone, facing it. */
const STONE_APPROACH = 7;
/** The plaza lane a new arrival walks up when there is no goal to lead to: clear of the monument. */
const SPAWN_LANE_X = 4.5;
/** Back from the Legend Tower, the explorer stands this much further down the boulevard than at a district gate. */
const TOWER_RETURN_BACK = 10;
const STATUS_TEXT: Record<RealmWorldGateState, string> = { completed: "COMPLETED", current: "CURRENT", available: "AVAILABLE", locked: "LOCKED" };
const STONE_LOOK: Record<RealmWorldGateState, StoneLook> = { completed: "done", current: "current", available: "open", locked: "locked" };

const toNexusLevel = (level: RealmLevelId): NexusLevel => ((NEXUS_LEVELS as readonly string[]).includes(level) ? (level as NexusLevel) : "Year 3");

/** The realm's own progress, in the shape the shared realm-world connector reads. */
function readNexusWorldState(level: RealmLevelId, preview: boolean): RealmWorldState {
  const state = getNumberNexusWorldState({ level, preview });
  return {
    realmId: state.realmId,
    level: state.level,
    currentWeek: state.currentWeek,
    currentDistrictId: state.currentDistrictId,
    playableWeeks: state.playableWeeks,
    completedWeeks: state.completedWeeks,
    districts: state.districts.map((district) => ({
      ...district,
      accent: GRID_DISTRICTS.find((grid) => grid.id === district.id)?.colour ?? "#22d3c5",
      motif: district.id,
    })),
    weekNodes: state.weekNodes,
    nextActivity: state.nextActivity,
  };
}

function nextGoal(link: RealmWorldLink, trail: boolean): WayGoal | null {
  if (link.victory) return null;
  if (link.nextStep.kind === "posttest") return trail ? null : { kind: "finale" };
  if (trail) return { kind: "stone", index: Math.min(Math.max(link.currentWeek, 1), WEEKS) - 1 };
  const district = link.worldState.districts.find((candidate) => candidate.weeks.includes(link.currentWeek));
  const index = GRID_DISTRICTS.findIndex((grid) => grid.id === district?.id);
  return index >= 0 ? { kind: "district", index } : null;
}

function cityProgress(link: RealmWorldLink, goal: WayGoal | null): CityProgress {
  const { districts, weekNodes, completedWeeks } = link.worldState;
  return {
    weeksCleared: link.weeksCleared,
    victory: link.victory,
    districts: GRID_DISTRICTS.map((grid) => {
      const district = districts.find((candidate) => candidate.id === grid.id);
      if (!district) return { label: "", weeksLabel: "", look: "locked" as const, done: 0 };
      const cleared = district.weeks.filter((week) => completedWeeks.includes(week)).length;
      return { label: district.label, weeksLabel: weeksBannerLabel(district.weeks), look: district.state, done: cleared / Math.max(1, district.weeks.length) };
    }),
    stones: Array.from({ length: WEEKS }, (_, index) => {
      const node = weekNodes.find((candidate) => candidate.week === index + 1);
      return node ? STONE_LOOK[node.state] : "locked";
    }),
    goal,
  };
}

const stoneId = (index: number) => `week-${index + 1}`;

/**
 * Where the explorer starts. On the Ground and Level 1 trail: just south of the week's stone, facing it, so
 * the week to play is the first thing in view. Otherwise on the street beside the gate they left from, facing
 * along it towards the next goal (at the Legend Tower, facing its gate from the boulevard's lane, the camera
 * behind), or at the plaza's south edge in the lane that leads to the next goal, so the first steps miss the monument.
 */
function startPose(arrivedFromId: string | null, goal: WayGoal | null, trail: boolean) {
  if (goal?.kind === "stone") {
    // In the lane the way's arrows run up (the middle of the boulevard has street lights).
    const lane = wayTarget(goal)?.path[0]?.[0] ?? SPAWN_LANE_X;
    return { position: [lane, GRID_SPAWN[1], TRAIL12[goal.index][2] + STONE_APPROACH] as V3, yaw: 0, from: null };
  }
  const index = trail ? -1 : GRID_DISTRICTS.findIndex((grid) => grid.id === arrivedFromId);
  if (index < 0) {
    const lane = wayTarget(goal)?.path[0]?.[0] || SPAWN_LANE_X;
    return { position: [lane, GRID_SPAWN[1], GRID_SPAWN[2]] as V3, yaw: 0, from: null };
  }
  const position = besideGate(index), from = gridGate(index).at;
  // The boulevard's middle has the tower gate's posts: stand in the lane, as at the plaza, far enough
  // back that the whole gate is in view.
  if (index === FINALE_DISTRICT) return { position: [SPAWN_LANE_X, position[1], position[2] + TOWER_RETURN_BACK] as V3, yaw: 0, from };
  return { position, yaw: streetFacing(position[2], wayTarget(goal)?.at[2], P / 2), from };
}

const HUNT_KEY_PREFIX = "reliq:realm-hunt:v1:number:";

function readFound(key: string, count: number): boolean[] {
  const found = Array.from({ length: count }, () => false);
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    if (Array.isArray(saved)) saved.forEach((index) => { if (Number.isInteger(index) && index >= 0 && index < count) found[index] = true; });
  } catch { /* storage unavailable or corrupt: start the hunt afresh */ }
  return found;
}

function Reflections() {
  return (
    <Environment resolution={128} frames={1} background={false} environmentIntensity={0.35}>
      <color attach="background" args={["#06161a"]} />
      <Lightformer intensity={1.4} color="#5eead4" position={[0, 12, -20]} scale={[30, 6, 1]} />
      <Lightformer intensity={0.8} color="#ffcf7a" position={[-20, 6, 10]} scale={[12, 12, 1]} />
    </Environment>
  );
}

/**
 * Number Nexus as a growing 3D city (Ground to Level 6), driven by the student's real progress.
 * District gates open a week picker, the HUD's main button opens the next lesson, quiz or post-test,
 * and on Ground and Level 1 the weeks are stones up the boulevard, each started by walking up to it.
 */
export default function NumberNexusAdventureWorld({ level, preview }: { level: RealmLevelId; preview: boolean }) {
  const nexusLevel = toNexusLevel(level);
  const spec = LEVEL_SPECS[nexusLevel];
  const trail = spec.trail;
  const theme = getNumberNexusLevelTheme(level);
  const accent = theme.energyAccent;
  const previewQuery = preview ? "&teacher_preview=1" : "";
  const readWorldState = useCallback(() => readNexusWorldState(level, preview), [level, preview]);
  const link = useRealmWorldLink({
    realmId: "number",
    level,
    worldHref: `/world/number-nexus?level=${encodeURIComponent(level)}${previewQuery}`,
    towerHref: `/world/tower?spawn=number-return${previewQuery}`,
    readWorldState,
  });
  const { worldState } = link;

  const goal = nextGoal(link, trail);
  const progress = cityProgress(link, goal);

  const [pose] = useState(() => startPose(link.arrivedFrom?.id ?? null, goal, trail));
  const player = useRef({ x: pose.position[0], z: pose.position[2] });
  const [moveInput, setMoveInput] = useState<WorldMoveInput>(EMPTY_WORLD_MOVE_INPUT);
  const [nearestId, setNearestId] = useState<string | null>(null);
  const [pickerId, setPickerId] = useState<string | null>(null);

  const towers = useGridTowers(nexusLevel);
  const physics = useMemo(() => makeGridPhysics(nexusLevel, towers), [nexusLevel, towers]);
  const cameraColumns = useMemo(() => gridCameraColumns(towers), [towers]);
  const bounds = useMemo(() => gridBounds(spec), [spec]);
  const arrival = useRealmArrival({ spawn: pose.position, landmark: gridGate(FINALE_DISTRICT).at, bounds, returnFrom: pose.from });
  const targets = useMemo(() => (trail
    ? TRAIL12.map((at, index) => ({ id: stoneId(index), position: at, distance: STONE_REACH }))
    : GRID_DISTRICTS.map((grid, index) => ({ id: grid.id, position: gridGate(index).at, distance: GATE_REACH }))), [trail]);

  // The lost power-up hunt is just for fun: it lives on this device, per level, and never touches learning progress.
  const spots = useMemo(() => powerUpSpots(nexusLevel), [nexusLevel]);
  const huntKey = `${HUNT_KEY_PREFIX}${level}`;
  const [found, setFound] = useState(() => readFound(huntKey, spots.length));
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const findPowerUp = (index: number) => {
    if (found[index]) return;
    const next = found.map((done, k) => done || k === index);
    setFound(next);
    setToast(`${POWER_UP_TYPES[spots[index].type].name} found · ${next.filter(Boolean).length} of ${spots.length}`);
    try { window.localStorage.setItem(huntKey, JSON.stringify(next.flatMap((done, k) => (done ? [k] : [])))); } catch { /* storage unavailable: the find still counts this visit */ }
  };

  // Today's realm quests (Crystal Hunt, Banish the Fog, Help a villager), played here once a lesson opens them.
  const realmQuests = useNexusRealmQuests({ level: nexusLevel, canStandAt: physics.canStandAt, player, fallbackLesson: { level, week: Math.max(1, worldState.currentWeek) } });

  // A week's stone opens that week: walked up to, or tapped from anywhere it can be seen.
  const tapStone = (index: number) => {
    const node = worldState.weekNodes.find((candidate) => candidate.week === index + 1);
    if (!node || node.state === "locked") return;
    link.enterWeek(node);
  };
  const nearStone = trail ? worldState.weekNodes.find((node) => stoneId(node.week - 1) === nearestId) ?? null : null;
  const enterStone = () => { if (nearStone) tapStone(nearStone.week - 1); };

  const nearDistrict = worldState.districts.find((district) => district.id === nearestId) ?? null;
  const atOpenFinale = nearestId === GRID_DISTRICTS[FINALE_DISTRICT].id && link.nextStep.kind === "posttest";
  const enterGate = () => {
    if (!nearDistrict || nearDistrict.state === "locked") return;
    if (atOpenFinale) link.startNext();
    else setPickerId(nearDistrict.id);
  };
  const closePicker = useCallback(() => setPickerId(null), []);
  const pickerDistrict = worldState.districts.find((district) => district.id === pickerId) ?? null;

  const cameraStart: V3 = [pose.position[0], 5, pose.position[2] + 13];
  const promptOpen = !pickerDistrict && !realmQuests.prompting;
  const canEnter = promptOpen && ((nearDistrict != null && nearDistrict.state !== "locked") || (nearStone != null && nearStone.state !== "locked"));

  return (
    <main data-world3d-root style={{ position: "relative", width: "100vw", height: "100dvh", overflow: "hidden", background: "#02080b", touchAction: "none" }}>
      <Canvas
        key={nexusLevel}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
        camera={{ position: cameraStart, fov: 52, near: 0.1, far: 2000 }}
        dpr={[1, 1.5]}
        gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1, ...POST_EFFECTS_CANVAS_GL }}
      >
        <Suspense fallback={null}>
          <Reflections />
          {realmQuests.scene}
          <NexusLevelCity level={nexusLevel} towers={towers} progress={progress} found={found} onFind={findPowerUp} onTapStone={tapStone} player={player} />
          <CameraObstacleColumns columns={cameraColumns} />
          <SharedThirdPersonPlayer
            initialPosition={pose.position}
            initialYaw={pose.yaw}
            initialPitch={-0.16}
            moveInput={moveInput}
            touchLookRightHalf
            movementEnabled={!pickerDistrict && !arrival.playing}
            cameraIntroRef={arrival.cameraIntroRef}
            bounds={bounds}
            canStandAt={physics.canStandAt}
            groundHeightAt={physics.groundHeightAt}
            interactionTargets={targets}
            onNearestTargetId={setNearestId}
            speed={9}
            positionRef={player}
          />
          <WorldPostEffects>
            <Bloom intensity={0.9} luminanceThreshold={0.5} luminanceSmoothing={0.3} mipmapBlur radius={0.7} levels={6} />
            <Vignette eskil={false} offset={0.22} darkness={0.6} />
          </WorldPostEffects>
        </Suspense>
      </Canvas>

      <WorldHUD
        context="realm"
        realmId="number"
        preview={preview}
        accent={accent}
        mission={{
          eyebrow: "NEXT UP",
          title: `${REALM_NAME} · ${level === "Prep" ? "Ground" : level.replace("Year", "Level")}`,
          detail: worldState.nextActivity.label,
        }}
        primaryAction={{ label: "RETURN TO TOWER", icon: "door", onClick: link.goTower }}
        onQuickStart={link.startNext}
        primaryLabel={link.nextStep.buttonLabel}
        holdRealmQuestCard={arrival.playing}
      />
      {realmQuests.overlay}
      {arrival.playing || realmQuests.playing ? null : <RealmGuide realmId="number" level={level} realmName={REALM_NAME} accent={accent} world={worldState} />}

      <WorldTouchControls input={moveInput} onChange={setMoveInput} />
      <WorldKeyHints />
      {nearStone && promptOpen ? (
        <WorldInteractionPrompt
          location={`Week ${nearStone.week}`}
          status={STATUS_TEXT[nearStone.state]}
          actionLabel={`START WEEK ${nearStone.week}`}
          disabled={nearStone.state === "locked"}
          busy={link.opening}
          onAction={enterStone}
        />
      ) : null}
      {nearDistrict && promptOpen ? (
        <WorldInteractionPrompt
          location={nearDistrict.label}
          status={`${nearDistrict.weekRangeLabel.replace("-", "–")} · ${STATUS_TEXT[nearDistrict.state]}`}
          actionLabel={atOpenFinale ? "START THE POST-TEST" : "ENTER DISTRICT"}
          disabled={nearDistrict.state === "locked"}
          busy={link.opening}
          onAction={enterGate}
        />
      ) : null}
      <KeyboardWorldAction enabled={canEnter} onAction={nearStone ? enterStone : enterGate} />

      {pickerDistrict ? (
        <RealmWeekPicker district={pickerDistrict} worldState={worldState} accent={pickerDistrict.accent} opening={link.opening} onPick={link.enterWeek} onClose={closePicker} />
      ) : null}
      {toast ? (
        <div role="status" style={{ position: "absolute", left: "50%", top: "max(16px, env(safe-area-inset-top))", transform: "translateX(-50%)", zIndex: 30, maxWidth: "calc(100vw - 760px)", minWidth: 200, padding: "9px 16px", borderRadius: 999, background: "rgba(19,24,23,.86)", border: `1px solid ${accent}`, color: "#fff", fontSize: 14, fontWeight: 900, textAlign: "center", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", pointerEvents: "none", boxShadow: "0 10px 26px rgba(0,0,0,.3)" }}>
          {toast}
        </div>
      ) : null}
    </main>
  );
}
