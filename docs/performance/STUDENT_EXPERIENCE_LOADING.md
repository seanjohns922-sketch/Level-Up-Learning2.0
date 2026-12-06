# Student experience loading — 19 November 2026

## Lesson engine loading

The shared lesson page previously imported both `PracticeRunner` and
`Year2LessonEngine` synchronously. It now uses module-level `next/dynamic` imports
and mounts only the engine selected by the existing lesson branch. A status
message appears within the existing lesson shell while the selected engine loads.
Engine implementations, props, lesson selection, questions, marking, completion,
rewards and canonical progress code are unchanged. No world artwork was edited.

Two fresh production builds provide the comparison below. Values are decimal MB
of minified JavaScript referenced by production HTML, excluding legacy `nomodule`
polyfills. Selected-engine totals also include that engine's loadable-manifest JS
chunks, deduplicated against the initial route scripts.

| Scenario | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| Initial lesson route | 6.604 MB | 4.064 MB | 38.5% |
| Route plus PracticeRunner | 6.604 MB | 5.824 MB | 11.8% |
| Route plus Year2LessonEngine | 6.604 MB | 5.302 MB | 19.7% |

Estimated gzip totals for the two complete engine scenarios fall by 9.8% and
15.2%, respectively. Home Base and Program gain 585 uncompressed bytes each from
shared loading runtime changes. These are **build measurements**, not measured
network transfers or claims about seconds saved. CSS, media, later imports,
hydration, gameplay and device performance require separate measurements. The
new deferred request can add a network round trip on a cold cache; assess that
tradeoff on throttled devices before adding speculative preloads.

`scripts/student-route-bundles.mjs` reproduces the route and engine measurements
from `.next` after a successful build. It also reports newly referenced JS along
the Home Base → Program → Lesson sequence, assuming unchanged URLs stay cached.
Summary: `docs/performance/student-loading-2026-11-19.json`. Full chunk inventories:
`/Users/seanjohns/reliq-audits/2026-11-19/student-loading/`.

## Verification

- Full production build, including all required prebuild audits, passed.
- Standalone typecheck, 17/17 critical checks, QA lint, targeted audit-script lint,
  Node syntax and final whitespace checks passed.
- Real React completion checks passed for Prep–8 PracticeRunner and the timed
  Year2 engine: completion → coach review → completion card, completion once.
  The existing DOM harness lacked animation-frame APIs; added deterministic
  request/cancel callbacks and an explicitly layout-free scrolling stub. No
  product behaviour was changed to accommodate the test.
- Desktop Chrome against the local production build: Year 1 and Year 2 teacher
  previews opened their intros and guides, displayed the loading status, rendered
  the selected engine, accepted a correct answer, updated score/progress and
  advanced to the next question. No student account or school data was used.
  The test tab and temporary preview server were closed afterward.

The first sandboxed baseline compile could not fetch Google Fonts. Its prebuild
checks passed; the compile was retried successfully with network access. The
candidate's complete build subsequently passed with that access.

Windows/iPad, mobile layouts, slow-network/chunk-failure recovery, audible speech,
server persistence, world frame rates and 10,000-user load are not verified here.

## Next work

Read-only remeasurement on 20 November of the retained successful local build
(`8_ugoHYXKy-5pcpbLKQbd`) found 4,065,947 bytes of initial lesson JavaScript
(estimated gzip 1,134,402 bytes). Including the selected engine gives 5,825,133
bytes for PracticeRunner or 5,303,186 bytes for Year2LessonEngine. This is a
baseline, not a new improvement or a timing measurement. The shared lesson page
still imports Prep/Year 1 generators, Measurement metadata/generators and upper-
level question generators synchronously. Identify their actual chunk contribution
and preserve generator reset/session behaviour before changing those boundaries.
The private chunk inventory is
`/Users/seanjohns/reliq-audits/2026-11-20/student-route-current.json`.

1. Measure cold and warm lesson entry on constrained devices, including the new
   deferred request. Several realms' question generators and guides are still
   imported by the shared entry point; profile the remaining dependency graph
   before splitting curriculum data.
2. Measure the world scene's assets and render frame times separately from its
   existing diagnostic/canonical-restore gates. Preserve those gates and the
   concurrent visual work.
