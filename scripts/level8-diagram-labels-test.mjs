// Level 8 Starpath 3D diagrams: every axis number and marker letter keeps clear of the drawn lines, markers and
// other labels. Lays out the rotatable views (all four turns) and the fixed coordinate view for every 3D lesson
// item over many draws, with the same layout code the page renders, and measures each label box independently.
import assert from "node:assert/strict";
import { level8Question } from "../data/activities/level8/questions.ts";
import { LEVEL8_TEACHING } from "../data/activities/level8/teaching/guides.ts";
import { spaceScene, layoutSpaceLabels, segmentRectGap, rectGap, pointRect } from "../lib/level8-space-labels.ts";
import { coordinateLayout } from "../lib/level8-coordinate-layout.ts";

const DRAWS = 600, LESSONS = [[7, 1], [7, 2], [7, 3], [8, 1], [8, 2], [8, 3]];
const unique = () => { const seen = new Set(); return (value) => { const k = JSON.stringify(value); if (!value || seen.has(k)) return false; seen.add(k); return true; }; };
const touches = [];

// Rotatable views: no line or marker within 1.5 units, no other label within 2.
let views = 0;
for (const [w, l] of LESSONS) {
  const fresh = unique();
  for (let s = 0; s < DRAWS; s++) {
    const spec = level8Question("space", w, l, s * 7919 + w * 101 + l).space8Visual?.space;
    if (!fresh(spec)) continue;
    for (let turn = 0; turn < 4; turn++) {
      views++;
      const scene = spaceScene(spec, null, turn), { all, letters } = layoutSpaceLabels(scene);
      for (const label of all) {
        const near = [
          ...scene.segments.filter((g) => g.kind !== "grid" && segmentRectGap(g, label.box) < 1.5).map((g) => g.kind),
          ...scene.markers.filter((m) => pointRect(m, label.box) - 5 < 1.5).map(() => "marker"),
          ...[...all.filter((o) => o !== label).map((o) => o.box), ...letters].filter((b) => rectGap(b, label.box) < 2).map(() => "label"),
        ];
        if (near.length) touches.push(`W${w}L${l} turn ${turn} "${label.text}" touches ${near.join(", ")}`);
      }
    }
  }
}

// Fixed 3D view: tick numbers clear of axes, edges, drop lines, floor guides, markers, floor points and each other.
let diagrams = 0;
const fixed = (scene, where) => {
  diagrams++;
  const L = coordinateLayout(scene);
  for (const tick of L.tickLabels) {
    const near = [
      ...L.lines.filter((g) => segmentRectGap(g, tick.box) < 1.5).map((g) => g.kind),
      ...L.marks.filter((m) => pointRect(m, tick.box) - 8 < 1.5).map(() => "marker"),
      ...L.rings.filter((r) => pointRect(r, tick.box) - 6 < 1.5).map(() => "floor point"),
      ...L.tickLabels.filter((o) => o !== tick && rectGap(o.box, tick.box) < 2).map(() => "number"),
    ];
    if (near.length) touches.push(`${where} number ${tick.t} touches ${near.join(", ")}`);
  }
};
for (const [w, l] of LESSONS) {
  const fresh = unique();
  for (let s = 0; s < DRAWS; s++) {
    const scene = level8Question("space", w, l, s * 7919 + w * 101 + l).space8Visual?.coordinate;
    if (scene?.dimensions === 3 && fresh(scene)) fixed(scene, `W${w}L${l}`);
  }
}
LEVEL8_TEACHING.space.forEach((week, w) => week.forEach((guide, l) => {
  const scene = guide.example?.space8Visual?.coordinate;
  if (scene?.dimensions === 3) fixed(scene, `guide W${w + 1}L${l + 1}`);
}));

assert.deepEqual(touches.slice(0, 10), [], `${touches.length} labels touch something`);
assert(views > 1000 && diagrams > 1000, "too few diagrams were laid out");
console.log(`PASS: ${views} rotatable views and ${diagrams} fixed 3D diagrams; no number or letter touches a line, marker or label.`);
