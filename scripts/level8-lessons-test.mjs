import { LEVEL8_PROGRAMS } from "../data/activities/level8/program.ts";
import assert from "node:assert/strict";
import { statSync, readFileSync } from "node:fs";
import { level8DemoHref, level8Background } from "../lib/level8-routes.ts";
import { tossTwoCoins, sampleCyclists } from "../lib/level8-investigations.ts";
import {
  LEVEL8_FACTORIES,
  level8Question,
  level8Quiz,
} from "../data/activities/level8/questions.ts";
import { LEVEL8_WEEK_COUNTS } from "../lib/level8-config.ts";
import { getLessonQuestionFingerprint } from "../data/activities/year2/lessonEngine.ts";
import { LEVEL8_TEACHING, level8TeachingGuide } from "../data/activities/level8/teaching/index.ts";
import { generateLevel8Question, isLevel8GuideExample } from "../data/activities/level8/practice.ts";
import { branchTreeLayout } from "../data/activities/level8/chance-visual.ts";
import { aOrAn, joinWorking, markRoundedResults } from "../data/activities/level8/shared.ts";
import { stripAnswerUnit } from "../lib/level7-answer.ts";
import {
  markLevel7Answer,
  level7Answer,
  level7SimplificationTip,
  scalarAnswer,
} from "../lib/level7-answer.ts";
import {
  isLessonQuestionSafe,
  isPracticeTaskSafe,
} from "../lib/task-safety.ts";
let count = 0,
  typed = 0;
for (const [realm, factories] of Object.entries(LEVEL8_FACTORIES)) {
  assert.equal(factories.length, LEVEL8_WEEK_COUNTS[realm] * 3);
  for (let week = 1; week <= LEVEL8_WEEK_COUNTS[realm]; week++) {
    for (let lesson = 1; lesson <= 3; lesson++) {
      const plan = LEVEL8_PROGRAMS[realm][week - 1].lessons[lesson - 1];
      for (let seed = 0; seed < 50; seed++) {
        const q = level8Question(realm, week, lesson, seed * 7919 + 17);
        const label = `${realm} w${week} l${lesson} seed${seed}`;
        assert(isLessonQuestionSafe(plan.activities[0], q), label + " unsafe");
        const spec = level7Answer(q);
        if (spec) {
          assert(
            markLevel7Answer(spec, q.answer),
            label + " rejects own answer",
          );
          typed++;
        } else
          assert(
            q.options.length >= 2 && q.options.includes(q.answer),
            label + " choices",
          );
        if (spec?.kind === "list")
          assert.equal(spec.labels.length, q.answer.split(",").length, label);
        assert(q.prompt.length < 310, label + " excessive reading");
        count++;
      }
    }
    if (week === LEVEL8_WEEK_COUNTS[realm]) {
      assert.throws(() => level8Quiz(realm, week));
      continue;
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const quiz = level8Quiz(realm, week, attempt);
      assert.equal(quiz.length, 15);
      for (let lesson = 1; lesson <= 3; lesson++)
        assert.equal(quiz.filter((q) => q.lessonTag === lesson).length, 5);
      assert.equal(
        new Set(
          quiz.map((q) =>
            JSON.stringify([
              q.prompt,
              q.cave7Visual,
              q.measurement8Visual,
              q.number8Visual,
              q.algebra8Visual,
              q.chance8Visual,
              q.space8Visual,
            ]),
          ),
        ).size,
        15,
      );
      for (const q of quiz)
        assert(
          isPracticeTaskSafe({
            kind: "level8Question",
            realm,
            question: q,
            prompt: q.prompt,
            speakText: q.prompt,
            answer: q.answer,
            options: q.options,
            feedback: { correct: q.explanation, wrong: q.explanation },
          }),
        );
    }
  }
}
const fraction = {
  kind: "fraction",
  expected: "1/2",
  prompt: "What fraction?",
};
assert(markLevel7Answer(fraction, "2/4"));
assert(level7SimplificationTip(fraction, "2/4"));
assert(!markLevel7Answer(fraction, "1/3"));
// Algebra form checks: equivalent is not enough when a question asks to expand or factorise.
const expandedSpec = { kind: "expression", expected: "6x + 15", prompt: "Expand 3(2x + 5).", format: "expanded" };
assert(markLevel7Answer(expandedSpec, "15+6x"));
assert(!markLevel7Answer(expandedSpec, "3(2x+5)"));
assert(!markLevel7Answer(expandedSpec, "4x+2x+15"));
const factorisedSpec = { kind: "expression", expected: "6(2x + 3)", prompt: "Factorise 12x + 18 fully.", format: "factorised" };
assert(markLevel7Answer(factorisedSpec, "6(3+2x)"));
assert(!markLevel7Answer(factorisedSpec, "3(4x+6)"));
assert(!markLevel7Answer(factorisedSpec, "12x+18"));
console.log(
  `${count} generated questions checked; ${Math.round((typed / count) * 100)}% constructed responses; all 60 weekly quizzes checked across 3 attempts.`,
);

