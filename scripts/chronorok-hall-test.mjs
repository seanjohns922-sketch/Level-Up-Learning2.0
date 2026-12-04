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

console.log("Chronorok hall checks passed");
