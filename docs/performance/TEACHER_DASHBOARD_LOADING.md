# Teacher dashboard loading investigation — 1 November 2026

Production inspection found the dashboard running deployment
`3iJkNx7x1BDJqnEjN9PAtBia8Nyx` (commit `7a148f0`). Three later deployments had
failed. The previously prepared dashboard loading fix was still local.

Chrome Network showed repeated 500-row `get_live_class_event_page_secure`
responses, commonly around 470 KB decoded each. During inspection the retained
network log grew to 3,066 requests, 149 MB transferred and 1,299 MB decoded;
Chrome subsequently labelled the tab crashed. These are cumulative observations,
not one page-load measurement or a production capacity benchmark.

Two consumers downloaded whole event history: the dashboard parent, for an
unused KPI, and Live Class, which awaited that history before publishing its
current activity data. Polling/focus/realtime refreshes repeated this work.

## Changes

- Remove the unused parent event-history request. Coalesce overlapping parent
  refreshes and guard class switches and explicit edits against stale responses.
- Publish roster, canonical progress and live activity independently. Display a
  loading state rather than treating pending progress as "Not placed".
- Give Live Class history its own scheduler, at most once per 30 seconds, so its
  initial historical scan cannot block current activity and completed attempts.
- Keep an in-memory event reader scoped to the mounted class. Refresh from the
  last successful cursor; an unchanged head requires no history page and reuses
  the same array reference. Failed deltas do not advance the cursor.
- Reconcile full history on reconnect, update/delete notifications, observed
  backdated inserts, and every five minutes to repair missed notifications.
  Invalidation during a read cannot publish a partial tail. Unmount stops further
  page requests. No student data is persisted in a new browser cache.
- Preserve existing secure RPCs, RLS, canonical progress and the limited drawer
  timeline. No migration or production data changes.

## Validation and limits

Regression checks cover independent progress loading, coalescing, stale class
responses, complete keyset paging including timestamp ties and server caps,
failed deltas, unchanged heads, reconnect/mutation invalidation, late inserts,
periodic reconciliation and cleanup. Production timing must be checked after
release; local QA is not evidence of production response time.

The first historical scan and periodic reconciliation still read full history.
A future compact server-side current-attempt projection would remove that work
entirely. Canonical progress also still performs multiple reads across six
realms. These changes address the observed loading dependency and repeated
history downloads; they do not certify a student concurrency limit.

Rollback: revert the dashboard performance commit and redeploy. No database
rollback is required.

## Optional tab loading — 30 November 2026

The dashboard now requests Students, Diagnostic and Curriculum component code
when those tabs are first selected. Live Class remains an immediate import and
stays mounted across tab switches, preserving its existing active/inactive
refresh behaviour. Panel props, parent data loading, canonical summaries and
permissions are unchanged. Only component imports and a temporary loading status
changed in the application.

`qa:teacher-dashboard-tabs` renders the actual dashboard with mocked reads and a
controlled dynamic loader. It checks that initial Live Class requests no optional
panels, a late load cannot display a panel after switching away, loaded modules
are reused, canonical data props reach each panel, and Live Class is not remounted.
The test is part of `qa:critical`. JSDOM does not process styled-jsx, so the page's
existing `jsx`/`global` style attributes produce development warnings in this test;
this does not test browser styling. No real data is read or written.

Cold-cache first visits to optional tabs may require an extra network round trip.
Subsequent visits reuse the downloaded module; panel state still follows the
existing mount/unmount behaviour. There is no new student-data cache. This is a
startup download change, not proof of faster tab switching or 10,000-user capacity.

Reproduce build metadata with `node scripts/teacher-dashboard-bundles.mjs` after
a successful production build. It deduplicates the dashboard client-reference
chunks and optional-tab loadable chunks; these are uncompressed JS file sizes,
not full-page transfers, browser timings or memory measurements.

Initial client-reference JS falls from 4,088,255 to 456,067 bytes (88.8%). Including
all three optional tab chunks gives 4,101,512 bytes, so total dashboard code is
roughly unchanged. Inventories: `teacher-dashboard-tabs-2026-11-30.json`.

