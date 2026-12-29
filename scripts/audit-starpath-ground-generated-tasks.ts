// Ground Starpath lessons and weekly quizzes, sampled across many task sets: one right answer per
// question, no equivalent choices, and read-aloud never speaks the answer to a "name it" question.
import assert from "node:assert/strict";
import fs from "node:fs";
import type { PracticeTask } from "../data/activities/year1/practice-task";
import { GROUND_LESSON_CONTENT } from "../data/activities/starpath/ground/index";
import { getStarpathQuizTasks } from "../data/activities/starpath/ground/week1Quiz";
import { getBuildObject, swappedPiece } from "../data/activities/starpath/ground/shape-builds";
import { groundAnswer } from "../lib/ground-answer";
import { BEHIND_SPOT, CLASHING_SPOTS, IN_FRONT_SPOT, PLACE_SCENE_PX, POSITION_SCENE_PX, dropSpotOffset, placementStyle, usesPutItThere, type PositionSpot } from "../lib/starpath-position-geometry";

const RELATION_WORDS: Record<string, RegExp> = {
  above: /\babove\b/i, below: /\bbelow\b/i, beside: /\bbeside\b|\bnext to\b/i, behind: /\bbehind\b/i,
  "in-front": /\bin front\b/i, inside: /\binside\b/i,
};
type Loose = Record<string, unknown> & { kind: string; prompt?: string; speakText?: string };
type Option = { id: string; [key: string]: unknown };
let checks = 0;

/** Drop spots a child chooses between must sit apart, so a drop or tap never lands on two at once. */
const MIN_SPOT_GAP_PX = 70; // spots are 80px across; a little touching is fine, sharing a middle is not
const SCENE_HALF_HEIGHT_PX = 160;
function checkDropSpots(spots: PositionSpot[], label: string) {
  for (const spot of spots) {
    const { dy } = dropSpotOffset(spot, spots);
    assert(Math.abs(dy) + 40 <= SCENE_HALF_HEIGHT_PX, `${label}: the ${spot.relation} drop spot spills out of the scene.`);
  }
  spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => {
    const pa = dropSpotOffset(a, spots), pb = dropSpotOffset(b, spots);
    assert(Math.hypot(pa.dx - pb.dx, pa.dy - pb.dy) >= MIN_SPOT_GAP_PX, `${label}: the ${a.relation} and ${b.relation} drop spots overlap.`);
  }));
}
// Behind and in front (SP-G-06): behind is straight behind the anchor and partly hidden by it; in front
// overlaps the anchor's lower edge and leaves at least 60% of the anchor showing. Checked in pixels for
// both scenes: the tap-and-find scene and the place-it scene.
{
  /** How much of a box of `size` centred `dy` from the middle overlaps the anchor, as a fraction of each. */
  const overlap = (dy: number, size: number, anchor: number) => {
    const rows = Math.max(0, Math.min(dy + size / 2, anchor / 2) - Math.max(dy - size / 2, -anchor / 2));
    return { ofObject: rows / size, ofAnchor: (rows * Math.min(size, anchor)) / (anchor * anchor) };
  };
  const scenes = [
    { name: "find scene", anchor: POSITION_SCENE_PX.anchor, object: POSITION_SCENE_PX.object, behind: BEHIND_SPOT, inFront: IN_FRONT_SPOT },
    { name: "place-it scene", anchor: PLACE_SCENE_PX.anchor, object: PLACE_SCENE_PX.spot, behind: dropSpotOffset({ relation: "behind" }, []), inFront: dropSpotOffset({ relation: "in-front" }, []) },
  ];
  for (const scene of scenes) {
    const behind = overlap(scene.behind.dy, scene.object * scene.behind.scale, scene.anchor);
    assert(behind.ofObject >= 0.35 && behind.ofObject <= 0.75, `${scene.name}: a behind object is ${Math.round(behind.ofObject * 100)}% hidden; it must be partly hidden.`);
    assert(scene.behind.dy < 0, `${scene.name}: a behind object does not peek out over the anchor.`);
    const inFront = overlap(scene.inFront.dy, scene.object * scene.inFront.scale, scene.anchor);
    assert(scene.inFront.dy > 0 && inFront.ofObject > 0, `${scene.name}: an in-front object does not overlap the anchor's lower edge.`);
    assert(1 - inFront.ofAnchor >= 0.6, `${scene.name}: an in-front object covers ${Math.round(inFront.ofAnchor * 100)}% of the anchor.`);
  }
  assert.equal(placementStyle("behind").left, "50%", "A behind object is not straight behind the anchor.");
  // Scene objects and drop spots are centred with an inline translate, so the app-wide tap bounce
  // must animate the individual scale/rotate properties: animating transform would replace that
  // translate and slide the button out from under the finger.
  const css = fs.readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const tapBounce = css.match(/@keyframes global-tap-wiggle \{[\s\S]*?\n\}/)?.[0] ?? "";
  assert(/\bscale:/.test(tapBounce) && !/\btransform\s*:/.test(tapBounce), "The tap bounce animates transform and moves translate-centred buttons away from the finger.");
  assert.equal(placementStyle("in-front").left, "50%", "An in-front object is not straight in front of the anchor.");
}

