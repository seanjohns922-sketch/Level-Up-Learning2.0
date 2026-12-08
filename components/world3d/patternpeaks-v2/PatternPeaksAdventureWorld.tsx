"use client";

import { Canvas } from "@react-three/fiber";
import { Bloom, Vignette } from "@react-three/postprocessing";
import { POST_EFFECTS_CANVAS_GL, WorldPostEffects } from "@/components/world3d/WorldRendering";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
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
import RealmGuide from "@/components/world3d/RealmGuide";
import { WorldInteractionPrompt } from "@/components/world3d/WorldInteractionPrompt";
import { getPatternPeaks3DVisuals } from "@/components/world3d/PatternPeaksEnvironment";
import { RealmWeekPicker } from "@/components/world3d/realm-v2/RealmWeekPicker";
import { useRealmWorldLink } from "@/components/world3d/realm-v2/useRealmWorldLink";
import { useRealmArrival } from "@/components/world3d/realm-v2/useRealmArrival";
import { PeaksLevelWorld, WALK_BOUNDS, makePhysics, peaksCameraColumns, planHomes } from "@/components/world3d/patternpeaks-v2/PeaksTown";
import {
  DISTRICTS,
  FORGE_ENTRANCE,
  HALL,
  LEVEL_SPECS,
  LOST_TILES,
  ROUTE,
  SPAWN,
  progressFromWorld,
  toPeaksLevel,
  type V3,
} from "@/components/world3d/patternpeaks-v2/peaksLayout";
import type { RealmLevelId } from "@/lib/realms/realm-dashboard-config";
import { PILLAR_X } from "@/components/world3d/patternpeaks-v2/peaksDelveMap";
import { usePeaksRealmQuests } from "@/components/world3d/patternpeaks-v2/PeaksRealmQuests";
import { getPatternPeaksWorldState } from "@/lib/world3d/pattern-peaks-world-state";
import { WAY_OUT_LOOK, returnDistance, returnLookAt, yawFacing } from "@/lib/world3d/realm-world-link";
import type { RealmWorldGateState } from "@/lib/world3d/realm-world-state";

const REALM_NAME = "Pattern Peaks";
const FORGE_ID = "great-forge";
const GATE_REACH = 9;
const TOAST_MS = 2500;

function gateStatus(state: RealmWorldGateState) {
  if (state === "completed") return "MASTERED";
  if (state === "current") return "CURRENT";
  if (state === "available") return "OPEN";
  return "LOCKED";
}

/** The point on a district's route just before its arch: the way back out of the district. */
function wayOut(index: number): V3 {
  const route = ROUTE[index];
  const [ax, az] = route[route.length - 2];
  return [ax, SPAWN[1], az];
}

/** Facing its arch, an explorer back from one of a district's lessons stands this far down its path. */
const RETURN_STEP_NEAR = 6;
/** In the young mine (timber pillars) the Great Hall's middle is a row of scaffolds: a return inside the
 *  hall stands this far to the side of the path, so the follow camera's line misses them. */
const HALL_SCAFFOLD_SIDESTEP = 5.5;
/** A spot `metres` down a district's path from its arch, and `side` metres across it. */
function besideGate(index: number, metres: number, side = 0): V3 {
  const [ex, , ez] = DISTRICTS[index].entrance;
  const [ax, , az] = wayOut(index);
  const length = Math.hypot(ax - ex, az - ez) || 1, ux = (ax - ex) / length, uz = (az - ez) / length;
  return [ex + ux * metres - uz * side, SPAWN[1], ez + uz * metres + ux * side];
}
/** In the Great Hall's middle aisle, between its two rows of pillars (where the scaffolds stand). */
const inHallAisle = ([x, , z]: V3) => Math.abs(x) < PILLAR_X[1] && z > HALL.minZ && z < HALL.maxZ;

/** Found lost tiles are remembered per realm and level on this device (they are a side hunt, not learning). */
const huntKey = (level: string) => `reliq:realm-hunt:v1:pattern:${level}`;
function readHunt(level: string) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(huntKey(level)) ?? "[]");
    return LOST_TILES.map((_, index) => Array.isArray(saved) && saved[index] === true);
  } catch {
    return LOST_TILES.map(() => false);
  }
}
function saveHunt(level: string, found: boolean[]) {
  try { window.localStorage.setItem(huntKey(level), JSON.stringify(found)); } catch { /* storage full or blocked: the hunt just won't persist */ }
}