Validation: 25/25 critical checks, standalone TypeScript, QA lint and the complete
production build passed. Targeted dashboard lint has no errors and retains its
one existing `loadClasses` hook-dependency warning. The first build failed clearing
`.next/server` with ENOTEMPTY; after verifying no Node process used this checkout,
the generated cache was moved aside and a clean build passed. No migration is
needed. Real-browser visual checks, chunk-failure recovery and school-device
latency were not tested in this batch.

## Bulk realm access edits — 30 November 2026

`RealmAccessGrid` previously staged a bulk lock/open by calling the individual
cell updater for each selected student and realm. Every updater copied the
pending-edit map. React may batch renders, but it still executes all those
updaters and copies. A 30-student, six-realm selection therefore requested 180
map copies; a 500-student synthetic selection requested 3,000.

The bulk handler now copies the map once, applies the same comparisons against
saved access, and publishes one state update. Individual toggles, staged changes,
Save/Discard, save payload construction, server calls and access rules are
unchanged. It retains unrelated pending edits and removes changes that return
to the saved value. This removes repeated map copying, not table rendering work.

`qa:realm-access-bulk` checks the actual handler against the previous per-cell
result for 0, 1, 30 and 500 students with mixed saved and pending states, one/all
realms and lock/open actions. It counts one map copy and one updater per bulk
selection. React DOM tests exercise individual plus bulk edits, discard, save
failure/retry, exact mocked save payload and reversal of staged changes. The 500
student case tests computation, not browser rendering or hosted capacity. No
production reads or writes occur in these tests.

No schema, permissions or migration changes. Real-device timing and full browser
layout are unmeasured. Revert this component change to roll back the optimization;
there is no data migration to reverse.

Validation: 26/26 critical checks, TypeScript, QA/targeted lint and the full
production build passed. The first build failed clearing `.next/server` with
ENOTEMPTY. No Node process used this checkout, and the failed directory contained
only `.DS_Store` when inspected. Moving the generated cache aside allowed the
clean build to pass; the temporary backup was removed afterwards.

## Placement progress lookup — 30 November 2026

Placement cards, pretest status and sorting repeatedly filtered realm progress
arrays for each student. The component now builds a per-realm/student lookup
once when `progressByRealm` changes and reuses it during renders and sorting.
The helper preserves the previous rule exactly: the highest level in the
existing catalog wins, equal levels retain the first row, and unknown levels
retain their existing index-of ranking. Saved placement overrides still take
precedence. This does not introduce current-row or latest-timestamp selection.

`qa:placement-progress-index` compares exact row identities against the previous
selection algorithm across 18,000 synthetic rows in six realms and 500 students.
It also checks absent rows, unknown levels, equal-level ties and equivalence to
the old pretest lookup. The actual React placement screen test checks both sort
directions, waiting filters, index reuse on UI changes and invalidation when new
progress arrives. Existing archived-student selection and placement-default
checks also pass. This is computation coverage, not a 500-student browser timing
or a hosted concurrency test.

No student data, RPCs, permissions, placement edits, saves or roster fetches were
changed. The lookup is component-local derived data and is discarded with the
component. No database migration is needed. Real-device rendering and latency
remain unmeasured.

The archived-student integration test's selection assertions pass, but its separate
diagnostic checkpoint reader logs an incomplete query-mock warning (`order` is
missing). That test does not validate checkpoint loading; this batch changes no
diagnostic code. The dedicated placement-index test uses no diagnostic component.

Validation: 27/27 critical checks, standalone TypeScript, QA/targeted lint and a
clean full production build passed. The old generated build folder was moved
aside before building to avoid the previously observed cache-cleanup issue,
after confirming no Node process used this checkout. Its temporary backup was
removed after success.

## Placement roster request scope — 30 November 2026

PlacementManager's loading callback now depends on class ID and a sorted student
ID key rather than the whole roster array. Its existing queries consume only
those IDs, so reordered arrays and changed names no longer repeat all realm
progress and saved-placement requests. The screen still renders the latest
student objects. Added/removed students and class changes reload data. Explicit
reloads after saves, resets and retry keep the existing `load()` call path.
Preview data changes retain their existing behaviour.

The UUID membership-key pattern matches the existing diagnostic loader. This
change does not add persistent caching, alter server reads or save payloads, or
change access/progression rules. It also does not address overlapping-request
ordering or coalesce distinct explicit reloads.

