import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// The rebuilt realm worlds open lessons through one shared link. These checks pin
// what the big start button says and where a student comes back to.
const { describeNextStep, districtWeekNodes, returnDistrict, returnLookAt, streetFacing, weekNodeAction, weeksCleared, worldReturnHref, yawFacing } = await import("../lib/world3d/realm-world-link.ts");
const { isRealmWorldsV2Enabled } = await import("../lib/world3d/realm-worlds-v2.ts");

const next = (label, route = "/lesson?x=1") => describeNextStep({ label, route, gateId: "g", spawnPointId: "s" }, 4);
assert.deepEqual(next("Week 3 Lesson 2"), { kind: "lesson", week: 3, lesson: 2, buttonLabel: "START WEEK 3 · LESSON 2" });
assert.deepEqual(next("Week 5 Quiz"), { kind: "quiz", week: 5, buttonLabel: "TAKE THE WEEK 5 QUIZ" });
assert.equal(next("Year 4 Post-Test", "/posttest?year=Year%204").kind, "posttest");
assert.equal(next("Anything", "/posttest?year=Year%204").buttonLabel, "START THE POST-TEST");
assert.equal(next("Year 4 complete", "/measurelands").kind, "complete");
assert.deepEqual(next("Something new"), { kind: "other", buttonLabel: "START WEEK 4" });
for (const label of ["Week 3 Lesson 2", "Week 5 Quiz"]) assert.doesNotMatch(next(label).buttonLabel, /\d:\d/, "Labels say Week 3 · Lesson 1, never 3:1");

assert.equal(worldReturnHref("/world/starpath?level=Year%203", "sp", "d 1"), "/world/starpath?level=Year%203&spawn=sp&district=d%201");
assert.equal(worldReturnHref("/world/starpath", "sp", "d"), "/world/starpath?spawn=sp&district=d");

const node = (week, districtId, state, extra = {}) => ({ id: `w${week}`, label: `Week ${week}`, week, districtId, route: `/program?week=${week}`, state, spawnPointId: `w${week}`, nextActivityType: "lesson", lessonNumber: 1, ...extra });
const state = {
  completedWeeks: [1, 2],
  districts: [{ id: "a" }, { id: "b" }],
  weekNodes: [node(4, "b", "available"), node(1, "a", "completed"), node(3, "b", "current"), node(2, "a", "completed")],
};
assert.deepEqual(districtWeekNodes(state, "b").map((n) => n.week), [3, 4], "A district lists its weeks in order");
assert.equal(weeksCleared(state), 2);
assert.equal(returnDistrict(state, "b")?.id, "b");
assert.equal(returnDistrict(state, "gone"), null, "An unknown district in the link falls back to the normal spawn");
assert.equal(returnDistrict(state, null), null);

assert.equal(weekNodeAction(node(1, "a", "locked")), "LOCKED");
assert.equal(weekNodeAction(node(1, "a", "completed")), "PLAY AGAIN");
assert.equal(weekNodeAction(node(1, "a", "current", { lessonNumber: 2 })), "LESSON 2");
assert.equal(weekNodeAction(node(1, "a", "available", { nextActivityType: "quiz", lessonNumber: undefined })), "QUIZ");

const search = (world) => ({ get: (name) => (name === "world" ? world : null) });
assert.equal(isRealmWorldsV2Enabled(search(null)), true, "The rebuilt worlds are on by default");
assert.equal(isRealmWorldsV2Enabled(search("classic")), false, "?world=classic opens the classic world");
process.env.NEXT_PUBLIC_REALM_WORLDS_V2 = "0";
assert.equal(isRealmWorldsV2Enabled(search(null)), false, "The env switch turns them off site-wide");
delete process.env.NEXT_PUBLIC_REALM_WORLDS_V2;

const hook = await readFile(new URL("../components/world3d/realm-v2/useRealmWorldLink.ts", import.meta.url), "utf8");
assert.doesNotMatch(hook, /saveRealmLessonAttempt|saveRealmAssessment|markLessonComplete|markQuizComplete|supabase/, "The world link must never write learning state");
assert.match(hook, /rememberWorld3DWeekEntry/, "Opening a week must remember the way back to the world");
assert.match(hook, /rememberWorld3DPosttestEntry/, "Opening the post-test must remember the way back to the world");

