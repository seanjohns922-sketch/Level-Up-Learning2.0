"use client";
// Measurelands as a 3D storybook town that grows with the student, driven by their real progress.
// Ground and Level 1 follow a trail of stepping stones (one per week); Level 2 and up walk the town,
// where each district gate opens that district's weeks and the Grand Clock Tower holds the post-test.
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  EMPTY_WORLD_MOVE_INPUT,
  KeyboardWorldAction,
  SharedThirdPersonPlayer,
  type WorldInteractionTarget,
  type WorldMoveInput,
} from "@/components/world3d/SharedWorldPlayer";
import { WorldTouchControls } from "@/components/world3d/WorldTouchControls";
import { WorldKeyHints } from "@/components/world3d/WorldKeyHints";
import { CameraObstacleColumns } from "@/components/world3d/CameraObstacle";
import { WorldHUD } from "@/components/world3d/WorldHUD";
import { POST_EFFECTS_CANVAS_GL } from "@/components/world3d/WorldRendering";
import RealmGuide from "@/components/world3d/RealmGuide";
import { WorldInteractionPrompt } from "@/components/world3d/WorldInteractionPrompt";
import { RealmWeekPicker } from "@/components/world3d/realm-v2/RealmWeekPicker";
import { useRealmWorldLink } from "@/components/world3d/realm-v2/useRealmWorldLink";
import { streetFacing } from "@/lib/world3d/realm-world-link";
import { useRealmArrival } from "@/components/world3d/realm-v2/useRealmArrival";
import { getMeasurelandsLevelTheme } from "@/lib/measurelands-visuals";
import type { RealmLevelId } from "@/lib/realms/realm-dashboard-config";
import { getMeasurelandsWorldState } from "@/lib/world3d/measurelands-level3-state";
import type { RealmWorldGateState } from "@/lib/world3d/realm-world-state";
import { MEASURE_LEVELS, MeasureGlow, MeasureReflections, StaticMerge, THEMES, type MeasureLevel, type V3 } from "./MeasureKit";
import {
  DISTRICTS, HALF, LEVEL_SPECS, LOST_TOOLS, P, SPAWN, TRAIL, WEEKS,
  buildTown, districtGate, makePhysics, townBounds, townProgressFromWorld, type StoneLook,
} from "./MeasureTown";
import { FINALE_DOOR, LostToolPickup, currentGoal, type Goal } from "./MeasureWayfinding";
import { MeasureTownWorld } from "./MeasureWorld";
import { useMeasureRealmQuests } from "./MeasureRealmQuests";

const FINALE_ID = "measurelands-grand-clock";
const TOAST_MS = 2500;
/** The town map board by the welcome arch is solid too. */
const MAP_BOARD_RECT = { minX: -9.5, maxX: -5.3, minZ: P + HALF + 0.3, maxZ: P + HALF + 1.4 };

function townLevel(level: RealmLevelId): MeasureLevel {
  return (MEASURE_LEVELS as readonly string[]).includes(level) ? level as MeasureLevel : "Year 6";
}

/** Same wording as the classic world's gate prompts. */
function gateStatus(state: RealmWorldGateState) {
  if (state === "completed") return "MASTERED";
  if (state === "current") return "CURRENT";
  if (state === "available") return "OPEN";
  return "LOCKED";
}

/** Back from a lesson: on the street beside the district's gate (`from`), facing along the street towards the next goal. */
function arrivalSpawn(districtId: string | undefined, goal: Goal | null): { position: V3; yaw: number; from: V3 | null } {
  const index = DISTRICTS.findIndex((d) => d.id === districtId);
  if (index < 0) return { position: SPAWN, yaw: 0, from: null };
  const [bi, bj] = DISTRICTS[index].block;
  const position: V3 = [Math.sign(bi) * P / 2, SPAWN[1], bj * P];
  return { position, yaw: streetFacing(position[2], goal?.at[2], HALF), from: districtGate(index).at };
}

/** Lost tools found so far, kept per realm and level on this device. */
function useLostToolHunt(level: RealmLevelId) {
  const storageKey = `reliq:realm-hunt:v1:measurement:${level}`;
  const [found, setFound] = useState<boolean[]>(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]");
      return LOST_TOOLS.map((_, i) => Array.isArray(saved) && saved.includes(i));
    } catch {
      return LOST_TOOLS.map(() => false);
    }
  });
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const find = useCallback((index: number) => {
    if (found[index]) return;
    const next = found.map((value, i) => value || i === index);
    setFound(next);
    setToast(`${LOST_TOOLS[index].label} found · ${next.filter(Boolean).length} of ${LOST_TOOLS.length}`);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next.flatMap((value, i) => (value ? [i] : []))));
    } catch { /* storage unavailable: the hunt still works for this visit */ }
  }, [found, storageKey]);

  return { found, find, toast };
}

