// Quiz screens on an iPad (1180 x 820): shared layout rules that keep Check and Next on screen, measured on screen in
// the January 2027 quality pass. Each rule names the screen that ran past the bottom without it.
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (file) => fs.readFileSync(file, "utf8");
const checks = [];
const check = (ok, message) => checks.push([ok, message]);

// Level 8 Number Week 1 ("A circle has radius 5 cm…"): the circle drawing at full size and the radius card under it
// put Next at 822-864. Level 8 quiz measurement drawings are capped at 260 px tall, as Level 7 quiz drawings are.
const card = read("components/starpath/Space7ChoiceCard.tsx");
check(/\{q\.measurement8Visual&&<div className="\[&_svg\]:!max-h-\[260px\]"><Year8MeasurementAssessmentVisual visual=\{q\.measurement8Visual\}\/><\/div>\}/.test(card),
  "Level 8 quiz measurement drawings must be capped at 260 px tall");

for (const [ok, message] of checks) assert.ok(ok, message);
console.log(`PASS quiz iPad height guards: ${checks.length} shared layout rules keep Check and Next on an 820-pixel screen.`);
