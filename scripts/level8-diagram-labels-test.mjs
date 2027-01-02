// Level 8 Starpath 3D diagrams. Lays out every view a lesson offers (the rotatable grid's front view, plus the quarter
// turn in rotation lessons, and the fixed coordinate view) for every 3D item over many draws and every skill guide,
// with the same layout code the page renders, and measures each label independently against three rules:
//  1. every number is clearly nearest its own tick (under 80% of the distance to any other tick, and within 20 units,
//     or 23 in the fixed view, whose numbers are larger);
//  2. no number, axis letter or marker letter touches a line, marker, tick dot or other label, and no marker sits on a
//     line that does not end at it (it would look like a point on that axis or guide);
//  3. no number sits beside a marker or a drop line, where it could be read as that point's coordinate; axis letters
//     keep 12 units from markers, drop lines and markers' letters (they would read together, "P y").
// Fixed views also keep every number at its axis's one fixed offset from its tick, at least two numbers per axis, numbers a
// readable gap apart, markers and floor points apart from each other and a readable gap from every axis (line, ends and
// letter) they are not on, and each chip off every line, label, marker and the origin and clearly nearest its own point.
//  4. every point's letter or chip sits on its own point's side of every axis (never across an axis from its dot), and every
//     fixed-view axis has a number in the two thirds nearest the origin, not only at its far end.
import assert from "node:assert/strict";
import { level8Question } from "../data/activities/level8/questions.ts";
import { LEVEL8_TEACHING } from "../data/activities/level8/teaching/guides.ts";
import { spaceScene, layoutSpaceLabels, drawnSpaceView, lessonViews, frontViewClear, segmentRectGap, rectGap, pointRect, acrossAxis, BESIDE, BESIDE_FIXED, LETTER_GAP } from "../lib/level8-space-labels.ts";
import { coordinateLayout, numberedNearOrigin } from "../lib/level8-coordinate-layout.ts";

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

/**
 * Rule 5: the picture is cropped to what it draws. Every box lies inside the viewBox, and the highest (and, for the fixed
 * view, lowest) box sits no more than `margin` units from the viewBox edge, so no empty band pushes the quiz's Next
 * button off an iPad screen (Level 8 Starpath Week 7).
 */
function croppedToDrawing(where, view, boxes, margin, { bottom = true } = {}) {
  const top = Math.min(...boxes.map((b) => b.y)), low = Math.max(...boxes.map((b) => b.y + b.h));
  if (boxes.some((b) => b.x < view.x - 0.01 || b.x + b.w > view.x + view.w + 0.01 || b.y < view.y - 0.01 || b.y + b.h > view.y + view.h + 0.01)) fail(where, "something drawn falls outside the cropped picture");
  if (top - view.y > margin + 0.5) fail(where, `an empty band of ${(top - view.y).toFixed(1)} units sits above the drawing`);
  if (bottom && view.y + view.h - low > margin + 0.5) fail(where, `an empty band of ${(view.y + view.h - low).toFixed(1)} units sits below the drawing`);
}
const pointBox = (p, r) => ({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r });
const segmentBoxes = (lines) => lines.flatMap((g) => [pointBox(g.a, 0), pointBox(g.b, 0)]);