function check(task: PracticeTask, label: string) {
  const t = task as unknown as Loose;
  const options = Array.isArray(t.options) && typeof t.options[0] === "object" ? (t.options as Option[]) : null;
  if (options && typeof t.correctOptionId === "string") {
    assert.equal(new Set(options.map((option) => option.id)).size, options.length, `${label} repeats an option id.`);
    assert(options.some((option) => option.id === t.correctOptionId), `${label} has no correct option.`);
    const looks = options.map(({ id: _id, colour: _colour, scale: _scale, order: _order, ...rest }) => JSON.stringify(rest));
    assert.equal(new Set(looks).size, looks.length, `${label} offers two equivalent choices.`);
  }
  const speech = t.speakText ?? "";
  const feedback = (t.feedback ?? {}) as { correct?: string; wrong?: string };
  const answer = groundAnswer(task)?.say ?? "";
  assert(!/\bgeospin\b|\bin-front\b|\b[a-z]+-[a-z]+\b/.test(answer), `${label} wrong-answer explanation is not plain English: "${answer}".`);
  for (const text of [t.prompt ?? "", speech, feedback.correct ?? "", feedback.wrong ?? "", answer]) {
    assert(!/\bthe Geospin\b/i.test(text), `${label} says "the Geospin"; Geospin is a name: "${text}".`);
    assert(!/\bwith (round|is|has)\b|\b(of|with|the)\.$/i.test(text), `${label} has a broken sentence: "${text}".`);
  }
  if (t.kind === "starpathShapeName") assert(!new RegExp(`\\b${t.shape}`, "i").test(speech), `${label} reads the shape name aloud: "${speech}".`);
  if (t.kind === "starpathObjectShape") assert(!new RegExp(`\\b${t.targetShape}`, "i").test(speech), `${label} reads the answer aloud: "${speech}".`);
  if (t.kind === "starpathPositionWord") assert(!RELATION_WORDS[t.relation as string]?.test(speech), `${label} reads the position word aloud: "${speech}".`);
  if (t.kind === "starpathOddOneOut") {
    const shapes = (t.options as Array<{ id: string; shape: string }>);
    const odd = shapes.find((option) => option.id === t.oddOptionId)!;
    assert.equal(shapes.filter((option) => option.shape === odd.shape).length, 1, `${label} has more than one odd shape.`);
    assert.equal(new Set(shapes.filter((option) => option.id !== odd.id).map((option) => option.shape)).size, 1, `${label} has no single shape family.`);
  }
  if (t.kind === "starpathShapeCompare") {
    const left = t.left as { shape: string }, right = t.right as { shape: string };
    assert.equal(t.answer === "same", left.shape === right.shape, `${label} marks the comparison wrongly.`);
  }
  if (t.kind === "starpathWhatChanged") {
    const before = t.before as Record<string, unknown>, after = t.after as Record<string, unknown>;
    const changed = [before.shape !== after.shape && "shape", before.colour !== after.colour && "colour", before.scale !== after.scale && "size"].filter(Boolean);
    assert.deepEqual(changed, [t.answer], `${label} changes ${changed.join(" and ")} but expects ${t.answer}.`);
  }
  if (t.kind === "starpathPositionPicture") {
    const pictures = t.options as Array<{ id: string; anchorObject: string; subjectObject: string; relation: string; side?: string }>;
    const correct = pictures.find((picture) => picture.id === t.correctOptionId)!;
    const same = pictures.filter((picture) => picture.anchorObject === correct.anchorObject && picture.subjectObject === correct.subjectObject && picture.relation === correct.relation);
    assert.equal(same.length, 1, `${label} has two pictures that both match.`);
    // Lessons and quizzes ask this as one scene the child places the object in ("put it there").
    assert(usesPutItThere(task as Extract<PracticeTask, { kind: "starpathPositionPicture" }>), `${label} cannot be shown as one place-it scene.`);
    checkDropSpots(pictures as PositionSpot[], label);
    assert(correct.anchorObject === "cave" || pictures.every((picture) => picture.relation !== "inside"), `${label} offers a spot inside the ${correct.anchorObject}, which cannot hold anything.`);
  }
  if (t.kind === "starpathPositionPlace") checkDropSpots((t.slots as PositionSpot["relation"][]).map((relation) => ({ relation })), label);
  if (t.kind === "starpathPositionFind" || t.kind === "starpathPositionSequence") {
    const placements = t.placements as Array<{ id: string; object: string; relation: string; side?: string }>;
    // Two objects in the same spot are drawn on top of each other: the one underneath cannot be seen or tapped.
    const spots = placements.map((placement) => `${placement.relation}:${placement.relation === "beside" ? placement.side ?? "right" : ""}`);
    assert.equal(new Set(spots).size, spots.length, `${label} puts two objects in the same spot (${spots.join(", ")}).`);
    const relations = new Set(placements.map((placement) => placement.relation));
    for (const [a, b] of CLASHING_SPOTS) assert(!(relations.has(a) && relations.has(b)), `${label} shows something ${a} and something ${b} the anchor, which overlap.`);
    const targets = t.kind === "starpathPositionFind" ? [t.correctId as string] : (t.steps as Array<{ targetId: string }>).map((step) => step.targetId);
    for (const id of targets) {
      const target = placements.find((placement) => placement.id === id);
      assert(target, `${label} points at a missing object.`);
      assert.equal(placements.filter((placement) => placement.object === target.object && placement.relation === target.relation).length, 1, `${label} shows two ${target.object}s ${target.relation} the anchor.`);
      // G7 (Sean, 29 Dec): every clue object shows twice, in the right spot and a wrong one, so the position word decides.
      if (t.kind === "starpathPositionSequence") assert.equal(placements.filter((placement) => placement.object === target.object).length, 2, `${label}: the ${target.object} in a clue does not also show in a wrong spot.`);
    }
  }
  // Spoken shape names would answer these: the odd one out reads "circle, circle, square", and a
  // "Find the triangle" silhouette or speaker is the answer itself.
  if (t.kind === "starpathOddOneOut") assert.equal(t.silentOptions, true, `${label} reads every option's shape name aloud.`);
  if (t.kind === "starpathShapeMatch" && /^(Find the (circle|triangle|square|rectangle)\.|Tap the shape that)/.test(String(t.prompt))) {
    assert.equal(t.nameOnly, true, `${label} shows the answer's silhouette and reads its name aloud.`);
  }
  // The reference object is named on screen, not only in the read-aloud.
  if (t.kind === "starpathPositionWord" && typeof t.anchorObject === "string") {
    assert(String(t.prompt).toLowerCase().includes(String(t.anchorObject).replace("-", " ")) || /\b(explorer|geospin)\b/i.test(String(t.prompt)), `${label} never names ${t.anchorObject} on screen: "${t.prompt}".`);
  }
  // G4 (Sean, 29 Dec): Match the Build shows the shape plan, never names the object, and every choice is
  // that object: the match, and near misses with one piece swapped for another shape.
  if (t.kind === "starpathBuildMatch") {
    const build = getBuildObject(String(t.objectId));
    const choices = t.options as Array<{ id: string; objectId: string; swap: { pieceId: string; shape: string } | null }>;
    for (const text of [t.prompt ?? "", speech]) assert(!text.toLowerCase().includes(build.label.toLowerCase()), `${label} names the ${build.label} it asks about: "${text}".`);
    assert(choices.every((choice) => choice.objectId === t.objectId), `${label} offers a different object, so the picture alone gives the answer.`);
    assert.deepEqual(choices.filter((choice) => choice.swap === null).map((choice) => choice.id), [t.correctOptionId], `${label} does not have exactly one build that matches the plan.`);
    for (const { swap } of choices) {
      if (!swap) continue;
      const original = build.pieces.find((piece) => piece.id === swap.pieceId);
      assert(original && original.shape !== swap.shape, `${label} swaps a piece for the shape it already is.`);
      const drawn = swappedPiece(original, swap.shape as typeof original.shape);
      if (swap.shape === "circle" || swap.shape === "square") assert.equal(drawn.width, drawn.height, `${label} draws a swapped ${swap.shape} out of proportion.`);
    }
  }
  // G6 (Sean, 29 Dec): guided and copy builds offer a piece the build has no space for, and a free
  // build offers more pieces than it asks for, so the child really chooses.
  if (t.kind === "starpathShapeBuilder") {
    const offered = t.options as Array<{ pieceId: string | null; shape: string }>;
    const needs = (shape: string) => getBuildObject(String(t.objectId)).pieces.filter((piece) => piece.shape === shape).length;
    const surplus = offered.some((option) => offered.filter((other) => other.shape === option.shape).length > needs(option.shape));
    if (t.mode === "free") assert(offered.length > Number(t.minimumPieces), `${label} offers exactly the ${t.minimumPieces} pieces it asks for.`);
    else assert(surplus && offered.some((option) => option.pieceId === null), `${label} offers only the pieces the build needs, so it cannot go wrong.`);
  }
  if (t.kind === "starpathCollectMission") {
    const items = t.items as Array<{ shape: string }>;
    for (const request of t.requests as Array<{ shape: string; count: number }>) {
      assert(items.filter((item) => item.shape === request.shape).length >= request.count, `${label} does not offer enough ${request.shape}s.`);
    }
  }
  checks += 1;
}

