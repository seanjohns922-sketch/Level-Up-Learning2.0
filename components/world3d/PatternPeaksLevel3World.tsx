"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import SharedRealmWorld3D, { type SharedRealmWorld3DConfig } from "@/components/world3d/SharedRealmWorld3D";
import {
  PatternPeaksAdventurePortal,
  PatternPeaksDistrictGate,
  PatternPeaksEnvironment,
  getPatternPeaks3DVisuals,
  PATTERN_PEAKS_DISTRICT_LAYOUT,
  PatternPeaksReturnBeam,
  PatternPeaksWeekGate,
} from "@/components/world3d/PatternPeaksEnvironment";
import type { RealmLevelId } from "@/lib/realms/realm-dashboard-config";
import { getPatternPeaksWorldState } from "@/lib/world3d/pattern-peaks-world-state";
import { isRealmWorldsV2Enabled } from "@/lib/world3d/realm-worlds-v2";

// The rebuilt stronghold loads on its own, so students on the classic world never download it.
const PatternPeaksAdventureWorld = dynamic(() => import("@/components/world3d/patternpeaks-v2/PatternPeaksAdventureWorld"), {
  ssr: false,
  loading: () => <div className="grid min-h-screen place-items-center bg-[#17242d] font-semibold text-emerald-100/80">Opening Pattern Peaks...</div>,
});

export default function PatternPeaksLevel3World({ level = "Year 3" }: { level?: RealmLevelId }) {
  const searchParams = useSearchParams();
  const preview = searchParams.get("teacher_preview") === "1";
  const initialYaw = Number(searchParams.get("camYaw")) || 0;
  const visuals = getPatternPeaks3DVisuals(level);
  const config = useMemo<SharedRealmWorld3DConfig>(() => ({
    realmId: "pattern",
    realmName: "Pattern Peaks",
    level,
    preview,
    accent: visuals.accent,
    sky: visuals.sky,
    worldState: getPatternPeaksWorldState({ preview, level }),
    refreshWorldState: () => getPatternPeaksWorldState({ preview, level }),
    worldHref: `/world/pattern-peaks?level=${encodeURIComponent(level)}${preview ? "&teacher_preview=1" : ""}`,
    towerHref: `/world/tower?spawn=pattern-return${preview ? "&teacher_preview=1" : ""}`,
    guidedAdventure: false,
    initialYaw,
    initialPitch: -0.06,
    districtLayout: PATTERN_PEAKS_DISTRICT_LAYOUT,
    districtStart: [0, 0.75, 10.5],
    cityStart: [0, 0.75, 20],
    weekPositions: [[-4.35, 0, -4], [4.35, 0, -4]],
    cityReturnPosition: [0, 0, 22.5],
    towerReturnPosition: [0, 0, 31],
    Environment: ({ quality, districtInterior }) => <PatternPeaksEnvironment quality={quality} districtInterior={districtInterior} level={level} />,
    DistrictGate: PatternPeaksDistrictGate,
    WeekGate: PatternPeaksWeekGate,
    AdventurePortal: PatternPeaksAdventurePortal,
    ReturnBeam: PatternPeaksReturnBeam,
  }), [initialYaw, level, preview, visuals.accent, visuals.sky]);

  if (isRealmWorldsV2Enabled(searchParams)) return <PatternPeaksAdventureWorld key={level} level={level} preview={preview} />;
  return <SharedRealmWorld3D config={config} />;
}
