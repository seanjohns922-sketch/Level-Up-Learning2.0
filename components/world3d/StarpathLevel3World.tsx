"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import SharedRealmWorld3D, { type SharedRealmWorld3DConfig } from "@/components/world3d/SharedRealmWorld3D";
import {
  StarpathAdventurePortal,
  StarpathDistrictGate,
  StarpathEnvironment,
  STARPATH_DISTRICT_LAYOUT,
  STARPATH_SURFACE_Y,
  StarpathReturnBeam,
  StarpathWeekGate,
} from "@/components/world3d/StarpathEnvironment";
import { getStarpathLevelTheme } from "@/lib/starpath-visuals";
import { getStarpathWorldState } from "@/lib/world3d/starpath-world-state";
import type { RealmLevelId } from "@/lib/realms/realm-dashboard-config";
import { isRealmWorldsV2Enabled } from "@/lib/world3d/realm-worlds-v2";

// The rebuilt sky islands load only for students who get them, so the classic world stays light.
const StarpathAdventureWorld = dynamic(() => import("@/components/world3d/starpath-v2/StarpathAdventureWorld"), { ssr: false });

export default function StarpathLevel3World({ level = "Year 3" }: { level?: RealmLevelId }) {
  const searchParams = useSearchParams();
  const preview = searchParams.get("teacher_preview") === "1";
  const initialYaw = Number(searchParams.get("camYaw")) || 0;
  const theme = getStarpathLevelTheme(level);
  const guidedAdventure = level === "Prep" || level === "Year 1" || level === "Year 2";
  const config = useMemo<SharedRealmWorld3DConfig>(() => ({
    realmId: "space",
    realmName: "Starpath",
    level,
    preview,
    accent: theme.accent,
    sky: theme.sky,
    worldState: getStarpathWorldState({ preview, level }),
    refreshWorldState: () => getStarpathWorldState({ preview, level }),
    worldHref: `/world/starpath?level=${encodeURIComponent(level)}${preview ? "&teacher_preview=1" : ""}`,
    towerHref: `/world/tower?spawn=space-return${preview ? "&teacher_preview=1" : ""}`,
    guidedAdventure,
    initialYaw,
    initialPitch: 0.03,
    cameraMinY: STARPATH_SURFACE_Y + 0.15,
    districtLayout: STARPATH_DISTRICT_LAYOUT,
    guidedStart: [0, STARPATH_SURFACE_Y + 0.75, 13],
    adventurePortalPosition: [0, STARPATH_SURFACE_Y, -6],
    districtStart: [0, STARPATH_SURFACE_Y + 0.75, 11],
    cityStart: [0, STARPATH_SURFACE_Y + 0.75, 19],
    weekPositions: [[-4.5, STARPATH_SURFACE_Y, -4], [4.5, STARPATH_SURFACE_Y, -4]],
    cityReturnPosition: [0, STARPATH_SURFACE_Y, 23],
    towerReturnPosition: [0, STARPATH_SURFACE_Y, 31],
    Environment: ({ quality, districtInterior }) => <StarpathEnvironment theme={theme} quality={quality} districtInterior={districtInterior} />,
    DistrictGate: StarpathDistrictGate,
    WeekGate: StarpathWeekGate,
    AdventurePortal: StarpathAdventurePortal,
    ReturnBeam: StarpathReturnBeam,
  }), [guidedAdventure, initialYaw, level, preview, theme]);

  if (isRealmWorldsV2Enabled(searchParams)) return <StarpathAdventureWorld level={level} preview={preview} />;
  return <SharedRealmWorld3D config={config} />;
}