3. Continue the scoped-attempt SQL prototype through actual HTTP permissions,
   legacy fallback, pagination and concurrent workloads; see
   `TEN_THOUSAND_CONCURRENT.md`. Its earlier SQL speedup remains a prototype,
   not a deployed capacity improvement.

## Pattern Peaks lesson shell — 27 November 2026

Pattern Peaks Levels 3–6 now defer `Year2LessonEngine` with the same module-level
`next/dynamic` approach used by the shared lesson route. Home and concept phases
remain unchanged. Starting the challenge displays the existing lesson-loading
wording until the engine can mount; its timers cannot start before that mount.
The generator, compatibility check, scoring, completion callbacks and shared
engine implementation are unchanged. Level 8 Measurement is untouched.

Production client-reference manifests show the shell's referenced JS shrinking
from 3,674,174 to 1,117,418 bytes (69.6%). Including the deferred engine gives
3,677,858 bytes, versus 3,674,174 previously: this moves work out of the initial
shell rather than reducing total challenge code. These are uncompressed build
metadata sizes, not full-page HTML inventories, HTTP transfers or measured load
times. A cold-cache challenge start can require an extra network round trip.

Reproduce with `node scripts/lesson-shell-bundles.mjs` after a successful build.
Before/after inventories: `pattern-lesson-loading-2026-11-27.json`.

Validation: 23/23 critical checks, TypeScript, QA and targeted ESLint, and the
complete production build passed. The new React DOM test exercises home → guide
→ loading → engine, checks that the engine cannot mount while loading, and
verifies generator, lesson and completion props. It uses a controlled dynamic
loader, not a browser network simulation. Real-device latency, chunk-failure
recovery, visual rendering and hosted capacity were not measured in this batch.

## Statistica and Chance Hollow — 30 November 2026

Statistica Levels 1–6 and Chance Hollow Levels 3–6 now defer `PracticeRunner`
until activity start. Chance Hollow keeps its existing preview-only gate and
concept step. The shared engine, generators, completion saves, progression and
question content are untouched. The temporary loading status uses the existing
shared lesson route wording; engine timers mount only after the module loads.

| Shell | Before referenced JS | After referenced JS | After including engine |
| --- | ---: | ---: | ---: |
| Statistica | 3,320,707 bytes | 1,173,696 bytes | 3,324,052 bytes |
| Chance Hollow | 3,280,761 bytes | 1,134,880 bytes | 3,284,114 bytes |

These are client-reference manifest sizes, not full-page transfer sizes or device
speed measurements. Initial shell references fell by 64.7% and 65.4%; total
activity code is roughly unchanged. Cold-cache activity starts may add a network
round trip. Chance Hollow numbers describe its existing preview flow, not a new
production release.

Reproduce with `node scripts/lesson-shell-bundles.mjs statistica` or
`node scripts/lesson-shell-bundles.mjs chance-hollow`. The renamed script still
defaults to Pattern Peaks. Inventories are in
`realm-lesson-loading-2026-11-30.json`.

Validation: all ten supported level cases pass controlled React DOM loading tests,
including generator identity, lesson scope, timer settings and completion props.
24/24 critical checks, TypeScript, QA/targeted lint and the full production build
passed. The first build failed clearing `.next/server` with ENOTEMPTY; after
confirming no Node process used this checkout, the old generated folder was
moved aside and a clean build passed. Its temporary backup was then removed.
No browser network, chunk-failure recovery or school-device timing tests were run
in this batch. No database migration or capacity certification is involved.

## Starpath — 30 November 2026

Starpath Prep–6 now loads `PracticeRunner` when the student starts a mission.
Only the import boundary changed: mission content, generators, reflection,
completion saves and progression remain untouched. The existing loading status
appears while the engine downloads; its timer cannot start before it mounts.

The Ground lesson client boundary (which imports the shared Starpath shell)
references 660,887 bytes of JS, down from 3,469,566 bytes (81.0%). Including the
deferred engine gives 3,472,957 bytes: total activity code is roughly unchanged.
These uncompressed client-reference manifest sizes are not full-page network
transfers or measured device speed. Cold-cache mission starts can require an
extra network round trip.