/** Where the right answer sits among a question's choices, or null when the choices are a scene, not a row. */
function answerSlot(task: PracticeTask): { size: number; slot: number } | null {
  const t = task as unknown as Loose;
  if (t.kind === "starpathPositionPicture" || t.kind === "starpathShapeCompare" || t.kind === "starpathWhatChanged") return null;
  const choices = (t.options ?? t.objects) as Array<Option | string> | undefined;
  const correct = [t.correctOptionId, t.correctId, t.oddOptionId, t.correctObjectId].find((value) => typeof value === "string") as string | undefined;
  if (!Array.isArray(choices) || choices.length < 3 || !correct) return null;
  const slot = choices.findIndex((choice) => (typeof choice === "string" ? choice : choice.id) === correct);
  return slot < 0 ? null : { size: choices.length, slot };
}

/** No slot may collect most answers, and the first rounds may not all share one slot. */
function checkSpread(slots: Array<{ size: number; slot: number }>, label: string) {
  if (slots.length < 6) return;
  const most = Math.max(...slots.map((entry) => slots.filter((other) => other.slot === entry.slot).length));
  assert(most / slots.length <= 0.6, `${label} puts ${most} of ${slots.length} answers in one slot.`);
  const opening = slots.slice(0, 6).map((entry) => entry.slot);
  assert(new Set(opening).size > 1, `${label} puts the answer in slot ${opening[0]! + 1} for the first six rounds.`);
  const size = slots[0]!.size;
  const steps = opening.slice(1).map((slot, index) => (slot - opening[index]! + size) % size);
  assert(!steps.every((step) => step !== 0 && step === steps[0]), `${label} walks the answer through the slots in order (${opening.map((slot) => slot + 1).join(", ")}).`);
}

