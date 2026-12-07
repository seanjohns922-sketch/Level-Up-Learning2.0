# iOS and the 10,000-user scaling work

Reviewed 7 December 2026 against fetched main `a779af1a` and scaling branch
`1172360d`. This is an integration review, not a capacity certification or deployment.

## Architecture verified from the repository

Main's `native/capacitor.config.json` sets `server.url` to
`https://app.level-uplearning.com.au`. The native README describes a Capacitor
shell opening the live web app. The iOS view instantiates CAPBridgeViewController;
the bundled offline page offers a retry link, not an offline lesson/save engine.
The inspected iOS checkout was `07cb9c67`; the live-address configuration was also
verified directly in fetched main.

Therefore the Apple wrapper still needs the web application, its backend and
canonical student-save services to scale. Browser-code reductions can benefit the
wrapper after deployment, but gzip estimates are not iOS response-time measurements.
The native shell does not itself establish 10,000-user capacity or offline learning.

## Immediate release gap

Fetched main does not contain scaling commit `1172360d`. Inspection also confirms
Statistics, Chance and Space lesson shells still import the full PracticeRunner
statically. The recent focused/deferred renderer changes are not present there.
This does not establish which commit is currently deployed: deployment state has
not been inspected. A wrapper loading the live site receives its deployed code,
not an unmerged development branch.

At this review the branches have 224 main-only and 122 scaling-only commits.
A non-checkout `git merge-tree --write-tree origin/main HEAD` simulation reported
nine conflicts:

- app/lesson/page.tsx
- app/realms/page.tsx (deleted on main; do not blindly restore obsolete routing)
- app/teacher/dashboard/page.tsx
- components/PracticeRunner.tsx
- components/lesson/Year2LessonEngine.tsx
- components/starpath/StarpathLessonShell.tsx
- components/teacher/LiveClassPanel.tsx
- components/teacher/StrandStudentsPanel.tsx
- scripts/guided-lesson-feedback-audit.mjs

The simulation only wrote an unreferenced Git merge result; it did not alter main,
create a merge commit, modify application files or deploy anything. Even files
Git combines without conflicts require review for semantic compatibility.

## Next work, in order

1. Prepare an isolated integration based on current main. Preserve newer gameplay,
   native-app work and teacher insight/completion behaviour while porting the
   verified loading and reader changes. Resolve conflicts explicitly; retain the
   current main routing where older routes have been removed.
2. Run affected regressions, the critical suite, lint, types and a complete build
   on the integrated code. Re-measure bundle sizes; earlier branch-only percentages
   must not be treated as measurements of the final integrated release.
3. Validate the integrated preview in the actual iOS wrapper: cold and warm launch,
   sign-in, lesson start, diagrams/read-aloud, coach/completion screens, background
   and resume, connectivity loss and retry. Check saves remain correct without
   duplicates and that teacher updates reconcile after reconnecting. Measure older
   iPad memory/frame behaviour separately from server load.
4. Continue backend capacity validation with controlled mixed student and teacher
   traffic: sign-in bursts, answer/lesson saves, dashboard reads and realtime
   reconnects. Verify persisted counts and access isolation alongside latency and
   failures. Hosted tests need an agreed staging target, traffic/cost limits and
   rollback; do not load-test real schools by default.

The 10,000-user acceptance gate remains open. App distribution does not replace
these checks. This work does not authorise merging main or changing production.

## Local workspace note

The old scaling worktree had been removed, but its branch and pushed commits
remain. Recreated `/Users/seanjohns/reliq-worktrees/safe-local-development` as a
sparse documentation checkout (about 2.6 MB) to avoid duplicating large assets on
this low-storage Mac. Expand/recreate a suitable source checkout before application
edits or builds; do not interpret intentionally omitted sparse paths as deletions.
No application code changed in this review, so no application build was rerun.