Reproduce with `node scripts/lesson-shell-bundles.mjs starpath` after a build.
Inventories are in `starpath-lesson-loading-2026-11-30.json`. Starpath uses a level
wrapper as its client boundary, so the script measures that wrapper rather than
looking for the nested shell as a separate manifest entry.

Controlled React DOM checks cover all seven levels: no engine request on the
mission home, loading status before the module is ready, preserved generator,
level, lesson, timing, reflection and completion props. They mock the engine and
dynamic loader; they do not exercise actual network requests or completion writes.
24/24 critical checks, TypeScript, QA/targeted lint and production build passed.
Browser layout, chunk-failure recovery, school-device latency and hosted capacity
were not measured. No database migration is needed.

## Refreshed lesson bundle baseline — 4 December 2026

Measured the successful production build for application commit `2485301f` with
`node scripts/lesson-shell-bundles.mjs <realm>`. The tool now reports per-file gzip
estimates, engine-only incremental bytes after removing shell-shared chunks, build
identity and the five largest referenced chunks. Missing deferred-engine metadata
fails explicitly rather than silently reporting an empty engine. Existing raw-byte
fields remain available for comparisons with earlier reports.

| Client boundary | Shell references, gzip KiB | Additional engine references, gzip KiB |
| --- | ---: | ---: |
| Pattern Peaks | 287.6 | 673.7 |
| Starpath (Ground boundary) | 182.1 | 629.0 |
| Statistica | 300.5 | 474.3 |
| Chance Hollow | 292.1 | 473.8 |

Evidence: `lesson-shell-bundle-baseline-2026-12-04.json`. All four reports have the
same build ID; raw and gzip shell-plus-incremental totals reconcile, and shell
file lists contain no duplicates. Targeted script lint and diff checks passed.
Application source is unchanged; no new production build or critical-suite rerun
was required for this measurement-only change.

These are client-boundary manifest references, not complete route transfers.
Gzip is estimated independently per file; actual server compression and browser
cache state vary. Media, CSS, later imports, rendering and hydration are excluded.
Starpath uses its Ground wrapper as the boundary, not a per-level survey. Do not
sum route totals to estimate a user's journey, because shared chunks may be cached.

Next: identify the modules within the largest engine chunks and capture a browser
trace of Start-to-first-question before choosing a split. Pattern Peaks has the
largest additional engine reference set in this sample. Inspect optional guide,
review and task-renderer dependencies; retain all questions, narration, timer gates
and completion behaviour. Do not split every visual into a separate request or
claim these estimates establish a speedup. The existing deferred-engine behaviour
remains intact. This is separate from the open hosted 10,000-user capacity gate.

## Pattern engine dependency investigation — 4 December 2026

In the same `2485301f` build, Pattern's largest referenced engine chunk,
`static/chunks/3670-df29e65a712369ec.js`, is 742,587 raw UTF-8 bytes. Parsing its
webpack module object without executing it gives 631,228 bytes for module `63507`
and 111,277 for `83670` (plus wrapper bytes). These are raw code spans, not gzip
attribution or transfer timings. The large module contains the distinctive
"Are these fraction bars equal?" data from `data/activities/year2/lessonEngine.ts`;
that source attribution is inferred from its content and imports, not a source map.

The runtime dependency is confirmed in `Year2LessonEngine.tsx`: its static imports
combine the default Number generator with activity-pool validation, level mapping
and question fingerprints. Pattern supplies `generatePatternPeaksQuestion`, but
still requires those shared helpers. Its generator's imports of question shapes
are type-only. Simply replacing a visual or lazy-loading an optional help dialog
would not remove this dependency. No production code was changed in this step.

Added a regression to `qa:pattern-lesson-loading` that runs all 96 Pattern lessons
through the actual activity-pool and initial/next/restart turn-selection functions,
using real safety, fingerprint, weighting and Pattern generator implementations.
The default Number generator throws if selected. All lessons pass. A temporary
mutation routing initial turns to the Number default failed at the intended
assertion; the mutation touched no application file and was removed afterward.

