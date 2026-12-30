// Level 8 Starpath 3D diagrams. Lays out every view a lesson offers (the rotatable grid's front view, plus the quarter
// turn in rotation lessons, and the fixed coordinate view) for every 3D item over many draws and every skill guide,
// with the same layout code the page renders, and measures each label independently against three rules:
//  1. every number is clearly nearest its own tick (under 80% of the distance to any other tick, and within 20 units,
//     or 23 in the fixed view, whose numbers are larger);
//  2. no number, axis letter or marker letter touches a line, marker, tick dot or other label, and no marker sits on a
//     line that does not end at it (it would look like a point on that axis or guide);
//  3. no number sits beside a marker or a drop line, where it could be read as that point's coordinate; axis letters
//     keep 12 units from markers, drop lines and markers' letters (they would read together, "P y").
// Fixed views also keep each marker's chip off the origin and nearer its own point than any other point or floor point.
import assert from "node:assert/strict";
import { level8Question } from "../data/activities/level8/questions.ts";
import { LEVEL8_TEACHING } from "../data/activities/level8/teaching/guides.ts";
import { spaceScene, layoutSpaceLabels, lessonViews, frontViewClear, segmentRectGap, rectGap, pointRect, BESIDE, BESIDE_FIXED, LETTER_GAP } from "../lib/level8-space-labels.ts";
import { coordinateLayout } from "../lib/level8-coordinate-layout.ts";

const DRAWS = Number(process.env.DRAWS ?? 4000), LESSONS = [[7, 1], [7, 2], [7, 3], [8, 1], [8, 2], [8, 3], [10, 1], [10, 2], [10, 3]];
const failures = [];
const fail = (where, what) => failures.push(`${where}: ${what}`);
const centre = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pointSegment = (p, { a, b }) => { const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy, t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0; return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };
const endsAt = (g, p) => dist(g.a, p) < 0.5 || dist(g.b, p) < 0.5;
/** Rule 3 for one number: beside a marker (other than one on its own tick) or beside a vertical drop line not ending at its tick. */
const beside = (box, tick, markers, markerRadius, drops, gap) =>
  markers.some((m) => dist(m, tick) >= 0.5 && pointRect(m, box) - markerRadius < gap) ||
  drops.some((d) => !endsAt(d, tick) && box.y < Math.max(d.a.y, d.b.y) + gap && box.y + box.h > Math.min(d.a.y, d.b.y) - gap && Math.max(box.x - d.a.x, d.a.x - box.x - box.w) < gap);

/** Checks one picture. `numbers` are {text, box, tick}; `labels` every other text box; `lines` leave out the pale floor grid. */
function measure(where, { numbers, labels, lines, markers, markerRadius, dots, drops, gap, letterGap, reach, onIt = () => false }) {
  for (const n of numbers) {
    const c = centre(n.box), own = dist(c, n.tick), other = Math.min(...dots.filter((t) => dist(t, n.tick) > 0.5).map((t) => dist(c, t)));
    if (own >= other * 0.8 || own > reach) fail(where, `number ${n.text} is ${own.toFixed(1)} from its tick and ${other.toFixed(1)} from another`);
    if (beside(n.box, n.tick, markers, markerRadius, drops, gap)) fail(where, `number ${n.text} sits beside a point or its drop line`);
  }
  // An axis letter beside a marker or its drop line would read with it ("P y").
  for (const l of labels) if (l.isLetter && beside(l.box, { x: -1e6, y: -1e6 }, markers, markerRadius, drops, letterGap)) fail(where, `axis letter ${l.text} sits beside a point or its drop line`);
  const all = [...numbers, ...labels];
  for (const l of all) {
    for (const g of lines) if (segmentRectGap(g, l.box) < 1.5) fail(where, `"${l.text}" touches a ${g.kind} line`);
    for (const m of markers) if (pointRect(m, l.box) - markerRadius < 1.5) fail(where, `"${l.text}" touches a marker`);
    if (l.own && labels.some((o) => o.isLetter && rectGap(o.box, l.box) < LETTER_GAP)) fail(where, `"${l.text}" sits by an axis letter`);
    for (const t of dots) if (pointRect(t, l.box) - 2 < 1) fail(where, `"${l.text}" touches a tick dot`);
    for (const o of all) if (o !== l && rectGap(o.box, l.box) < 2) fail(where, `"${l.text}" touches "${o.text}"`);
  }
  markers.forEach((m, i) => { for (const g of lines) if (!endsAt(g, m) && !onIt(i, g) && pointSegment(m, g) < markerRadius + 1.5) fail(where, `a marker sits on a ${g.kind} line`); });
}

// Rotatable grid: every view the lesson offers.
let views = 0;
function rotatable(spec, where) {
  for (const turn of lessonViews(spec)) {
    views++;
    const scene = spaceScene(spec, null, turn), L = layoutSpaceLabels(scene), at = (axis, n) => scene.project({ x: 0, y: 0, z: 0, [axis]: n });
    const lines = scene.segments.filter((g) => g.kind !== "grid");
    measure(`${where} view ${turn} ${JSON.stringify(spec.point ?? spec.box?.max)}`, {
      numbers: [...["x", "y", "z"].flatMap((axis) => L.ticks[axis]), L.origin].map((l) => ({ text: l.text, box: l.box, tick: l.anchor })),
      labels: [...L.letters.map((box, i) => ({ text: "xyz"[i], box, isLetter: true })), ...L.pointLabels.map((l) => ({ text: l.text, box: l.box, own: l.anchor }))],
      lines, markers: scene.markers, markerRadius: 5, gap: BESIDE, letterGap: LETTER_GAP, reach: 20.5,
      dots: [at("x", 0), ...["x", "y", "z"].flatMap((axis) => [1, 2, 3, 4].map((n) => at(axis, n)))],
      drops: lines.filter((g) => g.kind === "dashed" && Math.abs(g.a.x - g.b.x) < 0.01 && Math.abs(g.a.y - g.b.y) > 0.5),
    });
  }
}