export default function MeasurelandsAdventureWorld({ level, preview }: { level: RealmLevelId; preview: boolean }) {
  const previewQuery = preview ? "&teacher_preview=1" : "";
  const readWorldState = useCallback(() => getMeasurelandsWorldState({ preview, level }), [level, preview]);
  const link = useRealmWorldLink({
    realmId: "measurement",
    level,
    worldHref: `/world/measurelands?level=${encodeURIComponent(level)}${previewQuery}`,
    towerHref: `/world/tower?spawn=measurement-return${previewQuery}`,
    readWorldState,
  });
  const { worldState, nextStep, enterWeek, startNext } = link;
  const posttestOpen = nextStep.kind === "posttest";

  const town = townLevel(level);
  const spec = LEVEL_SPECS[town], look = THEMES[town];
  const theme = getMeasurelandsLevelTheme(level);
  const walking = !spec.trail;
  const built = useMemo(() => buildTown(town), [town]);
  const physics = useMemo(() => makePhysics(spec, [...built.rects, MAP_BOARD_RECT], built.circles), [spec, built]);
  const progress = useMemo(() => townProgressFromWorld(worldState, { victory: link.victory, posttestOpen }), [worldState, link.victory, posttestOpen]);
  const goal = useMemo(() => currentGoal(spec, progress), [spec, progress]);
  // Only where the student first appears; later progress changes don't move them.
  const [spawn] = useState(() => arrivalSpawn(link.arrivedFrom?.id, goal));
  const playerRef = useRef({ x: spawn.position[0], z: spawn.position[2] });
  const arrival = useRealmArrival({ enabled: walking, spawn: spawn.position, landmark: FINALE_DOOR, bounds: townBounds(spec), returnFrom: spawn.from });
  const hunt = useLostToolHunt(level);

  const [standAt, setStandAt] = useState(() => {
    const week = progress.goal?.kind === "week" ? progress.goal.week : WEEKS;
    return Math.min(Math.max(week, 1), WEEKS) - 1;
  });
  const tapStone = useCallback((index: number, state: StoneLook) => {
    const node = worldState.weekNodes.find((candidate) => candidate.week === index + 1);
    if (state === "locked" || !node) return;
    setStandAt(index);
    enterWeek(node);
  }, [enterWeek, worldState.weekNodes]);

  const [moveInput, setMoveInput] = useState<WorldMoveInput>(EMPTY_WORLD_MOVE_INPUT);
  const [nearestId, setNearestId] = useState<string | null>(null);
  const [pickerId, setPickerId] = useState<string | null>(null);
  const closePicker = useCallback(() => setPickerId(null), []);

  const targets = useMemo<WorldInteractionTarget[]>(() => [
    ...DISTRICTS.map((d, i) => ({ id: d.id, position: districtGate(i).at, distance: 8 })),
    ...(posttestOpen ? [{ id: FINALE_ID, position: FINALE_DOOR, distance: 8 }] : []),
  ], [posttestOpen]);
  const nearDistrict = worldState.districts.find((district) => district.id === nearestId) ?? null;
  const nearFinale = nearestId === FINALE_ID && posttestOpen;
  const pickerDistrict = worldState.districts.find((district) => district.id === pickerId) ?? null;
  const act = useCallback(() => {
    if (nearFinale) startNext();
    else if (nearDistrict && nearDistrict.state !== "locked") setPickerId(nearDistrict.id);
  }, [nearDistrict, nearFinale, startNext]);

  // Today's realm quests (Beat the Clock, Banish the Fog, Help Tilly), played here once a lesson opens them.
  const realmQuests = useMeasureRealmQuests({
    level: town, trail: !walking, standAt, canStandAt: physics.canStandAt, groundAt: physics.groundHeightAt, player: playerRef,
    fallbackLesson: { level, week: Math.max(1, worldState.currentWeek) },
  });

  const trailStone = TRAIL[standAt];
  return (
    <main
      data-world3d-root
      data-measurelands-world3d
      style={{ position: "relative", width: "100vw", height: "100dvh", overflow: "hidden", backgroundColor: theme.sky }}
    >
      <Canvas
        camera={{ position: walking ? [spawn.position[0], 5, spawn.position[2] + 12] : [trailStone[0] + 5, 13, trailStone[2] + 25], fov: 52, near: 0.1, far: 3200 }}
        dpr={[1, 1.5]}
        gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: look.exposure, ...POST_EFFECTS_CANVAS_GL }}
      >
        <Suspense fallback={null}>
          <MeasureReflections night={look.night} />
          <MeasureTownWorld
            level={town}
            built={built}
            progress={progress}
            found={hunt.found}
            onFind={hunt.find}
            standAt={standAt}
            onTapStone={tapStone}
            goal={goal}
            groundAt={physics.groundHeightAt}
          />
          {walking ? (
            <>
              <LostToolPickup playerRef={playerRef} tools={LOST_TOOLS} found={hunt.found} onFind={hunt.find} />
              <CameraObstacleColumns columns={built.cameraColumns} />
              <StaticMerge mergeKey="player" rigidOnly>
                <SharedThirdPersonPlayer
                  initialPosition={spawn.position}
                  initialYaw={spawn.yaw}
                  initialPitch={-0.12}
                  moveInput={moveInput}
                  touchLookRightHalf
                  bounds={townBounds(spec)}
                  canStandAt={physics.canStandAt}
                  groundHeightAt={physics.groundHeightAt}
                  interactionTargets={targets}
                  onNearestTargetId={setNearestId}
                  positionRef={playerRef}
                  movementEnabled={!pickerDistrict && !arrival.playing}
                  cameraIntroRef={arrival.cameraIntroRef}
                  speed={8}
                />
              </StaticMerge>
            </>
          ) : (
            <OrbitControls target={[trailStone[0], 3, trailStone[2] - 6]} maxPolarAngle={1.4} minDistance={8} maxDistance={420} enablePan={false} />
          )}
          {realmQuests.scene}
          <MeasureGlow night={look.night} />
        </Suspense>
      </Canvas>
      <WorldHUD
        context="realm"
        realmId="measurement"
        preview={preview}
        accent={theme.accent}
        mission={{ eyebrow: "NEXT UP", title: `Measurelands · ${level === "Prep" ? "Ground" : level.replace("Year", "Level")}`, detail: worldState.nextActivity.label }}
        primaryAction={{ label: "RETURN TO TOWER", icon: "door", onClick: link.goTower }}
        onQuickStart={startNext}
        primaryLabel={nextStep.buttonLabel}
        primaryDisabled={link.opening}
        holdRealmQuestCard={arrival.playing}
      />
      {realmQuests.overlay}
      {arrival.playing || realmQuests.playing ? null : <RealmGuide realmId="measurement" level={level} realmName="Measurelands" accent={theme.accent} world={worldState} />}
      {walking ? (
        <>
          <WorldTouchControls input={moveInput} onChange={setMoveInput} />
          <WorldKeyHints />
        </>
      ) : null}
      {walking && !pickerDistrict && nearDistrict && !realmQuests.prompting ? (
        <WorldInteractionPrompt
          location={nearDistrict.label}
          status={gateStatus(nearDistrict.state)}
          actionLabel="ENTER DISTRICT"
          disabled={nearDistrict.state === "locked"}
          onAction={act}
        />
      ) : null}
      {walking && nearFinale && !realmQuests.prompting ? (
        <WorldInteractionPrompt location="Grand Clock Tower" status="POST-TEST" actionLabel="START THE POST-TEST" busy={link.opening} onAction={act} />
      ) : null}
      <KeyboardWorldAction enabled={walking && !pickerDistrict && !realmQuests.prompting && (nearFinale || Boolean(nearDistrict))} onAction={act} />
      {pickerDistrict ? (
        <RealmWeekPicker district={pickerDistrict} worldState={worldState} accent={pickerDistrict.accent} opening={link.opening} onPick={enterWeek} onClose={closePicker} />
      ) : null}
      {hunt.toast ? <div className="measurelandsHuntToast" role="status">{hunt.toast}</div> : null}
      <style>{`
        .measurelandsHuntToast{position:absolute;left:50%;top:calc(env(safe-area-inset-top, 0px) + 96px);transform:translateX(-50%);z-index:30;pointer-events:none;
          padding:8px 16px;border-radius:999px;background:rgba(20,16,34,.86);color:#fff3d6;font-size:15px;font-weight:900;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.3)}
      `}</style>
    </main>
  );
}
