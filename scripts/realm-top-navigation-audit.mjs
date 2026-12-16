import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const demoBanner = read("components/demo/DemoPreviewBanner.tsx");
const demoControls = read("components/demo/DemoModeNavigationControls.tsx");

assert.match(demoBanner, /usesRealmNavigation/);
assert.match(demoControls, /Preview Mode/);
assert.match(demoControls, /Exit Preview/);

console.log("Realm preview navigation audit passed: realm pages use the shared Preview Mode controls.");
