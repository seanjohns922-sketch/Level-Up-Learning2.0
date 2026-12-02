# RELIQ performance and scale checklist

Reviewed 2 December 2026; includes subsequent dashboard recovery regressions.
This is the current checklist; linked chronological reports retain the evidence.
Checked items mean the stated implementation/check is complete on the development
branch, not that it is deployed or proves 10,000-user readiness.

## Completed development checkpoints

- [x] Coalesce dashboard refresh requests and pause hidden-view polling.
- [x] Preserve complete paginated event/attempt reads and regression coverage.
- [x] Defer optional dashboard tabs and selected lesson engines.
- [x] Reuse Students calculations and per-student progress groups.
- [x] Remove repeated array copying when grouping diagnostic histories.
- [x] Reuse placement progress lookups and stable roster request keys.
- [x] Reject obsolete placement and realm-access read responses.
- [x] Batch bulk realm-access edits while preserving exact save payloads.
- [x] Latest application checkpoint: 31 critical checks, TypeScript and production
  build pass; current targeted/QA lint passes. Earlier Students lint retains an
  existing unused-import warning.

Evidence: [dashboard loading](TEACHER_DASHBOARD_LOADING.md),
[student loading](STUDENT_EXPERIENCE_LOADING.md),
[scale acceptance history](TEN_THOUSAND_CONCURRENT.md).
These are scoped checks; they do not certify every screen, lesson or save flow.

## 1. Measure the remaining user experience — next priority

Production-mode local runner and measurement protocol: [BROWSER_BASELINE.md](BROWSER_BASELINE.md).
Browser timings remain pending; preparing the runner does not complete this gate.

- [ ] Record a reproducible local production-build browser baseline with synthetic
  data: dashboard entry, repeated tab/class switches, Students sorting/details,
  placement and diagnostic views. Record cold/warm timing, request count/bytes,
  long tasks and errors; keep roster/history sizes and device settings fixed.
- [ ] Repeat representative flows on Windows Chrome/Edge, iPad Safari and a lower
  powered laptop. Verify actual layouts, keyboard/touch use and stale-state handling.
- [ ] Measure Home Base → Program → Lesson → completion, including slow networks
  and failed/retried deferred chunks. Verify saved progress after reload.
- [ ] Measure world startup, frame times and memory separately; coordinate with
  visual changes and preserve gameplay. Do not change Level 8 Measurement content.
- [ ] Use those measurements to choose the next optimization; repeat the same
  baseline afterward and retain both results. Do not infer seconds saved from bytes.

Read-only build remeasurement on 1 December: dashboard initial client-reference
JavaScript is 456,531 bytes; with all three optional tabs it is 4,102,090 bytes.
These are uncompressed manifest references, not full-page transfers or browser
latency. [Retained measurement](teacher-dashboard-current-2026-12-01.json).

## 2. Complete correctness and recovery coverage

1 December checks: all 20 synthetic classes passed complete attempt-read parity;
realm-lock state restoration passed. With user-approved temporary local policies,
automatic socket rejoin and missed-event recovery passed, but the unchanged test
failed overall on the first notification before stream readiness (11/12 checks).
Original policies were restored. Browser scheduler validation remains open; see
the [recovery report](REALTIME_RECOVERY_FINDING.md). A combined regression now
executes actual panel wiring with the real event reader to verify recovery of
older missed commits at stream readiness, visibility return and panel resume.
This uses simulated responses; it does not complete browser validation.

- [ ] Test whole synthetic student journeys through real authenticated APIs:
  lesson/quiz/pre/post completion, diagnostic resume, rewards and progress reload.
- [ ] Verify duplicate retries, interrupted saves, reconnect, session expiry and
  simultaneous submissions: no lost saves, duplicated rewards or false success.
- [ ] Verify teacher recovery after disconnect, missed realtime events and class
  changes, including fallback polling and complete results with large histories.
