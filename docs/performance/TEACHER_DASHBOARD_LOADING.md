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
