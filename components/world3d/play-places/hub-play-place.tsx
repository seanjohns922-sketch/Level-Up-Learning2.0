"use client";
// A play place's game in the hub: its Play scene stood on the plot (PlayStage), driven by the hub's stick
// and the play HUD's big button. The hub hides its own explorer and camera meanwhile.
import { useFrame } from "@react-three/fiber";
import { Suspense, useMemo, type MutableRefObject, type RefObject } from "react";
import * as THREE from "three";
import type { WorldMoveInput } from "@/components/world3d/SharedWorldPlayer";
import type { PlayPlaceStyle, PremiumHomeLevel } from "@/lib/world3d/premium-homes";
import { playPlace } from "./index";
import { PlayStage, type PlayHud, type PlaySpot } from "./play-kit";

/** How far ahead of the camera (metres, flat) the hub's sun centres its shadows while playing. */
const SHADOW_AHEAD = 12;

export function PlayPlaceInHub({ style, level, spot, night, moveInputRef, actionRef, actionHeldRef, hudRef, onDone, shadowFocusRef }: {
  style: PlayPlaceStyle;
  level: PremiumHomeLevel;
  spot: PlaySpot;
  night: boolean;
  moveInputRef: RefObject<WorldMoveInput>;
  actionRef: MutableRefObject<number>;
  actionHeldRef: MutableRefObject<boolean>;
  hudRef: MutableRefObject<PlayHud>;
  onDone: () => void;
  /** The hub's sun follows this spot with its shadows; while playing, it is just ahead of the camera. */
  shadowFocusRef: MutableRefObject<{ x: number; z: number }>;
}) {
  const { Play } = playPlace(style);
  const ahead = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    camera.getWorldDirection(ahead).setY(0);
    if (ahead.lengthSq() > 1e-6) ahead.normalize();
    shadowFocusRef.current.x = camera.position.x + ahead.x * SHADOW_AHEAD;
    shadowFocusRef.current.z = camera.position.z + ahead.z * SHADOW_AHEAD;
  });
  return (
    <PlayStage spot={spot}>
      <Suspense fallback={null}>
        <Play level={level} night={night} moveInputRef={moveInputRef} actionRef={actionRef} actionHeldRef={actionHeldRef} hudRef={hudRef} onDone={onDone} />
      </Suspense>
    </PlayStage>
  );
}