const heldKeys = await readFile(new URL("../components/world3d/use-held-keys.ts", import.meta.url), "utf8");
assert.match(heldKeys, /event\.metaKey \|\| event\.ctrlKey \|\| event\.altKey/, "Shortcuts such as Cmd+Shift+5 (screen recording) must not hold Shift and make the explorer run");
assert.match(heldKeys, /"blur", release/, "Leaving the window lets go of every key");
// Double-tap W (or the up arrow) and hold to run, so one hand walks, runs and jumps while the other looks with the mouse.
const { RUN_KEY, RUN_TAP_MS, isKeyboardRunning, runTapper } = await import("../components/world3d/use-held-keys.ts");
{
  const held = new Set();
  const tap = runTapper(held);
  const press = (key, at, repeat = false) => { held.add(key); tap.down(key, repeat, at); };
  const lift = (key, at) => { held.delete(key); tap.up(key, at); };
  press("w", 0); lift("w", 80);
  assert.equal(isKeyboardRunning(held), false, "One tap of W walks");
  press("w", 80 + RUN_TAP_MS - 1);
  assert.equal(held.has(RUN_KEY) && isKeyboardRunning(held), true, "A quick second tap of W runs while it is held");
  press("w", 600, true);
  assert.equal(isKeyboardRunning(held), true, "Key repeat keeps running");
  lift("w", 700);
  assert.equal(isKeyboardRunning(held), false, "Letting go of W stops running");
  press("w", 700 + RUN_TAP_MS + 50);
  assert.equal(isKeyboardRunning(held), false, "A slow second tap only walks");
  lift("w", 1200); press("arrowup", 1250);
  assert.equal(isKeyboardRunning(held), false, "Tapping W then the up arrow is not a double tap");
  lift("arrowup", 1300); press("arrowup", 1350);
  assert.equal(isKeyboardRunning(held), true, "Double-tapping the up arrow runs too");
  assert.equal(isKeyboardRunning(new Set(["shift"])), true, "Shift still runs");
}
const player = await readFile(new URL("../components/world3d/SharedWorldPlayer.tsx", import.meta.url), "utf8");
assert.match(player, /const keys = useHeldKeys\(\)/, "The walking explorer reads keys through useHeldKeys");
assert.match(player, /isKeyboardRunning\(keys\.current\)/, "The walking explorer runs on Shift or a double tap of W");
for (const file of ["NumberSummitPlayer.tsx", "NumberNexusLevel3World.tsx"]) {
  assert.match(await readFile(new URL(`../components/world3d/${file}`, import.meta.url), "utf8"), /isKeyboardRunning\(/, `${file} must run on Shift or a double tap of W`);
}

// Walking: the explorer glides round posts and along walls, and stands still (not walking on the spot) when boxed in.
const { glideStep } = await import("../lib/world3d/walk-step.ts");
const post = (x, z) => Math.hypot(x, z) >= 2.6;
const headOn = glideStep(0, 2.7, 0, -0.15, post);
assert.ok(headOn && Math.hypot(headOn.x, headOn.z) >= 2.6 && headOn.x !== 0, "Walking straight at a post sidesteps round it");
assert.equal(glideStep(0, 2.7, 0, -0.15, post, headOn.side).side, headOn.side, "A glide keeps to the same side, so it never flicks back and forth");
const wall = (_x, z) => z > 0;
const slide = glideStep(0, 0.1, -0.1, -0.1, wall);
assert.ok(slide && slide.z > 0 && slide.x < 0, "Walking into a wall at an angle slides along it");
assert.equal(glideStep(0, 0.1, 0, 0.1, (x, z) => Math.hypot(x, z - 0.1) < 0.01), null, "Boxed in, the step is refused so the explorer stands still");
assert.deepEqual(glideStep(0, 0, 0, -0.1, (x, z) => z < -5), { x: 0, z: -0.1, side: null }, "An explorer already inside something can walk out");

const { ARRIVAL_HOLD_S, ARRIVAL_RUSH_S, ARRIVAL_SWOOP_S, RETURN_TURN, advanceArrival, arrivalOverview, arrivalShot, returnTurnShot, shouldPlayArrival, shouldPlayReturnTurn } = await import("../lib/world3d/realm-arrival.ts");
const play = (over) => shouldPlayArrival({ forced: false, returning: false, reducedMotion: false, seen: false, ...over });
assert.equal(play({}), true, "The flyover plays on a first visit");
assert.equal(play({ seen: true }), false, "It plays once per realm and level on a device");
assert.equal(play({ returning: true }), false, "Never on the way back from a lesson");
assert.equal(play({ reducedMotion: true }), false, "Never when the device asks for less motion");
assert.equal(play({ seen: true, returning: true, forced: true }), true, "?arrival=1 replays it");
const overview = arrivalOverview([0, 0, 0], [0, 0, -100], { minX: -50, maxX: 50, minZ: -150, maxZ: 50 });
assert.ok(overview.position[1] >= 30 && overview.position[2] > 0, "The high shot sits above and behind the spawn");
const shotAt = (t) => {
  const follow = { position: { x: 1, y: 2, z: 3 }, target: { x: 4, y: 5, z: 6 } };
  return { landed: arrivalShot(overview, t, follow), follow };
};
assert.equal(shotAt(0).follow.position.y, overview.position[1], "It starts on the high shot");
assert.equal(shotAt(ARRIVAL_HOLD_S).landed, false);
const landed = shotAt(ARRIVAL_HOLD_S + ARRIVAL_SWOOP_S);
assert.equal(landed.landed, true);
assert.deepEqual(landed.follow, { position: { x: 1, y: 2, z: 3 }, target: { x: 4, y: 5, z: 6 } }, "The swoop lands exactly on the normal camera, so the hand-off never jumps");
assert.equal(advanceArrival(0.5, 0.1, false), 0.6);
let rushClock = advanceArrival(0.5, 0, true);
assert.equal(rushClock, ARRIVAL_HOLD_S, "A tap jumps the drift and starts the swoop");
for (let frame = 0; frame < Math.ceil(ARRIVAL_RUSH_S * 60); frame += 1) rushClock = advanceArrival(rushClock, 1 / 60, true);
assert.ok(rushClock >= ARRIVAL_HOLD_S + ARRIVAL_SWOOP_S - 1e-9, "A skipped flyover lands within the quick swoop, never a straight cut");
// Back from a lesson: the camera opens on the gate the explorer came out of, then turns to the view behind them.
assert.equal(shouldPlayReturnTurn({ returning: true, reducedMotion: false }), true, "The turn plays on a return");
assert.equal(shouldPlayReturnTurn({ returning: false, reducedMotion: false }), false, "Never on a first arrival (that has its own flyover)");
assert.equal(shouldPlayReturnTurn({ returning: true, reducedMotion: true }), false, "Less motion: straight to the view behind the explorer");
const turnAt = (t, wall = false) => {
  let cleared = 0;
  // `wall`: something stands right behind the explorer on the side away from the gate (x < -1).
  const keepClear = (p) => { cleared += 1; if (wall && p.x < -1) { p.x *= 0.1; p.z *= 0.1; } };
  const follow = { position: { x: 0, y: 4, z: 10 }, target: { x: 0, y: 3, z: 0 }, focus: { x: 0, y: 2, z: 0 }, keepClear };
  return { landed: returnTurnShot([8, 0, 0], t, follow), follow, cleared };
};
const opening = turnAt(0);
assert.ok(Math.abs(opening.follow.position.x + 10) < 1e-9 && Math.abs(opening.follow.position.z) < 1e-9, "It opens on the far side of the explorer from the gate");
assert.ok(opening.follow.target.x > 0 && opening.follow.target.x < 8, "framing the explorer and the gate beyond");
assert.ok(opening.cleared >= 1 && turnAt(RETURN_TURN.hold + RETURN_TURN.move / 2).cleared >= 1, "Every frame of the turn is kept clear of walls and ground");
const blocked = turnAt(0, true).follow.position;
assert.ok(Math.hypot(blocked.x, blocked.z) >= 6 - 1e-9, "Blocked straight across from the gate, the opening moves round the turn until the whole explorer fits");
const turned = turnAt(RETURN_TURN.hold + RETURN_TURN.move);
assert.equal(turned.landed, true);
assert.deepEqual([turned.follow.position, turned.follow.target], [{ x: 0, y: 4, z: 10 }, { x: 0, y: 3, z: 0 }], "The turn lands exactly on the normal camera");
assert.ok(RETURN_TURN.move >= 1 && RETURN_TURN.move <= 1.2, "The turn itself is about a second");
let turnClock = advanceArrival(0.2, 0, true, RETURN_TURN);
assert.equal(turnClock, RETURN_TURN.hold, "A tap skips the opening hold");
for (let frame = 0; frame < Math.ceil(ARRIVAL_RUSH_S * 60); frame += 1) turnClock = advanceArrival(turnClock, 1 / 60, true, RETURN_TURN);
assert.ok(turnClock >= RETURN_TURN.hold + RETURN_TURN.move - 1e-9, "and the turn finishes quickly");
for (const world of ["measurelands-v2/MeasurelandsAdventureWorld", "nexus-v2/NumberNexusAdventureWorld", "starpath-v2/StarpathAdventureWorld", "statistica-v2/StatisticaAdventureWorld", "patternpeaks-v2/PatternPeaksAdventureWorld", "chancehollow-v2/ChanceHollowAdventureWorld"]) {
  const source = await readFile(new URL(`../components/world3d/${world}.tsx`, import.meta.url), "utf8");
  assert.match(source, /useRealmArrival\(\{[^}]*returnFrom: /, `${world} turns the camera from the gate on a return`);
}
assert.match(await readFile(new URL("../components/world3d/SharedWorldPlayer.tsx", import.meta.url), "utf8"), /useState<\[number, number, number\]>\(\(\) => \[0, initialYaw \+ Math\.PI, 0\]\)/, "The explorer first stands facing the start yaw, not always up the world");
assert.match(await readFile(new URL("../components/world3d/SharedWorldPlayer.tsx", import.meta.url), "utf8"), /intro\(\{ position: desiredCamera, target: aim, focus: head, keepClear:/, "The shared player keeps intro shots clear");

const hookSource = await readFile(new URL("../components/world3d/realm-v2/useRealmArrival.ts", import.meta.url), "utf8");
assert.doesNotMatch(hookSource, /saveRealm|markLesson|supabase/, "The flyover never writes learning state");

// Every walkable world shares one set of iPad controls: drag the left half to walk (far = run),
// drag the right half to look, double-tap to jump. No corner joysticks, Run or Jump buttons.
const touchWorlds = {
  "CentralWorld.tsx": true, "TowerRealmChamber.tsx": true, "ChronorokHub.tsx": true, "SharedRealmWorld3D.tsx": true, "MeasurelandsLevel3World.tsx": true,
  "nexus-v2/NumberNexusAdventureWorld.tsx": true, "measurelands-v2/MeasurelandsAdventureWorld.tsx": true, "patternpeaks-v2/PatternPeaksAdventureWorld.tsx": true,
  "chancehollow-v2/ChanceHollowAdventureWorld.tsx": true, "starpath-v2/StarpathAdventureWorld.tsx": true, "statistica-v2/StatisticaAdventureWorld.tsx": true,
  "NumberNexusLevel3World.tsx": false, "NumberAdventure3DWorld.tsx": false, "ShatteredRealmCavern.tsx": false, "RealmStronghold.tsx": false,
};
for (const [file, sharedPlayer] of Object.entries(touchWorlds)) {
  const source = await readFile(new URL(`../components/world3d/${file}`, import.meta.url), "utf8");
  assert.match(source, /<WorldTouchControls\b/, `${file} must use the shared touch controls`);
  assert.match(source, /<WorldKeyHints\b/, `${file} must show laptop players the keyboard hint`);
  assert.doesNotMatch(source, /WorldLookJoystick|<WorldJoystick\b/, `${file} must not bring back the corner joysticks`);
  if (sharedPlayer) assert.match(source, /touchLookRightHalf/, `${file} must turn the camera from a right-half drag`);
}
const keyHints = await readFile(new URL("../components/world3d/WorldKeyHints.tsx", import.meta.url), "utf8");
assert.match(keyHints, /\(hover: hover\) and \(pointer: fine\)/, "The keyboard hint is for laptops and desktops only, never touch screens");
assert.match(keyHints, /Tap twice to run/, "The keyboard hint must teach double-tap W to run");
const summitPlayer = await readFile(new URL("../components/world3d/NumberSummitPlayer.tsx", import.meta.url), "utf8");
assert.match(summitPlayer, /pointerType==='touch'\)\{const b=canvas\.getBoundingClientRect\(\);if\(e\.clientX<b\.left\+b\.width\/2\)return;/, "Caves and strongholds look from a right-half drag, leaving the left half to walk");

// The follow camera keeps clear of people and floating signs the same way in every world.
const { CAMERA_CLEARANCE, inCameraBand, pickNearestDrawn, signOpacityNearCamera } = await import("../lib/world3d/camera-clearance.ts");
assert.equal(inCameraBand(2 ** 2, CAMERA_CLEARANCE.person, 22), false, "A villager right beside the camera is hidden");
assert.equal(inCameraBand(10 ** 2, CAMERA_CLEARANCE.person, 22), true, "A villager a few steps off is drawn");
assert.equal(inCameraBand(30 ** 2, CAMERA_CLEARANCE.person, 22), false, "A villager past the draw distance is not drawn");
const drawn = pickNearestDrawn([1, 9, 4, Infinity, 16, 2.25], new Uint8Array(6), 2, 2, 5);
assert.deepEqual([...drawn], [0, 1, 0, 0, 1, 0], "The nearest few in range are drawn, skipping anyone on top of the camera and anyone out of range");
assert.equal(signOpacityNearCamera(3), 0, "A floating sign right beside the camera is hidden");
assert.equal(signOpacityNearCamera(CAMERA_CLEARANCE.sign + 2), 1, "A floating sign a few steps off shows fully");
assert.ok(signOpacityNearCamera(CAMERA_CLEARANCE.sign + 0.75) > 0 && signOpacityNearCamera(CAMERA_CLEARANCE.sign + 0.75) < 1, "A sign fades in rather than popping");
assert.equal(signOpacityNearCamera(1, 0), 1, "A sign with no clearance always shows");
const signSource = await readFile(new URL("../components/world3d/WorldSignHtml.tsx", import.meta.url), "utf8");
assert.match(signSource, /signOpacityNearCamera\(/, "Every floating sign hides close to the camera through the shared sign");
for (const file of ["statistica-v2/StatWorld.tsx", "patternpeaks-v2/PeaksLife.tsx", "starpath-v2/StarpathWorld.tsx", "chancehollow-v2/ChanceTown.tsx", "measurelands-v2/MeasureWorld.tsx", "nexus-v2/NexusGridCity.tsx"]) {
  const source = await readFile(new URL(`../components/world3d/${file}`, import.meta.url), "utf8");
  assert.match(source, /CAMERA_CLEARANCE\.person|personInView\(/, `${file} hides villagers right beside the camera with the shared clearance`);
  assert.match(source, /personInView\(camera\.position|blocksFollowView\(camera\.position/, `${file} moves villagers out of the explorer's way`);
}
for (const file of ["statistica-v2/StatWorld.tsx", "measurelands-v2/MeasureLandmarks.tsx"]) {
  const source = await readFile(new URL(`../components/world3d/${file}`, import.meta.url), "utf8");
  assert.doesNotMatch(source, /CITIZEN_CAMERA_CLEAR|LABEL_NEAR/, `${file} must not keep its own copy of the camera clearance`);
}

// Scenery too plentiful to tag (Statistica's trees) stops the camera as packed upright posts.
const THREE = await import("three");
const { packCameraPosts, firstPostHit, pullCameraIn } = await import("../lib/world3d/camera-obstacles.ts");
const posts = packCameraPosts([{ x: 0, z: -5, r: 1, bottom: 0, top: 6 }, { x: 40, z: 0, r: 1, bottom: 0, top: 6 }]);
const head = new THREE.Vector3(0, 2, 0), back = new THREE.Vector3(0, 0, -1);
assert.equal(firstPostHit(head, back, 13, posts), 4, "A tree behind the explorer is met at its near side");
assert.equal(firstPostHit(head, new THREE.Vector3(0, 0, 1), 13, posts), Infinity, "A tree in front of the explorer never pulls the camera in");
assert.equal(firstPostHit(new THREE.Vector3(0, 9, 0), back, 13, posts), Infinity, "A camera line passing over a tree's top is clear");
assert.equal(firstPostHit(new THREE.Vector3(0, 2, -5), back, 13, posts), Infinity, "Standing inside a tree's stand-in never slams the camera in");
const pulled = pullCameraIn(head, new THREE.Vector3(0, 2, -13), [], posts);
assert.ok(pulled.z > -4 && pulled.z < -1.5, "The camera stops in front of the tree, not inside it");
const statWorld = await readFile(new URL("../components/world3d/statistica-v2/StatisticaAdventureWorld.tsx", import.meta.url), "utf8");
assert.match(statWorld, /cameraPosts=\{plan\.cameraPosts\}/, "Statistica's follow camera stays out of its trees");

// Back from a lesson on a grid city's street, the explorer faces along the street (so the camera stays on it).
assert.equal(streetFacing(-32, -64, 12), 0, "A goal further up the street: face up it");
assert.equal(streetFacing(-32, -32, 12), 0, "A goal beside you: face up the street");
assert.equal(streetFacing(-64, -32, 12), Math.PI, "A goal back down the street: face down it");
assert.equal(streetFacing(-64, undefined, 12), 0, "No goal: face up the street");
assert.equal(yawFacing([0, 0, 0], [0, 0, -5]), 0, "Facing -z is yaw 0");
assert.ok(Math.abs(yawFacing([0, 0, 0], [5, 0, 0]) + Math.PI / 2) < 1e-12, "Facing +x is yaw -pi/2 (the player walks along -sin, -cos)");
assert.equal(returnLookAt(true, "gate", "out"), "gate", "While the district is the goal, look at its gate");
assert.equal(returnLookAt(false, "gate", "out"), "out", "Otherwise look back down the way out");

// Anyone standing between the follow camera and the explorer steps out of view, in every world.
const clearance = await import("../lib/world3d/camera-clearance.ts");
const cam = { x: 0, y: 4, z: 13 };
assert.equal(clearance.blocksFollowView(cam, { x: 0, y: 2, z: 6 }), false, "No explorer yet: nobody is in the way");
Object.assign(clearance.followFocus, { x: 0, y: 2.5, z: 0 });
assert.equal(clearance.blocksFollowView(cam, { x: 0.3, y: 2.3, z: 6 }), true, "A person on the camera's line to the explorer is in the way");
assert.equal(clearance.blocksFollowView(cam, { x: 3, y: 2.3, z: 6 }), false, "A person off to the side is not");
assert.equal(clearance.blocksFollowView(cam, { x: 0, y: 2.3, z: -4 }), false, "A person beyond the explorer is not");
assert.equal(clearance.personInView(cam, { x: 0.3, y: 2.3, z: 6 }, 30), false);
assert.equal(clearance.personInView(cam, { x: 3, y: 2.3, z: 6 }, 30), true);
assert.equal(clearance.personInView(cam, { x: 0, y: 4, z: 12 }, 30), false, "Right up against the camera stays hidden");
Object.assign(clearance.followFocus, { x: NaN, y: NaN, z: NaN });
assert.match(await readFile(new URL("../components/world3d/SharedWorldPlayer.tsx", import.meta.url), "utf8"), /followFocus\.x = head\.x/, "The shared player publishes where the camera looks");

const [nexusWorld, peaksWorld] = await Promise.all(["nexus-v2/NumberNexusAdventureWorld", "patternpeaks-v2/PatternPeaksAdventureWorld"].map((name) => readFile(new URL(`../components/world3d/${name}.tsx`, import.meta.url), "utf8")));
assert.match(nexusWorld, /yaw: streetFacing\(position\[2\], wayTarget\(goal\)\?\.at\[2\], P \/ 2\)/, "Number Nexus returns face along the street");
for (const [world, rule] of [["patternpeaks-v2/PatternPeaksAdventureWorld", "Pattern Peaks"], ["statistica-v2/StatisticaAdventureWorld", "Statistica"], ["starpath-v2/StarpathAdventureWorld", "Starpath"]]) {
  const source = await readFile(new URL(`../components/world3d/${world}.tsx`, import.meta.url), "utf8");
  assert.match(source, /returnDistance\((facingArch|isGoal|facingGate), RETURN_STEP_NEAR,/, `${rule} returns stand clear of the gate when facing away from it`);
  assert.match(source, /returnLookAt\((facingArch|isGoal|facingGate), /, `${rule} returns face the gate or down the way out`);
}
const { RETURN_CLEAR_OF_GATE, returnDistance } = await import("../lib/world3d/realm-world-link.ts");
assert.equal(returnDistance(true, 5, () => true), 5, "Facing the gate: stand near it");
assert.equal(returnDistance(false, 5, () => true), RETURN_CLEAR_OF_GATE, "Facing away: far enough out that the camera behind clears the gate");
assert.ok(RETURN_CLEAR_OF_GATE >= 13, "at least the follow camera's distance");
assert.equal(returnDistance(false, 5, (m) => m === 5), 5, "No ground out there: near after all");
assert.equal(returnDistance(false, 5, () => false), undefined);

// Pure builders are remembered per key (first argument) for the life of the page.
const { rememberBuilds } = await import("../components/world3d/three-build-utils.ts");
let builds = 0;
const remembered = rememberBuilds((key, extra) => { builds += 1; return { key, extra }; });
const firstBuild = remembered("a", 1);
assert.equal(remembered("a", 2), firstBuild, "A remembered build is reused for the same key");
remembered("b", 1);
assert.equal(builds, 2, "Each key is built once");

// Every realm world warms its shaders behind the loading veil, which waits for that and for smooth frames.
const [veil, rendering] = await Promise.all(["WorldLoadingVeil", "WorldRendering"].map((name) => readFile(new URL(`../components/world3d/${name}.tsx`, import.meta.url), "utf8")));
assert.match(rendering, /<WorldAdaptiveResolution \/>\s*<WorldShaderWarmup offscreen \/>/, "WorldPostEffects warms the world's shaders for its offscreen buffer");
assert.match(rendering, /const release = holdWorldVeil\(\);[^]*?compileAsync\(scene, camera\)[^]*?finally\(release\)/, "The shader warm-up holds the veil until compiled");
assert.match(veil, /const loaded = !active && progress >= 100 && !held;/, "The veil waits for assets and every hold");
assert.match(veil, /afterSmoothFrames\(SETTLED_FRAMES, \(\) => setDone\(true\)\)/, "The veil lifts only after smooth frames");
assert.match(veil, /\.worldLoadingBar::after\{[^}]*animation:worldLoadingSweep[^}]*\}/, "The loading bar sweeps, so it never looks stuck");
assert.match(veil, /@keyframes worldLoadingSweep\{to\{transform:translateX\([^)]*\)\}\}/, "The sweep animates transform only (the compositor keeps it moving while the page is busy)");
assert.match(veil, /prefers-reduced-motion: reduce\)\{[^@]*\.worldLoadingBar::after\{animation:none/, "The sweep stops for reduced motion");
assert.match(veil, /const cap = window\.setTimeout\(\(\) => setDone\(true\), Math\.max\(0, MAX_MS - elapsed\)\);/, "The veil can never trap a student past MAX_MS");

console.log("Realm world link audit passed.");