// Independently recompute representative answers rather than just round-tripping the key.
for (let seed = 1; seed <= 40; seed++) {
  const fractionQuestion = level8Question("number", 6, 1, seed);
  const parts = fractionQuestion.prompt.match(
    /Calculate (\d+)\/(\d+) ([−+]) (\d+)\/(\d+)/,
  );
  // Week 6 Lesson 1 mixes several question forms; recompute the plain a/b ± c/d ones.
  if (parts && /^Calculate \d+\/\d+ [−+] \d+\/\d+\.$/.test(fractionQuestion.prompt)) {
    const [, a, b, op, c, d] = parts;
    const expected =
      Number(a) / Number(b) + ((op === "−" ? -1 : 1) * Number(c)) / Number(d);
    assert(markLevel7Answer(level7Answer(fractionQuestion), String(expected)));
  }
  // Space Week 3 Lesson 3 mixes forms; recompute the triangle pairs with an unknown side x.
  const missing = level8Question("space", 3, 3, seed);
  const [small, large] = missing.space8Visual?.polygons ?? [];
  const hidden = large?.sideLabels?.indexOf("x") ?? -1;
  if (small?.points.length === 3 && hidden > 0)
    assert(
      Math.abs(
        Number(missing.answer) -
          (Number(small.sideLabels[hidden]) * Number(large.sideLabels[0])) /
            Number(small.sideLabels[0]),
      ) < 0.01,
    );
  // Every 3D coordinate answer in Space Week 7 Lesson 1 is entered as x, y, z.
  const coords = level8Question("space", 7, 1, seed);
  if (coords.answerSpec?.kind === "list")
    assert.deepEqual(coords.answerSpec.labels, ["x", "y", "z"]);
}
assert(
  typed / count >= 0.8 && typed / count <= 0.9,
  "Keep 80–90% of the bank as constructed responses",
);

let coin = 0;
const sequence = [0, 0, 0, 1, 1, 0, 1, 1];
assert.deepEqual(tossTwoCoins(4, () => sequence[coin++]).counts, [1, 1, 1, 1]);
assert.equal(
  sampleCyclists(100, () => 0.5),
  40,
);
assert.throws(() => sampleCyclists(101));
console.log(
  "PASS independent fraction, similarity, coordinate and experiment checks.",
);

for (const realm of Object.keys(LEVEL8_WEEK_COUNTS)) {
  const bytes = statSync(
    new URL("../public" + level8Background(realm), import.meta.url),
  ).size;
  assert(bytes > 10000 && bytes < 400000, realm + " optimised background");
  assert(level8DemoHref(realm, 1, 1).includes(`lessonId=y8-${realm}-w1-l1`));
  assert(
    level8DemoHref(realm, LEVEL8_WEEK_COUNTS[realm], "quiz").includes(
      "form=posttest",
    ),
  );
}
for (const route of ["lesson", "week", "quiz"]) {
  const source = readFileSync(
    new URL(
      `../app/demo-review/volcano/[realm]/${route}/page.tsx`,
      import.meta.url,
    ),
    "utf8",
  );
  assert(
    source.includes("getServerStarpathAccess"),
    route + " server demo access",
  );
  assert(source.includes("<DemoGate>"), route + " isolated demo identity");
}
console.log(
  "PASS six optimised backgrounds, final post-test links and server demo gates.",
);