/** Same/different and what-changed answers must not alternate or sit on one value. */
function checkAnswerMix(answers: string[], label: string) {
  if (answers.length < 4) return;
  const most = Math.max(...answers.map((answer) => answers.filter((other) => other === answer).length));
  assert(most / answers.length <= 0.75, `${label} answers "${answers[0]}" ${most} times out of ${answers.length}.`);
  const alternating = answers.length >= 6 && answers.every((answer, index) => index < 2 || answer === answers[index - 2]) && answers[0] !== answers[1];
  assert(!alternating, `${label} answers alternate (${answers.slice(0, 6).join(", ")}).`);
}

// Builds: every drawn detail is a shape the answer counts, and a piece called a circle is round.
for (const id of ["rocket", "house", "tree", "robot", "moon-buggy", "space-station", "planet", "flag-planet", "striped-planet", "two-moon-planet", "alien", "satellite", "cat", "space-dog", "ufo", "astronaut", "telescope"] as const) {
  const build = getBuildObject(id);
  const counted = new Set(build.pieces.map((piece) => piece.shape));
  for (const detail of build.details ?? []) assert(counted.has(detail.shape), `The ${id} draws a ${detail.shape} (${detail.id}) that "What shapes can you see?" does not count.`);
  for (const piece of build.pieces) if (piece.shape === "circle") assert.equal(piece.width, piece.height, `The ${id} ${piece.id} is called a circle but drawn as an oval.`);
}