// Fixed coordinate view.
let diagrams = 0;
function fixed(scene, where) {
  diagrams++;
  const L = coordinateLayout(scene), origin = L.pos(L.origin);
  measure(`${where} ${JSON.stringify(scene.points.map((p) => p.values))}`, {
    numbers: L.tickLabels.map((t) => ({ text: String(t.t), box: t.box, tick: t.p })),
    labels: L.axisNameBoxes.map((box, i) => ({ text: "xyz"[i], box, isLetter: true })),
    lines: L.lines, markers: [...L.marks, ...L.rings], markerRadius: 8, gap: BESIDE_FIXED, letterGap: BESIDE_FIXED, reach: 23.5,
    // A point or floor point whose other coordinates are 0 really is on that axis (the first three lines are the axes).
    onIt: (i, g) => { const axis = L.lines.indexOf(g), v = i < L.marks.length ? scene.points[i].values : [L.floorPoints[i - L.marks.length].x, L.floorPoints[i - L.marks.length].y, 0]; return axis >= 0 && axis < 3 && v.every((c, k) => k === axis || !c); },
    dots: [origin, ...L.tickLabels.map((t) => t.p)],
    drops: L.lines.filter((g) => g.kind === "drop"),
  });
  // A marker's chip has a white background, so it may cover lines, but never a number, an axis letter, another marker or chip, or the origin.
  L.chips.forEach((c, i) => {
    const label = `the "${L.marks[i].label}" chip`;
    if (pointRect(origin, c.box) < 4) fail(where, `${label} covers the origin`);
    if ([...L.tickLabels.map((t) => t.box), ...L.axisNameBoxes, ...L.chips.filter((_, j) => j !== i).map((d) => d.box)].some((b) => rectGap(b, c.box) <= 0)) fail(where, `${label} covers a label`);
    if (L.marks.some((m, j) => j !== i && pointRect(m, c.box) <= 8)) fail(where, `${label} covers another marker`);
    if ([...L.marks.filter((_, j) => j !== i), ...L.rings].some((q) => dist(q, L.marks[i]) > 0.5 && dist(q, c) <= dist(L.marks[i], c))) fail(where, `${label} is nearer another point than its own`);
  });
}

const unique = () => { const seen = new Set(); return (value) => { const k = JSON.stringify(value); if (!value || seen.has(k)) return false; seen.add(k); return true; }; };
for (const [w, l] of LESSONS) {
  const freshSpace = unique(), freshCoordinate = unique();
  for (let s = 0; s < DRAWS; s++) {
    const visual = level8Question("space", w, l, s * 7919 + w * 101 + l).space8Visual;
    if (freshSpace(visual?.space)) rotatable(visual.space, `W${w}L${l}`);
    if (visual?.coordinate?.dimensions === 3 && freshCoordinate(visual.coordinate)) fixed(visual.coordinate, `W${w}L${l}`);
  }
}
// Every rotatable picture the generators can accept, not only the ones drawn above (the grid runs 0 to 4, so they can
// all be listed): single points off the floor's diagonal and off the axes, boxes with a marked far corner or none, the rotation points,
// and every P and Q pair the Week 7 Lesson 2 form keeps.
const grid = []; for (let x = 0; x <= 4; x++) for (let y = 0; y <= 4; y++) for (let z = 0; z <= 4; z++) grid.push({ x, y, z });
const base = { caption: "", clearLabels: true }, origin0 = { x: 0, y: 0, z: 0 };
for (const p of grid) if (p.x !== p.y && [p.x, p.y, p.z].filter(Boolean).length >= 2) rotatable({ ...base, point: p }, "every point");
for (const max of grid) if (max.x && max.y && max.z >= 2 && max.x !== max.y) {
  rotatable({ ...base, box: { min: origin0, max } }, "every box");
  if (Math.abs(max.x - max.y) >= 2) rotatable({ ...base, box: { min: origin0, max }, point: max }, "every marked box");
}
for (const p of grid) if (p.z && Math.abs(p.x - p.y) >= 2 && p.x + p.y !== 4) rotatable({ ...base, point: p, rotate: true }, "every rotation point");
rotatable({ ...base, point: { x: 2, y: 3, z: 2 }, rotate: true }, "rotation example");
for (const p of grid) for (const q of grid) {
  if (!p.z || Math.abs(p.x - p.y) < 2 || Math.abs(q.x - q.y) < 2 || (!q.z && (!q.x || !q.y))) continue;
  const spec = { ...base, point: p, pointLabel: "P", extraPoints: [{ point: q, label: "Q" }] };
  if (frontViewClear(spec)) rotatable(spec, "every P and Q");
}

LEVEL8_TEACHING.space.forEach((week, w) => week.forEach((guide, l) => {
  const visual = guide.example?.space8Visual;
  if (visual?.space) rotatable(visual.space, `guide W${w + 1}L${l + 1}`);
  if (visual?.coordinate?.dimensions === 3) fixed(visual.coordinate, `guide W${w + 1}L${l + 1}`);
}));

if (process.env.LIST) console.log(failures.join("\n"));
assert.deepEqual(failures.slice(0, 12), [], `${failures.length} label failures`);
assert(views > 500 && diagrams > 1000, `too few diagrams were laid out (${views} rotatable views, ${diagrams} fixed)`);
console.log(`PASS: ${views} rotatable views and ${diagrams} fixed 3D diagrams; every number is nearest its own tick, nothing touches, no number sits beside a point or drop line, no marker sits on another line.`);