// GST questions must supply their rate: no local tax knowledge is assumed.
const gstForms = new Set();
let picturedMeal;
for (let seed = 0; seed < 2000; seed++) {
  const q = level8Question("number", 10, 2, seed * 7919 + 17);
  assert(q.prompt.includes("10% GST"), `GST rate missing: ${q.prompt}`);
  const form = q.prompt.startsWith("A meal") ? "meal" : q.prompt.startsWith("An item") ? "reverse-error" : q.prompt.startsWith("A cricket") ? "inclusive" : q.prompt.startsWith("A hair") ? "exclusive" : "table";
  gstForms.add(form);
  if (form !== "meal") continue;
  const inclusive = Number(q.prompt.match(/\$([\d.]+)/)[1]);
  const before = Math.round(inclusive / 1.1 * 100) / 100;
  const tax = Math.round((inclusive - before) * 100) / 100;
  assert.equal(Number(q.answer), tax);
  assert(q.steps.some(step => step.includes("÷ 1.1")), "Explain the reverse operation");
  assert(q.steps.some(step => step.includes("Subtract it from the total")), "Show how to find the included GST");
  if (inclusive === 132) picturedMeal = q;
}
assert.equal(gstForms.size, 5, "Exercise all five GST question forms");
assert(picturedMeal, "Reproduce the user's $132 meal");
assert.equal(picturedMeal.answer, "12");
assert(markLevel7Answer(level7Answer(picturedMeal), "12"));
assert(!markLevel7Answer(level7Answer(picturedMeal), "13.2"));
console.log("PASS: all five GST variants state 10%; inclusive-tax working and the $132 → $12 marking regression checked.");

// Cover every Measurement form, not just whichever variant the lesson seed picks.
await import("./measurement8-visuals-test.mjs");

// Review all other realms at form level, including random branches.
await import("./level8-realm-visuals-test.mjs");

// Worked steps never chain into a false equation, and a prompt's answer-form instruction is marked.
assert.equal(joinWorking(["Area: 4.8 × 4.3 = 20.64 m².", "× $41 = $846.24."]), "Area: 4.8 × 4.3 = 20.64 m². 20.64 m² × $41 = $846.24.");
assert.equal(joinWorking(["Brackets first: 6 × 12", "= 72 cubes."]), "Brackets first: 6 × 12 = 72 cubes.");
assert.equal(joinWorking(["b ≠ 0.", "−5 = −5/1."]), "b ≠ 0. −5 = −5/1.");
let formChecks = 0;
for (const realm of Object.keys(LEVEL8_FACTORIES)) {
  for (let week = 1; week <= LEVEL8_WEEK_COUNTS[realm]; week++) {
    for (let lesson = 1; lesson <= 3; lesson++) {
      for (let seed = 0; seed < 120; seed++) {
        const q = level8Question(realm, week, lesson, seed * 104729 + 3);
        const spec = q.answerSpec;
        if (!spec || (spec.kind !== "fraction" && spec.kind !== "number")) continue;
        const label = `${realm} w${week} l${lesson}: ${q.prompt}`;
        const value = scalarAnswer(q.answer) ?? NaN;
        if (spec.kind === "fraction" && /simplest form/i.test(q.prompt)) {
          formChecks++;
          assert.equal(spec.format, "simplest", label);
          const [n, d] = q.answer.split("/").map(Number);
          if (d) assert.equal(markLevel7Answer(spec, `${n * 2}/${d * 2}`), false, `${label} accepts an unsimplified fraction`);
        }
        if (/\b(?:give|write)\b[^.?]*\bas a fraction\b|\bgive a fraction\b|simplest form/i.test(q.prompt) && q.answer.includes("/") && Number.isFinite(value) && String(value).length < 9) {
          formChecks++;
          assert.equal(markLevel7Answer(spec, String(value)), false, `${label} accepts the decimal ${value}`);
        }
        if (/\bas a decimal\b|\bgive a decimal\b/i.test(q.prompt) && !Number.isInteger(value)) {
          formChecks++;
          assert.equal(markLevel7Answer(spec, `${Math.round(value * 1000)}/1000`), false, `${label} accepts a fraction`);
        }
      }
    }
  }
}
assert(formChecks > 400, `only ${formChecks} answer-form checks ran`);
console.log(`PASS: ${formChecks} answer-form instructions enforced; worked steps join without false equations.`);

