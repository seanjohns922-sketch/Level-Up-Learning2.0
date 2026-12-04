import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const entry = read("components/world3d/NumberNexusLevel3World.tsx");
const world = read("components/world3d/nexus-v2/NumberNexusAdventureWorld.tsx");
const city = read("components/world3d/nexus-v2/NexusGridCity.tsx");
const state = read("lib/world3d/number-nexus-level3-state.ts");

// The rebuilt city is the live world, with the classic one kept behind the shared kill switch.
assert.match(entry, /isRealmWorldsV2Enabled\(searchParams\)/, "Number Nexus must check the realm worlds v2 switch");
assert.match(entry, /dynamic\(\(\) => import\("@\/components\/world3d\/nexus-v2\/NumberNexusAdventureWorld"\)/, "The rebuilt world must load lazily so classic users don't download it");
assert.match(entry, /function ClassicNumberNexusWorld/, "The classic world must stay available for ?world=classic");

// Real progress and routing come from the shared connector, never from mockup parameters.
assert.match(world, /useRealmWorldLink\(/, "The rebuilt world must read progress through useRealmWorldLink");
assert.match(world, /getNumberNexusWorldState\(/, "The rebuilt world must read the realm's own world state");
assert.match(world, /<RealmWeekPicker/, "District gates must open the shared week picker");
assert.match(world, /onQuickStart=\{link\.startNext\}/, "The HUD's main button must open the realm's next step");
assert.match(world, /primaryLabel=\{link\.nextStep\.buttonLabel\}/, "The HUD's main button must name the realm's next step");
assert.match(world, /<WorldHUD[\s\S]*context="realm"[\s\S]*realmId="number"/, "The rebuilt world must keep the classic realm HUD");
assert.match(world, /label: "RETURN TO TOWER", icon: "door"/, "The rebuilt world must keep the Tower return action");
assert.match(world, /<RealmGuide /, "The rebuilt world must keep the realm guide");
assert.match(world, /<WorldInteractionPrompt/, "Gates must use the shared interaction prompt");
assert.match(world, /<KeyboardWorldAction/, "Gates must open from the keyboard");
assert.match(world, /<WorldTouchControls/, "Touch devices need the touch controls");
assert.doesNotMatch(world, /get\("(weeks|victory|at|look|cam|eye|yaw|stats|view|controls)"\)/, "Mockup-only URL parameters must not reach the live world");
assert.doesNotMatch(world, /MOCKUP|Final Battle|final battle/i, "Mockup copy and battle wording must not reach the live world");
assert.doesNotMatch(world, /saveRealmLessonAttempt|saveRealmAssessment|saveStudentProgressState|markLessonComplete|markQuizComplete|supabase/, "The world must not write learning state");
assert.match(world, /reliq:realm-hunt:v1:number:/, "Found power-ups must persist per realm and level");

// The city's districts are the realm's districts.
for (const id of ["counting-district", "number-bridge", "calculation-core", "mastery-sector", "legend-tower"]) {
  assert.ok(state.includes(`id: "${id}"`), `${id} is missing from the realm state`);
  assert.ok(city.includes(`id: "${id}"`), `${id} has no place in the rebuilt city`);
}

console.log("Number Nexus world 3D audit passed.");
