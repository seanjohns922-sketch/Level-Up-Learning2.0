// Buildings dropped near a path turn to face it and slide up to it; a path under the building, or
// none in reach, leaves the kid's own turn alone; free scenery never turns.
import assert from "node:assert/strict";
import { faceThePath, facesThePath, facingStep, pathCells } from "../lib/world3d/face-the-path.ts";
import { CENTRAL_WORLD_STARTER_SCENERY } from "../lib/world3d/central-world-editor-catalog.ts";
import { placementGroundCells } from "../lib/world3d/central-world-layout.ts";

const house = { item_key: "test_house", metadata: { marketplaceCategory: "buildings", gridSize: "3x3" } };
const everywhere = () => true;
// A path running along x at gridZ = 10.
const paths = pathCells(Array.from({ length: 21 }, (_, i) => ({ gridX: i - 10, gridZ: 10, tileType: "path" })));

// Items face +z before they turn, then +x, -z and -x.
assert.deepEqual([0, 90, 180, 270].map(facingStep), [[0, 1], [1, 0], [0, -1], [-1, 0]]);

// A house three squares short of the path (its front row is gridZ 6) turns to face +z and slides up
// so its front row meets the path.
const facing = faceThePath(house, { gridX: 0, gridZ: 5 }, paths, everywhere);
assert.deepEqual(facing, { gridX: 0, gridZ: 8, rotation: 0 });
const front = Math.max(...placementGroundCells({ itemId: house.item_key, ...facing }, house).map((cell) => cell.gridZ));
assert.equal(front, 9, "front row is right beside the path");

// On the other side of the path it turns round to face -z.
assert.deepEqual(faceThePath(house, { gridX: 0, gridZ: 14 }, paths, everywhere), { gridX: 0, gridZ: 12, rotation: 180 });

// Dropped on the path, it slides back off the nearer side and faces it.
const offThePath = faceThePath(house, { gridX: 0, gridZ: 9 }, paths, everywhere);
assert.deepEqual(offThePath, { gridX: 0, gridZ: 8, rotation: 0 });
assert.deepEqual(faceThePath(house, { gridX: 0, gridZ: 11 }, paths, everywhere), { gridX: 0, gridZ: 12, rotation: 180 });

// Too far away (more than 3 squares between them) or no paths at all: no change.
assert.equal(faceThePath(house, { gridX: 0, gridZ: 2 }, paths, everywhere), null);
assert.equal(faceThePath(house, { gridX: 0, gridZ: 5 }, new Set(), everywhere), null);
// It slides at most `reach` squares towards a path, and only moves back when it was dropped on one.
assert.equal(faceThePath(house, { gridX: 0, gridZ: 5 }, paths, everywhere, 2), null, "three squares away needs a reach of 3");
assert.deepEqual(faceThePath(house, { gridX: 0, gridZ: 6 }, paths, everywhere, 2), { gridX: 0, gridZ: 8, rotation: 0 });

// A spot that doesn't fit is skipped; with nowhere that fits, the house stays as the kid has it.
assert.equal(faceThePath(house, { gridX: 0, gridZ: 5 }, paths, () => false), null);
const notRightUp = ({ gridZ }) => gridZ !== 8;
assert.equal(faceThePath(house, { gridX: 0, gridZ: 5 }, paths, notRightUp), null, "never parks it short of the path");

// Paths, roads and stone count; water and race track don't.
const ground = pathCells(["path", "road", "stone", "water", "track"].map((tileType, i) => ({ gridX: i, gridZ: 0, tileType })));
assert.deepEqual([...ground].sort(), ["0:0", "1:0", "2:0"]);

// Buildings face the path; free scenery (trees, benches, fences) never turns by itself.
assert.equal(facesThePath(house), true);
assert.equal(facesThePath({ item_key: "small", metadata: { marketplaceCategory: "buildings", gridSize: "2x2" } }), false);
for (const item of CENTRAL_WORLD_STARTER_SCENERY.filter((entry) => entry.metadata.worldSceneryGroup !== "fortress")) assert.equal(facesThePath(item), false, item.name);

console.log("face-the-path: all checks passed");