Next implementation boundary: separate the reusable pool/fingerprint/level helpers
from Number generation, then let the custom-generator engine path depend only on
those helpers. Preserve the existing default-engine entry point for Number lessons
and preserve marking, rotation, repeats, resume, timer and completion behaviour.
Measure the rebuilt chunks before claiming a reduction. This is a broader shared
engine change and requires its own default-Number controls and full release build;
it has not been implemented or deployed by this investigation.

Validation: targeted Pattern loading/turn contract, mutation control, all 31
critical checks, QA lint, targeted test-file lint and diff checks passed. Only
tests and documentation changed, so the prior production build remains applicable.

## Separate shared lesson-runtime helpers — 6 December 2026

Moved level resolution, rotation validation/violation construction and question
fingerprinting into `data/activities/year2/lesson-runtime.ts`. It has type-only
imports; its emitted JavaScript has no runtime imports. The Number generator
retains its public helper exports, delegates to the extracted functions, and still
owns Number activity policies and question generation. The lesson engine now reads
level/fingerprint helpers from the smaller module. No curriculum or generator logic
was altered; all six moved function bodies match the committed originals exactly.

Tests preserve the existing level mapping (including Year 6+ mapping to shared
level 5), explicit fingerprint handling of commas/decimals/negatives/visual values,
rotation error fields/messages, legacy export identity, and zero emitted runtime
imports. All 96 Pattern lessons still exercise real pools and initial/next/restart
selection with the default Number generator forbidden. This is the shared-helper
boundary needed before separating custom and default engine paths; the engine
still imports the default generator and Number pool builder, so this step alone
is not a completed bundle reduction. No visual, data, scoring, permission or
migration changes are intended.

Validation: all 96 Pattern turn contracts, helper fixtures and body-parity check,
all 31 critical checks, QA lint, targeted test-file lint, typecheck and diff checks
passed. Release prebuild audits passed. The first compilation failed in Next's
Google-font loader with a null extension match; its exact upstream cause is not
established. An unchanged-source `npm --ignore-scripts run build` retry passed
compilation (29.2 seconds), types and page generation without font/dependency
changes. Already-passed prebuild audits were not repeated. No browser or hosted
load measurement was performed.

## Separate Pattern and default engine entry points — 6 December 2026

Moved the existing timed engine implementation to `LessonEngineCore.tsx` with an
explicit generator and activity-pool builder. `Year2LessonEngine.tsx` remains the
compatible default entry point, retaining Number's generator, policies and custom
generator override. Pattern's deferred entry uses its existing generator and the
shared three-role rotation pool. Rendering, timers, feedback, saved resume state,
coach review and completion implementation remain in the same shared core.
Source audits now inspect that implementation; wrapper behaviour has separate
mounted tests. Legacy public types remain re-exported from the original entry.

A static dependency scan found one additional path through PlaceValueBuilder's
answer helper into Number generation. Extracted that helper plus its two pure
number helpers, preserving all three function bodies and the legacy export.
The renderer imports the small answer module. Scanning 268 reachable static runtime
modules then found no path from PatternLessonEngine to Number's generator module.
This source check excludes dynamic imports; the production bundle comparison below
is the evidence for the actual build result.

Coverage: all 96 Pattern lessons retain the same pool as the legacy path and use
their own generator for initial, next and restarted turns. Mounted wrappers preserve
callback identity, default/custom generator choice and invalid-rotation rejection.
The existing real React completion-flow test passes through the public Number
wrapper, with coach review before completion and a single completion notification.
Number MAB checks passed 10,800 questions (200 MAB cases). All 31 critical checks,
standalone types, QA lint and targeted test lint passed. Targeted application lint
has no errors and retains one existing effect-dependency warning from the moved
engine. No migration, database, permission, curriculum or production-data change.

Full `npm run build` passed release audits, compilation (92 seconds), Next types
and page generation. Before/after evidence is in
`pattern-engine-split-2026-12-06.json`, using the successful pre-change `4a501dab`
build and the completed split build. File lists are deduplicated per boundary.

| Pattern client references | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| Shell raw bytes | 1,117,710 | 1,117,718 | effectively unchanged |
| Shell + engine raw bytes | 3,678,099 | 3,050,362 | 17.1% |
| Shell + engine estimated gzip bytes | 984,430 | 855,841 | 13.1% |
| Additional engine estimated gzip bytes | 689,970 | 561,382 | 18.6% |

