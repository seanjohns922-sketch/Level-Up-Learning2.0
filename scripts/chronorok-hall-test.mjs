// The Chronorok hall: pins the choices that keep it light on older school iPads, and that its sounds
// and motion follow the student's settings. Source checks only; nothing here touches progress.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const [hub, scene, reveal, collection, sfx] = await Promise.all([
  read("components/world3d/ChronorokHub.tsx"),
  read("components/world3d/ChronorokWorldScene.tsx"),
  read("components/chronorok/ChronoCrystalReveal.tsx"),
  read("components/chronorok/ChronorokCollection.tsx"),
  read("lib/audio/chronorok-sfx.ts"),
]);

// Arriving: the realm worlds' shared flyover, not a second camera system.
assert.match(hub, /useRealmArrival\(\{[^}]*realmId: "chronorok"/, "The hall uses the shared realm arrival flyover");
assert.match(hub, /cameraIntroRef=\{arrival\.cameraIntroRef\}/, "The flyover drives the shared player camera");
assert.match(hub, /movementEnabled=\{[^}]*!flying/, "The explorer stays put while the flyover plays");

// Performance: shared adaptive resolution, no effects pass, still parts baked, one real light besides the sun.
assert.match(hub, /<WorldAdaptiveResolution \/>/, "The hall drops to 1x pixels on a device that can't keep up");
assert.doesNotMatch(hub + scene, /EffectComposer|WorldPostEffects/, "No post-effects pass in the hall");
assert.match(scene, /<MergeStatic>/, "Still parts of the hall are baked into a few draws");
assert.equal((scene.match(/<pointLight/g) ?? []).length, 1, "Only the spire has a point light; portal glow is painted on");
assert.doesNotMatch(scene, /needsUpdate = true;\s*\}\);\s*return <points/, "Sparks move on the GPU, not by rewriting their buffer every frame");

// Sounds: hall and collection follow the Chronorok speaker; the reveal also needs device sounds on (it shows over lessons).
assert.match(sfx, /makeSoundSwitch\("reliq:chronorok:muted"\)/, "The hall has its own mute switch");
assert.match(sfx, /const revealSoundsOn = \(\) => streakSoundsEnabled\(\) && chronorokSoundsOn\(\)/, "Reveal sounds stay silent in class unless sounds are on");
for (const name of ["crystalCharge", "crystal:", "awaken:"]) assert.match(sfx, new RegExp(`${name}[^\\n]*revealSoundsOn`), `${name} uses the reveal setting`);
assert.match(hub, /ChronorokSoundButton/, "The hall has a speaker button");
assert.match(collection, /ChronorokSoundButton/, "The collection has a speaker button");

// Motion: students who ask for less motion get the result at once.
assert.match(reveal, /prefers-reduced-motion: reduce\)"\)\.matches/, "The reveal skips its charge for reduced motion");
assert.match(hub, /prefersLessMotion\(\)\) \{ router\.push\(href\)/, "The portal rush is skipped for reduced motion");
for (const source of [hub, reveal, collection]) assert.match(source, /@media \(prefers-reduced-motion:reduce\)/, "Animations stop for reduced motion");

// Look and feel only: the hall and reveal never save anything.
for (const source of [hub, scene, reveal]) assert.doesNotMatch(source, /claimChronorok|buyChronorokCard|submitGameBest|supabase/, "No writes from the hall or the reveal");