// Rotatable grid: every view the lesson offers.
let views = 0;
function rotatable(spec, where) {
  for (const turn of lessonViews(spec)) {
    views++;
    const scene = spaceScene(spec, null, turn), L = layoutSpaceLabels(scene), at = (axis, n) => scene.project({ x: 0, y: 0, z: 0, [axis]: n });
    const lines = scene.segments.filter((g) => g.kind !== "grid");
    // The top is cropped only while the full-cube view still holds everything below it (it keeps a margin for the numbers).
    croppedToDrawing(`${where} view ${turn}`, drawnSpaceView(scene, L), [...segmentBoxes(scene.segments), ...L.letters, ...L.all.map((l) => l.box), ...scene.markers.map((m) => pointBox(m, 5))], 12, { bottom: false });
    measure(`${where} view ${turn} ${JSON.stringify(spec.point ?? spec.box?.max)}`, {
      numbers: [...["x", "y", "z"].flatMap((axis) => L.ticks[axis]), L.origin].map((l) => ({ text: l.text, box: l.box, tick: l.anchor })),
      labels: [...L.letters.map((box, i) => ({ text: "xyz"[i], box, isLetter: true })), ...L.pointLabels.map((l) => ({ text: l.text, box: l.box, own: l.anchor }))],
      lines, markers: scene.markers, markerRadius: 5, gap: BESIDE, letterGap: LETTER_GAP, reach: 20.5,
      dots: [at("x", 0), ...["x", "y", "z"].flatMap((axis) => [1, 2, 3, 4].map((n) => at(axis, n)))],
      drops: lines.filter((g) => g.kind === "dashed" && Math.abs(g.a.x - g.b.x) < 0.01 && Math.abs(g.a.y - g.b.y) > 0.5),
    });
    // Rule 4: a point's letter sits on its own side of every axis, never across one from it.
    for (const l of L.pointLabels) if (acrossAxis(l.anchor, centre(l.box), lines.filter((g) => g.kind === "axis"))) fail(`${where} view ${turn} ${JSON.stringify(spec.point ?? spec.box?.max)}`, `"${l.text}" sits across an axis from its point`);
  }
}

