"use client";
// The live Chance Hollow world: the rebuilt enchanted-forest hollow, driven by the student's real
// progress. The on-screen UI is the same as every realm world (WorldHUD, RealmGuide, touch controls and
// the gate prompt); wayfinding lives in the world itself (beacon, glowing trail, banners and signs).
import { Canvas } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Bloom, Vignette } from "@react-three/postprocessing";
import { POST_EFFECTS_CANVAS_GL, WorldPostEffects } from "@/components/world3d/WorldRendering";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { getChanceHollow3DVisuals } from "@/components/world3d/ChanceHollowEnvironment";
import RealmGuide from "@/components/world3d/RealmGuide";
import { EMPTY_WORLD_MOVE_INPUT, KeyboardWorldAction, SharedThirdPersonPlayer, type WorldMoveInput } from "@/components/world3d/SharedWorldPlayer";
import { WorldTouchControls } from "@/components/world3d/WorldTouchControls";
import { WorldKeyHints } from "@/components/world3d/WorldKeyHints";
import { CameraObstacleColumns } from "@/components/world3d/CameraObstacle";
import { WorldHUD } from "@/components/world3d/WorldHUD";
import { WorldInteractionPrompt } from "@/components/world3d/WorldInteractionPrompt";
import { RealmWeekPicker } from "@/components/world3d/realm-v2/RealmWeekPicker";
import { useRealmWorldLink } from "@/components/world3d/realm-v2/useRealmWorldLink";
import { useRealmArrival } from "@/components/world3d/realm-v2/useRealmArrival";
import type { RealmLevelId } from "@/lib/realms/realm-dashboard-config";
import { getChanceHollowWorldState } from "@/lib/world3d/chance-hollow-world-state";
import type { RealmWorldGateState, RealmWorldState } from "@/lib/world3d/realm-world-state";
import type { V3 } from "./ChanceKit";
import {
  CH_LEVELS, CLEARINGS, ChanceHollowLevel, LEDGE, LEVEL_SPECS, LOST_DICE_SPOTS, SPAWN, SPAWN_YAW, TOWER_LEVEL, boundsFor, chanceCameraColumns, districtGoal, gateTarget, levelNum, makePhysics, returnSpot, sealGoalFor, toDistricts, usePlan, yawTowards,
  type ChanceLevel, type DistrictView, type Goal,
} from "./ChanceTown";
import { useChanceRealmQuests } from "./ChanceRealmQuests";

const REALM_NAME = "Chance Hollow";
const SEAL_ID = "chance-fog-seal";
const GATE_STATUS: Record<RealmWorldGateState, string> = { completed: "MASTERED", current: "CURRENT", available: "OPEN", locked: "LOCKED" };

function Reflections() {
  return (
    <Environment resolution={128} frames={1} background={false} environmentIntensity={0.4}>
      <color attach="background" args={["#0d1a22"]} />
      <Lightformer intensity={1.2} color="#7ff5cf" position={[0, 12, -20]} scale={[30, 6, 1]} />
      <Lightformer intensity={1} color="#ffb86b" position={[-20, 6, 10]} scale={[12, 12, 1]} />
      <Lightformer intensity={0.8} color="#f0abfc" position={[20, 6, 10]} scale={[12, 12, 1]} />
    </Environment>
  );
}

/** Each real district as the hollow draws it: its gate look and how far its landmark has come back to life. */
function districtViews(state: RealmWorldState): DistrictView[] {
  return toDistricts(state.districts).map((district, i) => {
    const real = state.districts[i];
    const cleared = real.weeks.filter((week) => state.completedWeeks.includes(week)).length;
    const look = real.state === "locked" ? "locked" : real.state === "completed" ? "completed" : "current";
    return { ...district, look, progress: look === "completed" ? 1 : cleared / Math.max(1, real.weeks.length) };
  });
}

/** Facing (player yaw) from one point towards another. */

/** Lost dice found in this realm and level, kept on this device. */
function useLostDiceHunt(level: ChanceLevel) {
  const key = `reliq:realm-hunt:v1:chance:${level}`;
  const [found, setFound] = useState<boolean[]>(() => {
    const blank = LOST_DICE_SPOTS.map(() => false);
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(key) ?? "null");
      return Array.isArray(saved) ? blank.map((_, i) => saved[i] === true) : blank;
    } catch {
      return blank;
    }
  });
  const find = useCallback((i: number) => {
    setFound((current) => {
      if (current[i]) return current;
      const next = current.map((value, k) => value || k === i);
      try { window.localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage full or blocked: the hunt still works this visit */ }
      return next;
    });
  }, [key]);
  return { found, find };
}