// Rounded results are written with ≈; exact results, fractions and non-arithmetic keep "=".
assert.equal(markRoundedResults("Two semicircles make one circle: π × 50 = 157.08 m."), "Two semicircles make one circle: π × 50 ≈ 157.08 m.");
assert.equal(markRoundedResults("Mean = 82 ÷ 9 = 9.11."), "Mean = 82 ÷ 9 ≈ 9.11.");
assert.equal(markRoundedResults("Area: 4.8 × 4.3 = 20.64 m²."), "Area: 4.8 × 4.3 = 20.64 m².");
assert.equal(markRoundedResults("3/2 × 1/3 = 1/2."), "3/2 × 1/3 = 1/2.");
assert.equal(markRoundedResults("x² = 7² + 11² = 170."), "x² = 7² + 11² = 170.");
assert.equal(markRoundedResults("π × 50 = 150 m."), "π × 50 = 150 m.", "a wrong value is not disguised as an approximation");
// A weekly quiz never shows the same wording twice: the fixed attempts, then many retry rounds
// (retries use large random attempt numbers), with Measurement Week 2 checked over 600 rounds.
const retryRound = (round) => 1 + ((round * 2654435761) % 2_000_000_000);
for (const [quizRealm, weeks] of Object.entries(LEVEL8_WEEK_COUNTS)) {
  for (let week = 1; week < weeks; week++) {
    const rounds = quizRealm === "measurement" && week === 2 ? 600 : 40;
    for (const attempt of [...Array(12).keys(), ...Array.from({ length: rounds }, (_, round) => retryRound(round))]) {
      const prompts = level8Quiz(quizRealm, week, attempt).map((q) => q.prompt);
      assert.equal(new Set(prompts).size, prompts.length, `${quizRealm} week ${week} attempt ${attempt} repeats a prompt`);
    }
  }
}
// Lessons treat identical wording as a repeat whatever the numbers in the picture, as the quizzes do;
// the rule is Level 8's alone, so other levels still tell such questions apart by their numbers.
{
  const level8Activity = LEVEL8_PROGRAMS.measurement[0].lessons[0].activities[0];
  const otherActivity = { ...level8Activity, config: { mode: "y7_w1_l1_fast_thinking" } };
  const circle = (answer) => ({ kind: "multiple_choice", prompt: "Find the area of this circle.", answer, options: [answer] });
  const key = (activity, q) => getLessonQuestionFingerprint(activity, q).fingerprint;
  assert.equal(key(level8Activity, circle("12")), key(level8Activity, circle("50")));
  assert.notEqual(key(otherActivity, circle("12")), key(otherActivity, circle("50")));
}
// Dollar rates accept "$5/kg", "5/kg" and "5 $/kg".
for (const typed of ["$5/kg", "5/kg", "5 $/kg", "5"]) assert.equal(stripAnswerUnit({ kind: "number", expected: "5", prompt: "", unit: "$/kg" }, typed), "5", typed);
console.log("PASS: rounded results use ≈; quizzes and lessons never repeat a prompt; dollar-rate units are accepted.");
// A question that names its own options (Report A/B, pair A/B, two runners) must not always
// give the same one: students learn "it's always B" instead of the skill.
{
  const answers = new Map();
  for (const [realm, weeks] of Object.entries(LEVEL8_WEEK_COUNTS))
    for (let week = 1; week <= weeks; week++)
      for (let lesson = 1; lesson <= 3; lesson++)
        for (let seed = 0; seed < 300; seed++) {
          const q = level8Question(realm, week, lesson, seed * 7907 + 11);
          const named = /^(?:(?:Report|Pair|Batch|Group) [A-Z]\b|[A-Z]$)/.test(q.answer) ||
            (q.options.length > 1 && q.options.every((o) => /^[A-Z][a-z]+$/.test(o) && q.prompt.includes(o)));
          // A grid estimate must say how partial squares count, or several answers are defensible.
          if (/partial squares/.test(q.prompt)) assert(/half/i.test(q.prompt), `${realm} w${week} l${lesson}: partial squares without a counting rule: ${q.prompt}`);
          if (!named) continue;
          // The opening words identify the question form even when its options swap places.
          const stem = `${realm} w${week} l${lesson}: ${q.prompt.replace(/[−-]?\d[\d.,]*/g, "#").split(" ").slice(0, 6).join(" ")}`;
          const seen = answers.get(stem) ?? answers.set(stem, []).get(stem);
          seen.push(q.answer.replace(/\d+/g, "#"));
        }
  const fixed = [...answers].filter(([, seen]) => seen.length >= 20 && new Set(seen).size === 1);
  assert.deepEqual(fixed.map(([stem]) => stem), [], "a named-option question always has the same answer");
}
console.log("PASS: named-option answers vary between seeds; grid estimates say how to count partial squares.");
// Skill guides name congruence tests the way the practice choices do (SSS, SAS, AAS, RHS), so a
// guide answer never names a test that students cannot then choose.
for (const guide of LEVEL8_TEACHING.space.flat()) {
  const text = [guide.example?.answer ?? "", ...guide.steps].join(" ");
  assert(!/^ASA|\b(?:by|giving) ASA\b/.test(text), `space guide names ASA as the test: ${guide.example?.prompt ?? guide.idea}`);
}
console.log("PASS: Space guides use the congruence test names offered in practice.");
// "x of n ... y of m": a percentage-point difference that is not exact must say how to round,
// or a student's more precise answer (46.67 for 46.7) is marked wrong.
for (const week of [2, 10]) for (let seed = 0; seed < 300; seed++) {
  const q = level8Question("statistics", week, week === 2 ? 2 : 1, seed * 7907 + 11);
  const m = q.prompt.match(/(\d+) of (\d+) people .* (\d+) residents, (\d+) said so/);
  if (!m) continue;
  const [a1, n1, n2, a2] = m.slice(1).map(Number), exact = (100 * a1) / n1 - (100 * a2) / n2;
  if (Math.abs(exact - Number(q.answer)) > 1e-9) assert.match(q.prompt, /decimal place/, q.prompt);
}
console.log("PASS: rounded percentage-point answers say how to round.");
// Branch trees are drawn at most maxHeight px tall and at most 576 px wide. Their 13-unit labels must
// render at 11 px or more, so a 25-path tree is never squeezed into an unreadable strip.
{
  const trees = [];
  for (let week = 1; week <= LEVEL8_WEEK_COUNTS.chance; week++)
    for (let lesson = 1; lesson <= 3; lesson++) {
      const guide = level8TeachingGuide("chance", week, lesson);
      if (guide.example.chance8Visual) trees.push([`guide w${week} l${lesson}`, guide.example.chance8Visual]);
      for (let seed = 0; seed < 200; seed++) {
        const q = level8Question("chance", week, lesson, seed * 7907 + 11);
        if (q.chance8Visual) trees.push([`w${week} l${lesson}`, q.chance8Visual]);
      }
    }
  for (const [where, v] of trees.filter(([, v]) => v.kind === "branchTree")) {
    const { width, height, maxHeight } = branchTreeLayout(v), scale = Math.min(576 / width, maxHeight / height);
    assert(13 * scale >= 11, `chance ${where}: tree labels render at ${(13 * scale).toFixed(1)} px`);
  }
}
console.log("PASS: Chance branch-tree labels stay readable.");
// "a" or "an" follows how a number is read aloud: "an $80 fee", "an 8.5 m pipe", "an $18,000 car".
for (const [text, expected] of [["8 h", "an 8 h"], ["$80", "an $80"], ["11.7 m", "an 11.7 m"], ["$18,000", "an $18,000"], ["800 km", "an 800 km"], ["110 km", "a 110 km"], ["$1,100", "a $1,100"], ["2 h", "a 2 h"], ["$11,500", "an $11,500"]])
  assert.equal(aOrAn(text), expected, text);
