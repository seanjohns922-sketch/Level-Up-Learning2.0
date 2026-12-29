// X3 (approved 29 Dec 2026): on short screens (school iPads in landscape, 1180 × 820 and
// 1024 × 768) the lesson home's Begin bar is pinned to the bottom, so the start button is never
// below the fold. Tall screens keep the bar where it was.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const home = read("components/lesson/RealmLessonHome.tsx");
const bar = /const SHORT_SCREEN_START_BAR = "([^"]+)";/.exec(home);
assert.ok(bar, "The lesson home has no short-screen Begin bar.");
const classes = bar[1].split(/\s+/);
const SHORT = "[@media(max-height:860px)]:";
assert.ok(classes.every((name) => name.startsWith(SHORT)), "A Begin bar style applies on tall screens too.");
for (const needed of ["sticky", "bottom-2", "z-20", "flex-row"]) assert.ok(classes.includes(`${SHORT}${needed}`), `The short-screen Begin bar is missing ${needed}.`);
assert.match(home, /<section data-lesson-start-bar className=\{`[^`]*\$\{SHORT_SCREEN_START_BAR\}`\}/, "The Begin bar does not use the short-screen style.");
assert.doesNotMatch(home.replace(bar[0], ""), /(^|[\s"`])sticky\b/, "Something else on the lesson home is sticky on every screen.");
// Every realm's lesson home is this component, so the bar is pinned in every realm and level.
for (const shell of ["app/lesson/page.tsx", "components/statistica/StatisticaLessonShell.tsx", "components/chance-hollow/ChanceHollowLessonShell.tsx", "components/pattern-peaks/PatternPeaksLessonShell.tsx", "components/starpath/StarpathMissionHome.tsx"]) {
  assert.match(read(shell), /RealmLessonHome/, `${shell} no longer uses the shared lesson home.`);
}
console.log("Lesson start bar passed: on screens 860 px tall or less the Begin bar is pinned to the bottom in every realm; taller screens are unchanged.");