export default function ChanceHollowAdventureWorld({ level, preview }: { level: RealmLevelId; preview: boolean }) {
  const chanceLevel: ChanceLevel = (CH_LEVELS as readonly string[]).includes(level) ? (level as ChanceLevel) : "Year 3";
  const visuals = getChanceHollow3DVisuals(level);
  const readWorldState = useCallback(() => getChanceHollowWorldState({ preview, level }), [level, preview]);
  const link = useRealmWorldLink({
    realmId: "chance",
    level,
    worldHref: `/world/chance-hollow?level=${encodeURIComponent(level)}${preview ? "&teacher_preview=1" : ""}`,
    towerHref: `/world/tower?spawn=chance-return${preview ? "&teacher_preview=1" : ""}`,
    readWorldState,
  });
  const { worldState, nextStep, victory } = link;

  const plan = usePlan(chanceLevel);
  const physics = useMemo(() => makePhysics(chanceLevel, plan), [chanceLevel, plan]);
  const cameraColumns = useMemo(() => chanceCameraColumns(chanceLevel, plan), [chanceLevel, plan]);
  const districts = useMemo(() => districtViews(worldState), [worldState]);
  // Read by the player every step, so a progress refresh opens gates without rebuilding the physics.
  const lockedRef = useRef<boolean[]>([]);
  useEffect(() => { lockedRef.current = districts.map((d) => d.look === "locked"); }, [districts]);
  const canStandAt = useCallback((x: number, z: number) => physics.canStandAt(x, z, (i) => lockedRef.current[i] ?? false), [physics]);

  // The post-test waits at the Fog's seal on the ledge, or (Level 6) at the Chance Tower up the climb.
  const sealGoal = sealGoalFor(chanceLevel), atTower = levelNum(chanceLevel) >= TOWER_LEVEL;
  const goal = useMemo((): Goal | null => {
    if (victory) return null;
    if (nextStep.kind === "posttest") return sealGoal;
    const current = districts.find((d) => link.currentWeek >= d.weeks[0] && link.currentWeek <= d.weeks[1]);
    return current ? districtGoal(current) : null;
  }, [districts, link.currentWeek, nextStep.kind, sealGoal, victory]);

  // Back from a lesson: start on the spur just outside that district's gate, facing the next goal.
  const [start] = useState(() => {
    const index = link.arrivedFrom ? worldState.districts.findIndex((d) => d.id === link.arrivedFrom?.id) : -1;
    if (index < 0 || index >= CLEARINGS.length) return { at: SPAWN, yaw: SPAWN_YAW, from: null };
    const at = returnSpot(index), [gx, gz] = CLEARINGS[index].gate, from: V3 = [gx, 0, gz];
    return { at, from, yaw: yawTowards(at, goal?.at ?? from) };
  });
  const playerRef = useRef({ x: start.at[0], z: start.at[2] });
  const bounds = useMemo(() => boundsFor(chanceLevel), [chanceLevel]);
  const arrival = useRealmArrival({ spawn: start.at, landmark: sealGoal.at, bounds, returnFrom: start.from });

  const targets = useMemo(() => [
    ...districts.map((d, i) => ({ id: d.id, position: gateTarget(i), distance: 7 })),
    atTower ? { id: SEAL_ID, position: sealGoal.at, distance: 4 } : { id: SEAL_ID, position: [LEDGE.x, 0, LEDGE.z] as V3, distance: LEDGE.r },
  ], [atTower, districts, sealGoal]);
  const [nearestId, setNearestId] = useState<string | null>(null);
  const [pickerId, setPickerId] = useState<string | null>(null);
  const nearDistrict = worldState.districts.find((d) => d.id === nearestId) ?? null;
  const pickerDistrict = worldState.districts.find((d) => d.id === pickerId) ?? null;
  const nearSeal = nearestId === SEAL_ID;
  const sealOpen = nextStep.kind === "posttest";
  const closePicker = useCallback(() => setPickerId(null), []);
  const act = () => {
    if (nearDistrict && nearDistrict.state !== "locked") setPickerId(nearDistrict.id);
    else if (nearSeal && sealOpen) link.startNext();
  };

  const hunt = useLostDiceHunt(chanceLevel);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2500); return () => clearTimeout(t); }, [toast]);
  const onFind = useCallback((i: number) => {
    if (hunt.found[i]) return;
    hunt.find(i);
    setToast(`Lost die found · ${hunt.found.filter(Boolean).length + 1} of ${LOST_DICE_SPOTS.length}`);
  }, [hunt]);

  // Today's realm quests (the Lucky Clover Hunt, Banish the Fog, Help Pip), played here once a lesson opens them.
  const realmQuests = useChanceRealmQuests({
    level: chanceLevel, canStandAt, groundAt: physics.groundHeightAt, player: playerRef,
    fallbackLesson: { level, week: Math.max(1, link.currentWeek) },
  });

  const [moveInput, setMoveInput] = useState<WorldMoveInput>(EMPTY_WORLD_MOVE_INPUT);
  const camera: V3 = [start.at[0] + Math.sin(start.yaw) * 12, 5, start.at[2] + Math.cos(start.yaw) * 12];
  const sky = LEVEL_SPECS[chanceLevel].sky.top;

  return (
    <main data-world3d-root data-chance-hollow-adventure style={{ position: "relative", width: "100vw", height: "100dvh", overflow: "hidden", touchAction: "none", backgroundColor: sky, backgroundImage: `url(${visuals.front})`, backgroundPosition: "center", backgroundSize: "cover" }}>
      <Canvas camera={{ position: camera, fov: 52, near: 0.1, far: 2400 }} dpr={[1, 1.5]} gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.15, ...POST_EFFECTS_CANVAS_GL }}>
        <Suspense fallback={null}>
          <Reflections />
          <ChanceHollowLevel level={chanceLevel} plan={plan} weeks={link.weeksCleared} districts={districts} goal={goal} victory={victory} found={hunt.found} playerRef={playerRef} onFind={onFind} />
          <CameraObstacleColumns columns={cameraColumns} />
          {realmQuests.scene}
          <SharedThirdPersonPlayer initialPosition={start.at} initialYaw={start.yaw} initialPitch={0.14} moveInput={moveInput} touchLookRightHalf movementEnabled={!pickerDistrict && !arrival.playing} cameraIntroRef={arrival.cameraIntroRef}
            bounds={bounds} canStandAt={canStandAt} groundHeightAt={physics.groundHeightAt}
            solidHeightAt={atTower ? physics.groundHeightAt : undefined} interactionTargets={targets} onNearestTargetId={setNearestId}
            positionRef={playerRef} speed={8} />
          <WorldPostEffects>
            <Bloom intensity={0.85} luminanceThreshold={0.62} luminanceSmoothing={0.3} mipmapBlur radius={0.65} />
            <Vignette eskil={false} offset={0.24} darkness={0.55} />
          </WorldPostEffects>
        </Suspense>
      </Canvas>

      <WorldHUD context="realm" realmId="chance" preview={preview} accent={visuals.accent}
        mission={{ eyebrow: "NEXT UP", title: `${REALM_NAME} · ${level.replace("Year", "Level")}`, detail: worldState.nextActivity.label }}
        primaryAction={{ label: "RETURN TO TOWER", icon: "door", onClick: link.goTower }} onQuickStart={link.startNext} primaryLabel={nextStep.buttonLabel} holdRealmQuestCard={arrival.playing} />
      {realmQuests.overlay}
      {arrival.playing || realmQuests.playing ? null : <RealmGuide realmId="chance" level={level} realmName={REALM_NAME} accent={visuals.accent} world={worldState} />}
      <WorldTouchControls input={moveInput} onChange={setMoveInput} />
      <WorldKeyHints />
      {nearDistrict && !pickerDistrict && !realmQuests.prompting ? (
        <WorldInteractionPrompt location={nearDistrict.label.toUpperCase()} status={`${nearDistrict.weekRangeLabel.replace("-", "–")} · ${GATE_STATUS[nearDistrict.state]}`} actionLabel="ENTER" disabled={nearDistrict.state === "locked"} onAction={act} />
      ) : null}
      {nearSeal && !realmQuests.prompting ? (
        <WorldInteractionPrompt location={atTower ? "THE CHANCE TOWER" : "THE FOG'S SEAL"} status={victory ? "The Fog is gone!" : sealOpen ? "Clear the last of the Fog: take the post-test!" : "Opens after every week is done"} actionLabel={victory ? "RESTORED" : "START THE POST-TEST"} disabled={!sealOpen} busy={link.opening} onAction={act} />
      ) : null}
      <KeyboardWorldAction enabled={!pickerDistrict && !realmQuests.prompting && ((nearDistrict?.state ?? "locked") !== "locked" || (nearSeal && sealOpen))} onAction={act} />
      {pickerDistrict ? <RealmWeekPicker district={pickerDistrict} worldState={worldState} accent={pickerDistrict.accent} opening={link.opening} onPick={link.enterWeek} onClose={closePicker} /> : null}
      {toast ? <div role="status" className="chanceHuntToast">{toast}</div> : null}
      <style>{`
        .chanceHuntToast{position:absolute;left:50%;top:max(96px,calc(env(safe-area-inset-top) + 88px));z-index:45;transform:translateX(-50%);padding:9px 18px;border-radius:999px;background:rgba(25,21,19,.92);border:1px solid rgba(255,211,106,.7);color:#fde68a;font-size:15px;font-weight:900;white-space:nowrap;pointer-events:none;box-shadow:0 10px 26px rgba(0,0,0,.35)}
      `}</style>
    </main>
  );
}
