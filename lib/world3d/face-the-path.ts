// Buildings turn to face the nearest path or road and slide up to it, so a kid can drop a house
// near a path and its front door ends up on the path. Pure, so it can be tested.
import type { EconomyItem } from "@/lib/economy";
import { itemGroundSize, placementGroundCells, type CentralWorldGroundTile, type CentralWorldPlacement } from "./central-world-layout";

type Cell = { gridX: number; gridZ: number };
type Rotation = CentralWorldPlacement["rotation"];
const ROTATIONS: readonly Rotation[] = [0, 90, 180, 270];

/** The way an item faces at a rotation: items face +z before they turn. */
export function facingStep(rotation: Rotation): [number, number] {
  return rotation === 0 ? [0, 1] : rotation === 90 ? [1, 0] : rotation === 180 ? [0, -1] : [-1, 0];
}

/** Ground a front door can face: paths, roads and stone footpaths a kid has laid. */
export function pathCells(tiles: readonly CentralWorldGroundTile[]): ReadonlySet<string> {
  return new Set(tiles.filter((tile) => tile.tileType === "path" || tile.tileType === "road" || tile.tileType === "stone").map((tile) => `${tile.gridX}:${tile.gridZ}`));
}

/** Things with a front door: anything bigger than 2 × 2 squares that isn't free scenery. */
export function facesThePath(item: EconomyItem): boolean {
  const group = item.metadata.worldSceneryGroup;
  if (group && group !== "fortress") return false;
  return Math.max(...itemGroundSize(item)) > 2;
}

/**
 * Tries each way round and finds the nearest spot where the item's front edge meets a path, sliding
 * it up to a path within `reach` squares or, if it was dropped on a path, back off it. Null when no
 * path is close or nothing fits, so the kid's own turn stands.
 */
export function faceThePath(
  item: EconomyItem,
  at: Cell,
  paths: ReadonlySet<string>,
  fits: (placement: CentralWorldPlacement) => boolean,
  reach = 3,
): { gridX: number; gridZ: number; rotation: Rotation } | null {
  if (!paths.size) return null;
  const onPath = (cells: readonly Cell[]) => cells.some((cell) => paths.has(`${cell.gridX}:${cell.gridZ}`));
  const cellsAt = (cell: Cell, rotation: Rotation) => placementGroundCells({ itemId: item.item_key, ...cell, rotation }, item);
  // Dropped on a path, it may slide back as far as its own depth to come off it.
  const back = onPath(cellsAt(at, 0)) ? Math.max(...itemGroundSize(item)) : 0;
  let best: { gridX: number; gridZ: number; rotation: Rotation; slide: number } | null = null;
  for (const rotation of ROTATIONS) {
    const [fx, fz] = facingStep(rotation);
    for (let slide = -back; slide <= reach; slide += 1) {
      if (best && Math.abs(slide) >= best.slide) continue;
      const moved = { gridX: at.gridX + fx * slide, gridZ: at.gridZ + fz * slide };
      const cells = cellsAt(moved, rotation);
      if (onPath(cells)) continue;
      const front = Math.max(...cells.map((cell) => cell.gridX * fx + cell.gridZ * fz));
      const ahead = cells.filter((cell) => cell.gridX * fx + cell.gridZ * fz === front).map((cell) => ({ gridX: cell.gridX + fx, gridZ: cell.gridZ + fz }));
      if (!onPath(ahead) || !fits({ itemId: item.item_key, ...moved, rotation })) continue;
      best = { ...moved, rotation, slide: Math.abs(slide) };
    }
  }
  return best ? { gridX: best.gridX, gridZ: best.gridZ, rotation: best.rotation } : null;
}
