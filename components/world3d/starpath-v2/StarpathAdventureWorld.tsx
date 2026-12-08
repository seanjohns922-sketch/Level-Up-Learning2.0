"use client";

import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Bloom, Vignette } from "@react-three/postprocessing";
import { POST_EFFECTS_CANVAS_GL, WorldPostEffects } from "@/components/world3d/WorldRendering";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import RealmGuide from "@/components/world3d/RealmGuide";
import { RealmWeekPicker } from "@/components/world3d/realm-v2/RealmWeekPicker";
import { useRealmWorldLink } from "@/components/world3d/realm-v2/useRealmWorldLink";
import { useRealmArrival } from "@/components/world3d/realm-v2/useRealmArrival";
import {
  EMPTY_WORLD_MOVE_INPUT,
  KeyboardWorldAction,
  SharedThirdPersonPlayer,
  type WorldInteractionTarget,
  type WorldMoveInput,
} from "@/components/world3d/SharedWorldPlayer";
import { WorldTouchControls } from "@/components/world3d/WorldTouchControls";
import { WorldKeyHints } from "@/components/world3d/WorldKeyHints";
import { WorldHUD } from "@/components/world3d/WorldHUD";
import { WorldInteractionPrompt } from "@/components/world3d/WorldInteractionPrompt";
import { getStarpathLevelTheme } from "@/lib/starpath-visuals";
import type { RealmLevelId } from "@/lib/realms/realm-dashboard-config";
import type { RealmWorldGateState, RealmWorldState } from "@/lib/world3d/realm-world-state";
import { getStarpathWorldState } from "@/lib/world3d/starpath-world-state";
import { WAY_OUT_LOOK, returnDistance, returnLookAt, yawFacing } from "@/lib/world3d/realm-world-link";
import type { GateLook, V3 } from "./StarpathKit";
import { LOST_NAMES, PAD_RADIUS, type StoneState } from "./StarpathLandmarks";
import { goalPoint, routeTo } from "./StarpathWayfinding";
import { LEVEL_SPECS, StarpathLevel, WEEKS, makePhysics, useLevel, type Layout, type StarProgress } from "./StarpathWorld";
import { useStarpathRealmQuests } from "./StarpathRealmQuests";

const REALM_NAME = "Starpath";
const FINALE_TARGET = "starpath-finale";
const GATE_LOOK: Record<RealmWorldGateState, GateLook> = { locked: "locked", available: "current", current: "current", completed: "completed" };
const STONE_LOOK: Record<RealmWorldGateState, StoneState> = { locked: "locked", available: "current", current: "current", completed: "done" };
const PROMPT_STATUS: Record<RealmWorldGateState, string> = { locked: "LOCKED", available: "OPEN", current: "CURRENT", completed: "MASTERED" };

/** The student's real progress in the shape the sky islands draw it. Districts keep the realm state's order. */
function starProgress(worldState: RealmWorldState, { weeksCleared, victory, postTest }: { weeksCleared: number; victory: boolean; postTest: boolean }): StarProgress {
  const goalDistrict = Math.max(0, worldState.districts.findIndex((district) => district.id === worldState.currentDistrictId));
  return {
    districts: worldState.districts.map((district) => GATE_LOOK[district.state]),
    restored: worldState.districts.map((district) => (victory ? 1 : district.weeks.filter((week) => worldState.completedWeeks.includes(week)).length / district.weeks.length)),
    stones: Array.from({ length: WEEKS }, (_, index) => STONE_LOOK[worldState.weekNodes.find((node) => node.week === index + 1)?.state ?? "locked"]),
    weeksCleared,
    currentWeek: worldState.currentWeek,
    goal: victory ? null : postTest ? "finale" : goalDistrict,
    victory,
  };
}

/** Facing its gate, an explorer back from a lesson stands this far out from it. */
const RETURN_STEP_NEAR = 1.5;