The additional engine estimate drops from 673.8 to 548.2 KiB. These are manifest
references, not complete browser transfers; shared cache state, media, CSS and
later imports are excluded. No browser Start-to-first-question, frame-time or
hosted concurrency result was measured. Keep the 10,000-user acceptance gate open.

## Shared question renderer baseline — 6 December 2026

The next measured candidate is PracticeRunner's static TaskRenderer dependency.
The Statistica build at `4c10366f` references chunk
`7445-8f061a31d1ec78cf.js`: 1,067,470 raw bytes / 191,738 estimated gzip bytes.
Its largest webpack module, `67445`, exports TaskRenderer and occupies 1,030,182
raw bytes. Webpack concatenates dependencies, so this is not the size of the
TaskRenderer source file alone. The renderer has 178 runtime import declarations,
including 37 Measurement component modules, 30 Space modules, 14 Statistics
modules and 9 Chance modules. Counts are declarations, not component or byte counts.

Full route references, build ID, module sizes and import counts are saved in
`task-renderer-baseline-2026-12-06.json`. Reproduce module attribution with:

```sh
node scripts/lesson-shell-bundles.mjs statistica
node scripts/webpack-chunk-modules.mjs .next/static/chunks/<chunk-from-report>.js
node scripts/webpack-chunk-modules-test.mjs
```

The inspector parses local build output without executing module factories.
Tests cover exact UTF-8 byte counts, arrow/function factories, multiple
registrations and rejection of malformed/non-webpack input. Targeted lint and
these tests pass. This change adds diagnostics only; the existing successful
application build is reused, with no application or dependency changes.

Next implementation should separate renderer dependencies by realm while retaining
the existing task switch, callbacks, read-aloud and fallback behaviour. Establish
coverage for every supported task kind first. Any asynchronous boundary must be
ready before a timed question starts; adding a spinner during an active question
would not preserve behaviour. Compare Statistica, Chance and Space builds, and
verify Number/Measurement compatibility before claiming a reduction. No browser
latency improvement or hosted capacity result is established by this baseline.

## Unavailable-question recovery — 6 December 2026

Renderer inspection exposed a recovery lifecycle defect before the proposed realm
split. The fallback marked itself recovered when scheduling its 450 ms timeout.
If an effect cleanup cancelled that timeout (React StrictMode or a changed parent
callback), the next effect refused to schedule another attempt. It now marks
recovery only when the callback actually fires. Cleanup still cancels pending
work when the question unmounts, and a completed recovery still fires once.

The unsafe-task and unsupported-kind fallback cards now use the same task-kind /
nonce key as question cards. Without this, consecutive unavailable questions
reuse the first card's completed flag and the second question cannot recover.
Both failures were reproduced by regression tests before their fixes.

`qa:task-recovery` mounts the real renderer and recovery effects under StrictMode,
retaining the real safety validator. It checks delayed/once-only recovery, callback
replacement, unmount cancellation, unsafe and unsupported saved tasks, consecutive
unavailable questions, preserved read-aloud text and the existing recovery callback.
Question artwork and speech controls are mocked; this is not a visual/browser or
production-data test. The check is included in the 32-check critical suite.
No content, scoring rules, timer duration, database or permission changes.

Validation: all 32 critical checks, QA lint, targeted application/test lint,
standalone typecheck and the real React lesson-completion flow passed. The full
production build passed release audits, compilation (59 seconds), types and page
generation. The completion test still prints its existing non-boolean `jsx`
attribute warning. No browser layout, audible speech, hosted load or production
student data was tested. The renderer dependency split remains pending.

## Statistics renderer entry — 6 December 2026

Statistics Levels 1–6 now defer `StatisticaPracticeRunner`, which imports its
Statistics renderer synchronously before mounting the timed engine. The shared
`PracticeRunnerCore` implementation is unchanged except for an explicit renderer
prop and function name. The public `PracticeRunner` remains a compatible wrapper
supplying the full renderer for existing Number, Measurement, Space, Chance and
assessment callers; its public types are re-exported. No additional loading
boundary is introduced while a question is active.

