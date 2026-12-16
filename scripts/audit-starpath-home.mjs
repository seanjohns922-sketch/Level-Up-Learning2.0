#!/usr/bin/env node

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const visuals = fs.readFileSync(path.join(root, "lib/starpath-visuals.ts"), "utf8");

for (const suffix of ["ground", "y1", "y2", "y3", "y4", "y5", "y6"]) {
  const asset = `public/images/starpath-home-bg-${suffix}.png`;
  assert.ok(fs.existsSync(path.join(root, asset)), `Missing ${asset}`);
  assert.match(visuals, new RegExp(`/images/starpath-home-bg-${suffix}\\.png`));
}

console.log("Starpath home audit passed: all seven level backgrounds exist and are mapped.");
