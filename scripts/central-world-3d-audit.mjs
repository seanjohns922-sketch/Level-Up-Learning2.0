import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const check = (condition, message) => { if (!condition) throw new Error(message); };

const page = read("app/world/page.tsx");
const entry = read("components/world3d/CentralWorld3DEntry.tsx");
const world = read("components/world3d/CentralWorld.tsx");
const environment = read("components/world3d/CentralWorldEnvironment.tsx");
const config = read("lib/world3d/central-world-config.ts");
const sharedPlayer = read("components/world3d/SharedWorldPlayer.tsx");
const touchControls = read("components/world3d/WorldTouchControls.tsx");
const numberNexus = read("components/world3d/NumberNexusLevel3World.tsx");
const hud = read("components/world3d/WorldHUD.tsx");
const navigation = read("lib/world3d/world-navigation-context.ts");
// /home-base (the 2D classic home) was retired in 860bcffa; My Home is the walk-in treehouse at /world/treehouse.
const nextConfig = read("next.config.ts");
const treehouseNavigation = read("lib/world3d/treehouse-navigation.ts");
const treehouseInterior = read("components/world3d/treehouse/TreehouseInterior.tsx");
const marketplace = read("app/marketplace/page.tsx");
const catalogue = read("lib/world3d/central-world-customisation-catalog.ts");
const layout = read("lib/world3d/central-world-layout.ts");
const editorCatalogue = read("lib/world3d/central-world-editor-catalog.ts");
const migration = read("supabase/migrations/20260826152000_central_world_customisation_catalogue.sql");
const launchMigration = read("supabase/migrations/20260826173500_central_world_launch_rewards_catalogue.sql");