// The last lesson of a week points to what really comes next: the Voyage Quiz, or the post-test after Week 8.
for (const [lessonId, content] of Object.entries(GROUND_LESSON_CONTENT)) {
  const [, week, lesson] = /w(\d+)-l(\d+)/.exec(lessonId)!.map(Number);
  if (lesson === 3) assert.equal(content.nextUpLabel, week === 8 ? "Post-Test" : "Voyage Quiz", `${lessonId} says "${content.nextUpLabel}" comes next.`);
}

for (const [lessonId, content] of Object.entries(GROUND_LESSON_CONTENT)) {
  for (let run = 0; run < 8; run += 1) {
    const taskSet = content.createTaskSet!();
    check(taskSet.teaching(), `${lessonId} teaching`);
    const slots = new Map<number, Array<{ size: number; slot: number }>>();
    const answers = new Map<number, string[]>();
    for (let round = 0; round < 40; round += 1) {
      taskSet.activities.forEach((activity, index) => {
        const task = activity();
        check(task, `${lessonId} activity ${index + 1} ${task.kind}`);
        const slot = answerSlot(task);
        if (slot) slots.set(index, [...(slots.get(index) ?? []), slot]);
        const t = task as unknown as Loose;
        if (t.kind === "starpathShapeCompare" || t.kind === "starpathWhatChanged") answers.set(index, [...(answers.get(index) ?? []), String(t.answer)]);
      });
    }
    for (const [index, list] of slots) checkSpread(list, `${lessonId} activity ${index + 1}`);
    for (const [index, list] of answers) checkAnswerMix(list, `${lessonId} activity ${index + 1}`);
  }
}
for (let week = 1; week <= 7; week += 1) {
  for (let run = 0; run < 30; run += 1) {
    const quiz = getStarpathQuizTasks("ground", week);
    assert(quiz && quiz.length === 15, `Week ${week} quiz must have 15 questions.`);
    quiz.forEach((task, index) => check(task, `Week ${week} quiz Q${index + 1} ${task.kind}`));
    const quizSlots = quiz.map(answerSlot).filter((entry): entry is { size: number; slot: number } => entry !== null);
    for (const size of new Set(quizSlots.map((entry) => entry.size))) {
      const sized = quizSlots.filter((entry) => entry.size === size);
      if (sized.length >= 4) {
        const most = Math.max(...sized.map((entry) => sized.filter((other) => other.slot === entry.slot).length));
        assert(most / sized.length <= 0.6, `Week ${week} quiz puts ${most} of ${sized.length} answers in one slot.`);
      }
    }
    checkAnswerMix(quiz.flatMap((task) => (task.kind === "starpathShapeCompare" ? [String((task as unknown as Loose).answer)] : [])), `Week ${week} quiz same/different`);
    const IGNORED = new Set(["id", "target", "colour", "scale", "correctOptionId", "correctId", "oddOptionId", "targetId"]);
    // Options are compared as a set: the same question with its choices reshuffled is still a repeat.
    const strip = (key: string, value: unknown): unknown => (IGNORED.has(key) ? undefined : key === "options" && Array.isArray(value) ? value.map((entry) => JSON.stringify(entry, strip)).sort() : value);
    const looks = quiz.map((task) => JSON.stringify(task, strip));
    assert.equal(new Set(looks).size, looks.length, `Week ${week} quiz shows the same question twice.`);
  }
}