assert.equal(aOrAn("$825", true), "An $825");
for (const [realm, weeks] of Object.entries(LEVEL8_WEEK_COUNTS))
  for (let week = 1; week <= weeks; week++)
    for (let lesson = 1; lesson <= 3; lesson++)
      for (let seed = 0; seed < 300; seed++) {
        const q = level8Question(realm, week, lesson, seed * 7907 + 11);
        for (const [, article, number] of q.prompt.matchAll(/\b(an?) (\$?\d[\d.,]*)/gi))
          assert.equal(article.toLowerCase(), aOrAn(number).split(" ")[0], `${realm} w${week} l${lesson}: ${q.prompt}`);
      }
console.log("PASS: a/an before numbers follows how they are read aloud.");
// Large numbers in a prompt use en-AU separators ("14,400 cm²", "16,000 visitors"), like the rest of Level 8.
for (const [realm, weeks] of Object.entries(LEVEL8_WEEK_COUNTS))
  for (let week = 1; week <= weeks; week++)
    for (let lesson = 1; lesson <= 3; lesson++)
      for (let seed = 0; seed < 300; seed++) {
        const { prompt } = level8Question(realm, week, lesson, seed * 7907 + 11);
        assert.doesNotMatch(prompt, /(?<![\d.,])\d{5,}(?![\d.,])/, `${realm} w${week} l${lesson}: ${prompt}`);
      }
