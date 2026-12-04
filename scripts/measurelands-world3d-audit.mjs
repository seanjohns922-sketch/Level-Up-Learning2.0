import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

const [entry, world, environment, state, genericState, themes, access, tower, route, adventure, town] = await Promise.all([
  read("components/world3d/Measurelands3DEntry.tsx"),
  read("components/world3d/MeasurelandsLevel3World.tsx"),
  read("components/world3d/MeasurelandsEnvironment.tsx"),
  read("lib/world3d/measurelands-level3-state.ts"),
  read("lib/world3d/realm-world-state.ts"),
  read("lib/measurelands-visuals.ts"),
  read("lib/world3d/access.ts"),
  read("lib/world3d/tower-realm-entry.ts"),
  read("app/world/measurelands/page.tsx"),
  read("components/world3d/measurelands-v2/MeasurelandsAdventureWorld.tsx"),
  read("components/world3d/measurelands-v2/MeasureTown.tsx"),
]);

assert.match(entry, /dynamic\(\(\) => import\("@\/components\/world3d\/MeasurelandsLevel3World"\)/, "Measurelands must remain route-lazy");
assert.match(entry, /resolveRealm3DAccess\(\{ realmId: "measurement"/, "Measurelands must use central 3D access");
assert.match(entry, /<World3DUnavailable place="Measurelands"/, "Measurelands must explain when 3D is unavailable (the 2D world is retired)");
assert.match(entry, /\["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"\]/, "Measurelands production access must include Ground and Levels 1-6");
assert.match(route, /Measurelands3DEntry/, "Measurelands world route is missing");

for (const sharedImport of ["SharedThirdPersonPlayer", "WorldTouchControls", "WorldHUD", "WorldInteractionPrompt"]) {
  assert.match(world, new RegExp(sharedImport), `Missing shared world component: ${sharedImport}`);
}
assert.match(world, /rememberWorld3DWeekEntry/, "Week entry must use shared return context");
assert.match(world, /realmId: "measurement"/, "Return context must identify canonical measurement realm");
assert.match(world, /router\.push\(node\.route\)/, "Week gates must use canonical routes");
assert.match(world, /__MEASURELANDS_3D_METRICS__/, "Performance instrumentation is missing");
assert.match(world, /gl=\{\{ alpha: true/, "The Level 3 matte requires a transparent WebGL canvas");

// The rebuilt town is the live world; the classic one stays as the rollback.
assert.match(world, /if \(isRealmWorldsV2Enabled\(searchParams\)\)/, "Measurelands must honour the realm worlds v2 switch");
assert.match(world, /dynamic\(\(\) => import\("@\/components\/world3d\/measurelands-v2\/MeasurelandsAdventureWorld"\)/, "The rebuilt town must load lazily");
assert.match(world, /return <MeasurelandsClassicWorld level=\{level\} \/>/, "The classic world must remain the rollback");
for (const needle of ["useRealmWorldLink", "RealmWeekPicker", "getMeasurelandsWorldState", "townProgressFromWorld", "onQuickStart={startNext}", "primaryLabel={nextStep.buttonLabel}", 'label: "RETURN TO TOWER"', "RealmGuide", "WorldInteractionPrompt", "KeyboardWorldAction", "WorldTouchControls", "reliq:realm-hunt:v1:measurement:"]) {
  assert.ok(adventure.includes(needle), `Rebuilt Measurelands is missing ${needle}`);
}
assert.match(adventure, /<WorldHUD\s+context="realm"\s+realmId="measurement"/, "Rebuilt Measurelands must use the classic realm HUD");
assert.doesNotMatch(adventure, /searchParams|useSearchParams|get\("(?:weeks|victory|stats|cam|view|controls|hide)"\)|weeks=|\?stats|OrbitControls target=\{camTarget/, "Rebuilt Measurelands must not read mockup controls");
assert.doesNotMatch(adventure, /final battle|MOCKUP|mockup/i, "Rebuilt Measurelands must not carry mockup or battle wording");
assert.doesNotMatch(adventure, /saveRealmLessonAttempt|saveRealmAssessment|saveStudentProgressState|markLessonComplete|markQuizComplete|supabase/, "Rebuilt Measurelands must not write learning state");
assert.match(town, /MEASURELANDS_LEVEL_3_DISTRICTS\.map/, "Rebuilt Measurelands districts must come from the real district definitions");
// Start views: the follow camera (13 m back) must sit on open ground behind the explorer.
assert.match(town, /export const SPAWN: V3 = \[0, 0\.75, 1 \* P \+ 13\];/, "New arrivals start just outside the welcome arch, the camera short of the south park");
assert.match(town, /this\.cameraColumns\.push\(\{ x: cx, z: cz, w: BANDSTAND_ROOF_R \* 2/, "A park bandstand stops the follow camera");
assert.match(adventure, /yaw: streetFacing\(position\[2\], goal\?\.at\[2\], HALF\)/, "Back from a lesson the explorer faces along the street, so the camera stays on it");

const districts = [
  ["ruler-district", "Ruler District", "weeks: [1, 2]"],
  ["measure-lab", "Measure Lab", "weeks: [3, 4]"],
  ["timeworks", "Timeworks", "weeks: [5, 6]"],
  ["explorer-district", "Explorer District", "weeks: [7, 8]"],
];
for (const [id, label, weeks] of districts) {
  assert.ok(state.includes(`id: "${id}"`) && state.includes(`label: "${label}"`) && state.includes(weeks), `Canonical district definition missing: ${label}`);
}
assert.match(state, /getRealmWorldState/, "Measurelands must consume the shared canonical progression adapter");
assert.doesNotMatch(state + world, /measurelands(?:3D)?Progress/i, "Measurelands must not create parallel 3D progress");
assert.match(genericState, /getPlayableWeeks/, "Shared state must respect targeted playable weeks");
assert.match(genericState, /buildLessonRoute/, "Shared state must use canonical lesson routing");

for (const level of ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"]) {
  assert.ok(themes.includes(`${level}:`) || themes.includes(`"${level}":`), `Missing Measurelands theme: ${level}`);
}
assert.match(themes, /measurelands-panorama-y3-360-4k\.jpg/, "Level 3 must use the approved 360-degree panorama");
assert.match(environment, /MeasurelandsGround/, "Measurelands themed ground is missing");
assert.doesNotMatch(environment, /ClockMonument|BalanceMonument/, "Removed clock and scale landmarks must not return");
assert.ok(access.includes('"measurement"'), "Central 3D access does not support Measurelands");
assert.match(tower, /\/world\/measurelands/, "Tower entry does not resolve to Measurelands 3D");

const background = await stat(new URL("../public/images/measurelands-panorama-y3-360-4k.jpg", import.meta.url));
assert.ok(background.size <= 3_000_000, `Level 3 panorama exceeds approval budget: ${background.size} bytes`);

console.log("Measurelands M3D-1 shared-world audit passed.");
console.log(JSON.stringify({ districts: districts.length, weeks: 8, level3BackgroundBytes: background.size }));

// Level 3 uses real native detail tiles rather than enlarging the old 1774px wrap.
const sharp = (await import("sharp")).default;
let detailBytes = 0;
for (let section = 1; section <= 4; section += 1) {
  const relative = `public/images/measurelands-level3-detail/section-${section}.webp`;
  const url = new URL(`../${relative}`, import.meta.url);
  const metadata = await sharp(url.pathname).metadata();
  assert.equal(metadata.width, 887, `${relative}: preserve native width`);
  assert.equal(metadata.height, 1774, `${relative}: preserve native height`);
  detailBytes += (await stat(url)).size;
  assert.ok(themes.includes(`/images/measurelands-level3-detail/section-${section}.webp`));
}
assert.ok(detailBytes < 3_000_000, `Level 3 detail tiles exceed 3 MB: ${detailBytes}`);
assert.match(environment, /sectionAssets=\{theme\.panoramaSections\}/, "Level 3 must render its detail sections");
console.log(`Measurelands Level 3 native detail tiles verified (${detailBytes} bytes).`);
