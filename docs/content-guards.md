# Content guards: quiz–lesson alignment and answer re-computation

Two permanent checks run on every build (`npm run -s prebuild` ends with `npm run qa:content-guards`).
They draw every lesson generator and weekly quiz builder for Ground and Levels 1–8 headlessly, through
the entry points the app uses, with a seeded `Math.random`, so every run sees the same items. No dev server or browser is needed.

| Command | What it does |
|---|---|
| `npm run qa:content-guards` | Both checks, one collection (this is the build gate) |
| `npm run qa:quiz-lesson-alignment` | CHECK 1 only |
| `npm run qa:answer-recompute` | CHECK 2 only |
| `npm run qa:content-guards:baseline` | Rewrite the CHECK 1 baseline from today's findings |
| `npm run qa:content-guards -- --findings path.md` | Also write the full findings list as Markdown |

Options: `--levels 0,5,7`, `--lesson-seeds N` (default 200 draws per lesson slot), `--quiz-builds N` (default 40 builds of each weekly quiz).

## CHECK 1 — qa:quiz-lesson-alignment

Every weekly quiz question, at every level and in every realm, must match its source lesson. The
source lesson is the question's own tag (`lessonTag`, `lessonNumber`, `sourceLessonId`, `lessonId`), or,
for the realm banks that carry none, its slot: questions 1–5 come from Lesson 1, 6–10 from Lesson 2 and 11–15 from Lesson 3, per docs/weekly-quiz-contract.md.
Each question is described on three axes, and each value must be one that the source lesson's generators produce over 200 draws:

- **kind**: the task kind, mode or template;
- **representation**: the picture or card it is shown on;
- **answer form**: typed, choice, number-line placement, ordering or build (drag/place/tap). Lessons and quiz questions that have a hands-on board before the answer list each step, for example `build+typed`. A quiz question matches when every step it has is one the lesson practises.

Each realm has its own adapter, in `scripts/content-guards/features.ts`:

| Realm and levels | kind | representation |
|---|---|---|
| Measurelands, Starpath, Statistica (to Level 6) | task `kind:mode` (or `scene` / `variant`) | task kind plus its display or render and any visual |
| Pattern Peaks (Levels 3–6) | card type (`expression_flow`, `balance_equation_card`…) | card type plus its layout (known fact + unknown, unknown only…) |
| Chance Hollow (Levels 3–6) | not compared: the quiz wraps every question in its own `chanceQuizQuestion` | the apparatus (coin, die, spinner, bag, results table) |
| Number Nexus (Ground–Level 6) | word-problem structure read from the story (join, take-away, compare, share, groups) | picture family (`number-nexus.ts`) |
| Levels 7–8 (all realms) | answer spec kind (number, fraction, expression…) | the item's visual(s) |

Number Nexus needs the most mapping, because its weekly quizzes are written in their own vocabulary (mcq / typed plus a quiz picture):

- Ground and Level 1 lesson kinds are interactive components. `number-nexus.ts` lists each kind's picture family and its marked answer steps, checked against `components/TaskRenderer.tsx` and its components.
- The hands-on boards come from the app's own code. Level 2 and 3 lesson boards come from `lib/level2-hands-on.ts` and `lib/level3-hands-on.ts`. Ground to Level 2 quiz boards come from `lib/ground-hands-on.ts`, `lib/level1-hands-on.ts` and `lib/level2-hands-on.ts`.
- If a Ground or Level 1 lesson kind is not in the table, the check fails, so a new kind has to be classified.

**Exceptions** live in `scripts/content-guards/alignment-allowlist.ts`, each with a one-line reason. Keep the list tiny. A content fault goes in the baseline, never in the allowlist.

**Baseline:** `scripts/content-guards/quiz-lesson-alignment-baseline.json` has one entry per current violation, keyed `L<level>|<realm>|w<week>|l<lesson>|<axis>|<value>`.
- The check fails only on a violation that is not in the baseline.
- It prints the baseline count by level and realm, and lists entries that are now fixed.
- Run `npm run qa:content-guards:baseline` after a fix, to drop fixed entries. The count should only go down.

## CHECK 2 — qa:answer-recompute

For every lesson task and quiz question whose answer can be worked out from what is shown, the check re-computes that answer and compares it with the one the item marks correct.
It reads the prompt, the card and the picture's data. The rules are in `scripts/content-guards/recompute.ts`; the arithmetic is in `arithmetic.ts`, and every value is rounded to 6 decimal places before comparing, so results are the same on ARM and x86.

- `equation-unknown`: one equation with one unknown, on a card (`expression_flow`, balance, unknown tile, inverse step) or in the prompt. This covers missing factors, dividends and addends, equivalent "make it true" sentences, and fraction equivalence. The marked answer must make it true.
- `expression-value`: "What is 12²?" or "Calculate (50 − 2) ÷ 7."
- `shown-fact`: a complete fact shown on a card as known must be true, unless the prompt asks the child to judge it. `answer-statement`: a marked answer that is itself an equation must be true.
- `function-machine` and `sequence-gap`: a sequence gap counts only when there are at least three terms, in one constant step or ratio.
- `fields:*`: Ground and Level 1 lesson fields. These cover story sums, money totals and change, "enough money?", groups × size, arrays, sharing and missing operations.
- `quiz-picture:*`: the numbers drawn by the Ground and Level 1 quiz pictures (collections, changes, shares, part-whole, rows, place value, number line, money).
- `money-story`: "A costs $4 and B costs $2", "have $12, spend $5", "pay $5 for $3".
- Measurelands fields: perimeter from labelled sides, area from grids and drawn squares, measured differences, time differences and finish times, clock reading and 24-hour time.
- `panel:*`: Level 7–8 measurement panels. These cover triangle and parallelogram area, prism volume, missing angles in triangles and quadrilaterals, polygon angle sums and cube packing.
- `chance-bag-outcomes`: outcomes counted from the counters drawn in the bag.

A rule only judges an item it can read completely. Anything it cannot read is skipped, so a failure is a real disagreement.

**Wrong answers are never baselined.** A wrong answer fails the build. If one is already being fixed, it goes in `scripts/content-guards/known-wrong-answers.json` with a note. Known ones are printed loudly on every run until they are gone. The list must be emptied, not grown.

## What the checks cannot see

- **Pixels.** The checks read generated data. They cannot see a picture a component draws from its own logic, for example digital readouts, needle labels or a hands-on board's layout.
- **Booster tasks.** Level 1 Week 12 Lesson 2 (targeted revision) runs earlier lessons' tasks as boosters, so its quiz questions are allowlisted.
- **Number Nexus question kinds without a story.** The kind axis compares only word-problem structure, so a bare-number quiz question is compared on representation and answer form only.
- **Chance Hollow kinds.** These are not compared; the apparatus and the answer form are.
- **Answers that need judgement.** Drag/sort/build answers, explanations, estimates and rounded values, and probability wording are not re-computed.
- **Pre-tests, post-tests and diagnostics.** These are outside both checks. The December answer-integrity sweep covers them.

## Speed and seeds

- About 35–70 s on the Mac, depending on load. Each level runs in its own process, two at a time, at about 250–400 MB each.
- Lessons get 200 draws per activity slot. Ground, Level 1 and Measurelands get 600 draws per lesson, because their week files rotate task kinds.
- Level 7 gets about 67 draws per rotation role (3 roles).
- Weekly quizzes get 40 builds each: 200 draws of every quiz question slot over 5 questions per lesson.