console.log("PASS: large numbers in prompts have thousands separators.");
// In the default 3D view a raised point with x = y is drawn on the z-axis line, so (3, 3, 3) reads as
// (0, 0, 2). Space never draws one.
for (let week = 1; week <= LEVEL8_WEEK_COUNTS.space; week++)
  for (let lesson = 1; lesson <= 3; lesson++)
    for (let seed = 0; seed < 300; seed++) {
      const q = level8Question("space", week, lesson, seed * 7907 + 11), grid = q.space8Visual?.space;
      if (!grid) continue;
      for (const p of [grid.point, ...(grid.extraPoints ?? []).map((e) => e.point), ...(grid.path ?? [])].filter(Boolean))
        assert(!(p.z > 0 && p.x > 0 && p.x === p.y), `space w${week} l${lesson}: (${p.x}, ${p.y}, ${p.z}) is drawn on the z-axis: ${q.prompt}`);
    }
console.log("PASS: raised 3D points are never drawn on the z-axis line.");
// A student has just read the skill guide's worked example, so practice never serves it again.
{
  let state = 20261230;
  const realRandom = Math.random;
  Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (const weeks of Object.values(LEVEL8_PROGRAMS))
    for (const { lessons } of weeks)
      for (const lesson of lessons) {
        const { example } = level8TeachingGuide(lesson.id.split("-")[1], lesson.week, lesson.lesson);
        for (let i = 0; i < 300; i++) assert(!isLevel8GuideExample(generateLevel8Question(null, lesson), example), `${lesson.id} practice repeated its guide example`);
      }
  Math.random = realRandom;
}
console.log("PASS: practice never repeats a skill guide's worked example.");
// Decisions of 31 Dec 2026. A quiz never asks two questions in a row that share a device (dice, a spinner, cards, coins
// or a bag), whether the prompt names it, implies it ("the next roll") or only the picture names it ("Two spinners");
// Starpath's Week 2 "Which test?" questions each have a different test as the answer; a move that keeps a measure
// (the answer is the number in the question) is asked once per quiz.
{
  // The devices are read here from the question itself, not from the quiz's own helper, so the check cannot share its gaps.
  const devices = {
    cards: /\b(?:cards?|deck)\b/i,
    dice: /\b(?:die|dice|rolls?|rolled)\b|\ban? [1-6] (?:has come|comes|came) up\b/i,
    spinner: /\b(?:spinners?|spins?|spun)\b/i,
    coins: /\b(?:coins?|toss(?:es|ed)?|heads?|tails?)\b/i,
    bag: /\b(?:bags?|counters?)\b/i,
  };
  const pictureWords = (v) => (v ? [v.title, v.kind, v.firstLabel, v.secondLabel, v.rowLabel, v.colLabel, ...(v.stages ?? []).map((s) => s.label)] : []);
  const devicesOf = (q) => {
    const text = [q.prompt, q.cave7Visual?.title, ...pictureWords(q.chance8Visual)].filter((w) => typeof w === "string").join(" ");
    return Object.keys(devices).filter((name) => devices[name].test(text));
  };
  assert.deepEqual(devicesOf({ prompt: "Which tree matches “spin a spinner with 4 sections, then toss a coin”?" }), ["spinner", "coins"]);
  assert.deepEqual(devicesOf({ prompt: "How many outcomes on this tree have a total greater than 4?", chance8Visual: { kind: "tree", title: "Two spinners", firstLabel: "Spinner A", secondLabel: "Spinner B" } }), ["spinner"]);
  assert.deepEqual(devicesOf({ prompt: "What is the experimental probability of exactly one head?", cave7Visual: { kind: "table", title: "Two-coin experiment" } }), ["coins"]);
  assert.deepEqual(devicesOf({ prompt: "Is this statement true? “A 6 has come up three times in a row, so the next roll is less likely to be a 6.”" }), ["dice"]);
  const attempts = [...Array(60).keys(), 1234567, 98765432, 1999999999];
  for (let week = 1; week < LEVEL8_WEEK_COUNTS.chance; week++)
    for (const attempt of attempts) {
      const quiz = level8Quiz("chance", week, attempt), setups = quiz.map(devicesOf);
      for (let i = 1; i < quiz.length; i++) {
        const shared = setups[i].filter((d) => setups[i - 1].includes(d));
        assert(!shared.length, `chance w${week} attempt ${attempt}: questions ${i} and ${i + 1} both use ${shared}: “${quiz[i - 1].prompt}” then “${quiz[i].prompt}”`);
      }
      quiz.forEach((q, i) => assert.equal(q.id, `y8-chance-w${week}-quiz-l${q.lessonTag}-${(i % 5) + 1}`, `chance w${week} attempt ${attempt}: question ids follow the lessons`));
    }
  const tests = new Set();
  for (let attempt = 0; attempt < 12; attempt++) {
    const answers = level8Quiz("space", 2, attempt).filter((q) => /^Which (?:congruence )?test/.test(q.prompt)).map((q) => q.answer);
    assert.equal(new Set(answers).size, answers.length, `space w2 attempt ${attempt}: "Which test?" answers repeat: ${answers}`);
    answers.forEach((a) => tests.add(a));
    for (const week of [1, 3, 4]) {
      const kept = level8Quiz("space", week, attempt).filter((q) => q.experiment === "What a move keeps");
      assert(kept.length <= 1, `space w${week} attempt ${attempt}: ${kept.length} "what a move keeps" questions`);
    }
  }
  assert.equal(tests.size, 4, "Week 2 quizzes use all four congruence tests");
  const cube = level8Question("number", 3, 2, [...Array(400).keys()].find((s) => /small cubes/.test(level8Question("number", 3, 2, s).prompt)));
  assert.equal(cube.number8Visual?.kind, "cubes", "the cube question has its picture in the lesson");
  for (let attempt = 0; attempt < 12; attempt++)
    assert(level8Quiz("number", 3, attempt).every((q) => q.number8Visual?.kind !== "cubes"), "the weekly quiz asks the cube question without its picture");
}
console.log("PASS: quiz questions in a row never share a device; Week 2 'Which test?' answers differ; one kept-measure question per quiz; cube picture in lessons only.");
// Pattern Peaks Week 8 Lesson 3 (decision L8-PP-02, round 2): Mia's and Kai's conjecture tests are drawn in the graph
// lab's own window (x from −5 to 5, y from −10 to 10) with every tested value inside it, and the answer is never a
// number the question prints, so it cannot be copied from the prompt.
{
  let mia = 0, kai = 0;
  for (let seed = 0; seed < 3000; seed++) {
    const q = level8Question("pattern", 8, 3, seed);
    if (!/^(Mia|Kai)'s conjecture/.test(q.prompt)) continue;
    /^Mia/.test(q.prompt) ? mia++ : kai++;
    const g = q.algebra8Visual, answer = Number(String(q.answer).replace("−", "-"));
    assert(g && g.xMin >= -5 && g.xMax <= 5 && g.yMin >= -10 && g.yMax <= 10, `${q.prompt}: graph window ${g?.xMin}..${g?.xMax}, ${g?.yMin}..${g?.yMax}`);
    assert(Math.abs(answer) <= 10 && (g.points ?? []).every((p) => Math.abs(p.y) <= 10), `${q.prompt}: y = ${answer} is off the graph`);
    const printed = (q.prompt.match(/\d+/g) ?? []).map(Number);
    assert(!printed.includes(Math.abs(answer)), `${q.prompt}: the answer ${q.answer} is printed in the question`);
    assert(!q.steps.some((s) => /\b1 × /.test(s)), `${q.prompt}: working multiplies by 1`);
  }
  assert(mia > 50 && kai > 50, `both conjectures are asked (Mia ${mia}, Kai ${kai})`);
}
console.log("PASS: Mia's and Kai's conjecture tests stay in the graph lab's window and never print their answer.");
// Pattern Peaks Week 4 Lesson 3 (decision L8-PP-01): "Is x = k a solution of a(x − b) = c?" is Yes about half the time
// across weekly quizzes (the answer picker's spread of answers must not tilt it).
{
  const bracket = /^Is x = \d+ a solution of \d+\(x − \d+\) = \d+\?$/;
  let yes = 0, all = 0;
  for (let attempt = 0; attempt < 1500; attempt++)
    for (const q of level8Quiz("pattern", 4, attempt)) if (bracket.test(q.prompt)) { all++; if (q.answer === "Yes") yes++; }
  assert(all > 800 && yes / all > 0.45 && yes / all < 0.55, `the bracket substitution check is Yes in ${yes} of ${all} quiz questions`);
  console.log(`PASS: the Week 4 bracket substitution check is Yes in ${yes} of ${all} quiz questions (${((100 * yes) / all).toFixed(1)}%).`);
}
// Starpath Week 9 Lesson 2: the faulty-rule counterexample lists every side in its prompt, so the weekly quiz asks it
// without the lesson's four-triangle picture (help, and taller than the screen); the lesson keeps the picture.
{
  const faulty = (q) => /^A faulty rule only checks/.test(q.prompt);
  const lesson = [...Array(300).keys()].map((seed) => level8Question("space", 9, 2, seed)).filter(faulty);
  assert(lesson.length && lesson.every((q) => q.space8Visual), "the lesson draws the faulty-rule triangles");
  const quiz = [...Array(30).keys()].flatMap((attempt) => level8Quiz("space", 9, attempt)).filter(faulty);
  assert(quiz.length && quiz.every((q) => !q.space8Visual), "the weekly quiz asks the faulty-rule question without its picture");
}
console.log("PASS: the Week 9 faulty-rule question has its picture in lessons only.");
// Measurelands Week 2: a weekly quiz keeps only what an estimate-an-area question needs. The strip questions keep their
// table of lengths without the labelled picture; the grid question, whose prompt gives both counts, keeps its picture
// without the count table. Lessons keep both.
{
  const kind = (p) => (/^A (?:pond|lake) is measured with/.test(p) ? "strips" : /^An outline on a grid covers/.test(p) ? "grid" : null);
  const seen = { strips: 0, grid: 0 };
  for (let attempt = 0; attempt < 30; attempt++)
    for (const q of level8Quiz("measurement", 2, attempt)) {
      const k = kind(q.prompt);
      if (!k) continue;
      seen[k]++;
      if (k === "strips") assert(q.cave7Visual && !q.measurement8Visual, `quiz strips question keeps only its table: ${q.prompt}`);
      else assert(q.measurement8Visual && !q.cave7Visual, `quiz grid question keeps only its picture: ${q.prompt}`);
    }
  assert(seen.strips && seen.grid, "Week 2 quizzes ask the strip and grid questions");
  for (const lesson of [1, 2])
    for (let seed = 0; seed < 400; seed++) {
      const q = level8Question("measurement", 2, lesson, seed * 7919 + 3);
      if (kind(q.prompt)) assert(q.cave7Visual && q.measurement8Visual, `the lesson keeps the picture and the table: ${q.prompt}`);
    }
}
console.log("PASS: Measurelands Week 2 quizzes keep only the table (strips) or the picture (grid); lessons keep both.");

// Must-fix 3a: on a wrong answer the feedback panel narrows a Pattern Peaks lesson card, and the answer box fell
// under the graph, below a 1180 x 820 screen (Week 8 Lesson 3). Lesson graphs keep the answer beside them.
{
  const choice = readFileSync(new URL("../components/activities/MultipleChoiceActivity.tsx", import.meta.url), "utf8");
  assert.match(choice, /besideWhenNarrow=\{renderMode==='lesson'&&questionData\.algebra8Visual\?\.kind==="graph"\}/, "Level 8 lesson graphs must keep the answer beside the graph");
  assert.match(choice, /besideWhenNarrow\?"@md:grid-cols-\[minmax\(0,2fr\)_minmax\(160px,1fr\)\] ":""/, "the narrow beside layout must stay two columns");
}
console.log("PASS: Level 8 lesson graphs keep the answer beside the graph when the feedback panel narrows the card.");
