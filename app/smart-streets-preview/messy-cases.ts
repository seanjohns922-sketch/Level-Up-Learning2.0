// Messy cases for the smart-streets mockup: what happens to a real, wobbly finger drag. Four corners of
// the same patch of hub (the town isn't drawn on this board):
//   1. a diagonal drag off an existing road  -> one neat bend, joined with a T-junction
//   2. a drag across a pond                  -> the road becomes a bridge over the water
//   3. a drag straight through a house       -> the road stops short (red squares show why)
//   4. a finger lifted just short of a road  -> it joins anyway (a T-junction)
// Dead ends anywhere get a cul-de-sac turning circle when there's room.
import { parseGridSize, type CentralWorldGroundTile, type CentralWorldPlacement } from "@/lib/world3d/central-world-layout";
import { cellKey, footprintCells, tidyRoadStroke, type StrokeResult } from "@/lib/world3d/smart-streets";
import { ALL_ITEMS, paintRuns, townAfter, type Town } from "./demo-town";

/** A finger never moves in a straight line: a gentle wobble along the way. */
function finger(points: Array<[number, number]>, wobble = 1.1, seed = 1): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5);
    for (let k = 0; k < n; k++) {
      const t = k / n, w = Math.sin((out.length + seed) * 0.7) * wobble + Math.sin((out.length + seed) * 1.9) * wobble * 0.4;
      out.push([ax + (bx - ax) * t + w * 0.4, az + (bz - az) * t + w]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

const house = ALL_ITEMS.find((i) => i.metadata.worldAssetKey === "home_modern")!;
const HOUSE: CentralWorldPlacement = { placementId: "messy-house", itemId: house.item_key, gridX: -14, gridZ: 42, rotation: 0 };
const POND: CentralWorldGroundTile[] = (() => {
  const out: CentralWorldGroundTile[] = [];
  for (let gx = 15; gx <= 29; gx++) for (let gz = 21; gz <= 35; gz++) {
    if (((gx - 22) / 7.3) ** 2 + ((gz - 28) / 6.2) ** 2 <= 1) out.push({ gridX: gx, gridZ: gz, tileType: "water" });
  }
  return out;
})();
/** Existing roads before any of the drags: a main road along the top and one down the middle. */
const BASE: CentralWorldGroundTile[] = [
  ...paintRuns([{ axis: "x", at: 14, from: -62, to: 62 }, { axis: "z", at: 8, from: 14, to: 66 }]),
  ...POND,
];

const roads = new Set(BASE.filter((t) => t.tileType === "road").map((t) => cellKey(t.gridX, t.gridZ)));
const water = new Set(POND.map((t) => cellKey(t.gridX, t.gridZ)));
const built = new Set(footprintCells(HOUSE.gridX, HOUSE.gridZ, ...parseGridSize(house), 0).cells.map((c) => cellKey(c.gridX, c.gridZ)));

export const MESSY_CASES: Array<{ key: string; title: string; finger: Array<[number, number]>; result: StrokeResult }> = [
  // Off the main road, wobbling diagonally into open grass: one bend, a T where it starts, a turning circle where it stops.
  { key: "diagonal", title: "Diagonal drag", finger: finger([[-50, 31], [-22, 62]], 1.2, 2) },
  // Off the middle road and straight across the pond: a bridge.
  { key: "water", title: "Across a pond", finger: finger([[19, 55], [82, 59]], 1.0, 5) },
  // Off the middle road, west, straight at a house: it stops short.
  { key: "through", title: "Through a house", finger: finger([[16, 86], [-70, 84]], 0.9, 9) },
  // From open grass towards the middle road, lifting the finger 4 m short: it joins anyway.
  { key: "almost", title: "Lifted just short", finger: finger([[82, 104], [24, 101]], 0.8, 13) },
].map((c) => ({ ...c, result: tidyRoadStroke(c.finger, roads, water, built) }));

export const MESSY_BRIDGES = new Set(MESSY_CASES.flatMap((c) => c.result.bridges.map((b) => cellKey(b.gridX, b.gridZ))));

/** The patch before the drags ("drag": with the finger trails shown on top) or after them. */
export function messyTown(stage: string): Town {
  const tiles = new Map(BASE.map((t) => [cellKey(t.gridX, t.gridZ), t]));
  if (stage !== "drag") for (const c of MESSY_CASES) for (const cell of c.result.cells) tiles.set(cellKey(cell.gridX, cell.gridZ), { ...cell, tileType: "road" });
  return townAfter([...tiles.values()], { drops: [], extraPlacements: [HOUSE], bridges: stage === "drag" ? new Set() : MESSY_BRIDGES });
}