`qa:placement-loading` renders the actual component with mocked server reads and
checks no extra requests for reordered/renamed students, updated visible names,
reloads for add/remove/class changes, empty-roster requests, error/retry and
preview mode. Its synthetic read failure deliberately logs the component's normal
warning before the retry succeeds. Request-count assertions are not real-device
latency or hosted capacity measurements. No migration is required.

Validation: 28/28 critical checks, standalone TypeScript, QA/targeted lint and a
clean production build passed. Archived-student selection assertions also pass
with the previously documented diagnostic mock warning. The generated build
folder was moved aside before building after confirming this checkout had no
running Node process; its temporary backup was removed after success.

## Placement response ordering — 30 November 2026

Placement loads now carry a request generation and an active scope containing
class ID, roster membership and preview data. Only the current scope's latest
request can publish progress, placements, errors or loading completion. Effect
cleanup invalidates pending reads on scope changes and unmount. A reload callback
retained by an older scope exits without starting another read. Queries already
in flight are not cancelled; their obsolete results are ignored.

This closes a response-ordering bug where an older request could overwrite newer
results or dismiss the newer loading indicator. It does not change server reads,
permissions, placement selection rules, save payloads or save verification. It
is not a network-volume or hosted-throughput improvement.

`qa:placement-loading-races` uses controlled pending reads against the actual
component and verifies old completion while the new load is pending, late failure
after current success, late success after roster expansion, live-to-preview
switches and unmount. Existing request-count, index, defaults and archived-student
checks continue to cover their respective behaviours. Real browser latency and
production data are not exercised; no migration is required.

Validation: 29/29 critical checks, standalone TypeScript, QA/targeted lint and the
full production build passed. Archived-student assertions passed with their
previously documented diagnostic mock warning. A clean generated build folder
was used after confirming no Node process used the checkout; its temporary
backup was removed after success.

## Realm-access loading cleanup — 30 November 2026

RealmAccessGrid now owns each lock-state read inside an effect with cleanup.
Responses can update saved locks, errors and loading state only while that effect
is active. Changing class or preview mode, or unmounting the grid, invalidates the
old read. The existing deferred start checks activity before requesting data, so
an effect cleaned up before its microtask runs does not start a redundant read.
Already-started requests are not cancelled.

The previous standalone callback was only used by this effect, so it has been
removed rather than adding a shared request framework. Lock choices, staged
edits, bulk operations, save requests and server permission checks are unchanged.
This guards read responses only; it does not cancel or redesign in-flight saves.

`qa:realm-access-loading` checks late success/failure, loading-indicator ownership,
preview and null-class transitions, visible current errors and unmount against the
actual component with controlled mocked reads. Existing bulk edit, discard and
save-payload tests also pass. No production data is used. This is a correctness
fix, not a measured latency or concurrency improvement. No migration is needed.

Validation: 30/30 critical checks, standalone TypeScript, QA/targeted lint and
the full production build passed. The first build failed in Next's Google Fonts
URL parser; a public CSS fetch returned valid font URLs and an unchanged full
build retry passed. No font or dependency changes were made. Browser layout and
10,000-user capacity were not tested by this change.

## Students progress grouping — 1 December 2026

StrandStudentsPanel groups progress by student once per progress-array change.
Canonical snapshot selection, latest pretest selection and expanded details reuse
that grouping. All levels, realms, duplicates and original row order are retained;
the existing canonical selector and pretest ordering remain authoritative. Live
activity changes reuse the grouping. No query, permission, scoring or display rule
changes, and no migration.

The rendered component test compares each narrowed snapshot with the original
full-class input and checks exact source-row order. A 30-student, six-realm fixture
with 1,800 rows passes 60 history rows to each snapshot instead of 1,800, including
React development re-renders. Existing sorting, detail opening, availability,
live updates, saved progress and realm-switch checks remain. The source contract
now requires the student-grouped input to the same canonical snapshot function.
This demonstrates reduced repeated scanning, not browser latency or 10,000-user
capacity. No live data or writes were used.

