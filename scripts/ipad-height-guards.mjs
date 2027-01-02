// Lesson and quiz screens on an iPad (1180 x 820): shared layout rules that keep Check, Next and whole pictures on
// screen, measured on screen in the January 2027 quality pass. Each rule names the screen that ran past the bottom without it.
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

// Level 5 Number Week 6 guide: 11 groups of 8 drew four rows of 130 px rings. More than six groups draw smaller.
const guide = read("components/lesson/GuideScene.tsx");
check(/const many = p\.groups > 6;\s+const ring = many \? \(p\.each > 6 \? 96 : 76\)/.test(guide), "Guide pictures of more than six groups must draw smaller rings");

// Session quizzes (LATER-095): a "Prompt" label over every question cost a line and told a child nothing.
const session = read("app/session/page.tsx");
check(!/>\s*Prompt\s*<\/div>/.test(session), "Session quiz questions must not carry a \"Prompt\" label");

// Level 3 Starpath Week 7 quiz map (LATER-079): place names were 7-9 px and a placed landmark made its row taller.
const mapCard = read("components/starpath/StarpathMapCreateCard.tsx");
check(/gridTemplateRows: `repeat\(\$\{task\.rows\}, minmax\(0, 1fr\)\)`/.test(mapCard) && /text-\[11px\] font-black leading-\[1\.05\] text-cyan-100 sm:text-xs/.test(mapCard) && !/text-\[7px\]/.test(mapCard),
  "Map landmarks must keep equal rows and readable (11-12 px) names");

// Level 3 Chance Hollow Week 1 Lesson 1: four chance-word answers stacked under the chance line put "Certain" at 804-852.
const runner = read("components/PracticeRunner.tsx");
check(/const CHANCE_WORD_ROW: Record<number, string> = \{ 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4", 5: "sm:grid-cols-5" \};/.test(runner)
  && /className=\{`grid gap-3 \$\{chanceWordRowClass \?\? /.test(runner),
  "Short chance-word answers under a chance line must sit in one row");

for (const [ok, message] of checks) assert.ok(ok, message);
console.log(`PASS iPad height guards: ${checks.length} shared layout rules keep Check, Next and whole pictures on an 820-pixel screen.`);