/** Back from a lesson: just outside the gate of the district it was opened from, facing its gate while it is the goal, otherwise out along its bridge. */
function spawnBeside(layout: Layout, districtIndex: number, goal: StarProgress["goal"], canStandAt: (x: number, z: number) => boolean): { position: V3; yaw: number; from: V3 } {
  const gate = layout.gates[districtIndex].at;
  const island = layout.islands.filter((candidate) => candidate.kind === "district")[districtIndex].at;
  const outX = gate[0] - island[0], outZ = gate[2] - island[2], length = Math.hypot(outX, outZ) || 1;
  const out = (metres: number): V3 => [gate[0] + (outX / length) * metres, 0.75, gate[2] + (outZ / length) * metres];
  const facingGate = goal == null || goal === districtIndex;
  const step = returnDistance(facingGate, RETURN_STEP_NEAR, (metres) => { const [x, , z] = out(metres); return canStandAt(x, z); }) ?? RETURN_STEP_NEAR;
  const position = out(step);
  return { position, from: gate, yaw: yawFacing(position, returnLookAt(facingGate, gate, out(step + WAY_OUT_LOOK))) };
}

/** How far along the star trail a new arrival faces: far enough to point down the trail, not at the plaza's middle. */
const TRAIL_LOOK_AHEAD = 6;

/**
 * How far a new arrival may turn from facing straight up the plaza (yaw 0). The spawn is near the
 * plaza's south edge, so the follow camera sits behind it over the dock bridge, the rim's one open
 * gap: turned further, the camera would sit among the rim's cottages and banners.
 */
const SPAWN_YAW_SPREAD = 0.3;

/** A new arrival on the plaza faces along the star trail towards this week's gate (as far as the open gap behind allows), so the first steps follow it. */
function spawnYaw(layout: Layout, goal: StarProgress["goal"]) {
  if (goal == null) return 0;
  const [x, , z] = layout.spawn;
  const ahead = routeTo(layout, goal).find((point) => Math.hypot(point[0] - x, point[2] - z) >= TRAIL_LOOK_AHEAD);
  // The player walks along (-sin yaw, -cos yaw).
  return ahead ? THREE.MathUtils.clamp(Math.atan2(x - ahead[0], z - ahead[2]), -SPAWN_YAW_SPREAD, SPAWN_YAW_SPREAD) : 0;
}

function huntKey(level: RealmLevelId) {
  return `reliq:realm-hunt:v1:space:${level}`;
}

function readHunt(level: RealmLevelId): boolean[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(huntKey(level)) ?? "[]");
    return LOST_NAMES.map((_, index) => Array.isArray(saved) && saved[index] === true);
  } catch {
    return LOST_NAMES.map(() => false);
  }
}