// Weeks 5-7 lessons follow the plan (SP-G-03, SP-G-04, SP-G-05, SP-G-16): each lesson asks its own questions.
{
  const run = (lessonId: string, rounds = 12) => {
    const set = GROUND_LESSON_CONTENT[lessonId]!.createTaskSet!();
    const tasks: Loose[] = [];
    for (let round = 0; round < rounds; round += 1) set.activities.forEach((activity) => tasks.push(activity() as unknown as Loose));
    return tasks;
  };
  type Spot = { id: string; object: string; relation: string; side?: string };
  /** Who or what a position question is about: the thing the child finds, describes or places. */
  const subjectOf = (t: Loose): string | undefined => {
    if (t.kind === "starpathPositionFind") return (t.placements as Spot[]).find((spot) => spot.id === t.correctId)?.object;
    if (t.kind === "starpathPositionWord") return t.subjectObject as string;
    if (t.kind === "starpathPositionPlace") return t.moverObject as string;
    if (t.kind === "starpathPositionPicture") return (t.options as Array<{ subjectObject: string }>)[0]?.subjectObject;
    return undefined;
  };
  const ask = (t: Loose) => {
    if (t.kind === "starpathPositionPlace") return `${t.moverObject}|${t.anchorObject}|${t.relation}`;
    if (t.kind === "starpathPositionPicture") { const c = (t.options as Array<{ id: string; subjectObject: string; anchorObject: string; relation: string }>).find((o) => o.id === t.correctOptionId)!; return `${c.subjectObject}|${c.anchorObject}|${c.relation}`; }
    return "";
  };
  const prompts = (tasks: Loose[]) => tasks.map((t) => String(t.prompt));
  // W5: three different lessons, never the same question back to back.
  const w5 = [1, 2, 3].map((lesson) => run(`ground-space-w5-l${lesson}`));
  assert(new Set(w5.map((tasks) => prompts(tasks).slice(0, 9).join("|"))).size === 3, "Two Week 5 lessons ask the same questions.");
  for (const [index, tasks] of w5.entries()) {
    for (let i = 1; i < tasks.length; i += 1) if (ask(tasks[i]!) && ask(tasks[i]!) === ask(tasks[i - 1]!)) assert.fail(`Week 5 Lesson ${index + 1} asks "${tasks[i]!.prompt}" twice in a row.`);
  }
  assert(w5[0]!.filter((t) => subjectOf(t)).every((t) => subjectOf(t) === "explorer"), "Week 5 Lesson 1 (Where Am I?) asks about someone other than the explorer.");
  assert(w5[1]!.some((t) => t.kind === "starpathPositionFind" && (t.placements as Spot[]).filter((s) => ["explorer", "geospin", "alien"].includes(s.object)).length >= 2), "Week 5 Lesson 2 (Where Are We?) never compares two people against one reference.");
  const missionMovers = new Set(w5[2]!.filter((t) => t.kind === "starpathPositionPlace").map((t) => String(t.moverObject)));
  assert(["explorer", "geospin"].some((p) => missionMovers.has(p)) && [...missionMovers].some((m) => !["explorer", "geospin"].includes(m)), "Week 5 Lesson 3 (Position Mission) does not place both people and objects.");
  // W6: L1 is about the explorer, L2 about Geospin, and neither repeats a Week 4 question.
  const w4 = new Set([1, 2, 3].flatMap((lesson) => prompts(run(`ground-space-w4-l${lesson}`, 40))));
  for (const [lesson, person] of [[1, "explorer"], [2, "geospin"]] as const) {
    const tasks = run(`ground-space-w6-l${lesson}`);
    assert(tasks.filter((t) => subjectOf(t)).every((t) => subjectOf(t) === person), `Week 6 Lesson ${lesson} asks about someone other than ${person}.`);
    assert(prompts(tasks).every((p) => !w4.has(p)), `Week 6 Lesson ${lesson} repeats a Week 4 question.`);
  }
  assert.notDeepEqual(prompts(run("ground-space-w6-l1")), prompts(run("ground-space-w6-l2")), "Week 6 Lessons 1 and 2 ask the same questions.");
  // W6 L3: a real treasure (check() makes every clue object show twice, so the position word decides).
  const treasure = run("ground-space-w6-l3");
  assert(prompts(treasure).every((p) => !w4.has(p)), "Week 6 Lesson 3 repeats a Week 4 question.");
  for (const t of treasure.filter((task) => task.kind === "starpathPositionSequence")) {
    const steps = t.steps as Array<{ targetId: string }>;
    assert.equal((t.placements as Spot[]).find((spot) => spot.id === steps.at(-1)!.targetId)!.object, "crystal", "Week 6 Lesson 3 never ends at the treasure.");
  }
  // W4 L3 and W8 L3 Follow the Clues keep three clues, each one's own position word.
  for (const lessonId of ["ground-space-w4-l3", "ground-space-w8-l3"]) {
    for (const t of run(lessonId).filter((task) => task.kind === "starpathPositionSequence")) {
      assert.equal((t.steps as unknown[]).length, 3, `${lessonId} Follow the Clues does not have three clues.`);
    }
  }
  // W7: L1 builds planets; L2 places the object just built; L3 asks about that scene.
  for (const t of run("ground-space-w7-l1")) assert(/planet/.test(String(t.objectId)), `Week 7 Lesson 1 builds a ${t.objectId}, not a planet.`);
  const scene = run("ground-space-w7-l2");
  for (let i = 0; i + 1 < scene.length; i += 3) assert.equal(scene[i + 1]!.moverObject, scene[i]!.objectId, "Week 7 Lesson 2 places something other than the object just built.");
  const describe = run("ground-space-w7-l3");
  const sceneSpots = new Set(scene.filter((t) => t.kind === "starpathPositionPlace").map((t) => `${t.moverObject}|${t.relation}`));
  for (const t of describe.filter((task) => task.kind === "starpathPositionFind")) {
    assert.match(String(t.prompt), /in your scene\?$/, "Week 7 Lesson 3 asks about a scene that is not the child's.");
    for (const spot of t.placements as Spot[]) assert(sceneSpots.has(`${spot.object}|${spot.relation}`), `Week 7 Lesson 3 shows the ${spot.object} ${spot.relation} the planet, which Lesson 2 never placed there.`);
  }
}

