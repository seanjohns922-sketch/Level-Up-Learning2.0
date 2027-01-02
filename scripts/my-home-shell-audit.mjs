#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(repoRoot, file), "utf8");

// The classic 2D My Home (app/home-base) was retired on 23 Nov 2026: /home-base now redirects to the 3D
// treehouse, and Continue Learning lives in the world HUD. These checks follow today's equivalents.
const home = read("components/world3d/treehouse/TreehouseInterior.tsx");
const hud = read("components/world3d/WorldHUD.tsx");
const journey = read("lib/world3d/world-journey.ts");
const marketplace = read("app/marketplace/page.tsx");
const nextConfig = read("next.config.ts");
const header = read("components/economy/EconomyHeader.tsx");
const continueLearning = read("lib/continue-learning.ts");
const tracker = read("components/student/ActiveLearningTracker.tsx");
const lastRealm = read("lib/last-realm.ts");
const avatar = read("components/avatar/StudentAvatar.tsx");
const avatarAppearance = read("lib/avatar-appearance.ts");
const rankConfig = read("data/explorer-ranks.ts");
const economy = read("lib/economy.ts");
const identity = read("lib/studentIdentity.ts");

const results = [];
const check = (label, ok) => results.push({ label, ok });

check(
  "My Home is the treehouse: main room, Gem Cave and Hall of Legends, and the old address lands there",
  ['name: "Main room"', 'name: "Gem Cave"', 'name: "Hall of Legends"', '"Open Gem Vault"'].every((label) => home.includes(label)) &&
    nextConfig.includes('"/home-base": "/world/treehouse"'),
);
check(
  "Continue Learning uses the shared destination resolver",
  journey.includes("const route = await resolveContinueLearningRoute();") && hud.includes("resolveWorldJourney"),
);
check(
  "Continue Learning validates saved lesson and pre-test resume state",
  continueLearning.includes("lessonResumeHasProgress(loadLessonResume") &&
    continueLearning.includes("pretestResumeHasProgress(loadPretestResume") &&
    continueLearning.includes("resolveRealmEntryRoute"),
);
check(
  "Learning routes update the student-scoped active destination",
  tracker.includes("rememberActiveLearningDestination(context)") &&
    continueLearning.includes("`lul:${studentId}:${ACTIVE_LEARNING_KEY_VERSION}`"),
);
check(
  "Last realm and avatar browser state are student-scoped",
  lastRealm.includes("`lul:${studentId}:${LAST_REALM_KEY_VERSION}`") &&
    !lastRealm.includes('"lul:last_realm"') &&
    avatarAppearance.includes("`lul:${scope}:avatar_appearance_v2`") &&
    avatarAppearance.includes("DEMO_PREVIEW_SCOPE") &&
    !avatar.includes("localStorage"),
);
check(
  "Logout clears My Home browser caches before identity",
    identity.includes("active_learning_v1") &&
    identity.includes("last_realm_v1") &&
    identity.includes("avatar_outfit_v1") &&
    identity.includes("avatar_appearance_v2"),
);
check(
  "Explorer Rank thresholds are centralized and use lifetime XP",
  rankConfig.includes("minimumLevel: 80") &&
    rankConfig.includes("minimumLevel: 50") &&
    rankConfig.includes("minimumLevel: 25") &&
    rankConfig.includes("minimumLevel: 10") &&
    economy.includes("getExplorerRankTitle(level)") &&
    marketplace.includes("rankLevel={getExplorerRank(state?.wallet.xp_earned ?? 0).level}"),
);
check(
  "My Home ignores economy and gem responses that arrive after it closes",
  home.includes("load.then((next) => { if (!cancelled) setEconomy(next); })") &&
    home.includes("vault.then((v) => { if (!cancelled && v) setGemsOwned(v.owned.length); })") &&
    home.includes("return () => { cancelled = true; };"),
);
check(
  "Global rewards header includes My Home, XP, rank, and student profile",
  header.includes('label: preview ? "My World" : "My Home"') && header.includes('"/world/treehouse"') &&
    header.includes("Rank {rankLevel}") &&
    header.includes("toLocaleString()} XP") &&
    header.includes('aria-label="Open student profile"'),
);
check(
  "Avatar motion respects reduced-motion preferences",
  // The avatar is a still 3D portrait now (its float keyframes went with the SVG avatar on a72b42025); its only
  // motion is the celebrate pop, which is skipped under reduced motion.
  /if \(window\.matchMedia\?\.\("\(prefers-reduced-motion: reduce\)"\)\.matches\) return;\s*wrapRef\.current\.animate\(/.test(avatar) &&
    !avatar.includes("@keyframes"),
);

const failures = results.filter((result) => !result.ok);
console.log("\nMy Home Shell Audit\n" + "=".repeat(64));
for (const result of results) console.log(`${result.ok ? "PASS" : "FAIL"}  ${result.label}`);
console.log("=".repeat(64));
console.log(`${results.length - failures.length}/${results.length} checks passed.`);

if (failures.length > 0) process.exit(1);