/** The lost-shape hunt: found shapes stay found for this level on this device. */
function useLostShapeHunt(level: RealmLevelId) {
  const [found, setFound] = useState(() => readHunt(level));
  const [toast, setToast] = useState<string | null>(null);
  // Walking into a shape reports it every frame until React re-renders, so count each one once.
  const foundRef = useRef(found);
  const find = useCallback((index: number) => {
    if (foundRef.current[index]) return;
    const next = foundRef.current.map((value, k) => value || k === index);
    foundRef.current = next;
    setFound(next);
    try { window.localStorage.setItem(huntKey(level), JSON.stringify(next)); } catch { /* private mode: the hunt just isn't remembered */ }
    const count = next.filter(Boolean).length;
    setToast(count === next.length ? `All ${count} lost shapes found!` : `Lost ${LOST_NAMES[index].toLowerCase()} found · ${count} of ${next.length}`);
  }, [level]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  return { found, find, toast };
}

function Reflections() {
  return (
    <Environment resolution={128} frames={1} background={false} environmentIntensity={0.5}>
      <color attach="background" args={["#1a1850"]} />
      <Lightformer intensity={1.6} color="#c4b5fd" position={[0, 14, -20]} scale={[30, 6, 1]} />
      <Lightformer intensity={1.2} color="#ffd9b0" position={[-20, 6, 10]} scale={[12, 12, 1]} />
      <Lightformer intensity={0.9} color="#a7e9ff" position={[20, 4, 10]} scale={[12, 8, 1]} />
    </Environment>
  );
}

/**
 * The live Starpath world: the sky islands that grow with the student, driven by their real
 * progress. Ground and Level 1 are a trail of star stones to tap; Level 2 up is walked, with a
 * gate for each district. The on-screen UI is the same as every other realm world.
 */
export default function StarpathAdventureWorld({ level, preview }: { level: RealmLevelId; preview: boolean }) {
  const theme = getStarpathLevelTheme(level);
  const previewQuery = preview ? "&teacher_preview=1" : "";
  const readWorldState = useCallback(() => getStarpathWorldState({ preview, level }), [level, preview]);
  const link = useRealmWorldLink({
    realmId: "space",
    level,
    worldHref: `/world/starpath?level=${encodeURIComponent(level)}${previewQuery}`,
    towerHref: `/world/tower?spawn=space-return${previewQuery}`,
    readWorldState,
  });
  const { worldState, nextStep, weeksCleared, victory, enterWeek, startNext } = link;
  const postTestOpen = nextStep.kind === "posttest";
  const progress = useMemo(() => starProgress(worldState, { weeksCleared, victory, postTest: postTestOpen }), [worldState, weeksCleared, victory, postTestOpen]);
  const hunt = useLostShapeHunt(level);

  const spec = LEVEL_SPECS[level];
  const trail = spec.trail;
  const data = useLevel(level);
  const layout = data.layout;
  const physics = useMemo(() => makePhysics(layout, data.obstacles), [layout, data.obstacles]);
  const bounceAt = useCallback((x: number, z: number) => (layout.pads.some((pad) => Math.hypot(x - pad[0], z - pad[2]) <= PAD_RADIUS) ? 2.2 : 0), [layout]);
  const route = useMemo(() => (trail || progress.goal == null ? [] : routeTo(layout, progress.goal)), [trail, progress.goal, layout]);
  const playerRef = useRef({ x: 0, z: 0 });

  // Captured once: the player starts here and then walks freely, even as progress refreshes.
  const [start] = useState(() => {
    const index = link.arrivedFrom ? worldState.districts.findIndex((district) => district.id === link.arrivedFrom?.id) : -1;
    if (trail) return { position: layout.spawn, yaw: 0, from: null };
    return index >= 0 ? spawnBeside(layout, index, progress.goal, physics.canStandAt) : { position: layout.spawn, yaw: spawnYaw(layout, progress.goal), from: null };
  });
  const arrival = useRealmArrival({ enabled: !trail, spawn: start.position, landmark: layout.finale.at, bounds: layout.bounds, returnFrom: start.from });

  const [moveInput, setMoveInput] = useState<WorldMoveInput>(EMPTY_WORLD_MOVE_INPUT);
  const [nearestId, setNearestId] = useState<string | null>(null);
  const [pickerDistrictId, setPickerDistrictId] = useState<string | null>(null);
  const closePicker = useCallback(() => setPickerDistrictId(null), []);

  // Ground and Level 1 have no gates to walk to: their stones are tapped instead.
  const targets = useMemo<WorldInteractionTarget[]>(() => (trail ? [] : [
    ...worldState.districts.map((district, index) => ({ id: district.id, position: layout.gates[index].at, distance: 8 })),
    { id: FINALE_TARGET, position: goalPoint(layout, "finale"), distance: 7 },
  ]), [layout, trail, worldState.districts]);

  const standAt = Math.min(WEEKS, Math.max(1, progress.currentWeek)) - 1;
  // Today's realm quests (the Star Fragment Hunt, Banish the Fog, Help Nova), played here once a lesson opens them.
  const realmQuests = useStarpathRealmQuests({
    level, trail, stones: layout.stones, standAt, pickups: layout.pickups, canStandAt: physics.canStandAt, groundAt: physics.groundHeightAt, player: playerRef,
    fallbackLesson: { level, week: Math.max(1, progress.currentWeek) },
  });

  const nearDistrict = worldState.districts.find((district) => district.id === nearestId) ?? null;
  const nearFinale = nearestId === FINALE_TARGET;
  const pickerDistrict = worldState.districts.find((district) => district.id === pickerDistrictId) ?? null;
  const prompt = pickerDistrict || realmQuests.prompting ? null : nearDistrict ? {
    location: nearDistrict.label,
    status: `${nearDistrict.weekRangeLabel.replace("-", "–")} · ${PROMPT_STATUS[nearDistrict.state]}`,
    actionLabel: "ENTER DISTRICT",
    disabled: nearDistrict.state === "locked",
    onAction: () => setPickerDistrictId(nearDistrict.id),
  } : nearFinale ? {
    location: "Star Citadel",
    status: victory ? "RESTORED" : postTestOpen ? "POST-TEST" : "LOCKED",
    actionLabel: "START THE POST-TEST",
    disabled: !postTestOpen,
    onAction: startNext,
  } : null;

  const tapStone = useCallback((index: number, state: StoneState) => {
    const node = worldState.weekNodes.find((candidate) => candidate.week === index + 1);
    if (node && state !== "locked") enterWeek(node);
  }, [enterWeek, worldState.weekNodes]);

  const stone = layout.stones[standAt];
  const finaleZ = layout.finale.at[2];
  const cameraPosition: V3 = trail ? [stone[0] + 4, stone[1] + 10, stone[2] + 19] : [0, 78 * spec.k, 105 * spec.k];
  const orbitTarget: V3 = trail ? [stone[0] * 0.3, 2, stone[2] - 8] : [0, 4, finaleZ * 0.48];

  return (
    <main data-world3d-root data-realm-world-v2="space" style={{ position: "relative", width: "100vw", height: "100dvh", overflow: "hidden", backgroundColor: "#0b0a2a" }}>
      <Canvas camera={{ position: cameraPosition, fov: 52, near: 0.1, far: 6000 }} dpr={[1, 1.5]} gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.15, ...POST_EFFECTS_CANVAS_GL }}>
        <Suspense fallback={null}>
          <Reflections />
          <StarpathLevel
            level={level}
            data={data}
            route={route}
            progress={progress}
            shattering={false}
            found={hunt.found}
            onFind={hunt.find}
            standAt={standAt}
            onTapStone={tapStone}
            playerRef={trail ? undefined : playerRef}
          />
          {realmQuests.scene}
          {trail ? (
            <OrbitControls target={orbitTarget} maxPolarAngle={1.4} minDistance={10} maxDistance={420} enablePan={false} />
          ) : (
            <SharedThirdPersonPlayer
              initialPosition={start.position}
              initialYaw={start.yaw}
              initialPitch={-0.12}
              moveInput={moveInput}
              touchLookRightHalf
              bounds={layout.bounds}
              movementEnabled={!arrival.playing}
              cameraIntroRef={arrival.cameraIntroRef}
              canStandAt={physics.canStandAt}
              groundHeightAt={physics.groundHeightAt}
              bounceAt={bounceAt}
              interactionTargets={targets}
              onNearestTargetId={setNearestId}
              speed={9}
              positionRef={playerRef}
            />
          )}
          <WorldPostEffects>
            <Bloom intensity={0.85} luminanceThreshold={0.7} luminanceSmoothing={0.3} mipmapBlur levels={6} radius={0.7} />
            <Vignette eskil={false} offset={0.24} darkness={0.55} />
          </WorldPostEffects>
        </Suspense>
      </Canvas>

      <WorldHUD
        context="realm"
        realmId="space"
        preview={preview}
        accent={theme.accent}
        mission={{ eyebrow: "CURRENT MISSION", title: `${REALM_NAME} · ${level === "Prep" ? "Ground" : level.replace("Year", "Level")}`, detail: worldState.nextActivity.label }}
        primaryAction={{ label: "RETURN TO TOWER", icon: "door", onClick: link.goTower }}
        onQuickStart={startNext}
        primaryLabel={nextStep.buttonLabel}
        holdRealmQuestCard={arrival.playing}
      />
      {realmQuests.overlay}
      {arrival.playing || realmQuests.playing ? null : <RealmGuide realmId="space" level={level} realmName={REALM_NAME} accent={theme.accent} world={worldState} />}
      {trail ? null : (
        <>
          <WorldTouchControls input={moveInput} onChange={setMoveInput} />
          <WorldKeyHints />
        </>
      )}
      {prompt ? <WorldInteractionPrompt location={prompt.location} status={prompt.status} actionLabel={prompt.actionLabel} disabled={prompt.disabled} busy={link.opening} onAction={prompt.onAction} /> : null}
      <KeyboardWorldAction enabled={Boolean(prompt) && !prompt?.disabled} onAction={() => prompt?.onAction()} />
      {pickerDistrict ? <RealmWeekPicker district={pickerDistrict} worldState={worldState} accent={pickerDistrict.accent} opening={link.opening} onPick={enterWeek} onClose={closePicker} /> : null}
      {hunt.toast ? <div className="starpathHuntToast" role="status">{hunt.toast}</div> : null}
      <style>{`
        .starpathHuntToast{position:absolute;left:50%;top:calc(env(safe-area-inset-top) + 92px);z-index:45;transform:translateX(-50%);padding:9px 18px;border-radius:999px;background:rgba(20,16,34,.92);border:2px solid #ffd98a;color:#fff3c4;font-size:15px;font-weight:900;white-space:nowrap;pointer-events:none;box-shadow:0 8px 24px rgba(0,0,0,.35)}
      `}</style>
    </main>
  );
}