// G5 (Sean, 29 Dec): after one wrong try these activities show the wrong-answer line and Show me why,
// and record the miss, like every other Ground activity. Only Ground uses them, so no other level changes.
{
  const ONE_TRY_CARDS: Record<string, string> = {
    starpathPositionPlace: "StarpathPositionPlaceCard", starpathPositionSequence: "StarpathPositionSequenceCard",
    starpathCollectMission: "StarpathCollectMissionCard", starpathShapeTapAll: "StarpathShapeTapAllCard",
    starpathFamilySort: "StarpathFamilySortCard", starpathShapeSprint: "StarpathShapeSprintCard",
  };
  const renderer = fs.readFileSync("components/TaskRenderer.tsx", "utf8");
  const dataFiles = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? dataFiles(`${dir}/${entry.name}`) : /\.tsx?$/.test(entry.name) ? [`${dir}/${entry.name}`] : []));
  const sources = dataFiles("data").filter((file) => !file.startsWith("data/activities/starpath/ground/") && !file.endsWith("practice-task.ts")).map((file) => [file, fs.readFileSync(file, "utf8")] as const);
  for (const [kind, card] of Object.entries(ONE_TRY_CARDS)) {
    assert(renderer.includes(`<${card} key={k} task={t} onComplete={onC} onWrong={onW} />`), `${card} never reports a wrong try.`);
    for (const [file, source] of sources) assert(!source.includes(`"${kind}"`), `${file} uses ${kind}, so the Ground wrong-try change reaches another level.`);
  }
  for (const [lessonId, content] of Object.entries(GROUND_LESSON_CONTENT)) {
    const set = content.createTaskSet!();
    for (const activity of set.activities) {
      const t = activity() as unknown as Loose;
      if (t.kind in ONE_TRY_CARDS) assert(String((t.feedback as { wrong?: string } | undefined)?.wrong ?? "").trim(), `${lessonId} ${t.kind} has no wrong-answer line.`);
    }
  }
}