`TaskRendererCore` shares safety checks, once-only recovery, narration, assessment
callbacks and the Measurement frame. The full renderer retains its existing
question dispatch and delegates the 17 Statistics kinds to `renderStatisticaTask`.
The focused Statistics entry uses that same dispatch with the shared core. A
comparison with parent commit `619137da` confirmed all 225 task case bodies are
byte-identical, and the runner source is identical after normalising the explicit
renderer injection and function name. Source audits now read the moved
implementations; assertions were not weakened.

`qa:statistica-renderer-split` checks all 108 lesson task sets across Levels 1–6:
1,296 generated teaching/activity tasks, all 17 card kinds, unchanged task object
identity and the existing directly rendered MCQ path. Mounted tests compare the
full and focused renderer's narration, correct/wrong callbacks, unscored teaching
advancement and assessment-response routing. Wrapper tests verify renderer and
caller-prop identity. A static runtime-import scan of the focused entry reaches
150 local modules with no path to the full TaskRenderer, and that boundary now
has a regression check. This scan excludes dynamic imports.

Existing deferred-shell tests still cover all six Statistics levels: the engine
does not mount before its module resolves, the loading indicator remains, and
lesson/generator/completion props are preserved. Real React completion checks now
also cover all six focused Statistics runner levels, retaining coach review before
the completion card and a single completion notification. Card artwork is mocked
in routing tests; browser layout, audible speech and hosted capacity are untested.

The successful production build compiled in 41 seconds and passed release audits,
types and page generation. Standalone typecheck, QA lint and targeted test lint
passed. Targeted application lint has zero errors and retains two existing runner
warnings (the `alwaysSpeak` effect dependency and an `img` element). Completion
checks retain their existing non-boolean `jsx` warning. No migration, data,
permission, curriculum, artwork or scoring-policy changes.

Build comparison is saved in `statistica-renderer-split-2026-12-06.json` with both
build IDs and complete referenced file lists:

| Statistics client references | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| Shell raw bytes | 1,174,013 | 1,173,853 | effectively unchanged |
| Shell + engine raw bytes | 3,324,352 | 1,585,784 | 52.3% |
| Shell + engine estimated gzip bytes | 793,471 | 417,939 | 47.3% |
| Additional engine estimated gzip bytes | 485,726 | 110,256 | 77.3% |

The additional engine estimate falls from 474.3 to 107.7 KiB. These figures measure
manifest JS references, with shell-shared chunks excluded from the additional
engine count. They exclude CSS, media and later imports and do not establish
browser transfer size, Start-to-first-question latency or concurrency readiness.
The 10,000-user acceptance gate remains open. Next candidates are the Chance and
Space entries; they still use the compatible full renderer.

Final verification: all 33 critical checks passed, including the new Statistics
routing/dependency contract and the existing recovery check. QA lint, targeted
test lint and the final diff check also passed on the completed change.

## Chance renderer entry — 6 December 2026

Chance Levels 3–6 now defer `ChancePracticeRunner`, loading its question renderer
before the shared timed engine mounts. `ChanceTaskRenderer` uses the existing
shared safety, recovery, narration and answer handling. The compatible full
renderer delegates its 14 Chance kinds to the same dispatch function. A comparison
with parent `7260c637` confirmed all 208 case bodies previously in the full renderer
are unchanged after extraction; the separately delegated Statistics cases are
unchanged. No question generation, content, diagrams or scoring rules were edited.

The new routing test uses the canonical Chance program's 72 lesson IDs and samples
864 generated teaching/activity tasks across Levels 3–6. All 13 sampled card kinds
and the directly rendered MCQ path are supported. All 14 dispatch routes, including
the assessment-only quiz card, have explicit expected-component checks. Tests pin
task/key identity, answer callbacks, assessment-mode props and Dice Race response
recording. Mounted tests compare full/focused renderer narration and correct/wrong
callbacks using a real generated spinner task. Individual card artwork is mocked.

The focused wrapper preserves caller props and supplies the renderer synchronously.
Existing shell tests retain the home/teaching-guide/loading gate before the timed
engine mounts. Real React completion coverage includes all four focused Chance
levels alongside default Number and focused Statistics runners. Both focused
renderer tests now reuse the same static-import boundary check; it rejects a
transitive import of the full TaskRenderer. Dynamic imports and browser loading
are outside that source check.