- [ ] Establish safe, reversible fixtures for the remaining canonical-write tests.
  Prior fixture approval constraints still apply; do not rerun rejected writes.

Existing unit/local checks cover parts of these items. End-to-end completion of
these broader gates remains open.

## 3. Establish the hosted test environment

- [ ] Confirm an isolated staging destination with synthetic accounts only.
- [ ] Verify schema/index/RLS/runtime parity, auth, realtime, storage/media and
  production-like resources/region; document differences instead of assuming parity.
- [ ] Agree concrete test costs, maximum traffic and abort/cleanup limits before
  paid provisioning or hosted load generation. Never target trial-school data.
- [ ] Record a reproducible resource-controlled baseline and offered versus achieved
  traffic rates, including student writes and teacher reads.

Local resource capture is available via `node scripts/staging/resource-snapshot-local.mjs`;
retain before/after snapshots with each workload. [First capture](local-resources-2026-12-02.json)
records shared resources, not reserved capacity.

Current blocker: hosted configuration and test limits are not established. The latest
phase-separated 60-second mixed local control (2 December) verified all 100 students,
201 activity writes and 201 events with zero failures. Dashboard p95 was 2,154 ms,
login p95 1,086 ms and runtime context p95 1,001 ms: the latency gate still failed.
Separately labelled periodic reads were much faster than startup in this one run;
this does not establish cause or sustained capacity.
[Phase-separated evidence](dashboard-phase-control-2026-12-02.json).
The prior same-day control also failed (dashboard 2,407 ms, login 1,451 ms).
[Prior evidence](dashboard-control-2026-12-02.json).
The earlier four trials also failed (dashboard p95 1,867 / 1,614 / 1,727 / 1,416 ms). Restricting read
concurrency did not reliably help. Do not raise pool sizes or claim capacity from
those results. See the 25 November entries in the acceptance history.

The complete event-page SQL probe later measured 0.70–1.01 seconds of cumulative
page execution, but host load was substantially higher. It closes the first-page
measurement gap without isolating cause. Further speed comparisons need controlled
resources; do not repeat local tuning against changing host load.
[Complete-page evidence](complete-event-plans-2026-12-02.json).

## 4. Prove capacity in stages

- [ ] Pass 25 students plus teacher traffic.
- [ ] Pass 100.
- [ ] Pass 500.
- [ ] Pass 1,000.
- [ ] Pass 2,500.
- [ ] Pass 5,000.
- [ ] Pass 10,000 simultaneously active students plus approximately 400 teachers.
- [ ] Pass a clean sustained run of at least 30 minutes, bell-time login bursts,
  longer soak, overload/recovery and exact persisted-data verification.

These are hosted acceptance stages, not assertions that no local runs exist.
Stop ramping at a failed gate. Confirm the proposed thresholds in
[SCALE_READINESS](SCALE_READINESS.md): at least 99.9% expected request success,
zero lost/duplicated canonical saves, login/save p95 <1 second and p99 <3 seconds,
normal teacher update lag <5 seconds, and measured resource headroom. Include
per-endpoint distributions and a dashboard latency target; no blended averages.
The existing local dashboard runner's latency gate must not be relaxed to pass.

## 5. Release and maintainability

- [ ] Review the complete development-to-main diff and migration requirements,
  coordinate parallel visual work, then approve a concrete release/rollback plan.
- [ ] Verify deployment health and key student/teacher flows after release.
- [ ] Retain repeatable performance checks, error monitoring, resource/cost alerts,
  recovery instructions and a tested backup/restore procedure.
- [ ] Review larger modules/duplication only where evidence justifies a small,
  tested change. Keep architecture and operational instructions understandable.
- [ ] Complete the separately deferred [security follow-up](../SECURITY_FOLLOW_UP.md)
  before wider rollout; this checklist does not resume that work.

Australia hosting and domain/email cutover remain separate planned changes. They
are not silently included in this performance work. Revalidate environment parity
and capacity evidence if the hosting setup changes.