// 1. Portals: the stairs are walkable and ENTER shows only on the platform, in front of the portal.
const layout = await import("../lib/world3d/chronorok-hall-layout.ts");
const { CHRONOROK_PORTAL_IDS, PORTAL_LAYOUT, PORTAL_ENTRY_DISTANCE, hallGroundHeight, hallCanStandAt, portalStandPoint, portalToWorld } = layout;
assert.match(hub, /position: portalStandPoint\(id\), distance: PORTAL_ENTRY_DISTANCE/, "Portal entry is the ring on the platform, not a wide radius round the portal");
assert.match(hub, /groundHeightAt=\{hallGroundHeight\}/, "The explorer walks on the hall's ground (stairs and platforms)");
assert.match(hub, /solidHeightAt=\{hallGroundHeight\}/, "The camera stays out of the platforms and stairs");
assert.match(hub, /canStandAt=\{hallCanStandAt\}/, "Portals, pillars and guardians are solid");
assert.ok((scene.match(/userData=\{CAMERA_OBSTACLE\}/g) ?? []).length >= 8, "Portal stone is tagged so the camera never sits behind it");
assert.ok(PORTAL_ENTRY_DISTANCE <= 2, "Entry only when actually at the portal");
for (const id of CHRONOROK_PORTAL_IDS) {
  const { platform, stairs, stand } = PORTAL_LAYOUT[id];
  const [sx, sy, sz] = portalStandPoint(id);
  assert.equal(sy, platform.top, `${id}: the stand point is on top of the platform`);
  // Every spot that opens the portal is somewhere the explorer can stand, up on the platform.
  for (let r = 0; r <= PORTAL_ENTRY_DISTANCE; r += 0.3) for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
    const x = sx + Math.cos(a) * r, z = sz + Math.sin(a) * r;
    if (hallCanStandAt(x, z)) assert.ok(hallGroundHeight(x, z) >= platform.top * 0.85, `${id}: ENTER at (${x.toFixed(1)}, ${z.toFixed(1)}) would show off the platform`);
  }
  assert.ok(hallCanStandAt(sx, sz), `${id}: the stand point is open`);
  // Walking straight up the stairs from the road: every step open, never a jump taller than a stair.
  let last = 0;
  for (let z = stairs.foot + 2; z >= stand; z -= 0.1) {
    const [x, , wz] = portalToWorld(id, 0, z);
    assert.ok(hallCanStandAt(x, wz), `${id}: the way up is open at local z ${z.toFixed(1)}`);
    const height = hallGroundHeight(x, wz);
    assert.ok(height - last <= 0.25, `${id}: no ledge on the way up (local z ${z.toFixed(1)}: ${last.toFixed(2)} -> ${height.toFixed(2)})`);
    last = height;
  }
  assert.equal(last, platform.top, `${id}: the stairs reach the platform`);
  // The portal itself can't be walked into.
  const [px, , pz] = portalToWorld(id, 0, 0);
  assert.equal(hallCanStandAt(px, pz), false, `${id}: the portal is solid`);
}

// 2 and 3. The reveal plan: real counts, and the open moment once a year per student per device.
const { planCrystalReveal, gainedHeadline } = await import("../lib/chrono-crystal-plan.ts");
const at = (crystals, learningDays = crystals, open = learningDays >= 5) => ({ crystals, learningDays, year: 2026, open });
const seen = (crystals) => ({ crystals, learningDays: crystals, year: 2026 });
assert.equal(gainedHeadline(1), "+1 Chrono Crystal");
assert.equal(gainedHeadline(3), "+3 Chrono Crystals");
{
  const plan = planCrystalReveal(at(64), seen(61), 2026);
  assert.deepEqual([plan.reveal?.from, plan.reveal?.gained, plan.reveal?.milestone], [61, 3, null], "Shows the real number earned since the last check");
  assert.equal(planCrystalReveal(at(64), seen(64), 2026).reveal, null, "Nothing new, nothing shown");
}
{
  // A first check on day 12: the open moment shows (it used to be recorded quietly), once.
  const first = planCrystalReveal(at(12), null, null);
  assert.equal(first.reveal?.milestone, "open", "A student first checked after day 5 still sees Chronorok open");
  assert.equal(first.openSeenYear, 2026);
  const again = planCrystalReveal(at(13), first.seen, first.openSeenYear);
  assert.deepEqual([again.reveal?.milestone, again.reveal?.gained], [null, 1], "The open moment never repeats");
  // Crossing day 5 with new crystals: one reveal carries both the open moment and the count.
  const crossing = planCrystalReveal(at(5), seen(4), null);
  assert.deepEqual([crossing.reveal?.milestone, crossing.reveal?.from, crossing.reveal?.gained], ["open", 4, 1], "Open and the new crystal in one reveal");
  assert.equal(planCrystalReveal(at(4), seen(3), null).reveal?.milestone, null, "Not open before day 5");
  // A new school year opens again; last year's moment doesn't count.
  assert.equal(planCrystalReveal({ ...at(6), year: 2027 }, { ...seen(90), year: 2026 }, 2026).reveal?.milestone, "open");
  assert.equal(planCrystalReveal(at(1, 1, false), null, null).reveal?.milestone, "first", "The very first crystal still gets its moment");
  assert.equal(planCrystalReveal(at(3, 3, false), null, null).reveal, null, "Older crystals are recorded quietly on a first check");
}
assert.match(reveal, /gainedHeadline\(gained\)/, "The everyday reveal says how many were earned");
assert.match(reveal, /setCount\(\(value\) => Math\.min\(showing\.crystals, value \+ 1\)\)/, "The count ticks up from the old total");

// 4. No arrival video: the flyover is the entrance.
assert.doesNotMatch(hub, /CHRONOROK_VIDEOS|<video|chronorok:intro/, "The unused arrival video path is gone");
const artwork = await read("data/chronorok-artwork.ts");
assert.doesNotMatch(artwork, /arrival:/, "No arrival video slot");

console.log("Chronorok hall checks passed");