Validation: all 34 critical checks, standalone typecheck, QA lint, targeted
application/test lint and completion tests passed. Full `npm run build` passed
release audits, compilation (32.7 seconds), types and page generation. The existing
completion-test non-boolean `jsx` warning remains. No migration or production-data
changes were made. Browser layout, audible speech and hosted load were not tested.

Before/after evidence, including build IDs and referenced files, is saved in
`chance-renderer-split-2026-12-06.json`:

| Chance client references | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| Shell raw bytes | 1,135,198 | 1,135,032 | effectively unchanged |
| Shell + engine raw bytes | 3,285,395 | 1,558,096 | 52.6% |
| Shell + engine estimated gzip bytes | 785,911 | 413,852 | 47.3% |
| Additional engine estimated gzip bytes | 486,842 | 114,845 | 76.4% |

The additional engine estimate falls from 475.4 to 112.2 KiB. This is a manifest
JS comparison, excluding shell-shared chunks from the additional engine count,
not a measured browser speed-up. CSS, media and later imports are excluded. The
10,000-user gate remains open. Space still uses the compatible full renderer and
is the next candidate for the same measured separation.

## Space renderer entry — 6 December 2026

Prep–Level 6 Space lessons now defer `StarpathPracticeRunner`. Its Space renderer
is statically imported before the timed core mounts, retaining the mission-home
and loading gate. The compatible full renderer delegates its 58 Space kinds to
the same `renderStarpathTask` implementation. The Level 7/8 shared choice-card
branches remain in the full renderer; their routes and content are unchanged.

Against parent `d7615604`, all 194 dispatch case bodies previously in the full
renderer are byte-identical after extraction. The 58 Space component/prop
contracts are pinned separately in `scripts/fixtures/starpath-renderer-contract.json`.
This includes editable assessment mode, saved answers, callback identity and the
conditional assessment callback for independent construction. No question,
artwork, generator, scoring, curriculum, database or permission changes.

`qa:starpath-renderer-split` checks all seven content registries (24 lessons each,
168 total), every declared teaching/activity kind, and 2,022 generated tasks.
The samples cover 52 card kinds; the contract fixtures cover all 58. Inline task
kinds stay in the unchanged runner. Both full and focused renderers pass mounted
callback checks using a generated shape task, and the focused wrapper preserves
caller props and supplies its renderer synchronously. The shared static-import
check rejects any path back to the full TaskRenderer. Card artwork is mocked in
routing tests; this does not validate browser layout or audible narration.

Existing mission-loading tests cover Prep–6, retaining the guide/loading gate and
all lesson props. Completion-flow coverage includes all seven focused Space
levels alongside Number, Statistics, Chance and the timed Number engine, with
coach review and once-only completion notification before the custom completion
card. Hosted data persistence and browser latency are outside these tests.

Validation: all 35 critical checks, standalone types, QA lint, targeted
application/test lint and completion tests passed. The new declared-kind coverage
assertions also passed. The first build could not start because the Mac ran out
of disk space while opening its log. Cleared only the disposable npm download
cache; source files, installed project dependencies and assets were left intact.
The subsequent full build passed release audits, compilation (30.1 seconds),
types and page generation. About 2 GiB remained free at completion. The existing
completion-test non-boolean `jsx` warning remains.

`starpath-renderer-split-2026-12-06.json` records both build IDs and file lists.
These measurements use the **Ground client boundary** plus the shared Prep–6
engine; other level wrappers have different content and cache dependencies:

| Space Ground client references | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| Shell raw bytes | 661,215 | 661,068 | effectively unchanged |
| Shell + engine raw bytes | 3,474,595 | 1,928,597 | 44.5% |
| Shell + engine estimated gzip bytes | 832,062 | 505,463 | 39.3% |
| Additional engine estimated gzip bytes | 645,557 | 319,054 | 50.6% |

The additional engine estimate falls from 630.4 to 311.6 KiB. This measures
manifest JS references, not browser transfers or latency. Shell-shared chunks
are excluded from the additional engine count; media, CSS and later imports are
excluded throughout. No hosted concurrency measurement was performed; the
10,000-user gate remains open.