Validation: 30/30 critical checks, standalone TypeScript, QA lint and full
production build passed. Targeted component lint has one pre-existing unused
normalizeWorkingLevelLabel import warning and no errors. Next initially could
not clear a generated folder containing Finder metadata; with no Node process
using this checkout, the folder was moved aside and the clean full build passed.
No browser/device timing or hosted load test was run.

## Diagnostic history grouping — 1 December 2026

The diagnostic checkpoint memo previously copied each growing student's history
array on every record. Its freshly allocated local maps now append to each group.
All realm-test rows, completed formal diagnostic sittings, row order and row object
identity are preserved. Input arrays/objects remain untouched. Checkpoint choice,
sorting, fallback scores, report calculations and network reads are unchanged.
This removes quadratic copying within each student history; it does not establish
a measured browser latency improvement.

`qa:diagnostic-history-grouping` extracts the actual grouping statements and compares
them against the prior algorithm for 0, 1, 30 and 500 students, interleaved histories,
up to 30,000 rows in each source, excluded ad-hoc/incomplete sittings and repeated
timestamps. Frozen input rows/arrays verify no source mutation; counted map writes
verify one allocated group per student/source. The critical suite includes this
check alongside the existing rendered diagnostic refresh tests. No migration or
production data changes are involved.

Validation: 31/31 critical checks, standalone TypeScript, targeted/QA lint and
full clean production build passed. Browser/device timings remain unmeasured.

## Placement progress read failure — 1 December 2026

Placement Manager caught each realm-progress failure and substituted an empty
array, allowing an incomplete snapshot to render as a successful load. The shared
progress reader already rejects canonical summary/history failures correctly.
Removed the panel's per-realm error suppression so any failed realm enters the
existing load-error/retry view. The message now mentions both placements and
progress. Successful snapshots, legitimate empty responses, placement rules,
saved data, query scopes and preview behaviour are unchanged. No migration.

The mounted loading regression failed against the original code when one realm
rejected while placement reads succeeded. It now verifies the error screen and
successful complete reload through Retry. Existing class/roster race tests also
pass. This uses synthetic responses in the React DOM harness, not live school
data or a real-device outage. A failed realm temporarily blocks the placement
view until a successful retry, instead of displaying an incomplete snapshot.

Validation: targeted placement loading/race checks, 31/31 critical checks,
targeted/QA lint, TypeScript and full production build including prebuild audits
passed. Previous build output was removed only after success.

## Mounted diagnostic class/session races — 1 December 2026

Extended the existing diagnostic refresh DOM regression with delayed, class-scoped
responses. After switching classes, the current Mid session loads first; an old
End-session result and old live/diagnostic failures then arrive. The rendered
current session and both views remain unchanged. A separate current-session
lookup failure clears the prior class session, shows the existing alert and
leaves the Open Session button disabled. Existing polling overlap, hidden-tab,
roster stability and cleanup assertions remain in the same check.

No application changes were needed. These are mounted React tests with synthetic
read responses; no session-opening RPC, database change, live school data or
browser/device measurement is involved. This verifies the existing error path,
not session-write correctness or concurrent capacity. The test initially required
selecting the Run diagnostic tab before inspecting its session controls; that
was a harness setup correction, not an application defect.

Validation: mounted diagnostic regression, targeted/QA lint, all 31 critical
checks and diff checks passed. Only tests/documentation changed; no application
build or migration was needed for this checkpoint.

## Dashboard refresh bursts and failure recovery — 2 December 2026

Extended the executable dashboard loader regression with initial, unchanged,
failed and recovered background refreshes. During each round, 100 overlapping
refresh calls share the same in-flight promise: one roster request, one request
per canonical realm and one independent activity request. Equal response arrays
retain their existing state references, preserving downstream memoization.
A failed realm plus failed activity read preserves the prior complete snapshots;
a later successful round clears the progress error and publishes changed progress.

No application behaviour changed. The test executes the actual loader against
controlled promises, not real network requests. It verifies one dashboard's
request coalescing and state publication; 100 calls are not 100 users or proof
of throughput, browser speed or hosted capacity. The 10,000-user gate stays open.

Validation: targeted loader regression/lint, QA lint, all 31 critical checks and
diff checks passed. Tests/documentation only; no application build or migration
was required for this checkpoint.
