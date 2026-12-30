# Content guards: quiz–lesson alignment, answer re-computation and screen giveaways

Three permanent checks run on every build (`npm run -s prebuild` ends with `npm run qa:content-guards`).
They draw every lesson generator and weekly quiz builder for Ground and Levels 1–8 headlessly, through
the entry points the app uses, with a seeded `Math.random`, so every run sees the same items. No dev server or browser is needed.

| Command | What it does |
|---|---|
| `npm run qa:content-guards` | All three checks, one collection (this is the build gate) |
| `npm run qa:quiz-lesson-alignment` | CHECK 1 only |
| `npm run qa:answer-recompute` | CHECK 2 only |
| `npm run qa:content-guards:baseline` | Rewrite the CHECK 1 baseline from today's findings |
| `npm run qa:screen-giveaways` | CHECK 3 only |
| `npm run qa:screen-giveaways:baseline` | Rewrite the CHECK 3 baseline from today's findings |
| `npm run qa:screen-giveaways -- --screen-findings dir` | Also write CHECK 3's findings.md and findings.json to `dir` |
| `npm run qa:content-guards -- --findings path.md` | Also write the full findings list as Markdown |

Options: `--levels 0,5,7`, `--lesson-seeds N` (default 200 draws per lesson slot), `--quiz-builds N` (default 40 builds of each weekly quiz).

## CHECK 1 — qa:quiz-lesson-alignment

The rule (Sean, 29 Dec 2026): **lessons teach the skill with explicit instructions and visuals; weekly quizzes give NO help, because children are expected to know the answer.**

Every weekly quiz question, at every level and in every realm, is checked against its source lesson. The
source lesson is the question's own tag (`lessonTag`, `lessonNumber`, `sourceLessonId`, `lessonId`), or,
for the realm banks that carry none, its slot: questions 1–5 come from Lesson 1, 6–10 from Lesson 2 and 11–15 from Lesson 3, per docs/weekly-quiz-contract.md.
Each question is described on three axes, compared with what the source lesson's generators produce over 200 draws, and checked for help:

- **kind** (the task kind, mode or template): must be one the lesson produces. Otherwise a *kind mismatch*.
- **answer form** (typed, choice, number-line placement, ordering or build: drag/place/tap). Lessons and quiz questions that have a hands-on board before the answer list each step, for example `build+typed`.
  - A quiz answer that is typed, or ends in a typed step, is always allowed, whatever the lesson did.
  - A choice needs the lesson to choose too. Otherwise it is an *easier form*, unless it is an interpretation or method question: every option is words (a judgement, statement, method or word such as "Unlikely"), not a value. Numbers, measures, fractions, times, lists of numbers, place-value parts ("3 tens and 4 ones"), number words and counts ("4 sides") are values. These quiz forms are recorded as `choice (interpretation)` (features.ts, `interpretationChoice`).
  - Any other step (number line, ordering, building) must be one the lesson practises. Otherwise an *other form*.
- **representation** (the picture or card it is shown on): no picture (`text`, `numerals and words`) is always allowed, and so is a plainer picture, one whose parts are all in a picture the lesson uses (`expression_flow · unknown` after `expression_flow · known fact + unknown`). A picture the lesson never shows is a *foreign representation*.
- **help** (quizzes only, `scripts/content-guards/quiz-help.ts`): any help before answering is a *help in quiz* violation, whatever the lesson does. It is tagged `hint`, `helper line`, `strategy note`, `worked example`, `running count`, `answer shown` or `walked to the answer`, with where it comes from.
  - Data: `hint`, `hintText`, `tip`, `supportText`, `coaching`, `workedExample` and similar fields; `showWorkedExample`, `showStrategyClue`, `showMeWhy` and similar flags; a `helper` the component shows in quizzes (MultipleChoice, TypedResponse and NumberOrder hide it outside lessons); Pattern Peaks card notes; integer-context notes; Statistica evidence notes; a placeholder or short picture label or caption that contains a numeric answer; coaching in the prompt or read-aloud ("Remember:", "Hint:", "Multiply length by width").
  - Components: every weekly quiz passes `assessmentMode` and `weeklyQuiz` to TaskRenderer (Number Nexus and Measurelands, Ground to Level 7, from app/session/page.tsx; the other realms from StarpathVoyageQuiz), so help a card hides in `assessmentMode` is off. quiz-help.ts lists the help Measurelands cards still show in a quiz, by task kind and scene (keypad hints, running counts, scenes that act the answer out or cannot be answered wrongly), with the component it comes from, and the help the Number Nexus quiz screens and boards show (Ground to Level 2).
  - Never flagged: feedback, explanations and steps shown after answering; read-aloud of the question itself; the known-fact card of a "Use the known fact…" question (Level 5 Pattern Peaks Week 1), where the card is the question; and a caption that lists the question's data.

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

