# Local browser timing baseline

The timing baseline is still pending. Browser automation was unavailable in the
1 December 2026 session; runner verification is not a browser performance result.

## Isolated production runner

From the development checkout with the existing local synthetic fixture configured:

```sh
npm run staging:app -- --production
```

This uses the existing local-config guard: only localhost/127.0.0.1 Supabase on
port 56521 is accepted. Source is copied into `.local-archive/scale-local/app`,
public assets and dependencies are shared, and the app uses the local anonymous
key. The provisioning service-role environment variable is removed. No production
configuration, migration, fixture provisioning or schema change is performed.
Do not add `.env` files to the copied app. Verify the fixture stack and current
schema separately; a running frontend does not establish API/schema parity.

The runner executes `next build --webpack`, then starts the successfully built
app on `127.0.0.1:3100`. A failed, terminated or unlaunchable build never starts the
server. Ctrl-C forwards termination to the current child. Without `--production`,
the existing development mode is unchanged. This isolated compile does not run
npm's full prebuild audit suite and does not replace release validation.

Lifecycle checks: `npm run qa:local-app-lifecycle`. Development/staging isolation
checks: `npm run qa:staging-config`.

## Measurement protocol — not yet executed

1. Record commit, browser/OS, device, viewport, network/CPU throttling, fixture
   roster and history counts, and local database/runtime configuration. Use only
   existing synthetic teachers/students; do not copy school data into fixtures.
2. Use a fresh browser profile/cache for cold entry and the same profile for warm
   repeats. Sign in normally with a synthetic teacher. Keep authentication time
   separate from dashboard entry. Confirm requests target the local API.
3. Measure dashboard readiness and complete data separately from first paint.
   For tab/class switches, measure action to the correct roster and loaded state;
   an old visible roster is not completion. Include Live Class, Students,
   placements, diagnostic and curriculum views, then Students sorting/details.
4. Record at least ten repeats for warm interactions, noting first-use deferred
   imports separately. Retain individual samples, median and maximum; do not make
   p99 claims from tiny samples. Use browser performance/network tooling for
   long tasks, request counts, transfer bytes and console/network errors.
5. Keep only synthetic, sanitized measurements. Do not add screen recorders or
   DOM/session replay. Do not publish auth headers or credentials in HAR files.
6. Re-run identical steps after an optimization. Compare correctness alongside
   time and bytes. Report local-host conditions; they do not simulate school Wi-Fi,
   hosted database latency, Windows/iPad hardware or 10,000 simultaneous users.
7. Stop the temporary app after measurement. Preserve fixture data unless an
   explicitly verified cleanup procedure applies.

Device checks and hosted load gates remain in [READINESS_CHECKLIST](READINESS_CHECKLIST.md).

## Runner verification — 1 December 2026

Four lifecycle tests, staging configuration tests, targeted lint, QA lint and
syntax/diff checks pass. The isolated production compile, TypeScript check,
page generation and loopback server startup passed. An unauthenticated HTTP
request to `/teacher/dashboard` returned 200 HTML; this verifies serving only,
not authentication, API reads or rendered dashboard readiness. An exploratory
`/teacher/login` request returned 404; the actual login route is `/login`.
The temporary server was stopped. The initial sandboxed HTTP check was denied
loopback access; the permitted retry produced the responses above.

No browser timing, synthetic login, class-switch run or database write was
performed. Browser control reported that no browser was available. Application
source and the main checkout's production build were not modified by this runner.
