import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { GroundCountCheck } from "../data/activities/year1/practice-task";
import { NUMBER_NEXUS_ASSESSMENT_BLUEPRINTS } from "../data/assessments/numberNexusAssessmentBlueprint";
import { generatePrepWeek4Task, resetPrepWeek4TaskSessionState } from "../data/activities/prep/week4";
import { generatePrepWeek7Task, resetPrepWeek7TaskSessionState } from "../data/activities/prep/week7";
import { generatePrepWeek9Task, resetPrepWeek9TaskSessionState } from "../data/activities/prep/week9";
import { generatePrepWeek10Task, resetPrepWeek10TaskSessionState } from "../data/activities/prep/week10";
import { generatePrepWeek11Task, resetPrepWeek11TaskSessionState } from "../data/activities/prep/week11";
import { PROGRAMS_BY_YEAR } from "../data/programs";

const ground = NUMBER_NEXUS_ASSESSMENT_BLUEPRINTS.find((blueprint) => blueprint.level === 0);
assert(ground);

const scopedCodes = ["AC9MFN02", "AC9MFN05", "AC9MFN06", "AC9MFA01"];
for (const code of scopedCodes) {
  assert.equal(
    ground.descriptors.find((descriptor) => descriptor.code === code)?.curriculumMapping.implementationStatus,
    "aligned",
    `${code} must be aligned before Phase N1 can pass.`,
  );
}

const prepWeeks = PROGRAMS_BY_YEAR.Prep;
const expectedWeekCodes: Record<number, string> = {
  4: "AC9MFN02",
  9: "AC9MFN05",
  10: "AC9MFN06",
  11: "AC9MFA01",
};
for (const [weekNumber, code] of Object.entries(expectedWeekCodes)) {
  const week = prepWeeks.find((item) => item.week === Number(weekNumber));
  assert(week?.curriculum.includes(code as never), `Ground Week ${weekNumber} must carry ${code}.`);
  assert(week?.lessons.every((lesson) => lesson.curriculum.includes(code as never)), `Every Ground Week ${weekNumber} lesson must carry ${code}.`);
}

resetPrepWeek4TaskSessionState();
for (const lesson of [1, 2, 3]) {
  for (let index = 0; index < 60; index += 1) {
    const task = generatePrepWeek4Task(`y0-w4-l${lesson}`, "hard");
    const values = [
      "targetNumber" in task ? task.targetNumber : undefined,
      "shownQuantity" in task ? task.shownQuantity : undefined,
      "shownSecondQuantity" in task ? task.shownSecondQuantity : undefined,
    ].filter((value): value is number => typeof value === "number");
    assert(values.length > 0, `Week 4 lesson ${lesson} generated a task without a quantity.`);
    assert(values.every((value) => value >= 1 && value <= 5), `Week 4 lesson ${lesson} exceeded the AC9MFN02 subitising boundary: ${values.join(", ")}`);
  }
}

// G2 (Sean, 29 Dec): Week 7 teaches teens as 10 and some more, so it never splits 20.
resetPrepWeek7TaskSessionState();
let tenAndMore = 0;
for (const lesson of [1, 2, 3]) {
  for (let index = 0; index < 300; index += 1) {
    const task = generatePrepWeek7Task(`y0-w7-l${lesson}`, (["easy", "medium", "hard"] as const)[index % 3]);
    const prompt = "prompt" in task ? String(task.prompt) : "";
    assert(!/how many more to make 20/i.test(prompt), `Week 7 lesson ${lesson} still asks "${prompt}".`);
    const teen = /^Ten and how many more make (\d+)\?$/.exec(prompt);
    if (!teen || task.kind !== "groundMatch") continue;
    const whole = Number(teen[1]);
    assert(whole >= 11 && whole <= 19, `Week 7 "${prompt}" is not a teen number.`);
    assert.equal(task.targetNumber, whole - 10, `Week 7 "${prompt}" marks the wrong number.`);
    assert.equal(task.shownQuantity, whole, `Week 7 "${prompt}" shows the wrong collection.`);
    assert.equal(task.options.find((option) => option.id === task.correctOptionId)?.numeral, whole - 10, `Week 7 "${prompt}" marks the wrong tile.`);
    tenAndMore += 1;
  }
}
assert(tenAndMore > 0, 'Week 7 never asks "Ten and how many more make ...?".');

/** GN-10 / GN-11: the "How many?" step has three different tiles, one right, and the right one moves. */
function assertCountCheck(label: string, check: GroundCountCheck | undefined, answer: number, slots: Set<number>) {
  assert(check, `${label} has no "How many?" step.`);
  assert.equal(check.answer, answer, `${label} "How many?" answer is wrong.`);
  assert.equal(check.options.length, 3, `${label} "How many?" needs three tiles.`);
  assert.equal(new Set(check.options).size, 3, `${label} "How many?" repeats a tile.`);
  assert(check.options.every((value) => Number.isInteger(value) && value >= 0), `${label} "How many?" has a bad tile.`);
  slots.add(check.options.indexOf(answer));
}