**Baseline:** `scripts/content-guards/quiz-lesson-alignment-baseline.json` has one entry per current violation, keyed `L<level>|<realm>|w<week>|l<lesson>|<axis>|<value>` (axis `kind`, `rep`, `form` or `help`). Each reason starts with its category.
- The check fails only on a violation that is not in the baseline.
- It prints the baseline count by category and by level and realm, and lists entries that are now fixed. The findings file has the same split, with an example of each.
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

## CHECK 3 — qa:screen-giveaways

The rule (Sean, 30 Dec 2026): **what the screen draws must not do the child's work.** Two live mistakes passed every data check: a Level 3 line from 10,000 to 100,000 numbered every 1,000 (91 overlapping numbers), and tenths lines that numbered every tenth, so "Place 2.7" meant matching a printed label.

The check works out what each component prints from the component's own display logic, which lives in `lib/number-line-scale.ts` (NumberLineActivity, NumberLineTap, the integer, fraction and Level 8 lines, the coordinate grid, the Ground–Level 2 quiz number line) and `lib/measuring-scales.ts` (jug, thermometer, mass scale dial and display, Measurement Lab instrument, estimate slider). `npm run qa:number-line-scale` proves those functions draw exactly what the components drew before they moved there (`scripts/test-support/drawn-scales-golden.json`). The rules are in `scripts/content-guards/screen-giveaways.ts`:

- **Scales.** More than 20 numbered gaps fails. A placement or reading answer that is a printed number fails, and so does a target on the line's end, or a flag, marker, slider or needle that starts on the answer. A dial reading of its maximum points at the printed 0.
- **Printed answers.** The answer printed in the helper, a hint, the placeholder, a statement, a picture's label, title, caption or single marked point, a digital readout, the flag chip, or the shaded support bar. Not giveaways: the number being placed, a value the prompt already gives (a known fact used to derive another, data being compared), several marked points (data being compared or ordered).
- **Only distinct option.** The correct choice is the only one with a unit, the only fraction among whole numbers, or much the longest (twice the next and 20 characters more is certain; 1.5 times and 12 more is to check).
- **Repeats.** The same question twice in one weekly quiz build, compared as the child sees it (`quizQuestionKey`, without ids and lesson tags).

Every finding is **certain** (clearly wrong) or **check** (needs teaching judgement). Teaching intent is read from the week topic, lesson title, focus and curriculum codes (`lesson-context.ts`): reading a printed mark is the skill in numeral lessons; reading a jug, thermometer or dial at a printed mark is "check" until a lesson teaches reading between the marks; a helper or hint line in a lesson is "check", in a quiz "certain".

**Baseline:** `scripts/content-guards/screen-giveaways-baseline.json`, one entry per finding, keyed `L<level>|<realm>|<lesson or quiz>|w<week>|l<lesson>|<rule>`. A new certain finding fails the build; a new "check" finding is printed but does not fail. Fixed entries are listed on every run: run `npm run qa:screen-giveaways:baseline` to drop them. The count should only go down.

Not covered: rulers (every centimetre is numbered and reading the number at the end is the skill), Starpath grids, graphs and charts read as data, and the prompt itself (a prompt number equal to the answer is almost always the design: a fact family, an angle a turn keeps, a commutative sentence), except a number to round that is already rounded.

## What the checks cannot see

- **Pixels.** The checks read generated data. Only the scales CHECK 3 reads through lib/ are seen as drawn; any other picture a component draws from its own logic (a hands-on board's layout, label overlap from font size) is not. Help a component adds by itself is only caught when its kind and scene are listed in quiz-help.ts: a new card, or new help in a card, has to be added there.
- **Screen-reader labels.** Some aria-labels state the answer (clock, scale, jug, thermometer and fraction-picture labels). They are heard only with assistive technology and are not flagged.
- **Interpretation signal.** It is read from the option wording. A method question whose options are values ("Which form is most efficient for 12.5% of 96?") is treated as an easier form, and a word answer to a reading question (a shape name, a graph category) as interpretation.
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
