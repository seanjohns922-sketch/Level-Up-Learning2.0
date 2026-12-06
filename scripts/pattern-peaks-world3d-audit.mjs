import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

// Pattern Peaks is one height function: the terrain mesh, the walking physics and every placed
// object read it. It is tuned for speed (cached noise lattice, carves skipped by cheap bounds),
// so these checks pin the landscape itself: any change to its shape fails the fingerprint.
const layout = await import("../components/world3d/patternpeaks-v2/peaksLayout.ts");
const { heightAt, walkHeight, isSteep, fbm, carveAt, withinCarve, withinCarves, CARVES } = layout;

/** Samples over the whole kingdom (valley, ledges, halls, galleries, mountains and the mist beyond). */
function* samplePoints() {
  for (let z = -260; z <= 170; z += 2.3) for (let x = -140; x <= 140; x += 2.3) yield [x, z];
  for (let k = 0; k < 6000; k++) yield [(Math.sin(k * 12.9898) * 43758.5453 % 1) * 700, (Math.cos(k * 78.233) * 12345.678 % 1) * 700 - 60];
}
// Math.sin and friends may differ in the last bit between CPUs (Vercel builds on x86, Macs are arm64),
// so every value is rounded to a micrometre before hashing: any real change of shape still fails.
const micro = (value) => Math.round(value * 1e6);
const values = [];
for (const [x, z] of samplePoints()) values.push(heightAt(x, z), heightAt(x, z, "roofed"), walkHeight(x, z), isSteep(x, z) ? 1 : 0, fbm(x / 7, z / 9, 3));
const fingerprint = createHash("sha1").update(values.map(micro).join(",")).digest("hex");
// Taken from the landscape before it was tuned for speed (4 Dec 2026); it must never drift.
assert.equal(fingerprint, "c43ba6f4f4bcd330ed2da421a245a058c5720392", "Pattern Peaks' landscape changed shape");

// The quick carve test gives exactly the full test's answer, near edges and far from them.
let k = 0;
for (const [x, z] of samplePoints()) {
  if (k++ % 3) continue;
  for (const margin of [0, 1, 1.5, 3]) {
    for (const carve of CARVES) assert.equal(withinCarve(carve, x, z, margin), carveAt(carve, x, z).d < margin, `withinCarve ${carve.id} at ${x},${z}`);
    assert.equal(withinCarves(x, z, margin), CARVES.some((carve) => carveAt(carve, x, z).d < margin));
  }
}

// The rock ceilings over the halls and the delve map lighting the insides, per level (also tuned for speed).
const delveMap = await import("../components/world3d/patternpeaks-v2/peaksDelveMap.ts");
const digest = (array) => createHash("sha1").update(Buffer.from(array.buffer, array.byteOffset, array.byteLength)).digest("hex").slice(0, 12);
const INSIDES = { "Year 3": ["5f19f0b58bd4", "175750497bcb"], "Year 4": ["814110a7cbed", "a83b870fe0e6"], "Year 5": ["2dd0546bb673", "4df66a27e79c"], "Year 6": ["369c4e053329", "742854f73098"] };
for (const [level, [caps, delve]] of Object.entries(INSIDES)) {
  const spec = layout.LEVEL_SPECS[level];
  assert.equal(digest(delveMap.capGeometry(spec.gate).attributes.position.array), caps, `${level} roof caps changed shape`);
  assert.equal(digest(delveMap.delveTexture(spec).image.data), delve, `${level} delve map changed`);
}

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const [town, cliffs, kit, delve, life] = await Promise.all([
  read("components/world3d/patternpeaks-v2/PeaksTown.tsx"),
  read("components/world3d/patternpeaks-v2/PeaksCliffs.tsx"),
  read("components/world3d/patternpeaks-v2/PeaksKit.tsx"),
  read("components/world3d/patternpeaks-v2/PeaksDelve.tsx"),
  read("components/world3d/patternpeaks-v2/PeaksLife.tsx"),
]);
// Each level's heavy building is remembered, so coming back from a lesson doesn't redo it.
for (const [source, builder] of [[town, "planLevelHomes"], [town, "bakeWorld"], [town, "placeNature"], [cliffs, "buildCliffTown"], [cliffs, "scatterRock"], [delve, "delveTexture"]]) {
  assert.match(source, new RegExp(`rememberBuilds\\(${builder}\\)`), `${builder} must be remembered per level`);
}
assert.match(kit, /const terrainPatch = rememberBuilds\(/, "The terrain is built once");
assert.match(delve, /const tintedCaps = rememberBuilds\(/, "The roof caps are built once per door style");
assert.match(life, /dummy\.position\.set\(s\.x, s\.y, s\.z\)/, "The glowing route's stones keep their heights, not work them out every frame");

console.log("Pattern Peaks world3d audit passed");