resetPrepWeek9TaskSessionState();
for (const lesson of [1, 2, 3]) {
  const seen = new Set<string>();
  const slots = new Set<number>();
  for (let index = 0; index < 60; index += 1) {
    const task = generatePrepWeek9Task(`y0-w9-l${lesson}`, "hard");
    assert.equal(task.kind, "groundFoundation");
    assert(task.mode === "add_to" || task.mode === "take_away" || task.mode === "which_change");
    seen.add(task.mode);
    if (task.mode === "add_to") {
      assert(task.start > 0 && task.change > 0 && task.start + task.change <= 10);
      assert.equal(task.countCheck?.prompt, "How many now?");
      assertCountCheck(`W9 L${lesson} add`, task.countCheck, task.start + task.change, slots);
    }
    if (task.mode === "take_away") {
      assert(task.change > 0 && task.change < task.total && task.total <= 10);
      assert.equal(task.countCheck?.prompt, "How many are left?");
      assertCountCheck(`W9 L${lesson} take`, task.countCheck, task.total - task.change, slots);
    }
    if (task.mode === "which_change") {
      assert(task.before !== task.after && task.before > 0 && task.after > 0 && Math.max(task.before, task.after) <= 10, "W9 L3 'What changed?' needs a real change.");
      assert.equal(task.prompt, "Did more come or did some go?");
    }
  }
  assert.equal(slots.size, 3, `W9 L${lesson} "How many?" answer sits in the same tile every time.`);
  if (lesson === 1) assert.deepEqual([...seen], ["add_to"]);
  if (lesson === 2) assert.deepEqual([...seen], ["take_away"]);
  if (lesson === 3) assert.deepEqual([...seen].sort(), ["add_to", "take_away", "which_change"]);
}

resetPrepWeek10TaskSessionState();
for (const lesson of [1, 2, 3]) {
  const seen = new Set<string>();
  const slots = new Set<number>();
  for (let index = 0; index < 60; index += 1) {
    const task = generatePrepWeek10Task(`y0-w10-l${lesson}`, "hard");
    assert.equal(task.kind, "groundFoundation");
    assert(task.mode === "equal_share" || task.mode === "equal_group");
    seen.add(task.mode);
    if (task.mode === "equal_share") {
      assert.equal(task.total % task.groups, 0);
      assert.match(task.prompt, /teams/);
      assert.equal(task.countCheck?.prompt, "How many in each team?");
      assertCountCheck(`W10 L${lesson} share`, task.countCheck, task.total / task.groups, slots);
    }
    if (task.mode === "equal_group") {
      assert.equal(task.total % task.groupSize, 0);
      assert.equal(task.countCheck?.prompt, "How many groups?");
      assertCountCheck(`W10 L${lesson} group`, task.countCheck, task.total / task.groupSize, slots);
    }
  }
  assert.equal(slots.size, 3, `W10 L${lesson} "How many?" answer sits in the same tile every time.`);
  if (lesson === 1) assert.deepEqual([...seen], ["equal_share"]);
  if (lesson === 2) assert.deepEqual([...seen], ["equal_group"]);
  if (lesson === 3) assert.deepEqual([...seen].sort(), ["equal_group", "equal_share"]);
}

const foundationCardSource = fs.readFileSync(path.join(process.cwd(), "components/ground/GroundFoundationTaskCard.tsx"), "utf8");
assert(foundationCardSource.includes("data-ground-count-check") && foundationCardSource.includes("answerCount("), "Ground hands-on card does not ask the \"How many?\" step.");
assert(foundationCardSource.includes("TAP_CLICK_MS"), "A tapped take-away piece can be put straight back by the tap's own click.");
assert(foundationCardSource.includes('"Team" : "Group"'), "Sharing boxes are not labelled Team 1, Team 2 to match the prompt.");

resetPrepWeek11TaskSessionState();
for (const lesson of [1, 2, 3]) {
  for (let index = 0; index < 60; index += 1) {
    const task = generatePrepWeek11Task(`y0-w11-l${lesson}`, "hard");
    assert.equal(task.kind, "groundFoundation");
    if (lesson === 1) {
      assert.equal(task.mode, "identify_pattern");
      assert(task.options.some((option) => option.join("|") === task.answer.join("|")));
      assert(task.sequence.length > task.answer.length);
    } else if (lesson === 2) {
      assert.equal(task.mode, "continue_pattern");
      assert.equal(task.sequence.at(-1), "?");
      assert(task.options.includes(task.answer));
    } else {
      assert.equal(task.mode, "create_pattern");
      assert(task.repeatUnit.length >= 2);
      assert(task.repeats >= 2);
    }
  }
}

console.log("Number Nexus Curriculum Completion Phase N1 passed and remains frozen: AC9MFN02, AC9MFN05, AC9MFN06 and AC9MFA01 lesson coverage is aligned, bounded and repeatedly solvable. Weekly quizzes remain outside this audit.");