// The Shape Builder and Match the Build cards.
{
  const builder = fs.readFileSync("components/starpath/StarpathShapeBuilderCards.tsx", "utf8");
  const between = (from: string, to: string) => builder.slice(builder.indexOf(`export function ${from}(`), builder.indexOf(`export function ${to}(`));
  // G6: pieces drag into "Your build" (and still tap), and a decoy shakes before the wrong-answer sheet.
  const shapeBuilder = between("StarpathShapeBuilderCard", "StarpathBuildShapeIdentifyCard");
  assert(shapeBuilder.includes("<DragPiece") && shapeBuilder.includes('data-drop-target="your-build"'), "Shape Builder pieces cannot be dragged into Your build.");
  assert(shapeBuilder.includes("onWrong(option.shape)"), "A Shape Builder decoy never reports a wrong try.");
  // G4: Match the Build shows the shape plan and hides the options' names (no label, no read-aloud).
  const buildMatch = between("StarpathBuildMatchCard", "StarpathSpaceMuseumCard");
  assert(buildMatch.includes("<ShapePlan") && !buildMatch.includes("<BuildObjectVisual objectId={task.objectId}"), "Match the Build shows the finished model instead of the shape plan.");
  assert(!/OptionReadAloudButton|\.label\b|ObjectOptions/.test(buildMatch), "Match the Build names its options.");
  assert(buildMatch.includes("piecesOnly"), "Match the Build draws details the shape plan does not count.");
}

// Across weeks: a Voyage Quiz never repeats a question from another week's quiz.
{
  const IGNORED = new Set(["id", "target", "colour", "scale", "correctOptionId", "correctId", "oddOptionId", "targetId", "feedback", "speakText"]);
  const strip = (key: string, value: unknown): unknown => (IGNORED.has(key) ? undefined : key === "options" && Array.isArray(value) ? value.map((entry) => JSON.stringify(entry, strip)).sort() : value);
  const seen = new Map<string, string>();
  for (let week = 1; week <= 7; week += 1) {
    getStarpathQuizTasks("ground", week)!.forEach((task, index) => {
      const look = JSON.stringify(task, strip);
      const earlier = seen.get(look);
      assert(!earlier || earlier.startsWith(`Week ${week} `), `Week ${week} quiz Q${index + 1} repeats ${earlier}.`);
      if (!earlier) seen.set(look, `Week ${week} quiz Q${index + 1}`);
    });
  }
}

console.log(`Ground Starpath generated lessons and quizzes: ${checks} sampled questions pass (choices, odd one out, positions, spoken answers).`);
