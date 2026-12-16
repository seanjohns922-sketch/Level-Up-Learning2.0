#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(repoRoot, file), "utf8");

const availability = read("lib/realm-entry.ts");
const routes = read("lib/starpath-routes.ts");
const starpathPage = read("app/starpath/page.tsx");
const lessonPage = read("app/starpath/lesson/[level]/[week]/[lesson]/page.tsx");
const levelsPage = read("app/levels/page.tsx");

const results = [];
const check = (label, ok) => results.push({ label, ok });

check(
  "Starpath is live with explicit space progress and destination scopes",
  /"starpath-realm":\s*\{[\s\S]*?enabled:\s*true[\s\S]*?progressRealmId:\s*STARPATH_REALM_ID[\s\S]*?destinationRealmId:\s*STARPATH_REALM_ID[\s\S]*?route:\s*STARPATH_WORLD_ROUTE/.test(availability),
);
check(
  "Number Nexus and Measurelands availability is unchanged",
  /"number-nexus":\s*\{[\s\S]*?enabled:\s*true[\s\S]*?progressRealmId:\s*"number"[\s\S]*?route:\s*"\/number-nexus"/.test(availability) &&
    /measurelands:\s*\{[\s\S]*?enabled:\s*true[\s\S]*?progressRealmId:\s*"measurement"[\s\S]*?route:\s*"\/measurelands"/.test(availability),
);
check(
  "The Starpath contract uses realm_id=space and a dedicated route",
  routes.includes('export const STARPATH_REALM_ID = "space"') &&
    routes.includes('export const STARPATH_WORLD_ROUTE = "/starpath"'),
);
check(
  "The Starpath world validates realm and selected-level context",
  starpathPage.includes("realmId !== STARPATH_REALM_ID") &&
    starpathPage.includes("tryNormalizeStarpathLevel"),
);
check(
  "The Starpath world is a live route and still validates realm and level",
  !starpathPage.includes("getServerStarpathAccess") &&
    starpathPage.includes("realmId !== STARPATH_REALM_ID") &&
    starpathPage.includes("tryNormalizeStarpathLevel"),
);
check(
  "Starpath lessons are live and fail closed on realm identity",
  !lessonPage.includes("getServerStarpathAccess") &&
    lessonPage.includes("realmId !== STARPATH_REALM_ID") &&
    lessonPage.includes("notFound()"),
);
check(
  "The retired Levels redirect preserves legacy and canonical Starpath levels",
  levelsPage.includes("LEVEL_CATALOG.some") &&
    levelsPage.includes("tryNormalizeStarpathLevel(requestedLevel)") &&
    levelsPage.includes("`/realms?level=${encodeURIComponent(selectedLevel)}`"),
);

const failures = results.filter((result) => !result.ok);
console.log("\nStarpath Activation Audit\n" + "=".repeat(64));
for (const result of results) console.log(`${result.ok ? "PASS" : "FAIL"}  ${result.label}`);
console.log("=".repeat(64));
console.log(`${results.length - failures.length}/${results.length} checks passed.`);

if (failures.length > 0) process.exit(1);
