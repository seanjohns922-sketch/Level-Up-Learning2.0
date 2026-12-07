import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The shared finish-screen kit (components/finish) and the RELIQ card's Continue link. These checks pin
// the button contrast in every realm, the old-iPad step-down, and where Continue sends a child.
globalThis.window = { sessionStorage: new Map(), localStorage: new Map() };
const { contrast, finishButton, finishThemeVars, hexToRgb, rgbTriple } = await import("../components/finish/finishTheme.ts");
const { chooseFinishFx } = await import("../components/finish/finishFx.ts");
const { realmWeekGateHref } = await import("../lib/world3d/return-context.ts");
const { ARRIVE_WEEK_PARAM, arrivalDistrictId } = await import("../lib/world3d/realm-world-link.ts");
const { getRealmTheme } = await import("../lib/useRealmTheme.ts");

// Colours.
assert.deepEqual(hexToRgb("#4fd1c5"), [79, 209, 197]);
assert.deepEqual(hexToRgb("fff"), [255, 255, 255]);
assert.deepEqual(hexToRgb("not a colour"), [139, 92, 246], "An unreadable colour falls back to violet, never blank");
assert.equal(rgbTriple([1.4, 2.6, 3]), "1 3 3");
assert.equal(Math.round(contrast([0, 0, 0], [255, 255, 255])), 21);

// Every realm's button text reaches WCAG AA (4.5:1) against the face it sits on.
const REALM_COLOURS = {
  number: getRealmTheme("number").ctaHoverFrom,
  measurement: getRealmTheme("measurement").accentText,
  space: getRealmTheme("space").ctaHoverFrom,
  pattern: getRealmTheme("pattern").ctaHoverFrom,
  statistics: getRealmTheme("statistics").ctaHoverFrom,
  chance: getRealmTheme("chance").ctaHoverFrom,
  chronorok: "#f5b432",
  reliq: "#C94DF2", // the kids' violet, for whole-program moments
};
for (const [realm, colour] of Object.entries(REALM_COLOURS)) {
  const { ink, face } = finishButton(hexToRgb(colour));
  assert.ok(contrast(ink, face) >= 4.5, `${realm} button text is ${contrast(ink, face).toFixed(2)}:1`);
  const vars = finishThemeVars(colour);
  assert.equal(vars["--realm-rgb"], rgbTriple(hexToRgb(colour)), `${realm} glow uses its own colour`);
  for (const key of ["--bg-top", "--btn-mid", "--btn-ink", "--ink", "--kicker-to"]) assert.ok(vars[key], `${realm} sets ${key}`);
}
assert.equal(finishButton(hexToRgb(REALM_COLOURS.space)).darkInk, false, "Starpath's violet takes white ink");
assert.equal(finishButton(hexToRgb(REALM_COLOURS.number)).darkInk, true, "Number Nexus teal takes dark ink");

// Old-iPad step-down: only weak or reduced-motion devices are stepped down; unknowns stay full.
assert.equal(chooseFinishFx({}), "full", "Unknown hardware keeps the full look");
assert.equal(chooseFinishFx({ cores: 8, memoryGb: 8 }), "full");
assert.equal(chooseFinishFx({ cores: 6 }), "full");
assert.equal(chooseFinishFx({ cores: 4 }), "lite", "A 2018–20 school iPad (A10–A12) gets lite");
assert.equal(chooseFinishFx({ cores: 2 }), "lite");
assert.equal(chooseFinishFx({ cores: 8, memoryGb: 2 }), "lite");
assert.equal(chooseFinishFx({ cores: 8, reducedMotion: true }), "off", "Reduced motion fades only");
assert.equal(chooseFinishFx({ cores: 2, forced: "full" }), "full", "?fx= forces a tier for review");
assert.equal(chooseFinishFx({ cores: 8, forced: "lite" }), "lite");
assert.equal(chooseFinishFx({ cores: 8, forced: "fancy" }), "full", "An unknown ?fx= is ignored");

// The RELIQ card's Continue (and "Start Required Pathway — Week N") lands at that week's gate.
assert.equal(ARRIVE_WEEK_PARAM, "arrive_week");
assert.equal(realmWeekGateHref("number", "Year 3", 4), "/world/number-nexus?level=Year+3&arrive_week=4", "Number Nexus goes into its realm, not the hub");
assert.equal(realmWeekGateHref("space", "Year 4", 1), "/world/starpath?level=Year+4&arrive_week=1", "Starpath keeps the child's level, not Ground");
assert.equal(realmWeekGateHref("measurement", "Prep", 2), "/world/measurelands?level=Prep&arrive_week=2");
assert.equal(realmWeekGateHref("chance", "Year 5", 3, true), "/world/chance-hollow?level=Year+5&teacher_preview=1&arrive_week=3");
assert.equal(realmWeekGateHref("pattern", "Year 7", 2), "/world/expedition?realm=pattern", "Levels 7–8 keep their own entry");

const state = { weekNodes: [{ week: 1, districtId: "a" }, { week: 2, districtId: "a" }, { week: 3, districtId: "b" }] };
assert.equal(arrivalDistrictId(state, "3"), "b");
assert.equal(arrivalDistrictId(state, "1"), "a");
assert.equal(arrivalDistrictId(state, "13"), null, "A week this world doesn't have falls back to the normal spawn");
assert.equal(arrivalDistrictId(state, "2.5"), null);
assert.equal(arrivalDistrictId(state, null), null);
assert.equal(arrivalDistrictId(state, "abc"), null);

// Reveals that land after a lesson or quiz (gem, Chrono Crystal, streak, XP) open over the finish stage. A
// reveal layered under it shows, vanishes behind the stage and comes back once the child leaves (7 Dec 2026).
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const cssZ = (css, selector) => Number(css.match(new RegExp(`\\${selector}\\s*\\{[^}]*?z-index:\\s*(\\d+)`))?.[1]);
const stageZ = cssZ(read("components/finish/finish.module.css"), ".stage");
assert.ok(stageZ > 0, "The finish stage has a z-index");
const revealZ = {
  gem: cssZ(read("components/gems/GemReveal.module.css"), ".root"),
  crystal: cssZ(read("components/chronorok/ChronoCrystalReveal.tsx"), ".chronoCrystal"),
  streak: Number(read("components/streak/StreakRewardReveal.tsx").match(/fixed inset-0 z-\[(\d+)\]/)?.[1]),
  xp: Number(read("components/quests/QuestParts.tsx").match(/role="dialog"[^>]*z-\[(\d+)\]/)?.[1]),
};
for (const [reveal, z] of Object.entries(revealZ)) assert.ok(z > stageZ, `The ${reveal} reveal (z ${z}) opens over the finish stage (z ${stageZ})`);

console.log("finish kit audit passed");
