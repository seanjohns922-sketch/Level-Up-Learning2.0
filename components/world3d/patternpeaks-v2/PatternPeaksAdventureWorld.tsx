"use client";

import { Canvas } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  EMPTY_WORLD_LOOK_INPUT,
  EMPTY_WORLD_MOVE_INPUT,
  KeyboardWorldAction,
  SharedThirdPersonPlayer,
  WorldJoystick,
  WorldLookJoystick,
  type WorldLookInput,
  type WorldMoveInput,
} from "@/components/world3d/SharedWorldPlayer";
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
  LEVEL_SPECS,
  LOST_TILES,
  ROUTE,
  SPAWN,
  TARGETS,
  progressFromWorld,
  toPeaksLevel,
  type V3,
} from "@/components/world3d/patternpeaks-v2/peaksLayout";
import type { RealmLevelId } from "@/lib/realms/realm-dashboard-config";
import { getPatternPeaksWorldState } from "@/lib/world3d/pattern-peaks-world-state";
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

/** Yaw that faces the explorer from `from` towards `to` (yaw 0 looks up the valley, towards -z). */
function yawTowards(from: V3, to: V3) {
  return Math.atan2(from[0] - to[0], from[2] - to[2]);
}

/** Where a student returning from one of a district's lessons appears: on the path a few steps before its arch. */
function besideGate(index: number): V3 {
  const [ex, , ez] = DISTRICTS[index].entrance;
  const route = ROUTE[index];
  const [ax, az] = route[route.length - 2];
  const length = Math.hypot(ax - ex, az - ez) || 1;
  return [ex + ((ax - ex) / length) * 6, SPAWN[1], ez + ((az - ez) / length) * 6];
}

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

  // Chosen once on arrival: beside the gate the student came back through, facing where to go next.
  const [start] = useState(() => {
    const index = DISTRICTS.findIndex((district) => district.id === arrivedFrom?.id);
    if (index < 0) return { at: SPAWN, yaw: 0 };
    const at = besideGate(index);
    const goal = progress.target >= 0 ? TARGETS[progress.target].at : DISTRICTS[index].entrance;
    return { at, yaw: yawTowards(at, goal) };
  });
  const playerRef = useRef({ x: start.at[0], z: start.at[2] });
  const arrival = useRealmArrival({ realmId: "pattern", level, spawn: start.at, landmark: FORGE_ENTRANCE, bounds: WALK_BOUNDS });

  const [moveInput, setMoveInput] = useState<WorldMoveInput>(EMPTY_WORLD_MOVE_INPUT);
  const [lookInput, setLookInput] = useState<WorldLookInput>(EMPTY_WORLD_LOOK_INPUT);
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
      <Canvas camera={{ position: [start.at[0], 40, start.at[2] + 12], fov: 55, near: 0.2, far: 3000 }} dpr={[1, 1.5]} gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05, antialias: true }}>
        <Suspense fallback={null}>
          <PeaksLevelWorld level={peaksLevel} homes={homes} progress={progress} found={found} onFind={onFind} playerRef={playerRef} cull />
          <CameraObstacleColumns columns={cameraColumns} />
          <SharedThirdPersonPlayer
            initialPosition={start.at}
            initialYaw={start.yaw}
            initialPitch={-0.12}
            moveInput={moveInput}
            lookInput={lookInput}
            movementEnabled={!pickerDistrict && !arrival.playing}
            cameraIntroRef={arrival.cameraIntroRef}
            bounds={WALK_BOUNDS}
            canStandAt={physics.canStandAt}
            groundHeightAt={physics.groundHeightAt}
            positionRef={playerRef}
            interactionTargets={targets}
            onNearestTargetId={setNearestId}
            cameraDistance={11}
            cameraTargetHeight={3.2}
            speed={9}
          />
          <EffectComposer>
            <Bloom intensity={0.75} luminanceThreshold={0.62} luminanceSmoothing={0.3} mipmapBlur radius={0.7} />
            <Vignette eskil={false} offset={0.25} darkness={0.55} />
          </EffectComposer>
        </Suspense>
      </Canvas>

      <WorldHUD
        context="realm"
        realmId="pattern"
        preview={preview}
        accent={visuals.accent}
        mission={{ eyebrow: "CURRENT MISSION", title: `${REALM_NAME} · ${level === "Prep" ? "Ground" : level.replace("Year", "Level")}`, detail: worldState.nextActivity.label }}
        primaryAction={{ label: "RETURN TO TOWER", icon: "door", onClick: link.goTower }}
        onQuickStart={link.startNext}
        primaryLabel={nextStep.buttonLabel}
      />
      {arrival.playing ? null : <RealmGuide realmId="pattern" level={level} realmName={REALM_NAME} accent={visuals.accent} world={worldState} />}
      <WorldJoystick input={moveInput} onChange={setMoveInput} />
      <WorldLookJoystick onChange={setLookInput} />
      {nearDistrict && !pickerDistrict ? (
        <WorldInteractionPrompt location={nearDistrict.label} status={gateStatus(nearDistrict.state)} actionLabel="ENTER DISTRICT" disabled={nearDistrict.state === "locked"} onAction={act} />
      ) : null}
      {nearForge ? (
        <WorldInteractionPrompt location="The Great Forge" status={progress.finale === "current" ? "POST-TEST" : "LOCKED"} actionLabel={nextStep.kind === "posttest" ? nextStep.buttonLabel : "START THE POST-TEST"} disabled={progress.finale !== "current"} busy={link.opening} onAction={act} />
      ) : null}
      <KeyboardWorldAction enabled={(Boolean(nearDistrict) || nearForge) && !pickerDistrict} onAction={act} />
      {pickerDistrict ? <RealmWeekPicker district={pickerDistrict} worldState={worldState} accent={pickerDistrict.accent} opening={link.opening} onPick={link.enterWeek} onClose={closePicker} /> : null}
      {toast ? <div role="status" className="peaksHuntToast">{toast}</div> : null}
      <style>{`
        .peaksHuntToast{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 96px);transform:translateX(-50%);z-index:30;padding:9px 18px;border-radius:999px;background:rgba(7,29,24,.9);border:2px solid #fde68a;color:#fef3c7;font-weight:900;font-size:15px;white-space:nowrap;pointer-events:none;box-shadow:0 8px 24px rgba(0,0,0,.35)}
      `}</style>
    </main>
  );
}