/**
 * The rebuilt Pattern Peaks: a dwarf kingdom delved into a mountain, driven by the student's real
 * progress. Its four district arches open the real weeks, and the Great Forge opens the post-test.
 */
export default function PatternPeaksAdventureWorld({ level, preview }: { level: RealmLevelId; preview: boolean }) {
  const peaksLevel = toPeaksLevel(level);
  const spec = LEVEL_SPECS[peaksLevel];
  const visuals = getPatternPeaks3DVisuals(level);
  const readWorldState = useCallback(() => getPatternPeaksWorldState({ preview, level }), [level, preview]);
  const previewQuery = preview ? "&teacher_preview=1" : "";
  const link = useRealmWorldLink({
    realmId: "pattern",
    level,
    worldHref: `/world/pattern-peaks?level=${encodeURIComponent(level)}${previewQuery}`,
    towerHref: `/world/tower?spawn=pattern-return${previewQuery}`,
    readWorldState,
  });
  const { worldState, nextStep, arrivedFrom } = link;
  const progress = useMemo(() => progressFromWorld(worldState, nextStep), [nextStep, worldState]);

  const homes = useMemo(() => planHomes(spec), [spec]);
  const physics = useMemo(() => makePhysics(peaksLevel, homes), [peaksLevel, homes]);
  const cameraColumns = useMemo(() => peaksCameraColumns(peaksLevel), [peaksLevel]);
  const targets = useMemo(() => [
    ...DISTRICTS.map((district) => ({ id: district.id, position: district.entrance, distance: GATE_REACH })),
    { id: FORGE_ID, position: FORGE_ENTRANCE, distance: GATE_REACH },
  ], []);

  // Chosen once on arrival: beside the gate the student came back through, facing its arch while this
  // district is the goal, otherwise down its route out.
  const [start] = useState(() => {
    const index = DISTRICTS.findIndex((district) => district.id === arrivedFrom?.id);
    if (index < 0) return { at: SPAWN, yaw: 0, from: null };
    const facingArch = progress.target === index || progress.target < 0;
    const side = spec.pillars === "timber" && inHallAisle(DISTRICTS[index].entrance) ? HALL_SCAFFOLD_SIDESTEP : 0;
    const step = returnDistance(facingArch, RETURN_STEP_NEAR, (metres) => { const [x, , z] = besideGate(index, metres, side); return physics.canStandAt(x, z); }) ?? RETURN_STEP_NEAR;
    const at = besideGate(index, step, side);
    // Looking along the path (straight at the arch, or straight down the way out), not across it.
    return { at, from: DISTRICTS[index].entrance, yaw: yawFacing(at, returnLookAt(facingArch, besideGate(index, 0, side), besideGate(index, step + WAY_OUT_LOOK, side))) };
  });
  const playerRef = useRef({ x: start.at[0], z: start.at[2] });
  const arrival = useRealmArrival({ spawn: start.at, landmark: FORGE_ENTRANCE, bounds: WALK_BOUNDS, returnFrom: start.from });

  const [moveInput, setMoveInput] = useState<WorldMoveInput>(EMPTY_WORLD_MOVE_INPUT);
  const [nearestId, setNearestId] = useState<string | null>(null);
  const [pickerId, setPickerId] = useState<string | null>(null);
  const [found, setFound] = useState(() => readHunt(level));
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const onFind = useCallback((index: number) => {
    if (found[index]) return;
    const next = found.map((value, k) => value || k === index);
    setFound(next);
    saveHunt(level, next);
    setToast(`Lost ${LOST_TILES[index].name} tile found · ${next.filter(Boolean).length} of ${LOST_TILES.length}`);
  }, [found, level]);

  // Today's realm quests (the Sealed Gate, Banish the Fog, Help Flint), played here once a lesson opens them.
  const realmQuests = usePeaksRealmQuests({
    level: peaksLevel, canStandAt: physics.canStandAt, groundAt: physics.groundHeightAt, player: playerRef,
    fallbackLesson: { level, week: Math.max(1, worldState.currentWeek) },
  });

  const nearDistrict = worldState.districts.find((district) => district.id === nearestId) ?? null;
  const nearForge = nearestId === FORGE_ID && !progress.victory;
  const pickerDistrict = worldState.districts.find((district) => district.id === pickerId) ?? null;
  const closePicker = useCallback(() => setPickerId(null), []);
  const act = () => {
    if (nearForge) { if (progress.finale === "current") link.startNext(); return; }
    if (nearDistrict && nearDistrict.state !== "locked") setPickerId(nearDistrict.id);
  };

  return (
    <main data-world3d-root data-realm-world-v2="pattern" style={{ position: "relative", width: "100vw", height: "100dvh", overflow: "hidden", backgroundColor: visuals.sky, touchAction: "none" }}>
      <Canvas camera={{ position: [start.at[0], 40, start.at[2] + 12], fov: 55, near: 0.2, far: 3000 }} dpr={[1, 1.5]} gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05, ...POST_EFFECTS_CANVAS_GL }}>
        <Suspense fallback={null}>
          <PeaksLevelWorld level={peaksLevel} homes={homes} progress={progress} found={found} onFind={onFind} playerRef={playerRef} cull />
          <CameraObstacleColumns columns={cameraColumns} />
          {realmQuests.scene}
          <SharedThirdPersonPlayer
            initialPosition={start.at}
            initialYaw={start.yaw}
            initialPitch={-0.12}
            moveInput={moveInput}
            touchLookRightHalf
            movementEnabled={!pickerDistrict && !arrival.playing}
            cameraIntroRef={arrival.cameraIntroRef}
            bounds={WALK_BOUNDS}
            canStandAt={physics.canStandAt}
            groundHeightAt={physics.groundHeightAt}
            positionRef={playerRef}
            interactionTargets={targets}
            onNearestTargetId={setNearestId}
            speed={9}
          />
          <WorldPostEffects>
            <Bloom intensity={0.75} luminanceThreshold={0.62} luminanceSmoothing={0.3} mipmapBlur radius={0.7} />
            <Vignette eskil={false} offset={0.25} darkness={0.55} />
          </WorldPostEffects>
        </Suspense>
      </Canvas>

      <WorldHUD
        context="realm"
        realmId="pattern"
        preview={preview}
        accent={visuals.accent}
        mission={{ eyebrow: "NEXT UP", title: `${REALM_NAME} · ${level === "Prep" ? "Ground" : level.replace("Year", "Level")}`, detail: worldState.nextActivity.label }}
        primaryAction={{ label: "RETURN TO TOWER", icon: "door", onClick: link.goTower }}
        onQuickStart={link.startNext}
        primaryLabel={nextStep.buttonLabel}
        holdRealmQuestCard={arrival.playing}
      />
      {realmQuests.overlay}
      {arrival.playing || realmQuests.playing ? null : <RealmGuide realmId="pattern" level={level} realmName={REALM_NAME} accent={visuals.accent} world={worldState} />}
      <WorldTouchControls input={moveInput} onChange={setMoveInput} />
      <WorldKeyHints />
      {nearDistrict && !pickerDistrict && !realmQuests.prompting ? (
        <WorldInteractionPrompt location={nearDistrict.label} status={gateStatus(nearDistrict.state)} actionLabel="ENTER DISTRICT" disabled={nearDistrict.state === "locked"} onAction={act} />
      ) : null}
      {nearForge && !realmQuests.prompting ? (
        <WorldInteractionPrompt location="The Great Forge" status={progress.finale === "current" ? "POST-TEST" : "LOCKED"} actionLabel={nextStep.kind === "posttest" ? nextStep.buttonLabel : "START THE POST-TEST"} disabled={progress.finale !== "current"} busy={link.opening} onAction={act} />
      ) : null}
      <KeyboardWorldAction enabled={(Boolean(nearDistrict) || nearForge) && !pickerDistrict && !realmQuests.prompting} onAction={act} />
      {pickerDistrict ? <RealmWeekPicker district={pickerDistrict} worldState={worldState} accent={pickerDistrict.accent} opening={link.opening} onPick={link.enterWeek} onClose={closePicker} /> : null}
      {toast ? <div role="status" className="peaksHuntToast">{toast}</div> : null}
      <style>{`
        .peaksHuntToast{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 96px);transform:translateX(-50%);z-index:30;padding:9px 18px;border-radius:999px;background:rgba(7,29,24,.9);border:2px solid #fde68a;color:#fef3c7;font-weight:900;font-size:15px;white-space:nowrap;pointer-events:none;box-shadow:0 8px 24px rgba(0,0,0,.35)}
      `}</style>
    </main>
  );
}
