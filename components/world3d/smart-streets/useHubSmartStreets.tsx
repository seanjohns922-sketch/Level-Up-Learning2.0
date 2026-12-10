"use client";
// Smart streets in the real hub (MOCKUP, opt-in with ?streets=smart): the learner's own painted road
// squares drawn as rounded streets with footpaths, lamps and street trees. Nothing saved changes. While
// building, roads stay plain squares; the layout is worked out a moment after building finishes.
import { useEffect, useMemo, useState } from "react";
import type { EconomyItem } from "@/lib/economy";
import type { CentralWorldGroundTile, CentralWorldPlacement } from "@/lib/world3d/central-world-layout";
import type { CentralWorldQuality } from "@/lib/world3d/central-world-config";
import { HUB_V2_GRID } from "@/lib/world3d/central-world-v2";
import { cellClass, cellKey, planStreets, streetSurroundings, type StreetSpot } from "@/lib/world3d/smart-streets";
import { standingCells } from "@/lib/world3d/street-planting";
import { SmartStreets } from "./SmartStreets";

const SETTLE_MS = 300;
const NONE: StreetSpot[] = [];

/** The streets drawn over the painted roads: the scene node, and which squares they cover. */
export type HubStreets = { cover: CentralWorldGroundTile[]; drawn: ReadonlySet<string>; node: React.ReactNode };

export function useHubSmartStreets({ enabled, tiles, placements, itemsById, night, quality, level = 2 }: { enabled: boolean; tiles: CentralWorldGroundTile[]; placements: CentralWorldPlacement[]; itemsById: Map<string, EconomyItem>; night: boolean; quality: CentralWorldQuality; level?: number }): HubStreets | null {
  const [settled, setSettled] = useState<CentralWorldGroundTile[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => setSettled(tiles), settled ? SETTLE_MS : 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of tiles restarts the wait
  }, [enabled, tiles]);
  return useMemo((): HubStreets | null => {
    // A layout from before the last build would draw over squares that have since changed.
    if (!enabled || settled !== tiles) return null;
    // Lamps and street trees are placed items now (see street-planting.ts): they stand on the footpath, not in its way.
    const occupied = standingCells(placements, itemsById, true);
    const water = new Set(settled.filter((t) => t.tileType === "water").map((t) => cellKey(t.gridX, t.gridZ)));
    const plan = planStreets(settled, { blocked: occupied });
    if (!plan.field) return null;
    // Just the road: kerbs, footpaths, crossings and traffic lights. No lot fences or lawns.
    const low = quality === "low";
    const around = streetSurroundings(plan, occupied, water, HUB_V2_GRID, { level: low ? Math.min(level, 2) : level, lots: false });
    const cover: CentralWorldGroundTile[] = [];
    const c = plan.classes!;
    for (let z = 0; z < c.h; z++) for (let x = 0; x < c.w; x++) {
      const kind = cellClass(plan, c.minX + x, c.minZ + z);
      if (kind === "road" || kind === "footpath") cover.push({ gridX: c.minX + x, gridZ: c.minZ + z, tileType: "path" });
    }
    return {
      cover,
      drawn: plan.roads,
      node: <SmartStreets plan={plan} water={water} lamps={NONE} trees={NONE} lampLevel={level as 1 | 2 | 3 | 4} night={night} extras={{ lawns: around.lawns, fences: around.fences, benches: around.benches, signals: around.signals }} lite={low} />,
    };
  }, [enabled, settled, tiles, placements, itemsById, night, quality, level]);
}