check(page.includes("CentralWorld3DEntry"), "/world must use the gated central-world entry");
check(entry.includes("resolveRealm3DAccess"), "Central World must reuse the existing 3D rollout resolver");
check(entry.includes('ssr: false'), "Central World 3D bundle must be dynamically client-loaded");
check(world.includes('<WorldHUD context="central"'), "Central World must use the shared minimal HUD");
check(hud.includes("resolveWorldJourney"), "Quick Start and Current Journey must use the shared canonical journey resolver");
check(world.includes("rememberCentralWorldHomeEntry"), "Physical My Home entry must preserve transient return context");
check(world.includes('"/world/tower?teacher_preview=1"'), "3D Tower destination is missing");
check(world.includes('window.location.assign(treehouseHref("main", preview))') && world.includes("window.location.assign(preview ?"), "Hub boundary navigation must use reliable full-page transitions");
check(environment.includes("onEnterTower") && environment.includes("onEnterHome") && environment.includes("onClick"), "Tower and My Home models must be directly clickable");
check(world.includes("KeyboardWorldAction"), "Keyboard Tower interaction is missing");
check(world.includes("<WorldDrivingJoystick"), "Driving in the hub must use the 360-degree touch joystick");
check(world.includes("WorldTouchControls") && world.includes("touchLookRightHalf"), "Central hub must give touch players a floating move stick and a drag-to-look right half");
check(sharedPlayer.includes("analogX") && sharedPlayer.includes("analogY") && sharedPlayer.includes("magnitude"), "Analog camera-relative movement is missing");
check(sharedPlayer.includes("setPointerCapture") && sharedPlayer.includes('touchAction: "none"'), "Joystick pointer capture or iPad touch protection is missing");
check(
  !sharedPlayer.includes('addEventListener("dblclick"') && !/sprint: !/.test(sharedPlayer),
  "Nothing may toggle running on its own: a mouse double-click (e.g. picking a window to screen-record) must not switch on running",
);
// The RUN button was retired with the corner joysticks in 7ce8b3d8: on touch screens, pushing the move stick far runs.
check(
  /const RUN_AT = 0\.\d+;/.test(touchControls) && touchControls.includes("sprint: reach >= RUN_AT") && !sharedPlayer.includes("data-world-sprint"),
  "Touch running must come from pushing the move stick far, with no separate Run button",
);
check(
  sharedPlayer.includes("onChangeRef.current = onChange")
    && /document\.addEventListener\("visibilitychange", stop\);[\s\S]*?\}, \[\]\);/.test(sharedPlayer),
  "Joystick input must not reset when its parent callback changes during an iPad drag",
);
check(world.includes("__LEVEL_UP_CENTRAL_WORLD_3D_METRICS__"), "Central-world metrics hook is missing");
check(config.includes('towerMainEntrance: "tower-main-entrance"'), "Semantic Tower entrance anchor is missing");
check(config.includes('towerExitSpawn: "tower-exit-spawn"'), "Semantic Tower exit anchor is missing");
check(config.includes('myHomeEntrance: "my-home-entry"'), "Semantic My Home entrance anchor is missing");
check(config.includes('myHomeExitSpawn: "my-home-exit-spawn"'), "Semantic My Home return anchor is missing");
check(config.includes('futureLeaderboardMonument: "future-leaderboard-monument"'), "Future leaderboard reservation is missing");
check(config.includes('futureCollectionArea: "future-collection-area"'), "Future collection reservation is missing");
check(Number(config.match(/playableBounds: \{[^}]*maxZ: (\d+)/)?.[1]) >= 54, "Central world rear meadow must provide substantial playable depth");
check(environment.includes("PlaceholderKnowledgeTower"), "Placeholder Tower is missing");
check(environment.includes("PlaceholderMyHome"), "Physical My Home placeholder is missing");
check(!environment.includes("CustomisationPaths") && !environment.includes("LockedCustomisationPlot") && !environment.includes("EquippedCustomisationPlot"), "Legacy fixed-slot pads or branch paths must not render in the free-placement hub");
check(environment.includes("CentralValleyPanorama") && environment.includes("CentralMeadowRim") && environment.includes("MeadowGround") && environment.includes("GrassTufts"), "Central valley panorama and ground layers are incomplete");
check(sharedPlayer.includes("SharedThirdPersonPlayer") && numberNexus.includes("TrialStudentAvatar") && numberNexus.includes("WorldTouchControls"), "Central World and Number Nexus must share player infrastructure");
check(!world.includes("NumberNexus") && !environment.includes("number-nexus"), "Central World must not import Number Nexus art");
check(navigation.includes('destination: "my-home"') && navigation.includes('spawn=my-home-exit-spawn'), "My Home navigation context is incomplete");
check(
  treehouseInterior.includes("href={treehouseExitHref(preview)}")
    && /export function treehouseExitHref[\s\S]*?params\.set\("spawn", CENTRAL_WORLD_ANCHORS\.myHomeExitSpawn\);[\s\S]*?return `\/world\?/.test(treehouseNavigation),
  "My Home (the treehouse) must offer a semantic return to the hub's My Home exit spawn",
);
check(/"\/home-base": "\/world\/treehouse"/.test(nextConfig), "Old /home-base links must redirect to the walk-in treehouse");
check(!world.includes('>MY HOME<') && !world.includes('>TOWER<') && !world.includes("CLASS BEST"), "Obsolete 3D navigation widgets remain in Central World");
check(!world.includes("CENTRAL_WORLD_CUSTOMISATION_PLOTS") && !world.includes("OPEN MARKETPLACE"), "Legacy fixed-slot interactions must not remain in the free-placement hub");
// Since the one-builder change (04140913) a Marketplace item opens the walk-and-place builder holding that item.
check(
  world.includes('searchParams.get("build")')
    // Ownership is checked by marketplaceDestination (null unless owned); a placeable item opens walk-build holding it.
    && /marketplaceDestination\(requestedItem, ownedKeys\)[\s\S]*?requestedUse\?\.kind === "place"\) \{[\s\S]*?setSelectedInventoryItemKey\(requestedBuildItemKey\);[\s\S]*?setWalkBuild\(true\);/.test(world)
    && read("lib/world3d/marketplace-destination.ts").includes("if (!owned.has(key)) return null;"),
  "Marketplace rewards must open the hub placement flow",
);
check(world.includes("<WalkBuildBar") && world.includes("planning={editorOpen}") && world.includes("walkFromPlanner") && world.includes("planFromWalk") && world.includes("RotateCw"), "Building must use one bar on foot and from above, with turning and a switch between the two views");
check(world.includes("nearestFit") && world.includes("placeOrSlide") && world.includes("walkFitReach"), "Held items must sit on the nearest spot that fits, and Place must slide to a close spot that fits");
check(marketplace.includes("Place in world") && marketplace.includes('query.set("build", selected.item_key);') && marketplace.includes("router.push(`/world?${query}`);"), "Owned world rewards must launch Build Mode");
check(environment.includes("SizedWorldModel") && environment.includes("getItemPresentation"), "Purchased items must render at a true per-item footprint scale (the AFL oval towers over a cubby)");
check(environment.includes("BuildModeGrid") && environment.includes("PlacedWorldObject"), "Grid placement preview or placed world objects are missing");
check(world.includes("BuildModeCamera") && world.includes("BuildModeSurface") && world.includes("onCell: selectBuildCell"), "Focused build camera or tap-to-place surface is missing");
check(world.includes("useBuildGestures(canvasWrapRef") && world.includes("onTap: tapBuildCell") && world.includes("cancelStroke") && world.includes('twoFingerSlide: paintMode ? "pan" : "tilt"'), "Edit World must support drag, tap, pinch, twist, tilt and scroll gestures");
check(world.includes("BUILD_VIEWS") && world.includes("onPlace={walkMain}") && world.includes("PLACEMENT_PROBLEM_TEXT"), "Placing must offer set views, a Place button and a reason when an item does not fit");
check(world.includes("ARROW_CONTROLS_KEY") && world.includes("Arrow controls"), "Arrow buttons must stay available as an option");
check(world.includes("Owned world inventory") && world.includes("ownedWorldItems") && world.includes("chooseInventoryItem"), "Owned marketplace inventory is missing from Edit World");
check(world.includes("paintMode") && world.includes("applyGroundAt"), "Path and ground drag painting is missing");
check(layout.includes("itemId: string") && layout.includes("gridX: number") && layout.includes("gridZ: number") && layout.includes("rotation: 0 | 90 | 180 | 270"), "Saved world placement model is incomplete");
check(layout.includes("isCentralWorldProtectedCell") && layout.includes("validateCentralWorldPlacement"), "Tower, home and path protection rules are missing");
check(world.includes('label: "BUILD"') && !world.includes('key: "plan", label: "Plan"') && world.includes('aria-label="Choose something to build"'), "Central hub building must start from BUILD alone (no separate Plan entry) and offer the picker");
check(world.includes('"path"') && world.includes('"road"') && world.includes('"stone"') && world.includes('"erase"'), "Ground painting tools are incomplete");
check(layout.includes("CentralWorldGroundTile") && layout.includes("writeCentralWorldGroundTiles"), "Ground customisation persistence is missing");
check(environment.includes("GroundTile") && environment.includes("StarterScenery"), "Ground tiles or starter scenery do not render in the 3D hub");
for (const item of ["tree", "pine_tree", "flower_bed", "lamp_post"]) check(editorCatalogue.includes(`"${item}"`), `Starter scenery missing: ${item}`);
// The marketplace groups every world reward under one World department.
check(
  marketplace.includes("mergeCentralWorldCatalogue") && marketplace.includes("Buildings, trains & wildlife"),
  "Marketplace is not wired to the central-world rewards",
);
check(catalogue.includes("slot: `world_plot_${entry.plot}`"), "Central-world catalogue item slots are missing");
check((catalogue.match(/assetKey: "/g) ?? []).length === 21, "Central-world catalogue must define the 21 launch reward items");
for (const category of ["buildings", "animals", "pools_play", "special"]) {
  check(catalogue.includes(`area: "${category}"`), `Launch category missing: ${category}`);
}
check(catalogue.includes("gridSize") && launchMigration.includes('"gridSize"'), "Launch rewards must carry future grid placement size metadata");
check(migration.includes("world_plot_1") && migration.includes("world_plot_8"), "Central-world catalogue migration does not allow world plot equip slots");
check((launchMigration.match(/central_world_plot_/g) ?? []).length >= 21, "Launch catalogue migration must seed the V1 reward items");
check(launchMigration.includes("active = false") && launchMigration.includes("item_key like 'central_world_plot_%'"), "Launch catalogue migration must retire the old tiny plot items");

console.log("Central World 3D checkpoint audit passed.");