// Fixed coordinate view.
let diagrams = 0;
function fixed(scene, where) {
  diagrams++;
  const L = coordinateLayout(scene), origin = L.pos(L.origin), here = `${where} ${JSON.stringify(scene.points.map((p) => p.values))}`;
  const numbers = L.tickLabels.filter((t) => t.numbered), points = [...L.marks, ...L.rings];
  const values = [...scene.points.map((p) => p.values), ...L.floorPoints.map((f) => [f.x, f.y, 0])];
  const onAxis = (i, axis) => values[i].every((c, k) => k === axis || !c);
  // Every number sits at its axis's one fixed offset: 17 units straight out from the floor for x and y, 17 left for z.
  const along = (axis) => { const a = L.pos(L.axisPoint(axis, 1)); return { x: a.x - origin.x, y: a.y - origin.y }; };
  L.offsets.forEach((o, axis) => {
    const ok = axis === 2 ? o.x === -17 && o.y === 0 : Math.abs(Math.hypot(o.x, o.y) - 17) < 1e-9 && Math.abs(o.x * along(axis).x + o.y * along(axis).y) < 1e-6 && o.x * along(1 - axis).x + o.y * along(1 - axis).y < 0;
    if (!ok) fail(here, `the ${"xyz"[axis]} numbers' offset is not straight out from the axis`);
  });
  for (const t of numbers) if (dist(centre(t.box), { x: t.p.x + L.offsets[t.axis].x, y: t.p.y + L.offsets[t.axis].y }) > 0.01) fail(here, `number ${t.t} has moved off its fixed place`);
  for (const axis of [0, 1, 2]) if (numbers.filter((t) => t.axis === axis).length < 2) fail(here, `the ${"xyz"[axis]}-axis has fewer than two numbers`);
  for (const axis of [0, 1, 2]) if (!numberedNearOrigin(L, axis)) fail(here, `the ${"xyz"[axis]}-axis is numbered only at its far end`);
  for (const t of numbers) for (const u of numbers) if (t !== u && rectGap(t.box, u.box) < 6) fail(here, `numbers ${t.t} and ${u.t} are too close to read apart`);
  measure(here, {
    numbers: numbers.map((t) => ({ text: String(t.t), box: t.box, tick: t.p })),
    labels: L.axisNameBoxes.map((box, i) => ({ text: "xyz"[i], box, isLetter: true })),
    lines: L.lines, markers: points, markerRadius: 8, gap: BESIDE_FIXED, letterGap: BESIDE_FIXED, reach: 17.5,
    // A point or floor point whose other coordinates are 0 really is on that axis (the first three lines are the axes).
    onIt: (i, g) => { const axis = L.lines.indexOf(g); return axis >= 0 && axis < 3 && onAxis(i, axis); },
    dots: [origin, ...L.tickLabels.map((t) => t.p)],
    drops: L.lines.filter((g) => g.kind === "drop"),
  });
  // Markers and floor points: never overlapping, and a readable gap from every axis they are not on, its ends and its letter.
  points.forEach((m, i) => {
    if (points.some((q, j) => j !== i && dist(q, m) >= 0.5 && dist(q, m) < 22)) fail(here, "two markers overlap");
    L.lines.slice(0, 3).forEach((g, axis) => {
      if (onAxis(i, axis)) return;
      if (pointSegment(m, g) < 14) fail(here, `a marker is within a readable gap of the ${"xyz"[axis]}-axis`);
      if (dist(m, g.a) < 14 || dist(m, g.b) < 14) fail(here, `a marker is by the end of the ${"xyz"[axis]}-axis`);
    });
    if (L.axisNameBoxes.some((b) => pointRect(m, b) < 14)) fail(here, "a marker is by an axis letter");
  });
  croppedToDrawing(here, L.view, [...segmentBoxes(L.lines), ...numbers.map((t) => t.box), ...L.axisNameBoxes, ...L.chips.map((c) => c.box), ...points.map((m) => pointBox(m, 8))], 14);
  // Chips: on no line, number, letter, marker, other chip or the origin, and clearly nearest their own point.
  L.chips.forEach((c, i) => {
    const label = `the "${L.marks[i].label}" chip`, own = L.marks[i];
    if (L.lines.some((g) => segmentRectGap(g, c.box) < 6)) fail(here, `${label} is within a readable gap of a line`);
    if (pointRect(origin, c.box) < 4) fail(here, `${label} covers the origin`);
    if ([...numbers.map((t) => t.box), ...L.axisNameBoxes, ...L.chips.filter((_, j) => j !== i).map((d) => d.box)].some((b) => rectGap(b, c.box) < 10)) fail(here, `${label} is beside a number, letter or chip`);
    if (points.some((m) => pointRect(m, c.box) < 10)) fail(here, `${label} touches a marker`);
    if (points.some((q) => dist(q, own) > 0.5 && dist(q, c) * 0.6 <= dist(own, c))) fail(here, `${label} is not clearly nearest its own point`);
    if (acrossAxis(own, c, L.lines.slice(0, 3))) fail(here, `${label} sits across an axis from its point`);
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

// The 3D printer route (Week 8 Lesson 3 and the Week 8 quiz): 4,000 draws, every one with three different points.
let printers = 0;
for (let s = 0; printers < 4000 && s < 40000; s++) {
  const q = level8Question("space", 8, 3, s * 104729 + 11);
  if (!q.prompt.startsWith("A 3D printer nozzle")) continue;
  printers++;
  const pts = q.space8Visual.coordinate.points.map((p) => p.values.join());
  if (new Set(pts).size !== 3) fail(`printer ${pts.join(" → ")}`, "two of the three points are the same, so a leg is zero");
  fixed(q.space8Visual.coordinate, "printer");
}
assert.equal(printers, 4000, "too few 3D printer draws");

LEVEL8_TEACHING.space.forEach((week, w) => week.forEach((guide, l) => {
  const visual = guide.example?.space8Visual;
  if (visual?.space) rotatable(visual.space, `guide W${w + 1}L${l + 1}`);
  if (visual?.coordinate?.dimensions === 3) fixed(visual.coordinate, `guide W${w + 1}L${l + 1}`);
}));

if (process.env.LIST) console.log(failures.join("\n"));
assert.deepEqual(failures.slice(0, 12), [], `${failures.length} label failures`);
assert(views > 500 && diagrams > 1000, `too few diagrams were laid out (${views} rotatable views, ${diagrams} fixed)`);
console.log(`PASS: ${views} rotatable views and ${diagrams} fixed 3D diagrams (${printers} 3D printer routes); every number at its fixed place by its own tick, nothing touching or beside a point, markers clear of the axes and each other, chips clearly nearest their own point, every picture cropped to what it draws.`);
